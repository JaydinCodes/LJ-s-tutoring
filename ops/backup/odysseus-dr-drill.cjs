#!/usr/bin/env node
'use strict';

/**
 * Project Odysseus — Isolated Disaster Recovery (DR) Drill Runner
 *
 * Exercises a real, timed, network-isolated restore from an encrypted
 * `odysseus-backup-*.tar.gz.enc` archive without ever contacting production:
 *   1. Decrypts archive in a temporary directory & validates outer + inner SHA-256 manifests
 *      (Supabase DB dumps, all private Storage buckets, and Azure Moodle archive).
 *   2. Launches a disposable Supabase Postgres 17 container with `--network none`
 *      and `-c cron.database_name=disabled_dr_containment` so neither pg_cron nor pg_net
 *      can fire outbound traffic.
 *   3. Restores `roles.sql` (if present), `schema.sql`, and `data.sql` (under
 *      `session_replication_role = 'replica'` so triggers do not fire during replay).
 *   4. Executes mandatory post-restore containment SQL (cron unschedule, Vault scrub,
 *      pg_net queue purge, Auth sessions/tokens & Moodle learner tokens truncate,
 *      Moodle link revocation, communication queue cancellation, deletion lease clearing)
 *      and asserts zero leaks, zero public buckets, RLS enforcement, anon denial, and
 *      non-empty restored migrations/records.
 *   5. Prints a single zero-PII `DR_DRILL_RESULT={...}` summary with measured RTO.
 *   6. Destroys the isolated container and wipes all temporary decrypted files in `finally`.
 */

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const backup = require('./odysseus-backup.cjs');

const DEFAULT_PG_IMAGE = 'public.ecr.aws/supabase/postgres:17.6.1.176';

const CONTAINMENT_AND_ASSERTION_SQL = `
DO $$
BEGIN
  IF to_regclass('cron.job') IS NOT NULL THEN
    PERFORM cron.unschedule(jobid) FROM cron.job;
  END IF;
  IF to_regclass('vault.secrets') IS NOT NULL THEN
    DELETE FROM vault.secrets
     WHERE name IN (
       'ai_grading_service_role_key',
       'communication_service_role_key',
       'communication_functions_base_url',
       'odysseus_worker_secret'
     )
        OR secret ILIKE '%jscrgpwyniphagitliuz%';
  END IF;
  IF to_regclass('net.http_request_queue') IS NOT NULL THEN
    EXECUTE 'TRUNCATE TABLE net.http_request_queue';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'net') THEN
    EXECUTE 'REVOKE ALL ON SCHEMA net FROM public, anon, authenticated, service_role';
  END IF;
  IF to_regclass('auth.refresh_tokens') IS NOT NULL AND to_regclass('auth.sessions') IS NOT NULL THEN
    EXECUTE 'TRUNCATE TABLE auth.refresh_tokens, auth.sessions CASCADE';
  END IF;
  IF to_regclass('private.moodle_learner_tokens') IS NOT NULL THEN
    EXECUTE 'TRUNCATE TABLE private.moodle_learner_tokens';
  END IF;
  IF to_regclass('private.moodle_learner_links') IS NOT NULL THEN
    EXECUTE $q$UPDATE private.moodle_learner_links SET status = 'revoked', revoked_at = now() WHERE status <> 'revoked'$q$;
  END IF;
  IF to_regclass('public.communication_messages') IS NOT NULL THEN
    EXECUTE $q$UPDATE public.communication_messages SET status = 'cancelled', last_error = 'dr_isolated_restore_containment' WHERE status IN ('queued','retry','sending')$q$;
  END IF;
  IF to_regclass('public.privacy_requests') IS NOT NULL THEN
    EXECUTE 'UPDATE public.privacy_requests SET processing_lease_expires_at = NULL WHERE processing_lease_expires_at IS NOT NULL';
  END IF;
  IF to_regclass('public.tutor_deletion_requests') IS NOT NULL THEN
    EXECUTE 'UPDATE public.tutor_deletion_requests SET processing_lease_expires_at = NULL WHERE processing_lease_expires_at IS NOT NULL';
  END IF;
END $$;

CREATE TEMP TABLE IF NOT EXISTS _dr_anon_probe (
  anon_profiles_blocked boolean NOT NULL
);
TRUNCATE TABLE _dr_anon_probe;

DO $$
DECLARE
  v_count bigint := -1;
BEGIN
  IF to_regclass('public.profiles') IS NULL THEN
    INSERT INTO _dr_anon_probe VALUES (false);
    RETURN;
  END IF;
  BEGIN
    SET LOCAL ROLE anon;
    SELECT count(*) INTO v_count FROM public.profiles;
    RESET ROLE;
    INSERT INTO _dr_anon_probe VALUES (v_count = 0);
  EXCEPTION
    WHEN insufficient_privilege THEN
      RESET ROLE;
      INSERT INTO _dr_anon_probe VALUES (true);
  END;
END $$;

SELECT jsonb_build_object(
  'containment', jsonb_build_object(
    'cron_jobs_remaining', CASE WHEN to_regclass('cron.job') IS NOT NULL THEN (SELECT count(*) FROM cron.job) ELSE 0 END,
    'prod_vault_refs', CASE WHEN to_regclass('vault.secrets') IS NOT NULL THEN (SELECT count(*) FROM vault.secrets WHERE secret ILIKE '%jscrgpwyniphagitliuz%' OR name IN ('ai_grading_service_role_key','communication_service_role_key','communication_functions_base_url','odysseus_worker_secret')) ELSE 0 END,
    'inherited_sessions', CASE WHEN to_regclass('auth.sessions') IS NOT NULL THEN (SELECT count(*) FROM auth.sessions) ELSE 0 END,
    'inherited_moodle_tokens', CASE WHEN to_regclass('private.moodle_learner_tokens') IS NOT NULL THEN (SELECT count(*) FROM private.moodle_learner_tokens) ELSE 0 END,
    'active_moodle_links', CASE WHEN to_regclass('private.moodle_learner_links') IS NOT NULL THEN (SELECT count(*) FROM private.moodle_learner_links WHERE status <> 'revoked') ELSE 0 END,
    'queued_comms', CASE WHEN to_regclass('public.communication_messages') IS NOT NULL THEN (SELECT count(*) FROM public.communication_messages WHERE status IN ('queued','retry','sending')) ELSE 0 END,
    'active_deletion_leases',
      (CASE WHEN to_regclass('public.privacy_requests') IS NOT NULL THEN (SELECT count(*) FROM public.privacy_requests WHERE processing_lease_expires_at IS NOT NULL) ELSE 0 END) +
      (CASE WHEN to_regclass('public.tutor_deletion_requests') IS NOT NULL THEN (SELECT count(*) FROM public.tutor_deletion_requests WHERE processing_lease_expires_at IS NOT NULL) ELSE 0 END)
  ),
  'migrations', jsonb_build_object(
    'applied_count', CASE WHEN to_regclass('supabase_migrations.schema_migrations') IS NOT NULL THEN (SELECT count(*) FROM supabase_migrations.schema_migrations) ELSE 0 END,
    'latest_version', CASE WHEN to_regclass('supabase_migrations.schema_migrations') IS NOT NULL THEN (SELECT max(version) FROM supabase_migrations.schema_migrations) ELSE NULL END
  ),
  'security', jsonb_build_object(
    'public_storage_buckets', CASE WHEN to_regclass('storage.buckets') IS NOT NULL THEN (SELECT count(*) FROM storage.buckets WHERE public = true) ELSE -1 END,
    'private_storage_buckets', CASE WHEN to_regclass('storage.buckets') IS NOT NULL THEN (SELECT count(*) FROM storage.buckets WHERE public = false) ELSE -1 END,
    'rls_disabled_core_tables', (
      SELECT count(*)
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relname IN ('profiles','profile_identities','students','guardians','tutors','assignments','assignment_submissions','privacy_requests','tutor_deletion_requests','tutor_vetting_records')
        AND c.relrowsecurity = false
    ),
    'anon_profiles_blocked', COALESCE((SELECT anon_profiles_blocked FROM _dr_anon_probe LIMIT 1), false)
  ),
  'restored_counts', jsonb_build_object(
    'profiles', CASE WHEN to_regclass('public.profiles') IS NOT NULL THEN (SELECT count(*) FROM public.profiles) ELSE 0 END,
    'students', CASE WHEN to_regclass('public.students') IS NOT NULL THEN (SELECT count(*) FROM public.students) ELSE 0 END,
    'tutors', CASE WHEN to_regclass('public.tutors') IS NOT NULL THEN (SELECT count(*) FROM public.tutors) ELSE 0 END,
    'assignments', CASE WHEN to_regclass('public.assignments') IS NOT NULL THEN (SELECT count(*) FROM public.assignments) ELSE 0 END,
    'tutor_vetting_records', CASE WHEN to_regclass('public.tutor_vetting_records') IS NOT NULL THEN (SELECT count(*) FROM public.tutor_vetting_records) ELSE 0 END,
    'storage_objects', CASE WHEN to_regclass('storage.objects') IS NOT NULL THEN (SELECT count(*) FROM storage.objects) ELSE 0 END
  )
)::text;
`;

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      opts[key] = true;
    } else {
      opts[key] = next;
      i += 1;
    }
  }
  return opts;
}

function runDocker(args, options = {}) {
  const res = spawnSync('docker', args, {
    stdio: ['pipe', 'pipe', 'pipe'],
    encoding: 'utf8',
    timeout: 300_000,
    ...options,
  });
  if (res.error) {
    throw new Error(`Docker command failed (${args[0]}): ${res.error.message}`);
  }
  if (res.status !== 0) {
    const errText = (res.stderr || '').trim().split(/\r?\n/).slice(-8).join(' | ');
    throw new Error(`Docker exited ${res.status} (${args[0]}): ${errText || 'no stderr'}`);
  }
  return res.stdout || '';
}

function assertDockerReady() {
  const res = spawnSync('docker', ['ps', '-q'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    timeout: 8_000,
  });
  if (res.error || res.status !== 0) {
    throw new Error(
      'Docker Desktop container engine is unresponsive (`docker ps` timed out/failed). Run `wsl --shutdown` (in an elevated PowerShell) or restart Docker Desktop, then re-run this drill.',
    );
  }
}

function sleepMs(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function waitForPostgresReady(containerName, timeoutMs = 90_000) {
  const deadline = Date.now() + timeoutMs;
  let consecutiveOk = 0;
  while (Date.now() < deadline) {
    const res = spawnSync(
      'docker',
      ['exec', containerName, 'psql', '-U', 'postgres', '-d', 'postgres', '-t', '-A', '-c', 'SELECT 1'],
      {
        stdio: ['ignore', 'pipe', 'pipe'],
        encoding: 'utf8',
        timeout: 5_000,
      },
    );
    if (!res.error && res.status === 0 && (res.stdout || '').trim() === '1') {
      consecutiveOk += 1;
      // Require two consecutive successes spaced apart so we do not race initdb restart.
      if (consecutiveOk >= 2) return;
      sleepMs(2000);
      continue;
    }
    consecutiveOk = 0;
    sleepMs(1500);
  }
  const logs = spawnSync('docker', ['logs', '--tail', '25', containerName], {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    timeout: 8_000,
  });
  const tail = `${logs.stdout || ''}\n${logs.stderr || ''}`.trim().slice(-600);
  throw new Error(
    `Isolated Postgres container ${containerName} did not become ready within ${timeoutMs}ms. Recent logs: ${tail || 'none'}`,
  );
}

function evaluateDrillReport(report, thresholds = {}) {
  const minMigrations = thresholds.minMigrations ?? 169;
  const minPrivateBuckets = thresholds.minPrivateBuckets ?? 7;
  const minProfiles = thresholds.minProfiles ?? 1;

  const failures = [];
  if (report.containment.cron_jobs_remaining !== 0) failures.push('cron_jobs_remaining != 0');
  if (report.containment.prod_vault_refs !== 0) failures.push('prod_vault_refs != 0');
  if (report.containment.inherited_sessions !== 0) failures.push('inherited_sessions != 0');
  if (report.containment.inherited_moodle_tokens !== 0) failures.push('inherited_moodle_tokens != 0');
  if (report.containment.active_moodle_links !== 0) failures.push('active_moodle_links != 0');
  if (report.containment.queued_comms !== 0) failures.push('queued_comms != 0');
  if (report.containment.active_deletion_leases !== 0) failures.push('active_deletion_leases != 0');

  if (report.security.public_storage_buckets !== 0) failures.push('public_storage_buckets != 0');
  if ((report.security.private_storage_buckets ?? 0) < minPrivateBuckets) {
    failures.push(`private_storage_buckets < ${minPrivateBuckets}`);
  }
  if (report.security.rls_disabled_core_tables !== 0) failures.push('rls_disabled_core_tables != 0');
  if (report.security.anon_profiles_blocked !== true) failures.push('anon_profiles_blocked != true');

  if ((report.migrations?.applied_count ?? 0) < minMigrations) {
    failures.push(`migrations.applied_count < ${minMigrations}`);
  }
  if ((report.restored_counts?.profiles ?? 0) < minProfiles) {
    failures.push(`restored_counts.profiles < ${minProfiles}`);
  }
  return failures;
}

function runDrill(opts) {
  const encPath = path.resolve(opts.in || '');
  if (!opts.in || !fs.existsSync(encPath)) {
    throw new Error('Usage: node ops/backup/odysseus-dr-drill.cjs --in <archive.tar.gz.enc> [--pg-image <image>]');
  }
  const passphrase = process.env.BACKUP_PASSPHRASE || '';
  if (passphrase.length < 12) {
    throw new Error('Set BACKUP_PASSPHRASE in environment before running DR drill.');
  }

  assertDockerReady();

  const startedAt = Date.now();
  const startedIso = new Date(startedAt).toISOString();
  const pgImage = opts['pg-image'] || DEFAULT_PG_IMAGE;
  const minMigrations = opts['min-migrations'] ? Number(opts['min-migrations']) : 169;
  const containerName = `odysseus-dr-drill-${crypto.randomBytes(4).toString('hex')}`;
  const ephemeralDbPass = crypto.randomBytes(18).toString('hex');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'odysseus-dr-drill-'));

  try {
    console.log('1/5 Verifying outer SHA-256, decrypting archive, and checking inner manifests...');
    const outerSha = backup.sha256File(encPath);
    const shaSidecar = `${encPath}.sha256`;
    if (fs.existsSync(shaSidecar)) {
      const expected = fs.readFileSync(shaSidecar, 'utf8').trim().split(/\s+/)[0];
      if (outerSha !== expected) {
        throw new Error(`Outer archive SHA-256 mismatch (expected ${expected}, got ${outerSha}).`);
      }
    }

    const tarPath = path.join(tmpRoot, 'decrypted.tar.gz');
    const extractDir = path.join(tmpRoot, 'extracted');
    backup.decryptFile(encPath, tarPath, passphrase);
    backup.unpackTarGz(tarPath, extractDir);
    const verifiedManifests = backup.verifyExtractedDirectory(extractDir);
    console.log(`   - verified manifests: ${JSON.stringify(verifiedManifests)}`);

    const rolesSql = path.join(extractDir, 'supabase-db', 'roles.sql');
    const schemaSql = path.join(extractDir, 'supabase-db', 'schema.sql');
    const dataSql = path.join(extractDir, 'supabase-db', 'data.sql');
    if (!fs.existsSync(schemaSql) || !fs.existsSync(dataSql)) {
      throw new Error('Archive does not contain supabase-db/schema.sql and supabase-db/data.sql.');
    }

    const hasImage = spawnSync('docker', ['image', 'inspect', pgImage], {
      stdio: 'ignore',
      timeout: 10_000,
    });
    if (hasImage.status !== 0) {
      console.log(`2/5 Pulling ${pgImage} (first run only)...`);
      runDocker(['pull', pgImage]);
    }

    console.log(`2/5 Starting network-isolated (--network none) Postgres container ${containerName}...`);
    runDocker([
      'run',
      '-d',
      '--name',
      containerName,
      '--network',
      'none',
      '-e',
      `POSTGRES_PASSWORD=${ephemeralDbPass}`,
      pgImage,
      'postgres',
      '-c',
      'cron.database_name=disabled_dr_containment',
    ]);
    waitForPostgresReady(containerName);

    console.log('3/5 Restoring schema.sql and data.sql into isolated container...');
    if (fs.existsSync(rolesSql)) {
      runDocker(['cp', rolesSql, `${containerName}:/tmp/roles.sql`]);
      spawnSync(
        'docker',
        ['exec', containerName, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=0', '-f', '/tmp/roles.sql'],
        { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout: 180_000 },
      );
    }

    runDocker(['cp', schemaSql, `${containerName}:/tmp/schema.sql`]);
    const schemaRes = spawnSync(
      'docker',
      ['exec', containerName, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=0', '-f', '/tmp/schema.sql'],
      { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout: 240_000 },
    );

    const wrappedDataPath = path.join(tmpRoot, 'restore-data.sql');
    fs.writeFileSync(wrappedDataPath, "SET session_replication_role = 'replica';\n", 'utf8');
    fs.appendFileSync(wrappedDataPath, fs.readFileSync(dataSql));
    runDocker(['cp', wrappedDataPath, `${containerName}:/tmp/restore-data.sql`]);
    const dataRes = spawnSync(
      'docker',
      [
        'exec',
        containerName,
        'psql',
        '-U',
        'postgres',
        '-d',
        'postgres',
        '-v',
        'ON_ERROR_STOP=0',
        '-f',
        '/tmp/restore-data.sql',
      ],
      { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout: 240_000 },
    );

    const schemaErrorLines = (schemaRes.stderr || '').split(/\r?\n/).filter((l) => /ERROR:/.test(l)).length;
    const dataErrorLines = (dataRes.stderr || '').split(/\r?\n/).filter((l) => /ERROR:/.test(l)).length;
    console.log(`   - restore replay complete (schema non-fatal lines=${schemaErrorLines}, data error lines=${dataErrorLines})`);

    console.log('4/5 Executing mandatory post-restore containment & zero-PII acceptance checks...');
    const rawOut = runDocker(
      ['exec', '-i', containerName, 'psql', '-U', 'postgres', '-d', 'postgres', '-t', '-A'],
      { input: CONTAINMENT_AND_ASSERTION_SQL },
    );
    const jsonLine = rawOut
      .trim()
      .split(/\r?\n/)
      .reverse()
      .find((line) => line.trim().startsWith('{'));
    if (!jsonLine) {
      throw new Error(`Could not parse containment JSON output from isolated Postgres: ${rawOut.slice(0, 200)}`);
    }
    const dbReport = JSON.parse(jsonLine);
    const failures = evaluateDrillReport(dbReport, { minMigrations });

    const elapsedMs = Date.now() - startedAt;
    const summary = {
      status: failures.length === 0 ? 'PASS' : 'FAIL',
      startedAt: startedIso,
      completedAt: new Date().toISOString(),
      measuredRtoSeconds: Number((elapsedMs / 1000).toFixed(2)),
      archiveName: path.basename(encPath),
      archiveSha256: outerSha,
      pgImage,
      networkIsolation: '--network none + cron.database_name=disabled_dr_containment',
      verifiedManifests,
      restoreDiagnostics: { schemaErrorLines, dataErrorLines },
      ...dbReport,
      failures,
    };

    console.log('5/5 Cleaning up isolated container & decrypted temp directory...');
    console.log(`DR_DRILL_RESULT=${JSON.stringify(summary)}`);
    if (failures.length > 0) {
      throw new Error(`DR drill failed acceptance checks: ${failures.join(', ')}`);
    }
  } finally {
    spawnSync('docker', ['rm', '-f', containerName], { stdio: 'ignore', timeout: 15_000 });
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

if (require.main === module) {
  try {
    runDrill(parseArgs(process.argv.slice(2)));
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    process.exit(1);
  }
}

module.exports = {
  CONTAINMENT_AND_ASSERTION_SQL,
  DEFAULT_PG_IMAGE,
  evaluateDrillReport,
};
