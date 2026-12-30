import { expect as baseExpect, test, type Page } from '@playwright/test';

test.skip(process.env.E2E_SUPABASE_RUNTIME !== 'true', 'requires local Supabase fixtures');
test.describe.configure({ timeout: 120_000 });
const expect = baseExpect.configure({ timeout: 25_000 });

const password = process.env.VITE_E2E_AUTH_PASSWORD ?? '';

async function signInAdmin(page: Page) {
  await page.goto('/dashboard/login');
  await page.getByLabel('Email').fill('admin.supabase-e2e@projectodysseus.test');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/admin\/?$/);
}

test('executive admin dashboard integrates all packets with interactive charts, date filters, watchlist tabs, quick actions, and live global search', async ({ page }) => {
  await signInAdmin(page);

  // 1. Verify Executive KPI cards and interactive financial chart load real Supabase data
  const kpis = page.getByRole('region', { name: 'Executive financial and operational KPIs' });
  await expect(kpis).toBeVisible();
  await expect(kpis.getByText('Revenue collected')).toBeVisible();
  await expect(kpis.getByText('Net profit')).toBeVisible();
  await expect(kpis.getByText('Outstanding balance')).toBeVisible();
  await expect(kpis.getByText('Active learners & tutors')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Monthly revenue, expenses, and net profit chart' })).toBeVisible();

  // 2. Date range filter presets recalculate cleanly
  await page.getByRole('button', { name: '90 days' }).click();
  await expect(page.getByRole('heading', { name: 'Revenue, expenses & profit' })).toBeVisible();
  await page.getByRole('button', { name: 'YTD' }).click();
  await expect(page.getByRole('img', { name: 'Monthly revenue, expenses, and net profit chart' })).toBeVisible();

  // 3. Interactive watchlist, schedule, and academic breakdown tabs
  await page.getByRole('tab', { name: /Pending payroll/ }).click();
  await expect(page.getByRole('link', { name: /Open payroll/ })).toBeVisible();
  await page.getByRole('tab', { name: /Overdue invoices/ }).click();
  await expect(page.getByRole('link', { name: /Manage invoices/ })).toBeVisible();

  await page.getByRole('tab', { name: /Upcoming 7d/ }).click();
  await expect(page.getByRole('link', { name: /Open calendar/ })).toBeVisible();
  await page.getByRole('tab', { name: /Today/ }).click();

  await page.getByRole('tab', { name: 'Enrolment by grade' }).click();
  await expect(page.getByText(/total learners/)).toBeVisible();
  await page.getByRole('tab', { name: 'Subject averages' }).click();

  // 4. Verify Global Search queries live Supabase records and navigates cleanly
  await page.getByRole('button', { name: 'Open global admin search' }).click();
  const dialog = page.getByRole('dialog', { name: 'Global admin search' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('searchbox').fill('Local Supabase Learner');
  const studentHit = dialog.getByRole('button', { name: /Local Supabase Learner/ }).first();
  await expect(studentHit).toBeVisible();
  await studentHit.click();
  await expect(page).toHaveURL(/\/dashboard\/admin\/students/);

  // 5. Return to dashboard and verify Quick Actions navigate to real working modules
  await page.goto('/dashboard/admin');
  await page.getByRole('link', { name: 'Progress reports', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/admin\/reports/);
});
