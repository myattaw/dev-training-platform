import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

/*
 * Frontend (Angular) Web Development Challenges and the Angular curriculum,
 * end to end. The workspace test runs the real pipeline: the learner's edits
 * are built by the Angular runner image, shown in the sandboxed preview
 * frame (real Angular code, mock API in the frame), and graded by the browser
 * probe (needs Docker and `npm run web-runners:build`).
 */
const skip = process.env['PRACSTACK_SKIP_DOCKER_TESTS'] === '1';
const root = 'content/src/web-challenges/shopping-cart/angular/reference/src/app/cart';

/** Region contents of a reference file (TypeScript `//` or HTML `<!-- -->` markers). */
function regionsOf(file: string): Map<string, string> {
  const text = readFileSync(`${root}/${file}`, 'utf8').replace(/\r\n/g, '\n');
  const out = new Map<string, string>();
  const re =
    /^[ \t]*(?:\/\/|<!--) BEGIN EDITABLE: ([a-z0-9-]+)(?: -->)?\n([\s\S]*?)\n[ \t]*(?:\/\/|<!--) END EDITABLE: \1(?: -->)?$/gm;
  for (const m of text.matchAll(re)) out.set(m[1]!, m[2]!);
  return out;
}

/** Opens a task from the Tasks tab and replaces its region's code (Ctrl+A selects the region). */
async function replaceRegion(page: Page, task: RegExp, code: string): Promise<void> {
  await page.getByRole('tab', { name: 'Tasks' }).click();
  await page.locator('app-task-panel').getByRole('button', { name: task }).first().click();
  await expect(page.locator('app-project-editor .monaco-editor.focused')).toBeVisible();
  await page.keyboard.press('ControlOrMeta+A');
  await page.evaluate((t) => navigator.clipboard.writeText(t), code);
  await page.keyboard.press('ControlOrMeta+V');
}

test.describe('Angular curriculum', () => {
  test('the Angular track groups 51 skills, finds subjects, and keeps the first skills', async ({
    page,
  }) => {
    await page.goto('/skills/angular');
    await expect(page.getByRole('heading', { name: 'Angular', level: 1 })).toBeVisible();
    await expect(page.getByText(/51 skills in 16 topics/)).toBeVisible();
    const topics = page.getByRole('navigation', { name: 'Topics' });
    for (const name of [
      'Forms',
      'Routing',
      'RxJS in Angular',
      'Testing Angular',
      'Legacy Angular',
    ]) {
      await expect(topics.getByRole('link', { name: new RegExp(name) })).toBeVisible();
    }
    // The skills learners already had keep their ids (and so their mastery).
    await expect(
      page.getByRole('link', { name: 'Writable and computed signals', exact: true }).first(),
    ).toHaveAttribute('href', /\/skills\/angular\/ng-signals$/);
    await expect(
      page.getByRole('link', { name: 'Signal inputs and outputs', exact: true }).first(),
    ).toHaveAttribute('href', /\/skills\/angular\/ng-component-io$/);
    await page.getByPlaceholder(/Find a skill/).fill('forms');
    await expect(
      page.getByRole('link', { name: 'Typed reactive forms', exact: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Signal Forms', exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Routes, outlets and links' })).toHaveCount(0);
  });

  test('HTML and CSS foundations are tracks of their own', async ({ page }) => {
    await page.goto('/skills/html');
    await expect(page.getByRole('heading', { name: 'HTML', level: 1 })).toBeVisible();
    await page.goto('/skills/css');
    await expect(page.getByRole('heading', { name: 'CSS', level: 1 })).toBeVisible();
  });
});

test.describe('frontend challenge catalog', () => {
  test('Frontend, Backend and Full-stack tabs filter accurately', async ({ page }) => {
    await page.goto('/web-challenges');
    await page.getByRole('button', { name: /^Frontend/ }).click();
    await expect(page).toHaveURL(/stack=frontend/);
    const cart = page.locator('tbody tr', { hasText: 'Build a Shopping Cart' });
    await expect(cart).toContainText('Angular');
    await expect(page.locator('tbody tr', { hasText: 'Build an Employee REST API' })).toHaveCount(
      0,
    );

    await page.getByRole('button', { name: /^Backend/ }).click();
    await expect(page.locator('tbody tr', { hasText: 'Build an Employee REST API' })).toBeVisible();
    await page.getByLabel('Framework').selectOption('angular');
    await expect(page.getByText('There are no backend Angular assignments yet.')).toBeVisible();

    await page.getByRole('button', { name: /^Full-stack/ }).click();
    await expect(page.getByText('Full-stack challenges are not available yet')).toBeVisible();
  });
});

test.describe('Angular workspace (real build, preview and browser tests)', () => {
  test.skip(skip, 'needs Docker and the web runner images');
  test.setTimeout(420_000);
  test.describe.configure({ mode: 'serial' });

  test('edit regions, build the real preview, use it, and pass a task’s visible test', async ({
    page,
  }) => {
    await page.goto('/web-challenges/shopping-cart/angular/workspace');
    await expect(page.getByRole('region', { name: 'Application preview' })).toBeVisible();
    // Start from the starter (a previous run may have left a draft).
    const reset = page.getByRole('button', { name: 'Reset' });
    if (await reset.isEnabled()) {
      await reset.click();
      await page.getByRole('dialog').getByRole('button', { name: /Reset/ }).click();
    }
    const html = regionsOf('cart.html');
    const ts = regionsOf('cart.ts');
    // Template (HTML regions) and component code (TypeScript regions).
    await replaceRegion(page, /Show the products/, html.get('product-list')!);
    await replaceRegion(page, /Show the cart lines/, html.get('cart-lines')!);
    await replaceRegion(page, /Add products to the cart/, ts.get('add')!);
    await replaceRegion(page, /Calculate the totals/, ts.get('totals')!);

    // Protected code (here the component's provided fields) cannot be edited.
    await page.keyboard.press('ControlOrMeta+Home');
    await page
      .locator('app-project-editor .view-line', { hasText: 'protected readonly products' })
      .first()
      .click();
    await page.keyboard.type('x');
    await expect(page.getByText(/provided by PracStack and is read-only/).first()).toBeVisible();

    // The preview runs the learner's real built application in the sandboxed frame.
    await page
      .getByRole('toolbar', { name: 'Preview' })
      .getByRole('button', { name: 'Build preview' })
      .click();
    const frame = page.frameLocator('iframe[title="Application preview"]');
    await expect(frame.getByRole('button', { name: 'Add Desk lamp to cart' })).toBeVisible({
      timeout: 180_000,
    });
    await frame.getByRole('button', { name: 'Add Desk lamp to cart' }).click();
    await frame.getByRole('button', { name: 'Add Desk lamp to cart' }).click();
    await expect(frame.getByRole('list', { name: 'Cart' })).toContainText(/Desk lamp\s*×\s*2/);
    await expect(frame.getByTestId('subtotal')).toHaveText('$48.00');
    // The frame is sandboxed: an opaque origin without access to PracStack's storage.
    const origin = await page
      .frames()
      .find((f) => f.url().endsWith('/preview/frame.html'))
      ?.evaluate(() => [
        self.origin,
        (() => {
          try {
            return String(localStorage.length);
          } catch {
            return 'blocked';
          }
        })(),
      ]);
    expect(origin).toEqual(['null', 'blocked']);

    // Visible tests in the real browser probe: the products task passes.
    await page.getByRole('button', { name: 'Run tests' }).click();
    await expect(page.getByText(/^Visible tests: /)).toBeVisible({ timeout: 240_000 });
    await page.getByRole('tab', { name: 'Tasks' }).click();
    const task = page.locator('app-task-panel li.task').filter({ hasText: 'Show the products' });
    // This task is verified by visible tests only (no hidden categories), so passing them verifies it.
    await expect(task.locator('.state-line')).toHaveText('Verified');
    // A task with hidden tests still waits for the submission.
    const totals = page.locator('app-task-panel li.task').filter({ hasText: 'Calculate the totals' });
    await expect(totals.locator('.state-line')).toHaveText('Visible tests passing');
  });
});
