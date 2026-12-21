import { expect, test, type Page } from '@playwright/test';
import { useWholeNumbersPathway } from './fixtures/wholeNumbersReview';

const student = '/dashboard/student';
const results = student + '/results';

async function useStudentRecord(page: Page) {
  await page.route('https://**', route => route.abort());
  await useWholeNumbersPathway(page, undefined, 'topic_baseline');
  await page.route('**/rest/v1/rpc/get_my_learning_mastery_summary', route => route.fulfill({ json: [
    { skill_code: 'G9-NUM-WHOLE-HCF-LCM', skill_name: 'Factors and multiples', state: 'emerging', determined_at: '2026-06-11' },
    { skill_code: 'G9-NUM-REAL-IRRATIONAL', skill_name: 'Number families', state: 'secure', determined_at: '2026-06-07' },
    { skill_code: 'G9-NUM-RATIO-RATE', skill_name: 'Ratios and rates', state: 'unassessed', determined_at: null },
  ] }));
}

test('student record visual review', async ({ page }, info) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'The guided lesson comparison needs the opt-in preview.');
  test.setTimeout(150_000);
  await useStudentRecord(page);
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  const screens = [
    ['assignments', '/assignments', 'Algebra diagnostic corrections'],
    ['work', '/assignments/e2e-assignment-returned', 'Questions 3 and 5 need corrected substitution steps.'],
    ['results', '/results', 'Photosynthesis lab review'],
    ['progress', '/progress', 'Factors and multiples'],
    ['detail', '/results/e2e-submission-marked', 'Photosynthesis lab review'],
    ['assessment', '/learning/assessment/whole-form', 'Start assessment'],
    ['question', '/learning/assessment/session/whole-session', 'Submit assessment'],
    ['guided', '/learning/topic/WHOLE-NUMBERS?lesson=G9-NUM-WHOLE-HCF-LCM&section=T1-WN-04&step=understand', 'Build the factor trees'],
  ] as const;
  const exceptions: string[] = [];
  page.on('pageerror', e => exceptions.push(e.name));
  for (const [name, path, content] of screens) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(student + path, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main').first()).toContainText(content, { timeout: 15_000 });
    if (name === 'guided') for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    for (const [width, height] of [[1440,900],[1024,768],[768,1024],[390,844],[360,800],[320,640]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => window.scrollTo(0, 0));
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), name + ' ' + width).toBeLessThanOrEqual(width);
      if (width === 390 || width === 1440) {
        for (const dark of [false, true]) {
          await page.evaluate(enabled => document.documentElement.classList.toggle('dark', enabled), dark);
          const issues = await page.evaluate(async () => {
            const { axe } = window as typeof window & { axe: typeof import('axe-core') };
            const check = await axe.run('main', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] });
            return check.violations.map(rule => [rule.id, rule.nodes.map(node => node.target.join(' ')).slice(0,3)]);
          });
          expect.soft(issues, name + ' ' + width + (dark ? ' dark' : ' light')).toEqual([]);
          if (dark && width === 390) await page.screenshot({ path: info.outputPath(name + '-dark.jpg'), quality: 86, animations: 'disabled' });
        }
        await page.evaluate(() => document.documentElement.classList.remove('dark'));
      }
      if ([1440,768,390].includes(width)) {
        await page.screenshot({ path: info.outputPath(name + '-' + width + '.jpg'), quality: 86, animations: 'disabled' });
      }
    }
  }
  expect(exceptions).toEqual([]);
});

test('marks, subjects, skill evidence and school records share one navigation item', async ({ page }, info) => {
  await useStudentRecord(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(results);
  const nav = page.getByRole('navigation', { name: 'Progress views' });
  const mobile = page.getByTestId('student-mobile-navigation');
  await expect(nav.getByRole('link')).toHaveText(['Marks', 'Skills', 'School records']);
  await page.getByRole('link', { name: /Biology.*88% average/ }).click();
  await expect(page).toHaveURL(/results\/subjects\/Biology/);
  await page.getByRole('link', { name: /Photosynthesis lab review/ }).click();
  await expect(page.getByText(/Strong explanation of how light/)).toBeVisible();
  await page.getByRole('link', { name: 'Back to Progress' }).click();
  await nav.getByRole('link', { name: 'Skills' }).click();
  await expect(page.getByText('Not assessed yet')).toBeVisible();
  await nav.getByRole('link', { name: 'School records' }).click();
  await expect(page.getByRole('heading', { name: 'School results' })).toBeVisible();
  await expect(page.getByText('Algebraic manipulation')).toBeVisible();
  const fills = page.locator('.school-row > div:last-child > div');
  await expect.poll(() => fills.evaluateAll(bars => bars.map(bar => {
    const trackWidth = bar.parentElement?.getBoundingClientRect().width ?? 0;
    return Math.round(100 * bar.getBoundingClientRect().width / trackWidth);
  }))).toEqual([72, 64]);
  await page.screenshot({ path: info.outputPath('school.jpg'), animations: 'disabled' });
  await page.goBack();
  await expect(nav.getByRole('link', { name: 'Skills' })).toHaveAttribute('aria-current', 'page');
  await page.goto(student + '/progress');
  await expect(mobile.getByRole('link', { name: 'Progress' })).toHaveAttribute('aria-current', 'page');
  await expect(nav.getByRole('link', { name: 'Skills' })).toHaveAttribute('aria-current', 'page');
  await page.goto('/student/results/e2e-submission-waiting');
  await expect(page.getByText('Result not found')).toBeVisible();
  await expect(page.getByText(/Strong explanation of how light/)).toHaveCount(0);
  await page.goto('/student/results');
  await expect(mobile.getByRole('link', { name: 'Progress' })).toHaveAttribute('aria-current', 'page');
  await page.evaluate(() => localStorage.setItem('project-odysseus:e2e-task-queue-state', 'empty'));
  await page.reload();
  await expect(page.getByText('No released marks yet')).toBeVisible();
  await page.screenshot({ path: info.outputPath('empty.jpg'), animations: 'disabled' });
});

test('assessment counts down, saves and restores focus on cancellation', async ({ page }, info) => {
  await useStudentRecord(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(student + '/learning/assessment/session/whole-session');
  const time = page.getByText(/^\d{2}:\d{2}$/);
  await expect(time).toBeVisible();
  const initial = await time.innerText();
  await expect.poll(async () => time.innerText(), { timeout: 5000 }).not.toBe(initial);
  const answer = page.getByRole('radio').first();
  await answer.click();
  await expect(answer).toBeChecked();
  await expect(page.getByText('Answer saved', { exact: true })).toBeVisible();
  const submit = page.getByRole('button', { name: 'Submit assessment', exact: true });
  await submit.click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog.getByRole('button', { name: 'Keep reviewing' })).toBeFocused();
  await expect(dialog).toContainText('Your answer is saved.');
  await page.screenshot({ path: info.outputPath('confirm.jpg'), animations: 'disabled' });
  await page.keyboard.press('Escape');
  await expect(submit).toBeFocused();
  await submit.click();
  await dialog.getByRole('button', { name: 'Submit now' }).click();
  await expect(page.getByRole('heading', { name: 'Assessment submitted' })).toBeVisible();
  await expect(page.getByText('100%', { exact: true })).toBeVisible();
  await expect(page.getByText('You scored 1 out of 1.')).toBeVisible();
  await page.screenshot({ path: info.outputPath('submitted.jpg'), animations: 'disabled' });
});

test('resubmission validates files and requires learner confirmation before a receipt', async ({ page }, info) => {
  await useStudentRecord(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(student + '/assignments/e2e-assignment-returned');
  await expect(page.getByText(/Maximum file size: 5 MiB/)).toBeVisible();
  const submit = page.getByRole('button', { name: 'Update submission' });
  await expect(submit).toBeDisabled();
  await page.getByLabel('Choose submission files').setInputFiles({ name: 'test.txt', mimeType: 'text/plain', buffer: Buffer.from('test') });
  await expect(page.getByText(/Choose a PDF, JPG, PNG or WebP/)).toBeVisible();
  await page.getByPlaceholder('Write your answer or add a note for your tutor').fill('My corrected working');
  await page.getByRole('checkbox', { name: /update my existing submission/ }).check();
  await submit.click();
  await expect(page.getByText('Resubmission saved.')).toBeVisible();
  await page.screenshot({ path: info.outputPath('receipt.jpg'), animations: 'disabled' });
});
