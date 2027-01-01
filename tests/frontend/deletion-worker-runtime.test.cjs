const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');
const zod = require('zod');

const requestId = '10000000-0000-4000-8000-000000000001';
const studentId = '10000000-0000-4000-8000-000000000002';
const organizationId = '10000000-0000-4000-8000-000000000003';
const serviceKey = 'local-test-service-key';

function compile(relativePath) {
  const source = fs.readFileSync(path.join(__dirname, '../../supabase/functions', relativePath), 'utf8');
  return ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
}

const shared = {};
vm.runInNewContext(compile('_shared/deletion-worker-request.ts'), { exports: shared, require, Headers, TextEncoder });

function worker(name, overrides = {}) {
  const calls = [];
  const telemetryEvents = [];
  const telemetry = {};
  vm.runInNewContext(compile('_shared/operation-telemetry.mts'), {
    exports: telemetry,
    crypto: globalThis.crypto,
    performance,
    console: { log: (entry) => telemetryEvents.push(JSON.parse(entry)) },
  });
  let handler;
  const admin = {
    rpc: async (rpc, args) => {
      calls.push([rpc, args]);
      return overrides.rpc?.(rpc, args) ?? { data: null, error: null };
    },
    auth: {
      getUser: async () => ({ data: { user: { id: 'admin-user' } }, error: null }),
    },
    storage: {
      from: (bucket) => ({
        remove: async (paths) => {
          calls.push(['remove', { bucket, paths }]);
          return overrides.remove?.(bucket) ?? { error: null };
        },
      }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: overrides.profile, error: null }),
        }),
      }),
    }),
  };
  const imports = {
    'npm:@supabase/supabase-js@2': { createClient: () => admin },
    'npm:zod@3': zod,
    '../_shared/deletion-worker-request.ts': shared,
    '../_shared/operation-telemetry.mts': telemetry,
    '../_shared/moodle-revocation.ts': {
      revokeMoodleLearner: async (input) => {
        calls.push(['revokeMoodleLearner', input]);
        return overrides.revocation ?? { status: 'revoked' };
      },
    },
  };
  vm.runInNewContext(compile(`${name}/index.ts`), {
    exports: {},
    require: (specifier) => imports[specifier],
    Deno: {
      env: { get: (key) => ({ SUPABASE_URL: 'http://kong:8000', SUPABASE_SERVICE_ROLE_KEY: serviceKey }[key]) },
      serve: (callback) => { handler = callback; },
    },
    console: { error() {} },
    crypto: globalThis.crypto,
    Headers,
    Response,
  });
  return {
    calls,
    telemetryEvents,
    request: (token = serviceKey, body = JSON.stringify({ requestId }), method = 'POST', origin = 'https://admin.projectodysseus.live') =>
      handler(new Request('http://localhost/deletion', {
        method,
        headers: { authorization: `Bearer ${token}`, origin },
        body: method === 'POST' ? body : undefined,
      })),
  };
}

function claimedStudent(rpc) {
  if (rpc === 'claim_student_privacy_deletion') {
    return { data: { student_id: studentId, processing_state: 'storage_deleted' }, error: null };
  }
  if (rpc === 'get_student_moodle_privacy_links') {
    return { data: [{ organization_id: organizationId }], error: null };
  }
}

test('student worker completes Moodle suspension before data erasure and uses one claim through completion', async () => {
  const { calls, request, telemetryEvents } = worker('process-privacy-deletion', { rpc: claimedStudent });
  assert.equal((await request()).status, 200);
  assert.equal(telemetryEvents.length, 1);
  assert.equal(telemetryEvents[0].operation, 'process-privacy-deletion');
  assert.equal(telemetryEvents[0].category, 'completed');
  assert.equal(telemetryEvents[0].http_status, 200);

  const names = calls.map(([name]) => name);
  assert.ok(names.includes('revokeMoodleLearner'));
  assert.ok(names.includes('erase_student_privacy_data'));
  assert.ok(names.indexOf('revokeMoodleLearner') < names.indexOf('erase_student_privacy_data'));
  const revocation = calls.find(([name]) => name === 'revokeMoodleLearner')[1];
  assert.equal(revocation.organizationId, organizationId);
  assert.equal(revocation.mode, 'privacy_erasure');
  const claimToken = calls[0][1].p_claim_token;
  assert.ok(claimToken);
  for (const name of ['erase_student_privacy_data', 'mark_student_privacy_auth_deleted', 'finalize_student_privacy_deletion']) {
    assert.equal(calls.find(([rpc]) => rpc === name)[1].p_claim_token, claimToken);
  }
});

test('failed Moodle suspension leaves erasure pending and records the error against the worker claim', async () => {
  const { calls, request, telemetryEvents } = worker('process-privacy-deletion', {
    rpc: claimedStudent,
    revocation: { status: 'failed', error: 'moodle_remote_revocation_failed' },
  });
  const response = await request();
  assert.equal(response.status, 503);
  assert.equal((await response.json()).stage, 'moodle_revocation');
  assert.equal(telemetryEvents.length, 1);
  assert.equal(telemetryEvents[0].category, 'service_failure');
  assert.equal(telemetryEvents[0].http_status, 503);
  assert.ok(!calls.some(([name]) => name === 'erase_student_privacy_data' || name === 'finalize_student_privacy_deletion'));
  const failure = calls.find(([name]) => name === 'record_student_privacy_deletion_error')[1];
  assert.equal(failure.p_claim_token, calls[0][1].p_claim_token);
});

test('tutor worker keeps a competing claim intact after a busy response', async () => {
  const { calls, request } = worker('process-tutor-deletion', {
    rpc: () => ({ data: null, error: { message: 'tutor_deletion_busy' } }),
  });
  assert.equal((await request()).status, 409);
  assert.deepEqual(calls.map(([name]) => name), ['claim_tutor_deletion']);
});

function claimedTutor(rpc) {
  if (rpc === 'claim_tutor_deletion') return { data: { processing_state: 'auth_banned' }, error: null };
  if (rpc === 'get_tutor_deletion_storage_manifest') return { data: ['tutor/reference.pdf'], error: null };
  if (rpc === 'get_tutor_deletion_draft_payslip_paths') return { data: ['tutor/invoice/payslip_invoice-draft.pdf'], error: null };
  return { data: null, error: null };
}

test('tutor worker removes draft payslip paths before moving on to database erasure', async () => {
  const { calls, request } = worker('process-tutor-deletion', { rpc: claimedTutor });
  assert.equal((await request()).status, 200);
  assert.deepEqual(calls.filter(([method]) => method === 'remove').map(([, args]) => args.bucket),
    ['tutor-documents', 'tutor-payslip-documents']);
  assert.deepEqual(calls.filter(([method]) => method === 'remove').map(([, args]) => args.paths[0]),
    ['tutor/reference.pdf', 'tutor/invoice/payslip_invoice-draft.pdf']);
  const receipt = calls.find(([name]) => name === 'mark_tutor_deletion_storage_deleted')[1];
  assert.equal(receipt.p_files_removed, 2);
});

test('a failed draft payslip removal leaves the tutor deletion retryable', async () => {
  const { calls, request } = worker('process-tutor-deletion', {
    rpc: claimedTutor,
    remove: (bucket) => bucket === 'tutor-payslip-documents' ? { error: { message: 'temporary_storage_error' } } : { error: null },
  });
  assert.equal((await request()).status, 500);
  assert.ok(!calls.some(([name]) => name === 'mark_tutor_deletion_storage_deleted' || name === 'erase_tutor_data'));
  const failure = calls.find(([name]) => name === 'record_tutor_deletion_error')[1];
  assert.equal(failure.p_claim_token, calls[0][1].p_claim_token);
});

for (const name of ['process-tutor-deletion', 'process-privacy-deletion']) {
  test(`${name} rejects suspended administrators and malformed JSON`, async () => {
    const { calls, request, telemetryEvents } = worker(name, { profile: { role: 'admin', account_status: 'suspended' } });
    assert.equal((await request('user-token')).status, 403);
    assert.equal((await request(serviceKey, '{')).status, 400);
    const preflight = await request(serviceKey, '', 'OPTIONS', 'https://example.com');
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), null);
    assert.equal(calls.length, 0);
    if (name === 'process-privacy-deletion') {
      assert.deepEqual(telemetryEvents.map(({ http_status, category }) => [http_status, category]), [
        [403, 'access_denied'],
        [400, 'request_rejected'],
      ]);
    }
  });
}
