import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { expect as baseExpect, test, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

test.skip(process.env.E2E_SUPABASE_RUNTIME !== 'true', 'requires local Supabase fixtures and Edge runtime');
test.describe.configure({ timeout: 150_000 });
const expect = baseExpect.configure({ timeout: 25_000 });

const password = process.env.VITE_E2E_AUTH_PASSWORD ?? '';

async function signIn(page: Page, email: string, expectedUrl: RegExp) {
  await page.goto('/dashboard/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(expectedUrl);
}

async function seedAcademicEvidence() {
  const url = process.env.VITE_SUPABASE_URL!;
  const key = process.env.VITE_SUPABASE_ANON_KEY!;
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const tutor = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const [adminAuth, tutorAuth] = await Promise.all([
    admin.auth.signInWithPassword({ email: 'admin.supabase-e2e@projectodysseus.test', password }),
    tutor.auth.signInWithPassword({ email: 'tutor.supabase-e2e@projectodysseus.test', password }),
  ]);
  expect(adminAuth.error).toBeNull();
  expect(tutorAuth.error).toBeNull();

  const studentRes = await admin
    .from('student_directory_summary')
    .select('student_id, full_name')
    .eq('full_name', 'Local Supabase Learner')
    .single();
  expect(studentRes.error).toBeNull();
  const studentId = studentRes.data!.student_id;

  // Record a diagnostic below 65% so a learning gap is automatically surfaced
  const baseRes = await admin.rpc('record_baseline_assessment', {
    p_student_id: studentId,
    p_subject: 'Mathematics',
    p_score: 48,
    p_total: 100,
    p_grade: 'Grade 12',
    p_level_band: 'Trigonometry Diagnostic',
  });
  expect(baseRes.error).toBeNull();

  // Seed one approved tutoring session with tutor feedback & homework assigned
  const allocRes = await admin
    .from('tutor_student_allocations')
    .select('id')
    .eq('student_id', studentId)
    .eq('status', 'active')
    .limit(1)
    .single();
  expect(allocRes.error).toBeNull();

  const sessionDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Johannesburg' }).format(
    new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
  );
  const created = await tutor.rpc('create_session', {
    p_tutor_student_allocation_id: allocRes.data!.id,
    p_student_id: studentId,
    p_date: sessionDate,
    p_start_time: '15:00',
    p_end_time: '16:00',
    p_mode: 'online',
    p_location: 'Online room',
    p_notes: 'Packet 07 E2E academic session',
    p_idempotency_key: `e2e-acad-${randomUUID()}`,
  });
  if (created.error) {
    expect(created.error.message).toBe('overlapping_session');
  } else {
    const sessionId = created.data!.id;
    expect((await tutor.rpc('submit_session_report', {
      p_session_id: sessionId,
      p_attendance_status: 'present',
      p_topics_covered: 'Trigonometric identities & compound angles',
      p_learner_struggles: 'Double-angle substitutions',
      p_homework_assigned: 'Complete Trig Practice Set B (Q1-Q6)',
      p_tutor_private_notes: 'Private tutor note should never leak',
      p_student_summary: 'Solid step forward on identities; practise Q1-Q6 before next session.',
    })).error).toBeNull();
    expect((await tutor.rpc('submit_session', { p_session_id: sessionId })).error).toBeNull();
    expect((await admin.rpc('approve_session', { p_session_id: sessionId })).error).toBeNull();
  }

  return { studentId, studentName: studentRes.data!.full_name };
}

test('academic management tracks analytics, gaps, objectives, tutor feedback, branded PDF reports, guardian access, and Packet 03 delivery', async ({ page, browser }) => {
  const { studentName } = await seedAcademicEvidence();

  // 1. Admin opens Progress Reports / Academic Management Hub
  await signIn(page, 'admin.supabase-e2e@projectodysseus.test', /\/dashboard\/admin\/?$/);
  await page.goto('/dashboard/admin/reports');
  await page.getByLabel('Learner search').fill(studentName);
  const workspace = page.getByRole('region', { name: `Academic progress workspace for ${studentName}` });
  await expect(workspace).toBeVisible();

  // 2. Verify subject analytics and automatic learning gap detection
  await expect(workspace).toContainText('Mathematics');
  await expect(workspace).toContainText('Trigonometry Diagnostic');
  await expect(workspace).toContainText('High priority');

  // 3. Create & complete an individual learning objective, plus record a higher follow-up assessment
  await workspace.getByRole('tab', { name: /Objectives & assessments/ }).click();
  const goalTitle = `Reach 75% in Trig ${randomUUID().slice(0, 4)}`;
  await workspace.getByLabel('Objective title', { exact: true }).fill(goalTitle);
  await workspace.getByLabel('Current value', { exact: true }).fill('48');
  await workspace.getByLabel('Target value', { exact: true }).fill('75');
  await workspace.getByRole('button', { name: 'Save objective' }).click();
  await expect(workspace.getByRole('status')).toContainText(`Added learning objective for ${studentName}`);
  await expect(workspace).toContainText(goalTitle);

  await workspace.getByRole('button', { name: 'Mark completed' }).first().click();
  await expect(workspace.getByRole('status')).toContainText('Marked');

  // Record a higher score (80/100) to confirm improving trend
  await workspace.getByLabel('Score', { exact: true }).fill('80');
  await workspace.getByLabel('Total marks', { exact: true }).fill('100');
  await workspace.getByRole('button', { name: 'Record assessment' }).click();
  await expect(workspace.getByRole('status')).toContainText(`Recorded Mathematics assessment for ${studentName}`);

  // 4. Verify Tutor feedback & lesson history tab
  await workspace.getByRole('tab', { name: /Tutor feedback/ }).click();
  await expect(workspace).toContainText('Trigonometric identities & compound angles');
  await expect(workspace).toContainText('Complete Trig Practice Set B (Q1-Q6)');
  await expect(workspace).not.toContainText('Private tutor note should never leak');

  // 5. Generate branded PDF progress report, download PDF, and queue Packet 03 delivery
  await workspace.getByRole('tab', { name: /PDF reports & delivery/ }).click();
  const periodLabel = `Term 2 Review ${randomUUID().slice(0, 4)}`;
  await workspace.getByLabel('Report period label', { exact: true }).fill(periodLabel);
  await workspace.getByLabel('Executive summary comment', { exact: true }).fill('Strong upward trajectory in Mathematics from 48% to 80%.');
  await workspace.getByLabel('Recommended next steps', { exact: true }).fill('Keep completing weekly trigonometry sets.');
  await workspace.getByRole('button', { name: 'Generate progress report' }).click();
  await expect(workspace.getByRole('status')).toContainText('Generated branded progress report RPT-');

  const reportCard = workspace.locator('article').filter({ hasText: periodLabel }).first();
  await expect(reportCard).toBeVisible();

  // Download branded PDF from progress-report-pdf Edge Function and confirm valid PDF bytes
  const [adminDownload] = await Promise.all([
    page.waitForEvent('download'),
    reportCard.getByRole('button', { name: 'Download PDF' }).click(),
  ]);
  const adminPdfPath = await adminDownload.path();
  expect(adminPdfPath).toBeTruthy();
  const adminPdfBytes = await readFile(adminPdfPath!);
  expect(adminPdfBytes.subarray(0, 5).toString('utf8')).toBe('%PDF-');
  expect(adminPdfBytes.length).toBeGreaterThan(1500);

  // Deliver via Packet 03 Client Communications (Email with PDF attachment)
  await reportCard.getByRole('button', { name: 'Send Email (PDF)' }).click();
  await expect(workspace.getByRole('status')).toContainText('via Client Communications');
  await expect(reportCard).toContainText('Packet 03 deliveries:');
  await expect(reportCard).toContainText(/queued|blocked|sent|delivered/i);

  // 6. Authorised guardian signs in (isolated context), sees published report, and downloads branded PDF
  const guardianContext = await browser.newContext({ acceptDownloads: true });
  try {
    const guardianPage = await guardianContext.newPage();
    await signIn(guardianPage, 'parent.supabase-e2e@projectodysseus.test', /\/dashboard\/parent\/reports\/?$/);
    const guardianCard = guardianPage.locator('article').filter({ hasText: periodLabel }).first();
    await expect(guardianCard).toBeVisible();
    await expect(guardianCard).toContainText('Strong upward trajectory in Mathematics from 48% to 80%.');
    await expect(guardianPage.locator('body')).not.toContainText('Private tutor note should never leak');
    const [guardianDownload] = await Promise.all([
      guardianPage.waitForEvent('download'),
      guardianCard.getByRole('button', { name: 'Download PDF' }).click(),
    ]);
    const guardianPdfPath = await guardianDownload.path();
    expect(guardianPdfPath).toBeTruthy();
    const guardianPdfBytes = await readFile(guardianPdfPath!);
    expect(guardianPdfBytes.subarray(0, 5).toString('utf8')).toBe('%PDF-');
    expect(guardianPdfBytes.length).toBeGreaterThan(1500);
  } finally {
    await guardianContext.close();
  }
});
