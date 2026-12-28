import { expect as playwrightExpect, test, type Page } from '@playwright/test';

const expect = playwrightExpect.configure({ timeout: 20_000 });

async function mockFormulaTopic(
  page: Page,
  topicCode: string,
  topicName: string,
  skillEntries: ReadonlyArray<readonly [string, string, string]>,
  { term = 2, lessonAvailable = true } = {},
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
  const topic = { topicCode, topicName, topicDescription: `${topicName} term 2 topic.`, areaName: 'Mathematics', term, skills };
  const map = {
    topicCode,
    topicName,
    term,
    baseline: { status: 'available' },
    endline: { status: 'unavailable' },
    skills: skillEntries.map(([skillCode, skillName, activityCode]) => ({
      skillCode,
      skillName,
      skillDescription: `${skillName} practice`,
      lessonAvailable,
      activityCode,
      practiceStatus: 'not_started',
      practiceAttempted: false,
      skillEvidenceState: null,
      skillEvidenceAt: null,
    })),
  };
  const journey = {
    term,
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

  await mockFormulaTopic(page, 'ALGEBRAIC-EXPRESSIONS', 'Algebraic expressions', [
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

  await mockFormulaTopic(page, 'ALGEBRAIC-EQUATIONS', 'Algebraic equations', [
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

  await mockFormulaTopic(page, 'FUNCTIONS-RELATIONSHIPS', 'Functions and relationships', [
    ['G9.FUNC.INPUT_OUTPUT', 'Inputs and outputs', 'ACT.FN.1'],
    ['G9.FUNC.RULE_FROM_TABLE', 'Rules from tables', 'ACT.FN.2'],
  ]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard/student/learning/topic/FUNCTIONS-RELATIONSHIPS?lesson=G9.FUNC.INPUT_OUTPUT&section=T2-FN-01', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Section 1 of 3')).toBeVisible();
  await page.getByRole('button', { name: /Reverse/i }).click();
  await expect(page.getByText(/Reverse undoes \+3 FIRST, then ÷2!/i)).toBeVisible();
  await assertWcagAndMobileClean(page, 'Functions');

  await mockFormulaTopic(page, 'LINEAR-GRAPHS', 'Graphs', [
    ['G9.GRAPH.CARTESIAN_PLANE', 'Cartesian plane', 'ACT.GR.1'],
    ['G9.GRAPH.GRADIENT', 'Gradient', 'ACT.GR.2'],
    ['G9.GRAPH.X_INTERCEPT', 'Intercepts', 'ACT.GR.3'],
  ]);
  await page.goto('/dashboard/student/learning/topic/LINEAR-GRAPHS?lesson=G9.GRAPH.GRADIENT&section=T2-GR-02', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Section 2 of 4')).toBeVisible();
  await expect(page.locator('.od-math-board .MafsView')).toBeVisible();
  await assertWcagAndMobileClean(page, 'Linear Graphs');

  await page.goto('/dashboard/student/learning/topic/LINEAR-GRAPHS?lesson=G9.GRAPH.CARTESIAN_PLANE&section=T2-GR-01', { waitUntil: 'domcontentloaded' });
  await page.getByText('Read a whole journey', { exact: true }).press('Enter');
  const journeyGraph = page.getByRole('figure', { name: /Distance from home rises/ });
  await expect(journeyGraph).toBeVisible();
  await expect(journeyGraph.locator('.MafsView')).toBeVisible();
  await page.getByText('Read the notation and check the conditions', { exact: true }).press('Enter');
  await expect(page.locator('details[open] .int-math-box math')).toBeVisible();
  await assertWcagAndMobileClean(page, 'Whole-journey graph');

  await mockFormulaTopic(page, 'GEOMETRY-OF-STRAIGHT-LINES', 'Geometry of straight lines', [
    ['G9-GEOM-LINES-REASONS', 'Straight lines and parallel lines', 'ACT.GL.1'],
  ]);
  await page.goto('/dashboard/student/learning/topic/GEOMETRY-OF-STRAIGHT-LINES?lesson=G9-GEOM-LINES-REASONS&section=T2-GL-02', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Section 2 of 3')).toBeVisible();
  await page.getByRole('button', { name: /U · Co-interior/i }).click();
  await expect(page.getByText(/U-shape: Co-interior angles SUM TO 180°/i)).toBeVisible();
  await assertWcagAndMobileClean(page, 'Straight Lines');
});

test('Packet 06A algebra lesson moves from intuition and faded examples to bank practice and transfer', async ({ page }, testInfo) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires pathway flag');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const topic = 'ALGEBRAIC-EXPRESSIONS';
  const skill = 'G9.ALG.FACTOR.DOTS';
  await mockFormulaTopic(page, topic, 'Algebraic expressions', [[skill, 'Difference of two squares', 'ACT.DOTS']]);

  const section = 'T2-AE-09';
  const route = '/dashboard/student/learning/topic/' + topic + '?' + new URLSearchParams({ lesson: skill, section });
  const id = '7a880000-0000-4000-8000-000000000006';
  let bankAvailable = true;
  let assessed = false;
  await page.route('**/rest/v1/rpc/get_my_independent_practice_catalogue', (request) => request.fulfill({
    json: bankAvailable ? [{ topicCode: topic, topicName: 'Algebraic expressions', term: 2,
      skills: [{ skillCode: skill, skillName: 'Difference of two squares', levels: ['routine'] }] }] : [],
  }));
  await page.route('**/rest/v1/rpc/start_my_independent_practice', (request) => {
    expect(request.request().postDataJSON()).toMatchObject({ p_topic: topic, p_skill: skill, p_difficulty: 1 });
    return request.fulfill({ json: id });
  });
  await page.route('**/rest/v1/rpc/get_my_independent_practice', (request) => request.fulfill({ json: {
    id, topicCode: topic, topicName: 'Algebraic expressions', limit: 2, position: 1, complete: false,
    counts: { presented: 1, answered: Number(assessed) },
    question: {
      id, prompt: 'Factorise \\(x^2-121\\).', marks: 1, type: 'factorised_expression', options: null, difficulty: 1,
      cognitive: 'routine', skillCode: skill, skillName: 'Difference of two squares', topicCode: topic, figure: null,
      reason: 'focus', hints: [], hasNextHint: false,
    },
    feedback: assessed ? {
      attemptId: id, answer: '(x-11)^2', status: 'incorrect', assisted: false,
      misconceptionCode: 'ALG_DOTS_AS_BINOMIAL_SQUARE', solution: 'Multiply the factors with opposite signs.',
    } : null,
  } }));
  await page.route('**/functions/v1/evaluate-learning-attempt', (request) => {
    assessed = true;
    return request.fulfill({ json: { attempt_id: id, evaluation: {
      status: 'incorrect', misconceptionMatches: [{ code: 'ALG_DOTS_AS_BINOMIAL_SQUARE' }],
    } } });
  });

  await page.goto(route, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Find the area left over' })).toBeVisible();
  await page.getByRole('button', { name: 'x² + 16', exact: true }).press('Enter');
  await expect(page.getByText('Sum of squares never splits', { exact: false })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Read the formula' })).toBeVisible();
  await assertWcagAndMobileClean(page, 'Packet 06A Discover');
  await page.screenshot({ path: testInfo.outputPath('discover-phone.png'), fullPage: true });

  await page.getByRole('link', { name: 'Work through examples' }).click();
  await page.getByRole('button', { name: 'Show first step' }).click();
  await page.getByRole('button', { name: /Example 2/ }).click();
  await expect(page.getByRole('heading', { name: 'Rewrite each term as a square' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Write the sum and difference' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Compare the next step' }).click();
  await expect(page.getByRole('heading', { name: 'Write the sum and difference' })).toBeVisible();
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.screenshot({ path: testInfo.outputPath('guided-tablet.png') });
  await page.setViewportSize({ width: 390, height: 844 });

  await page.getByRole('link', { name: 'Practise', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Open recorded practice' }).first()).toHaveAttribute('href', /ACT.DOTS.*section=T2-AE-09/);
  await page.getByRole('link', { name: 'Start question-bank practice' }).click();
  await expect(page.getByText('Lesson focus')).toContainText('Special products and trinomials');
  await expect(page.getByRole('combobox', { name: 'Skill', exact: true })).toHaveValue(skill);
  await page.getByRole('button', { name: 'Start practice' }).click();
  await expect(page.getByRole('heading', { name: /Factorise/ })).toBeVisible();
  await page.getByRole('textbox', { name: 'Your answer' }).fill('(x-11)^2');
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByText(/Always check your factors by multiplying back/)).toBeVisible();
  await expect(page.getByText('Multiply the factors with opposite signs.')).toBeHidden();
  await page.getByText('Show worked explanation').click();
  await expect(page.getByText('Multiply the factors with opposite signs.')).toBeVisible();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByText(/Always check your factors by multiplying back/)).toBeVisible();
  await expect(page.getByText('Independent attempt', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try a follow-up' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to lesson' }).click();
  await expect(page).toHaveURL(/section=T2-AE-09&step=practise/);

  await page.getByRole('link', { name: 'Apply what you learnt' }).click();
  await page.setViewportSize({ width: 1440, height: 1050 });
  await expect(page.getByRole('heading', { name: 'Compare two picture frames' })).toBeVisible();
  await expect(page.getByText('The second is larger', { exact: false })).toBeHidden();
  await page.getByText('Compare your reasoning').click();
  await expect(page.getByText('The second is larger', { exact: false })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('apply-desktop.png') });
  await page.getByRole('link', { name: 'Find a bank problem-solving question' }).click();
  await expect(page.getByRole('combobox', { name: 'Thinking level' })).toHaveValue('problem_solving');
  await expect(page.getByRole('button', { name: 'Start practice' })).toBeDisabled();
  await page.getByRole('link', { name: 'Back to lesson' }).click();
  await expect(page).toHaveURL(/section=T2-AE-09&step=apply/);

  bankAvailable = false;
  await page.goto(route + '&step=practise', { waitUntil: 'domcontentloaded' });
  await page.getByRole('link', { name: 'Start question-bank practice' }).click();
  await expect(page.getByRole('heading', { name: 'No reviewed questions for this skill yet' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to lesson' })).toBeVisible();
});

test('Packet 06A negative exponents explains the formula and respects pathway availability', async ({ page }) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires pathway flag');
  await page.setViewportSize({ width: 390, height: 844 });
  const entries = [['G9-EXP-NEGATIVE-SCI', 'Zero and negative exponents', 'ACT.NEGATIVE']] as const;
  await mockFormulaTopic(page, 'EXPONENTS', 'Exponents', entries, { term: 1 });
  const route = '/dashboard/student/learning/topic/EXPONENTS?lesson=G9-EXP-NEGATIVE-SCI&section=T1-EXP-03';
  await page.goto(route, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Read the pattern backwards' })).toBeVisible();
  await page.getByRole('button', { name: 'Base 3' }).press('Enter');
  await page.getByRole('button', { name: '3^0', exact: true }).press('Enter');
  await expect(page.getByText('Dividing 3 by 3 gives 1.')).toBeVisible();
  await expect(page.getByText('Zero is excluded', { exact: false })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Read the formula' }).locator('..').locator('math').first()).toBeVisible();
  await page.getByRole('link', { name: 'Apply', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Compare two water samples' })).toBeVisible();

  await mockFormulaTopic(page, 'EXPONENTS', 'Exponents', entries, { term: 1, lessonAvailable: false });
  await page.goto(route, { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Reviewed explanation for Zero and negative exponents.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Read the pattern backwards' })).toHaveCount(0);
});


test('advanced fraction equation rejects the excluded root after a faded step', async ({ page }, testInfo) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires pathway flag');
  await page.setViewportSize({ width: 820, height: 1180 });
  await mockFormulaTopic(page, 'ALGEBRAIC-EQUATIONS', 'Algebraic equations', [
    ['G9.EQN.FRACTIONS', 'Equations with fractions', 'ACT.EQ.3'],
  ]);
  const route = '/dashboard/student/learning/topic/ALGEBRAIC-EQUATIONS?lesson=G9.EQN.FRACTIONS&section=T2-EQ-03&step=guided';
  await page.goto(route, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Example 4/ }).press('Enter');
  await expect(page).toHaveURL(/example=3/);
  await expect(page.getByRole('heading', { name: 'Start with the original denominator' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Reject the excluded candidate' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Compare the next step' }).press('Enter');
  await page.getByRole('button', { name: 'Show next step' }).press('Enter');
  await expect(page.getByText('gives zero divided by zero', { exact: false })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('advanced-example-tablet.png'), fullPage: true });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: /Example 4/ })).toHaveAttribute('aria-pressed', 'true');
});
