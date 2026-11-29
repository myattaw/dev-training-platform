import type { WebChallengeSource, WebImplementationGuide, WebTest } from '@pracstack/content-model';
import { angularImplementation } from '../angular';
import { challengeDir, readMutants, type Mutant } from '../helpers';
import { topics } from '../references/angular';
import * as ui from '../ui';
import { fill, items, label, press, role, see, step, text, uiTest, wait, waitForApi } from '../ui';

/**
 * Autocomplete Search (Angular, medium): an RxJS pipeline from a form control
 * to the API: debounceTime, distinctUntilChanged, short queries ignored,
 * switchMap (stale responses cancelled) and catchError inside the switch so
 * one failure does not end the search. Real time: debounce 300 ms, API 400 ms.
 */
const dir = challengeDir(import.meta.url);

const SEARCH = label('Search people');
const RESULTS = items('Results');
const SEARCHING = text('Searching…');
const ALERT = role('alert');
const ERROR_TEXT = 'The search failed. Please try again.';
const PEOPLE = { method: 'GET', path: '/api/people' } as const;
const forQuery = (q: string, extra: { aborted?: boolean } = {}) => ({
  ...PEOPLE,
  query: { q },
  ...extra,
});
/** Types like a person: one key every `delayMs`. */
const typeIn = (value: string, delayMs = 30) => ui.type(SEARCH, value, delayMs);
/** Long enough for the 300 ms debounce, too short for the 400 ms API answer. */
const PAUSE = 450;

const person = (id: number, name: string, title: string) => ({ id, name, title });

const DIRECTORY = [
  person(1, 'Ada Lovelace', 'Principal Engineer'),
  person(2, 'Adam Novak', 'Sales Director'),
  person(3, 'Adrian Cole', 'Product Designer'),
  person(4, 'Nadia Brooks', 'Customer Success'),
  person(5, 'Grace Hopper', 'Engineering Manager'),
  person(6, 'Alan Turing', 'Research Scientist'),
  person(7, 'Katherine Johnson', 'Data Analyst'),
  person(8, 'Margaret Hamilton', 'Software Architect'),
  person(9, 'Barbara Liskov', 'Staff Engineer'),
  person(10, 'Dennis Ritchie', 'Systems Engineer'),
];

const visibleTests: readonly WebTest[] = [
  uiTest('debounced-request', 'debounce', 'Typing sends one request, after a pause', [
    step(
      typeIn('grace', 50),
      see.requests({ where: PEOPLE, times: 0, says: 'no request while typing' }),
    ),
    step(
      wait(PAUSE),
      see.requests({ where: forQuery('grace'), times: 1, says: 'one GET /api/people?q=grace' }),
      see.requests({ where: PEOPLE, times: 1, says: 'and no other search request' }),
    ),
  ]),
  uiTest('shows-results', 'results', 'A search shows “Searching…”, then the matching people', [
    step(typeIn('ada')),
    step(wait(PAUSE), see.visible(SEARCHING, '“Searching…” shows while the request runs')),
    step(
      waitForApi(),
      see.hidden(SEARCHING),
      see.count(RESULTS, 2, 'two people match “ada”'),
      see.texts(RESULTS, {
        someMatch: ['Ada Lovelace\\s*—\\s*Principal Engineer', 'Adam Novak\\s*—\\s*Sales Director'],
        says: 'each result reads “<name> — <title>”',
      }),
    ),
  ]),
  uiTest('no-matches', 'empty', 'A search without results says so', [
    step(typeIn('xyz')),
    step(wait(PAUSE)),
    step(waitForApi(), see.visible(text('No matches for “xyz”')), see.count(RESULTS, 0)),
  ]),
  uiTest('short-query', 'short', 'A one-character query sends no request', [
    step(typeIn('a')),
    step(
      wait(500),
      see.requests({ where: PEOPLE, times: 0, says: 'no request for “a”' }),
      see.count(RESULTS, 0),
      see.hidden(SEARCHING),
    ),
  ]),
  uiTest('same-query', 'distinct', 'Coming back to the same query sends no new request', [
    step(typeIn('ada')),
    step(wait(PAUSE)),
    step(waitForApi(), see.count(RESULTS, 2)),
    step(typeIn('x', 20)),
    step(press(SEARCH, 'Backspace')),
    step(
      wait(500),
      see.requests({ where: PEOPLE, times: 1, says: 'still only one request' }),
      see.count(RESULTS, 2),
    ),
  ]),
  uiTest(
    'error-recovery',
    'errors',
    'A failed search shows an alert; the next query searches again',
    [
      step(typeIn('ada')),
      step(wait(PAUSE)),
      step(waitForApi(), see.text(ALERT, { contains: ERROR_TEXT }), see.count(RESULTS, 0)),
      step(fill(SEARCH, 'grace')),
      step(wait(PAUSE)),
      step(
        waitForApi(),
        see.hidden(ALERT, 'the alert is gone'),
        see.texts(RESULTS, { includes: ['Grace Hopper'] }),
      ),
    ],
    { api: { behaviors: [{ method: 'GET', path: '/api/people', status: 500, times: 1 }] } },
  ),
];

const hiddenTests: readonly WebTest[] = [
  uiTest(
    'stale-response',
    'stale',
    'A slow answer for an older query never replaces the newer results',
    [
      step(typeIn('ad')),
      step(wait(PAUSE), see.requests({ where: forQuery('ad'), times: 1 })),
      step(typeIn('a')),
      step(wait(600), see.count(RESULTS, 2), see.texts(RESULTS, { includes: ['Ada Lovelace'] })),
      step(
        wait(1000),
        see.count(RESULTS, 2, 'still the two results for “ada”'),
        see.texts(RESULTS, { notContains: 'Adrian' }),
        see.texts(RESULTS, { notContains: 'Nadia' }),
        see.requests({
          where: forQuery('ad', { aborted: true }),
          times: 1,
          says: 'the request for “ad” was cancelled',
        }),
      ),
    ],
    {
      api: {
        behaviors: [
          { method: 'GET', path: '/api/people', query: { q: 'ad' }, latencyMs: 1200 },
          { method: 'GET', path: '/api/people', query: { q: 'ada' }, latencyMs: 100 },
        ],
      },
    },
  ),
  uiTest(
    'short-query-clears',
    'short',
    'Shortening the query to one character clears the results',
    [
      step(typeIn('ada')),
      step(wait(PAUSE)),
      step(waitForApi(), see.count(RESULTS, 2)),
      step(fill(SEARCH, 'a')),
      step(
        wait(500),
        see.count(RESULTS, 0, 'no results for “a”'),
        see.requests({ where: PEOPLE, times: 1 }),
        see.hidden(text('No matches')),
      ),
    ],
  ),
  uiTest('trimmed-repeat', 'distinct', 'A trailing space is the same query: no new request', [
    step(typeIn('grace')),
    step(wait(PAUSE)),
    step(waitForApi(), see.texts(RESULTS, { includes: ['Grace Hopper'] })),
    step(typeIn(' ')),
    step(
      wait(500),
      see.requests({ where: PEOPLE, times: 1 }),
      see.texts(RESULTS, { includes: ['Grace Hopper'] }),
    ),
  ]),
  uiTest('fast-typing', 'debounce', 'Typing a long name quickly sends a single request', [
    step(typeIn('margaret', 40)),
    step(wait(PAUSE)),
    step(
      waitForApi(),
      see.requests({ where: PEOPLE, times: 1 }),
      see.requests({ where: forQuery('margaret'), times: 1 }),
      see.texts(RESULTS, { includes: ['Margaret Hamilton'] }),
    ),
  ]),
  uiTest(
    'error-then-next-query',
    'errors',
    'After a failure, the next query is still searched',
    [
      step(typeIn('ad')),
      step(wait(PAUSE)),
      step(waitForApi(), see.text(ALERT, { contains: ERROR_TEXT })),
      step(typeIn('a')),
      step(wait(PAUSE)),
      step(
        waitForApi(),
        see.requests({ where: forQuery('ada'), times: 1, says: 'the next query is requested' }),
        see.hidden(ALERT),
        see.count(RESULTS, 2),
      ),
    ],
    {
      api: {
        behaviors: [{ method: 'GET', path: '/api/people', query: { q: 'ad' }, status: 503 }],
      },
    },
  ),
  uiTest(
    'empty-directory',
    'empty',
    'An empty directory shows the no-matches message',
    [
      step(typeIn('ada')),
      step(wait(PAUSE)),
      step(waitForApi(), see.visible(text('No matches for “ada”')), see.count(RESULTS, 0)),
    ],
    { api: { collections: { people: [] } } },
  ),
  uiTest(
    'slow-search',
    'loading',
    'A slow search shows “Searching…” until its answer arrives',
    [
      step(typeIn('grace')),
      step(wait(PAUSE), see.visible(SEARCHING), see.count(RESULTS, 0)),
      step(wait(800), see.visible(SEARCHING, 'still searching')),
      step(waitForApi(), see.hidden(SEARCHING), see.texts(RESULTS, { includes: ['Grace Hopper'] })),
    ],
    {
      api: {
        behaviors: [{ method: 'GET', path: '/api/people', query: { q: 'grace' }, latencyMs: 1800 }],
      },
    },
  ),
];

const guide: WebImplementationGuide = {
  modes: ['guided', 'interview', 'open'],
  tasks: [
    {
      id: 'search-api',
      title: 'Search the API',
      description:
        'Implement `PeopleService.search(query)`: `GET /api/people?q=<query>` with `HttpClient`, typed as `Person[]`.',
      file: 'src/app/people/people.service.ts',
      region: 'search',
      acceptance: ['Searching “grace” sends `GET /api/people?q=grace`.'],
      concepts: ['HttpClient', 'query parameters'],
      hints: [
        'Let HttpClient build the query string, so the value is encoded for you.',
        '`http.get<T>(url, { params: { … } })` adds query parameters.',
        "`return this.http.get<Person[]>('/api/people', { params: { q: … } });`",
      ],
      references: ['ng-http-get'],
      verifiedBy: ['debounced-request', 'shows-results'],
    },
    {
      id: 'debounce-queries',
      title: 'Wait for a pause in typing',
      description:
        'Build `queries$` from `query.valueChanges`: trim the text, wait for 300 ms without typing (`debounceTime`) and drop repeats (`distinctUntilChanged`).',
      file: 'src/app/people/people-search.ts',
      region: 'queries',
      acceptance: [
        'Typing “grace” sends no request until the typing stops, then one.',
        'Going back to the same query (or adding a space) sends no new request.',
      ],
      concepts: ['debounceTime', 'distinctUntilChanged', 'map', 'valueChanges'],
      hints: [
        'Each key press is a value; you only want the value the user stopped at, and only when it differs from the last one searched.',
        '`map`, `debounceTime(ms)` and `distinctUntilChanged()` go into `pipe(…)`, in that order: trim before comparing.',
        '`this.query.valueChanges.pipe(map((q) => q.trim()), debounceTime(…), …)`',
      ],
      references: ['ng-value-changes', 'rx-debounce-time', 'rx-distinct'],
      verifiedBy: ['debounced-request', 'same-query', 'hidden:debounce', 'hidden:distinct'],
      requires: ['search-api', 'switch-to-search'],
    },
    {
      id: 'switch-to-search',
      title: 'Search for each query',
      description:
        'Build `state$` from `queries$` with `switchMap`: queries shorter than `MIN_QUERY_LENGTH` (2) become `IDLE` without a request; the others call `people.search(query)` and become `{ status: "done", query, results }`.',
      file: 'src/app/people/people-search.ts',
      region: 'search',
      acceptance: [
        'Results for “ada” show; “a” sends no request and clears earlier results.',
        'A newer query cancels the older request, so its slow answer never shows.',
      ],
      concepts: ['switchMap', 'cancellation', 'of'],
      hints: [
        'Each query becomes an inner observable of states. Switching to the newest one unsubscribes from the previous request, and HttpClient cancels it.',
        '`switchMap((query) => …)` returns `of(IDLE)` for short queries, otherwise `this.people.search(query).pipe(map(…))`.',
        "`switchMap((query) => query.length < MIN_QUERY_LENGTH ? of(IDLE) : this.people.search(query).pipe(map((results): SearchState => ({ status: 'done', … }))))`",
      ],
      references: ['rx-switch-map', 'project-search-state'],
      verifiedBy: ['shows-results', 'short-query', 'hidden:stale', 'hidden:short'],
      requires: ['search-api'],
    },
    {
      id: 'show-loading',
      title: 'Show that a search is running',
      description:
        'Start each search’s inner observable with `{ status: "loading", query }`, so “Searching…” shows until its answer arrives.',
      file: 'src/app/people/people-search.ts',
      region: 'search',
      acceptance: ['“Searching…” shows while a request runs, and goes away with its answer.'],
      concepts: ['startWith'],
      hints: [
        'The loading state belongs to one search: emit it first, inside the switch, before the response.',
        '`startWith(value)` emits a value before the source’s own values.',
        "Add `startWith<SearchState>({ status: 'loading', query })` to the inner `pipe(…)`.",
      ],
      references: ['rx-start-with', 'project-search-state'],
      verifiedBy: ['shows-results', 'hidden:loading'],
      requires: ['switch-to-search', 'show-results'],
    },
    {
      id: 'recover-from-errors',
      title: 'Recover from errors',
      description:
        'Catch a failed request inside the switch and turn it into `{ status: "error", query }`, so the search keeps working for the next query.',
      file: 'src/app/people/people-search.ts',
      region: 'search',
      acceptance: [
        'A failed search shows the alert.',
        'The next query sends a request and shows its results.',
      ],
      concepts: ['catchError', 'error isolation'],
      hints: [
        'An error that reaches the outer stream ends it for good: no later query would be searched. Handle it where it happens, in the inner observable.',
        '`catchError(() => of(value))` replaces an error with a value and completes only the inner observable.',
        "Inside the inner `pipe(…)`: `catchError(() => of<SearchState>({ status: 'error', query }))`.",
      ],
      references: ['rx-catch-error', 'rx-switch-map'],
      verifiedBy: ['error-recovery', 'hidden:errors'],
      requires: ['switch-to-search', 'show-results'],
    },
    {
      id: 'show-results',
      title: 'Show the results',
      description:
        'Show the state: “Searching…” (`role="status"`) while loading, a list named “Results” with “<name> — <title>” per person, “No matches for “<query>”” for none, and an alert “The search failed. Please try again.” on error.',
      file: 'src/app/people/people-search.html',
      region: 'results',
      acceptance: [
        'Results read like “Ada Lovelace — Principal Engineer”.',
        'Idle shows nothing; each other status shows its own message.',
      ],
      concepts: ['@let', '@if narrowing', '@for'],
      hints: [
        'Read the state once and choose what to show by its `status`; TypeScript then knows which fields exist.',
        '`@let s = state();` then `@if (s.status === "loading") { … } @else if (…) { … }`; `@for (person of s.results; track person.id)`.',
        'In the `done` branch: `@if (s.results.length > 0) { <ul aria-label="Results"> … </ul> } @else { <p>No matches for “{{ s.query }}”</p> }`.',
      ],
      references: ['ng-let', 'ng-if', 'ng-for', 'project-search-state'],
      verifiedBy: ['shows-results', 'no-matches', 'hidden:empty'],
      requires: ['switch-to-search'],
    },
  ],
  references: topics(
    'ng-http-get',
    'ng-value-changes',
    'rx-debounce-time',
    'rx-distinct',
    'rx-switch-map',
    'rx-catch-error',
    'rx-to-signal',
    'ng-let',
    'ng-if',
    'ng-for',
  ).concat([
    {
      id: 'project-search-state',
      title: 'SearchState and IDLE',
      source: 'project',
      section: 'Provided code',
      summary:
        'What the search shows, as one value: `idle` (nothing), `loading` (a request for `query` runs), `done` (with `results`, possibly empty) or `error`. `IDLE` is the idle state; `MIN_QUERY_LENGTH` (2) is the shortest query that is searched. The component turns `state$` into the `state` signal with `toSignal`.',
      signatures: [
        "type SearchState = { status: 'idle' } | { status: 'loading'; query } | { status: 'done'; query; results } | { status: 'error'; query }",
        'const IDLE: SearchState',
        'const MIN_QUERY_LENGTH = 2',
      ],
      example: "const state: SearchState = { status: 'loading', query: 'ada' };",
    },
    {
      id: 'rx-start-with',
      title: 'startWith',
      source: 'framework',
      section: 'RxJS operators',
      summary:
        'Emits the given value first, then the values of the source. Useful to show a “pending” value before an HTTP response arrives.',
      signatures: ['startWith<T>(value: T): OperatorFunction<T, T>'],
      example:
        "timer(1000).pipe(map(() => 'ready'), startWith('waiting')) // 'waiting', then 'ready'",
      docUrl: 'https://rxjs.dev/api/operators/startWith',
    },
  ]),
};

export const source: WebChallengeSource = {
  challenge: {
    id: 'autocomplete-search',
    version: 1,
    title: 'Build an Autocomplete Search',
    summary:
      'Turn keystrokes into API searches with RxJS: debounce, skip repeats and short queries, cancel stale requests with switchMap, and recover from errors.',
    difficulty: 'medium',
    category: 'frontend',
    stack: 'frontend',
    frontend: {
      mockApi: {
        basePath: '/api',
        latencyMs: 400,
        collections: [{ name: 'people', items: DIRECTORY, searchFields: ['name', 'title'] }],
      },
    },
    estimatedMinutes: 50,
    access: 'free',
    competencies: ['angular', 'rxjs', 'rest-apis', 'frontend-state', 'angular-forms'],
    prerequisiteSkills: [
      'angular/ng-rxjs-basics',
      'angular/ng-reactive-forms',
      'angular/ng-http-client',
      'angular/ng-rxjs-interop',
    ],
    objectives: [
      'Debounce input and skip repeated or too-short queries with RxJS operators.',
      'Use switchMap so a newer query cancels an older request and stale answers never show.',
      'Keep a search stream alive after an error by catching it inside the switch.',
    ],
    learning: {
      primary: [
        'debounceTime and distinctUntilChanged',
        'switchMap and request cancellation',
        'catchError inside the inner observable',
        'loading / empty / error states of a stream',
      ],
      supporting: ['HttpClient query parameters', '@let and @if narrowing', 'toSignal'],
      provided: [
        'The search field (a typed FormControl) and its label',
        'The Person model, SearchState, IDLE and MIN_QUERY_LENGTH',
        'toSignal turning state$ into the template’s signal',
        'The page, styles, workspace and build configuration',
        'A mock people API (400 ms latency)',
      ],
      extensions: [
        'Highlight the matched part of each name',
        'Keyboard navigation through the results (arrow keys, Enter)',
        'Keep the query in the URL',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Lumen’s internal directory needs a people search that suggests colleagues while you type, without flooding the API. The search field, the models and the styles are ready; you build the search in `src/app/people/people.service.ts`, the RxJS stream in `src/app/people/people-search.ts` and the results in `people-search.html`.',
      },
      {
        kind: 'list',
        items: [
          '`PeopleService.search(query)` sends `GET /api/people?q=<query>`.',
          'The field labeled “Search people” is searched 300 ms after the typing stops, with the text trimmed. The same query twice in a row (e.g. after typing and deleting a letter, or adding a space) sends no new request.',
          'Queries shorter than 2 characters send no request and show nothing (earlier results disappear).',
          'A newer query cancels the request of an older one: a slow answer for an old query never replaces newer results.',
          'While a search runs, show a status element (`role="status"`) with “Searching…”.',
          'Results show in a list named “Results” (`<ul aria-label="Results">`), one item per person: “<name> — <title>”. No results shows “No matches for “<query>””, e.g. No matches for “xyz”.',
          'A failed search shows an alert (`role="alert"`) with “The search failed. Please try again.”; the next query searches again as usual.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'The mock API answers after 400 ms, so you can watch the states in the preview. Run the tests to build the app and check your work. The styles are provided and are not graded.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/people',
        summary: 'The people whose name or title contains the query (case-insensitive).',
        responses: [
          '200 OK with an array of people (possibly empty)',
          '5xx when the directory fails',
        ],
      },
    ],
    hints: [
      'Order matters in `pipe(…)`: trim, debounce, then compare with the previous query.',
      'Everything that belongs to one request (loading, result, error) goes inside the `switchMap`.',
    ],
    visibleTests,
  },
  hiddenTests,
  implementations: [
    angularImplementation(dir, {
      status: 'available',
      database: 'none',
      editable: [
        'src/app/people/people.service.ts',
        'src/app/people/people-search.ts',
        'src/app/people/people-search.html',
      ],
      entryFile: 'src/app/people/people-search.ts',
      guide,
    }),
  ],
};

export const mutants: readonly Mutant[] = readMutants(dir, 'angular');
