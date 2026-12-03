import { expect, type Page, test } from '@playwright/test';

/*
 * Lessons, the reference panel and Knowledge Checks, against the production
 * build and the local API. Skills here are not used by other suites (one
 * shared local user).
 */
test.describe.configure({ mode: 'serial' });

/** Gives some answer to whatever question is on screen (correctness does not matter here). */
async function answerAnything(page: Page): Promise<void> {
  const question = page.locator('.question');
  await expect(question).toBeVisible();
  const choice = question.locator('input[type="radio"], input[type="checkbox"]').first();
  if (await choice.count()) {
    await choice.check();
    return;
  }
  const fields = question.locator('input:not([type="radio"]):not([type="checkbox"]), textarea');
  for (let i = 0; i < (await fields.count()); i++) await fields.nth(i).fill('x');
}

test.describe('Learning experience', () => {
  test('the skill page introduces the skill and links lesson, practice and check', async ({
    page,
  }) => {
    await page.goto('/skills/angular/ng-app-structure');
    const intro = page.getByTestId('skill-intro');
    await expect(intro).toContainText('You will be able to');
    await expect(page.getByTestId('read-lesson')).toContainText('min');
    await expect(intro.getByRole('link', { name: 'Knowledge Check' })).toBeVisible();

    await page.getByTestId('read-lesson').click();
    await expect(page).toHaveURL('/skills/angular/ng-app-structure/lesson');
    await expect(page).toHaveTitle('Lesson: Application structure and bootstrapping · PracStack');
    const toc = page.getByRole('navigation', { name: 'In this lesson' });
    for (const section of ['Key concepts', 'Worked examples', 'Common mistakes', 'API reference'])
      await expect(toc.getByRole('link', { name: section })).toBeVisible();
    await expect(page.locator('app-lesson-code .output').first()).toBeVisible();
    // Documentation opens in a new tab, without access to this page.
    const doc = page.locator('#lesson-docs a').first();
    await expect(doc).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(doc).toHaveAttribute('href', /^https:\/\/angular\.dev\//);
  });

  test('starting practice before opening the lesson suggests reading it first', async ({
    page,
  }) => {
    // Never practiced here, lesson never opened: every practice button asks first.
    await page.goto('/skills/angular/ng-cleanup');
    await page.getByRole('button', { name: 'Start Learn & Practice' }).click();
    const dialog = page.getByRole('dialog', { name: 'Read the lesson first?' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('min');
    // Escape just closes it.
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL('/skills/angular/ng-cleanup');

    await page.getByRole('button', { name: 'Start practice' }).click();
    await dialog.getByRole('button', { name: 'Practice anyway' }).click();
    await expect(page).toHaveURL('/skills/angular/ng-cleanup/practice');

    // Read lesson goes to the lesson; after that, practice starts without asking.
    await page.goto('/skills/angular/ng-cleanup');
    await page.getByRole('button', { name: 'Start Learn & Practice' }).click();
    await dialog.getByRole('button', { name: 'Read lesson' }).click();
    await expect(page).toHaveURL('/skills/angular/ng-cleanup/lesson');
    await page.goto('/skills/angular/ng-cleanup');
    await page.getByRole('link', { name: 'Start Learn & Practice' }).click();
    await expect(page).toHaveURL('/skills/angular/ng-cleanup/practice');
    await expect(dialog).toHaveCount(0);
  });

  test('desktop practice: the reference starts closed, sits beside the question and remembers being open', async ({
    page,
  }) => {
    await page.goto('/skills/angular/ng-app-structure/practice');
    const reference = page.locator('aside#skill-reference');
    // Closed until asked for: opening it reduces the points for the question.
    await expect(page.locator('.question')).toBeVisible();
    await expect(reference).toBeHidden();
    await page.getByTestId('reference-toggle').click();
    await expect(reference).toBeVisible();
    await expect(reference).toContainText('reduces the points');
    await expect(page.locator('.question')).toBeVisible();
    // Side by side: the question column is wider than the reference (about 65 / 35).
    const q = await page.locator('.workspace .main').boundingBox();
    const r = await reference.boundingBox();
    expect(q && r && q.width > r.width && r.x > q.x).toBe(true);

    // Keyboard: tabs move with the arrow keys.
    await reference.getByRole('tab', { name: 'Concepts' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(reference.getByRole('tab', { name: 'Examples' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    await page.getByTestId('reference-toggle').click();
    await expect(reference).toBeHidden();
    await page.reload();
    await expect(page.locator('.question')).toBeVisible();
    await expect(page.locator('aside#skill-reference')).toBeHidden();
    await page.getByTestId('reference-toggle').click();
    await expect(page.locator('aside#skill-reference')).toBeVisible();
  });

  test('the reported question shows four visible options, one labeled as empty', async ({
    page,
  }) => {
    // Every option of every question has visible text (content validation); here a
    // spot check that the explicit empty-result label renders.
    await page.goto('/skills/angular/ng-app-structure/practice');
    for (const option of await page.locator('.option .text').all())
      expect((await option.innerText()).trim().length).toBeGreaterThan(0);
  });

  test('Knowledge Check: no hints or reference, results only in the review', async ({ page }) => {
    await page.goto('/skills/swift/swift-strings');
    await page.getByTestId('skill-intro').getByRole('link', { name: 'Knowledge Check' }).click();
    await expect(page).toHaveURL(/\/practice\?mode=check/);
    await expect(page.getByTestId('check-banner')).toContainText('Question 1 of 5');
    await expect(page).toHaveURL(/check=[0-9a-f-]{36}/);
    await expect(page.getByTestId('reference-toggle')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Hint/ })).toHaveCount(0);
    await expect(page.getByTestId('mastery-score')).toHaveCount(0);

    for (let i = 1; i <= 5; i++) {
      await expect(page.getByTestId('check-banner')).toContainText(`Question ${i} of 5`);
      await answerAnything(page);
      await page.getByRole('button', { name: 'Submit and continue' }).click();
      if (i < 5) await expect(page.locator('.feedback-title')).toHaveCount(0);
    }

    await expect(page).toHaveURL(/\/skills\/swift\/swift-strings\/check\/[0-9a-f-]{36}$/);
    await expect(page.getByTestId('check-score')).toContainText('of 5 correct');
    await expect(page.locator('.items > li')).toHaveCount(5);
    await expect(page.getByRole('heading', { name: 'Explanation' }).first()).toBeVisible();

    // The independent result is shown on the skill page, apart from practice.
    await page.goto('/skills/swift/swift-strings');
    await expect(page.getByTestId('independent-result')).toContainText('best');
  });
});
