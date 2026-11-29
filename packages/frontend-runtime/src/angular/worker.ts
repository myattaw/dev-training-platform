/// <reference lib="webworker" />
/**
 * The Angular compiler Web Worker (bundled by scripts/build.mjs into
 * /runtime/angular-<version>/compiler-<hash>.js). Downloads the compiler
 * environment once (TypeScript libs, framework declarations), then compiles
 * the learner's project on request with the real Angular compiler, off the
 * workspace's main thread. One project at a time; the workspace terminates the
 * worker to cancel a build or when the learner leaves.
 */
import { type AngularCompilerEnvironment, AngularProjectCompiler } from './compiler';
import type { CompilerRequest, CompilerResponse } from './protocol';

declare const self: DedicatedWorkerGlobalScope;

const MAX_PROJECT_BYTES = 2_000_000;
let compiler: AngularProjectCompiler | undefined;
let loading: Promise<void> | undefined;

function post(message: CompilerResponse): void {
  self.postMessage(message);
}

async function download(url: string): Promise<{ text: string; bytes: number }> {
  const res = await fetch(url, { credentials: 'same-origin' });
  if (!res.ok || !res.body)
    throw new Error(`The compiler environment could not be loaded (HTTP ${res.status}).`);
  const total = Number(res.headers.get('content-length') ?? 0) || undefined;
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  let last = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    if (loaded - last > 256_000) {
      last = loaded;
      post({
        type: 'progress',
        stage: 'loading-dependencies',
        loaded,
        ...(total ? { total } : {}),
      });
    }
  }
  const all = new Uint8Array(loaded);
  let offset = 0;
  for (const c of chunks) {
    all.set(c, offset);
    offset += c.byteLength;
  }
  return { text: new TextDecoder().decode(all), bytes: loaded };
}

async function init(environmentUrl: string): Promise<void> {
  // Same-origin, versioned runtime files only.
  const url = new URL(environmentUrl, self.location.href);
  if (url.origin !== self.location.origin || !url.pathname.startsWith('/runtime/')) {
    throw new Error('Invalid compiler environment URL.');
  }
  const started = performance.now();
  post({ type: 'progress', stage: 'loading-dependencies', loaded: 0 });
  const { text, bytes } = await download(url.href);
  post({ type: 'progress', stage: 'preparing' });
  const environment = JSON.parse(text) as AngularCompilerEnvironment;
  compiler = new AngularProjectCompiler(environment);
  post({
    type: 'ready',
    version: environment.version,
    loadMs: Math.round(performance.now() - started),
    bytes,
  });
}

function validFiles(files: unknown): files is Record<string, string> {
  if (!files || typeof files !== 'object') return false;
  let bytes = 0;
  for (const [path, content] of Object.entries(files as Record<string, unknown>)) {
    if (typeof content !== 'string' || path.length > 300) return false;
    bytes += content.length;
  }
  return bytes <= MAX_PROJECT_BYTES;
}

self.onmessage = (event: MessageEvent<CompilerRequest>) => {
  const request = event.data;
  if (request?.type === 'init') {
    loading ??= init(request.environmentUrl).catch((err: unknown) => {
      loading = undefined;
      post({ type: 'failed', message: err instanceof Error ? err.message : String(err) });
    });
    return;
  }
  if (request?.type === 'compile') {
    const { revision } = request;
    void (async () => {
      try {
        await loading;
        if (!compiler) throw new Error('The compiler is not ready.');
        if (!validFiles(request.files)) throw new Error('The project is too large to build.');
        post({ type: 'progress', stage: 'compiling' });
        const started = performance.now();
        const result = compiler.compile(request.files);
        post({
          type: 'compiled',
          revision,
          ok: result.ok,
          diagnostics: result.diagnostics,
          modules: result.modules,
          entry: result.entry,
          styles: result.styles,
          durationMs: Math.round(performance.now() - started),
        });
      } catch (err) {
        post({
          type: 'failed',
          revision,
          message:
            `The build stopped unexpectedly: ${err instanceof Error ? err.message : String(err)}`.slice(
              0,
              500,
            ),
        });
      }
    })();
  }
};
