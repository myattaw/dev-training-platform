import type { QuestionSource } from '@pracstack/content-model';
import {
  blankFamily,
  choiceFamilyFor,
  logsFamily,
  multiSelectFamily,
  ngCompilesFamily,
  renderFamily,
  scenarioFamily,
  throwsFamily,
  typeFamily,
} from './builders';

/**
 * Fundamentals: how an Angular application is put together and started, and
 * the metadata of a standalone component.
 */

const CORE = "import { Component } from '@angular/core';";

/** Type-only imports for the option names of the application-structure type questions. */
const appTypes = (code: string): string => {
  const names = ['ApplicationRef', 'EnvironmentProviders', 'Provider', 'Type'].filter(
    (n) => !new RegExp(`\\b${n}\\b`).test(code),
  );
  return names.length ? `import type { ${names.join(', ')} } from '@angular/core';` : '';
};

const PROVIDERS_QUESTION =
  'The exported `providers` are the application-wide providers (as in `app.config.ts`). What text does `App` render? (Text of the elements, separated by single spaces.)';

// ---------------------------------------------------------------- Application structure and bootstrapping

export const appStructure: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-app-structure-files',
    1,
    'Follow the path from the HTML page to the first component.',
    [
      {
        key: 'main',
        question: 'In a new Angular CLI project, what is the job of `src/main.ts`?',
        correct:
          'It starts the application by calling `bootstrapApplication` with the root component and its configuration',
        wrong: [
          'It lists every component of the application so the compiler can find them',
          'It holds the HTML that the browser shows before Angular starts',
          'It configures the build: output folder, assets and budgets',
        ],
        why: '`main.ts` is the entry point of the browser bundle. It calls `bootstrapApplication(App, appConfig)`, which creates the root injector and renders the root component.',
      },
      {
        key: 'config',
        question: 'What does `src/app/app.config.ts` usually contain?',
        correct:
          'An `ApplicationConfig` object whose `providers` set up application-wide services such as the router',
        wrong: [
          'The routes of the application as plain HTML links',
          'The TypeScript compiler options for the project',
          'The root component’s template and styles',
        ],
        why: 'The CLI generates `appConfig: ApplicationConfig` with a `providers` array (for example `provideRouter(routes)`); `main.ts` passes it to `bootstrapApplication`.',
      },
      {
        key: 'index',
        question:
          "The root component has `selector: 'app-root'`. Where does Angular render it when the application starts?",
        correct: 'In the `<app-root>` element of `src/index.html`',
        wrong: [
          'In a new `<div>` that Angular appends to `<body>`',
          'In the first element of `index.html` with an `id` of `app`',
          'Anywhere: Angular replaces the entire `<body>`',
        ],
        why: '`bootstrapApplication` looks for an element in the page that matches the root component’s selector and renders the component inside it.',
      },
    ],
  ),
  ...blankFamily(
    'ng-app-structure-bootstrap',
    2,
    'The bootstrap call takes the root component class and the application configuration.',
    [
      {
        key: 'call',
        prompt:
          'Complete `main.ts` so it starts the application with the root component and its configuration.',
        template:
          "import { ApplicationConfig, Component } from '@angular/core';\nimport { bootstrapApplication } from '@angular/platform-browser';\n\n@Component({ selector: 'app-root', template: '<h1>Shop</h1>' })\nexport class App {}\n\nexport const appConfig: ApplicationConfig = { providers: [] };\n\n{{blank:fn}}({{blank:root}}, appConfig).catch((err) => console.error(err));",
        blanks: { fn: ['bootstrapApplication'], root: ['App'] },
        why: '`bootstrapApplication(App, appConfig)` creates the application from the root component class (not its selector) and returns a promise of the `ApplicationRef`.',
      },
      {
        key: 'package',
        prompt: 'Complete the import of `bootstrapApplication`.',
        template:
          "import { Component } from '@angular/core';\nimport { bootstrapApplication } from '{{blank:pkg}}';\n\n@Component({ selector: 'app-root', template: '<h1>Shop</h1>' })\nexport class App {}\n\nbootstrapApplication(App);",
        blanks: { pkg: ['@angular/platform-browser'] },
        why: 'Starting an application in the browser is the job of `@angular/platform-browser`; components, signals and DI come from `@angular/core`.',
      },
      {
        key: 'config-type',
        prompt: 'Complete `app.config.ts` with the type of the configuration object.',
        template:
          "import { {{blank:name}}, provideBrowserGlobalErrorListeners } from '@angular/core';\nimport { provideRouter, Routes } from '@angular/router';\n\nconst routes: Routes = [];\n\nexport const appConfig: {{blank:type}} = {\n  providers: [provideBrowserGlobalErrorListeners(), provideRouter(routes)],\n};",
        blanks: { name: ['ApplicationConfig'], type: ['ApplicationConfig'] },
        why: '`ApplicationConfig` (from `@angular/core`) describes the second argument of `bootstrapApplication`: mainly its `providers` array.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-app-structure-config',
    3,
    '`ApplicationConfig` has a `providers` array; there is no NgModule-style `imports` or `declarations`.',
    [
      {
        key: 'router-http',
        code: "import { ApplicationConfig } from '@angular/core';\nimport { provideHttpClient } from '@angular/common/http';\nimport { provideRouter, Routes } from '@angular/router';\n\nconst routes: Routes = [];\n\nexport const appConfig: ApplicationConfig = {\n  providers: [provideRouter(routes), provideHttpClient()],\n};",
        compiles: true,
        why: 'Feature functions such as `provideRouter` and `provideHttpClient` return environment providers that go straight into the `providers` array.',
      },
      {
        key: 'not-array',
        code: "import { ApplicationConfig } from '@angular/core';\nimport { provideRouter, Routes } from '@angular/router';\n\nconst routes: Routes = [];\n\nexport const appConfig: ApplicationConfig = {\n  providers: provideRouter(routes),\n};",
        compiles: false,
        why: '`providers` must be an array; a single `EnvironmentProviders` value is not assignable to it. Wrap it: `providers: [provideRouter(routes)]`.',
      },
      {
        key: 'declarations',
        code: "import { ApplicationConfig, Component } from '@angular/core';\n\n@Component({ selector: 'app-header', template: '<h1>Shop</h1>' })\nexport class Header {}\n\nexport const appConfig: ApplicationConfig = {\n  providers: [],\n  declarations: [Header],\n};",
        compiles: false,
        why: '`ApplicationConfig` has no `declarations` (that belongs to NgModules). Standalone components are made available by listing them in the `imports` of the components that use them.',
      },
      {
        key: 'value-provider',
        code: "import { ApplicationConfig, InjectionToken } from '@angular/core';\n\nexport const API_URL = new InjectionToken<string>('API_URL');\n\nexport const appConfig: ApplicationConfig = {\n  providers: [{ provide: API_URL, useValue: 'https://api.example.com' }],\n};",
        compiles: true,
        why: 'Ordinary providers such as `{ provide, useValue }` can sit next to the `provide...()` functions in the same array.',
      },
    ],
  ),
  ...typeFamily(
    'ng-app-structure-types',
    3,
    'Look at what the function promises to return, not at what you pass in.',
    [
      {
        key: 'provide-router',
        code: "import { provideRouter, Routes } from '@angular/router';\n\nconst routes: Routes = [];\nconst routing = provideRouter(routes);",
        expression: 'routing',
        correct: 'EnvironmentProviders',
        wrong: ['Provider[]', 'Routes', 'Type<unknown>'],
        why: '`provideRouter` returns `EnvironmentProviders`: providers that can only be used at the application (environment) level, for example in `ApplicationConfig.providers`, not in a component’s `providers`.',
      },
      {
        key: 'bootstrap',
        code: "import { Component } from '@angular/core';\nimport { bootstrapApplication } from '@angular/platform-browser';\n\n@Component({ selector: 'app-root', template: '' })\nexport class App {}\n\nconst started = bootstrapApplication(App);",
        expression: 'started',
        correct: 'Promise<ApplicationRef>',
        wrong: ['ApplicationRef', 'Promise<App>', 'Promise<void>'],
        why: 'Bootstrapping is asynchronous (initializers may run first), so it returns a promise that resolves to the `ApplicationRef`; that is why `main.ts` attaches a `.catch`.',
      },
    ],
    appTypes,
  ),
  ...renderFamily(
    'ng-app-structure-root-providers',
    3,
    'Application-wide providers are visible to every component; for the same token, the last provider wins.',
    [
      {
        key: 'value',
        question: PROVIDERS_QUESTION,
        code: "import { Component, InjectionToken, inject } from '@angular/core';\n\nexport const SHOP_NAME = new InjectionToken<string>('SHOP_NAME');\n\nexport const providers = [{ provide: SHOP_NAME, useValue: 'Corner Books' }];\n\n@Component({\n  selector: 'app-root',\n  template: '<h1>{{ name }}</h1>',\n})\nexport class App {\n  name = inject(SHOP_NAME);\n}",
        correct: 'Corner Books',
        wrong: ['SHOP_NAME', 'InjectionToken SHOP_NAME', ''],
        why: '`inject(SHOP_NAME)` finds the value registered in the application providers.',
      },
      {
        key: 'last-wins',
        question: PROVIDERS_QUESTION,
        code: "import { Component, InjectionToken, inject } from '@angular/core';\n\nexport const CURRENCY = new InjectionToken<string>('CURRENCY');\n\nexport const providers = [\n  { provide: CURRENCY, useValue: 'USD' },\n  { provide: CURRENCY, useValue: 'EUR' },\n];\n\n@Component({\n  selector: 'app-root',\n  template: '<p>Prices in {{ currency }}</p>',\n})\nexport class App {\n  currency = inject(CURRENCY);\n}",
        correct: 'Prices in EUR',
        wrong: ['Prices in USD', 'Prices in USD,EUR', 'Prices in'],
        why: 'When two providers register the same token in one injector, the later one replaces the earlier. This is how a feature or test configuration overrides a default.',
      },
      {
        key: 'factory',
        question: PROVIDERS_QUESTION,
        code: "import { Component, InjectionToken, inject } from '@angular/core';\n\nexport const ENV = new InjectionToken<string>('ENV');\nexport const BANNER = new InjectionToken<string>('BANNER');\n\nexport const providers = [\n  { provide: ENV, useValue: 'staging' },\n  { provide: BANNER, useFactory: () => 'Env: ' + inject(ENV).toUpperCase() },\n];\n\n@Component({\n  selector: 'app-root',\n  template: '<p>{{ banner }}</p>',\n})\nexport class App {\n  banner = inject(BANNER);\n}",
        correct: 'Env: STAGING',
        wrong: ['Env: staging', 'Env: ENV', 'Env:'],
        why: 'A `useFactory` provider can `inject` other application providers; the factory runs once, when `BANNER` is first requested.',
      },
    ],
  ),
  ...logsFamily(
    'ng-app-structure-initializers',
    4,
    'Application initializers run while the application starts, before the root component is created.',
    [
      {
        key: 'order',
        code: "import { Component, provideAppInitializer } from '@angular/core';\n\nexport const providers = [provideAppInitializer(() => console.log('load settings'))];\n\n@Component({\n  selector: 'app-root',\n  template: '<p>Ready</p>',\n})\nexport class App {\n  constructor() {\n    console.log('create App');\n  }\n}",
        component: 'App',
        correct: 'load settings, create App',
        wrong: ['create App, load settings', 'create App', 'load settings'],
        why: '`provideAppInitializer` registers a function that Angular runs during startup, before it creates the root component.',
      },
      {
        key: 'async',
        code: "import { Component, provideAppInitializer } from '@angular/core';\n\nexport const providers = [\n  provideAppInitializer(\n    () => new Promise<void>((resolve) => setTimeout(() => { console.log('config loaded'); resolve(); }, 20)),\n  ),\n];\n\n@Component({\n  selector: 'app-root',\n  template: '<p>Ready</p>',\n})\nexport class App {\n  constructor() {\n    console.log('create App');\n  }\n}",
        component: 'App',
        correct: 'config loaded, create App',
        wrong: ['create App, config loaded', 'create App', 'config loaded'],
        why: 'When the initializer returns a promise (or an observable), startup waits for it, so the configuration is ready before any component reads it.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-app-structure-missing-provider',
    4,
    'A token that nobody provides cannot be injected.',
    [
      {
        key: 'token',
        code: "import { Component, InjectionToken, inject } from '@angular/core';\n\nexport const API_URL = new InjectionToken<string>('API_URL');\n\n@Component({\n  selector: 'app-root',\n  template: '<p>{{ url }}</p>',\n})\nexport class App {\n  url = inject(API_URL);\n}",
        component: 'App',
        error: 'NG0201',
        correct: 'It fails with NG0201: there is no provider for `API_URL`',
        wrong: [
          'It renders an empty paragraph, because the token has no value yet',
          'It renders `API_URL`, the token’s description',
          'It fails to compile, because the token is not in `imports`',
        ],
        why: 'An `InjectionToken` without a `factory` has no value until something provides it, for example `{ provide: API_URL, useValue: ... }` in `app.config.ts`. The compiler cannot know which providers will exist, so this fails at run time.',
      },
      {
        key: 'plain-class',
        code: "import { Component, inject } from '@angular/core';\n\nexport class CartService {\n  items: string[] = [];\n}\n\n@Component({\n  selector: 'app-root',\n  template: '<p>{{ cart.items.length }} items</p>',\n})\nexport class App {\n  cart = inject(CartService);\n}",
        component: 'App',
        error: 'NG0201',
        correct: 'It fails with NG0201: `CartService` has no provider',
        wrong: [
          'It renders `0 items`, because Angular creates any class on demand',
          'It renders ` items`, because the service is `undefined`',
          'It fails to compile, because `CartService` is not exported from a module',
        ],
        why: "Angular creates a class only if a provider for it exists. Add `@Injectable({ providedIn: 'root' })` to the class, or list it in `providers`.",
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-app-structure-project',
    2,
    'Recent CLI versions generate standalone applications with short file names.',
    [
      {
        key: 'new-project',
        question: 'Which files does `ng new shop` create in a current Angular CLI project?',
        options: [
          '`src/main.ts`',
          '`src/app/app.config.ts`',
          '`src/app/app.ts`',
          '`angular.json`',
          '`src/app/app.module.ts`',
        ],
        correct: ['`src/main.ts`', '`src/app/app.config.ts`', '`src/app/app.ts`', '`angular.json`'],
        why: 'New projects are standalone: `main.ts` bootstraps `App` (in `app.ts`, following the newer naming style without the `.component` suffix) with `app.config.ts`, and `angular.json` configures the workspace. No root NgModule is generated.',
      },
      {
        key: 'app-providers',
        question: 'Which of these belong in the `providers` of `app.config.ts`?',
        options: [
          '`provideRouter(routes)`',
          '`provideHttpClient()`',
          "`{ provide: API_URL, useValue: '/api' }`",
          'The root component class `App`',
          '`FormsModule`, so every template can use `ngModel`',
        ],
        correct: [
          '`provideRouter(routes)`',
          '`provideHttpClient()`',
          "`{ provide: API_URL, useValue: '/api' }`",
        ],
        why: 'Application providers configure services and features for the whole app. Components are passed to `bootstrapApplication` or imported where used, and template directives such as `ngModel` come from each component’s `imports`.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-app-structure-scenarios',
    4,
    'Decide where the configuration lives: the whole application, or one component.',
    [
      {
        key: 'http-everywhere',
        scenario:
          'Several services in the app inject `HttpClient`, and the team wants interceptors that apply to every request.',
        question: 'Where should `provideHttpClient(withInterceptors([...]))` go?',
        correct: 'In the `providers` of `appConfig` in `app.config.ts`',
        wrong: [
          'In the `imports` of every component that uses a service with `HttpClient`',
          'In the `providers` of each service’s `@Injectable` decorator',
          'In `index.html`, as a script tag before `main.js`',
        ],
        why: 'HTTP is application-wide infrastructure: configured once in the root environment injector, it is shared by every service, and the interceptors see every request.',
      },
      {
        key: 'with-fetch',
        scenario:
          'An older app has `provideHttpClient(withFetch())` in `app.config.ts`. After upgrading to Angular 22, the IDE marks `withFetch` as deprecated.',
        question: 'What is the right reading of that?',
        correct:
          'The fetch-based backend is now the default, so `provideHttpClient()` alone behaves the same',
        wrong: [
          'Fetch support was removed; the app now has to use `XMLHttpRequest` explicitly',
          '`HttpClient` itself is deprecated in favor of calling `fetch` directly',
          'The function moved and must be imported from `@angular/core`',
        ],
        why: 'In Angular 22 `withFetch` is deprecated because `FetchBackend` is already the default `HttpBackend`; removing the call changes nothing.',
      },
      {
        key: 'server-config',
        scenario:
          'The app is also rendered on the server. The server needs every browser provider plus server rendering providers, and the team does not want to copy the list.',
        question: 'Which API combines the configurations?',
        correct: '`mergeApplicationConfig(appConfig, serverConfig)`',
        wrong: [
          '`bootstrapApplication(App, appConfig, serverConfig)` with both configs as arguments',
          '`{ ...appConfig, ...serverConfig }`, which concatenates the providers',
          '`appConfig.providers.push(serverConfig)` in `main.ts`',
        ],
        why: '`mergeApplicationConfig` concatenates the `providers` of several configurations. A plain object spread would replace the first `providers` array with the second.',
      },
      {
        key: 'router-where',
        scenario:
          'A new developer adds `provideRouter(routes)` to the `providers` array of the root component `App`, next to a service the component uses, and the build fails.',
        question: 'What is the fix, and why?',
        correct:
          'Move it to `appConfig.providers`: router setup is application-level configuration, which component `providers` do not accept',
        wrong: [
          'Add `RouterModule` to the component `imports` as well, so the component may provide it',
          'Wrap it in `importProvidersFrom(provideRouter(routes))` inside the component',
          'Mark the component `standalone: false` so it can register application providers',
        ],
        why: 'The router is one per application: it owns the URL, navigation and the routes. `provideRouter` returns environment providers, which belong to the application (or a lazy route), and the compiler rejects them in a component. In a real app this is why `app.config.ts` holds routing, HTTP and other app-wide setup, while component `providers` are for per-component instances.',
      },
      {
        key: 'feature-scope',
        scenario:
          'A reporting feature is lazy loaded under `/reports`. Its `ReportCache` service is used only there, and the team wants it created only when someone opens reports, without adding it to the app-wide configuration.',
        question: 'Where is the best place to provide `ReportCache`?',
        correct:
          'In the `providers` of the `/reports` route, so it is created for that part of the app',
        wrong: [
          'In `appConfig.providers`, so it is ready before anyone needs it',
          'In `index.html`, as a global object',
          'In the `imports` of every reporting component',
        ],
        why: 'Route `providers` create an environment injector for that route and its children: the service is shared by the feature, created only when the feature is used, and not part of the root configuration. Application providers are for what the whole app needs; putting feature services there makes everything global and harder to change.',
      },
    ],
  ),
  ...renderFamily(
    'ng-app-structure-provider-levels',
    5,
    'A component’s own `providers` create a separate instance for that component and its children.',
    [
      {
        key: 'component-override',
        question: PROVIDERS_QUESTION,
        code: "import { Component, InjectionToken, inject } from '@angular/core';\n\nexport const THEME = new InjectionToken<string>('THEME');\nexport const providers = [{ provide: THEME, useValue: 'light' }];\n\n@Component({\n  selector: 'app-panel',\n  providers: [{ provide: THEME, useValue: 'dark' }],\n  template: '<span>{{ theme }}</span>',\n})\nexport class Panel {\n  theme = inject(THEME);\n}\n\n@Component({\n  selector: 'app-root',\n  imports: [Panel],\n  template: '<span>{{ theme }}</span> <app-panel />',\n})\nexport class App {\n  theme = inject(THEME);\n}",
        correct: 'light dark',
        wrong: ['light light', 'dark dark', 'dark light'],
        why: 'Injection starts at the requesting component and walks up. `Panel` finds its own provider first; `App` has none, so it reaches the application provider.',
      },
      {
        key: 'separate-instances',
        question: PROVIDERS_QUESTION,
        code: "import { Component, Injectable, inject } from '@angular/core';\n\n@Injectable()\nexport class Counter {\n  value = 0;\n}\nexport const providers = [Counter];\n\n@Component({\n  selector: 'app-tile',\n  providers: [Counter],\n  template: '<span>{{ counter.value }}</span>',\n})\nexport class Tile {\n  counter = inject(Counter);\n  constructor() {\n    this.counter.value++;\n  }\n}\n\n@Component({\n  selector: 'app-root',\n  imports: [Tile],\n  template: '<app-tile /><app-tile /><span>{{ root.value }}</span>',\n})\nexport class App {\n  root = inject(Counter);\n}",
        correct: '1 1 0',
        wrong: ['1 2 2', '2 2 2', '1 2 0'],
        why: 'Each `Tile` lists `Counter` in its own `providers`, so each gets a new instance and increments it once. The root component injects the application-wide instance, which nobody changed.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- Standalone components

export const standaloneComponents: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-standalone-components-metadata',
    1,
    'The decorator says where the component appears, what it shows, and what its template may use.',
    [
      {
        key: 'selector',
        question: "A component has `selector: 'app-user-card'`. What does the selector decide?",
        correct:
          'Which elements in other templates become an instance of this component: here `<app-user-card>`',
        wrong: [
          'The file name the CLI uses for the component',
          'The CSS class that Angular adds to the component’s root element',
          'The URL at which the router shows the component',
        ],
        why: 'The selector is a CSS selector that Angular matches against elements in templates; each match gets an instance of the component.',
      },
      {
        key: 'imports',
        question: 'What does the `imports` array of a standalone component control?',
        correct: 'Which components, directives and pipes its own template may use',
        wrong: [
          'Which services the component can `inject`',
          'Which TypeScript modules the file may import',
          'Which components may use this component in their templates',
        ],
        why: 'A standalone component’s template can use only what is listed in its `imports` (built-in syntax such as `@if` needs nothing). Services come from providers, not from `imports`.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-standalone-components-imports',
    2,
    'Every component, directive and pipe used in the template must be listed in `imports`.',
    [
      {
        key: 'missing-child',
        code: `${CORE}\n\n@Component({\n  selector: 'app-badge',\n  template: '<span>New</span>',\n})\nexport class Badge {}\n\n@Component({\n  selector: 'app-root',\n  template: '<h2>Offers <app-badge /></h2>',\n})\nexport class App {}`,
        compiles: false,
        why: '`App` does not import `Badge`, so `<app-badge>` is an unknown element in its template. Add `imports: [Badge]`.',
      },
      {
        key: 'imported-child',
        code: `${CORE}\n\n@Component({\n  selector: 'app-badge',\n  template: '<span>New</span>',\n})\nexport class Badge {}\n\n@Component({\n  selector: 'app-root',\n  imports: [Badge],\n  template: '<h2>Offers <app-badge /></h2>',\n})\nexport class App {}`,
        compiles: true,
        why: 'With `Badge` in `imports`, the compiler matches `<app-badge>` to the component.',
      },
      {
        key: 'missing-pipe',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: '<p>{{ name | uppercase }}</p>',\n})\nexport class App {\n  name = 'ana';\n}`,
        compiles: false,
        why: 'Pipes also need to be imported: without `UpperCasePipe` in `imports`, the compiler reports that no pipe named `uppercase` is found.',
      },
      {
        key: 'imported-pipe',
        code: `import { UpperCasePipe } from '@angular/common';\n${CORE}\n\n@Component({\n  selector: 'app-root',\n  imports: [UpperCasePipe],\n  template: '<p>{{ name | uppercase }}</p>',\n})\nexport class App {\n  name = 'ana';\n}`,
        compiles: true,
        why: 'Importing the pipe class makes its name `uppercase` available in the template.',
      },
    ],
  ),
  ...renderFamily(
    'ng-standalone-components-selectors',
    2,
    'A selector can match an element name, an attribute, or both.',
    [
      {
        key: 'element',
        code: `${CORE}\n\n@Component({\n  selector: 'app-greeting',\n  template: '<p>Hello!</p>',\n})\nexport class Greeting {}\n\n@Component({\n  selector: 'app-root',\n  imports: [Greeting],\n  template: '<app-greeting /><app-greeting />',\n})\nexport class App {}`,
        correct: 'Hello! Hello!',
        wrong: ['Hello!', 'app-greeting app-greeting', ''],
        why: 'Each matching element creates its own instance, so the greeting renders twice.',
      },
      {
        key: 'attribute',
        code: `${CORE}\n\n@Component({\n  selector: '[appPrice]',\n  template: '<b>$9</b> only',\n})\nexport class Price {}\n\n@Component({\n  selector: 'app-root',\n  imports: [Price],\n  template: '<p>Now: <span appPrice></span></p>',\n})\nexport class App {}`,
        correct: 'Now: $9 only',
        wrong: ['Now:', 'Now: appPrice', 'Now: <b>$9</b> only'],
        why: 'An attribute selector such as `[appPrice]` turns the `<span>` that carries the attribute into the component’s host element, and the component’s template renders inside it.',
      },
      {
        key: 'element-and-attribute',
        code: `${CORE}\n\n@Component({\n  selector: 'app-tag, [appTag]',\n  template: '#tag',\n})\nexport class Tag {}\n\n@Component({\n  selector: 'app-root',\n  imports: [Tag],\n  template: '<app-tag /> <li appTag></li> <li>plain</li>',\n})\nexport class App {}`,
        correct: '#tag #tag plain',
        wrong: ['#tag plain', '#tag #tag #tag', '#tag'],
        why: 'A comma-separated selector matches either form, so both the element and the `<li>` with the attribute become `Tag` instances; the plain `<li>` does not match.',
      },
    ],
  ),
  ...blankFamily(
    'ng-standalone-components-decorator',
    2,
    'Each part of the component’s metadata has its own property name.',
    [
      {
        key: 'imports',
        prompt: 'Complete the metadata so the template can use the `Avatar` component.',
        template: `${CORE}\n\n@Component({ selector: 'app-avatar', template: '<img src="/me.png" alt="Me">' })\nexport class Avatar {}\n\n@Component({\n  selector: 'app-profile',\n  {{blank:prop}}: [Avatar],\n  template: '<app-avatar />',\n})\nexport class Profile {}`,
        blanks: { prop: ['imports'] },
        why: 'Components, directives and pipes that a template uses go into `imports`.',
      },
      {
        key: 'styles',
        prompt: 'Complete the metadata to give the component inline CSS.',
        template: `${CORE}\n\n@Component({\n  selector: 'app-note',\n  template: '<p>Saved</p>',\n  {{blank:prop}}: 'p { color: green; }',\n})\nexport class Note {}`,
        blanks: { prop: ['styles'] },
        why: '`styles` takes inline CSS (a string or an array of strings); `styleUrl` and `styleUrls` point to CSS files instead.',
      },
      {
        key: 'encapsulation',
        prompt:
          'Complete the metadata so the component’s CSS is not scoped and applies to the whole page.',
        template: `import { Component, ViewEncapsulation } from '@angular/core';\n\n@Component({\n  selector: 'app-theme',\n  template: '<p>Theme</p>',\n  styles: 'body { margin: 0; }',\n  encapsulation: ViewEncapsulation.{{blank:mode}},\n})\nexport class Theme {}`,
        blanks: { mode: ['None'] },
        why: '`ViewEncapsulation.None` adds the styles to the page without scoping attributes, so they affect every matching element. The default, `Emulated`, scopes them to the component.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-standalone-components-styles',
    3,
    'By default, a component’s CSS applies only to the elements in its own template.',
    [
      {
        key: 'child-not-styled',
        scenario:
          "`App` has `styles: 'p { color: red; }'`. Its template contains `<p>Intro</p>` and `<app-footer />`, and the footer’s template contains `<p>Contact</p>`.",
        question: 'Which paragraphs are red?',
        correct: 'Only `Intro`: the parent’s styles are scoped to its own template',
        wrong: [
          'Both: CSS rules always apply to the whole page',
          'Only `Contact`: component styles apply to children only',
          'Neither: inline `styles` need `ViewEncapsulation.None` to work',
        ],
        why: 'With the default emulated encapsulation, Angular rewrites the selectors with an attribute that only elements of `App`’s own template carry, so the footer’s paragraph is not matched.',
      },
      {
        key: 'host',
        scenario:
          'A `app-card` component should have a border and padding around everything it renders, without wrapping its template in an extra `<div>`.',
        question: 'Which CSS in the component’s `styles` does that?',
        correct: '`:host { display: block; border: 1px solid #ccc; padding: 1rem; }`',
        wrong: [
          '`app-card { display: block; border: 1px solid #ccc; padding: 1rem; }` in any component',
          '`body > * { border: 1px solid #ccc; padding: 1rem; }`',
          '`.card { border: 1px solid #ccc; padding: 1rem; }` with no class anywhere',
        ],
        why: '`:host` targets the component’s own host element (`<app-card>`). Host elements are inline by default, so `display: block` makes the box model work.',
      },
      {
        key: 'template-url',
        scenario:
          'A component’s template has grown to 120 lines of HTML, and the team wants editor support for HTML in it.',
        question: 'What is the usual change?',
        correct:
          "Move the markup to `card.html` and use `templateUrl: './card.html'` instead of `template`",
        wrong: [
          'Keep `template` and add `templateUrl` so Angular merges both',
          'Move the markup into `index.html` inside the component’s element',
          'Split it into `styles` and `template` so the CSS is separate',
        ],
        why: 'A component has either an inline `template` or a `templateUrl` pointing to a separate HTML file, never both. Separate files are common for larger templates; inline templates suit small ones.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-standalone-components-metadata-rules',
    3,
    'The compiler validates the decorator itself, not only the template.',
    [
      {
        key: 'template-and-url',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: '<p>Inline</p>',\n  templateUrl: './app.html',\n})\nexport class App {}`,
        compiles: false,
        why: 'A component can have `template` or `templateUrl`, not both; the compiler rejects the combination.',
      },
      {
        key: 'unknown-element-typo',
        code: `${CORE}\n\n@Component({\n  selector: 'app-tag-list',\n  template: '<ul><li>a</li></ul>',\n})\nexport class TagList {}\n\n@Component({\n  selector: 'app-root',\n  imports: [TagList],\n  template: '<app-taglist />',\n})\nexport class App {}`,
        compiles: false,
        why: 'The selector is `app-tag-list`, so `<app-taglist>` matches nothing and is reported as an unknown element, even though `TagList` is imported.',
      },
      {
        key: 'custom-elements-schema',
        code: `import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  schemas: [CUSTOM_ELEMENTS_SCHEMA],\n  template: '<sl-button variant="primary">Save</sl-button>',\n})\nexport class App {}`,
        compiles: true,
        why: '`CUSTOM_ELEMENTS_SCHEMA` tells the compiler to accept unknown elements with dashes, which is meant for Web Components from other libraries. It also hides typos, so use it only where needed.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-standalone-components-legacy',
    4,
    'Standalone is the default; only components declared in an NgModule set `standalone: false`.',
    [
      {
        key: 'explicit-true',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  standalone: true,\n  template: '<p>Hi</p>',\n})\nexport class App {}`,
        compiles: true,
        why: '`standalone: true` is still accepted but redundant, because it is the default. Older code (before Angular 19) needed it; `ng update` removes it.',
      },
      {
        key: 'import-non-standalone',
        code: `${CORE}\n\n@Component({\n  selector: 'app-old-banner',\n  standalone: false,\n  template: '<p>Legacy</p>',\n})\nexport class OldBanner {}\n\n@Component({\n  selector: 'app-root',\n  imports: [OldBanner],\n  template: '<app-old-banner />',\n})\nexport class App {}`,
        compiles: false,
        why: 'A component with `standalone: false` must be declared in an NgModule; a standalone component cannot import it directly. Import the NgModule that declares and exports it, or migrate it to standalone.',
      },
      {
        key: 'common-module',
        code: `import { CommonModule } from '@angular/common';\n${CORE}\n\n@Component({\n  selector: 'app-root',\n  imports: [CommonModule],\n  template: '<p *ngIf="show">{{ when | date: "yyyy" }}</p>',\n})\nexport class App {\n  show = true;\n  when = new Date(2024, 0, 1);\n}`,
        compiles: true,
        why: '`CommonModule` exports the classic directives and pipes (`NgIf`, `DatePipe`, …), so legacy templates still compile. New code uses `@if` and imports individual pipes.',
      },
    ],
  ),
  ...renderFamily(
    'ng-standalone-components-host-content',
    4,
    'A component’s template replaces what is written inside its host element, unless the template projects it.',
    [
      {
        key: 'content-dropped',
        code: `${CORE}\n\n@Component({\n  selector: 'button[appBusy]',\n  template: '<span>Wait</span>',\n})\nexport class Busy {}\n\n@Component({\n  selector: 'app-root',\n  imports: [Busy],\n  template: '<button appBusy>Save</button>',\n})\nexport class App {}`,
        correct: 'Wait',
        wrong: ['Wait Save', 'Save', 'Save Wait'],
        why: 'The `<button>` becomes the host of `Busy`, and the component renders only its own template. The text `Save` is not shown because the template has no `<ng-content />`.',
      },
      {
        key: 'content-projected',
        code: `${CORE}\n\n@Component({\n  selector: 'button[appBusy]',\n  template: '<span>Wait</span> <ng-content />',\n})\nexport class Busy {}\n\n@Component({\n  selector: 'app-root',\n  imports: [Busy],\n  template: '<button appBusy>Save</button>',\n})\nexport class App {}`,
        correct: 'Wait Save',
        wrong: ['Wait', 'Save', 'Save Wait'],
        why: '`<ng-content />` marks where the host element’s original content is projected, after the `Wait` span here.',
      },
      {
        key: 'selector-not-matching',
        code: `${CORE}\n\n@Component({\n  selector: 'button[appBusy]',\n  template: '<span>Wait</span>',\n})\nexport class Busy {}\n\n@Component({\n  selector: 'app-root',\n  imports: [Busy],\n  template: '<a href="#" appBusy>Save</a> <button appBusy>Send</button>',\n})\nexport class App {}`,
        correct: 'Save Wait',
        wrong: ['Wait Wait', 'Save Send', 'Wait Send'],
        why: '`button[appBusy]` matches only `<button>` elements with the attribute. On the `<a>`, `appBusy` is just an attribute, so the link keeps its text.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-standalone-components-encapsulation',
    5,
    'Compare where the styles end up and which elements they can reach.',
    [
      {
        key: 'modes',
        question: 'Which statements about `encapsulation` are true?',
        options: [
          '`Emulated` (the default) scopes styles by adding generated attributes to the component’s elements',
          '`None` adds the component’s styles to the page as global CSS',
          '`ShadowDom` renders the component inside a native shadow root',
          '`Emulated` prevents global stylesheets from affecting the component',
          '`None` removes the component’s styles entirely',
        ],
        correct: [
          '`Emulated` (the default) scopes styles by adding generated attributes to the component’s elements',
          '`None` adds the component’s styles to the page as global CSS',
          '`ShadowDom` renders the component inside a native shadow root',
        ],
        why: 'Emulated encapsulation keeps the component’s rules from leaking out, but global styles still reach in. `None` makes the rules global, and `ShadowDom` uses the browser’s shadow DOM, which also blocks most global styles.',
      },
      {
        key: 'standalone-facts',
        question: 'Which statements about standalone components in Angular 22 are true?',
        options: [
          'Components are standalone unless they set `standalone: false`',
          'A standalone component can import an NgModule to use what it exports',
          'Listing a component in `imports` makes it usable in the template only of the importing component',
          'A standalone component must be declared in exactly one NgModule',
          'Services must be listed in `imports` before they can be injected',
        ],
        correct: [
          'Components are standalone unless they set `standalone: false`',
          'A standalone component can import an NgModule to use what it exports',
          'Listing a component in `imports` makes it usable in the template only of the importing component',
        ],
        why: 'Standalone is the default; NgModules can still be imported for legacy libraries. Imports are per component, not global, and services are found through providers, not `imports`.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-standalone-components-review',
    5,
    'Ask what the compiler and the selector actually see.',
    [
      {
        key: 'shared-imports',
        scenario:
          'A team creates `export const SHARED = [Avatar, Badge, DatePipe];` and writes `imports: [SHARED]` in many components. A reviewer worries that this does not compile.',
        question: 'What is the right answer?',
        correct: 'It compiles: `imports` accepts nested arrays, and the compiler flattens them',
        wrong: [
          'It fails: every class must be listed directly in `imports`',
          'It compiles, but the pipes inside the array are ignored at run time',
          'It fails unless `SHARED` is wrapped in an NgModule',
        ],
        why: 'The `imports` array may contain arrays of standalone components, directives and pipes, as long as the compiler can resolve them statically. It is a lightweight way to share common imports.',
      },
      {
        key: 'selector-style',
        scenario:
          "A code review flags `selector: 'userCard'` on a new component and asks for `app-user-card`.",
        question: 'What is the main reason for the dashed prefix?',
        correct:
          'Element names with a dash cannot clash with current or future native HTML elements, and the prefix marks the component as the app’s own',
        wrong: [
          'Angular only matches selectors that start with `app-`',
          'Camel-case selectors compile, but the component never renders',
          'Dashes make the component load faster',
        ],
        why: 'Custom element names must contain a dash per the HTML spec, which keeps them distinct from native tags. A project prefix (such as `app-` or a team prefix) also avoids collisions with library components.',
      },
    ],
  ),
];
