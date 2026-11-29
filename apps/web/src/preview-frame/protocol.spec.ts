import { describe, expect, it } from 'vitest';
import {
  parseFrameMessage,
  parseParentMessage,
  parseScenarioResult,
  PREVIEW_LIMITS,
  VENDOR_PATH,
} from './protocol';

/*
 * The preview frame's messages are the only channel between the workspace and
 * the learner's application: both sides accept only well-formed, bounded
 * messages, and the workspace only messages from this load's session.
 */
const api = { basePath: '/api', collections: [] };
const load = (extra: Record<string, unknown> = {}) => ({
  type: 'pracstack-preview-load',
  session: 'session-0123456789',
  format: 'classic',
  script: 'x',
  styles: '',
  vendor: '/runtime/angular-22.3.0/vendor-aehh_Rc0.js',
  api,
  path: '/',
  ...extra,
});

describe('parent → frame', () => {
  it('accepts a browser build with PracStack’s own framework bundle', () => {
    expect(parseParentMessage(load())).toMatchObject({ format: 'classic', vendor: load().vendor });
    expect(parseParentMessage(load({ format: undefined, vendor: undefined }))).toMatchObject({
      format: 'module',
    });
  });

  it('refuses a framework bundle from anywhere but /runtime/', () => {
    for (const vendor of [
      'https://evil.example/vendor-aehh_Rc0.js',
      '//evil.example/runtime/angular-22.3.0/vendor-aehh_Rc0.js',
      '/runtime/../api/me/vendor-aehh_Rc0.js',
      '/runtime/angular-22.3.0/vendor-aehh_Rc0.js?x=1',
      'javascript:alert(1)',
      '/runtime/angular-22.3.0/compiler-ha17RIbl.js',
    ]) {
      expect(VENDOR_PATH.test(vendor), vendor).toBe(false);
      expect(parseParentMessage(load({ vendor })), vendor).toBeUndefined();
    }
  });

  it('refuses unknown formats, bad sessions, oversized scripts and malformed tests', () => {
    expect(parseParentMessage(load({ format: 'eval' }))).toBeUndefined();
    expect(parseParentMessage(load({ session: 'short' }))).toBeUndefined();
    expect(
      parseParentMessage(load({ script: 'x'.repeat(PREVIEW_LIMITS.maxScriptBytes + 1) })),
    ).toBeUndefined();
    expect(parseParentMessage(load({ test: { path: 'x', steps: [] } }))).toBeUndefined();
    expect(parseParentMessage(load({ test: { path: '/', steps: 'all' } }))).toBeUndefined();
  });
});

describe('frame → parent', () => {
  const session = 'session-0123456789';

  it('ignores messages of another session (a stale or foreign frame)', () => {
    expect(
      parseFrameMessage(
        { type: 'pracstack-preview-console', session: 'other-session-x', level: 'log', text: 'x' },
        session,
      ),
    ).toBeUndefined();
  });

  it('keeps only the shape of a test result: a forged result cannot inject anything else', () => {
    const forged = {
      observations: [[{ toJSON: undefined, nested: ['a'] }, 'text']],
      failedStep: { index: 1.5, message: 'x' },
      pageErrors: ['e', 42, { x: 1 }],
      passed: true,
      verdict: 'accepted',
      xp: 1000,
    };
    const parsed = parseScenarioResult(forged);
    expect(parsed).toEqual({
      observations: [[{ nested: ['a'] }, 'text']],
      pageErrors: ['e'],
    });
    expect(parseScenarioResult({ observations: 'all passed' })).toBeUndefined();
    expect(
      parseScenarioResult({ observations: [['x'.repeat(PREVIEW_LIMITS.maxResultChars)]] }),
    ).toBeUndefined();
    const message = parseFrameMessage(
      { type: 'pracstack-preview-test-result', session, result: forged },
      session,
    );
    expect(message).toMatchObject({ type: 'pracstack-preview-test-result' });
  });
});
