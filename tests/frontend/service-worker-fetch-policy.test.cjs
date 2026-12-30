const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../sw.js'), 'utf8');
const origin = 'https://odysseus.test';

function routeRequest(pathname, accept = '*/*') {
  let fetchListener;
  let response;
  const cacheAccess = [];
  vm.runInNewContext(source, {
    URL,
    self: {
      location: { origin },
      addEventListener: (name, callback) => {
        if (name === 'fetch') fetchListener = callback;
      },
    },
    caches: {
      open: (name) => {
        cacheAccess.push(name);
        return Promise.resolve({ match: () => Promise.resolve('cached-asset') });
      },
    },
  });
  fetchListener({
    request: new Request(new URL(pathname, origin), { headers: { accept } }),
    respondWith: (pending) => { response = pending; },
  });
  return { cacheAccess, response };
}

test('operational metadata, service worker updates and unclassified routes use normal browser fetching', () => {
  for (const pathname of ['/health.json', '/content/manifest.json?latest=true', '/robots.txt', '/sitemap.xml', '/sw.js']) {
    const { cacheAccess, response } = routeRequest(pathname, 'text/html');
    assert.equal(response, undefined, pathname);
    assert.deepEqual(cacheAccess, [], pathname);
  }
  const api = routeRequest('/api/report', 'application/json');
  assert.equal(api.response, undefined);
  assert.deepEqual(api.cacheAccess, []);
});

test('recognised JavaScript assets continue to use the application cache', async () => {
  const { cacheAccess, response } = routeRequest('/react-app-dist/react-app-fixture.js');
  assert.equal(await response, 'cached-asset');
  assert.deepEqual(cacheAccess, ['po-app-po-v-dev']);
});
