import { expect, test } from '@playwright/test';

for (const width of [320, 768, 1440]) {
  test(`About tells the organisational story and remains usable at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/about');
    await expect(page.getByRole('heading', { level: 1, name: 'Understand. Apply. Empower.' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Our mission' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Our vision' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Our core values' })).toBeVisible();
    await expect(page.getByText('University student employment', { exact: true })).toBeVisible();
    await expect(page.getByText('This is a future ambition, not an existing facility.')).toBeVisible();

    const journey = page.getByRole('region', { name: 'Our educational philosophy' });
    const labels = ['Learn', 'Understand', 'Apply', 'Teach'];
    const descriptions = ['guided practice', 'not just memorise', 'unfamiliar problems', 'someone else'];
    for (const [index, label] of labels.entries()) {
      const button = journey.getByRole('button', { name: label, exact: true });
      await button.focus();
      await button.press('Enter');
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(journey.locator('#about-step-detail')).toContainText(descriptions[index]);
      await expect(journey.locator('button[aria-pressed=true]')).toHaveCount(1);
    }

    const cta = page.getByRole('region', { name: 'Help us build a future through education.' });
    await expect(cta.getByRole('link', { name: /Parents & guardians/ })).toHaveAttribute('href', '/#enquiry');
    await expect(cta.getByRole('link', { name: /Prospective tutors/ })).toHaveAttribute('href', /^mailto:.*subject=Prospective%20tutor/);
    await expect(cta.getByRole('link', { name: /Community partners/ })).toHaveAttribute('href', /^mailto:.*subject=Community%20partnership/);
    await expect(page.getByRole('heading', { name: 'Meet your tutors' })).toBeVisible();

    const heroImage = page.getByRole('img', { name: 'A teacher guiding a learner through written work' });
    await expect(heroImage).toBeVisible();
    await expect.poll(() => heroImage.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    // Check page and each editorial section, including at narrow tablet widths.
    const overflow = await page.locator('.po-about').evaluate((element) =>
      [element, ...element.querySelectorAll(':scope > section')].filter((section) => section.scrollWidth > section.clientWidth + 1).map((section) => section.className));
    expect(overflow).toEqual([]);
    // Scroll the existing lazy-loaded portraits into view before capturing the
    // page; reset the sticky header to the top of the screenshot.
    const portraits = page.locator('#tutors article:visible img');
    for (const portrait of await portraits.all()) {
      await portrait.scrollIntoViewIfNeeded();
      await expect.poll(() => portrait.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: testInfo.outputPath(`about-${width}.png`), fullPage: true });

    await page.getByRole('link', { name: 'Explore our vision' }).click();
    await expect(page).toHaveURL(/#vision-2035$/);
    await cta.getByRole('link', { name: /Parents & guardians/ }).click();
    await expect(page).toHaveURL(/\/#enquiry$/);
    await expect(page.getByLabel('Your name')).toBeVisible();
  });
}
