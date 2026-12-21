import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { docker } from './docker.mjs';
import { sql } from './migrate.mjs';

export function moodle(env, action) {
  return docker(env, ['exec', '-T', '-u', 'www-data', 'moodle', 'php', '/fixture/fixture.php', action]);
}

export function client(env, input) {
  const data = docker(env, ['exec', '-T', input.seed ? 'storage' : 'probe', 'node', '/proof/client.mjs'],
    JSON.stringify(input));
  const result = JSON.parse(data);
  if (result.failure) {throw new Error('Local fixture client failed');}
  return result;
}

export function link(portal, site) {
  const learners = Object.entries(site.learners).map(([key, principal]) => ({
    ...portal.students[key], ...principal,
  }));
  const classes = Object.entries(site.classes).map(([key, courseId]) => ({
    ...portal.classes[key], courseId,
  }));
  return { site: 'http://moodle', learners, classes };
}

export async function startEdge(env, links) {
  env.MOODLE_FIXTURE = JSON.stringify(links);
  docker(env, ['up', '-d', '--force-recreate', 'edge']);
  for (let n = 0; n < 10; n++) {
    try {
      if (client(env, { invalid: true }).code === 401) {return;}
    } catch {
      // Runtime may still be loading the entrypoint.
    }
    await wait(500);
  }
  throw new Error('Edge service failed readiness check');
}

export async function verify(env, portal, links, password) {
  let count = 0;
  function expect(label, code, status, courses, args = {}) {
    const result = client(env, { label, password, ...args });
    const expected = { code, cache: 'no-store', data: { status, ...(courses && { courses }) } };
    // A failed comparison must not print unexpected remote fields.
    try {
      assert.deepEqual(result, expected);
    } catch {
      throw new Error('Unexpected response in case ' + (count + 1) + ' (' + label + '), HTTP ' + result.code);
    }
    count++;
  }
  const course = label => ({ classId: portal.classes[label].classId, title: 'Grade 9 Mathematics' });
  const extra = { classId: portal.classes.extra.classId, title: 'Fixture extra' };

  await startEdge(env, links);
  expect('alfa', 200, 'ready', [extra, course('alfa')]);
  expect('bravo', 200, 'ready', [course('bravo')]);
  expect('peer', 200, 'ready', []);
  for (const label of ['pending', 'temporary', 'inactive', 'suspended', 'unlinked', 'tutor', 'admin', 'parent', 'ngo_partner']) {
    expect(label, 403, 'unavailable');
  }
  expect('missing', 401, 'unauthenticated', undefined, { invalid: true });
  expect('alfa', 400, 'invalid_request', undefined, { body: { userid: 999 } });
  process.stdout.write('Independent sign-ins, restricted roles and class visibility passed' + '\n');

  const swapped = structuredClone(links);
  const [first, second] = swapped.learners;
  [first.token, second.token] = [second.token, first.token];
  await startEdge(env, swapped);
  expect('alfa', 403, 'unavailable');
  await startEdge(env, links);

  // Only generated UUIDs from the just-created fixture enter this local SQL.
  const classId = portal.classes.extra.classId;
  assert.match(classId, /^[a-f0-9-]{36}$/);
  const changed = sql(env, "update public.class_enrollments set status = 'inactive' where class_id = '" +
    classId + "' returning class_id;");
  assert.equal(changed, classId);
  expect('alfa', 200, 'ready', [course('alfa')]);
  assert.equal(moodle(env, 'suspend'), 'suspended');
  expect('alfa', 200, 'ready', []);
  expect('bravo', 200, 'ready', [course('bravo')]);
  assert.equal(moodle(env, 'revoke'), 'revoked');
  expect('bravo', 503, 'retry_later');
  process.stdout.write(count + ' live sandbox checks passed, including Moodle revocation' + '\n');
}
