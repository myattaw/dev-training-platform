import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, html, ts } from '../helpers';

export const fundamentalsLessons: readonly LessonSource[] = [
  {
    skillId: 'ng-app-structure',
    version: 1,
    versions: 'Angular 20 and later (standalone, zoneless by default since Angular 21)',
    summary:
      'How an Angular application starts: one root component, one application configuration, and the providers every part of the app can inject.',
    objectives: [
      'Name the files that start an Angular application and what each one does.',
      'Bootstrap a standalone root component with `bootstrapApplication` and an `ApplicationConfig`.',
      'Decide which providers belong in the application configuration and which belong closer to a feature.',
      'Predict which value a component gets when a token is provided more than once.',
      'Run setup work before the first screen renders with `provideAppInitializer`.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A browser loads `index.html`, which contains one custom element such as `<app-root>`. Angular then runs `main.ts`, which calls `bootstrapApplication` with two things: the root component (the one whose selector matches that element) and the application configuration.',
      },
      {
        kind: 'paragraph',
        text: 'The application configuration is an `ApplicationConfig`: an object with a `providers` array. Everything registered there lives in the root (environment) injector, so every component and service in the app can `inject` it. This is where routing (`provideRouter`), HTTP (`provideHttpClient`) and app-wide settings go.',
      },
      {
        kind: 'code',
        caption: 'The three files that start a typical application, shown together.',
        code: ts(`import { ApplicationConfig, Component, provideBrowserGlobalErrorListeners } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, Routes } from '@angular/router';

// app.routes.ts
export const routes: Routes = [];

// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [provideBrowserGlobalErrorListeners(), provideRouter(routes)],
};

// app.ts: the root component. Its selector matches <app-root> in index.html.
@Component({
  selector: 'app-root',
  template: '<h1>Bookshop</h1>',
})
export class App {}

// main.ts
bootstrapApplication(App, appConfig).catch((err) => console.error(err));`),
      },
      {
        kind: 'paragraph',
        text: 'Bootstrapping is asynchronous: initializers may run first, so `bootstrapApplication` returns a promise of the `ApplicationRef`. The generated `main.ts` attaches a `.catch` so a startup failure is reported instead of leaving a blank page.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Keep `main.ts` tiny. Configuration belongs in `app.config.ts`, where tests and server rendering can reuse it.',
      },
    ],
    concepts: [
      {
        term: 'Root component',
        text: 'The standalone component passed to `bootstrapApplication`. Angular finds the element matching its selector in `index.html` and renders the component there; every other component appears inside it.',
      },
      {
        term: '`ApplicationConfig`',
        text: 'An object with a `providers` array. Providers listed there are created in the environment injector at the root of the application, so they are available everywhere.',
      },
      {
        term: 'Environment providers',
        text: 'Functions like `provideRouter` and `provideHttpClient` return `EnvironmentProviders`. They configure the application (or a lazy-loaded route), and the compiler rejects them in a component’s `providers`, where only ordinary providers are allowed.',
      },
      {
        term: 'Injection tokens',
        text: 'An `InjectionToken<T>` names a value that is not a class, such as a setting or a string. You provide it with `useValue` or `useFactory` and read it with `inject(TOKEN)`, fully typed as `T`.',
        code: ts(`import { InjectionToken } from '@angular/core';

export const API_URL = new InjectionToken<string>('API_URL');

export const providers = [{ provide: API_URL, useValue: 'https://api.example.com' }];`),
      },
      {
        term: 'Last provider wins',
        text: 'If the same token is provided twice in one injector, the later registration replaces the earlier one. This is how a test or a feature configuration overrides a default.',
      },
      {
        term: 'Application initializers',
        text: '`provideAppInitializer(fn)` runs `fn` while the application starts, before the root component is created. If `fn` returns a promise or observable, startup waits for it.',
      },
    ],
    syntax: [
      {
        title: 'Bootstrap with a configuration',
        code: fragment(
          'typescript',
          'bootstrapApplication(App, appConfig).catch((err) => console.error(err));',
        ),
      },
      {
        title: 'Provide and read a value',
        code: fragment(
          'typescript',
          `{ provide: TOKEN, useValue: value }          // a fixed value
{ provide: TOKEN, useFactory: () => compute() } // computed once, may inject()
readonly value = inject(TOKEN);                 // in a component or service`,
        ),
      },
    ],
    examples: [
      {
        title: 'An application-wide setting',
        goal: 'Make a store name configurable in one place and show it in the root component.',
        code: ts(`import { ApplicationConfig, Component, InjectionToken, inject } from '@angular/core';

export const STORE_NAME = new InjectionToken<string>('STORE_NAME');

export const appConfig: ApplicationConfig = {
  providers: [{ provide: STORE_NAME, useValue: 'Harbor Books' }],
};

@Component({
  selector: 'app-root',
  template: '<header>{{ storeName }}</header>',
})
export class App {
  protected readonly storeName = inject(STORE_NAME);
}`),
        steps: [
          'Declare a typed token: `InjectionToken<string>` gives `inject(STORE_NAME)` the type `string`.',
          'Register a value for it in `appConfig.providers`, the root of the application.',
          'Read it with `inject` in a field initializer, which runs in an injection context.',
          'The template shows the value, not the token: the header reads `Harbor Books`.',
        ],
      },
      {
        title: 'Overriding a default',
        goal: 'See which value wins when the same token is provided twice in one injector.',
        code: ts(
          `import { InjectionToken, Injector } from '@angular/core';

const CURRENCY = new InjectionToken<string>('CURRENCY');

const injector = Injector.create({
  providers: [
    { provide: CURRENCY, useValue: 'USD' },
    { provide: CURRENCY, useValue: 'GBP' },
  ],
});

console.log(injector.get(CURRENCY));`,
          'GBP',
        ),
        steps: [
          'Both providers register the same token in the same injector.',
          'Registration happens in order, and each one replaces the previous one.',
          'So the injector returns the last value: `GBP`. A test can append an override after the defaults in exactly this way.',
        ],
      },
      {
        title: 'Work before the first render',
        goal: 'Load settings before any component is created.',
        code: ts(`import { ApplicationConfig, Injectable, provideAppInitializer, inject } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Settings {
  theme = 'light';
  load(): Promise<void> {
    this.theme = 'dark';
    return Promise.resolve();
  }
}

export const appConfig: ApplicationConfig = {
  providers: [provideAppInitializer(() => inject(Settings).load())],
};`),
        steps: [
          'The initializer function runs in an injection context, so it can call `inject`.',
          'It returns the promise from `load()`, and Angular waits for it before creating the root component.',
          'Keep initializers fast: the user sees nothing until they finish.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Registering app-level providers on a component',
        text: '`provideRouter` and `provideHttpClient` return `EnvironmentProviders`, which a component’s `providers` array does not accept. Register them in `ApplicationConfig` (or on a lazy route).',
        wrong: fragment(
          'typescript',
          `@Component({
  selector: 'app-root',
  providers: [provideHttpClient()], // compile error: EnvironmentProviders
  template: '',
})`,
        ),
        right: fragment(
          'typescript',
          `export const appConfig: ApplicationConfig = {
  providers: [provideHttpClient()],
};`,
        ),
      },
      {
        title: 'Expecting the token’s name instead of its value',
        text: '`inject(TOKEN)` returns the value registered for the token. The description passed to `new InjectionToken(...)` is only used in error messages and debugging output.',
      },
      {
        title: 'Forgetting that bootstrapping is asynchronous',
        text: 'Code after `bootstrapApplication(...)` in `main.ts` runs before the application has started. Use `.then(appRef => ...)` or an initializer when something must happen after, or before, startup.',
      },
      {
        title: 'Putting feature state in the application configuration',
        text: "Everything in `ApplicationConfig` lives as long as the app and is shared by every feature. A service needed by one feature usually belongs in `providedIn: 'root'` (created only if used) or in that feature’s route providers.",
      },
    ],
    api: [
      {
        name: 'bootstrapApplication',
        signature: 'bootstrapApplication(rootComponent, options?): Promise<ApplicationRef>',
        summary:
          'Starts the application with a standalone root component and an `ApplicationConfig`.',
      },
      {
        name: 'ApplicationConfig',
        signature: '{ providers: (Provider | EnvironmentProviders)[] }',
        summary:
          'The application-wide providers, passed as the second argument to `bootstrapApplication`.',
      },
      {
        name: 'InjectionToken',
        signature: 'new InjectionToken<T>(description, options?)',
        summary:
          'A typed key for values that are not classes; `options.factory` gives it a default.',
      },
      {
        name: 'provideAppInitializer',
        signature: 'provideAppInitializer(fn: () => Observable<unknown> | Promise<unknown> | void)',
        summary:
          'Runs `fn` during startup, before the root component is created, and waits for it.',
      },
      {
        name: 'provideBrowserGlobalErrorListeners',
        signature: 'provideBrowserGlobalErrorListeners()',
        summary:
          'Reports uncaught errors and unhandled promise rejections to Angular’s `ErrorHandler`. New projects include it.',
      },
      {
        name: 'mergeApplicationConfig',
        signature: 'mergeApplicationConfig(...configs): ApplicationConfig',
        summary:
          'Combines configurations, for example the browser config with extra server-rendering providers.',
      },
    ],
    patterns: [
      {
        title: 'One config, several entry points',
        text: 'Keep `appConfig` in its own file. The browser entry point, server rendering and tests can all start from it and add what they need with `mergeApplicationConfig` or extra providers.',
      },
      {
        title: 'Settings as tokens',
        text: 'Expose environment-specific values (API base URL, feature flags) as injection tokens provided in the configuration. Components and services stay unaware of where the values come from, and tests replace them with one provider.',
        code: html(`<!-- index.html: the root component's selector is the only element Angular needs -->
<body>
  <app-root></app-root>
</body>`),
      },
    ],
    docs: [
      doc(
        'Angular: Workspace and project file structure',
        'https://angular.dev/reference/configs/file-structure',
      ),
      doc(
        'Angular: Defining dependency providers',
        'https://angular.dev/guide/di/defining-dependency-providers',
      ),
      doc(
        'Angular API: bootstrapApplication',
        'https://angular.dev/api/platform-browser/bootstrapApplication',
      ),
      doc(
        'Angular API: provideAppInitializer',
        'https://angular.dev/api/core/provideAppInitializer',
      ),
    ],
  },
];
