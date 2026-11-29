/**
 * Runs compiled Angular / RxJS question snippets with the real framework in a
 * DOM (jsdom), for angular-snippets.ts. A separate process so the DOM globals
 * never leak into the rest of the content build.
 *
 *   node angular-runtime.mjs <jobs.json>
 *
 * Each job: { id, file, component?, actions? }. Prints one JSON line: an
 * object of id → { text?, logs, errors }.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { format } from 'node:util';
import { JSDOM } from 'jsdom';

const jobs = JSON.parse(readFileSync(process.argv[2], 'utf8'));

const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
  url: 'http://localhost/',
});
const win = dom.window;
for (const key of Object.getOwnPropertyNames(win)) {
  if (key in globalThis || key.startsWith('_')) continue;
  try {
    globalThis[key] = win[key];
  } catch {
    // read-only globals stay Node's
  }
}
for (const key of ['window', 'document', 'navigator', 'location', 'getComputedStyle']) {
  try {
    Object.defineProperty(globalThis, key, { value: win[key], configurable: true, writable: true });
  } catch {
    // ignore
  }
}

// Angular's own notices: dev mode, and component id collisions between unrelated snippets
// that happen to declare identical components (they share this one process).
const DEV_MODE_NOTICE = /Angular is running in development mode|NG0912/;
const logs = [];
const errors = [];
const original = { log: console.log, info: console.info, warn: console.warn, error: console.error };
const capture = (...args) => {
  const line = format(...args);
  if (!DEV_MODE_NOTICE.test(line)) logs.push(line);
};
console.log = capture;
console.info = capture;
console.warn = capture;
console.error = (...args) => {
  errors.push(args.map((a) => (a instanceof Error ? a.message : format(a))).join(' '));
};

const message = (e) => (e instanceof Error ? e.message : String(e));

// Errors thrown asynchronously (e.g. inside an RxJS subscriber or a timer) belong to
// the job that is running: record them instead of crashing the whole run.
process.on('uncaughtException', (e) => errors.push(message(e)));
process.on('unhandledRejection', (e) => errors.push(message(e)));

/** Visible text: text nodes, one space at every element boundary, whitespace collapsed. */
function renderedText(node) {
  const parts = [];
  const walk = (n) => {
    if (n.nodeType === 3) parts.push(n.data);
    else if (n.nodeType === 1) {
      const tag = n.tagName.toLowerCase();
      if (tag === 'script' || tag === 'style') return;
      parts.push(' ');
      for (const c of n.childNodes) walk(c);
      parts.push(' ');
    }
  };
  for (const c of node.childNodes) walk(c);
  return parts.join('').replace(/\s+/g, ' ').trim();
}

async function settleTimers() {
  const deadline = Date.now() + 3000;
  for (;;) {
    await new Promise((r) => setImmediate(r));
    const timers = process.getActiveResourcesInfo().filter((r) => r === 'Timeout').length;
    if (timers === 0 || Date.now() > deadline) return;
    await new Promise((r) => setTimeout(r, 5));
  }
}

// Library code ships partially compiled; the compiler links it at load time.
await import('@angular/compiler');
const core = await import('@angular/core');
const { createApplication } = await import('@angular/platform-browser');

const results = {};
for (const job of jobs) {
  logs.length = 0;
  errors.length = 0;
  let text;
  let appRef;
  try {
    const mod = await import(pathToFileURL(job.file).href);
    if (job.component) {
      const type = mod[job.component];
      if (typeof type !== 'function') throw new Error(`no exported component ${job.component}`);
      appRef = await createApplication({
        providers: [
          core.provideZonelessChangeDetection(),
          {
            provide: core.ErrorHandler,
            useValue: { handleError: (e) => errors.push(message(e)) },
          },
          ...(Array.isArray(mod.providers) ? mod.providers : []),
        ],
      });
      const host = document.createElement('div');
      document.body.append(host);
      const ref = core.createComponent(type, {
        environmentInjector: appRef.injector,
        hostElement: host,
      });
      appRef.attachView(ref.hostView);
      ref.changeDetectorRef.detectChanges();
      await appRef.whenStable();
      for (const action of job.actions ?? []) {
        const selector = action.click ?? action.input;
        const el = host.querySelectorAll(selector)[action.nth ?? 0];
        if (!el) throw new Error(`action: nothing matches ${selector}`);
        if (action.click !== undefined) {
          for (let i = 0; i < (action.times ?? 1); i++) {
            el.click();
            await appRef.whenStable();
          }
        } else {
          el.value = action.value;
          el.dispatchEvent(new win.Event('input', { bubbles: true }));
          await appRef.whenStable();
        }
      }
      await settleTimers();
      await appRef.whenStable();
      text = renderedText(host);
    } else {
      await settleTimers();
    }
  } catch (e) {
    errors.push(message(e));
  } finally {
    try {
      appRef?.destroy();
    } catch (e) {
      errors.push(message(e));
    }
    document.body.innerHTML = '';
  }
  results[job.id] = {
    ...(text !== undefined ? { text } : {}),
    logs: [...logs],
    errors: [...errors],
  };
}

original.log(JSON.stringify(results));
process.exit(0);
