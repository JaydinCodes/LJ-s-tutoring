import { expect as baseExpect, test, type Page } from '@playwright/test';

const realSupabase = process.env.E2E_SUPABASE_RUNTIME === 'true';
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

test('executive admin dashboard integrates all packets with interactive charts, date filters, operational queues, quick actions, and live global search', async ({ page }, info) => {
  test.skip(!realSupabase, 'requires local Supabase fixtures');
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

  await expect(page.getByRole('region', { name: 'Action centre' })).toHaveCount(0);
  await page.getByRole('link', { name: /Review open actions/ }).click();
  await expect(page).toHaveURL(/\/dashboard\/admin\/actions$/);
  const actions = page.getByRole('region', { name: 'Action centre' });
  await expect(actions.getByText(/Checking operational records/)).toHaveCount(0);
  await expect(actions.getByText(/Unavailable workflows|Action centre unavailable/)).toHaveCount(0);
  await actions.getByLabel('Workflow').selectOption('billing');
  await expect(actions.getByLabel('Workflow')).toHaveValue('billing');
  await page.screenshot({ path: info.outputPath('admin-action-centre-desktop.png') });

  await page.goto('/dashboard/admin');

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
  await page.goto('/dashboard/admin', { waitUntil: 'domcontentloaded' });
  await page.getByRole('link', { name: 'Progress reports', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/admin\/reports/);
});


test('admin action centre distinguishes an unavailable source from an empty source on mobile', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  if (!realSupabase) {
    await page.addInitScript(() => localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({
      role: 'admin', email: 'admin.e2e@projectodysseus.test',
    })));
    await page.route('**/rest/v1/**', (route) => route.fulfill({ json: [] }));
  }
  let unavailable = true;
  await page.route('**/rest/v1/communication_messages?*', (route) => unavailable
    ? route.fulfill({ status: 503, json: { message: 'Temporary test outage' } })
    : route.fulfill({ json: [] }));
  if (realSupabase) await signInAdmin(page);
  await page.goto('/dashboard/admin/actions', { waitUntil: 'domcontentloaded' });
  const actions = page.getByRole('region', { name: 'Action centre' });
  await actions.getByLabel('Workflow').selectOption('communications');
  await expect(actions.getByText(/Unavailable workflows:.*Communications/)).toBeVisible();
  await expect(actions.getByText(/No open actions/)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  await page.screenshot({ path: info.outputPath('admin-action-centre-mobile.png') });

  unavailable = false;
  await actions.getByRole('button', { name: 'Refresh actions' }).click();
  await expect(actions.getByText('No open actions in this view.')).toBeVisible();
  await expect(actions.getByText(/Unavailable workflows:.*Communications/)).toHaveCount(0);
});

test('failed delivery opens the existing retry workflow and clears from the action centre', async ({ page }, info) => {
  test.skip(realSupabase, 'uses a synthetic outbox and does not dispatch messages');
  await page.addInitScript(() => localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({
    role: 'admin', email: 'admin.e2e@projectodysseus.test',
  })));
  const messageId = '8970752c-21e9-4d13-aace-18deb0880e18';
  let status = 'failed';
  await page.route('**/rest/v1/**', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/retry_communication_message')) {
      expect(route.request().postDataJSON()).toEqual({ p_message_id: messageId });
      status = 'queued';
      return route.fulfill({ json: null });
    }
    if (url.pathname.endsWith('/communication_messages')) {
      if (url.searchParams.get('status') && status === 'queued') return route.fulfill({ json: [] });
      return route.fulfill({ json: [{
        id: messageId, recipient_name: 'Synthetic Guardian', channel: 'email',
        template_key: 'local-test', status, attempt_count: 1, max_attempts: 3,
        scheduled_at: '2026-12-28T09:00:00Z', failed_at: '2026-12-28T09:05:00Z',
      }] });
    }
    return route.fulfill({ json: [] });
  });

  await page.goto('/dashboard/admin/actions', { waitUntil: 'domcontentloaded' });
  const actions = page.getByRole('region', { name: 'Action centre' });
  await actions.getByLabel('Workflow').selectOption('communications');
  const review = actions.getByRole('link', { name: 'Review delivery for Synthetic Guardian' });
  await expect(review).toBeVisible();
  await page.screenshot({ path: info.outputPath('admin-action-centre-desktop.png') });
  await review.click();
  await expect(page).toHaveURL(/\/dashboard\/admin\/communications\?message=/);
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByText('Message queued for retry.')).toBeVisible();
  await page.goto('/dashboard/admin/actions', { waitUntil: 'domcontentloaded' });
  await actions.getByLabel('Workflow').selectOption('communications');
  await expect(actions.getByText('No open actions in this view.')).toBeVisible();
});


test('class action requires the allocation subject as well as the learner and tutor', async ({ page }) => {
  test.skip(realSupabase, 'uses synthetic learners and class allocations');
  await page.addInitScript(() => localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({
    role: 'admin', email: 'admin.e2e@projectodysseus.test',
  })));
  let subjects: string[] = [];
  await page.route('**/rest/v1/**', (route) => {
    const source = new URL(route.request().url()).pathname.split('/').at(-1);
    const stamp = '2026-12-15T10:00:00Z';
    switch (source) {
      case 'students':
        return route.fulfill({ json: [{
          id: 'learner', profile_id: 'learner-profile', grade: 'Grade 9', status: 'active', created_at: stamp,
          profiles: { full_name: 'Physics Learner', auth_user_id: 'learner-auth', account_status: 'active' },
        }] });
      case 'tutors':
        return route.fulfill({ json: [{
          id: 'tutor', profile_id: 'tutor-profile', status: 'active', approval_status: 'approved', created_at: stamp,
          profiles: { full_name: 'Shared Tutor', auth_user_id: 'tutor-auth', account_status: 'active' },
          tutor_vetting_records: { status: 'approved', expires_at: '2099-12-15T10:00:00Z' },
        }] });
      case 'classes':
        return route.fulfill({ json: [{ id: 'class', name: 'Saturday Physics', tutor_id: 'tutor', subject_id: 'physics', updated_at: stamp }] });
      case 'class_enrollments':
        return route.fulfill({ json: [{ class_id: 'class', student_id: 'learner' }] });
      case 'tutor_student_allocations':
        return route.fulfill({ json: subjects.map((subject) => ({ student_id: 'learner', tutor_id: 'tutor', subject_id: subject })) });
      default:
        return route.fulfill({ json: [] });
    }
  });
  await page.goto('/dashboard/admin/actions');
  const actions = page.getByRole('region', { name: 'Action centre' });
  await actions.getByLabel('Workflow').selectOption('learners');
  const allocation = actions.getByRole('link', { name: /Allocate class tutor for .*Saturday Physics/ });
  await expect(allocation).toHaveAttribute('href', '/dashboard/admin/allocations?student=learner&tutor=tutor&subject=physics');
  subjects = ['maths'];
  await actions.getByRole('button', { name: 'Refresh actions' }).click();
  await expect(allocation).toBeVisible();

  subjects.push('physics');
  await actions.getByRole('button', { name: 'Refresh actions' }).click();
  await expect(actions.getByText('No open actions in this view.')).toBeVisible();
  await expect(allocation).toHaveCount(0);
});
