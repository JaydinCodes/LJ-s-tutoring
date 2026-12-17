const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const migration = read('supabase/migrations/20261216300000_client_communications.sql');
const worker = read('supabase/functions/dispatch-communications/index.ts');
const webhook = read('supabase/functions/communication-webhook/index.ts');
const config = read('supabase/config.toml');
const route = read('src/features/admin/AdminCommunicationsRoute.tsx');

test('communications use a durable idempotent outbox with bounded retry state', () => {
  assert.match(migration, /create table public\.communication_messages/);
  assert.match(migration, /idempotency_key text not null unique/);
  assert.match(migration, /claim_next_communication_message/);
  assert.match(migration, /attempt_count < max_attempts/);
  assert.match(migration, /fail_communication_message/);
  assert.match(migration, /communication_delivery_events/);
});

test('communications enforce client preferences at queue and dispatch time', () => {
  assert.match(migration, /private\.communication_allowed/);
  assert.match(migration, /payment_reminders_enabled/);
  assert.match(migration, /status in \('scheduled', 'queued', 'processing'\)/);
  assert.match(migration, /not private\.communication_allowed/);
  assert.match(route, /Opt-outs are enforced when a message is queued/);
});

test('invoice, receipt and overdue reminder communications are queued transactionally', () => {
  assert.match(migration, /student_invoice_communication/);
  assert.match(migration, /payment_receipt_communication/);
  assert.match(migration, /enqueue_overdue_payment_reminders/);
  assert.match(migration, /IYYY-IW/);
  assert.match(migration, /payment-reminder:' \|\| v_invoice\.id::text \|\| ':' \|\| v_week/);
});

test('development dispatch redirects to configured test recipients and keeps secrets server-side', () => {
  assert.match(worker, /COMMUNICATION_ENVIRONMENT/);
  assert.match(worker, /COMMUNICATION_TEST_EMAIL/);
  assert.match(worker, /COMMUNICATION_TEST_WHATSAPP/);
  assert.match(worker, /test_email_required/);
  assert.match(worker, /test_whatsapp_required/);
  assert.doesNotMatch(worker, /RESEND_API_KEY\s*=\s*['"][^'"]+['"]/);
  assert.doesNotMatch(worker, /WHATSAPP_ACCESS_TOKEN\s*=\s*['"][^'"]+['"]/);
});

test('provider webhooks verify signatures and the dispatcher remains JWT protected', () => {
  assert.match(webhook, /x-hub-signature-256/);
  assert.match(webhook, /svix-signature/);
  assert.match(config, /\[functions\.dispatch-communications\][\s\S]*?verify_jwt = true/);
  assert.match(config, /\[functions\.communication-webhook\][\s\S]*?verify_jwt = false/);
});

test('admin communications design provides compose, schedule, templates, preferences and history', () => {
  assert.match(route, /Compose message/);
  assert.match(route, /Schedule message/);
  assert.match(route, /Reusable templates/);
  assert.match(route, /Client preferences/);
  assert.match(route, /Communication history/);
});
