const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const supabaseCli = require.resolve('supabase/dist/supabase.js');
const password = 'ProjectOdysseus!23';
const studentEmail = 'student.supabase-e2e@projectodysseus.test';
const tutorEmail = 'tutor.supabase-e2e@projectodysseus.test';

function status() {
  return JSON.parse(execFileSync(process.execPath, [supabaseCli, 'status', '-o', 'json'], { cwd: root, encoding: 'utf8' }));
}

function assertLocal(url) {
  const host = new URL(url).hostname;
  if (!['127.0.0.1', 'localhost', '::1'].includes(host)) {
    throw new Error(`Refusing to test a non-local Supabase URL: ${url}`);
  }
}

async function api(baseUrl, serviceKey, pathname, options = {}) {
  const response = await fetch(`${baseUrl}${pathname}`, {
    method: options.method ?? 'GET',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${options.method ?? 'GET'} ${pathname} failed (${response.status}): ${text}`);
  }
  return text ? JSON.parse(text) : null;
}

async function passwordToken(baseUrl, anonKey, email) {
  const response = await fetch(`${baseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: anonKey, 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) {
    throw new Error(`Could not create local test session for ${email}`);
  }
  return data.access_token;
}

async function setStudentStatus(baseUrl, serviceKey, studentId, status) {
  await api(baseUrl, serviceKey, `/rest/v1/students?id=eq.${studentId}`, {
    method: 'PATCH',
    body: { status },
  });

  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    const [student] = await api(
      baseUrl,
      serviceKey,
      `/rest/v1/students?select=status&id=eq.${studentId}`,
    );
    if (student?.status === status) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for local student status ${status}`);
}

function forgedJwt(payload) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.forged-signature`;
}

async function edge(baseUrl, anonKey, name, token, body) {
  const response = await fetch(`${baseUrl}/functions/v1/${name}`, {
    method: 'POST',
    headers: { apikey: anonKey, Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5_000),
  });
  return { status: response.status, body: await response.text() };
}

async function expectEdgeStatus(baseUrl, anonKey, name, token, body, expectedStatus, description) {
  const expectedStatuses = Array.isArray(expectedStatus) ? expectedStatus : [expectedStatus];
  const deadline = Date.now() + 10_000;
  let result;
  do {
    try {
      result = await edge(baseUrl, anonKey, name, token, body);
      if (expectedStatuses.includes(result.status)) {
        return;
      }
      if (result.status < 500) {
        break;
      }
    } catch (error) {
      result = { status: 'network error', body: error instanceof Error ? error.message : String(error) };
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  } while (Date.now() < deadline);

  throw new Error(`${name} ${description}; received ${result.status}: ${result.body}`);
}

async function waitForEdge(baseUrl, anonKey, processRef) {
  const deadline = Date.now() + 45_000;
  while (Date.now() < deadline) {
    if (processRef.exitCode !== null) {
      throw new Error('supabase functions serve exited before the authorization tests started');
    }
    try {
      const responses = await Promise.all(
        ['grade-submission', 'refresh-stale-weekly-reports'].map((name) =>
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
  const studentToken = await passwordToken(local.API_URL, local.ANON_KEY, studentEmail);
  const tutorToken = await passwordToken(local.API_URL, local.ANON_KEY, tutorEmail);
  const [studentProfile] = await api(local.API_URL, local.SERVICE_ROLE_KEY, `/rest/v1/profiles?select=id,auth_user_id,account_status&email=eq.${encodeURIComponent(studentEmail)}`);
  if (!studentProfile?.id) {
    throw new Error('Run npm run test:e2e:supabase before the Edge authorization matrix.');
  }
  if (!studentProfile.auth_user_id || studentProfile.account_status !== 'active') {
    throw new Error('The local Edge authorization student fixture must have an active profile and linked Auth user.');
  }
  const studentUser = await api(local.API_URL, local.SERVICE_ROLE_KEY, `/auth/v1/admin/users/${studentProfile.auth_user_id}`);
  if (studentUser?.id !== studentProfile.auth_user_id || studentUser.app_metadata?.require_password_change === true) {
    throw new Error('The local Edge authorization student fixture must already have completed its password change.');
  }
  const [student] = await api(local.API_URL, local.SERVICE_ROLE_KEY, `/rest/v1/students?select=id,status&profile_id=eq.${studentProfile.id}`);
  if (!student?.id) {
    throw new Error('The local student fixture is missing.');
  }

  const temporaryDir = fs.mkdtempSync(path.join(os.tmpdir(), 'odysseus-edge-auth-'));
  const envFile = path.join(temporaryDir, '.env');
  fs.writeFileSync(envFile, [
    `SUPABASE_URL=${local.API_URL}`,
    `SUPABASE_ANON_KEY=${local.ANON_KEY}`,
    `SUPABASE_SERVICE_ROLE_KEY=${local.SERVICE_ROLE_KEY}`,
    'GROQ_API_KEY=local-test-key-not-sent-upstream',
    'GEMINI_API_KEY=local-test-key-not-sent-upstream',
  ].join('\n'));
  const functions = spawn(process.execPath, [supabaseCli, 'functions', 'serve', '--env-file', envFile], {
    cwd: root,
    stdio: 'ignore',
  });

  try {
    await waitForEdge(local.API_URL, local.ANON_KEY, functions);
    const forgedServiceRole = forgedJwt({ role: 'service_role', exp: Math.floor(Date.now() / 1000) + 3600 });
    const expiredToken = forgedJwt({ sub: 'stale-user', role: 'authenticated', exp: 1 });

    const fixtureId = '00000000-0000-4000-8000-000000000110';
    const gatewayChecked = {
      'grade-submission': {},
      'odie-careers-chat-stream': {},
      'complete-temporary-password': { password },
      'refresh-stale-weekly-reports': {},
      'admin-invite-user': { mode: 'list' },
    };
    // These handlers validate JSON before forwarding the bearer to
    // PostgREST. Valid request shapes let the checks reach that boundary.
    const databaseChecked = {
      'admin-finance': { requestId: fixtureId, action: 'record_expense', input: {} },
      'admin-invoicing': { requestId: fixtureId, action: 'save_draft', input: {} },
      'admin-payroll-payslip': { invoiceId: fixtureId },
      'progress-report-pdf': { reportId: fixtureId },
    };
    for (const token of [forgedServiceRole, expiredToken]) {
      for (const [name, body] of Object.entries({ ...gatewayChecked, ...databaseChecked })) {
        await expectEdgeStatus(
          local.API_URL,
          local.ANON_KEY,
          name,
          token,
          body,
          Object.hasOwn(databaseChecked, name) ? [401, 403] : 401,
          'must reject forged or expired tokens',
        );
      }
    }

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

    for (const name of ['grade-submission', 'odie-careers-chat-stream']) {
      // Odie is lazily compiled by the local Edge runtime. Retry a transient
      // cold-start 5xx exactly as the active-learner checks below do, then
      // require the authorization boundary to return its definitive 403.
      await expectEdgeStatus(
        local.API_URL,
        local.ANON_KEY,
        name,
        tutorToken,
        {},
        403,
        'must reject a valid wrong-role token',
      );
    }

    for (const learnerStatus of ['inactive', 'suspended', 'pending']) {
      await setStudentStatus(local.API_URL, local.SERVICE_ROLE_KEY, student.id, learnerStatus);
      for (const name of ['grade-submission', 'odie-careers-chat-stream']) {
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
    }

    await setStudentStatus(local.API_URL, local.SERVICE_ROLE_KEY, student.id, 'active');

    const profilePath = `/rest/v1/profiles?id=eq.${studentProfile.id}`;
    const learnerHandlers = {
      'grade-submission': { body: {}, activeStatus: 400 },
      'odie-careers-chat-stream': { body: {}, activeStatus: 400 },
      'complete-temporary-password': { body: { password }, activeStatus: 409 },
    };
    try {
      await api(local.API_URL, local.SERVICE_ROLE_KEY, profilePath, {
        method: 'PATCH',
        body: { account_status: 'suspended' },
      });
      for (const [name, { body }] of Object.entries(learnerHandlers)) {
        await expectEdgeStatus(local.API_URL, local.ANON_KEY, name, studentToken, body, 403,
          'must reject a previously issued JWT when the profile is suspended and the learner record remains active');
      }
    } finally {
      await api(local.API_URL, local.SERVICE_ROLE_KEY, profilePath, {
        method: 'PATCH',
        body: { account_status: studentProfile.account_status },
      });
    }
    for (const [name, { body, activeStatus }] of Object.entries(learnerHandlers)) {
      await expectEdgeStatus(local.API_URL, local.ANON_KEY, name, studentToken, body, activeStatus,
        'must admit the restored active profile before validating the operation');
    }

    const serviceWorker = await edge(local.API_URL, local.ANON_KEY, 'grade-submission', local.SERVICE_ROLE_KEY, { submissionId: '00000000-0000-0000-0000-000000000099' });
    if (serviceWorker.status === 401 || /service_role_required|supabase_bearer_invalid/.test(serviceWorker.body)) {
      throw new Error(`Trusted worker token must pass worker authentication; received ${serviceWorker.status}: ${serviceWorker.body}`);
    }
    const cleanupWorker = await edge(local.API_URL, local.ANON_KEY, 'cleanup-submission-assets', local.SERVICE_ROLE_KEY, {});
    if (cleanupWorker.status !== 200) {
      throw new Error(`Cleanup worker token must be accepted; received ${cleanupWorker.status}: ${cleanupWorker.body}`);
    }
    const reportRefreshWorker = await edge(local.API_URL, local.ANON_KEY, 'refresh-stale-weekly-reports', local.SERVICE_ROLE_KEY, {});
    if (reportRefreshWorker.status !== 200) {
      throw new Error(`Weekly-report refresh worker token must be accepted; received ${reportRefreshWorker.status}: ${reportRefreshWorker.body}`);
    }
    process.stdout.write('Local Edge authorization matrix passed.\n');
  } finally {
    await setStudentStatus(local.API_URL, local.SERVICE_ROLE_KEY, student.id, 'active').catch(() => {});
    functions.kill();
    fs.rmSync(temporaryDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
});
