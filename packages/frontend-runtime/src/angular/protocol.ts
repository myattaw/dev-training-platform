import type { CompileDiagnostic } from './compiler';

/**
 * Messages between the workspace and the Angular compiler worker
 * (worker.ts). The worker is PracStack's own trusted code compiling the
 * learner's source as data: it never runs the learner's code (that happens
 * only in the sandboxed preview frame).
 */

/** Workspace → worker. */
export type CompilerRequest =
  | {
      readonly type: 'init';
      /** Same-origin URL of the compiler environment (libs and declarations). */
      readonly environmentUrl: string;
    }
  | {
      readonly type: 'compile';
      /** Increases with every request; results carry it back (stale results are ignored). */
      readonly revision: number;
      /** The whole project, path → content. */
      readonly files: Readonly<Record<string, string>>;
    };

export type CompilerStage = 'loading-dependencies' | 'preparing' | 'compiling';

/** Worker → workspace. */
export type CompilerResponse =
  | {
      readonly type: 'progress';
      readonly stage: CompilerStage;
      /** Downloaded bytes so far (loading-dependencies). */
      readonly loaded?: number;
      readonly total?: number;
    }
  | {
      readonly type: 'ready';
      readonly version: string;
      readonly loadMs: number;
      /** Bytes of the environment download (0 when it came from the browser cache). */
      readonly bytes: number;
    }
  | {
      readonly type: 'compiled';
      readonly revision: number;
      readonly ok: boolean;
      readonly diagnostics: readonly CompileDiagnostic[];
      readonly modules: Readonly<Record<string, string>>;
      readonly entry: string;
      readonly styles: string;
      readonly durationMs: number;
    }
  | { readonly type: 'failed'; readonly revision?: number; readonly message: string };
