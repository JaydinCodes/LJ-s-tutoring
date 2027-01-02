'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const drill = require('../../ops/backup/odysseus-dr-drill.cjs');

test('DR drill containment SQL neutralizes cron jobs, Vault secrets, sessions, Moodle tokens, comms, leases, and probes anon', () => {
  const sql = drill.CONTAINMENT_AND_ASSERTION_SQL;
  assert.match(sql, /cron\.unschedule\(jobid\)/);
  assert.match(sql, /DELETE FROM vault\.secrets/);
  assert.match(sql, /odysseus_worker_secret/);
  assert.match(sql, /TRUNCATE TABLE net\.http_request_queue/);
  assert.match(sql, /TRUNCATE TABLE auth\.refresh_tokens, auth\.sessions CASCADE/);
  assert.match(sql, /TRUNCATE TABLE private\.moodle_learner_tokens/);
  assert.match(sql, /dr_isolated_restore_containment/);
  assert.match(sql, /processing_lease_expires_at = NULL/);
  assert.match(sql, /SET LOCAL ROLE anon/);
});

test('evaluateDrillReport passes only when containment, security, anon block, migrations, and restored rows all pass', () => {
  const clean = {
    containment: {
      cron_jobs_remaining: 0,
      prod_vault_refs: 0,
      inherited_sessions: 0,
      inherited_moodle_tokens: 0,
      active_moodle_links: 0,
      queued_comms: 0,
      active_deletion_leases: 0,
    },
    migrations: {
      applied_count: 169,
      latest_version: '20261228140000',
    },
    security: {
      public_storage_buckets: 0,
      private_storage_buckets: 7,
      rls_disabled_core_tables: 0,
      anon_profiles_blocked: true,
    },
    restored_counts: {
      profiles: 12,
    },
  };
  assert.deepEqual(drill.evaluateDrillReport(clean), []);

  const emptyOrLeaky = {
    containment: {
      cron_jobs_remaining: 1,
      prod_vault_refs: 2,
      inherited_sessions: 0,
      inherited_moodle_tokens: 1,
      active_moodle_links: 1,
      queued_comms: 2,
      active_deletion_leases: 1,
    },
    migrations: {
      applied_count: 0,
      latest_version: null,
    },
    security: {
      public_storage_buckets: 1,
      private_storage_buckets: 0,
      rls_disabled_core_tables: 1,
      anon_profiles_blocked: false,
    },
    restored_counts: {
      profiles: 0,
    },
  };
  const failures = drill.evaluateDrillReport(emptyOrLeaky);
  assert.equal(failures.length, 12);
  assert.ok(failures.includes('cron_jobs_remaining != 0'));
  assert.ok(failures.includes('prod_vault_refs != 0'));
  assert.ok(failures.includes('inherited_moodle_tokens != 0'));
  assert.ok(failures.includes('active_moodle_links != 0'));
  assert.ok(failures.includes('queued_comms != 0'));
  assert.ok(failures.includes('active_deletion_leases != 0'));
  assert.ok(failures.includes('public_storage_buckets != 0'));
  assert.ok(failures.includes('private_storage_buckets < 7'));
  assert.ok(failures.includes('rls_disabled_core_tables != 0'));
  assert.ok(failures.includes('anon_profiles_blocked != true'));
  assert.ok(failures.includes('migrations.applied_count < 169'));
  assert.ok(failures.includes('restored_counts.profiles < 1'));
});
