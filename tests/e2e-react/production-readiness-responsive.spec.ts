import { expect, test, type Page } from '@playwright/test';

const password = process.env.VITE_E2E_AUTH_PASSWORD ?? '';

test.skip(process.env.E2E_SUPABASE_RUNTIME !== 'true', 'requires the disposable local Supabase stack');

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
] as const;

async function signIn(page: Page, email: string, destination: RegExp) {
  await page.goto('/dashboard/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(destination, { timeout: 20_000 });
}

function observeRuntimeFailures(page: Page) {
  const failures: string[] = [];
  page.on('pageerror', (error) => failures.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    const text = message.text();
    if (
      message.type() === 'error'
      && !text.includes("Content Security Policy directive 'frame-ancestors'")
      && !text.includes('TypeError: Failed to fetch')
      && !text.includes('AuthRetryableFetchError: Failed to fetch')
      && !text.includes('Failed to load resource: the server responded with a status of 404')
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

async function assertCleanResponsiveLayout(page: Page, label: string) {
  await expect(page.locator('main')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('h1').first()).toBeVisible({ timeout: 15_000 });
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    metrics.scrollWidth,
    `${label} has horizontal overflow (${metrics.scrollWidth}px > ${metrics.clientWidth}px)`,
  ).toBeLessThanOrEqual(metrics.clientWidth + 1);
}

const ROLE_MATRIX = [
  {
    role: 'admin',
    email: 'admin.supabase-e2e@projectodysseus.test',
    destination: /\/dashboard\/admin\/?$/,
    routes: [
      '/dashboard/admin',
      '/dashboard/admin/invoices',
      '/dashboard/admin/payments',
      '/dashboard/admin/payroll',
      '/dashboard/admin/students',
      '/dashboard/admin/tutors',
      '/dashboard/admin/schedule',
      '/dashboard/admin/reports',
    ],
  },
  {
    role: 'tutor',
    email: 'tutor.supabase-e2e@projectodysseus.test',
    destination: /\/dashboard\/tutor\/?$/,
    routes: ['/dashboard/tutor', '/dashboard/tutor/classes', '/dashboard/tutor/submissions'],
  },
  {
    role: 'student',
    email: 'student.supabase-e2e@projectodysseus.test',
    destination: /\/dashboard\/student\/?$/,
    routes: ['/dashboard/student', '/dashboard/student/assignments', '/dashboard/student/results'],
  },
  {
    role: 'guardian',
    email: 'parent.supabase-e2e@projectodysseus.test',
    destination: /\/dashboard\/parent\/reports\/?$/,
    routes: ['/dashboard/parent/reports'],
  },
] as const;

for (const entry of ROLE_MATRIX) {
  test(`${entry.role} portal renders cleanly across desktop, tablet, and mobile viewports`, async ({ page }) => {
    test.setTimeout(90_000);
    const failures = observeRuntimeFailures(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page, entry.email, entry.destination);

    for (const route of entry.routes) {
      await page.goto(route);
      for (const viewport of VIEWPORTS) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await assertCleanResponsiveLayout(page, `${entry.role} ${route} (${viewport.name})`);
      }
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('nav:visible').first()).toBeVisible();
    expect(failures).toEqual([]);
  });
}
