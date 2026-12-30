import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { expect as baseExpect, test, type Page } from '@playwright/test';
import { createClient, FunctionsHttpError } from '@supabase/supabase-js';

test.skip(process.env.E2E_SUPABASE_RUNTIME !== 'true', 'requires local Supabase fixtures and Edge runtime');
test.describe.configure({ timeout: 150_000 });
const expect = baseExpect.configure({ timeout: 25_000 });

const password = process.env.VITE_E2E_AUTH_PASSWORD ?? '';

function jhbDateOffset(daysOffset: number) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Johannesburg' }).format(new Date());
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + daysOffset);
  return date.toISOString().slice(0, 10);
}

async function signInAdmin(page: Page) {
  await page.goto('/dashboard/login');
  await page.getByLabel('Email').fill('admin.supabase-e2e@projectodysseus.test');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/admin\/?$/);
}

async function createCompletedApprovedSession(durationMinutes: number) {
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
  const allocation = await admin.from('tutor_student_allocations').select('id').eq('student_id', student.data!.id).eq('status', 'active').limit(1).single();
  expect(allocation.error).toBeNull();

  const existing = await admin.from('sessions').select('date').eq('student_id', student.data!.id);
  const usedDates = new Set((existing.data ?? []).map((row) => row.date));
  let dayOffset = -1;
  while (usedDates.has(jhbDateOffset(dayOffset))) dayOffset -= 1;
  const endHour = 10 + Math.floor(durationMinutes / 60);
  const endMin = durationMinutes % 60;
  const endTime = `${String(endHour).padStart(2, '0')}:${String(endMin).padStart(2, '0')}`;

  const created = await tutor.rpc('create_session', {
    p_tutor_student_allocation_id: allocation.data!.id,
    p_student_id: student.data!.id,
    p_date: jhbDateOffset(dayOffset),
    p_start_time: '10:00',
    p_end_time: endTime,
    p_mode: 'online',
    p_location: 'Online room',
    p_notes: 'Packet 02 E2E session',
    p_idempotency_key: `e2e-inv-${randomUUID()}`,
  });
  expect(created.error).toBeNull();
  const sessionId = created.data!.id;

  const reported = await tutor.rpc('submit_session_report', {
    p_session_id: sessionId,
    p_attendance_status: 'present',
    p_topics_covered: 'Algebraic expressions',
    p_learner_struggles: '',
    p_homework_assigned: 'Worksheet 2',
    p_tutor_private_notes: '',
    p_student_summary: 'Completed lesson.',
  });
  expect(reported.error).toBeNull();

  const submitted = await tutor.rpc('submit_session', { p_session_id: sessionId });
  expect(submitted.error).toBeNull();

  const approved = await admin.rpc('approve_session', { p_session_id: sessionId });
  expect(approved.error).toBeNull();

  return { sessionId, studentId: student.data!.id, admin };
}

test('admin invoicing generates session invoices, branded PDFs, receipts, duplicate guards, and Packet 01 reconciliation', async ({ page }) => {
  const sessionA = await createCompletedApprovedSession(60);
  const sessionB = await createCompletedApprovedSession(45);

  await signInAdmin(page);

  // Verify the sidebar scroll fix works cleanly with wheel events on a shorter desktop viewport.
  await page.setViewportSize({ width: 1366, height: 640 });
  const nav = page.getByTestId('admin-desktop-navigation');
  await expect(nav).toHaveAttribute('data-lenis-prevent', 'true');
  const box = await nav.boundingBox();
  expect(box).toBeTruthy();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.wheel(0, 240);
  await expect.poll(() => nav.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await page.setViewportSize({ width: 1440, height: 960 });

  await page.getByRole('link', { name: 'Invoices', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/admin\/invoices\/?$/);
  await expect(page.getByRole('heading', { name: 'Student invoices', exact: true })).toBeVisible();

  // Configure issuer company and banking details
  await page.getByRole('button', { name: 'Issuer details', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Registered company or trading name').fill('Project Odysseus (Pty) Ltd');
  await dialog.getByLabel('Business address').fill('12 Academy Avenue, Cape Town');
  await dialog.getByLabel('Billing email').fill('billing@projectodysseus.test');
  await dialog.getByLabel('Registration or tax number (optional)').fill('2026/654321/07');
  await dialog.getByLabel('Bank name').fill('First National Bank');
  await dialog.getByLabel('Account holder').fill('Project Odysseus');
  await dialog.getByLabel('Account number').fill('62001234567');
  await dialog.getByLabel('Branch code').fill('250655');
  await dialog.getByRole('button', { name: 'Save details' }).click();
  await expect(dialog).toBeHidden();

  // Create draft invoice from completed session (custom hourly rate) + manual item + discount
  await page.getByRole('button', { name: 'New invoice' }).click();
  await dialog.getByLabel('Find student').fill('Local Supabase Learner');
  await dialog.getByLabel('Student', { exact: true }).selectOption({ label: 'Local Supabase Learner' });
  const sessionCheckbox = dialog.locator(`#session-check-${sessionA.sessionId}`);
  await expect(sessionCheckbox).toBeVisible();
  await sessionCheckbox.check();
  await dialog.locator(`#session-rate-${sessionA.sessionId}`).fill('420.00');

  const workbookName = `Exam workbook ${randomUUID().slice(0, 6)}`;
  await dialog.getByRole('button', { name: 'Add manual item' }).click();
  await dialog.getByLabel('Item 1 description').fill(workbookName);
  await dialog.getByLabel('Qty').fill('2');
  await dialog.getByLabel('Unit (ZAR)').fill('50.00');
  await dialog.getByLabel('Discount (ZAR)').fill('20.00');
  await dialog.getByRole('button', { name: 'Save draft' }).click();

  // Detail dialog opens for the saved draft
  await expect(dialog.getByRole('heading', { name: 'Draft invoice' })).toBeVisible();
  await expect(dialog).toContainText('500,00');
  await expect(dialog).toContainText('Draft saved');

  // Duplicate billing guard: claiming sessionA on another draft is rejected with 409
  const duplicateAttempt = await sessionA.admin.functions.invoke('admin-invoicing', {
    body: {
      requestId: randomUUID(),
      action: 'save',
      input: {
        student_id: sessionA.studentId,
        due_on: jhbDateOffset(14),
        discount: 0,
        lines: [{ session_id: sessionA.sessionId, unit_price: 350 }],
      },
    },
  });
  expect(duplicateAttempt.error).toBeInstanceOf(FunctionsHttpError);
  expect(duplicateAttempt.error?.context.status).toBe(409);
  expect(await duplicateAttempt.error?.context.json()).toMatchObject({ error: 'invoice_session_already_billed' });

  // Issue the invoice -> generates unique ODO-YYYY-NNNNNN number & posts to Packet 01
  await dialog.getByRole('button', { name: 'Issue invoice' }).click();
  const invoiceHeading = dialog.locator('#invoice-detail-title');
  await expect(invoiceHeading).toHaveText(/^ODO-\d{4}-\d{6,}$/);
  const invoiceNumber = (await invoiceHeading.textContent())!.trim();
  await expect(dialog).toContainText('First National Bank');
  await expect(dialog).toContainText('62001234567');
  await expect(dialog).toContainText('Invoice issued');

  // Download branded invoice PDF and verify valid PDF bytes
  const [invoicePdf] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: 'Download invoice PDF' }).click(),
  ]);
  expect(invoicePdf.suggestedFilename()).toBe(`${invoiceNumber}.pdf`);
  const invoicePdfPath = await invoicePdf.path();
  expect(invoicePdfPath).toBeTruthy();
  const invoicePdfBytes = await readFile(invoicePdfPath!);
  expect(invoicePdfBytes.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  expect(invoicePdfBytes.byteLength).toBeGreaterThan(2000);

  // Record partial payment -> partially paid -> download receipt PDF
  await dialog.getByRole('button', { name: 'Record payment' }).click();
  const paymentDialog = page.getByRole('dialog', { name: 'Record payment' });
  await paymentDialog.getByLabel('Amount (ZAR)').fill('200.00');
  await paymentDialog.getByRole('button', { name: 'Record payment' }).click();
  await expect(paymentDialog).toBeHidden();
  await expect(dialog).toContainText(/partially paid/i);
  await expect(dialog).toContainText('300,00');

  const [receiptPdf] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: 'Receipt PDF' }).first().click(),
  ]);
  expect(receiptPdf.suggestedFilename()).toMatch(/^RCPT-[A-F0-9]+\.pdf$/);
  const receiptPath = await receiptPdf.path();
  expect(receiptPath).toBeTruthy();
  const receiptBytes = await readFile(receiptPath!);
  expect(receiptBytes.subarray(0, 5).toString('ascii')).toBe('%PDF-');

  // Record remaining payment -> paid
  await dialog.getByRole('button', { name: 'Record payment' }).click();
  await expect(paymentDialog.getByLabel('Amount (ZAR)')).toHaveValue('300.00');
  await paymentDialog.getByRole('button', { name: 'Record payment' }).click();
  await expect(paymentDialog).toBeHidden();
  await expect(dialog).toContainText(/paid/i);

  // Verify Packet 01 reconciliation link opens the bill's payment history with both receipts
  await dialog.getByRole('link', { name: 'View in finance' }).click();
  await expect(page.getByRole('heading', { name: 'Bill payment history' })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: invoiceNumber })).toHaveCount(2);

  // Create, issue, and void a second invoice -> verify voided PDF & session release
  await page.goto('/dashboard/admin/invoices');
  await page.getByRole('button', { name: 'New invoice' }).click();
  await dialog.getByLabel('Find student').fill('Local Supabase Learner');
  await dialog.getByLabel('Student', { exact: true }).selectOption({ label: 'Local Supabase Learner' });
  await dialog.locator(`#session-check-${sessionB.sessionId}`).check();
  await dialog.locator(`#session-rate-${sessionB.sessionId}`).fill('400.00');
  await dialog.getByRole('button', { name: 'Save draft' }).click();
  await expect(dialog.getByRole('heading', { name: 'Draft invoice' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Issue invoice' }).click();
  await expect(invoiceHeading).toHaveText(/^ODO-\d{4}-\d{6,}$/);
  const secondNumber = (await invoiceHeading.textContent())!.trim();
  expect(secondNumber).not.toBe(invoiceNumber);

  await dialog.getByRole('button', { name: 'Void invoice' }).click();
  await dialog.getByRole('button', { name: 'Confirm void' }).click();
  await expect(dialog).toContainText(/voided/i);

  const [voidedPdf] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: 'Download voided PDF' }).click(),
  ]);
  expect(voidedPdf.suggestedFilename()).toBe(`${secondNumber}-VOIDED.pdf`);

  // Verify sessionB was released when the invoice was voided
  const released = await sessionB.admin.from('invoice_billable_sessions').select('reserved_by').eq('id', sessionB.sessionId).single();
  expect(released.error).toBeNull();
  expect(released.data?.reserved_by).toBeNull();

  // Verify non-admin callers are blocked with 403
  const student = createClient(process.env.VITE_SUPABASE_URL!, process.env.VITE_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  expect((await student.auth.signInWithPassword({ email: 'student.supabase-e2e@projectodysseus.test', password })).error).toBeNull();
  const denied = await student.functions.invoke('admin-invoicing', {
    body: { requestId: randomUUID(), action: 'settings', input: {} },
  });
  expect(denied.error).toBeInstanceOf(FunctionsHttpError);
  expect(denied.error?.context.status).toBe(403);
});
