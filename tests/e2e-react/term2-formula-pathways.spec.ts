import { expect as playwrightExpect, test, type Page } from '@playwright/test';

const expect = playwrightExpect.configure({ timeout: 20_000 });

async function mockTerm2Topic(
  page: Page,
  topicCode: string,
  topicName: string,
  skillEntries: ReadonlyArray<readonly [string, string, string]>,
) {
  await page.addInitScript(() => {
    window.localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({
      role: 'student',
      email: 'term2.review@projectodysseus.test',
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
      workedExample: '1. Inspect structure.\n2. Apply the formula.',
    },
  }));
  const topic = { topicCode, topicName, topicDescription: `${topicName} term 2 topic.`, areaName: 'Term 2', term: 2, skills };
  const map = {
    topicCode,
    topicName,
    term: 2,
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
    term: 2,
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

test('Algebraic Expressions & Equations Term 2 pathways render interactive visualizers and pass mobile + WCAG 2.2 AA', async ({ page }) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires pathway flag');

  await mockTerm2Topic(page, 'ALGEBRAIC-EXPRESSIONS', 'Algebraic expressions', [
    ['G9.ALG.LANGUAGE', 'Algebraic language', 'ACT.AE.1'],
    ['G9.ALG.EXPAND.BINOMIAL', 'Product of two binomials', 'ACT.AE.6'],
    ['G9.ALG.FRACTIONS.SIMPLIFY', 'Simplifying algebraic fractions', 'ACT.AE.11'],
  ]);

  await page.goto('/dashboard/student/learning/topic/ALGEBRAIC-EXPRESSIONS', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Explore Algebraic Expressions' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your learning path', exact: true })).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard/student/learning/topic/ALGEBRAIC-EXPRESSIONS?lesson=G9.ALG.EXPAND.BINOMIAL&section=T2-AE-06', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Section 6 of 11')).toBeVisible();
  await expect(page.getByRole('grid', { name: /2 by 2 binomial area box/i })).toBeVisible();
  await expect(page.getByText(/Middle coeff = 3 \+ \(-2\) = 1/i)).toBeVisible();
  await page.getByRole('link', { name: /See formula & examples/i }).click();
  await expect(page.locator('math mtable')).toBeVisible();
  await assertWcagAndMobileClean(page, 'Algebraic Expressions');

  await mockTerm2Topic(page, 'ALGEBRAIC-EQUATIONS', 'Algebraic equations', [
    ['G9.EQN.MULTI_STEP', 'Multi-step linear equations', 'ACT.EQ.1'],
    ['G9.EQN.EXPONENTIAL', 'Exponential equations', 'ACT.EQ.6'],
  ]);
  await page.goto('/dashboard/student/learning/topic/ALGEBRAIC-EQUATIONS', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Explore Algebraic Equations' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your learning path', exact: true })).toHaveCount(0);

  await page.goto('/dashboard/student/learning/topic/ALGEBRAIC-EQUATIONS?lesson=G9.EQN.EXPONENTIAL&section=T2-EQ-06', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Section 6 of 6')).toBeVisible();
  await page.getByRole('button', { name: '4. Equate exp' }).click();
  await expect(page.getByText(/Check: 3 × 2³ = 3 × 8 = 24/i)).toBeVisible();
  await page.getByRole('link', { name: /See formula & examples/i }).click();
  await expect(page.locator('math mtable')).toBeVisible();
  await assertWcagAndMobileClean(page, 'Algebraic Equations');
});

test('Functions, Linear Graphs, and Straight Lines Term 2 pathways pass SVG interaction, mobile & WCAG 2.2 AA', async ({ page }) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires pathway flag');

  await mockTerm2Topic(page, 'FUNCTIONS-RELATIONSHIPS', 'Functions and relationships', [
    ['G9.FUNC.INPUT_OUTPUT', 'Inputs and outputs', 'ACT.FN.1'],
    ['G9.FUNC.RULE_FROM_TABLE', 'Rules from tables', 'ACT.FN.2'],
  ]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard/student/learning/topic/FUNCTIONS-RELATIONSHIPS?lesson=G9.FUNC.INPUT_OUTPUT&section=T2-FN-01', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Section 1 of 3')).toBeVisible();
  await page.getByRole('button', { name: /Reverse/i }).click();
  await expect(page.getByText(/Reverse undoes \+3 FIRST, then ÷2!/i)).toBeVisible();
  await assertWcagAndMobileClean(page, 'Functions');

  await mockTerm2Topic(page, 'LINEAR-GRAPHS', 'Graphs', [
    ['G9.GRAPH.GRADIENT', 'Gradient', 'ACT.GR.2'],
    ['G9.GRAPH.X_INTERCEPT', 'Intercepts', 'ACT.GR.3'],
  ]);
  await page.goto('/dashboard/student/learning/topic/LINEAR-GRAPHS?lesson=G9.GRAPH.GRADIENT&section=T2-GR-02', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Section 2 of 4')).toBeVisible();
  await expect(page.locator('.od-math-board .MafsView')).toBeVisible();
  await assertWcagAndMobileClean(page, 'Linear Graphs');

  await mockTerm2Topic(page, 'GEOMETRY-OF-STRAIGHT-LINES', 'Geometry of straight lines', [
    ['G9-GEOM-LINES-REASONS', 'Straight lines and parallel lines', 'ACT.GL.1'],
  ]);
  await page.goto('/dashboard/student/learning/topic/GEOMETRY-OF-STRAIGHT-LINES?lesson=G9-GEOM-LINES-REASONS&section=T2-GL-02', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Section 2 of 3')).toBeVisible();
  await page.getByRole('button', { name: /U · Co-interior/i }).click();
  await expect(page.getByText(/U-shape: Co-interior angles SUM TO 180°/i)).toBeVisible();
  await assertWcagAndMobileClean(page, 'Straight Lines');
});
