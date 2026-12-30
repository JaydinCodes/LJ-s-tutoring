import { expect, test, type Page, type TestInfo } from '@playwright/test';

type Scenario = 'invited' | 'invitedTutor' | 'temporary' | 'active' | 'blocked';

async function fixture(page: Page, scenario: Scenario) {
  let releaseSave!: () => void;
  const saving = new Promise<void>(resolve => { releaseSave = resolve; });
  const calls = { onboarding: 0, completion: 0, recovery: 0, links: 0, refresh: 0 };
  const role = scenario === 'invitedTutor' ? 'tutor' : 'student';
  let hasProfile = scenario !== 'invited' && scenario !== 'invitedTutor';
  let needsPassword = scenario === 'temporary';
  const userId = '00000000-0000-4000-8000-000000000019';
  const profile = { id: 'example-profile', auth_user_id: userId, role, full_name: 'Example Learner', account_status: scenario === 'blocked' ? 'suspended' : 'active' };
  function session() {
    const user = { id: userId, email: 'learner@example.test', aud: 'authenticated', role: 'authenticated',
      app_metadata: { onboarding_role: role, require_password_change: needsPassword }, user_metadata: {} };
    const expires = Math.floor(Date.now() / 1000) + 3600;
    const payload = Buffer.from(JSON.stringify({ sub: userId, exp: expires })).toString('base64url');
    return { user, access_token: `eyJhbGciOiJIUzI1NiJ9.${payload}.cGxhY2Vob2xkZXI`, token_type: 'bearer', expires_in: 3600, expires_at: expires, refresh_token: 'fictional-refresh' };
  }
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname !== '127.0.0.1') return route.abort();
    const pathname = url.pathname;
    if (pathname === '/auth/v1/token') {
      if (url.searchParams.get('grant_type') === 'refresh_token') calls.refresh++;
      return route.fulfill({ json: session() });
    }
    if (pathname === '/auth/v1/user') {
      if (request.method() === 'PUT') calls.recovery++;
      return route.fulfill({ json: session().user });
    }
    if (pathname === '/auth/v1/otp') {
      expect(request.postDataJSON().create_user).toBe(false);
      calls.links++;
      return route.fulfill({ json: {} });
    }
    if (pathname === '/rest/v1/profiles') return route.fulfill({ json: hasProfile ? [profile] : [] });
    if (pathname === '/rest/v1/rpc/current_approved_active_tutor_id') return route.fulfill({ json: 'example-tutor' });
    if (pathname === '/rest/v1/rpc/current_active_student_id') return route.fulfill({ json: 'example-student' });
    if (pathname === '/rest/v1/rpc/onboard_current_user') {
      calls.onboarding++;
      if (role === 'tutor') {
        expect(request.postDataJSON()).toMatchObject({ p_role: 'tutor', p_subjects: ['Mathematics', 'Science'], p_grades: ['8', '9'] });
      } else {
        expect(request.postDataJSON()).toMatchObject({ p_role: 'student', p_full_name: 'Example Learner', p_grade: '9', p_parent_name: 'Example Guardian' });
        if (calls.onboarding === 1) {
          await saving;
          return route.fulfill({ status: 503, json: { message: 'Temporarily unavailable' } });
        }
      }
      hasProfile = true;
      return route.fulfill({ json: { profile } });
    }
    if (pathname === '/functions/v1/complete-temporary-password') {
      calls.completion++;
      needsPassword = false;
      return route.fulfill({ json: { ok: true } });
    }
    if (pathname.startsWith('/rest/v1/')) return route.fulfill({ json: [] });
    if (pathname.startsWith('/functions/v1/')) return route.fulfill({ status: 503, json: { error: 'Unavailable in fixture' } });
    return route.continue();
  });
  return { calls, releaseSave };
}

async function login(page: Page) {
  await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
  await page.getByLabel('Password', { exact: true }).fill('Fictional-Example-01');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

async function capture(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.screenshot({ path: info.outputPath(name + '.jpg'), type: 'jpeg', quality: 85, animations: 'disabled' });
}

test('invited student validates, reviews, retries and completes the existing transaction', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { calls, releaseSave } = await fixture(page, 'invited');
  await page.goto('/onboarding/student');
  await login(page);
  await expect(page.getByRole('heading', { name: 'Learner profile', exact: true })).toBeVisible();
  await capture(page, info, 'onboarding-profile');
  for (const width of [1440, 768, 320, 360, 1024]) {
    await page.setViewportSize({ width, height: width === 768 ? 1024 : 900 });
    await capture(page, info, 'onboarding-profile-' + width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByLabel('Full name')).toBeFocused();
  await page.getByLabel('Full name').fill('Example Learner');
  await page.getByLabel('Grade', { exact: true }).fill('9');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Parent or guardian').fill('Example Guardian');
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByLabel('Grade', { exact: true })).toHaveValue('9');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByLabel('Parent or guardian')).toHaveValue('Example Guardian');
  await capture(page, info, 'onboarding-contact');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Review and complete' })).toBeFocused();
  expect(calls.onboarding).toBe(0);
  await capture(page, info, 'onboarding-review');
  await page.getByRole('button', { name: 'Complete onboarding' }).click();
  await expect(page.getByRole('button', { name: 'Saving…' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Back' })).toBeDisabled();
  await capture(page, info, 'onboarding-saving');
  releaseSave();
  await expect(page.getByRole('alert')).toContainText('try again');
  await capture(page, info, 'onboarding-error');
  await page.getByRole('button', { name: 'Complete onboarding' }).click();
  await expect(page).toHaveURL(/\/dashboard\/student\/?$/);
  expect(calls.onboarding).toBe(2);
});

test('temporary password gate retains the destination and refreshes the session', async ({ page }, info) => {
  const { calls } = await fixture(page, 'temporary');
  await page.goto('/dashboard/student/settings?from=account');
  await login(page);
  await expect(page.getByRole('heading', { name: 'Choose your own password' })).toBeVisible();
  await page.getByLabel('New password', { exact: true }).fill('Example-New-Secret');
  await page.getByLabel('Confirm new password', { exact: true }).fill('Example-Other-Secret');
  await page.getByRole('button', { name: 'Save password and continue' }).click();
  await expect(page.getByRole('alert')).toContainText('do not match');
  expect(calls.completion).toBe(0);
  await capture(page, info, 'temporary-password');
  await page.getByLabel('Confirm new password', { exact: true }).fill('Example-New-Secret');
  await page.getByRole('button', { name: 'Save password and continue' }).click();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\/student\/settings\/?\?from=account$/);
  expect(calls.completion).toBe(1);
  expect(calls.refresh).toBeGreaterThan(0);
});

test('magic link keeps approved access policy and restricted accounts see assistance', async ({ page }, info) => {
  const { calls } = await fixture(page, 'blocked');
  await page.goto('/dashboard/login');
  await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
  await page.getByRole('button', { name: 'Send magic link' }).click();
  await expect(page.getByRole('status')).toContainText('Magic link sent');
  expect(calls.links).toBe(1);
  await capture(page, info, 'magic-link');
  await login(page);
  await expect(page.getByRole('heading', { name: 'Account access restricted' })).toBeVisible();
  await capture(page, info, 'restricted');
});

test('recovery link validates confirmation and updates the authenticated account', async ({ page }, info) => {
  const { calls } = await fixture(page, 'active');
  await page.goto('/dashboard/login');
  await login(page);
  await expect(page).toHaveURL(/\/dashboard\/student\/?$/);
  await page.goto('/dashboard/login?recovery=1');
  await page.getByLabel('New password', { exact: true }).fill('Example-Recovery-01');
  await page.getByLabel('Confirm new password', { exact: true }).fill('Example-Recovery-02');
  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page.getByRole('alert')).toContainText('do not match');
  await capture(page, info, 'recovery');
  await page.getByLabel('Confirm new password', { exact: true }).fill('Example-Recovery-01');
  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page).toHaveURL(/\/dashboard\/student\/?$/);
  expect(calls.recovery).toBe(1);
});

test('temporary credential is not sent twice when session refresh needs a retry', async ({ page }) => {
  const { calls } = await fixture(page, 'temporary');
  await page.goto('/dashboard/student/settings');
  await login(page);
  await page.getByLabel('New password', { exact: true }).fill('Example-New-Secret');
  await page.getByLabel('Confirm new password', { exact: true }).fill('Example-New-Secret');
  const refresh = '**/auth/v1/token?grant_type=refresh_token';
  // A transient 503 keeps the session. An invalid refresh token correctly signs the user out.
  await page.route(refresh, route => route.fulfill({ status: 503, json: { error: 'temporarily_unavailable' } }));
  await page.getByRole('button', { name: 'Save password and continue' }).click();
  await expect(page.getByRole('alert')).toContainText('refresh your session', { timeout: 40_000 });
  await page.unroute(refresh);
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Refresh session' }).click();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
  expect(calls.completion).toBe(1);
});

test('recovery without a session cannot change credentials', async ({ page }) => {
  const { calls } = await fixture(page, 'active');
  await page.goto('/login?recovery=1');
  await expect(page.getByRole('status')).toContainText('Open the latest recovery link');
  await expect(page.getByRole('button', { name: 'Update password' })).toHaveCount(0);
  expect(calls.recovery).toBe(0);
});

test('an invitation rejected by the server stays on review and offers help', async ({ page }) => {
  await fixture(page, 'invited');
  await page.route('**/rest/v1/rpc/onboard_current_user', route =>
    route.fulfill({ status: 403, json: { code: '42501', message: 'onboarding_invitation_required' } }));
  await page.goto('/dashboard/login');
  await login(page);
  await page.getByLabel('Full name').fill('Example Learner');
  await page.getByLabel('Grade', { exact: true }).fill('9');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Complete onboarding' }).click();
  await expect(page.getByRole('alert')).toContainText('An invitation is required');
  await expect(page).toHaveURL(/\/onboarding\/student\/?$/);
  await expect(page.getByText('Example Learner')).toBeVisible();
});

test('invited tutors keep the single form and authorised tutor transaction', async ({ page }) => {
  const { calls } = await fixture(page, 'invitedTutor');
  await page.goto('/onboarding/tutor');
  await login(page);
  await expect(page.getByRole('heading', { name: 'Tutor onboarding' })).toBeVisible();
  await page.getByLabel('Full name').fill('Example Tutor');
  await page.getByLabel('Subjects').fill('Mathematics, Science');
  await page.getByLabel('Grades').fill('8, 9');
  await page.getByRole('button', { name: 'Complete onboarding' }).click();
  await expect(page).toHaveURL(/\/dashboard\/tutor\/?$/);
  expect(calls.onboarding).toBe(1);
});

test('access assistance reaches the public enquiry form without creating a user', async ({ page }) => {
  const { calls } = await fixture(page, 'active');
  await page.goto('/login');
  const help = page.getByRole('link', { name: 'Enquire or get account help' });
  await expect(help).toHaveAttribute('href', '/#enquiry');
  await help.click();
  await expect(page.locator('#enquiry form')).toBeVisible();
  expect(calls.onboarding).toBe(0);
  expect(calls.links).toBe(0);
});

test('mobile 390px viewport completes temporary password gate and password recovery without overflow', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { calls } = await fixture(page, 'temporary');
  await page.goto('/dashboard/student/settings?from=mobile');
  await login(page);
  await expect(page.getByRole('heading', { name: 'Choose your own password' })).toBeVisible();
  await capture(page, info, 'temporary-password-mobile-390');
  await page.getByLabel('New password', { exact: true }).fill('Mobile-New-Secret-01');
  await page.getByLabel('Confirm new password', { exact: true }).fill('Mobile-New-Secret-01');
  await page.getByRole('button', { name: 'Save password and continue' }).click();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\/student\/settings\/?\?from=mobile$/);
  expect(calls.completion).toBe(1);

  await page.goto('/dashboard/login?recovery=1');
  await expect(page.getByRole('heading', { name: 'Set a new password' })).toBeVisible();
  await capture(page, info, 'recovery-mobile-390');
  await page.getByLabel('New password', { exact: true }).fill('Mobile-Recovery-01');
  await page.getByLabel('Confirm new password', { exact: true }).fill('Mobile-Recovery-01');
  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page).toHaveURL(/\/dashboard\/student\/?$/);
  expect(calls.recovery).toBe(1);
});
