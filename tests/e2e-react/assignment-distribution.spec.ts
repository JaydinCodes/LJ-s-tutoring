import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../../supabase/types/public.generated';

const url = process.env.VITE_SUPABASE_URL;
const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
const serviceKey = process.env.E2E_ASSIGNMENT_SERVICE_KEY;

test.skip(!url || !anonKey || !serviceKey, 'Requires the dedicated local Supabase storage fixture');
test.describe.configure({ timeout: 240_000 });

function client(key: string) {
  if (!url || !['127.0.0.1', 'localhost', '::1'].includes(new URL(url).hostname)) {
    throw new Error('Assignment distribution test only supports local Supabase.');
  }
  return createClient<Database>(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

test('staff can save and publish a paper while memorandum downloads stay private', async ({ page }) => {
  const service = client(serviceKey!);
  const token = randomUUID().slice(0, 8);
  const title = `Assignment distribution ${token}`;
  const subject = `Mathematics ${token}`;
  const ephemeralCredential = ['E2E', randomUUID()].join('!aA');
  let organizationId: string | undefined;
  let subjectId: string | undefined;
  const fixtures: Array<{ authId: string; profileId: string; studentId?: string }> = [];

  async function createActor(name: string, role: 'student' | 'admin') {
    const email = `distribution-${token}-${fixtures.length}@example.test`;
    const account = await service.auth.admin.createUser({ email, password: ephemeralCredential, email_confirm: true });
    expect(account.error).toBeNull();
    const authId = account.data.user!.id;
    const profileId = randomUUID();
    const fixture = { authId, profileId, studentId: role === 'student' ? randomUUID() : undefined };
    fixtures.push(fixture);
    const profile = await service.from('profiles').insert({ id: profileId, auth_user_id: authId, role, email, full_name: name });
    expect(profile.error).toBeNull();
    if (fixture.studentId) {
      const student = await service.from('students').insert({ id: fixture.studentId, profile_id: profileId, grade: 'Grade 10', status: 'active', organization_id: organizationId! });
      expect(student.error).toBeNull();
    }
    const signedIn = client(anonKey!);
    expect((await signedIn.auth.signInWithPassword({ email, password: ephemeralCredential })).error).toBeNull();
    return { email, signedIn, name };
  }

  try {
    const organization = await service.from('organizations').insert({ name: `Distribution ${token}`, type: 'direct' }).select('id').single();
    expect(organization.error).toBeNull();
    organizationId = organization.data!.id;
    const subjectRow = await service.from('subjects').insert({ name: subject, grade: 'Grade 10', curriculum: 'CAPS' }).select('id').single();
    expect(subjectRow.error).toBeNull();
    subjectId = subjectRow.data!.id;
    const admin = await createActor('Distribution Admin', 'admin');
    const first = await createActor(`Learner First ${token}`, 'student');
    const second = await createActor(`Learner Second ${token}`, 'student');
    const unselected = await createActor(`Learner Other ${token}`, 'student');

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/dashboard/login');
    await page.getByLabel('Email', { exact: true }).fill(admin.email);
    await page.getByLabel('Password', { exact: true }).fill(ephemeralCredential);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard\/admin\/?$/, { timeout: 90_000 });
    await page.goto('/dashboard/admin/assignments');
    await page.getByRole('button', { name: 'Create assignment' }).click({ timeout: 90_000 });
    const create = page.getByRole('dialog', { name: 'Create assignment' });
    const organisationField = create.getByRole('combobox', { name: 'Organisation', exact: true });
    if (await organisationField.isVisible()) {
      await organisationField.selectOption(organizationId, { timeout: 15_000 });
      await expect(organisationField).toHaveValue(organizationId);
    }
    await create.getByLabel('Title', { exact: true }).fill(title);
    await create.getByLabel('Subject', { exact: true }).fill(subject);
    await create.getByRole('combobox', { name: 'Grade', exact: true }).selectOption('Grade 10', { timeout: 15_000 });
    const deadline = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 16);
    await create.getByLabel('Deadline').fill(deadline);
    await create.getByLabel('Total marks').fill('40');
    await create.getByLabel('Instructions').fill('Show your working for each question.');
    await create.getByLabel('Question paper').setInputFiles({
      name: 'question-paper.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% Test question paper\n%%EOF\n'),
    });
    const memoText = `Private marking instructions ${token}`;
    await create.getByLabel('Private memorandum or rubric').setInputFiles({
      name: 'memo.txt', mimeType: 'text/plain', buffer: Buffer.from(memoText),
    });
    await create.getByRole('checkbox', { name: first.name }).check();
    await create.getByRole('checkbox', { name: second.name }).check();
    await create.getByRole('button', { name: 'Save draft', exact: true }).click();
    await expect(create).toBeHidden({ timeout: 30_000 });

    const draft = await service.from('assignments').select('id,status,attachment_url,memo_url,total_marks')
      .eq('organization_id', organizationId).eq('title', title).single();
    expect(draft.error).toBeNull();
    expect(draft.data).toMatchObject({ status: 'draft', total_marks: 40 });
    const assignmentId = draft.data!.id;
    const paperPath = draft.data!.attachment_url!;
    const memoPath = draft.data!.memo_url!;
    expect(paperPath).toMatch(/attachment-question-paper\.pdf$/);
    expect(memoPath).toMatch(/ai-memo-memo\.txt$/);
    expect((await first.signedIn.rpc('get_student_accessible_assignments')).data?.some((row) => row.id === assignmentId)).toBe(false);
    expect((await first.signedIn.storage.from('assignment-files').download(paperPath)).error).not.toBeNull();

    await page.reload();
    const row = page.getByRole('row').filter({ hasText: title });
    await row.getByRole('button', { name: 'Manage' }).click({ timeout: 60_000 });
    const manage = page.getByRole('dialog', { name: 'Manage assignment' });
    await expect(manage.getByRole('checkbox', { name: first.name })).toBeChecked();
    await expect(manage.getByRole('checkbox', { name: second.name })).toBeChecked();
    await manage.getByRole('button', { name: 'Publish assignment' }).click();
    await expect(row.getByText(/^published$/i)).toBeVisible({ timeout: 30_000 });

    for (const actor of [first, second, unselected]) {
      const result = await actor.signedIn.rpc('get_student_accessible_assignments');
      expect(result.error).toBeNull();
      const visible = result.data!.find((item) => item.id === assignmentId);
      if (actor === unselected) {
        expect(visible).toBeUndefined();
        expect((await actor.signedIn.storage.from('assignment-files').download(paperPath)).error).not.toBeNull();
      } else {
        expect(visible).toMatchObject({ title, total_marks: 40, attachment_url: paperPath });
        expect(visible).not.toHaveProperty('memo_url');
        expect((await actor.signedIn.storage.from('assignment-files').createSignedUrl(paperPath, 60)).error).toBeNull();
      }
      expect((await actor.signedIn.storage.from('assignment-memos').download(memoPath)).error).not.toBeNull();
      expect((await actor.signedIn.storage.from('assignment-memos').createSignedUrl(memoPath, 60)).error).not.toBeNull();
    }
    const memo = await admin.signedIn.storage.from('assignment-memos').download(memoPath);
    expect(memo.error).toBeNull();
    expect(await memo.data!.text()).toBe(memoText);
  } finally {
    if (organizationId) {
      const { data } = await service.from('assignments').select('attachment_url, memo_url').eq('organization_id', organizationId);
      for (const row of data ?? []) {
        if (row.attachment_url) await service.storage.from('assignment-files').remove([row.attachment_url]);
        if (row.memo_url) await service.storage.from('assignment-memos').remove([row.memo_url]);
      }
      await service.from('assignments').delete().eq('organization_id', organizationId);
    }
    for (const fixture of fixtures.reverse()) {
      if (fixture.studentId) await service.from('students').delete().eq('id', fixture.studentId);
      await service.from('profiles').delete().eq('id', fixture.profileId);
      await service.auth.admin.deleteUser(fixture.authId);
    }
    if (organizationId) await service.from('organizations').delete().eq('id', organizationId);
    if (subjectId) await service.from('subjects').delete().eq('id', subjectId);
  }
});
