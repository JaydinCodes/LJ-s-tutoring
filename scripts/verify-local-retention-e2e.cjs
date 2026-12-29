const { execFileSync } = require('node:child_process');
const crypto = require('node:crypto');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const supabaseCli = require.resolve('supabase/dist/supabase.js');
const password = 'ProjectOdysseus!23';
const adminEmail = 'admin@example.com';

const LOCAL_DEFAULT_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';
const LOCAL_DEFAULT_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

function status() {
  if (process.env.SUPABASE_URL) {
    return {
      API_URL: process.env.SUPABASE_URL,
      ANON_KEY: process.env.SUPABASE_ANON_KEY || LOCAL_DEFAULT_ANON_KEY,
      SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || LOCAL_DEFAULT_SERVICE_ROLE_KEY,
    };
  }
  try {
    return JSON.parse(execFileSync(process.execPath, [supabaseCli, 'status', '-o', 'json'], {
      cwd: root,
      encoding: 'utf8',
      timeout: 25_000,
    }));
  } catch {
    return {
      API_URL: 'http://127.0.0.1:54321',
      ANON_KEY: LOCAL_DEFAULT_ANON_KEY,
      SERVICE_ROLE_KEY: LOCAL_DEFAULT_SERVICE_ROLE_KEY,
    };
  }
}

function assertLocal(url) {
  const host = new URL(url).hostname;
  if (!['127.0.0.1', 'localhost', '::1'].includes(host)) {
    throw new Error(`Refusing to run retention E2E verification against non-local URL: ${url}`);
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function api(baseUrl, key, pathname, options = {}) {
  const response = await fetch(`${baseUrl}${pathname}`, {
    method: options.method ?? 'GET',
    headers: {
      apikey: key,
      Authorization: `Bearer ${options.bearer ?? key}`,
      ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(options.headers ?? {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // Non-JSON payload.
  }
  if (!options.allowError && !response.ok) {
    throw new Error(`${options.method ?? 'GET'} ${pathname} failed (${response.status}): ${text}`);
  }
  return { status: response.status, ok: response.ok, text, json };
}

async function passwordToken(baseUrl, anonKey, email) {
  const response = await fetch(`${baseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: anonKey, 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) {
    throw new Error(`Could not sign in as ${email}: ${JSON.stringify(data)}`);
  }
  return data.access_token;
}

async function uploadPdf(baseUrl, serviceKey, bucket, objectPath) {
  const response = await fetch(`${baseUrl}/storage/v1/object/${bucket}/${objectPath}`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'content-type': 'application/pdf',
      'x-upsert': 'true',
    },
    body: Buffer.from(`%PDF-1.4\n%synthetic-retention-${objectPath}\n%%EOF\n`, 'utf8'),
  });
  if (!response.ok) {
    throw new Error(`Upload to ${bucket}/${objectPath} failed (${response.status}): ${await response.text()}`);
  }
}

async function removeStorageObject(baseUrl, serviceKey, bucket, objectPath) {
  const response = await fetch(`${baseUrl}/storage/v1/object/${bucket}`, {
    method: 'DELETE',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ prefixes: [objectPath] }),
  });
  if (!response.ok) {
    throw new Error(`Storage delete ${bucket}/${objectPath} failed (${response.status}): ${await response.text()}`);
  }
}

async function seedTenantFixture(baseUrl, serviceKey, label, suffix, adminProfileId) {
  const orgRes = await api(baseUrl, serviceKey, '/rest/v1/organizations', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: { name: `Synthetic Retention ${label} ${suffix}`, type: 'ngo' },
  });
  const orgId = orgRes.json[0].id;

  const email = `retention.${label.toLowerCase()}.${suffix}@projectodysseus.test`;
  const authRes = await api(baseUrl, serviceKey, '/auth/v1/admin/users', {
    method: 'POST',
    body: {
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: `Synthetic Retention ${label}` },
    },
  });
  const authUserId = authRes.json.id;

  const profileRes = await api(baseUrl, serviceKey, '/rest/v1/profiles?on_conflict=auth_user_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: {
      auth_user_id: authUserId,
      full_name: `Synthetic Retention ${label}`,
      email,
      role: 'student',
      account_status: 'active',
    },
  });
  const profileId = profileRes.json[0].id;

  const studentRes = await api(baseUrl, serviceKey, '/rest/v1/students', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: {
      profile_id: profileId,
      organization_id: orgId,
      grade: 'Grade 9',
      school: `Synthetic School ${label}`,
      status: 'active',
    },
  });
  const studentId = studentRes.json[0].id;

  const assignmentRes = await api(baseUrl, serviceKey, '/rest/v1/assignments', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: {
      organization_id: orgId,
      title: `Synthetic Assignment ${label} ${suffix}`,
      grade: 'Grade 9',
      total_marks: 100,
      status: 'published',
      created_by: adminProfileId,
    },
  });
  const assignmentId = assignmentRes.json[0].id;

  return { orgId, authUserId, profileId, studentId, assignmentId };
}

async function main() {
  const local = status();
  assertLocal(local.API_URL);

  const suffix = crypto.randomUUID().slice(0, 8);
  const expiredAt = new Date(Date.now() - 4 * 365 * 24 * 60 * 60 * 1000).toISOString();
  const retainedAt = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();

  const adminProfiles = await api(
    local.API_URL,
    local.SERVICE_ROLE_KEY,
    `/rest/v1/profiles?select=id,email&email=eq.${encodeURIComponent(adminEmail)}`,
  );
  const adminProfileId = adminProfiles.json?.[0]?.id;
  assert(adminProfileId, 'Local admin@example.com profile is required. Run npm run supabase:seed:auth first.');
  const adminToken = await passwordToken(local.API_URL, local.ANON_KEY, adminEmail);

  const createdTenants = [];
  const uploadedObjects = [];
  const submissionIds = [];
  const reportIds = [];

  try {
    // a. Seed Tenant A (expired + non-expired) and Tenant B (non-expired) plus private Storage objects.
    const tenantA = await seedTenantFixture(local.API_URL, local.SERVICE_ROLE_KEY, 'TenantA', suffix, adminProfileId);
    createdTenants.push(tenantA);
    const tenantB = await seedTenantFixture(local.API_URL, local.SERVICE_ROLE_KEY, 'TenantB', suffix, adminProfileId);
    createdTenants.push(tenantB);

    const expiredSubAId = crypto.randomUUID();
    const retainedSubAId = crypto.randomUUID();
    const retainedSubBId = crypto.randomUUID();
    submissionIds.push(expiredSubAId, retainedSubAId, retainedSubBId);

    const expiredSubAPath = `${tenantA.studentId}/${tenantA.assignmentId}/${expiredSubAId}/work.pdf`;
    const retainedSubAPath = `${tenantA.studentId}/${tenantA.assignmentId}/${retainedSubAId}/work.pdf`;
    const retainedSubBPath = `${tenantB.studentId}/${tenantB.assignmentId}/${retainedSubBId}/work.pdf`;

    await api(local.API_URL, local.SERVICE_ROLE_KEY, '/rest/v1/assignment_submissions', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: [
        {
          id: expiredSubAId,
          assignment_id: tenantA.assignmentId,
          student_id: tenantA.studentId,
          status: 'submitted',
          version_number: 1,
          is_latest: false,
          submitted_at: expiredAt,
          storage_key: expiredSubAPath,
        },
        {
          id: retainedSubAId,
          assignment_id: tenantA.assignmentId,
          student_id: tenantA.studentId,
          status: 'submitted',
          version_number: 2,
          is_latest: true,
          submitted_at: retainedAt,
          storage_key: retainedSubAPath,
        },
        {
          id: retainedSubBId,
          assignment_id: tenantB.assignmentId,
          student_id: tenantB.studentId,
          status: 'submitted',
          version_number: 1,
          is_latest: true,
          submitted_at: retainedAt,
          storage_key: retainedSubBPath,
        },
      ],
    });

    const expiredReportAId = crypto.randomUUID();
    const retainedReportAId = crypto.randomUUID();
    const retainedReportBId = crypto.randomUUID();
    reportIds.push(expiredReportAId, retainedReportAId, retainedReportBId);

    const expiredReportANumber = `PR-RET-${suffix}-A-EXP`;
    const retainedReportANumber = `PR-RET-${suffix}-A-KEEP`;
    const retainedReportBNumber = `PR-RET-${suffix}-B-KEEP`;

    const expiredReportAPath = `${tenantA.studentId}/${expiredReportANumber}.pdf`;
    const retainedReportAPath = `${tenantA.studentId}/${retainedReportANumber}.pdf`;
    const retainedReportBPath = `${tenantB.studentId}/${retainedReportBNumber}.pdf`;

    await api(local.API_URL, local.SERVICE_ROLE_KEY, '/rest/v1/student_progress_reports', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: [
        {
          id: expiredReportAId,
          organization_id: tenantA.orgId,
          student_id: tenantA.studentId,
          report_number: expiredReportANumber,
          period_label: 'Term 1 Expired Synthetic',
          period_start: '2021-01-15',
          period_end: '2021-03-31',
          status: 'published',
          pdf_storage_path: expiredReportAPath,
          created_by: adminProfileId,
          created_at: expiredAt,
          updated_at: expiredAt,
        },
        {
          id: retainedReportAId,
          organization_id: tenantA.orgId,
          student_id: tenantA.studentId,
          report_number: retainedReportANumber,
          period_label: 'Term 1 Retained Synthetic',
          period_start: '2026-01-15',
          period_end: '2026-03-31',
          status: 'published',
          pdf_storage_path: retainedReportAPath,
          created_by: adminProfileId,
          created_at: retainedAt,
          updated_at: retainedAt,
        },
        {
          id: retainedReportBId,
          organization_id: tenantB.orgId,
          student_id: tenantB.studentId,
          report_number: retainedReportBNumber,
          period_label: 'Term 1 Tenant B Synthetic',
          period_start: '2026-01-15',
          period_end: '2026-03-31',
          status: 'published',
          pdf_storage_path: retainedReportBPath,
          created_by: adminProfileId,
          created_at: retainedAt,
          updated_at: retainedAt,
        },
      ],
    });

    for (const [bucket, objectPath] of [
      ['assignment-submissions', expiredSubAPath],
      ['assignment-submissions', retainedSubAPath],
      ['assignment-submissions', retainedSubBPath],
      ['student-progress-reports', expiredReportAPath],
      ['student-progress-reports', retainedReportAPath],
      ['student-progress-reports', retainedReportBPath],
    ]) {
      await uploadPdf(local.API_URL, local.SERVICE_ROLE_KEY, bucket, objectPath);
      uploadedObjects.push({ bucket, objectPath });
    }

    // b. Dry-run run_retention_cleanup(false) as active admin.
    const dryRun = await api(local.API_URL, local.ANON_KEY, '/rest/v1/rpc/run_retention_cleanup', {
      method: 'POST',
      bearer: adminToken,
      body: { p_apply: false },
    });
    assert(dryRun.json?.applied === false, `Expected applied=false in dry run, got ${dryRun.text}`);
    assert(dryRun.json?.eligible?.submissions >= 1, `Expected eligible.submissions >= 1, got ${dryRun.text}`);
    assert(dryRun.json?.eligible?.progress_reports >= 1, `Expected eligible.progress_reports >= 1, got ${dryRun.text}`);

    const manifest = dryRun.json?.expired_storage_manifest ?? [];
    const hasObject = (bucket, objectPath) =>
      manifest.some((entry) => entry.bucket_id === bucket && entry.object_name === objectPath);

    assert(hasObject('assignment-submissions', expiredSubAPath), 'Manifest must include expired Tenant A submission object');
    assert(hasObject('student-progress-reports', expiredReportAPath), 'Manifest must include expired Tenant A report object');
    assert(!hasObject('assignment-submissions', retainedSubAPath), 'Manifest must NOT include retained Tenant A submission object');
    assert(!hasObject('student-progress-reports', retainedReportAPath), 'Manifest must NOT include retained Tenant A report object');
    assert(!hasObject('assignment-submissions', retainedSubBPath), 'Manifest must NOT include Tenant B submission object');
    assert(!hasObject('student-progress-reports', retainedReportBPath), 'Manifest must NOT include Tenant B report object');
    process.stdout.write('Step b passed: dry-run manifest accurately scoped to expired Tenant A objects.\n');

    // c. Fail-closed check while BOTH expired Storage objects exist.
    const failClosed1 = await api(local.API_URL, local.SERVICE_ROLE_KEY, '/rest/v1/rpc/run_retention_cleanup_scheduled', {
      method: 'POST',
      body: {},
      allowError: true,
    });
    assert(!failClosed1.ok, `Expected run_retention_cleanup_scheduled to fail closed, got ${failClosed1.status}: ${failClosed1.text}`);
    assert(
      failClosed1.json?.code === '55000' && /retention_storage_cleanup_required/.test(failClosed1.text),
      `Expected SQLSTATE 55000 retention_storage_cleanup_required, got ${failClosed1.text}`,
    );

    const checkRowsStillPresent = async (label) => {
      const subA = await api(local.API_URL, local.SERVICE_ROLE_KEY, `/rest/v1/assignment_submissions?select=id&id=eq.${expiredSubAId}`);
      const repA = await api(local.API_URL, local.SERVICE_ROLE_KEY, `/rest/v1/student_progress_reports?select=id&id=eq.${expiredReportAId}`);
      assert(subA.json.length === 1 && repA.json.length === 1, `${label}: expired DB rows must remain intact when failing closed`);
    };
    await checkRowsStillPresent('Step c');
    process.stdout.write('Step c passed: scheduled apply failed closed (55000 retention_storage_cleanup_required) with zero rows deleted.\n');

    // d. Partial failure + retry: remove ONLY the first expired Storage object, retry -> still fails closed.
    await removeStorageObject(local.API_URL, local.SERVICE_ROLE_KEY, 'assignment-submissions', expiredSubAPath);
    const failClosed2 = await api(local.API_URL, local.SERVICE_ROLE_KEY, '/rest/v1/rpc/run_retention_cleanup_scheduled', {
      method: 'POST',
      body: {},
      allowError: true,
    });
    assert(!failClosed2.ok, `Expected partial cleanup retry to still fail closed, got ${failClosed2.status}: ${failClosed2.text}`);
    assert(
      failClosed2.json?.code === '55000' && /retention_storage_cleanup_required/.test(failClosed2.text),
      `Expected SQLSTATE 55000 on partial retry, got ${failClosed2.text}`,
    );
    await checkRowsStillPresent('Step d (partial)');
    process.stdout.write('Step d (partial) passed: removing only 1 of 2 expired Storage objects still fails closed.\n');

    // Remove the second expired Storage object, retry -> succeeds and deletes ONLY expired Tenant A rows.
    await removeStorageObject(local.API_URL, local.SERVICE_ROLE_KEY, 'student-progress-reports', expiredReportAPath);
    const appliedRun = await api(local.API_URL, local.SERVICE_ROLE_KEY, '/rest/v1/rpc/run_retention_cleanup_scheduled', {
      method: 'POST',
      body: {},
    });
    assert(appliedRun.json?.applied === true, `Expected applied=true after Storage cleanup, got ${appliedRun.text}`);
    assert(
      Array.isArray(appliedRun.json?.expired_storage_manifest) && appliedRun.json.expired_storage_manifest.length === 0,
      `Expected empty expired_storage_manifest after Storage cleanup, got ${appliedRun.text}`,
    );

    const remainingSubs = await api(
      local.API_URL,
      local.SERVICE_ROLE_KEY,
      `/rest/v1/assignment_submissions?select=id&id=in.(${submissionIds.join(',')})`,
    );
    const remainingSubIds = new Set(remainingSubs.json.map((r) => r.id));
    assert(!remainingSubIds.has(expiredSubAId), 'Expired Tenant A submission must be deleted');
    assert(remainingSubIds.has(retainedSubAId), 'Retained Tenant A submission must be preserved');
    assert(remainingSubIds.has(retainedSubBId), 'Tenant B submission must be preserved');

    const remainingReports = await api(
      local.API_URL,
      local.SERVICE_ROLE_KEY,
      `/rest/v1/student_progress_reports?select=id&id=in.(${reportIds.join(',')})`,
    );
    const remainingReportIds = new Set(remainingReports.json.map((r) => r.id));
    assert(!remainingReportIds.has(expiredReportAId), 'Expired Tenant A progress report must be deleted');
    assert(remainingReportIds.has(retainedReportAId), 'Retained Tenant A progress report must be preserved');
    assert(remainingReportIds.has(retainedReportBId), 'Tenant B progress report must be preserved');

    process.stdout.write('Step d (retry) passed: scheduled apply succeeded, deleted only expired Tenant A records, and preserved retained Tenant A + Tenant B records.\n');
    process.stdout.write('Local scheduled retention E2E verification passed.\n');
  } finally {
    // e. Clean up all synthetic test data and Storage objects.
    for (const { bucket, objectPath } of uploadedObjects) {
      await removeStorageObject(local.API_URL, local.SERVICE_ROLE_KEY, bucket, objectPath).catch(() => {});
    }
    if (submissionIds.length) {
      await api(local.API_URL, local.SERVICE_ROLE_KEY, `/rest/v1/assignment_submissions?id=in.(${submissionIds.join(',')})`, {
        method: 'DELETE',
        allowError: true,
      }).catch(() => {});
    }
    if (reportIds.length) {
      await api(local.API_URL, local.SERVICE_ROLE_KEY, `/rest/v1/student_progress_reports?id=in.(${reportIds.join(',')})`, {
        method: 'DELETE',
        allowError: true,
      }).catch(() => {});
    }
    for (const tenant of createdTenants) {
      await api(local.API_URL, local.SERVICE_ROLE_KEY, `/rest/v1/assignments?id=eq.${tenant.assignmentId}`, {
        method: 'DELETE',
        allowError: true,
      }).catch(() => {});
      await api(local.API_URL, local.SERVICE_ROLE_KEY, `/rest/v1/students?id=eq.${tenant.studentId}`, {
        method: 'DELETE',
        allowError: true,
      }).catch(() => {});
      await api(local.API_URL, local.SERVICE_ROLE_KEY, `/rest/v1/profiles?id=eq.${tenant.profileId}`, {
        method: 'DELETE',
        allowError: true,
      }).catch(() => {});
      await api(local.API_URL, local.SERVICE_ROLE_KEY, `/auth/v1/admin/users/${tenant.authUserId}`, {
        method: 'DELETE',
        allowError: true,
      }).catch(() => {});
      await api(local.API_URL, local.SERVICE_ROLE_KEY, `/rest/v1/organizations?id=eq.${tenant.orgId}`, {
        method: 'DELETE',
        allowError: true,
      }).catch(() => {});
    }
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
});
