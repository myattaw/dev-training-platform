import { expect, type Page, test } from '@playwright/test';

/*
 * The side navigation: labels never truncated, the right item active on nested
 * pages, the icon rail (collapsed) with tooltips, the drawer on small screens,
 * keyboard use, and no horizontal page overflow. Screenshots go to
 * test-results/sidebar/.
 */

const nav = (page: Page) => page.getByRole('navigation', { name: 'Primary' });
const toggle = (page: Page) => page.locator('[aria-controls="side-nav"]');

const LABELS = [
  'Dashboard',
  'Skill Mastery',
  'Coding Challenges',
  'Web Challenges',
  'Enterprise Scenarios',
  'Certifications',
  'Company Prep',
  'Job Role Prep',
  'My Progress',
  'Account Settings',
];

async function truncatedLabels(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('app-side-nav .label')]
      .filter((e) => e.scrollWidth > e.clientWidth + 0.5)
      .map((e) => e.textContent?.trim() ?? ''),
  );
}

const horizontalOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Start every test with the default (expanded) preference. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('nav-test-init')) {
      localStorage.removeItem('layout:nav-open');
      sessionStorage.setItem('nav-test-init', '1');
    }
  });
});

for (const [width, height] of [
  [1920, 1080],
  [1440, 900],
  [1366, 768],
  [1024, 768],
] as const) {
  test(`${width}×${height}: every label in full, grouped, at 260 px, no page overflow`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/web-challenges/shopping-cart');
    await expect(nav(page)).toBeVisible();
    await expect(nav(page).getByRole('link')).toHaveText(LABELS);
    expect(await truncatedLabels(page)).toEqual([]);
    const box = await page.locator('app-side-nav').boundingBox();
    expect(Math.round(box!.width)).toBe(260);
    for (const heading of ['Practice', 'Career Preparation', 'My Account']) {
      await expect(nav(page).getByRole('heading', { name: heading })).toBeVisible();
    }
    // One row height for every item, active or not.
    const heights = await nav(page)
      .getByRole('link')
      .evaluateAll((links) => links.map((l) => l.getBoundingClientRect().height));
    expect(new Set(heights)).toEqual(new Set([36]));
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/sidebar/after-${width}x${height}.png` });
  });
}

test('the item of the section stays active on nested pages, and only that one', async ({
  page,
}) => {
  const cases: [string, string][] = [
    ['/', 'Dashboard'],
    ['/skills', 'Skill Mastery'],
    ['/skills/angular', 'Skill Mastery'],
    ['/challenges/pangram', 'Coding Challenges'],
    ['/web-challenges', 'Web Challenges'],
    ['/web-challenges/shopping-cart', 'Web Challenges'],
    ['/scenarios', 'Enterprise Scenarios'],
    ['/certifications', 'Certifications'],
    ['/companies', 'Company Prep'],
    ['/roles', 'Job Role Prep'],
    ['/progress', 'My Progress'],
    ['/account', 'Account Settings'],
  ];
  for (const [path, label] of cases) {
    await page.goto(path);
    const current = nav(page).locator('a[aria-current="page"]');
    await expect(current, path).toHaveCount(1);
    await expect(current, path).toHaveText(label);
    // Blue label on the light blue background, with the left accent.
    const style = await current.evaluate((a) => ({
      color: getComputedStyle(a).color,
      background: getComputedStyle(a).backgroundColor,
      accent: getComputedStyle(a, '::before').backgroundColor,
    }));
    expect(style).toEqual({
      color: 'rgb(23, 105, 170)',
      background: 'rgb(232, 241, 250)',
      accent: 'rgb(23, 105, 170)',
    });
  }
  // Nested company and job-role pages.
  await page.goto('/companies');
  await page.locator('main a[href^="/companies/"]').first().click();
  await expect(nav(page).locator('a[aria-current="page"]')).toHaveText('Company Prep');
  await page.goto('/roles');
  await page.locator('main a[href^="/roles/"]').first().click();
  await expect(nav(page).locator('a[aria-current="page"]')).toHaveText('Job Role Prep');
  // The full page heading stays.
  await page.goto('/web-challenges');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Web Development Challenges');
});

test('collapses to an icon rail with tooltips, remembered across reloads', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/web-challenges/shopping-cart');
  const main = page.locator('main');
  const before = (await main.boundingBox())!;

  await toggle(page).click();
  const rail = page.locator('app-side-nav');
  await expect(rail).toHaveClass(/collapsed/);
  expect(Math.round((await rail.boundingBox())!.width)).toBe(56);
  // The content grows by exactly the difference and nothing overflows.
  const after = (await main.boundingBox())!;
  expect(Math.round(after.x)).toBe(Math.round(before.x) - 204);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  // Still links with their full names (for screen readers), the active one marked.
  // (The visible tooltip text is aria-hidden, so the names are not doubled.)
  for (const label of LABELS) {
    await expect(nav(page).getByRole('link', { name: label, exact: true })).toHaveCount(1);
  }
  await expect(nav(page).locator('a[aria-current="page"]')).toHaveAccessibleName('Web Challenges');
  // Icons centered in the rail.
  const icon = (await nav(page).locator('a app-icon').first().boundingBox())!;
  expect(Math.abs(icon.x + icon.width / 2 - 28)).toBeLessThanOrEqual(1);

  // A tooltip on hover and on keyboard focus; Escape hides it.
  const skills = nav(page).getByRole('link', { name: 'Skill Mastery' });
  await skills.hover();
  await expect(skills.locator('.tooltip')).toBeVisible();
  await expect(skills.locator('.tooltip')).toHaveText('Skill Mastery');
  await page.screenshot({ path: 'test-results/sidebar/after-collapsed-tooltip.png' });
  await page.keyboard.press('Escape');
  await expect(skills.locator('.tooltip')).toBeHidden();
  await page.mouse.move(800, 500);
  await nav(page).getByRole('link', { name: 'Dashboard' }).focus();
  await page.keyboard.press('Tab');
  await expect(skills).toBeFocused();
  await expect(skills.locator('.tooltip')).toBeVisible();

  // Remembered.
  await page.reload();
  await expect(page.locator('app-side-nav')).toHaveClass(/collapsed/);
  await toggle(page).click();
  await expect(page.locator('app-side-nav')).not.toHaveClass(/collapsed/);
  await page.reload();
  await expect(page.locator('app-side-nav')).not.toHaveClass(/collapsed/);
});

test('every item is reachable with the keyboard and has a visible focus ring', async ({ page }) => {
  await page.goto('/');
  await nav(page).getByRole('link', { name: 'Dashboard' }).focus();
  for (const label of LABELS.slice(1)) {
    await page.keyboard.press('Tab');
    const link = nav(page).getByRole('link', { name: label });
    await expect(link).toBeFocused();
    expect(await link.evaluate((a) => getComputedStyle(a).outlineStyle)).toBe('solid');
  }
  await page.keyboard.press('Shift+Tab');
  await expect(nav(page).getByRole('link', { name: 'My Progress' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/progress$/);
});

test('mobile: a drawer that opens, closes in three ways and never overflows', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/web-challenges/shopping-cart');
  // Wait for the first navigation to end: it closes the drawer.
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(nav(page)).toBeHidden();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

  await toggle(page).click();
  await expect(nav(page)).toBeVisible();
  await expect(nav(page).getByRole('link', { name: 'Dashboard' })).toBeFocused();
  expect(await truncatedLabels(page)).toEqual([]);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: 'test-results/sidebar/after-mobile-drawer.png' });
  // Escape.
  await page.keyboard.press('Escape');
  await expect(nav(page)).toBeHidden();
  await expect(toggle(page)).toBeFocused();
  // The backdrop (rendered with the drawer: wait for it before clicking beside the drawer).
  await toggle(page).click();
  await expect(nav(page)).toBeVisible();
  await expect(page.locator('.backdrop')).toBeVisible();
  await page.mouse.click(380, 600);
  await expect(nav(page)).toBeHidden();
  // Choosing a page.
  await toggle(page).click();
  await nav(page).getByRole('link', { name: 'Coding Challenges' }).click();
  await expect(page).toHaveURL(/\/challenges$/);
  await expect(nav(page)).toBeHidden();
});

test('workspaces keep their full-width layout without the sidebar', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/web-challenges/shopping-cart/angular/workspace');
  await expect(page.locator('app-project-editor .view-lines')).toBeVisible();
  await expect(nav(page)).toBeHidden();
  // Also when the sidebar was collapsed elsewhere: no rail in the workspace.
  await page.goto('/');
  await toggle(page).click();
  await expect(page.locator('app-side-nav')).toHaveClass(/collapsed/);
  await page.goto('/challenges/pangram/workspace');
  await expect(page.locator('.monaco-editor .view-lines')).toBeVisible();
  await expect(nav(page)).toBeHidden();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
});
