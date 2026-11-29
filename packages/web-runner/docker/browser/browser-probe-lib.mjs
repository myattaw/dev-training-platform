// Browser probe logic for frontend web challenges (TRUSTED), shared by the
// local Docker probe (browser-probe.mjs) and the Lambda runner. Opens the
// learner's built application (served on 127.0.0.1:<port>) in Chromium,
// performs each scenario's actions, and reads what the scenario asks to
// observe. Never receives expected values: the API grades observations.
//
// Isolation inside the browser: a fresh context (no storage, no cookies) per
// scenario; requests to any other origin are aborted; the mock API answers in
// this process (MockApi), so page code cannot change what is recorded; popups
// are closed; every action and the whole scenario have time limits.
import { MockApi } from './mock-api.mjs';

const VIEWPORTS = {
  desktop: { width: 1280, height: 800 },
  mobile: { width: 390, height: 844 },
};
const MAX_TEXT = 2000;
const MAX_ITEMS = 200;
const MAX_CONSOLE_LINES = 200;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const collapse = (s) => String(s).replace(/\s+/g, ' ').trim();
const clip = (s, n = MAX_TEXT) => (s.length > n ? s.slice(0, n) : s);

function withTimeout(promise, ms, message) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), ms);
    }),
  ]);
}

function locate(page, t) {
  const base = t.within ? locate(page, t.within).first() : page;
  const exact = t.exact ?? false;
  let l;
  if ('role' in t) l = base.getByRole(t.role, t.name !== undefined ? { name: t.name, exact } : {});
  else if ('label' in t) l = base.getByLabel(t.label, { exact });
  else if ('text' in t) l = base.getByText(t.text, { exact });
  else if ('testId' in t) l = base.getByTestId(t.testId);
  else if ('placeholder' in t) l = base.getByPlaceholder(t.placeholder, { exact });
  else throw new Error('Invalid target.');
  return t.nth !== undefined ? l.nth(t.nth) : l;
}

function describe(t) {
  if ('role' in t) return `${t.role}${t.name !== undefined ? ` "${t.name}"` : ''}`;
  if ('label' in t) return `field labeled "${t.label}"`;
  if ('text' in t) return `text "${t.text}"`;
  if ('testId' in t) return `[data-testid="${t.testId}"]`;
  return `field with placeholder "${t.placeholder}"`;
}

/** The first matching element, or a clear error when there is none. */
async function one(page, target, timeout) {
  const l = locate(page, target);
  const first = target.nth !== undefined ? l : l.first();
  try {
    await first.waitFor({ state: 'attached', timeout });
  } catch {
    throw new Error(`Could not find the ${describe(target)} on the page.`);
  }
  return first;
}

async function perform(page, action, ctx) {
  const t = ctx.actionTimeoutMs;
  const wrap = async (fn, what) => {
    try {
      await fn();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (message.startsWith('Could not find')) throw e;
      throw new Error(`${what} failed: ${message.split('\n')[0].slice(0, 200)}`);
    }
  };
  if ('goto' in action)
    return wrap(
      () => page.goto(ctx.origin + action.goto, { timeout: ctx.navigationTimeoutMs }),
      'Opening the page',
    );
  if ('click' in action) {
    const el = await one(page, action.click, t);
    return wrap(() => el.click({ timeout: t }), `Clicking the ${describe(action.click)}`);
  }
  if ('fill' in action) {
    const el = await one(page, action.fill, t);
    return wrap(
      () => el.fill(action.value, { timeout: t }),
      `Filling the ${describe(action.fill)}`,
    );
  }
  if ('type' in action) {
    const el = await one(page, action.type, t);
    return wrap(
      () =>
        el.pressSequentially(action.value, {
          delay: Math.min(action.delayMs ?? 20, 500),
          timeout: t * 3,
        }),
      `Typing in the ${describe(action.type)}`,
    );
  }
  if ('select' in action) {
    const el = await one(page, action.select, t);
    return wrap(
      async () => {
        try {
          await el.selectOption({ label: action.value }, { timeout: t });
        } catch {
          await el.selectOption(action.value, { timeout: t });
        }
      },
      `Selecting "${action.value}" in the ${describe(action.select)}`,
    );
  }
  if ('check' in action) {
    const el = await one(page, action.check, t);
    return wrap(() => el.check({ timeout: t }), `Checking the ${describe(action.check)}`);
  }
  if ('uncheck' in action) {
    const el = await one(page, action.uncheck, t);
    return wrap(() => el.uncheck({ timeout: t }), `Unchecking the ${describe(action.uncheck)}`);
  }
  if ('press' in action) {
    const el = await one(page, action.press, t);
    return wrap(() => el.press(action.key, { timeout: t }), `Pressing ${action.key}`);
  }
  if ('wait' in action) return sleep(Math.max(0, Math.min(5000, action.wait)));
  if ('waitForApi' in action) {
    const deadline = Date.now() + 5000;
    while (ctx.pending.size > 0 && Date.now() < deadline) {
      await Promise.race([Promise.allSettled([...ctx.pending]), sleep(50)]);
    }
    return undefined;
  }
  throw new Error('Unknown action.');
}

/** Lets the page react: two animation frames and a macrotask, bounded. */
async function settle(page) {
  await withTimeout(
    page.evaluate(
      () =>
        new Promise((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 0)));
        }),
    ),
    3000,
    'The page stopped responding.',
  );
  await sleep(20);
}

const visibleCount = (l) =>
  l.evaluateAll(
    (els) =>
      els.filter((e) => {
        const s = getComputedStyle(e);
        return s.visibility !== 'hidden' && s.display !== 'none' && e.getClientRects().length > 0;
      }).length,
  );

async function observe(page, o, ctx) {
  const quick = 1000;
  if ('url' in o) {
    const u = new URL(page.url());
    return u.pathname + u.search;
  }
  if ('requests' in o) return ctx.api.requests().map((r) => ({ ...r }));
  if ('pageErrors' in o) return [...ctx.errors];
  const key = Object.keys(o).find((k) => k !== 'name');
  const target = o[key];
  const l = locate(page, target);
  const first = target.nth !== undefined ? l : l.first();
  const n = await l.count();
  switch (key) {
    case 'text':
      return n === 0 ? null : clip(collapse(await first.innerText({ timeout: quick })));
    case 'texts':
      return (await l.allInnerTexts()).slice(0, MAX_ITEMS).map((s) => clip(collapse(s), 500));
    case 'count':
      return visibleCount(l);
    case 'visible':
      return n > 0 && (await first.isVisible());
    case 'value':
      return n === 0 ? null : clip(await first.inputValue({ timeout: quick }));
    case 'disabled':
      return n === 0 ? null : first.isDisabled({ timeout: quick });
    case 'checked':
      return n === 0 ? null : first.isChecked({ timeout: quick });
    case 'attribute': {
      if (n === 0) return null;
      const v = await first.getAttribute(o.name, { timeout: quick });
      return v === null ? null : clip(v);
    }
    default:
      throw new Error('Unknown observation.');
  }
}

async function runScenario(browser, scenario, ctxBase) {
  const context = await browser.newContext({
    viewport: VIEWPORTS[scenario.viewport] ?? VIEWPORTS.desktop,
    locale: 'en-US',
    timezoneId: 'UTC',
    serviceWorkers: 'block',
    acceptDownloads: false,
  });
  const api = new MockApi(scenario.api);
  const pending = new Set();
  const records = new Map();
  const errors = [];
  const ctx = { ...ctxBase, api, pending, errors };
  context.on('page', (p) => {
    if (ctx.page && p !== ctx.page) void p.close();
  });
  await context.route('**/*', async (route) => {
    const req = route.request();
    let url;
    try {
      url = new URL(req.url());
    } catch {
      return route.abort('blockedbyclient');
    }
    if (url.origin !== ctx.origin) return route.abort('blockedbyclient');
    if (!api.handles(url.pathname)) return route.continue();
    const res = api.handle({
      method: req.method(),
      url: url.pathname + url.search,
      body: req.postData(),
      headers: req.headers(),
    });
    records.set(req, res.record);
    const delivery = (async () => {
      await sleep(res.latencyMs);
      try {
        await route.fulfill({
          status: res.status,
          contentType: 'application/json',
          body: res.body === undefined ? '' : JSON.stringify(res.body),
        });
        api.markDelivered(res.record, res.status);
      } catch {
        api.markAborted(res.record);
      }
    })();
    pending.add(delivery);
    void delivery.finally(() => pending.delete(delivery));
    return undefined;
  });
  const page = await context.newPage();
  ctx.page = page;
  page.on('requestfailed', (req) => {
    const record = records.get(req);
    if (record !== undefined) api.markAborted(record);
  });
  page.on('pageerror', (e) => errors.length < 50 && errors.push(clip(String(e.message ?? e), 500)));
  page.on('console', (m) => {
    const line = clip(`${m.type() === 'log' ? '' : `[${m.type()}] `}${m.text()}`, 500);
    // Chromium logs every 4xx/5xx response as "Failed to load resource": a status, not a page error.
    if (m.type() === 'error' && errors.length < 50 && !/^Failed to load resource/.test(m.text())) {
      errors.push(clip(m.text(), 500));
    }
    if (ctx.console.length < MAX_CONSOLE_LINES) ctx.console.push(line);
  });
  page.on('dialog', (d) => void d.dismiss());

  const observations = [];
  let failedStep;
  try {
    await withTimeout(
      (async () => {
        try {
          await page.goto(ctx.origin + scenario.path, {
            waitUntil: 'load',
            timeout: ctx.navigationTimeoutMs,
          });
        } catch (e) {
          throw Object.assign(
            new Error(`The application did not load: ${String(e.message ?? e).split('\n')[0]}`),
            { step: 0 },
          );
        }
        await settle(page);
        for (const [i, step] of scenario.steps.entries()) {
          if (step.do) {
            try {
              await perform(page, step.do, ctx);
            } catch (e) {
              failedStep = { index: i, message: clip(String(e.message ?? e), 300) };
              return;
            }
          }
          await settle(page);
          const values = [];
          for (const o of step.observe) {
            try {
              values.push(await observe(page, o, ctx));
            } catch {
              values.push(null);
            }
          }
          observations.push(values);
        }
      })(),
      ctx.scenarioTimeoutMs,
      'The test reached its time limit (the page may be stuck in a loop).',
    );
  } catch (e) {
    failedStep = {
      index: e && typeof e === 'object' && 'step' in e ? e.step : observations.length,
      message: clip(String(e?.message ?? e), 300),
    };
  } finally {
    await withTimeout(context.close(), 5000, 'close').catch(() => undefined);
  }
  return { observations, ...(failedStep ? { failedStep } : {}), pageErrors: errors };
}

/**
 * Runs the scenarios against http://127.0.0.1:<port> and fetches the preview
 * bundle when asked. `chromium` is playwright-core's (passed in, so the
 * Lambda runner can use its own launch options).
 */
export async function runUiScenarios(chromium, input, launchOptions = {}) {
  const origin = `http://127.0.0.1:${input.port}`;
  const ctxBase = {
    origin,
    console: [],
    actionTimeoutMs: input.actionTimeoutMs ?? 3000,
    navigationTimeoutMs: input.navigationTimeoutMs ?? 15000,
    scenarioTimeoutMs: input.scenarioTimeoutMs ?? 30000,
  };
  const results = [];
  if (input.scenarios.length > 0) {
    const browser = await chromium.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-first-run',
        '--disable-extensions',
        '--disable-background-networking',
        '--disable-sync',
        '--js-flags=--max-old-space-size=384',
      ],
      ...launchOptions,
    });
    try {
      for (const scenario of input.scenarios)
        results.push(await runScenario(browser, scenario, ctxBase));
    } finally {
      await withTimeout(browser.close(), 10000, 'close').catch(() => undefined);
    }
  }
  let preview;
  if (input.preview) {
    try {
      const res = await fetch(`${origin}/__pracstack/preview.json`);
      const text = res.ok ? await res.text() : '';
      if (text.length > 0 && text.length <= 4_000_000) {
        const parsed = JSON.parse(text);
        if (typeof parsed.script === 'string' && typeof parsed.styles === 'string') {
          preview = { script: parsed.script, styles: parsed.styles };
        }
      }
    } catch {
      preview = undefined;
    }
  }
  return { kind: 'completed', results, console: ctxBase.console, ...(preview ? { preview } : {}) };
}

/** Waits until the application answers HTTP on the port (or the time is up). */
export async function waitForHttp(port, waitMs) {
  const deadline = Date.now() + waitMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(1000) });
      await res.arrayBuffer();
      return true;
    } catch {
      await sleep(200);
    }
  }
  return false;
}
