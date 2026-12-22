const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

const root = path.resolve(__dirname, '..', '..');
const read = (...segments) => fs.readFileSync(path.join(root, ...segments), 'utf8');

function loadProductionHandlerModule() {
  const sourcePath = path.join(root, 'supabase', 'functions', 'moodle-courses', 'handler.ts');
  const source = fs.readFileSync(sourcePath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: sourcePath,
  });
  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', transpiled.outputText);
  fn(mod.exports, require, mod);
  return mod.exports;
}

const {
  createProductionMoodleHandler,
  normalizeHttpsMoodleBaseUrl,
} = loadProductionHandlerModule();

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const STUDENT_ID = '22222222-2222-4222-8222-222222222222';
const CLASS_ID = '33333333-3333-4333-8333-333333333333';
const USER_UID = '44444444-4444-4444-8444-444444444444';
const VALID_JWT = 'Bearer header.payload.signature';
const MOODLE_ORIGIN = 'https://moodle.projectodysseus.live';
const SUPABASE_ORIGIN = 'https://example.supabase.co';
const VALID_TOKEN = 'AbCdEf1234567890AbCdEf1234567890';

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function makeMockTransport(overrides = {}) {
  const state = {
    callerCalls: 0,
    moodleCalls: 0,
    role: 'student',
    requirePasswordChange: false,
    classesBefore: [CLASS_ID],
    classesAfter: [CLASS_ID],
    tokenExpiresAt: '2099-01-01T00:00:00.000Z',
    siteDownloadFiles: 0,
    siteFunctions: [
      { name: 'core_webservice_get_site_info' },
      { name: 'core_enrol_get_users_courses' },
      { name: 'core_course_get_contents' },
      { name: 'gradereport_user_get_grade_items' },
    ],
    gradebookUserId: 42,
    noteHtml: '<div class="no-overflow">Use prime factors to find the HCF.</div>',
    feedbackHtml: '<div class="no-overflow">Strong factor tree method.</div>',
    ...overrides,
  };

  const transport = async (url, options = {}) => {
    const parsed = new URL(url);

    if (parsed.origin === SUPABASE_ORIGIN) {
      if (parsed.pathname === '/auth/v1/user') {
        state.callerCalls += 1;
        return jsonResponse({
          id: USER_UID,
          role: 'authenticated',
          app_metadata: { require_password_change: state.requirePasswordChange },
        });
      }
      if (parsed.pathname === '/rest/v1/rpc/current_profile_role') {
        return jsonResponse(state.role);
      }
      if (parsed.pathname === '/rest/v1/rpc/current_active_student_id') {
        return jsonResponse(state.role === 'student' ? STUDENT_ID : null);
      }
      if (parsed.pathname === '/rest/v1/rpc/current_student_org_id') {
        return jsonResponse(state.role === 'student' ? ORG_ID : null);
      }
      if (parsed.pathname === '/rest/v1/class_enrollments') {
        const classes = state.callerCalls <= 1 ? state.classesBefore : state.classesAfter;
        return jsonResponse(
          classes.map((classId) => ({
            class_id: classId,
            classes: { organization_id: ORG_ID, status: 'active' },
          })),
        );
      }
      if (parsed.pathname === '/rest/v1/rpc/get_moodle_learner_context') {
        return jsonResponse({
          learner: {
            org: ORG_ID,
            student: STUDENT_ID,
            userId: 42,
            token: VALID_TOKEN,
            expiresAt: state.tokenExpiresAt,
          },
          classes: [
            {
              org: ORG_ID,
              classId: CLASS_ID,
              courseId: 7,
              readings: [
                {
                  section: 10,
                  module: 101,
                  subtopic: 'hcf-lcm-factors',
                  text: 'Use prime factors to find the HCF.',
                },
              ],
              levelGuides: [
                {
                  section: 10,
                  module: 102,
                  topicCode: 'G9-WHOLE-NUMBERS',
                  subtopic: 'hcf-lcm-factors',
                  level: 3,
                  prompt: 'Compare two packing sizes using prime factors.',
                },
              ],
              gradeItems: [
                {
                  itemId: 501,
                  title: 'Term 1 HCF Check',
                  marksReleased: true,
                  feedbackReleased: true,
                  reviewedFeedback: 'Strong factor tree method.',
                },
                {
                  itemId: 502,
                  title: 'Diagnostic Zero Item',
                  marksReleased: true,
                  feedbackReleased: false,
                  reviewedFeedback: '',
                },
                {
                  itemId: 503,
                  title: 'Feedback Only Coaching Note',
                  marksReleased: false,
                  feedbackReleased: true,
                  reviewedFeedback: 'Strong factor tree method.',
                },
                {
                  itemId: 504,
                  title: 'Unreleased Draft Test',
                  marksReleased: false,
                  feedbackReleased: false,
                  reviewedFeedback: 'Do not leak.',
                },
              ],
            },
          ],
        });
      }
    }

    if (parsed.origin === MOODLE_ORIGIN && parsed.pathname === '/webservice/rest/server.php') {
      state.moodleCalls += 1;
      const params = new URLSearchParams(options.body.toString());
      const fnName = params.get('wsfunction');
      if (fnName === 'core_webservice_get_site_info') {
        return jsonResponse({
          siteurl: MOODLE_ORIGIN,
          userid: 42,
          release: '5.3.2 (Build: 20260401)',
          downloadfiles: state.siteDownloadFiles,
          uploadfiles: 0,
          functions: state.siteFunctions,
        });
      }
      if (fnName === 'core_enrol_get_users_courses') {
        return jsonResponse([
          { id: 7, fullname: 'Grade 9 Mathematics', visible: 1 },
          { id: 8, fullname: 'Hidden Course', visible: 0 },
          { id: 9, fullname: 'Unmapped Course', visible: 1 },
        ]);
      }
      if (fnName === 'core_course_get_contents') {
        return jsonResponse([
          {
            id: 10,
            visible: 1,
            uservisible: true,
            modules: [
              {
                id: 101,
                modname: 'label',
                visible: 1,
                uservisible: true,
                visibleoncoursepage: 1,
                description: state.noteHtml,
              },
              {
                id: 102,
                modname: 'label',
                visible: 1,
                uservisible: true,
                visibleoncoursepage: 1,
                description: '<div class="no-overflow">Compare two packing sizes using prime factors.</div>',
              },
            ],
          },
        ]);
      }
      if (fnName === 'gradereport_user_get_grade_items') {
        return jsonResponse({
          usergrades: [
            {
              userid: state.gradebookUserId,
              gradeitems: [
                { id: 501, graderaw: 16, grademax: 20, feedback: state.feedbackHtml, hidden: 0 },
                { id: 502, graderaw: 0, grademax: 10, feedback: '', hidden: 0 },
                { id: 503, graderaw: 9, grademax: 10, feedback: state.feedbackHtml, hidden: 0 },
                { id: 504, graderaw: 19, grademax: 20, feedback: 'Do not leak.', hidden: 0 },
              ],
            },
          ],
        });
      }
    }

    throw new Error(`Unexpected fetch URL: ${url}`);
  };

  return { transport, state };
}

function makeRequest(body = {}, headers = {}, url = 'https://example.supabase.co/functions/v1/moodle-courses', method = 'POST') {
  return new Request(url, {
    method,
    headers: {
      authorization: VALID_JWT,
      'content-type': 'application/json',
      ...headers,
    },
    body: method === 'POST' ? JSON.stringify(body) : undefined,
  });
}

test('normalizeHttpsMoodleBaseUrl accepts only public HTTPS origins', () => {
  assert.equal(normalizeHttpsMoodleBaseUrl('https://moodle.projectodysseus.live/'), 'https://moodle.projectodysseus.live');
  assert.equal(normalizeHttpsMoodleBaseUrl(''), null);
  assert.equal(normalizeHttpsMoodleBaseUrl('http://moodle.projectodysseus.live'), null);
  assert.equal(normalizeHttpsMoodleBaseUrl('https://localhost:8443'), null);
  assert.equal(normalizeHttpsMoodleBaseUrl('https://127.0.0.1'), null);
  assert.equal(normalizeHttpsMoodleBaseUrl('https://169.254.169.254'), null);
  assert.equal(normalizeHttpsMoodleBaseUrl('https://10.0.0.5'), null);
  assert.equal(normalizeHttpsMoodleBaseUrl('https://user:pass@moodle.projectodysseus.live'), null);
  assert.equal(normalizeHttpsMoodleBaseUrl('https://moodle.projectodysseus.live/moodle'), null);
});

test('production moodle-courses handler enforces CORS, input validation, caller auth before config, and fail-closed 503 when unset', async () => {
  const { transport, state } = makeMockTransport();
  const baseConfig = {
    supabaseUrl: SUPABASE_ORIGIN,
    supabaseAnonKey: 'anon-key',
    serviceRoleKey: 'service-role-key',
    moodleBaseUrl: '',
  };
  const handler = createProductionMoodleHandler(baseConfig, transport);

  // OPTIONS preflight
  const preflight = await handler(new Request('https://example.supabase.co/functions/v1/moodle-courses', { method: 'OPTIONS' }));
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('cache-control'), 'no-store');

  // Query string rejected before I/O
  const withQuery = await handler(makeRequest({}, {}, 'https://example.supabase.co/functions/v1/moodle-courses?student=1'));
  assert.equal(withQuery.status, 400);

  // Missing bearer rejected
  const noAuth = await handler(new Request('https://example.supabase.co/functions/v1/moodle-courses', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  }));
  assert.equal(noAuth.status, 401);

  // Wrong role rejected with 403 even when MOODLE_BASE_URL is unset
  state.role = 'tutor';
  const wrongRole = await handler(makeRequest({}));
  assert.equal(wrongRole.status, 403);
  assert.deepEqual(await wrongRole.json(), { status: 'unavailable' });

  // Active student fails closed with 503 when MOODLE_BASE_URL is unset
  state.role = 'student';
  const unconfigured = await handler(makeRequest({}));
  assert.equal(unconfigured.status, 503);
  assert.deepEqual(await unconfigured.json(), { status: 'retry_later' });
  assert.equal(state.moodleCalls, 0);
});

test('production moodle-courses serves all 4 read-only views and enforces genuine-zero and independent release gates', async () => {
  const { transport } = makeMockTransport();
  const handler = createProductionMoodleHandler({
    supabaseUrl: SUPABASE_ORIGIN,
    supabaseAnonKey: 'anon-key',
    serviceRoleKey: 'service-role-key',
    moodleBaseUrl: MOODLE_ORIGIN,
  }, transport);

  const coursesRes = await handler(makeRequest({}));
  assert.equal(coursesRes.status, 200);
  assert.deepEqual(await coursesRes.json(), {
    status: 'ready',
    courses: [{ classId: CLASS_ID, title: 'Grade 9 Mathematics' }],
  });

  const notesRes = await handler(makeRequest({ outline: 'grade9-maths-2026' }));
  assert.equal(notesRes.status, 200);
  assert.deepEqual(await notesRes.json(), {
    status: 'ready',
    notes: [{ subtopic: 'hcf-lcm-factors', text: 'Use prime factors to find the HCF.' }],
  });

  const guidesRes = await handler(makeRequest({ outline: 'grade9-maths-2026', view: 'question-levels' }));
  assert.equal(guidesRes.status, 200);
  assert.deepEqual(await guidesRes.json(), {
    status: 'ready',
    levelGuides: [{
      topicCode: 'G9-WHOLE-NUMBERS',
      subtopic: 'hcf-lcm-factors',
      level: 3,
      prompt: 'Compare two packing sizes using prime factors.',
    }],
  });

  const gradebookRes = await handler(makeRequest({ view: 'gradebook' }));
  assert.equal(gradebookRes.status, 200);
  assert.deepEqual(await gradebookRes.json(), {
    status: 'ready',
    gradebook: [
      {
        classId: CLASS_ID,
        itemId: 501,
        title: 'Term 1 HCF Check',
        marksObtained: 16,
        marksAvailable: 20,
        percentage: 80,
        marksReleased: true,
        feedback: 'Strong factor tree method.',
        feedbackReleased: true,
      },
      {
        classId: CLASS_ID,
        itemId: 502,
        title: 'Diagnostic Zero Item',
        marksObtained: 0,
        marksAvailable: 10,
        percentage: 0,
        marksReleased: true,
        feedback: null,
        feedbackReleased: false,
      },
      {
        classId: CLASS_ID,
        itemId: 503,
        title: 'Feedback Only Coaching Note',
        marksObtained: null,
        marksAvailable: null,
        percentage: null,
        marksReleased: false,
        feedback: 'Strong factor tree method.',
        feedbackReleased: true,
      },
    ],
  });
});

test('production moodle-courses fails closed on expired token, HTML tampering, cross-user gradebook, over-privileged Moodle, and mid-flight revocation', async () => {
  // 1. Expired learner token
  const expired = makeMockTransport({ tokenExpiresAt: '2020-01-01T00:00:00.000Z' });
  const expiredHandler = createProductionMoodleHandler({
    supabaseUrl: SUPABASE_ORIGIN,
    supabaseAnonKey: 'anon-key',
    serviceRoleKey: 'service-role-key',
    moodleBaseUrl: MOODLE_ORIGIN,
  }, expired.transport);
  const expiredRes = await expiredHandler(makeRequest({}));
  assert.equal(expiredRes.status, 403);
  assert.equal(expired.state.moodleCalls, 0);

  // 2. HTML tampering in Moodle study note
  const tampered = makeMockTransport({ noteHtml: '<script>alert(1)</script>' });
  const tamperedHandler = createProductionMoodleHandler({
    supabaseUrl: SUPABASE_ORIGIN,
    supabaseAnonKey: 'anon-key',
    serviceRoleKey: 'service-role-key',
    moodleBaseUrl: MOODLE_ORIGIN,
  }, tampered.transport);
  const tamperedRes = await tamperedHandler(makeRequest({ outline: 'grade9-maths-2026' }));
  assert.equal(tamperedRes.status, 503);

  // 3. Cross-user gradebook row
  const crossUser = makeMockTransport({ gradebookUserId: 999 });
  const crossUserHandler = createProductionMoodleHandler({
    supabaseUrl: SUPABASE_ORIGIN,
    supabaseAnonKey: 'anon-key',
    serviceRoleKey: 'service-role-key',
    moodleBaseUrl: MOODLE_ORIGIN,
  }, crossUser.transport);
  const crossUserRes = await crossUserHandler(makeRequest({ view: 'gradebook' }));
  assert.equal(crossUserRes.status, 503);

  // 4. Over-privileged Moodle site
  const overPriv = makeMockTransport({ siteDownloadFiles: 1 });
  const overPrivHandler = createProductionMoodleHandler({
    supabaseUrl: SUPABASE_ORIGIN,
    supabaseAnonKey: 'anon-key',
    serviceRoleKey: 'service-role-key',
    moodleBaseUrl: MOODLE_ORIGIN,
  }, overPriv.transport);
  const overPrivRes = await overPrivHandler(makeRequest({}));
  assert.equal(overPrivRes.status, 503);

  // 5. Mid-flight class unenrolment caught by post-call verification
  const revoked = makeMockTransport({ classesBefore: [CLASS_ID], classesAfter: [] });
  const revokedHandler = createProductionMoodleHandler({
    supabaseUrl: SUPABASE_ORIGIN,
    supabaseAnonKey: 'anon-key',
    serviceRoleKey: 'service-role-key',
    moodleBaseUrl: MOODLE_ORIGIN,
  }, revoked.transport);
  const revokedRes = await revokedHandler(makeRequest({ view: 'gradebook' }));
  assert.equal(revokedRes.status, 200);
  assert.deepEqual(await revokedRes.json(), { status: 'ready', gradebook: [] });
});

test('Supabase migration and ops/moodle hosting kit enforce private schema isolation and least-privilege Moodle config', () => {
  const migration = read('supabase', 'migrations', '20261222193000_moodle_live_integration_links.sql');
  assert.match(migration, /create schema if not exists private;/i);
  assert.match(migration, /revoke all on schema private\s+from public, anon, authenticated, service_role;/i);
  for (const table of [
    'private.moodle_learner_links',
    'private.moodle_learner_tokens',
    'private.moodle_class_links',
    'private.moodle_resource_mappings',
    'private.moodle_grade_item_mappings',
  ]) {
    assert.ok(migration.includes(`alter table ${table} enable row level security;`), `RLS must be enabled on ${table}`);
  }
  assert.match(migration, /set search_path = pg_catalog/i);
  assert.match(migration, /service_role_jwt_required/);
  assert.match(migration, /grant execute on function public\.get_moodle_learner_context\(uuid, uuid, uuid\[\]\)\s+to service_role;/i);

  const compose = read('ops', 'moodle', 'docker-compose.production.yml');
  assert.match(compose, /caddy:2\.9-alpine/);
  assert.match(compose, /moodlehq\/moodle-php-apache:8\.3/);
  assert.match(compose, /postgres:17-alpine/);
  assert.match(compose, /internal:\s*true/);
  assert.doesNotMatch(compose, /5432:5432/, 'PostgreSQL must never be published to the host');
  assert.doesNotMatch(compose, /postgres:\/\/[^@\s]+@/, 'Compose must not embed password URI strings');

  const php = read('ops', 'moodle', 'provision-service.php');
  assert.match(php, /strpos\(\(string\)\$CFG->wwwroot, 'https:\/\/'\) !== 0/);
  assert.match(php, /'restrictedusers' => 1/);
  assert.match(php, /'downloadfiles' => 0/);
  assert.match(php, /'uploadfiles' => 0/);
  for (const capability of [
    'moodle/course:viewparticipants',
    'moodle/course:viewhiddencourses',
    'moodle/course:viewhiddenactivities',
    'moodle/grade:viewall',
  ]) {
    assert.ok(php.includes(capability), `provision-service.php must prohibit ${capability}`);
  }
});
