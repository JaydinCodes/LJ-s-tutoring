const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');

const source = fs.readFileSync(path.join(__dirname, '../../supabase/functions/communication-webhook/index.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const secret = Buffer.from('test-only webhook secret');
const eventId = 'event-fixture';
const body = JSON.stringify({ type: 'email.delivered', data: { email_id: 'message-fixture' } });

function webhook(rpcError) {
  let handler;
  const deliveries = [];
  vm.runInNewContext(compiled, {
    exports: {}, Response, TextDecoder, TextEncoder, btoa, atob, crypto: globalThis.crypto,
    require: () => ({
      createClient: () => ({
        rpc: async (name, input) => {
          deliveries.push({ name, input });
          return { error: rpcError };
        },
      }),
    }),
    Deno: {
      env: { get: (name) => ({
        SUPABASE_URL: 'https://fixture.test',
        SUPABASE_SERVICE_ROLE_KEY: 'service-key-fixture',
        COMMUNICATION_EMAIL_WEBHOOK_SECRET: `whsec_${secret.toString('base64')}`,
      }[name]) },
      serve: (callback) => { handler = callback; },
    },
  });
  return { handler, deliveries };
}

function signedRequest(timestamp, payload = body) {
  const signature = createHmac('sha256', secret).update(`${eventId}.${timestamp}.${payload}`).digest('base64');
  return new Request('https://fixture.test/webhook', {
    method: 'POST',
    body: payload,
    headers: { 'svix-id': eventId, 'svix-timestamp': timestamp, 'svix-signature': `v1,${signature}` },
  });
}

test('signed delivery callbacks reach the idempotent database RPC', async () => {
  const { handler, deliveries } = webhook();
  const response = await handler(signedRequest(String(Math.floor(Date.now() / 1000))));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { received: true, processed: 1 });
  assert.equal(deliveries[0].name, 'record_communication_delivery');
  assert.equal(deliveries[0].input.p_provider_event_id, eventId);
});

test('malformed and stale timestamps never reach the delivery RPC', async () => {
  const { handler, deliveries } = webhook();
  for (const timestamp of ['invalid', '1']) {
    assert.equal((await handler(signedRequest(timestamp))).status, 401);
  }
  assert.equal(deliveries.length, 0);
});

test('receipt write failures yield a retryable response without provider or database details', async () => {
  const { handler } = webhook({ message: 'private database information' });
  const response = await handler(signedRequest(String(Math.floor(Date.now() / 1000))));
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'delivery_record_unavailable' });
});

test('oversize input is rejected before parsing or recording a delivery', async () => {
  const { handler, deliveries } = webhook();
  const response = await handler(signedRequest(String(Math.floor(Date.now() / 1000)), ' '.repeat(256 * 1024 + 1)));
  assert.equal(response.status, 413);
  assert.equal(deliveries.length, 0);
});
