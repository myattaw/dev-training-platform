import { InjectionToken } from '@angular/core';
import type { Mermaid } from 'mermaid';

/** The part of Mermaid's API the app uses (small, so tests can fake it). */
export type MermaidApi = Pick<Mermaid, 'initialize' | 'render'>;

let mermaidPromise: Promise<MermaidApi> | undefined;

/**
 * Lazily loads Mermaid (well over 1 MB) the first time a diagram is shown.
 * The dynamic `import()` makes esbuild put it in its own chunks, so pages
 * without diagrams never download it. Later calls reuse the same promise; a
 * failed load is not cached, so a retry can succeed.
 */
export function loadMermaid(): Promise<MermaidApi> {
  mermaidPromise ??= import('mermaid')
    .then((m) => m.default)
    .catch((err: unknown) => {
      mermaidPromise = undefined;
      throw err;
    });
  return mermaidPromise;
}

/** How a diagram gets Mermaid; tests provide a fake instead of the real import. */
export const MERMAID_LOADER = new InjectionToken<() => Promise<MermaidApi>>('MERMAID_LOADER', {
  providedIn: 'root',
  factory: () => loadMermaid,
});
