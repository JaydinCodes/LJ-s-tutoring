'use strict';

const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');

const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, ...rel.split('/')), 'utf8');

const dispatcherSource = read('supabase/functions/dispatch-communications/index.ts');
const webhookSource = read('supabase/functions/communication-webhook/index.ts');
const trustedWorkerSource = read('supabase/functions/_shared/trusted-worker.ts');

const compile = (src) => ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

const compiledDispatcher = compile(dispatcherSource);
const compiledWebhook = compile(webhookSource);
const compiledTrustedWorker = compile(trustedWorkerSource);
const compiledTelemetry = compile(read('supabase/functions/_shared/operation-telemetry.mts'));

function createDispatcherHarness({
  env = {},
  claimedMessages = [],
  rpcOverrides = {},
  fetchImpl,
} = {}) {
  let handler;
  const rpcCalls = [];
  const fetchCalls = [];
  const queue = [...claimedMessages];
  const telemetry = [];

  const baseEnv = {
    SUPABASE_URL: 'https://fixture.test',
    SUPABASE_SERVICE_ROLE_KEY: 'service-role-key-fixture-12345678901234567890',
    COMMUNICATION_ENVIRONMENT: 'development',
    COMMUNICATION_TEST_EMAIL: 'synthetic-test@projectodysseus.test',
    COMMUNICATION_TEST_WHATSAPP: '27820001111',
    COMMUNICATION_FROM_EMAIL: 'Project Odysseus <noreply@projectodysseus.test>',
    COMMUNICATION_PUBLIC_APP_URL: 'https://portal.projectodysseus.test',
    RESEND_API_KEY: 're_test_synthetic',
    WHATSAPP_ACCESS_TOKEN: 'wa_test_synthetic',
    WHATSAPP_PHONE_NUMBER_ID: '100000000000001',
    COMMUNICATION_PROVIDER_TIMEOUT_MS: '1000',
    ...env,
  };

  const trustedExports = {};
  vm.runInNewContext(compiledTrustedWorker, {
    exports: trustedExports,
    Deno: { env: { get: (k) => baseEnv[k] } },
  });

  const telemetryExports = {};
  vm.runInNewContext(compiledTelemetry, {
    exports: telemetryExports,
    performance,
    crypto: globalThis.crypto,
    console: { log: (entry) => telemetry.push(JSON.parse(entry)) },
  });

  const sandbox = {
    exports: {},
    Response,
    Request,
    Headers,
    URL,
    Blob,
    DOMException,
    AbortController,
    setTimeout,
    clearTimeout,
    TextEncoder,
    TextDecoder,
    btoa,
    atob,
    console: { error: () => {}, log: () => {}, warn: () => {} },
    fetch: async (url, init) => {
      fetchCalls.push({ url, init });
      if (fetchImpl) return fetchImpl(url, init);
      return new Response(JSON.stringify({ id: 're_default', messages: [{ id: 'wamid.default' }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    },
    require: (id) => {
      if (id === 'npm:@supabase/supabase-js@2') {
        return {
          createClient: () => ({
            rpc: async (name, args) => {
              rpcCalls.push({ name, args });
              if (rpcOverrides[name]) return rpcOverrides[name](args, rpcCalls);
              if (name === 'claim_next_communication_message') {
                const next = queue.shift() ?? null;
                return { data: next ? [next] : [], error: null };
              }
              if (name.startsWith('enqueue_')) return { data: 2, error: null };
              return { data: null, error: null };
            },
          }),
        };
      }
      if (id.includes('trusted-worker')) return trustedExports;
      if (id === '../_shared/operation-telemetry.mts') return telemetryExports;
      if (id.includes('pdf.ts')) return { renderInvoiceDocument: async () => new Uint8Array(), renderProgressReportDocument: async () => new Uint8Array() };
      throw new Error(`Unexpected import: ${id}`);
    },
    Deno: {
      env: { get: (k) => baseEnv[k] },
      serve: (cb) => { handler = cb; },
    },
  };

  vm.runInNewContext(compiledDispatcher, sandbox);
  return { handler, rpcCalls, fetchCalls, telemetry, env: baseEnv };
}

function createWebhookHarness({ env = {}, rpcImpl } = {}) {
  let handler;
  const deliveries = [];
  const secret = Buffer.from('test-only-resend-secret');
  const metaSecret = 'test-only-meta-secret';
  const baseEnv = {
    SUPABASE_URL: 'https://fixture.test',
    SUPABASE_SERVICE_ROLE_KEY: 'service-key-fixture',
    COMMUNICATION_EMAIL_WEBHOOK_SECRET: `whsec_${secret.toString('base64')}`,
    WHATSAPP_APP_SECRET: metaSecret,
    WHATSAPP_WEBHOOK_VERIFY_TOKEN: 'meta-verify-token',
    ...env,
  };

  vm.runInNewContext(compiledWebhook, {
    exports: {},
    Response,
    Request,
    URL,
    TextDecoder,
    TextEncoder,
    btoa,
    atob,
    crypto: globalThis.crypto,
    require: () => ({
      createClient: () => ({
        rpc: async (name, input) => {
          deliveries.push({ name, input });
          if (rpcImpl) return rpcImpl(name, input);
          return { data: 'evt-1', error: null };
        },
      }),
    }),
    Deno: {
      env: { get: (k) => baseEnv[k] },
      serve: (cb) => { handler = cb; },
    },
  });

  return { handler, deliveries, secret, metaSecret };
}

function sampleEmailMessage(overrides = {}) {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    claim_token: '22222222-2222-4222-8222-222222222222',
    channel: 'email',
    category: 'invoice',
    recipient_name: 'Synthetic Guardian',
    recipient_email: 'guardian@example.test',
    recipient_phone: null,
    subject_snapshot: 'Invoice ODO-2027-000001',
    body_snapshot: 'Hello {{recipient_name}}, sign in at {{portal_url}}',
    provider_template_name_snapshot: null,
    provider_language_snapshot: 'en_ZA',
    variable_names_snapshot: ['recipient_name'],
    variables_json: { recipient_name: 'Synthetic Guardian' },
    document_kind: null,
    document_id: null,
    ...overrides,
  };
}

function sampleWhatsAppMessage(overrides = {}) {
  return {
    id: '33333333-3333-4333-8333-333333333333',
    claim_token: '44444444-4444-4444-8444-444444444444',
    channel: 'whatsapp',
    category: 'progress_report',
    recipient_name: 'Synthetic Guardian',
    recipient_email: null,
    recipient_phone: '0825551234',
    subject_snapshot: null,
    body_snapshot: 'Report ready',
    provider_template_name_snapshot: 'odysseus_progress_report_ready',
    provider_language_snapshot: 'en_ZA',
    variable_names_snapshot: ['recipient_name', 'portal_url'],
    variables_json: { recipient_name: 'Synthetic Guardian' },
    document_kind: null,
    document_id: null,
    ...overrides,
  };
}

test('dispatch-communications rejects unauthenticated requests with 401', async () => {
  const { handler } = createDispatcherHarness();
  const res = await handler(new Request('https://fixture.test/dispatch', {
    method: 'POST',
    headers: { Authorization: 'Bearer forged-token' },
    body: JSON.stringify({ maxJobs: 5 }),
  }));
  assert.equal(res.status, 401);
});

test('Resend timeout schedules retry with provider_timeout and recovers with stable Idempotency-Key', async () => {
  let attempt = 0;
  const msg = sampleEmailMessage();
  const { handler, rpcCalls, fetchCalls, env } = createDispatcherHarness({
    claimedMessages: [msg, msg],
    fetchImpl: async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new DOMException('Provider request timed out', 'TimeoutError');
      }
      return new Response(JSON.stringify({ id: 're_recovered_1' }), { status: 200 });
    },
  });

  const res = await handler(new Request('https://fixture.test/dispatch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
    body: JSON.stringify({ maxJobs: 2 }),
  }));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body, { scheduled: 0, dispatched: 1, failed: 1, unknown: 0 });

  const failCall = rpcCalls.find((c) => c.name === 'fail_communication_message');
  assert.equal(failCall.args.p_retryable, true);
  assert.equal(failCall.args.p_failure_category, 'provider_timeout');
  assert.equal(failCall.args.p_outcome, 'failed');

  const completeCall = rpcCalls.find((c) => c.name === 'complete_communication_message');
  assert.equal(completeCall.args.p_provider, 'resend');
  assert.equal(completeCall.args.p_provider_message_id, 're_recovered_1');

  assert.equal(fetchCalls.length, 2);
  assert.equal(fetchCalls[0].init.headers['Idempotency-Key'], `odysseus-communication-${msg.id}`);
  assert.equal(fetchCalls[1].init.headers['Idempotency-Key'], `odysseus-communication-${msg.id}`);
  // Development fail-closed redirect ensures real learner email is never messaged.
  assert.deepEqual(JSON.parse(fetchCalls[0].init.body).to, ['synthetic-test@projectodysseus.test']);
});

test('WhatsApp timeout records unknown delivery outcome instead of auto-retrying', async () => {
  const msg = sampleWhatsAppMessage();
  const { handler, rpcCalls, fetchCalls, telemetry, env } = createDispatcherHarness({
    claimedMessages: [msg],
    fetchImpl: async () => {
      throw new DOMException('Provider request timed out', 'TimeoutError');
    },
  });

  const res = await handler(new Request('https://fixture.test/dispatch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
    body: JSON.stringify({ maxJobs: 1 }),
  }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { scheduled: 0, dispatched: 0, failed: 0, unknown: 1 });
  assert.equal(telemetry[0].category, 'job_outcomes_unknown');
  assert.equal(telemetry[0].unknown, 1);

  const failCall = rpcCalls.find((c) => c.name === 'fail_communication_message');
  assert.equal(failCall.args.p_retryable, false);
  assert.equal(failCall.args.p_failure_category, 'provider_timeout');
  assert.equal(failCall.args.p_outcome, 'unknown');

  // Verify portal_url template parameter was populated (never blank) and biz_opaque_callback_data is set.
  const payload = JSON.parse(fetchCalls[0].init.body);
  assert.equal(payload.biz_opaque_callback_data, msg.id);
  assert.equal(payload.template.components[0].parameters[1].text, 'https://portal.projectodysseus.test/dashboard/login');
});

test('post-acceptance completion DB error marks outcome unknown to prevent double send', async () => {
  const msg = sampleEmailMessage();
  const { handler, rpcCalls, env } = createDispatcherHarness({
    claimedMessages: [msg],
    rpcOverrides: {
      complete_communication_message: async () => ({ error: { code: '53300', message: 'db error' } }),
    },
  });

  const res = await handler(new Request('https://fixture.test/dispatch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
    body: JSON.stringify({ maxJobs: 1 }),
  }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { scheduled: 0, dispatched: 0, failed: 0, unknown: 1 });
  const failCall = rpcCalls.find((c) => c.name === 'fail_communication_message');
  assert.equal(failCall.args.p_outcome, 'unknown');
  assert.equal(failCall.args.p_failure_category, 'completion_record_failed');
});

test('production recipient validation rejects invalid email and normalises SA WhatsApp numbers', async () => {
  const badEmail = sampleEmailMessage({ recipient_email: 'redacted@removed.invalid' });
  const saWhatsapp = sampleWhatsAppMessage({ recipient_phone: '082 555 1234' });
  const { handler, rpcCalls, fetchCalls, env } = createDispatcherHarness({
    env: { COMMUNICATION_ENVIRONMENT: 'production' },
    claimedMessages: [badEmail, saWhatsapp],
  });

  const res = await handler(new Request('https://fixture.test/dispatch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
    body: JSON.stringify({ maxJobs: 2 }),
  }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { scheduled: 0, dispatched: 1, failed: 1, unknown: 0 });

  const failCall = rpcCalls.find((c) => c.name === 'fail_communication_message');
  assert.equal(failCall.args.p_failure_category, 'recipient_invalid');
  assert.equal(failCall.args.p_retryable, false);

  assert.equal(fetchCalls.length, 1);
  assert.equal(JSON.parse(fetchCalls[0].init.body).to, '27825551234');
});

test('scheduler flags invoke all four reminder and operational alert RPCs', async () => {
  const { handler, rpcCalls, env } = createDispatcherHarness();
  const res = await handler(new Request('https://fixture.test/dispatch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
    body: JSON.stringify({
      enqueueReminders: true,
      enqueueSessionReminders: true,
      enqueueAssignmentReminders: true,
      enqueueOperationalAlerts: true,
      maxJobs: 1,
    }),
  }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { scheduled: 8, dispatched: 0, failed: 0, unknown: 0 });
  const names = rpcCalls.map((c) => c.name);
  assert.ok(names.includes('enqueue_overdue_payment_reminders'));
  assert.ok(names.includes('enqueue_upcoming_session_reminders'));
  assert.ok(names.includes('enqueue_upcoming_assignment_reminders'));
  assert.ok(names.includes('enqueue_operational_exception_alerts'));
});

test('Meta webhook rejects invalid signature and reconciles valid opaque message_id and error codes', async () => {
  const { handler, deliveries, metaSecret } = createWebhookHarness();
  const messageUuid = '33333333-3333-4333-8333-333333333333';
  const payload = JSON.stringify({
    object: 'whatsapp_business_account',
    entry: [{
      changes: [{
        value: {
          statuses: [
            {
              id: 'wamid.reconciled.1',
              status: 'delivered',
              timestamp: String(Math.floor(Date.now() / 1000)),
              biz_opaque_callback_data: messageUuid,
            },
            {
              id: 'wamid.failed.2',
              status: 'failed',
              timestamp: String(Math.floor(Date.now() / 1000)),
              errors: [{ code: 131026 }],
            },
          ],
        },
      }],
    }],
  });

  const invalidRes = await handler(new Request('https://fixture.test/webhook', {
    method: 'POST',
    body: payload,
    headers: { 'x-hub-signature-256': 'sha256=deadbeef' },
  }));
  assert.equal(invalidRes.status, 401);
  assert.equal(deliveries.length, 0);

  const validSig = createHmac('sha256', metaSecret).update(payload).digest('hex');
  const validRes = await handler(new Request('https://fixture.test/webhook', {
    method: 'POST',
    body: payload,
    headers: { 'x-hub-signature-256': `sha256=${validSig}` },
  }));
  assert.equal(validRes.status, 200);
  assert.deepEqual(await validRes.json(), { received: true, processed: 2 });
  assert.equal(deliveries[0].input.p_status, 'delivered');
  assert.equal(deliveries[0].input.p_message_id, messageUuid);
  assert.equal(deliveries[1].input.p_status, 'failed');
  assert.equal(deliveries[1].input.p_failure_category, 'whatsapp_error_131026');
});

test('Resend webhook classifies bounce, complaint, and unrecognised status accurately', async () => {
  const { handler, deliveries, secret } = createWebhookHarness();
  const tsNow = String(Math.floor(Date.now() / 1000));

  for (const [index, [type, expectedStatus, expectedCategory]] of [
    ['email.bounced', 'failed', 'recipient_bounce'],
    ['email.complained', 'failed', 'recipient_complaint'],
    ['email.unrecognised_future_event', 'unknown', 'provider_status_unknown'],
  ].entries()) {
    const id = `svix-evt-${index}`;
    const body = JSON.stringify({ type, data: { email_id: `re_msg_${index}` } });
    const sig = createHmac('sha256', secret).update(`${id}.${tsNow}.${body}`).digest('base64');
    const res = await handler(new Request('https://fixture.test/webhook', {
      method: 'POST',
      body,
      headers: { 'svix-id': id, 'svix-timestamp': tsNow, 'svix-signature': `v1,${sig}` },
    }));
    assert.equal(res.status, 200);
    const call = deliveries[deliveries.length - 1];
    assert.equal(call.input.p_status, expectedStatus);
    assert.equal(call.input.p_failure_category, expectedCategory);
  }
});

test('Meta Graph API 132001 template error classifies as terminal template_not_approved', async () => {
  const msg = {
    id: '44444444-4444-4444-8444-444444444444',
    claim_token: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    channel: 'whatsapp',
    recipient_email: null,
    recipient_phone: '27825551234',
    subject_snapshot: null,
    body_snapshot: 'Template test',
    provider_template_name_snapshot: 'project_odysseus_allocation_changed',
    provider_language_snapshot: 'en_ZA',
    variable_names_snapshot: ['recipient_name'],
    variables_json: { recipient_name: 'Synthetic Guardian' },
    document_kind: null,
    document_id: null,
  };
  const { handler, rpcCalls, env } = createDispatcherHarness({
    envOverrides: { COMMUNICATION_ENVIRONMENT: 'production' },
    claimedMessages: [msg],
    fetchImpl: async () => new Response(JSON.stringify({
      error: { message: 'Template name does not exist in the translation', code: 132001 },
    }), { status: 404, headers: { 'Content-Type': 'application/json' } }),
  });

  const res = await handler(new Request('https://fixture.test/dispatch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
    body: JSON.stringify({ maxJobs: 1 }),
  }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { scheduled: 0, dispatched: 0, failed: 1, unknown: 0 });
  const failCall = rpcCalls.find((c) => c.name === 'fail_communication_message');
  assert.equal(failCall.args.p_failure_category, 'template_not_approved');
  assert.equal(failCall.args.p_retryable, false);
  assert.equal(failCall.args.p_outcome, 'failed');
});

test('Meta WhatsApp template manifest and sync CLI stay aligned with all 12 DB templates', () => {
  const syncTool = require('../../scripts/sync-meta-whatsapp-templates.cjs');
  const manifest = syncTool.loadManifest();
  const validation = syncTool.validateManifestOffline(manifest);
  assert.equal(validation.ok, true, validation.errors.join('; '));
  assert.equal(validation.count, 12);

  const sample = manifest.templates.find((t) => t.name === 'project_odysseus_allocation_changed');
  const payload = syncTool.buildMetaSubmissionPayload(sample);
  assert.equal(payload.category, 'UTILITY');
  assert.equal(payload.language, 'en_ZA');
  assert.equal(payload.components[0].example.body_text[0].length, sample.variable_names.length);

  const sql = syncTool.buildApprovalSql([
    { db_key: 'allocation-changed.whatsapp', remoteStatus: 'APPROVED' },
    { db_key: 'class-changed.whatsapp', remoteStatus: 'PENDING' },
  ]);
  assert.match(sql, /provider_template_status = 'approved'.*allocation-changed\.whatsapp/);
  assert.match(sql, /provider_template_status = 'pending_approval'.*class-changed\.whatsapp/);
});

test('Packet 17R remediation: manual retry scopes Resend Idempotency-Key and avoids 409 bounce-recovery collision', async () => {
  const original = sampleEmailMessage({
    recipient_email: 'bounced@resend.dev',
    manual_retry_count: 0,
  });
  const retried = sampleEmailMessage({
    recipient_email: 'delivered@resend.dev',
    manual_retry_count: 1,
  });

  let callIndex = 0;
  const { handler, fetchCalls, rpcCalls, env } = createDispatcherHarness({
    env: { COMMUNICATION_ENVIRONMENT: 'production' },
    claimedMessages: [original, retried],
    fetchImpl: async () => {
      callIndex += 1;
      return new Response(JSON.stringify({ id: `re_attempt_${callIndex}` }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    },
  });

  const res = await handler(new Request('https://fixture.test/dispatch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
    body: JSON.stringify({ maxJobs: 2 }),
  }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { scheduled: 0, dispatched: 2, failed: 0, unknown: 0 });
  assert.equal(fetchCalls.length, 2);

  assert.equal(fetchCalls[0].init.headers['Idempotency-Key'], `odysseus-communication-${original.id}`);
  assert.deepEqual(JSON.parse(fetchCalls[0].init.body).to, ['bounced@resend.dev']);

  assert.equal(fetchCalls[1].init.headers['Idempotency-Key'], `odysseus-communication-${retried.id}-retry-1`);
  assert.deepEqual(JSON.parse(fetchCalls[1].init.body).to, ['delivered@resend.dev']);

  const completions = rpcCalls.filter((c) => c.name === 'complete_communication_message');
  assert.equal(completions[0].args.p_provider_message_id, 're_attempt_1');
  assert.equal(completions[1].args.p_provider_message_id, 're_attempt_2');
});

test('Packet 17R remediation: full bounce -> contact fix -> manual retry -> delivery webhook reconciliation chain', async () => {
  const messageId = '55555555-5555-4555-8555-555555555555';
  const state = {
    id: messageId,
    status: 'queued',
    recipient_email: 'bounced@resend.dev',
    provider_message_id: null,
    failure_category: null,
    manual_retry_count: 0,
    delivered_at: null,
  };

  let sendCount = 0;
  const { handler: dispatch, env } = createDispatcherHarness({
    env: { COMMUNICATION_ENVIRONMENT: 'production' },
    rpcOverrides: {
      claim_next_communication_message: async () => {
        if (state.status !== 'queued') return { data: [], error: null };
        state.status = 'processing';
        return {
          data: [sampleEmailMessage({
            id: state.id,
            recipient_email: state.recipient_email,
            manual_retry_count: state.manual_retry_count,
          })],
          error: null,
        };
      },
      complete_communication_message: async (args) => {
        state.status = 'sent';
        state.provider_message_id = args.p_provider_message_id;
        return { data: null, error: null };
      },
    },
    fetchImpl: async () => {
      sendCount += 1;
      return new Response(JSON.stringify({ id: `re_chain_${sendCount}` }), { status: 200 });
    },
  });

  const { handler: webhook, secret } = createWebhookHarness({
    rpcImpl: async (_name, input) => {
      assert.equal(input.p_provider_message_id, state.provider_message_id);
      state.status = input.p_status;
      state.failure_category = input.p_failure_category;
      if (input.p_status === 'delivered') state.delivered_at = input.p_occurred_at;
      return { data: `evt-${input.p_event_type}`, error: null };
    },
  });

  const sendWebhook = async (svixId, type, emailId) => {
    const tsNow = String(Math.floor(Date.now() / 1000));
    const body = JSON.stringify({ type, data: { email_id: emailId, created_at: new Date().toISOString() } });
    const sig = createHmac('sha256', secret).update(`${svixId}.${tsNow}.${body}`).digest('base64');
    return webhook(new Request('https://fixture.test/webhook', {
      method: 'POST',
      body,
      headers: { 'svix-id': svixId, 'svix-timestamp': tsNow, 'svix-signature': `v1,${sig}` },
    }));
  };

  // Step 1: initial dispatch -> Provider accepted (sent), delivered_at still null
  const r1 = await dispatch(new Request('https://fixture.test/dispatch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
    body: JSON.stringify({ maxJobs: 1 }),
  }));
  assert.equal(r1.status, 200);
  assert.equal(state.status, 'sent');
  assert.equal(state.provider_message_id, 're_chain_1');
  assert.equal(state.delivered_at, null);

  // Step 2: signed Svix bounce webhook -> terminal failed (recipient_bounce)
  const w1 = await sendWebhook('svix-chain-bounce', 'email.bounced', 're_chain_1');
  assert.equal(w1.status, 200);
  assert.equal(state.status, 'failed');
  assert.equal(state.failure_category, 'recipient_bounce');

  // Step 3: admin fixes contact & requests manual retry
  state.recipient_email = 'delivered@resend.dev';
  state.manual_retry_count += 1;
  state.provider_message_id = null;
  state.failure_category = null;
  state.status = 'queued';

  // Step 4: retry dispatch -> Provider accepted with new email ID
  const r2 = await dispatch(new Request('https://fixture.test/dispatch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
    body: JSON.stringify({ maxJobs: 1 }),
  }));
  assert.equal(r2.status, 200);
  assert.equal(state.status, 'sent');
  assert.equal(state.provider_message_id, 're_chain_2');

  // Step 5: signed Svix delivered webhook -> confirmed delivered
  const w2 = await sendWebhook('svix-chain-delivered', 'email.delivered', 're_chain_2');
  assert.equal(w2.status, 200);
  assert.equal(state.status, 'delivered');
  assert.equal(state.failure_category, null);
  assert.ok(state.delivered_at);
});

test('Packet 17R remediation SQL enforces 17R.1 SAST slot clamping, 17R.2 permission isolation, and 17R.3 multi-reschedule guard', () => {
  const remediation = read('supabase/migrations/20270102130000_packet17r_remediation_findings.sql');
  const commsRoute = read('src/features/admin/AdminCommunicationsRoute.tsx');

  // 17R.1
  assert.match(remediation, /create or replace function private\.compute_sast_reminder_send_at/);
  assert.match(remediation, /v_last_daytime_hour integer := greatest\(v_start, v_end - 2\)/);
  assert.match(remediation, /private\.compute_sast_reminder_send_at\(\s*a\.due_date/);
  // 17R.2
  assert.match(remediation, /can_receive_operational_notices boolean default null/);
  assert.match(remediation, /can_receive_sensitive_notices boolean not null default false/);
  assert.match(remediation, /create or replace function private\.guardian_authorized_for_category/);
  assert.match(remediation, /return coalesce\(p_link\.is_billing_recipient, false\)/);
  assert.match(remediation, /has_billing_recipient/);
  assert.match(commsRoute, /No billing recipient/);
  assert.match(commsRoute, /Billing recipient set/);
  // 17R.3
  assert.match(remediation, /and trigger_event in \('session\.reminder', 'session\.rescheduled'\)/);
  assert.match(remediation, /return 'session_rescheduled_superseded'/);
  assert.match(remediation, /v_reschedule_seq/);
  // 17R.4 bounce recovery
  assert.match(remediation, /sent_at = null/);
  assert.match(remediation, /from private\.resolve_communication_recipient\(v_message\.student_id, v_message\.channel, v_message\.category\)/);
});

test('Packet 17R E2E verifier enforces synthetic-only email guardrails and Svix signing', () => {
  const verifier = require('../../scripts/verify-communications-e2e.cjs');
  assert.equal(verifier.isSafeVerificationEmail('delivered@resend.dev', null), true);
  assert.equal(verifier.isSafeVerificationEmail('bounced@resend.dev', null), true);
  assert.equal(verifier.isSafeVerificationEmail('synthetic@example.test', null), true);
  assert.equal(verifier.isSafeVerificationEmail('owner-test@gmail.com', 'owner-test@gmail.com'), true);
  assert.equal(verifier.isSafeVerificationEmail('real.learner@school.co.za', 'owner-test@gmail.com'), false);
  assert.equal(verifier.isSafeVerificationEmail('', null), false);

  const secret = `whsec_${Buffer.from('unit-test-secret').toString('base64')}`;
  const sig = verifier.signSvixPayload(secret, 'msg_1', '1700000000', '{"type":"email.delivered"}');
  assert.match(sig, /^v1,[A-Za-z0-9+/=]+$/);
});

test('Packet 17R admin workspace and Action Centre distinguish accepted vs delivered and wire governance', () => {
  const badge = read('src/components/ui/StatusBadge.tsx');
  const actionCentre = read('src/features/admin/adminActionCentreRepository.ts');
  const commsRoute = read('src/features/admin/AdminCommunicationsRoute.tsx');
  const migration = read('supabase/migrations/20270101120000_packet17r_communications_workflow_automation.sql');

  assert.match(badge, /sent:\s*\{\s*label:\s*'Provider accepted'/);
  assert.match(badge, /unknown:\s*\{\s*label:\s*'Outcome unknown'/);
  assert.match(actionCentre, /\['failed', 'dead_lettered', 'blocked', 'unknown'\]/);
  assert.match(actionCentre, /notification_outbox_events/);
  assert.match(commsRoute, /Confirm manual retry/);
  assert.match(commsRoute, /Version history/);
  assert.match(commsRoute, /Human approval required/);
  assert.match(migration, /communication_template_versions/);
  assert.match(migration, /communication_automation_rules/);
  assert.match(migration, /communication_sensitive_payload_forbidden/);
  assert.match(migration, /communication_policy_approval_required/);
});
