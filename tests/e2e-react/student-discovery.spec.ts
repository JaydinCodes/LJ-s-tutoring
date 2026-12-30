import { expect, test, type Page } from '@playwright/test';

const student = '/dashboard/student/';
const report = {
  id: 'weekly-review', week_start: '2026-06-08', week_end: '2026-06-14', created_at: '2026-06-14T12:00:00Z',
  is_stale: false,
  payload_json: {
    student: { id: 'fictional-student', name: 'Student E2E', grade: '9' },
    week: { start: '2026-06-08', end: '2026-06-14' },
    metrics: { sessionsAttended: 2, timeStudiedMinutes: 90 },
    topicProgress: [{ subject: 'Mathematics', topic: 'Common factors', completion: 75 }],
    tutorNotesSummary: ['You explained why 12 is the highest common factor.'],
    goalsNextWeek: ['Try a factor tree for 48.'],
  },
};

async function useStudent(page: Page) {
  await page.route('https://**', route => route.abort());
  await page.addInitScript(() => {
    localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({ role: 'student', email: 'studio.e2e@projectodysseus.test' }));
    localStorage.removeItem('sb-127-auth-token');
  });
  await page.route('**/auth/v1/user', route => route.fulfill({ json: { id: 'local-student' } }));
  await page.route(/\/rest\/v1\/(profiles|students)\?/, route => route.fulfill({ json: { id: 'fictional-student' } }));
  await page.route('**/rest/v1/weekly_reports?*', route => {
    const detail = new URL(route.request().url()).searchParams.has('id');
    return route.fulfill({ json: detail ? report : [report] });
  });
  await page.route('**/rest/v1/rpc/generate_weekly_report', route => route.fulfill({ json: report }));
}

async function visitReports(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(student + 'sessions');
  const sidebar = page.getByTestId('student-desktop-sidebar');
  const reports = sidebar.getByRole('link', { name: 'Reports', exact: true });
  await expect(reports).toBeVisible({ timeout: 30_000 });
  await page.mouse.move(700, 300);
  await expect(sidebar).toHaveAttribute('data-rail-expanded', 'false');
  await page.evaluate(() => {
    localStorage.setItem('sb-127-auth-token', JSON.stringify({
      access_token: 'local-fixture', refresh_token: 'local-fixture', expires_at: Math.floor(Date.now()/1000) + 3600,
      user: { id: 'local-student' },
    }));
  });
  // Click the compact rail directly; hover-reveal must not move the Reports target.
  await reports.click();
  await expect(page).toHaveURL(/\/dashboard\/student\/reports$/);
}

test('student discovery visual review', async ({ page }, info) => {
  test.setTimeout(240_000);
  await useStudent(page);
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  const screens = [
    ['careers', 'careers', 'Your saved careers'],
    ['compass', 'careers?view=compass', 'Solving problems'],
    ['worlds', 'careers?view=worlds', 'Explore career worlds'],
    ['career', 'careers?view=career&career=software-developer', 'Open My Future Plan'],
    ['plan', 'careers?career=software-developer', 'Career overview'],
    ['settings', 'settings', 'Assignment reminders'],
    ['sessions', 'sessions', 'Tutor E2E'],
    ['reports', 'reports', 'Weekly learning report'],
    ['community', 'community', 'Community is temporarily unavailable'],
    ['progress', 'results', 'Photosynthesis lab review'],
  ] as const;
  for (const [name, path, text] of screens) {
    if (name === 'reports') await visitReports(page);
    else await page.goto(student + path, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main').first()).toContainText(text, { timeout: 45_000 });
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    for (const [width, height] of [[1440, 900], [1024, 768], [768, 1024], [390, 844], [360, 800], [320, 640]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => window.scrollTo(0,0));
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), name + ' ' + width).toBeLessThanOrEqual(width);
      if (width === 390 || width === 1440) {
        for (const dark of [false, true]) {
          await page.evaluate(enabled => document.documentElement.classList.toggle('dark', enabled), dark);
          const issues = await page.evaluate(async () => {
            const { axe } = window as typeof window & { axe: typeof import('axe-core') };
            const check = await axe.run('main', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] });
            return check.violations.map(rule => [rule.id, rule.nodes.map(node => node.target.join(' ')).slice(0, 3)]);
          });
          expect.soft(issues, name + ' ' + width + (dark ? ' dark' : ' light')).toEqual([]);
          if (dark && width === 390) await page.screenshot({ path: info.outputPath(name + '-dark.jpg'), quality: 86, animations: 'disabled' });
        }
        await page.evaluate(() => document.documentElement.classList.remove('dark'));
      }
      if ([390, 768, 1440].includes(width)) await page.screenshot({ path: info.outputPath(name + '-' + width + '.jpg'), quality: 86, animations: 'disabled' });
    }
  }
});

test('career save rollback, reconnect, search and target persistence', async ({ page, context }, info) => {
  await useStudent(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(student + 'careers?view=worlds&focus=search');
  const search = page.getByLabel('Search careers');
  await expect(search).toBeVisible({ timeout: 45_000 });
  await expect(search).toBeFocused();
  const subject = page.getByLabel('Explore by subject');
  await subject.selectOption('Computer Applications Technology');
  await search.fill('no matches here');
  await expect(page.getByText('No careers match those filters')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(search).toHaveValue('');
  await expect(subject).toHaveValue('');
  await search.fill('software developer');
  const bookmark = page.getByRole('button', { name: 'Save Software Developer' });
  const remove = page.getByRole('button', { name: 'Remove Software Developer' });
  const retry = page.getByRole('button', { name: 'Retry save' });
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key.endsWith('e2e-career-profile')) {
        Storage.prototype.setItem = write;
        throw new Error('Simulated unavailable storage');
      }
      write.call(this, key, value);
    };
  });
  await bookmark.click();
  await expect(page.getByText(/We could not save that Careers change/)).toBeVisible();
  await expect(bookmark).toHaveAttribute('aria-pressed', 'false');
  await retry.click();
  await expect(remove).toBeVisible();
  await expect(page.getByTestId('career-profile-save-status')).toContainText('saved');
  await context.setOffline(true);
  await expect(page.getByText(/You’re offline/)).toBeVisible();
  await remove.click();
  await expect(retry).toBeDisabled();
  await expect(page.locator('main [role=alert]')).toHaveCount(1);
  await expect(page.getByText(/You’re offline/)).toHaveCount(0);
  await expect(remove).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: info.outputPath('offline.jpg') });
  await context.setOffline(false);
  await retry.click();
  await expect(bookmark).toBeVisible();
  await expect(page.getByTestId('career-profile-save-status')).toContainText('saved');
  await page.goto(student + 'careers?view=pathway');
  await page.getByLabel('Career target').selectOption('software-developer');
  await expect(page).toHaveURL(/career=software-developer/);
  await page.getByRole('tab', { name: 'Entry requirements' }).click();
  const target = page.getByLabel('Target APS');
  await target.fill('34');
  await target.press('Tab');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('project-odysseus:e2e-career-profile') || '{}').apsTarget)).toBe(34);
  await page.reload();
  await page.getByRole('tab', { name: 'Entry requirements' }).click();
  await expect(target).toHaveValue('34');
  await page.getByRole('tabpanel').evaluate(panel => panel.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: info.outputPath('requirements.jpg') });
  await page.locator('summary').filter({ hasText: 'View programme details' }).first().click();
  await expect(page.getByRole('link', { name: /Verify on the official/ }).first()).toHaveAttribute('href', /^https:\/\//);
  await page.goto(student + 'careers');
  await expect(page.getByRole('button', { name: 'Software Developer', exact: true })).toBeVisible();
  await page.goto(student + 'careers?view=career&career=unknown');
  await expect(page.getByText('Career not found')).toBeVisible();
});

test('local preferences use keyboard controls and handle browser storage failure', async ({ page }) => {
  await useStudent(page);
  await page.goto(student + 'settings');
  const reminders = page.getByRole('checkbox', { name: 'Enable assignment reminders' });
  await reminders.uncheck();
  await page.getByRole('radio', { name: 'Light', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(reminders).not.toBeChecked();
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key.startsWith('odysseus-portal-preferences:')) throw new Error('Storage disabled');
      write.call(this, key, value);
    };
  });
  await reminders.click();
  await expect(page.getByText(/Could not save your choice/)).toBeVisible();
  await expect(reminders).not.toBeChecked();
});

test('reports load, open, refresh and recover from failed generation', async ({ page }, info) => {
  await useStudent(page);
  await visitReports(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: /Weekly learning report/ }).first().click();
  await expect(page.getByRole('region', { name: 'Report details' })).toBeFocused();
  await expect(page.getByText('Try a factor tree for 48.')).toBeVisible();
  await page.screenshot({ path: info.outputPath('weekly.jpg') });
  let attempts = 0;
  await page.route('**/rest/v1/rpc/generate_weekly_report', route => {
    attempts++;
    return attempts === 1 ? route.fulfill({ status: 403, json: { message: 'Not available' } }) : route.fulfill({ json: report });
  });
  const generate = page.getByRole('button', { name: 'Generate this week' });
  await generate.click();
  await expect(page.locator('main [role="alert"]').first()).toBeVisible();
  await expect(page.getByText('Weekly report generated.')).toHaveCount(0);
  await generate.click();
  await expect(page.getByText('Weekly report generated.')).toBeVisible();
  expect(attempts).toBe(2);
  await page.route('**/rest/v1/weekly_reports?*', route => route.fulfill({ json: [] }));
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(page.getByText('No reports generated yet')).toBeVisible();
});

test('notification read actions, focus and restricted Community', async ({ page }, info) => {
  await useStudent(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const messages = ['Assignment due', 'New feedback'].map((title, index) => ({
    id: String(index + 1), title, body: 'Open your work to review the details.',
    type: index ? 'GRADE_RELEASED' : 'ASSIGNMENT_DUE', is_read: false, created_at: report.created_at,
  }));
  await page.route('**/rest/v1/student_notifications*', route => route.fulfill({ json: messages }));
  await page.route('**/rest/v1/rpc/mark_notification_read', route => {
    const item = messages.find(message => message.id === route.request().postDataJSON().p_notification_id);
    if (item) item.is_read = true;
    return route.fulfill({ json: item });
  });
  await page.route('**/rest/v1/rpc/mark_all_notifications_read', route => {
    messages.forEach(item => { item.is_read = true; });
    return route.fulfill({ json: 1 });
  });
  await page.goto(student + 'community');
  await expect(page.getByText('Community is temporarily unavailable')).toBeVisible();
  const bell = page.getByRole('button', { name: /Open notifications/ });
  await expect(bell).toHaveAccessibleName(/2 unread/);
  await bell.click();
  const panel = page.getByRole('dialog');
  await expect(panel.getByRole('link', { name: 'View feedback' })).toHaveAttribute('href', student + 'results');
  await page.screenshot({ path: info.outputPath('notifications.jpg') });
  await panel.getByText('Mark read', { exact: true }).first().click();
  await expect(panel.getByText('1 unread')).toBeVisible();
  await panel.getByText('Mark all as read').click();
  await expect(panel.getByText('All caught up')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(bell).toBeFocused();
  await page.locator('main').getByRole('link', { name: 'Tutor support' }).click();
  await expect(page.locator('#your-tutor')).toBeFocused();
  await expect(page.locator('#your-tutor')).toContainText('Tutor E2E');
  await expect(page.locator('main')).not.toContainText('tutor.e2e@');
});
