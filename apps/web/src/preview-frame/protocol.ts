import type { MockApiSpec } from '@pracstack/content-model';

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
  readonly script: string;
  readonly styles: string;
  readonly api: MockApiSpec;
  /** First route, e.g. `/`. */
  readonly path: string;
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
  | { readonly type: 'pracstack-preview-heartbeat'; readonly session: string };

export const PREVIEW_LIMITS = {
  maxScriptBytes: 4_000_000,
  maxStylesBytes: 1_000_000,
  maxTextChars: 2_000,
  maxUrlChars: 500,
  /** Console lines a frame may send per second (the rest are dropped and counted). */
  maxConsolePerSecond: 50,
} as const;

const SESSION = /^[A-Za-z0-9-]{8,64}$/;
const isString = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;

/** Parses a message from the parent (in the frame). */
export function parseParentMessage(data: unknown): ParentMessage | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const d = data as Record<string, unknown>;
  if (!isString(d['session'], 64) || !SESSION.test(d['session'])) return undefined;
  if (d['type'] === 'pracstack-preview-load') {
    const api = d['api'] as MockApiSpec | undefined;
    if (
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
      script: d['script'],
      styles: d['styles'],
      api,
      path: d['path'],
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
    default:
      return undefined;
  }
}
