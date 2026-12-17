import { expect, test, type Page } from '@playwright/test';
import type { Database } from '../../supabase/types/public.generated';

type Allocation = Database['public']['Tables']['tutor_student_allocations']['Row'];
type SaveArgs = Database['public']['Functions']['admin_save_tutor_allocation']['Args'];

async function mockAllocations(page: Page) {
  const rows: Allocation[] = [];
  const saves: SaveArgs[] = [];
  const vetting = { status: 'approved', expires_at: '2099-01-01T00:00:00Z' };
  const tutor = (id: string, fullName: string) => ({
    id, profiles: { full_name: fullName, email: `${id}@example.test` },
    status: 'active', approval_status: 'approved', hourly_rate: 200, tutor_vetting_records: vetting,
  });

  await page.route('**/rest/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const resource = url.pathname.split('/').at(-1);
    if (resource === 'admin_save_tutor_allocation') {
      const args = route.request().postDataJSON() as SaveArgs;
      saves.push(args);
      const previous = rows.find((row) => row.id === args.p_allocation_id);
      if (previous) previous.status = 'inactive';
      const row: Allocation = {
        id: `allocation-${rows.length + 1}`,
        student_id: args.p_student_id,
        tutor_id: args.p_tutor_id,
        status: 'active',
        subject_id: args.p_subject_id ?? null,
        rate_override: args.p_rate_override ?? null,
        start_date: args.p_start_date ?? null,
        end_date: null,
        focus_notes: null,
        allowed_days_json: null,
        allowed_time_ranges_json: null,
        created_at: '2026-12-17T08:00:00Z',
        updated_at: '2026-12-17T08:00:00Z',
      };
      rows.unshift(row);
      return route.fulfill({ json: row });
    }
    if (resource === 'admin_remove_tutor_allocation') {
      const { p_allocation_id: id } = route.request().postDataJSON() as { p_allocation_id: string };
      const row = rows.find((allocation) => allocation.id === id)!;
      row.status = 'inactive';
      return route.fulfill({ json: row });
    }
    const data: Record<string, unknown[]> = {
      tutor_student_allocations: rows,
      students: [{ id: 'student-one', profiles: { full_name: 'Lira Dlamini', email: 'lira@example.test' }, status: 'active', grade: 'Grade 10' }],
      tutors: [tutor('tutor-one', 'Kai Adams'), tutor('tutor-two', 'Thabo Nkosi')],
      subjects: [],
    };
    return route.fulfill({ json: data[resource ?? ''] ?? [] });
  });
  return saves;
}

test.use({ viewport: { width: 390, height: 850 }, colorScheme: 'dark' });
test.describe.configure({ timeout: 150_000 });

test('admin creates, reassigns and removes an allocation from the compact module', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({
    role: 'admin', email: 'admin.e2e@projectodysseus.test',
  })));
  const saves = await mockAllocations(page);
  await page.goto('/dashboard/admin/allocations');

  const student = page.getByRole('combobox', { name: 'Student', exact: true });
  const tutor = page.getByRole('combobox', { name: 'Tutor', exact: true });
  const assign = page.getByRole('button', { name: 'Assign', exact: true });
  await expect(student).toBeVisible({ timeout: 90_000 });
  await expect(assign).toBeDisabled();
  await expect(page.getByLabel('Custom hourly rate (ZAR)')).toBeHidden();

  await student.fill('lira');
  await student.press('Enter');
  await tutor.fill('adams');
  await page.getByRole('option', { name: /Kai Adams/ }).click();
  await assign.click();
  await expect(page.getByText('Student assigned.', { exact: true })).toBeVisible();
  expect(saves[0]).toMatchObject({ p_student_id: 'student-one', p_tutor_id: 'tutor-one', p_status: 'active' });
  expect(saves[0].p_rate_override).toBeUndefined();
  expect(saves[0].p_start_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);

  const table = page.getByRole('table');
  await page.getByRole('searchbox', { name: 'Search allocations' }).fill('lira@example.test');
  const firstRow = table.getByRole('row').filter({ hasText: 'Kai Adams' });
  await firstRow.getByRole('button', { name: 'Reassign' }).click();
  const reassign = page.getByRole('dialog', { name: 'Reassign student' });
  const newTutor = reassign.getByRole('combobox', { name: 'New tutor' });
  await newTutor.fill('nkosi');
  await newTutor.press('Enter');
  await reassign.getByRole('button', { name: 'Reassign', exact: true }).click();
  await expect(firstRow.getByRole('button', { name: 'View' })).toBeVisible();
  expect(saves[1]).toMatchObject({ p_allocation_id: 'allocation-1', p_tutor_id: 'tutor-two' });

  const nextRow = table.getByRole('row').filter({ hasText: 'Thabo Nkosi' });
  await nextRow.getByRole('button', { name: 'Remove' }).click();
  const remove = page.getByRole('dialog', { name: 'Remove allocation' });
  await remove.getByRole('button', { name: 'Remove allocation' }).click();
  await expect(nextRow.getByRole('button', { name: 'View' })).toBeVisible();
  await expect(page.getByText('Allocation removed.', { exact: true })).toBeVisible();
  await expect(page.getByRole('main')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
