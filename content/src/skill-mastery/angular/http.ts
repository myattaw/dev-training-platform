import type { QuestionSource } from '@pracstack/content-model';
import { plain } from '../helpers';
import {
  blankFamily,
  choiceFamilyFor,
  logsFamily,
  multiSelectFamily,
  ngCompilesFamily,
  ngTypes,
  outputFamily,
  renderFamily,
  scenarioFamily,
  throwsFamily,
  typeFamily,
  whichCompileFamily,
} from './builders';

/**
 * HTTP questions. There is no real backend in the checks, so runnable
 * snippets export `providers = [provideHttpClient(), provideHttpClientTesting()]`
 * and answer their own requests with `HttpTestingController` (the same
 * testing backend a spec uses): `flush` delivers a response synchronously,
 * `error` a network failure. What the code logs or renders is then checked
 * with the real HttpClient, interceptors and httpResource.
 */

// ---------------------------------------------------------------- snippet helpers

const TESTING =
  "import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';";
const PROVIDERS = 'provideHttpClient(), provideHttpClientTesting()';

const selectors = new Set<string>();

interface BackendApp {
  /** A selector unique in this file (identical components would get the same id). */
  readonly selector: string;
  /** Names imported from `@angular/core` (default `Component, inject`). */
  readonly core?: string;
  /** Names imported from `@angular/common/http` (default `HttpClient, provideHttpClient`). */
  readonly http?: string;
  /** Extra import lines (e.g. RxJS). */
  readonly imports?: readonly string[];
  /** Module-level code before the providers (interceptors, services, tokens). */
  readonly before?: string;
  readonly providers?: string;
  readonly template?: string;
  /** Class fields after `http` and `backend`. */
  readonly fields?: readonly string[];
  /** Constructor body lines. */
  readonly body: readonly string[];
  /** Leave out the `http` field (e.g. when a service makes the requests). */
  readonly noHttp?: boolean;
}

/** A component that makes requests and answers them with the testing backend. */
function backendApp(a: BackendApp): string {
  if (selectors.has(a.selector)) throw new Error(`http.ts: duplicate selector ${a.selector}`);
  selectors.add(a.selector);
  const template = a.template ?? '';
  return [
    `import { ${a.core ?? 'Component, inject'} } from '@angular/core';`,
    `import { ${a.http ?? 'HttpClient, provideHttpClient'} } from '@angular/common/http';`,
    TESTING,
    ...(a.imports ?? []),
    '',
    ...(a.before ? [a.before, ''] : []),
    `export const providers = [${a.providers ?? PROVIDERS}];`,
    '',
    template.includes('\n')
      ? `@Component({\n  selector: '${a.selector}',\n  template: \`\n${template}\n  \`,\n})`
      : `@Component({ selector: '${a.selector}', template: '${template}' })`,
    'export class App {',
    ...(a.noHttp ? [] : ['  private http = inject(HttpClient);']),
    '  private backend = inject(HttpTestingController);',
    ...(a.fields ?? []).map((f) => `  ${f}`),
    '',
    '  constructor() {',
    ...a.body.map((l) => (l ? `    ${l}` : '')),
    '  }',
    '}',
  ].join('\n');
}

const BACKEND_NOTE =
  'The testing backend stands in for the server: `flush` answers a request immediately, `error` simulates a network failure.';
const logsQ = (extra = '') =>
  `${BACKEND_NOTE}${extra ? ` ${extra}` : ''} What does the console show once \`App\` has rendered? (Lines separated by commas.)`;
const renderQ = (extra = '') =>
  `${BACKEND_NOTE}${extra ? ` ${extra}` : ''} What text does \`App\` render? (Text of the elements, separated by single spaces.)`;

const CLIENT_PRELUDE = `import { HttpClient } from '@angular/common/http';

declare const http: HttpClient;
interface Employee { id: number; name: string }`;

// ---------------------------------------------------------------- ng-http-client

export const httpClient: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-http-client-basics',
    1,
    'Think about what `HttpClient` methods hand back and when the network is actually used.',
    [
      {
        key: 'returns',
        question: "What does `this.http.get<Employee[]>('/api/employees')` return?",
        correct: 'An `Observable<Employee[]>` that sends the request when subscribed',
        wrong: [
          'A `Promise<Employee[]>` that resolves when the response arrives',
          'The `Employee[]` array, once the request has finished',
          'A signal holding the employees, `undefined` until they load',
        ],
        why: '`HttpClient` methods return observables. Nothing is sent until something subscribes (in code, with the `async` pipe or with `toSignal`).',
      },
      {
        key: 'method',
        question: 'Which `HttpClient` call creates a new employee on a typical REST API?',
        correct: "`this.http.post<Employee>('/api/employees', newEmployee)`",
        wrong: [
          "`this.http.get<Employee>('/api/employees', newEmployee)`",
          "`this.http.put<Employee>('/api/employees')`",
          "`this.http.patch<Employee>('/api/employees')`",
        ],
        why: '`POST` to the collection creates a resource and sends it as the body. `PUT` replaces and `PATCH` updates an existing resource at its own URL.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-http-client-provide',
    2,
    'In Angular 22, `HttpClient` itself is available without configuration; features are added with `provideHttpClient(...)`.',
    [
      {
        key: 'interceptors',
        scenario:
          'Your `app.config.ts` has `providers: [provideRouter(routes)]`. You wrote a functional interceptor `authInterceptor` that adds a token to every request.',
        question: 'How do you register it?',
        correct: 'Add `provideHttpClient(withInterceptors([authInterceptor]))` to the providers',
        wrong: [
          'Add `authInterceptor` to the `providers` array directly',
          'Add `{ provide: HTTP_INTERCEPTORS, useValue: authInterceptor }` to the providers',
          'Call `inject(HttpClient).use(authInterceptor)` in the root component',
        ],
        why: 'Functional interceptors are a feature of `provideHttpClient`, passed with `withInterceptors([...])`. `HTTP_INTERCEPTORS` is the legacy token for class-based interceptors and needs `withInterceptorsFromDi()`.',
      },
      {
        key: 'with-fetch',
        scenario:
          'After upgrading to Angular 22, the build reports `withFetch` as deprecated in `provideHttpClient(withFetch())`.',
        question: 'What should you do?',
        correct:
          'Remove it: the fetch backend is already the default, so `provideHttpClient()` behaves the same',
        wrong: [
          'Replace it with `withXhr()`, because fetch support was removed',
          'Keep it: without it, server-side rendering cannot make requests',
          'Replace it with `withInterceptors([])`, which now enables fetch',
        ],
        why: 'In Angular 22, `HttpClient` uses the fetch API by default and `withFetch()` is deprecated. `withXhr()` exists only to opt back into `XMLHttpRequest`.',
      },
      {
        key: 'no-provider',
        scenario:
          'A new Angular 22 app has no `provideHttpClient()` in `app.config.ts`, yet a service that injects `HttpClient` loads data fine.',
        question: 'Why does it work?',
        correct:
          '`HttpClient` is provided in the root injector by default; `provideHttpClient` is needed to configure features',
        wrong: [
          'The CLI adds `provideHttpClient()` to `main.ts` automatically at build time',
          'It does not work: the request silently falls back to `window.fetch`',
          '`inject(HttpClient)` creates a new client for every service that asks',
        ],
        why: 'Angular 22 makes `HttpClient` injectable from the root without configuration. You still call `provideHttpClient(...)` to add interceptors, XSRF settings or the XHR backend.',
      },
    ],
  ),
  ...typeFamily(
    'ng-http-client-typed',
    2,
    'The type argument of `get<T>` becomes the type of the emitted value; without it the body is typed loosely.',
    [
      {
        key: 'list',
        code: `${CLIENT_PRELUDE}\n\nconst employees$ = http.get<Employee[]>('/api/employees');`,
        expression: 'employees$',
        correct: 'Observable<Employee[]>',
        wrong: ['Employee[]', 'Promise<Employee[]>', 'Observable<HttpResponse<Employee[]>>'],
        why: '`get<Employee[]>` returns an observable that emits the parsed body, typed as `Employee[]`.',
      },
      {
        key: 'untyped',
        code: `${CLIENT_PRELUDE}\n\nconst body$ = http.get('/api/employees');`,
        expression: 'body$',
        correct: 'Observable<Object>',
        wrong: ['Observable<any>', 'Observable<unknown>', 'Observable<Employee[]>'],
        why: 'Without a type argument, `get` emits `Object`: you cannot read properties on it without a cast, so pass the expected type.',
      },
      {
        key: 'text',
        code: `${CLIENT_PRELUDE}\n\nconst csv$ = http.get('/api/employees.csv', { responseType: 'text' });`,
        expression: 'csv$',
        correct: 'Observable<string>',
        wrong: ['Observable<Object>', 'Observable<Blob>', 'Observable<HttpResponse<string>>'],
        why: "`responseType: 'text'` skips JSON parsing and emits the body as a `string`.",
      },
    ],
    ngTypes,
  ),
  ...blankFamily(
    'ng-http-client-methods',
    2,
    'Match the HTTP method to what the call does to the resource on the server.',
    [
      {
        key: 'patch',
        prompt:
          'The API changes only the fields sent in the body. Complete the method that renames an employee.',
        template: `import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

interface Employee { id: number; name: string; email: string }

@Injectable({ providedIn: 'root' })
export class EmployeeApi {
  private http = inject(HttpClient);

  rename(id: number, name: string) {
    return this.http.{{blank:method}}<Employee>('/api/employees/' + id, { name });
  }
}`,
        blanks: { method: ['patch'] },
        why: '`PATCH` sends a partial update. `PUT` would replace the whole employee, so the email would have to be sent too.',
      },
      {
        key: 'delete',
        prompt: 'Complete the method that removes an employee.',
        template: `import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

@Injectable({ providedIn: 'root' })
export class EmployeeApi {
  private http = inject(HttpClient);

  remove(id: number) {
    return this.http.{{blank:method}}<void>('/api/employees/' + id);
  }
}`,
        blanks: { method: ['delete'] },
        why: '`delete(url)` sends a `DELETE` request; it takes no body argument.',
      },
      {
        key: 'put',
        prompt:
          'The form edits every field and the API expects the complete employee. Complete the save call.',
        template: `import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

interface Employee { id: number; name: string; email: string }

@Injectable({ providedIn: 'root' })
export class EmployeeApi {
  private http = inject(HttpClient);

  save(employee: Employee) {
    return this.http.{{blank:method}}<Employee>('/api/employees/' + employee.id, employee);
  }
}`,
        blanks: { method: ['put'] },
        why: '`PUT` to the resource URL replaces it with the full representation in the body.',
      },
    ],
  ),
  ...logsFamily(
    'ng-http-client-cold',
    3,
    'An HTTP observable is cold: each subscription runs the request again, and no subscription means no request.',
    [
      {
        key: 'twice',
        question: logsQ(),
        code: backendApp({
          selector: 'app-cold-twice',
          body: [
            "const employees$ = this.http.get('/api/employees');",
            'employees$.subscribe();',
            'employees$.subscribe();',
            "console.log('requests', this.backend.match('/api/employees').length);",
          ],
        }),
        component: 'App',
        correct: 'requests 2',
        wrong: ['requests 1', 'requests 0', 'requests 3'],
        why: 'Every `subscribe` sends its own request. Two subscribers (for example two `async` pipes on the same observable) mean two calls to the server.',
      },
      {
        key: 'never',
        question: logsQ(),
        code: backendApp({
          selector: 'app-cold-never',
          body: [
            "const saved$ = this.http.post('/api/employees', { name: 'Ada' });",
            "console.log('requests', this.backend.match('/api/employees').length);",
          ],
        }),
        component: 'App',
        correct: 'requests 0',
        wrong: ['requests 1', 'requests 2', 'Ada'],
        why: 'Calling `post` only describes the request. Without a subscription nothing is sent, a common reason why a "save" never reaches the server.',
      },
      {
        key: 'shared',
        question: logsQ(),
        code: backendApp({
          selector: 'app-cold-shared',
          imports: ["import { shareReplay } from 'rxjs';"],
          body: [
            "const employees$ = this.http.get('/api/employees').pipe(shareReplay(1));",
            'employees$.subscribe();',
            'employees$.subscribe();',
            "console.log('requests', this.backend.match('/api/employees').length);",
          ],
        }),
        component: 'App',
        correct: 'requests 1',
        wrong: ['requests 2', 'requests 0', 'requests 3'],
        why: '`shareReplay(1)` subscribes to the source once and shares (and replays) the result, so both subscribers use one request.',
      },
    ],
  ),
  ...logsFamily(
    'ng-http-client-params',
    3,
    'Look at how the `params` option and `HttpParams` end up in the URL that is sent.',
    [
      {
        key: 'object',
        question: logsQ(),
        code: backendApp({
          selector: 'app-params-object',
          body: [
            "this.http.get('/api/employees', { params: { page: 2, q: 'van dam' } }).subscribe();",
            "const req = this.backend.expectOne((r) => r.url === '/api/employees');",
            'console.log(req.request.urlWithParams);',
          ],
        }),
        component: 'App',
        correct: '/api/employees?page=2&q=van%20dam',
        wrong: [
          '/api/employees?page=2&q=van dam',
          '/api/employees',
          '/api/employees?params=page,q',
        ],
        why: 'The `params` object becomes the query string; values are converted to strings and encoded, so the space becomes `%20`.',
      },
      {
        key: 'immutable',
        question: logsQ(),
        code: backendApp({
          selector: 'app-params-immutable',
          http: 'HttpClient, HttpParams, provideHttpClient',
          body: [
            'const params = new HttpParams();',
            "params.set('page', 2);",
            "this.http.get('/api/employees', { params }).subscribe();",
            "const req = this.backend.expectOne((r) => r.url === '/api/employees');",
            'console.log(req.request.urlWithParams);',
          ],
        }),
        component: 'App',
        correct: '/api/employees',
        wrong: ['/api/employees?page=2', '/api/employees?page', '/api/employees?page=undefined'],
        why: '`HttpParams` is immutable: `set` returns a new instance, which is discarded here. Write `const params = new HttpParams().set(...)`.',
      },
      {
        key: 'repeated',
        question: logsQ(),
        code: backendApp({
          selector: 'app-params-repeated',
          body: [
            "this.http.get('/api/employees', { params: { skill: ['java', 'sql'] } }).subscribe();",
            "const req = this.backend.expectOne((r) => r.url === '/api/employees');",
            'console.log(req.request.urlWithParams);',
          ],
        }),
        component: 'App',
        correct: '/api/employees?skill=java&skill=sql',
        wrong: [
          '/api/employees?skill=java%2Csql',
          '/api/employees?skill[]=java&skill[]=sql',
          '/api/employees?skill=sql',
        ],
        why: 'An array value repeats the parameter once per element, which most REST frameworks read as a list.',
      },
    ],
  ),
  ...logsFamily(
    'ng-http-client-observe',
    3,
    "By default you get the parsed body; `observe: 'response'` gives you the whole `HttpResponse`.",
    [
      {
        key: 'created',
        question: logsQ(),
        code: backendApp({
          selector: 'app-observe-created',
          body: [
            "this.http.post<{ id: number }>('/api/employees', { name: 'Ada' }, { observe: 'response' })",
            "  .subscribe((res) => console.log(res.status, res.body?.id, res.headers.get('Location')));",
            "this.backend.expectOne('/api/employees').flush({ id: 7 }, {",
            "  status: 201, statusText: 'Created', headers: { Location: '/api/employees/7' },",
            '});',
          ],
        }),
        component: 'App',
        correct: '201 7 /api/employees/7',
        wrong: ['201 undefined null', '200 7 /api/employees/7', '{ id: 7 }'],
        why: "With `observe: 'response'` the observable emits an `HttpResponse`: its `status`, typed `body` and `headers` are all available.",
      },
      {
        key: 'no-content',
        question: logsQ(),
        code: backendApp({
          selector: 'app-observe-no-content',
          body: [
            "this.http.delete('/api/employees/7').subscribe({",
            "  next: (body) => console.log('next', body),",
            "  complete: () => console.log('complete'),",
            '});',
            "this.backend.expectOne('/api/employees/7').flush(null, { status: 204, statusText: 'No Content' });",
          ],
        }),
        component: 'App',
        correct: 'next null, complete',
        wrong: ['complete', 'next undefined, complete', 'next 204, complete'],
        why: 'A `204 No Content` response is still a success: the observable emits once with a `null` body and then completes.',
      },
    ],
  ),
  ...typeFamily(
    'ng-http-client-observe-type',
    3,
    'The `observe` and `responseType` options choose different overloads, and with them the emitted type.',
    [
      {
        key: 'response',
        code: `${CLIENT_PRELUDE}\n\nconst res$ = http.get<Employee>('/api/employees/1', { observe: 'response' });`,
        expression: 'res$',
        correct: 'Observable<HttpResponse<Employee>>',
        wrong: [
          'Observable<Employee>',
          'HttpResponse<Employee>',
          'Observable<HttpEvent<Employee>>',
        ],
        why: "`observe: 'response'` emits the full `HttpResponse<Employee>`, with status and headers next to the body.",
      },
      {
        key: 'events',
        code: `${CLIENT_PRELUDE}\n\nconst events$ = http.get<Employee>('/api/employees/1', { observe: 'events' });`,
        expression: 'events$',
        correct: 'Observable<HttpEvent<Employee>>',
        wrong: ['Observable<HttpResponse<Employee>>', 'Observable<Employee>', 'Observable<Event>'],
        why: "`observe: 'events'` emits every `HttpEvent`: the sent event, progress events and finally the response.",
      },
    ],
    ngTypes,
  ),
  ...logsFamily(
    'ng-http-client-headers',
    4,
    '`HttpHeaders` is immutable, and header names are case-insensitive.',
    [
      {
        key: 'immutable',
        question: logsQ(),
        code: backendApp({
          selector: 'app-headers-immutable',
          http: 'HttpClient, HttpHeaders, provideHttpClient',
          body: [
            "let headers = new HttpHeaders({ 'X-Tenant': 'acme' });",
            "headers.set('X-Trace', 'abc');",
            "headers = headers.set('Accept-Language', 'de');",
            "this.http.get('/api/orders', { headers }).subscribe();",
            "const sent = this.backend.expectOne('/api/orders').request.headers;",
            "console.log(sent.keys().join(' '));",
          ],
        }),
        component: 'App',
        correct: 'X-Tenant Accept-Language',
        wrong: ['X-Tenant X-Trace Accept-Language', 'Accept-Language', 'X-Tenant'],
        why: 'Each `set` returns a new `HttpHeaders`. The `X-Trace` copy is discarded, while the reassigned `Accept-Language` copy is sent.',
      },
      {
        key: 'case',
        question: logsQ(),
        code: backendApp({
          selector: 'app-headers-case',
          body: [
            "this.http.get('/api/report', { headers: { Accept: 'text/csv' } }).subscribe();",
            "const sent = this.backend.expectOne('/api/report').request.headers;",
            "console.log(sent.get('accept'), sent.has('Authorization'));",
          ],
        }),
        component: 'App',
        correct: 'text/csv false',
        wrong: ['null false', 'text/csv true', 'undefined false'],
        why: "Header lookups ignore case, so `get('accept')` finds `Accept`. No `Authorization` header is added unless you (or an interceptor) set one.",
      },
    ],
  ),
  ...whichCompileFamily(
    'ng-http-client-request-options',
    4,
    'Check the signature: which methods take a body, and which value types `params` and `headers` accept.',
    [
      {
        key: 'body-and-params',
        question: 'Which calls compile?',
        prelude: CLIENT_PRELUDE,
        options: [
          "http.post<Employee>('/api/employees', { name: 'Ada' })",
          "http.post<Employee>('/api/employees')",
          "http.get('/api/employees', { params: { page: 2, active: true } })",
          "http.get('/api/employees', { params: { since: new Date() } })",
          "http.get('/api/employees', { headers: { 'X-Page-Size': 50 } })",
        ],
        correct: [
          "http.post<Employee>('/api/employees', { name: 'Ada' })",
          "http.get('/api/employees', { params: { page: 2, active: true } })",
        ],
        why: '`post` requires a body argument. Parameters accept strings, numbers and booleans (or arrays of them), not a `Date`; header values must be strings.',
      },
      {
        key: 'methods',
        question: 'Which calls compile?',
        prelude: CLIENT_PRELUDE,
        options: [
          "http.put<Employee>('/api/employees/1', { id: 1, name: 'Ada' })",
          "http.delete('/api/employees/1')",
          "http.patch('/api/employees/1')",
          "http.get<Employee>('/api/employees/1', { params: { fields: ['id', 'name'] } })",
          "http.get<Employee>('/api/employees/1', { params: { id: null } })",
        ],
        correct: [
          "http.put<Employee>('/api/employees/1', { id: 1, name: 'Ada' })",
          "http.delete('/api/employees/1')",
          "http.get<Employee>('/api/employees/1', { params: { fields: ['id', 'name'] } })",
        ],
        why: '`put` and `patch` need a body, `delete` does not. Arrays of strings are valid parameter values, but `null` is not: leave the key out instead.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-http-client-debug',
    4,
    'Compare what the code assumes with what actually goes over the network.',
    [
      {
        key: 'generic-not-validated',
        scenario:
          'A component calls `http.get<Employee[]>(\'/api/employees\')` and shows `employees.length`. The API was changed to return `{ "items": [...], "total": 120 }`. The app compiles, and the page shows nothing.',
        question: 'Why did the compiler not catch it?',
        correct:
          'The type argument is only an assertion about the JSON; nothing checks the body at run time',
        wrong: [
          'Angular converts the object to an array, so `length` is `0`',
          'The compiler only checks types in templates, not in services',
          '`HttpClient` drops properties not declared on `Employee`',
        ],
        why: '`get<T>` tells TypeScript what to expect but does not validate the response. Validate or map the body (for example with a schema library) where the API contract can change.',
      },
      {
        key: 'double-post',
        scenario:
          "A save button calls `save()`, which does `const saved$ = this.api.create(form); saved$.subscribe(() => this.toast()); saved$.subscribe(() => this.router.navigate(['/list']));`. The server now has two copies of every record.",
        question: 'What is the cause?',
        correct: 'Each `subscribe` sends the `POST` again, so two subscriptions create two records',
        wrong: [
          'The button fires two click events because it is inside a form',
          'The router navigation repeats the last request when it leaves the page',
          '`HttpClient` retries a `POST` once when the response is slow',
        ],
        why: 'HTTP observables are cold. Subscribe once and do both things in that subscription (or share the result), especially for non-idempotent requests.',
      },
    ],
  ),
  ...logsFamily(
    'ng-http-client-options-captured',
    5,
    'The request options are built when the method is called, but the request is sent when it is subscribed.',
    [
      {
        key: 'eager',
        question: logsQ(),
        code: backendApp({
          selector: 'app-captured-eager',
          core: 'Component, inject, signal',
          body: [
            'const page = signal(1);',
            "const page$ = this.http.get('/api/employees', { params: { page: page() } });",
            'page.set(2);',
            'page$.subscribe();',
            "console.log(this.backend.expectOne((r) => r.url === '/api/employees').request.urlWithParams);",
          ],
        }),
        component: 'App',
        correct: '/api/employees?page=1',
        wrong: ['/api/employees?page=2', '/api/employees', '/api/employees?page=1&page=2'],
        why: '`page()` was read when `get` was called, so the request is fixed to page 1 even though it is only sent later. Re-create the request when the page changes.',
      },
      {
        key: 'defer',
        question: logsQ(),
        code: backendApp({
          selector: 'app-captured-defer',
          core: 'Component, inject, signal',
          imports: ["import { defer } from 'rxjs';"],
          body: [
            'const page = signal(1);',
            "const page$ = defer(() => this.http.get('/api/employees', { params: { page: page() } }));",
            'page.set(2);',
            'page$.subscribe();',
            "console.log(this.backend.expectOne((r) => r.url === '/api/employees').request.urlWithParams);",
          ],
        }),
        component: 'App',
        correct: '/api/employees?page=2',
        wrong: ['/api/employees?page=1', '/api/employees', '/api/employees?page=1&page=2'],
        why: '`defer` calls its factory at subscription time, so the request is built with the current page, 2.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- ng-http-states

const LOAD_TEMPLATE = `    @if (loading()) { <p>Loading</p> }
    <p>{{ error() }}</p>
    <p>{{ name() }}</p>`;

const LOAD_FIELDS = ['loading = signal(true);', "error = signal('');", "name = signal('');"];

export const httpStates: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-http-states-status',
    1,
    'The status code tells you whether the server answered, and whose fault the failure is.',
    [
      {
        key: 'zero',
        question: 'An `HttpErrorResponse` has `status` `0`. What does that usually mean?',
        correct:
          'No response arrived: the network failed, or the browser blocked it (for example CORS)',
        wrong: [
          'The server answered with an empty body',
          'The request succeeded but the body was not JSON',
          'The request was cancelled by an unsubscribe',
        ],
        why: 'Status `0` means there is no HTTP status at all: the request never got a response the app may read. A cancelled request emits nothing instead of an error.',
      },
      {
        key: 'four-vs-five',
        question:
          'A save fails with `422 Unprocessable Entity`. What is the right reaction in the UI?',
        correct:
          'Show the validation messages from the error body; retrying the same request will not help',
        wrong: [
          'Retry the request automatically three times',
          'Show a generic "server is down" page',
          'Log the user out, since the session has expired',
        ],
        why: '4xx errors mean the request itself is wrong; the user has to change something. 5xx errors are server problems where a retry can help.',
      },
    ],
  ),
  ...blankFamily(
    'ng-http-states-resource-api',
    2,
    '`httpResource` exposes the request state as signals and has methods to refresh it.',
    [
      {
        key: 'is-loading',
        prompt: 'Show the spinner while the employee is loading.',
        template: `import { Component, input } from '@angular/core';
import { httpResource } from '@angular/common/http';

@Component({
  selector: 'app-employee',
  template: \`
    @if (employee.{{blank:state}}()) { <p>Loading…</p> }
    <p>{{ employee.value()?.name }}</p>
  \`,
})
export class EmployeeCard {
  id = input.required<number>();
  employee = httpResource<{ name: string }>(() => '/api/employees/' + this.id());
}`,
        blanks: { state: ['isLoading'] },
        why: '`isLoading()` is true while a request is in flight, both on the first load and on a reload.',
      },
      {
        key: 'reload',
        prompt: 'The refresh button should fetch the employee again with the same URL.',
        template: `import { Component, input } from '@angular/core';
import { httpResource } from '@angular/common/http';

@Component({
  selector: 'app-employee-refresh',
  template: \`
    <button (click)="employee.{{blank:method}}()">Refresh</button>
    <p>{{ employee.value()?.name }}</p>
  \`,
})
export class EmployeeCard {
  id = input.required<number>();
  employee = httpResource<{ name: string }>(() => '/api/employees/' + this.id());
}`,
        blanks: { method: ['reload'] },
        why: '`reload()` repeats the request even though the URL did not change; the resource then reports `reloading` and keeps the old value meanwhile.',
      },
      {
        key: 'error',
        prompt: 'Show a message when the request failed.',
        template: `import { Component, input } from '@angular/core';
import { httpResource } from '@angular/common/http';

@Component({
  selector: 'app-employee-error',
  template: \`
    @if (employee.{{blank:state}}()) { <p>Could not load the employee.</p> }
  \`,
})
export class EmployeeCard {
  id = input.required<number>();
  employee = httpResource<{ name: string }>(() => '/api/employees/' + this.id());
}`,
        blanks: { state: ['error'] },
        why: '`error()` holds the failure (an `HttpErrorResponse` for HTTP errors) and is `undefined` otherwise.',
      },
    ],
  ),
  ...logsFamily(
    'ng-http-states-error-response',
    2,
    '`HttpErrorResponse` carries the status, the status text and the parsed error body in `error`.',
    [
      {
        key: 'not-found',
        question: logsQ(),
        code: backendApp({
          selector: 'app-error-not-found',
          http: 'HttpClient, HttpErrorResponse, provideHttpClient',
          body: [
            "this.http.get('/api/employees/99').subscribe({",
            "  next: () => console.log('loaded'),",
            '  error: (e: HttpErrorResponse) => console.log(e.status, e.error.message),',
            '});',
            "this.backend.expectOne('/api/employees/99').flush(",
            "  { message: 'No such employee' },",
            "  { status: 404, statusText: 'Not Found' },",
            ');',
          ],
        }),
        component: 'App',
        correct: '404 No such employee',
        wrong: ['loaded', '404 Not Found', '404 undefined'],
        why: 'A 4xx or 5xx status goes to the `error` callback, not `next`. The JSON the server sent is in `e.error`; `statusText` is separate.',
      },
      {
        key: 'network',
        question: logsQ(),
        code: backendApp({
          selector: 'app-error-network',
          http: 'HttpClient, HttpErrorResponse, provideHttpClient',
          body: [
            "this.http.get('/api/employees').subscribe({",
            '  error: (e: HttpErrorResponse) => console.log(e.status, e.ok, e.error instanceof ProgressEvent),',
            '});',
            "this.backend.expectOne('/api/employees').error(new ProgressEvent('error'));",
          ],
        }),
        component: 'App',
        correct: '0 false true',
        wrong: ['500 false true', '0 false false', '0 true true'],
        why: 'A network failure has status `0`, `ok` is false, and `error` holds the browser event instead of a response body.',
      },
      {
        key: 'server',
        question: logsQ(),
        code: backendApp({
          selector: 'app-error-server',
          http: 'HttpClient, HttpErrorResponse, provideHttpClient',
          body: [
            "this.http.post('/api/orders', { item: 'book' }).subscribe({",
            "  next: () => console.log('saved'),",
            "  error: (e: HttpErrorResponse) => console.log(e.status >= 500 ? 'server' : 'client'),",
            "  complete: () => console.log('complete'),",
            '});',
            "this.backend.expectOne('/api/orders').flush(null, { status: 503, statusText: 'Unavailable' });",
          ],
        }),
        component: 'App',
        correct: 'server',
        wrong: ['server, complete', 'saved, complete', 'client'],
        why: 'A 503 is an error notification: `error` runs and the observable ends there, so `complete` never runs.',
      },
    ],
  ),
  ...renderFamily(
    'ng-http-states-loading',
    3,
    'Follow which callback runs for the response, and where `loading` is set back to false.',
    [
      {
        key: 'success',
        question: renderQ(),
        code: backendApp({
          selector: 'app-load-success',
          core: 'Component, inject, signal',
          template: LOAD_TEMPLATE,
          fields: LOAD_FIELDS,
          body: [
            "this.http.get<{ name: string }>('/api/me').subscribe({",
            '  next: (me) => { this.name.set(me.name); this.loading.set(false); },',
            "  error: () => this.error.set('Could not load'),",
            '});',
            "this.backend.expectOne('/api/me').flush({ name: 'Ada' });",
          ],
        }),
        correct: 'Ada',
        wrong: ['Loading Ada', 'Loading', 'Could not load Ada'],
        why: 'The response goes to `next`, which stores the name and turns `loading` off.',
      },
      {
        key: 'stuck',
        question: renderQ(),
        code: backendApp({
          selector: 'app-load-stuck',
          core: 'Component, inject, signal',
          template: LOAD_TEMPLATE,
          fields: LOAD_FIELDS,
          body: [
            "this.http.get<{ name: string }>('/api/me').subscribe({",
            '  next: (me) => { this.name.set(me.name); this.loading.set(false); },',
            "  error: () => this.error.set('Could not load'),",
            '});',
            "this.backend.expectOne('/api/me').flush(null, { status: 500, statusText: 'Error' });",
          ],
        }),
        correct: 'Loading Could not load',
        wrong: ['Could not load', 'Loading', 'Ada'],
        why: 'Only `next` turns `loading` off. On an error the message appears but the spinner stays: the classic "spinner forever" bug.',
      },
      {
        key: 'finalize',
        question: renderQ(),
        code: backendApp({
          selector: 'app-load-finalize',
          core: 'Component, inject, signal',
          imports: ["import { finalize } from 'rxjs';"],
          template: LOAD_TEMPLATE,
          fields: LOAD_FIELDS,
          body: [
            "this.http.get<{ name: string }>('/api/me')",
            '  .pipe(finalize(() => this.loading.set(false)))',
            '  .subscribe({',
            '    next: (me) => this.name.set(me.name),',
            "    error: () => this.error.set('Could not load'),",
            '  });',
            "this.backend.expectOne('/api/me').flush(null, { status: 500, statusText: 'Error' });",
          ],
        }),
        correct: 'Could not load',
        wrong: ['Loading Could not load', 'Loading', 'Could not load Ada'],
        why: '`finalize` runs when the observable completes, errors or is unsubscribed, so `loading` is reset in every case.',
      },
      {
        key: 'fallback',
        question: renderQ(),
        code: backendApp({
          selector: 'app-load-fallback',
          core: 'Component, inject, signal',
          imports: ["import { catchError, of } from 'rxjs';"],
          template: LOAD_TEMPLATE,
          fields: LOAD_FIELDS,
          body: [
            "this.http.get<{ name: string }>('/api/me')",
            "  .pipe(catchError(() => of({ name: 'Guest' })))",
            '  .subscribe({',
            '    next: (me) => { this.name.set(me.name); this.loading.set(false); },',
            "    error: () => this.error.set('Could not load'),",
            '  });',
            "this.backend.expectOne('/api/me').flush(null, { status: 500, statusText: 'Error' });",
          ],
        }),
        correct: 'Guest',
        wrong: ['Loading Could not load', 'Could not load Guest', 'Loading Guest'],
        why: '`catchError` replaces the error with a fallback value, so the subscriber sees a normal `next` and never the error.',
      },
    ],
  ),
  ...outputFamily(
    'ng-http-states-catch',
    3,
    [
      'What `catchError` returns becomes the rest of the stream: a fallback value, nothing, or a new error.',
    ],
    [
      {
        key: 'fallback',
        code: `import { HttpErrorResponse } from '@angular/common/http';
import { catchError, of, throwError } from 'rxjs';

throwError(() => new HttpErrorResponse({ status: 500 }))
  .pipe(catchError(() => of([])))
  .subscribe({
    next: (list) => console.log('next', list.length),
    error: () => console.log('error'),
    complete: () => console.log('complete'),
  });`,
        output: 'next 0\ncomplete',
        why: 'The fallback `of([])` emits an empty list and completes; the subscriber never sees the error.',
      },
      {
        key: 'rethrow',
        code: `import { HttpErrorResponse } from '@angular/common/http';
import { catchError, of, throwError } from 'rxjs';

throwError(() => new HttpErrorResponse({ status: 404 }))
  .pipe(
    catchError((e: HttpErrorResponse) =>
      e.status === 404 ? throwError(() => new Error('Not found')) : of(null),
    ),
  )
  .subscribe({
    next: () => console.log('next'),
    error: (e: Error) => console.log('error', e.message),
  });`,
        output: 'error Not found',
        why: 'Returning `throwError(...)` from `catchError` replaces the HTTP error with your own error, which reaches the `error` callback.',
      },
      {
        key: 'empty',
        code: `import { HttpErrorResponse } from '@angular/common/http';
import { EMPTY, catchError, throwError } from 'rxjs';

throwError(() => new HttpErrorResponse({ status: 503 }))
  .pipe(catchError(() => EMPTY))
  .subscribe({
    next: () => console.log('next'),
    error: () => console.log('error'),
    complete: () => console.log('complete'),
  });`,
        output: 'complete',
        why: '`EMPTY` completes without emitting, so neither `next` nor `error` runs: the failure is silently swallowed.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-http-states-retry-what',
    3,
    'A retry helps only when the failure is temporary, and is safe only when repeating the request cannot do harm.',
    [
      {
        key: 'which',
        question: 'Which failed requests are good candidates for an automatic `retry`?',
        options: [
          '`GET /api/products` that failed with `503 Service Unavailable`',
          '`GET /api/products` that failed with status `0` after a network drop',
          '`POST /api/payments` that timed out without a response',
          '`GET /api/orders/42` that returned `404 Not Found`',
          '`POST /api/login` that returned `401 Unauthorized`',
        ],
        correct: [
          '`GET /api/products` that failed with `503 Service Unavailable`',
          '`GET /api/products` that failed with status `0` after a network drop',
        ],
        why: 'A read that hit a temporary server or network problem can safely run again. A timed-out payment may have succeeded, so repeating it can charge twice; 4xx errors will fail the same way again.',
      },
      {
        key: 'filter',
        question:
          'A `retry({ count: 2, delay })` is added to every request in a service. Which errors should the `delay` function pass through immediately (no retry)?',
        options: [
          '`400 Bad Request`',
          '`403 Forbidden`',
          '`502 Bad Gateway`',
          '`503 Service Unavailable`',
          '`422 Unprocessable Entity`',
        ],
        correct: ['`400 Bad Request`', '`403 Forbidden`', '`422 Unprocessable Entity`'],
        why: 'Client errors (4xx) depend on the request, not on timing, so retrying only delays the error message. Gateway and availability errors (502, 503) are often temporary.',
      },
    ],
  ),
  ...outputFamily(
    'ng-http-states-retry',
    4,
    [
      '`retry({ count })` resubscribes, which runs the request again; count how many times the source is subscribed.',
    ],
    [
      {
        key: 'count',
        code: `import { HttpErrorResponse } from '@angular/common/http';
import { catchError, defer, of, retry, throwError } from 'rxjs';

let attempts = 0;
const request$ = defer(() => {
  attempts++;
  return throwError(() => new HttpErrorResponse({ status: 503 }));
});

request$
  .pipe(retry({ count: 2, delay: 10 }), catchError(() => of('fallback')))
  .subscribe((v) => console.log(v, attempts));`,
        output: 'fallback 3',
        why: 'One original attempt plus two retries makes three requests; after the last failure `catchError` supplies the fallback.',
      },
      {
        key: 'skip-4xx',
        code: `import { HttpErrorResponse } from '@angular/common/http';
import { catchError, defer, of, retry, throwError, timer } from 'rxjs';

let attempts = 0;
const request$ = defer(() => {
  attempts++;
  return throwError(() => new HttpErrorResponse({ status: 404 }));
});

request$
  .pipe(
    retry({
      count: 3,
      delay: (e: HttpErrorResponse) => (e.status >= 500 ? timer(10) : throwError(() => e)),
    }),
    catchError((e: HttpErrorResponse) => of('failed ' + e.status)),
  )
  .subscribe((v) => console.log(v, attempts));`,
        output: 'failed 404 1',
        why: 'The `delay` function decides per error: for a 404 it returns an error, which ends the retrying at once, so there is only one request.',
      },
      {
        key: 'recovers',
        code: `import { HttpErrorResponse } from '@angular/common/http';
import { defer, of, retry, throwError } from 'rxjs';

let attempts = 0;
const request$ = defer(() => {
  attempts++;
  return attempts < 2 ? throwError(() => new HttpErrorResponse({ status: 503 })) : of('ok');
});

request$.pipe(retry({ count: 3, delay: 10 })).subscribe({
  next: (v) => console.log(v, attempts),
  error: () => console.log('error', attempts),
});`,
        output: 'ok 2',
        why: 'The second attempt succeeds, so retrying stops there; the subscriber only sees the successful value.',
      },
    ],
  ),
  ...renderFamily(
    'ng-http-states-resource',
    4,
    '`httpResource` sends the request after the first change detection and exposes the outcome through `status()`, `value()` and `error()`.',
    [
      {
        key: 'resolved',
        question: renderQ('The request is answered from a timer, after the first render.'),
        code: backendApp({
          selector: 'app-resource-resolved',
          http: 'httpResource, provideHttpClient',
          noHttp: true,
          template:
            '<p>{{ user.status() }}</p> <p>{{ user.value()?.name }}</p> <p>{{ user.statusCode() }}</p>',
          fields: ["user = httpResource<{ name: string }>(() => '/api/me');"],
          body: ["setTimeout(() => this.backend.expectOne('/api/me').flush({ name: 'Ada' }));"],
        }),
        correct: 'resolved Ada 200',
        wrong: ['loading Ada 200', 'resolved Ada', 'idle Ada 200'],
        why: 'After the response arrives the status is `resolved`, `value()` holds the parsed body and `statusCode()` the HTTP status.',
      },
      {
        key: 'error',
        question: renderQ('The request is answered from a timer, after the first render.'),
        code: backendApp({
          selector: 'app-resource-error',
          http: 'httpResource, provideHttpClient',
          noHttp: true,
          template: `    @if (user.hasValue()) { <p>{{ user.value()?.name }}</p> }
    @else if (user.error()) { <p>Failed {{ user.statusCode() }}</p> }
    @else { <p>{{ user.status() }}</p> }`,
          fields: ["user = httpResource<{ name: string }>(() => '/api/me');"],
          body: [
            'setTimeout(() =>',
            "  this.backend.expectOne('/api/me').flush(null, { status: 503, statusText: 'Unavailable' }),",
            ');',
          ],
        }),
        correct: 'Failed 503',
        wrong: ['error', 'loading', 'Failed'],
        why: 'A failed request moves the resource to `error`: `hasValue()` is false, `error()` holds the `HttpErrorResponse` and `statusCode()` still reports 503.',
      },
      {
        key: 'idle',
        question: renderQ('Nothing is flushed.'),
        code: backendApp({
          selector: 'app-resource-idle',
          core: 'Component, inject, signal',
          http: 'httpResource, provideHttpClient',
          noHttp: true,
          template: '<p>{{ user.status() }}</p> <p>{{ user.isLoading() }}</p>',
          fields: [
            'id = signal<number | undefined>(undefined);',
            "user = httpResource<{ name: string }>(() => (this.id() ? '/api/users/' + this.id() : undefined));",
          ],
          body: [],
        }),
        correct: 'idle false',
        wrong: ['loading true', 'error false', 'resolved false'],
        why: 'When the URL function returns `undefined`, the resource stays `idle` and sends no request: a simple way to wait until an id is known.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-http-states-debug',
    4,
    'Trace every way the observable can end: a value, an error, or never.',
    [
      {
        key: 'spinner-forever',
        scenario:
          'Users report that the orders page sometimes shows its spinner forever. The console shows `GET /api/orders 504 (Gateway Timeout)`.',
        question: 'Which code explains it?',
        code: plain(`load() {
  this.loading.set(true);
  this.http.get<Order[]>('/api/orders').subscribe((orders) => {
    this.orders.set(orders);
    this.loading.set(false);
  });
}`),
        correct: 'There is no error handler, so on a 504 nothing resets `loading`',
        wrong: [
          'A 504 is retried forever by `HttpClient`, so the request never ends',
          '`loading.set(true)` must be called after `subscribe`, not before',
          'Signals set inside `subscribe` do not trigger change detection',
        ],
        why: 'Only the success path turns the spinner off. Handle errors too, or reset `loading` in `finalize` so every outcome ends the loading state.',
      },
      {
        key: 'html-200',
        scenario:
          'In production, `GET /api/config` fails with an `HttpErrorResponse` whose `status` is `200` and whose message says "Http failure during parsing". The network tab shows the response body starts with `<!doctype html>`.',
        question: 'What is going on?',
        correct:
          "The server returned the app's HTML page (for example a fallback route) instead of JSON, so parsing failed",
        wrong: [
          'The API returned JSON, but `HttpClient` cannot parse a 200 response without a type argument',
          'A status of 200 with an error means the browser blocked the request with CORS',
          'The response was too large, so `HttpClient` cut it off before parsing',
        ],
        why: 'A JSON request whose body is not valid JSON becomes an error even with status 200. Typically the web server answers unknown `/api` URLs with `index.html`: fix the URL or the server routing.',
      },
    ],
  ),
  ...outputFamily(
    'ng-http-states-catch-placement',
    5,
    ['An error ends the stream it reaches; where you catch it decides what keeps running.'],
    [
      {
        key: 'outer',
        code: `import { HttpErrorResponse } from '@angular/common/http';
import { catchError, from, of, switchMap, throwError } from 'rxjs';

const load = (id: number) =>
  id === 2 ? throwError(() => new HttpErrorResponse({ status: 500 })) : of('item ' + id);

from([1, 2, 3])
  .pipe(
    switchMap((id) => load(id)),
    catchError(() => of('failed')),
  )
  .subscribe((v) => console.log(v));`,
        output: 'item 1\nfailed',
        why: 'The error reaches the outer stream, so `catchError` replaces the whole rest of it with `failed`: id 3 is never loaded.',
      },
      {
        key: 'inner',
        code: `import { HttpErrorResponse } from '@angular/common/http';
import { catchError, from, of, switchMap, throwError } from 'rxjs';

const load = (id: number) =>
  id === 2 ? throwError(() => new HttpErrorResponse({ status: 500 })) : of('item ' + id);

from([1, 2, 3])
  .pipe(switchMap((id) => load(id).pipe(catchError(() => of('failed ' + id)))))
  .subscribe((v) => console.log(v));`,
        output: 'item 1\nfailed 2\nitem 3',
        why: 'Catching inside `switchMap` handles each request on its own, so the outer stream (for example a stream of clicks) keeps working after a failure.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-http-states-resource-value',
    5,
    'Check what reading `value()` does once the resource is in the `error` state.',
    [
      {
        key: 'template',
        question: `${BACKEND_NOTE} The request fails from a timer, after the first render. What happens?`,
        code: backendApp({
          selector: 'app-value-template',
          http: 'httpResource, provideHttpClient',
          noHttp: true,
          template: '<p>{{ user.value()?.name }}</p>',
          fields: ["user = httpResource<{ name: string }>(() => '/api/me');"],
          body: [
            'setTimeout(() =>',
            "  this.backend.expectOne('/api/me').flush(null, { status: 500, statusText: 'Error' }),",
            ');',
          ],
        }),
        component: 'App',
        error: 'Resource is currently in an error state',
        correct:
          'Rendering fails: reading `value()` throws once the resource is in the error state',
        wrong: [
          'The paragraph stays empty, because `value()` is `undefined` after an error',
          'The paragraph shows the error body returned by the server',
          'The resource retries the request until it succeeds',
        ],
        why: 'In the error state `value()` throws instead of returning `undefined`. Guard it with `hasValue()` or check `error()` first.',
      },
      {
        key: 'computed',
        question: `${BACKEND_NOTE} The request fails from a timer, after the first render. What happens?`,
        code: backendApp({
          selector: 'app-value-computed',
          core: 'Component, computed, inject',
          http: 'httpResource, provideHttpClient',
          noHttp: true,
          template: '<p>{{ title() }}</p>',
          fields: [
            "user = httpResource<{ name: string }>(() => '/api/me');",
            "title = computed(() => this.user.value()?.name ?? 'Guest');",
          ],
          body: [
            'setTimeout(() =>',
            "  this.backend.expectOne('/api/me').flush(null, { status: 500, statusText: 'Error' }),",
            ');',
          ],
        }),
        component: 'App',
        error: 'Resource is currently in an error state',
        correct: 'Rendering fails: the `computed` rethrows the error from `value()`',
        wrong: [
          'The page shows `Guest`, because the `??` fallback applies',
          'The page shows an empty paragraph',
          'The `computed` keeps its last value, which was `Guest`',
        ],
        why: 'The `??` only handles `undefined`; it cannot catch the error that `value()` throws, and a `computed` rethrows errors of its dependencies.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- ng-http-interceptors

const AUTH_BEFORE = `const auth: HttpInterceptorFn = (req, next) =>
  next(req.clone({ setHeaders: { Authorization: 'Bearer t0k3n' } }));`;

export const interceptors: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-http-interceptors-basics',
    1,
    'An interceptor sits between `HttpClient` and the backend, for every request.',
    [
      {
        key: 'what',
        question: 'What is a functional HTTP interceptor?',
        correct:
          'A function `(req, next)` that runs for every request and can change the request or the response',
        wrong: [
          'A component that shows a spinner while requests are running',
          'A service method that each component calls before using `HttpClient`',
          'A browser extension point that Angular registers with `fetch`',
        ],
        why: 'An `HttpInterceptorFn` receives the outgoing request and `next`, the rest of the chain. It returns the observable of events, usually `next(req)` or a modified version.',
      },
      {
        key: 'use',
        question: 'Which job is a good fit for an interceptor?',
        correct: 'Adding the `Authorization` header to every call to your own API',
        wrong: [
          'Choosing which employee a component should load',
          'Formatting dates in a component template',
          'Validating a form before the user submits it',
        ],
        why: 'Interceptors handle cross-cutting concerns of requests: auth headers, logging, error mapping, caching. Page-specific logic belongs in services and components.',
      },
    ],
  ),
  ...blankFamily(
    'ng-http-interceptors-write',
    2,
    'Requests are immutable: clone them with changes, then hand the clone to the next handler.',
    [
      {
        key: 'set-headers',
        prompt: 'Complete the interceptor that adds a header.',
        template: `import { HttpInterceptorFn } from '@angular/common/http';

export const tenantInterceptor: HttpInterceptorFn = (req, next) =>
  next(req.clone({ {{blank:option}}: { 'X-Tenant': 'acme' } }));`,
        blanks: { option: ['setHeaders'] },
        why: '`clone({ setHeaders })` copies the request and adds or replaces the given headers.',
      },
      {
        key: 'next',
        prompt: 'Complete the interceptor so the request continues to the backend.',
        template: `import { HttpInterceptorFn } from '@angular/common/http';

export const langInterceptor: HttpInterceptorFn = (req, next) => {
  const localized = req.clone({ setHeaders: { 'Accept-Language': 'de' } });
  return {{blank:call}};
};`,
        blanks: { call: ['next(localized)'] },
        why: 'The interceptor must return the observable from `next(...)` with the modified request; passing `req` would send the original without the header.',
      },
      {
        key: 'register',
        prompt:
          'Write the provider expression that registers `authInterceptor` with the HTTP client.',
        template: `import { ApplicationConfig } from '@angular/core';
import { HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';

const authInterceptor: HttpInterceptorFn = (req, next) => next(req);

export const appConfig: ApplicationConfig = {
  providers: [{{blank:provider}}],
};`,
        blanks: {
          provider: ['provideHttpClient(withInterceptors([authInterceptor]))'],
        },
        why: '`withInterceptors([...])` is the `provideHttpClient` feature for functional interceptors; they run in the order of the array.',
      },
    ],
  ),
  ...logsFamily(
    'ng-http-interceptors-clone',
    2,
    'Check what the request that reaches the backend actually contains.',
    [
      {
        key: 'discarded',
        question: logsQ(),
        code: backendApp({
          selector: 'app-clone-discarded',
          http: 'HttpClient, HttpInterceptorFn, provideHttpClient, withInterceptors',
          before: `const auth: HttpInterceptorFn = (req, next) => {
  req.clone({ setHeaders: { Authorization: 'Bearer t0k3n' } });
  return next(req);
};`,
          providers: 'provideHttpClient(withInterceptors([auth])), provideHttpClientTesting()',
          body: [
            "this.http.get('/api/orders').subscribe();",
            "console.log(this.backend.expectOne('/api/orders').request.headers.get('Authorization'));",
          ],
        }),
        component: 'App',
        correct: 'null',
        wrong: ['Bearer t0k3n', 'undefined', 'Bearer'],
        why: '`clone` returns a new request; the interceptor ignores it and passes the original `req` on, so no header is sent.',
      },
      {
        key: 'cloned',
        question: logsQ(),
        code: backendApp({
          selector: 'app-clone-cloned',
          http: 'HttpClient, HttpInterceptorFn, provideHttpClient, withInterceptors',
          before: AUTH_BEFORE,
          providers: 'provideHttpClient(withInterceptors([auth])), provideHttpClientTesting()',
          body: [
            "this.http.get('/api/orders').subscribe();",
            "console.log(this.backend.expectOne('/api/orders').request.headers.get('Authorization'));",
          ],
        }),
        component: 'App',
        correct: 'Bearer t0k3n',
        wrong: ['null', 'undefined', 't0k3n'],
        why: 'The interceptor passes the clone with the header to `next`, so the backend receives it.',
      },
      {
        key: 'params',
        question: logsQ(),
        code: backendApp({
          selector: 'app-clone-params',
          http: 'HttpClient, HttpInterceptorFn, provideHttpClient, withInterceptors',
          before: `const locale: HttpInterceptorFn = (req, next) =>
  next(req.clone({ setParams: { lang: 'en' } }));`,
          providers: 'provideHttpClient(withInterceptors([locale])), provideHttpClientTesting()',
          body: [
            "this.http.get('/api/products', { params: { page: 3 } }).subscribe();",
            "console.log(this.backend.expectOne((r) => r.url === '/api/products').request.urlWithParams);",
          ],
        }),
        component: 'App',
        correct: '/api/products?page=3&lang=en',
        wrong: ['/api/products?lang=en', '/api/products?page=3', '/api/products?lang=en&page=3'],
        why: '`setParams` adds parameters to the existing ones; the request keeps `page=3` and gets `lang=en` appended.',
      },
    ],
  ),
  ...logsFamily(
    'ng-http-interceptors-order',
    3,
    'Requests pass the interceptors in array order on the way out; responses pass them in reverse order on the way back.',
    [
      {
        key: 'auth-first',
        question: logsQ(),
        code: backendApp({
          selector: 'app-order-auth-first',
          http: 'HttpClient, HttpInterceptorFn, provideHttpClient, withInterceptors',
          before: `${AUTH_BEFORE}
const logger: HttpInterceptorFn = (req, next) => {
  console.log('logger sees auth', req.headers.has('Authorization'));
  return next(req);
};`,
          providers:
            'provideHttpClient(withInterceptors([auth, logger])), provideHttpClientTesting()',
          body: ["this.http.get('/api/orders').subscribe();"],
        }),
        component: 'App',
        correct: 'logger sees auth true',
        wrong: [
          'logger sees auth false',
          'logger sees auth null',
          'logger sees auth true, logger sees auth true',
        ],
        why: '`auth` comes first in the array, so `logger` receives the request after the header was added.',
      },
      {
        key: 'logger-first',
        question: logsQ(),
        code: backendApp({
          selector: 'app-order-logger-first',
          http: 'HttpClient, HttpInterceptorFn, provideHttpClient, withInterceptors',
          before: `${AUTH_BEFORE}
const logger: HttpInterceptorFn = (req, next) => {
  console.log('logger sees auth', req.headers.has('Authorization'));
  return next(req);
};`,
          providers:
            'provideHttpClient(withInterceptors([logger, auth])), provideHttpClientTesting()',
          body: ["this.http.get('/api/orders').subscribe();"],
        }),
        component: 'App',
        correct: 'logger sees auth false',
        wrong: [
          'logger sees auth true',
          'logger sees auth null',
          'logger sees auth false, logger sees auth true',
        ],
        why: '`logger` runs first and sees the original request; `auth` adds the header only afterwards, so the backend still gets it.',
      },
      {
        key: 'response',
        question: logsQ(),
        code: backendApp({
          selector: 'app-order-response',
          http: 'HttpClient, HttpInterceptorFn, HttpResponse, provideHttpClient, withInterceptors',
          imports: ["import { tap } from 'rxjs';"],
          before: `const named = (name: string): HttpInterceptorFn => (req, next) => {
  console.log(name + ' out');
  return next(req).pipe(tap((e) => { if (e instanceof HttpResponse) console.log(name + ' back'); }));
};`,
          providers:
            "provideHttpClient(withInterceptors([named('a'), named('b')])), provideHttpClientTesting()",
          body: [
            "this.http.get('/api/orders').subscribe();",
            "this.backend.expectOne('/api/orders').flush([]);",
          ],
        }),
        component: 'App',
        correct: 'a out, b out, b back, a back',
        wrong: [
          'a out, b out, a back, b back',
          'b out, a out, a back, b back',
          'a out, a back, b out, b back',
        ],
        why: 'Interceptors are nested: `a` wraps `b`, which wraps the backend. The response therefore reaches `b` before it reaches `a`.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-http-interceptors-compile',
    3,
    'An `HttpInterceptorFn` must return the observable of events, and requests are read-only.',
    [
      {
        key: 'no-return',
        code: `import { HttpInterceptorFn } from '@angular/common/http';

export const auth: HttpInterceptorFn = (req, next) => {
  next(req.clone({ setHeaders: { Authorization: 'Bearer t0k3n' } }));
};`,
        compiles: false,
        why: 'The block body has no `return`, so the function returns `void` instead of `Observable<HttpEvent<unknown>>`.',
      },
      {
        key: 'assign-headers',
        code: `import { HttpInterceptorFn } from '@angular/common/http';

export const auth: HttpInterceptorFn = (req, next) => {
  req.headers = req.headers.set('Authorization', 'Bearer t0k3n');
  return next(req);
};`,
        compiles: false,
        why: '`HttpRequest.headers` is read-only. Use `req.clone({ setHeaders: ... })` and pass the clone on.',
      },
      {
        key: 'inject',
        code: `import { Injectable, inject, signal } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';

@Injectable({ providedIn: 'root' })
export class Session { token = signal('t0k3n'); }

export const auth: HttpInterceptorFn = (req, next) => {
  const token = inject(Session).token();
  return next(req.clone({ setHeaders: { Authorization: 'Bearer ' + token } }));
};`,
        compiles: true,
        why: 'Functional interceptors run in an injection context, so they can call `inject()` directly.',
      },
      {
        key: 'number-header',
        code: `import { HttpInterceptorFn } from '@angular/common/http';

export const attempt: HttpInterceptorFn = (req, next) =>
  next(req.clone({ setHeaders: { 'X-Attempt': 1 } }));`,
        compiles: false,
        why: "Header values must be strings (or string arrays); write `String(1)` or `'1'`.",
      },
    ],
  ),
  ...blankFamily(
    'ng-http-interceptors-context-blank',
    3,
    'An `HttpContextToken` has a default; a request can set its own value, and the interceptor reads it.',
    [
      {
        key: 'read',
        prompt: 'Complete the interceptor so it skips requests that opt out.',
        template: `import { HttpContextToken, HttpInterceptorFn } from '@angular/common/http';

export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);

export const auth: HttpInterceptorFn = (req, next) => {
  if (req.context.{{blank:method}}(SKIP_AUTH)) return next(req);
  return next(req.clone({ setHeaders: { Authorization: 'Bearer t0k3n' } }));
};`,
        blanks: { method: ['get'] },
        why: "`req.context.get(token)` returns the value set for this request, or the token's default (`false` here).",
      },
      {
        key: 'set',
        prompt: 'Complete the call so the public endpoint is sent without the auth header.',
        template: `import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext, HttpContextToken } from '@angular/common/http';

export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);

@Injectable({ providedIn: 'root' })
export class StatusApi {
  private http = inject(HttpClient);
  status() {
    return this.http.get('/public/status', { context: new HttpContext().{{blank:method}}(SKIP_AUTH, true) });
  }
}`,
        blanks: { method: ['set'] },
        why: '`new HttpContext().set(token, value)` attaches the value to this request only; other requests keep the default.',
      },
    ],
  ),
  ...logsFamily(
    'ng-http-interceptors-events',
    4,
    'An interceptor sees every `HttpEvent` of the request, not only the final response.',
    [
      {
        key: 'every-event',
        question: logsQ(),
        code: backendApp({
          selector: 'app-events-every',
          http: 'HttpClient, HttpInterceptorFn, provideHttpClient, withInterceptors',
          imports: ["import { tap } from 'rxjs';"],
          before: `const logging: HttpInterceptorFn = (req, next) =>
  next(req).pipe(tap(() => console.log('event')));`,
          providers: 'provideHttpClient(withInterceptors([logging])), provideHttpClientTesting()',
          body: [
            "this.http.get('/api/orders').subscribe(() => console.log('body'));",
            "this.backend.expectOne('/api/orders').flush([]);",
          ],
        }),
        component: 'App',
        correct: 'event, event, body',
        wrong: ['event, body', 'body, event', 'event, body, event'],
        why: 'The interceptor stream carries the "sent" event first and then the response, so an unfiltered `tap` runs twice. `HttpClient` passes only the body to the component.',
      },
      {
        key: 'response-only',
        question: logsQ(),
        code: backendApp({
          selector: 'app-events-response',
          http: 'HttpClient, HttpInterceptorFn, HttpResponse, provideHttpClient, withInterceptors',
          imports: ["import { tap } from 'rxjs';"],
          before: `const logging: HttpInterceptorFn = (req, next) => {
  const started = req.method + ' ' + req.url;
  return next(req).pipe(
    tap((e) => { if (e instanceof HttpResponse) console.log(started, e.status); }),
  );
};`,
          providers: 'provideHttpClient(withInterceptors([logging])), provideHttpClientTesting()',
          body: [
            "this.http.post('/api/orders', { item: 'book' }).subscribe();",
            "this.backend.expectOne('/api/orders').flush({}, { status: 201, statusText: 'Created' });",
          ],
        }),
        component: 'App',
        correct: 'POST /api/orders 201',
        wrong: [
          'POST /api/orders 201, POST /api/orders 201',
          'POST /api/orders 0',
          'GET /api/orders 201',
        ],
        why: 'Filtering with `instanceof HttpResponse` logs once, when the response arrives, with its status.',
      },
    ],
  ),
  ...logsFamily(
    'ng-http-interceptors-errors',
    4,
    'What the interceptor returns from `catchError` is what the component receives.',
    [
      {
        key: 'mapped',
        question: logsQ(),
        code: backendApp({
          selector: 'app-errors-mapped',
          http: 'HttpClient, HttpErrorResponse, HttpInterceptorFn, provideHttpClient, withInterceptors',
          imports: ["import { catchError, throwError } from 'rxjs';"],
          before: `const errors: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    catchError((e: HttpErrorResponse) =>
      throwError(() => new Error(e.status === 401 ? 'Session expired' : 'Request failed')),
    ),
  );`,
          providers: 'provideHttpClient(withInterceptors([errors])), provideHttpClientTesting()',
          body: [
            "this.http.get('/api/orders').subscribe({ error: (e: Error) => console.log(e.message) });",
            "this.backend.expectOne('/api/orders').flush(null, { status: 401, statusText: 'Unauthorized' });",
          ],
        }),
        component: 'App',
        correct: 'Session expired',
        wrong: [
          'Request failed',
          'Unauthorized',
          'Http failure response for /api/orders: 401 Unauthorized',
        ],
        why: 'The interceptor replaces the `HttpErrorResponse` with its own `Error`, so every caller gets the same, user-friendly error.',
      },
      {
        key: 'swallowed',
        question: logsQ(),
        code: backendApp({
          selector: 'app-errors-swallowed',
          http: 'HttpClient, HttpInterceptorFn, provideHttpClient, withInterceptors',
          imports: ["import { EMPTY, catchError } from 'rxjs';"],
          before: `const errors: HttpInterceptorFn = (req, next) =>
  next(req).pipe(catchError(() => EMPTY));`,
          providers: 'provideHttpClient(withInterceptors([errors])), provideHttpClientTesting()',
          body: [
            "this.http.get('/api/orders').subscribe({",
            "  next: () => console.log('next'),",
            "  error: () => console.log('error'),",
            "  complete: () => console.log('complete'),",
            '});',
            "this.backend.expectOne('/api/orders').flush(null, { status: 500, statusText: 'Error' });",
          ],
        }),
        component: 'App',
        correct: 'complete',
        wrong: ['error', 'next, complete', 'error, complete'],
        why: 'Returning `EMPTY` hides the failure: the component sees a completion without a value and cannot show an error. Usually rethrow after handling.',
      },
      {
        key: 'logged-rethrown',
        question: logsQ(),
        code: backendApp({
          selector: 'app-errors-rethrown',
          http: 'HttpClient, HttpErrorResponse, HttpInterceptorFn, provideHttpClient, withInterceptors',
          imports: ["import { catchError, throwError } from 'rxjs';"],
          before: `const errors: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    catchError((e: HttpErrorResponse) => {
      console.log('report', e.status);
      return throwError(() => e);
    }),
  );`,
          providers: 'provideHttpClient(withInterceptors([errors])), provideHttpClientTesting()',
          body: [
            "this.http.get('/api/orders').subscribe({",
            "  error: (e: HttpErrorResponse) => console.log('component', e.status),",
            '});',
            "this.backend.expectOne('/api/orders').flush(null, { status: 404, statusText: 'Not Found' });",
          ],
        }),
        component: 'App',
        correct: 'report 404, component 404',
        wrong: ['report 404', 'component 404, report 404', 'component 404'],
        why: 'The interceptor sees the error first (it is closer to the backend), reports it and rethrows the same error, which then reaches the component.',
      },
    ],
  ),
  ...logsFamily(
    'ng-http-interceptors-context',
    4,
    'A context token travels with one request and lets an interceptor change its behavior for that request.',
    [
      {
        key: 'skip-auth',
        question: logsQ(),
        code: backendApp({
          selector: 'app-context-skip',
          http: 'HttpClient, HttpContext, HttpContextToken, HttpInterceptorFn, provideHttpClient, withInterceptors',
          before: `const SKIP_AUTH = new HttpContextToken<boolean>(() => false);
const auth: HttpInterceptorFn = (req, next) =>
  req.context.get(SKIP_AUTH)
    ? next(req)
    : next(req.clone({ setHeaders: { Authorization: 'Bearer t0k3n' } }));`,
          providers: 'provideHttpClient(withInterceptors([auth])), provideHttpClientTesting()',
          body: [
            "this.http.get('/api/orders').subscribe();",
            "this.http.get('/public/status', { context: new HttpContext().set(SKIP_AUTH, true) }).subscribe();",
            "const orders = this.backend.expectOne('/api/orders').request;",
            "const status = this.backend.expectOne('/public/status').request;",
            "console.log(orders.headers.has('Authorization'), status.headers.has('Authorization'));",
          ],
        }),
        component: 'App',
        correct: 'true false',
        wrong: ['true true', 'false false', 'false true'],
        why: 'The token defaults to `false`, so ordinary requests get the header; only the request that set `SKIP_AUTH` to `true` goes out without it.',
      },
      {
        key: 'retry-count',
        question: logsQ(),
        code: backendApp({
          selector: 'app-context-retries',
          http: 'HttpClient, HttpContext, HttpContextToken, HttpInterceptorFn, provideHttpClient, withInterceptors',
          imports: ["import { retry } from 'rxjs';"],
          before: `const RETRIES = new HttpContextToken<number>(() => 0);
const retrying: HttpInterceptorFn = (req, next) => next(req).pipe(retry(req.context.get(RETRIES)));`,
          providers: 'provideHttpClient(withInterceptors([retrying])), provideHttpClientTesting()',
          body: [
            "this.http.get('/api/report', { context: new HttpContext().set(RETRIES, 2) })",
            "  .subscribe({ error: () => console.log('failed') });",
            'let attempts = 0;',
            "for (let open = this.backend.match('/api/report'); open.length; open = this.backend.match('/api/report')) {",
            '  attempts++;',
            "  open[0].flush(null, { status: 503, statusText: 'Unavailable' });",
            '}',
            "console.log('attempts', attempts);",
          ],
        }),
        component: 'App',
        correct: 'failed, attempts 3',
        wrong: ['failed, attempts 2', 'failed, attempts 1', 'attempts 3, failed'],
        why: 'This request sets the token to 2, so the interceptor retries twice: three requests in total, then the error reaches the component during the last flush.',
      },
    ],
  ),
  ...logsFamily(
    'ng-http-interceptors-cache',
    5,
    'An interceptor may answer without calling `next`; then no request reaches the backend.',
    [
      {
        key: 'hit',
        question: logsQ(),
        code: backendApp({
          selector: 'app-cache-hit',
          http: 'HttpClient, HttpInterceptorFn, HttpResponse, provideHttpClient, withInterceptors',
          imports: ["import { of, tap } from 'rxjs';"],
          before: `const cache = new Map<string, HttpResponse<unknown>>();
const caching: HttpInterceptorFn = (req, next) => {
  const hit = cache.get(req.urlWithParams);
  if (hit) return of(hit);
  return next(req).pipe(tap((e) => { if (e instanceof HttpResponse) cache.set(req.urlWithParams, e); }));
};`,
          providers: 'provideHttpClient(withInterceptors([caching])), provideHttpClientTesting()',
          body: [
            "this.http.get<number>('/api/rate').subscribe((r) => console.log('rate', r));",
            "this.backend.expectOne('/api/rate').flush(1.1);",
            "this.http.get<number>('/api/rate').subscribe((r) => console.log('rate', r));",
            "console.log('open', this.backend.match('/api/rate').length);",
          ],
        }),
        component: 'App',
        correct: 'rate 1.1, rate 1.1, open 0',
        wrong: ['rate 1.1, open 1', 'rate 1.1, open 0, rate 1.1', 'rate 1.1, rate 1.1, open 1'],
        why: 'The second request finds the cached response and returns it with `of(...)` synchronously, without calling `next`, so the backend sees nothing.',
      },
      {
        key: 'miss',
        question: logsQ(),
        code: backendApp({
          selector: 'app-cache-miss',
          http: 'HttpClient, HttpInterceptorFn, HttpResponse, provideHttpClient, withInterceptors',
          imports: ["import { of, tap } from 'rxjs';"],
          before: `const cache = new Map<string, HttpResponse<unknown>>();
const caching: HttpInterceptorFn = (req, next) => {
  const hit = cache.get(req.urlWithParams);
  if (hit) return of(hit);
  return next(req).pipe(tap((e) => { if (e instanceof HttpResponse) cache.set(req.urlWithParams, e); }));
};`,
          providers: 'provideHttpClient(withInterceptors([caching])), provideHttpClientTesting()',
          body: [
            "this.http.get<number>('/api/rate', { params: { cur: 'usd' } }).subscribe((r) => console.log('rate', r));",
            "this.backend.expectOne('/api/rate?cur=usd').flush(1.1);",
            "this.http.get<number>('/api/rate', { params: { cur: 'gbp' } }).subscribe((r) => console.log('rate', r));",
            "console.log('open', this.backend.match((r) => r.url === '/api/rate').length);",
          ],
        }),
        component: 'App',
        correct: 'rate 1.1, open 1',
        wrong: ['rate 1.1, rate 1.1, open 0', 'rate 1.1, rate 1.1, open 1', 'open 1, rate 1.1'],
        why: 'The cache key includes the query string, so the `gbp` request is a miss and goes to the backend, where it waits for a response.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-http-interceptors-design',
    5,
    'Think about which requests pass through the interceptor, including the ones it makes itself.',
    [
      {
        key: 'third-party',
        scenario:
          "An auth interceptor adds `Authorization: Bearer <token>` to every request. The app also calls a public maps API on another domain, and a security review flags that your users' tokens are sent there.",
        question: 'What is the best fix?',
        correct:
          'Add the header only when `req.url` points at your own API (for example a configured base URL)',
        wrong: [
          'Remove the token from the header after the maps response arrives',
          'Call the maps API with `fetch` so the interceptor cannot see it',
          'Register the auth interceptor last so it runs after the maps request',
        ],
        why: 'Interceptors see every `HttpClient` request. Restrict credentials to the origins that need them; the order of interceptors does not change which requests pass through.',
      },
      {
        key: 'refresh-loop',
        scenario:
          "On a `401`, an interceptor calls `inject(HttpClient).post('/api/token/refresh')` and retries the original request. When the refresh token is also expired, the browser fires refresh requests in an endless loop.",
        question: 'Why, and what fixes it?',
        correct:
          'The refresh call passes through the same interceptor; mark it with an `HttpContext` token and let it fail normally',
        wrong: [
          'Interceptors retry every request three times; set `retry(0)` on the refresh call',
          '`inject(HttpClient)` inside an interceptor creates a second client without interceptors; use a service',
          'The `401` is cached by the browser; add a `Cache-Control` header to the refresh call',
        ],
        why: 'Requests made from inside an interceptor go through the whole chain again. A context token (or a check on the URL) stops the interceptor from handling its own refresh request.',
      },
      {
        key: 'class-interceptors',
        scenario:
          'A migrated app uses `provideHttpClient(withInterceptors([authInterceptor]))`. A legacy `LoggingInterceptor` class is still registered with `{ provide: HTTP_INTERCEPTORS, useClass: LoggingInterceptor, multi: true }`, but it never runs.',
        question: 'What is missing?',
        correct:
          '`withInterceptorsFromDi()` in `provideHttpClient(...)`, which enables class interceptors from `HTTP_INTERCEPTORS`',
        wrong: [
          "`@Injectable({ providedIn: 'root' })` on the `LoggingInterceptor` class",
          'Moving the class into the `withInterceptors([...])` array next to the function',
          'Importing `HttpClientModule`, which is required for every interceptor',
        ],
        why: '`provideHttpClient` only reads the legacy `HTTP_INTERCEPTORS` token when you add `withInterceptorsFromDi()`. Converting the class to a functional interceptor is the long-term fix.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- ng-http-testing

/** A service under test and a test written as a component, so it can run here. */
const EMPLOYEE_SERVICE = `interface Employee { id: number; name: string }

@Injectable({ providedIn: 'root' })
export class EmployeeService {
  private http = inject(HttpClient);
  list(page = 1) {
    return this.http.get<Employee[]>('/api/employees', { params: { page } });
  }
  create(name: string) {
    return this.http.post<Employee>('/api/employees', { name });
  }
}`;

const testQ = (extra = '') =>
  `This test is written as a component so it can run here; in a spec you would get the same objects with \`TestBed.inject\`.${extra ? ` ${extra}` : ''} What does the console show once \`App\` has rendered? (Lines separated by commas.)`;

const serviceTest = (selector: string, body: readonly string[], extra: Partial<BackendApp> = {}) =>
  backendApp({
    selector,
    core: 'Component, Injectable, inject',
    before: EMPLOYEE_SERVICE,
    noHttp: true,
    fields: ['private service = inject(EmployeeService);'],
    body,
    ...extra,
  });

export const httpTesting: readonly QuestionSource[] = [
  ...blankFamily(
    'ng-http-testing-setup',
    1,
    'A test needs `HttpClient` configured as usual plus the testing backend that records requests instead of sending them.',
    [
      {
        key: 'provider',
        prompt: 'Complete the providers of an HTTP test.',
        template: `import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

TestBed.configureTestingModule({
  providers: [provideHttpClient(), {{blank:testing}}()],
});
const httpTesting = TestBed.inject(HttpTestingController);`,
        blanks: { testing: ['provideHttpClientTesting'] },
        why: '`provideHttpClientTesting()` replaces the real backend, so requests are recorded and answered by the test.',
      },
      {
        key: 'controller',
        prompt: 'Get the object that lets the test inspect and answer requests.',
        template: `import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

TestBed.configureTestingModule({
  providers: [provideHttpClient(), provideHttpClientTesting()],
});
const httpTesting = TestBed.inject({{blank:token}});`,
        blanks: { token: ['HttpTestingController'] },
        why: '`HttpTestingController` finds pending requests (`expectOne`, `match`) and checks that none are left (`verify`).',
      },
    ],
  ),
  ...choiceFamilyFor(
    'ng-http-testing-controller',
    1,
    'Each `HttpTestingController` and `TestRequest` method has one job in the test.',
    [
      {
        key: 'verify',
        question: 'Why do many HTTP tests call `httpTesting.verify()` in `afterEach`?',
        correct: 'To fail the test if a request was made that the test never expected or answered',
        wrong: [
          'To send all pending requests to the real server',
          'To reset the `HttpClient` cache between tests',
          'To check that the response bodies match the TypeScript types',
        ],
        why: '`verify()` throws when requests are still open, catching extra or unexpected calls the test did not account for.',
      },
      {
        key: 'flush',
        question: 'What does `req.flush(body)` do on a `TestRequest`?',
        correct:
          'Answers the request with `body` as a successful response, delivered to the subscriber immediately',
        wrong: [
          'Sends the request to the server and waits for the real response',
          'Removes the request without answering it',
          'Checks that the request body equals `body`',
        ],
        why: '`flush` completes the request with the given body (status 200 unless you pass another), synchronously.',
      },
    ],
  ),
  ...logsFamily(
    'ng-http-testing-flush',
    2,
    "The flushed body goes through the service's operators before the test's subscriber sees it.",
    [
      {
        key: 'mapped',
        question: testQ(),
        code: serviceTest('app-test-flush-mapped', [
          'this.service.list().subscribe((list) => console.log(list.length, list[0].name));',
          "this.backend.expectOne('/api/employees?page=1').flush([",
          "  { id: 1, name: 'Ada' },",
          "  { id: 2, name: 'Linus' },",
          ']);',
        ]),
        component: 'App',
        correct: '2 Ada',
        wrong: ['0 undefined', '1 Ada', '2 Linus'],
        why: '`flush` delivers the array as the response body, so the subscriber receives both employees at once.',
      },
      {
        key: 'error-status',
        question: testQ(),
        code: serviceTest(
          'app-test-flush-error',
          [
            "this.service.create('Ada').subscribe({",
            "  next: () => console.log('created'),",
            '  error: (e: HttpErrorResponse) => console.log(e.status, e.error.code),',
            '});',
            "this.backend.expectOne('/api/employees').flush(",
            "  { code: 'DUPLICATE' },",
            "  { status: 409, statusText: 'Conflict' },",
            ');',
          ],
          { http: 'HttpClient, HttpErrorResponse, provideHttpClient' },
        ),
        component: 'App',
        correct: '409 DUPLICATE',
        wrong: ['created', '409 undefined', '200 DUPLICATE'],
        why: 'Flushing with an error status turns the response into an `HttpErrorResponse`; the body becomes its `error` property.',
      },
      {
        key: 'second-page',
        question: testQ(),
        code: serviceTest('app-test-flush-page', [
          'this.service.list(2).subscribe((list) => console.log(list.length));',
          "const req = this.backend.expectOne('/api/employees?page=2');",
          'req.flush([]);',
          "console.log(req.request.params.get('page'));",
        ]),
        component: 'App',
        correct: '0, 2',
        wrong: ['2, 0', '0, null', '0, 1'],
        why: 'The subscriber runs during `flush`, so its line comes first; the request object still shows the `page` parameter the service sent.',
      },
    ],
  ),
  ...logsFamily(
    'ng-http-testing-inspect',
    2,
    '`req.request` is the `HttpRequest` the service sent: assert on its method, URL, parameters and body.',
    [
      {
        key: 'post',
        question: testQ(),
        code: serviceTest('app-test-inspect-post', [
          "this.service.create('Ada').subscribe();",
          "const req = this.backend.expectOne({ method: 'POST', url: '/api/employees' });",
          'console.log(req.request.method, req.request.body.name);',
        ]),
        component: 'App',
        correct: 'POST Ada',
        wrong: ['GET Ada', 'POST undefined', 'POST {"name":"Ada"}'],
        why: "The `TestRequest` exposes the request object: here a `POST` whose body is the object `{ name: 'Ada' }`.",
      },
      {
        key: 'url-parts',
        question: testQ(),
        code: serviceTest('app-test-inspect-url', [
          'this.service.list(3).subscribe();',
          "const req = this.backend.expectOne((r) => r.url === '/api/employees');",
          'console.log(req.request.url, req.request.urlWithParams);',
        ]),
        component: 'App',
        correct: '/api/employees /api/employees?page=3',
        wrong: [
          '/api/employees?page=3 /api/employees?page=3',
          '/api/employees /api/employees',
          '/api/employees?page=3 /api/employees',
        ],
        why: '`url` is the path without the query; `urlWithParams` includes the serialized parameters.',
      },
      {
        key: 'count',
        question: testQ(),
        code: serviceTest('app-test-inspect-count', [
          'this.service.list(1).subscribe();',
          'this.service.list(2).subscribe();',
          "const reqs = this.backend.match((r) => r.url === '/api/employees');",
          "console.log(reqs.length, reqs.map((r) => r.request.params.get('page')).join(' '));",
        ]),
        component: 'App',
        correct: '2 1 2',
        wrong: ['1 2', '2 2 1', '1 1'],
        why: '`match` returns every open request that matches, in the order they were made, without failing on more than one.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-http-testing-expect-fails',
    3,
    '`expectOne` demands exactly one matching open request; `verify` demands none left over.',
    [
      {
        key: 'not-subscribed',
        question: `${testQ().replace(/ What does .*$/, '')} What happens when \`App\` is rendered?`,
        code: serviceTest('app-test-fail-none', [
          "this.service.create('Ada');",
          "this.backend.expectOne('/api/employees').flush({ id: 1, name: 'Ada' });",
        ]),
        component: 'App',
        error: 'found none',
        correct: '`expectOne` throws: no request was made because nothing subscribed',
        wrong: [
          'The test passes and the employee is created',
          '`flush` throws because the body has the wrong type',
          '`expectOne` returns `null` and the test passes silently',
        ],
        why: '`create` returns a cold observable; without `subscribe` no request exists, so `expectOne` fails with "found none".',
      },
      {
        key: 'two-requests',
        question: `${testQ().replace(/ What does .*$/, '')} What happens when \`App\` is rendered?`,
        code: serviceTest('app-test-fail-two', [
          'const page$ = this.service.list();',
          'page$.subscribe();',
          'page$.subscribe();',
          "this.backend.expectOne('/api/employees?page=1').flush([]);",
        ]),
        component: 'App',
        error: 'found 2 requests',
        correct: '`expectOne` throws because two matching requests are open',
        wrong: [
          '`expectOne` answers the first request and the second one stays open',
          'Both subscribers receive the empty list',
          'The second `subscribe` throws because the request is already running',
        ],
        why: 'Each subscription sends a request. `expectOne` requires exactly one match; use `match` when several are expected.',
      },
      {
        key: 'verify',
        question: `${testQ().replace(/ What does .*$/, '')} What happens when \`App\` is rendered?`,
        code: serviceTest('app-test-fail-verify', [
          'this.service.list().subscribe();',
          "this.service.create('Ada').subscribe();",
          "this.backend.expectOne('/api/employees?page=1').flush([]);",
          'this.backend.verify();',
        ]),
        component: 'App',
        error: 'Expected no open requests',
        correct: '`verify` throws because the `POST` was never answered',
        wrong: [
          'The test passes: `verify` only checks requests that were flushed',
          '`expectOne` throws because two requests target `/api/employees`',
          '`verify` answers the open `POST` with an empty body',
        ],
        why: '`verify` fails while any request is still open. Here the `POST` is pending; `expectOne` matched only the `GET`, whose URL includes `?page=1`.',
      },
    ],
  ),
  ...logsFamily(
    'ng-http-testing-provider-order',
    3,
    'Later providers override earlier ones for the same token; both functions provide the backend.',
    [
      {
        key: 'wrong-order',
        question: testQ(),
        code: backendApp({
          selector: 'app-test-order-wrong',
          providers: 'provideHttpClientTesting(), provideHttpClient()',
          body: [
            "this.http.get('/api/employees').subscribe({",
            "  next: () => console.log('loaded'),",
            "  error: (e) => console.log('error', e.status),",
            '});',
            "console.log('recorded', this.backend.match('/api/employees').length);",
          ],
        }),
        component: 'App',
        correct: 'recorded 0, error 0',
        wrong: ['recorded 1', 'recorded 1, loaded', 'error 0, recorded 1'],
        why: '`provideHttpClient()` after the testing providers puts the real fetch backend back. The request goes to the network (which fails here) and the testing controller records nothing.',
      },
      {
        key: 'right-order',
        question: testQ(),
        code: backendApp({
          selector: 'app-test-order-right',
          providers: 'provideHttpClient(), provideHttpClientTesting()',
          body: [
            "this.http.get('/api/employees').subscribe({",
            "  next: () => console.log('loaded'),",
            "  error: (e) => console.log('error', e.status),",
            '});',
            "console.log('recorded', this.backend.match('/api/employees').length);",
          ],
        }),
        component: 'App',
        correct: 'recorded 1',
        wrong: ['recorded 0, error 0', 'recorded 1, loaded', 'loaded, recorded 1'],
        why: 'With `provideHttpClientTesting()` last, the testing backend records the request. `match` returns it without answering, so neither callback runs.',
      },
    ],
  ),
  ...logsFamily(
    'ng-http-testing-network',
    3,
    '`req.error(...)` simulates a failure without an HTTP response; its options can still set a status.',
    [
      {
        key: 'progress-event',
        question: testQ(),
        code: serviceTest(
          'app-test-network-event',
          [
            'this.service.list().subscribe({',
            '  error: (e: HttpErrorResponse) => console.log(e.status, e.error.type),',
            '});',
            "this.backend.expectOne('/api/employees?page=1').error(new ProgressEvent('error'));",
          ],
          { http: 'HttpClient, HttpErrorResponse, provideHttpClient' },
        ),
        component: 'App',
        correct: '0 error',
        wrong: ['500 error', '0 undefined', '404 error'],
        why: 'Without options, `error()` produces status `0` (no response), and `e.error` is the `ProgressEvent` you passed.',
      },
      {
        key: 'with-status',
        question: testQ(),
        code: serviceTest(
          'app-test-network-status',
          [
            'this.service.list().subscribe({',
            '  error: (e: HttpErrorResponse) => console.log(e.status, e.statusText),',
            '});',
            "this.backend.expectOne('/api/employees?page=1').error(new ProgressEvent('timeout'), {",
            "  status: 504, statusText: 'Gateway Timeout',",
            '});',
          ],
          { http: 'HttpClient, HttpErrorResponse, provideHttpClient' },
        ),
        component: 'App',
        correct: '504 Gateway Timeout',
        wrong: ['0 Gateway Timeout', '0 timeout', '504 timeout'],
        why: 'The second argument of `error()` sets the status and status text of the resulting `HttpErrorResponse`.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-http-testing-matchers',
    4,
    'A string or `{ method, url }` matcher compares the full URL with its query string, and the method exactly.',
    [
      {
        key: 'query-string',
        question: `${testQ().replace(/ What does .*$/, '')} What happens when \`App\` is rendered?`,
        code: serviceTest('app-test-match-query', [
          'this.service.list(2).subscribe();',
          "this.backend.expectOne('/api/employees').flush([]);",
        ]),
        component: 'App',
        error: 'found none',
        correct:
          '`expectOne` throws: the request URL is `/api/employees?page=2`, which a string does not match',
        wrong: [
          'The test passes: `expectOne` ignores query parameters',
          '`flush` throws because the list is empty',
          '`expectOne` matches, but the subscriber receives `null`',
        ],
        why: "URL matchers compare `urlWithParams`. Match `/api/employees?page=2`, or use a function such as `(r) => r.url === '/api/employees'`.",
      },
      {
        key: 'method',
        question: `${testQ().replace(/ What does .*$/, '')} What happens when \`App\` is rendered?`,
        code: serviceTest('app-test-match-method', [
          "this.service.create('Ada').subscribe();",
          "this.backend.expectOne({ method: 'PUT', url: '/api/employees' }).flush({ id: 1, name: 'Ada' });",
        ]),
        component: 'App',
        error: 'found none',
        correct: '`expectOne` throws: the service sent a `POST`, not a `PUT`',
        wrong: [
          'The test passes: the method is only checked by `verify`',
          'The request is answered, because the URLs match',
          '`flush` throws because a `PUT` cannot have a body',
        ],
        why: 'With `{ method, url }` both must match. This is how a test catches a service that uses the wrong HTTP method.',
      },
    ],
  ),
  ...logsFamily(
    'ng-http-testing-retry',
    4,
    'Each retry is a new request: the test must answer them one after another.',
    [
      {
        key: 'retry-succeeds',
        question: testQ(),
        code: backendApp({
          selector: 'app-test-retry-ok',
          imports: ["import { retry } from 'rxjs';"],
          body: [
            "this.http.get<string[]>('/api/tags').pipe(retry(1)).subscribe({",
            "  next: (tags) => console.log('tags', tags.length),",
            "  error: () => console.log('failed'),",
            '});',
            "this.backend.expectOne('/api/tags').flush(null, { status: 500, statusText: 'Error' });",
            "this.backend.expectOne('/api/tags').flush(['a', 'b']);",
          ],
        }),
        component: 'App',
        correct: 'tags 2',
        wrong: ['failed', 'failed, tags 2', 'tags 0'],
        why: 'The 500 triggers the retry, which sends a second request; the test answers it with data, so the subscriber only sees success.',
      },
      {
        key: 'retry-exhausted',
        question: testQ(),
        code: backendApp({
          selector: 'app-test-retry-fail',
          imports: ["import { retry } from 'rxjs';"],
          body: [
            "this.http.get<string[]>('/api/tags').pipe(retry(1)).subscribe({",
            "  next: (tags) => console.log('tags', tags.length),",
            "  error: (e) => console.log('failed', e.status),",
            '});',
            "this.backend.expectOne('/api/tags').flush(null, { status: 500, statusText: 'Error' });",
            "this.backend.expectOne('/api/tags').flush(null, { status: 503, statusText: 'Unavailable' });",
            "console.log('open', this.backend.match('/api/tags').length);",
          ],
        }),
        component: 'App',
        correct: 'failed 503, open 0',
        wrong: ['failed 500, open 0', 'failed 503, open 1', 'open 0, failed 503'],
        why: '`retry(1)` allows one extra attempt. The second failure is passed on, with the last status, and no further request is made.',
      },
    ],
  ),
  ...logsFamily(
    'ng-http-testing-cancel',
    5,
    'Unsubscribing (for example through `switchMap`) cancels a request, but the controller still remembers it.',
    [
      {
        key: 'switch-map',
        question: testQ(),
        code: backendApp({
          selector: 'app-test-cancel-switch',
          imports: ["import { Subject, switchMap } from 'rxjs';"],
          body: [
            'const terms = new Subject<string>();',
            "terms.pipe(switchMap((q) => this.http.get<string[]>('/api/search', { params: { q } })))",
            "  .subscribe((hits) => console.log(hits.join(' ')));",
            "terms.next('ang');",
            "terms.next('angular');",
            "const reqs = this.backend.match((r) => r.url === '/api/search');",
            "console.log(reqs.map((r) => r.cancelled).join(' '));",
            "reqs[1].flush(['angular', 'angularjs']);",
          ],
        }),
        component: 'App',
        correct: 'true false, angular angularjs',
        wrong: ['false false, angular angularjs', 'false true, angular angularjs', 'true false'],
        why: 'The second term makes `switchMap` unsubscribe from the first request, which is marked `cancelled`; only the second one can still be answered.',
      },
      {
        key: 'verify-cancelled',
        question: testQ(),
        code: backendApp({
          selector: 'app-test-cancel-verify',
          body: [
            "const sub = this.http.get('/api/report').subscribe();",
            'sub.unsubscribe();',
            'try {',
            '  this.backend.verify();',
            "  console.log('verified');",
            '} catch {',
            "  console.log('verify failed');",
            '}',
            'this.backend.verify({ ignoreCancelled: true });',
            "console.log('ignored');",
          ],
        }),
        component: 'App',
        correct: 'verify failed, ignored',
        wrong: ['verified, ignored', 'verify failed', 'verified'],
        why: "A cancelled request stays in the controller's list, so a plain `verify()` still fails; `{ ignoreCancelled: true }` skips it.",
      },
    ],
  ),
  ...logsFamily(
    'ng-http-testing-resource',
    5,
    '`httpResource` does not send its request in the constructor; it waits for the first change detection, and its signals update asynchronously.',
    [
      {
        key: 'timing',
        question: testQ(),
        code: backendApp({
          selector: 'app-test-resource-timing',
          http: 'httpResource, provideHttpClient',
          noHttp: true,
          template: '<p>{{ user.value()?.name }}</p>',
          fields: ["user = httpResource<{ name: string }>(() => '/api/me');"],
          body: [
            "console.log('constructor', this.backend.match('/api/me').length);",
            'setTimeout(() => {',
            "  const open = this.backend.match('/api/me');",
            "  console.log('later', open.length);",
            "  open[0]?.flush({ name: 'Ada' });",
            '});',
          ],
        }),
        component: 'App',
        correct: 'constructor 0, later 1',
        wrong: ['constructor 1, later 1', 'constructor 0, later 0', 'constructor 1, later 2'],
        why: 'The resource issues the request from an effect after the component is created. In a spec, run change detection (for example `await fixture.whenStable()` or `TestBed.tick()`) before `expectOne`.',
      },
      {
        key: 'status-after-flush',
        question: testQ(),
        code: backendApp({
          selector: 'app-test-resource-status',
          http: 'httpResource, provideHttpClient',
          noHttp: true,
          template: '<p>{{ user.value()?.name }}</p>',
          fields: ["user = httpResource<{ name: string }>(() => '/api/me');"],
          body: [
            'setTimeout(() => {',
            "  this.backend.expectOne('/api/me').flush({ name: 'Ada' });",
            "  console.log('right after flush', this.user.status());",
            "  setTimeout(() => console.log('later', this.user.status(), this.user.value()?.name));",
            '});',
          ],
        }),
        component: 'App',
        correct: 'right after flush loading, later resolved Ada',
        wrong: [
          'right after flush resolved, later resolved Ada',
          'right after flush idle, later resolved Ada',
          'right after flush loading, later loading',
        ],
        why: 'Unlike a plain subscription, the resource applies the response asynchronously. A spec must let the app settle (for example `await fixture.whenStable()`) before asserting on its signals.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-http-testing-debug',
    5,
    'Remember that the testing backend answers only when the test calls `flush`, and that requests start only on subscription.',
    [
      {
        key: 'await-before-flush',
        scenario: 'A spec times out after five seconds.',
        question: 'What is wrong?',
        code: plain(`it('loads employees', async () => {
  const employees = await firstValueFrom(service.list());
  httpTesting.expectOne('/api/employees?page=1').flush([{ id: 1, name: 'Ada' }]);
  expect(employees.length).toBe(1);
});`),
        correct:
          'The test awaits the response before it flushes the request, so the promise never resolves',
        wrong: [
          '`firstValueFrom` does not subscribe, so no request is made',
          '`expectOne` needs the full URL including the host name',
          'The testing backend answers after five seconds unless `flush` is called earlier',
        ],
        why: 'The testing backend never answers on its own. Start the request (keep the promise), flush it, and then await the result.',
      },
      {
        key: 'green-but-wrong',
        scenario:
          "A spec subscribes to `service.list()`, calls `expectOne((r) => r.url.includes('employees'))`, flushes a list and checks the result. It passes, yet in production the service calls `/api/employes` (a typo) and gets 404s.",
        question: 'How should the test have caught this?',
        correct: 'Match the exact URL (and method) the API expects instead of a loose predicate',
        wrong: [
          'Call `verify()` before `expectOne` to check the URL',
          'Flush with status 404 so that the test fails',
          'Use `match` instead of `expectOne`, which also checks the URL',
        ],
        why: "A predicate like `includes('employees')` matches the typo too. Asserting the exact `url` (or `{ method, url }`) turns the request itself into part of the test.",
      },
      {
        key: 'real-network',
        scenario:
          'A spec fails with `Expected one matching request for criteria "Match URL: /api/employees?page=1", found none.` The service clearly subscribes, and the test setup is `providers: [provideHttpClientTesting(), provideHttpClient()]`.',
        question: 'What is the cause?',
        correct:
          '`provideHttpClient()` comes last and restores the real backend, so the request bypasses the testing controller',
        wrong: [
          '`provideHttpClientTesting()` must be imported from `@angular/core/testing`',
          'The service must be provided in the test, not in root, for requests to be recorded',
          '`expectOne` must be called before the service subscribes',
        ],
        why: 'Providers registered later win. Put `provideHttpClientTesting()` after `provideHttpClient(...)` so the testing backend replaces the real one.',
      },
    ],
  ),
];
