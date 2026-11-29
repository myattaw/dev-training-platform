import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

/*
 * Frontend (Angular) Web Development Challenges and the Angular curriculum,
 * end to end. The workspace tests run the real pipeline in the browser: the
 * learner's edits are compiled by the Angular compiler in a Web Worker, shown
 * in the sandboxed preview frame (real Angular code, mock API in the frame),
 * and the visible tests run in sandboxed test frames. The submission test
 * grades on the server (needs Docker and `npm run web-runners:build`).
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
    await page.goto('/skills/angular?view=all');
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

/** Replaces the selection (or the region Ctrl+A selected) with text, by pasting. */
async function paste(page: Page, text: string): Promise<void> {
  await page.evaluate((t) => navigator.clipboard.writeText(t), text);
  await page.keyboard.press('ControlOrMeta+V');
}

/** The suggestions Monaco offers at the cursor (Ctrl+Space). */
async function suggestionsAt(page: Page, wanted: readonly string[]): Promise<string[]> {
  const rows = page.locator('.monaco-editor .suggest-widget .monaco-list-row .label-name');
  let names: string[] = [];
  // The TypeScript worker answers once it has the edit; until then Monaco shows words.
  for (let attempt = 0; attempt < 5; attempt++) {
    await page.waitForTimeout(1000);
    await page.keyboard.press('Control+Space');
    await expect(rows.first()).toBeVisible({ timeout: 15_000 });
    names = (await rows.allInnerTexts()).map((n) => n.trim());
    await page.keyboard.press('Escape');
    if (wanted.every((w) => names.includes(w))) break;
  }
  return names;
}

async function openFresh(page: Page): Promise<void> {
  await page.goto('/web-challenges/shopping-cart/angular/workspace');
  await expect(page.getByRole('region', { name: 'Application preview' })).toBeVisible();
  // Start from the starter (a previous run may have left a draft).
  const reset = page.getByRole('button', { name: 'Reset' });
  if (await reset.isEnabled()) {
    await reset.click();
    await page.getByRole('dialog').getByRole('button', { name: /Reset/ }).click();
  }
}

const allTasks = async (page: Page) => {
  const html = regionsOf('cart.html');
  const ts = regionsOf('cart.ts');
  await replaceRegion(page, /Show the products/, html.get('product-list')!);
  await replaceRegion(page, /Show the cart lines/, html.get('cart-lines')!);
  await replaceRegion(page, /Add products to the cart/, ts.get('add')!);
  await replaceRegion(page, /Change quantities/, ts.get('quantities')!);
  await replaceRegion(page, /Remove products/, ts.get('remove')!);
  await replaceRegion(page, /Calculate the totals/, ts.get('totals')!);
};

test.describe('Angular workspace in the browser (no server compute)', () => {
  test.setTimeout(240_000);
  test.describe.configure({ mode: 'serial' });

  test('the editor sees the whole project: imports of unopened files resolve, IntelliSense is real', async ({
    page,
  }) => {
    await openFresh(page);
    const squiggles = page.locator('app-project-editor .monaco-editor .squiggly-error');
    // cart.ts imports ../catalog/product, ../catalog/products and ../catalog/format-price,
    // none of them opened: no "Cannot find module" (the reported TS2307), no other error.
    await expect(page.locator('.tab.active')).toContainText('cart.ts');
    await page.waitForTimeout(4000);
    await expect(squiggles).toHaveCount(0);

    // Signal methods, array methods and the Product interface's fields, from the real types.
    await replaceRegion(
      page,
      /Add products to the cart/,
      '  add(product: Product): void {\n    this.lines.',
    );
    const signalMethods = ['set', 'update', 'asReadonly'];
    expect(await suggestionsAt(page, signalMethods)).toEqual(expect.arrayContaining(signalMethods));
    await page.keyboard.press('ControlOrMeta+A');
    await paste(page, '  add(product: Product): void {\n    this.lines().');
    // Monaco renders the first rows of the (alphabetical) list.
    const arrayMethods = ['at', 'concat', 'every', 'filter', 'find'];
    expect(await suggestionsAt(page, arrayMethods)).toEqual(expect.arrayContaining(arrayMethods));
    await page.keyboard.press('ControlOrMeta+A');
    await paste(page, '  add(product: Product): void {\n    product.');
    const productFields = ['id', 'name', 'priceCents'];
    expect(await suggestionsAt(page, productFields)).toEqual(expect.arrayContaining(productFields));

    // A wrong import is still an error (TS2307), naming the module.
    await page.keyboard.press('ControlOrMeta+A');
    await paste(page, '  add(product: Product): void {}');
    await page.keyboard.press('ControlOrMeta+Home');
    const importLine = page
      .locator('app-project-editor .view-line', { hasText: "from '../catalog/product'" })
      .first();
    await importLine.click();
    await page.keyboard.press('End');
    // Before the closing quote and semicolon: …/product|';  →  …/prodct
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Backspace');
    await expect(squiggles.first()).toBeVisible({ timeout: 15_000 });
    // F8: Monaco's "go to next problem" shows the message.
    await page.keyboard.press('F8');
    await expect(
      page
        .locator('.monaco-editor .marker-widget')
        .getByText(/Cannot find module '\.\.\/catalog\/prodct'/),
    ).toBeVisible({ timeout: 15_000 });
  });

  test('build in the browser, use the preview, run the visible tests, fix a compiler error', async ({
    page,
  }) => {
    await openFresh(page);
    await expect(page.getByText(/builds and runs in your browser/)).toBeVisible();
    const toolbar = page.locator('header.toolbar');
    const frame = page.frameLocator('iframe[title="Application preview"]');

    // The starter builds (its tasks are incomplete, not broken) and fails the visible tests.
    await toolbar.getByRole('button', { name: 'Build preview' }).click();
    // (Its empty-cart message is a task of its own.)
    await expect(frame.getByRole('heading', { name: 'Your cart' })).toBeVisible({
      timeout: 120_000,
    });
    await toolbar.getByRole('button', { name: 'Run tests' }).click();
    await expect(page.locator('app-run-results .summary')).toContainText(
      /Visible tests in your browser:\s*Tests failed/,
      { timeout: 120_000 },
    );
    await page.getByRole('tab', { name: 'Tasks' }).click();
    await expect(page.locator('app-task-panel li.task').first().locator('.state-line')).toHaveText(
      'Failed',
    );

    // Complete every task with the reference's code.
    await allTasks(page);
    await expect(
      page.getByText('Preview is out of date. Build to see your latest changes.'),
    ).toBeVisible();

    // Protected code cannot be edited.
    await page.keyboard.press('ControlOrMeta+Home');
    await page
      .locator('app-project-editor .view-line', { hasText: 'protected readonly products' })
      .first()
      .click();
    await page.keyboard.type('x');
    await expect(page.getByText(/provided by PracStack and is read-only/).first()).toBeVisible();

    // The preview runs the real application, built in this browser.
    await toolbar.getByRole('button', { name: 'Build preview' }).click();
    const addLamp = frame.getByRole('button', { name: 'Add Desk lamp to cart' });
    await expect(addLamp).toBeVisible({ timeout: 60_000 });
    await addLamp.click();
    await addLamp.click();
    await expect(frame.getByRole('list', { name: 'Cart' })).toContainText(/Desk lamp\s*×\s*2/);
    await expect(frame.getByTestId('subtotal')).toHaveText('$48.00');
    await frame.getByRole('button', { name: 'Decrease Desk lamp' }).click();
    await frame.getByRole('button', { name: 'Remove Desk lamp' }).click();
    await expect(frame.getByText('Your cart is empty')).toBeVisible();
    // The frame is sandboxed: an opaque origin, without PracStack's page, storage or
    // cookies. Its application gets what a fresh browser profile has: empty storage
    // and no cookies of its own, while the workspace's storage holds the draft.
    const isolation = await page
      .frames()
      .find((f) => f.url().endsWith('/preview/frame.html'))
      ?.evaluate(() => {
        const attempt = (f: () => unknown) => {
          try {
            return String(f());
          } catch {
            return 'blocked';
          }
        };
        return [
          self.origin,
          attempt(() => window.parent.document.title),
          attempt(() => window.parent.localStorage.length),
          attempt(() => localStorage.length),
          attempt(() => document.cookie),
        ];
      });
    expect(isolation).toEqual(['null', 'blocked', 'blocked', '0', '']);
    expect(await page.evaluate(() => localStorage.length)).toBeGreaterThan(0);

    // Visible tests in this browser: all pass; tasks show it, as practice (not verified).
    await toolbar.getByRole('button', { name: 'Run tests' }).click();
    await expect(page.locator('app-run-results .summary')).toContainText(
      /Visible tests in your browser:\s*Accepted/,
      { timeout: 120_000 },
    );
    await expect(page.getByText(/5\/5 visible/)).toBeVisible();
    await expect(page.getByText(/Practice run in your browser: not recorded/)).toBeVisible();
    await page.getByRole('tab', { name: 'Tasks' }).click();
    const states = page.locator('app-task-panel li.task .state-line');
    await expect(states.first()).toHaveText('Visible tests passed');
    expect(new Set(await states.allInnerTexts())).toEqual(new Set(['Visible tests passed']));

    // A template error: the build fails with the file and line, then recovers.
    const html = regionsOf('cart.html');
    await replaceRegion(
      page,
      /Show the products/,
      `${html.get('product-list')!}\n<p>{{ notAMember() }}</p>`,
    );
    await toolbar.getByRole('button', { name: 'Build preview' }).click();
    await expect(page.locator('pre.logs')).toContainText(
      /ERROR src\/app\/cart\/cart\.html:\d+:\d+ TS2339: Property 'notAMember' does not exist/,
      { timeout: 60_000 },
    );
    await replaceRegion(page, /Show the products/, html.get('product-list')!);
    await toolbar.getByRole('button', { name: 'Build preview' }).click();
    await expect(addLamp).toBeVisible({ timeout: 60_000 });

    // The draft survives a reload.
    await page.waitForTimeout(1000);
    await page.reload();
    await expect(page.getByRole('region', { name: 'Application preview' })).toBeVisible();
    await toolbar.getByRole('button', { name: 'Build preview' }).click();
    await expect(addLamp).toBeVisible({ timeout: 120_000 });
  });
});

test.describe('Angular submission (server grading, Docker)', () => {
  test.skip(skip, 'needs Docker and the web runner images');
  test.setTimeout(420_000);

  test('submits for authoritative grading: accepted, solved, recorded', async ({ page }) => {
    await openFresh(page);
    await allTasks(page);
    await page.locator('header.toolbar').getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByText('Submission: Accepted', { exact: true })).toBeVisible({
      timeout: 360_000,
    });
    await expect(page.getByText('Solved. Your progress is saved.')).toBeVisible();
    await page.getByRole('tab', { name: 'Tasks' }).click();
    await expect(page.locator('app-task-panel li.task .state-line').first()).toHaveText(
      'Verified on submission',
    );
  });
});
