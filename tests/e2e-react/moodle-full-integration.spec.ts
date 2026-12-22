import { expect as check, test, type Page } from '@playwright/test';
import { useWholeNumbersPathway } from './fixtures/wholeNumbersReview';

const expect = check.configure({ timeout: 25_000 });
test.use({ reducedMotion: 'reduce', serviceWorkers: 'block' });

const classId = '00000000-0000-4000-8000-000000000004';

function observeErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(`pageerror: ${error.message}`));
  page.on('console', msg => {
    const url = msg.location()?.url ?? '';
    if (msg.type() === 'error' && !url.includes('fonts.googleapis.com') && !msg.text().includes('fonts.googleapis.com')) {
      errors.push(`console.error: ${msg.text()} (${url})`);
    }
  });
  return errors;
}

async function mockAllMoodleEndpoints(page: Page) {
  const moodleCalls: Array<Record<string, unknown>> = [];
  await page.route('**/functions/v1/moodle-courses', async route => {
    const body = (route.request().postDataJSON() ?? {}) as Record<string, unknown>;
    moodleCalls.push(body);
    if (body.outline === 'grade9-maths-2026' && body.view === 'question-levels') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'ready',
          levelGuides: [
            {
              topicCode: 'NUMERIC-GEOMETRIC-PATTERNS',
              subtopic: 't1-pattern-rules',
              level: 3,
              prompt: 'Level 3 Moodle check: A tile pattern follows T(n) = 3n + 1. Find which step uses 37 tiles.',
            },
          ],
        }),
      });
      return;
    }
    if (body.outline === 'grade9-maths-2026') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'ready',
          notes: [
            {
              subtopic: 't1-pattern-rules',
              text: 'In the sequence 5, 8, 11, 14, each term grows by 3.',
            },
          ],
        }),
      });
      return;
    }
    if (body.view === 'gradebook') {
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
  return moodleCalls;
}

async function assertNoOverflowAndCapture(page: Page, name: string, width: number) {
  await page.setViewportSize({ width, height: width < 600 ? 844 : 960 });
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  if (process.env.M5_CAPTURE) {
    await page.screenshot({ path: process.env.M5_CAPTURE + '/' + name + '-' + width + '.png', fullPage: true });
  }
}

test('Full Moodle 1-4 learner journey works cleanly across Learn, Apply, Diagrams and Progress with zero errors', async ({ page }) => {
  test.skip(
    process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true' || process.env.VITE_MOODLE_ATP_SANDBOX !== 'true',
    'Requires explicit review-preview and local Moodle sandbox flags',
  );
  const errors = observeErrors(page);
  await useWholeNumbersPathway(page);
  await mockAllMoodleEndpoints(page);

  // 1. Learn + Moodle 2 notes + Moodle 3 Level 1-4 guide + exact SVG diagram
  await page.goto('/dashboard/student/learning');
  await page.getByRole('button', { name: /Grade 9 year plan/i }).click();
  const patternsSummary = page.locator('summary', { hasText: 'Numeric and geometric patterns' });
  await patternsSummary.click();
  const patternsDetails = patternsSummary.locator('..');
  await expect(patternsDetails).toContainText('In the sequence 5, 8, 11, 14, each term grows by 3.');
  await patternsDetails.getByRole('button', { name: /Level 1–4 thinking guide & diagram/i }).click();
  await expect(patternsDetails.locator('svg[role="img"]')).toBeVisible();
  await patternsDetails.getByRole('button', { name: /Level 3 · Complex/i }).click();
  await expect(patternsDetails).toContainText('From your Moodle course (Level 3)');
  await expect(patternsDetails).toContainText('Find which step uses 37 tiles.');
  await assertNoOverflowAndCapture(page, 'm5-learn', 1440);

  // 2. Apply stage Level 3-4 thinking scaffold + preserved HCF input
  await page.goto('/dashboard/student/learning/topic/WHOLE-NUMBERS?lesson=G9-NUM-WHOLE-HCF-LCM&section=T1-WN-04&step=application');
  await expect(page.getByText(/Apply targets Level 3/i)).toBeVisible();
  await expect(page.getByLabel(/Your explanation/)).toBeVisible();
  await assertNoOverflowAndCapture(page, 'm5-apply', 390);

  // 3. Progress + separated Moodle 4 gradebook & feedback
  await page.goto('/dashboard/student/results');
  const gradebook = page.getByRole('region', { name: /Moodle gradebook & feedback/i });
  await expect(gradebook).toBeVisible();
  await expect(gradebook).toContainText('90% (18 / 20)');
  await expect(gradebook).toContainText('0% (0 / 10)');
  await expect(gradebook).toContainText('No written feedback released yet.');
  await expect(gradebook).toContainText('Mark withheld');
  await assertNoOverflowAndCapture(page, 'm5-progress', 1440);

  expect(errors).toEqual([]);
});

test('Non-student roles (tutor and parent) remain isolated and never trigger learner Moodle sandbox calls', async ({ browser }) => {
  for (const scenario of [
    { role: 'tutor', email: 'tutor.m5@projectodysseus.test', path: '/dashboard/tutor' },
    { role: 'parent', email: 'parent.m5@projectodysseus.test', path: '/dashboard/parent/reports' },
  ]) {
    const context = await browser.newContext({ reducedMotion: 'reduce', serviceWorkers: 'block' });
    const page = await context.newPage();
    const errors = observeErrors(page);
    await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    const moodleCalls = await mockAllMoodleEndpoints(page);
    await page.addInitScript(({ role, email }) => {
      window.localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({ role, email }));
    }, scenario);
    await page.goto(scenario.path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(moodleCalls.length).toBe(0);
    expect(errors).toEqual([]);
    await context.close();
  }
});
