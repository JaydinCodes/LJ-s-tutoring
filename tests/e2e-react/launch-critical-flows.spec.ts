import { expect, test, type Page } from '@playwright/test';
import { mockMarkingReview } from './marking-review-fixture';

type SmokeRole = 'admin' | 'ngo_partner' | 'parent' | 'student' | 'tutor';

function mockEmail(role: SmokeRole) {
  return `${role === 'ngo_partner' ? 'ngo' : role}.e2e@projectodysseus.test`;
}

const users: Record<SmokeRole, { dashboard: string; heading: string | RegExp }> = {
  admin: {
    dashboard: '/dashboard/admin',
    heading: /Good (morning|afternoon|evening), Admin/,
  },
  ngo_partner: {
    dashboard: '/dashboard/ngo/reports',
    heading: 'Cohort impact',
  },
  parent: {
    dashboard: '/dashboard/parent/reports',
    heading: 'My child',
  },
  student: {
    dashboard: '/dashboard/student',
    heading: /Good (morning|afternoon|evening), Student/,
  },
  tutor: {
    dashboard: '/dashboard/tutor',
    heading: /Good (morning|afternoon|evening), Tutor/,
  },
};

async function loginAs(page: Page, role: SmokeRole) {
  const password = process.env.VITE_E2E_AUTH_PASSWORD ?? test.info().config.webServer?.env?.VITE_E2E_AUTH_PASSWORD;
  if (!password) throw new Error('Configure VITE_E2E_AUTH_PASSWORD for mock login tests.');
  await page.goto('/dashboard/login');
  await page.getByLabel('Email').fill(mockEmail(role));
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(new RegExp(users[role].dashboard.replace(/\//g, '\\/')));
}

test.use({ viewport: { width: 390, height: 900 } });

for (const width of [390, 1440]) {
  test('admin can reach production health guidance at ' + width + 'px', async ({ page, baseURL }) => {
    if (!baseURL) throw new Error('Playwright baseURL is required');
    const appOrigin = new URL(baseURL).origin;
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript((email) => {
      window.localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({ role: 'admin', email }));
    }, mockEmail('admin'));
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      return url.origin === appOrigin ? route.continue() : route.abort();
    });
    await page.goto('/dashboard/admin/ops-runbook', { waitUntil: 'domcontentloaded' });

    await expect(page.getByRole('heading', { name: 'Production service health' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('link', { name: 'Latest uptime checks' })).toHaveAttribute('href', /\/actions\/workflows\/uptime-check\.yml$/);
    await expect(page.getByRole('link', { name: 'Open uptime incidents' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Incident response and recovery' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}


for (const width of [390, 1440]) {
  test(`admin batch release previews and gates reviewed content at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 960 });
    await page.addInitScript((email) => window.localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({ role: 'admin', email })), mockEmail('admin'));
    const applied: Record<string, unknown>[] = [];
    await page.route('**/rest/v1/rpc/**', async (route) => {
      const name = route.request().url().split('/').at(-1);
      let payload: unknown = [];
      if (name === 'get_learning_content_catalog') payload = { items: [], skills: [], misconceptions: [] };
      if (name === 'get_learning_activity_content_catalog') payload = { activities: [] };
      if (name === 'release_grade9_term1_content') {
        const request = route.request().postDataJSON() as Record<string, unknown>;
        if (request.p_apply) applied.push(request);
        payload = { applied: request.p_apply, fingerprint: request.p_include_formal ? 'formal-pack' : 'practice-pack', lessons: 19, practice_questions: 76, activities: 19, formal_questions: request.p_include_formal ? 258 : 0, formal_forms: request.p_include_formal ? 17 : 0, forms_published: 0 };
      }
      await route.fulfill({ json: payload });
    });
    await page.goto('/dashboard/admin/learning-content');
    const section = page.getByRole('region', { name: 'Grade 9 Term 1 publication' });
    const publish = section.getByRole('button', { name: 'Publish reviewed pack', exact: true });
    await expect(publish).toBeDisabled({ timeout: 15_000 });
    await section.getByLabel('Instructional academic review reference').fill('Reviewed instructional pack fixture');
    await section.getByRole('button', { name: 'Preview release', exact: true }).click();
    await expect(section.getByLabel('Publication preview')).toContainText('76');
    await expect(publish).toBeEnabled();
    await page.screenshot({ path: testInfo.outputPath(`batch-release-${width}.png`) });
    const bounds = await section.evaluate((element) => ({ width: element.clientWidth, scroll: element.scrollWidth }));
    expect(bounds.scroll).toBeLessThanOrEqual(bounds.width);
    page.once('dialog', (dialog) => void dialog.accept());
    await publish.click();
    await expect(section.getByRole('status')).toContainText('Published 19 lessons, 76 practice questions and 19 activities');
    expect(applied).toHaveLength(1);
    expect(applied[0]).toMatchObject({ p_include_formal: false, p_expected_fingerprint: 'practice-pack' });
    await section.getByLabel('Include formal assessments').check();
    await section.getByRole('button', { name: 'Preview release', exact: true }).click();
    await expect(section.getByLabel('Publication preview')).toContainText('258');
    await expect(publish).toBeDisabled({ timeout: 15_000 });
    await section.getByLabel('Comprehensive formal academic sign-off reference').fill('Independent formal review fixture');
    await expect(publish).toBeDisabled({ timeout: 15_000 });
    await section.getByRole('button', { name: 'Preview release', exact: true }).click();
    await expect(publish).toBeEnabled();
  });
}

test('public homepage loads', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: /Project Odysseus/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Great minds aren’t born. They’re developed/i })).toBeVisible();
  await expect(page.getByRole('link', { name: /Start your learning journey/i }).first()).toBeVisible();
});

test('legacy role URLs open the portal sign-in flow on phone and desktop', async ({ page }, testInfo) => {
  for (const [pathname, width] of [['/admin/roster', 1440], ['/tutor/schedule', 390], ['/reports/weekly', 390]] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(pathname, { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/dashboard\/login\/?$/);
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`legacy-${pathname.split('/')[1]}-${width}.png`) });
  }
});

test('public tutor bios fit on small screens and the carousel stays put', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('/');

  const selector = page.getByRole('button', { name: 'Show Aaliyah Parker' });
  await selector.click();
  await expect(page.getByRole('link', { name: 'Ask about tutoring support on WhatsApp' })).toHaveCount(0);
  const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Aaliyah Parker' }) });
  const toggle = card.getByRole('button', { name: 'Read tutor bio' });
  await toggle.click();
  const bio = card.getByText(/Aaliyah helps learners see the logic/);
  await expect(bio).toBeVisible();
  const bounds = await bio.evaluate((element) => {
    const text = element.getBoundingClientRect();
    const cardBounds = element.closest('article')!.getBoundingClientRect();
    return { top: text.top, bottom: text.bottom, cardTop: cardBounds.top, cardBottom: cardBounds.bottom };
  });
  expect(bounds.top).toBeGreaterThanOrEqual(bounds.cardTop);
  expect(bounds.bottom).toBeLessThanOrEqual(bounds.cardBottom);
  await page.clock.fastForward(10_000);
  await expect(selector).toHaveAttribute('aria-pressed', 'true');
  await expect(bio).toBeVisible();
  await page.getByRole('button', { name: 'Show Jaydin Morrison' }).click();
  await expect(page.getByRole('button', { name: 'Show Jaydin Morrison' })).toHaveAttribute('aria-pressed', 'true');
});

for (const width of [768, 1440]) {
  test(`opening a tutor bio keeps other cards at their original height at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    const cards = page.locator('#tutors article:visible');
    await expect(cards).toHaveCount(5);
    const card = cards.filter({ has: page.getByRole('heading', { name: 'Nicholas Dreyer' }) });
    const heights = () => cards.evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().height));
    const collapsed = await heights();

    await card.getByRole('button', { name: 'Read tutor bio' }).click();
    await expect(card.getByText(/Nicholas makes Physics feel less abstract/)).toBeVisible();

    const expanded = await heights();
    expect(expanded[1]).toBeGreaterThan(collapsed[1]);
    for (const index of [0, 2, 3, 4]) {
      expect(expanded[index]).toBeCloseTo(collapsed[index], 0);
    }

    await card.getByRole('button', { name: 'Hide tutor bio' }).click();
    await expect(card.getByText(/Nicholas makes Physics feel less abstract/)).toBeHidden();
    await expect.poll(heights).toEqual(collapsed);
  });
}

test('public mobile contact button clears the enquiry form', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const floatingContact = page.getByRole('link', { name: 'Ask about tutoring support on WhatsApp' });
  await expect(floatingContact).toBeVisible();
  await page.locator('#enquiry').scrollIntoViewIfNeeded();
  await expect(floatingContact).toHaveCount(0);
  await expect(page.getByLabel('Your name')).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(floatingContact).toBeVisible();
});

for (const role of Object.keys(users) as SmokeRole[]) {
  test(`${role} can log in and access the correct dashboard`, async ({ page }) => {
    await loginAs(page, role);
    await expect(page.getByRole('heading', { name: users[role].heading }).first()).toBeVisible();
  });
}

test('unauthorized role is blocked from another role dashboard', async ({ page }) => {
  await loginAs(page, 'student');
  await page.goto('/dashboard/admin');
  await expect(page.getByRole('heading', { name: /Access denied/i })).toBeVisible();
  await expect(page.getByText(/requires admin access/i)).toBeVisible();
});

test('student can view and upload assignment work', async ({ page }) => {
  await loginAs(page, 'student');
  await page.goto('/dashboard/student/assignments');
  await expect(page.getByRole('heading', { level: 1, name: 'Assignments' })).toBeVisible();
  await page.getByRole('table').getByRole('link', { name: 'Quadratic Functions Launch Smoke' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Assignment Details' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Quadratic Functions Launch Smoke/i }).first()).toBeVisible();
  await page.getByRole('textbox', { name: /Typed answer/ }).fill('E2E smoke upload answer.');
  await page.getByLabel('Choose submission files').setInputFiles({
    name: 'launch-smoke.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 launch smoke'),
  });
  await page.getByRole('button', { name: /Upload submission/i }).click();
  await expect(page.getByText(/Submission saved|Submission uploaded/i).first()).toBeVisible();
});

test('student safely retries one submission after an ambiguous saved response', async ({ page }) => {
  await loginAs(page, 'student');
  await page.goto('/dashboard/student/assignments');
  await page.getByRole('table').getByRole('link', { name: 'Quadratic Functions Launch Smoke' }).click();

  await page.getByRole('textbox', { name: /Typed answer/ }).fill('Keep this exact payload across the retry.');
  await page.getByLabel('Choose submission files').setInputFiles({
    name: 'retry-once.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 retry once'),
  });
  const confirmation = page.getByText('I understand this will update my existing submission.');
  if (await confirmation.isVisible()) {
    await confirmation.click();
  }

  const submit = page.getByRole('button', { name: /Upload submission|Update submission/i });
  await submit.click();
  await expect(page.getByText(/Connection interrupted after the submission was saved/i).first()).toBeVisible();

  await submit.click();
  await expect(page.getByText(/Submission saved|Submission uploaded|Resubmission saved/i).first()).toBeVisible();
});

test('tutor can approve a submitted assignment for publication', async ({ page }) => {
  const review = await mockMarkingReview(page);
  await loginAs(page, 'tutor');
  await page.goto('/dashboard/tutor/submissions');
  await expect(page.getByRole('heading', { name: 'AI Marking', exact: true })).toBeVisible();
  await page.getByRole('row', { name: /Quadratic Functions Launch Smoke/ }).getByRole('button', { name: 'Review' }).click();
  await page.getByRole('spinbutton', { name: 'Overall mark' }).fill('82');
  await page.getByRole('textbox', { name: 'Learner feedback' }).fill('Strong launch smoke review.');
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(page.getByText('Approved. Ready to publish.')).toBeVisible();
  expect(review.lastAction()).toMatchObject({ p_action: 'approve', p_scores: { overall: 82 }, p_feedback: 'Strong launch smoke review.' });
});

test('admin can review a markbook row and publish an approved result', async ({ page }) => {
  const review = await mockMarkingReview(page, 'approve');
  await loginAs(page, 'admin');
  await page.goto('/dashboard/admin/results');
  await expect(page.getByRole('heading', { name: 'Results', exact: true })).toBeVisible();
  await page.getByRole('row', { name: /Quadratic Functions Launch Smoke/ }).getByRole('link', { name: 'Review' }).click();
  await expect(page.getByRole('heading', { name: 'AI Marking', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Publish results' }).click();
  await expect(page.getByText('Results published.', { exact: true })).toBeVisible();
  expect(review.lastAction()).toMatchObject({ p_action: 'publish' });
});

test('parent can view permitted learner reports', async ({ page }) => {
  await loginAs(page, 'parent');
  await expect(page.getByRole('heading', { name: 'My child' })).toBeVisible();
  await expect(page.getByText('Student E2E').first()).toBeVisible();
  await expect(page.getByText('Quadratic Functions Launch Smoke').first()).toBeVisible();
});

test('NGO partner can view permitted cohort reports', async ({ page }) => {
  await loginAs(page, 'ngo_partner');
  await expect(page.getByRole('heading', { name: 'Cohort impact' })).toBeVisible();
  await expect(page.getByText('ProVision Launch Partner').first()).toBeVisible();
  await expect(page.getByText('Learners').first()).toBeVisible();
  await expect(page.getByText('Withheld', { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText('Some outcomes are withheld because the cohort is below the minimum reporting size.')).toBeVisible();
});

test('logout clears session and protected routes require login again', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await loginAs(page, 'student');
  await page.getByRole('button', { name: /Sign out/i }).first().click();
  await expect(page).toHaveURL(/\/dashboard\/login/);

  await page.goto('/dashboard/student');
  await expect(page).toHaveURL(/\/dashboard\/login/);
  await expect(page.getByRole('heading', { name: 'Dashboard access' })).toBeVisible();
});

test('family feedback rotates without controls and stays readable with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install();
  await page.goto('/');
  const feedback = page.locator('#impact figure');
  await expect(feedback.locator('button')).toHaveCount(0);
  await expect(feedback.getByText('Parent', { exact: true }).first()).toBeVisible();
  await page.clock.fastForward(11000);
  await expect(feedback.getByText('Excellent quality of tutoring')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(feedback.locator('blockquote:visible')).toHaveCount(5);
});

test('a narrow mobile enquiry includes preferred days across contact options', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    Object.defineProperty(window, '__PO_FORMSPREE_ENDPOINT__', { get: () => '/mock-enquiry', set: () => undefined });
  });
  await page.route('**/mock-enquiry', route => route.fulfill({ json: { ok: true } }));
  await page.goto('/');
  const section = page.locator('#enquiry');
  await section.getByRole('button', { name: 'Sunday' }).click();
  await section.getByRole('button', { name: 'Monday' }).click();
  for (const name of ['WhatsApp us', 'Email us']) {
    const href = await section.getByRole('link', { name }).getAttribute('href');
    expect(decodeURIComponent(href ?? '')).toContain('Preferred days: Sunday, Monday');
  }
  expect(await section.locator('form').evaluate(form => form.scrollWidth <= form.clientWidth)).toBe(true);
  await page.getByLabel('Your name').fill('Test Parent');
  await page.getByLabel('Email address').fill('parent@example.test');
  await page.getByLabel('Student grade').selectOption('9');
  await page.locator('#enquiry-message').fill('Maths');
  const sent = page.waitForRequest('**/mock-enquiry');
  await page.getByRole('button', { name: 'Send enquiry' }).click();
  expect((await sent).postDataJSON().message).toBe('Maths\nPreferred days: Sunday, Monday');
  await expect(section.getByRole('button', { name: 'Sunday' })).toHaveAttribute('aria-pressed', 'false');
});
