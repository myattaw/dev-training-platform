import type {
  UiAction,
  UiExpectation,
  UiMatcher,
  UiStep,
  UiTarget,
  UiWebTest,
} from '@pracstack/content-model';

/**
 * Authoring helpers for frontend (browser) tests. Targets are found the way a
 * user finds them (role and accessible name, label, text) or by a documented
 * `data-testid`; every name a test relies on must be stated in the
 * assignment's instructions or starter code.
 *
 *   uiTest('adds-to-cart', 'cart', 'Adding a product shows a cart line', [
 *     step(click(button('Add Desk lamp to cart')), see.texts(items('Cart'), { someMatch: ['Desk lamp'] })),
 *   ])
 */

export const uiTest = (
  id: string,
  category: string,
  description: string,
  steps: readonly UiStep[],
  options: Pick<UiWebTest, 'path' | 'viewport' | 'api'> = {},
): UiWebTest => ({ kind: 'ui', id, category, description, ...options, steps });

/** One step: an optional action, then expectations. */
export function step(action: UiAction | undefined, ...expect: UiExpectation[]): UiStep {
  return { ...(action ? { do: action } : {}), ...(expect.length ? { expect } : {}) };
}

/* ---------- targets ---------- */

export const role = (r: string, name?: string, exact?: boolean): UiTarget => ({
  role: r,
  ...(name !== undefined ? { name } : {}),
  ...(exact !== undefined ? { exact } : {}),
});
export const button = (name: string): UiTarget => ({ role: 'button', name, exact: true });
export const link = (name: string): UiTarget => ({ role: 'link', name, exact: true });
export const heading = (name: string): UiTarget => ({ role: 'heading', name });
export const label = (l: string, exact = true): UiTarget => ({ label: l, exact });
export const text = (t: string, exact = false): UiTarget => ({ text: t, exact });
export const testId = (id: string): UiTarget => ({ testId: id });
export const placeholder = (p: string): UiTarget => ({ placeholder: p, exact: true });
/** The list items of the list (or region) with this accessible name. */
export const items = (listName: string): UiTarget => ({
  role: 'listitem',
  within: { role: 'list', name: listName, exact: true },
});
/** The data rows (excluding the header row) of the table with this accessible name. */
export const rows = (tableName: string): UiTarget => ({
  role: 'row',
  within: { role: 'rowgroup', nth: 1, within: { role: 'table', name: tableName, exact: true } },
});
export const within = (target: UiTarget, container: UiTarget): UiTarget => ({
  ...target,
  within: container,
});
export const nth = (target: UiTarget, n: number): UiTarget => ({ ...target, nth: n });

/* ---------- actions ---------- */

export const goto = (path: string): UiAction => ({ goto: path });
export const click = (t: UiTarget): UiAction => ({ click: t });
export const fill = (t: UiTarget, value: string): UiAction => ({ fill: t, value });
export const type = (t: UiTarget, value: string, delayMs?: number): UiAction => ({
  type: t,
  value,
  ...(delayMs !== undefined ? { delayMs } : {}),
});
export const select = (t: UiTarget, value: string): UiAction => ({ select: t, value });
export const check = (t: UiTarget): UiAction => ({ check: t });
export const uncheck = (t: UiTarget): UiAction => ({ uncheck: t });
export const press = (t: UiTarget, key: string): UiAction => ({ press: t, key });
export const wait = (ms: number): UiAction => ({ wait: ms });
export const waitForApi = (): UiAction => ({ waitForApi: true });

/* ---------- expectations ---------- */

type M = UiMatcher & { readonly says?: string };

export const see = {
  text: (t: UiTarget, m: M): UiExpectation => ({ text: t, ...m }),
  texts: (t: UiTarget, m: M): UiExpectation => ({ texts: t, ...m }),
  count: (t: UiTarget, n: number, says?: string): UiExpectation => ({
    count: t,
    equals: n,
    ...(says ? { says } : {}),
  }),
  visible: (t: UiTarget, says?: string): UiExpectation => ({
    visible: t,
    ...(says ? { says } : {}),
  }),
  hidden: (t: UiTarget, says?: string): UiExpectation => ({
    visible: t,
    equals: false,
    ...(says ? { says } : {}),
  }),
  value: (t: UiTarget, m: M): UiExpectation => ({ value: t, ...m }),
  disabled: (t: UiTarget, says?: string): UiExpectation => ({
    disabled: t,
    ...(says ? { says } : {}),
  }),
  enabled: (t: UiTarget, says?: string): UiExpectation => ({
    disabled: t,
    equals: false,
    ...(says ? { says } : {}),
  }),
  checked: (t: UiTarget, on = true): UiExpectation => ({ checked: t, equals: on }),
  attribute: (t: UiTarget, name: string, m: M): UiExpectation => ({ attribute: t, name, ...m }),
  url: (m: M): UiExpectation => ({ url: true, ...m }),
  requests: (m: M): UiExpectation => ({ requests: true, ...m }),
  noErrors: (): UiExpectation => ({ pageErrors: true, says: 'the page has no errors' }),
};
