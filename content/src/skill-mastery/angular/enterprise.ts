import type { QuestionSource } from '@pracstack/content-model';
import { html, plain } from '../helpers';
import {
  blankFamily,
  choiceFamilyFor,
  ngCompilesFamily,
  outputFamily,
  renderFamily,
  scenarioFamily,
  throwsFamily,
  whichCompileFamily,
} from './builders';

// ---------------------------------------------------------------- ng-architecture

const ORDER_LIST = `@Component({
  selector: 'app-order-list',
  template: \`@for (order of orders(); track order.id) {
    <p>{{ order.name }} <button (click)="remove.emit(order.id)">x</button></p>
  }\`,
})
export class OrderList {
  readonly orders = input.required<{ id: number; name: string }[]>();
  readonly remove = output<number>();
}`;

export const architecture: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-architecture-structure',
    1,
    'Group code by what it does for the user, and share only what is truly reusable.',
    [
      {
        key: 'feature-component',
        question:
          'An `OrderStatusBadge` component is used only by the pages of the orders feature. Where does it belong in a feature-based structure?',
        correct: 'In the orders feature folder, next to the pages that use it',
        wrong: [
          'In `shared/`, because it is a small presentational component',
          'In `core/`, because the orders feature is central to the app',
          'In a top-level `components/` folder with every other component',
        ],
        why: 'Feature folders keep everything one feature needs together, so the feature can change (or be lazy-loaded) without touching the rest. Move code to `shared/` only once a second feature needs it.',
      },
      {
        key: 'shared',
        question: 'What typically goes into a `shared/` folder?',
        correct: 'Reusable UI pieces, pipes and directives that know nothing about any one feature',
        wrong: [
          'Every service, so components can find them in one place',
          'The authentication service, interceptors and the app shell',
          'Feature pages that two routes happen to display',
        ],
        why: 'Shared code is generic building blocks (a button, a date pipe, a tooltip directive). If a piece knows about orders or customers, it belongs to that feature.',
      },
      {
        key: 'core',
        question: 'What does the `core/` folder usually hold in a modern standalone Angular app?',
        correct:
          'App-wide, created-once pieces: auth, interceptors, error handling, the layout shell',
        wrong: [
          'A `CoreModule` that every feature must import to get its services',
          'All components that more than one feature uses',
          'The route configuration of every feature',
        ],
        why: "Core is for things the app needs once, at startup. With `providedIn: 'root'` and `provideHttpClient(withInterceptors(…))` there is no `CoreModule` to import any more; the folder is just an organizing convention.",
      },
    ],
  ),
  ...scenarioFamily(
    'ng-architecture-smart-presentational',
    2,
    'A presentational component gets data through inputs and reports through outputs.',
    [
      {
        key: 'who-fetches',
        scenario:
          'An orders page has an `OrdersPage` routed component and an `OrderTable` that renders rows with sorting controls. The orders come from `OrdersApi`.',
        question: 'Which design keeps `OrderTable` reusable and easy to test?',
        correct:
          '`OrdersPage` injects `OrdersApi` and passes the orders to `OrderTable` through an input',
        wrong: [
          '`OrderTable` injects `OrdersApi` itself, so the page stays empty',
          'Both components inject `OrdersApi` and load the orders separately',
          '`OrderTable` reads the orders from a global variable set by the page',
        ],
        why: 'The page (smart / container) knows where data comes from; the table (presentational) only renders what it is given. The table can then be reused with other data and tested with a plain input.',
      },
      {
        key: 'who-deletes',
        scenario:
          'A presentational `OrderRow` has a Delete button. Deleting must call `OrdersApi.delete(id)` and refresh the list held by `OrdersPage`.',
        question: 'How should the row trigger the deletion?',
        correct: 'Emit a `delete` output with the id; the page calls the API and updates its list',
        wrong: [
          'Inject `OrdersApi` in the row and call `delete` there',
          'Inject `OrdersPage` in the row and call its method',
          'Remove its own element from the DOM, then call the API',
        ],
        why: 'Outputs keep the row free of data access and of knowledge about its parent. The page stays the single owner of the list, so the UI cannot get out of sync with it.',
      },
    ],
  ),
  ...renderFamily(
    'ng-architecture-container-render',
    2,
    'The container owns the state; the list renders its input and emits events.',
    [
      {
        key: 'remove-first',
        code: `import { Component, input, output, signal } from '@angular/core';\n\n${ORDER_LIST}\n\n@Component({\n  selector: 'app-root',\n  imports: [OrderList],\n  template: '<app-order-list [orders]="orders()" (remove)="drop($event)" />',\n})\nexport class App {\n  readonly orders = signal([\n    { id: 1, name: 'Desk' },\n    { id: 2, name: 'Lamp' },\n    { id: 3, name: 'Chair' },\n  ]);\n  drop(id: number) {\n    this.orders.update((list) => list.filter((o) => o.id !== id));\n  }\n}`,
        actions: [{ click: 'button' }],
        correct: 'Lamp x Chair x',
        wrong: ['Desk x Lamp x Chair x', 'Desk x Lamp x', 'Lamp Chair'],
        why: 'The list emits the clicked order’s id, the container removes it from its signal, and the new array flows back down through the input.',
      },
      {
        key: 'no-handler',
        code: `import { Component, input, output, signal } from '@angular/core';\n\n${ORDER_LIST}\n\n@Component({\n  selector: 'app-root',\n  imports: [OrderList],\n  template: '<app-order-list [orders]="orders()" />',\n})\nexport class App {\n  readonly orders = signal([\n    { id: 1, name: 'Desk' },\n    { id: 2, name: 'Lamp' },\n  ]);\n}`,
        actions: [{ click: 'button' }],
        correct: 'Desk x Lamp x',
        wrong: ['Lamp x', 'Desk x', 'Lamp'],
        why: 'The presentational list cannot change its input: it only emits `remove`. Nobody listens here, so the container’s data, and therefore the list, stay the same.',
      },
    ],
  ),
  ...renderFamily(
    'ng-architecture-defer-render',
    3,
    'A `@defer` block shows its `@placeholder` until its trigger fires.',
    [
      {
        key: 'when-before',
        code: `import { Component, signal } from '@angular/core';\n\n@Component({ selector: 'app-chart', template: '<p>Chart</p>' })\nexport class Chart {}\n\n@Component({\n  selector: 'app-root',\n  imports: [Chart],\n  template: \`<button (click)="show.set(true)">Show</button>\n    @defer (when show()) { <app-chart /> } @placeholder { <p>No chart yet</p> }\`,\n})\nexport class App {\n  readonly show = signal(false);\n}`,
        correct: 'Show No chart yet',
        wrong: ['Show Chart', 'Show', 'Show No chart yet Chart'],
        why: 'The `when` condition is false, so only the placeholder is rendered and the chart’s code is not loaded yet.',
      },
      {
        key: 'when-after',
        code: `import { Component, signal } from '@angular/core';\n\n@Component({ selector: 'app-chart', template: '<p>Chart</p>' })\nexport class Chart {}\n\n@Component({\n  selector: 'app-root',\n  imports: [Chart],\n  template: \`<button (click)="show.set(true)">Show</button>\n    @defer (when show()) { <app-chart /> } @placeholder { <p>No chart yet</p> }\`,\n})\nexport class App {\n  readonly show = signal(false);\n}`,
        actions: [{ click: 'button' }],
        correct: 'Show Chart',
        wrong: ['Show No chart yet', 'Show No chart yet Chart', 'Chart'],
        why: 'Once `show()` is true, the deferred dependencies load and the main content replaces the placeholder.',
      },
      {
        key: 'interaction',
        code: `import { Component } from '@angular/core';\n\n@Component({ selector: 'app-comments', template: '<p>12 comments</p>' })\nexport class Comments {}\n\n@Component({\n  selector: 'app-root',\n  imports: [Comments],\n  template: \`@defer (on interaction) { <app-comments /> } @placeholder { <button>Load comments</button> }\`,\n})\nexport class App {}`,
        actions: [{ click: 'button' }],
        correct: '12 comments',
        wrong: ['Load comments', 'Load comments 12 comments', ''],
        why: '`on interaction` without a reference watches the placeholder: the click on it fires the trigger, and the comments replace it.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-architecture-defer-compile',
    3,
    'Some triggers need an element to watch; the sub-blocks have their own options.',
    [
      {
        key: 'placeholder-after',
        code: `import { Component } from '@angular/core';\n\n@Component({ selector: 'app-map', template: '<p>Map</p>' })\nexport class MapView {}\n\n@Component({\n  selector: 'app-root',\n  imports: [MapView],\n  template: \`@defer (on viewport) { <app-map /> }\n    @placeholder (after 200ms) { <p>Map</p> }\`,\n})\nexport class App {}`,
        compiles: false,
        why: '`@placeholder` only accepts `minimum`; `after` belongs to `@loading` (show the loading state only if loading takes longer than that).',
      },
      {
        key: 'loading-options',
        code: `import { Component } from '@angular/core';\n\n@Component({ selector: 'app-map', template: '<p>Map</p>' })\nexport class MapView {}\n\n@Component({\n  selector: 'app-root',\n  imports: [MapView],\n  template: \`@defer (on viewport; prefetch on idle) { <app-map /> }\n    @loading (after 100ms; minimum 500ms) { <p>Loading…</p> }\n    @placeholder (minimum 300ms) { <p>Map</p> }\`,\n})\nexport class App {}`,
        compiles: true,
        why: 'Valid: prefetch on idle, render on viewport, show `@loading` only after 100 ms and for at least 500 ms (no flicker), keep the placeholder at least 300 ms.',
      },
      {
        key: 'timer-hover-ref',
        code: `import { Component } from '@angular/core';\n\n@Component({ selector: 'app-help', template: '<p>Help</p>' })\nexport class Help {}\n\n@Component({\n  selector: 'app-root',\n  imports: [Help],\n  template: \`<span #tip>?</span>\n    @defer (on hover(tip), timer(5s)) { <app-help /> }\`,\n})\nexport class App {}`,
        compiles: true,
        why: 'Triggers can be combined (whichever fires first wins). `on hover(tip)` watches the referenced element, so no placeholder is required.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'ng-architecture-defer-concepts',
    4,
    'Only what is used exclusively inside the block can be split off.',
    [
      {
        key: 'what-is-lazy',
        question: 'What does a `@defer` block load lazily?',
        correct:
          'Standalone components, directives and pipes used only inside the block and not referenced elsewhere in the file',
        wrong: [
          'Every component of the parent, so the parent renders faster',
          'Only the data the block’s components request over HTTP',
          'Any dependency, even one the parent also uses outside the block',
        ],
        why: 'The compiler can move a dependency into a separate chunk only if nothing else in that file references it eagerly. A component also used outside the block stays in the main bundle.',
      },
      {
        key: 'default-trigger',
        question:
          'Which trigger applies to `@defer { <app-chart /> }` written without any trigger?',
        correct: '`on idle`: load once the browser is idle',
        wrong: [
          '`on viewport`: load when the block scrolls into view',
          '`on immediate`: load as soon as the parent renders',
          'None: the block never renders until a trigger is added',
        ],
        why: 'Without a trigger, a defer block uses `on idle`. Pick `on viewport` for content below the fold, `on interaction` or `on hover` for content the user asks for.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-architecture-bundle',
    4,
    'Find what is in the initial bundle that the first screen does not need.',
    [
      {
        key: 'eager-admin',
        scenario:
          "The build warns that the initial bundle exceeds its budget. The routes import `AdminDashboard` at the top of `app.routes.ts` and use `{ path: 'admin', component: AdminDashboard }`; only 2% of users ever open it.",
        question: 'What is the most effective fix?',
        correct: "Lazy-load it: `loadComponent: () => import('./admin/admin-dashboard')`",
        wrong: [
          'Raise the budget in `angular.json` so the warning goes away',
          'Mark `AdminDashboard` as `OnPush` so it renders faster',
          'Move `AdminDashboard` into the `shared/` folder',
        ],
        why: 'A static import puts the whole admin feature into the initial bundle. With `loadComponent` (or `loadChildren`) it becomes a separate chunk loaded only when someone navigates there.',
      },
      {
        key: 'heavy-widget',
        scenario:
          'The product page imports a large charting library for a price-history chart shown far below the fold.',
        question: 'How do you keep the library out of the page’s initial load?',
        correct: 'Wrap the chart in `@defer (on viewport)` with a placeholder of the same size',
        wrong: [
          'Use `@if (visible)` around the chart component',
          'Import the chart component in `app.config.ts` instead',
          'Render the chart in an `ngAfterViewInit` hook',
        ],
        why: '`@if` still needs the component’s code up front; `@defer` splits it into its own chunk and loads it when the block scrolls into view. A sized placeholder avoids a layout shift.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-architecture-performance',
    4,
    'Ask what work Angular repeats on each change, and why.',
    [
      {
        key: 'track-identity',
        scenario:
          'A list of 2,000 rows is refreshed every 30 seconds with fresh objects from the API (same ids, mostly unchanged data). The profiler shows every row element destroyed and recreated on each refresh. The template uses `@for (row of rows(); track row)`.',
        question: 'What fixes it?',
        correct: '`track row.id`, so rows with the same id keep their DOM elements',
        wrong: [
          '`track $index`, so rows are matched by object identity',
          'Switching the component to `ChangeDetectionStrategy.Eager`',
          'Wrapping the list in `@defer (on idle)`',
        ],
        why: 'Tracking by the object means every new object counts as a new item, so all rows are rebuilt. Tracking by a stable id lets Angular reuse the elements and update only what changed.',
      },
      {
        key: 'template-method',
        scenario:
          'A template shows `{{ summarize(orders()) }}`, where `summarize` loops over thousands of orders. It shows up as hot in the profiler although the orders rarely change.',
        question: 'What is the best change?',
        correct:
          'Make it `readonly summary = computed(() => summarize(this.orders()))` and read `summary()`',
        wrong: [
          'Call `summarize` in `ngOnInit` once and store the result in a field',
          'Move the call into an `effect` that logs the result',
          'Replace the interpolation with `[innerText]="summarize(orders())"`',
        ],
        why: 'A function call in a template runs on every check of the component. A computed signal caches its result and recalculates only when `orders` changes; computing once in `ngOnInit` would miss later updates.',
      },
    ],
  ),
  ...renderFamily(
    'ng-architecture-signal-updates',
    4,
    'A signal notifies only when it gets a new value; components are `OnPush` by default.',
    [
      {
        key: 'mutated',
        code: `import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<button (click)="add()">Add</button><p>{{ tags().length }} tags</p>',\n})\nexport class App {\n  readonly tags = signal(['new']);\n  add() {\n    this.tags().push('sale');\n    this.tags.set(this.tags());\n  }\n}`,
        actions: [{ click: 'button' }],
        correct: 'Add 2 tags',
        wrong: ['Add 1 tags', 'Add 0 tags', 'Add new tags'],
        why: 'The click is a template event, so Angular checks the component and re-reads `tags().length`, which the mutation changed. It works here by accident: anything that depends on the signal itself (a `computed`, an `effect`) is not notified, because `set` with the same array is not a change.',
      },
      {
        key: 'mutated-computed',
        code: `import { Component, computed, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<button (click)="add()">Add</button><p>{{ count() }} tags</p>',\n})\nexport class App {\n  readonly tags = signal(['new']);\n  readonly count = computed(() => this.tags().length);\n  add() {\n    this.tags().push('sale');\n    this.tags.set(this.tags());\n  }\n}`,
        actions: [{ click: 'button' }],
        correct: 'Add 1 tags',
        wrong: ['Add 2 tags', 'Add 0 tags', 'Add tags'],
        why: "`set` with the same array reference is not a change (`Object.is`), so `count` keeps its cached value. Update immutably: `this.tags.update((t) => [...t, 'sale'])`.",
      },
    ],
  ),
  ...outputFamily(
    'ng-architecture-computed-cache',
    3,
    ['A computed signal caches its value.', 'Count how many times the function really runs.'],
    [
      {
        key: 'reads',
        code: "import { computed, signal } from '@angular/core';\n\nlet runs = 0;\nconst prices = signal([30, 10, 20]);\nconst sorted = computed(() => {\n  runs++;\n  return [...prices()].sort((a, b) => a - b);\n});\nsorted();\nsorted();\nsorted();\nconsole.log(runs);",
        output: '1',
        why: 'The first read calculates; later reads return the cached array because `prices` did not change. Expensive template logic belongs in a computed for this reason.',
      },
      {
        key: 'after-change',
        code: "import { computed, signal } from '@angular/core';\n\nlet runs = 0;\nconst prices = signal([30, 10, 20]);\nconst sorted = computed(() => {\n  runs++;\n  return [...prices()].sort((a, b) => a - b);\n});\nsorted();\nprices.set([5]);\nprices.set([5, 1]);\nsorted();\nsorted();\nconsole.log(runs);",
        output: '2',
        why: 'Computed signals are lazy: two writes in a row only mark it stale, and it recalculates once, on the next read.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'ng-architecture-debugging',
    3,
    'Angular ships tools for inspecting a running app and documents every error code.',
    [
      {
        key: 'get-component',
        question:
          'In the browser console of a development build, you select an element in the Elements panel. How do you get the component instance that owns it?',
        correct: '`ng.getComponent($0)`',
        wrong: ['`angular.element($0).scope()`', '`$0.__component`', '`ng.probe($0).instance`'],
        why: 'Development builds expose the `ng` global with helpers such as `ng.getComponent`, `ng.getOwningComponent` and `ng.applyChanges`. `angular.element` belongs to AngularJS, and `ng.probe` was removed long ago.',
      },
      {
        key: 'error-code',
        question:
          'The console shows an error starting with `NG0100`. Where do you find what it means?',
        correct: 'On the Angular error reference page for that code (angular.dev/errors/NG0100)',
        wrong: [
          'In the browser’s list of DOM exception codes',
          'Only in the Angular source code, by searching for the number',
          'In the HTTP status code list, since codes are network errors',
        ],
        why: 'Every `NGxxxx` code has a page explaining the cause and the fix; the error message links to it. NG0100 is `ExpressionChangedAfterItHasBeenChecked`, a binding that changed during the dev-mode check.',
      },
      {
        key: 'profiler',
        question:
          'Users say a page feels slow when they type into its search box. Which tool shows which components are checked on each keystroke and how long each takes?',
        correct: 'The profiler in Angular DevTools',
        wrong: [
          'The Network tab of the browser',
          '`ng build --stats-json` and a bundle analyzer',
          'The Angular Language Service in the editor',
        ],
        why: 'The DevTools profiler records change detection cycles and the time spent per component, so you can spot what is checked too often. Bundle analysis helps with load time, not with runtime work.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-architecture-provider-scope',
    5,
    'A provider is visible only to the injector where it is registered and its children.',
    [
      {
        key: 'sibling-provider',
        component: 'App',
        code: `import { Component, Injectable, inject } from '@angular/core';\n\n@Injectable()\nexport class FilterState {\n  readonly term = 'all';\n}\n\n@Component({ selector: 'app-filters', providers: [FilterState], template: '<p>Filters</p>' })\nexport class Filters {}\n\n@Component({ selector: 'app-results', template: '<p>{{ state.term }}</p>' })\nexport class Results {\n  readonly state = inject(FilterState);\n}\n\n@Component({\n  selector: 'app-root',\n  imports: [Filters, Results],\n  template: '<app-filters /><app-results />',\n})\nexport class App {}`,
        error: 'No provider',
        correct: 'It fails: `Results` cannot see the `FilterState` provided by its sibling',
        wrong: [
          'It renders `Filters all`, sharing the sibling’s instance',
          'It renders `Filters` and leaves `Results` empty',
          'It creates a second `FilterState` for `Results`',
        ],
        why: "Element injectors are looked up through ancestors only. To share state between the two, provide it in their common parent (or make it `providedIn: 'root'` if the whole app shares it).",
      },
      {
        key: 'feature-service',
        component: 'App',
        code: `import { Component, Injectable, inject } from '@angular/core';\n\n@Injectable()\nexport class OrdersStore {\n  readonly count = 3;\n}\n\n@Component({ selector: 'app-header', template: '<p>{{ store.count }} orders</p>' })\nexport class Header {\n  readonly store = inject(OrdersStore);\n}\n\n@Component({ selector: 'app-root', imports: [Header], template: '<app-header />' })\nexport class App {}`,
        error: 'No provider',
        correct: 'It fails: `OrdersStore` is not provided anywhere the header can reach',
        wrong: [
          'It renders `3 orders`: `@Injectable()` registers the class in root',
          'It renders ` orders` with an undefined count',
          'It compiles but logs a warning and renders nothing',
        ],
        why: '`@Injectable()` without `providedIn` only makes the class injectable; it still has to be provided, for example in the orders route’s `providers`. A header outside that route can never see it, which is a sign the state belongs in root.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- ng-security-a11y

const AUTH = `@Injectable({ providedIn: 'root' })
export class Auth {
  readonly token = signal<string | null>('abc123');
}`;

export const securityA11y: readonly QuestionSource[] = [
  ...renderFamily(
    'ng-security-a11y-escaping',
    1,
    'Interpolation always inserts text; only `[innerHTML]` interprets markup.',
    [
      {
        key: 'interpolation',
        code: `import { Component } from '@angular/core';\n\n@Component({ selector: 'app-root', template: '<p>{{ bio }}</p>' })\nexport class App {\n  bio = '<b>Ada</b>';\n}`,
        correct: '<b>Ada</b>',
        wrong: ['Ada', '&lt;b&gt;Ada&lt;/b&gt;', 'b Ada b'],
        why: 'Interpolation sets text content, so the tags appear literally and nothing is parsed as HTML. That is why `{{ }}` is safe for user input.',
      },
      {
        key: 'inner-html',
        code: `import { Component } from '@angular/core';\n\n@Component({ selector: 'app-root', template: '<p [innerHTML]="bio"></p>' })\nexport class App {\n  bio = '<b>Ada</b>';\n}`,
        correct: 'Ada',
        wrong: ['<b>Ada</b>', 'b Ada b', ''],
        why: '`[innerHTML]` parses the string as HTML (after sanitizing it), so the `<b>` element is created and its text is `Ada`.',
      },
      {
        key: 'text-content',
        code: `import { Component } from '@angular/core';\n\n@Component({ selector: 'app-root', template: '<p [textContent]="bio"></p>' })\nexport class App {\n  bio = '<i>Grace</i>';\n}`,
        correct: '<i>Grace</i>',
        wrong: ['Grace', 'i Grace i', ''],
        why: 'Binding `textContent` sets plain text, exactly like interpolation: the markup is shown, not parsed.',
      },
    ],
  ),
  ...renderFamily(
    'ng-security-a11y-url-sanitizing',
    3,
    'Angular checks URLs bound to `href` and similar attributes.',
    [
      {
        key: 'javascript-url',
        code: `import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<a #link [href]="website">Site</a><p>{{ link.getAttribute(\\'href\\') }}</p>',\n})\nexport class App {\n  website = 'javascript:alert(1)';\n}`,
        correct: 'Site unsafe:javascript:alert(1)',
        wrong: ['Site javascript:alert(1)', 'Site', 'Site about:blank'],
        why: 'A `javascript:` URL from data could run code when clicked, so the URL sanitizer prefixes it with `unsafe:`, which makes the link inert (and logs a warning in development).',
      },
      {
        key: 'https-url',
        code: `import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<a #link [href]="website">Site</a><p>{{ link.getAttribute(\\'href\\') }}</p>',\n})\nexport class App {\n  website = 'https://example.com/ada';\n}`,
        correct: 'Site https://example.com/ada',
        wrong: [
          'Site unsafe:https://example.com/ada',
          'Site',
          'Site https%3A%2F%2Fexample.com%2Fada',
        ],
        why: 'Ordinary `http`, `https`, `mailto` and relative URLs pass the sanitizer unchanged. Only dangerous schemes are neutralized.',
      },
      {
        key: 'bypassed',
        code: `import { Component, inject } from '@angular/core';\nimport { DomSanitizer } from '@angular/platform-browser';\n\n@Component({\n  selector: 'app-root',\n  template: '<a #link [href]="website">Site</a><p>{{ link.getAttribute(\\'href\\') }}</p>',\n})\nexport class App {\n  website = inject(DomSanitizer).bypassSecurityTrustUrl('javascript:alert(1)');\n}`,
        correct: 'Site javascript:alert(1)',
        wrong: ['Site unsafe:javascript:alert(1)', 'Site', 'Site about:blank'],
        why: '`bypassSecurityTrustUrl` tells Angular the value is safe, so it is used as is: clicking the link runs the script. Never pass user-controlled data to a `bypassSecurityTrust…` method.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-security-a11y-bypass',
    4,
    'A `bypassSecurityTrust…` call moves the responsibility for safety to you.',
    [
      {
        key: 'user-html',
        scenario:
          'Product reviews may contain bold and italic text. A developer noticed that `[innerHTML]` stripped a `style` attribute and changed the code to `this.html = sanitizer.bypassSecurityTrustHtml(review.body)`.',
        question: 'What is the problem?',
        correct: 'Any reviewer can now inject scripts (stored XSS) that run for every reader',
        wrong: [
          'None: Angular still sanitizes the value when it is rendered',
          'Only performance: bypassing skips a cache',
          'The value must also be passed through `encodeURIComponent`',
        ],
        why: 'Bypassing turns sanitization off for that value. User content should go through the normal `[innerHTML]` sanitizer (or a vetted server-side sanitizer), even if some formatting is lost.',
      },
      {
        key: 'iframe-url',
        scenario:
          "A help page embeds a video with `<iframe [src]=\"url\">`. Angular refuses the binding, so the code builds `url` with `bypassSecurityTrustResourceUrl('https://videos.example.com/' + route.queryParams['id'])`.",
        question: 'What is the safer way to build this URL?',
        correct:
          'Validate the id (for example against `^[a-z0-9-]+$`) before building and trusting the URL',
        wrong: [
          'Trust the full URL from a `src` query parameter instead',
          'Use `[attr.src]`, which skips the check without a bypass',
          'Encode the URL with `btoa` before passing it to the iframe',
        ],
        why: 'Resource URLs load code into your page, so Angular requires an explicit trust decision. Make that decision only for values you control: a fixed origin plus an input that was strictly validated.',
      },
    ],
  ),
  ...blankFamily(
    'ng-security-a11y-interceptor',
    2,
    'Requests are immutable: an interceptor passes on a modified copy.',
    [
      {
        key: 'bearer',
        prompt: 'Complete the interceptor so it adds the token as a bearer header.',
        template: `import { Injectable, inject, signal } from '@angular/core';\nimport { HttpInterceptorFn } from '@angular/common/http';\n\n${AUTH}\n\nexport const authInterceptor: HttpInterceptorFn = (req, next) => {\n  const token = inject(Auth).token();\n  if (!token) return next(req);\n  return next(req.{{blank:copy}}({ {{blank:option}}: { Authorization: \`Bearer \${token}\` } }));\n};`,
        blanks: { copy: ['clone'], option: ['setHeaders'] },
        why: '`HttpRequest` is immutable, so `clone` creates a modified copy; `setHeaders` adds or replaces headers on it. Passing the copy to `next` sends it on.',
      },
      {
        key: 'register',
        prompt:
          'Complete the app configuration so the functional interceptor runs on every request.',
        template: `import { ApplicationConfig } from '@angular/core';\nimport { HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';\n\nexport const authInterceptor: HttpInterceptorFn = (req, next) => next(req);\n\nexport const appConfig: ApplicationConfig = {\n  providers: [provideHttpClient({{blank:feature}}([authInterceptor]))],\n};`,
        blanks: { feature: ['withInterceptors'] },
        why: 'Functional interceptors are registered with `withInterceptors([...])` inside `provideHttpClient`; they run in the order listed.',
      },
      {
        key: 'credentials',
        prompt:
          'The API uses an HttpOnly session cookie on another subdomain. Complete the interceptor so the browser sends the cookie.',
        template: `import { HttpInterceptorFn } from '@angular/common/http';\n\nexport const credentialsInterceptor: HttpInterceptorFn = (req, next) =>\n  req.url.startsWith('https://api.example.com/')\n    ? next(req.clone({ {{blank:option}}: true }))\n    : next(req);`,
        blanks: { option: ['withCredentials'] },
        why: '`withCredentials: true` makes cross-origin requests include cookies. HttpOnly cookies keep the session out of reach of injected scripts; the URL check keeps credentials away from other hosts.',
      },
    ],
  ),
  ...whichCompileFamily(
    'ng-security-a11y-guard-results',
    3,
    'A guard returns a `GuardResult` (`boolean`, `UrlTree` or `RedirectCommand`), possibly async.',
    [
      {
        key: 'redirect',
        question: 'Which of these guards compile?',
        prelude:
          "import { inject } from '@angular/core';\nimport { CanActivateFn, Router } from '@angular/router';\nimport { of } from 'rxjs';\n\ndeclare const signedIn: () => boolean;",
        options: [
          "export const a: CanActivateFn = () => signedIn() || inject(Router).createUrlTree(['/login']);",
          "export const b: CanActivateFn = () => (signedIn() ? true : '/login');",
          'export const c: CanActivateFn = () => of(signedIn());',
          "export const d: CanActivateFn = () => signedIn() || { redirectTo: '/login' };",
        ],
        correct: [
          "export const a: CanActivateFn = () => signedIn() || inject(Router).createUrlTree(['/login']);",
          'export const c: CanActivateFn = () => of(signedIn());',
        ],
        why: 'Guards return `boolean`, `UrlTree` or `RedirectCommand`, directly or as an Observable or Promise. A string or a `{ redirectTo }` object is not a guard result; redirect with a `UrlTree`.',
      },
      {
        key: 'return-url',
        question: 'Which of these guards compile?',
        prelude:
          "import { inject } from '@angular/core';\nimport { CanActivateFn, RedirectCommand, Router } from '@angular/router';\n\ndeclare const signedIn: () => boolean;",
        options: [
          "export const a: CanActivateFn = (_route, state) =>\n  signedIn() || inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });",
          "export const b: CanActivateFn = () => signedIn() || new RedirectCommand(inject(Router).parseUrl('/login'));",
          "export const c: CanActivateFn = () => signedIn() || inject(Router).navigate(['/login']);",
          'export const d: CanActivateFn = () => (signedIn() ? true : null);',
        ],
        correct: [
          "export const a: CanActivateFn = (_route, state) =>\n  signedIn() || inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });",
          "export const b: CanActivateFn = () => signedIn() || new RedirectCommand(inject(Router).parseUrl('/login'));",
          "export const c: CanActivateFn = () => signedIn() || inject(Router).navigate(['/login']);",
        ],
        why: '`c` compiles (a `Promise<boolean>`), but starting a navigation inside a guard is the old pattern: return a `UrlTree` or `RedirectCommand` and let the router redirect. `null` is not a guard result.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-security-a11y-auth-flows',
    5,
    'The browser is under the user’s control; the server must decide.',
    [
      {
        key: 'client-guard',
        scenario:
          "An admin page is protected by `canActivate: [adminGuard]`, which checks `auth.user()?.role === 'admin'`. The API endpoints behind the page do not check roles, because “only admins can reach the page”.",
        question: 'What is wrong with this design?',
        correct:
          'Anyone can call the API directly; the server must check the role on every request',
        wrong: [
          'Nothing: guards run before any admin component is created',
          'The guard should use `canMatch`, which makes it secure',
          'The role should be stored in `localStorage` instead of a signal',
        ],
        why: 'Guards are UX: they decide what to show. Users can change client code or call the API with any tool, so authorization belongs on the server.',
      },
      {
        key: 'refresh-storm',
        scenario:
          'The access token expires. The dashboard sends 6 requests at once; each gets a 401, and the interceptor calls `/auth/refresh` for each, so 6 refresh calls race and some fail.',
        question: 'What should the interceptor do?',
        correct:
          'Share one in-flight refresh: queue the failed requests and retry them with the new token',
        wrong: [
          'Retry each failed request 3 times with `retry(3)` before refreshing',
          'Refresh the token before every request, whether or not it expired',
          'Log the user out whenever more than one request fails',
        ],
        why: 'A single shared refresh (for example a cached observable that later requests wait on) avoids racing refreshes. Also skip the interceptor’s refresh logic for the refresh request itself, or a failing refresh loops forever.',
      },
      {
        key: 'token-leak',
        scenario:
          'The auth interceptor adds `Authorization: Bearer …` to every request. The app also loads exchange rates from a third-party API with `HttpClient`.',
        question: 'What should change?',
        correct: 'Add the header only to requests for your own API’s origin',
        wrong: [
          'Nothing: HTTPS hides the header from the third party',
          'Encode the token with `btoa` before sending it',
          'Send the token as a query parameter instead',
        ],
        why: 'The third-party API receives the header, so your users’ tokens leak to it. Check the request URL in the interceptor (or use `HttpContext` to opt requests in).',
      },
    ],
  ),
  ...choiceFamilyFor(
    'ng-security-a11y-csp',
    5,
    'A strict CSP forbids inline code unless it carries the page’s nonce.',
    [
      {
        key: 'nonce',
        question:
          "The server sends `Content-Security-Policy: style-src 'self' 'nonce-r4nd0m'` with a fresh nonce on every response. How does Angular put that nonce on the `<style>` elements it adds for component styles?",
        correct:
          'Add `ngCspNonce="r4nd0m"` to the root element in `index.html`, or provide `CSP_NONCE`',
        wrong: [
          'Set `"csp": true` in `tsconfig.json`',
          'Add the nonce to each component’s `styles` array',
          'It cannot: component styles must move to an external file',
        ],
        why: 'Angular reads the nonce from the `ngCspNonce` attribute of the root element (or the `CSP_NONCE` token) and adds it to the styles it inserts. The server must generate a new nonce per response.',
      },
      {
        key: 'trusted-types',
        question:
          "What does enabling Trusted Types in the CSP (`require-trusted-types-for 'script'`) add for an Angular app?",
        correct:
          'The browser rejects raw strings in DOM sinks like `innerHTML`, so only Angular’s sanitized or trusted values get through',
        wrong: [
          'It replaces Angular’s sanitizer, which can then be disabled',
          'It encrypts the values bound in templates',
          'It blocks all `[innerHTML]` bindings, even sanitized ones',
        ],
        why: 'Trusted Types is defense in depth: code that writes a string straight into a sink (for example via `ElementRef.nativeElement.innerHTML`) fails, while Angular’s own sanitized output is allowed through its policy.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-security-a11y-aria-bindings',
    2,
    'ARIA attributes are bound with `attr.`; static ones are written as plain attributes.',
    [
      {
        key: 'attr-expanded',
        code: `import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-menu',\n  template: '<button [attr.aria-expanded]="open()" (click)="open.set(!open())">Menu</button>',\n})\nexport class Menu {\n  readonly open = signal(false);\n}`,
        compiles: true,
        why: '`[attr.aria-expanded]` sets the attribute to `"true"` or `"false"` as `open()` changes, so screen readers know the menu’s state.',
      },
      {
        key: 'static-label',
        code: `import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-close',\n  template: '<button type="button" aria-label="Close dialog">×</button>',\n})\nexport class Close {}`,
        compiles: true,
        why: 'A fixed value is a plain attribute. An icon-only button needs an accessible name like this; `×` alone is read as “times”.',
      },
      {
        key: 'unknown-property',
        code: `import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-field',\n  template: '<input [ariaInvalidMessage]="error()" />',\n})\nexport class Field {\n  readonly error = signal('Required');\n}`,
        compiles: false,
        why: '`ariaInvalidMessage` is not a property of `<input>`, and the template type checker reports unknown properties. For ARIA attributes, bind with `[attr.aria-…]`.',
      },
    ],
  ),
  ...renderFamily(
    'ng-security-a11y-aria-state',
    3,
    '`[attr.…]` writes the value as a string; `null` removes the attribute.',
    [
      {
        key: 'expanded',
        code: `import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: \`<button #menu [attr.aria-expanded]="open()" (click)="open.set(!open())">Menu</button>\n    <p>{{ menu.getAttribute('aria-expanded') }}</p>\`,\n})\nexport class App {\n  readonly open = signal(false);\n}`,
        actions: [{ click: 'button' }],
        correct: 'Menu true',
        wrong: ['Menu false', 'Menu', 'Menu aria-expanded'],
        why: 'The click sets `open` to `true` and the binding writes the attribute as the string `"true"`, which screen readers announce as “expanded”.',
      },
      {
        key: 'describedby-null',
        code: `import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: \`<input #name [attr.aria-describedby]="error() ? 'name-error' : null" />\n    <p>[{{ name.hasAttribute('aria-describedby') }}]</p>\`,\n})\nexport class App {\n  readonly error = signal('');\n}`,
        correct: '[false]',
        wrong: ['[true]', '[null]', '[]'],
        why: 'Binding `null` removes the attribute entirely, so the input does not point at an error message that is not shown. An empty string would keep the attribute.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-security-a11y-patterns',
    3,
    'Native elements bring keyboard support and semantics for free.',
    [
      {
        key: 'div-click',
        scenario:
          'A card is clickable through `<div class="card" (click)="open()">`. Keyboard users report they cannot open cards.',
        code: html('<div class="card" (click)="open()">Order #1042</div>'),
        question: 'What is the best fix?',
        correct: 'Use a `<button>` (or a link, if it navigates) for the clickable part',
        wrong: [
          'Add `(keydown)="open()"` to the div',
          'Add `role="button"` to the div',
          'Add `cursor: pointer` so it looks clickable',
        ],
        why: 'A `<button>` is focusable, reacts to Enter and Space, and is announced as a button. Recreating that on a div takes `tabindex`, `role` and key handling, and is easy to get wrong.',
      },
      {
        key: 'unlabeled-input',
        scenario: 'A search field has only a placeholder.',
        code: html('<input type="search" placeholder="Search orders" [formControl]="query" />'),
        question: 'What gives the field a reliable accessible name?',
        correct:
          'A `<label for="…">` (it can be visually hidden), or `aria-label` if there is no visible text',
        wrong: [
          'The placeholder is enough for screen readers',
          'A `title` attribute on the surrounding form',
          'An `id` that describes the field, such as `id="search-orders"`',
        ],
        why: 'Placeholders disappear while typing and are not a dependable label. A real label also enlarges the click target.',
      },
      {
        key: 'async-results',
        scenario:
          'After the user submits a search, results load from the API and a line “12 results” appears. Screen reader users hear nothing.',
        question: 'What announces the new count?',
        correct:
          'Render the count inside an element with `aria-live="polite"` that is present from the start',
        wrong: [
          'Add `autofocus` to the results list',
          'Add `role="alert"` to every result item',
          'Call `alert()` with the count',
        ],
        why: 'A live region announces changes to its content. It must exist before the update; adding a new live element together with the text is often not announced.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-security-a11y-focus',
    4,
    'Where is the keyboard focus after the UI changes?',
    [
      {
        key: 'route-change',
        scenario:
          'In the single-page app, clicking a link swaps the page content, but focus stays on the link in the old navigation. Screen reader users do not notice the new page.',
        question: 'What is a good fix?',
        correct:
          'After each navigation, move focus to the new page’s main heading (with `tabindex="-1"`)',
        wrong: [
          'Reload the whole page on every navigation',
          'Set `autofocus` on the first link of the navigation',
          'Add `aria-live="assertive"` to the `<router-outlet>`',
        ],
        why: 'Browsers move focus on full page loads, SPAs do not. Focusing the main heading after `NavigationEnd` (and updating the page title) tells assistive technology that the page changed.',
      },
      {
        key: 'dialog',
        scenario:
          'A delete confirmation dialog opens from a Delete button. After the dialog closes, the focus is lost at the top of the page.',
        question: 'What should the dialog do?',
        correct: 'Keep focus inside while open, then return it to the Delete button on close',
        wrong: [
          'Focus the page’s first link after closing',
          'Prevent the dialog from being closed with the Escape key',
          'Hide the rest of the page with `display: none` while open',
        ],
        why: 'Keyboard users expect to continue where they were. Libraries such as the CDK’s `Dialog` manage the focus trap and focus restoration for you.',
      },
    ],
  ),
];
