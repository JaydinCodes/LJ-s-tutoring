import { expect, test } from '@playwright/test';

const metrics = ['independent', 'first', 'hints', 'unanswered', 'unfinishedActivity', 'afterInstruction',
  'transfer', 'baseline', 'endline', 'retention', 'remediation'];
const empty = { status: 'empty', learners: 0, observations: 0, value: null };
const sparse = { status: 'insufficient', learners: null, observations: null, value: null };
const supported = { status: 'available', learners: 12, observations: 14, value: 64.3 };

test('admin filters curriculum coverage and opens the flagged question version', async ({ page }, testInfo) => {
  test.slow();
  page.setDefaultTimeout(30_000);
  await page.setViewportSize({ width: 390, height: 900 });
  await page.addInitScript(() => window.localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({
    role: 'admin', email: 'admin.e2e@projectodysseus.test',
  })));
  await page.route('**/rest/v1/rpc/**', async (route) => {
    const name = route.request().url().split('/').at(-1);
    if (name === 'get_admin_progress_reports') {
      await route.fulfill({ json: { students: [], ngoReports: [], summary: {} } });
      return;
    }
    if (name === 'get_admin_grade9_educational_quality') {
      const { p_term: term, p_days: days } = route.request().postDataJSON();
      const whole = { code: 'WHOLE-NUMBERS', name: 'Whole Numbers', baselineForms: 0, endlineForms: 0, unpublishedForms: 3 };
      const topic = term === 1 ? whole : { ...whole, code: 'ALGEBRAIC-EXPRESSIONS', name: 'Algebraic expressions' };
      await route.fulfill({ json: {
        term, days, grade: 'Grade 9', subject: 'Mathematics', minimumLearners: 10, topics: [topic],
        skills: [{
          code: term === 1 ? 'G9-NUM-WHOLE-HCF-LCM' : 'G9.ALG.DISTRIBUTIVE',
          title: term === 1 ? 'Factors and multiples' : 'Distributive law', topicCode: topic.code,
          theory: 'draft', objective: true, workedExample: true, misconceptionNote: false, guided: 0,
          diagram: false, practice: 4, application: 0, formats: 1, duplicatePrompts: 0,
          cognitive: [0, 2, 2, 0], pendingQuestions: 2, missingPrerequisites: 1, baselineForms: 0, endlineForms: 0,
          measures: { ...Object.fromEntries(metrics.map((metric) => [metric, empty])), first: sparse, hints: supported },
          misconceptions: [],
        }],
        questions: term === 1 ? [{
          versionId: 'abcd0000-0000-4000-8000-000000000001', itemCode: 'Q.G9.PRACTICE.HCF', version: 2,
          skillCode: 'G9-NUM-WHOLE-HCF-LCM', prompt: 'Find the highest common factor of 12 and 18.',
          signals: ['high_hints'], first: sparse, hints: supported, unanswered: empty,
        }] : [],
      } });
      return;
    }
    if (name === 'get_learning_content_catalog') {
      await route.fulfill({ json: { items: [], skills: [], misconceptions: [], total: 0 } });
      return;
    }
    if (name === 'get_learning_activity_content_catalog') {
      await route.fulfill({ json: { activities: [] } });
      return;
    }
    if (name === 'get_academic_question_review') {
      expect(route.request().postDataJSON()).toMatchObject({ p_version: 'abcd0000-0000-4000-8000-000000000001' });
      await route.fulfill({ json: {
        id: 'abcd0000-0000-4000-8000-000000000001',
        itemId: 'abcd0000-0000-4000-8000-000000000002',
        itemCode: 'Q.G9.PRACTICE.HCF',
        reviewStatus: 'approved',
        versionNumber: 2,
        primarySkill: 'G9-NUM-WHOLE-HCF-LCM',
        primarySkillId: 'abcd0000-0000-4000-8000-000000000003',
        supportingSkillIds: [],
        misconceptionIds: [],
        prompt: 'Find the highest common factor of 12 and 18.',
        answerConfig: { type: 'numeric', accepted: ['6'] },
        marks: 1,
        difficulty: 2,
        activityType: 'independent_practice',
        cognitiveLevel: 'routine',
        representation: 'symbolic',
        calculatorPolicy: 'not_allowed',
        reasoningClassification: 'procedural',
        solution: '6',
        sourceTier: 'Odysseus_authored',
        sourceNotes: null,
        academicMemo: null,
        materialChangeNote: null,
        hints: [],
        approvalErrors: [],
        source: null,
        clearance: null,
        reviewHistory: [],
        revisions: [{ id: 'abcd0000-0000-4000-8000-000000000001', number: 2, status: 'approved', note: null }],
      } });
      return;
    }
    await route.fulfill({ json: {} });
  });
  await page.goto('/dashboard/admin/reports');
  await page.getByRole('link', { name: 'Educational quality', exact: true }).click({ timeout: 90_000 });
  await expect(page.getByRole('heading', { name: 'Educational quality', exact: true })).toBeVisible({ timeout: 90_000 });
  await page.locator('summary').filter({ hasText: 'Factors and multiples' }).click({ timeout: 30_000 });
  await expect(page.getByText('64.3% from 14 observations across 12 learners', { exact: true })).toBeVisible();
  await expect(page.getByText('Insufficient data (fewer than 10 learners)', { exact: true })).toBeVisible();
  await expect(page.getByText('Add higher-order questions in unfamiliar contexts')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Inspect theory' })).toHaveAttribute('href',
    '/dashboard/admin/learning-content?skill=G9-NUM-WHOLE-HCF-LCM#skill-content');
  await page.screenshot({ path: testInfo.outputPath('educational-quality-phone.png'), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 900 });
  const updatedWindow = page.waitForResponse((response) => response.url().endsWith('/get_admin_grade9_educational_quality')
    && response.request().postDataJSON()?.p_days === 30);
  await page.getByRole('combobox', { name: /Evidence window/ }).selectOption('30');
  await updatedWindow;
  await page.getByRole('combobox', { name: /^Term/ }).selectOption('2');
  await expect(page.getByRole('heading', { name: 'Algebraic expressions' })).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: testInfo.outputPath('educational-quality-desktop.png'), fullPage: true });
  await page.getByRole('combobox', { name: /^Term/ }).selectOption('1');
  await page.getByRole('link', { name: 'Inspect question version' }).click();
  await expect(page).toHaveURL(/learning-content\?.*version=abcd0000-0000-4000-8000-000000000001/);
  await expect(page.getByLabel('Search questions')).toHaveValue('Q.G9.PRACTICE.HCF', { timeout: 90_000 });
  await expect(page.getByRole('region', { name: 'Question review' }).getByRole('heading', { name: 'Q.G9.PRACTICE.HCF', exact: true })).toBeVisible({ timeout: 30_000 });
});
