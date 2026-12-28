import { expect as playwrightExpect, test } from '@playwright/test';
import { skills, topicCode, useWholeNumbersPathway } from './fixtures/wholeNumbersReview';

const expect = playwrightExpect.configure({ timeout: 20_000 });

test('Whole Numbers review pathway uses real topic route and preserves practice and assessment links', async ({ page }) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires explicit review-preview flag');
  await useWholeNumbersPathway(page);
  await page.goto('/dashboard/student/learning', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('link', { name: 'Continue learning', exact: true })).toHaveAttribute('href', /activity\/ACT\.STUDIO\.1$/);
  await page.getByRole('link', { name: 'Explore Whole Numbers', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/learning/topic/${topicCode}$`));
  await expect(page.getByRole('heading', { name: 'Explore Whole Numbers' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your learning path', exact: true })).toHaveCount(0);
  await expect(page.getByText('Baseline assessment', { exact: true })).toBeVisible();
  await expect(page.getByText('Endline assessment', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Number families', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Number families', exact: true }).last()).toBeVisible();
  await page.getByRole('button', { name: '√2', exact: true }).click();
  await expect(page.getByText('√2 cannot be written as a fraction of integers.')).toBeVisible();
  await page.getByRole('link', { name: 'Understand the maths' }).click();
  await expect(page.getByRole('heading', { name: 'The maths', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'See worked examples' }).click();
  await expect(page.getByRole('heading', { name: 'What is the smallest number family that contains 2?' })).toBeVisible();
  await page.getByRole('button', { name: 'Show the first step' }).click();
  await expect(page.getByText('It is a positive counting number.')).toBeVisible();
  await page.getByRole('button', { name: 'Show the next step' }).click();
  await page.getByRole('button', { name: 'Show the next step' }).click();
  await expect(page.getByText('Natural numbers', { exact: true }).last()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open recorded practice', exact: true })).toHaveAttribute('href', /activity\/ACT\.STUDIO\.1\?topic=WHOLE-NUMBERS&skill=G9-NUM-REAL-IRRATIONAL/);
  await page.getByRole('link', { name: 'Practise', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Number families', exact: true })).toBeFocused();
  await expect(page.getByText('Integers. −8 is also rational and real.')).toBeHidden();
  await page.getByText('Show a hint', { exact: true }).click();
  await expect(page.getByText('Which family first includes numbers below zero?', { exact: false })).toBeVisible();
  await page.getByText('Check your reasoning', { exact: true }).click();
  await expect(page.getByText('Integers. −8 is also rational and real.')).toBeVisible();
  await page.getByRole('link', { name: 'Try independent practice' }).click();
  await expect(page.getByText('Check your reasoning', { exact: true })).toHaveCount(3);
  await expect(page.getByRole('link', { name: 'Start question-bank practice' }))
    .toHaveAttribute('href', /practice\?topic=WHOLE-NUMBERS&skill=G9-NUM-REAL-IRRATIONAL&section=T1-WN-01/);
  await page.getByRole('link', { name: 'Try the application problem' }).click();
  await expect(page.getByText('A Cape Town pool', { exact: false })).toBeVisible();
  await page.getByRole('link', { name: 'Reviewed lesson and resources' }).click();
  await expect(page.getByRole('region', { name: /interactive mathematics stage/i })).toBeVisible();
});
test('review pathway blocks unpublished parents and is mobile-safe across sections', async ({ page }) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires explicit review-preview flag');
  await useWholeNumbersPathway(page, 'G9-NUM-FINANCIAL-APPLICATIONS');
  await page.goto(`/dashboard/student/learning/topic/${topicCode}?lesson=G9-NUM-FINANCIAL-APPLICATIONS&section=T1-WN-17`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'This lesson is being reviewed' })).toBeVisible();
  await expect(page.getByText('Content review preview', { exact: false })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/dashboard/student/learning/topic/${topicCode}?lesson=G9-NUM-DIRECT-INVERSE-PROPORTION&section=T1-WN-08`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('img', { name: /direct proportion graph/i })).toBeVisible();
  const slider = page.getByRole('slider', { name: /pages/i });
  await slider.press('End');
  await expect(page.getByText('12 × R2 = R24.00', { exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('all 19 section discoveries and worked examples render in the actual student route', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires explicit review-preview flag');
  await useWholeNumbersPathway(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const groups = [2, 3, 2, 2, 10];
  let number = 0;
  for (let group = 0; group < groups.length; group++) {
    for (let i = 0; i < groups[group]; i++) {
      number++;
      const id = 'T1-WN-' + String(number).padStart(2, '0');
      const url = `/dashboard/student/learning/topic/${topicCode}?lesson=${skills[group][0]}&section=${id}`;
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await expect(page.getByText(`Section ${number} of 19`, { exact: true })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Try it yourself' })).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      if (number === 1 || number === 10) await page.screenshot({path: testInfo.outputPath(`discovery-${id}-mobile.png`), fullPage: true });
      await page.getByRole('link', { name: 'Understand the maths' }).click();
      await expect(page.getByRole('heading', { name: 'The maths', exact: true })).toBeVisible();
      await page.getByRole('link', { name: 'See worked examples' }).click();
      await page.getByRole('button', { name: 'Show the first step' }).click();
      await page.getByRole('button', { name: 'Show the next step' }).click();
      await page.getByRole('button', { name: 'Show the next step' }).click();
      await expect(page.getByText('Answer', { exact: true })).toBeVisible();
      await expect(page.getByText('Equation unavailable.')).toHaveCount(0);
      if (number === 4) {
        await expect(page.locator('math mtable mtr')).toHaveCount(2);
        await page.setViewportSize({ width: 1280, height: 950 });
        await page.screenshot({path: testInfo.outputPath('layered-example-desktop.png'), fullPage: true });
        await page.setViewportSize({ width: 390, height: 844 });
      }
    }
  }
});

for (const [assessmentType, width] of [['topic_baseline', 1366], ['endline', 390]] as const) {
  test('Whole Numbers ' + assessmentType + ' uses the existing assessment session and renders question maths', async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await useWholeNumbersPathway(page, undefined, assessmentType);
    await page.goto('/dashboard/student/learning/topic/' + topicCode, { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: assessmentType === 'topic_baseline' ? 'Start your baseline' : 'Start your endline' }).click();
    await page.getByRole('button', { name: 'Start assessment', exact: true }).click();
    await expect(page.locator('p math msqrt mfrac')).toBeVisible();
    await expect(page.locator('label math mfrac')).toHaveCount(2);
    await expect(page.getByText('Released solutions', { exact: true })).toHaveCount(0);
    await page.getByRole('radio').first().click();
    await expect(page.getByText('Answer saved', { exact: true })).toBeVisible();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('radio').first()).toBeChecked();
    await page.getByRole('button', { name: 'Submit assessment', exact: true }).click();
    await page.getByRole('button', { name: 'Submit now', exact: false }).click();
    await expect(page.getByText('Assessment submitted', { exact: true }).first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test('regular learner routing excludes the review pathway by default', async ({ page }) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY === 'true', 'Requires the default preview-off environment');
  await useWholeNumbersPathway(page);
  await page.goto('/dashboard/student/learning', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('link', { name: 'Continue learning', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Explore Whole Numbers', exact: true })).toHaveCount(0);
  await page.goto('/dashboard/student/learning/topic/' + topicCode + '?lesson=G9-NUM-REAL-IRRATIONAL&section=T1-WN-01', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('region', { name: /interactive mathematics stage/i })).toBeVisible();
  await expect(page.getByText('Content review preview', { exact: false })).toHaveCount(0);
});


test('HCF snack packs teach and check the same problem at mobile width', async ({ page }) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires explicit review-preview flag');
  await useWholeNumbersPathway(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/dashboard/student/learning/topic/${topicCode}?lesson=G9-NUM-WHOLE-HCF-LCM&section=T1-WN-04`, { waitUntil: 'domcontentloaded' });
  const packs = page.getByRole('slider', { name: /number of identical packs/i });
  await expect(page.getByText('Each pack gets 4 naartjies and 6 juice boxes.')).toBeVisible();
  await expect(page.locator('.hcf-quantity span')).toHaveText(['4 naartjies', '6 juice boxes']);
  await page.getByRole('button', { name: '5 packs' }).click();
  await expect(page.getByText('Left over: 4 naartjies and 1 juice box.')).toBeVisible();
  await page.getByRole('button', { name: '8 packs' }).click();
  await expect(page.getByText('Left over: 0 naartjies and 4 juice boxes.')).toBeVisible();
  await packs.press('ArrowRight');
  await expect(packs).toHaveValue('9');
  await packs.fill('12');
  await expect(page.getByText('12 works and is the greatest possible number of packs.')).toBeVisible();
  await page.getByRole('link', { name: 'Guided', exact: true }).click();
  const trees = page.getByRole('region', { name: 'Build the factor trees' });
  for (let i = 0; i < 4; i++) await trees.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(trees.getByText(/Shared: 2 . 2 . 3 = 12/)).toBeVisible();
  await expect(trees.getByText(/12 packs use everything/)).toBeVisible();
  await expect(trees.locator('.hcf-tree')).toHaveCount(2);
  const matches = [['2', '2', '3'], ['2', '3', '2']];
  for (const [index, tree] of (await trees.locator('.hcf-tree').all()).entries()) {
    await expect(tree.locator('.hcf-match text')).toHaveText(matches[index]);
    await expect(tree.locator('math')).toBeVisible();
  }
  await trees.getByRole('button', { name: 'Previous' }).click();
  await trees.getByRole('button', { name: 'Restart' }).click();
  await expect(trees.getByText(/Step 1 of 5/)).toBeVisible();
  await page.getByRole('link', { name: 'Practise', exact: true }).click();
  await page.getByLabel('Greatest number of packs').fill('0');
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByRole('status')).toContainText('positive whole number');
  await page.getByLabel('Greatest number of packs').fill('3');
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByRole('status')).toContainText('Both totals must divide evenly');
  await page.getByLabel('Greatest number of packs').fill('6');
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByRole('status')).toContainText('3 naartjies and 5 juice boxes');
  await page.getByRole('link', { name: 'Apply', exact: true }).click();
  await page.getByLabel(/Your explanation/).fill('Six does not divide 40.');
  await page.getByText('Show the model solution').click();
  await expect(page.getByText(/The HCF of 24 and 40 is 8/)).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel('Greatest number of packs')).toHaveValue('6');
  await page.goForward();
  await expect(page.getByLabel(/Your explanation/)).toHaveValue('Six does not divide 40.');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('studio visual review covers home, pathway and lessons across breakpoints', async ({ page }, info) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires explicit review-preview flag');
  test.setTimeout(150_000);
  await page.route('https://**', route => route.abort());
  await useWholeNumbersPathway(page);
  const student = '/dashboard/student';
  const topic = student + '/learning/topic/' + topicCode;
  const section = topic + '?lesson=G9-NUM-WHOLE-HCF-LCM&section=T1-WN-04';
  const pages = [
    ['home', student, '[data-testid="student-primary-action"]'],
    ['learn', student + '/learning', '#continue-learning-heading'],
    ['topic', topic, '#wn-map-heading'],
    ['discover', section, '#hcf-packs'],
    ['guided', section + '&step=understand', '#hcf-tree-title'],
    ['practise', section + '&step=guided', '#hcf-answer'],
    ['apply', section + '&step=application', '#hcf-explanation'],
  ] as const;
  const exceptions: string[] = [];
  page.on('pageerror', error => exceptions.push(error.name));
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  for (const [name, url, selector] of pages) {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await expect(page.locator(selector)).toBeVisible();
    if (name === 'guided') {
      for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next', exact: true }).click();
    }
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    for (const [width, height] of [[1440, 900], [1024, 768], [768, 1024], [390, 844], [360, 800], [320, 640]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => window.scrollTo(0, 0));
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), name + ' at ' + width).toBeLessThanOrEqual(width);
      if ([1440, 768, 390].includes(width)) {
        await page.screenshot({ path: info.outputPath(name + '-' + width + '.jpg'), animations: 'disabled', quality: 86 });
      }
      if (width === 390) {
        for (const dark of [false, true]) {
          await page.evaluate(value => document.documentElement.classList.toggle('dark', value), dark);
          const violations = await page.evaluate(async () => {
            const { axe } = window as typeof window & { axe: typeof import('axe-core') };
            const results = await axe.run('main', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] });
            return results.violations.map(rule => [rule.id, rule.nodes.map(node => node.target)]);
          });
          expect.soft(violations, name + (dark ? ' dark' : ' light')).toEqual([]);
          if (dark && ['guided', 'home', 'learn'].includes(name)) {
            await page.screenshot({ path: info.outputPath(name + '-dark-390.jpg'), animations: 'disabled', quality: 86 });
          }
        }
        await page.evaluate(() => document.documentElement.classList.remove('dark'));
      }
    }
  }
  expect(exceptions).toEqual([]);
});

test('lesson alias keeps a valid stage, example and existing practice context', async ({ page }) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires explicit review-preview flag');
  await useWholeNumbersPathway(page);
  await page.goto('/dashboard/student/learning/topic/WHOLE-NUMBERS/lesson/G9-NUM-WHOLE-HCF-LCM?section=T1-WN-04&step=examples&example=1&question=q1&retentionCheck=r1');
  const examples = page.getByRole('group', { name: 'Choose a worked example' });
  await expect(examples.getByRole('button', { name: '2' })).toHaveAttribute('aria-pressed', 'true');
  await examples.getByRole('button', { name: '3' }).click();
  await page.reload();
  await expect(examples.getByRole('button', { name: '3' })).toHaveAttribute('aria-pressed', 'true');
  const href = await page.getByRole('link', { name: 'Open recorded practice' }).getAttribute('href');
  const url = new URL(href!, page.url());
  expect(url.pathname).toBe('/dashboard/student/learning/activity/ACT.STUDIO.2');
  expect(Object.fromEntries(url.searchParams)).toMatchObject({ skill: 'G9-NUM-WHOLE-HCF-LCM', section: 'T1-WN-04', question: 'q1', retentionCheck: 'r1' });
});
