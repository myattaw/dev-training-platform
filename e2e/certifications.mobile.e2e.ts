import { expect, type Page, test } from '@playwright/test';

/*
 * Certification pages on a phone: readable without horizontal scrolling.
 * (Exams are exercised in certifications.e2e.ts: only one can be open per
 * certification for the shared local user, so no exam is started here.)
 */
const noOverflow = async (page: Page) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
};

test.describe('Certifications on a phone', () => {
  test('the catalog and a certification fit the screen', async ({ page }) => {
    await page.goto('/certifications');
    await expect(
      page.getByRole('link', { name: 'AWS Certified Cloud Practitioner' }),
    ).toBeVisible();
    await noOverflow(page);

    await page.goto('/certifications/aws-clf-c02');
    await expect(page.locator('.coverage-summary')).toContainText('19 of 19');
    await expect(page.locator('.domain-heading')).toHaveCount(4);
    await noOverflow(page);
  });
});
