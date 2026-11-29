import type { WebChallengeSource, WebImplementationGuide, WebTest } from '@pracstack/content-model';
import { angularImplementation } from '../angular';
import { challengeDir, readMutants, type Mutant } from '../helpers';
import { topics } from '../references/angular';
import { button, click, items, role, see, step, testId, uiTest, wait, waitForApi } from '../ui';

/**
 * HTTP Interceptor (Angular, medium): functional interceptors registered with
 * withInterceptors: an auth header (not on public endpoints), global 401
 * handling, and a loading indicator driven by finalize. Request headers are
 * observed through the mock API's request records.
 */
const dir = challengeDir(import.meta.url);

const WORK_ORDERS = [
  {
    id: 1042,
    number: 'WO-1042',
    title: 'Replace HVAC filter',
    site: 'Riverside Clinic',
    status: 'Open',
  },
  {
    id: 1043,
    number: 'WO-1043',
    title: 'Inspect loading dock door',
    site: 'North Depot',
    status: 'In progress',
  },
  {
    id: 1047,
    number: 'WO-1047',
    title: 'Repair walk-in freezer seal',
    site: 'Harbor Market',
    status: 'Open',
  },
];

const ANNOUNCEMENTS = [
  { id: 1, text: 'Planned maintenance on Saturday, 6:00–8:00 AM UTC.', active: true },
  { id: 2, text: 'New safety checklist for rooftop work.', active: true },
  { id: 3, text: 'Old notice that is no longer shown.', active: false },
];

const ORDERS = items('Work orders');
const LOADING = testId('loading');
const EXPIRED = 'Your session has expired. Please sign in again.';
const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

const health = (extra: { latencyMs?: number } = {}) => ({
  method: 'GET' as const,
  path: '/api/health',
  status: 200,
  body: { status: 'ok' },
  ...extra,
});

const visibleTests: readonly WebTest[] = [
  uiTest('adds-token', 'auth', 'Requests to the API carry “Authorization: Bearer <token>”', [
    step(
      waitForApi(),
      see.count(ORDERS, 3, 'the work orders are listed'),
      see.requests({
        where: { method: 'GET', path: '/api/work-orders', headers: bearer('fs-token-1') },
        times: 1,
      }),
    ),
  ]),
  uiTest(
    'health-is-public',
    'public',
    'The public health check never carries the token (the work orders do)',
    [
      step(
        waitForApi(),
        see.text(testId('api-status'), { equals: 'ok' }),
        see.requests({
          where: { method: 'GET', path: '/api/health', headers: { authorization: null } },
          times: 1,
        }),
        see.requests({
          where: { path: '/api/work-orders', headers: bearer('fs-token-1') },
          times: 1,
        }),
      ),
    ],
  ),
  uiTest(
    'session-expired',
    'session',
    'A 401 response signs the user out and says the session expired',
    [
      step(
        waitForApi(),
        see.text(role('alert'), { equals: EXPIRED }),
        see.visible(button('Sign in')),
        see.hidden(button('Sign out'), 'the user is signed out'),
      ),
    ],
    {
      api: {
        behaviors: [
          {
            method: 'GET',
            path: '/api/work-orders',
            status: 401,
            body: { message: 'The access token has expired.' },
          },
        ],
      },
    },
  ),
  uiTest(
    'loading-indicator',
    'loading',
    'The global “Loading…” indicator shows while a request is in flight',
    [
      step(waitForApi(), see.hidden(LOADING, 'nothing is loading')),
      step(click(button('Refresh'))),
      step(wait(100), see.visible(LOADING, '“Loading…” shows during the request')),
      step(waitForApi(), see.hidden(LOADING, 'it goes away after the response')),
    ],
    {
      api: {
        latencyMs: 50,
        behaviors: [{ method: 'GET', path: '/api/work-orders', latencyMs: 600 }],
      },
    },
  ),
  uiTest(
    'refresh-and-sign-in',
    'auth',
    'After signing in again, requests carry the new token',
    [
      step(waitForApi(), see.visible(button('Sign in'))),
      step(click(button('Sign in'))),
      step(
        waitForApi(),
        see.count(ORDERS, 3),
        see.requests({
          where: { method: 'GET', path: '/api/work-orders', headers: bearer('fs-token-2') },
          times: 1,
        }),
      ),
    ],
    {
      api: {
        behaviors: [{ method: 'GET', path: '/api/work-orders', status: 401, times: 1 }],
      },
    },
  ),
];

const hiddenTests: readonly WebTest[] = [
  uiTest(
    'announcements-public',
    'public',
    'Every public endpoint stays public, also with a query string',
    [
      step(
        waitForApi(),
        see.count(items('Service notices'), 2),
        see.requests({
          where: {
            method: 'GET',
            path: '/api/announcements',
            query: { active: 'true' },
            headers: { authorization: null },
          },
          times: 1,
        }),
        see.requests({
          where: { path: '/api/health', headers: { authorization: null } },
          times: 1,
        }),
        see.requests({
          where: { path: '/api/work-orders', headers: bearer('fs-token-1') },
          times: 1,
        }),
      ),
    ],
  ),
  uiTest('refresh-keeps-token', 'auth', 'Every request gets the header, not only the first', [
    step(waitForApi()),
    step(click(button('Refresh'))),
    step(
      waitForApi(),
      see.requests({
        where: { path: '/api/work-orders', headers: bearer('fs-token-1') },
        times: 2,
      }),
      see.requests({ where: { path: '/api/work-orders' }, times: 2 }),
    ),
  ]),
  uiTest(
    'server-error-keeps-session',
    'session',
    'Other errors (500) leave the session alone and still reach the component',
    [
      step(
        waitForApi(),
        see.visible({ text: 'Could not load work orders.' }),
        see.visible(button('Sign out'), 'the user is still signed in'),
        see.count(role('alert'), 0, 'no “session expired” message'),
      ),
    ],
    {
      api: {
        behaviors: [
          { method: 'GET', path: '/api/work-orders', status: 500, body: { message: 'Boom.' } },
        ],
      },
    },
  ),
  uiTest(
    'expired-then-new-token',
    'session',
    'After a 401 and a new sign-in, the work orders load with the new token',
    [
      step(waitForApi(), see.text(role('alert'), { equals: EXPIRED })),
      step(click(button('Sign in'))),
      step(
        waitForApi(),
        see.count(role('alert'), 0, 'the message is gone'),
        see.count(ORDERS, 3),
        see.requests({
          where: { path: '/api/work-orders', headers: bearer('fs-token-2') },
          times: 1,
        }),
        see.requests({
          where: { path: '/api/work-orders', headers: bearer('fs-token-1') },
          times: 1,
        }),
      ),
    ],
    {
      api: {
        behaviors: [{ method: 'GET', path: '/api/work-orders', status: 401, times: 1 }],
      },
    },
  ),
  uiTest(
    'loading-after-error',
    'loading',
    'The indicator goes away after a failed request too',
    [
      step(wait(100), see.visible(LOADING)),
      step(
        waitForApi(),
        see.visible({ text: 'Could not load work orders.' }),
        see.hidden(LOADING, '“Loading…” is gone after the error'),
      ),
    ],
    {
      api: {
        behaviors: [
          {
            method: 'GET',
            path: '/api/work-orders',
            status: 500,
            body: { message: 'Boom.' },
            latencyMs: 500,
          },
        ],
      },
    },
  ),
  uiTest(
    'loading-counts-requests',
    'loading',
    'With requests in parallel, the indicator stays until the last one is done',
    [
      step(wait(450), see.visible(LOADING, 'still loading the work orders')),
      step(waitForApi(), see.hidden(LOADING), see.count(ORDERS, 3)),
    ],
    {
      api: {
        latencyMs: 50,
        behaviors: [health(), { method: 'GET', path: '/api/work-orders', latencyMs: 900 }],
      },
    },
  ),
];

const guide: WebImplementationGuide = {
  modes: ['guided', 'interview', 'open'],
  tasks: [
    {
      id: 'register',
      title: 'Register the interceptors',
      description:
        'In `app.config.ts`, list `loadingInterceptor`, `authInterceptor` and `sessionInterceptor` in `withInterceptors([...])`.',
      file: 'src/app/app.config.ts',
      region: 'interceptors',
      acceptance: ['Every HttpClient request goes through the three interceptors, in that order.'],
      concepts: ['provideHttpClient', 'withInterceptors', 'interceptor order'],
      hints: [
        'An interceptor does nothing until the HttpClient knows about it.',
        '`withInterceptors([...])` takes the functions; requests pass them in array order, responses in reverse order.',
        'The array is `[loadingInterceptor, authInterceptor, sessionInterceptor]` (the imports are already there).',
      ],
      references: ['ng-provide-http', 'ng-interceptor'],
      verifiedBy: ['adds-token', 'session-expired', 'loading-indicator'],
    },
    {
      id: 'auth-header',
      title: 'Add the access token',
      description:
        'In `authInterceptor`, when there is a token and `needsToken(req.url)` is true, pass on a clone of the request with `Authorization: Bearer <token>`.',
      file: 'src/app/core/auth.interceptor.ts',
      region: 'auth',
      acceptance: [
        'GET /api/work-orders carries `Authorization: Bearer fs-token-1`.',
        'After signing in again, requests carry the new token (`fs-token-2`).',
      ],
      concepts: ['HttpInterceptorFn', 'immutable requests: clone', 'inject() in an interceptor'],
      hints: [
        'Requests are immutable: you cannot add a header to `req`, but you can pass on a copy that has it. Read the token for each request, so a new sign-in takes effect at once.',
        '`inject(AuthService).token()` reads the current token; `req.clone({ setHeaders: { … } })` copies the request with a header; `next(…)` passes it on.',
        '`if (token === null || !needsToken(req.url)) return next(req);` then `return next(req.clone({ setHeaders: { Authorization: … } }));`.',
      ],
      references: ['ng-interceptor', 'project-auth-service'],
      verifiedBy: ['adds-token', 'refresh-and-sign-in', 'hidden:auth'],
      requires: ['register', 'public-endpoints'],
    },
    {
      id: 'public-endpoints',
      title: 'Keep public endpoints public',
      description:
        'Implement `needsToken(url)`: true for URLs starting with `API_PREFIX` (`/api/`), except the paths in `PUBLIC_API_PATHS` (`/api/health`, `/api/announcements`), with or without a query string.',
      file: 'src/app/core/auth.interceptor.ts',
      region: 'public',
      acceptance: [
        '`/api/work-orders` needs the token; `/api/health` and `/api/announcements?active=true` do not.',
      ],
      concepts: ['least privilege: send credentials only where needed', 'URL matching'],
      hints: [
        'A token sent to an endpoint that does not need it can leak (logs, third parties). Decide by the path, so a query string does not change the answer, and use the provided list instead of repeating it.',
        "`url.split('?')[0]` is the path; `startsWith(API_PREFIX)` and `PUBLIC_API_PATHS.includes(path)` do the rest.",
        '`return path.startsWith(API_PREFIX) && !PUBLIC_API_PATHS.includes(path);`, with `path` computed first.',
      ],
      references: ['project-api-config', 'ts-string-includes'],
      verifiedBy: ['health-is-public', 'hidden:public'],
      requires: ['register'],
    },
    {
      id: 'session-expired',
      title: 'Handle an expired session',
      description:
        'In `sessionInterceptor`, when a response is a 401, sign the user out with `SESSION_EXPIRED_MESSAGE`. Other errors leave the session alone. Rethrow the error in every case.',
      file: 'src/app/core/session.interceptor.ts',
      region: 'session',
      acceptance: [
        'A 401 shows “Your session has expired. Please sign in again.” and the Sign in button.',
        'A 500 keeps the user signed in, and the page still shows “Could not load work orders.”.',
      ],
      concepts: ['catchError in an interceptor', 'HttpErrorResponse.status', 'throwError'],
      hints: [
        'One place handles 401 for the whole application, so components only deal with their own errors. The interceptor reacts, then lets the error continue.',
        '`next(req).pipe(catchError((error) => …))`; `error instanceof HttpErrorResponse && error.status === 401`; `throwError(() => error)` passes it on.',
        'Inside `catchError`: `if (…401…) auth.signOut(SESSION_EXPIRED_MESSAGE); return throwError(() => error);`.',
      ],
      references: ['rx-catch-error', 'ng-http-error', 'project-auth-service'],
      verifiedBy: ['session-expired', 'hidden:session'],
      requires: ['register'],
    },
    {
      id: 'loading',
      title: 'Show a global loading indicator',
      description:
        'In `loadingInterceptor`, call `LoadingService.begin()` for each request and `end()` exactly once when it is over (success, error or cancellation).',
      file: 'src/app/core/loading.interceptor.ts',
      region: 'loading',
      acceptance: [
        '“Loading…” (`data-testid="loading"`) shows while any request is in flight.',
        'It goes away after the last response, also after an error.',
      ],
      concepts: ['finalize', 'counting requests in flight'],
      hints: [
        'Several requests can be in flight at once: the provided service counts them. The work is to call `end()` once per request, whatever happens.',
        "RxJS's `finalize(callback)` runs on completion, on error and on unsubscription.",
        '`loading.begin(); return next(req).pipe(finalize(() => …));`.',
      ],
      references: ['rx-finalize', 'project-loading-service'],
      verifiedBy: ['loading-indicator', 'hidden:loading'],
      requires: ['register'],
    },
  ],
  references: topics(
    'ng-interceptor',
    'ng-provide-http',
    'ng-http-error',
    'rx-catch-error',
    'rx-finalize',
    'ts-string-includes',
  ).concat([
    {
      id: 'project-auth-service',
      title: 'AuthService',
      source: 'project',
      section: 'Provided code',
      summary:
        'The session. Starts signed in with the token `fs-token-1`; each `signIn()` issues the next token (`fs-token-2`, …). `signOut(message)` clears the token and shows the message on the sign-in panel. `SESSION_EXPIRED_MESSAGE` is “Your session has expired. Please sign in again.”.',
      signatures: [
        'token: Signal<string | null>',
        'signedIn: Signal<boolean>',
        'signIn(): void',
        'signOut(message?: string | null): void',
      ],
    },
    {
      id: 'project-api-config',
      title: 'API_PREFIX and PUBLIC_API_PATHS',
      source: 'project',
      section: 'Provided code',
      summary:
        'The rule for the token: API URLs start with `API_PREFIX` (`/api/`); the paths in `PUBLIC_API_PATHS` (`/api/health`, `/api/announcements`) are public and never get it.',
      signatures: ["API_PREFIX = '/api/'", 'PUBLIC_API_PATHS: readonly string[]'],
    },
    {
      id: 'project-loading-service',
      title: 'LoadingService',
      source: 'project',
      section: 'Provided code',
      summary:
        'Counts the requests in flight. `begin()` adds one, `end()` removes one; the page shows “Loading…” while `active()` is true.',
      signatures: ['begin(): void', 'end(): void', 'active: Signal<boolean>'],
    },
    {
      id: 'project-headers-cors',
      title: 'Why a header, and why not a query parameter',
      source: 'project',
      section: 'Background',
      summary:
        'Access tokens go in the `Authorization` header (the Bearer scheme, RFC 6750). Query strings end up in server logs, browser history and Referer headers, so a token there leaks easily.',
      docUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Authorization',
    },
  ]),
};

export const source: WebChallengeSource = {
  challenge: {
    id: 'http-interceptor',
    version: 1,
    title: 'Add an HTTP Interceptor',
    summary:
      'Write functional interceptors: add a Bearer token to API requests (but not to public endpoints), sign out on 401, and drive a global loading indicator with finalize.',
    difficulty: 'medium',
    category: 'frontend',
    stack: 'frontend',
    frontend: {
      mockApi: {
        basePath: '/api',
        latencyMs: 150,
        collections: [
          { name: 'work-orders', items: WORK_ORDERS },
          { name: 'announcements', items: ANNOUNCEMENTS },
        ],
        behaviors: [health()],
      },
    },
    estimatedMinutes: 50,
    access: 'free',
    competencies: ['angular', 'angular-http', 'rxjs', 'rest-apis', 'authentication', 'security'],
    prerequisiteSkills: [
      'angular/ng-http-client',
      'angular/ng-rxjs-basics',
      'angular/ng-services-inject',
    ],
    objectives: [
      'Write functional interceptors and register them with withInterceptors.',
      'Clone requests to add an Authorization header, only where it is needed.',
      'Handle 401 responses once, globally, and still pass errors on.',
      'Track requests in flight with finalize for a global loading indicator.',
    ],
    learning: {
      primary: [
        'HttpInterceptorFn',
        'withInterceptors',
        'req.clone({ setHeaders })',
        'catchError + throwError in an interceptor',
        'finalize',
      ],
      supporting: ['inject() in interceptors', 'public vs protected endpoints'],
      provided: [
        'AuthService (token, sign-in and sign-out) and LoadingService (the request counter)',
        'The API prefix and the list of public paths',
        'The page, the work orders component and the sign-in panel',
        'Angular workspace, bootstrap and build configuration',
      ],
      extensions: [
        'Refresh the token on 401 and retry the request once',
        'Skip the loading indicator for background requests (HttpContext)',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Fleetwise’s technicians see their work orders in this app. The API wants an access token on every protected request, and today each component would have to add it and handle expired sessions itself. You move that into three functional interceptors and register them in `app.config.ts`.',
      },
      {
        kind: 'list',
        items: [
          '`app.config.ts`: register `loadingInterceptor`, `authInterceptor` and `sessionInterceptor` (in that order) in `withInterceptors([...])`.',
          '`authInterceptor`: add `Authorization: Bearer <token>` (the token from `AuthService.token()`) when `needsToken(req.url)` is true and there is a token.',
          '`needsToken(url)`: true for API URLs (starting with `/api/`), except the public paths `/api/health` and `/api/announcements` (`PUBLIC_API_PATHS`), with or without a query string.',
          '`sessionInterceptor`: on a 401 response, call `AuthService.signOut(SESSION_EXPIRED_MESSAGE)`: the page then shows “Your session has expired. Please sign in again.” and a Sign in button. Other errors do not sign out. Always rethrow, so the component still shows its own error (“Could not load work orders.”).',
          '`loadingInterceptor`: `LoadingService.begin()` when a request starts, `end()` once when it is over; the page shows “Loading…” (`data-testid="loading"`) meanwhile.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'The demo starts signed in with the token `fs-token-1`; each Sign in issues the next one (`fs-token-2`, …). The tests read the headers the app sends to the mock API. Styling is not graded.',
      },
    ],
    endpoints: [],
    hints: [
      'HttpRequest objects are immutable: clone them to change them.',
      'An interceptor that handles an error should usually rethrow it.',
    ],
    visibleTests,
  },
  hiddenTests,
  implementations: [
    angularImplementation(dir, {
      status: 'available',
      database: 'none',
      editable: [
        'src/app/app.config.ts',
        'src/app/core/auth.interceptor.ts',
        'src/app/core/session.interceptor.ts',
        'src/app/core/loading.interceptor.ts',
      ],
      entryFile: 'src/app/core/auth.interceptor.ts',
      guide,
    }),
  ],
};

export const mutants: readonly Mutant[] = readMutants(dir, 'angular');
