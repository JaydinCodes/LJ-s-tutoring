import { expect as check, test, type Page } from '@playwright/test';

const expect = check.configure({ timeout: 25_000 });
test.use({ reducedMotion: 'reduce', serviceWorkers: 'block' });

const classId = '00000000-0000-4000-8000-000000000004';

async function setupMoodleGradebook(page: Page, options: { gradebookFailOnce?: boolean } = {}) {
  let gradebookCalls = 0;
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
  await page.addInitScript(() => {
    window.localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({ role: 'student', email: 'moodle4.e2e@projectodysseus.test' }));
  });

  // Mock local Moodle 4 Edge Function gradebook endpoint
  await page.route('**/functions/v1/moodle-courses', async route => {
    const body = route.request().postDataJSON() as { view?: string } | null;
    if (body?.view === 'gradebook') {
      gradebookCalls++;
      if (options.gradebookFailOnce && gradebookCalls === 1) {
        await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ status: 'retry_later' }) });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'ready',
          gradebook: [
            {
              classId, itemId: 101, title: 'Whole Numbers assignment',
              marksObtained: 18, marksAvailable: 20, percentage: 90, marksReleased: true,
              feedback: 'Clear prime factor trees and sound HCF justification.', feedbackReleased: true,
            },
            {
              classId, itemId: 102, title: 'Integers sign check',
              marksObtained: 0, marksAvailable: 10, percentage: 0, marksReleased: true,
              feedback: null, feedbackReleased: false,
            },
            {
              classId, itemId: 104, title: 'Patterns investigation note',
              marksObtained: null, marksAvailable: null, percentage: null, marksReleased: false,
              feedback: 'Strong linear table; check step 4 before finalising.', feedbackReleased: true,
            },
          ],
        }),
      });
      return;
    }
    await route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ status: 'invalid_request' }) });
  });
}

async function capture(page: Page, name: string, width: number) {
  await page.setViewportSize({ width, height: width < 600 ? 844 : 960 });
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  if (process.env.M4_CAPTURE) {
    await page.screenshot({ path: process.env.M4_CAPTURE + '/' + name + '-' + width + '.png', fullPage: true });
  }
}

test('Progress renders separated Moodle gradebook with independent mark/feedback release, genuine zero and retry', async ({ page }) => {
  test.skip(process.env.VITE_MOODLE_ATP_SANDBOX !== 'true', 'Requires explicit local Moodle sandbox flag');
  await setupMoodleGradebook(page, { gradebookFailOnce: true });
  await page.goto('/dashboard/student/results');

  // First call fails -> honest retryable error state
  const alert = page.getByRole('alert');
  await expect(alert).toContainText(/Moodle gradebook is unavailable/i);
  await alert.getByRole('button', { name: /Try again/i }).click();

  // After retry: released mark + feedback, genuine 0% with withheld feedback, and feedback-only with withheld mark
  const section = page.getByRole('region', { name: /Moodle gradebook & feedback/i });
  await expect(section).toBeVisible();
  await expect(section).toContainText('Whole Numbers assignment');
  await expect(section).toContainText('90% (18 / 20)');
  await expect(section).toContainText('Clear prime factor trees and sound HCF justification.');
  await expect(section).toContainText('Integers sign check');
  await expect(section).toContainText('0% (0 / 10)');
  await expect(section).toContainText('No written feedback released yet.');
  await expect(section).toContainText('Patterns investigation note');
  await expect(section).toContainText('Mark withheld');
  await expect(section).toContainText('Strong linear table; check step 4 before finalising.');
  await expect(section).toContainText(/remain authoritative on Supabase/i);

  for (const width of [390, 768, 1440]) {
    await capture(page, 'progress-gradebook', width);
  }

  await page.emulateMedia({ colorScheme: 'dark' });
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await capture(page, 'progress-gradebook-dark', 390);
});
