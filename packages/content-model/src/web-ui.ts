import type { WebStepResult, WebTestResult } from './web-grading';

/**
 * Frontend (browser) tests for Web Development Challenges.
 *
 * A UI test is a scenario a trusted browser performs against the learner's
 * built application: open a page, click, type, select, wait, and observe what
 * the page shows and which API requests it made. Like the HTTP tests of
 * backend challenges, expected values never leave the API: the browser probe
 * receives only the actions and the observations to make (toUiScenario), and
 * the API grades the raw observations it returns (gradeUiTest).
 *
 * Elements are found the way a user (and assistive technology) finds them:
 * by role and accessible name, by label, by visible text, or by a documented
 * `data-testid`. Tests never depend on undocumented markup.
 *
 * API calls go to a deterministic mock API (MockApiSpec, served by the
 * probe, never the public internet), reset for every test.
 */

/* ---------- Mock API ---------- */

/** A REST collection the mock API serves at `<basePath>/<name>`. */
export interface MockCollection {
  /** URL segment and name, e.g. `employees`. */
  readonly name: string;
  /** Initial records; each needs a unique numeric `id`. */
  readonly items: readonly Readonly<Record<string, unknown>>[];
  /** Fields a POST / PUT must provide (non-empty), else 400 with `errors`. */
  readonly required?: readonly string[];
  /** Fields whose value must be unique (case-insensitive), else 409. */
  readonly unique?: readonly string[];
  /** Fields `?q=` searches (substring, case-insensitive); default: every string field. */
  readonly searchFields?: readonly string[];
}

/**
 * A deterministic REST API for frontend challenges (see packages/mock-api):
 *
 * - `GET /api/<c>` lists records; any other query parameter filters by
 *   field (case-insensitive equality), `q` searches, `sort` / `order` sort,
 *   and `page` (1-based) with `pageSize` returns `{ items, total, page, pageSize }`;
 * - `GET /api/<c>/<id>` returns one record or 404 `{ message }`;
 * - `POST` creates (201, new id), `PUT` replaces, `PATCH` merges (200),
 *   `DELETE` removes (204); 400 `{ errors: { field: [message] } }` for missing
 *   required fields, 409 `{ message }` for duplicate unique values, 404 for
 *   unknown records or routes.
 *
 * Every response waits `latencyMs` (unless a behavior overrides it).
 */
export interface MockApiSpec {
  /** Path prefix of the API, e.g. `/api`. */
  readonly basePath: string;
  readonly collections: readonly MockCollection[];
  readonly latencyMs?: number;
  /** Fixed responses for specific requests (errors, delays), checked first. */
  readonly behaviors?: readonly MockBehavior[];
}

export type MockMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * A rule for matching requests: answer with `status` (and `body`), or only
 * change their latency (no `status`: the REST behavior still answers).
 * `times` limits how often it applies (e.g. fail once, then work).
 */
export interface MockBehavior {
  readonly method?: MockMethod;
  /** Path without query, `:param` segments allowed, e.g. `/api/products/:id`. */
  readonly path: string;
  /** Query parameters the request must have (exact values). */
  readonly query?: Readonly<Record<string, string>>;
  readonly status?: number;
  readonly body?: unknown;
  readonly latencyMs?: number;
  readonly times?: number;
}

/** One request the application sent to the mock API (recorded by the probe). */
export interface MockRequestRecord {
  readonly method: string;
  /** Path without query. */
  readonly path: string;
  readonly query: Readonly<Record<string, string>>;
  /** Parsed JSON body, or the raw text when it is not JSON. */
  readonly body?: unknown;
  /** Request headers the application set (lower-case names; browser defaults left out). */
  readonly headers?: Readonly<Record<string, string>>;
  /** The request was cancelled before its response (e.g. by `switchMap`). */
  readonly aborted?: boolean;
  /** Status sent, when the response was delivered. */
  readonly status?: number;
}

/* ---------- Scenarios ---------- */

/** How a test finds an element: like a user would. `nth` picks among matches (0-based). */
export type UiTarget = (
  | { readonly role: string; readonly name?: string; readonly exact?: boolean }
  | { readonly label: string; readonly exact?: boolean }
  | { readonly text: string; readonly exact?: boolean }
  | { readonly testId: string }
  | { readonly placeholder: string }
) & { readonly nth?: number; readonly within?: UiTarget };

/** What the browser does. Real user input: Playwright actions, real events. */
export type UiAction =
  | { readonly goto: string }
  | { readonly click: UiTarget }
  /** Replaces the field's value (one input event). */
  | { readonly fill: UiTarget; readonly value: string }
  /** Types key by key (an input event per character), e.g. for debounced search. */
  | { readonly type: UiTarget; readonly value: string; readonly delayMs?: number }
  | { readonly select: UiTarget; readonly value: string }
  | { readonly check: UiTarget }
  | { readonly uncheck: UiTarget }
  | { readonly press: UiTarget; readonly key: string }
  /** Wait in real time (debounce windows, delayed responses). */
  | { readonly wait: number }
  /** Wait until every API request sent so far has its response (or 5 s). */
  | { readonly waitForApi: true };

/** What the probe reads (no expected values). */
export type UiObservation =
  /** innerText of the first match (whitespace collapsed), or null when there is none. */
  | { readonly text: UiTarget }
  /** innerText of every match. */
  | { readonly texts: UiTarget }
  /** Number of matches that are visible. */
  | { readonly count: UiTarget }
  | { readonly visible: UiTarget }
  | { readonly value: UiTarget }
  | { readonly disabled: UiTarget }
  | { readonly checked: UiTarget }
  | { readonly attribute: UiTarget; readonly name: string }
  /** Path and query of the current page. */
  | { readonly url: true }
  /** API requests made since the test started. */
  | { readonly requests: true }
  /** Errors thrown by the page (uncaught errors and console.error). */
  | { readonly pageErrors: true };

/** How an observed value is judged (on the API side only). */
export interface UiMatcher {
  readonly equals?: unknown;
  /** Text (or every text of `texts`): contains this, case-insensitive. */
  readonly contains?: string;
  readonly notContains?: string;
  /** A regular expression the text must match. */
  readonly matches?: string;
  /** Numbers: at least / at most. */
  readonly atLeast?: number;
  readonly atMost?: number;
  /** `texts`: the list contains an element containing each of these. */
  readonly includes?: readonly string[];
  /** `texts`: each regular expression (case-insensitive) matches at least one item. */
  readonly someMatch?: readonly string[];
  /** `texts`: the list in this order (each element contains the string). */
  readonly inOrder?: readonly string[];
  /** `requests`: which requests count (with `times`, `atLeast` or `atMost`). */
  readonly where?: Partial<Pick<MockRequestRecord, 'method' | 'path'>> & {
    readonly query?: Readonly<Record<string, string>>;
    /** The JSON body includes these fields with these values. */
    readonly body?: Readonly<Record<string, unknown>>;
    /** Headers with these exact values (lower-case names); `null`: the header is absent. */
    readonly headers?: Readonly<Record<string, string | null>>;
    readonly aborted?: boolean;
  };
  /** `requests`: exactly this many matching requests. */
  readonly times?: number;
  /** `texts`: exactly this many items. */
  readonly length?: number;
}

export type UiExpectation = UiObservation &
  UiMatcher & {
    /** What this checks, in plain language (shown to learners for visible tests). */
    readonly says?: string;
  };

export interface UiStep {
  /** The action (omit to only observe). */
  readonly do?: UiAction;
  readonly expect?: readonly UiExpectation[];
}

/** A browser test: one fresh page (fresh mock API, empty storage) per test. */
export interface UiWebTest {
  readonly kind: 'ui';
  readonly id: string;
  readonly description: string;
  readonly category: string;
  /** Page to open first (default `/`). */
  readonly path?: string;
  readonly viewport?: 'desktop' | 'mobile';
  /** Mock API for this test: the challenge's, with these changes. */
  readonly api?: {
    readonly latencyMs?: number;
    readonly behaviors?: readonly MockBehavior[];
    /** Replaces collections' initial records (by name), e.g. an empty list. */
    readonly collections?: Readonly<Record<string, readonly Readonly<Record<string, unknown>>[]>>;
  };
  readonly steps: readonly UiStep[];
}

/** What the API sends the browser probe for one test: actions and observations only. */
export interface UiScenario {
  readonly path: string;
  readonly viewport: 'desktop' | 'mobile';
  readonly api: MockApiSpec;
  readonly steps: readonly {
    readonly do?: UiAction;
    readonly observe: readonly UiObservation[];
  }[];
}

/** What the probe saw for one test (untrusted: the page is learner code). */
export interface UiScenarioResult {
  /** One list per step: the observed values, in order. */
  readonly observations: readonly (readonly unknown[])[];
  /** Set when a step could not be performed (e.g. the element was not found). */
  readonly failedStep?: { readonly index: number; readonly message: string };
  readonly pageErrors: readonly string[];
}

const OBSERVATION_KEYS = [
  'text',
  'texts',
  'count',
  'visible',
  'value',
  'disabled',
  'checked',
  'attribute',
  'url',
  'requests',
  'pageErrors',
] as const;

/** The observation part of an expectation (what the probe is asked to read). */
export function observationOf(e: UiExpectation): UiObservation {
  for (const key of OBSERVATION_KEYS) {
    if (key in e) {
      const value = (e as unknown as Record<string, unknown>)[key];
      return (key === 'attribute'
        ? { attribute: value, name: (e as { name: string }).name }
        : { [key]: value }) as unknown as UiObservation;
    }
  }
  throw new Error('expectation without an observation');
}

/** The mock API for a test: the challenge's spec with the test's changes. */
export function mockApiFor(spec: MockApiSpec, test: UiWebTest): MockApiSpec {
  const replaced = test.api?.collections ?? {};
  return {
    basePath: spec.basePath,
    collections: spec.collections.map((c) =>
      replaced[c.name] ? { ...c, items: replaced[c.name] ?? [] } : c,
    ),
    latencyMs: test.api?.latencyMs ?? spec.latencyMs ?? 0,
    behaviors: [...(test.api?.behaviors ?? []), ...(spec.behaviors ?? [])],
  };
}

/** Strips the expected values: what the browser probe receives. */
export function toUiScenario(test: UiWebTest, spec: MockApiSpec): UiScenario {
  return {
    path: test.path ?? '/',
    viewport: test.viewport ?? 'desktop',
    api: mockApiFor(spec, test),
    steps: test.steps.map((s) => ({
      ...(s.do ? { do: s.do } : {}),
      observe: (s.expect ?? []).map(observationOf),
    })),
  };
}

/* ---------- Descriptions ---------- */

export function describeTarget(t: UiTarget): string {
  const base =
    'role' in t
      ? `${t.role}${t.name !== undefined ? ` “${t.name}”` : ''}`
      : 'label' in t
        ? `field labeled “${t.label}”`
        : 'text' in t
          ? `text “${t.text}”`
          : 'testId' in t
            ? `[data-testid="${t.testId}"]`
            : `field with placeholder “${t.placeholder}”`;
  const nth = t.nth !== undefined ? ` (#${t.nth + 1})` : '';
  return `${base}${nth}${t.within ? ` in ${describeTarget(t.within)}` : ''}`;
}

export function describeAction(a: UiAction): string {
  if ('goto' in a) return `Open ${a.goto}`;
  if ('click' in a) return `Click the ${describeTarget(a.click)}`;
  if ('fill' in a) return `Enter “${a.value}” in the ${describeTarget(a.fill)}`;
  if ('type' in a) return `Type “${a.value}” in the ${describeTarget(a.type)}`;
  if ('select' in a) return `Select “${a.value}” in the ${describeTarget(a.select)}`;
  if ('check' in a) return `Check the ${describeTarget(a.check)}`;
  if ('uncheck' in a) return `Uncheck the ${describeTarget(a.uncheck)}`;
  if ('press' in a) return `Press ${a.key} in the ${describeTarget(a.press)}`;
  if ('wait' in a) return `Wait ${a.wait} ms`;
  return 'Wait for the API responses';
}

function describeMatcher(m: UiMatcher): string {
  const parts: string[] = [];
  if (m.equals !== undefined) parts.push(`is ${JSON.stringify(m.equals)}`);
  if (m.contains !== undefined) parts.push(`contains “${m.contains}”`);
  if (m.notContains !== undefined) parts.push(`does not contain “${m.notContains}”`);
  if (m.matches !== undefined) parts.push(`matches /${m.matches}/`);
  if (m.atLeast !== undefined) parts.push(`at least ${m.atLeast}`);
  if (m.atMost !== undefined) parts.push(`at most ${m.atMost}`);
  if (m.includes) parts.push(`includes ${m.includes.map((s) => `“${s}”`).join(', ')}`);
  if (m.someMatch)
    parts.push(`has an item matching ${m.someMatch.map((r) => `/${r}/`).join(', ')}`);
  if (m.inOrder) parts.push(`in order: ${m.inOrder.map((s) => `“${s}”`).join(', ')}`);
  return parts.join(' and ');
}

export function describeExpectation(e: UiExpectation): string {
  if (e.says) return e.says;
  const o = observationOf(e);
  const m = describeMatcher(e);
  if ('text' in o) return `the ${describeTarget(o.text)} ${m || 'is shown'}`;
  if ('texts' in o) return `the ${describeTarget(o.texts)} items ${m}`;
  if ('count' in o) return `${describeTarget(o.count)}: count ${m}`;
  if ('visible' in o)
    return `the ${describeTarget(o.visible)} is ${e.equals === false ? 'not ' : ''}visible`;
  if ('value' in o) return `the ${describeTarget(o.value)} value ${m}`;
  if ('disabled' in o)
    return `the ${describeTarget(o.disabled)} is ${e.equals === false ? 'enabled' : 'disabled'}`;
  if ('checked' in o)
    return `the ${describeTarget(o.checked)} is ${e.equals === false ? 'not ' : ''}checked`;
  if ('attribute' in o) return `the ${describeTarget(o.attribute)} ${o.name} attribute ${m}`;
  if ('url' in o) return `the URL ${m}`;
  if ('pageErrors' in o) return 'the page has no errors';
  const w = e.where;
  const what = w
    ? [
        w.method,
        w.path,
        w.query ? `?${new URLSearchParams(w.query as Record<string, string>).toString()}` : '',
      ]
        .filter(Boolean)
        .join(' ')
    : 'API';
  return `${what || 'API'} requests: ${e.times !== undefined ? `exactly ${e.times}` : m}`;
}

/* ---------- Grading (trusted side) ---------- */

const collapse = (s: string) => s.replace(/\s+/g, ' ').trim();
const lower = (s: string) => collapse(s).toLowerCase();

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a === 'number' && typeof b === 'number') return a === b;
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ak = Object.keys(a as object);
    const bk = Object.keys(b as object);
    return (
      ak.length === bk.length &&
      ak.every((k) =>
        deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]),
      )
    );
  }
  return false;
}

function includesFields(actual: unknown, wanted: Readonly<Record<string, unknown>>): boolean {
  if (!actual || typeof actual !== 'object') return false;
  return Object.entries(wanted).every(([k, v]) => {
    const value = (actual as Record<string, unknown>)[k];
    return v && typeof v === 'object' && !Array.isArray(v)
      ? includesFields(value, v as Record<string, unknown>)
      : deepEqual(value, v);
  });
}

function asRequests(value: unknown): MockRequestRecord[] {
  return Array.isArray(value)
    ? value.filter((r): r is MockRequestRecord => !!r && typeof r === 'object')
    : [];
}

function requestMatches(r: MockRequestRecord, w: NonNullable<UiMatcher['where']>): boolean {
  if (w.method && r.method !== w.method) return false;
  if (w.path && r.path !== w.path) return false;
  if (w.aborted !== undefined && (r.aborted === true) !== w.aborted) return false;
  for (const [k, v] of Object.entries(w.query ?? {})) {
    if ((r.query ?? {})[k] !== v) return false;
  }
  if (w.body && !includesFields(r.body, w.body)) return false;
  for (const [name, value] of Object.entries(w.headers ?? {})) {
    const actual = (r.headers ?? {})[name.toLowerCase()];
    if (value === null ? actual !== undefined : actual !== value) return false;
  }
  return true;
}

/** Why an observed value does not satisfy the expectation, or undefined when it does. */
export function checkExpectation(e: UiExpectation, actual: unknown): string | undefined {
  const o = observationOf(e);
  if ('requests' in o) {
    const all = asRequests(actual);
    const matching = e.where ? all.filter((r) => requestMatches(r, e.where ?? {})) : all;
    const n = matching.length;
    if (e.times !== undefined && n !== e.times)
      return `Expected ${e.times} matching requests, saw ${n}.`;
    if (e.atLeast !== undefined && n < e.atLeast)
      return `Expected at least ${e.atLeast} matching requests, saw ${n}.`;
    if (e.atMost !== undefined && n > e.atMost)
      return `Expected at most ${e.atMost} matching requests, saw ${n}.`;
    return undefined;
  }
  if ('pageErrors' in o) {
    const errors = Array.isArray(actual) ? actual : [];
    return errors.length === 0
      ? undefined
      : `The page reported errors: ${String(errors[0]).slice(0, 200)}`;
  }
  if ('texts' in o) {
    const list = Array.isArray(actual) ? actual.map((x) => collapse(String(x))) : [];
    if (e.equals !== undefined && !deepEqual(list, e.equals)) return `Saw ${JSON.stringify(list)}.`;
    if (e.length !== undefined && list.length !== e.length)
      return `Expected ${e.length} items, saw ${list.length}.`;
    if (e.atLeast !== undefined && list.length < e.atLeast)
      return `Expected at least ${e.atLeast} items, saw ${list.length}.`;
    if (e.atMost !== undefined && list.length > e.atMost)
      return `Expected at most ${e.atMost} items, saw ${list.length}.`;
    for (const want of e.includes ?? []) {
      if (!list.some((t) => lower(t).includes(lower(want)))) return `No item contains “${want}”.`;
    }
    for (const re of e.someMatch ?? []) {
      if (!list.some((t) => new RegExp(re, 'i').test(t))) return `No item matches /${re}/.`;
    }
    if (e.inOrder) {
      if (list.length < e.inOrder.length)
        return `Expected ${e.inOrder.length} items in order, saw ${list.length}.`;
      for (const [i, want] of e.inOrder.entries()) {
        if (!lower(list[i] ?? '').includes(lower(want)))
          return `Item ${i + 1} is “${list[i] ?? ''}”, expected “${want}”.`;
      }
    }
    if (
      e.contains !== undefined &&
      !list.every((t) => lower(t).includes(lower(e.contains ?? '')))
    ) {
      return `Not every item contains “${e.contains}”.`;
    }
    if (
      e.notContains !== undefined &&
      list.some((t) => lower(t).includes(lower(e.notContains ?? '')))
    ) {
      return `An item contains “${e.notContains}”.`;
    }
    return undefined;
  }
  if ('count' in o) {
    const n = typeof actual === 'number' ? actual : -1;
    if (e.equals !== undefined && n !== e.equals) return `Expected ${String(e.equals)}, saw ${n}.`;
    if (e.atLeast !== undefined && n < e.atLeast)
      return `Expected at least ${e.atLeast}, saw ${n}.`;
    if (e.atMost !== undefined && n > e.atMost) return `Expected at most ${e.atMost}, saw ${n}.`;
    return undefined;
  }
  if ('visible' in o || 'disabled' in o || 'checked' in o) {
    const want = e.equals ?? true;
    return actual === want ? undefined : `Expected ${String(want)}, saw ${String(actual)}.`;
  }
  // text, value, attribute, url: strings (or null when nothing matched).
  if (actual === null || actual === undefined) {
    return e.equals === null ? undefined : 'Nothing on the page matches.';
  }
  const s = collapse(String(actual));
  if (e.equals !== undefined && s !== collapse(String(e.equals)))
    return `Saw “${s.slice(0, 200)}”.`;
  if (e.contains !== undefined && !lower(s).includes(lower(e.contains)))
    return `Saw “${s.slice(0, 200)}”.`;
  if (e.notContains !== undefined && lower(s).includes(lower(e.notContains)))
    return `Saw “${s.slice(0, 200)}”.`;
  if (e.matches !== undefined && !new RegExp(e.matches, 'i').test(s))
    return `Saw “${s.slice(0, 200)}”.`;
  return undefined;
}

function shown(actual: unknown): string | undefined {
  if (actual === undefined) return undefined;
  const text = typeof actual === 'string' ? actual : JSON.stringify(actual);
  return text.length > 400 ? `${text.slice(0, 400)}…` : text;
}

/** Grades one UI test from the probe's raw observations. */
export function gradeUiTest(test: UiWebTest, result: UiScenarioResult | undefined): WebTestResult {
  const steps: WebStepResult[] = [];
  let passed = true;
  if (!result) {
    return {
      id: test.id,
      description: test.description,
      category: test.category,
      passed: false,
      steps: [
        {
          passed: false,
          request: `Open ${test.path ?? '/'}`,
          expected: 'the page loads',
          message: 'The browser test did not run.',
        },
      ],
    };
  }
  for (const [i, step] of test.steps.entries()) {
    const request = step.do ? describeAction(step.do) : 'Look at the page';
    if (result.failedStep && result.failedStep.index === i) {
      steps.push({
        passed: false,
        request,
        expected: (step.expect ?? []).map(describeExpectation).join('; ') || 'the action succeeds',
        message: result.failedStep.message,
      });
      passed = false;
      break;
    }
    const observed = result.observations[i] ?? [];
    let failure: WebStepResult | undefined;
    for (const [j, e] of (step.expect ?? []).entries()) {
      const message = checkExpectation(e, observed[j]);
      if (message) {
        failure = {
          passed: false,
          request,
          expected: describeExpectation(e),
          message,
          ...(shown(observed[j]) !== undefined ? { actual: shown(observed[j]) } : {}),
        };
        break;
      }
    }
    if (failure) {
      steps.push(failure);
      passed = false;
      break;
    }
    steps.push({
      passed: true,
      request,
      expected: (step.expect ?? []).map(describeExpectation).join('; ') || 'the action succeeds',
    });
  }
  return { id: test.id, description: test.description, category: test.category, passed, steps };
}

/* ---------- Validation ---------- */

const ROLE = /^[a-z]+$/;

function validateTarget(path: string, t: unknown, error: (p: string, m: string) => void): void {
  if (!t || typeof t !== 'object') return error(path, 'target must be an object');
  const v = t as Record<string, unknown>;
  const kinds = ['role', 'label', 'text', 'testId', 'placeholder'].filter((k) => k in v);
  if (kinds.length !== 1)
    return error(path, 'a target needs exactly one of role, label, text, testId, placeholder');
  if ('role' in v && (typeof v['role'] !== 'string' || !ROLE.test(v['role'])))
    error(path, 'invalid role');
  if ('within' in v) validateTarget(`${path}/within`, v['within'], error);
}

export function validateUiTest(
  path: string,
  test: UiWebTest,
  error: (path: string, message: string) => void,
): void {
  if (test.steps.length === 0) error(path, 'at least one step is required');
  if (test.path !== undefined && (!test.path.startsWith('/') || test.path.startsWith('//'))) {
    error(path, 'path must start with one "/"');
  }
  let expectations = 0;
  for (const [i, step] of test.steps.entries()) {
    const spath = `${path}/step ${i + 1}`;
    const a = step.do as Record<string, unknown> | undefined;
    if (a) {
      for (const key of ['click', 'fill', 'type', 'select', 'check', 'uncheck', 'press']) {
        if (key in a) validateTarget(`${spath}/${key}`, a[key], error);
      }
      if ('goto' in a && (typeof a['goto'] !== 'string' || !a['goto'].startsWith('/'))) {
        error(spath, 'goto must be a path starting with "/"');
      }
      if ('wait' in a && (typeof a['wait'] !== 'number' || a['wait'] < 0 || a['wait'] > 5000)) {
        error(spath, 'wait must be 0–5000 ms');
      }
    }
    for (const e of step.expect ?? []) {
      expectations++;
      let o: UiObservation;
      try {
        o = observationOf(e);
      } catch {
        error(spath, 'an expectation needs an observation');
        continue;
      }
      for (const key of [
        'text',
        'texts',
        'count',
        'visible',
        'value',
        'disabled',
        'checked',
        'attribute',
      ]) {
        if (key in o) validateTarget(`${spath}/${key}`, (o as Record<string, unknown>)[key], error);
      }
      for (const re of [...(e.matches !== undefined ? [e.matches] : []), ...(e.someMatch ?? [])]) {
        try {
          new RegExp(re);
        } catch {
          error(spath, 'invalid regular expression');
        }
      }
      const matchers = [
        'equals',
        'contains',
        'notContains',
        'matches',
        'atLeast',
        'atMost',
        'includes',
        'someMatch',
        'inOrder',
        'times',
        'length',
      ];
      const hasMatcher = matchers.some((m) => m in e);
      const booleanLike = 'visible' in o || 'disabled' in o || 'checked' in o || 'pageErrors' in o;
      if (!hasMatcher && !booleanLike && !('requests' in o))
        error(spath, 'an expectation needs a matcher');
    }
  }
  if (expectations === 0) error(path, 'a UI test needs at least one expectation');
}

export function validateMockApi(
  path: string,
  spec: MockApiSpec,
  error: (path: string, message: string) => void,
): void {
  if (!/^\/[a-z0-9-]+$/.test(spec.basePath)) error(path, 'basePath must look like /api');
  const names = new Set<string>();
  for (const c of spec.collections) {
    const cpath = `${path}/${c.name}`;
    if (!/^[a-z][a-z0-9-]*$/.test(c.name)) error(cpath, 'collection name must be kebab-case');
    if (names.has(c.name)) error(cpath, 'duplicate collection');
    names.add(c.name);
    const ids = new Set<unknown>();
    for (const item of c.items) {
      const id = item['id'];
      if (typeof id !== 'number' || !Number.isInteger(id))
        error(cpath, 'every record needs an integer id');
      if (ids.has(id)) error(cpath, `duplicate id ${String(id)}`);
      ids.add(id);
    }
  }
  for (const b of spec.behaviors ?? []) {
    if (!b.path.startsWith(spec.basePath))
      error(path, `behavior path ${b.path} is outside ${spec.basePath}`);
  }
}
