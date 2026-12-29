const { execFileSync, spawn } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const supabaseCli = require.resolve('supabase/dist/supabase.js');
const password = 'ProjectOdysseus!23';
const adminEmail = 'admin@example.com';
const studentEmails = ['student.supabase-e2e@projectodysseus.test', 'student@example.com'];
const tutorEmails = ['tutor.supabase-e2e@projectodysseus.test', 'tutor@example.com'];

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
    throw new Error(`Refusing to test a non-local Supabase URL: ${url}`);
  }
}

async function api(baseUrl, serviceKey, pathname, options = {}) {
  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
    ...(options.headers ?? {}),
  };
  const response = await fetch(`${baseUrl}${pathname}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${options.method ?? 'GET'} ${pathname} failed (${response.status}): ${text}`);
  }
  return text ? JSON.parse(text) : null;
}

async function apiAs(baseUrl, anonKey, token, pathname, options = {}) {
  const headers = {
    apikey: anonKey,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
    ...(options.headers ?? {}),
  };
  const response = await fetch(`${baseUrl}${pathname}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // Non-JSON response body.
  }
  return { status: response.status, text, json };
}

async function passwordToken(baseUrl, anonKey, email, userPassword = password) {
  const response = await fetch(`${baseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: anonKey, 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: userPassword }),
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) {
    throw new Error(`Could not create local test session for ${email}`);
  }
  return data.access_token;
}

async function resolveProfileEmail(baseUrl, serviceKey, candidates) {
  for (const email of candidates) {
    const rows = await api(
      baseUrl,
      serviceKey,
      `/rest/v1/profiles?select=id,auth_user_id,account_status,email,role&email=eq.${encodeURIComponent(email)}`,
    );
    if (rows?.[0]?.id) {
      return rows[0];
    }
  }
  return null;
}

async function setStudentStatus(baseUrl, serviceKey, studentId, nextStatus) {
  await api(baseUrl, serviceKey, `/rest/v1/students?id=eq.${studentId}`, {
    method: 'PATCH',
    body: { status: nextStatus },
  });

  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    const [student] = await api(
      baseUrl,
      serviceKey,
      `/rest/v1/students?select=status&id=eq.${studentId}`,
    );
    if (student?.status === nextStatus) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for local student status ${nextStatus}`);
}

async function setProfileStatus(baseUrl, serviceKey, profileId, accountStatus) {
  await api(baseUrl, serviceKey, `/rest/v1/profiles?id=eq.${profileId}`, {
    method: 'PATCH',
    body: { account_status: accountStatus },
  });
}

function forgedJwt(payload) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.forged-signature`;
}

async function edge(baseUrl, anonKey, name, token, body, extraHeaders = {}) {
  const headers = {
    apikey: anonKey,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    'content-type': 'application/json',
    ...extraHeaders,
  };
  const response = await fetch(`${baseUrl}/functions/v1/${name}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  return { status: response.status, body: await response.text() };
}

async function expectEdgeStatus(baseUrl, anonKey, name, token, body, expectedStatus, description, extraHeaders = {}) {
  const expectedStatuses = Array.isArray(expectedStatus) ? expectedStatus : [expectedStatus];
  const deadline = Date.now() + 15_000;
  let result;
  do {
    try {
      result = await edge(baseUrl, anonKey, name, token, body, extraHeaders);
      if (expectedStatuses.includes(result.status)) {
        return result;
      }
      if (result.status < 500) {
        break;
      }
    } catch (error) {
      result = { status: 'network error', body: error instanceof Error ? error.message : String(error) };
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  } while (Date.now() < deadline);

  throw new Error(`${name} ${description}; expected ${expectedStatuses.join('/')}, received ${result.status}: ${result.body}`);
}

async function waitForEdge(baseUrl, anonKey, processRef) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (processRef && processRef.exitCode !== null) {
      throw new Error('supabase functions serve exited before the authorization tests started');
    }
    try {
      const responses = await Promise.all(
        ['grade-submission', 'refresh-stale-weekly-reports', 'process-privacy-deletion'].map((name) =>
          edge(baseUrl, anonKey, name, forgedJwt({ exp: 1 }), {}),
        ),
      );
      if (responses.every((response) => [400, 401, 403].includes(response.status))) {
        return;
      }
    } catch {
      // The Edge runtime is still starting or downloading its imports.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('Timed out waiting for local Edge Functions');
}

async function main() {
  const local = status();
  assertLocal(local.API_URL);

  const studentProfile = await resolveProfileEmail(local.API_URL, local.SERVICE_ROLE_KEY, studentEmails);
  const tutorProfile = await resolveProfileEmail(local.API_URL, local.SERVICE_ROLE_KEY, tutorEmails);
  const adminProfile = await resolveProfileEmail(local.API_URL, local.SERVICE_ROLE_KEY, [adminEmail]);

  if (!studentProfile?.id || !tutorProfile?.id || !adminProfile?.id) {
    throw new Error('Run npm run supabase:seed:auth (or npm run test:e2e:supabase) before the Edge authorization matrix.');
  }
  if (!studentProfile.auth_user_id || studentProfile.account_status !== 'active') {
    throw new Error('The local Edge authorization student fixture must have an active profile and linked Auth user.');
  }
  const studentUser = await api(local.API_URL, local.SERVICE_ROLE_KEY, `/auth/v1/admin/users/${studentProfile.auth_user_id}`);
  if (studentUser?.id !== studentProfile.auth_user_id || studentUser.app_metadata?.require_password_change === true) {
    throw new Error('The local Edge authorization student fixture must already have completed its password change.');
  }
  const [student] = await api(
    local.API_URL,
    local.SERVICE_ROLE_KEY,
    `/rest/v1/students?select=id,status,organization_id&profile_id=eq.${studentProfile.id}`,
  );
  if (!student?.id) {
    throw new Error('The local student fixture is missing.');
  }

  const studentToken = await passwordToken(local.API_URL, local.ANON_KEY, studentProfile.email);
  const tutorToken = await passwordToken(local.API_URL, local.ANON_KEY, tutorProfile.email);
  const adminToken = await passwordToken(local.API_URL, local.ANON_KEY, adminProfile.email);

  const temporaryDir = fs.mkdtempSync(path.join(os.tmpdir(), 'odysseus-edge-auth-'));
  const envFile = path.join(temporaryDir, '.env');
  fs.writeFileSync(envFile, [
    `SUPABASE_URL=${local.API_URL}`,
    `SUPABASE_ANON_KEY=${local.ANON_KEY}`,
    `SUPABASE_SERVICE_ROLE_KEY=${local.SERVICE_ROLE_KEY}`,
    'GROQ_API_KEY=local-test-key-not-sent-upstream',
    'GEMINI_API_KEY=local-test-key-not-sent-upstream',
    'COMMUNICATION_EMAIL_WEBHOOK_SECRET=whsec_dGVzdHNlY3JldGtleTEyMzQ1Njc4OTA=',
  ].join('\n'));
  const functions = process.env.SKIP_LOCAL_FUNCTIONS_SERVE === '1'
    ? null
    : spawn(process.execPath, [supabaseCli, 'functions', 'serve', '--env-file', envFile], {
      cwd: root,
      stdio: 'ignore',
    });

  // Synthetic fixtures for negative-access checks (cleaned up in finally).
  let syntheticOrgBId = null;
  let syntheticOrgBAuthUserId = null;
  let syntheticOrgBProfileId = null;
  let syntheticMemoPath = null;
  let syntheticEvidencePath = null;

  try {
    await waitForEdge(local.API_URL, local.ANON_KEY, functions);
    const forgedServiceRole = forgedJwt({ role: 'service_role', exp: Math.floor(Date.now() / 1000) + 3600 });
    const expiredToken = forgedJwt({ sub: 'stale-user', role: 'authenticated', exp: 1 });

    const fixtureId = '00000000-0000-4000-8000-000000000110';
    const validAttemptBody = {
      p_question_version_id: fixtureId,
      p_response: { answer: '42' },
      p_idempotency_key: crypto.randomUUID(),
      p_activity_code: 'probe-activity',
    };

    const gatewayChecked = {
      'grade-submission': {},
      'odie-careers-chat-stream': {},
      'complete-temporary-password': { password },
      'refresh-stale-weekly-reports': {},
      'cleanup-submission-assets': {},
      'admin-invite-user': { mode: 'list' },
      'admin-moodle-sync': { action: 'overview' },
      'moodle-courses': {},
      'dispatch-communications': { maxJobs: 1 },
      'dispatch-notification-outbox': { maxJobs: 1 },
      'materialize-learning-retention': {},
      'evaluate-learning-attempt': validAttemptBody,
    };
    const handlerAuthChecked = {
      'process-privacy-deletion': {},
      'process-tutor-deletion': {},
    };
    // These handlers validate JSON before forwarding the bearer to
    // PostgREST. Valid request shapes let the checks reach that boundary.
    const databaseChecked = {
      'admin-finance': { requestId: fixtureId, action: 'record_expense', input: {} },
      'admin-invoicing': { requestId: fixtureId, action: 'save_draft', input: {} },
      'admin-payroll-payslip': { invoiceId: fixtureId },
      'progress-report-pdf': { reportId: fixtureId },
    };

    // 1. Anonymous, forged, and expired tokens must be rejected on all protected functions.
    for (const token of [null, forgedServiceRole, expiredToken]) {
      for (const [name, body] of Object.entries({ ...gatewayChecked, ...handlerAuthChecked, ...databaseChecked })) {
        await expectEdgeStatus(
          local.API_URL,
          local.ANON_KEY,
          name,
          token,
          body,
          Object.hasOwn(databaseChecked, name) || Object.hasOwn(handlerAuthChecked, name) ? [401, 403] : 401,
          `must reject ${token ? 'forged/expired' : 'anonymous'} requests`,
        );
      }
    }

    // 2. communication-webhook signature verification checks.
    await expectEdgeStatus(
      local.API_URL,
      local.ANON_KEY,
      'communication-webhook',
      null,
      { type: 'email.delivered', data: { email_id: 'probe' } },
      [401, 403],
      'must reject missing webhook signatures',
    );
    await expectEdgeStatus(
      local.API_URL,
      local.ANON_KEY,
      'communication-webhook',
      null,
      { type: 'email.delivered', data: { email_id: 'probe' } },
      [400, 401],
      'must reject NaN Svix timestamps',
      {
        'svix-id': 'msg_nan_probe',
        'svix-timestamp': 'NaN',
        'svix-signature': 'v1,invalid',
      },
    );

    // 3. Admin-only Edge Functions: student & tutor must be rejected (403), suspended admin must be rejected (403), active admin admitted.
    await expectEdgeStatus(
      local.API_URL,
      local.ANON_KEY,
      'admin-finance',
      studentToken,
      { requestId: '00000000-0000-4000-8000-000000000111', action: 'record_expense', input: { amount: 100 } },
      403,
      'must reject a student JWT calling admin finance mutations',
    );
    await expectEdgeStatus(
      local.API_URL,
      local.ANON_KEY,
      'admin-invite-user',
      studentToken,
      { mode: 'list' },
      403,
      'must reject a student JWT requesting the account directory',
    );
    await expectEdgeStatus(
      local.API_URL,
      local.ANON_KEY,
      'admin-invoicing',
      studentToken,
      { requestId: '00000000-0000-4000-8000-000000000112', action: 'save_draft', input: {} },
      403,
      'must reject a student JWT calling admin invoicing mutations',
    );
    await expectEdgeStatus(
      local.API_URL,
      local.ANON_KEY,
      'admin-payroll-payslip',
      studentToken,
      { invoiceId: '00000000-0000-4000-8000-000000000113' },
      404,
      'must not expose payslips to a student JWT',
    );
    await expectEdgeStatus(
      local.API_URL,
      local.ANON_KEY,
      'progress-report-pdf',
      tutorToken,
      { reportId: '00000000-0000-4000-8000-000000000114' },
      404,
      'must not expose unrelated progress reports to a tutor JWT',
    );

    const adminPrivilegedFunctions = [
      { name: 'process-privacy-deletion', body: {}, activeAdminStatuses: [400, 404] },
      { name: 'process-tutor-deletion', body: {}, activeAdminStatuses: [400, 404] },
      { name: 'admin-moodle-sync', body: { action: 'overview' }, activeAdminStatuses: [200] },
    ];
    for (const fn of adminPrivilegedFunctions) {
      await expectEdgeStatus(local.API_URL, local.ANON_KEY, fn.name, studentToken, fn.body, 403, 'must reject a student JWT');
      await expectEdgeStatus(local.API_URL, local.ANON_KEY, fn.name, tutorToken, fn.body, 403, 'must reject a tutor JWT');
    }

    try {
      await setProfileStatus(local.API_URL, local.SERVICE_ROLE_KEY, adminProfile.id, 'suspended');
      for (const fn of adminPrivilegedFunctions) {
        await expectEdgeStatus(local.API_URL, local.ANON_KEY, fn.name, adminToken, fn.body, 403, 'must reject a suspended admin JWT');
      }
    } finally {
      await setProfileStatus(local.API_URL, local.SERVICE_ROLE_KEY, adminProfile.id, adminProfile.account_status);
    }

    for (const fn of adminPrivilegedFunctions) {
      await expectEdgeStatus(
        local.API_URL,
        local.ANON_KEY,
        fn.name,
        adminToken,
        fn.body,
        fn.activeAdminStatuses,
        'must admit an active admin JWT',
      );
    }

    // Service-role authorization on deletion workers.
    await expectEdgeStatus(
      local.API_URL,
      local.ANON_KEY,
      'process-privacy-deletion',
      local.SERVICE_ROLE_KEY,
      { resume: true },
      200,
      'must admit service_role for privacy deletion resume',
    );
    await expectEdgeStatus(
      local.API_URL,
      local.ANON_KEY,
      'process-tutor-deletion',
      local.SERVICE_ROLE_KEY,
      {},
      400,
      'must admit service_role before request validation on tutor deletion',
    );

    // 4. Service-role-only background worker functions: reject student & tutor JWTs, admit service_role.
    const serviceWorkers = [
      { name: 'dispatch-communications', body: { maxJobs: 1 } },
      { name: 'dispatch-notification-outbox', body: { maxJobs: 1 } },
      { name: 'materialize-learning-retention', body: {} },
      { name: 'cleanup-submission-assets', body: {} },
      { name: 'refresh-stale-weekly-reports', body: {} },
    ];
    for (const worker of serviceWorkers) {
      await expectEdgeStatus(
        local.API_URL,
        local.ANON_KEY,
        worker.name,
        studentToken,
        worker.body,
        [401, 403],
        'must reject a student JWT',
      );
      await expectEdgeStatus(
        local.API_URL,
        local.ANON_KEY,
        worker.name,
        tutorToken,
        worker.body,
        [401, 403],
        'must reject a tutor JWT',
      );
      await expectEdgeStatus(
        local.API_URL,
        local.ANON_KEY,
        worker.name,
        local.SERVICE_ROLE_KEY,
        worker.body,
        200,
        'must admit service_role',
      );
    }

    // 5. Learner-only Edge Functions: wrong role (tutor), inactive/suspended/pending student, suspended profile, restored active student.
    for (const name of ['grade-submission', 'odie-careers-chat-stream', 'moodle-courses']) {
      await expectEdgeStatus(
        local.API_URL,
        local.ANON_KEY,
        name,
        tutorToken,
        {},
        403,
        'must reject a valid wrong-role (tutor) token',
      );
    }
    await expectEdgeStatus(
      local.API_URL,
      local.ANON_KEY,
      'evaluate-learning-attempt',
      tutorToken,
      validAttemptBody,
      403,
      'must reject a tutor JWT submitting a learner attempt',
    );

    for (const learnerStatus of ['inactive', 'suspended', 'pending']) {
      await setStudentStatus(local.API_URL, local.SERVICE_ROLE_KEY, student.id, learnerStatus);
      for (const name of ['grade-submission', 'odie-careers-chat-stream', 'moodle-courses']) {
        await expectEdgeStatus(
          local.API_URL,
          local.ANON_KEY,
          name,
          studentToken,
          {},
          403,
          `must reject ${learnerStatus} learner JWTs`,
        );
      }
      await expectEdgeStatus(
        local.API_URL,
        local.ANON_KEY,
        'evaluate-learning-attempt',
        studentToken,
        validAttemptBody,
        403,
        `must reject ${learnerStatus} learner JWTs`,
      );
    }

    await setStudentStatus(local.API_URL, local.SERVICE_ROLE_KEY, student.id, 'active');

    const learnerHandlers = {
      'grade-submission': { body: {}, activeStatus: [400] },
      'odie-careers-chat-stream': { body: {}, activeStatus: [400] },
      'complete-temporary-password': { body: { password }, activeStatus: [409] },
      'moodle-courses': { body: {}, activeStatus: [200, 503] },
      'evaluate-learning-attempt': { body: validAttemptBody, activeStatus: [400] },
    };
    try {
      await setProfileStatus(local.API_URL, local.SERVICE_ROLE_KEY, studentProfile.id, 'suspended');
      for (const [name, { body }] of Object.entries(learnerHandlers)) {
        await expectEdgeStatus(
          local.API_URL,
          local.ANON_KEY,
          name,
          studentToken,
          body,
          403,
          'must reject a previously issued JWT when the profile is suspended and the learner record remains active',
        );
      }
    } finally {
      await setProfileStatus(local.API_URL, local.SERVICE_ROLE_KEY, studentProfile.id, studentProfile.account_status);
    }
    for (const [name, { body, activeStatus }] of Object.entries(learnerHandlers)) {
      const response = await expectEdgeStatus(
        local.API_URL,
        local.ANON_KEY,
        name,
        studentToken,
        body,
        activeStatus,
        'must admit the restored active profile before validating the operation',
      );
      if (name === 'moodle-courses' && response.status === 200) {
        const parsed = JSON.parse(response.body);
        if (parsed.status !== 'not_linked') {
          throw new Error(`moodle-courses for unlinked active student expected status=not_linked; got ${response.body}`);
        }
      }
    }

    const serviceWorker = await edge(local.API_URL, local.ANON_KEY, 'grade-submission', local.SERVICE_ROLE_KEY, {
      submissionId: '00000000-0000-0000-0000-000000000099',
    });
    if (serviceWorker.status === 401 || /service_role_required|supabase_bearer_invalid/.test(serviceWorker.body)) {
      throw new Error(`Trusted worker token must pass worker authentication; received ${serviceWorker.status}: ${serviceWorker.body}`);
    }

    // 6. Explicit negative-access checks through the real local gateway.
    // 6a. Unallocated tutor cannot read an unrelated learner's records.
    const tutorStudents = await apiAs(
      local.API_URL,
      local.ANON_KEY,
      tutorToken,
      `/rest/v1/students?select=id&id=eq.${student.id}`,
    );
    if (tutorStudents.status !== 200 || !Array.isArray(tutorStudents.json) || tutorStudents.json.length !== 0) {
      throw new Error(`Unallocated tutor must not read unrelated student rows; received ${tutorStudents.status}: ${tutorStudents.text}`);
    }
    const tutorInsights = await apiAs(
      local.API_URL,
      local.ANON_KEY,
      tutorToken,
      '/rest/v1/rpc/get_tutor_learning_insights',
      { method: 'POST', body: {} },
    );
    if (tutorInsights.status === 200 && tutorInsights.text.includes(student.id)) {
      throw new Error(`Unallocated tutor must not receive unrelated learner insights; leaked ${student.id}`);
    }
    if (![200, 403].includes(tutorInsights.status)) {
      throw new Error(`Unexpected get_tutor_learning_insights response (${tutorInsights.status}): ${tutorInsights.text}`);
    }

    // 6b. Learner cannot retrieve restricted memoranda, evidence, or admin review bundles.
    syntheticMemoPath = `edge-auth-probe/${crypto.randomUUID()}/memo.pdf`;
    syntheticEvidencePath = `edge-auth-probe/${crypto.randomUUID()}/evidence.pdf`;
    const pdfBytes = Buffer.from('%PDF-1.4\n%probe\n%%EOF\n', 'utf8');
    await fetch(`${local.API_URL}/storage/v1/object/assignment-memos/${syntheticMemoPath}`, {
      method: 'POST',
      headers: {
        apikey: local.SERVICE_ROLE_KEY,
        Authorization: `Bearer ${local.SERVICE_ROLE_KEY}`,
        'content-type': 'application/pdf',
        'x-upsert': 'true',
      },
      body: pdfBytes,
    });
    await fetch(`${local.API_URL}/storage/v1/object/academic-question-evidence/${syntheticEvidencePath}`, {
      method: 'POST',
      headers: {
        apikey: local.SERVICE_ROLE_KEY,
        Authorization: `Bearer ${local.SERVICE_ROLE_KEY}`,
        'content-type': 'application/pdf',
        'x-upsert': 'true',
      },
      body: pdfBytes,
    });

    const studentMemoRead = await apiAs(
      local.API_URL,
      local.ANON_KEY,
      studentToken,
      `/storage/v1/object/assignment-memos/${syntheticMemoPath}`,
    );
    if (studentMemoRead.status === 200) {
      throw new Error('Learner must not be able to download from assignment-memos bucket');
    }
    const studentEvidenceRead = await apiAs(
      local.API_URL,
      local.ANON_KEY,
      studentToken,
      `/storage/v1/object/academic-question-evidence/${syntheticEvidencePath}`,
    );
    if (studentEvidenceRead.status === 200) {
      throw new Error('Learner must not be able to download from academic-question-evidence bucket');
    }
    const studentReviewRpc = await apiAs(
      local.API_URL,
      local.ANON_KEY,
      studentToken,
      '/rest/v1/rpc/get_academic_question_review',
      { method: 'POST', body: { p_version: fixtureId } },
    );
    if (studentReviewRpc.status !== 403) {
      throw new Error(`Learner calling get_academic_question_review must be denied (403); received ${studentReviewRpc.status}: ${studentReviewRpc.text}`);
    }
    const studentDirectAssignments = await apiAs(
      local.API_URL,
      local.ANON_KEY,
      studentToken,
      '/rest/v1/assignments?select=id,memo_url&limit=5',
    );
    if (studentDirectAssignments.status !== 200 || !Array.isArray(studentDirectAssignments.json) || studentDirectAssignments.json.length !== 0) {
      throw new Error(`Learner direct assignments select must return empty; received ${studentDirectAssignments.status}: ${studentDirectAssignments.text}`);
    }

    // 6c. Wrong-organisation caller (partner_viewer in Org B) denied access to Org A records.
    const uniqueSuffix = crypto.randomUUID().slice(0, 8);
    const [orgB] = await api(local.API_URL, local.SERVICE_ROLE_KEY, '/rest/v1/organizations', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: {
        name: `Synthetic Org B ${uniqueSuffix}`,
        type: 'ngo',
      },
    });
    syntheticOrgBId = orgB.id;

    const orgBEmail = `ngo.orgb.${uniqueSuffix}@projectodysseus.test`;
    const orgBAuthUser = await api(local.API_URL, local.SERVICE_ROLE_KEY, '/auth/v1/admin/users', {
      method: 'POST',
      body: {
        email: orgBEmail,
        password,
        email_confirm: true,
        user_metadata: { full_name: 'Synthetic Org B Viewer' },
      },
    });
    syntheticOrgBAuthUserId = orgBAuthUser.id;

    const [orgBProfile] = await api(local.API_URL, local.SERVICE_ROLE_KEY, '/rest/v1/profiles?on_conflict=auth_user_id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: {
        auth_user_id: syntheticOrgBAuthUserId,
        full_name: 'Synthetic Org B Viewer',
        email: orgBEmail,
        role: 'student',
        account_status: 'active',
      },
    });
    syntheticOrgBProfileId = orgBProfile.id;

    await api(local.API_URL, local.SERVICE_ROLE_KEY, '/rest/v1/organization_members', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: {
        organization_id: syntheticOrgBId,
        profile_id: syntheticOrgBProfileId,
        org_role: 'partner_viewer',
        status: 'active',
      },
    });

    const orgBToken = await passwordToken(local.API_URL, local.ANON_KEY, orgBEmail);
    const crossOrgReport = await apiAs(
      local.API_URL,
      local.ANON_KEY,
      orgBToken,
      '/rest/v1/rpc/get_org_cohort_report',
      { method: 'POST', body: { p_org_id: student.organization_id } },
    );
    if (crossOrgReport.status !== 403) {
      throw new Error(`Org B viewer calling get_org_cohort_report for Org A must be denied (403); received ${crossOrgReport.status}: ${crossOrgReport.text}`);
    }
    const crossOrgStudents = await apiAs(
      local.API_URL,
      local.ANON_KEY,
      orgBToken,
      `/rest/v1/students?select=id&organization_id=eq.${student.organization_id}`,
    );
    if (crossOrgStudents.status !== 200 || !Array.isArray(crossOrgStudents.json) || crossOrgStudents.json.length !== 0) {
      throw new Error(`Org B viewer must not read Org A students; received ${crossOrgStudents.status}: ${crossOrgStudents.text}`);
    }

    process.stdout.write('Local Edge authorization matrix and negative-access checks passed.\n');
  } finally {
    await setStudentStatus(local.API_URL, local.SERVICE_ROLE_KEY, student.id, 'active').catch(() => {});
    await setProfileStatus(local.API_URL, local.SERVICE_ROLE_KEY, studentProfile.id, studentProfile.account_status).catch(() => {});
    await setProfileStatus(local.API_URL, local.SERVICE_ROLE_KEY, adminProfile.id, adminProfile.account_status).catch(() => {});

    if (syntheticMemoPath) {
      await fetch(`${local.API_URL}/storage/v1/object/assignment-memos/${syntheticMemoPath}`, {
        method: 'DELETE',
        headers: { apikey: local.SERVICE_ROLE_KEY, Authorization: `Bearer ${local.SERVICE_ROLE_KEY}` },
      }).catch(() => {});
    }
    if (syntheticEvidencePath) {
      await fetch(`${local.API_URL}/storage/v1/object/academic-question-evidence/${syntheticEvidencePath}`, {
        method: 'DELETE',
        headers: { apikey: local.SERVICE_ROLE_KEY, Authorization: `Bearer ${local.SERVICE_ROLE_KEY}` },
      }).catch(() => {});
    }
    if (syntheticOrgBProfileId && syntheticOrgBId) {
      await api(local.API_URL, local.SERVICE_ROLE_KEY, `/rest/v1/organization_members?organization_id=eq.${syntheticOrgBId}&profile_id=eq.${syntheticOrgBProfileId}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
    if (syntheticOrgBProfileId) {
      await api(local.API_URL, local.SERVICE_ROLE_KEY, `/rest/v1/profiles?id=eq.${syntheticOrgBProfileId}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
    if (syntheticOrgBAuthUserId) {
      await api(local.API_URL, local.SERVICE_ROLE_KEY, `/auth/v1/admin/users/${syntheticOrgBAuthUserId}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
    if (syntheticOrgBId) {
      await api(local.API_URL, local.SERVICE_ROLE_KEY, `/rest/v1/organizations?id=eq.${syntheticOrgBId}`, {
        method: 'DELETE',
      }).catch(() => {});
    }

    if (functions) {
      functions.kill();
    }
    fs.rmSync(temporaryDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
});
