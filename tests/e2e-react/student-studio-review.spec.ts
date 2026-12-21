import { expect, test, type Page } from '@playwright/test';
import { useWholeNumbersPathway } from './fixtures/wholeNumbersReview';

const student = '/dashboard/student';
const screens = [
  ['login', '/dashboard/login', 'input[type=password]'],
  ['home', '', '[data-testid=student-primary-action]'],
  ['learn', '/learning', '#continue-learning-heading'],
  ['guided', '/learning/topic/WHOLE-NUMBERS?lesson=G9-NUM-WHOLE-HCF-LCM&section=T1-WN-04&step=understand', '#hcf-tree-title'],
  ['assignments', '/assignments', 'main table'],
  ['progress', '/results', '.record-lead'],
  ['careers', '/careers', '.discovery-worlds'],
  ['settings', '/settings', 'input[type=checkbox]'],
  ['more', '/sessions', '#your-tutor'],
  ['odie', '/careers?view=career&career=software-developer', '.discovery-prompts'],
] as const;

async function useReviewStudent(page: Page) {
  await page.route('https://**', route => route.abort());
  await page.route('**/rest/v1/student_notifications*', route => route.fulfill({ json: [] }));
  await useWholeNumbersPathway(page);
}

test.use({ colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block' });

for (const [name, url, ready] of screens) {
  test('student studio layout and accessibility · ' + name, async ({ page }, info) => {
    test.skip(name === 'guided' && process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Opt-in Whole Numbers preview.');
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.name));
    const originals: string[] = [];
    page.on('request', request => {
      const path = new URL(request.url()).pathname;
      if (path.endsWith('/odie-pathway-mascot.png') || path.endsWith('/project-odysseus-logo-transparent.png')) originals.push(path);
    });
    if (name === 'login') await page.route('https://**', route => route.abort());
    else await useReviewStudent(page);
    const widths = name === 'more' ? [768, 390, 360, 320] : [1440, 1024, 768, 390, 360, 320];
    await page.setViewportSize({ width: widths[0], height: 900 });
    await page.goto(name === 'login' ? url : student + url, { waitUntil: 'domcontentloaded' });
    await expect(page.locator(ready).first()).toBeVisible({ timeout: 40_000 });
    if (name === 'guided') {
      for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next', exact: true }).click();
    }
    if (name === 'more') await page.getByRole('button', { name: 'More', exact: true }).click();
    if (name === 'odie') await page.locator('.discovery-prompts button').first().click();
    if (name === 'login' || name === 'home' || name === 'odie') {
      const asset = name === 'odie' ? 'odie' : 'brand-mark';
      const image = page.locator('img[src="/assets/learning-studio/' + asset + '.webp"]');
      await expect(image).toBeVisible();
      await image.evaluate((el: HTMLImageElement) => el.decode());
    }
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    for (const width of widths) {
      await page.setViewportSize({ width, height: width === 768 ? 1024 : width === 320 ? 640 : width === 390 ? 844 : 900 });
      await page.evaluate(() => document.fonts.ready);
      if (name !== 'odie') await page.evaluate(() => window.scrollTo(0, 0));
      if ([1440, 768, 390].includes(width)) {
        await page.screenshot({ path: info.outputPath(name + '-' + width + '.jpg'), quality: 86, animations: 'disabled' });
      }
      if (width === 390 || width === 1440) {
        for (const dark of [false, true]) {
          await page.evaluate(on => document.documentElement.classList.toggle('dark', on), dark);
          const issues = await page.evaluate(async () => {
            const { axe } = window as typeof window & { axe: typeof import('axe-core') };
            const result = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] });
            return result.violations.map(rule => [rule.id, rule.nodes.slice(0, 4).map(n => n.target.join(' '))]);
          });
          expect.soft(issues, `${name} at ${width}px, dark=${dark}`).toEqual([]);
          if (dark && width === 390) await page.screenshot({ path: info.outputPath(name + '-dark.jpg'), quality: 86, animations: 'disabled' });
        }
        await page.evaluate(() => document.documentElement.classList.remove('dark'));
      }
      for (const percent of [100, 200]) {
        await page.evaluate(size => { document.documentElement.style.fontSize = size + '%'; }, percent);
        await expect(page.locator('html')).toHaveCSS('font-size', percent === 200 ? '32px' : '16px');
        const over = await page.evaluate(() => {
          const issues = Array.from(document.querySelectorAll<HTMLElement>('main a, main button, nav a, nav button, [role=dialog] button, input, h1, h2, .academy-nav-item span')).filter(el => {
            const box = el.getBoundingClientRect();
            if (box.width <= 1 || box.height <= 1 || el.closest('[inert]')) return false;
            return box.right > innerWidth + 1 || box.left < -1 || (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX === 'hidden');
          }).map(el => (el.innerText || el.getAttribute('aria-label') || el.tagName).slice(0, 32));
          if (document.documentElement.scrollWidth > innerWidth) issues.push('document');
          return issues;
        });
        if (name === 'home' && width === 1024 && percent === 200) {
          const suggestion = page.getByRole('region', { name: 'Needs attention' });
          await expect(suggestion).toBeVisible();
          await suggestion.evaluate(el => el.scrollIntoView({ block: 'center' }));
          await page.screenshot({ path: info.outputPath('home-large-text.jpg'), quality: 86, animations: 'disabled' });
        }
        expect.soft(over, `${name} at ${width}px with ${percent}% text`).toEqual([]);
      }
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
      await expect(page.locator('html')).toHaveCSS('font-size', '16px');
    }
    expect(originals).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('skip the student navigation, change page and return from More by keyboard', async ({ page }, info) => {
  await useReviewStudent(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(student + '/assignments');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(page.locator('main table')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await expect(skip).toHaveCSS('outline-style', 'solid');
  await page.screenshot({ path: info.outputPath('skip.jpg'), quality: 86 });
  await page.keyboard.press('Enter');
  await expect(page.locator('#student-content')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#student-content :focus')).toHaveCount(1);
  await page.getByTestId('student-desktop-sidebar').getByRole('link', { name: 'Settings' }).press('Enter');
  await expect(page).toHaveTitle('Settings | Project Odysseus');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();

  // A 1280 × 900 desktop at 200% browser zoom has a 640 × 450 CSS viewport.
  await page.setViewportSize({ width: 640, height: 450 });
  const more = page.getByRole('button', { name: 'More', exact: true });
  await more.press('Enter');
  await expect(page.getByRole('button', { name: 'Close navigation' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(more).toBeFocused();
  await expect(more).toBeInViewport();
  await page.screenshot({ path: info.outputPath('reflow.jpg'), quality: 86 });
});
