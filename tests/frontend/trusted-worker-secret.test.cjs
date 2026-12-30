'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, ...rel.split('/')), 'utf8');

function extractTrustedWorkerHelpers() {
  const source = read('supabase/functions/_shared/trusted-worker.ts');
  const js = source
    .replace(/export const /g, 'const ')
    .replace(/export function /g, 'function ')
    .replace(/: string = Deno\.env\.get\('ODYSSEUS_WORKER_SECRET'\) \?\? ''/g, " = ''")
    .replace(/: (string|boolean|Request)/g, '');
  const factory = new Function(
    `${js}\nreturn { WORKER_SECRET_HEADER, isTrustedServiceWorkerToken, isTrustedWorkerSecretHeader };`,
  );
  return factory();
}

test('isTrustedWorkerSecretHeader enforces 32-char minimum and constant-time exact match', () => {
  const { WORKER_SECRET_HEADER, isTrustedWorkerSecretHeader } = extractTrustedWorkerHelpers();
  assert.equal(WORKER_SECRET_HEADER, 'x-odysseus-worker-secret');

  const validSecret = 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8';
  const reqWith = (val) => new Request('https://example.test', val === null ? {} : { headers: { [WORKER_SECRET_HEADER]: val } });

  assert.equal(isTrustedWorkerSecretHeader(reqWith(validSecret), validSecret), true);
  assert.equal(isTrustedWorkerSecretHeader(reqWith(`  ${validSecret}  `), validSecret), true);
  assert.equal(isTrustedWorkerSecretHeader(reqWith(validSecret), ''), false);
  assert.equal(isTrustedWorkerSecretHeader(reqWith('short-secret'), 'short-secret'), false);
  assert.equal(isTrustedWorkerSecretHeader(reqWith(null), validSecret), false);
  assert.equal(isTrustedWorkerSecretHeader(reqWith(`${validSecret.slice(0, -1)}X`), validSecret), false);
  assert.equal(isTrustedWorkerSecretHeader(reqWith(`${validSecret}extra`), validSecret), false);
});

test('all 7 privileged worker Edge Functions wire the constant-time worker secret fallback', () => {
  for (const fn of [
    'supabase/functions/cleanup-submission-assets/index.ts',
    'supabase/functions/dispatch-communications/index.ts',
    'supabase/functions/dispatch-notification-outbox/index.ts',
    'supabase/functions/grade-submission/index.ts',
    'supabase/functions/refresh-stale-weekly-reports/index.ts',
  ]) {
    const src = read(fn);
    assert.match(src, /isTrustedWorkerSecretHeader\(/, `${fn} must check isTrustedWorkerSecretHeader`);
  }

  for (const fn of [
    'supabase/functions/process-privacy-deletion/index.ts',
    'supabase/functions/process-tutor-deletion/index.ts',
  ]) {
    const src = read(fn);
    assert.match(src, /matchesWorkerSecretHeader\(/, `${fn} must check matchesWorkerSecretHeader`);
  }

  const deletionShared = read('supabase/functions/_shared/deletion-worker-request.ts');
  assert.match(deletionShared, /MIN_WORKER_SECRET_LENGTH = 32/);
  assert.match(deletionShared, /timingSafeEqual/);
});

test('forward-only migration wires private.worker_http_headers across all four schedule bootstraps', () => {
  const migration = read('supabase/migrations/20261230100000_worker_secret_header_support.sql');
  assert.match(migration, /create or replace function private\.worker_http_headers\(/);
  assert.match(migration, /set search_path = ''/);
  assert.match(migration, /'x-odysseus-worker-secret', v_worker_secret/);
  assert.match(migration, /revoke all on function private\.worker_http_headers\(text\) from public, anon, authenticated/);
  assert.match(migration, /ensure_recovery_schedules/);
  assert.match(migration, /ensure_notification_outbox_schedule/);
  assert.match(migration, /ensure_weekly_report_refresh_schedule/);
  assert.match(migration, /ensure_communication_schedules/);
});
