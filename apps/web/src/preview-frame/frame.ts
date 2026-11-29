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
 * src/pracstack/preview.ts), the styles, `<app-root>`, and the bundle as a
 * module from a blob: URL. Console output, errors and the router's URL are
 * reported to the parent (bounded and rate-limited), with a heartbeat so the
 * parent can tell when the application hangs.
 */
import { MockApi } from '@pracstack/mock-api';
import { type FrameMessage, parseParentMessage, PREVIEW_LIMITS } from './protocol';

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

function captureConsole(): void {
  for (const level of ['log', 'info', 'warn', 'error'] as const) {
    const original = console[level].bind(console);
    console[level] = (...args: unknown[]) => {
      original(...args);
      forward(level, args);
    };
  }
  window.addEventListener('error', (e) => {
    post({ type: 'pracstack-preview-error', text: format([e.error ?? e.message]) });
  });
  window.addEventListener('unhandledrejection', (e) => {
    post({ type: 'pracstack-preview-error', text: format([e.reason]) });
  });
}

/* ---------- start ---------- */

function start(script: string, styles: string, api: MockApi, path: string): void {
  (globalThis as { __pracstackPreview?: unknown }).__pracstackPreview = {
    api,
    initialPath: path,
    location: (url: string) =>
      post({ type: 'pracstack-preview-location', url: url.slice(0, PREVIEW_LIMITS.maxUrlChars) }),
    onNavigate: (listener: (url: string) => void) => navigateListeners.push(listener),
  };
  const style = document.createElement('style');
  style.textContent = styles;
  document.head.append(style);
  document.body.replaceChildren(document.createElement('app-root'));
  const url = URL.createObjectURL(new Blob([script], { type: 'text/javascript' }));
  import(/* @vite-ignore */ url).then(
    () => post({ type: 'pracstack-preview-started' }),
    (err: unknown) => post({ type: 'pracstack-preview-error', text: format([err]) }),
  );
  setInterval(() => post({ type: 'pracstack-preview-heartbeat' }), 1000);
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
    start(message.script, message.styles, new MockApi(message.api), message.path);
  } else if (message.session === session) {
    for (const listener of navigateListeners) listener(message.url);
  }
});

post({ type: 'pracstack-preview-ready' });
