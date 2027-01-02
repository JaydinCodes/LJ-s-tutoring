import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

const seededPassword = process.env.VITE_E2E_AUTH_PASSWORD ?? '';
const supabaseUrl = process.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321';
const serviceRoleKey = process.env.E2E_ASSIGNMENT_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';

test.skip(process.env.E2E_SUPABASE_RUNTIME !== 'true', 'requires the disposable local Supabase stack');

const viewports = [
  { name: 'desktop', width: 1440, height: 900, startTime: '13:00', endTime: '14:00' },
  { name: 'mobile', width: 390, height: 844, startTime: '14:15', endTime: '15:15' },
] as const;

async function assertNoHorizontalOverflow(page: Page) {
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  const viewportWidth = page.viewportSize()?.width ?? 0;
  expect(scrollWidth).toBeLessThanOrEqual(viewportWidth + 1);
}

async function signIn(page: Page, email: string, password: string, destination: RegExp) {
  await page.goto('/dashboard/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(destination, { timeout: 20_000 });
}

async function signOutCurrentUser(page: Page, isMobile: boolean) {
  if (isMobile) {
    const mobileTrigger = page.getByRole('button', { name: /^(Open navigation|More)$/ }).first();
    await mobileTrigger.waitFor({ state: 'visible', timeout: 15_000 });
    await mobileTrigger.click();
    const dialogSignOut = page.getByRole('dialog').getByRole('button', { name: 'Sign out' });
    await dialogSignOut.waitFor({ state: 'visible', timeout: 10_000 });
    await dialogSignOut.click();
  } else {
    const signOutBtn = page.getByRole('button', { name: 'Sign out' }).first();
    await signOutBtn.waitFor({ state: 'visible', timeout: 15_000 });
    await signOutBtn.click();
  }
  await expect(page).toHaveURL(/\/dashboard\/login\/?$/, { timeout: 20_000 });
}

function observeRuntimeFailures(page: Page) {
  const failures: string[] = [];
  page.on('pageerror', (error) => failures.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    const text = message.text();
    if (
      message.type() === 'error' &&
      !text.includes("Content Security Policy directive 'frame-ancestors'") &&
      !text.includes('TypeError: Failed to fetch') &&
      !text.includes('Failed to load resource: the server responded with a status of 404')
    ) {
      failures.push(`console: ${text}`);
    }
  });
  page.on('response', (response) => {
    if (new URL(response.url()).origin === new URL(supabaseUrl).origin && response.status() >= 400) {
      failures.push(`supabase ${response.status()}: ${new URL(response.url()).pathname}`);
    }
  });
  return failures;
}

async function adminRequest<T = unknown>(
  path: string,
  options: { method?: string; body?: unknown; prefer?: string } = {},
): Promise<T> {
  if (!serviceRoleKey) {
    throw new Error('E2E_ASSIGNMENT_SERVICE_KEY or SUPABASE_SERVICE_ROLE_KEY is required for disposable local user setup.');
  }
  const headers: Record<string, string> = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.prefer) {
    headers.Prefer = options.prefer;
  }
  const response = await fetch(`${supabaseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const detail = data?.message || data?.msg || data?.error_description || text || response.statusText;
    throw new Error(`${options.method ?? 'GET'} ${path} failed (${response.status}): ${detail}`);
  }
  return data as T;
}

test('invited learner onboarding reaches allocation, reassignment and tutor access revocation', async () => {
  test.setTimeout(120_000);
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY ?? '';
  const client = (key = anonKey) => createClient(supabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const service = client(serviceRoleKey);
  const admin = client();
  const oldTutor = client();
  const newTutor = client();
  const learner = client();
  const suffix = globalThis.crypto.randomUUID();
  const learnerEmail = `packet-14r-learner-${suffix}@projectodysseus.test`;
  const tutorEmail = `packet-14r-tutor-${suffix}@projectodysseus.test`;

  const invite = await service.auth.admin.generateLink({ type: 'invite', email: learnerEmail });
  if (invite.error) throw invite.error;
  const metadata = await service.auth.admin.updateUserById(invite.data.user.id, {
    app_metadata: { onboarding_role: 'student' },
  });
  if (metadata.error) throw metadata.error;
  const verified = await learner.auth.verifyOtp({ type: 'invite', token_hash: invite.data.properties.hashed_token });
  if (verified.error) throw verified.error;
  const onboarded = await learner.rpc('onboard_current_user', {
    p_role: 'student', p_full_name: 'Packet 14R invited learner', p_grade: 'Grade 9',
  });
  if (onboarded.error) throw onboarded.error;
  expect(onboarded.data.student.status).toBe('active');
  const studentId = onboarded.data.student.id;

  const identity = await service.auth.admin.createUser({
    email: tutorEmail, password: seededPassword, email_confirm: true,
    app_metadata: { onboarding_role: 'tutor' },
  });
  if (identity.error) throw identity.error;
  const profile = await service.from('profiles').insert({
    auth_user_id: identity.data.user.id, email: tutorEmail,
    full_name: 'Packet 14R original tutor', role: 'tutor',
  }).select('id').single();
  if (profile.error) throw profile.error;
  const tutor = await service.from('tutors').insert({
    profile_id: profile.data.id, status: 'active', approval_status: 'approved', hourly_rate: 200,
  }).select('id').single();
  if (tutor.error) throw tutor.error;
  const vetting = await service.from('tutor_vetting_records').insert({
    tutor_id: tutor.data.id, status: 'approved', reviewed_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + 86400000).toISOString(), evidence_reference: 'synthetic-packet-14r',
  });
  if (vetting.error) throw vetting.error;

  for (const [account, email] of [
    [admin, 'admin.supabase-e2e@projectodysseus.test'],
    [oldTutor, tutorEmail],
    [newTutor, 'tutor.supabase-e2e@projectodysseus.test'],
  ] as const) {
    const signIn = await account.auth.signInWithPassword({ email, password: seededPassword });
    if (signIn.error) throw signIn.error;
  }

  const replacement = await admin.from('tutors')
    .select('id,profiles!tutors_profile_id_fkey!inner(email)').eq('profiles.email', 'tutor.supabase-e2e@projectodysseus.test').single();
  if (replacement.error) throw replacement.error;
  const allocation = await admin.rpc('admin_save_tutor_allocation', {
    p_tutor_id: tutor.data.id, p_student_id: studentId,
  });
  if (allocation.error) throw allocation.error;

  async function hasLearner(account: ReturnType<typeof client>) {
    const scope = await account.rpc('get_tutor_allocated_students');
    if (scope.error) throw scope.error;
    return scope.data.some((row: { student_id: string }) => row.student_id === studentId);
  }

  expect(await hasLearner(oldTutor)).toBe(true);
  expect(await hasLearner(newTutor)).toBe(false);

  const reassigned = await admin.rpc('admin_save_tutor_allocation', {
    p_tutor_id: replacement.data.id, p_student_id: studentId,
    p_allocation_id: allocation.data.id, p_expected_updated_at: allocation.data.updated_at,
  });
  if (reassigned.error) throw reassigned.error;
  expect(reassigned.data.id).not.toBe(allocation.data.id);
  const history = await admin.from('tutor_student_allocations')
    .select('tutor_id,status').eq('id', allocation.data.id).single();
  if (history.error) throw history.error;
  expect(history.data).toEqual({ tutor_id: tutor.data.id, status: 'inactive' });
  expect(await hasLearner(oldTutor)).toBe(false);
  expect(await hasLearner(newTutor)).toBe(true);

  const suspension = await admin.functions.invoke('admin-invite-user', {
    body: { mode: 'set_status', profileId: profile.data.id, status: 'suspended' },
  });
  if (suspension.error) throw suspension.error;
  expect(suspension.data.status).toBe('suspended');
  const deniedSignIn = await client().auth.signInWithPassword({ email: tutorEmail, password: seededPassword });
  expect(deniedSignIn.error?.code).toBe('user_banned');
  expect(await hasLearner(newTutor)).toBe(true);
});

for (const viewport of viewports) {
  const isMobile = viewport.name === 'mobile';

  test.describe(`Packet 13 portal journeys (${viewport.name} ${viewport.width}x${viewport.height})`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test('account switching in the same browser context clears stale student data before loading tutor portal', async ({ page }) => {
      const runtimeFailures = observeRuntimeFailures(page);

      await signIn(page, 'student.supabase-e2e@projectodysseus.test', seededPassword, /\/dashboard\/student\/?$/);
      await expect(page.getByRole('link', { name: 'Open student settings' })).toBeVisible();
      if (!isMobile) {
        await expect(page.getByRole('link', { name: 'Open student settings' }).getByText(/^Local Supabase Learner/)).toBeVisible();
      }
      await assertNoHorizontalOverflow(page);

      await signOutCurrentUser(page, isMobile);

      await signIn(page, 'tutor.supabase-e2e@projectodysseus.test', seededPassword, /\/dashboard\/tutor\/?$/);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText('Local Supabase Learner').first()).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole('link', { name: 'Open student settings' })).toHaveCount(0);
      await expect(page.getByTestId('student-desktop-navigation')).toHaveCount(0);
      await assertNoHorizontalOverflow(page);

      expect(runtimeFailures).toEqual([]);
    });

    test('tutor schedules, records attendance, submits session, and admin approves it', async ({ page }) => {
      test.setTimeout(120_000);
      const runtimeFailures = observeRuntimeFailures(page);
      const group = !isMobile;
      const secondLearner = 'Grade 9 New Learner';
      const planningNote = `Packet 13 ${viewport.name} browser session`;

      if (group) {
        const [learnerProfile] = await adminRequest<{ id: string }[]>('/rest/v1/profiles?select=id&email=eq.grade9-new.supabase-e2e@projectodysseus.test');
        const [tutorProfile] = await adminRequest<{ id: string }[]>('/rest/v1/profiles?select=id&email=eq.tutor.supabase-e2e@projectodysseus.test');
        const [learner] = await adminRequest<{ id: string }[]>(`/rest/v1/students?select=id&profile_id=eq.${learnerProfile.id}`);
        const [tutor] = await adminRequest<{ id: string }[]>(`/rest/v1/tutors?select=id&profile_id=eq.${tutorProfile.id}`);
        await adminRequest('/rest/v1/tutor_student_allocations', {
          method: 'POST', body: { student_id: learner.id, tutor_id: tutor.id, status: 'active' },
        });
      }

      await signIn(page, 'tutor.supabase-e2e@projectodysseus.test', seededPassword, /\/dashboard\/tutor\/?$/);
      await page.goto('/dashboard/tutor/sessions');
      await expect(page.getByRole('heading', { level: 1, name: 'Teach calendar' })).toBeVisible();
      await assertNoHorizontalOverflow(page);

      // Verify modal dialog Escape key support on SchedulingCalendar Overlay
      await page.getByRole('button', { name: 'New session' }).click();
      const planDialog = page.getByRole('dialog', { name: 'Plan tutoring session' });
      await expect(planDialog).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(planDialog).toHaveCount(0);

      // Schedule a new session for Local Supabase Learner
      await page.getByRole('button', { name: 'New session' }).click();
      await expect(planDialog).toBeVisible();
      await planDialog.getByLabel('Select Local Supabase Learner').check();
      if (group) {
        await planDialog.getByLabel(`Select ${secondLearner}`).check();
        await planDialog.getByLabel('Repeat this session').check();
        await planDialog.getByLabel('Occurrences').fill('2');
      }
      await planDialog.getByLabel('Start (SAST)').fill(viewport.startTime);
      await planDialog.getByLabel('End (SAST)').fill(viewport.endTime);
      await planDialog.getByLabel('Planning notes').fill(planningNote);
      await planDialog.getByRole('button', { name: group ? 'Create series' : 'Schedule session', exact: true }).click();
      await expect(planDialog).toHaveCount(0, { timeout: 15_000 });

      const sessionRecords = await adminRequest<{ id: string; date: string; series_id: string | null }[]>(
        `/rest/v1/sessions?select=id,date,series_id&notes=eq.${encodeURIComponent(planningNote)}&order=date`,
      );
      expect(sessionRecords).toHaveLength(group ? 2 : 1);
      const [sessionRecord] = sessionRecords;
      if (group) {
        expect(sessionRecord.series_id).toBeTruthy();
        expect(sessionRecords[1].series_id).toBe(sessionRecord.series_id);
      }

      const sessionButton = page
        .getByRole('button')
        .filter({ hasText: 'Local Supabase Learner' })
        .filter({ hasText: `${viewport.startTime}–${viewport.endTime}` })
        .first();
      await expect(sessionButton).toBeVisible({ timeout: 15_000 });
      await sessionButton.click();

      // Record attendance and complete session
      const sessionDialog = page.getByRole('dialog', { name: /Local Supabase Learner/ });
      await expect(sessionDialog).toBeVisible();
      await sessionDialog.getByRole('button', { name: 'complete', exact: true }).click();
      await expect(sessionDialog.locator('strong').filter({ hasText: 'Local Supabase Learner' })).toBeVisible();
      if (group) {
        await expect(sessionDialog.getByRole('button', { name: 'Complete session' })).toBeDisabled();
        const firstLearnerAttendance = sessionDialog.getByLabel('Attendance for Local Supabase Learner', { exact: true });
        await firstLearnerAttendance.selectOption('absent');
        await expect(sessionDialog.getByLabel('Minutes attended by Local Supabase Learner', { exact: true })).toHaveValue('0');
        await firstLearnerAttendance.selectOption('present');
        await sessionDialog.getByLabel(`Attendance for ${secondLearner}`).selectOption('late');
        await sessionDialog.getByLabel(`Minutes attended by ${secondLearner}`).fill('45');
        await sessionDialog.getByLabel('I confirm attendance for all learners').check();
      }
      await sessionDialog.getByLabel('Topics and lesson objective').fill(`Packet 13 ${viewport.name} attendance verification`);
      await sessionDialog.getByRole('button', { name: 'Complete session' }).click();
      await expect(sessionDialog).toHaveCount(0, { timeout: 15_000 });

      // Re-open completed session and submit for approval
      await expect(sessionButton).toBeVisible({ timeout: 15_000 });
      await sessionButton.click();
      await expect(sessionDialog).toBeVisible();
      await sessionDialog.getByRole('button', { name: 'Submit for approval' }).click();
      await expect(sessionDialog).toHaveCount(0, { timeout: 15_000 });

      await signOutCurrentUser(page, isMobile);

      // Admin approves the submitted session
      await signIn(page, 'admin.supabase-e2e@projectodysseus.test', seededPassword, /\/dashboard\/admin\/?$/);
      await page.getByRole('link', { name: /Review open actions/ }).click();
      const actions = page.getByRole('region', { name: 'Action centre' });
      await actions.getByLabel('Workflow').selectOption('sessions');
      const reviewHref = `/dashboard/admin/approvals?session=${sessionRecord.id}`;
      const review = actions.locator(`a[href="${reviewHref}"]`);
      await expect(review).toBeVisible();
      await review.click();
      await expect(page).toHaveURL(/\/dashboard\/admin\/approvals\?session=/);
      await expect(page.getByRole('heading', { level: 1, name: 'Approvals' })).toBeVisible();
      await assertNoHorizontalOverflow(page);

      const itemRole = isMobile ? 'article' : 'row';
      const detailsHref = `/dashboard/admin/schedule?date=${sessionRecord.date}&session=${sessionRecord.id}`;
      const approvalRow = page.getByRole(itemRole).filter({ has: page.locator(`a[href="${detailsHref}"]`) });
      await expect(approvalRow).toBeVisible({ timeout: 15_000 });
      await expect(approvalRow).toContainText('Local Supabase Tutor');
      if (group) {
        await approvalRow.getByRole('link', { name: 'Session details' }).click();
        const attendance = page.getByRole('region', { name: 'Group attendance' });
        await expect(attendance.getByRole('listitem').filter({ hasText: 'Local Supabase Learner' })).toBeVisible();
        const partner = attendance.getByRole('listitem').filter({ hasText: secondLearner });
        await expect(partner).toContainText('45 min');
        await expect(partner).toContainText(/late/i);
        await page.goto(reviewHref);
      }
      await approvalRow.getByRole('button', { name: 'Approve', exact: true }).click();
      await expect(page.getByText('Session approved.', { exact: true })).toBeVisible({ timeout: 15_000 });

      // Verify the session now appears under Approved
      await page.getByLabel('Status').selectOption('APPROVED');
      await expect(page).toHaveURL(/\/dashboard\/admin\/approvals\?session=/);
      const approvedRow = page.getByRole(itemRole)
        .filter({ hasText: 'Local Supabase Tutor' }).filter({ hasText: viewport.startTime });
      await expect(approvedRow.getByText(/APPROVED/i)).toBeVisible({ timeout: 15_000 });

      await page.goto('/dashboard/admin/actions');
      await actions.getByLabel('Workflow').selectOption('sessions');
      await expect(actions.getByText(/Checking operational records/)).toHaveCount(0);
      await expect(actions.getByText(/Unavailable workflows:.*Sessions and attendance/)).toHaveCount(0);
      await expect(review).toHaveCount(0);
      await actions.getByLabel('Workflow').selectOption('payroll');
      const payrollAction = actions.getByRole('listitem').filter({ hasText: 'Local Supabase Tutor' })
        .filter({ hasText: /approved sessions? (has|have) no payroll statement line/ });
      await expect(payrollAction.first()).toBeVisible();

      expect(runtimeFailures).toEqual([]);
    });

    test('parent and NGO reports enforce strict learner and cohort isolation', async ({ page }) => {
      const runtimeFailures = observeRuntimeFailures(page);

      await signIn(page, 'parent.supabase-e2e@projectodysseus.test', seededPassword, /\/dashboard\/parent\/reports\/?$/);
      await expect(page.getByRole('heading', { name: 'My child', exact: true })).toBeVisible();
      await expect(page.getByText('Local Supabase Learner', { exact: true })).toBeVisible();
      await expect(page.getByText('Local NGO Learner')).toHaveCount(0);
      await assertNoHorizontalOverflow(page);

      await signOutCurrentUser(page, isMobile);

      await signIn(page, 'ngo.supabase-e2e@projectodysseus.test', seededPassword, /\/dashboard\/ngo\/reports\/?$/);
      await expect(page.getByRole('heading', { name: 'Cohort impact', exact: true })).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText('Local Supabase NGO Cohort').locator('visible=true').first()).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText('Withheld', { exact: true }).locator('visible=true').first()).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole('status')).toContainText(/withheld/i);
      await expect(page.getByText('Local NGO Learner')).toHaveCount(0);
      await expect(page.getByText('Local Supabase Learner')).toHaveCount(0);
      await assertNoHorizontalOverflow(page);

      expect(runtimeFailures).toEqual([]);
    });

    test('non-student temporary password gate and real Supabase recovery link work end-to-end', async ({ page, baseURL }) => {
      test.setTimeout(120_000);
      test.skip(!serviceRoleKey, 'requires local Supabase service-role key');
      const runtimeFailures = observeRuntimeFailures(page);
      const uniqueSuffix = `${Date.now()}-${viewport.name}`;
      const email = `packet13-tutor-${uniqueSuffix}@projectodysseus.test`;
      const initialPassword = 'TempPassword!Packet13';
      const chosenPassword = 'ChosenPassword!Packet13';
      const recoveredPassword = 'RecoveredPass!Packet13';

      let authUserId: string | null = null;
      let profileId: string | null = null;
      let tutorId: string | null = null;

      try {
        const authUser = await adminRequest<{ id: string }>('/auth/v1/admin/users', {
          method: 'POST',
          body: {
            email,
            password: initialPassword,
            email_confirm: true,
            app_metadata: {
              onboarding_role: 'tutor',
              require_password_change: true,
            },
            user_metadata: {
              full_name: 'Packet 13 Disposable Tutor',
            },
          },
        });
        authUserId = authUser.id;

        const [profile] = await adminRequest<Array<{ id: string }>>('/rest/v1/profiles?select=id', {
          method: 'POST',
          prefer: 'return=representation',
          body: {
            auth_user_id: authUserId,
            full_name: 'Packet 13 Disposable Tutor',
            email,
            role: 'tutor',
            account_status: 'active',
          },
        });
        profileId = profile.id;

        const [tutor] = await adminRequest<Array<{ id: string }>>('/rest/v1/tutors?select=id', {
          method: 'POST',
          prefer: 'return=representation',
          body: {
            profile_id: profileId,
            subjects: ['Mathematics'],
            grades: ['Grade 9'],
            hourly_rate: 300,
            status: 'active',
          },
        });
        tutorId = tutor.id;

        await adminRequest('/rest/v1/tutor_vetting_records', {
          method: 'POST',
          body: {
            tutor_id: tutorId,
            status: 'approved',
            reviewed_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
            expires_at: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
            evidence_reference: `packet13-disposable-${uniqueSuffix}`,
          },
        });

        // 1. Complete TemporaryPasswordGate as a non-student (tutor)
        await page.goto('/dashboard/login');
        await page.getByLabel('Email', { exact: true }).fill(email);
        await page.getByLabel('Password', { exact: true }).fill(initialPassword);
        await page.getByRole('button', { name: 'Sign in', exact: true }).click();

        await expect(page.getByRole('heading', { name: 'Choose your own password' })).toBeVisible({ timeout: 20_000 });
        await assertNoHorizontalOverflow(page);
        await page.getByLabel('New password', { exact: true }).fill(chosenPassword);
        await page.getByLabel('Confirm new password', { exact: true }).fill(chosenPassword);
        await page.getByRole('button', { name: 'Save password and continue' }).click();

        await expect(page).toHaveURL(/\/dashboard\/tutor\/?$/, { timeout: 20_000 });
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await assertNoHorizontalOverflow(page);

        await signOutCurrentUser(page, isMobile);

        // 2. Complete real Supabase password recovery link flow
        const recoveryRedirect = `${baseURL}/dashboard/login?recovery=1`;
        const generated = await adminRequest<{ action_link?: string; properties?: { action_link?: string } }>(
          '/auth/v1/admin/generate_link',
          {
            method: 'POST',
            body: {
              type: 'recovery',
              email,
              redirect_to: recoveryRedirect,
            },
          },
        );
        const actionLink = generated.action_link || generated.properties?.action_link;
        expect(actionLink).toBeTruthy();

        await page.goto(actionLink!);
        await expect(page.getByRole('heading', { name: 'Set a new password' })).toBeVisible({ timeout: 20_000 });
        await assertNoHorizontalOverflow(page);
        await page.getByLabel('New password', { exact: true }).fill(recoveredPassword);
        await page.getByLabel('Confirm new password', { exact: true }).fill(recoveredPassword);
        await page.getByRole('button', { name: 'Update password' }).click();

        await expect(page).toHaveURL(/\/dashboard\/tutor\/?$/, { timeout: 20_000 });
        await signOutCurrentUser(page, isMobile);

        // Confirm the recovered password works for a fresh sign-in
        await signIn(page, email, recoveredPassword, /\/dashboard\/tutor\/?$/);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 15_000 });

        // Both password changes and the subsequent sign-in must succeed
        // without attempting to refresh a revoked session.
        expect(runtimeFailures).toEqual([]);
      } finally {
        if (tutorId) {
          await adminRequest(`/rest/v1/tutor_vetting_records?tutor_id=eq.${tutorId}`, { method: 'DELETE' }).catch(() => {});
          await adminRequest(`/rest/v1/tutors?id=eq.${tutorId}`, { method: 'DELETE' }).catch(() => {});
        }
        if (profileId) {
          await adminRequest(`/rest/v1/profiles?id=eq.${profileId}`, { method: 'DELETE' }).catch(() => {});
        }
        if (authUserId) {
          await adminRequest(`/auth/v1/admin/users/${authUserId}`, { method: 'DELETE' }).catch(() => {});
        }
      }
    });
  });
}
