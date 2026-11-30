import { expect, type Page, test } from '@playwright/test';

/*
 * Regressions found on production (2026-11-29), with real mouse and keyboard input:
 *
 * 1. The editor's context menu had no background: Monaco puts it (in a shadow
 *    root) beside the editor, where its theme variables were not defined.
 * 2. Selections were invisible in files with editable regions: the opaque
 *    shading of protected, marker and editable lines covered them.
 *
 * Selections are proven by copying them, and their visibility by the styles
 * actually rendered. Screenshots go to test-results/editor-*.png.
 */

const WORKSPACE = '/web-challenges/shopping-cart/angular/workspace';

async function openFresh(page: Page): Promise<void> {
  await page.goto(WORKSPACE);
  await expect(page.locator('app-project-editor .view-lines')).toBeVisible();
  const reset = page.getByRole('button', { name: 'Reset' });
  if (await reset.isEnabled()) {
    await reset.click();
    await page.getByRole('dialog').getByRole('button', { name: /Reset/ }).click();
  }
  await expect(page.locator('.tab.active')).toContainText('cart.ts');
}

const line = (page: Page, text: string) =>
  page.locator('app-project-editor .view-line', { hasText: text }).first();

/**
 * The point just after a line's last character. (Dragging to the line element's
 * full width would leave the editor and make Monaco scroll, as it should.)
 */
async function endOf(page: Page, text: string): Promise<{ x: number; y: number }> {
  const b = await line(page, text).locator('span > span').last().boundingBox();
  return { x: b!.x + b!.width - 1, y: b!.y + b!.height / 2 };
}

async function copied(page: Page): Promise<string> {
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await page.keyboard.press('ControlOrMeta+C');
  return (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
}

/** The menu's root (Monaco may render it in a shadow root) and its computed styles. */
function menuStyles(page: Page) {
  return page.evaluate(() => {
    // Shadow roots first: Monaco renders the visible menu in one.
    const roots: (Document | ShadowRoot)[] = [];
    for (const el of document.querySelectorAll('*')) if (el.shadowRoot) roots.push(el.shadowRoot);
    roots.push(document);
    for (const root of roots) {
      const menu = root.querySelector<HTMLElement>(
        '.monaco-menu-container .monaco-menu, .context-view .monaco-menu',
      );
      if (!menu) continue;
      const box = menu.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      const container = (menu.closest('.monaco-menu-container') ?? menu) as HTMLElement;
      const label = menu.querySelector<HTMLElement>('.action-label');
      const focused = menu.querySelector<HTMLElement>('.action-item.focused .action-menu-item');
      return {
        // Monaco paints the menu on the scrollable element around it.
        background: getComputedStyle(menu.closest('.monaco-scrollable-element') ?? menu)
          .backgroundColor,
        containerShadow: getComputedStyle(container).boxShadow,
        border: getComputedStyle(menu).borderTopColor,
        text: label ? getComputedStyle(label).color : '',
        focusedBackground: focused ? getComputedStyle(focused).backgroundColor : '',
        box: { left: box.left, top: box.top, right: box.right, bottom: box.bottom },
        viewport: { w: innerWidth, h: innerHeight },
      };
    }
    return undefined;
  });
}

const alpha = (color: string) => {
  const m = /rgba?\(([^)]+)\)/.exec(color);
  const parts = m?.[1]?.split(/[ ,/]+/).filter(Boolean) ?? [];
  return parts.length === 4 ? Number(parts[3]) : parts.length === 3 ? 1 : 0;
};

test.describe('Monaco editor regressions', () => {
  test.setTimeout(120_000);
  test.describe.configure({ mode: 'serial' });

  test('the context menu is opaque, readable, in view, navigable and dismissible', async ({
    page,
  }) => {
    await openFresh(page);
    await line(page, "selector: 'app-cart'").click({ button: 'right' });
    await expect.poll(() => menuStyles(page)).toBeDefined();
    const styles = await menuStyles(page);
    expect(alpha(styles!.background), styles!.background).toBe(1);
    expect(styles!.background).toBe('rgb(255, 255, 255)');
    expect(styles!.containerShadow).not.toBe('none');
    // Dark text on the white menu.
    expect(styles!.text).not.toBe('');
    expect(alpha(styles!.text)).toBe(1);
    // Entirely in the window (not clipped by the editor or the panels).
    expect(styles!.box.left).toBeGreaterThanOrEqual(0);
    expect(styles!.box.top).toBeGreaterThanOrEqual(0);
    expect(styles!.box.right).toBeLessThanOrEqual(styles!.viewport.w);
    expect(styles!.box.bottom).toBeLessThanOrEqual(styles!.viewport.h);
    await page.screenshot({ path: 'test-results/editor-context-menu.png' });
    // Keyboard: the arrow keys move a visible highlight; Escape closes the menu.
    await page.keyboard.press('ArrowDown');
    await expect.poll(async () => alpha((await menuStyles(page))?.focusedBackground ?? '')).toBe(1);
    await page.keyboard.press('Escape');
    await expect.poll(() => menuStyles(page)).toBeUndefined();
  });

  test('mouse, keyboard and double-click selections select the code, visibly', async ({ page }) => {
    await openFresh(page);
    // Drag across three protected lines.
    const from = await line(page, "selector: 'app-cart'").boundingBox();
    const to = await endOf(page, "styleUrl: './cart.css'");
    await page.mouse.move(from!.x + 4, from!.y + from!.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await page.mouse.up();
    expect(await copied(page)).toBe(
      "  selector: 'app-cart',\n  templateUrl: './cart.html',\n  styleUrl: './cart.css',",
    );
    // Visible: highlight rectangles, and nothing opaque painted over them.
    await expect(page.locator('app-project-editor .selected-text').first()).toBeVisible();
    const covers = await page.evaluate(() =>
      [...document.querySelectorAll('app-project-editor .view-overlays [class*="ps-"]')].map(
        (e) => getComputedStyle(e).backgroundColor,
      ),
    );
    for (const c of covers) expect(alpha(c), c).toBeLessThan(0.2);
    await page.screenshot({ path: 'test-results/editor-selection.png' });

    // Double-click selects a word.
    const word = await line(page, "templateUrl: './cart.html'").boundingBox();
    // Inside the word (after the two-space indent).
    await page.mouse.dblclick(word!.x + 45, word!.y + word!.height / 2);
    expect(await copied(page)).toBe('templateUrl');

    // Shift+End from the start of a line.
    await line(page, 'export class Cart').click({ position: { x: 1, y: 5 } });
    await page.keyboard.press('Home');
    await page.keyboard.press('Shift+End');
    expect(await copied(page)).toBe('export class Cart {');
  });

  test('selections may cross protected code; protected edits are refused, editable ones work', async ({
    page,
  }) => {
    await openFresh(page);
    // From the last import (editable) into the decorator (protected).
    const from = await line(page, 'import { PRODUCTS }').boundingBox();
    const to = await endOf(page, '@Component({');
    await page.mouse.move(from!.x + 4, from!.y + from!.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await page.mouse.up();
    const crossing = await copied(page);
    expect(crossing).toContain("import { PRODUCTS } from '../catalog/products';");
    expect(crossing).toContain('@Component({');
    // Typing over a selection that includes protected code changes nothing.
    await page.keyboard.type('x');
    await expect(
      page.getByText(/provided by PracStack|can't be changed|cannot be changed/i).first(),
    ).toBeVisible();
    await line(page, '@Component({').click();
    await page.keyboard.press('Home');
    await page.keyboard.press('Shift+End');
    expect(await copied(page)).toBe('@Component({');

    // An editable region: type, undo, redo.
    await page.getByRole('tab', { name: 'Tasks' }).click();
    await page
      .locator('app-task-panel')
      .getByRole('button', { name: /Add products to the cart/ })
      .first()
      .click();
    await page.keyboard.press('End');
    await page.keyboard.type(' // mine');
    await expect(line(page, '// mine')).toBeVisible();
    await page.keyboard.press('ControlOrMeta+Z');
    await expect(page.locator('app-project-editor .view-line', { hasText: '// mine' })).toHaveCount(
      0,
    );
    await page.keyboard.press('ControlOrMeta+Y');
    await expect(line(page, '// mine')).toBeVisible();
  });

  test('selection keeps working after resizing panes, switching files and building', async ({
    page,
  }) => {
    await openFresh(page);
    // Resize the editor/preview divider, including an interrupted drag (the pointer leaves the window).
    const divider = page.getByRole('separator', { name: 'Resize the preview' });
    const box = await divider.boundingBox();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.down();
    await page.mouse.move(box!.x - 80, box!.y + box!.height / 2, { steps: 6 });
    await page.mouse.up();
    await page.mouse.move(box!.x - 40, box!.y + 20);
    await page.mouse.down();
    await page.mouse.move(-10, -10, { steps: 3 });
    await page.mouse.up();
    // Nothing global is left behind.
    expect(await page.evaluate(() => getComputedStyle(document.body).userSelect)).not.toBe('none');
    await expect(page.locator('.dragging')).toHaveCount(0);

    const selectLine = async (text: string) => {
      await expect(line(page, text)).toBeVisible();
      const b = await line(page, text).boundingBox();
      await page.mouse.move(b!.x + 2, b!.y + b!.height / 2);
      await page.mouse.down();
      const end = await endOf(page, text);
      await page.mouse.move(end.x, end.y, { steps: 8 });
      await page.mouse.up();
      return copied(page);
    };
    expect(await selectLine('export class Cart')).toContain('export class Cart');

    // Another file (read-only), and back.
    await page.getByRole('tab', { name: 'Files' }).click();
    await page.getByRole('treeitem', { name: /^product\.ts/ }).click();
    await expect(page.locator('.tab.active')).toContainText('product.ts');
    expect(await selectLine('export interface Product')).toContain('export interface Product');
    await page.keyboard.press('ControlOrMeta+A');
    expect(await copied(page)).toContain('export interface CartLine');

    // After a build in the browser.
    await page.locator('.tab', { hasText: 'cart.ts' }).click();
    await page.locator('header.toolbar').getByRole('button', { name: 'Build preview' }).click();
    await expect(
      page
        .frameLocator('iframe[title="Application preview"]')
        .getByRole('heading', { name: 'Your cart' }),
    ).toBeVisible({ timeout: 120_000 });
    expect(await selectLine('export class Cart')).toContain('export class Cart');
  });

  test('the single-file editor (coding challenges) has the same opaque menu and visible selection', async ({
    page,
  }) => {
    await page.goto('/challenges/pangram/workspace');
    await expect(page.locator('.monaco-editor .view-lines')).toBeVisible();
    await page.locator('.monaco-editor .view-line').first().click({ button: 'right' });
    await expect.poll(() => menuStyles(page)).toBeDefined();
    expect((await menuStyles(page))?.background).toBe('rgb(255, 255, 255)');
    await page.keyboard.press('Escape');
    await page.locator('.monaco-editor .view-line').first().click();
    await page.keyboard.press('ControlOrMeta+A');
    await expect(page.locator('.monaco-editor .selected-text').first()).toBeVisible();
  });
});
