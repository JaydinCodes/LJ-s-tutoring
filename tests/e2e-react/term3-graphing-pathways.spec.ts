import { expect as playwrightExpect, test, type Page } from '@playwright/test';

const expect = playwrightExpect.configure({ timeout: 20_000 });

async function mockTerm3Topic(
  page: Page,
  topicCode: string,
  topicName: string,
  skillEntries: ReadonlyArray<readonly [string, string, string]>,
) {
  await page.addInitScript(() => {
    window.localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({
      role: 'student',
      email: 'term3.review@projectodysseus.test',
    }));
  });

  const skills = skillEntries.map(([skillCode, skillName, activityCode]) => ({
    skillCode,
    skillName,
    skillDescription: `${skillName} practice`,
    activityCode,
    content: {
      title: skillName,
      learningObjective: `Build fluency in ${skillName.toLowerCase()}.`,
      explanation: `Reviewed explanation for ${skillName}.`,
      workedExample: '1. Inspect structure.\n2. Apply the theorem or formula.',
    },
  }));
  const topic = { topicCode, topicName, topicDescription: `${topicName} term 3 topic.`, areaName: 'Term 3', term: 3, skills };
  const map = {
    topicCode,
    topicName,
    term: 3,
    baseline: { status: 'available' },
    endline: { status: 'unavailable' },
    skills: skillEntries.map(([skillCode, skillName, activityCode]) => ({
      skillCode,
      skillName,
      skillDescription: `${skillName} practice`,
      lessonAvailable: true,
      activityCode,
      practiceStatus: 'not_started',
      practiceAttempted: false,
      skillEvidenceState: null,
      skillEvidenceAt: null,
    })),
  };
  const journey = {
    term: 3,
    availableTerms: [1, 2, 3],
    contentAvailable: true,
    context: { selectedTopicCode: topicCode },
    primary: {
      action: 'explore_topic',
      topicCode,
      title: topicName,
      description: `${topicName} pathway`,
      route: `/dashboard/student/learning/topic/${topicCode}`,
      reasonCodes: [],
    },
    currentTopic: { topicCode, topicName, status: 'learning_in_progress' },
    topics: [{ topicCode, topicName, status: 'learning_in_progress', topicMasteryStatus: null, reasonCodes: [], lastUpdatedAt: '2026-12-26T00:00:00.000Z', contentAvailable: true, availableAssessmentTypes: [], focusSkillCode: null }],
    alternatives: [],
    prerequisiteRecommendation: null,
    lastProgressAt: '2026-12-26T00:00:00.000Z',
  };

  await page.route('https://fonts.googleapis.com/**', (route) => route.abort());
  await page.route('**/rest/v1/rpc/**', async (route) => {
    const rpc = route.request().url().split('/').pop() ?? '';
    const answers: Record<string, unknown> = {
      get_my_grade9_learning_topic: topic,
      get_my_grade9_learning_catalogue: [{ ...topic, skills: skills.map((s) => ({ ...s, hasExplanation: true })) }],
      get_my_grade9_topic_learning_map: map,
      get_my_grade9_term1_topic_learning_map: map,
      get_my_grade9_learning_journey: journey,
      get_my_grade9_term1_learning_journey: journey,
      get_my_approved_learning_video_resources: [],
      set_my_grade9_learning_context: null,
      set_my_grade9_term1_learning_context: null,
      get_my_available_learning_assessments: [],
    };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answers[rpc] ?? null) });
  });
  await page.route('**/rest/v1/student_notifications*', (route) => route.fulfill({ json: [] }));
  await page.route('**/functions/v1/moodle-courses', (route) =>
    route.fulfill({ status: 200, json: { available: false } }),
  );
}

async function assertWcagAndMobileClean(page: Page, label: string) {
  await expect(page.getByText('Equation unavailable.')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  for (const dark of [false, true]) {
    await page.evaluate((value) => document.documentElement.classList.toggle('dark', value), dark);
    const violations = await page.evaluate(async () => {
      const { axe } = window as typeof window & { axe: typeof import('axe-core') };
      const results = await axe.run('main', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] });
      return results.violations.map((rule) => [rule.id, rule.nodes.map((node) => node.target)]);
    });
    expect(violations, `${label} ${dark ? 'dark' : 'light'}`).toEqual([]);
  }
}

test('Term 3 Geometry of 2D Shapes & Area/Perimeter render interactive Mafs boards and pass mobile + WCAG 2.2 AA', async ({ page }) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires pathway flag');

  await mockTerm3Topic(page, 'GEOMETRY-OF-2D-SHAPES', 'Geometry of 2D shapes', [
    ['G9-GEOM-TRIANGLE-EXTERIOR', '2D shapes, congruence & similarity', 'ACT.2D.1'],
  ]);
  await page.goto('/dashboard/student/learning/topic/GEOMETRY-OF-2D-SHAPES', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Explore Geometry of 2D Shapes' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your learning path', exact: true })).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard/student/learning/topic/GEOMETRY-OF-2D-SHAPES?lesson=G9-GEOM-TRIANGLE-EXTERIOR&section=T3-2D-02', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Section 2 of 7')).toBeVisible();
  await expect(page.locator('.od-math-board .MafsView')).toBeVisible();
  await page.getByRole('link', { name: /See formula & examples/i }).click();
  await expect(page.locator('math mtable')).toBeVisible();
  await assertWcagAndMobileClean(page, 'Geometry of 2D Shapes');

  await mockTerm3Topic(page, 'AREA-AND-PERIMETER', 'Area and perimeter', [
    ['G9-MEAS-POLYGON-CIRCLE-SCALE', 'Area, perimeter & circles', 'ACT.AP.1'],
  ]);
  await page.goto('/dashboard/student/learning/topic/AREA-AND-PERIMETER?lesson=G9-MEAS-POLYGON-CIRCLE-SCALE&section=T3-AP-03', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Section 3 of 4')).toBeVisible();
  await expect(page.locator('.od-math-board .MafsView')).toBeVisible();
  await assertWcagAndMobileClean(page, 'Area and Perimeter');
});

test('Term 3 Data Handling & Probability render pure Canvas Chart.js graphs and pass mobile + WCAG 2.2 AA', async ({ page }) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires pathway flag');

  await mockTerm3Topic(page, 'DATA-HANDLING', 'Data handling', [
    ['G9-DATA-DISPERSION-OUTLIERS', 'Data handling & outliers', 'ACT.DH.1'],
  ]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard/student/learning/topic/DATA-HANDLING?lesson=G9-DATA-DISPERSION-OUTLIERS&section=T3-DH-04', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Section 4 of 4')).toBeVisible();
  await expect(page.locator('.od-chart-stage canvas[role="img"]')).toBeVisible();
  await page.getByRole('button', { name: /Truncated axis/i }).click();
  await expect(page.getByText(/Same data — truncated axis exaggerates/i)).toBeVisible();
  await assertWcagAndMobileClean(page, 'Data Handling');

  await mockTerm3Topic(page, 'PROBABILITY', 'Probability', [
    ['G9-PROB-TWO-WAY-TABLE', 'Two-way tables', 'ACT.PR.1'],
    ['G9-PROB-TREE-RELATIVE-FREQ', 'Relative frequency', 'ACT.PR.2'],
  ]);
  await page.goto('/dashboard/student/learning/topic/PROBABILITY?lesson=G9-PROB-TREE-RELATIVE-FREQ&section=T3-PR-03', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Section 3 of 3')).toBeVisible();
  await expect(page.locator('.od-chart-stage canvas[role="img"]')).toBeVisible();
  await page.getByRole('button', { name: '+200 rolls' }).click();
  await expect(page.getByText(/Large n: experimental rate settles close/i)).toBeVisible();
  await assertWcagAndMobileClean(page, 'Probability');
});


test('Packet 06B shows a keyboard-operable Pythagoras proof, concept-check feedback and chart data', async ({ page }, testInfo) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires pathway flag');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockTerm3Topic(page, 'GEOMETRY-OF-2D-SHAPES', 'Geometry of 2D shapes', [
    ['G9-GEOM-TRIANGLE-EXTERIOR', 'Triangles', 'ACT.TRIANGLES'],
  ]);
  await page.goto('/dashboard/student/learning/topic/GEOMETRY-OF-2D-SHAPES?lesson=G9-GEOM-TRIANGLE-EXTERIOR&section=T3-2D-07', { waitUntil: 'domcontentloaded' });
  await page.getByText('Pythagoras for a right triangle').press('Enter');
  await page.getByRole('button', { name: '5 cm and 12 cm' }).press('Enter');
  await expect(page.getByText('The central square has area 169 cm² and side 13 cm.', { exact: false })).toBeVisible();
  const proof = page.locator('details').filter({ hasText: 'Pythagoras for a right triangle' });
  await expect(proof.locator('math').first()).toBeVisible();
  await assertWcagAndMobileClean(page, 'Pythagoras extension');
  await page.screenshot({ path: testInfo.outputPath('pythagoras-phone.png'), fullPage: true });

  await page.getByRole('link', { name: 'Practise', exact: true }).click();
  const check = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Quick concept check', exact: true }) }).last();
  await expect(check.getByText('15 cm.', { exact: false })).toBeHidden();
  await check.getByText('Compare your working').press('Enter');
  await expect(check.getByText('15 cm.', { exact: false })).toBeVisible();

  await mockTerm3Topic(page, 'DATA-HANDLING', 'Data handling', [
    ['G9-DATA-DISPERSION-OUTLIERS', 'Data and outliers', 'ACT.DATA'],
  ]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/dashboard/student/learning/topic/DATA-HANDLING?lesson=G9-DATA-DISPERSION-OUTLIERS&section=T3-DH-03', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Pie chart', exact: true }).press('Enter');
  await page.getByText('Read the chart data', { exact: true }).press('Enter');
  const row = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Taxi' }) });
  await expect(row.getByRole('cell', { name: '108', exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('chart-data-desktop.png'), fullPage: true });
});


test('construction and data investigation present practical tasks before solutions', async ({ page }, testInfo) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires pathway flag');
  await page.setViewportSize({ width: 390, height: 844 });
  await mockTerm3Topic(page, 'GEOMETRY-OF-2D-SHAPES', 'Geometry of 2D shapes', [
    ['G9-GEOM-TRIANGLE-EXTERIOR', 'Triangles', 'ACT.TRIANGLES'],
  ]);
  await page.goto('/dashboard/student/learning/topic/GEOMETRY-OF-2D-SHAPES?lesson=G9-GEOM-TRIANGLE-EXTERIOR&section=T3-2D-05&step=apply', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Build two triangles from the same three lengths' })).toBeVisible();
  await expect(page.getByText('SSS fixes their shape and size.', { exact: false })).toBeHidden();
  await page.getByText('Compare your reasoning', { exact: true }).press('Enter');
  await expect(page.getByText('SSS fixes their shape and size.', { exact: false })).toBeVisible();
  await assertWcagAndMobileClean(page, 'Triangle construction');
  await page.screenshot({ path: testInfo.outputPath('triangle-construction-phone.png'), fullPage: true });

  await mockTerm3Topic(page, 'DATA-HANDLING', 'Data handling', [
    ['G9-DATA-DISPERSION-OUTLIERS', 'Data and outliers', 'ACT.DATA'],
  ]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/dashboard/student/learning/topic/DATA-HANDLING?lesson=G9-DATA-DISPERSION-OUTLIERS&section=T3-DH-04&step=apply', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Plan, graph and report a small study' })).toBeVisible();
  await page.getByText('Compare your reasoning', { exact: true }).click();
  await expect(page.getByText('The path-side sample limits', { exact: false })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('data-study-desktop.png'), fullPage: true });
});
