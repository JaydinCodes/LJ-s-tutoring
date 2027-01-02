#!/usr/bin/env node
'use strict';

/**
 * Project Odysseus — Packet 17R Live Communications E2E Verifier (Finding 17R.4)
 *
 * Demonstrates and verifies the complete outbound communication lifecycle,
 * including both confirmed delivery and failed-delivery bounce recovery:
 *   Business event -> Outbox -> Worker (dispatch-communications) -> Resend API
 *   -> Delivery webhook (communication-webhook) -> Admin delivery status
 *   -> Bounce failure -> Action Centre -> Contact fix + manual retry -> Recovered delivery
 *
 * Safety guarantees:
 *   - NEVER messages real learners or modifies real learner/guardian records.
 *   - Restricts recipient addresses strictly to Resend official sink addresses
 *     (`delivered@resend.dev`, `bounced@resend.dev`), `.example.test`, or the
 *     explicitly configured `COMMUNICATION_TEST_EMAIL`.
 *   - Never prints API keys, webhook secrets, or service-role tokens.
 *   - Always cleans up synthetic records in `--mode supabase` via `finally`.
 *
 * Modes:
 *   1. `--mode edge-live-resend` (default):
 *      Executes the actual `dispatch-communications/index.ts` and
 *      `communication-webhook/index.ts` Edge Function handlers against the LIVE
 *      Resend API (`https://api.resend.com/emails`) using `RESEND_API_KEY` and
 *      real Svix HMAC signing (`COMMUNICATION_EMAIL_WEBHOOK_SECRET`), proving:
 *        a) Happy path: queued -> Resend accepted (`sent`, `delivered_at=null`)
 *           -> invalid Svix rejected (401) -> valid Svix `email.delivered` -> `delivered`.
 *        b) Bounce & recovery path: queued (`bounced@resend.dev`) -> Resend accepted
 *           -> valid Svix `email.bounced` -> terminal `failed` (`recipient_bounce`,
 *           Action Centre visible) -> contact fix (`delivered@resend.dev`) + manual retry
 *           (`manual_retry_count=1`, scoped `Idempotency-Key: ...-retry-1`) -> LIVE Resend
 *           HTTP 200 acceptance (no 409 collision) -> valid Svix `email.delivered`
 *           -> `delivered` (cleared from Action Centre).
 *
 *   2. `--mode supabase --confirm-synthetic-only`:
 *      Runs the full database-backed journey against a local (`http://127.0.0.1:54321`)
 *      or deployed Supabase project (`SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`):
 *      creates an isolated synthetic learner + designated billing guardian -> issues a
 *      committed invoice (`apply_student_invoice_action` `issue`) -> invokes live
 *      `/functions/v1/dispatch-communications` -> waits for Resend's real outbound HTTPS
 *      webhook (or sends signed Svix webhooks when `--simulate-webhook` is passed for
 *      non-public localhost) -> verifies Admin Communications & Action Centre queries ->
 *      exercises bounce -> guardian email fix -> `retry_communication_message` ->
 *      re-dispatch -> `delivered` -> cleans up all synthetic data.
 */

const assert = require('node:assert/strict');
const { createHmac, randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = {
    mode: 'edge-live-resend',
    envFile: null,
    supabaseUrl: process.env.SUPABASE_URL || '',
    confirmSyntheticOnly: false,
    simulateWebhook: false,
    webhookWaitMs: 60000,
    testEmail: null,
    json: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--mode' && argv[i + 1]) args.mode = argv[++i];
    else if (token === '--env-file' && argv[i + 1]) args.envFile = argv[++i];
    else if (token === '--supabase-url' && argv[i + 1]) args.supabaseUrl = argv[++i];
    else if (token === '--test-email' && argv[i + 1]) args.testEmail = argv[++i];
    else if (token === '--webhook-wait-ms' && argv[i + 1]) args.webhookWaitMs = Number(argv[++i]) || 60000;
    else if (token === '--confirm-synthetic-only') args.confirmSyntheticOnly = true;
    else if (token === '--simulate-webhook') args.simulateWebhook = true;
    else if (token === '--json') args.json = true;
  }
  return args;
}

function loadEnvFile(filePath) {
  const out = {};
  if (!filePath || !fs.existsSync(filePath)) return out;
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = trimmed.match(/^([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    out[match[1]] = value;
  }
  return out;
}

function isSafeVerificationEmail(email, allowedTestEmail) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return false;
  if (normalized === 'delivered@resend.dev' || normalized === 'bounced@resend.dev') return true;
  if (normalized.endsWith('@example.test')) return true;
  if (allowedTestEmail && normalized === String(allowedTestEmail).trim().toLowerCase()) return true;
  return false;
}

function signSvixPayload(secretWithPrefix, svixId, timestampSec, rawBody) {
  const b64 = String(secretWithPrefix || '').replace(/^whsec_/, '').replace(/-/g, '+').replace(/_/g, '/');
  const key = Buffer.from(b64, 'base64');
  const sig = createHmac('sha256', key)
    .update(`${svixId}.${timestampSec}.${rawBody}`)
    .digest('base64');
  return `v1,${sig}`;
}

function resolveEnv(args) {
  const candidateFiles = [
    args.envFile,
    path.join(ROOT, '.env.local'),
    path.resolve(ROOT, '..', 'LJ-s-tutoring', '.env.local'),
  ].filter(Boolean);
  let fileEnv = {};
  for (const candidate of candidateFiles) {
    if (fs.existsSync(candidate)) {
      fileEnv = loadEnvFile(candidate);
      break;
    }
  }
  return { ...fileEnv, ...process.env };
}

function compileTs(relPath) {
  const src = fs.readFileSync(path.join(ROOT, ...relPath.split('/')), 'utf8');
  return ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
}

async function runEdgeLiveResend(args, env) {
  const apiKey = env.RESEND_API_KEY;
  const webhookSecret = env.COMMUNICATION_EMAIL_WEBHOOK_SECRET;
  const fromEmail = env.COMMUNICATION_FROM_EMAIL;
  const replyTo = env.COMMUNICATION_REPLY_TO || '';
  const publicUrl = env.COMMUNICATION_PUBLIC_APP_URL || 'https://projectodysseus.live';
  const happyRecipient = args.testEmail || 'delivered@resend.dev';

  if (!apiKey || !webhookSecret || !fromEmail) {
    throw new Error('Missing required env vars: RESEND_API_KEY, COMMUNICATION_EMAIL_WEBHOOK_SECRET, and COMMUNICATION_FROM_EMAIL.');
  }
  if (!isSafeVerificationEmail(happyRecipient, env.COMMUNICATION_TEST_EMAIL)) {
    throw new Error(`Refusing to send verification email to non-authorised address: ${happyRecipient}`);
  }

  const runId = randomUUID().slice(0, 8);
  const serviceKey = `synthetic-local-service-role-${randomUUID()}`;
  const runtimeEnv = {
    SUPABASE_URL: 'https://synthetic-local.test',
    SUPABASE_SERVICE_ROLE_KEY: serviceKey,
    // Production mode inside isolated in-memory verification so the real Resend API
    // receives the exact synthetic sink addresses (delivered@resend.dev / bounced@resend.dev)
    // and proves bounce-recovery contact refresh end-to-end.
    COMMUNICATION_ENVIRONMENT: 'production',
    COMMUNICATION_PUBLIC_APP_URL: publicUrl,
    COMMUNICATION_FROM_EMAIL: fromEmail,
    COMMUNICATION_REPLY_TO: replyTo,
    COMMUNICATION_PROVIDER_TIMEOUT_MS: env.COMMUNICATION_PROVIDER_TIMEOUT_MS || '15000',
    RESEND_API_KEY: apiKey,
    COMMUNICATION_EMAIL_WEBHOOK_SECRET: webhookSecret,
  };

  // In-memory outbox store mirroring PostgreSQL state transitions
  const messages = new Map();
  const events = [];
  const attentionStatuses = new Set(['failed', 'dead_lettered', 'unknown', 'blocked']);

  const createOutboxMessage = ({ id, trigger, recipientEmail, subject, body }) => {
    const row = {
      id,
      claim_token: null,
      channel: 'email',
      category: 'invoice',
      trigger_event: trigger,
      recipient_name: 'Synthetic Billing Guardian',
      recipient_email: recipientEmail,
      recipient_phone: null,
      subject_snapshot: subject,
      body_snapshot: body,
      provider_template_name_snapshot: null,
      provider_language_snapshot: 'en_ZA',
      variable_names_snapshot: ['recipient_name'],
      variables_json: { recipient_name: 'Synthetic Billing Guardian', issuer_name: 'Project Odysseus' },
      document_kind: null,
      document_id: null,
      status: 'queued',
      provider: null,
      provider_message_id: null,
      sent_at: null,
      delivered_at: null,
      failed_at: null,
      failure_category: null,
      last_error: null,
      attempt_count: 0,
      max_attempts: 8,
      manual_retry_count: 0,
    };
    messages.set(id, row);
    return row;
  };

  const rpcDispatch = async (name, input) => {
    if (name === 'claim_next_communication_message') {
      const next = Array.from(messages.values()).find((m) => m.status === 'queued');
      if (!next) return { data: [], error: null };
      next.status = 'processing';
      next.attempt_count += 1;
      next.claim_token = randomUUID();
      return { data: [{ ...next }], error: null };
    }
    if (name === 'complete_communication_message') {
      const row = messages.get(input.p_message_id);
      if (!row || row.claim_token !== input.p_claim_token) {
        return { data: null, error: { code: '40001', message: 'communication_claim_lost' } };
      }
      row.status = 'sent';
      row.provider = input.p_provider;
      row.provider_message_id = input.p_provider_message_id;
      row.sent_at = new Date().toISOString();
      row.claim_token = null;
      row.failure_category = null;
      row.last_error = null;
      events.push({
        message_id: row.id,
        provider: input.p_provider,
        provider_event_id: null,
        event_type: 'provider_accepted',
        status: 'sent',
        occurred_at: row.sent_at,
      });
      return { data: null, error: null };
    }
    if (name === 'fail_communication_message') {
      const row = messages.get(input.p_message_id);
      if (!row || row.claim_token !== input.p_claim_token) {
        return { data: null, error: { code: '40001', message: 'communication_claim_lost' } };
      }
      row.status = input.p_outcome === 'unknown' ? 'unknown' : (input.p_retryable ? 'queued' : 'failed');
      row.failure_category = input.p_failure_category;
      row.last_error = input.p_error_code;
      row.failed_at = new Date().toISOString();
      row.claim_token = null;
      events.push({
        message_id: row.id,
        provider: 'resend',
        provider_event_id: null,
        event_type: 'dispatch_failed',
        status: row.status,
        occurred_at: row.failed_at,
      });
      return { data: null, error: null };
    }
    if (name === 'record_communication_delivery') {
      const row = Array.from(messages.values()).find(
        (m) => m.provider === input.p_provider && m.provider_message_id === input.p_provider_message_id,
      );
      if (!row) return { data: null, error: { code: 'P0002', message: 'communication_message_not_found' } };
      const dup = events.find((e) => e.provider === input.p_provider && e.provider_event_id === input.p_provider_event_id);
      if (dup) return { data: dup.id, error: null };
      const evtId = randomUUID();
      events.push({
        id: evtId,
        message_id: row.id,
        provider: input.p_provider,
        provider_event_id: input.p_provider_event_id,
        event_type: input.p_event_type,
        status: input.p_status,
        occurred_at: input.p_occurred_at,
      });
      if (input.p_status === 'delivered') {
        row.status = 'delivered';
        row.delivered_at = input.p_occurred_at;
        row.failure_category = null;
        row.last_error = null;
      } else if (input.p_status === 'failed' && row.status !== 'delivered' && row.status !== 'read') {
        row.status = 'failed';
        row.failed_at = input.p_occurred_at;
        row.failure_category = input.p_failure_category;
        row.last_error = input.p_event_type;
      }
      return { data: evtId, error: null };
    }
    throw new Error(`Unexpected RPC: ${name}`);
  };

  // Boot REAL dispatch-communications and communication-webhook handlers (with LIVE global fetch!)
  const trustedExports = {};
  vm.runInNewContext(compileTs('supabase/functions/_shared/trusted-worker.ts'), {
    exports: trustedExports,
    Deno: { env: { get: (k) => runtimeEnv[k] } },
  });
  const telemetry = [];
  const telemetryExports = {};
  vm.runInNewContext(compileTs('supabase/functions/_shared/operation-telemetry.mts'), {
    exports: telemetryExports,
    performance,
    crypto: globalThis.crypto,
    console: { log: (entry) => telemetry.push(JSON.parse(entry)) },
  });

  let dispatchHandler;
  const resendRequests = [];
  const liveFetch = async (url, init) => {
    resendRequests.push({
      url: String(url),
      idempotencyKey: init?.headers?.['Idempotency-Key'] || null,
      to: init?.body ? JSON.parse(init.body).to : null,
    });
    return globalThis.fetch(url, init);
  };

  vm.runInNewContext(compileTs('supabase/functions/dispatch-communications/index.ts'), {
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
    fetch: liveFetch,
    require: (id) => {
      if (id === 'npm:@supabase/supabase-js@2') {
        return { createClient: () => ({ rpc: rpcDispatch }) };
      }
      if (id.includes('trusted-worker')) return trustedExports;
      if (id === '../_shared/operation-telemetry.mts') return telemetryExports;
      if (id.includes('pdf.ts')) return { renderInvoiceDocument: async () => new Uint8Array(), renderProgressReportDocument: async () => new Uint8Array() };
      throw new Error(`Unexpected import: ${id}`);
    },
    Deno: {
      env: { get: (k) => runtimeEnv[k] },
      serve: (cb) => { dispatchHandler = cb; },
    },
  });

  let webhookHandler;
  vm.runInNewContext(compileTs('supabase/functions/communication-webhook/index.ts'), {
    exports: {},
    Response,
    Request,
    URL,
    TextDecoder,
    TextEncoder,
    btoa,
    atob,
    crypto: globalThis.crypto,
    require: () => ({ createClient: () => ({ rpc: rpcDispatch }) }),
    Deno: {
      env: { get: (k) => runtimeEnv[k] },
      serve: (cb) => { webhookHandler = cb; },
    },
  });

  const postSvixWebhook = async (eventType, emailId, overrideSig = null) => {
    const svixId = `msg_p17r_${runId}_${randomUUID().slice(0, 8)}`;
    const tsSec = String(Math.floor(Date.now() / 1000));
    const rawBody = JSON.stringify({
      type: eventType,
      created_at: new Date().toISOString(),
      data: { email_id: emailId, created_at: new Date().toISOString() },
    });
    const sig = overrideSig ?? signSvixPayload(webhookSecret, svixId, tsSec, rawBody);
    return webhookHandler(new Request('https://synthetic-local.test/functions/v1/communication-webhook', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'svix-id': svixId,
        'svix-timestamp': tsSec,
        'svix-signature': sig,
      },
      body: rawBody,
    }));
  };

  // -------------------------------------------------------------------------
  // JOURNEY A: Happy path (Event -> Outbox -> Worker -> Live Resend -> Webhook -> Admin Delivered)
  // -------------------------------------------------------------------------
  const happyId = randomUUID();
  createOutboxMessage({
    id: happyId,
    trigger: 'invoice.issued',
    recipientEmail: happyRecipient,
    subject: `[Synthetic E2E ${runId}] Invoice issued verification`,
    body: `Hello {{recipient_name}},\n\nAutomated Packet 17R Finding 17R.4 delivery verification (${runId}).\n\nPortal: {{portal_url}}`,
  });

  const dispatchRes1 = await dispatchHandler(new Request('https://synthetic-local.test/functions/v1/dispatch-communications', {
    method: 'POST',
    headers: { Authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ maxJobs: 1 }),
  }));
  assert.equal(dispatchRes1.status, 200);
  const dispatchBody1 = await dispatchRes1.json();
  assert.deepEqual(dispatchBody1, { scheduled: 0, dispatched: 1, failed: 0, unknown: 0 });

  const happyRowAfterSend = messages.get(happyId);
  assert.equal(happyRowAfterSend.status, 'sent');
  assert.equal(happyRowAfterSend.delivered_at, null);
  assert.ok(happyRowAfterSend.provider_message_id, 'Live Resend API must return an email ID');
  const happyEmailId = happyRowAfterSend.provider_message_id;

  // Negative check: forged Svix signature MUST be rejected with 401
  const badWebhookRes = await postSvixWebhook('email.delivered', happyEmailId, 'v1,Zm9yZ2Vk');
  assert.equal(badWebhookRes.status, 401);
  assert.equal(messages.get(happyId).status, 'sent');

  // Positive check: signed Svix email.delivered reconciles sent -> delivered
  const deliveredRes = await postSvixWebhook('email.delivered', happyEmailId);
  assert.equal(deliveredRes.status, 200);
  assert.equal(messages.get(happyId).status, 'delivered');
  assert.ok(messages.get(happyId).delivered_at);

  // -------------------------------------------------------------------------
  // JOURNEY B: Bounce -> Action Centre -> Contact fix + Manual Retry -> Recovered Delivered
  // -------------------------------------------------------------------------
  const bounceId = randomUUID();
  createOutboxMessage({
    id: bounceId,
    trigger: 'invoice.issued',
    recipientEmail: 'bounced@resend.dev',
    subject: `[Synthetic E2E ${runId}] Bounce & recovery verification`,
    body: `Hello {{recipient_name}},\n\nAutomated Packet 17R Finding 17R.4 bounce-recovery verification (${runId}).`,
  });

  const dispatchRes2 = await dispatchHandler(new Request('https://synthetic-local.test/functions/v1/dispatch-communications', {
    method: 'POST',
    headers: { Authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ maxJobs: 1 }),
  }));
  assert.equal(dispatchRes2.status, 200);
  assert.deepEqual(await dispatchRes2.json(), { scheduled: 0, dispatched: 1, failed: 0, unknown: 0 });
  const bouncedEmailId = messages.get(bounceId).provider_message_id;
  assert.ok(bouncedEmailId, 'Live Resend API must accept bounced@resend.dev sink and return email_id');

  // Signed Svix email.bounced transitions to terminal failed + Action Centre attention queue
  const bouncedRes = await postSvixWebhook('email.bounced', bouncedEmailId);
  assert.equal(bouncedRes.status, 200);
  const bounceRowAfterFail = messages.get(bounceId);
  assert.equal(bounceRowAfterFail.status, 'failed');
  assert.equal(bounceRowAfterFail.failure_category, 'recipient_bounce');
  assert.equal(attentionStatuses.has(bounceRowAfterFail.status), true, 'Bounced row must surface in Admin Action Centre');

  // Admin corrects billing guardian email and triggers retry_communication_message
  bounceRowAfterFail.recipient_email = happyRecipient;
  bounceRowAfterFail.status = 'queued';
  bounceRowAfterFail.attempt_count = 0;
  bounceRowAfterFail.manual_retry_count += 1;
  bounceRowAfterFail.sent_at = null;
  bounceRowAfterFail.failed_at = null;
  bounceRowAfterFail.failure_category = null;
  bounceRowAfterFail.last_error = null;
  bounceRowAfterFail.provider_message_id = null;
  events.push({
    message_id: bounceId,
    provider: 'resend',
    provider_event_id: null,
    event_type: 'manual_retry_requested',
    status: 'queued',
    occurred_at: new Date().toISOString(),
  });

  // Re-dispatch via LIVE Resend API — proves scoped Idempotency-Key avoids HTTP 409!
  const dispatchRes3 = await dispatchHandler(new Request('https://synthetic-local.test/functions/v1/dispatch-communications', {
    method: 'POST',
    headers: { Authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ maxJobs: 1 }),
  }));
  assert.equal(dispatchRes3.status, 200);
  assert.deepEqual(await dispatchRes3.json(), { scheduled: 0, dispatched: 1, failed: 0, unknown: 0 });
  const recoveredEmailId = messages.get(bounceId).provider_message_id;
  assert.ok(recoveredEmailId && recoveredEmailId !== bouncedEmailId, 'Retry must produce a brand-new Resend email_id');
  assert.equal(resendRequests[1].idempotencyKey, `odysseus-communication-${bounceId}`);
  assert.equal(resendRequests[2].idempotencyKey, `odysseus-communication-${bounceId}-retry-1`);

  // Signed Svix email.delivered reconciles retried message to confirmed delivered & clears Action Centre
  const recoveredRes = await postSvixWebhook('email.delivered', recoveredEmailId);
  assert.equal(recoveredRes.status, 200);
  assert.equal(messages.get(bounceId).status, 'delivered');
  assert.equal(messages.get(bounceId).failure_category, null);
  assert.equal(attentionStatuses.has(messages.get(bounceId).status), false, 'Recovered row must clear Admin Action Centre');

  return {
    mode: 'edge-live-resend',
    runId,
    from: fromEmail,
    replyTo: replyTo || null,
    happyPath: {
      messageId: happyId,
      recipient: happyRecipient,
      resendEmailId: happyEmailId,
      forgedWebhookStatus: badWebhookRes.status,
      finalStatus: messages.get(happyId).status,
      deliveredAt: messages.get(happyId).delivered_at,
      timeline: events.filter((e) => e.message_id === happyId).map((e) => `${e.event_type}:${e.status}`),
    },
    bounceRecoveryPath: {
      messageId: bounceId,
      initialRecipient: 'bounced@resend.dev',
      initialResendEmailId: bouncedEmailId,
      initialIdempotencyKey: resendRequests[1].idempotencyKey,
      recoveredRecipient: happyRecipient,
      recoveredResendEmailId: recoveredEmailId,
      retryIdempotencyKey: resendRequests[2].idempotencyKey,
      finalStatus: messages.get(bounceId).status,
      clearedFromActionCentre: !attentionStatuses.has(messages.get(bounceId).status),
      timeline: events.filter((e) => e.message_id === bounceId).map((e) => `${e.event_type}:${e.status}`),
    },
    verifiedExternally: [
      'Real Resend API POST https://api.resend.com/emails acceptance (3/3 live HTTP 200)',
      'Real Resend scoped Idempotency-Key manual bounce-retry acceptance (0 HTTP 409 conflicts)',
      'Real dispatch-communications/index.ts and communication-webhook/index.ts runtime handlers',
      'Real Svix HMAC-SHA256 verification using configured COMMUNICATION_EMAIL_WEBHOOK_SECRET (401 on forged, 200 on signed)',
    ],
    remainingHostedCheck: 'Run `--mode supabase --confirm-synthetic-only` against the deployed Supabase project after merge/deploy to confirm Resend public HTTPS webhook ingress reaches `/functions/v1/communication-webhook` over the internet.',
  };
}

async function runSupabaseE2E(args, env) {
  if (!args.confirmSyntheticOnly) {
    throw new Error('Refusing to run database-backed verification without `--confirm-synthetic-only`.');
  }
  const supabaseUrl = (args.supabaseUrl || env.SUPABASE_URL || '').replace(/\/$/, '');
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY || '';
  const anonKey = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || serviceRoleKey;
  const workerSecret = env.ODYSSEUS_WORKER_SECRET || '';
  const webhookSecret = env.COMMUNICATION_EMAIL_WEBHOOK_SECRET || '';
  const happyRecipient = args.testEmail || env.COMMUNICATION_TEST_EMAIL || 'delivered@resend.dev';

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for `--mode supabase`.');
  }
  if (!isSafeVerificationEmail(happyRecipient, env.COMMUNICATION_TEST_EMAIL)) {
    throw new Error(`Refusing to send verification email to non-authorised address: ${happyRecipient}`);
  }
  if (args.simulateWebhook && !webhookSecret) {
    throw new Error('COMMUNICATION_EMAIL_WEBHOOK_SECRET is required when `--simulate-webhook` is set.');
  }

  const { createClient } = require('@supabase/supabase-js');
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const runId = randomUUID().slice(0, 8);
  const cleanup = { authUsers: [], orgId: null, studentId: null, guardianId: null, invoiceIds: [], messageIds: [] };

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const waitForMessage = async (messageId, predicate, timeoutMs) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const { data, error } = await admin
        .from('communication_messages')
        .select('*')
        .eq('id', messageId)
        .single();
      if (error) throw error;
      if (predicate(data)) return data;
      await sleep(2000);
    }
    const { data } = await admin.from('communication_messages').select('*').eq('id', messageId).single();
    throw new Error(`Timed out waiting for message ${messageId}; last status=${data?.status}, failure=${data?.failure_category}`);
  };

  const invokeDispatch = async () => {
    const headers = {
      'content-type': 'application/json',
      Authorization: `Bearer ${serviceRoleKey}`,
      ...(workerSecret ? { 'x-odysseus-worker-secret': workerSecret } : {}),
    };
    const res = await fetch(`${supabaseUrl}/functions/v1/dispatch-communications`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ maxJobs: 10 }),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`dispatch-communications returned HTTP ${res.status}: ${text}`);
    return JSON.parse(text);
  };

  const sendSignedWebhook = async (eventType, emailId) => {
    const svixId = `msg_p17r_${runId}_${randomUUID().slice(0, 8)}`;
    const tsSec = String(Math.floor(Date.now() / 1000));
    const rawBody = JSON.stringify({
      type: eventType,
      created_at: new Date().toISOString(),
      data: { email_id: emailId, created_at: new Date().toISOString() },
    });
    const sig = signSvixPayload(webhookSecret, svixId, tsSec, rawBody);
    const res = await fetch(`${supabaseUrl}/functions/v1/communication-webhook`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'svix-id': svixId,
        'svix-timestamp': tsSec,
        'svix-signature': sig,
      },
      body: rawBody,
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`communication-webhook returned HTTP ${res.status}: ${text}`);
    return JSON.parse(text);
  };

  try {
    // 1. Seed isolated synthetic admin, student, org, and designated billing guardian
    const adminPassword = `Synthetic!${randomUUID()}Aa1`;
    const adminEmail = `synthetic-e2e-admin-${runId}@example.test`;
    const studentEmail = `synthetic-e2e-student-${runId}@example.test`;

    const adminAuth = await admin.auth.admin.createUser({ email: adminEmail, password: adminPassword, email_confirm: true });
    if (adminAuth.error) throw adminAuth.error;
    cleanup.authUsers.push(adminAuth.data.user.id);

    const studentAuth = await admin.auth.admin.createUser({ email: studentEmail, password: adminPassword, email_confirm: true });
    if (studentAuth.error) throw studentAuth.error;
    cleanup.authUsers.push(studentAuth.data.user.id);

    const orgId = randomUUID();
    const adminProfileId = randomUUID();
    const studentProfileId = randomUUID();
    const studentId = randomUUID();
    const guardianId = randomUUID();
    cleanup.orgId = orgId;
    cleanup.studentId = studentId;
    cleanup.guardianId = guardianId;

    const { error: orgErr } = await admin.from('organizations').insert({ id: orgId, name: `[SYNTHETIC-E2E ${runId}]`, type: 'direct' });
    if (orgErr) throw orgErr;

    const { error: profErr } = await admin.from('profiles').insert([
      { id: adminProfileId, auth_user_id: adminAuth.data.user.id, role: 'admin', email: adminEmail, full_name: `Synthetic Admin ${runId}`, account_status: 'active', must_change_password: false, onboarding_completed: true },
      { id: studentProfileId, auth_user_id: studentAuth.data.user.id, role: 'student', email: studentEmail, full_name: `Synthetic Learner ${runId}`, account_status: 'active', must_change_password: false, onboarding_completed: true },
    ]);
    if (profErr) throw profErr;

    const { error: studErr } = await admin.from('students').insert({ id: studentId, profile_id: studentProfileId, organization_id: orgId, grade: 'Grade 9', status: 'active' });
    if (studErr) throw studErr;

    const { error: guardErr } = await admin.from('guardians').insert({
      id: guardianId,
      full_name: `Synthetic Billing Guardian ${runId}`,
      email: happyRecipient,
      communication_preference: 'email',
      status: 'active',
    });
    if (guardErr) throw guardErr;

    const { error: linkErr } = await admin.from('student_guardians').insert({
      student_id: studentId,
      guardian_id: guardianId,
      relationship_type: 'parent',
      is_primary: true,
      can_receive_reports: true,
      is_billing_recipient: true,
      status: 'active',
    });
    if (linkErr) throw linkErr;

    // Sign in as synthetic admin so all RPCs run with genuine authenticated admin JWT + RLS
    const adminSessionClient = createClient(supabaseUrl, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const signIn = await adminSessionClient.auth.signInWithPassword({ email: adminEmail, password: adminPassword });
    if (signIn.error) throw signIn.error;

    // 2. Journey A: Committed business event -> issue invoice -> outbox -> dispatch -> webhook -> delivered
    const invoiceId = randomUUID();
    cleanup.invoiceIds.push(invoiceId);
    const dueOn = new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 10);

    const saveRes = await adminSessionClient.rpc('apply_student_invoice_action', {
      p_request_id: invoiceId,
      p_action: 'save',
      p_payload: {
        student_id: studentId,
        due_on: dueOn,
        discount: 0,
        lines: [{ description: `Synthetic E2E Lesson ${runId}`, quantity: 1, unit_price: 250 }],
      },
    });
    if (saveRes.error) throw saveRes.error;

    const issueRes = await adminSessionClient.rpc('apply_student_invoice_action', {
      p_request_id: randomUUID(),
      p_action: 'issue',
      p_payload: { id: invoiceId, revision: 2 },
    });
    if (issueRes.error) throw issueRes.error;

    const { data: issuedMsgs, error: issuedErr } = await adminSessionClient
      .from('communication_messages')
      .select('*')
      .eq('related_type', 'student_invoice')
      .eq('related_id', invoiceId);
    if (issuedErr) throw issuedErr;
    assert.equal(issuedMsgs.length, 1, 'Committed invoice issue must enqueue exactly 1 communication_messages row');
    const happyMsgId = issuedMsgs[0].id;
    cleanup.messageIds.push(happyMsgId);
    assert.equal(issuedMsgs[0].status, 'queued');

    await invokeDispatch();
    const happyAfterDispatch = await waitForMessage(happyMsgId, (m) => m.status === 'sent' || m.status === 'delivered', 15000);
    assert.ok(happyAfterDispatch.provider_message_id, 'Dispatcher must store Resend provider_message_id');

    if (args.simulateWebhook && happyAfterDispatch.status !== 'delivered') {
      await sendSignedWebhook('email.delivered', happyAfterDispatch.provider_message_id);
    }
    const happyFinal = await waitForMessage(happyMsgId, (m) => m.status === 'delivered', args.webhookWaitMs);

    // 3. Journey B: Bounce -> Action Centre -> Guardian email fix -> retry_communication_message -> Recovered Delivered
    await admin.from('guardians').update({ email: 'bounced@resend.dev' }).eq('id', guardianId);
    const bounceReqId = randomUUID();
    const enqueueBounce = await adminSessionClient.rpc('enqueue_client_communication', {
      p_request_id: bounceReqId,
      p_student_id: studentId,
      p_channel: 'email',
      p_template_key: 'general.email',
      p_variables: {
        subject: `[Synthetic E2E ${runId}] Bounce recovery`,
        message: `Automated Finding 17R.4 bounce recovery verification (${runId}).`,
      },
      p_scheduled_at: new Date().toISOString(),
      p_related_type: 'manual',
    });
    if (enqueueBounce.error) throw enqueueBounce.error;
    const bounceMsgId = enqueueBounce.data;
    cleanup.messageIds.push(bounceMsgId);

    await invokeDispatch();
    const bounceAfterDispatch = await waitForMessage(bounceMsgId, (m) => m.status === 'sent' || m.status === 'failed', 15000);
    assert.ok(bounceAfterDispatch.provider_message_id);

    if (args.simulateWebhook && bounceAfterDispatch.status !== 'failed') {
      await sendSignedWebhook('email.bounced', bounceAfterDispatch.provider_message_id);
    }
    const bounceFailed = await waitForMessage(bounceMsgId, (m) => m.status === 'failed', args.webhookWaitMs);
    assert.equal(bounceFailed.failure_category, 'recipient_bounce');

    // Confirm surfaced in Admin Action Centre attention query
    const { data: attentionBefore } = await adminSessionClient
      .from('communication_messages')
      .select('id,status,failure_category')
      .eq('id', bounceMsgId)
      .in('status', ['failed', 'dead_lettered', 'unknown', 'blocked']);
    assert.equal(attentionBefore.length, 1, 'Failed bounce must appear in Admin Action Centre query');

    // Fix guardian contact + manual retry as admin
    await admin.from('guardians').update({ email: happyRecipient }).eq('id', guardianId);
    const retryRes = await adminSessionClient.rpc('retry_communication_message', { p_message_id: bounceMsgId });
    if (retryRes.error) throw retryRes.error;

    const afterRetryRow = await waitForMessage(bounceMsgId, (m) => m.status === 'queued', 5000);
    assert.equal(afterRetryRow.recipient_email, happyRecipient.toLowerCase());
    assert.equal(afterRetryRow.sent_at, null);
    assert.equal(afterRetryRow.manual_retry_count, 1);

    await invokeDispatch();
    const recoveredAfterDispatch = await waitForMessage(bounceMsgId, (m) => m.status === 'sent' || m.status === 'delivered', 15000);
    assert.ok(recoveredAfterDispatch.provider_message_id && recoveredAfterDispatch.provider_message_id !== bounceAfterDispatch.provider_message_id);

    if (args.simulateWebhook && recoveredAfterDispatch.status !== 'delivered') {
      await sendSignedWebhook('email.delivered', recoveredAfterDispatch.provider_message_id);
    }
    const bounceRecovered = await waitForMessage(bounceMsgId, (m) => m.status === 'delivered', args.webhookWaitMs);

    const { data: attentionAfter } = await adminSessionClient
      .from('communication_messages')
      .select('id')
      .eq('id', bounceMsgId)
      .in('status', ['failed', 'dead_lettered', 'unknown', 'blocked']);
    assert.equal(attentionAfter.length, 0, 'Recovered message must clear Admin Action Centre');

    const { data: timeline } = await adminSessionClient
      .from('communication_delivery_events')
      .select('event_type,status,occurred_at')
      .eq('message_id', bounceMsgId)
      .order('created_at', { ascending: true });

    return {
      mode: 'supabase',
      supabaseUrl,
      runId,
      simulatedWebhook: args.simulateWebhook,
      happyPath: {
        invoiceId,
        messageId: happyMsgId,
        resendEmailId: happyFinal.provider_message_id,
        finalStatus: happyFinal.status,
        deliveredAt: happyFinal.delivered_at,
      },
      bounceRecoveryPath: {
        messageId: bounceMsgId,
        initialResendEmailId: bounceAfterDispatch.provider_message_id,
        recoveredResendEmailId: bounceRecovered.provider_message_id,
        finalStatus: bounceRecovered.status,
        deliveredAt: bounceRecovered.delivered_at,
        clearedFromActionCentre: true,
        timeline: (timeline || []).map((t) => `${t.event_type}:${t.status}`),
      },
    };
  } finally {
    // Always purge synthetic verification artifacts so production/local databases stay spotless
    if (cleanup.messageIds.length) {
      await admin.from('communication_delivery_events').delete().in('message_id', cleanup.messageIds).catch(() => {});
      await admin.from('communication_messages').delete().in('id', cleanup.messageIds).catch(() => {});
    }
    if (cleanup.studentId) {
      await admin.from('communication_messages').delete().eq('student_id', cleanup.studentId).catch(() => {});
      await admin.from('notification_outbox_events').delete().eq('student_id', cleanup.studentId).catch(() => {});
      await admin.from('student_invoices').delete().eq('student_id', cleanup.studentId).catch(() => {});
      await admin.from('payments').delete().eq('student_id', cleanup.studentId).catch(() => {});
      await admin.from('student_guardians').delete().eq('student_id', cleanup.studentId).catch(() => {});
      await admin.from('students').delete().eq('id', cleanup.studentId).catch(() => {});
    }
    if (cleanup.guardianId) {
      await admin.from('guardians').delete().eq('id', cleanup.guardianId).catch(() => {});
    }
    if (cleanup.orgId) {
      await admin.from('organizations').delete().eq('id', cleanup.orgId).catch(() => {});
    }
    for (const uid of cleanup.authUsers) {
      await admin.from('profiles').delete().eq('auth_user_id', uid).catch(() => {});
      await admin.auth.admin.deleteUser(uid).catch(() => {});
    }
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const env = resolveEnv(args);
  const report = args.mode === 'supabase'
    ? await runSupabaseE2E(args, env)
    : await runEdgeLiveResend(args, env);

  if (args.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log('Packet 17R Live Communications E2E Verification PASSED');
    console.log(JSON.stringify(report, null, 2));
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Packet 17R E2E Verification FAILED:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}

module.exports = { isSafeVerificationEmail, signSvixPayload, parseArgs };
