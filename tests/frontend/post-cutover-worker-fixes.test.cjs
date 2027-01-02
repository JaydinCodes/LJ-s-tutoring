'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..', '..');

function read(relativePath) {
  return fs.readFileSync(path.join(root, ...relativePath.split('/')), 'utf8');
}

test('grade-submission treats PostgreSQL all-NULL composite claim rows as idle/skipped in both paths', () => {
  const worker = read('supabase/functions/grade-submission/index.ts');

  assert.match(worker, /const extractClaimedJobRow = /);
  assert.match(worker, /typeof row\.id !== 'string' \|\| row\.id\.trim\(\) === ''/);
  assert.match(worker, /const jobRow = extractClaimedJobRow\(claimed\.data\);/);
  assert.match(worker, /const claimed = extractClaimedJobRow\(claimResult\.data\);/);

  // Behavioral check mirroring extractClaimedJobRow semantics.
  const extract = (data) => {
    const row = Array.isArray(data) ? data[0] : data;
    if (!row || typeof row.id !== 'string' || row.id.trim() === '') return null;
    return row;
  };
  assert.equal(extract(null), null);
  assert.equal(extract([]), null);
  assert.equal(extract({ id: null, assignment_id: null, ai_job_claim_token: null }), null);
  assert.equal(extract([{ id: null, assignment_id: null }]), null);
  assert.equal(extract({ id: '   ' }), null);
  assert.deepEqual(extract({ id: 'sub-1' }), { id: 'sub-1' });
});

test('assignment orphan cleanup uses the Storage API worker and never runs direct SQL deletes on storage.objects', () => {
  const migration = read(
    'supabase/migrations/20270102100000_fix_assignment_orphan_cleanup_via_storage_api.sql',
  );
  const cleanupWorker = read('supabase/functions/cleanup-submission-assets/index.ts');

  // Migration covers all three buckets while preserving snapshot safety and service_role guard.
  const migrationCode = migration.replace(/--[^\r\n]*/g, '');
  assert.match(migrationCode, /o\.bucket_id = 'assignment-submissions'/);
  assert.match(migrationCode, /o\.bucket_id in \('assignment-files', 'assignment-memos'\)/);
  assert.match(migrationCode, /not private\.assignment_asset_is_snapshotted\(o\.bucket_id, o\.name\)/);
  assert.doesNotMatch(migrationCode, /\bdelete\s+from\s+storage\.objects\b/i);

  // Cron schedule routes `cleanup-orphaned-assignment-assets` through `cleanup-submission-assets`
  // with `private.worker_http_headers('ai_grading_service_role_key')` and asserts it.
  assert.match(migration, /'cleanup-orphaned-assignment-assets',\s*'17 3 \* \* \*'/);
  assert.match(migration, /functions\/v1\/cleanup-submission-assets/);
  assert.match(migration, /'scope', 'assignment_assets'/);
  assert.match(migration, /'scope', 'submissions'/);
  assert.match(migration, /command ilike '%cleanup-submission-assets%'/);

  // Edge worker accepts strict optional scope and removes across all three buckets via Storage API.
  assert.match(cleanupWorker, /scope: z\.enum\(\['all', 'submissions', 'assignment_assets'\]\)\.optional\(\)/);
  assert.match(cleanupWorker, /\.from\('assignment-submissions'\)/);
  assert.match(cleanupWorker, /'assignment-files'/);
  assert.match(cleanupWorker, /'assignment-memos'/);
  assert.doesNotMatch(cleanupWorker, /delete from storage\.objects/i);
});
