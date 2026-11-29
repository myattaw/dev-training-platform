import type { MockApiSpec, UiScenario, UiScenarioResult } from '@pracstack/content-model';

/**
 * Messages between the workspace (parent, PracStack's origin) and the preview
 * frame (sandboxed: an opaque origin, so `event.origin` is "null" there).
 * Both sides check the sender's window and origin, the message shape and
 * sizes, and (frame → parent) the session id the parent chose for this load.
 */

/** Parent → frame: start this application (once per frame). */
export interface PreviewLoadMessage {
  readonly type: 'pracstack-preview-load';
  readonly session: string;
  /**
   * `module`: one ES module (a server build). `classic`: the application
   * script of a browser build (packages/frontend-runtime/src/preview/modules.ts),
   * run after the framework bundle at `vendor`.
   */
  readonly format: 'module' | 'classic';
  readonly script: string;
  readonly styles: string;
  /** Browser builds: the pinned framework bundle (PracStack's own /runtime/ file). */
  readonly vendor?: string;
  readonly api: MockApiSpec;
  /** First route, e.g. `/`. */
  readonly path: string;
  /**
   * A visible test to run once the application has started (a test frame):
   * actions and observations only; the parent grades the result.
   */
  readonly test?: UiScenario;
}

/** Parent → frame: open a URL (the preview's address bar). */
export interface PreviewNavigateMessage {
  readonly type: 'pracstack-preview-navigate';
  readonly session: string;
  readonly url: string;
}

export type ParentMessage = PreviewLoadMessage | PreviewNavigateMessage;

/** Frame → parent. */
export type FrameMessage =
  | { readonly type: 'pracstack-preview-ready' }
  | {
      readonly type: 'pracstack-preview-console';
      readonly session: string;
      readonly level: 'log' | 'info' | 'warn' | 'error';
      readonly text: string;
    }
  | { readonly type: 'pracstack-preview-error'; readonly session: string; readonly text: string }
  | { readonly type: 'pracstack-preview-location'; readonly session: string; readonly url: string }
  | { readonly type: 'pracstack-preview-started'; readonly session: string }
  | {
      readonly type: 'pracstack-preview-test-result';
      readonly session: string;
      readonly result: UiScenarioResult;
    }
  | { readonly type: 'pracstack-preview-heartbeat'; readonly session: string };

export const PREVIEW_LIMITS = {
  maxScriptBytes: 4_000_000,
  maxStylesBytes: 1_000_000,
  maxTextChars: 2_000,
  maxUrlChars: 500,
  /** Console lines a frame may send per second (the rest are dropped and counted). */
  maxConsolePerSecond: 50,
  /** A test scenario (steps with actions and observations), serialized. */
  maxScenarioChars: 200_000,
  /** Values observed in one test, serialized. */
  maxResultChars: 500_000,
} as const;

const SESSION = /^[A-Za-z0-9-]{8,64}$/;
/** The framework bundles the build script writes (content-hashed, PracStack's origin). */
export const VENDOR_PATH = /^\/runtime\/[a-z]+-\d+\.\d+\.\d+\/vendor-[A-Za-z0-9_-]{8}\.js$/;
const isString = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;

/** Parses a message from the parent (in the frame). */
export function parseParentMessage(data: unknown): ParentMessage | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const d = data as Record<string, unknown>;
  if (!isString(d['session'], 64) || !SESSION.test(d['session'])) return undefined;
  if (d['type'] === 'pracstack-preview-load') {
    const api = d['api'] as MockApiSpec | undefined;
    const format = d['format'] ?? 'module';
    const vendor = d['vendor'];
    const test = d['test'] as UiScenario | undefined;
    if (
      (format !== 'module' && format !== 'classic') ||
      (vendor !== undefined && (typeof vendor !== 'string' || !VENDOR_PATH.test(vendor))) ||
      (test !== undefined && !validScenario(test)) ||
      !isString(d['script'], PREVIEW_LIMITS.maxScriptBytes) ||
      !isString(d['styles'], PREVIEW_LIMITS.maxStylesBytes) ||
      !isString(d['path'], PREVIEW_LIMITS.maxUrlChars) ||
      !d['path'].startsWith('/') ||
      !api ||
      typeof api !== 'object' ||
      typeof api.basePath !== 'string' ||
      !Array.isArray(api.collections)
    ) {
      return undefined;
    }
    return {
      type: 'pracstack-preview-load',
      session: d['session'],
      format,
      script: d['script'],
      styles: d['styles'],
      ...(typeof vendor === 'string' ? { vendor } : {}),
      api,
      path: d['path'],
      ...(test ? { test } : {}),
    };
  }
  if (d['type'] === 'pracstack-preview-navigate') {
    if (!isString(d['url'], PREVIEW_LIMITS.maxUrlChars) || !d['url'].startsWith('/'))
      return undefined;
    return { type: 'pracstack-preview-navigate', session: d['session'], url: d['url'] };
  }
  return undefined;
}

/** Parses a message from the frame (in the parent); `session` must be the parent's. */
export function parseFrameMessage(data: unknown, session: string): FrameMessage | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const d = data as Record<string, unknown>;
  if (d['type'] === 'pracstack-preview-ready') return { type: 'pracstack-preview-ready' };
  if (d['session'] !== session) return undefined;
  const text = (v: unknown) =>
    typeof v === 'string' ? v.slice(0, PREVIEW_LIMITS.maxTextChars) : '';
  switch (d['type']) {
    case 'pracstack-preview-console': {
      const level = d['level'];
      if (level !== 'log' && level !== 'info' && level !== 'warn' && level !== 'error')
        return undefined;
      return { type: 'pracstack-preview-console', session, level, text: text(d['text']) };
    }
    case 'pracstack-preview-error':
      return { type: 'pracstack-preview-error', session, text: text(d['text']) };
    case 'pracstack-preview-location': {
      const url = typeof d['url'] === 'string' ? d['url'].slice(0, PREVIEW_LIMITS.maxUrlChars) : '';
      return url.startsWith('/') ? { type: 'pracstack-preview-location', session, url } : undefined;
    }
    case 'pracstack-preview-started':
      return { type: 'pracstack-preview-started', session };
    case 'pracstack-preview-heartbeat':
      return { type: 'pracstack-preview-heartbeat', session };
    case 'pracstack-preview-test-result': {
      const result = parseScenarioResult(d['result']);
      return result ? { type: 'pracstack-preview-test-result', session, result } : undefined;
    }
    default:
      return undefined;
  }
}

function validScenario(test: UiScenario): boolean {
  if (!test || typeof test !== 'object' || !Array.isArray(test.steps)) return false;
  if (typeof test.path !== 'string' || !test.path.startsWith('/')) return false;
  try {
    return JSON.stringify(test).length <= PREVIEW_LIMITS.maxScenarioChars;
  } catch {
    return false;
  }
}

/**
 * A test result from a frame: untrusted (the learner's code runs there), so
 * only its shape is kept: lists of observed values (plain JSON, bounded), an
 * optional failed step and page errors as strings.
 */
export function parseScenarioResult(data: unknown): UiScenarioResult | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const d = data as Record<string, unknown>;
  let json: string;
  try {
    json = JSON.stringify(d['observations'] ?? null);
  } catch {
    return undefined;
  }
  if (json.length > PREVIEW_LIMITS.maxResultChars) return undefined;
  const observations = JSON.parse(json) as unknown;
  if (!Array.isArray(observations) || !observations.every(Array.isArray)) return undefined;
  const errors = Array.isArray(d['pageErrors'])
    ? d['pageErrors']
        .filter((e): e is string => typeof e === 'string')
        .slice(0, 50)
        .map((e) => e.slice(0, 500))
    : [];
  const f = d['failedStep'] as Record<string, unknown> | undefined;
  const failedStep =
    f && typeof f === 'object' && Number.isInteger(f['index']) && typeof f['message'] === 'string'
      ? { index: f['index'] as number, message: f['message'].slice(0, 300) }
      : undefined;
  return { observations, pageErrors: errors, ...(failedStep ? { failedStep } : {}) };
}
