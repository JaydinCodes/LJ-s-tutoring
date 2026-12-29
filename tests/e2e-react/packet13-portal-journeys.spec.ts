import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const seededPassword = process.env.VITE_E2E_AUTH_PASSWORD || 'ProjectOdysseus!23';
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
    if (response.url().includes(':54321/') && response.status() >= 400) {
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
      await planDialog.getByLabel('Start (SAST)').fill(viewport.startTime);
      await planDialog.getByLabel('End (SAST)').fill(viewport.endTime);
      await planDialog.getByLabel('Planning notes').fill(`Packet 13 ${viewport.name} browser session`);
      await planDialog.getByRole('button', { name: 'Schedule session' }).click();
      await expect(planDialog).toHaveCount(0, { timeout: 15_000 });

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
      await page.goto('/dashboard/admin/approvals');
      await expect(page.getByRole('heading', { level: 1, name: 'Approvals' })).toBeVisible();
      await assertNoHorizontalOverflow(page);

      const itemRole = isMobile ? 'article' : 'row';
      const submittedRow = page
        .getByRole(itemRole)
        .filter({ hasText: 'Local Supabase Tutor' })
        .filter({ hasText: 'Local Supabase Learner' })
        .filter({ hasText: viewport.startTime })
        .first();
      await expect(submittedRow).toBeVisible({ timeout: 15_000 });
      await submittedRow.getByRole('button', { name: 'Approve', exact: true }).click();
      await expect(page.getByText('Session approved.', { exact: true })).toBeVisible({ timeout: 15_000 });

      // Verify the session now appears under Approved
      await page.getByLabel('Status').selectOption('APPROVED');
      const approvedRow = page
        .getByRole(itemRole)
        .filter({ hasText: 'Local Supabase Tutor' })
        .filter({ hasText: 'Local Supabase Learner' })
        .filter({ hasText: viewport.startTime })
        .first();
      await expect(approvedRow).toBeVisible({ timeout: 15_000 });
      await expect(approvedRow.getByText(/APPROVED/i)).toBeVisible();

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

        const fatalFailures = runtimeFailures.filter(
          (entry) =>
            !entry.includes('responded with a status of 400') &&
            !entry.includes('responded with a status of 401'),
        );
        expect(fatalFailures).toEqual([]);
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
