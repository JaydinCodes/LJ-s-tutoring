import { expect as check, test, type Page } from '@playwright/test';
import { useWholeNumbersPathway } from './fixtures/wholeNumbersReview';

const expect = check.configure({ timeout: 25_000 });
const learn = '/dashboard/student/learning';
const hcf = learn + '/topic/WHOLE-NUMBERS?lesson=G9-NUM-WHOLE-HCF-LCM&section=T1-WN-04&step=application';
test.use({ reducedMotion: 'reduce', serviceWorkers: 'block' });

async function capture(page: Page, name: string, width: number) {
  await page.setViewportSize({ width, height: width < 600 ? 844 : 960 });
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  if (process.env.M3_CAPTURE) {
    await page.screenshot({ path: process.env.M3_CAPTURE + '/' + name + '-' + width + '.png', fullPage: true });
  }
}

test('Apply stage scaffolds Level 3-4 thinking and projects CAPS paper marks honestly', async ({ page }) => {
  test.skip(process.env.VITE_WHOLE_NUMBERS_PATHWAY !== 'true', 'Requires explicit review-preview flag');
  await useWholeNumbersPathway(page);
  await page.goto(hcf);

  // Preserve existing Apply explanation & model solution while adding Level 3-4 scaffold
  await expect(page.getByText(/Apply targets Level 3/i)).toBeVisible();
  await expect(page.getByLabel(/Your explanation/)).toBeVisible();

  // Open full Level 1-4 guide inside Apply
  await page.getByText(/Compare all 4 levels/i).click();
  const guide = page.getByRole('region', { name: /Whole numbers Level 1 to 4 thinking guide/i });
  await expect(guide).toBeVisible();

  // Switch across Levels 1, 2, 3, 4 and reveal thinking steps
  await guide.getByRole('button', { name: /Level 1 · Knowledge/i }).click();
  await expect(guide.getByText(/Your thinking process for a Level 1 question/i)).toBeVisible();
  await guide.getByRole('button', { name: /Level 4 · Problem-Solving/i }).click();
  await expect(guide.getByText(/Your thinking process for a Level 4 question/i)).toBeVisible();

  // Honest no-evidence state initially
  await expect(guide.getByText(/No level evidence recorded yet/i)).toBeVisible();

  // Mark Level 1 and Level 2 as "Can solve" -> 70% CAPS paper weight covered (56%-70%)
  await guide.getByRole('group', { name: /Readiness for Level 1 Knowledge/i }).getByRole('button', { name: 'Can solve' }).click();
  await guide.getByRole('group', { name: /Readiness for Level 2 Routine Procedures/i }).getByRole('button', { name: 'Can solve' }).click();
  await expect(guide.getByText(/Projected CAPS paper band: 56%–70% \(70% of paper evidenced\)/i)).toBeVisible();
  await expect(guide.getByText(/do not replace formal recorded marks/i)).toBeVisible();

  for (const width of [320, 390, 768, 1440]) {
    await capture(page, 'apply-levels', width);
  }
});

test('Diagram-heavy topics in Grade 9 Year Plan render exact interactive SVG diagrams across viewports and dark mode', async ({ page }) => {
  await useWholeNumbersPathway(page);
  await page.goto(learn);

  await page.getByRole('button', { name: /Grade 9 year plan/i }).click();

  // Term 1: Patterns (growing tile SVG diagram)
  const patternsSummary = page.locator('summary', { hasText: 'Numeric and geometric patterns' });
  await patternsSummary.click();
  const patternsDetails = patternsSummary.locator('..');
  await patternsDetails.getByRole('button', { name: /Level 1–4 thinking guide & diagram/i }).click();
  await expect(patternsDetails.locator('svg[role="img"]')).toBeVisible();
  await patternsDetails.getByRole('button', { name: 'Step 4 (13)' }).click();
  await expect(patternsDetails.getByText(/Step 4: 1 fixed anchor tile/i)).toBeVisible();

  // Term 4: Surface area & volume (3D prism + unfolded net toggle) and Transformation geometry
  await page.getByRole('button', { name: 'Term 4' }).click();
  const saSummary = page.locator('summary', { hasText: 'Surface area and volume of 3D objects' });
  await saSummary.click();
  const saDetails = saSummary.locator('..');
  await saDetails.getByRole('button', { name: /Level 1–4 thinking guide & diagram/i }).click();
  await expect(saDetails.locator('svg[role="img"]')).toBeVisible();
  await saDetails.getByRole('button', { name: 'Unfolded 6-face net' }).click();
  await expect(saDetails.getByText(/Unfolded net shows all 6 faces clearly/i)).toBeVisible();

  const trSummary = page.locator('summary', { hasText: 'Transformation geometry' });
  await trSummary.click();
  const trDetails = trSummary.locator('..');
  await trDetails.getByRole('button', { name: /Level 1–4 thinking guide & diagram/i }).click();
  await trDetails.getByRole('button', { name: /Enlarge \(k = 2\)/i }).click();
  await expect(trDetails.getByText(/Lengths × 2, area × 4/i)).toBeVisible();

  for (const width of [390, 768, 1440]) {
    await capture(page, 'diagrams', width);
  }

  // Dark appearance check at 390 px
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await capture(page, 'diagrams-dark', 390);
});
