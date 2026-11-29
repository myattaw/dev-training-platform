/**
 * The Angular web runner (frontend challenges' authoritative grading on AWS
 * Lambda; prepared, deployed only when an operator enables it, see
 * docs/browser-execution.md). One invocation:
 *
 *   1. reads the assembled project from the batch (data, never unpacked for a
 *      build tool) and compiles it with the pinned Angular compiler, the same
 *      one learners' browsers use (@pracstack/frontend-runtime), in a worker
 *      thread with a time limit: the compiler analyses the code, it never runs it;
 *   2. serves the compiled application on loopback (this process serves fixed
 *      strings: the pinned framework bundle, the module runner, the app);
 *   3. runs the UI scenarios with the shared browser probe in Chromium, where
 *      the learner's code runs (renderer processes, in the function's no-network,
 *      no-permission environment);
 *   4. returns what the probe observed, signed with the run's key. The trusted
 *      worker grades; expected values never come here.
 */
import { createServer, type Server } from 'node:http';
import { Worker } from 'node:worker_threads';
import type { CompileDiagnostic, CompiledProject } from '@pracstack/frontend-runtime/angular';
import {
  signBatch,
  untarProject,
  WEB_BATCH_LIMITS,
  type WebBatchBody,
  type WebBatchEvent,
  type WebBatchKind,
  type WebBatchResponse,
} from '@pracstack/web-runner';
import { runUiScenarios } from '@pracstack/web-runner/browser-probe-lib';

export const ANGULAR_LIMITS = {
  compileTimeoutMs: 60_000,
  /** The whole batch's scenarios (each also has the probe's own 30 s limit). */
  testsTimeoutMs: 240_000,
} as const;

export interface AngularRunnerDeps {
  /** Compiles a project (default: a worker thread running compile-worker.mjs). */
  readonly compile: (
    files: Record<string, string>,
    timeoutMs: number,
  ) => Promise<CompiledProject | 'timeout'>;
  /** The pinned framework bundle (/runtime/angular-<version>/vendor-<hash>.js). */
  readonly vendorScript: string;
  /** The preview module runner (installModuleRunner) as a classic script. */
  readonly runnerScript: string;
  /** Playwright's chromium (playwright-core) and launch options for this environment. */
  readonly chromium: unknown;
  readonly launchOptions?: Record<string, unknown>;
  /** Loopback port the application is served on. */
  readonly port: number;
  /** The pinned Angular version (for the build log). */
  readonly version: string;
}

/** A worker-thread compile: terminated at the time limit (a pathological project). */
export function workerCompile(workerFile: string) {
  return (files: Record<string, string>, timeoutMs: number) =>
    new Promise<CompiledProject | 'timeout'>((resolve, reject) => {
      const worker = new Worker(workerFile, { workerData: { files } });
      const timer = setTimeout(() => {
        void worker.terminate();
        resolve('timeout');
      }, timeoutMs);
      worker.once('message', (result: CompiledProject) => {
        clearTimeout(timer);
        void worker.terminate();
        resolve(result);
      });
      worker.once('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
}

/** Compiler errors in the Angular CLI's format, which the worker parses (parseDiagnostics). */
export function formatDiagnostics(diagnostics: readonly CompileDiagnostic[]): string[] {
  const lines: string[] = [];
  for (const d of diagnostics) {
    if (d.severity !== 'error') continue;
    lines.push(
      `✘ [ERROR] ${d.code}: ${d.message.split('\n')[0] ?? ''} [plugin angular-compiler]`,
      '',
    );
    if (d.file && d.line !== undefined)
      lines.push(`    /tmp/app/${d.file}:${d.line}:${(d.column ?? 1) - 1}:`, '');
  }
  return lines;
}

function serve(app: { script: string; styles: string }, deps: AngularRunnerDeps): Promise<Server> {
  const page =
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><base href="/">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"><title>app</title>' +
    `<style>${app.styles.replace(/<\/style/gi, '<\\/style')}</style>` +
    '<script src="/__pracstack/vendor.js"></script><script src="/__pracstack/runner.js"></script>' +
    '</head><body><app-root></app-root><script src="/__pracstack/app.js"></script></body></html>';
  const scripts: Record<string, string> = {
    '/__pracstack/vendor.js': deps.vendorScript,
    '/__pracstack/runner.js': deps.runnerScript,
    '/__pracstack/app.js': app.script,
  };
  const server = createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return void res.writeHead(405).end();
    const path = new URL(req.url ?? '/', 'http://127.0.0.1').pathname;
    const script = scripts[path];
    if (script !== undefined) {
      res.writeHead(200, {
        'content-type': 'text/javascript; charset=utf-8',
        'cache-control': 'no-store',
      });
      return void res.end(req.method === 'HEAD' ? undefined : script);
    }
    // Client-side routes get the page; other files do not exist.
    if (/\.[a-z0-9]+$/i.test(path)) return void res.writeHead(404).end();
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : page);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(deps.port, '127.0.0.1', () => resolve(server));
  });
}

export async function runAngularBatch(
  event: WebBatchEvent,
  deps: AngularRunnerDeps,
  applicationScript: (app: { modules: Record<string, string>; entry: string }) => string,
): Promise<WebBatchResponse> {
  const started = Date.now();
  const timings: Record<string, number> = {};
  const lap = (name: string) => (timings[name] = Date.now() - started);
  const finish = (kind: WebBatchKind, extra: Partial<WebBatchBody> = {}): WebBatchResponse => {
    lap('total');
    const body: WebBatchBody = {
      runId: event.runId,
      kind,
      buildLogs: [],
      logs: [],
      ...extra,
      timings: { ...timings },
    };
    if (JSON.stringify(body).length > WEB_BATCH_LIMITS.maxResponseBytes) {
      return signBatch(event.key, {
        runId: event.runId,
        kind: 'resource-limit',
        message: 'The results were too large to return.',
        buildLogs: [],
        logs: [],
        timings,
      });
    }
    return signBatch(event.key, body);
  };
  const files = untarProject(Buffer.from(event.tar, 'base64'));
  if (!files || !files['angular.json'] || !files['src/main.ts']) {
    return finish('project-invalid', { message: 'The project is invalid.' });
  }
  const compiled = await deps.compile(files, ANGULAR_LIMITS.compileTimeoutMs);
  lap('compiled');
  if (compiled === 'timeout') {
    return finish('time-limit', {
      message: `The build took longer than ${ANGULAR_LIMITS.compileTimeoutMs / 1000} seconds.`,
    });
  }
  const buildLogs = [
    ...compiled.diagnostics
      .filter((d) => d.severity === 'warning')
      .map((d) => `▲ [WARNING] ${d.code}: ${d.message.split('\n')[0] ?? ''}`),
    ...formatDiagnostics(compiled.diagnostics),
  ];
  if (!compiled.ok) return finish('build-failed', { buildLogs, logs: buildLogs });
  const script = applicationScript({ modules: { ...compiled.modules }, entry: compiled.entry });
  const server = await serve({ script, styles: compiled.styles }, deps);
  lap('ready');
  try {
    const scenarios = event.ui?.scenarios ?? [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const probe = await Promise.race([
      runUiScenarios(
        deps.chromium,
        { port: deps.port, scenarios, preview: false },
        deps.launchOptions,
      ).catch(() => 'unavailable' as const),
      new Promise<'timeout'>((resolve) => {
        timer = setTimeout(() => resolve('timeout'), ANGULAR_LIMITS.testsTimeoutMs);
      }),
    ]);
    clearTimeout(timer);
    lap('tested');
    // The browser did not start or crashed: never the learner's fault.
    if (probe === 'unavailable') {
      return finish('unavailable', { message: 'The browser for the tests could not start.' });
    }
    if (probe === 'timeout')
      return finish('time-limit', {
        message: 'The tests took longer than their time limit.',
        buildLogs,
      });
    return finish('completed', {
      buildLogs,
      logs: [`Compiled with Angular ${deps.version} in ${timings['compiled']} ms.`],
      ui: probe.results,
      console: probe.console,
    });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}
