import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { docker } from './docker.mjs';
import { sql } from './migrate.mjs';

export function moodle(env, action) {
  return docker(env, ['exec', '-T', '-u', 'www-data', 'moodle', 'php', '/fixture/fixture.php', action]);
}

export function client(env, input) {
  // Bootstrap is a one-off process. It does not require the Storage API to stay up after migrations.
  const args = input.seed
    ? ['run', '--rm', '--no-deps', '-T', '--entrypoint', 'node', 'storage', '/proof/client.mjs']
    : ['exec', '-T', 'probe', 'node', '/proof/client.mjs'];
  const data = docker(env, args, JSON.stringify(input));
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
    readings: key === 'alfa' ? site.readings : [],
    levelGuides: key === 'alfa' ? (site.levelGuides ?? []) : [],
    gradeItems: key === 'alfa' ? (site.gradeItems ?? []) : [],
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
  function expect(label, code, status, payload, args = {}) {
    const result = client(env, { label, password, ...args });
    const field = args.body?.view === 'gradebook'
      ? 'gradebook'
      : args.body?.view === 'question-levels'
        ? 'levelGuides'
        : args.body?.outline
          ? 'notes'
          : 'courses';
    const expected = { code, cache: 'no-store', data: { status, ...(payload ? { [field]: payload } : {}) } };
    // A failed comparison must not print unexpected remote fields.
    try {
      assert.deepEqual(result, expected);
    } catch {
      throw new Error('Unexpected response in case ' + (count + 1) + ' (' + label + '), HTTP ' + result.code + ', count ' + result.data?.[field]?.length);
    }
    count++;
    return result.data;
  }
  const course = label => ({ classId: portal.classes[label].classId, title: 'Grade 9 Mathematics' });
  const extra = { classId: portal.classes.extra.classId, title: 'Fixture extra' };

  // A rejected bearer only proves the Edge entrypoint is up. Initialise the fresh
  // Moodle web runtime before measuring authenticated requests against the normal deadline.
  docker(env, ['exec', '-T', 'probe', 'node', '-e',
    "fetch('http://moodle/login/index.php', { signal: AbortSignal.timeout(60000) })" +
    '.then(async r => { await r.body?.cancel(); if (!r.ok) process.exitCode = 1; })']);
  await startEdge(env, links);
  const readiness = client(env, { label: 'alfa', password });
  if (readiness.code === 503 && readiness.data?.status === 'retry_later') {
    process.stdout.write('Fresh upstream is still starting. Checking the full course response next.\n');
    await wait(1000);
  } else {
    assert.equal(readiness.code, 200);
  }
  expect('alfa', 200, 'ready', [extra, course('alfa')]);
  expect('bravo', 200, 'ready', [course('bravo')]);
  expect('peer', 200, 'ready', []);
  for (const label of ['pending', 'temporary', 'inactive', 'suspended', 'unlinked', 'tutor', 'admin', 'parent', 'ngo_partner']) {
    expect(label, 403, 'unavailable');
  }
  expect('missing', 401, 'unauthenticated', undefined, { invalid: true });
  expect('alfa', 400, 'invalid_request', undefined, { body: { userid: 999 } });
  process.stdout.write('Independent sign-ins, restricted roles and class visibility passed' + '\n');

  const request = { body: { outline: 'grade9-maths-2026' } };
  const approved = JSON.parse(readFileSync(new URL('./moodle/notes.json', import.meta.url), 'utf8'));
  const notes = Object.entries(approved).map(([subtopic, text]) => ({ subtopic, text }));
  const response = expect('alfa', 200, 'ready', notes, request);
  // Optional Playwright parent receives only the exact allowlisted response after comparison.
  if (process.argv[3] === '--browser' && process.send) {process.send(response);}
  expect('bravo', 200, 'ready', [], request);
  expect('peer', 200, 'ready', [], request);
  expect('tutor', 403, 'unavailable', undefined, request);
  expect('alfa', 400, 'invalid_request', undefined, { body: { ...request.body, courseid: 1 } });
  process.stdout.write(notes.length + ' reviewed ATP notes matched the Moodle response' + '\n');

  const levelRequest = { body: { outline: 'grade9-maths-2026', view: 'question-levels' } };
  const approvedGuides = JSON.parse(readFileSync(new URL('./moodle/level-guides.json', import.meta.url), 'utf8'));
  expect('alfa', 200, 'ready', approvedGuides, levelRequest);
  expect('bravo', 200, 'ready', [], levelRequest);
  expect('peer', 200, 'ready', [], levelRequest);
  expect('tutor', 403, 'unavailable', undefined, levelRequest);
  process.stdout.write(approvedGuides.length + ' reviewed Level 1–4 guides matched the Moodle response' + '\n');

  const gradebookRequest = { body: { view: 'gradebook' } };
  const alfaGrades = client(env, { label: 'alfa', password, ...gradebookRequest });
  assert.equal(alfaGrades.code, 200);
  assert.equal(alfaGrades.data?.status, 'ready');
  assert.equal(alfaGrades.data?.gradebook?.length, 3);
  const zeroRow = alfaGrades.data.gradebook.find(row => row.title === 'Integers sign check');
  assert.equal(zeroRow?.marksObtained, 0);
  assert.equal(zeroRow?.percentage, 0);
  assert.equal(zeroRow?.feedback, null);
  const feedbackOnlyRow = alfaGrades.data.gradebook.find(row => row.title === 'Patterns investigation note');
  assert.equal(feedbackOnlyRow?.marksObtained, null);
  assert.equal(feedbackOnlyRow?.marksReleased, false);
  assert.ok(feedbackOnlyRow?.feedbackReleased && feedbackOnlyRow?.feedback);
  assert.ok(!alfaGrades.data.gradebook.some(row => row.title.includes('draft') || row.title.includes('Hidden') || row.title.includes('Unmapped')));
  expect('bravo', 200, 'ready', [], gradebookRequest);
  expect('peer', 200, 'ready', [], gradebookRequest);
  expect('tutor', 403, 'unavailable', undefined, gradebookRequest);
  expect('alfa', 400, 'invalid_request', undefined, { body: { view: 'gradebook', userid: 1 } });
  process.stdout.write('Moodle 4 gradebook release and redaction checks passed' + '\n');

  const swapped = structuredClone(links);
  const [first, second] = swapped.learners;
  [first.token, second.token] = [second.token, first.token];
  await startEdge(env, swapped);
  expect('alfa', 403, 'unavailable', undefined, request);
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
  expect('alfa', 200, 'ready', [], request);
  expect('alfa', 200, 'ready', []);
  expect('bravo', 200, 'ready', [course('bravo')]);
  assert.equal(moodle(env, 'revoke'), 'revoked');
  expect('bravo', 503, 'retry_later');
  expect('bravo', 503, 'retry_later', undefined, request);
  process.stdout.write(count + ' live sandbox checks passed, including Moodle revocation' + '\n');
}
