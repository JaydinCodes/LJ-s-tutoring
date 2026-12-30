const assert = require('node:assert/strict');
const test = require('node:test');
const { loadMoodleModule } = require('./load-moodle-module.cjs');

const { revokeMoodleLearner } = loadMoodleModule('_shared/moodle-revocation.ts');

const studentId = 'c0311000-0000-4000-8000-000000000001';
const organizationId = 'c0311000-0000-4000-8000-000000000002';
const moodleUserId = 17;

function runRevocation({ mode = 'privacy_erasure', begin = {}, remote = {}, complete = {}, orgId = organizationId } = {}) {
  const calls = [];
  const result = revokeMoodleLearner({
    supabaseUrl: 'https://database.example.test',
    serviceRoleKey: 'fixture-service-role',
    moodleBaseUrl: 'https://moodle.example.test',
    moodleAdminToken: 'fixture-moodle-admin-token',
    studentId,
    organizationId: orgId,
    mode,
    async send(rawUrl, options) {
      const url = new URL(rawUrl);
      if (url.hostname === 'moodle.example.test') {
        calls.push({ step: 'moodle', body: Object.fromEntries(new URLSearchParams(options.body)) });
        return Response.json({ revoked: true, userid: moodleUserId, privacyconfirmed: true, ...remote });
      }

      const body = JSON.parse(options.body);
      if (url.pathname.endsWith('/admin_moodle_begin_revoke_learner_link')) {
        calls.push({ step: 'begin', body });
        return Response.json({ found: true, alreadyRevoked: false, organizationId, moodleUserId, ...begin });
      }
      if (url.pathname.endsWith('/admin_moodle_complete_revoke_learner_link')) {
        calls.push({ step: 'complete', body });
        return Response.json({ updated: true, status: 'revoked', privacySuspended: true, ...complete });
      }
      throw new Error(`Unexpected test URL ${url.pathname}`);
    },
  });
  return { result, calls };
}

test('privacy revocation requests suspension and records the same Moodle user and organisation', async () => {
  const { result, calls } = runRevocation();

  assert.equal((await result).status, 'revoked');
  assert.deepEqual(calls.map(({ step }) => step), ['begin', 'moodle', 'complete']);
  assert.equal(calls[0].body.p_privacy_erasure, true);
  assert.equal(calls[1].body.suspenduser, '1');
  assert.deepEqual(calls[2].body, {
    p_organization_id: organizationId,
    p_student_id: studentId,
    p_moodle_user_id: moodleUserId,
    p_remote_ok: true,
    p_error: null,
    p_privacy_erasure: true,
  });
});

test('ordinary revocation does not suspend the learner', async () => {
  const { result, calls } = runRevocation({ mode: 'admin', remote: { privacyconfirmed: false }, complete: { privacySuspended: false } });

  assert.equal((await result).status, 'revoked');
  assert.equal(calls[1].body.suspenduser, undefined);
  assert.equal(calls[2].body.p_privacy_erasure, false);
});

test('a Moodle success without a suspension confirmation leaves privacy revocation retryable', async () => {
  const { result, calls } = runRevocation({ remote: { privacyconfirmed: false } });

  const outcome = await result;
  assert.equal(outcome.status, 'failed');
  assert.equal(outcome.retryable, true);
  assert.equal(outcome.error, 'moodle_remote_revocation_unconfirmed');
  assert.equal(calls[2].body.p_remote_ok, false);
});

test('an HTTP success without a durable database acknowledgement does not complete revocation', async () => {
  for (const complete of [{ updated: false }, { status: 'revoking' }, { privacySuspended: false }]) {
    const { result } = runRevocation({ complete });
    const outcome = await result;
    assert.equal(outcome.status, 'failed');
    assert.equal(outcome.error, 'moodle_revoke_finalize_failed');
  }
});

test('a retry skips a confirmed suspension and privacy lookups require an organisation', async () => {
  const confirmed = runRevocation({ begin: { alreadyRevoked: true } });
  assert.equal((await confirmed.result).status, 'already_revoked');
  assert.deepEqual(confirmed.calls.map(({ step }) => step), ['begin']);

  const missingOrg = runRevocation({ orgId: null });
  assert.equal((await missingOrg.result).status, 'failed');
  assert.deepEqual(missingOrg.calls, []);
});
