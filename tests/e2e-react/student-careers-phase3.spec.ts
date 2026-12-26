import { expect, test, type Page } from '@playwright/test';

async function loginAsStudent(page: Page) {
  const password = process.env.VITE_E2E_AUTH_PASSWORD ?? test.info().config.webServer?.env?.VITE_E2E_AUTH_PASSWORD;
  if (!password) throw new Error('Configure VITE_E2E_AUTH_PASSWORD for mock login tests.');
  await page.goto('/dashboard/login');
  await page.getByLabel('Email').fill('student.e2e@projectodysseus.test');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/dashboard\/student\/?$/);
}

async function expectNoHorizontalOverflow(page: Page) {
  const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, page: document.documentElement.scrollWidth }));
  expect(dimensions.page).toBeLessThanOrEqual(dimensions.viewport);
}

async function capture(page: Page, name: string) {
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ fullPage: true, path: test.info().outputPath(`${name}.png`) });
}

async function captureViewport(page: Page, name: string) {
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: test.info().outputPath(`${name}.png`) });
}

test('expanded catalogue supports sector, field, vocational pathway and subject search on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAsStudent(page);
  await page.goto('/dashboard/student/careers?view=worlds');
  await expect(page.getByText(/Explore 1\d{2} careers/)).toBeVisible();
  await page.getByRole('button', { name: /Beauty and Personal Care/ }).click();
  await expect(page.getByRole('heading', { name: 'Fields in Beauty and Personal Care' })).toBeVisible();
  await page.getByRole('button', { name: /Nails, beauty and skincare/ }).click();
  await expect(page).toHaveURL(/field=nailsAndBeauty/);
  await page.getByRole('button', { name: /^Nail Technician/ }).click();
  await expect(page.getByRole('heading', { name: 'Nail Technician' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'School subjects to consider' })).toContainText('Business Studies');
  await expect(page.getByRole('link', { name: 'Shiloh Training' })).toHaveAttribute('href', /shilohtraining\.co\.za/);
  await expect(page.getByRole('link', { name: 'College of Cape Town' })).toBeVisible();
  await expect.poll(() => page.locator('img[src$="/nail-technician-400.webp"]').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expectNoHorizontalOverflow(page);
  await captureViewport(page, 'mobile-nail-technician');

  await page.getByRole('button', { name: 'Open My Future Plan' }).click();
  await page.getByRole('tab', { name: /Study routes/ }).click();
  await expect(page.getByRole('tabpanel').getByRole('link', { name: 'Shiloh Training' })).toBeVisible();

  await page.goto('/dashboard/student/careers?view=worlds');
  await page.getByLabel('Search careers').fill('call centre');
  await page.getByLabel('Explore by subject').selectOption('Computer Applications Technology');
  await page.getByRole('button', { name: /^Contact Centre Agent/ }).click();
  await expect(page.getByRole('heading', { name: 'Contact Centre Agent' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Edge Training' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('student dashboard opens the illustrated study guide on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await loginAsStudent(page);
  await page.getByRole('link', { name: 'Open Careers and Study' }).click();
  await expect(page).toHaveURL(/view=study/);
  await expect(page.getByRole('heading', { name: 'Study options', exact: true })).toBeVisible();
  const banner = page.locator('img[src$="/study-hero-400.webp"]');
  await expect.poll(() => banner.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(banner).toHaveAttribute('srcset', /400w.*960w/);
  await page.getByLabel('Search public universities').fill('UCT');
  await expect(page.getByText('1 of 26 public universities')).toBeVisible();
  const universityLink = page.getByRole('link', { name: 'University of Cape Town', exact: true });
  await expect(universityLink).toHaveAttribute('href', 'https://www.uct.ac.za/');
  await universityLink.scrollIntoViewIfNeeded();
  await expect.poll(() => page.locator('img[src$="/universities/uct.webp"]').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: 'Routes into study', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Routes into university study' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Study route pages' }).getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Showing 7–12 of 12 routes')).toBeFocused();
  await page.getByLabel('Starting point').selectOption('Vocational study');
  await expect(page.getByText('2 of 12 routes')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: 'Short courses', exact: true }).click();
  await page.getByRole('navigation', { name: 'Short course pages' }).getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Showing 7 of 7 short courses')).toBeFocused();
  await page.getByLabel('Skill area').selectOption('Data and technology');
  await expect(page.getByText('2 of 7 short courses')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.goto('/dashboard/student/careers?view=career&career=registered-nurse');
  await expect(page.getByRole('heading', { name: 'Registered Nurse' })).toBeVisible();
  await expect.poll(() => page.locator('img[src$="/registered-nurse-400.webp"]').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expectNoHorizontalOverflow(page);
  await captureViewport(page, 'mobile-career-artwork');
});

test('wide Careers hero and illustrated directories stay bounded as learners browse', async ({ page }) => {
  await page.setViewportSize({ width: 1900, height: 1050 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await loginAsStudent(page);
  await page.goto('/dashboard/student/careers');
  const hero = page.locator('.discovery-home-hero');
  await expect(hero.getByRole('heading', { name: 'Let’s explore your future together.' })).toBeVisible();
  const heroArt = hero.locator('img');
  await expect.poll(() => heroArt.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  expect((await heroArt.boundingBox())?.width).toBeCloseTo((await hero.boundingBox())?.width ?? 0, 0);
  expect((await heroArt.boundingBox())?.width).toBeGreaterThan(1000);
  await captureViewport(page, 'wide-careers-hero');

  await hero.getByRole('button', { name: 'Browse careers' }).click();
  await page.getByRole('button', { name: 'Browse all careers' }).click();
  const careerResults = page.locator('.discovery-career-results');
  const careersPager = page.getByRole('navigation', { name: 'Career results pages' });
  await expect(careerResults.getByRole('article')).toHaveCount(6);
  expect((await careerResults.locator('img').first().boundingBox())?.width).toBeGreaterThanOrEqual(140);
  await captureViewport(page, 'wide-career-results');
  await careersPager.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText(/Showing 7–12 of .* careers/)).toBeFocused();
  await expect(careerResults.getByRole('article')).toHaveCount(6);
  await page.getByLabel('Search careers').fill('call centre');
  await expect(careerResults.getByRole('button', { name: /^Contact Centre Agent/ })).toBeVisible();

  await page.goto('/dashboard/student/careers?view=study');
  const universities = page.getByRole('list', { name: 'Public university results' });
  const universityPager = page.getByRole('navigation', { name: 'University results pages' });
  const firstUniversity = universities.getByRole('link').first();
  await expect(firstUniversity).toHaveAccessibleName('Cape Peninsula University of Technology');
  await expect(universities.getByRole('listitem')).toHaveCount(6);
  expect((await firstUniversity.locator('img').boundingBox())?.width).toBeGreaterThan(260);
  await capture(page, 'wide-university-cards');
  await universityPager.getByRole('button', { name: 'Next' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Showing 7–12 of 26 public universities')).toBeFocused();
  await expect(firstUniversity).toHaveAccessibleName('Rhodes University');
  await universityPager.getByRole('button', { name: 'Previous' }).click();
  await expect(firstUniversity).toHaveAccessibleName('Cape Peninsula University of Technology');
  await universityPager.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Main location').selectOption('Western Cape');
  await expect(universities.getByRole('link', { name: 'University of the Western Cape' })).toBeVisible();
  await expect(universityPager).toHaveCount(0);
  await page.getByLabel('Search public universities').fill('no matching university');
  await expect(page.getByText('No universities match those filters.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear university filters' }).click();
  await expect(firstUniversity).toHaveAccessibleName('Cape Peninsula University of Technology');
  await expect(page.getByLabel('Search public universities')).toBeFocused();

  for (const [width, height, name] of [[768, 1024, 'tablet'], [320, 740, 'narrow-phone']] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    expect((await firstUniversity.boundingBox())?.y).toBeLessThan(height);
    await capture(page, `${name}-university-cards`);
  }
  await page.getByRole('heading', { name: 'Public university directory' }).evaluate(heading => heading.scrollIntoView());
  await captureViewport(page, 'phone-university-directory');
  await page.getByRole('button', { name: 'Colleges and providers' }).click();
  await expect(page).toHaveURL(/section=providers/);
  await expect(page.getByRole('heading', { name: 'Providers in your Careers catalogue' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('desktop Careers journey supports discovery, detail, pathway and saved careers', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await loginAsStudent(page);
  await page.goto('/dashboard/student/careers');
  await expect(page.getByRole('heading', { level: 1, name: 'Careers' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Let’s explore your future together.' })).toBeVisible();
  await capture(page, 'desktop-home');

  await page.getByRole('button', { name: /Discover with Odie/ }).click();
  await expect(page).toHaveURL(/view=compass/);
  await expect(page.getByRole('heading', { name: 'Odie’s Career Compass' })).toBeVisible();
  await page.getByRole('button', { name: 'Solving problems' }).click();
  await page.getByRole('button', { name: /Continue/ }).click();
  await page.getByRole('button', { name: /See career ideas/ }).click();
  await expect(page.getByRole('heading', { name: 'Your career ideas' })).toBeVisible();
  await capture(page, 'desktop-compass');

  await page.getByRole('button', { name: /Explore career/ }).first().click();
  await expect(page).toHaveURL(/view=career/);
  await expect(page.getByRole('button', { name: 'Open My Future Plan' })).toBeVisible();
  // The address bar can change before React replaces the compass results.
  const careerTitle = await page.getByRole('heading', { level: 2 }).first().innerText();
  expect(careerTitle.trim()).not.toBe('');
  await capture(page, 'desktop-career-detail');
  await page.getByRole('button', { name: /Save career/ }).click();
  await expect(page.getByRole('button', { name: /Saved career/ })).toBeVisible();
  await page.getByRole('button', { name: 'Open My Future Plan' }).click();
  await page.getByRole('tab', { name: /Entry requirements/ }).click();
  await expect(page.getByText('Could I meet the requirements?', { exact: true })).toBeVisible();
  await expect(page.getByText('Missing results', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Not currently eligible', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: careerTitle })).toBeVisible();
  await capture(page, 'desktop-pathway');

  await page.getByRole('tab', { name: /Career overview/ }).click();
  await page.getByRole('button', { name: 'Ask Odie' }).click();
  const desktopOdie = page.getByRole('dialog', { name: 'Odie career assistant' });
  await expect(desktopOdie).toBeVisible();
  const desktopPanel = await desktopOdie.boundingBox();
  expect(desktopPanel?.x).toBeGreaterThan(700);
  expect(desktopPanel?.width).toBeLessThanOrEqual(640);
  await captureViewport(page, 'desktop-viewport-odie-assistant');
  await desktopOdie.getByRole('button', { name: 'Close Odie' }).click();

  await page.goBack();
  await expect(page).toHaveURL(/view=career/);
  await page.goForward();
  await expect(page).toHaveURL(/view=pathway/);

  await page.getByRole('button', { name: 'Career overview', exact: true }).click();
  await page.getByRole('button', { name: 'Explore careers' }).click();
  await page.getByRole('button', { name: 'Careers home' }).click();
  await expect(page.getByRole('heading', { name: 'Your saved careers' })).toBeVisible();
  await expect(page.getByText(careerTitle, { exact: true }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your saved careers' })).toBeVisible();
  await expect(page.getByText(careerTitle, { exact: true }).first()).toBeVisible();
  await page.goto('/dashboard/student/careers?view=worlds');
  await expect(page.getByRole('heading', { name: 'Explore career worlds' })).toBeVisible();
  await capture(page, 'desktop-career-worlds');
});

test('Compass skip preserves answers and Odie suggestions remain editable drafts', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAsStudent(page);
  await page.goto('/dashboard/student/careers?view=compass');
  await page.getByRole('button', { name: 'Solving problems' }).click();
  await page.getByRole('button', { name: /Continue/ }).click();
  await page.getByRole('button', { name: 'Skip this question' }).click();
  await expect(page.getByRole('heading', { name: 'Your career ideas' })).toBeVisible();

  await page.goto('/dashboard/student/careers');
  await expect(page.getByText('Solving problems', { exact: true })).toBeVisible();
  const suggestion = page.getByRole('button', { name: 'What does a software developer actually do?' });
  await suggestion.click();
  const dialog = page.getByRole('dialog', { name: 'Odie career assistant' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Message')).toHaveValue('What does a software developer actually do?');
  await expect(dialog.getByTestId('odie-career-transcript')).not.toContainText('What does a software developer actually do?');

  const mobilePanel = await dialog.boundingBox();
  expect(mobilePanel?.x).toBe(0);
  expect(mobilePanel?.width).toBe(390);
  await captureViewport(page, 'mobile-viewport-odie-assistant');
});

test('mobile Careers screens are intentional, keyboard reachable and overflow-free', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAsStudent(page);
  const screens = [
    ['home', '/dashboard/student/careers', 'Let’s explore your future together.'],
    ['compass', '/dashboard/student/careers?view=compass', 'Odie’s Career Compass'],
    ['career-worlds', '/dashboard/student/careers?view=worlds', 'Explore career worlds'],
    ['career-detail', '/dashboard/student/careers?view=career&career=software-developer', 'Software Developer'],
    ['pathway', '/dashboard/student/careers?view=pathway&career=software-developer', 'Software Developer'],
  ] as const;
  for (const [name, url, heading] of screens) {
    await page.goto(url);
    await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible({ timeout: 15_000 });
    await captureViewport(page, `mobile-viewport-${name}`);
    await capture(page, `mobile-${name}`);
  }

  await page.goto('/dashboard/student/careers');
  await expect(page.getByRole('button', { name: /Discover with Odie/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Browse careers' })).toBeVisible();
  const worldsHeadingBox = await page.getByRole('heading', { name: 'Explore career worlds' }).boundingBox();
  expect(worldsHeadingBox?.y).toBeLessThan(844);

  await page.goto('/dashboard/student/careers?view=worlds');
  const search = page.getByLabel('Search careers');
  await search.focus();
  await expect(search).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(search).not.toBeFocused();
  await expect(page.getByTestId('student-mobile-navigation')).toBeVisible();

  await page.setViewportSize({ width: 768, height: 1024 });
  for (const [, url, heading] of screens) {
    await page.goto(url);
    await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible({ timeout: 15_000 });
    await expectNoHorizontalOverflow(page);
  }

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/dashboard/student/careers?view=pathway&career=software-developer');
  const panels = page.getByRole('tabpanel');
  await expect(panels).toHaveCount(1);
  const primaryAction = page.getByTestId('pathway-primary-action');
  const primaryActionLabel = await primaryAction.textContent();
  await primaryAction.click();
  const recommendedTab = page.getByRole('tab', { name: primaryActionLabel?.includes('Review entry requirements') ? /Entry requirements/ : /Subjects that matter/ });
  await expect(recommendedTab).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel')).toBeFocused();

  const overviewTab = page.getByRole('tab', { name: /Career overview/ });
  await overviewTab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: /Subjects that matter/ })).toHaveAttribute('aria-selected', 'true');
  const subjectsPanel = page.getByRole('tabpanel');
  await expect(subjectsPanel).toContainText('Minimum marks vary by programme.');
  await expect(subjectsPanel).not.toContainText(/\d+% minimum/);
  await page.getByRole('tab', { name: /Study routes/ }).click();
  await expect(page.getByRole('tabpanel')).toHaveCount(1);
  await expect(page.getByRole('tabpanel').getByRole('heading', { name: 'Study routes' })).toBeVisible();
});
