const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');

function readDist(relativePath) {
  return fs.readFileSync(path.join(root, 'dist', ...relativePath.split('/')), 'utf8');
}

test('static build prerenders crawlable public content without exposing dashboard markup', () => {
  execFileSync(process.execPath, ['scripts/build-static.js'], { cwd: root, stdio: 'pipe' });

  const home = readDist('index.html');
  const about = readDist('about/index.html');
  const programs = readDist('programs/index.html');
  const dashboard = readDist('dashboard/student/index.html');

  assert.match(home, /<title>CAPS Tutoring and Learning Intelligence \| Project Odysseus<\/title>/);
  assert.match(home, /<meta name="description" content="[^"]+">/);
  assert.match(home, /<main data-prerendered-page="home">/);
  assert.match(home, /<h1>Great minds aren’t born. They’re developed\.<\/h1>/);
  assert.match(home, /CAPS-aligned Mathematics, Mathematical Literacy, and Physical Sciences tutoring/);
  assert.match(home, /Progress you can see/);
  assert.match(home, /<section id="enquiry">/);
  assert.match(about, /<main data-prerendered-page="about">/);
  assert.match(about, /<h1>Understand\. Apply\. Empower\.<\/h1>/);
  assert.match(about, /community-rooted education organisation/);
  assert.match(about, /Learn → Understand → Apply → Teach/);
  assert.match(about, /This is a future ambition, not an existing facility/);
  assert.match(about, /rel="preload" as="style" href="\/react-app-dist\/PublicRoutes\.css\?v=/);
  assert.doesNotMatch(dashboard, /PublicRoutes\.css/);
  assert.match(programs, /<main data-prerendered-page="programs">/);
  assert.match(programs, /In-person tutoring in Cape Town/);
  assert.match(programs, /Contact us for current pricing and package options/);
  assert.equal(fs.existsSync(path.join(root, 'dist', 'guides')), false, 'retired guide shells must not be rebuilt');
  assert.doesNotMatch(dashboard, /data-prerendered-page=/);
  assert.match(dashboard, /<div id="root" class="app-booting"><\/div>/);
});
