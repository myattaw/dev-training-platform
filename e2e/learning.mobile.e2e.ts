import { expect, test } from '@playwright/test';

test.describe('Learning experience on a phone', () => {
  test('the reference is a drawer: closed by default, opened and closed from the header', async ({
    page,
  }) => {
    await page.goto('/skills/angular/ng-signals/practice');
    await expect(page.locator('.question')).toBeVisible();
    await expect(page.locator('aside#skill-reference')).toHaveCount(0);
    const toggle = page.getByTestId('reference-toggle');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await toggle.click();
    const drawer = page.getByRole('dialog', { name: 'Reference' });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('button', { name: 'Close reference' })).toBeFocused();
    await expect(drawer.getByRole('tab', { name: 'Concepts' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    // No horizontal scrolling on a phone.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('the lesson reads in one column', async ({ page }) => {
    await page.goto('/skills/angular/ng-signals/lesson');
    await expect(page.getByRole('heading', { level: 2, name: 'Key concepts' })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
