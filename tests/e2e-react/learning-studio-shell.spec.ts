import { expect, test, type Page, type TestInfo } from '@playwright/test';

const viewports = [
  { width: 320, height: 640 }, { width: 360, height: 800 }, { width: 390, height: 844 },
  { width: 768, height: 1024 }, { width: 1024, height: 768 }, { width: 1440, height: 900 },
];
const student = '/dashboard/student';

async function checkLayout(page: Page, info: TestInfo, screen: string) {
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.evaluate(() => document.fonts.ready);
    const layout = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      heading: document.querySelector('h1')?.getBoundingClientRect().right,
      clipped: Array.from(document.querySelectorAll('.academy-nav-item span')).filter(label =>
        label.clientWidth && label.scrollWidth > label.clientWidth).map(el => el.textContent),
    }));
    expect.soft(layout.width, screen + ' overflow at ' + viewport.width).toBeLessThanOrEqual(viewport.width);
    expect.soft(layout.heading).toBeLessThanOrEqual(viewport.width + 1);
    expect.soft(layout.clipped, screen + ' mobile labels at ' + viewport.width).toEqual([]);
    await page.screenshot({ path: info.outputPath(screen + '-' + viewport.width + '.jpg'), quality: 87, animations: 'disabled' });
  }
}

test.use({ reducedMotion: 'reduce', serviceWorkers: 'block' });

test('branded login, authenticated shell and accessible mobile navigation', async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.route('https://**', route => route.abort());
  let canFetch = false;
  await page.route('**/rest/v1/student_notifications*', route => canFetch
    ? route.fulfill({ json: [] })
    : route.fulfill({ status: 500, json: { message: 'Unavailable' } }));
  await page.goto(student + '/settings?section=theme');
  await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
  await checkLayout(page, info, 'login');
  await page.setViewportSize(viewports[2]);
  const password = page.getByLabel('Password', { exact: true });
  await page.getByLabel('Email', { exact: true }).fill('student.e2e@projectodysseus.test');
  await password.fill('wrong');
  await page.getByRole('button', { name: 'Show typed characters' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide typed characters' }).click();
  await expect(password).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.screenshot({ path: info.outputPath('login-error.jpg') });
  await password.fill(process.env.VITE_E2E_AUTH_PASSWORD ?? 'ProjectOdysseus!23');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/settings\?section=theme$/);
  await page.getByRole('radio', { name: 'Dark', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Dark', exact: true })).toBeChecked();
  await page.screenshot({ path: info.outputPath('dark-settings.jpg') });
  await page.getByRole('radio', { name: 'Use device setting' }).click();
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  await expect(page.locator('html')).not.toHaveClass(/dark/);
  await page.getByRole('radio', { name: 'Light', exact: true }).click();
  const mobile = page.getByTestId('student-mobile-navigation');
  await mobile.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page.getByTestId('student-primary-action')).toBeVisible();
  await checkLayout(page, info, 'home');
  await expect(page.getByRole('button', { name: 'Collapse navigation' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Expand navigation' })).toHaveCount(0);
  const sidebar = page.getByTestId('student-desktop-sidebar');
  const reports = sidebar.getByRole('link', { name: 'Reports', exact: true });
  const main = page.locator('main').first();

  // The viewport sweep may leave the pointer inside the newly visible rail.
  await page.mouse.move(700, 300);
  await expect(sidebar).toHaveAttribute('data-rail-expanded', 'false');
  const mainBounds = await main.boundingBox();
  const reportBounds = await reports.boundingBox();
  expect((await sidebar.boundingBox())?.width).toBe(68);
  expect(reportBounds).not.toBeNull();
  await sidebar.hover({ position: { x: 30, y: 30 } });
  await expect(sidebar).toHaveAttribute('data-rail-expanded', 'true');
  await expect.poll(async () => (await sidebar.boundingBox())?.width).toBe(232);
  expect(await main.boundingBox()).toEqual(mainBounds);
  expect((await reports.boundingBox())?.y).toBe(reportBounds?.y);
  expect((await reports.boundingBox())?.height).toBe(reportBounds?.height);
  await page.mouse.move(700, 300);
  await expect(sidebar).toHaveAttribute('data-rail-expanded', 'false');

  await reports.focus();
  await expect(sidebar).toHaveAttribute('data-rail-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(sidebar).toHaveAttribute('data-rail-expanded', 'false');
  await expect(reports).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(sidebar.getByRole('link', { name: 'Community', exact: true })).toBeFocused();
  await expect(sidebar).toHaveAttribute('data-rail-expanded', 'true');
  await main.getByRole('heading', { level: 1 }).focus();
  await expect(sidebar).toHaveAttribute('data-rail-expanded', 'false');
  await page.setViewportSize(viewports[2]);
  await expect(mobile.getByRole('link')).toHaveText(['Home', 'Learn', 'Assignments', 'Progress']);
  const more = mobile.getByRole('button', { name: 'More' });
  await more.focus();
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
  expect(await more.evaluate(el => parseFloat(getComputedStyle(el).transitionDuration))).toBeLessThanOrEqual(0.00001);
  await page.keyboard.press('Enter');
  const drawer = page.getByRole('dialog', { name: 'Navigation' });
  await expect(drawer.getByRole('button', { name: 'Close navigation' })).toBeFocused();
  await expect(drawer.getByRole('button', { name: 'Close navigation' })).toHaveCSS('outline-style', 'solid');
  await expect(drawer.getByRole('link', { name: 'Progress', exact: true })).toHaveCount(0);
  for (const name of ['Careers', 'Tutor support', 'Sessions', 'Reports', 'Community', 'Settings']) {
    await expect(drawer.getByRole('link', { name, exact: true })).toBeVisible();
  }
  await page.screenshot({ path: info.outputPath('more.jpg') });
  await page.keyboard.press('Shift+Tab');
  await expect(drawer.getByRole('button', { name: 'Sign out' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(drawer.getByRole('button', { name: 'Close navigation' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(more).toBeFocused();
  await more.click();
  await drawer.getByRole('link', { name: 'Tutor support' }).click();
  await expect(page.locator('#your-tutor')).toBeFocused();
  await more.click();
  await drawer.getByRole('link', { name: 'Community' }).click();
  await expect(page.getByText('Community is temporarily unavailable')).toBeVisible();
  const bell = page.getByRole('button', { name: 'Open notifications' });
  await bell.click();
  await expect(page.locator('.studio-shell > [data-modal-background][inert]')).toHaveCount(2);
  await expect(page.getByRole('alert')).toContainText('Could not load notifications', { timeout: 15_000 });
  await expect(page.getByText('No notifications yet.')).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('notifications-error.jpg') });
  canFetch = true;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('No notifications yet.')).toBeVisible();
  await page.screenshot({ path: info.outputPath('notifications-empty.jpg') });
  await page.keyboard.press('Escape');
  await expect(bell).toBeFocused();
  await page.goto(student + '/');
  await expect(mobile.getByRole('link', { name: 'Home', exact: true })).toHaveAttribute('data-active', 'true');
  await page.goto('/dashboard/tutor');
  await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('role-denied.jpg') });
});
