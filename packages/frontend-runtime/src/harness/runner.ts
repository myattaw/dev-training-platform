import type {
  MockRequestRecord,
  UiAction,
  UiObservation,
  UiScenario,
  UiScenarioResult,
  UiTarget,
} from '@pracstack/content-model';
import { describeTarget, findAll, findOne } from './locators';

/**
 * Runs one visible UI test scenario inside the preview frame, against the
 * learner's running application: the same actions and observations as the
 * server's browser probe (packages/web-runner/docker/browser), performed with
 * DOM events, and the same result shape, graded by the workspace with the
 * same grader (gradeUiTest). Expected values never come here.
 *
 * Formative only: this code runs next to the learner's code, which could
 * change what it reports. Server submissions are the authority.
 */

export interface HarnessContext {
  readonly document: Document;
  /** Requests the mock API recorded since the test started. */
  requests(): readonly MockRequestRecord[];
  /** Responses the mock API has not delivered yet. */
  pendingResponses(): number;
  /** Errors the page threw or logged with console.error. */
  readonly errors: string[];
  /** Asks the application's router to open a URL (the preview's address bar). */
  navigate(url: string): void;
  /** The application's current URL (path and query). */
  currentUrl(): string;
}

const ACTION_TIMEOUT_MS = 3000;
const SCENARIO_TIMEOUT_MS = 30_000;
const MAX_TEXT = 2000;
const MAX_ITEMS = 200;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const collapse = (s: string) => s.replace(/\s+/g, ' ').trim();
const clip = (s: string, n = MAX_TEXT) => (s.length > n ? s.slice(0, n) : s);

class StepError extends Error {}

/** Lets the application react: animation frames (or a timeout, when frames are throttled). */
async function settle(): Promise<void> {
  await Promise.race([
    new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 0))),
    ),
    sleep(60),
  ]);
  await sleep(20);
}

function isVisible(el: Element): boolean {
  const style = getComputedStyle(el);
  return (
    style.visibility !== 'hidden' && style.display !== 'none' && el.getClientRects().length > 0
  );
}

/** Waits (like Playwright's auto-waiting) until the target exists. */
async function one(ctx: HarnessContext, target: UiTarget): Promise<Element> {
  const deadline = Date.now() + ACTION_TIMEOUT_MS;
  for (;;) {
    const el = findOne(ctx.document, target);
    if (el) return el;
    if (Date.now() > deadline)
      throw new StepError(`Could not find the ${describeTarget(target)} on the page.`);
    await sleep(50);
  }
}

/** Waits until the element is visible and enabled (Playwright's actionability). */
async function actionable(el: Element, what: string): Promise<void> {
  const deadline = Date.now() + ACTION_TIMEOUT_MS;
  while (!isVisible(el) || (el as HTMLButtonElement).disabled) {
    if (Date.now() > deadline) {
      throw new StepError(
        `${what} failed: the element is ${isVisible(el) ? 'disabled' : 'not visible'}.`,
      );
    }
    await sleep(50);
  }
}

/**
 * Moves focus like a user's input would. In the sandboxed frame, scripts may
 * not focus without a user gesture (Chrome's focus-without-user-activation
 * policy); then the focus and blur events are dispatched directly, so the
 * application still sees fields being entered and left (Angular's touched state).
 */
let focused: Element | undefined;
const focusAllowed = (): boolean => {
  const policy = (document as { featurePolicy?: { allowsFeature(f: string): boolean } })
    .featurePolicy;
  return policy?.allowsFeature('focus-without-user-activation') ?? true;
};

function moveFocus(el: Element): void {
  const previous = focused ?? document.activeElement ?? undefined;
  if (previous === el) return;
  if (focusAllowed() && el instanceof HTMLElement) el.focus({ preventScroll: true });
  if (document.activeElement !== el) {
    if (previous && previous !== document.body) {
      previous.dispatchEvent(new FocusEvent('blur', { relatedTarget: el }));
      previous.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: el }));
    }
    el.dispatchEvent(new FocusEvent('focus', { relatedTarget: previous ?? null }));
    el.dispatchEvent(new FocusEvent('focusin', { bubbles: true, relatedTarget: previous ?? null }));
  }
  focused = el;
}

function pointer(el: Element, type: string): void {
  const Ctor = typeof PointerEvent === 'function' ? PointerEvent : MouseEvent;
  el.dispatchEvent(new Ctor(type, { bubbles: true, cancelable: true, composed: true, button: 0 }));
}

function clickElement(el: Element): void {
  (el as HTMLElement).scrollIntoView?.({ block: 'center' });
  pointer(el, 'pointerdown');
  el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
  moveFocus(el);
  pointer(el, 'pointerup');
  el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }));
  (el as HTMLElement).click();
}

/** Sets a field's value the way a browser does for user input (works with Angular's value accessors). */
function setValue(el: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  const proto =
    el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) setter.call(el, value);
  else el.value = value;
}

function inputEvent(el: Element, data: string | null, inputType: string): void {
  el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, data, inputType }));
}

function field(el: Element, what: string): HTMLInputElement | HTMLTextAreaElement {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return el;
  throw new StepError(`${what} failed: the element is not a text field.`);
}

function key(el: Element, type: 'keydown' | 'keyup' | 'keypress', k: string): boolean {
  return el.dispatchEvent(
    new KeyboardEvent(type, {
      key: k,
      code: k.length === 1 ? `Key${k.toUpperCase()}` : k,
      bubbles: true,
      cancelable: true,
      composed: true,
    }),
  );
}

/**
 * What the browser does for a real key press that the page did not cancel
 * (synthetic key events do nothing by themselves): editing keys change the
 * field, Enter submits or activates.
 */
function defaultKeyAction(el: Element, k: string): void {
  if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && !el.readOnly) {
    const value = el.value;
    let start = el.selectionStart ?? value.length;
    let end = el.selectionEnd ?? value.length;
    let inputType: string | undefined;
    if (k === 'Backspace') {
      if (start === end) start = Math.max(0, start - 1);
      inputType = 'deleteContentBackward';
    } else if (k === 'Delete') {
      if (start === end) end = Math.min(value.length, end + 1);
      inputType = 'deleteContentForward';
    }
    if (inputType) {
      if (start === end) return;
      setValue(el, value.slice(0, start) + value.slice(end));
      el.setSelectionRange?.(start, start);
      inputEvent(el, null, inputType);
      return;
    }
  }
  if (k === 'Enter') {
    // Implicit submission and activation.
    const form = (el as HTMLInputElement).form;
    if (el instanceof HTMLInputElement && form) form.requestSubmit();
    else if (el instanceof HTMLButtonElement || el instanceof HTMLAnchorElement) clickElement(el);
  }
}

async function perform(action: UiAction, ctx: HarnessContext): Promise<void> {
  if ('goto' in action) {
    ctx.navigate(action.goto);
    await sleep(50);
    return;
  }
  if ('wait' in action) return sleep(Math.max(0, Math.min(5000, action.wait)));
  if ('waitForApi' in action) {
    const deadline = Date.now() + 5000;
    while (ctx.pendingResponses() > 0 && Date.now() < deadline) await sleep(25);
    return;
  }
  if ('click' in action) {
    const el = await one(ctx, action.click);
    const what = `Clicking the ${describeTarget(action.click)}`;
    await actionable(el, what);
    clickElement(el);
    return;
  }
  if ('fill' in action) {
    const el = await one(ctx, action.fill);
    const what = `Filling the ${describeTarget(action.fill)}`;
    await actionable(el, what);
    const input = field(el, what);
    moveFocus(input);
    setValue(input, action.value);
    inputEvent(input, action.value, 'insertText');
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  if ('type' in action) {
    const el = await one(ctx, action.type);
    const what = `Typing in the ${describeTarget(action.type)}`;
    await actionable(el, what);
    const input = field(el, what);
    moveFocus(input);
    const delay = Math.min(action.delayMs ?? 20, 500);
    for (const ch of action.value) {
      key(input, 'keydown', ch);
      key(input, 'keypress', ch);
      setValue(input, input.value + ch);
      inputEvent(input, ch, 'insertText');
      key(input, 'keyup', ch);
      await sleep(delay);
    }
    return;
  }
  if ('select' in action) {
    const el = await one(ctx, action.select);
    const what = `Selecting "${action.value}" in the ${describeTarget(action.select)}`;
    await actionable(el, what);
    if (!(el instanceof HTMLSelectElement)) throw new StepError(`${what} failed: not a select.`);
    const options = Array.from(el.options);
    const option =
      options.find((o) => collapse(o.label) === action.value) ??
      options.find((o) => o.value === action.value);
    if (!option) throw new StepError(`${what} failed: no option "${action.value}".`);
    moveFocus(el);
    el.value = option.value;
    option.selected = true;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  if ('check' in action || 'uncheck' in action) {
    const target = 'check' in action ? action.check : action.uncheck;
    const want = 'check' in action;
    const el = await one(ctx, target);
    const what = `${want ? 'Checking' : 'Unchecking'} the ${describeTarget(target)}`;
    await actionable(el, what);
    const checked = () =>
      el instanceof HTMLInputElement ? el.checked : el.getAttribute('aria-checked') === 'true';
    if (checked() !== want) clickElement(el);
    await settle();
    if (checked() !== want) throw new StepError(`${what} failed: its state did not change.`);
    return;
  }
  if ('press' in action) {
    const el = await one(ctx, action.press);
    moveFocus(el);
    const proceed = key(el, 'keydown', action.key);
    if (proceed) defaultKeyAction(el, action.key);
    key(el, 'keyup', action.key);
    return;
  }
  throw new StepError('Unknown action.');
}

function observe(o: UiObservation, ctx: HarnessContext): unknown {
  if ('url' in o) return ctx.currentUrl();
  if ('requests' in o) return ctx.requests().map((r) => ({ ...r }));
  if ('pageErrors' in o) return [...ctx.errors];
  const key = Object.keys(o).find((k) => k !== 'name') as Exclude<
    keyof UiObservation,
    'name' | 'url' | 'requests' | 'pageErrors'
  >;
  const target = (o as unknown as Record<string, UiTarget>)[key] as UiTarget;
  const all = findAll(ctx.document, target);
  const matches = target.nth !== undefined ? all.slice(target.nth, target.nth + 1) : all;
  const first = matches[0];
  switch (key) {
    case 'text':
      return first
        ? clip(collapse((first as HTMLElement).innerText ?? first.textContent ?? ''))
        : null;
    case 'texts':
      return matches
        .slice(0, MAX_ITEMS)
        .map((el) => clip(collapse((el as HTMLElement).innerText ?? el.textContent ?? ''), 500));
    case 'count':
      return matches.filter(isVisible).length;
    case 'visible':
      return first !== undefined && isVisible(first);
    case 'value':
      return first && 'value' in first ? clip(String((first as HTMLInputElement).value)) : null;
    case 'disabled':
      return first
        ? (first as HTMLButtonElement).disabled === true ||
            first.getAttribute('aria-disabled') === 'true'
        : null;
    case 'checked':
      return first
        ? first instanceof HTMLInputElement
          ? first.checked
          : first.getAttribute('aria-checked') === 'true'
        : null;
    case 'attribute': {
      if (!first) return null;
      const v = first.getAttribute((o as { name: string }).name);
      return v === null ? null : clip(v);
    }
    default:
      throw new Error('Unknown observation.');
  }
}

/**
 * Runs a scenario against the application already started in this frame (at
 * the scenario's path, with the scenario's mock API).
 */
export async function runScenario(
  scenario: UiScenario,
  ctx: HarnessContext,
): Promise<UiScenarioResult> {
  focused = undefined;
  const observations: unknown[][] = [];
  let failedStep: { index: number; message: string } | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () =>
        reject(new StepError('The test reached its time limit (the page may be stuck in a loop).')),
      SCENARIO_TIMEOUT_MS,
    );
  });
  try {
    await Promise.race([
      (async () => {
        await settle();
        for (const [i, step] of scenario.steps.entries()) {
          if (step.do) {
            try {
              await perform(step.do, ctx);
            } catch (e) {
              failedStep = {
                index: i,
                message: clip(e instanceof Error ? e.message : String(e), 300),
              };
              return;
            }
          }
          await settle();
          const values: unknown[] = [];
          for (const o of step.observe) {
            try {
              values.push(observe(o, ctx));
            } catch {
              values.push(null);
            }
          }
          observations.push(values);
        }
      })(),
      timeout,
    ]);
  } catch (e) {
    failedStep = {
      index: observations.length,
      message: clip(e instanceof Error ? e.message : String(e), 300),
    };
  } finally {
    clearTimeout(timer);
  }
  return {
    observations,
    ...(failedStep ? { failedStep } : {}),
    pageErrors: ctx.errors.slice(0, 50),
  };
}
