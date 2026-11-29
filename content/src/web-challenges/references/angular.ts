import type { WebReferenceTopic } from '@pracstack/content-model';

/**
 * Reference topics for Angular assignments (the in-IDE reference panel):
 * original summaries, signatures as written in Angular 22.3, small generic
 * examples that are never an assignment's solution, and links to the official
 * documentation (angular.dev, rxjs.dev, MDN).
 */

const ng = (path: string) => `https://angular.dev/${path}`;
const rx = (op: string) => `https://rxjs.dev/api/operators/${op}`;
const mdn = (path: string) =>
  `https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/${path}`;

const t = (
  id: string,
  section: string,
  title: string,
  summary: string,
  docUrl: string,
  extra: {
    signatures?: readonly string[];
    example?: string;
    source?: WebReferenceTopic['source'];
  } = {},
): WebReferenceTopic => ({
  id,
  title,
  source: extra.source ?? 'framework',
  section,
  summary,
  docUrl,
  ...(extra.signatures ? { signatures: extra.signatures } : {}),
  ...(extra.example ? { example: extra.example } : {}),
});

const LIST: readonly WebReferenceTopic[] = [
  // ---------------------------------------------------------------- Signals
  t(
    'ng-signal',
    'Signals',
    'signal()',
    'A writable signal holds a value. Read it by calling it; Angular updates every template and computed value that read it when it changes.',
    ng('guide/signals'),
    {
      signatures: ['signal<T>(initialValue: T): WritableSignal<T>', 'count(): T  // read'],
      example: 'const count = signal(0);\ncount();      // 0\ncount.set(3); // now 3',
    },
  ),
  t(
    'ng-signal-update',
    'Signals',
    'set() and update()',
    '`set` replaces the value; `update` computes the new value from the current one. For arrays and objects, return a new array or object: changing the current one in place is not seen as a change.',
    ng('guide/signals#writable-signals'),
    {
      signatures: ['set(value: T): void', 'update(fn: (value: T) => T): void'],
      example:
        "const tags = signal<string[]>(['a']);\ntags.update((list) => [...list, 'b']); // new array\ntags.update((list) => list.filter((t) => t !== 'a'));",
    },
  ),
  t(
    'ng-computed',
    'Signals',
    'computed()',
    'A read-only signal derived from other signals. It recalculates lazily, only when a signal it read has changed. Use it for totals, filtered lists and labels instead of storing them.',
    ng('guide/signals#computed-signals'),
    {
      signatures: ['computed<T>(fn: () => T): Signal<T>'],
      example:
        'const price = signal(10);\nconst qty = signal(3);\nconst total = computed(() => price() * qty()); // 30',
    },
  ),
  t(
    'ng-effect',
    'Signals',
    'effect()',
    'Runs a side effect (logging, saving to storage) whenever the signals it reads change. Create it in an injection context (a constructor or field). Do not use effects to copy one signal into another: use computed or linkedSignal.',
    ng('guide/signals#effects'),
    {
      signatures: ['effect(fn: (onCleanup) => void): EffectRef'],
      example: "effect(() => localStorage.setItem('theme', theme()));",
    },
  ),
  t(
    'ng-linked-signal',
    'Signals',
    'linkedSignal()',
    'A writable signal that resets from a source whenever the source changes, e.g. the selected option of a list that can change.',
    ng('guide/signals/linked-signal'),
    {
      signatures: ['linkedSignal<T>(computation: () => T): WritableSignal<T>'],
      example:
        "const options = signal(['S', 'M']);\nconst selected = linkedSignal(() => options()[0]);",
    },
  ),
  // ---------------------------------------------------------------- Templates
  t(
    'ng-interpolation',
    'Templates',
    'Interpolation {{ }}',
    'Shows the value of an expression as text. Call signals: `{{ count() }}`. The text is escaped, never parsed as HTML.',
    ng('guide/templates/binding#render-dynamic-text-with-text-interpolation'),
    {
      example: '<p>Hello, {{ user().name }}!</p>',
    },
  ),
  t(
    'ng-property-binding',
    'Templates',
    'Property binding [prop]',
    'Sets a DOM property (or a component input) from an expression.',
    ng('guide/templates/binding#binding-dynamic-properties-and-attributes'),
    {
      example: '<button [disabled]="saving()">Save</button>\n<img [src]="photoUrl()" alt="" />',
    },
  ),
  t(
    'ng-attribute-binding',
    'Templates',
    'Attribute binding [attr.x]',
    'Sets an HTML attribute, for attributes without a matching DOM property: `aria-*`, `colspan`, `data-*`. A `null` value removes the attribute.',
    ng('guide/templates/binding#attribute-bindings'),
    {
      example: '<button [attr.aria-label]="\'Delete \' + item.name">×</button>',
    },
  ),
  t(
    'ng-event-binding',
    'Templates',
    'Event binding (event)',
    'Runs a statement when an element (or a component output) emits an event. `$event` is the event object. Use `type="button"` on buttons that are not meant to submit a form.',
    ng('guide/templates/event-listeners'),
    {
      example:
        '<button type="button" (click)="select(item)">Select</button>\n<input (keyup.enter)="search()" />',
    },
  ),
  t(
    'ng-class-binding',
    'Templates',
    'Class and style bindings',
    '`[class.name]="cond"` toggles one class; `[style.prop]` sets one style. Prefer them to `ngClass` / `ngStyle`.',
    ng('guide/templates/binding#css-class-and-style-property-bindings'),
    {
      example: '<li [class.done]="task.done" [style.opacity]="task.done ? 0.6 : 1">',
    },
  ),
  t(
    'ng-template-ref',
    'Templates',
    'Template reference variables #ref',
    'Names an element (or directive) so other parts of the template can use it, e.g. read an input’s value in a click handler.',
    ng('guide/templates/variables#template-reference-variables'),
    {
      example: '<input #name />\n<button type="button" (click)="greet(name.value)">Greet</button>',
    },
  ),
  // ---------------------------------------------------------------- Control flow
  t(
    'ng-if',
    'Control flow',
    '@if / @else',
    'Renders a block only when a condition is true; `@else if` and `@else` give alternatives. `as` names the value, e.g. a loaded object.',
    ng('guide/templates/control-flow#conditionally-display-content-with-if-else-if-and-else'),
    {
      example: '@if (user(); as u) {\n  <p>{{ u.name }}</p>\n} @else {\n  <p>Signed out</p>\n}',
    },
  ),
  t(
    'ng-for',
    'Control flow',
    '@for, track and @empty',
    'Repeats a block for each item. `track` names what identifies an item (usually an id) so Angular can keep the right DOM when the list changes; `@empty` renders when the list is empty. `$index`, `$first`, `$last` and `$count` are available inside.',
    ng('guide/templates/control-flow#repeat-content-with-the-for-block'),
    {
      example:
        '@for (book of books(); track book.id) {\n  <li>{{ $index + 1 }}. {{ book.title }}</li>\n} @empty {\n  <li>No books</li>\n}',
    },
  ),
  t(
    'ng-switch',
    'Control flow',
    '@switch / @case',
    'Renders the block of the first `@case` equal (===) to the value, or `@default`.',
    ng('guide/templates/control-flow#conditionally-display-content-with-the-switch-block'),
    {
      example:
        "@switch (status()) {\n  @case ('loading') { <p>Loading…</p> }\n  @case ('error') { <p>Failed</p> }\n  @default { <p>Ready</p> }\n}",
    },
  ),
  t(
    'ng-let',
    'Control flow',
    '@let',
    'Declares a read-only template variable, e.g. to read a signal once.',
    ng('guide/templates/variables#local-template-variables-with-let'),
    {
      example: '@let count = items().length;\n<p>{{ count }} items</p>',
    },
  ),
  // ---------------------------------------------------------------- Components
  t(
    'ng-component',
    'Components',
    '@Component',
    'Declares a component: its `selector`, its template (`template` or `templateUrl`), styles, and the components, directives and pipes its template uses (`imports`). Components are standalone by default.',
    ng('guide/components'),
    {
      example:
        "@Component({\n  selector: 'app-badge',\n  template: '<span>{{ label() }}</span>',\n})\nexport class Badge {\n  readonly label = input('New');\n}",
    },
  ),
  t(
    'ng-input',
    'Components',
    'input() and input.required()',
    'A signal input: the parent binds `[name]="…"`, the component reads `name()`. `input.required` makes the binding mandatory (a compile error without it).',
    ng('guide/components/inputs'),
    {
      signatures: [
        'input<T>(initialValue?: T): InputSignal<T>',
        'input.required<T>(): InputSignal<T>',
      ],
      example: 'readonly rows = input.required<readonly Row[]>();\nreadonly pageSize = input(10);',
    },
  ),
  t(
    'ng-output',
    'Components',
    'output()',
    'An event the parent listens to with `(name)="…"`. Emit with `.emit(value)`; the parent receives it as `$event`.',
    ng('guide/components/outputs'),
    {
      signatures: ['output<T>(): OutputEmitterRef<T>', 'emit(value: T): void'],
      example:
        'readonly selected = output<Row>();\n// template: (click)="selected.emit(row)"\n// parent: <app-table (selected)="open($event)" />',
    },
  ),
  t(
    'ng-model',
    'Components',
    'model()',
    'A two-way input: the parent binds `[(value)]`, and the component can `set` it, which updates the parent.',
    ng('guide/components/inputs#model-inputs'),
    {
      signatures: ['model<T>(initialValue?: T): ModelSignal<T>'],
    },
  ),
  // ---------------------------------------------------------------- DI and services
  t(
    'ng-injectable',
    'Services',
    '@Injectable and inject()',
    "A service holds shared logic or state. `providedIn: 'root'` makes one instance for the whole app; `inject(Service)` gets it in a field or constructor.",
    ng('guide/di'),
    {
      example:
        "@Injectable({ providedIn: 'root' })\nexport class Clock {\n  now() { return Date.now(); }\n}\n// in a component:\nprivate readonly clock = inject(Clock);",
    },
  ),
  // ---------------------------------------------------------------- HTTP
  t(
    'ng-http-get',
    'HTTP',
    'HttpClient.get()',
    'Sends a GET request and returns an observable of the response body, typed by the type argument. Nothing is sent until something subscribes (e.g. `subscribe`, `toSignal`, the `async` pipe). `params` adds query parameters.',
    ng('guide/http/making-requests'),
    {
      signatures: [
        'get<T>(url: string, options?: { params?: HttpParams | Record<string, string | number | boolean> }): Observable<T>',
      ],
      example:
        "this.http.get<Book[]>('/api/books', { params: { q: 'dune' } })\n  .subscribe((books) => this.books.set(books));",
    },
  ),
  t(
    'ng-http-write',
    'HTTP',
    'post(), put(), patch(), delete()',
    'Send a body (serialized as JSON) to create, replace, change or remove a resource. Each returns an observable; subscribe to send.',
    ng('guide/http/making-requests#mutating-server-state'),
    {
      signatures: [
        'post<T>(url: string, body: unknown): Observable<T>',
        'put<T>(url: string, body: unknown): Observable<T>',
        'delete<T>(url: string): Observable<T>',
      ],
      example:
        "this.http.post<Book>('/api/books', { title: 'Dune' })\n  .subscribe({ next: (b) => …, error: (e: HttpErrorResponse) => … });",
    },
  ),
  t(
    'ng-http-error',
    'HTTP',
    'HttpErrorResponse',
    'What an HTTP error delivers to `error` callbacks and `catchError`: `status` (0 when the server could not be reached), `error` (the response body) and `message`.',
    ng('guide/http/making-requests#handling-request-failure'),
    {
      example:
        "error: (e: HttpErrorResponse) => this.message.set(e.status === 404 ? 'Not found' : 'Try again')",
    },
  ),
  t(
    'ng-provide-http',
    'HTTP',
    'provideHttpClient()',
    'Makes `HttpClient` available to the application (in app.config.ts providers); `withInterceptors([...])` adds interceptors.',
    ng('guide/http/setup'),
    {
      example: 'providers: [provideHttpClient(withInterceptors([authInterceptor]))]',
    },
  ),
  t(
    'ng-interceptor',
    'HTTP',
    'Functional interceptors',
    'A function that sees every request: it can change it (requests are immutable: `req.clone({...})`) and pass it on with `next(req)`, and work with the response observable.',
    ng('guide/http/interceptors'),
    {
      signatures: [
        'type HttpInterceptorFn = (req: HttpRequest<unknown>, next: HttpHandlerFn) => Observable<HttpEvent<unknown>>',
      ],
      example:
        "export const langInterceptor: HttpInterceptorFn = (req, next) =>\n  next(req.clone({ setHeaders: { 'Accept-Language': 'en' } }));",
    },
  ),
  // ---------------------------------------------------------------- RxJS
  t(
    'rx-subscribe',
    'RxJS',
    'subscribe()',
    'Starts an observable and receives its values (`next`), its error and its completion. HTTP observables complete after one response.',
    'https://rxjs.dev/guide/observable',
    {
      example: 'obs.subscribe({ next: (v) => …, error: (e) => …, complete: () => … });',
    },
  ),
  t(
    'rx-catch-error',
    'RxJS',
    'catchError',
    'Handles an error by returning another observable (a fallback value with `of(...)`, or `EMPTY`). Inside `switchMap`, it keeps the outer stream alive after one failed request.',
    rx('catchError'),
    {
      example: 'source.pipe(catchError(() => of([])))',
    },
  ),
  t(
    'rx-finalize',
    'RxJS',
    'finalize',
    'Runs a callback when the observable completes, errors or is unsubscribed: a good place to turn a loading flag off.',
    rx('finalize'),
    {
      example:
        'this.loading.set(true);\nreq.pipe(finalize(() => this.loading.set(false))).subscribe(…);',
    },
  ),
  t(
    'rx-retry',
    'RxJS',
    'retry',
    'Resubscribes after an error, up to `count` times (optionally after a `delay`). For HTTP, this sends the request again.',
    rx('retry'),
    {
      example: 'this.http.get(url).pipe(retry({ count: 2, delay: 500 }))',
    },
  ),
  t(
    'rx-debounce-time',
    'RxJS',
    'debounceTime',
    'Emits a value only after the source has been quiet for the given time: for search boxes, waits until the user stops typing.',
    rx('debounceTime'),
    {
      example: 'query$.pipe(debounceTime(300))',
    },
  ),
  t(
    'rx-distinct',
    'RxJS',
    'distinctUntilChanged',
    'Skips a value equal to the previous one, e.g. a search term that did not really change.',
    rx('distinctUntilChanged'),
    {
      example: 'query$.pipe(debounceTime(300), distinctUntilChanged())',
    },
  ),
  t(
    'rx-switch-map',
    'RxJS',
    'switchMap',
    'Maps each value to an inner observable (e.g. an HTTP request) and cancels the previous inner one when a new value arrives, so an older, slower response can never replace a newer one.',
    rx('switchMap'),
    {
      example: 'term$.pipe(switchMap((term) => this.api.search(term)))',
    },
  ),
  t(
    'rx-to-signal',
    'RxJS',
    'toSignal() and toObservable()',
    'Convert between observables and signals (from `@angular/core/rxjs-interop`, in an injection context). `toSignal` subscribes for the component’s lifetime; `toObservable` emits a signal’s values.',
    ng('ecosystem/rxjs-interop'),
    {
      signatures: [
        'toSignal<T>(source: Observable<T>, options?: { initialValue: T }): Signal<T>',
        'toObservable<T>(source: Signal<T>): Observable<T>',
      ],
      example: 'readonly results = toSignal(this.results$, { initialValue: [] });',
    },
  ),
  t(
    'rx-take-until-destroyed',
    'RxJS',
    'takeUntilDestroyed()',
    'Unsubscribes when the component (or service) is destroyed. Call it in an injection context, or pass a `DestroyRef`.',
    ng('ecosystem/rxjs-interop/take-until-destroyed'),
    {
      example: 'interval(1000).pipe(takeUntilDestroyed()).subscribe(…);',
    },
  ),
  // ---------------------------------------------------------------- Routing
  t(
    'ng-routes',
    'Routing',
    'Routes and provideRouter()',
    "Route definitions map paths to components; the first match wins. `:id` is a parameter, `redirectTo` with `pathMatch: 'full'` redirects, and `**` catches everything else.",
    ng('guide/routing/define-routes'),
    {
      example:
        "export const routes: Routes = [\n  { path: '', pathMatch: 'full', redirectTo: 'books' },\n  { path: 'books', component: BookList },\n  { path: 'books/:id', component: BookDetail },\n  { path: '**', component: NotFound },\n];",
    },
  ),
  t(
    'ng-router-link',
    'Routing',
    'routerLink and <router-outlet>',
    '`routerLink` makes a link navigate inside the app (no page reload); `<router-outlet />` is where the matched component appears. Import `RouterLink` / `RouterOutlet`.',
    ng('guide/routing/read-route-state'),
    {
      example: '<a [routerLink]="[\'/books\', book.id]">{{ book.title }}</a>',
    },
  ),
  t(
    'ng-route-input',
    'Routing',
    'Route parameters as inputs',
    'With `withComponentInputBinding()`, a route parameter (`:id`) is bound to the component input with the same name. Route parameters are strings.',
    ng('guide/routing/common-router-tasks#getting-route-information'),
    {
      example: 'readonly id = input.required<string>(); // from books/:id',
    },
  ),
  t(
    'ng-router-navigate',
    'Routing',
    'Router.navigate()',
    'Navigates in code, e.g. after saving a form. Returns a promise of whether it succeeded.',
    ng('guide/routing/navigate-to-routes'),
    {
      example:
        "private readonly router = inject(Router);\nsave() { …; void this.router.navigate(['/books', id]); }",
    },
  ),
  t(
    'ng-guard',
    'Routing',
    'Functional guards',
    '`canActivate: [fn]` runs before a route activates; return `true`, `false` or a `UrlTree` to redirect. Guards protect navigation only: the server must still check permissions.',
    ng('guide/routing/route-guards'),
    {
      example:
        "export const adminGuard: CanActivateFn = () =>\n  inject(Auth).isAdmin() || inject(Router).createUrlTree(['/sign-in']);",
    },
  ),
  // ---------------------------------------------------------------- Forms
  t(
    'ng-form-group',
    'Forms',
    'FormGroup and FormControl',
    'A reactive form: a `FormGroup` of typed `FormControl`s, bound with `[formGroup]` and `formControlName` (import `ReactiveFormsModule`). `nonNullable: true` makes `reset()` return to the initial value instead of `null`.',
    ng('guide/forms/reactive-forms'),
    {
      example:
        'readonly form = new FormGroup({\n  title: new FormControl(\'\', { nonNullable: true, validators: [Validators.required] }),\n});\n// <form [formGroup]="form"><input formControlName="title" /></form>',
    },
  ),
  t(
    'ng-form-builder',
    'Forms',
    'NonNullableFormBuilder',
    "A shorter way to build typed forms: `inject(NonNullableFormBuilder).group({ name: ['', Validators.required] })`.",
    ng('guide/forms/typed-forms#formbuilder-and-nonnullableformbuilder'),
    {
      example:
        "private readonly fb = inject(NonNullableFormBuilder);\nreadonly form = this.fb.group({ email: ['', [Validators.required, Validators.email]] });",
    },
  ),
  t(
    'ng-validators',
    'Forms',
    'Validators',
    'Built-in validator functions: `required`, `email`, `minLength(n)`, `maxLength(n)`, `min(n)`, `max(n)`, `pattern(re)`. A control’s `errors` holds one key per failed validator, e.g. `{ required: true }`.',
    ng('guide/forms/form-validation'),
    {
      example:
        "new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(3)] })",
    },
  ),
  t(
    'ng-form-errors',
    'Forms',
    'Showing errors and submitting',
    "Show a field’s error once the user has touched it (or tried to submit): `control.touched && control.hasError('required')`. On submit, `markAllAsTouched()` reveals every error; submit only when `form.valid`; `getRawValue()` returns all values.",
    ng('guide/forms/form-validation#control-status-css-classes'),
    {
      example:
        '@if (form.controls.title.touched && form.controls.title.hasError(\'required\')) {\n  <p class="error">Title is required</p>\n}',
    },
  ),
  t(
    'ng-form-array',
    'Forms',
    'FormArray',
    'A list of controls whose length changes at run time: `push`, `removeAt`, `at(i)`. Bind with `formArrayName` and the index.',
    ng('guide/forms/reactive-forms#creating-dynamic-forms'),
    {
      example:
        "readonly phones = new FormArray([new FormControl('', { nonNullable: true })]);\naddPhone() { this.phones.push(new FormControl('', { nonNullable: true })); }",
    },
  ),
  t(
    'ng-ngmodel',
    'Forms',
    '[(ngModel)]',
    'Two-way binding for a template-driven form field (import `FormsModule`). Inside a `<form>`, the field needs a `name`.',
    ng('guide/forms/template-driven-forms'),
    {
      example: '<input name="title" [(ngModel)]="title" />',
    },
  ),
  t(
    'ng-value-changes',
    'Forms',
    'valueChanges',
    'An observable of a control’s value on every change: the starting point for debounced searches.',
    ng('api/forms/AbstractControl#valueChanges'),
    {
      example: 'this.search.valueChanges.pipe(debounceTime(300), distinctUntilChanged())',
    },
  ),
  // ---------------------------------------------------------------- Pipes
  t(
    'ng-pipes',
    'Pipes',
    'Built-in pipes',
    '`{{ value | currency }}`, `date`, `number`, `percent`, `uppercase`, `json`, `async`. Import each pipe (e.g. `CurrencyPipe`) in the component’s `imports`.',
    ng('guide/templates/pipes'),
    {
      example: "{{ total() | currency: 'USD' }}  {{ created | date: 'mediumDate' }}",
    },
  ),
  // ---------------------------------------------------------------- TypeScript
  t(
    'ts-array-immutable',
    'TypeScript and JavaScript',
    'Array spread, map and filter',
    'Build new arrays instead of changing one: `[...list, item]` appends, `list.map(fn)` changes items, `list.filter(fn)` removes them; `{ ...obj, field: value }` copies an object with a change.',
    mdn('Global_Objects/Array/map'),
    {
      source: 'language',
      example: 'const next = list.map((x) => (x.id === id ? { ...x, done: true } : x));',
    },
  ),
  t(
    'ts-array-reduce',
    'TypeScript and JavaScript',
    'Array.prototype.reduce',
    'Combines the items of an array into one value, such as a sum.',
    mdn('Global_Objects/Array/reduce'),
    {
      source: 'language',
      example: 'const total = items.reduce((sum, item) => sum + item.price, 0);',
    },
  ),
  t(
    'ts-array-sort',
    'TypeScript and JavaScript',
    'Sorting a copy',
    'Spread into a new array, then sort it: `[...rows].sort(compare)` (`sort` alone changes the array in place, which a signal does not notice). `localeCompare` compares strings; subtract numbers.',
    mdn('Global_Objects/Array/sort'),
    {
      source: 'language',
      example: 'const byName = [...rows].sort((a, b) => a.name.localeCompare(b.name));',
    },
  ),
  t(
    'ts-string-includes',
    'TypeScript and JavaScript',
    'Case-insensitive matching',
    'Lowercase both sides, then `includes`: `name.toLowerCase().includes(query.trim().toLowerCase())`.',
    mdn('Global_Objects/String/includes'),
    {
      source: 'language',
    },
  ),
];

export const NG_TOPICS: ReadonlyMap<string, WebReferenceTopic> = new Map(
  LIST.map((x) => [x.id, x]),
);

/** The topics with these ids, in this order (throws on an unknown id). */
export function topics(...ids: readonly string[]): WebReferenceTopic[] {
  return ids.map((id) => {
    const topic = NG_TOPICS.get(id);
    if (!topic) throw new Error(`unknown Angular reference topic "${id}"`);
    return topic;
  });
}
