import { expect, type Page, test } from '@playwright/test';

/*
 * Skill Mastery technology pages: the horizontal learning roadmap, the
 * selected topic's skills below it, and the All skills view. Screenshots of
 * the five reference viewports go to test-results/roadmap-*.png for review.
 */

const noPageOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test.describe('learning roadmap', () => {
  test('lays out topics left to right along their prerequisites, compactly', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/skills/angular');
    const graph = page.locator('app-learning-roadmap .graph');
    await expect(graph).toBeVisible();
    const stages = graph.locator('.stage');
    await expect(stages).toHaveCount(5);
    await expect(stages.first().locator('.stage-name')).toContainText('Foundations');
    // Stages run left to right; the roadmap stays a few nodes tall.
    const xs = await stages.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().left));
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    const box = await graph.boundingBox();
    expect(box?.height ?? 0).toBeLessThan(400);
    expect(await noPageOverflow(page)).toBe(true);
    // Every connector goes from a node's right edge to a later node's left edge.
    const lines = graph.locator('svg.lines path:not(.arrow)');
    expect(await lines.count()).toBeGreaterThan(10);
    const ok = await graph.evaluate((el) =>
      [...el.querySelectorAll('svg.lines > path')].every((p) => {
        const d = p.getAttribute('d') ?? '';
        const nums = d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
        return nums.length >= 8 && (nums.at(-2) ?? 0) > (nums[0] ?? 0);
      }),
    );
    expect(ok).toBe(true);
  });

  test('selects a topic, shows only its skills, and practices from there', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/skills/angular');
    const node = page.locator('app-learning-roadmap .graph [data-topic="ng-forms"]');
    await node.click();
    await expect(page).toHaveURL(/topic=ng-forms/);
    await expect(node).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#selected-topic')).toHaveText('Forms');
    const rows = page.locator('section.topic tbody tr');
    await expect(page.locator('section.topic')).toContainText('Typed reactive forms');
    // Only this topic's skills: none from another topic.
    await expect(page.locator('section.topic')).not.toContainText('Writable and computed signals');
    await expect(page.locator('section.topic .topic-facts')).toContainText('Builds on');
    // The selection survives a reload.
    await page.reload();
    await expect(page.locator('#selected-topic')).toHaveText('Forms');
    // Practice opens the skill's practice page.
    await rows.first().locator('.action a:not(.lesson-link)').click();
    await expect(page).toHaveURL(/\/skills\/angular\/[a-z0-9-]+\/practice$/);
  });

  test('works from the keyboard: one tab stop, arrows move, Enter selects', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/skills/angular?topic=ng-fundamentals');
    const first = page.locator('app-learning-roadmap .graph [data-topic="ng-fundamentals"]');
    await first.focus();
    await page.keyboard.press('ArrowRight');
    const focused = page.locator('app-learning-roadmap .graph .node:focus');
    const id = await focused.getAttribute('data-topic');
    expect(id).not.toBe('ng-fundamentals');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`topic=${id}`));
    // Only one node is in the tab order.
    expect(await page.locator('app-learning-roadmap .graph .node[tabindex="0"]').count()).toBe(1);
  });

  test('All skills lists every topic; small screens get a grouped list', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/skills/angular');
    await page.getByRole('button', { name: 'All skills' }).click();
    await expect(page).toHaveURL(/view=all/);
    await expect(page.locator('app-panel')).toHaveCount(16);
    await page.getByRole('button', { name: 'Learning roadmap' }).click();
    await expect(page.locator('app-learning-roadmap')).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await expect(page.locator('app-learning-roadmap .graph')).toBeHidden();
    await expect(page.locator('app-learning-roadmap .list')).toBeVisible();
    await page.locator('app-learning-roadmap .list .list-node', { hasText: 'Routing' }).click();
    await expect(page.locator('#selected-topic')).toHaveText('Routing');
    expect(await noPageOverflow(page)).toBe(true);
  });

  test('every technology gets its roadmap without page overflow', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    for (const id of [
      'typescript',
      'python',
      'java',
      'swift',
      'spring-boot',
      'engineering-practices',
      'aws-foundations',
      'aws',
      'aws-architecture',
      'azure-fundamentals',
      'docker',
      'kubernetes',
      'terraform',
      'aws-operations',
    ]) {
      await page.goto(`/skills/${id}`);
      await expect(page.locator('app-learning-roadmap .graph .node').first()).toBeVisible();
      await expect(page.locator('#selected-topic')).toBeVisible();
      expect(await noPageOverflow(page), id).toBe(true);
    }
  });

  test('screenshots at the reference viewports', async ({ page }) => {
    for (const [w, h] of [
      [1920, 1080],
      [1440, 900],
      [1366, 768],
      [1024, 768],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/skills/angular');
      await expect(page.locator('#selected-topic')).toBeVisible();
      await page.waitForTimeout(300);
      expect(await noPageOverflow(page), `${w}x${h}`).toBe(true);
      await page.screenshot({ path: `test-results/roadmap-angular-${w}x${h}.png` });
    }
  });
});
