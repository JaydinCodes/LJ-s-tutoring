const test = require('node:test');
const assert = require('node:assert/strict');
const { localTestPassword, localTestStatus } = require('../../scripts/local-supabase-test-status.cjs');

test('explicit local stack requires both keys; never falls back to embedded credentials', () => {
  const env = { SUPABASE_URL: 'http://127.0.0.1:58321', SUPABASE_ANON_KEY: 'anon-fixture', SUPABASE_SERVICE_ROLE_KEY: 'service-fixture' };
  assert.deepEqual(localTestStatus(env), { API_URL: env.SUPABASE_URL, ANON_KEY: env.SUPABASE_ANON_KEY, SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY });
  assert.throws(() => localTestStatus({ ...env, SUPABASE_SERVICE_ROLE_KEY: '' }), /required/);
  assert.throws(() => localTestStatus({ ...env, SUPABASE_URL: 'https://example.com' }), /non-local/);
});

test('CLI supplies the actual runtime credentials and errors fail closed', () => {
  const status = { API_URL: 'http://localhost:54321', ANON_KEY: 'anon-fixture', SERVICE_ROLE_KEY: 'service-fixture' };
  assert.deepEqual(localTestStatus({}, () => status), status);
  assert.throws(() => localTestStatus({}, () => { throw new Error('CLI failed'); }), /Start local Supabase/);
  assert.throws(() => localTestStatus({}, () => ({ ...status, API_URL: 'https://example.com' })), /non-local/);
});

test('local auth verification requires the generated fixture password', () => {
  assert.throws(() => localTestPassword({}), /ODYSSEUS_LOCAL_TEST_PASSWORD/);
  const password = require('node:crypto').randomUUID();
  assert.equal(localTestPassword({ ODYSSEUS_LOCAL_TEST_PASSWORD: password }), password);
});
