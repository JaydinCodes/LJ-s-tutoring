import { expect, test } from '@playwright/test';

const password = process.env.VITE_E2E_AUTH_PASSWORD ?? '';
const assignmentId = process.env.E2E_SUPABASE_ASSIGNMENT_ID;

test.skip(process.env.E2E_SUPABASE_RUNTIME !== 'true', 'requires the disposable local Supabase stack');

async function signIn(page: import('@playwright/test').Page, email: string, destination: RegExp) {
  await page.goto('/dashboard/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(destination);
}

function observeRuntimeFailures(page: import('@playwright/test').Page) {
  const failures: string[] = [];
  page.on('pageerror', (error) => failures.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    const text = message.text();
    // frame-ancestors is deliberately sent as an HTTP header, so Chromium
    // warns about the duplicate meta directive. The grading call can also be
    // absent in local role-only runs when no third-party Gemini key is set.
    // A generic browser 404 has no request URL on the console event. Supabase
    // responses are recorded below with their concrete path, which keeps this
    // journey focused on real application/API failures rather than dev-server
    // resource noise.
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

function expectNoUnexpectedRuntimeFailures(failures: string[]) {
  // Local role journeys do not inject a third-party Gemini credential. The
  // application must keep the submitted work durable and human-reviewable in
  // that state. Depending on whether the local Edge runtime starts before the
  // request, its unavailable worker is surfaced as 501 or 502; every other
  // failing Supabase request remains a test failure.
  const expectedLocalAiFailures = new Set([
    'supabase 501: /functions/v1/grade-submission',
    'console: Failed to load resource: the server responded with a status of 501 (Not Implemented)',
    'supabase 502: /functions/v1/grade-submission',
    'console: Failed to load resource: the server responded with a status of 502 (Bad Gateway)',
  ]);
  expect(failures.filter((failure) => !expectedLocalAiFailures.has(failure))).toEqual([]);
}

test('student authenticates through local Supabase, reads seeded work, and is denied admin access', async ({ page }) => {
  const runtimeFailures = observeRuntimeFailures(page);
  await signIn(page, 'student.supabase-e2e@projectodysseus.test', /\/dashboard\/student\/?$/);
  const profile = page.getByRole('link', { name: 'Open student settings' });
  await expect(profile.getByText(/^Local Supabase Learner(?: · .+)?$/)).toBeVisible();

  await page.goto('/dashboard/student/assignments');
  await expect(page.getByRole('heading', { level: 1, name: 'Assignments', exact: true })).toBeVisible();
  await expect(page.getByText('Local Supabase Algebra Check').first()).toBeVisible();
  await page.getByRole('table').getByRole('link', { name: 'Local Supabase Algebra Check' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Assignment Details' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Local Supabase Algebra Check/ })).toBeVisible();

  expect(assignmentId).toBeTruthy();
  await page.goto(`/dashboard/student/assignments/${assignmentId}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Assignment Details' })).toBeVisible();
  await page.getByRole('textbox', { name: /Typed answer/ }).fill('Real local Supabase academic-loop evidence.');
  await page.getByLabel('Choose submission files').setInputFiles({
    name: 'local-supabase-evidence.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n'),
  });
  await page.getByRole('button', { name: 'Upload submission' }).click();
  await expect(page.getByText('Submission saved.', { exact: true })).toBeVisible({ timeout: 15_000 });

  await page.goto('/dashboard/student/reports');
  await expect(page.getByRole('heading', { name: 'Reports', exact: true })).toBeVisible();
  await expect(page.getByText('Local Supabase Calculus Class', { exact: true })).toBeVisible();

  await page.goto('/dashboard/admin');
  await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
  expectNoUnexpectedRuntimeFailures(runtimeFailures);
});

test('student career profile persists through authenticated Supabase RLS after rapid edits', async ({ page }) => {
  const runtimeFailures = observeRuntimeFailures(page);
  await signIn(page, 'student.supabase-e2e@projectodysseus.test', /\/dashboard\/student\/?$/);
  await page.goto('/dashboard/student/careers?view=career&career=software-developer');

  const saveButton = page.getByRole('button', { name: 'Save career' });
  await expect(saveButton).toBeVisible({ timeout: 15_000 });
  await saveButton.click();
  const savedButton = page.getByRole('button', { name: 'Saved career' });
  await expect(savedButton).toBeVisible();
  await savedButton.click();
  await expect(saveButton).toBeVisible();
  await saveButton.click();
  await expect(savedButton).toBeVisible();
  const saveStatus = page.getByTestId('career-profile-save-status');
  // A local transaction can finish before the browser observes its transient
  // “Saving” announcement. The durable saved state below is what proves the
  // authenticated RLS write, and is also checked after a reload.
  await expect(saveStatus).toHaveText(/Saving Careers changes…|Careers changes saved\./);
  await expect(saveStatus).toHaveText('Careers changes saved.', { timeout: 15_000 });

  await page.reload();
  await expect(page.getByRole('button', { name: 'Saved career' })).toBeVisible({ timeout: 15_000 });
  await page.goto('/dashboard/student/careers');
  await expect(page.getByRole('heading', { name: 'Your saved careers' })).toBeVisible();
  await expect(page.getByText('Software Developer', { exact: true }).first()).toBeVisible();
  expectNoUnexpectedRuntimeFailures(runtimeFailures);
});

test('tutor authenticates through local Supabase and sees only the seeded allocation', async ({ page }) => {
  const runtimeFailures = observeRuntimeFailures(page);
  await signIn(page, 'tutor.supabase-e2e@projectodysseus.test', /\/dashboard\/tutor\/?$/);
  await expect(page.getByText('Local Supabase Tutor', { exact: true })).toBeVisible();
  await expect(page.getByText('Local Supabase Learner').first()).toBeVisible();
  await expect(page.getByText('Local Supabase Algebra Check').first()).toBeVisible();

  await page.goto('/dashboard/tutor/classes');
  await expect(page.getByRole('heading', { name: 'Tutor Classes', exact: true })).toBeVisible();
  await expect(page.getByRole('table').filter({ hasText: 'Local Supabase Calculus Class' })).toBeVisible();

  await page.goto('/dashboard/tutor/submissions');
  await expect(page.getByRole('heading', { name: 'AI Marking', exact: true })).toBeVisible();
  const [previewResponse] = await Promise.all([
    page.waitForResponse((response) => response.request().method() === 'GET' &&
      new URL(response.url()).pathname.startsWith('/storage/v1/object/sign/assignment-submissions/')),
    page.getByRole('row').filter({ hasText: 'Local Supabase Algebra Check' }).getByRole('button', { name: 'Review' }).click(),
  ]);
  expect(previewResponse.ok()).toBe(true);
  expect(previewResponse.headers()['content-type']).toContain('application/pdf');
  await expect(page.locator('iframe[title="local-supabase-evidence.pdf"]')).toBeVisible();
  const review = page.getByRole('region', { name: 'Submission review workspace' });
  await expect(review.getByRole('heading', { name: 'Local Supabase Algebra Check' })).toBeVisible();
  await review.getByRole('spinbutton', { name: 'Overall mark' }).fill('84');
  await review.getByRole('textbox', { name: 'Learner feedback' }).fill('Strong local Supabase review.');
  await review.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(page.getByText('Approved. Ready to publish.', { exact: true })).toBeVisible();
  await review.getByRole('button', { name: 'Publish results' }).click();
  await expect(page.getByText('Results published.', { exact: true })).toBeVisible();
  expectNoUnexpectedRuntimeFailures(runtimeFailures);
});

test('a fresh student session sees the tutor-released result and feedback', async ({ page }) => {
  const runtimeFailures = observeRuntimeFailures(page);
  expect(assignmentId).toBeTruthy();
  await signIn(page, 'student.supabase-e2e@projectodysseus.test', /\/dashboard\/student\/?$/);

  await page.goto('/dashboard/student/results');
  await expect(page.getByRole('heading', { name: 'Progress', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /84% average/ })).toBeVisible();

  await page.goto(`/dashboard/student/assignments/${assignmentId}`);
  await expect(page.locator('dl').getByText('84%', { exact: true })).toBeVisible();
  await expect(page.getByText('Strong local Supabase review.', { exact: true })).toBeVisible();
  expectNoUnexpectedRuntimeFailures(runtimeFailures);
});

test('parent authenticates through local Supabase and sees only linked released results', async ({ page }) => {
  const runtimeFailures = observeRuntimeFailures(page);
  await signIn(page, 'parent.supabase-e2e@projectodysseus.test', /\/dashboard\/parent\/reports\/?$/);
  await expect(page.getByRole('heading', { name: 'My child', exact: true })).toBeVisible();
  await expect(page.getByText('Local Supabase Learner', { exact: true })).toBeVisible();
  await expect(page.getByRole('table').filter({ hasText: 'Local Supabase Algebra Check' })).toBeVisible();
  expectNoUnexpectedRuntimeFailures(runtimeFailures);
});

test('NGO partner authenticates through local Supabase and sees a cohort aggregate without learner names', async ({ page }) => {
  const runtimeFailures = observeRuntimeFailures(page);
  await signIn(page, 'ngo.supabase-e2e@projectodysseus.test', /\/dashboard\/ngo\/reports\/?$/);
  await expect(page.getByRole('heading', { name: 'Cohort impact', exact: true })).toBeVisible();
  await expect(page.getByRole('table').filter({ hasText: 'Local Supabase NGO Cohort' })).toBeVisible();
  await expect(page.getByText('Local NGO Learner', { exact: true })).toHaveCount(0);
  expectNoUnexpectedRuntimeFailures(runtimeFailures);
});

test('admin authenticates through local Supabase and loads the protected operational view', async ({ page }) => {
  const runtimeFailures = observeRuntimeFailures(page);
  await signIn(page, 'admin.supabase-e2e@projectodysseus.test', /\/dashboard\/admin\/?$/);
  await expect(page.getByText('Local Supabase Admin', { exact: true })).toBeVisible();
  await expect(page.getByText('Active learners & tutors', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Actionable notifications' })).toBeVisible();
  expectNoUnexpectedRuntimeFailures(runtimeFailures);
});
