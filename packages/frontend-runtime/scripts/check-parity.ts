/**
 * Parity check: the in-browser visible-test harness against the server's
 * browser probe, on the same compiled application.
 *
 * For every Angular challenge and every variant (starter, reference, each
 * deliberately wrong mutant), the project is compiled once with the browser
 * compiler (AngularProjectCompiler, as in the learner's browser), then every
 * UI test (visible, task and hidden) is run twice:
 *
 *   a) in the browser harness: the real preview frame (apps/web dist), each test
 *      in a fresh sandboxed frame, graded by the workspace's code;
 *   b) by the server's probe (packages/web-runner/docker/browser), Playwright
 *      against the same application served on its own origin.
 *
 * It fails when the two disagree on any test, when a reference fails, or when
 * a mutant passes everything. Hidden tests run here only because this is an
 * offline check: the product never sends them to the browser.
 *
 *   npm run build:web (or ng build) && npx tsx packages/frontend-runtime/scripts/check-parity.ts [challenge…]
 */
import { existsSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  gradeUiTest,
  isUiTest,
  type MockApiSpec,
  toUiScenario,
  type UiWebTest,
  type WebTest,
  type WebTestResult,
} from '@pracstack/content-model';
import { securityHeadersFor } from '@pracstack/web-security';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { AngularProjectCompiler, type CompiledProject } from '../src/angular/compiler';
import { nodeEnvironment, readProject } from '../src/angular/node-environment';
import { applicationScript } from '../src/preview/modules';
import { ANGULAR_CHALLENGES, angularProject } from '../src/testing/projects';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, '..', '..', '..');
const DIST = join(root, 'dist', 'web', 'browser');
const CHALLENGES = join(root, 'content', 'src', 'web-challenges');
if (
  !existsSync(join(DIST, 'preview', 'frame.js')) ||
  !existsSync(join(DIST, 'runtime', 'manifest.json'))
) {
  console.error(
    'Build the web app first (npm run build): dist/web/browser has no preview frame or runtime.',
  );
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(join(DIST, 'runtime', 'manifest.json'), 'utf8')) as {
  angular: { vendor: string };
};
const { runUiScenarios } = (await import(
  `file:///${join(root, 'packages/web-runner/docker/browser/browser-probe-lib.mjs').split('\\').join('/')}`
)) as {
  runUiScenarios: (
    c: typeof chromium,
    input: Record<string, unknown>,
  ) => Promise<{ results: Parameters<typeof gradeUiTest>[1][] }>;
};

/* ---------- pages ---------- */

const bundle = async (entry: string, iife = true) =>
  (
    await build({
      entryPoints: [entry],
      bundle: true,
      write: false,
      format: iife ? 'iife' : 'esm',
      platform: 'browser',
      target: 'es2022',
      logLevel: 'error',
    })
  ).outputFiles[0]?.text ?? '';

const hostScript = await bundle(join(here, 'parity-host.ts'));
const runnerScript = await bundle(join(here, 'parity-runner.ts'));

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.css': 'text/css',
};

/** The harness side: PracStack's built frame and runtime, and the host page. */
function harnessServer(): Server {
  return createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://x').pathname;
    if (path === '/parity/host.html') {
      res.writeHead(200, { 'content-type': TYPES['.html'] ?? '' });
      res.end(
        '<!doctype html><meta charset="utf-8"><title>parity</title><script src="/parity/host.js"></script>',
      );
      return;
    }
    if (path === '/parity/host.js') {
      res.writeHead(200, { 'content-type': TYPES['.js'] ?? '' }).end(hostScript);
      return;
    }
    const file = join(DIST, path);
    if (!file.startsWith(DIST) || !existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      ...securityHeadersFor(path),
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    });
    res.end(readFileSync(file));
  });
}

/** The probe side: the compiled application on its own origin (SPA fallback). */
let current: { script: string; styles: string } = { script: '', styles: '' };
function appServer(): Server {
  const vendor = readFileSync(join(DIST, manifest.angular.vendor));
  return createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://x').pathname;
    if (path === '/__parity/vendor.js')
      return void res.writeHead(200, { 'content-type': TYPES['.js'] ?? '' }).end(vendor);
    if (path === '/__parity/runner.js')
      return void res.writeHead(200, { 'content-type': TYPES['.js'] ?? '' }).end(runnerScript);
    if (path === '/__parity/app.js')
      return void res.writeHead(200, { 'content-type': TYPES['.js'] ?? '' }).end(current.script);
    if (extname(path)) return void res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES['.html'] ?? '' });
    res.end(
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><base href="/"><title>app</title><style>${current.styles}</style>` +
        '<script src="/__parity/vendor.js"></script><script src="/__parity/runner.js"></script></head>' +
        '<body><app-root></app-root><script src="/__parity/app.js"></script></body></html>',
    );
  });
}

const listen = (server: Server, port: number) =>
  new Promise<void>((resolve) => server.listen(port, '127.0.0.1', () => resolve()));

/* ---------- variants ---------- */

function mutants(
  id: string,
  reference: Record<string, string>,
): [string, Record<string, string>][] {
  const dir = join(CHALLENGES, id, 'angular', 'mutants');
  if (!existsSync(dir)) return [];
  const names = readProjectDirs(dir);
  return names.map((name) => [`mutant ${name}`, { ...reference, ...readProject(join(dir, name)) }]);
}
function readProjectDirs(dir: string): string[] {
  const all = Object.keys(readProject(dir));
  return [...new Set(all.map((p) => p.split('/')[0] ?? ''))].filter(Boolean).sort();
}

/* ---------- run ---------- */

const HARNESS_PORT = Number(process.env['PARITY_PORT'] ?? 4592);
const APP_PORT = HARNESS_PORT + 1;
const harness = harnessServer();
const app = appServer();
await listen(harness, HARNESS_PORT);
await listen(app, APP_PORT);
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
if (process.env['PARITY_DEBUG']) {
  page.on('console', (m) => console.log('      [frame console]', m.type(), m.text().slice(0, 300)));
  page.on('pageerror', (e) => console.log('      [page error]', e.message.slice(0, 300)));
}
await page.goto(`http://127.0.0.1:${HARNESS_PORT}/parity/host.html`);
const compiler = new AngularProjectCompiler(nodeEnvironment());

const wanted = process.argv.slice(2);
let problems = 0;
let compared = 0;
for (const id of ANGULAR_CHALLENGES) {
  if (wanted.length > 0 && !wanted.includes(id)) continue;
  const project = angularProject(id);
  const grading = JSON.parse(
    readFileSync(
      join(
        root,
        'content/dist/private/web-challenges',
        `${id}@${(project.challenge as { version?: number }).version ?? 1}.grading.json`,
      ),
      'utf8',
    ),
  ) as { hiddenTests: WebTest[] };
  const api = project.challenge.frontend?.mockApi as MockApiSpec;
  const visible = [
    ...(project.challenge.visibleTests as WebTest[]),
    ...(project.taskTests as WebTest[]),
  ].filter(isUiTest);
  const hidden = grading.hiddenTests.filter(isUiTest);
  const variants: [string, Record<string, string>][] = [
    ['starter', project.starter],
    ['reference', project.reference],
    ...mutants(id, project.reference),
  ];
  for (const [name, files] of variants) {
    const compiled: CompiledProject = compiler.compile(files);
    if (!compiled.ok) {
      const errors = compiled.diagnostics.filter((d) => d.severity === 'error');
      const expected = name === 'starter' ? 'starter' : '';
      console.log(
        `${id} · ${name}: does not compile (${errors.length} errors)${expected ? '' : ' ✗'}`,
      );
      if (!expected) problems++;
      continue;
    }
    const script = applicationScript({ modules: compiled.modules, entry: compiled.entry });
    current = { script, styles: compiled.styles };
    const only = process.env['PARITY_TEST'];
    const custom = process.env['PARITY_CUSTOM']
      ? [JSON.parse(process.env['PARITY_CUSTOM']) as UiWebTest]
      : [];
    const tests: UiWebTest[] = custom.length
      ? custom
      : [...visible, ...hidden].filter((t) => !only || t.id === only);
    const started = Date.now();
    const inBrowser = (await page.evaluate(
      ([b, a, t]) =>
        (
          globalThis as unknown as { __parity: (...x: unknown[]) => Promise<WebTestResult[]> }
        ).__parity(b, a, t),
      [
        { format: 'classic', script, styles: compiled.styles, vendor: manifest.angular.vendor },
        api,
        tests,
      ] as const,
    )) as WebTestResult[];
    const browserMs = Date.now() - started;
    const probeStarted = Date.now();
    const probe = await runUiScenarios(chromium, {
      port: APP_PORT,
      scenarios: tests.map((t) => toUiScenario(t, api)),
      preview: false,
    });
    const probeMs = Date.now() - probeStarted;
    const fromProbe = tests.map((t, i) => gradeUiTest(t, probe.results[i]));
    const diffs = tests
      .map((t, i) => ({ t, a: inBrowser[i], b: fromProbe[i] }))
      .filter(({ a, b }) => a?.passed !== b?.passed);
    compared += tests.length;
    const visiblePassed = (r: WebTestResult[]) =>
      r.slice(0, visible.length).filter((x) => x.passed).length;
    const hiddenFailed = (r: WebTestResult[]) =>
      r.slice(visible.length).filter((x) => !x.passed).length;
    let verdict = '';
    if (name === 'reference' && fromProbe.some((r) => !r.passed)) verdict = ' ✗ reference fails';
    if (name.startsWith('mutant') && fromProbe.every((r) => r.passed))
      verdict = ' ✗ mutant not caught';
    if (diffs.length > 0) verdict += ` ✗ ${diffs.length} disagreements`;
    if (verdict) problems++;
    console.log(
      `${id} · ${name}: browser ${visiblePassed(inBrowser)}/${visible.length} visible, ${hiddenFailed(inBrowser)} hidden failed (${(browserMs / 1000).toFixed(1)} s) · probe ${visiblePassed(fromProbe)}/${visible.length} visible, ${hiddenFailed(fromProbe)} hidden failed (${(probeMs / 1000).toFixed(1)} s)${verdict}`,
    );
    if (diffs.length > 0 && process.env['PARITY_DEBUG']) {
      const lines = await page.evaluate(
        () => (globalThis as { __parityConsole?: string[] }).__parityConsole ?? [],
      );
      console.log('    browser console:', lines.slice(0, 30).join(' | ').slice(0, 3000));
    }
    if (custom.length) {
      for (const r of [inBrowser[0], fromProbe[0]])
        console.log('   ', r?.steps.map((x) => x.message ?? 'ok').join(' || '));
    }
    for (const { t, a, b } of diffs) {
      const why = (r: WebTestResult | undefined) =>
        r?.passed
          ? 'pass'
          : `fail: ${(r?.steps.find((s) => !s.passed)?.message ?? '?').slice(0, 160)}`;
      console.log(`    ${t.id}: browser ${why(a)} | probe ${why(b)}`);
    }
  }
}
await browser.close();
harness.close();
app.close();
console.log(
  `\n${compared} test runs compared; ${problems === 0 ? 'no problems' : `${problems} problem(s)`}.`,
);
process.exit(problems === 0 ? 0 : 1);
