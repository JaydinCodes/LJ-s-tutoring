import { randomUUID } from 'node:crypto';
import { expect as baseExpect, test, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

test.skip(process.env.E2E_SUPABASE_RUNTIME !== 'true', 'requires local Supabase fixtures');
test.describe.configure({ timeout: 150_000 });
const expect = baseExpect.configure({ timeout: 25_000 });

const password = process.env.VITE_E2E_AUTH_PASSWORD ?? '';

async function signInAdmin(page: Page) {
  await page.goto('/dashboard/login');
  await page.getByLabel('Email').fill('admin.supabase-e2e@projectodysseus.test');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/admin\/?$/);
}

async function seedSecondLearnerAndHistory() {
  const url = process.env.VITE_SUPABASE_URL!;
  const key = process.env.VITE_SUPABASE_ANON_KEY!;
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const sign = await admin.auth.signInWithPassword({ email: 'admin.supabase-e2e@projectodysseus.test', password });
  expect(sign.error).toBeNull();

  // Check if there are already at least 2 students; locate Local Supabase Learner.
  const studentsRes = await admin.from('student_directory_summary').select('student_id, full_name, email').order('full_name');
  expect(studentsRes.error).toBeNull();
  const primaryLearner = studentsRes.data?.find((s) => s.full_name === 'Local Supabase Learner') ?? studentsRes.data?.[0];
  expect(primaryLearner).toBeTruthy();

  // Record a finance charge for primary learner so Financial history tab displays live Packet 01 data
  const billingDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Johannesburg' }).format(new Date());
  const chargeRes = await admin.rpc('apply_finance_action', {
    p_request_id: randomUUID(),
    p_action: 'create_charge',
    p_input: {
      account_id: primaryLearner!.student_id,
      label: 'Packet 05 E2E Tuition',
      amount: '440.00',
      date: billingDate,
      due_date: billingDate,
    },
  });
  expect(chargeRes.error).toBeNull();

  return {
    admin,
    primaryLearner: primaryLearner!,
    secondLearner: studentsRes.data?.find((s) => s.student_id !== primaryLearner!.student_id) ?? null,
  };
}

test('student and guardian management CRUD, households, duplicate guards, archival, history, and invoicing rate integration', async ({ page }) => {
  const { primaryLearner, secondLearner } = await seedSecondLearnerAndHistory();
  await signInAdmin(page);

  // 1. Open Students & Guardians directory
  await page.goto('/dashboard/admin/students');
  await expect(page.getByRole('heading', { name: 'Student & guardian directory' })).toBeVisible();

  // 2. Search & select primary learner
  const searchInput = page.getByLabel('Search students');
  await searchInput.fill(primaryLearner.full_name);
  await expect(page.getByRole('cell', { name: new RegExp(primaryLearner.full_name) }).first()).toBeVisible();

  // 3. Edit student profile: grade, school, subjects, individual hourly rate (440), payment arrangement (monthly)
  const workspace = page.getByRole('region', { name: `Student workspace for ${primaryLearner.full_name}` });
  await expect(workspace).toBeVisible();

  await workspace.getByLabel('School').fill('Rosebank Academy');
  await workspace.getByLabel('Individual tutoring rate (ZAR/h)').fill('440');
  await workspace.getByRole('combobox', { name: /Payment arrangement/ }).selectOption('monthly');
  await workspace.getByLabel('Payment arrangement notes').fill('Debit order on 1st');
  await workspace.getByLabel('Enrolment notes').fill('Focus on trigonometry and functions');
  await workspace.getByRole('button', { name: 'Mathematics', exact: true }).click();
  await workspace.getByRole('button', { name: 'Save student profile' }).click();
  await expect(page.getByRole('status')).toContainText(`Saved student profile for ${primaryLearner.full_name}`);
  await expect(page.locator('table').first()).toContainText(/R\s*440[.,]00\/h/);
  await expect(page.locator('table').first()).toContainText('Monthly');

  // 4. Create a guardian / household and link learner(s)
  const uniqueSuffix = randomUUID().slice(0, 6);
  const guardianEmail = `household.${uniqueSuffix}@example.test`;
  const guardianName = `Kgomotso Dlamini ${uniqueSuffix}`;
  const householdName = `Dlamini Household ${uniqueSuffix}`;

  await page.getByRole('button', { name: 'Add guardian' }).click();
  const guardianForm = page.getByRole('region', { name: 'Add guardian or household' });
  await guardianForm.getByLabel('Guardian full name', { exact: true }).fill(guardianName);
  await guardianForm.getByLabel('Household name', { exact: true }).fill(householdName);
  await guardianForm.getByLabel('Email address', { exact: true }).fill(guardianEmail.toUpperCase());
  await guardianForm.getByLabel('Phone', { exact: true }).fill('082 444 9900');
  await guardianForm.getByLabel('Billing address', { exact: true }).fill('44 Oxford Rd, Rosebank');
  await guardianForm.getByLabel(new RegExp(primaryLearner.full_name)).check();
  if (secondLearner) {
    await guardianForm.getByLabel(new RegExp(secondLearner.full_name)).check();
  }
  await guardianForm.getByRole('button', { name: 'Save guardian' }).click();
  await expect(page.getByRole('status')).toContainText(`Added guardian ${guardianName}`);

  // 5. Duplicate guardian email prevention (case-insensitive)
  await page.getByRole('button', { name: 'Add guardian' }).click();
  const dupForm = page.getByRole('region', { name: 'Add guardian or household' });
  await dupForm.getByLabel('Guardian full name', { exact: true }).fill('Duplicate Guardian');
  await dupForm.getByLabel('Email address', { exact: true }).fill(guardianEmail);
  await expect(dupForm).toContainText('Duplicate guardian email');
  await dupForm.getByRole('button', { name: 'Save guardian' }).click();
  await expect(page.getByRole('alert')).toContainText('already exists');
  await dupForm.getByRole('button', { name: 'Cancel' }).click();

  // 6. Verify Linked guardians & billing recipient tab inside student workspace
  await workspace.getByRole('tab', { name: /Guardians & billing/ }).click();
  await expect(workspace).toContainText(guardianName);
  await expect(workspace).toContainText(householdName);
  await expect(workspace).toContainText('Billing recipient');
  await expect(workspace).toContainText('Can receive reports');

  // 7. Verify Financial history tab shows Packet 01 charge
  await workspace.getByRole('tab', { name: 'Financial history' }).click();
  await expect(workspace).toContainText('Packet 05 E2E Tuition');
  await expect(workspace).toContainText(/R\s*440[.,]00/);

  // 8. Verify Attendance & academics tab renders cleanly
  await workspace.getByRole('tab', { name: 'Attendance & academics' }).click();
  await expect(workspace).toContainText('Attendance & tutoring sessions');
  await expect(workspace).toContainText('Academic submissions');

  // 9. Verify Guardians & households view shows household, supports edit & archive/restore
  await page.getByRole('tab', { name: /Guardians & households/ }).click();
  await page.getByLabel('Search guardians and households').fill(householdName);
  const guardianCard = page.locator('article').filter({ hasText: guardianName });
  await expect(guardianCard).toBeVisible();
  await expect(guardianCard).toContainText(primaryLearner.full_name);
  await guardianCard.getByRole('button', { name: 'Archive' }).click();
  await expect(page.getByRole('status')).toContainText(`Archived guardian ${guardianName}`);
  await page.getByLabel('Show archived guardians').check();
  await expect(guardianCard).toContainText(/archived/i);
  await guardianCard.getByRole('button', { name: 'Restore' }).click();
  await expect(page.getByRole('status')).toContainText(`Restored guardian ${guardianName}`);

  // 10. Archive & restore student profile
  await page.getByRole('tab', { name: /^Learners/ }).click();
  await searchInput.fill(primaryLearner.full_name);
  await workspace.getByRole('button', { name: 'Archive student' }).click();
  await expect(page.getByRole('status')).toContainText(`Archived ${primaryLearner.full_name}`);
  await page.getByLabel('Show archived').check();
  await expect(workspace.getByRole('button', { name: 'Restore student' })).toBeVisible();
  await workspace.getByRole('button', { name: 'Restore student' }).click();
  await expect(page.getByRole('status')).toContainText(`Restored ${primaryLearner.full_name}`);

  // 11. Verify Packet 02 Invoice Editor automatically pre-fills student's individual hourly rate (R440.00/h)
  await page.goto('/dashboard/admin/invoices');
  await page.getByRole('button', { name: 'New invoice' }).click();
  const dialog = page.getByRole('dialog', { name: 'New student invoice' });
  await dialog.getByRole('combobox', { name: /^Student/ }).selectOption({ label: primaryLearner.full_name });
  await expect(dialog).toContainText(/Student individual rate applied: R\s*440[.,]00\/h · Monthly/);
  await expect(dialog.getByLabel('Default hourly rate (ZAR/h)')).toHaveValue('440.00');
});
