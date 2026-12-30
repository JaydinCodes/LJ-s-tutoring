import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { expect as baseExpect, test, type Page } from '@playwright/test';
import { createClient, FunctionsHttpError } from '@supabase/supabase-js';

test.skip(process.env.E2E_SUPABASE_RUNTIME !== 'true', 'requires local Supabase fixtures and Edge runtime');
test.describe.configure({ timeout: 150_000 });
const expect = baseExpect.configure({ timeout: 25_000 });

async function signIn(page: Page) {
  await page.goto('/dashboard/login');
  await page.getByLabel('Email').fill('admin.supabase-e2e@projectodysseus.test');
  await page.getByLabel('Password').fill(process.env.VITE_E2E_AUTH_PASSWORD ?? '');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/admin\/?$/);
}

test('finance persists partial and full receipts, applies filters, and exports ZAR records', async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Revenue, expenses & profit' })).toBeVisible();
  await page.getByRole('link', { name: 'Full ledger' }).click();
  await expect(page.getByRole('heading', { name: 'Financial overview', exact: true })).toBeVisible();

  const reference = `Tuition ${randomUUID().slice(0, 8)}`;
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Johannesburg' }).format(new Date());
  const yesterday = new Date(`${today}T00:00:00Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const overdue = yesterday.toISOString().slice(0, 10);
  await page.getByRole('button', { name: 'Add student bill' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Find student').fill('Local Supabase Learner');
  await dialog.getByLabel('Student', { exact: true }).selectOption({ label: 'Local Supabase Learner' });
  await dialog.getByLabel('Description').fill(reference);
  await dialog.getByLabel('Amount (ZAR)').fill('100.03');
  await dialog.getByLabel('Billing date').fill(overdue);
  await dialog.getByLabel('Due date').fill(overdue);
  await dialog.getByRole('button', { name: 'Add student bill' }).click();
  await expect(dialog).toBeHidden();

  await page.getByLabel('Search records').fill(reference);
  await page.getByLabel('Status', { exact: true }).selectOption('overdue');
  await page.getByLabel('Due or billing date from').fill(overdue);
  await page.getByLabel('Due or billing date to').fill(overdue);
  await page.getByRole('button', { name: 'Filter records' }).click();
  const bill = page.getByRole('row').filter({ hasText: reference });
  await expect(bill).toContainText('100,03');
  await expect(bill).toContainText(/overdue/i);

  await bill.getByRole('button', { name: 'Record payment' }).click();
  await dialog.getByLabel('Amount (ZAR)').fill('33.01');
  await dialog.getByRole('button', { name: 'Record payment' }).click();
  await expect(dialog).toBeHidden();
  await expect(bill).toContainText('67,02');

  await bill.getByRole('button', { name: 'Record payment' }).click();
  await expect(dialog.getByLabel('Amount (ZAR)')).toHaveValue('67.02');
  await dialog.getByRole('button', { name: 'Record payment' }).click();
  await expect(dialog).toBeHidden();
  await expect(bill).toHaveCount(0);
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(bill).toContainText(/paid/i);
  await bill.getByRole('link', { name: 'History' }).click();
  await expect(page.getByRole('heading', { name: 'Bill payment history' })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: reference })).toHaveCount(2);

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export CSV' }).click(),
  ]);
  const path = await download.path();
  expect(path).toBeTruthy();
  const csv = await readFile(path!, 'utf8');
  expect(csv).toContain(reference);
  expect(csv).toContain('33.01');
  expect(csv).toContain('67.02');
  await page.reload();
  await expect(page.getByRole('row').filter({ hasText: reference })).toHaveCount(2);
});

test('finance records an expense on mobile and keeps desktop navigation collapsible', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
  await page.getByRole('link', { name: 'Full ledger' }).click();
  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
  await page.getByRole('button', { name: 'Expand sidebar' }).click();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Operating expenses' }).click();
  await page.getByRole('button', { name: 'Record expense' }).click();
  const dialog = page.getByRole('dialog');
  const category = `Travel ${randomUUID().slice(0, 8)}`;
  await dialog.getByLabel('Category').fill(category);
  await dialog.getByLabel('Amount (ZAR)').fill('123.45');
  await dialog.getByRole('button', { name: 'Record expense' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: category })).toContainText('123,45');
  await expect(page.evaluate(() => document.documentElement.scrollWidth)).resolves.toBeLessThanOrEqual(390);
  await page.getByText('Monthly breakdown', { exact: true }).click();
  await expect(page.getByRole('region', { name: 'Monthly financial summary' })).toBeVisible();
  const [report] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Report CSV' }).click()]);
  expect(report.suggestedFilename()).toMatch(/^finance-summary-/);
  await page.getByRole('row').filter({ hasText: category }).getByRole('button', { name: 'Void' }).click();
  await dialog.getByRole('button', { name: 'Void expense' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: category })).toContainText(/voided/i);
  await page.getByRole('link', { name: 'Finance audit log' }).click();
  await expect(page.getByLabel('Entity type')).toHaveValue('finance');
  await expect(page.getByText('finance.void_expense', { exact: true }).first()).toBeVisible();
});

test('finance queues and settles a tutor payout', async ({ page }) => {
  await signIn(page);
  await page.goto('/dashboard/admin/payments?view=payouts');
  await page.getByRole('button', { name: 'Add tutor payout' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Find tutor').fill('Local Supabase Tutor');
  await dialog.getByLabel('Tutor', { exact: true }).selectOption({ label: 'Local Supabase Tutor' });
  const note = `Payroll ${randomUUID().slice(0, 8)}`;
  await dialog.getByLabel('Notes (optional)').fill(note);
  await dialog.getByLabel('Amount (ZAR)').fill('321.09');
  await dialog.getByRole('button', { name: 'Add tutor payout' }).click();
  await expect(dialog).toBeHidden();
  const payout = page.getByRole('row').filter({ hasText: note });
  await expect(payout).toContainText(/pending/i);
  await payout.getByRole('button', { name: 'Mark paid' }).click();
  await dialog.getByRole('button', { name: 'Mark payout paid' }).click();
  await expect(dialog).toBeHidden();
  await expect(payout).toContainText(/paid/i);
  await page.getByRole('link', { name: 'Weekly payroll' }).click();
  await expect(page.getByRole('heading', { name: 'Weekly payroll statements' })).toBeVisible();
});

test('finance serializes competing receipts and rejects non-admin Edge calls', async () => {
  const url = process.env.VITE_SUPABASE_URL!;
  const key = process.env.VITE_SUPABASE_ANON_KEY!;
  const password = process.env.VITE_E2E_AUTH_PASSWORD ?? '';
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const student = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const [adminSignIn, studentSignIn] = await Promise.all([
    admin.auth.signInWithPassword({ email: 'admin.supabase-e2e@projectodysseus.test', password }),
    student.auth.signInWithPassword({ email: 'student.supabase-e2e@projectodysseus.test', password }),
  ]);
  expect(adminSignIn.error).toBeNull();
  expect(studentSignIn.error).toBeNull();
  const account = await admin.from('finance_contacts').select('id').eq('label', 'Local Supabase Learner').single();
  expect(account.error).toBeNull();
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Johannesburg' }).format(new Date());
  const bill = randomUUID();
  const action = {
    requestId: bill, action: 'create_charge',
    input: { account_id: account.data?.id, date, amount: '50.00', label: 'Concurrent receipt test' },
  };
  const denied = await student.functions.invoke('admin-finance', { body: action });
  expect(denied.error).toBeInstanceOf(FunctionsHttpError);
  expect(denied.error?.context.status).toBe(403);
  expect((await admin.functions.invoke('admin-finance', { body: action })).error).toBeNull();

  const receipt = () => admin.functions.invoke('admin-finance', {
    body: { requestId: randomUUID(), action: 'record_receipt', input: { id: bill, date, amount: '30.00' } },
  });
  const results = await Promise.all([receipt(), receipt()]);
  expect(results.filter(({ error }) => !error)).toHaveLength(1);
  const rejected = results.find(({ error }) => error)?.error;
  expect(rejected).toBeInstanceOf(FunctionsHttpError);
  expect(await rejected?.context.json()).toMatchObject({ error: 'finance_amount_exceeds_balance' });
  const charge = await admin.from('finance_charges').select('balance,received,status').eq('id', bill).single();
  expect(charge.data).toMatchObject({ balance: 20, received: 30, status: 'partial' });
});
