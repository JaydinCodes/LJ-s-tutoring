import { expect, test } from '@playwright/test';

const session = '7a880000-0000-4000-8000-000000000001';
const question = '7a880000-0000-4000-8000-000000000002';
const topic = 'ALGEBRAIC-EXPRESSIONS';
const skill = 'G9.ALG.FACTOR.DOTS';

test('learner configures, checks and finishes independent practice at phone width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 932 });
  await page.addInitScript(() => window.localStorage.setItem('project-odysseus:e2e-auth',
    JSON.stringify({ role: 'student', email: 'student.e2e@projectodysseus.test' })));
  let answered = false;
  let hintOpened = false;
  let complete = false;
  const current = () => ({
    id: session, topicCode: topic, topicName: 'Algebraic Expressions', limit: 2, position: 1, complete,
    counts: { presented: 1, answered: Number(answered), correct: Number(answered), incorrect: 0, needsReview: 0, checking: 0, hinted: Number(answered && hintOpened) },
    question: complete ? null : {
      id: question, prompt: 'Factorise \(x^2 - 16\).', marks: 1, type: 'factorised_expression',
      options: null, difficulty: 1, cognitive: 'routine', skillCode: skill, skillName: 'Difference of two squares',
      topicCode: topic, figure: null, reason: 'focus', hasNextHint: !hintOpened,
      hints: hintOpened ? [{ id: 'hint', level: 1, prompt: 'Write each term as a square.' }] : [],
    },
    feedback: answered && !complete ? {
      attemptId: 'attempt', answer: '(x+4)(x-4)', status: 'correct', solution: '\(x^2-4^2=(x-4)(x+4)\)',
    } : null,
  });
  await page.route('**/rest/v1/rpc/**', async (route) => {
    const name = route.request().url().split('/').at(-1);
    if (name === 'get_my_independent_practice_catalogue') return route.fulfill({ json: [{
      topicCode: 'INTEGERS', topicName: 'Integers', term: 1,
      skills: [{ skillCode: 'G9-NUM-INTEGERS-OPERATIONS', skillName: 'Integer operations', levels: ['routine'] }],
    }, {
      topicCode: topic, topicName: 'Algebraic Expressions', term: 2,
      skills: [{ skillCode: skill, skillName: 'Difference of two squares', levels: ['routine'] }],
    }, {
      topicCode: 'LINEAR-GRAPHS', topicName: 'Linear graphs', term: 3,
      skills: [{ skillCode: 'G9.GRAPH.GRADIENT', skillName: 'Gradient', levels: ['routine'] }],
    }, {
      topicCode: 'SURFACE-AREA-AND-VOLUME', topicName: 'Surface area and volume', term: 4,
      skills: [{ skillCode: 'G9.VOL.VOLUME_SCALING', skillName: 'Volume and scaling', levels: ['routine'] }],
    }] });
    if (name === 'start_my_independent_practice') {
      expect(route.request().postDataJSON()).toMatchObject({ p_skill: skill, p_count: 2, p_cognitive: 'routine' });
      return route.fulfill({ json: session });
    }
    if (name === 'open_my_independent_practice_hint') hintOpened = true;
    if (name === 'advance_my_independent_practice') complete = true;
    return route.fulfill({ json: name?.includes('independent_practice') ? current() : [] });
  });
  await page.route('**/functions/v1/evaluate-learning-attempt', (route) => {
    expect(route.request().postDataJSON()).toMatchObject({
      p_practice_session_id: session, p_position: 1, p_question_version_id: question,
      p_response: { answer: '(x+4)(x-4)' },
    });
    answered = true;
    return route.fulfill({ json: { attempt_id: 'attempt', attempt_status: 'evaluated' } });
  });

  await page.goto(`/dashboard/student/learning/practice?topic=${topic}&skill=${skill}`, { waitUntil: 'commit' });
  await expect(page.getByRole('combobox', { name: 'Skill', exact: true })).toHaveValue(skill, { timeout: 60_000 });
  const termChoice = page.getByRole('combobox', { name: 'Term', exact: true });
  await expect(termChoice.getByRole('option')).toHaveCount(4);
  await termChoice.selectOption('4');
  await expect(page.getByRole('combobox', { name: 'Topic', exact: true })).toHaveValue('SURFACE-AREA-AND-VOLUME');
  await termChoice.selectOption('2');
  await page.getByRole('combobox', { name: 'Skill', exact: true }).selectOption(skill);
  await page.getByRole('combobox', { name: 'Questions', exact: true }).selectOption('2');
  await page.getByRole('combobox', { name: 'Thinking level', exact: true }).selectOption('routine');
  await page.getByRole('button', { name: 'Start practice' }).click();
  await expect(page.getByRole('heading', { name: /Factorise/ })).toBeVisible();
  await expect(page.getByText('Worked explanation')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show a hint' }).click();
  await expect(page.getByText('Write each term as a square.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Your answer' }).fill('(x+4)(x-4)');
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByRole('heading', { name: 'Answer correct' })).toBeVisible();
  await expect(page.getByText('Worked explanation')).toBeVisible();
  await page.getByText('Picture the idea').click();
  const concept = page.getByRole('img', { name: /algebra tiles/ });
  await expect(concept).toBeVisible();
  await expect(concept).toHaveJSProperty('naturalWidth', 900);
  await page.reload({ waitUntil: 'commit' });
  await expect(page.getByRole('heading', { name: 'Answer correct' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Practice complete' })).toBeVisible();
  await expect(page.getByText('1 answered · 1 correct · 0 to revisit')).toBeVisible();
  expect(await page.locator('.learning-practice').evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(390);
});

test('learner browses worksheet prompts by topic and page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 932 });
  await page.addInitScript(() => window.localStorage.setItem('project-odysseus:e2e-auth',
    JSON.stringify({ role: 'student', email: 'student.e2e@projectodysseus.test' })));
  const topics = [{ code: topic, name: 'Algebraic Expressions', term: 2, total: 25 }];
  await page.route('**/rest/v1/rpc/get_my_grade9_worksheet_questions', (route) => {
    const input = route.request().postDataJSON() as { p_topic?: string; p_page: number };
    if (input.p_page > 1) expect(input.p_topic).toBe(topic);
    const questions = input.p_page > 1 ? [{ id: 'last', prompt: 'Expand \\(4(x+7)\\).', topic: 'Algebraic Expressions' }]
      : Array.from({ length: 24 }, (_, index) => ({ id: String(index), prompt: `Expand \\(${index + 2}(x+1)\\).`, topic: 'Algebraic Expressions' }));
    return route.fulfill({ json: { total: 25, topics, questions } });
  });

  await page.goto('/dashboard/student/learning/practice?view=worksheets', { waitUntil: 'commit' });
  const worksheet = page.getByRole('region', { name: 'Worksheet questions', exact: true });
  await expect(worksheet.getByRole('listitem')).toHaveCount(24, { timeout: 60_000 });
  await worksheet.getByRole('combobox', { name: 'Topic' }).selectOption(topic);
  await worksheet.getByRole('button', { name: 'Next questions' }).click();
  await expect(worksheet.getByText('Showing 25–25 of 25')).toBeVisible();
  await expect(worksheet.getByRole('listitem')).toHaveCount(1);
  await expect(worksheet.getByRole('button', { name: 'Next questions' })).toBeDisabled();
  await expect(worksheet.getByRole('textbox', { name: 'Your answer' })).toHaveCount(0);
  await expect(worksheet.getByText('Worked explanation')).toHaveCount(0);
});

test('Grade 9 practice explains eligibility and service errors', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('project-odysseus:e2e-auth',
    JSON.stringify({ role: 'student', email: 'student.e2e@projectodysseus.test' })));
  let worksheetAttempts = 0;
  await page.route('**/rest/v1/rpc/get_my_independent_practice_catalogue', (route) =>
    route.fulfill({ status: 403, json: { code: '42501', message: 'not_authorized' } }));
  await page.route('**/rest/v1/rpc/get_my_grade9_worksheet_questions', (route) => {
    worksheetAttempts += 1;
    return route.fulfill(worksheetAttempts === 1
      ? { status: 503, json: { code: 'PGRST002', message: 'Service unavailable' } }
      : { json: { total: 1, topics: [], questions: [{ id: 'q', prompt: 'Find the value of 3 + 8.', topic: null }] } });
  });

  await page.goto('/dashboard/student/learning/practice', { waitUntil: 'commit' });
  await expect(page.getByRole('heading', { name: 'Grade 9 practice is unavailable for this account' })).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole('button', { name: 'Retry' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Worksheet questions' }).click();
  await expect(page.getByText('The practice service could not load this page. Try again in a moment.')).toBeVisible();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByText('Find the value of 3 + 8.')).toBeVisible();
});
