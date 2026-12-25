import { expect, test, type Page } from '@playwright/test';
import { mockMarkingReview } from './marking-review-fixture';

const linksByRole = {
  admin: ['Classes & Moodle', 'Assignments', 'AI Marking', 'Results'],
  tutor: ['Assignments', 'AI Marking', 'Results'],
} as const;
const hidden = ['Learning quality', 'Learning content', 'Classes', 'Assessments', 'Session approvals', 'Learning evidence', 'Insights'];

async function expectPage(page: Page, title: string) {
  await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible({ timeout: 90_000 });
  const main = page.getByRole('main');
  await expect.poll(() => main.evaluate((element) => element.clientWidth > 0 && element.scrollWidth <= element.clientWidth)).toBe(true);
}

test.describe.configure({ timeout: 240_000 });
test.use({ viewport: { width: 1366, height: 900 }, colorScheme: 'dark' });

for (const role of ['admin', 'tutor'] as const) {
  test(`${role} teaching navigation and layouts work at desktop and mobile widths`, async ({ page }) => {
    await page.addInitScript((accountRole) => {
      window.localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({
        role: accountRole, email: `${accountRole}.e2e@projectodysseus.test`,
      }));
    }, role);
    await mockMarkingReview(page);
    if (role === 'admin') {
      await page.route('**/rest/v1/rpc/get_admin_ai_grading_queue', (route) => route.fulfill({ json: [{
        submission_id: 'e09e132d-9f4b-4bc7-b4a8-a20501182515',
        status: 'dead_lettered', attempts: 3, available_at: null, last_error: 'Provider unavailable',
      }] }));
    }
    await page.goto(`/dashboard/${role}/assignments`);
    await expectPage(page, 'Assignments');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    const desktop = page.getByTestId(`${role}-desktop-navigation`);
    const teaching = desktop.getByText('Teaching', { exact: true }).locator('..');
    await expect(teaching.getByRole('link')).toHaveText([...linksByRole[role]]);
    for (const name of hidden) {
      await expect(desktop.getByRole('link', { name, exact: true })).toHaveCount(0);
    }
    await desktop.getByRole('link', { name: 'AI Marking', exact: true }).click();
    await expectPage(page, 'AI Marking');
    if (role === 'tutor') {
      await page.getByRole('button', { name: 'Review', exact: true }).first().click();
      await expect(page.getByRole('region', { name: 'Submission review workspace' })).toBeVisible();
      await expect(page.getByRole('spinbutton', { name: 'Overall mark' })).toBeVisible();
    } else {
      await page.getByRole('link', { name: 'AI jobs' }).click();
      await expectPage(page, 'AI Marking');
      await expect(page.getByRole('button', { name: 'Requeue' })).toBeVisible();
    }
    await desktop.getByRole('link', { name: 'Results', exact: true }).click();
    await expectPage(page, 'Results');

    await page.setViewportSize({ width: 390, height: 844 });
    await expectPage(page, 'Results');
    const mobile = page.getByTestId(`${role}-mobile-navigation`);
    await expect(mobile).toBeVisible();
    await mobile.getByRole('link', { name: 'Assignments', exact: true }).click();
    await expectPage(page, 'Assignments');
    await page.getByRole('button', { name: 'Create assignment' }).click();
    const editor = page.getByRole('dialog', { name: 'Create assignment' });
    await expect(editor).toBeVisible();
    const bounds = await editor.boundingBox();
    expect(bounds?.width).toBeLessThan(390);
    await expect(editor.getByRole('textbox', { name: 'Title' })).toBeVisible();
    await page.keyboard.press('Escape');

    if (role === 'admin') {
      await mobile.getByRole('button', { name: 'More', exact: true }).click();
      const more = page.getByRole('dialog', { name: 'Navigation', exact: true });
      for (const name of hidden) {
        await expect(more.getByRole('link', { name, exact: true })).toHaveCount(0);
      }
      await more.getByRole('link', { name: 'AI Marking', exact: true }).click();
    } else {
      await mobile.getByRole('link', { name: 'AI Marking', exact: true }).click();
    }
    await expectPage(page, 'AI Marking');

    const restricted = role === 'tutor' ? '/dashboard/admin/assignments' : '/dashboard/tutor/results';
    await page.goto(restricted);
    await expect(page.getByText(new RegExp(`This route requires.*Your current role is ${role}`))).toBeVisible();
  });
}
