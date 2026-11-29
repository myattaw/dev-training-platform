// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest';
import { accessibleName, findAll, findOne, roleOf, textMatches } from './locators';
import { runScenario, type HarnessContext } from './runner';

/*
 * The in-browser harness's locators and actions, against plain DOM. The parity
 * check (scripts/check-parity.ts) compares the whole harness with the server's
 * Playwright probe on every challenge in a real browser; these pin the rules.
 */

function page(html: string): Document {
  document.body.innerHTML = html;
  return document;
}

describe('locators (Playwright semantics)', () => {
  it('matches text like Playwright: collapsed whitespace, case-insensitive unless exact', () => {
    expect(textMatches('  Desk   lamp ', 'desk lamp', false)).toBe(true);
    expect(textMatches('Desk lamp', 'desk lamp', true)).toBe(false);
    expect(textMatches('Desk lamp × 2', 'Desk lamp', true)).toBe(false);
  });

  it('finds roles, implicit and explicit, by accessible name', () => {
    const doc = page(`
      <h2>Your cart</h2>
      <button aria-label="Add Desk lamp to cart">Add</button>
      <a href="/x">Details</a><a>not a link</a>
      <div role="alert">Saved</div>
      <ul aria-label="Cart"><li>Desk lamp × 1</li></ul>
      <table><caption>Employees</caption><thead><tr><th>Name</th></tr></thead>
        <tbody><tr><td>Ada</td></tr></tbody></table>`);
    expect(
      findOne(doc, { role: 'button', name: 'Add Desk lamp to cart', exact: true })?.textContent,
    ).toBe('Add');
    expect(findOne(doc, { role: 'button', name: 'Add', exact: true })).toBeUndefined();
    expect(findAll(doc, { role: 'link' })).toHaveLength(1);
    expect(findOne(doc, { role: 'heading', name: 'cart' })).toBeDefined();
    expect(findOne(doc, { role: 'alert' })?.textContent).toBe('Saved');
    const items = findAll(doc, {
      role: 'listitem',
      within: { role: 'list', name: 'Cart', exact: true },
    });
    expect(items.map((e) => e.textContent)).toEqual(['Desk lamp × 1']);
    const rows = findAll(doc, {
      role: 'row',
      within: {
        role: 'rowgroup',
        nth: 1,
        within: { role: 'table', name: 'Employees', exact: true },
      },
    });
    expect(rows.map((r) => r.textContent?.trim())).toEqual(['Ada']);
    expect(roleOf(doc.querySelector('th') as Element)).toBe('columnheader');
  });

  it('leaves elements hidden from the accessibility tree out of role queries', () => {
    const doc = page(
      `<button hidden>Gone</button><div aria-hidden="true"><button>Also gone</button></div><button>Here</button>`,
    );
    expect(findAll(doc, { role: 'button' }).map((b) => b.textContent)).toEqual(['Here']);
  });

  it('finds fields by label (for=, wrapping, aria-label) and placeholder', () => {
    const doc = page(`
      <label for="email">Email</label><input id="email">
      <label>Name <input id="name"></label>
      <input aria-label="Search" id="search" placeholder="Find an employee">`);
    expect(findOne(doc, { label: 'Email', exact: true })?.id).toBe('email');
    expect(findOne(doc, { label: 'Name', exact: true })?.id).toBe('name');
    expect(findOne(doc, { label: 'search' })?.id).toBe('search');
    expect(findOne(doc, { placeholder: 'Find an employee' })?.id).toBe('search');
    expect(accessibleName(doc.getElementById('name') as Element)).toBe('Name');
  });

  it('finds text in the innermost element, and test ids', () => {
    const doc = page(`<section><p>Total: <strong data-testid="total">$9.00</strong></p></section>`);
    expect(findAll(doc, { text: 'Total' }).map((e) => e.tagName)).toEqual(['P']);
    expect(findOne(doc, { testId: 'total' })?.textContent).toBe('$9.00');
  });
});

describe('runScenario', () => {
  // jsdom has no layout: every element gets a box, as in a browser.
  beforeAll(() => {
    Element.prototype.getClientRects = () => [new DOMRect(0, 0, 10, 10)] as unknown as DOMRectList;
  });

  const ctx = (overrides: Partial<HarnessContext> = {}): HarnessContext => ({
    document,
    requests: () => [],
    pendingResponses: () => 0,
    errors: [],
    navigate: () => undefined,
    currentUrl: () => '/',
    ...overrides,
  });

  it('performs actions with real events and reports observations (no expected values)', async () => {
    page(
      `<label for="q">Search</label><input id="q"><button id="go">Go</button><output data-testid="out"></output>`,
    );
    const input = document.getElementById('q') as HTMLInputElement;
    const out = document.querySelector('output') as HTMLOutputElement;
    input.addEventListener('input', () => (out.textContent = input.value.toUpperCase()));
    let blurred = false;
    input.addEventListener('blur', () => (blurred = true));
    document.getElementById('go')?.addEventListener('click', () => (out.textContent += '!'));
    const result = await runScenario(
      {
        path: '/',
        viewport: 'desktop',
        api: { basePath: '/api', collections: [] },
        steps: [
          {
            do: { fill: { label: 'Search', exact: true }, value: 'abc' },
            observe: [{ text: { testId: 'out' } }],
          },
          {
            do: { click: { role: 'button', name: 'Go', exact: true } },
            observe: [{ text: { testId: 'out' } }, { value: { label: 'Search' } }],
          },
        ],
      },
      ctx(),
    );
    expect(result.failedStep).toBeUndefined();
    expect(result.observations).toEqual([['ABC'], ['ABC!', 'abc']]);
    // Leaving the field for the button blurs it (Angular's touched state depends on it).
    expect(blurred).toBe(true);
  });

  it('reports a missing element as the failed step, like the probe', async () => {
    page('<p>Nothing here</p>');
    const result = await runScenario(
      {
        path: '/',
        viewport: 'desktop',
        api: { basePath: '/api', collections: [] },
        steps: [{ do: { click: { role: 'button', name: 'Save', exact: true } }, observe: [] }],
      },
      ctx(),
    );
    expect(result.failedStep).toMatchObject({ index: 0 });
    expect(result.failedStep?.message).toContain('Could not find the button "Save"');
  }, 10_000);
});
