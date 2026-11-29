import type { WebPreviewBundle } from '@pracstack/api-contracts';
import {
  gradeUiTest,
  type MockApiSpec,
  toUiScenario,
  type UiScenarioResult,
  type UiWebTest,
  type WebTestResult,
} from '@pracstack/content-model';
import {
  type FrameMessage,
  parseFrameMessage,
  type PreviewLoadMessage,
} from '../../../../preview-frame/protocol';

/**
 * Runs visible UI tests in the learner's browser: each test in its own fresh
 * sandboxed preview frame (opaque origin, no network, fresh mock API data),
 * hidden off-screen at the test's viewport size. The frame performs the
 * test's actions and reports what it observed (packages/frontend-runtime/src/
 * harness); this page grades with the same grader the server uses.
 *
 * Practice feedback only. The learner's code runs in the frame next to the
 * harness and could change what is reported, so nothing here is recorded:
 * completion and XP come only from server submissions. Hidden tests never
 * reach the browser.
 */

const VIEWPORTS = { desktop: { width: 1280, height: 800 }, mobile: { width: 390, height: 844 } };
/** A test frame that stops sending heartbeats this long is stuck (an endless loop). */
const HANG_MS = 6_000;
/** Bounds the whole test, as the server's probe does (30 s), plus start-up. */
const TEST_LIMIT_MS = 40_000;

export interface BrowserTestRun {
  readonly results: readonly WebTestResult[];
  /** Console output of the test frames (bounded). */
  readonly console: readonly string[];
  readonly durationMs: number;
}

export interface BrowserTestOptions {
  readonly bundle: WebPreviewBundle;
  readonly api: MockApiSpec;
  readonly tests: readonly UiWebTest[];
  /** Stops before the next test when it returns true (the learner left or cancelled). */
  readonly cancelled?: () => boolean;
  readonly onProgress?: (done: number, total: number) => void;
}

export async function runBrowserTests(options: BrowserTestOptions): Promise<BrowserTestRun> {
  const started = performance.now();
  const results: WebTestResult[] = [];
  const console: string[] = [];
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.className = 'ps-test-frames';
  // Off-screen but laid out (tests read visibility and sizes), never focusable.
  Object.assign(host.style, {
    position: 'fixed',
    left: '-20000px',
    top: '0',
    pointerEvents: 'none',
    opacity: '0',
  });
  host.inert = true;
  document.body.append(host);
  try {
    for (const [i, test] of options.tests.entries()) {
      if (options.cancelled?.()) break;
      options.onProgress?.(i, options.tests.length);
      const scenario = toUiScenario(test, options.api);
      const observed = await runInFrame(host, options.bundle, scenario, console);
      results.push(gradeUiTest(test, observed));
    }
    options.onProgress?.(results.length, options.tests.length);
  } finally {
    host.remove();
  }
  return {
    results,
    console: console.slice(-200),
    durationMs: Math.round(performance.now() - started),
  };
}

function runInFrame(
  host: HTMLElement,
  bundle: WebPreviewBundle,
  scenario: ReturnType<typeof toUiScenario>,
  console: string[],
): Promise<UiScenarioResult | undefined> {
  return new Promise((resolve) => {
    const frame = document.createElement('iframe');
    const size = VIEWPORTS[scenario.viewport] ?? VIEWPORTS.desktop;
    frame.width = String(size.width);
    frame.height = String(size.height);
    frame.style.border = '0';
    frame.setAttribute('sandbox', 'allow-scripts allow-forms');
    frame.setAttribute('referrerpolicy', 'no-referrer');
    frame.setAttribute('allow', '');
    frame.tabIndex = -1;
    frame.title = 'Visible test';
    const session = crypto.randomUUID();
    let lastBeat = Date.now();
    let done = false;
    const finish = (result: UiScenarioResult | undefined) => {
      if (done) return;
      done = true;
      window.removeEventListener('message', onMessage);
      clearInterval(watchdog);
      clearTimeout(limit);
      frame.remove();
      resolve(result);
    };
    const stuck = (message: string): UiScenarioResult => ({
      observations: [],
      failedStep: { index: 0, message },
      pageErrors: [],
    });
    const watchdog = setInterval(() => {
      if (Date.now() - lastBeat > HANG_MS) {
        finish(
          stuck('The application stopped responding (an endless loop?) and the test was stopped.'),
        );
      }
    }, 1000);
    const limit = setTimeout(
      () => finish(stuck('The test reached its time limit (the page may be stuck in a loop).')),
      TEST_LIMIT_MS,
    );
    const onMessage = (event: MessageEvent<unknown>) => {
      // Only this frame (an opaque origin, hence "null"), and this test's session.
      if (event.source !== frame.contentWindow || event.origin !== 'null') return;
      const message: FrameMessage | undefined = parseFrameMessage(event.data, session);
      if (!message) return;
      lastBeat = Date.now();
      switch (message.type) {
        case 'pracstack-preview-ready': {
          const load: PreviewLoadMessage = {
            type: 'pracstack-preview-load',
            session,
            format: bundle.format ?? 'module',
            script: bundle.script,
            styles: bundle.styles,
            ...(bundle.vendor ? { vendor: bundle.vendor } : {}),
            api: scenario.api,
            path: scenario.path,
            test: scenario,
          };
          // The frame's origin is opaque: "*" is the only target that reaches it.
          frame.contentWindow?.postMessage(load, '*');
          break;
        }
        case 'pracstack-preview-console':
          if (console.length < 400)
            console.push(`${message.level === 'log' ? '' : `[${message.level}] `}${message.text}`);
          break;
        case 'pracstack-preview-error':
          if (console.length < 400) console.push(`[error] ${message.text}`);
          break;
        case 'pracstack-preview-test-result':
          finish(message.result);
          break;
        default:
          break;
      }
    };
    window.addEventListener('message', onMessage);
    frame.src = '/preview/frame.html';
    host.append(frame);
  });
}
