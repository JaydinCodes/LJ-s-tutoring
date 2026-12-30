const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { loadMoodleModule } = require('./load-moodle-module.cjs');

const root = path.resolve(__dirname, '..', '..');
const read = (...segments) => fs.readFileSync(path.join(root, ...segments), 'utf8');

const { createAdminMoodleSyncHandler, extractPlainTextFromMoodleHtml } = loadMoodleModule('admin-moodle-sync/handler.ts');

const SUPABASE = 'https://example.supabase.co';
const MOODLE = 'https://moodle.projectodysseus.live';
const ADMIN_UID = '11111111-1111-4111-8111-111111111111';
const ADMIN_PID = '22222222-2222-4222-8222-222222222222';
const ORG_ID = '33333333-3333-4333-8333-333333333333';
const CLASS_ID = '44444444-4444-4444-8444-444444444444';
const STUDENT_ID = '55555555-5555-4555-8555-555555555555';

function jsonRes(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function makeReq(body, token = 'valid.jwt.token') {
  return new Request(`${SUPABASE}/functions/v1/admin-moodle-sync`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

test('extractPlainTextFromMoodleHtml normalises formatting and rejects scripts', () => {
  assert.equal(
    extractPlainTextFromMoodleHtml('<div class="no-overflow"><p>Check&nbsp;<strong>prime</strong> factors &amp; HCF.</p></div>'),
    'Check prime factors & HCF.',
  );
  assert.equal(extractPlainTextFromMoodleHtml('<script>alert(1)</script>Safe'), '');
});

test('admin-moodle-sync enforces active admin auth before checking Moodle config and handles overview/sync/discover/publish cleanly', async () => {
  const calls = [];
  let role = 'student';
  let moodleConfigured = true;

  const transport = async (url, options = {}) => {
    const parsed = new URL(url);
    calls.push(`${parsed.origin}${parsed.pathname}`);

    if (parsed.origin === SUPABASE) {
      if (parsed.pathname === '/auth/v1/user') {
        return jsonRes({ id: ADMIN_UID });
      }
      if (parsed.pathname === '/rest/v1/profiles') {
        if (parsed.searchParams.has('email')) {
          assert.equal(parsed.searchParams.get('email'), 'ilike.thabo@example.test');
          assert.equal(parsed.searchParams.get('role'), 'in.(admin,tutor)');
          return jsonRes([]);
        }
        return jsonRes([{ id: ADMIN_PID, role, account_status: 'active' }]);
      }
      if (parsed.pathname === '/rest/v1/organization_members') {
        assert.equal(parsed.searchParams.get('profile_id'), `eq.${ADMIN_PID}`);
        assert.equal(parsed.searchParams.get('status'), 'eq.active');
        return jsonRes([{ organization_id: ORG_ID }]);
      }
      if (parsed.pathname === '/rest/v1/rpc/admin_moodle_get_sync_state') {
        assert.deepEqual(JSON.parse(options.body), { p_organization_ids: [ORG_ID] });
        return jsonRes({
          classLinks: [{ id: 'cl-1', organizationId: ORG_ID, classId: CLASS_ID, moodleCourseId: 2, status: 'active' }],
          learnerLinks: [],
          resourceMappings: [],
          gradeItemMappings: [],
        });
      }
      if (parsed.pathname === '/rest/v1/class_enrollments') {
        return jsonRes([{
          student_id: STUDENT_ID,
          students: {
            id: STUDENT_ID,
            organization_id: ORG_ID,
            status: 'active',
            profile_id: '66666666-6666-4666-8666-666666666666',
            profiles: { full_name: 'Thabo Mokoena', email: 'thabo@example.test' },
          },
        }]);
      }
      if (parsed.pathname.startsWith('/rest/v1/rpc/admin_moodle_upsert_')) {
        return jsonRes({ ok: true });
      }
      if (parsed.pathname === '/rest/v1/audit_log') {
        return jsonRes({});
      }
    }

    if (parsed.origin === MOODLE && parsed.pathname === '/webservice/rest/server.php') {
      const params = new URLSearchParams(options.body.toString());
      const fn = params.get('wsfunction');
      if (fn === 'core_webservice_get_site_info') {
        return jsonRes({ sitename: 'Odysseus', release: '5.3.2', siteurl: MOODLE });
      }
      if (fn === 'core_course_get_courses') {
        return jsonRes([{ id: 1, fullname: 'Site' }, { id: 2, fullname: 'Grade 9 Maths', shortname: 'g9m', visible: 1 }]);
      }
      if (fn === 'core_user_get_users') {
        return jsonRes({ users: [] });
      }
      if (fn === 'core_user_create_users') {
        return jsonRes([{ id: 7 }]);
      }
      if (fn === 'enrol_manual_enrol_users') {
        return jsonRes(null);
      }
      if (fn === 'local_odysseus_sync_issue_learner_token') {
        return jsonRes({ userid: 7, token: 'SecretToken12345678901234567890', expiresat: '2027-01-22T00:00:00Z' });
      }
      if (fn === 'core_course_get_contents') {
        return jsonRes([{
          id: 11,
          name: 'General',
          visible: 1,
          modules: [{ id: 21, modname: 'label', visible: 1, name: 'HCF', description: '<p>Check prime factors twice.</p>' }],
        }]);
      }
    }
    throw new Error(`Unexpected call: ${url}`);
  };

  const makeHandler = () => createAdminMoodleSyncHandler({
    supabaseUrl: SUPABASE,
    serviceRoleKey: 'sr-key',
    moodleBaseUrl: moodleConfigured ? MOODLE : '',
    moodleAdminToken: moodleConfigured ? 'AdminToken1234567890123456' : '',
  }, transport);

  // 1. Non-admin rejected with 403 even before checking Moodle config
  moodleConfigured = false;
  const studentRes = await makeHandler()(makeReq({ action: 'overview' }));
  assert.equal(studentRes.status, 403);

  // 2. Active admin sees honest configured:false when secrets unset
  role = 'admin';
  const unconfRes = await makeHandler()(makeReq({ action: 'overview' }));
  assert.equal(unconfRes.status, 200);
  const unconfJson = await unconfRes.json();
  assert.equal(unconfJson.configured, false);
  assert.equal(unconfJson.missingSecret, 'MOODLE_BASE_URL');

  // 3. Configured overview lists Moodle courses excluding site course #1
  moodleConfigured = true;
  const ovRes = await makeHandler()(makeReq({ action: 'overview' }));
  assert.equal(ovRes.status, 200);
  const ovJson = await ovRes.json();
  assert.equal(ovJson.configured, true);
  assert.equal(ovJson.moodleCourses.length, 1);
  assert.equal(ovJson.moodleCourses[0].id, 2);

  // 4. Sync enrolled students creates Moodle user, enrols, issues token, NEVER returns raw token to browser
  const syncRes = await makeHandler()(makeReq({ action: 'sync_class_students', classId: CLASS_ID }));
  assert.equal(syncRes.status, 200);
  const syncText = await syncRes.text();
  assert.doesNotMatch(syncText, /SecretToken12345678901234567890/, 'raw learner token must never be returned to browser');
  const syncJson = JSON.parse(syncText);
  assert.equal(syncJson.syncedCount, 1, syncText);
  assert.equal(syncJson.results[0].moodleUserId, 7);

  // 5. Discover course content strips HTML cleanly
  const discRes = await makeHandler()(makeReq({ action: 'discover_course_content', classId: CLASS_ID }));
  assert.equal(discRes.status, 200);
  const discJson = await discRes.json();
  assert.equal(discJson.labels[0].plainText, 'Check prime factors twice.');

  // 6. Publish rejects angle brackets
  const badPub = await makeHandler()(makeReq({
    action: 'publish_resource',
    classId: CLASS_ID,
    resourceKind: 'study_note',
    sectionId: 11,
    moduleId: 21,
    subtopicId: 'hcf-lcm-factors',
    approvedPlainText: '<b>Bad</b>',
  }));
  assert.equal(badPub.status, 400);
});

test('admin-moodle-sync enforces gateway verify_jwt=true and private-schema service_role RPCs', () => {
  const configToml = read('supabase', 'config.toml');
  assert.match(configToml, /\[functions\.admin-moodle-sync\][\s\S]*?verify_jwt\s*=\s*true/);
  assert.equal(require('../../scripts/verify-edge-function-policy.cjs').readLocalPolicy().get('admin-moodle-sync'), true);
  assert.match(read('.github', 'workflows', 'deploy-production.yml'), /\badmin-moodle-sync\b/);

  const migration = read('supabase', 'migrations', '20261223163000_admin_moodle_sync_rpcs.sql');
  assert.match(migration, /set search_path = pg_catalog/i);
  assert.match(migration, /service_role_jwt_required/);
  assert.doesNotMatch(migration, /ws_token.*from private\.moodle_learner_tokens/i);
});
