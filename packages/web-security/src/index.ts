/**
 * HTTP security headers for the web app, defined once and used by both the
 * CloudFront response-headers policies (infra) and the local server that the
 * end-to-end tests run against, so the tests exercise the production policy.
 */

export interface WebSecurityOptions {
  /**
   * Extra origins the app may call with fetch(), e.g. the Cognito domain for
   * the OAuth token exchange (`https://<prefix>.auth.<region>.amazoncognito.com`).
   */
  readonly connectOrigins?: readonly string[];
  /** HTTPS deployments only: HSTS and upgrading insecure requests. */
  readonly https?: boolean;
}

/**
 * Worker scripts are emitted as `worker-<hash>.js` and get their own policy:
 * the in-browser test runner evaluates learner code with `new Function`, which
 * needs 'unsafe-eval', and is denied all network access.
 * Matches CloudFront path patterns and is tested against built file names.
 */
export const WORKER_PATH_PATTERN = '/worker-*.js';
/** Content hashes are base64url-like since Angular 22 (letters, digits, '-', '_'). */
export const isWorkerPath = (path: string): boolean => /^\/worker-[A-Za-z0-9_-]+\.js$/.test(path);

/**
 * The workspace preview frame of frontend challenges (`/preview/frame.html` and
 * its script) gets its own policy: it runs the learner's built application.
 * `sandbox` gives the document an opaque origin even if it is opened outside
 * the iframe, so it can never read PracStack's storage, cookies or tokens; it
 * may run scripts (its own, and the learner's bundle from a blob: URL) but has
 * no network access, no forms target, no popups and no navigation of the
 * page; only PracStack itself may frame it.
 */
export const PREVIEW_PATH_PATTERN = '/preview/*';
export const isPreviewPath = (path: string): boolean =>
  /^\/preview\/[A-Za-z0-9_-]+(?:\.[A-Za-z0-9]+)?$/.test(path);

const join = (directives: Readonly<Record<string, readonly string[]>>): string =>
  Object.entries(directives)
    .map(([name, values]) => [name, ...values].join(' '))
    .join('; ');

/** Policy for the app's pages. No inline or evaluated script. */
export function appContentSecurityPolicy(options: WebSecurityOptions = {}): string {
  return join({
    'default-src': ["'self'"],
    'script-src': ["'self'"],
    // Angular component styles and Monaco set inline styles.
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:'],
    'font-src': ["'self'", 'data:'],
    'connect-src': ["'self'", ...(options.connectOrigins ?? [])],
    'worker-src': ["'self'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
    ...(options.https ? { 'upgrade-insecure-requests': [] } : {}),
  });
}

/** Policy for worker scripts (see WORKER_PATH_PATTERN). */
export function workerContentSecurityPolicy(): string {
  return join({
    'default-src': ["'none'"],
    // Module workers import their own chunks; the test runner needs eval.
    'script-src': ["'self'", "'unsafe-eval'"],
    'connect-src': ["'none'"],
  });
}

/** Policy for the preview frame (see PREVIEW_PATH_PATTERN). */
export function previewContentSecurityPolicy(): string {
  return join({
    sandbox: ['allow-scripts', 'allow-forms'],
    'default-src': ["'none'"],
    'script-src': ["'self'", 'blob:'],
    'style-src': ["'unsafe-inline'"],
    'img-src': ['data:', 'blob:'],
    'font-src': ['data:'],
    'connect-src': ["'none'"],
    'form-action': ["'none'"],
    'base-uri': ["'none'"],
    'frame-src': ["'none'"],
    'worker-src': ["'none'"],
    'object-src': ["'none'"],
    'frame-ancestors': ["'self'"],
  });
}

/** Headers other than CSP, identical for every response. */
export function commonSecurityHeaders(options: WebSecurityOptions = {}): Record<string, string> {
  return {
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'cross-origin-opener-policy': 'same-origin',
    ...(options.https
      ? { 'strict-transport-security': 'max-age=63072000; includeSubDomains' }
      : {}),
  };
}

/** All headers for a static file at `path` (as the local server sends them). */
export function securityHeadersFor(
  path: string,
  options: WebSecurityOptions = {},
): Record<string, string> {
  if (isPreviewPath(path)) {
    return {
      ...commonSecurityHeaders(options),
      // Framed by PracStack's own pages only (frame-ancestors 'self'), never DENY.
      'x-frame-options': 'SAMEORIGIN',
      'cross-origin-opener-policy': 'same-origin',
      'content-security-policy': previewContentSecurityPolicy(),
    };
  }
  return {
    ...commonSecurityHeaders(options),
    'content-security-policy': isWorkerPath(path)
      ? workerContentSecurityPolicy()
      : appContentSecurityPolicy(options),
  };
}
