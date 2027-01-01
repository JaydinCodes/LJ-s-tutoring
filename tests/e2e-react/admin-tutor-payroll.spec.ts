import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { expect as baseExpect, test, type Page } from '@playwright/test';
import { createClient, FunctionsHttpError } from '@supabase/supabase-js';

test.skip(process.env.E2E_SUPABASE_RUNTIME !== 'true', 'requires local Supabase fixtures and Edge runtime');
test.describe.configure({ timeout: 150_000 });
const expect = baseExpect.configure({ timeout: 25_000 });

const password = process.env.VITE_E2E_AUTH_PASSWORD ?? '';

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function pastMonday(weeksAgo: number) {
  const todayStr = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Johannesburg' }).format(new Date());
  const date = new Date(`${todayStr}T00:00:00Z`);
  const mondayOffset = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - mondayOffset - weeksAgo * 7);
  return date;
}

async function signInAdmin(page: Page) {
  await page.goto('/dashboard/login');
  await page.getByLabel('Email').fill('admin.supabase-e2e@projectodysseus.test');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/admin\/?$/);
}

async function seedPayrollWeekSessions(weekStart: string) {
  const url = process.env.VITE_SUPABASE_URL!;
  const key = process.env.VITE_SUPABASE_ANON_KEY!;
  const tutor = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const [tutorAuth, adminAuth] = await Promise.all([
    tutor.auth.signInWithPassword({ email: 'tutor.supabase-e2e@projectodysseus.test', password }),
    admin.auth.signInWithPassword({ email: 'admin.supabase-e2e@projectodysseus.test', password }),
  ]);
  expect(tutorAuth.error).toBeNull();
  expect(adminAuth.error).toBeNull();

  const student = await admin.from('finance_contacts').select('id').eq('kind', 'student').eq('label', 'Local Supabase Learner').single();
  expect(student.error).toBeNull();
  const allocation = await admin.from('tutor_student_allocations').select('id, tutor_id').eq('student_id', student.data!.id).eq('status', 'active').limit(1).single();
  expect(allocation.error).toBeNull();

  const day1 = new Date(`${weekStart}T00:00:00Z`);
  const day2 = new Date(`${weekStart}T00:00:00Z`);
  day2.setUTCDate(day2.getUTCDate() + 1);

  for (const spec of [
    { date: isoDate(day1), start: '14:00', end: '15:30' }, // 90 min
    { date: isoDate(day2), start: '14:00', end: '14:45' }, // 45 min
  ]) {
    const created = await tutor.rpc('create_session', {
      p_tutor_student_allocation_id: allocation.data!.id,
      p_student_id: student.data!.id,
      p_date: spec.date,
      p_start_time: spec.start,
      p_end_time: spec.end,
      p_mode: 'online',
      p_location: 'Online room',
      p_notes: 'Packet 04 E2E payroll session',
      p_idempotency_key: `e2e-pay-${randomUUID()}`,
    });
    expect(created.error).toBeNull();
    const sessionId = created.data!.id;
    expect((await tutor.rpc('submit_session_report', {
      p_session_id: sessionId,
      p_attendance_status: 'present',
      p_topics_covered: 'Functions',
      p_learner_struggles: '',
      p_homework_assigned: 'Practice set',
      p_tutor_private_notes: '',
      p_student_summary: 'Completed lesson.',
    })).error).toBeNull();
    expect((await tutor.rpc('submit_session', { p_session_id: sessionId })).error).toBeNull();
    expect((await admin.rpc('approve_session', { p_session_id: sessionId })).error).toBeNull();
  }

  return { admin, tutorId: allocation.data!.tutor_id as string };
}

test('tutor management and payroll handles profiles, availability, custom rates, adjustments, payslips, duplicate guards, and Packet 01 sync', async ({ page }) => {
  await signInAdmin(page);

  // 1. Manage tutor profile, qualifications, availability, and custom allocation rate
  await page.getByRole('link', { name: 'Tutors', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/admin\/tutors\/?$/);
  const tutorRow = page.getByRole('row').filter({ hasText: 'Local Supabase Tutor' });
  await expect(tutorRow).toBeVisible();
  await tutorRow.getByRole('button', { name: 'Manage' }).click();

  await page.getByLabel('Qualification level').selectOption('QUALIFIED_TEACHER');
  await page.getByLabel('Default hourly rate (ZAR/h)').fill('320.00');
  await page.getByLabel('Qualification & review notes').fill('BEd Mathematics (Wits)');
  await page.getByRole('button', { name: 'Save tutor profile' }).click();
  await expect(page.getByText('Tutor profile and qualifications saved.')).toBeVisible();

  await page.getByRole('button', { name: 'Availability', exact: true }).click();
  await page.getByRole('button', { name: 'Add availability slot' }).click();
  await page.getByRole('button', { name: 'Save availability' }).click();
  await expect(page.getByText('Weekly availability updated.')).toBeVisible();

  // Set custom allocation hourly rate override (R400/h) for Local Supabase Learner
  await page.getByRole('button', { name: 'Allocations & rates', exact: true }).click();
  await page.getByLabel('Assign student').selectOption({ label: 'Local Supabase Learner' });
  await page.getByLabel('Custom rate (ZAR/h)').fill('400.00');
  await page.getByRole('button', { name: 'Save allocation' }).click();
  await expect(page.getByText('Student allocation saved.')).toBeVisible();
  const currentAllocation = page.getByRole('row', { name: /Local Supabase Learner/ })
    .filter({ has: page.getByRole('button', { name: 'Deactivate' }) });
  await expect(currentAllocation).toContainText(/400,00\/h \(custom\)/);

  // The payroll fixture books historical sessions, so date the active allocation
  // to cover them even when a previous test archived and restored the learner.
  const payrollAdmin = createClient(process.env.VITE_SUPABASE_URL!, process.env.VITE_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  expect((await payrollAdmin.auth.signInWithPassword({
    email: 'admin.supabase-e2e@projectodysseus.test', password,
  })).error).toBeNull();
  const existingPeriods = await payrollAdmin.from('pay_periods').select('period_start_date')
    .gte('period_start_date', isoDate(pastMonday(44)))
    .lte('period_start_date', isoDate(pastMonday(5)));
  expect(existingPeriods.error).toBeNull();
  const usedWeeks = new Set(existingPeriods.data?.map((period) => period.period_start_date));
  const weekStart = Array.from({ length: 40 }, (_, index) => isoDate(pastMonday(5 + index)))
    .find((week) => !usedWeeks.has(week));
  if (!weekStart) throw new Error('The disposable payroll fixture has no unused week.');
  await page.goto('/dashboard/admin/allocations');
  const editAllocation = page.getByRole('row')
    .filter({ hasText: 'Local Supabase Learner' })
    .filter({ hasText: 'Local Supabase Tutor' })
    .getByRole('button', { name: 'Edit', exact: true });
  await editAllocation.click();
  const allocationDialog = page.getByRole('dialog', { name: 'Edit allocation' });
  await allocationDialog.getByLabel('Start date').fill(weekStart);
  await allocationDialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Allocation updated.', { exact: true })).toBeVisible();

  // 2. Approve 90 min and 45 min sessions in the same week (2.25h at R400/h).
  const { admin, tutorId } = await seedPayrollWeekSessions(weekStart);

  // Restore unrestricted tutor availability so subsequent scheduling tests can book on any day.
  expect((await admin.rpc('admin_replace_tutor_availability', { p_tutor_id: tutorId, p_slots: [] })).error).toBeNull();

  // 3. Run payroll workflow: bonus (+100), deduction (-40), voided bonus (+50) -> net R960.00
  await page.getByTestId('admin-desktop-navigation').getByRole('link', { name: 'Payroll', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/admin\/payroll\/?$/);
  await page.getByLabel('Week start (Monday)').fill(weekStart);

  const adjForm = page.locator('aside');
  await adjForm.getByLabel('Tutor').selectOption({ label: 'Local Supabase Tutor' });
  await adjForm.getByLabel('Adjustment type').selectOption('BONUS');
  await adjForm.getByLabel('Amount (ZAR)').fill('100.00');
  await adjForm.getByLabel('Reason').fill('Exam prep bonus');
  await adjForm.getByRole('button', { name: 'Save adjustment' }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Exam prep bonus' })).toBeVisible();

  await adjForm.getByLabel('Adjustment type').selectOption('PENALTY');
  await adjForm.getByLabel('Amount (ZAR)').fill('40.00');
  await adjForm.getByLabel('Reason').fill('Late report deduction');
  await adjForm.getByRole('button', { name: 'Save adjustment' }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Late report deduction' })).toBeVisible();

  await adjForm.getByLabel('Adjustment type').selectOption('BONUS');
  await adjForm.getByLabel('Amount (ZAR)').fill('50.00');
  await adjForm.getByLabel('Reason').fill('Accidental bonus');
  await adjForm.getByRole('button', { name: 'Save adjustment' }).click();
  const voidTarget = page.getByRole('row').filter({ hasText: 'Accidental bonus' });
  await expect(voidTarget).toBeVisible();
  await voidTarget.getByRole('button', { name: 'Void' }).click();
  await expect(voidTarget).toContainText(/voided/i);

  // Refresh & approve/lock the week
  await page.getByRole('button', { name: 'Refresh payroll statements' }).click();
  const statementRow = page.getByRole('region', { name: 'Weekly payroll statements' }).getByRole('row').filter({ hasText: 'Local Supabase Tutor' });
  await expect(statementRow).toContainText('2.25 h');
  await expect(statementRow).toContainText('900,00');
  await expect(statementRow).toContainText('60,00');
  await expect(statementRow).toContainText('960,00');

  await page.getByRole('button', { name: 'Close & lock week' }).click();
  await expect(page.getByText('Period locked')).toBeVisible();

  // Download approved payslip PDF
  const [approvedPdf] = await Promise.all([
    page.waitForEvent('download'),
    statementRow.getByRole('button', { name: 'Payslip' }).click(),
  ]);
  expect(approvedPdf.suggestedFilename()).toMatch(/^PAYSLIP-INV-.*\.pdf$/);
  const approvedPath = await approvedPdf.path();
  expect(approvedPath).toBeTruthy();
  const approvedBytes = await readFile(approvedPath!);
  expect(approvedBytes.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  expect(approvedBytes.byteLength).toBeGreaterThan(1500);

  // Queue payout & verify duplicate payout guard via Packet 01 Edge Function
  await statementRow.getByRole('button', { name: 'Queue payout' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Add tutor payout' }).click();
  await expect(dialog).toBeHidden();
  await expect(statementRow).toContainText(/pending/i);

  const invoiceLookup = await admin.from('invoices').select('id').eq('period_start', weekStart).limit(1).single();
  expect(invoiceLookup.error).toBeNull();
  const dupPayout = await admin.functions.invoke('admin-finance', {
    body: { requestId: randomUUID(), action: 'create_payout', input: { id: invoiceLookup.data!.id } },
  });
  expect(dupPayout.error).toBeInstanceOf(FunctionsHttpError);
  expect(dupPayout.error?.context.status).toBe(409);

  // Settle payout directly from Payroll -> syncs with Packet 01 expenses & paid payslip
  await statementRow.getByRole('button', { name: 'Mark paid' }).click();
  await dialog.getByRole('button', { name: 'Mark payout paid' }).click();
  await expect(dialog).toBeHidden();
  await expect(statementRow).toContainText(/paid/i);

  const [paidPdf] = await Promise.all([
    page.waitForEvent('download'),
    statementRow.getByRole('button', { name: 'Payslip' }).click(),
  ]);
  expect(paidPdf.suggestedFilename()).toMatch(/-PAID\.pdf$/);

  // Verify non-admin student is blocked from downloading payslips (403/404)
  const student = createClient(process.env.VITE_SUPABASE_URL!, process.env.VITE_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  expect((await student.auth.signInWithPassword({ email: 'student.supabase-e2e@projectodysseus.test', password })).error).toBeNull();
  const denied = await student.functions.invoke('admin-payroll-payslip', {
    body: { invoiceId: invoiceLookup.data!.id },
  });
  expect(denied.error).toBeInstanceOf(FunctionsHttpError);
  expect([403, 404]).toContain(denied.error?.context.status);
});
