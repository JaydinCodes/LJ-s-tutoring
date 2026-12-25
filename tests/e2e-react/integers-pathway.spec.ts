import { expect as playwrightExpect, test, type Page } from '@playwright/test';

const expect = playwrightExpect.configure({ timeout: 20_000 });
const topicCode = 'INTEGERS';
const integerSkills = [
  ['G9-NUM-INTEGERS-OPERATIONS', 'Integer operations', 'ACT.INT.1'],
  ['G9-NUM-INTEGERS-POWERS-ROOTS', 'Integer powers and roots', 'ACT.INT.2'],
] as const;

async function setupIntegersMocks(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({
      role: 'student',
      email: 'integers.review@projectodysseus.test',
    }));
  });

  const skills = integerSkills.map(([skillCode, skillName, activityCode]) => ({
    skillCode,
    skillName,
    skillDescription: `${skillName} practice`,
    activityCode,
    content: {
      title: skillName,
      learningObjective: `Build fluency in ${skillName.toLowerCase()}.`,
      explanation: `Reviewed explanation for ${skillName}.`,
      workedExample: `1. Check the signs.\n2. Calculate the value.`,
    },
  }));

  const topic = {
    topicCode,
    topicName: 'Integers',
    topicDescription: 'Signed numbers, integer laws, powers and roots.',
    areaName: 'Numbers',
    term: 1,
    skills,
  };
  const map = {
    topicCode,
    topicName: 'Integers',
    term: 1,
    baseline: { status: 'available' },
    endline: { status: 'unavailable' },
    skills: integerSkills.map(([skillCode, skillName, activityCode], idx) => ({
      skillCode,
      skillName,
      skillDescription: `${skillName} practice`,
      lessonAvailable: true,
      activityCode,
      practiceStatus: idx === 0 ? 'in_progress' : 'not_started',
      practiceAttempted: idx === 0,
      skillEvidenceState: null,
      skillEvidenceAt: null,
    })),
  };
  const journey = {
    term: 1,
    contentAvailable: true,
    context: { selectedTopicCode: topicCode },
    primary: {
      action: 'explore_topic',
      topicCode,
      title: 'Integers',
      description: 'Explore signed numbers, laws, powers and roots.',
      route: `/dashboard/student/learning/topic/${topicCode}`,
      reasonCodes: [],
    },
    currentTopic: { topicCode, topicName: 'Integers', status: 'learning_in_progress' },
    topics: [{ topicCode, topicName: 'Integers', status: 'learning_in_progress', topicMasteryStatus: null, reasonCodes: [], lastUpdatedAt: '2026-12-25T00:00:00.000Z', contentAvailable: true, availableAssessmentTypes: [], focusSkillCode: null }],
    alternatives: [],
    prerequisiteRecommendation: null,
    lastProgressAt: '2026-12-25T00:00:00.000Z',
  };

  await page.route('https://fonts.googleapis.com/**', (route) => route.abort());
  await page.route('**/rest/v1/rpc/**', async (route) => {
    const rpc = route.request().url().split('/').pop() ?? '';
    const answers: Record<string, unknown> = {
      get_my_grade9_learning_topic: topic,
      get_my_grade9_learning_catalogue: [{ ...topic, skills: skills.map((s) => ({ ...s, hasExplanation: true })) }],
      get_my_grade9_term1_topic_learning_map: map,
      get_my_grade9_term1_learning_journey: journey,
      get_my_approved_learning_video_resources: [],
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

test('Integers formula-first pathway replaces legacy shell and works across all 4 sections + a11y', async ({ page }) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires pathway flag');
  await setupIntegersMocks(page);

  await page.goto(`/dashboard/student/learning/topic/${topicCode}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Explore Integers' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your learning path', exact: true })).toHaveCount(0);
  await expect(page.getByText('Baseline assessment', { exact: true })).toBeVisible();
  await expect(page.getByText('Endline assessment', { exact: true })).toBeVisible();

  // Section 1: Number line
  await page.getByRole('link', { name: /Addition and subtraction/i }).click();
  await expect(page.getByText('Section 1 of 4')).toBeVisible();
  await expect(page.getByText('Subtracting a negative flips direction right')).toBeVisible();
  await page.getByRole('link', { name: /See formula & examples/i }).click();
  await expect(page.getByRole('heading', { name: 'Direction & opposites' })).toBeVisible();
  await expect(page.locator('math mtable')).toBeVisible();
  await page.getByRole('button', { name: 'Show first step' }).click();
  await page.getByRole('link', { name: 'Practise', exact: true }).click();
  await page.getByText('Hint', { exact: true }).click();
  await expect(page.getByText('Rewrite')).toBeVisible();
  await page.getByRole('link', { name: 'Apply', exact: true }).click();
  await expect(page.getByText(/below sea level/i).first()).toBeVisible();

  // Section 2: Sign matrix
  await page.goto(`/dashboard/student/learning/topic/${topicCode}?lesson=G9-NUM-INTEGERS-OPERATIONS&section=T1-INT-02`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Divide (÷)' }).click();
  await expect(page.getByText('Same signs → positive (+)')).toBeVisible();

  // Section 3: BODMAS stepper
  await page.goto(`/dashboard/student/learning/topic/${topicCode}?lesson=G9-NUM-INTEGERS-OPERATIONS&section=T1-INT-03`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '4. Add' }).click();
  await expect(page.getByText('Finish addition/subtraction last.')).toBeVisible();

  // Section 4: Brackets, powers & cube roots + mobile overflow + axe-core WCAG 2.2 AA
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/dashboard/student/learning/topic/${topicCode}?lesson=G9-NUM-INTEGERS-POWERS-ROOTS&section=T1-INT-04`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByText(/Opposite values/i)).toBeVisible();
  await page.getByRole('button', { name: 'Square & cube roots' }).click();
  await page.getByRole('button', { name: '√(−16)' }).click();
  await expect(page.getByText(/No real number squared/i)).toBeVisible();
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
    expect(violations, `Section 4 ${dark ? 'dark' : 'light'}`).toEqual([]);
  }
});
