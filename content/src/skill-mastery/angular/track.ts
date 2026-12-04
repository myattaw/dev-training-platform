import type { TrackSource } from '@pracstack/content-model';
import { reactiveFormsGenerated, validatorsGenerated, formStateGenerated } from './generated-forms';
import { httpStatesGenerated } from './generated-http';
import {
  architectureGenerated,
  linkedSignalGenerated,
  signalImmutabilityGenerated,
  stateManagementGenerated,
} from './generated-reactivity';
import {
  rxjsBasicsGenerated,
  rxjsCombiningGenerated,
  rxjsFlatteningGenerated,
  rxjsSearchGenerated,
} from './generated-rxjs';
import { signalGenerated } from './generated-signals';
import { testingComponentsGenerated, testingServicesGenerated } from './generated-testing';
import * as components from './components';
import * as controlFlow from './control-flow';
import * as di from './dependency-injection';
import * as enterprise from './enterprise';
import * as forms from './forms';
import * as fundamentals from './fundamentals';
import * as http from './http';
import * as legacy from './legacy';
import * as lifecycle from './lifecycle';
import * as pipes from './pipes-directives';
import * as routing from './routing';
import * as rxjs from './rxjs';
import * as signals from './signals';
import * as state from './state';
import * as templates from './templates';
import * as testing from './testing';

/**
 * Angular, taught on the version PracStack itself runs (Angular 22, the
 * installed @angular/core): standalone components, built-in control flow,
 * signals, functional DI, modern routing, typed reactive forms and Signal
 * Forms, and the HttpClient, with the older patterns enterprise code still
 * uses (NgModules, decorator inputs, constructor injection, structural
 * directives, RxJS-heavy services) in their own topic.
 *
 * Every Angular code snippet is compiled by the Angular compiler with strict
 * templates, and render / log / error questions are checked by running the
 * code with the real framework (content/src/checks/angular-snippets.ts).
 *
 * Stability (Angular 22): everything taught is stable unless the question
 * says otherwise. Signal Forms (`@angular/forms/signals`), `resource`,
 * `rxResource` and `httpResource` became stable in 22.0; `linkedSignal` in
 * 20.0; zoneless change detection in 20.2.
 *
 * Skill ids `ng-signals` and `ng-component-io` predate this curriculum and keep
 * their ids (and learners' mastery); their questions on effects, linkedSignal,
 * toSignal, queries and inject() moved, unchanged in id, to the skills that now
 * teach them. See docs/skill-mastery-curriculum.md.
 */
export const angularTrack: TrackSource = {
  id: 'angular',
  name: 'Angular',
  category: 'frameworks',
  /** The learning roadmap's stages, left to right (see roadmap.ts in content-model). */
  roadmapStages: [
    'Foundations',
    'Core concepts',
    'Application development',
    'Advanced concepts',
    'Production and architecture',
  ],
  description:
    'Modern Angular from first component to enterprise application: templates, control flow, signals, components, dependency injection, routing, forms, HTTP, RxJS, testing, architecture, and the legacy patterns you will meet at work.',
  topics: [
    {
      id: 'ng-fundamentals',
      name: 'Angular fundamentals',
      description: 'How an Angular application is put together, started and organized.',
      skills: [
        {
          id: 'ng-app-structure',
          name: 'Application structure and bootstrapping',
          description:
            'The files of an Angular project, `bootstrapApplication`, `ApplicationConfig` and application-wide providers.',
          questions: fundamentals.appStructure,
        },
        {
          id: 'ng-standalone-components',
          prerequisites: ['ng-app-structure'],
          name: 'Standalone components',
          description:
            'Component metadata: selectors, inline and external templates and styles, and `imports`.',
          questions: fundamentals.standaloneComponents,
        },
      ],
    },
    {
      id: 'ng-templates',
      name: 'Templates and data binding',
      description: 'Show component state in the page and react to the user.',
      skills: [
        {
          id: 'ng-interpolation-binding',
          prerequisites: ['ng-standalone-components'],
          name: 'Interpolation, property and attribute binding',
          description:
            '`{{ }}` interpolation, `[property]` and `[attr.name]` bindings, and what template expressions may contain.',
          questions: templates.interpolationBinding,
        },
        {
          id: 'ng-event-binding',
          prerequisites: ['ng-interpolation-binding'],
          name: 'Event binding and template references',
          description:
            '`(event)` bindings, `$event`, key event filters and `#ref` template reference variables.',
          questions: templates.eventBinding,
        },
        {
          id: 'ng-class-style-binding',
          prerequisites: ['ng-interpolation-binding'],
          name: 'Class and style binding',
          description: '`[class.x]`, `[class]`, `[style.prop]` and `[style]` bindings.',
          questions: templates.classStyleBinding,
        },
        {
          id: 'ng-two-way-binding',
          prerequisites: ['ng-event-binding'],
          name: 'Two-way binding',
          description:
            'The `[( )]` "banana in a box" syntax, `ngModel`, and how it expands to a property and an event binding.',
          questions: templates.twoWayBinding,
        },
      ],
    },
    {
      id: 'ng-control-flow',
      name: 'Template control flow',
      description: 'Show, repeat and switch parts of a template with the built-in blocks.',
      skills: [
        {
          id: 'ng-if-switch',
          prerequisites: ['ng-interpolation-binding'],
          name: '@if, @else and @switch',
          description:
            'Conditional rendering with `@if` / `@else if` / `@else`, aliases with `as`, and `@switch` / `@case` / `@default`.',
          questions: controlFlow.ifSwitch,
        },
        {
          id: 'ng-for-track',
          prerequisites: ['ng-if-switch'],
          name: '@for, track and @empty',
          description:
            'Repeating with `@for`, choosing a `track` expression, `@empty`, `$index` and the other contextual variables, and nesting blocks.',
          questions: controlFlow.forTrack,
        },
      ],
    },
    {
      id: 'ng-reactivity',
      name: 'Signals and reactivity',
      description: 'Hold state in signals, derive values from it and react to changes.',
      skills: [
        {
          id: 'ng-signals',
          name: 'Writable and computed signals',
          description:
            '`signal`, reading and writing with `set` and `update`, `asReadonly`, and `computed` values with their dependencies.',
          questions: [...signals.signalBasics, ...signalGenerated],
        },
        {
          id: 'ng-signal-immutability',
          prerequisites: ['ng-signals'],
          name: 'Immutable updates and signal equality',
          description:
            'Why signals need new objects and arrays, how `equal` decides what counts as a change, and updating nested state.',
          questions: [...signals.immutability, ...signalImmutabilityGenerated],
        },
        {
          id: 'ng-effects',
          prerequisites: ['ng-signals'],
          name: 'Effects and untracked reads',
          description:
            '`effect` and when it runs, injection context, cleanup, `untracked`, and when not to use an effect.',
          questions: signals.effects,
        },
        {
          id: 'ng-linked-signal-resource',
          prerequisites: ['ng-effects'],
          name: 'linkedSignal and resource',
          description:
            '`linkedSignal` for state that resets from a source, and `resource` for asynchronous values as signals (stable since Angular 22).',
          questions: [...signals.linkedSignalResource, ...linkedSignalGenerated],
        },
      ],
    },
    {
      id: 'ng-components',
      name: 'Components and communication',
      description: 'Pass data into and out of components and build reusable ones.',
      skills: [
        {
          id: 'ng-component-io',
          prerequisites: ['ng-signals'],
          name: 'Signal inputs and outputs',
          description:
            '`input`, `input.required`, transforms and aliases, `output` and event handling in the parent.',
          questions: components.componentIo,
        },
        {
          id: 'ng-model-inputs',
          prerequisites: ['ng-component-io'],
          name: 'Model inputs and two-way component binding',
          description: '`model()` and `[(value)]` between a parent and a child component.',
          questions: components.modelInputs,
        },
        {
          id: 'ng-content-projection',
          prerequisites: ['ng-component-io'],
          name: 'Content projection',
          description: '`<ng-content>`, `select` slots, fallback content and `ngProjectAs`.',
          questions: components.contentProjection,
        },
        {
          id: 'ng-queries',
          prerequisites: ['ng-content-projection'],
          name: 'View and content queries',
          description:
            '`viewChild`, `viewChildren`, `contentChild`, `contentChildren` and when their values are available.',
          questions: components.queries,
        },
        {
          id: 'ng-component-design',
          prerequisites: ['ng-model-inputs'],
          name: 'Reusable component design',
          description:
            'Presentational and container components, input design, `host` bindings, and keeping components small.',
          questions: components.componentDesign,
        },
      ],
    },
    {
      id: 'ng-di',
      name: 'Services and dependency injection',
      description: 'Share logic and state through injectable services.',
      skills: [
        {
          id: 'ng-services-inject',
          prerequisites: ['ng-standalone-components'],
          name: 'Injectable services and inject()',
          description:
            "`@Injectable`, `providedIn: 'root'`, `inject()`, constructor injection, and the injection context.",
          questions: di.servicesInject,
        },
        {
          id: 'ng-providers',
          prerequisites: ['ng-services-inject'],
          name: 'Providers and injection tokens',
          description:
            '`useClass`, `useValue`, `useFactory` and `useExisting`, `InjectionToken`, and optional or `multi` providers.',
          questions: di.providers,
        },
        {
          id: 'ng-injector-scope',
          prerequisites: ['ng-providers'],
          name: 'Injector hierarchy and provider scope',
          description:
            'Root, route and component providers, which instance a component gets, and shared state services.',
          questions: di.injectorScope,
        },
      ],
    },
    {
      id: 'ng-lifecycle',
      name: 'Lifecycle and change detection',
      description:
        'When Angular creates, updates and destroys components, and how it updates the page.',
      skills: [
        {
          id: 'ng-lifecycle-hooks',
          prerequisites: ['ng-component-io'],
          name: 'Lifecycle hooks and render callbacks',
          description:
            '`ngOnInit`, `ngOnChanges`, `ngOnDestroy`, `afterNextRender` and `afterRenderEffect`, and their order.',
          questions: lifecycle.hooks,
        },
        {
          id: 'ng-cleanup',
          prerequisites: ['ng-lifecycle-hooks'],
          name: 'DestroyRef and cleanup',
          description:
            '`DestroyRef.onDestroy`, `takeUntilDestroyed`, effect cleanup, and the leaks they prevent.',
          questions: lifecycle.cleanup,
        },
        {
          id: 'ng-change-detection',
          prerequisites: ['ng-lifecycle-hooks'],
          name: 'Change detection and OnPush',
          description:
            'Zoneless change detection, `OnPush`, what schedules an update, and common lifecycle and change detection mistakes.',
          questions: lifecycle.changeDetection,
        },
      ],
    },
    {
      id: 'ng-routing',
      name: 'Routing',
      description: 'Map URLs to components and move between pages.',
      skills: [
        {
          id: 'ng-routes',
          prerequisites: ['ng-standalone-components'],
          name: 'Routes, outlets and links',
          description:
            'Route definitions, `provideRouter`, `<router-outlet>`, `routerLink`, redirects, wildcard routes and route order.',
          questions: routing.routes,
        },
        {
          id: 'ng-route-params',
          prerequisites: ['ng-routes'],
          name: 'Route and query parameters',
          description:
            'Path and query parameters, `ActivatedRoute`, component input binding, and navigating with `Router`.',
          questions: routing.routeParams,
        },
        {
          id: 'ng-route-guards',
          prerequisites: ['ng-route-params'],
          name: 'Guards and resolvers',
          description:
            'Functional `canActivate`, `canMatch` and `canDeactivate` guards, redirects with `UrlTree`, and resolvers.',
          questions: routing.guards,
        },
        {
          id: 'ng-lazy-loading',
          prerequisites: ['ng-routes'],
          name: 'Child routes and lazy loading',
          description: 'Nested routes, `loadComponent` and `loadChildren`, and preloading.',
          questions: routing.lazyLoading,
        },
      ],
    },
    {
      id: 'ng-forms',
      name: 'Forms',
      description: 'Collect and validate user input.',
      skills: [
        {
          id: 'ng-template-forms',
          prerequisites: ['ng-two-way-binding'],
          name: 'Template-driven forms',
          description:
            '`FormsModule`, `ngModel` with `name`, `ngForm`, `ngSubmit` and template validation.',
          questions: forms.templateForms,
        },
        {
          id: 'ng-reactive-forms',
          prerequisites: ['ng-template-forms'],
          name: 'Typed reactive forms',
          description:
            '`FormControl`, `FormGroup`, `FormBuilder` and `NonNullableFormBuilder`, typed values and `getRawValue`.',
          questions: [...forms.reactiveForms, ...reactiveFormsGenerated],
        },
        {
          id: 'ng-validators',
          prerequisites: ['ng-reactive-forms'],
          name: 'Validators',
          description:
            'Built-in validators, custom validator functions, cross-field and async validation.',
          questions: [...forms.validators, ...validatorsGenerated],
        },
        {
          id: 'ng-form-state',
          prerequisites: ['ng-validators'],
          name: 'Form state, errors and submission',
          description:
            'Touched, dirty and status, showing errors at the right time, disabled controls, submitting and resetting.',
          questions: [...forms.formState, ...formStateGenerated],
        },
        {
          id: 'ng-form-arrays',
          prerequisites: ['ng-form-state'],
          name: 'FormArray and dynamic forms',
          description: 'Adding and removing controls at run time with `FormArray`.',
          questions: forms.formArrays,
        },
        {
          id: 'ng-signal-forms',
          prerequisites: ['ng-reactive-forms'],
          name: 'Signal Forms',
          description:
            '`form()` from `@angular/forms/signals` (stable since Angular 22): a model signal, schema validation and the `[formField]` directive (`FormField`).',
          questions: forms.signalForms,
        },
      ],
    },
    {
      id: 'ng-http',
      name: 'HTTP and API integration',
      description: 'Talk to REST APIs with the HttpClient.',
      skills: [
        {
          id: 'ng-http-client',
          prerequisites: ['ng-services-inject'],
          name: 'HttpClient requests',
          description:
            '`provideHttpClient`, GET, POST, PUT, PATCH and DELETE, typed responses, query parameters and headers.',
          questions: http.httpClient,
        },
        {
          id: 'ng-http-states',
          prerequisites: ['ng-http-client'],
          name: 'Loading, errors and retries',
          description:
            'Loading and error states, `HttpErrorResponse`, `catchError`, `retry`, and `httpResource`.',
          questions: [...http.httpStates, ...httpStatesGenerated],
        },
        {
          id: 'ng-http-interceptors',
          prerequisites: ['ng-http-client'],
          name: 'Interceptors',
          description:
            'Functional interceptors with `withInterceptors`: headers, logging, errors and their order.',
          questions: http.interceptors,
        },
        {
          id: 'ng-http-testing',
          prerequisites: ['ng-http-states'],
          name: 'Testing HTTP code',
          description:
            '`provideHttpClientTesting` and `HttpTestingController`: expecting, flushing and failing requests.',
          questions: http.httpTesting,
        },
      ],
    },
    {
      id: 'ng-rxjs',
      name: 'RxJS in Angular',
      description: 'Use observables where Angular and real applications need them.',
      skills: [
        {
          id: 'ng-rxjs-basics',
          prerequisites: ['ng-http-client'],
          name: 'Observables, subscriptions and basic operators',
          description:
            'What an observable is, subscribing and unsubscribing, cold and hot, `map`, `filter` and `tap`.',
          questions: [...rxjs.basics, ...rxjsBasicsGenerated],
        },
        {
          id: 'ng-rxjs-flattening',
          prerequisites: ['ng-rxjs-basics'],
          name: 'switchMap, mergeMap, concatMap and exhaustMap',
          description:
            'Choosing the flattening operator for searches, saves, queues and double clicks.',
          questions: [...rxjs.flattening, ...rxjsFlatteningGenerated],
        },
        {
          id: 'ng-rxjs-search',
          prerequisites: ['ng-rxjs-flattening'],
          name: 'Search and user input streams',
          description:
            '`debounceTime`, `distinctUntilChanged`, `switchMap` and `catchError` for search boxes and typeahead.',
          questions: [...rxjs.search, ...rxjsSearchGenerated],
        },
        {
          id: 'ng-rxjs-combining',
          prerequisites: ['ng-rxjs-basics'],
          name: 'Combining streams and the async pipe',
          description: '`combineLatest`, `forkJoin`, `withLatestFrom` and `AsyncPipe`.',
          questions: [...rxjs.combining, ...rxjsCombiningGenerated],
        },
        {
          id: 'ng-rxjs-interop',
          prerequisites: ['ng-rxjs-basics', 'ng-signals'],
          name: 'Signals and observables together',
          description:
            '`toSignal`, `toObservable`, `takeUntilDestroyed` and `rxResource`: converting between signals and observables safely.',
          questions: rxjs.interop,
        },
      ],
    },
    {
      id: 'ng-pipes-directives',
      name: 'Pipes and directives',
      description: 'Format values in templates and add behavior to elements.',
      skills: [
        {
          id: 'ng-pipes',
          prerequisites: ['ng-interpolation-binding'],
          name: 'Built-in and custom pipes',
          description:
            '`date`, `currency`, `number`, `json`, `async` and the others, writing a pipe, and pure versus impure pipes.',
          questions: pipes.pipes,
        },
        {
          id: 'ng-directives',
          prerequisites: ['ng-component-io'],
          name: 'Attribute directives and host bindings',
          description:
            'Writing attribute directives, `host` bindings and listeners, directive inputs, and host directives.',
          questions: pipes.directives,
        },
      ],
    },
    {
      id: 'ng-state',
      name: 'Application state',
      description: 'Decide where state lives and keep it consistent.',
      skills: [
        {
          id: 'ng-state-management',
          prerequisites: ['ng-injector-scope', 'ng-signal-immutability'],
          name: 'Signal-based state management',
          description:
            'Local and shared state, signal stores in services, derived state, loading / success / error states, and when a state library is worth it.',
          questions: [...state.stateManagement, ...stateManagementGenerated],
        },
      ],
    },
    {
      id: 'ng-testing',
      name: 'Testing Angular',
      description: 'Check components and services with Angular’s testing tools.',
      skills: [
        {
          id: 'ng-testing-components',
          prerequisites: ['ng-component-io'],
          name: 'Testing components with TestBed',
          description:
            '`TestBed`, `ComponentFixture`, DOM assertions, user interactions, inputs and outputs, signals and `whenStable`.',
          questions: [...testing.components, ...testingComponentsGenerated],
        },
        {
          id: 'ng-testing-services',
          prerequisites: ['ng-testing-components', 'ng-providers'],
          name: 'Testing services, routing and async code',
          description:
            'Service tests, replacing dependencies with providers, router tests with `RouterTestingHarness`, and unit versus integration tests.',
          questions: [...testing.services, ...testingServicesGenerated],
        },
      ],
    },
    {
      id: 'ng-enterprise',
      name: 'Enterprise Angular',
      description: 'Build applications a team can grow, secure and maintain.',
      skills: [
        {
          id: 'ng-architecture',
          prerequisites: ['ng-lazy-loading', 'ng-state-management'],
          name: 'Architecture and performance',
          description:
            'Feature-based structure, `@defer` deferrable views, lazy loading, performance, and debugging.',
          questions: [...enterprise.architecture, ...architectureGenerated],
        },
        {
          id: 'ng-security-a11y',
          prerequisites: ['ng-route-guards', 'ng-http-interceptors'],
          name: 'Security, authentication and accessibility',
          description:
            'Sanitization and XSS, authentication flows with guards and interceptors, and accessible components.',
          questions: enterprise.securityA11y,
        },
      ],
    },
    {
      id: 'ng-legacy',
      name: 'Legacy Angular',
      description: 'Read, maintain and migrate the module-based Angular many companies still run.',
      skills: [
        {
          id: 'ng-ngmodules',
          prerequisites: ['ng-standalone-components'],
          name: 'NgModules and legacy templates',
          description:
            '`@NgModule`, `CommonModule`, `*ngIf` and `*ngFor`, `@Input` / `@Output` with `EventEmitter`, and constructor injection.',
          questions: legacy.ngModules,
        },
        {
          id: 'ng-migration',
          prerequisites: ['ng-ngmodules'],
          name: 'Migrating to modern Angular',
          description:
            'Moving to standalone components, built-in control flow, signal inputs and `inject()`, one step at a time.',
          questions: legacy.migration,
        },
      ],
    },
  ],
};
