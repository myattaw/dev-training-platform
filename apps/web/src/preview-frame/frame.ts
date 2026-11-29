/**
 * The preview frame's own script (served as /preview/frame.js, bundled by
 * scripts/build-preview-frame.mjs). It runs inside
 * `<iframe sandbox="allow-scripts allow-forms" src="/preview/frame.html">`,
 * whose response headers add a CSP `sandbox` and deny all network access, so
 * this document has an opaque origin: it cannot read PracStack's storage,
 * cookies or tokens, call PracStack's API, or reach the internet.
 *
 * It waits for one load message from its parent (checked: the parent window,
 * PracStack's origin, a valid shape), then starts the learner's application:
 * the mock API for the application's HttpClient calls (see the starter's
 * src/pracstack/preview.ts), the styles, `<app-root>`, and the application:
 * a server build as one module from a blob: URL, or a browser build (the
 * pinned framework bundle from PracStack's /runtime/, then the application
 * script from a blob: URL). Console output, errors and the router's URL are
 * reported to the parent (bounded and rate-limited), with a heartbeat so the
 * parent can tell when the application hangs.
 *
 * A test frame also gets a visible test: once the application has started,
 * the harness performs its actions and reports what it observed; the parent
 * grades (expected values never come here).
 */
import type { UiScenario } from '@pracstack/content-model';
import { installModuleRunner, runScenario } from '@pracstack/frontend-runtime';
import { MockApi } from '@pracstack/mock-api';
import {
  type FrameMessage,
  type PreviewLoadMessage,
  parseParentMessage,
  PREVIEW_LIMITS,
} from './protocol';

type Outgoing = FrameMessage extends infer M
  ? M extends { session: string }
    ? Omit<M, 'session'>
    : M
  : never;

const parentOrigin = new URL(location.href).origin;
let session: string | undefined;
let started = false;
const navigateListeners: ((url: string) => void)[] = [];

function post(message: Outgoing): void {
  try {
    window.parent.postMessage(session ? { ...message, session } : message, parentOrigin);
  } catch {
    // The parent is gone.
  }
}

/* ---------- console and errors, bounded ---------- */

/** Errors for the visible tests' `pageErrors` (as the server's probe records them). */
const pageErrors: string[] = [];
const recordError = (text: string) => {
  if (pageErrors.length < 50) pageErrors.push(text.slice(0, 500));
};

let windowStart = Date.now();
let sentInWindow = 0;
let dropped = 0;

function format(args: readonly unknown[]): string {
  return args
    .map((a) => {
      if (typeof a === 'string') return a;
      if (a instanceof Error) return `${a.name}: ${a.message}`;
      try {
        return JSON.stringify(a);
      } catch {
        return String(a);
      }
    })
    .join(' ')
    .slice(0, PREVIEW_LIMITS.maxTextChars);
}

function forward(level: 'log' | 'info' | 'warn' | 'error', args: readonly unknown[]): void {
  const now = Date.now();
  if (now - windowStart > 1000) {
    if (dropped > 0) {
      post({
        type: 'pracstack-preview-console',
        level: 'warn',
        text: `(${dropped} more lines not shown)`,
      });
    }
    windowStart = now;
    sentInWindow = 0;
    dropped = 0;
  }
  if (sentInWindow >= PREVIEW_LIMITS.maxConsolePerSecond) {
    dropped++;
    return;
  }
  sentInWindow++;
  post({ type: 'pracstack-preview-console', level, text: format(args) });
}

function reportError(err: unknown): void {
  const text = format([err]);
  recordError(text);
  post({ type: 'pracstack-preview-error', text });
}

function captureConsole(): void {
  for (const level of ['log', 'info', 'warn', 'error'] as const) {
    const original = console[level].bind(console);
    console[level] = (...args: unknown[]) => {
      original(...args);
      if (level === 'error') recordError(format(args));
      forward(level, args);
    };
  }
  window.addEventListener('error', (e) => reportError(e.error ?? e.message));
  window.addEventListener('unhandledrejection', (e) => reportError(e.reason));
}

/* ---------- a fresh browser profile ---------- */

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    key: (i: number) => [...items.keys()][i] ?? null,
    getItem: (k: string) => items.get(String(k)) ?? null,
    setItem: (k: string, v: string) => void items.set(String(k), String(v)),
    removeItem: (k: string) => void items.delete(String(k)),
    clear: () => items.clear(),
  };
}

/**
 * The frame's opaque origin has no cookies or storage: reading them throws a
 * SecurityError (Angular's XSRF interceptor reads document.cookie for every
 * POST, PUT and DELETE, so every saving request failed). The application gets
 * what a fresh browser profile has instead, as the server's probe gives each
 * test: no cookies, empty in-memory storage. Nothing here is PracStack's: the
 * frame still cannot reach the workspace's storage or cookies.
 */
function freshProfile(): void {
  for (const name of ['localStorage', 'sessionStorage'] as const) {
    try {
      void window[name].length;
    } catch {
      Object.defineProperty(window, name, { value: memoryStorage(), configurable: true });
    }
  }
  try {
    void document.cookie;
  } catch {
    let jar = '';
    Object.defineProperty(document, 'cookie', {
      configurable: true,
      get: () => jar,
      // Cookies the application sets are kept for this load only (name=value pairs).
      set: (value: string) => {
        const pair = String(value).split(';')[0]?.trim() ?? '';
        const name = pair.split('=')[0] ?? '';
        if (!name) return;
        const rest = jar.split('; ').filter((c) => c && c.split('=')[0] !== name);
        jar = [...rest, pair].join('; ');
      },
    });
  }
}

/* ---------- start ---------- */

interface Running {
  readonly api: MockApi;
  /** Responses not delivered yet (the harness's waitForApi). */
  readonly pending: () => number;
  readonly url: () => string;
}

function loadScript(src: string, what: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`${what} could not be loaded.`));
    document.head.append(script);
  });
}

async function start(message: PreviewLoadMessage): Promise<Running> {
  freshProfile();
  const api = new MockApi(message.api);
  let pending = 0;
  let currentUrl = message.path;
  // The application's HttpClient calls reach the mock API through this (src/pracstack/preview.ts).
  const counted = {
    handles: (url: string) => api.handles(url),
    handle: (request: Parameters<MockApi['handle']>[0]) => {
      pending++;
      return api.handle(request);
    },
    markAborted: (record: number) => {
      pending = Math.max(0, pending - 1);
      api.markAborted(record);
    },
    markDelivered: (record: number, status: number) => {
      pending = Math.max(0, pending - 1);
      api.markDelivered(record, status);
    },
  };
  (globalThis as { __pracstackPreview?: unknown }).__pracstackPreview = {
    api: counted,
    initialPath: message.path,
    location: (url: string) => {
      currentUrl = url.slice(0, PREVIEW_LIMITS.maxUrlChars);
      post({ type: 'pracstack-preview-location', url: currentUrl });
    },
    onNavigate: (listener: (url: string) => void) => navigateListeners.push(listener),
  };
  const style = document.createElement('style');
  style.textContent = message.styles;
  document.head.append(style);
  document.body.replaceChildren(document.createElement('app-root'));
  setInterval(() => post({ type: 'pracstack-preview-heartbeat' }), 1000);
  const url = URL.createObjectURL(new Blob([message.script], { type: 'text/javascript' }));
  if (message.format === 'classic') {
    if (message.vendor) await loadScript(message.vendor, 'The framework for the preview');
    let failed = false;
    installModuleRunner((err) => {
      failed = true;
      reportError(err);
    });
    await loadScript(url, 'The application');
    if (!failed) post({ type: 'pracstack-preview-started' });
  } else {
    try {
      await import(/* @vite-ignore */ url);
      post({ type: 'pracstack-preview-started' });
    } catch (err) {
      reportError(err);
    }
  }
  return { api, pending: () => pending, url: () => currentUrl };
}

/** Waits until the application has rendered something (or a short time has passed). */
async function applicationRendered(): Promise<void> {
  const deadline = Date.now() + 5000;
  const root = () => document.querySelector('app-root');
  while (Date.now() < deadline && (root()?.childElementCount ?? 0) === 0) {
    await new Promise((r) => setTimeout(r, 25));
  }
}

async function test(running: Running, scenario: UiScenario): Promise<void> {
  await applicationRendered();
  const result = await runScenario(scenario, {
    document,
    requests: () => running.api.requests(),
    pendingResponses: running.pending,
    errors: pageErrors,
    navigate: (url) => {
      for (const listener of navigateListeners) listener(url);
    },
    currentUrl: running.url,
  });
  post({ type: 'pracstack-preview-test-result', result });
}

window.addEventListener('message', (event: MessageEvent<unknown>) => {
  if (event.source !== window.parent || event.origin !== parentOrigin) return;
  const message = parseParentMessage(event.data);
  if (!message) return;
  if (message.type === 'pracstack-preview-load') {
    if (started) return;
    started = true;
    session = message.session;
    captureConsole();
    void start(message).then(
      (running) => (message.test ? test(running, message.test) : undefined),
      (err: unknown) => reportError(err),
    );
  } else if (message.session === session) {
    for (const listener of navigateListeners) listener(message.url);
  }
});

post({ type: 'pracstack-preview-ready' });
