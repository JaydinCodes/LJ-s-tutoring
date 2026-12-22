import { test } from 'node:test';
import assert from 'node:assert/strict';
import { courseHandler } from './supabase/functions/moodle-courses/courses.mts';

const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const org = id(1);
const learner = { org, student: id(2), userId: 17, token: 'z'.repeat(32) };
const classes = [4, 3, 5].map(courseId => ({ org, courseId, classId: id(courseId) }));
const config = { site: 'http://moodle', learners: [learner], classes };
const functions = [
  'core_webservice_get_site_info',
  'core_enrol_get_users_courses',
  'core_course_get_contents',
  'gradereport_user_get_grade_items',
];
const site = {
  siteurl: config.site, userid: 17, release: '5.3.2 (Build: 20261207)',
  downloadfiles: 0, uploadfiles: 0, functions: functions.map(name => ({ name })),
};
const courses = [
  { id: 3, visible: 1, fullname: 'Zulu', summary: 'private' },
  { id: 4, visible: 1, fullname: 'Algebra', progress: 80 },
  { id: 5, visible: 0, fullname: 'Hidden' },
  { id: 77, visible: 1, fullname: 'Another class' },
];
const jwt = 'Bearer fictional.access.token';

function scenario(overrides = {}) {
  let localChecks = 0;
  const calls = [];
  const send = async (url, options) => {
    calls.push({ url, options });
    const remote = url.startsWith('http://moodle/');
    if (remote) {
      if (overrides.error) {throw overrides.error;}
      if (overrides.status) {return new Response(null, { status: overrides.status });}
      if (options.body.get('wsfunction') === functions[2]) {return Response.json(overrides.contents ?? []);}
      if (options.body.get('wsfunction') === functions[3]) {return Response.json(overrides.gradebook ?? { usergrades: [] });}
      return Response.json(options.body.get('wsfunction') === functions[0] ? overrides.site ?? site : overrides.courses ?? courses);
    }
    if (url.endsWith('/user')) {
      localChecks++;
      if (overrides.expired) {return new Response(null, { status: 401 });}
      return Response.json({ id: id(110), role: 'authenticated', app_metadata: {
        require_password_change: overrides.temporary === true || (localChecks === 2 && overrides.changed === true),
      } });
    }
    if (url.endsWith('current_profile_role')) {return Response.json(overrides.role ?? 'student');}
    if (url.endsWith('current_active_student_id')) {return Response.json(overrides.inactive ? null : learner.student);}
    if (url.endsWith('current_student_org_id')) {return Response.json(overrides.org ?? org);}
    if (url.includes('class_enrollments?')) {
      return Response.json((overrides.none || (overrides.revoked && localChecks === 2) ? [] : classes)
        .map(row => ({ class_id: row.classId, classes: { status: 'active', organization_id: org } })));
    }
    throw new Error('Unexpected request');
  };
  const handler = courseHandler(overrides.config ?? config, send);
  return {
    calls,
    run: async (body = '{}', headers = {}, method = 'POST') => {
      const result = await handler(new Request('http://edge/', {
        body, method, headers: { 'content-type': 'application/json', authorization: jwt, ...headers },
      }));
      assert.equal(result.headers.get('cache-control'), 'no-store');
      return [result.status, await result.json()];
    },
  };
}

test('projects only visible mapped classes and verifies the user before the course read', async () => {
  const { run, calls } = scenario();
  assert.deepEqual(await run(), [200, { status: 'ready', courses: [
    { classId: id(4), title: 'Algebra' }, { classId: id(3), title: 'Zulu' },
  ] }]);
  const remote = calls.filter(c => c.url.startsWith(config.site + '/'));
  assert.equal(remote.length, 2);
  for (const [index, { url, options }] of remote.entries()) {
    assert.equal(url, config.site + '/webservice/rest/server.php');
    assert.equal(options.method, 'POST');
    assert.equal(options.body.get('wsfunction'), functions[index]);
    assert.equal(options.body.get('wstoken'), learner.token);
    assert.equal(options.headers, undefined);
    assert.equal(options.redirect, 'error');
  }
  assert.equal(remote[1].options.body.get('userid'), '17');
  assert.equal(remote[1].options.body.get('returnusercount'), '0');
  for (const call of calls.filter(c => !remote.includes(c))) {assert.equal(call.options.headers.authorization, jwt);}
});

test('rejects caller-selected identity, scope, method and nonempty or malformed input before I/O', async () => {
  const { run, calls } = scenario();
  for (const invalid of ['[]', 'null', '{', '{"userid":12}', '{"site":"x"}', '{"role":"admin"}', ' '.repeat(129)]) {
    assert.deepEqual(await run(invalid), [400, { status: 'invalid_request' }]);
  }
  assert.equal((await run('{}', {}, 'PUT'))[0], 400);
  assert.equal((await run('{}', { 'content-type': 'text/plain' }))[0], 400);
  assert.equal((await run('{}', { authorization: '' }))[0], 401);
  assert.equal(calls.length, 0);
});

test('rejects expired, temporary, inactive, wrong role, missing or cross-organisation links before Moodle', async () => {
  for (const options of [{ expired: true }, { temporary: true }, { inactive: true }, { role: 'admin' },
    { org: id(10) }, { config: { ...config, learners: [] } }, { config: { ...config, classes: [] } }]) {
    const { run, calls } = scenario(options);
    assert.equal((await run())[0], options.expired ? 401 : 403);
    assert.ok(!calls.some(call => call.url.startsWith(config.site + '/')));
  }
});

test('rejects duplicate and ambiguous links at startup', () => {
  assert.throws(() => courseHandler({ ...config, learners: [learner, { ...learner, student: id(9) }] }));
  assert.throws(() => courseHandler({ ...config, classes: [...classes, { ...classes[0], org: id(9) }] }));
  assert.throws(() => courseHandler({ ...config, site: 'https://unexpected.test' }));
});

test('wrong Moodle principal, site or scope cannot trigger the course read', async () => {
  for (const fields of [{ userid: 19 }, { siteurl: 'http://other' }, { release: '5.0.12' }, { uploadfiles: 1 },
    { downloadfiles: 1 }, { functions: [...site.functions, { name: 'extra' }] }, { exception: 'denied' }]) {
    const { run, calls } = scenario({ site: { ...site, ...fields } });
    assert.ok([403, 503].includes((await run())[0]));
    assert.equal(calls.filter(call => call.url.startsWith(config.site + '/')).length, 1);
  }
});

test('bad data, Moodle HTTP 200 errors, failures and timeouts never yield stale or empty success', async () => {
  for (const error of [{ courses: { exception: 'denied' } }, { courses: [...courses, courses[0]] },
    { courses: [{ ...courses[0], fullname: '<b>unsafe</b>' }] }, { courses: [{ ...courses[0], visible: '1' }] },
    { courses: [{ ...courses[0], fullname: 'Invalid\u0000control' }] },
    { courses: [{ ...courses[0], id: -1 }] }, { status: 429 }, { status: 500 }, { error: new Error('timeout') }]) {
    assert.deepEqual(await scenario(error).run(), [503, { status: 'retry_later' }]);
  }
});

test('honours empty enrolments and revocation while Moodle is responding', async () => {
  for (const options of [{ none: true }, { revoked: true }]) {
    assert.deepEqual(await scenario(options).run(), [200, { status: 'ready', courses: [] }]);
  }
  assert.deepEqual(await scenario({ changed: true }).run(), [403, { status: 'unavailable' }]);
});

const text = 'Use a number line.';
const note = { text, subtopic: 't1-integer-operations' };
const mapping = { ...note, section: 12, module: 47 };
const body = JSON.stringify({ outline: 'grade9-maths-2026' });
const visible = { visible: 1, uservisible: true };
const item = { ...visible, id: 47, visibleoncoursepage: 1, description: text, modname: 'label', url: 'private' };
const section = { ...visible, id: 12, modules: [item] };
const mapped = { ...config, classes: [{ ...classes[0], readings: [mapping] }, ...classes.slice(1)] };
const outline = (overrides = {}) => scenario({ config: mapped, contents: [section], ...overrides });
const empty = [200, { status: 'ready', notes: [] }];

test('only a fixed outline can select a mapped course and reviewed text', async () => {
  const { run, calls } = outline();
  assert.deepEqual(await run('{"outline":"grade9-maths-2026","courseid":4}'), [400, { status: 'invalid_request' }]);
  assert.equal(calls.length, 0);
  assert.deepEqual(await run(body), [200, { status: 'ready', notes: [note] }]);
  const request = calls.filter(call => call.options.body?.get?.('wsfunction') === functions[2]);
  assert.equal(request.length, 1);
  const params = request[0].options.body;
  assert.equal(params.get('courseid'), '4');
  assert.equal(params.get('options[0][name]'), 'excludecontents');
  assert.equal(params.get('options[0][value]'), '1');
});

test('hidden, restricted, stealth, moved and unmapped notes remain absent', async () => {
  for (const fields of [{ visible: 0 }, { uservisible: false }, { uservisible: 1 }, { visibleoncoursepage: 0 },
    { id: 45 }, { modname: 'page' }, { availabilityinfo: 'Requires a grade' }]) {
    const contents = [{ ...section, modules: [{ ...item, ...fields }] }];
    assert.deepEqual(await outline({ contents }).run(body), empty);
  }
  for (const fields of [{ id: 33 }, { visible: 0 }, { uservisible: false }, { uservisible: undefined }]) {
    assert.deepEqual(await outline({ contents: [{ ...section, ...fields }] }).run(body), empty);
  }
});

test('no read outside the intersection and no notes after in-flight revocation', async () => {
  for (const fields of [{ none: true }, { courses: [courses[0]] }, { config }]) {
    const { calls, run } = outline(fields);
    assert.deepEqual(await run(body), empty);
    assert.ok(!calls.some(call => call.options.body?.get?.('wsfunction') === functions[2]));
  }
  assert.deepEqual(await outline({ revoked: true }).run(body), empty);
  assert.deepEqual(await outline({ changed: true }).run(body), [403, { status: 'unavailable' }]);
});

test('unexpected HTML, edits, duplicates and API errors fail closed', async () => {
  for (const contents of [{ exception: 'denied' }, [section, section], [{ ...section, modules: null }],
    ...['<script>bad</script>', 'Unapproved change'].map(description => [{ ...section, modules: [{ ...item, description }] }])]) {
    assert.deepEqual(await outline({ contents }).run(body), [503, { status: 'retry_later' }]);
  }
  const duplicate = { ...config, classes: [{ ...classes[0], readings: [mapping, mapping] }] };
  assert.throws(() => courseHandler(duplicate));
  const ambiguous = { ...config, classes: classes.map(row => ({ ...row, readings: [mapping] })) };
  assert.deepEqual(await outline({ config: ambiguous }).run(body), [403, { status: 'unavailable' }]);
});

const levelGuide = {
  topicCode: 'WHOLE-NUMBERS',
  subtopic: 't1-hcf-lcm',
  level: 3,
  prompt: 'Level 3 Moodle check: Pack 45 apples and 75 pears into identical bags.',
};
const levelMapping = { ...levelGuide, section: 12, module: 59 };
const levelBody = JSON.stringify({ outline: 'grade9-maths-2026', view: 'question-levels' });
const levelItem = { ...visible, id: 59, visibleoncoursepage: 1, description: levelGuide.prompt, modname: 'label' };
const levelSection = { ...visible, id: 12, modules: [levelItem] };
const levelMapped = { ...config, classes: [{ ...classes[0], levelGuides: [levelMapping] }, ...classes.slice(1)] };
const levelScenario = (overrides = {}) => scenario({ config: levelMapped, contents: [levelSection], ...overrides });

test('question-levels view returns only verified Moodle level guides and rejects extra or invalid parameters', async () => {
  const { run, calls } = levelScenario();
  assert.deepEqual(await run('{"outline":"grade9-maths-2026","view":"other"}'), [400, { status: 'invalid_request' }]);
  assert.deepEqual(await run('{"outline":"grade9-maths-2026","view":"question-levels","courseid":4}'), [400, { status: 'invalid_request' }]);
  assert.equal(calls.length, 0);
  assert.deepEqual(await run(levelBody), [200, { status: 'ready', levelGuides: [levelGuide] }]);
});

test('question-levels ignores hidden modules, fails closed on tampered HTML or invalid levels, and honours revocation', async () => {
  const hiddenContents = [{ ...levelSection, modules: [{ ...levelItem, visible: 0 }] }];
  assert.deepEqual(await levelScenario({ contents: hiddenContents }).run(levelBody), [200, { status: 'ready', levelGuides: [] }]);
  const tampered = [{ ...levelSection, modules: [{ ...levelItem, description: '<b>Tampered</b>' }] }];
  assert.deepEqual(await levelScenario({ contents: tampered }).run(levelBody), [503, { status: 'retry_later' }]);
  assert.deepEqual(await levelScenario({ revoked: true }).run(levelBody), [200, { status: 'ready', levelGuides: [] }]);
  assert.deepEqual(await levelScenario({ changed: true }).run(levelBody), [403, { status: 'unavailable' }]);
  assert.throws(() => courseHandler({
    ...config,
    classes: [{ ...classes[0], levelGuides: [{ ...levelMapping, level: 5 }] }],
  }));
});

const gradeMappings = [
  { itemId: 101, title: 'Whole Numbers assignment', marksReleased: true, feedbackReleased: true, reviewedFeedback: 'Clear prime factor trees.' },
  { itemId: 102, title: 'Integers sign check', marksReleased: true, feedbackReleased: false, reviewedFeedback: 'Private tutor note' },
  { itemId: 103, title: 'Exponents draft', marksReleased: false, feedbackReleased: false, reviewedFeedback: 'Draft note' },
  { itemId: 104, title: 'Patterns feedback only', marksReleased: false, feedbackReleased: true, reviewedFeedback: 'Check step 4.' },
];
const gradeBody = JSON.stringify({ view: 'gradebook' });
const gradePayload = {
  usergrades: [{
    userid: learner.userId,
    gradeitems: [
      { id: 101, graderaw: 18, grademax: 20, feedback: '<div class="no-overflow">Clear prime factor trees.</div>', hidden: 0 },
      { id: 102, graderaw: 0, grademax: 10, feedback: 'Private tutor note', hidden: 0 },
      { id: 103, graderaw: 15, grademax: 20, feedback: 'Draft note', hidden: 0 },
      { id: 104, graderaw: 14, grademax: 20, feedback: 'Check step 4.', hidden: 0 },
      { id: 105, graderaw: 19, grademax: 20, feedback: 'Hidden', hidden: 1 },
      { id: 106, graderaw: 17, grademax: 20, feedback: 'Unmapped', hidden: 0 },
    ],
  }],
};
const gradeConfig = { ...config, classes: [{ ...classes[0], gradeItems: gradeMappings }, ...classes.slice(1)] };
const gradeScenario = (overrides = {}) => scenario({ config: gradeConfig, gradebook: gradePayload, ...overrides });

test('gradebook view enforces independent mark/feedback release, genuine zero, and redacts hidden/unreleased items', async () => {
  const { run, calls } = gradeScenario();
  assert.deepEqual(await run('{"view":"gradebook","userid":17}'), [400, { status: 'invalid_request' }]);
  assert.equal(calls.length, 0);
  const [status, payload] = await run(gradeBody);
  assert.equal(status, 200);
  assert.equal(payload.status, 'ready');
  assert.deepEqual(payload.gradebook, [
    {
      classId: id(4), itemId: 101, title: 'Whole Numbers assignment',
      marksObtained: 18, marksAvailable: 20, percentage: 90, marksReleased: true,
      feedback: 'Clear prime factor trees.', feedbackReleased: true,
    },
    {
      classId: id(4), itemId: 102, title: 'Integers sign check',
      marksObtained: 0, marksAvailable: 10, percentage: 0, marksReleased: true,
      feedback: null, feedbackReleased: false,
    },
    {
      classId: id(4), itemId: 104, title: 'Patterns feedback only',
      marksObtained: null, marksAvailable: null, percentage: null, marksReleased: false,
      feedback: 'Check step 4.', feedbackReleased: true,
    },
  ]);
  assert.doesNotMatch(JSON.stringify(payload), /Private tutor note|Draft note|Hidden|Unmapped/);
});

test('gradebook fails closed on cross-user rows, tampered feedback HTML, out-of-range scores, and revocation', async () => {
  const crossUser = { usergrades: [{ ...gradePayload.usergrades[0], userid: 999 }] };
  assert.deepEqual(await gradeScenario({ gradebook: crossUser }).run(gradeBody), [503, { status: 'retry_later' }]);
  const tamperedFeedback = {
    usergrades: [{
      userid: learner.userId,
      gradeitems: [{ id: 101, graderaw: 18, grademax: 20, feedback: '<script>xss()</script>', hidden: 0 }],
    }],
  };
  assert.deepEqual(await gradeScenario({ gradebook: tamperedFeedback }).run(gradeBody), [503, { status: 'retry_later' }]);
  const invalidScore = {
    usergrades: [{
      userid: learner.userId,
      gradeitems: [{ id: 101, graderaw: 25, grademax: 20, feedback: 'Clear prime factor trees.', hidden: 0 }],
    }],
  };
  assert.deepEqual(await gradeScenario({ gradebook: invalidScore }).run(gradeBody), [503, { status: 'retry_later' }]);
  assert.deepEqual(await gradeScenario({ revoked: true }).run(gradeBody), [200, { status: 'ready', gradebook: [] }]);
  assert.deepEqual(await gradeScenario({ changed: true }).run(gradeBody), [403, { status: 'unavailable' }]);
});
