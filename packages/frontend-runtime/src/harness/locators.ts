import type { UiTarget } from '@pracstack/content-model';

/**
 * DOM locators with the semantics of the Playwright locators the server's
 * browser probe uses (getByRole, getByLabel, getByText, getByTestId,
 * getByPlaceholder), for the in-browser visible tests. They cover the roles
 * and names PracStack's frontend tests use; the server's probe stays the
 * authority (docs/frontend-challenges.md, "Browser practice").
 *
 * Text matching as in Playwright: whitespace is collapsed; `exact` compares
 * the whole (trimmed) text case-sensitively, otherwise a case-insensitive
 * substring.
 */

const collapse = (s: string) => s.replace(/\s+/g, ' ').trim();

export function textMatches(actual: string, wanted: string, exact: boolean | undefined): boolean {
  const a = collapse(actual);
  const w = collapse(wanted);
  return exact ? a === w : a.toLowerCase().includes(w.toLowerCase());
}

/* ---------- roles ---------- */

const INPUT_ROLES: Readonly<Record<string, string>> = {
  button: 'button',
  submit: 'button',
  reset: 'button',
  image: 'button',
  checkbox: 'checkbox',
  radio: 'radio',
  range: 'slider',
  number: 'spinbutton',
  search: 'searchbox',
  email: 'textbox',
  tel: 'textbox',
  text: 'textbox',
  url: 'textbox',
  password: 'textbox',
};

/** The element's role: explicit (`role="…"`, first token) or implicit (HTML-AAM). */
export function roleOf(el: Element): string | undefined {
  const explicit = el.getAttribute('role')?.trim().split(/\s+/)[0];
  if (explicit) return explicit;
  const tag = el.tagName.toLowerCase();
  switch (tag) {
    case 'button':
      return 'button';
    case 'a':
    case 'area':
      return el.hasAttribute('href') ? 'link' : undefined;
    case 'h1':
    case 'h2':
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6':
      return 'heading';
    case 'ul':
    case 'ol':
    case 'menu':
      return 'list';
    case 'li':
      return 'listitem';
    case 'nav':
      return 'navigation';
    case 'main':
      return 'main';
    case 'header':
      return el.closest('article, aside, main, nav, section') ? undefined : 'banner';
    case 'footer':
      return el.closest('article, aside, main, nav, section') ? undefined : 'contentinfo';
    case 'aside':
      return 'complementary';
    case 'section':
      return el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby')
        ? 'region'
        : undefined;
    case 'form':
      return 'form';
    case 'article':
      return 'article';
    case 'dialog':
      return 'dialog';
    case 'table':
      return 'table';
    case 'thead':
    case 'tbody':
    case 'tfoot':
      return 'rowgroup';
    case 'tr':
      return 'row';
    case 'th':
      return el.getAttribute('scope') === 'row' ? 'rowheader' : 'columnheader';
    case 'td':
      return 'cell';
    case 'select':
      return el.hasAttribute('multiple') || Number(el.getAttribute('size') ?? 0) > 1
        ? 'listbox'
        : 'combobox';
    case 'option':
      return 'option';
    case 'textarea':
      return 'textbox';
    case 'img':
      return el.getAttribute('alt') === '' ? 'presentation' : 'img';
    case 'progress':
      return 'progressbar';
    case 'output':
      return 'status';
    case 'hr':
      return 'separator';
    case 'fieldset':
      return 'group';
    case 'input': {
      const type = (el.getAttribute('type') ?? 'text').toLowerCase();
      if (type === 'hidden') return undefined;
      if (el.hasAttribute('list') && ['text', 'search', 'email', 'tel', 'url'].includes(type))
        return 'combobox';
      return INPUT_ROLES[type] ?? 'textbox';
    }
    default:
      return undefined;
  }
}

/** Roles whose accessible name comes from their content. */
const NAME_FROM_CONTENT = new Set([
  'button',
  'cell',
  'checkbox',
  'columnheader',
  'gridcell',
  'heading',
  'link',
  'listitem',
  'menuitem',
  'option',
  'radio',
  'row',
  'rowheader',
  'switch',
  'tab',
  'tooltip',
  'treeitem',
]);

/** Hidden from the accessibility tree (as getByRole excludes by default). */
export function isHiddenFromTree(el: Element): boolean {
  for (let e: Element | null = el; e; e = e.parentElement) {
    if (e.getAttribute('aria-hidden') === 'true') return true;
    if ((e as HTMLElement).hidden) return true;
    const style = getComputedStyle(e);
    if (style.display === 'none') return true;
    if (e === el && style.visibility === 'hidden') return true;
  }
  return false;
}

function textAlternative(el: Element, visited: Set<Element>): string {
  if (visited.has(el)) return '';
  visited.add(el);
  let out = '';
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) out += node.textContent ?? '';
    else if (node instanceof Element) {
      if (isHiddenFromTree(node)) continue;
      const label = node.getAttribute('aria-label');
      if (label) out += ` ${label} `;
      else if (node instanceof HTMLImageElement) out += node.alt;
      else if (
        node instanceof HTMLInputElement &&
        ['button', 'submit', 'reset'].includes(node.type)
      )
        out += node.value;
      else {
        const inline = getComputedStyle(node).display.startsWith('inline');
        const inner = textAlternative(node, visited);
        out += inline ? inner : ` ${inner} `;
      }
    }
  }
  return out;
}

function labelledBy(el: Element): string | undefined {
  const ids = el.getAttribute('aria-labelledby');
  if (!ids) return undefined;
  const doc = el.ownerDocument;
  return ids
    .split(/\s+/)
    .map((id) => doc.getElementById(id))
    .filter((e): e is HTMLElement => e !== null)
    .map((e) => e.getAttribute('aria-label') ?? textAlternative(e, new Set()))
    .join(' ');
}

function labelsOf(el: Element): HTMLLabelElement[] {
  const labels = (el as HTMLInputElement).labels;
  return labels ? Array.from(labels) : [];
}

/** The accessible name, as far as PracStack's tests need it (accname 1.2, simplified). */
export function accessibleName(el: Element): string {
  const by = labelledBy(el);
  if (by?.trim()) return collapse(by);
  const aria = el.getAttribute('aria-label');
  if (aria?.trim()) return collapse(aria);
  if (
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement
  ) {
    const labels = labelsOf(el);
    if (labels.length > 0)
      return collapse(labels.map((l) => textAlternative(l, new Set([el]))).join(' '));
    if (el instanceof HTMLInputElement && ['button', 'submit', 'reset'].includes(el.type))
      return collapse(
        el.value || (el.type === 'submit' ? 'Submit' : el.type === 'reset' ? 'Reset' : ''),
      );
    if (el instanceof HTMLInputElement && el.type === 'image') return collapse(el.alt);
    const title = el.getAttribute('title') ?? el.getAttribute('placeholder');
    return collapse(title ?? '');
  }
  if (el instanceof HTMLImageElement) return collapse(el.alt || el.title);
  if (el instanceof HTMLTableElement) {
    const caption = el.caption;
    if (caption) return collapse(textAlternative(caption, new Set()));
  }
  if (el instanceof HTMLFieldSetElement) {
    const legend = el.querySelector(':scope > legend');
    if (legend) return collapse(textAlternative(legend, new Set()));
  }
  const role = roleOf(el);
  if (role && NAME_FROM_CONTENT.has(role)) return collapse(textAlternative(el, new Set()));
  return collapse(el.getAttribute('title') ?? '');
}

/* ---------- locate ---------- */

/** innerText-like text of an element (for getByText): as rendered, collapsed. */
function elementText(el: Element): string {
  return collapse((el as HTMLElement).innerText ?? el.textContent ?? '');
}

const SKIP_TEXT = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'HEAD']);

/**
 * getByText: elements whose text matches, keeping the innermost (an element
 * whose child element also matches is left out), in document order.
 */
function byText(root: Element, wanted: string, exact: boolean | undefined): Element[] {
  const out: Element[] = [];
  const visit = (el: Element): boolean => {
    if (SKIP_TEXT.has(el.tagName)) return false;
    let childMatched = false;
    for (const child of Array.from(el.children)) if (visit(child)) childMatched = true;
    if (childMatched) return true;
    const text =
      el instanceof HTMLInputElement && ['button', 'submit', 'reset'].includes(el.type)
        ? el.value
        : elementText(el);
    if (text && textMatches(text, wanted, exact)) {
      out.push(el);
      return true;
    }
    return false;
  };
  for (const child of Array.from(root.children)) visit(child);
  return sortDocumentOrder(out);
}

function sortDocumentOrder(els: Element[]): Element[] {
  return els.sort((a, b) =>
    a === b ? 0 : a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );
}

const LABELABLE =
  'input:not([type="hidden"]), select, textarea, button, meter, output, progress, [aria-labelledby], [aria-label]';

/** Every element matching a target under `root` (document order), ignoring `nth`. */
export function findAll(root: Element | Document, target: UiTarget): Element[] {
  const scope: Element[] = [];
  if (target.within) {
    const container = findOne(root, target.within);
    if (!container) return [];
    scope.push(container);
  } else scope.push(root instanceof Document ? root.documentElement : root);
  const base = scope[0] as Element;
  const all = Array.from(base.querySelectorAll('*'));
  if ('role' in target) {
    return all.filter(
      (el) =>
        roleOf(el) === target.role &&
        !isHiddenFromTree(el) &&
        (target.name === undefined || textMatches(accessibleName(el), target.name, target.exact)),
    );
  }
  if ('label' in target) {
    return Array.from(base.querySelectorAll(LABELABLE)).filter((el) => {
      if (
        el.getAttribute('aria-label') &&
        textMatches(el.getAttribute('aria-label') ?? '', target.label, target.exact)
      )
        return true;
      const by = labelledBy(el);
      if (by && textMatches(by, target.label, target.exact)) return true;
      return labelsOf(el).some((l) =>
        textMatches(textAlternative(l, new Set([el])), target.label, target.exact),
      );
    });
  }
  if ('text' in target) return byText(base, target.text, target.exact);
  if ('testId' in target) {
    return all.filter((el) => el.getAttribute('data-testid') === target.testId);
  }
  return all.filter(
    (el) =>
      (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) &&
      textMatches(el.placeholder, target.placeholder, (target as { exact?: boolean }).exact),
  );
}

/** The element a target means: its `nth` match, or the first. */
export function findOne(root: Element | Document, target: UiTarget): Element | undefined {
  return findAll(root, target)[target.nth ?? 0];
}

export function describeTarget(t: UiTarget): string {
  if ('role' in t) return `${t.role}${t.name !== undefined ? ` "${t.name}"` : ''}`;
  if ('label' in t) return `field labeled "${t.label}"`;
  if ('text' in t) return `text "${t.text}"`;
  if ('testId' in t) return `[data-testid="${t.testId}"]`;
  return `field with placeholder "${t.placeholder}"`;
}
