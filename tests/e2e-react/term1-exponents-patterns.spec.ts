import { expect as playwrightExpect, test, type Page } from '@playwright/test';

const expect = playwrightExpect.configure({ timeout: 20_000 });

async function mockTopic(
  page: Page,
  topicCode: string,
  topicName: string,
  skillEntries: ReadonlyArray<readonly [string, string, string]>,
) {
  await page.addInitScript(() => {
    window.localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({
      role: 'student',
      email: 'term1.review@projectodysseus.test',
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
      workedExample: '1. Inspect the structure.\n2. Apply the formula.',
    },
  }));
  const topic = { topicCode, topicName, topicDescription: `${topicName} term 1 topic.`, areaName: 'Term 1', term: 1, skills };
  const map = {
    topicCode,
    topicName,
    term: 1,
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
    term: 1,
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
    topics: [{ topicCode, topicName, status: 'learning_in_progress', topicMasteryStatus: null, reasonCodes: [], lastUpdatedAt: '2026-12-25T00:00:00.000Z', contentAvailable: true, availableAssessmentTypes: [], focusSkillCode: null }],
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

test('Exponents formula-first pathway replaces legacy shell and passes mobile + WCAG 2.2 AA', async ({ page }) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires pathway flag');
  await mockTopic(page, 'EXPONENTS', 'Exponents', [
    ['G9-EXP-LAWS-EXTENDED', 'Exponential form and laws', 'ACT.EXP.1'],
    ['G9-EXP-NEGATIVE-SCI', 'Zero and negative exponents', 'ACT.EXP.2'],
    ['G9-EXP-SCI-NOTATION-EXTENSION', 'Scientific notation', 'ACT.EXP.3'],
  ]);

  await page.goto('/dashboard/student/learning/topic/EXPONENTS', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Explore Exponents' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your learning path', exact: true })).toHaveCount(0);
  await expect(page.getByText('Baseline assessment', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: /Zero and negative exponents/i }).click();
  await expect(page.getByText('Section 3 of 4')).toBeVisible();
  await page.getByRole('button', { name: 'Base 3' }).click();
  await expect(page.getByText(/Each step down divides by 3/i)).toBeVisible();
  await page.getByRole('link', { name: /See formula & examples/i }).click();
  await expect(page.locator('math mtable')).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard/student/learning/topic/EXPONENTS?lesson=G9-EXP-SCI-NOTATION-EXTENSION&section=T1-EXP-04', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Earth–Sun' }).click();
  await expect(page.getByText('150 000 000 km')).toBeVisible();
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
    expect(violations, `Exponents ${dark ? 'dark' : 'light'}`).toEqual([]);
  }
});

test('Numeric & Geometric Patterns pathway replaces legacy shell and passes mobile + WCAG 2.2 AA', async ({ page }) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires pathway flag');
  await mockTopic(page, 'NUMERIC-GEOMETRIC-PATTERNS', 'Numeric and geometric patterns', [
    ['G9-PAT-NUMERIC-STRUCTURE', 'Recognising numeric patterns', 'ACT.PAT.1'],
    ['G9-PAT-GEOMETRIC-VISUAL', 'Visual growing patterns', 'ACT.PAT.2'],
    ['G9-PAT-GENERAL-RULE', 'General rules and justification', 'ACT.PAT.3'],
  ]);

  await page.goto('/dashboard/student/learning/topic/NUMERIC-GEOMETRIC-PATTERNS', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Explore Numeric and Geometric Patterns' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your learning path', exact: true })).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('link', { name: /Visual growing patterns/i }).click();
  await expect(page.getByText('Section 2 of 3')).toBeVisible();
  await expect(page.getByRole('img', { name: /Step 3 tile diagram/i })).toBeVisible();
  await expect(page.getByRole('table', { name: /Step position and tile count/i })).toBeVisible();

  await page.goto('/dashboard/student/learning/topic/NUMERIC-GEOMETRIC-PATTERNS?lesson=G9-PAT-GENERAL-RULE&section=T1-PAT-03', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText(/Target 50 is impossible/i)).toBeVisible();
  await page.getByRole('link', { name: /See formula & examples/i }).click();
  await expect(page.locator('math mtable')).toBeVisible();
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
    expect(violations, `Patterns ${dark ? 'dark' : 'light'}`).toEqual([]);
  }
});
