import { expect as playwrightExpect, test, type Page } from '@playwright/test';

const expect = playwrightExpect.configure({ timeout: 20_000 });

async function mockTerm4Topic(
  page: Page,
  topicCode: string,
  topicName: string,
  skillEntries: ReadonlyArray<readonly [string, string, string]>,
) {
  await page.addInitScript(() => {
    window.localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({
      role: 'student',
      email: 'term4.review@projectodysseus.test',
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
      workedExample: '1. Inspect structure.\n2. Apply the formula or coordinate rule.',
    },
  }));
  const topic = { topicCode, topicName, topicDescription: `${topicName} term 4 topic.`, areaName: 'Term 4', term: 4, skills };
  const map = {
    topicCode,
    topicName,
    term: 4,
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
    term: 4,
    availableTerms: [1, 2, 3, 4],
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

test('Term 4 Geometry of 3D Objects & Surface Area/Volume render interactive 3D Canvas & Chart.js visuals cleanly on mobile + WCAG 2.2 AA', async ({ page }) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires pathway flag');

  await mockTerm4Topic(page, 'GEOMETRY-OF-3D-OBJECTS', 'Geometry of 3D objects', [
    ['G9.3D.PLATONIC_NETS', 'Platonic solids, curved surfaces, and nets', 'ACT.3D.1'],
  ]);
  await page.goto('/dashboard/student/learning/topic/GEOMETRY-OF-3D-OBJECTS', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Explore Geometry of 3D Objects' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your learning path', exact: true })).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard/student/learning/topic/GEOMETRY-OF-3D-OBJECTS?lesson=G9.3D.PLATONIC_NETS&section=T4-3D-01', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Section 1 of 3')).toBeVisible();
  await expect(page.locator('.od-math-board canvas[role="img"]')).toBeVisible();
  await page.getByRole('button', { name: 'Dodecahedron' }).click();
  await expect(page.getByText(/Dodecahedron: Regular pentagons · Euler invariant = 2/i)).toBeVisible();
  await page.getByRole('link', { name: /See formula & examples/i }).click();
  await expect(page.locator('math mtable')).toBeVisible();
  await assertWcagAndMobileClean(page, 'Geometry of 3D Objects');

  await mockTerm4Topic(page, 'SURFACE-AREA-AND-VOLUME', 'Surface area and volume of 3D objects', [
    ['G9.VOL.UNITS_SURFACE_AREA', 'Units and surface area', 'ACT.SV.1'],
    ['G9.VOL.VOLUME_SCALING', 'Volume and dimensional scaling', 'ACT.SV.2'],
  ]);
  await page.goto('/dashboard/student/learning/topic/SURFACE-AREA-AND-VOLUME?lesson=G9.VOL.VOLUME_SCALING&section=T4-SV-04', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Section 4 of 4')).toBeVisible();
  await expect(page.locator('.od-chart-stage canvas[role="img"]')).toBeVisible();
  await expect(page.getByText(/All 3 dimensions ×2: surface area ×4, volume ×8/i)).toBeVisible();
  await assertWcagAndMobileClean(page, 'Surface Area and Volume');
});

test('Term 4 Transformation Geometry renders interactive Mafs coordinate boards and passes mobile + WCAG 2.2 AA', async ({ page }) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires pathway flag');

  await mockTerm4Topic(page, 'TRANSFORMATION-GEOMETRY', 'Transformation geometry', [
    ['G9.TRANS.RIGID_MOTIONS', 'Reflections, translations, and rotations', 'ACT.TR.1'],
    ['G9.TRANS.IDENTIFY_RULE', 'Identifying transformation rules', 'ACT.TR.2'],
    ['G9.TRANS.ENLARGEMENT_SCALE', 'Enlargements, reductions, and scale effects', 'ACT.TR.3'],
  ]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard/student/learning/topic/TRANSFORMATION-GEOMETRY?lesson=G9.TRANS.RIGID_MOTIONS&section=T4-TR-01', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Section 1 of 6')).toBeVisible();
  await expect(page.locator('.od-math-board .MafsView')).toBeVisible();
  await page.getByRole('button', { name: 'Line y = x' }).click();
  await assertWcagAndMobileClean(page, 'Transformation Geometry Reflection');

  await page.goto('/dashboard/student/learning/topic/TRANSFORMATION-GEOMETRY?lesson=G9.TRANS.IDENTIFY_RULE&section=T4-TR-04', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Section 4 of 6')).toBeVisible();
  await expect(page.locator('.od-math-board .MafsView')).toBeVisible();
  await page.getByRole('button', { name: 'Reveal rule' }).click();
  await expect(page.getByRole('button', { name: 'Hide rule' })).toBeVisible();
  await assertWcagAndMobileClean(page, 'Transformation Geometry Identify');
});


test('cube net practical gives physical and model-based instructions with a hidden comparison', async ({ page }) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires pathway flag');
  await page.setViewportSize({ width: 390, height: 844 });
  await mockTerm4Topic(page, 'GEOMETRY-OF-3D-OBJECTS', 'Geometry of 3D objects', [
    ['G9.3D.PLATONIC_NETS', 'Platonic solids, curved surfaces, and nets', 'ACT.3D.1'],
  ]);
  await page.goto('/dashboard/student/learning/topic/GEOMETRY-OF-3D-OBJECTS?lesson=G9.3D.PLATONIC_NETS&section=T4-3D-03&step=apply', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Fold and test a cube net' })).toBeVisible();
  await expect(page.getByText('D closes the cube opposite B.', { exact: false })).toBeHidden();
  await page.getByText('Compare your reasoning', { exact: true }).press('Enter');
  await expect(page.getByText('D closes the cube opposite B.', { exact: false })).toBeVisible();
  await page.getByRole('link', { name: 'Discover', exact: true }).click();
  await expect(page.getByRole('slider', { name: /Fold net into 3D solid/ })).toBeVisible();
});
