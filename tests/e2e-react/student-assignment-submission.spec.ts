import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../../supabase/types/public.generated';

const url = process.env.VITE_SUPABASE_URL;
const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
const serviceKey = process.env.E2E_ASSIGNMENT_SERVICE_KEY;
const studentId = randomUUID();
const assignmentId = randomUUID();
const profileId = randomUUID();

function client(key: string) {
  if (!url || !['127.0.0.1', 'localhost', '::1'].includes(new URL(url).hostname)) {
    throw new Error('Student submission tests require local Supabase.');
  }
  return createClient<Database>(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
test.skip(!url || !anonKey || !serviceKey, 'Requires local Supabase Storage fixture');
test.describe.configure({ timeout: 240_000 });

test('student previews and submits multiple files, then replaces the current version', async ({ page }) => {
  const service = client(serviceKey!);
  const learner = client(anonKey!);
  const email = `submission-${studentId}@example.test`;
  const ephemeralCredential = ['E2E', randomUUID()].join('!aA');
  const paperPath = `${assignmentId}/staging/${randomUUID()}/attachment-question-paper.pdf`;
  let userId: string | undefined;
  let organizationId: string | undefined;

  try {
    const org = await service.from('organizations').insert({ name: `Submission fixture ${studentId}`, type: 'direct' }).select('id').single();
    expect(org.error).toBeNull();
    organizationId = org.data!.id;
    const account = await service.auth.admin.createUser({ email, password: ephemeralCredential, email_confirm: true });
    expect(account.error).toBeNull();
    userId = account.data.user!.id;
    expect((await service.from('profiles').insert({ id: profileId, auth_user_id: userId, email, full_name: 'Submission Learner', role: 'student' })).error).toBeNull();
    expect((await service.from('students').insert({ id: studentId, profile_id: profileId, grade: 'Grade 10', status: 'active', organization_id: organizationId })).error).toBeNull();
    expect((await service.from('assignments').insert({
      id: assignmentId, organization_id: organizationId, title: 'Show your working', description: 'Submit the two pages of working.',
      grade: 'Grade 10', status: 'published', due_date: new Date(Date.now() + 3600_000).toISOString(),
      attachment_url: paperPath,
      allow_resubmissions: true,
    })).error).toBeNull();
    expect((await service.storage.from('assignment-files').upload(paperPath, Buffer.from('%PDF-1.4\n% synthetic question paper\n%%EOF'),
      { contentType: 'application/pdf' })).error).toBeNull();
    expect((await learner.auth.signInWithPassword({ email, password: ephemeralCredential })).error).toBeNull();
    // Keep the browser path against real Supabase while skipping the external AI worker.
    await page.route('**/functions/v1/grade-submission', (route) => route.fulfill({ json: { ok: true } }));
    await page.goto('/dashboard/login');
    await page.getByLabel('Email', { exact: true }).fill(email, { timeout: 90_000 });
    await page.getByLabel('Password', { exact: true }).fill(ephemeralCredential);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard\/student\/?$/, { timeout: 90_000 });
    await page.goto(`/dashboard/student/assignments/${assignmentId}`);
    await expect(page.getByRole('button', { name: 'Add files' })).toBeVisible({ timeout: 60_000 });
    const paper = await page.getByRole('link', { name: 'Download question paper' }).getAttribute('href');
    expect(paper).toContain('download=');
    const paperResponse = await page.request.get(paper!);
    expect(paperResponse.ok()).toBe(true);
    expect(paperResponse.headers()['content-disposition']).toMatch(/^attachment/i);
    const input = page.getByLabel('Choose submission files');
    await input.setInputFiles({ name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('Invalid file') });
    await expect(page.getByText(/Choose a PDF, JPG, PNG or WebP/)).toBeVisible({ timeout: 15_000 });
    await input.setInputFiles([
      { name: 'working.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a5sAAAAASUVORK5CYII=', 'base64') },
      { name: 'second-page.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% synthetic page\n%%EOF') },
    ]);
    await expect(page.getByRole('img', { name: 'Preview of working.png' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Open preview' })).toHaveCount(2);
    await page.getByRole('textbox', { name: /Typed answer/ }).fill('My working is attached.');
    await page.getByRole('button', { name: 'Upload submission' }).click();
    await expect(page.getByText('Submission saved.', { exact: true })).toBeVisible({ timeout: 35_000 });

    const first = await learner.rpc('get_student_assignment_submissions');
    expect(first.error).toBeNull();
    const original = first.data!.find((row) => row.assignment_id === assignmentId)!;
    const extraPath = (original.additional_files as Array<{ storage_key: string }>)[0].storage_key;
    expect(original).toMatchObject({ original_filename: 'working.png', text_answer: 'My working is attached.', version_number: 1, is_late: false });
    expect(original.submitted_at).toBeTruthy();
    expect((await learner.storage.from('assignment-submissions').download(extraPath)).error).toBeNull();
    expect((await client(anonKey!).storage.from('assignment-submissions').createSignedUrl(extraPath, 60)).error).not.toBeNull();

    await page.reload();
    await expect(page.getByRole('link', { name: 'second-page.pdf' }).first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('button', { name: 'Update submission' })).toBeDisabled();
    await page.getByRole('textbox', { name: /Typed answer/ }).fill('Correction with a written answer only.');
    await page.getByRole('checkbox', { name: /update my existing submission/ }).check();
    await page.getByRole('button', { name: 'Update submission' }).click();
    await expect(page.getByText('Resubmission saved.', { exact: true })).toBeVisible({ timeout: 35_000 });
    const history = await learner.rpc('get_student_assignment_submissions');
    expect(history.error).toBeNull();
    expect(history.data!.filter((row) => row.assignment_id === assignmentId)).toMatchObject([
      { version_number: 2, is_latest: true, text_answer: 'Correction with a written answer only.', additional_files: [] },
      { version_number: 1, is_latest: false },
    ]);
  } finally {
    await service.storage.from('assignment-files').remove([paperPath]);
    const stored = await service.from('assignment_submissions').select('storage_key,additional_files').eq('assignment_id', assignmentId);
    const paths = (stored.data ?? []).flatMap((row) => [
      ...(row.storage_key ? [row.storage_key] : []),
      ...((row.additional_files ?? []) as Array<{ storage_key: string }>).map((part) => part.storage_key),
    ]);
    if (paths.length) await service.storage.from('assignment-submissions').remove(paths);
    await service.from('assignment_submissions').delete().eq('assignment_id', assignmentId);
    await service.from('assignments').delete().eq('id', assignmentId);
    await service.from('students').delete().eq('id', studentId);
    await service.from('profiles').delete().eq('id', profileId);
    if (userId) await service.auth.admin.deleteUser(userId);
    if (organizationId) await service.from('organizations').delete().eq('id', organizationId);
  }
});
