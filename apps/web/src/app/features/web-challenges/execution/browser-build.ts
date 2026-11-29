import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import type { WebDiagnostic, WebPreviewBundle } from '@pracstack/api-contracts';
import {
  applicationScript,
  type CompilerRequest,
  type CompilerResponse,
} from '@pracstack/frontend-runtime';

/**
 * Builds frontend projects in the learner's browser: the real Angular
 * compiler in a Web Worker (packages/frontend-runtime), downloaded once from
 * PracStack's own /runtime/ files (content-hashed, cached by the browser), so
 * repeated builds use no server compute and count in no quota.
 *
 * The worker compiles the learner's source as data; it never runs it (only
 * the sandboxed preview frame does). One per workspace (provided by the
 * workspace component): leaving the workspace terminates the worker.
 *
 * Every build has a revision; a result for an older revision than the latest
 * request is ignored, so a slow build never replaces a newer one.
 */

export type BrowserBuildStage =
  'idle' | 'unsupported' | 'loading' | 'preparing' | 'ready' | 'compiling' | 'failed';

export interface RuntimeManifest {
  readonly angular: {
    readonly version: string;
    readonly typescript: string;
    readonly compiler: string;
    readonly environment: string;
    readonly vendor: string;
  };
}

export interface BrowserBuildResult {
  readonly revision: number;
  readonly ok: boolean;
  /** Errors, with file and line (template errors point into the .html file). */
  readonly diagnostics: readonly WebDiagnostic[];
  /** Compiler warnings, as lines for the build output. */
  readonly warnings: readonly string[];
  /** The built application for the preview frame (when ok). */
  readonly bundle?: WebPreviewBundle;
  readonly durationMs: number;
}

/** What this browser lacks for in-browser builds, or undefined when it has everything. */
export function browserBuildUnsupported(): string | undefined {
  if (typeof Worker !== 'function') return 'This browser cannot run Web Workers.';
  if (typeof Blob !== 'function' || typeof URL.createObjectURL !== 'function')
    return 'This browser cannot create the preview script.';
  if (typeof HTMLIFrameElement === 'undefined' || !('sandbox' in HTMLIFrameElement.prototype))
    return 'This browser does not support sandboxed frames.';
  if (typeof TextDecoder !== 'function' || typeof ReadableStream !== 'function')
    return 'This browser is missing features the compiler needs.';
  return undefined;
}

let manifest: Promise<RuntimeManifest> | undefined;

/** The current runtime files (revalidated; the files it names are cached for good). */
export function loadRuntimeManifest(): Promise<RuntimeManifest> {
  manifest ??= fetch('/runtime/manifest.json', { cache: 'no-cache' }).then(async (res) => {
    if (!res.ok) throw new Error(`The browser runtime is not available (HTTP ${res.status}).`);
    return (await res.json()) as RuntimeManifest;
  });
  manifest.catch(() => (manifest = undefined));
  return manifest;
}

@Injectable()
export class BrowserBuildService {
  readonly stage = signal<BrowserBuildStage>('idle');
  /** Download progress of the first initialization (bytes). */
  readonly progress = signal<{ readonly loaded: number; readonly total?: number } | undefined>(
    undefined,
  );
  readonly error = signal<string | undefined>(undefined);
  /** The Angular version the compiler builds with (from the runtime manifest). */
  readonly version = signal<string | undefined>(undefined);
  /** Measured: environment download and preparation, and the last build. */
  readonly metrics = signal<{
    readonly loadMs?: number;
    readonly bytes?: number;
    readonly lastBuildMs?: number;
    readonly builds: number;
  }>({ builds: 0 });

  private worker: Worker | undefined;
  private ready: Promise<RuntimeManifest> | undefined;
  private revision = 0;
  private pending = new Map<
    number,
    { resolve: (r: BrowserBuildResult) => void; reject: (e: Error) => void }
  >();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.dispose());
  }

  /** Starts downloading the compiler (idempotent): call when a frontend workspace opens. */
  prepare(): Promise<RuntimeManifest> {
    const unsupported = browserBuildUnsupported();
    if (unsupported) {
      this.stage.set('unsupported');
      this.error.set(unsupported);
      return Promise.reject(new Error(unsupported));
    }
    this.ready ??= this.start().catch((err: unknown) => {
      this.ready = undefined;
      this.terminate();
      this.stage.set('failed');
      this.error.set(err instanceof Error ? err.message : String(err));
      throw err;
    });
    return this.ready;
  }

  /** Builds the whole project (path → content). Older results never replace newer ones. */
  async build(files: Readonly<Record<string, string>>): Promise<BrowserBuildResult> {
    const runtime = await this.prepare();
    const revision = ++this.revision;
    const worker = this.worker;
    if (!worker) throw new Error('The compiler is not running.');
    this.stage.set('compiling');
    const request: CompilerRequest = { type: 'compile', revision, files };
    const result = await new Promise<BrowserBuildResult>((resolve, reject) => {
      this.pending.set(revision, { resolve, reject });
      worker.postMessage(request);
    });
    if (revision === this.revision) this.stage.set('ready');
    return result.bundle
      ? { ...result, bundle: { ...result.bundle, vendor: runtime.angular.vendor } }
      : result;
  }

  /** Whether `revision` is the newest build requested. */
  isLatest(revision: number): boolean {
    return revision === this.revision;
  }

  /** Stops a build in progress (the worker is restarted for the next one). */
  cancel(): void {
    if (this.stage() !== 'compiling') return;
    this.terminate();
    this.stage.set('idle');
  }

  dispose(): void {
    this.terminate();
  }

  private terminate(): void {
    this.worker?.terminate();
    this.worker = undefined;
    this.ready = undefined;
    for (const p of this.pending.values()) p.reject(new Error('The build was cancelled.'));
    this.pending.clear();
  }

  private async start(): Promise<RuntimeManifest> {
    this.error.set(undefined);
    this.stage.set('loading');
    const runtime = await loadRuntimeManifest();
    this.version.set(runtime.angular.version);
    const worker = new Worker(runtime.angular.compiler, { name: 'angular-compiler' });
    this.worker = worker;
    await new Promise<void>((resolve, reject) => {
      worker.onerror = (e) => {
        e.preventDefault();
        reject(new Error('The compiler could not be started.'));
      };
      worker.onmessage = (event: MessageEvent<CompilerResponse>) => {
        const m = event.data;
        switch (m.type) {
          case 'progress':
            if (m.stage === 'loading-dependencies') {
              this.stage.set('loading');
              this.progress.set({ loaded: m.loaded ?? 0, ...(m.total ? { total: m.total } : {}) });
            } else if (m.stage === 'preparing') this.stage.set('preparing');
            break;
          case 'ready':
            this.metrics.update((x) => ({ ...x, loadMs: m.loadMs, bytes: m.bytes }));
            this.stage.set('ready');
            resolve();
            break;
          case 'failed':
            if (m.revision === undefined) reject(new Error(m.message));
            else this.settle(m.revision, undefined, m.message);
            break;
          case 'compiled':
            this.metrics.update((x) => ({
              ...x,
              lastBuildMs: m.durationMs,
              builds: x.builds + 1,
            }));
            this.settle(m.revision, m);
            break;
        }
      };
      const init: CompilerRequest = { type: 'init', environmentUrl: runtime.angular.environment };
      worker.postMessage(init);
    });
    // After start-up, a crash of the worker fails the builds waiting for it.
    worker.onerror = (e) => {
      e.preventDefault();
      this.terminate();
      this.stage.set('failed');
      this.error.set('The compiler stopped unexpectedly. Build again to restart it.');
    };
    return runtime;
  }

  private settle(
    revision: number,
    m: Extract<CompilerResponse, { type: 'compiled' }> | undefined,
    failure?: string,
  ): void {
    const waiting = this.pending.get(revision);
    if (!waiting) return;
    this.pending.delete(revision);
    if (!m) {
      waiting.reject(new Error(failure ?? 'The build failed.'));
      return;
    }
    waiting.resolve({
      revision,
      ok: m.ok,
      diagnostics: m.diagnostics
        .filter((d) => d.severity === 'error')
        .map((d) => ({
          ...(d.file ? { file: d.file } : {}),
          ...(d.line !== undefined ? { line: d.line } : {}),
          ...(d.column !== undefined ? { column: d.column } : {}),
          message: `${d.code}: ${d.message}`,
        })),
      warnings: m.diagnostics
        .filter((d) => d.severity === 'warning')
        .map((d) => `Warning ${d.code}: ${d.file ?? ''}${d.line ? `:${d.line}` : ''} ${d.message}`),
      ...(m.ok
        ? {
            bundle: {
              format: 'classic' as const,
              script: applicationScript({ modules: m.modules, entry: m.entry }),
              styles: m.styles,
            },
          }
        : {}),
      durationMs: m.durationMs,
    });
  }
}
