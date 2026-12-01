import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, ts } from '../helpers';

export const servicesLessons: readonly LessonSource[] = [
  // ------------------------------------------------------------------ ng-services-inject
  {
    skillId: 'ng-services-inject',
    version: 1,
    versions: 'Angular 20 and later (`@Service()` needs Angular 22)',
    summary:
      'Services hold the logic and state that several components need; Angular creates them for you and hands them out with `inject()`.',
    objectives: [
      'Write a service with `@Injectable({ providedIn: "root" })` and explain when Angular creates it.',
      'Get a dependency with `inject()` in a field initializer or a constructor.',
      'Recognize where an injection context exists and where it does not.',
      'Fix `NG0201` (no provider) and `NG0203` (no injection context) errors.',
      'Read constructor injection in older code and know why `inject()` is preferred.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A component should mostly deal with what the user sees. Code that several components need (talking to an API, keeping a shopping list, formatting prices) belongs in a service: a plain class that Angular creates and shares. The component does not call `new`; it asks Angular for the service, and Angular decides which instance to give it.',
      },
      {
        kind: 'paragraph',
        text: "The most common setup is `@Injectable({ providedIn: 'root' })`. It registers the class in the application (root) injector. Angular creates the instance the first time something asks for it and returns that same instance to everyone after that. If nothing ever asks, the class is never created, and the build can leave it out of the bundle.",
      },
      {
        kind: 'code',
        caption: 'One service, two components, one shared list.',
        code: ts(`import { Component, Injectable, computed, inject, input, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Favorites {
  private readonly ids = signal<readonly string[]>([]);
  readonly count = computed(() => this.ids().length);

  add(id: string): void {
    this.ids.update((list) => (list.includes(id) ? list : [...list, id]));
  }
}

@Component({
  selector: 'app-recipe-card',
  template: '<button (click)="favorites.add(recipeId())">Save recipe</button>',
})
export class RecipeCard {
  readonly recipeId = input.required<string>();
  protected readonly favorites = inject(Favorites);
}

@Component({
  selector: 'app-header',
  template: '<span>Saved recipes: {{ favorites.count() }}</span>',
})
export class Header {
  protected readonly favorites = inject(Favorites);
}`),
      },
      {
        kind: 'paragraph',
        text: '`inject(Favorites)` asks the current injector for the service. It only works while Angular is creating something: a component, directive, pipe or service (in its field initializers or constructor), or while it runs a provider factory, a route guard, a resolver or an interceptor. That window is called the injection context. Event handlers, lifecycle hooks, timers and callbacks all run later, outside it.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'The habit that avoids almost every injection-context error: inject everything you need in fields at the top of the class, then use those fields anywhere, including in handlers and hooks.',
      },
    ],
    concepts: [
      {
        term: 'Service',
        text: 'A class whose instances Angular creates and shares through dependency injection. It has no template; it holds logic or state that components and other services use.',
      },
      {
        term: "`providedIn: 'root'`",
        text: 'Registers the service in the root injector: one instance for the whole application, created lazily on first use and removed from the bundle if nothing uses it.',
      },
      {
        term: '`@Injectable()` alone',
        text: 'Without `providedIn`, the decorator only makes the class able to receive dependencies. Something else must still provide it (a `providers` array on a component, route or the application configuration), or injecting it fails with `NG0201`.',
      },
      {
        term: '`inject()`',
        text: 'A function that returns the value for a token from the current injector. It is typed by the token, so `inject(Favorites)` is a `Favorites`.',
      },
      {
        term: 'Injection context',
        text: 'The time during which `inject()` may be called: while Angular constructs a class or runs a factory, guard, resolver or interceptor. Outside it, `inject()` throws `NG0203`. `runInInjectionContext(injector, fn)` creates one on purpose.',
      },
      {
        term: '`@Service()` (Angular 22)',
        text: "A shorter decorator for services that should be provided automatically, like `@Injectable({ providedIn: 'root' })`. Pass `{ autoProvided: false }` when you want to list the class in a `providers` array yourself. `@Injectable` remains fully supported and is what most existing code uses.",
        code: ts(`import { Service, inject } from '@angular/core';

@Service()
export class Clipboard {
  copy(text: string): Promise<void> {
    return navigator.clipboard.writeText(text);
  }
}

@Service()
export class ShareLink {
  private readonly clipboard = inject(Clipboard);

  share(path: string): Promise<void> {
    return this.clipboard.copy(location.origin + path);
  }
}`),
      },
    ],
    syntax: [
      {
        title: 'Declare and inject a service',
        code: fragment(
          'typescript',
          `@Injectable({ providedIn: 'root' })
export class MyService {}

private readonly myService = inject(MyService);   // a field: runs in the injection context`,
        ),
      },
      {
        title: 'Constructor injection (older style)',
        code: fragment(
          'typescript',
          `constructor(private readonly myService: MyService) {}   // the parameter type is the token`,
        ),
        text: 'Still supported and common in existing code. New code uses `inject()`, which works the same in base classes and helper functions.',
      },
    ],
    examples: [
      {
        title: 'Lazy creation and one shared instance',
        goal: 'See when a root service is created and that every request gets the same object.',
        code: ts(
          `import { Injectable } from '@angular/core';
import { createApplication } from '@angular/platform-browser';

@Injectable({ providedIn: 'root' })
export class PriceFormatter {
  constructor() {
    console.log('PriceFormatter created');
  }
  format(cents: number): string {
    return '$' + (cents / 100).toFixed(2);
  }
}

const app = await createApplication();
console.log('application ready');

const first = app.injector.get(PriceFormatter);
const second = app.injector.get(PriceFormatter);
console.log(first === second, first.format(1999));
app.destroy();`,
          `application ready
PriceFormatter created
true $19.99`,
        ),
        steps: [
          'Starting the application does not create `PriceFormatter`: nothing has asked for it yet.',
          'The first `get` creates it (the constructor logs), the second returns the cached instance.',
          'So both variables point to one object. `inject(PriceFormatter)` in a component behaves the same way; `injector.get` is only used here because this code runs outside any component.',
        ],
      },
      {
        title: 'A helper function that injects',
        goal: 'Reuse injection logic in a function, and see why it needs a context.',
        code: ts(
          `import { Injectable, inject, runInInjectionContext } from '@angular/core';
import { createApplication } from '@angular/platform-browser';

@Injectable({ providedIn: 'root' })
export class Greeting {
  readonly text = 'Welcome back';
}

function greetingText(): string {
  return inject(Greeting).text;
}

const app = await createApplication();

try {
  greetingText();
} catch (e) {
  console.log((e as Error).message.slice(0, 6));
}
console.log(runInInjectionContext(app.injector, greetingText));
app.destroy();`,
          `NG0203
Welcome back`,
        ),
        steps: [
          '`greetingText` calls `inject`, so it borrows the injection context of whoever calls it.',
          'Called from plain code, there is no context and Angular throws `NG0203`.',
          '`runInInjectionContext` runs the function with the application injector as its context, so the same call succeeds.',
          'In a component you rarely need this: calling `greetingText()` from a field initializer already has a context.',
        ],
      },
      {
        title: 'Inject early, use later',
        goal: 'Use a service from a click handler and a lifecycle hook without context errors.',
        code: ts(`import { Component, Injectable, OnInit, inject, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Notifications {
  readonly messages = signal<string[]>([]);
  push(text: string): void {
    this.messages.update((list) => [...list, text]);
  }
}

@Component({
  selector: 'app-profile-form',
  template: '<button (click)="save()">Save profile</button>',
})
export class ProfileForm implements OnInit {
  private readonly notifications = inject(Notifications);

  ngOnInit(): void {
    this.notifications.push('Profile opened');
  }

  save(): void {
    this.notifications.push('Profile saved');
  }
}`),
        steps: [
          'The field initializer runs while Angular constructs `ProfileForm`, inside the injection context.',
          '`ngOnInit` and `save()` run later, so they use the stored field instead of calling `inject` again.',
          'Because fields initialize from top to bottom, put injected fields first; later fields may then read them.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Calling `inject()` in a hook, handler or callback',
        text: 'Lifecycle hooks, event handlers, `subscribe` callbacks, effect functions and code after an `await` all run after construction, so there is no injection context and Angular throws `NG0203`. Inject in a field and use the field.',
        wrong: ts(`import { Component, Injectable, inject } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Downloads {
  start(file: string): void {}
}

@Component({ selector: 'app-download', template: '<button (click)="get()">Get</button>' })
export class Download {
  get(): void {
    inject(Downloads).start('guide.pdf'); // NG0203 at click time
  }
}`),
        right: ts(`import { Component, Injectable, inject } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Downloads {
  start(file: string): void {}
}

@Component({ selector: 'app-download', template: '<button (click)="get()">Get</button>' })
export class Download {
  private readonly downloads = inject(Downloads);

  get(): void {
    this.downloads.start('guide.pdf');
  }
}`),
      },
      {
        title: 'Expecting `@Injectable()` to provide the class',
        text: "A bare `@Injectable()` does not register anything. Injecting such a class fails with `NG0201` until it is provided somewhere. Add `providedIn: 'root'` for an app-wide service, or list it in the `providers` of the component or route that owns it.",
      },
      {
        title: 'Creating a service with `new`',
        text: 'A service created with `new` is a separate object that nobody else sees, so shared state splits in two. Its own `inject()` calls also fail, because `new` is not an injection context. Always let Angular create services.',
      },
      {
        title: 'Reading an injected value before it exists',
        text: 'Fields initialize in the order they are written. A field that reads `this.settings` before the `settings = inject(...)` line is a TypeScript error. With constructor parameter properties the same read fails too, because parameters are assigned after field initializers run. Put injected fields first.',
      },
    ],
    api: [
      {
        name: 'Injectable',
        signature: "@Injectable({ providedIn?: 'root' | 'platform' | 'any' | null })",
        summary: 'Marks a class as injectable; with `providedIn` it is also provided.',
      },
      {
        name: 'Service',
        signature: '@Service() | @Service({ autoProvided: false })',
        summary: 'Angular 22 decorator for services; automatically provided unless you opt out.',
      },
      {
        name: 'inject',
        signature: 'inject<T>(token, options?): T',
        summary: 'Returns the value for a token from the current injection context.',
      },
      {
        name: 'runInInjectionContext',
        signature: 'runInInjectionContext(injector, fn): ReturnType<fn>',
        summary: 'Runs `fn` with `injector` as its injection context.',
      },
      {
        name: 'assertInInjectionContext',
        signature: 'assertInInjectionContext(debugFn)',
        summary:
          'Throws a clear error when a helper that needs `inject()` is called outside a context.',
      },
    ],
    patterns: [
      {
        title: 'Thin components, focused services',
        text: 'Components read signals from services and call their methods; the services own API calls and shared state. Components stay easy to read, and tests replace one service instead of mocking HTTP everywhere.',
      },
      {
        title: 'Base classes without constructor plumbing',
        text: 'A base class that gets its dependencies with `inject()` in fields can gain a new dependency without every subclass changing its constructor and `super(...)` call.',
      },
      {
        title: 'Reusable inject helpers',
        text: 'Small functions such as `injectCurrentUser()` bundle a few `inject` calls. Call them only from field initializers, constructors or other injection contexts, and they keep components short.',
      },
    ],
    docs: [
      doc(
        'Angular: Creating and using services',
        'https://angular.dev/guide/di/creating-and-using-services',
      ),
      doc(
        'Angular: Injection context',
        'https://angular.dev/guide/di/dependency-injection-context',
      ),
      doc('Angular API: inject', 'https://angular.dev/api/core/inject'),
    ],
  },

  // ------------------------------------------------------------------ ng-providers
  {
    skillId: 'ng-providers',
    version: 1,
    versions: 'Angular 20 and later',
    summary:
      'Providers tell an injector how to produce the value for a token: an existing object, a class to instantiate, a factory to run, or another token to reuse.',
    objectives: [
      'Choose between `useValue`, `useClass`, `useFactory` and `useExisting` for a given need.',
      'Create typed `InjectionToken`s, with or without a default factory.',
      'Inject optional dependencies and collect contributions with `multi: true`.',
      'Predict whether two tokens share one instance or get separate ones.',
      'Bundle related providers in a `provideX()` function.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Every injection is a lookup: a token goes in, a value comes out. A provider is the entry that connects the two. `providedIn: "root"` is a provider written on the class itself; the object form, `{ provide: TOKEN, ... }`, lets you decide exactly how the value is made. You put these objects in a `providers` array: the application configuration, a route, or a component.',
      },
      {
        kind: 'list',
        items: [
          '`useValue`: hand out this exact value (a configuration object, a string, a mock).',
          '`useClass`: create an instance of this class when the token is requested (swap an implementation).',
          '`useFactory`: call this function and hand out its result; it may call `inject()` to read other tokens.',
          '`useExisting`: answer with whatever another token already gives (an alias; nothing new is created).',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Classes can be their own tokens. Values that are not classes (strings, numbers, configuration objects, functions) need an `InjectionToken<T>`, which gives them a unique key and a type. The token decides what `inject` returns, so `inject(MAX_UPLOAD_MB)` is a `number` if the token is `InjectionToken<number>`.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'TypeScript does not check a provider object against its token: `{ provide: SOME_NUMBER_TOKEN, useValue: "ten" }` compiles. Wrap configuration in a typed `provideX(options)` function so the compiler checks what callers pass.',
      },
    ],
    concepts: [
      {
        term: 'Token',
        text: 'The key of a lookup: a class, or an `InjectionToken`. Two tokens are different even if they have the same description.',
      },
      {
        term: 'Token with a default',
        text: "`new InjectionToken<T>(desc, { providedIn: 'root', factory: () => value })` provides itself. Any explicit provider for the token, closer to the consumer, takes precedence over the factory.",
        code: ts(`import { InjectionToken } from '@angular/core';

export const MAX_UPLOAD_MB = new InjectionToken<number>('MAX_UPLOAD_MB', {
  providedIn: 'root',
  factory: () => 25,
});`),
      },
      {
        term: '`useClass` versus `useExisting`',
        text: '`useClass` builds a new instance for that token. `useExisting` points the token at another token, so both return the very same instance. Use `useExisting` when one object should be reachable under two names.',
      },
      {
        term: 'Factories',
        text: '`useFactory` runs in an injection context, so the function can call `inject()` for its inputs. The older `deps: [...]` array, which passes values as arguments, still works and appears in existing code.',
      },
      {
        term: 'Optional dependencies',
        text: '`inject(TOKEN, { optional: true })` returns `null` instead of throwing when no provider exists; its type becomes `T | null`, so the compiler makes you handle the missing case.',
      },
      {
        term: 'Multi providers',
        text: 'With `multi: true`, each provider adds one entry and injecting the token returns an array in registration order. This is how plugin lists (validators, interceptors, initializers) are built.',
      },
    ],
    syntax: [
      {
        title: 'The four recipes',
        code: fragment(
          'typescript',
          `{ provide: TOKEN, useValue: value }
{ provide: Base, useClass: Implementation }
{ provide: TOKEN, useFactory: () => build(inject(OTHER)) }
{ provide: Alias, useExisting: Original }
{ provide: LIST_TOKEN, useValue: entry, multi: true }`,
        ),
      },
      {
        title: 'Lookup options',
        code: fragment(
          'typescript',
          `inject(TOKEN, { optional: true })   // T | null instead of an error
inject(TOKEN, { self: true })       // only this injector
inject(TOKEN, { skipSelf: true })   // start at the parent`,
        ),
      },
    ],
    examples: [
      {
        title: 'An alias versus a second instance',
        goal: 'Compare `useExisting` and `useClass` for the same pair of classes.',
        code: ts(
          `import { Injectable, Injector } from '@angular/core';

@Injectable()
export class Notifier {
  send(text: string): string {
    return 'log: ' + text;
  }
}

@Injectable()
export class EmailNotifier extends Notifier {
  override send(text: string): string {
    return 'email: ' + text;
  }
}

const aliased = Injector.create({
  providers: [EmailNotifier, { provide: Notifier, useExisting: EmailNotifier }],
});
const separate = Injector.create({
  providers: [EmailNotifier, { provide: Notifier, useClass: EmailNotifier }],
});

console.log(aliased.get(Notifier).send('order shipped'));
console.log(aliased.get(Notifier) === aliased.get(EmailNotifier));
console.log(separate.get(Notifier) === separate.get(EmailNotifier));`,
          `email: order shipped
true
false`,
        ),
        steps: [
          'In both injectors, code that asks for `Notifier` gets an `EmailNotifier`: the implementation is swapped.',
          'With `useExisting`, `Notifier` is a second name for the `EmailNotifier` instance, so the comparison is `true`.',
          'With `useClass`, the injector builds a separate `EmailNotifier` for the `Notifier` token, so state would not be shared.',
          '`useExisting` never creates anything: if `EmailNotifier` itself were not provided, the lookup would fail with `NG0201`.',
        ],
      },
      {
        title: 'A factory that reads another token',
        goal: 'Compute a value at run time from configuration.',
        code: ts(
          `import { InjectionToken, Injector, inject } from '@angular/core';

export const REGION = new InjectionToken<string>('REGION', {
  providedIn: 'root',
  factory: () => 'us',
});
export const DELIVERY_DAYS = new InjectionToken<number>('DELIVERY_DAYS');

const injector = Injector.create({
  providers: [
    { provide: REGION, useValue: 'eu' },
    { provide: DELIVERY_DAYS, useFactory: () => (inject(REGION) === 'eu' ? 3 : 5) },
  ],
});

console.log(injector.get(DELIVERY_DAYS));
console.log(injector.get(new InjectionToken<string>('COUPON'), null));`,
          `3
null`,
        ),
        steps: [
          '`REGION` has a default of `us`, but this injector provides `eu`, which wins.',
          'The factory runs once, on first request, in an injection context, so `inject(REGION)` works and it returns `3`.',
          'The last line asks for a token nobody provides, with `null` as the fallback; `inject(TOKEN, { optional: true })` is the same idea inside a class.',
        ],
      },
      {
        title: 'Collecting plugins with `multi`',
        goal: 'Let several parts of the app contribute entries to one list.',
        code: ts(
          `import { InjectionToken, Injector } from '@angular/core';

export const SEARCH_SOURCES = new InjectionToken<readonly string[]>('SEARCH_SOURCES');

const injector = Injector.create({
  providers: [
    { provide: SEARCH_SOURCES, useValue: 'products', multi: true },
    { provide: SEARCH_SOURCES, useValue: 'help articles', multi: true },
  ],
});

console.log(injector.get(SEARCH_SOURCES).join(' + '));`,
          'products + help articles',
        ),
        steps: [
          'Each `multi` provider adds one value instead of replacing the previous one.',
          'The token is typed as the whole array, which is what `get` (or `inject`) returns.',
          'The list belongs to one injector: a component that provides its own entries for the token sees only those, not its parents’ entries as well.',
        ],
      },
      {
        title: 'A typed `provideX()` function',
        goal: 'Give a feature one configuration call that the compiler checks.',
        code: ts(`import {
  ApplicationConfig,
  EnvironmentProviders,
  Injectable,
  InjectionToken,
  inject,
  makeEnvironmentProviders,
} from '@angular/core';

export interface MapOptions {
  apiKey: string;
  defaultZoom: number;
}

export const MAP_OPTIONS = new InjectionToken<MapOptions>('MAP_OPTIONS');

@Injectable({ providedIn: 'root' })
export class MapClient {
  private readonly options = inject(MAP_OPTIONS);
  zoom(): number {
    return this.options.defaultZoom;
  }
}

export function provideMaps(options: MapOptions): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: MAP_OPTIONS, useValue: options }]);
}

export const appConfig: ApplicationConfig = {
  providers: [provideMaps({ apiKey: 'demo-key', defaultZoom: 12 })],
};`),
        steps: [
          'The token stays private to the feature in spirit; the application only calls `provideMaps(...)`.',
          'The `options` parameter is typed, so a missing or misspelled field is a compile error, unlike a raw provider object.',
          '`makeEnvironmentProviders` marks the result as environment providers: it belongs in an application configuration or a route, never in a component, just like `provideRouter` and `provideHttpClient`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using `useClass` when the instance should be shared',
        text: 'Two tokens mapped with `useClass` to the same class get two independent instances, so state written through one is invisible through the other. Provide the class once and point the other token at it with `useExisting`.',
      },
      {
        title: 'Aliasing to something nobody provides',
        text: '`useExisting: Target` only redirects the lookup. If `Target` has no provider on the lookup path, the request fails with `NG0201`. Provide the target as well, or use `useClass` when a new instance is what you want.',
      },
      {
        title: 'Injecting a token that has no provider',
        text: 'A plain `InjectionToken` is only a name. Injecting it without a provider throws `NG0201`; the description string is never returned as a value. Provide it, give the token a default `factory`, or inject it with `{ optional: true }` and handle `null`.',
        wrong: ts(`import { Component, InjectionToken, inject } from '@angular/core';

export const SUPPORT_EMAIL = new InjectionToken<string>('SUPPORT_EMAIL');

@Component({ selector: 'app-footer', template: '<p>{{ email }}</p>' })
export class Footer {
  readonly email = inject(SUPPORT_EMAIL); // NG0201 if nothing provides it
}`),
        right: ts(`import { Component, InjectionToken, inject } from '@angular/core';

export const SUPPORT_EMAIL = new InjectionToken<string>('SUPPORT_EMAIL');

@Component({ selector: 'app-footer', template: '<p>{{ email }}</p>' })
export class Footer {
  readonly email = inject(SUPPORT_EMAIL, { optional: true }) ?? 'help@example.com';
}`),
      },
      {
        title: 'Forgetting `multi: true`',
        text: 'Without `multi`, a second provider for the same token in the same injector replaces the first, so a plugin list silently shrinks to its last entry. Every contribution to a list token needs `multi: true`.',
      },
      {
        title: 'Passing a class to `useValue`',
        text: '`{ provide: Clock, useValue: FakeClock }` hands out the class itself, not an instance, and calling its methods fails at run time. Use `useClass: FakeClock`, or `useValue: new FakeClock()` for a ready-made object.',
      },
    ],
    api: [
      {
        name: 'InjectionToken',
        signature: "new InjectionToken<T>(desc, { providedIn?: 'root', factory?: () => T })",
        summary: 'A typed key for non-class values, optionally with a default.',
      },
      {
        name: 'Provider recipes',
        signature: 'useValue | useClass | useFactory (+ deps) | useExisting, multi?',
        summary: 'How the injector produces the value for `provide`.',
      },
      {
        name: 'inject options',
        signature: '{ optional?, self?, skipSelf?, host? }',
        summary: 'Allow a missing value, or limit where the lookup searches.',
      },
      {
        name: 'makeEnvironmentProviders',
        signature: 'makeEnvironmentProviders(providers): EnvironmentProviders',
        summary: 'Wraps providers so they can only be used in application or route configuration.',
      },
      {
        name: 'Injector.create',
        signature: 'Injector.create({ providers, parent? })',
        summary: 'Builds a standalone injector; handy for experiments and small tests.',
      },
    ],
    patterns: [
      {
        title: 'Configuration as a token',
        text: 'Load environment settings (for example `/config.json`) before bootstrapping, then provide them as `useValue` for an `InjectionToken<AppSettings>`. Services inject the token and never know where the values came from; tests provide a different object in one line.',
      },
      {
        title: 'Depend on an abstraction, choose the implementation in one place',
        text: 'Components inject an abstract class such as `PaymentGateway`; the app configuration says `{ provide: PaymentGateway, useClass: CardGateway }` and a test says `useClass: FakeGateway`. Nothing else changes.',
      },
      {
        title: 'Library setup functions',
        text: 'Libraries expose `provideSomething(options)` returning `EnvironmentProviders`, so an app cannot forget one of several related providers and the options are type-checked.',
      },
    ],
    docs: [
      doc(
        'Angular: Defining dependency providers',
        'https://angular.dev/guide/di/defining-dependency-providers',
      ),
      doc('Angular API: InjectionToken', 'https://angular.dev/api/core/InjectionToken'),
      doc(
        'Angular API: makeEnvironmentProviders',
        'https://angular.dev/api/core/makeEnvironmentProviders',
      ),
    ],
  },

  // ------------------------------------------------------------------ ng-injector-scope
  {
    skillId: 'ng-injector-scope',
    version: 1,
    versions: 'Angular 20 and later (route injector cleanup needs Angular 22.2)',
    summary:
      'Where a provider is registered decides who shares the instance and how long it lives: the whole app, one route subtree, or one component and its children.',
    objectives: [
      'Trace how Angular resolves a token from a component up to the root injector.',
      'Give each component instance its own service by providing it on the component.',
      'Share one instance across a route and its children with route providers.',
      'Use `skipSelf`, `self` and `viewProviders` when the default lookup is not what you need.',
      'Diagnose state that is unexpectedly shared, or unexpectedly split.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Angular has two kinds of injectors. Environment injectors hold application-wide services: the root injector (the application configuration and `providedIn: "root"`) and one child injector for every route that has its own `providers`. Element injectors belong to components and directives: listing a class in a component’s `providers` creates a new instance for every instance of that component.',
      },
      {
        kind: 'paragraph',
        text: 'When code calls `inject(X)`, Angular starts at the element that asked, walks up through the parent components, then through the route and root environment injectors. The first provider found wins. So the same class can be a singleton in one place and per-component in another, depending only on where it is listed.',
      },
      {
        kind: 'list',
        items: [
          'Root (`providedIn: "root"` or app config): one instance for the whole app, lives as long as the app. Sessions, API clients, caches.',
          'Route `providers`: one instance for that route and its child routes; created on first use there.',
          'Component `providers`: one instance per component instance, shared with its children, destroyed with the component. Form drafts, wizard state, the open/closed state of one widget.',
        ],
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'A service provided on a component shadows the root instance for that whole subtree. Adding a class that already has `providedIn: "root"` to a component’s `providers` silently creates a second, separate instance.',
      },
    ],
    concepts: [
      {
        term: 'Element injector',
        text: 'Created for a component or directive that has `providers`. Its instances are visible to that element, its template and the content projected into it, and are destroyed with it (their `ngOnDestroy` and `DestroyRef` callbacks run).',
      },
      {
        term: 'Environment injector',
        text: 'The root injector and the injectors created for routes with `providers`. Route injectors sit between the root and the components of that route; the root component and sibling routes cannot see them.',
      },
      {
        term: 'Resolution order',
        text: 'Own element, then parent elements up to the root component, then the environment injectors from the route up to the root. The nearest provider wins; a missing one ends in `NG0201`.',
      },
      {
        term: '`viewProviders`',
        text: 'Like `providers`, but visible only to the component’s own template. Content projected into the component with `<ng-content>` was written in another template and does not see them.',
      },
      {
        term: '`skipSelf` and `self`',
        text: '`inject(X, { skipSelf: true })` starts the search at the parent, which lets a nested component find the enclosing instance of the same service. `{ self: true }` searches only the current element; combine it with `optional` when absence is fine.',
      },
      {
        term: 'Route injector lifetime',
        text: 'By default a route’s environment injector stays alive after the user navigates away, so its services keep their state. From Angular 22.2, `withAutoCleanupInjectors()` in `provideRouter` lets the router destroy injectors of routes that are no longer in use.',
      },
    ],
    examples: [
      {
        title: 'Per-component state and its lifetime',
        goal: 'Give every accordion item its own toggle state, cleaned up with the item.',
        code: ts(
          `import { Component, Injectable, OnDestroy, createComponent, inject, signal } from '@angular/core';
import { createApplication } from '@angular/platform-browser';

@Injectable()
export class SectionToggle implements OnDestroy {
  readonly open = signal(false);
  ngOnDestroy(): void {
    console.log('toggle destroyed');
  }
}

@Component({
  selector: 'app-faq-item',
  providers: [SectionToggle],
  template: '<button (click)="toggle.open.set(!toggle.open())">Show answer</button>',
})
export class FaqItem {
  readonly toggle = inject(SectionToggle);
}

const app = await createApplication();
const first = createComponent(FaqItem, { environmentInjector: app.injector });
const second = createComponent(FaqItem, { environmentInjector: app.injector });

first.instance.toggle.open.set(true);
console.log(first.instance.toggle === second.instance.toggle);
console.log(first.instance.toggle.open(), second.instance.toggle.open());
first.destroy();
console.log('second still open?', second.instance.toggle.open());
second.destroy();
app.destroy();`,
          `false
true false
toggle destroyed
second still open? false
toggle destroyed`,
        ),
        steps: [
          '`SectionToggle` has no `providedIn`; it exists only where a component lists it.',
          'Each `FaqItem` gets a fresh instance, so opening one item leaves the other closed.',
          'Destroying the first item destroys its injector, and the service’s `ngOnDestroy` runs.',
          'The second item and its own service live on until that item is destroyed too.',
        ],
      },
      {
        title: 'Finding the enclosing instance',
        goal: 'Let nested menus know their depth by looking past their own provider.',
        code: ts(
          `import { Component, Injectable, createComponent, inject } from '@angular/core';
import { createApplication } from '@angular/platform-browser';

@Injectable()
export class MenuLevel {
  private readonly parent = inject(MenuLevel, { skipSelf: true, optional: true });
  readonly depth: number = this.parent ? this.parent.depth + 1 : 0;
}

@Component({
  selector: 'app-nav-menu',
  providers: [MenuLevel],
  template: '[depth {{ level.depth }}]<ng-content />',
})
export class NavMenu {
  protected readonly level = inject(MenuLevel);
}

@Component({
  selector: 'app-sidebar',
  imports: [NavMenu],
  template: '<app-nav-menu><app-nav-menu><app-nav-menu /></app-nav-menu></app-nav-menu>',
})
export class Sidebar {}

const app = await createApplication();
const sidebar = createComponent(Sidebar, { environmentInjector: app.injector });
sidebar.changeDetectorRef.detectChanges();
console.log(sidebar.location.nativeElement.textContent);
sidebar.destroy();
app.destroy();`,
          '[depth 0][depth 1][depth 2]',
        ),
        steps: [
          'Every `app-nav-menu` provides its own `MenuLevel`.',
          'Inside the service, `skipSelf` skips the injector that is creating it and looks at the enclosing menu, if any.',
          '`optional` turns the top-level case into `null`, so the outermost menu has depth 0 and each nested one adds 1.',
          'Projected menus work too: a projected `app-nav-menu` sits inside the outer menu’s host element, so the outer menu’s `providers` are its parent.',
        ],
      },
      {
        title: 'One instance for a feature area',
        goal: 'Share filter state between all pages under `/reports`, and nowhere else.',
        code: ts(`import { Component, Injectable, inject, signal } from '@angular/core';
import { Routes } from '@angular/router';

@Injectable()
export class ReportRange {
  readonly days = signal(30);
}

@Component({ selector: 'app-sales-report', template: '<p>Sales, last {{ range.days() }} days</p>' })
export class SalesReport {
  protected readonly range = inject(ReportRange);
}

@Component({ selector: 'app-traffic-report', template: '<p>Traffic, last {{ range.days() }} days</p>' })
export class TrafficReport {
  protected readonly range = inject(ReportRange);
}

export const routes: Routes = [
  {
    path: 'reports',
    providers: [ReportRange],
    children: [
      { path: 'sales', component: SalesReport },
      { path: 'traffic', component: TrafficReport },
    ],
  },
];`),
        steps: [
          'The `reports` route gets its own environment injector holding one `ReportRange`.',
          'Both child pages resolve the token there, so a range chosen on one page is still set on the other.',
          'Components outside `/reports`, including the root component, cannot inject `ReportRange`.',
          'Providing it on each page component instead would create a new instance per page visit, losing the shared range.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Per-item state in a root service',
        text: 'A service with `providedIn: "root"` is one object, so a flag stored there (expanded, selected, editing) is shared by every row, card or dialog. Remove `providedIn` and list the service in the item component’s `providers`.',
      },
      {
        title: 'Providing shared state on every child',
        text: 'Listing a service in each step of a wizard gives each step its own copy, so data entered in step one is gone in step two. Provide it once on the component (or route) that contains all the steps.',
      },
      {
        title: 'Accidentally shadowing a singleton',
        text: 'A feature component that lists a root service in its `providers` gets a fresh instance for itself and its children, so it no longer sees what the rest of the app wrote. Remove the component-level provider unless a separate copy is the intent.',
      },
      {
        title: 'Expecting route services to reset when leaving the route',
        text: 'Route injectors are kept after navigation by default, so their services keep their state and subscriptions. Provide the service on the routed component when it should reset with each visit, or enable `withAutoCleanupInjectors()` (Angular 22.2).',
      },
      {
        title: 'Expecting projected content to see `viewProviders`',
        text: 'Content passed into a component belongs to the template that wrote it. If the projected children must see the value, use `providers`, not `viewProviders`.',
      },
    ],
    api: [
      {
        name: 'providers (component, directive)',
        signature: '@Component({ providers: [...] })',
        summary: 'One instance per component instance, visible to its view and projected content.',
      },
      {
        name: 'viewProviders',
        signature: '@Component({ viewProviders: [...] })',
        summary: 'Like `providers`, but hidden from projected content.',
      },
      {
        name: 'Route providers',
        signature: "{ path: 'x', providers: [...], children: [...] }",
        summary: 'An environment injector shared by the route and its children.',
      },
      {
        name: 'inject options',
        signature: '{ self?, skipSelf?, host?, optional? }',
        summary: 'Limit or shift where the lookup starts and stops.',
      },
      {
        name: 'withAutoCleanupInjectors',
        signature: 'provideRouter(routes, withAutoCleanupInjectors())',
        summary: 'Angular 22.2: destroy route injectors that are no longer in use.',
      },
    ],
    patterns: [
      {
        title: 'Pick the lifetime first',
        text: 'Ask how long the state should live and who must see it. App lifetime and everyone: root. A feature area: route providers. One widget or one form: the component. The answer tells you where to list the provider.',
      },
      {
        title: 'Component-scoped stores',
        text: 'A complex component (an editor, a checkout) gets a small signal store in its `providers`. Its child components inject the store instead of passing inputs through every level, and the store disappears when the component does.',
      },
      {
        title: 'Directives that configure a subtree',
        text: 'A directive’s `providers` join the injector of the element it is on, so `<section appCompact>` can provide a density setting that every component inside the section picks up.',
      },
    ],
    docs: [
      doc(
        'Angular: Hierarchical injectors',
        'https://angular.dev/guide/di/hierarchical-dependency-injection',
      ),
      doc(
        'Angular API: withAutoCleanupInjectors',
        'https://angular.dev/api/router/withAutoCleanupInjectors',
      ),
    ],
  },

  // ------------------------------------------------------------------ ng-routes
  {
    skillId: 'ng-routes',
    version: 1,
    versions: 'Angular 20 and later (standalone router APIs)',
    summary:
      'The router maps URLs to components: a list of routes, registered once with `provideRouter`, rendered in a `<router-outlet>` and reached with `routerLink`.',
    objectives: [
      'Register routes with `provideRouter` in the application configuration and explain why they go there.',
      'Render routed components with `<router-outlet>` and navigate with `routerLink`.',
      'Order routes so that static paths, parameters and the wildcard each match what you intend.',
      'Write redirects with the right `pathMatch`, and know what a prefix redirect keeps.',
      'Highlight the active link and set page titles per route.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A single-page application has one HTML page, yet users expect real URLs: bookmarks, the back button, links they can share. The Angular router provides this. It watches the browser URL, finds the route that matches, and puts that route’s component on the page, without reloading.',
      },
      {
        kind: 'paragraph',
        text: 'The router is one service for the whole application, tied to the browser’s address bar, so it is registered once in the application configuration with `provideRouter(routes)`. That function returns environment providers (the router, its configuration, the location service), which is why it cannot go in a component’s `providers`. Optional features are passed as extra arguments, such as `withComponentInputBinding()` or `withPreloading(...)`. Older NgModule apps do the same with `RouterModule.forRoot(routes)`.',
      },
      {
        kind: 'code',
        caption: 'Routes, the configuration, and a root component with links and an outlet.',
        code: ts(`import { ApplicationConfig, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet, Routes, provideRouter } from '@angular/router';

@Component({ selector: 'app-trip-list', template: '<h2>All trips</h2>' })
export class TripList {}

@Component({ selector: 'app-trip-new', template: '<h2>Plan a trip</h2>' })
export class TripNew {}

@Component({ selector: 'app-not-found', template: '<h2>Page not found</h2>' })
export class NotFound {}

export const routes: Routes = [
  { path: '', redirectTo: 'trips', pathMatch: 'full' },
  { path: 'trips', component: TripList, title: 'Trips' },
  { path: 'trips/new', component: TripNew, title: 'Plan a trip' },
  { path: '**', component: NotFound, title: 'Not found' },
];

export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes)],
};

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: \`
    <nav>
      <a routerLink="/trips" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Trips</a>
      <a routerLink="/trips/new" routerLinkActive="active">New trip</a>
    </nav>
    <router-outlet />
  \`,
})
export class App {}`),
      },
      {
        kind: 'paragraph',
        text: 'The root component stays on screen; only the part next to `<router-outlet />` changes. `routerLink` intercepts the click and asks the router to navigate. A plain `href` would make the browser load the whole page again, restarting the app and losing its in-memory state.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Standalone components only know what they import. Without `RouterOutlet` in `imports`, `<router-outlet>` is a compile error. Without `RouterLink`, a static `routerLink="/x"` is just an unknown attribute: it compiles, and the link silently does nothing.',
      },
    ],
    concepts: [
      {
        term: 'Route',
        text: 'An object with a `path` (no leading slash; it may span several segments) and what to show: a `component`, a `loadComponent` function, `children`, or a `redirectTo`. `title` sets the document title after a successful navigation.',
      },
      {
        term: 'First match wins',
        text: 'The router walks the array in order and uses the first route that matches. Put specific static paths before parameterized ones (`trips/new` before `trips/:id`), and the wildcard `**` last, because it matches everything.',
      },
      {
        term: '`pathMatch`',
        text: "The default `'prefix'` matches when the route’s path is the beginning of the remaining URL. An empty path is a prefix of every URL, so an empty-path redirect needs `pathMatch: 'full'`; the router refuses the configuration otherwise.",
      },
      {
        term: 'Redirects',
        text: 'A prefix redirect replaces only the matched part and keeps the rest of the URL, including query parameters. `redirectTo` may also be a function that receives the matched params and returns the new URL.',
      },
      {
        term: 'Link parameters',
        text: '`[routerLink]="[\'/trips\', trip.id]"` builds a URL from segments, so values are encoded for you. A string link without a leading slash is relative to the current route.',
      },
      {
        term: 'Active links',
        text: '`routerLinkActive="cls"` adds a class while the link’s URL is active. Matching is by prefix, so a link to `/` is active everywhere unless you add `[routerLinkActiveOptions]="{ exact: true }"`.',
      },
    ],
    syntax: [
      {
        title: 'Common route shapes',
        code: fragment(
          'typescript',
          `{ path: 'about', component: About }
{ path: 'orders/:id', component: OrderDetail }
{ path: '', redirectTo: 'home', pathMatch: 'full' }
{ path: '**', component: NotFound }   // always last`,
        ),
      },
    ],
    examples: [
      {
        title: 'Which route wins',
        goal: 'Watch the router resolve several URLs against one ordered list.',
        code: ts(
          `import { Component } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { Router, Routes, provideRouter } from '@angular/router';

@Component({ template: '' }) export class TripList {}
@Component({ template: '' }) export class TripNew {}
@Component({ template: '' }) export class TripDetail {}
@Component({ template: '' }) export class NotFound {}

const routes: Routes = [
  { path: '', redirectTo: 'trips', pathMatch: 'full' },
  { path: 'trips', component: TripList },
  { path: 'trips/new', component: TripNew },
  { path: 'trips/:id', component: TripDetail },
  { path: '**', component: NotFound },
];

const app = await createApplication({ providers: [provideRouter(routes)] });
const router = app.injector.get(Router);

for (const url of ['/', '/trips/new', '/trips/lisbon', '/trip']) {
  await router.navigateByUrl(url);
  const shown = router.routerState.snapshot.root.firstChild?.component?.name;
  console.log(url, '->', router.url, shown);
}
app.destroy();`,
          `/ -> /trips TripList
/trips/new -> /trips/new TripNew
/trips/lisbon -> /trips/lisbon TripDetail
/trip -> /trip NotFound`,
        ),
        steps: [
          'The empty URL hits the full-match redirect, so the router continues with `/trips`; `router.url` reports the URL after redirects.',
          '`/trips/new` matches the static route because it comes before `trips/:id`. Swap the two and `new` would be read as an id.',
          '`trips` alone does not match `/trips/lisbon`: a route must consume all segments (or have children for the rest), so `trips/:id` is used.',
          'Nothing matches `/trip`, so the wildcard shows the not-found page. The wildcard is last so it never hides real routes.',
        ],
      },
      {
        title: 'Redirects that keep the rest of the URL',
        goal: 'Move an old URL scheme to a new one without breaking old links.',
        code: ts(
          `import { Component } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { Router, Routes, provideRouter } from '@angular/router';

@Component({ template: '' }) export class Article {}

const routes: Routes = [
  { path: 'blog', redirectTo: 'articles' },
  { path: 'post/:num', redirectTo: ({ params }) => '/articles/post-' + params['num'] },
  { path: 'articles/:slug', component: Article },
];

const app = await createApplication({ providers: [provideRouter(routes)] });
const router = app.injector.get(Router);

await router.navigateByUrl('/blog/hello-angular?from=newsletter');
console.log(router.url);
await router.navigateByUrl('/post/12');
console.log(router.url);
app.destroy();`,
          `/articles/hello-angular?from=newsletter
/articles/post-12`,
        ),
        steps: [
          '`blog` matches as a prefix of `/blog/hello-angular`; only that segment is replaced, so the slug survives.',
          'A string redirect also keeps the query parameters, which matters for tracking and shared links.',
          'The function form receives the matched route data, here `params`, and returns the new URL, useful when the new format differs.',
        ],
      },
      {
        title: 'Links built from data',
        goal: 'Link to detail pages from a list without concatenating strings.',
        code: ts(`import { Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

interface Trip {
  id: string;
  city: string;
}

@Component({
  selector: 'app-trip-menu',
  imports: [RouterLink, RouterLinkActive],
  template: \`
    @for (trip of trips(); track trip.id) {
      <a [routerLink]="['/trips', trip.id]" routerLinkActive="current">{{ trip.city }}</a>
    }
  \`,
})
export class TripMenu {
  readonly trips = signal<Trip[]>([
    { id: 'lisbon', city: 'Lisbon' },
    { id: 'kyoto', city: 'Kyoto' },
  ]);
}`),
        steps: [
          "The array form `['/trips', trip.id]` produces `/trips/lisbon` and encodes each segment.",
          'The leading slash makes the link absolute; without it, it would be relative to the route that renders this component.',
          'Because the links render real `href`s, users can still open them in a new tab.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'The wildcard (or a parameter route) listed too early',
        text: 'Routes are tried in order. A `**` route placed before others makes them unreachable, and `items/:id` before `items/new` turns `new` into an id. Order from most specific to least specific, with `**` last.',
      },
      {
        title: 'An empty-path redirect without `pathMatch: "full"`',
        text: "With the default prefix matching, an empty path matches every URL, so the router rejects such a redirect with an error at start-up. Write `{ path: '', redirectTo: 'home', pathMatch: 'full' }`.",
      },
      {
        title: 'A leading slash in `path`',
        text: 'Route paths are relative to their parent and never start with `/`. `{ path: \'/about\' }` makes the router throw an invalid-configuration error. Use slashes in links (`routerLink="/about"`), not in route paths.',
      },
      {
        title: 'Forgetting to import `RouterLink`',
        text: 'Without `RouterLink` in the component’s `imports`, `routerLink="/x"` is an ordinary attribute and clicks do nothing (a bound `[routerLink]` is at least a compile error). Import `RouterLink` and `RouterLinkActive` wherever links appear.',
      },
      {
        title: 'Deep links that 404 after a refresh',
        text: 'Reloading `/trips/lisbon` asks the server for that path. The server must answer every app route with `index.html` so Angular can start and route on the client; a wildcard route cannot fix this, because the app never loads.',
      },
    ],
    api: [
      {
        name: 'provideRouter',
        signature: 'provideRouter(routes, ...features): EnvironmentProviders',
        summary: 'Registers the router for the application; features add optional behavior.',
      },
      {
        name: 'RouterOutlet',
        signature: '<router-outlet />',
        summary: 'Where the component of the active route is rendered.',
      },
      {
        name: 'RouterLink',
        signature: 'routerLink="/path" | [routerLink]="[\'/path\', id]"',
        summary: 'Navigates on click without a page reload.',
      },
      {
        name: 'RouterLinkActive',
        signature: 'routerLinkActive="cls" [routerLinkActiveOptions]="{ exact: true }"',
        summary: 'Adds CSS classes while the link’s route is active.',
      },
      {
        name: 'Route fields',
        signature: 'path, component, children, redirectTo, pathMatch, title',
        summary: 'The parts of a route definition used most often.',
      },
    ],
    patterns: [
      {
        title: 'Routes in their own file',
        text: 'Keep `app.routes.ts` next to `app.config.ts`. The configuration imports the routes, and tests can build a router from the same array.',
      },
      {
        title: 'A layout shell with a navigation bar',
        text: 'The root component holds the header, navigation and footer, with one outlet for the page. Use `routerLinkActive` with `exact: true` for the home link and prefix matching for section links, so a section stays highlighted on its detail pages.',
      },
      {
        title: 'Titles on every route',
        text: 'A route without `title` leaves the previous page’s title in the browser tab. Give each route a title, or a custom `TitleStrategy` that adds the app name and a default.',
      },
    ],
    docs: [
      doc('Angular: Define routes', 'https://angular.dev/guide/routing/define-routes'),
      doc(
        'Angular: Show routes with outlets',
        'https://angular.dev/guide/routing/show-routes-with-outlets',
      ),
      doc('Angular: Navigate to routes', 'https://angular.dev/guide/routing/navigate-to-routes'),
      doc('Angular API: provideRouter', 'https://angular.dev/api/router/provideRouter'),
    ],
  },

  // ------------------------------------------------------------------ ng-route-params
  {
    skillId: 'ng-route-params',
    version: 1,
    versions:
      'Angular 20 and later (`paramsInheritanceStrategy` defaults to `always` in Angular 22)',
    summary:
      'Path and query parameters carry state in the URL; components read them as inputs or from `ActivatedRoute`, and code changes them with `Router`.',
    objectives: [
      'Decide what belongs in a path parameter and what belongs in a query parameter.',
      'Bind parameters to component inputs with `withComponentInputBinding()`.',
      'Read parameters from `ActivatedRoute`, and react when they change on a reused component.',
      'Navigate in code with `Router.navigate`, including query parameter handling and relative navigation.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A path parameter is a placeholder in the route path: `products/:sku` matches `/products/tent-42` and gives `sku` the value `tent-42`. It names exactly one segment and is required. Query parameters (`?sort=price&page=2`) are optional, need no declaration in the route, and suit filters, sorting and paging.',
      },
      {
        kind: 'paragraph',
        text: 'The simplest way to read them is component input binding. Add `withComponentInputBinding()` to `provideRouter`, and the router sets any input whose name matches a path parameter, query parameter, or key of the route’s `data` or resolved data. Without that feature, the inputs stay at their initial values.',
      },
      {
        kind: 'code',
        caption:
          'Path and query parameters arriving as signal inputs (the last lines start a tiny app and visit two URLs).',
        code: ts(
          `import { ApplicationRef, Component, createComponent, input, numberAttribute } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { Router, RouterOutlet, Routes, provideRouter, withComponentInputBinding } from '@angular/router';

@Component({
  selector: 'app-product-page',
  template: '{{ sku() }}: reviews page {{ reviewPage() + 1 }}',
})
export class ProductPage {
  readonly sku = input.required<string>();
  readonly reviewPage = input(0, { transform: (value: unknown) => numberAttribute(value, 0) });
}

export const routes: Routes = [{ path: 'products/:sku', component: ProductPage }];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {}

const app = await createApplication({
  providers: [provideRouter(routes, withComponentInputBinding())],
});
const root = createComponent(App, { environmentInjector: app.injector });
app.injector.get(ApplicationRef).attachView(root.hostView);
const router = app.injector.get(Router);

for (const url of ['/products/tent-42?reviewPage=2', '/products/stove-7']) {
  await router.navigateByUrl(url);
  await app.whenStable();
  console.log(root.location.nativeElement.textContent);
}
app.destroy();`,
          `tent-42: reviews page 3
stove-7: reviews page 1`,
        ),
      },
      {
        kind: 'paragraph',
        text: 'URL values are always strings, and the `number` type on an input is not enforced at run time. The router sets inputs the same way a parent binding does, so an input transform runs: `numberAttribute` turns `"2"` into `2`. When a query parameter is missing, the router sets the input to `undefined` (clearing any earlier value), which is why the transform above passes a fallback of `0`.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'When only a parameter changes (from `/products/a` to `/products/b`), the router keeps the same component instance. Bound inputs and the `ActivatedRoute` observables update; values copied once from a snapshot do not.',
      },
    ],
    concepts: [
      {
        term: '`ActivatedRoute`',
        text: 'Injected in a routed component, it describes that route: `paramMap`, `queryParamMap` and `data` as observables that emit on every change, and `snapshot` with the values at one moment.',
      },
      {
        term: '`ParamMap`',
        text: "`get('key')` returns the value as a string, or `null` when it is absent; `getAll` returns every value of a repeated query parameter; `has` checks presence.",
      },
      {
        term: 'Snapshot versus observable',
        text: 'Read `snapshot` only when the component is always recreated for a new value. Otherwise subscribe to `paramMap` (or convert it with `toSignal`), or simply use input binding.',
      },
      {
        term: 'Parameter inheritance',
        text: "In Angular 22 the default `paramsInheritanceStrategy` is `'always'`: a child route sees its ancestors’ parameters too, so `teams/:teamId/members/:memberId` can bind both. `withRouterConfig({ paramsInheritanceStrategy: 'emptyOnly' })` restores the older, narrower rule.",
      },
      {
        term: '`navigate` versus `navigateByUrl`',
        text: '`router.navigate(commands, extras)` builds the URL from segments and options such as `queryParams`, `relativeTo` and `queryParamsHandling`. `router.navigateByUrl(url)` takes a complete URL string or `UrlTree` as is. Both return a promise that resolves to `true` on success and `false` when a guard cancels.',
      },
    ],
    examples: [
      {
        title: 'Reading parameters from the route',
        goal: 'See what `ParamMap` returns for present and missing keys.',
        code: ts(
          `import { Component } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { Router, Routes, provideRouter } from '@angular/router';

@Component({ template: '' }) export class TripPage {}

const routes: Routes = [{ path: 'trips/:tripId', component: TripPage }];

const app = await createApplication({ providers: [provideRouter(routes)] });
const router = app.injector.get(Router);

await router.navigateByUrl('/trips/rome-2027?view=map&day=3&day=4');
const trip = router.routerState.snapshot.root.firstChild!;

console.log(trip.paramMap.get('tripId'));
console.log(trip.queryParamMap.get('view'), trip.queryParamMap.get('sort'));
console.log(trip.queryParamMap.getAll('day'));
app.destroy();`,
          `rome-2027
map null
[ '3', '4' ]`,
        ),
        steps: [
          'Inside a component you would inject `ActivatedRoute` and read `route.snapshot`; here the snapshot comes from the router state.',
          '`get` returns a string, never a number, and `null` for a key that is not in the URL.',
          'A repeated query parameter keeps every value; `getAll` returns them as an array, `get` only the first.',
        ],
      },
      {
        title: 'Updating query parameters in code',
        goal: 'Change one filter, remove another, and move to a sibling page.',
        code: ts(
          `import { Component } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { Router, Routes, provideRouter } from '@angular/router';

@Component({ template: '' }) export class GearList {}
@Component({ template: '' }) export class GearItem {}

const routes: Routes = [
  { path: 'gear', component: GearList },
  { path: 'gear/:id', component: GearItem },
];

const app = await createApplication({ providers: [provideRouter(routes)] });
const router = app.injector.get(Router);

await router.navigate(['/gear'], { queryParams: { type: 'tents', page: 1 } });
console.log(router.url);
await router.navigate([], { queryParams: { page: 2 }, queryParamsHandling: 'merge' });
console.log(router.url);
await router.navigate([], { queryParams: { type: null }, queryParamsHandling: 'merge' });
console.log(router.url);
await router.navigate(['/gear'], { queryParams: { page: 5 } });
console.log(router.url);
app.destroy();`,
          `/gear?type=tents&page=1
/gear?type=tents&page=2
/gear?page=2
/gear?page=5`,
        ),
        steps: [
          '`queryParams` builds the query string; numbers become strings in the URL.',
          'An empty commands array keeps the current path. With `merge`, existing query parameters stay and the ones you pass override them.',
          'With `merge`, a `null` value removes that key, which is how a "clear filter" button works.',
          'Without `queryParamsHandling`, the new query parameters replace the old ones entirely.',
        ],
      },
      {
        title: 'Reacting to a parameter on a reused component',
        goal: 'Keep a detail page correct when the user moves from one item to the next.',
        code: ts(`import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';

@Component({
  selector: 'app-chapter',
  imports: [RouterLink],
  template: \`
    <h2>Chapter {{ chapter() }}</h2>
    <a [routerLink]="['..', chapter() + 1]">Next chapter</a>
  \`,
})
export class Chapter {
  private readonly route = inject(ActivatedRoute);
  readonly chapter = toSignal(
    this.route.paramMap.pipe(map((params) => Number(params.get('num') ?? 1))),
    { initialValue: 1 },
  );
}`),
        steps: [
          'The "Next chapter" link keeps the user on the same route, so Angular reuses this component.',
          '`paramMap` emits again for every new `num`, and `toSignal` turns that into a signal the template reads.',
          'Reading `route.snapshot.paramMap` once in a field would freeze the heading at the first chapter.',
          'With `withComponentInputBinding()` the same result is a single `num` input; the observable form is useful when the component cannot rely on that feature.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Reading the snapshot once',
        text: 'A value copied from `route.snapshot` in a field or constructor never changes, but the component often survives parameter changes. Use input binding, `paramMap`, or `toSignal(paramMap)`.',
      },
      {
        title: 'Inputs that never receive the parameter',
        text: 'Input binding is opt-in. If inputs named after parameters stay `undefined`, add `withComponentInputBinding()` to `provideRouter` in the application configuration.',
      },
      {
        title: 'Treating parameters as numbers',
        text: 'An input typed `number` still receives the string `"7"` from the URL, so `+ 1` concatenates to `"71"`. Use `transform: numberAttribute`, or convert with `Number(...)` when reading `ParamMap`.',
      },
      {
        title: 'Losing query parameters on navigation',
        text: "`navigate` replaces the query string by default, so changing the page drops the current sort. Pass `queryParamsHandling: 'merge'` (or `'preserve'` to keep them unchanged).",
      },
      {
        title: 'Expecting `navigate` to be relative',
        text: "`routerLink` is relative to the route that renders it, but `router.navigate(['edit'])` resolves from the root. Pass `{ relativeTo: this.route }` with an injected `ActivatedRoute` for relative navigation.",
      },
    ],
    api: [
      {
        name: 'withComponentInputBinding',
        signature: 'provideRouter(routes, withComponentInputBinding())',
        summary: 'Binds path params, query params, data and resolved data to matching inputs.',
      },
      {
        name: 'ActivatedRoute',
        signature: 'paramMap, queryParamMap, data, snapshot',
        summary: 'The current route’s state, as observables and as a snapshot.',
      },
      {
        name: 'Router.navigate',
        signature:
          "navigate(commands, { queryParams?, relativeTo?, queryParamsHandling?: 'merge' | 'preserve' | 'replace' }): Promise<boolean>",
        summary: 'Navigates to a URL built from segments and options.',
      },
      {
        name: 'Router.navigateByUrl',
        signature: 'navigateByUrl(url: string | UrlTree): Promise<boolean>',
        summary: 'Navigates to an absolute URL.',
      },
      {
        name: 'ParamMap',
        signature: 'get(key): string | null; getAll(key): string[]; has(key): boolean',
        summary: 'Read access to parameters by name.',
      },
    ],
    patterns: [
      {
        title: 'Shareable list state',
        text: 'Keep filters, sorting and paging in query parameters and derive the list from them. A reload, a bookmark or a shared link restores the same view, and the back button steps through filter changes.',
      },
      {
        title: 'Identity in the path, options in the query',
        text: 'Which order is shown is required and belongs in the path (`/orders/1043`); how it is shown (tab, highlighted line) is optional and belongs in the query.',
      },
      {
        title: 'Typed inputs at the boundary',
        text: 'Convert URL strings once, in input transforms, so the rest of the component works with numbers, booleans and dates instead of strings.',
      },
    ],
    docs: [
      doc('Angular: Read route state', 'https://angular.dev/guide/routing/read-route-state'),
      doc('Angular: Navigate to routes', 'https://angular.dev/guide/routing/navigate-to-routes'),
      doc(
        'Angular API: withComponentInputBinding',
        'https://angular.dev/api/router/withComponentInputBinding',
      ),
    ],
  },

  // ------------------------------------------------------------------ ng-route-guards
  {
    skillId: 'ng-route-guards',
    version: 1,
    versions: 'Angular 20 and later (functional guards and resolvers)',
    summary:
      'Guards are functions on a route that allow, cancel or redirect a navigation, and resolvers load data before the route’s component appears.',
    objectives: [
      'Write functional `canActivate`, `canMatch` and `canDeactivate` guards that use `inject()`.',
      'Redirect from a guard by returning a `UrlTree` or `RedirectCommand`.',
      'Choose between `canMatch` and `canActivate` based on what should happen when the guard says no.',
      'Load route data with a resolver and read it as a component input.',
      'Explain the order in which guards, resolvers and the component run, and what guards cannot protect.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A guard is a plain function listed on a route. The router calls it during navigation, in an injection context, so it can `inject()` services. It returns `true` to continue, `false` to cancel (the user stays where they were), or a `UrlTree` / `RedirectCommand` to cancel and go somewhere else instead. It may also return a promise or observable of any of these; the router waits for it.',
      },
      {
        kind: 'list',
        items: [
          '`canMatch`: runs while the router is choosing a route. `false` means "this route does not match", so the router keeps looking further down the list. It also runs before `loadChildren`, so lazy code is not downloaded for users who cannot enter.',
          '`canActivate`: runs after a route matched. `false` cancels the whole navigation. Guards on a parent run before guards on its children.',
          '`canActivateChild`: on a parent, runs before any of its children is activated.',
          '`canDeactivate`: runs when leaving a route and receives the current component, typically to warn about unsaved changes.',
          '`resolve`: not a guard but runs right after them: it loads data and the router waits for it before creating the component.',
        ],
      },
      {
        kind: 'code',
        caption: 'A typical route with a guard and a resolver.',
        code: fragment(
          'typescript',
          `{
  path: 'invoices/:id',
  component: InvoicePage,
  canActivate: [signedInGuard],
  canDeactivate: [unsavedChangesGuard],
  resolve: { invoice: invoiceResolver },
}`,
        ),
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Guards run in the browser, where users can change any code. They decide what the interface shows; the server must still check permissions on every API request.',
      },
      {
        kind: 'paragraph',
        text: 'Older code uses classes that implement `CanActivate` or `Resolve` and are listed by class name, sometimes wrapped with `mapToCanActivate`. They work the same way; new guards are written as functions typed `CanActivateFn`, `CanMatchFn`, `CanDeactivateFn<T>` and `ResolveFn<T>`.',
      },
    ],
    concepts: [
      {
        term: 'Guard results',
        text: '`boolean`, `UrlTree` or `RedirectCommand`, directly or wrapped in a `Promise` or `Observable` (the router uses the first emitted value). A URL string is not a valid result; turn it into a tree with `router.parseUrl(...)` or `router.createUrlTree([...])`.',
      },
      {
        term: 'Redirecting',
        text: 'Return the redirect target instead of calling `router.navigate` and returning `false`. The router then cancels the current navigation and performs the redirect itself, with a well-defined result when several guards disagree. `RedirectCommand` adds navigation options, such as `skipLocationChange`.',
      },
      {
        term: 'Order of execution',
        text: '`canMatch` during matching (before lazy children load), then `canDeactivate` of the routes being left, then `canActivateChild` and `canActivate` from parent to child, then resolvers, then the component. If a guard rejects, later steps do not run.',
      },
      {
        term: 'Resolvers',
        text: 'A `ResolveFn<T>` receives the route snapshot and returns the data (or a promise or observable of it). The result is stored in the route’s `data` under the key you chose and, with `withComponentInputBinding()`, set on the input of the same name. A resolver may also return a `RedirectCommand`, for example when the record does not exist.',
      },
      {
        term: 'When guards run again',
        text: "By default, guards and resolvers re-run when path or matrix parameters change, not when only query parameters change. `runGuardsAndResolvers` on the route changes this (for example `'paramsOrQueryParamsChange'` or `'always'`).",
      },
    ],
    examples: [
      {
        title: 'A sign-in guard with a return URL',
        goal: 'Send signed-out users to the sign-in page and remember where they wanted to go.',
        code: ts(
          `import { Component, Injectable, inject, signal } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { CanActivateFn, Router, Routes, provideRouter } from '@angular/router';

@Injectable({ providedIn: 'root' })
export class Session {
  readonly user = signal<string | null>(null);
}

export const signedInGuard: CanActivateFn = (_route, state) => {
  const session = inject(Session);
  const router = inject(Router);
  if (session.user()) return true;
  return router.createUrlTree(['/sign-in'], { queryParams: { returnUrl: state.url } });
};

@Component({ template: '' }) export class Billing {}
@Component({ template: '' }) export class SignIn {}

const routes: Routes = [
  { path: 'billing', component: Billing, canActivate: [signedInGuard] },
  { path: 'beta', component: Billing, canActivate: [() => false] },
  { path: 'sign-in', component: SignIn },
];

const app = await createApplication({ providers: [provideRouter(routes)] });
const router = app.injector.get(Router);

await router.navigateByUrl('/billing');
console.log(router.url);

app.injector.get(Session).user.set('maya');
await router.navigateByUrl('/billing');
console.log(router.url);

console.log(await router.navigateByUrl('/beta'), router.url);
app.destroy();`,
          `/sign-in?returnUrl=%2Fbilling
/billing
false /billing`,
        ),
        steps: [
          'Both `inject` calls happen at the start of the guard, while the injection context exists.',
          'Signed out, the guard returns a `UrlTree`, so the router redirects; `state.url` is the URL the user asked for, stored as a query parameter for after sign-in.',
          'Signed in, the guard returns `true` and the billing page opens.',
          'The `beta` guard returns `false`: the navigation promise resolves to `false` and the user stays on `/billing`.',
        ],
      },
      {
        title: '`canMatch` picks between two routes',
        goal: 'Serve a different dashboard to administrators at the same URL.',
        code: ts(
          `import { Component, Injectable, inject } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { CanMatchFn, Router, Routes, provideRouter } from '@angular/router';

@Injectable({ providedIn: 'root' })
export class Roles {
  admin = false;
}

const adminOnly: CanMatchFn = () => inject(Roles).admin;

@Component({ template: '' }) export class AdminDashboard {}
@Component({ template: '' }) export class MemberDashboard {}

const routes: Routes = [
  { path: 'dashboard', component: AdminDashboard, canMatch: [adminOnly] },
  { path: 'dashboard', component: MemberDashboard },
];

const app = await createApplication({ providers: [provideRouter(routes)] });
const router = app.injector.get(Router);
const shown = () => router.routerState.snapshot.root.firstChild?.component?.name;

await router.navigateByUrl('/dashboard');
console.log(shown());
app.injector.get(Roles).admin = true;
await router.navigateByUrl('/dashboard?refresh=1');
console.log(shown());
app.destroy();`,
          `MemberDashboard
AdminDashboard`,
        ),
        steps: [
          'For a regular user, `canMatch` returns `false`, so the first route is skipped as if it did not exist and the second one matches.',
          'With `canActivate` instead, `false` would cancel the navigation rather than fall through to the next route.',
          'For an administrator the first route matches. If it used `loadComponent`, its code would only be downloaded for them.',
        ],
      },
      {
        title: 'A resolver, and the order of the steps',
        goal: 'Load an invoice before the page opens, and redirect when it does not exist.',
        code: ts(
          `import { Component, Injectable, inject } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { RedirectCommand, ResolveFn, Router, Routes, provideRouter } from '@angular/router';

interface Invoice {
  id: string;
  total: number;
}

@Injectable({ providedIn: 'root' })
export class Invoices {
  find(id: string): Promise<Invoice | undefined> {
    return Promise.resolve(id === 'inv-7' ? { id, total: 120 } : undefined);
  }
}

export const invoiceResolver: ResolveFn<Invoice> = async (route) => {
  const router = inject(Router);
  const invoices = inject(Invoices);
  console.log('resolver runs');
  const invoice = await invoices.find(route.paramMap.get('id') ?? '');
  return invoice ?? new RedirectCommand(router.parseUrl('/invoices'));
};

@Component({ template: '' }) export class InvoicePage {}
@Component({ template: '' }) export class InvoiceList {}

const routes: Routes = [
  { path: 'invoices', component: InvoiceList },
  {
    path: 'invoices/:id',
    component: InvoicePage,
    canActivate: [() => (console.log('guard runs'), true)],
    resolve: { invoice: invoiceResolver },
  },
];

const app = await createApplication({ providers: [provideRouter(routes)] });
const router = app.injector.get(Router);

await router.navigateByUrl('/invoices/inv-7');
console.log(router.routerState.snapshot.root.firstChild?.data['invoice']);
await router.navigateByUrl('/invoices/inv-99');
console.log(router.url);
app.destroy();`,
          `guard runs
resolver runs
{ id: 'inv-7', total: 120 }
guard runs
resolver runs
/invoices`,
        ),
        steps: [
          'The guard runs first; only when it allows the navigation does the resolver start.',
          'Both services are injected before the `await`. After it, the injection context is gone and `inject` would throw.',
          'The router waits for the resolver’s promise, then stores the result under `data.invoice`. With input binding, an `invoice` input on `InvoicePage` would receive it.',
          'For an unknown id the resolver returns a `RedirectCommand`, so the user lands on the list instead of an empty page.',
        ],
      },
      {
        title: 'Warning about unsaved changes',
        goal: 'Ask before leaving an editor with unsaved text.',
        code: ts(`import { Component, signal } from '@angular/core';
import { CanDeactivateFn, Routes } from '@angular/router';

@Component({
  selector: 'app-note-editor',
  template: '<textarea (input)="dirty.set(true)"></textarea>',
})
export class NoteEditor {
  readonly dirty = signal(false);
}

export const unsavedChangesGuard: CanDeactivateFn<NoteEditor> = (editor) =>
  !editor.dirty() || confirm('Discard your unsaved note?');

export const routes: Routes = [
  { path: 'notes/new', component: NoteEditor, canDeactivate: [unsavedChangesGuard] },
];`),
        steps: [
          'The type parameter makes the first argument the `NoteEditor` instance being left, fully typed.',
          'A clean editor returns `true` immediately; a dirty one asks the user and returns their answer.',
          'Only the route’s own component is passed. Keep the "dirty" flag on that component (or a service it owns) so the guard can read it.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Navigating inside the guard',
        text: 'Calling `router.navigate([...])` and returning `false` starts a second navigation while the first is still being decided, and redirects from several guards can race. Return `router.createUrlTree([...])` (or a `RedirectCommand`) and let the router redirect.',
      },
      {
        title: 'Returning a URL string',
        text: "A string is not a guard result, so `return '/sign-in'` does not compile under `CanActivateFn`. Convert it with `router.parseUrl('/sign-in')`.",
      },
      {
        title: 'Calling `inject()` after `await`',
        text: 'An async guard or resolver loses its injection context at the first `await`. Inject everything at the top of the function.',
      },
      {
        title: 'Expecting `canActivate` to keep lazy code private',
        text: '`canActivate` runs after matching, when `loadChildren` has already downloaded the code. Use `canMatch` on lazy routes when users who cannot enter should not download them (and remember that preloading strategies can still fetch them).',
      },
      {
        title: 'Treating guards as security',
        text: 'A guard only hides screens. Anything it protects must also be enforced by the API, which sees requests that never went through your router.',
      },
    ],
    api: [
      {
        name: 'CanActivateFn',
        signature: '(route, state) => MaybeAsync<GuardResult>',
        summary: 'Allows, cancels or redirects entering a matched route.',
      },
      {
        name: 'CanMatchFn',
        signature: '(route, segments) => MaybeAsync<GuardResult>',
        summary: 'Decides whether the route takes part in matching at all.',
      },
      {
        name: 'CanDeactivateFn<T>',
        signature:
          '(component: T, currentRoute, currentState, nextState) => MaybeAsync<GuardResult>',
        summary: 'Allows or cancels leaving the route.',
      },
      {
        name: 'ResolveFn<T>',
        signature: '(route, state) => MaybeAsync<T | RedirectCommand>',
        summary: 'Loads data before activation; stored in `data`.',
      },
      {
        name: 'RedirectCommand',
        signature: 'new RedirectCommand(urlTree, navigationBehaviorOptions?)',
        summary: 'A redirect with options, from a guard or resolver.',
      },
      {
        name: 'Router.createUrlTree / parseUrl',
        signature: "createUrlTree(['/path'], { queryParams }) | parseUrl('/path')",
        summary: 'Build the `UrlTree` a guard returns to redirect.',
      },
    ],
    patterns: [
      {
        title: 'Guard factories',
        text: "A function such as `hasRole('editor')` returns a `CanActivateFn`, so routes read `canActivate: [hasRole('editor')]` and the role logic lives in one place.",
      },
      {
        title: 'Guard the parent, not every child',
        text: 'Put `canActivate` (or `canActivateChild`) on the route that groups a protected area. Every child route is then covered, including ones added later.',
      },
      {
        title: 'Resolvers for must-have data only',
        text: 'A resolver delays the page until data arrives, which suits small, essential records. For slow or large data, open the page right away and show a loading state from the component instead.',
      },
    ],
    docs: [
      doc('Angular: Route guards', 'https://angular.dev/guide/routing/route-guards'),
      doc('Angular: Data resolvers', 'https://angular.dev/guide/routing/data-resolvers'),
      doc('Angular API: CanActivateFn', 'https://angular.dev/api/router/CanActivateFn'),
    ],
  },

  // ------------------------------------------------------------------ ng-lazy-loading
  {
    skillId: 'ng-lazy-loading',
    version: 1,
    versions: 'Angular 20 and later',
    summary:
      'Child routes build nested layouts, and lazy loading splits each feature into its own file that the browser downloads only when it is needed.',
    objectives: [
      'Nest routes with `children` and render them in a nested `<router-outlet>`.',
      'Load a component with `loadComponent` and a set of routes with `loadChildren`.',
      'Keep lazy code out of the initial bundle by avoiding static imports of it.',
      'Turn on preloading, or write a strategy that preloads only some routes.',
      'Scope services to a lazy feature with route `providers`.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Routes can have `children`. The parent’s component is a layout (a settings page with a side menu, an admin shell) and contains its own `<router-outlet />`, where the matching child appears. There is one outlet per level: the root outlet shows the parent, the parent’s outlet shows the child. A child with an empty path is the default page of the section.',
      },
      {
        kind: 'paragraph',
        text: "Lazy loading changes when code arrives, not how routes behave. Instead of `component: Reports`, a route says `loadComponent: () => import('./reports/reports')`. The dynamic `import()` lets the build put that component in a separate file (a chunk). The router calls the function the first time the route is needed, waits for it, and remembers the result.",
      },
      {
        kind: 'code',
        caption:
          'Two files of a typical lazy setup (shown as an excerpt: it imports files of the app).',
        code: fragment(
          'typescript',
          `// app.routes.ts
export const routes: Routes = [
  { path: '', component: Home },
  // one component, from a module whose default export is the component
  { path: 'reports', loadComponent: () => import('./reports/reports') },
  // or pick a named export
  { path: 'help', loadComponent: () => import('./help/help').then((m) => m.Help) },
  // a whole feature: its own routes, providers and guards
  { path: 'admin', loadChildren: () => import('./admin/admin.routes') },
];

// admin/admin.routes.ts
export default [
  {
    path: '',
    component: AdminShell,
    providers: [AdminApi],
    children: [
      { path: '', component: AdminHome },
      { path: 'users', component: UserList },
    ],
  },
] satisfies Routes;`,
        ),
      },
      {
        kind: 'note',
        tone: 'warning',
        text: "A chunk can only be split off when nothing else imports that file statically. One regular `import { Reports } from './reports/reports'` somewhere else (for example in the eager routes file or a shared barrel file) pulls it back into the main bundle, with no error.",
      },
      {
        kind: 'paragraph',
        text: 'By default nothing is preloaded: a lazy route downloads when first visited. `provideRouter(routes, withPreloading(PreloadAllModules))` fetches all lazy routes in the background once the app has started, so later visits feel instant while the first screen stays small.',
      },
    ],
    concepts: [
      {
        term: '`children`',
        text: 'Routes nested under a parent; their paths continue the parent’s URL. The parent component needs a `<router-outlet>`, or children have nowhere to render (the navigation succeeds, but nothing appears).',
      },
      {
        term: 'Component-less parents',
        text: 'A parent route without a component only groups children (to share a path prefix, guards or providers). Its children then render in the closest outlet above.',
      },
      {
        term: '`loadComponent`',
        text: 'A function returning a promise of a component class, or of a module whose `default` export is one. Use it for a single lazy page.',
      },
      {
        term: '`loadChildren`',
        text: 'A function returning a promise of a `Routes` array (or of a module whose `default` export is one). The loaded routes become the children of this route, so a feature owns its own route file.',
      },
      {
        term: 'Route `providers`',
        text: 'Providers on a route (often the top route of a lazy feature) live in an environment injector for that route and its children. Sibling routes and the root component cannot see them.',
      },
      {
        term: 'Relative links in nested routes',
        text: 'In a component rendered by `settings`, `routerLink="security"` points to `/settings/security`, and `../profile` from a child goes up one level first. Relative links keep a feature independent of where it is mounted.',
      },
    ],
    examples: [
      {
        title: 'Lazy children, loaded once',
        goal: 'See when the loader runs and how the loaded routes join the tree.',
        code: ts(
          `import { Component } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { Router, Routes, provideRouter } from '@angular/router';

@Component({ template: '' }) export class Home {}
@Component({ template: '' }) export class Invoices {}
@Component({ template: '' }) export class Plans {}

// Stands in for the default export of a separate billing.routes.ts file.
const billingRoutes: Routes = [
  { path: 'invoices', component: Invoices },
  { path: 'plans', component: Plans },
];

const routes: Routes = [
  { path: '', component: Home },
  {
    path: 'billing',
    loadChildren: () => {
      console.log('downloading billing');
      return Promise.resolve(billingRoutes);
    },
  },
];

const app = await createApplication({ providers: [provideRouter(routes)] });
const router = app.injector.get(Router);

for (const url of ['/', '/billing/invoices', '/', '/billing/plans']) {
  await router.navigateByUrl(url);
  console.log(router.url);
}
app.destroy();`,
          `/
downloading billing
/billing/invoices
/
/billing/plans`,
        ),
        steps: [
          'Visiting `/` does not touch the billing loader: lazy code is fetched on demand.',
          'The first billing URL calls the loader, and its routes become the children of `billing`, so `/billing/invoices` matches.',
          'The router keeps the loaded routes, so the second visit uses them without calling the loader again.',
          "In an app, the loader would be `() => import('./billing/billing.routes')`; the promise here only stands in for that file.",
        ],
      },
      {
        title: 'A section with a layout and a default page',
        goal: 'Build a settings area with a side menu and nested pages.',
        code: ts(`import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-profile', template: '<h3>Profile</h3>' })
export class Profile {}

@Component({ selector: 'app-security', template: '<h3>Security</h3>' })
export class Security {}

@Component({
  selector: 'app-settings',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: \`
    <aside>
      <a routerLink="profile" routerLinkActive="on">Profile</a>
      <a routerLink="security" routerLinkActive="on">Security</a>
    </aside>
    <router-outlet />
  \`,
})
export class Settings {}

export const routes: Routes = [
  {
    path: 'settings',
    component: Settings,
    children: [
      { path: '', redirectTo: 'profile', pathMatch: 'full' },
      { path: 'profile', component: Profile },
      { path: 'security', component: Security },
    ],
  },
];`),
        steps: [
          '`Settings` renders in the root outlet; its own outlet shows the active child.',
          'The empty child redirects `/settings` to `/settings/profile`, so the section always opens on a page.',
          'The links are relative to the `settings` route, so this feature could be mounted under another path without changes.',
          'Moving between children keeps `Settings` on screen; only the inner outlet changes.',
        ],
      },
      {
        title: 'Preloading only what is flagged',
        goal: 'Preload common features, but not a large admin area most users never open.',
        code: ts(`import { ApplicationConfig, Component, Injectable } from '@angular/core';
import { PreloadingStrategy, Route, Routes, provideRouter, withPreloading } from '@angular/router';
import { Observable, of } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class FlaggedPreloading implements PreloadingStrategy {
  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    return route.data?.['preload'] === true ? load() : of(null);
  }
}

@Component({ selector: 'app-search', template: '<h2>Search</h2>' })
export class Search {}

@Component({ selector: 'app-admin', template: '<h2>Admin</h2>' })
export class Admin {}

const routes: Routes = [
  { path: 'search', loadComponent: () => Promise.resolve(Search), data: { preload: true } },
  { path: 'admin', loadComponent: () => Promise.resolve(Admin) },
];

export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes, withPreloading(FlaggedPreloading))],
};`),
        steps: [
          'The router asks the strategy about every lazy route after the app has started.',
          'Calling `load()` starts the download; returning `of(null)` skips the route.',
          'Built-in choices are `NoPreloading` (the default) and `PreloadAllModules`.',
          '`Promise.resolve(...)` stands in for `import(...)` so the sample fits in one file.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Starting the import too early',
        text: "`loadComponent` and `loadChildren` take a function. Writing `loadComponent: import('./reports/reports')` passes a promise that starts loading immediately, and it does not compile. Wrap it: `() => import(...)`.",
      },
      {
        title: 'A child route that shows nothing',
        text: 'If the parent route has a component, its template needs a `<router-outlet />` (with `RouterOutlet` imported). Without it, the child is activated but has nowhere to appear.',
      },
      {
        title: 'Mixing up `loadComponent` and `loadChildren`',
        text: '`loadComponent` must resolve to one component, `loadChildren` to routes. Pointing `loadComponent` at a routes array is a type error. The reverse mostly fails only at run time, because `loadChildren` also accepts classes (for legacy NgModules), so check which one you wrote when a lazy page does not appear.',
      },
      {
        title: 'Assuming lazy routes preload',
        text: 'Without `withPreloading(...)`, every lazy route waits for its first visit. If users notice a delay on later pages, add a preloading strategy.',
      },
      {
        title: 'Injecting a route-scoped service from outside the route',
        text: 'A service listed in the `reports` route’s `providers` is invisible to the root component and to sibling routes, which fail with `NG0201`. Provide it on a common parent route, or in root if it is truly global.',
      },
    ],
    api: [
      {
        name: 'loadComponent',
        signature: '() => Promise<Type | { default: Type }>',
        summary: 'Loads one routed component on first use.',
      },
      {
        name: 'loadChildren',
        signature: '() => Promise<Routes | { default: Routes }>',
        summary: 'Loads a feature’s routes and mounts them as children.',
      },
      {
        name: 'withPreloading',
        signature: 'provideRouter(routes, withPreloading(PreloadAllModules))',
        summary: 'Fetches lazy routes in the background after start-up.',
      },
      {
        name: 'PreloadingStrategy',
        signature: 'preload(route, load): Observable<unknown>',
        summary: 'Decide per route whether to call `load()`.',
      },
      {
        name: 'children',
        signature: "{ path: 'parent', component: Shell, children: [...] }",
        summary: 'Nested routes rendered in the parent’s outlet.',
      },
    ],
    patterns: [
      {
        title: 'One lazy route file per feature',
        text: 'Each feature exports its routes as the default export of `feature.routes.ts`, with its shell component, child pages, guards and providers. The app routes only list `loadChildren` entries, and features can be moved or removed in one place.',
      },
      {
        title: 'Recovering from stale chunks after a deploy',
        text: 'A tab opened before a deployment still asks for the old chunk names. Keep the previous build’s files available for a while, and when a chunk fails to load (handled with `withNavigationErrorHandler`), reload the page into the new version.',
      },
      {
        title: 'Lazy pages inside an eager layout',
        text: 'Keep the shell (header, navigation) eager so the first paint is fast, and make every page behind it lazy. Combine with `@defer` inside pages for heavy widgets.',
      },
    ],
    docs: [
      doc('Angular: Define routes', 'https://angular.dev/guide/routing/define-routes'),
      doc('Angular API: withPreloading', 'https://angular.dev/api/router/withPreloading'),
      doc('Angular API: PreloadingStrategy', 'https://angular.dev/api/router/PreloadingStrategy'),
    ],
  },

  // ------------------------------------------------------------------ ng-http-client
  {
    skillId: 'ng-http-client',
    version: 1,
    versions: 'Angular 22 and later (fetch backend by default)',
    summary:
      '`HttpClient` sends typed requests to REST APIs and returns observables; knowing when a request is actually sent and how options are built avoids most HTTP bugs.',
    objectives: [
      'Explain what `provideHttpClient` configures in Angular 22 and where it belongs.',
      'Send GET, POST, PUT, PATCH and DELETE requests from a service, with typed responses.',
      'Add query parameters and headers, remembering that both are immutable.',
      'Predict when a request is sent, and how many times.',
      'Read the full response (status, headers) when the body is not enough.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: '`HttpClient` is Angular’s service for HTTP. In Angular 22 it can be injected without any setup and uses the browser’s fetch API underneath. You still call `provideHttpClient(...)` in the application configuration whenever the app needs HTTP features: `withInterceptors([...])` for interceptors, `withXsrfConfiguration(...)` for cookie-based XSRF protection, or `withXhr()` to go back to `XMLHttpRequest` (for upload progress events, for example). `withFetch()` is deprecated, since fetch is already the default.',
      },
      {
        kind: 'paragraph',
        text: 'Like `provideRouter`, `provideHttpClient` returns environment providers: it configures one HTTP pipeline for the application (or for a lazy route), which is why it goes in `ApplicationConfig` and not in a component. Older apps import `HttpClientModule` for the same purpose.',
      },
      {
        kind: 'code',
        caption: 'A service that wraps one REST resource.',
        code: ts(`import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface Task {
  id: number;
  title: string;
  done: boolean;
}

@Injectable({ providedIn: 'root' })
export class TaskApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/tasks';

  list(done?: boolean): Observable<Task[]> {
    return this.http.get<Task[]>(this.base, { params: done === undefined ? {} : { done } });
  }
  create(title: string): Observable<Task> {
    return this.http.post<Task>(this.base, { title, done: false });
  }
  replace(task: Task): Observable<Task> {
    return this.http.put<Task>(\`\${this.base}/\${task.id}\`, task);
  }
  markDone(id: number): Observable<Task> {
    return this.http.patch<Task>(\`\${this.base}/\${id}\`, { done: true });
  }
  remove(id: number): Observable<void> {
    return this.http.delete<void>(\`\${this.base}/\${id}\`);
  }
}`),
      },
      {
        kind: 'paragraph',
        text: 'Each method returns a cold observable: calling `get` only describes the request. It is sent when something subscribes (a `subscribe` call, the `async` pipe, `toSignal`, `firstValueFrom`), and it is sent again for every additional subscriber. A successful request emits one value, the parsed JSON body by default, and completes.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: '`get<Task[]>` only tells TypeScript what to expect. Nothing checks the JSON at run time, so a changed API shows up later as `undefined` fields. Validate or map responses where the contract may change.',
      },
    ],
    concepts: [
      {
        term: 'HTTP verbs',
        text: '`get(url)` reads, `post(url, body)` creates (usually on the collection), `put(url, body)` replaces a resource with the full body, `patch(url, partial)` changes some fields, `delete(url)` removes. `post`, `put` and `patch` require a body argument; `delete` takes none.',
      },
      {
        term: 'Query parameters',
        text: 'Pass `params` as an object (strings, numbers, booleans, or arrays of them) or as `HttpParams`. Values are encoded for you, and an array repeats the key once per element.',
      },
      {
        term: 'Immutable options',
        text: '`HttpParams` and `HttpHeaders` never change in place: `set` and `append` return a new instance. Keep the returned object, or the change is lost. Header names are case-insensitive.',
      },
      {
        term: 'Response types',
        text: "By default the body is parsed as JSON. `responseType: 'text'` (or `'blob'`, `'arraybuffer'`) changes the parsing and the emitted type.",
      },
      {
        term: '`observe`',
        text: "`observe: 'response'` emits the whole `HttpResponse<T>` (status, headers, body). `observe: 'events'` emits every `HttpEvent`, including the sent event and progress.",
      },
    ],
    examples: [
      {
        title: 'When the request is sent',
        goal: 'Watch a GET request with query parameters leave the app only on subscription.',
        code: ts(
          `import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { createApplication } from '@angular/platform-browser';

interface Hotel {
  id: number;
  name: string;
}

// The testing backend stands in for a server, so the sample runs anywhere.
const app = await createApplication({
  providers: [provideHttpClient(), provideHttpClientTesting()],
});
const http = app.injector.get(HttpClient);
const server = app.injector.get(HttpTestingController);

const hotels$ = http.get<Hotel[]>('/api/hotels', { params: { city: 'San Diego', stars: 4 } });
console.log('open requests:', server.match(() => true).length);

hotels$.subscribe((hotels) => console.log('received:', hotels.map((h) => h.name).join(', ')));
const request = server.expectOne((r) => r.url === '/api/hotels');
console.log(request.request.method, request.request.urlWithParams);
request.flush([
  { id: 1, name: 'Bayview' },
  { id: 2, name: 'Old Town Inn' },
]);
app.destroy();`,
          `open requests: 0
GET /api/hotels?city=San%20Diego&stars=4
received: Bayview, Old Town Inn`,
        ),
        steps: [
          'Creating `hotels$` sends nothing: the testing backend has no open request yet.',
          'Subscribing sends the request. The `params` object became an encoded query string; the number became text.',
          'When the response arrives (here, when `flush` answers it), the subscriber gets the parsed, typed array.',
          'A second `subscribe` on `hotels$` would send a second request. Share the result (one subscription, `toSignal`, or `shareReplay(1)`) when several places need it.',
        ],
      },
      {
        title: 'The full response, and an empty one',
        goal: 'Read status and headers on update, and handle a `204 No Content` delete.',
        code: ts(
          `import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { createApplication } from '@angular/platform-browser';

interface Task {
  id: number;
  title: string;
}

const app = await createApplication({
  providers: [provideHttpClient(), provideHttpClientTesting()],
});
const http = app.injector.get(HttpClient);
const server = app.injector.get(HttpTestingController);

http
  .put<Task>('/api/tasks/3', { id: 3, title: 'Write report' }, { observe: 'response' })
  .subscribe((res) => console.log(res.status, res.body?.title, res.headers.get('etag')));
server.expectOne('/api/tasks/3').flush({ id: 3, title: 'Write report' }, { headers: { ETag: 'v2' } });

http.delete('/api/tasks/3').subscribe({
  next: (body) => console.log('deleted, body:', body),
  complete: () => console.log('complete'),
});
server
  .expectOne({ method: 'DELETE', url: '/api/tasks/3' })
  .flush(null, { status: 204, statusText: 'No Content' });
app.destroy();`,
          `200 Write report v2
deleted, body: null
complete`,
        ),
        steps: [
          "With `observe: 'response'`, the value is an `HttpResponse<Task>`: `body` is typed, and `headers.get` ignores case.",
          'A 204 is a success: `next` runs once with a `null` body, then the observable completes.',
          'For most calls the body alone is enough; ask for the response only when you need status or headers (an ETag, a `Location`, pagination headers).',
        ],
      },
      {
        title: 'Building parameters and headers step by step',
        goal: 'See why the result of `set` must be kept.',
        code: ts(
          `import { HttpHeaders, HttpParams } from '@angular/common/http';

const base = new HttpParams().set('sort', 'date');
base.set('page', '2'); // returns a new object, which is thrown away
const withPage = base.set('page', '2').append('tag', 'urgent').append('tag', 'home');

console.log(base.toString());
console.log(withPage.toString());

const headers = new HttpHeaders({ 'Accept-Language': 'en-US' });
console.log(headers.get('accept-language'), headers.has('Authorization'));`,
          `sort=date
sort=date&page=2&tag=urgent&tag=home
en-US false`,
        ),
        steps: [
          'The bare `base.set(...)` line changes nothing: `base` is still just `sort=date`.',
          'Chaining keeps each new instance, and `append` adds a second value for the same key.',
          'Header lookup is case-insensitive. Headers you do not set (such as `Authorization`) are not added for you, unless an interceptor does it.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Never subscribing',
        text: 'A method like `save(task) { this.http.post(...); }` describes a request and drops it, so nothing reaches the server. Return the observable and let the caller subscribe, or subscribe where the action happens.',
      },
      {
        title: 'Subscribing twice by accident',
        text: 'Two `async` pipes on the same HTTP observable, or a `subscribe` plus a `firstValueFrom`, send two requests. For a `POST` that can mean two records. Subscribe once and reuse the value.',
      },
      {
        title: 'Discarding `HttpParams` or `HttpHeaders` changes',
        text: 'Calling `params.set(...)` without using its result leaves the original unchanged. Assign the result, or pass a plain object instead.',
      },
      {
        title: 'Building the request too early',
        text: 'Values read while creating the observable are fixed at that moment. If a request object is created once and subscribed later, it still uses the old page or filter. Create the request inside the method that runs when the value is current, or wrap it in `defer(() => ...)`.',
      },
      {
        title: 'Using PUT for a partial update',
        text: '`PUT` means "replace with this". Sending only the changed field may clear the others on the server. Use `PATCH` for partial changes, or send the complete object with `PUT`.',
      },
    ],
    api: [
      {
        name: 'provideHttpClient',
        signature: 'provideHttpClient(...features): EnvironmentProviders',
        summary:
          'Configures HTTP for the app: `withInterceptors`, `withXsrfConfiguration`, `withXhr`.',
      },
      {
        name: 'HttpClient.get / delete',
        signature: 'get<T>(url, options?) / delete<T>(url, options?)',
        summary: 'Read or remove; emit the parsed body by default.',
      },
      {
        name: 'HttpClient.post / put / patch',
        signature: 'post<T>(url, body, options?)',
        summary: 'Create, replace or partially update; the body is required.',
      },
      {
        name: 'Request options',
        signature: "{ params?, headers?, responseType?, observe?: 'body' | 'response' | 'events' }",
        summary: 'Query string, headers, parsing and what the observable emits.',
      },
      {
        name: 'HttpParams / HttpHeaders',
        signature: 'new HttpParams().set(k, v).append(k, v)',
        summary: 'Immutable builders; every call returns a new instance.',
      },
    ],
    patterns: [
      {
        title: 'One API service per resource',
        text: 'Components never build URLs. A `TaskApi` service owns the base URL, the request shapes and the types, so an API change touches one file and tests replace one service.',
      },
      {
        title: 'Signals at the edge',
        text: 'Services return observables; components turn them into signals with `toSignal`, or use `httpResource` for reactive reads, so templates stay free of subscriptions.',
      },
      {
        title: 'Configuration in a token',
        text: 'Read the API base URL from an `InjectionToken` provided in the app configuration, so the same build works against staging and production.',
      },
    ],
    docs: [
      doc('Angular: Setting up HttpClient', 'https://angular.dev/guide/http/setup'),
      doc('Angular: Making HTTP requests', 'https://angular.dev/guide/http/making-requests'),
      doc('Angular API: HttpClient', 'https://angular.dev/api/common/http/HttpClient'),
    ],
  },

  // ------------------------------------------------------------------ ng-http-states
  {
    skillId: 'ng-http-states',
    version: 1,
    versions: 'Angular 22 and later (`httpResource` stable)',
    summary:
      'Every request is loading, done or failed; showing each state correctly, and recovering from failures that are worth retrying, is what makes data screens feel reliable.',
    objectives: [
      'Track loading and error state so the spinner always stops, whatever the outcome.',
      'Read `HttpErrorResponse` and tell network failures, client errors and server errors apart.',
      'Choose between a fallback value, a rethrown error and silence with `catchError`.',
      'Retry only requests and errors where another attempt can succeed.',
      'Use `httpResource` and its `status`, `value`, `error` and `hasValue` signals.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A data screen has at least three states: waiting, showing data, and showing a problem. With a plain `subscribe`, you keep these in signals yourself. The usual bug is turning the spinner off only in the success callback: when the request fails, the error appears but the spinner keeps spinning. `finalize` runs on success, error and cancellation, so it is the safe place to end the loading state.',
      },
      {
        kind: 'paragraph',
        text: 'When a request fails, the observable errors with an `HttpErrorResponse`. Its `status` says what happened: `0` means no response could be read (offline, DNS failure, a CORS rejection), 4xx means the request was wrong (not found, invalid input, not allowed) and the same request will fail again, 5xx means the server had a problem that may be temporary. The server’s error body is in `error.error`.',
      },
      {
        kind: 'paragraph',
        text: '`httpResource` (from `@angular/common/http`) packages this for reads: give it a function that returns a URL (or `undefined` to wait), and it sends the request, re-sends it when signals in that function change, and exposes the outcome as signals. It must be created in an injection context, such as a component field.',
      },
      {
        kind: 'code',
        caption: 'All three states from one `httpResource`.',
        code: ts(`import { Component, input } from '@angular/core';
import { httpResource } from '@angular/common/http';

interface Forecast {
  city: string;
  high: number;
}

@Component({
  selector: 'app-forecast',
  template: \`
    @if (forecast.hasValue()) {
      <p>{{ forecast.value().city }}: {{ forecast.value().high }} degrees</p>
    } @else if (forecast.error()) {
      <p>Forecast unavailable ({{ forecast.statusCode() ?? 'offline' }})</p>
      <button (click)="forecast.reload()">Try again</button>
    } @else if (forecast.isLoading()) {
      <p>Loading forecast...</p>
    }
  \`,
})
export class ForecastCard {
  readonly city = input<string>();
  readonly forecast = httpResource<Forecast>(() => {
    const city = this.city();
    return city ? \`/api/forecast/\${encodeURIComponent(city)}\` : undefined;
  });
}`),
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'In the error state, `value()` throws instead of returning `undefined`, and a `computed` that reads it rethrows. Check `hasValue()` (or `error()`) first, as the template above does.',
      },
    ],
    concepts: [
      {
        term: '`HttpErrorResponse`',
        text: '`status` and `statusText` from the server (or `0`), `error` with the parsed error body (or the browser’s error event when there was no response), `ok` always `false`, and a readable `message` that includes the URL.',
      },
      {
        term: '`catchError` choices',
        text: 'Return a fallback (`of([])`) and the subscriber sees an ordinary value. Return `throwError(() => err)` to pass on an error, possibly a friendlier one. Return `EMPTY` and the stream just completes, so nobody can show the failure: rarely what you want.',
      },
      {
        term: 'Where `catchError` sits',
        text: 'An error ends the stream it reaches. In a stream of user actions (`clicks.pipe(switchMap(...))`), catch inside the `switchMap` so one failed request does not stop all later ones.',
      },
      {
        term: 'Retrying',
        text: '`retry({ count: 2, delay })` resubscribes, which sends the request again. Retry reads and other idempotent requests on network errors or 502/503/504, ideally with a growing delay. Do not retry 4xx errors, and be careful with `POST`s that may already have succeeded.',
      },
      {
        term: '`httpResource` signals',
        text: "`status()` is `'idle'`, `'loading'`, `'reloading'`, `'resolved'`, `'error'` or `'local'` (after `set`). `isLoading()`, `hasValue()`, `value()`, `error()`, `statusCode()` and `headers()` cover the common checks, and `reload()` repeats the request.",
      },
    ],
    examples: [
      {
        title: 'Loading and error state with `subscribe`',
        goal: 'End the loading state whatever happens, and keep a message for the template.',
        code: ts(`import { Component, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';

interface Order {
  id: number;
  total: number;
}

@Component({
  selector: 'app-order-history',
  template: \`
    @if (loading()) { <p>Loading...</p> }
    @if (problem(); as message) { <p role="alert">{{ message }}</p> }
    @for (order of orders(); track order.id) { <p>#{{ order.id }}: {{ order.total }}</p> }
  \`,
})
export class OrderHistory {
  private readonly http = inject(HttpClient);
  readonly orders = signal<Order[]>([]);
  readonly loading = signal(false);
  readonly problem = signal<string | null>(null);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.problem.set(null);
    this.http
      .get<Order[]>('/api/orders')
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (orders) => this.orders.set(orders),
        error: (err: HttpErrorResponse) =>
          this.problem.set(err.status === 0 ? 'You seem to be offline.' : 'Could not load orders.'),
      });
  }
}`),
        steps: [
          '`load()` resets the message and starts loading before each attempt, so a retry button can call it again.',
          '`finalize` turns loading off after success, after an error, and if the subscription is canceled.',
          'The error callback picks a message from the status: `0` means no response at all, anything else is a server answer.',
        ],
      },
      {
        title: 'What an error looks like',
        goal: 'Compare a server error with a network failure.',
        code: ts(
          `import { HttpClient, HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { createApplication } from '@angular/platform-browser';

// The testing backend stands in for a server.
const app = await createApplication({
  providers: [provideHttpClient(), provideHttpClientTesting()],
});
const http = app.injector.get(HttpClient);
const server = app.injector.get(HttpTestingController);

http.get('/api/rooms/9').subscribe({
  next: () => console.log('next'),
  error: (e: HttpErrorResponse) => console.log(e.status, e.statusText, e.ok, e.error.message),
});
server
  .expectOne('/api/rooms/9')
  .flush({ message: 'Room not found' }, { status: 404, statusText: 'Not Found' });

http.get('/api/rooms').subscribe({
  error: (e: HttpErrorResponse) => console.log(e.status, e.error instanceof ProgressEvent),
});
server.expectOne('/api/rooms').error(new ProgressEvent('error'));
app.destroy();`,
          `404 Not Found false Room not found
0 true`,
        ),
        steps: [
          'A 404 goes to the `error` callback, never to `next`. The JSON body the server sent is in `e.error`.',
          'A network failure has status `0`, and `e.error` is the browser’s event rather than a body.',
          'Show the server’s message when it is meant for users; otherwise map statuses to your own wording.',
        ],
      },
      {
        title: 'Retry server errors, then fall back',
        goal: 'Try a flaky read up to three times, but give up at once on a client error.',
        code: ts(
          `import { HttpClient, HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { createApplication } from '@angular/platform-browser';
import { Observable, catchError, of, retry, throwError } from 'rxjs';

const app = await createApplication({
  providers: [provideHttpClient(), provideHttpClientTesting()],
});
const http = app.injector.get(HttpClient);
const server = app.injector.get(HttpTestingController);

const rates = (url: string): Observable<string> =>
  http.get<string>(url).pipe(
    retry({
      count: 2,
      delay: (error: HttpErrorResponse) => (error.status >= 500 ? of(0) : throwError(() => error)),
    }),
    catchError((error: HttpErrorResponse) => of('cached rates after ' + error.status)),
  );

rates('/api/rates').subscribe((value) => console.log(value));
let attempts = 0;
while (attempts < 5) {
  const open = server.match('/api/rates');
  if (open.length === 0) break;
  attempts++;
  open[0].flush(null, { status: 503, statusText: 'Service Unavailable' });
}
console.log('attempts:', attempts);

rates('/api/rates/xyz').subscribe((value) => console.log(value));
server.expectOne('/api/rates/xyz').flush(null, { status: 404, statusText: 'Not Found' });
server.verify();
app.destroy();`,
          `cached rates after 503
attempts: 3
cached rates after 404`,
        ),
        steps: [
          'The `delay` function decides per error. For a 503 it returns an observable that emits (here immediately; in an app use `timer(...)` with a growing delay), so the request is sent again.',
          'One original attempt plus two retries makes three requests; after the last failure, `catchError` supplies the fallback.',
          'For a 404 the function returns an error, which ends retrying immediately: one request, then the fallback.',
          '`verify()` confirms no extra request is still waiting.',
        ],
      },
      {
        title: '`httpResource` from idle to resolved to error',
        goal: 'Follow the status signals as the URL changes.',
        code: ts(
          `import { runInInjectionContext, signal } from '@angular/core';
import { HttpErrorResponse, httpResource, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { createApplication } from '@angular/platform-browser';

interface Room {
  id: number;
  name: string;
}

const app = await createApplication({
  providers: [provideHttpClient(), provideHttpClientTesting()],
});
const server = app.injector.get(HttpTestingController);
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

const roomId = signal<number | undefined>(undefined);
const room = runInInjectionContext(app.injector, () =>
  httpResource<Room>(() => (roomId() === undefined ? undefined : '/api/rooms/' + roomId())),
);

await settle();
console.log(room.status(), server.match(() => true).length);

roomId.set(4);
await settle();
console.log(room.status(), room.isLoading());
server.expectOne('/api/rooms/4').flush({ id: 4, name: 'Harbor Suite' });
await settle();
console.log(room.status(), room.value()?.name, room.statusCode());

roomId.set(5);
await settle();
server.expectOne('/api/rooms/5').flush(null, { status: 500, statusText: 'Server Error' });
await settle();
console.log(room.status(), room.hasValue(), (room.error() as HttpErrorResponse).status);
app.destroy();`,
          `idle 0
loading true
resolved Harbor Suite 200
error false 500`,
        ),
        steps: [
          'While the URL function returns `undefined`, the resource stays `idle` and sends nothing: a clean way to wait for an id.',
          'Setting the id schedules a request; the resource is `loading` until the response arrives.',
          'After the response, `value()` holds the parsed body and `statusCode()` the HTTP status.',
          'A failed request moves it to `error`: `hasValue()` is false, and `error()` holds the `HttpErrorResponse`.',
          'Requests start and results land asynchronously, which is why the sample waits between steps; in a component, change detection does this for you.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'The spinner that never stops',
        text: 'Setting `loading` to `false` only in `next` leaves it on after an error. Reset it in `finalize`, or in both callbacks.',
      },
      {
        title: 'Swallowing the error',
        text: '`catchError(() => EMPTY)` completes quietly, so the user sees an empty list and no message. Return a meaningful fallback, or record the problem and rethrow.',
      },
      {
        title: 'One failure stops every later request',
        text: 'A `catchError` on the outer stream of a search box or button replaces the whole rest of that stream after the first error. Put `catchError` inside the `switchMap` (or `concatMap`) around the single request.',
      },
      {
        title: 'Retrying what cannot succeed',
        text: 'A 400, 401, 403 or 404 fails the same way every time, so retrying only delays the message. A timed-out payment `POST` may have gone through, so retrying can charge twice. Retry idempotent reads on network errors and 5xx responses only.',
      },
      {
        title: 'A JSON error with status 200',
        text: 'If the server answers an unknown `/api` URL with `index.html`, the JSON parser fails and you get an error even though the status is 200. Check the URL and the server’s fallback rules rather than the Angular code.',
      },
    ],
    api: [
      {
        name: 'HttpErrorResponse',
        signature: 'status, statusText, error, message, ok, url',
        summary: 'What the observable errors with when a request fails.',
      },
      {
        name: 'catchError',
        signature: 'catchError((err, caught) => ObservableInput)',
        summary: 'Replace an error with a fallback, or with another error.',
      },
      {
        name: 'retry',
        signature: 'retry({ count, delay?: number | ((err, n) => ObservableInput) })',
        summary: 'Resubscribe (send again) after errors.',
      },
      {
        name: 'finalize',
        signature: 'finalize(() => void)',
        summary: 'Run cleanup on complete, error or unsubscribe.',
      },
      {
        name: 'httpResource',
        signature: 'httpResource<T>(() => url | request | undefined, options?)',
        summary:
          'A reactive GET with `status`, `value`, `error`, `isLoading`, `hasValue`, `statusCode`, `reload`.',
      },
    ],
    patterns: [
      {
        title: 'Errors close to the user, logging in one place',
        text: 'Components decide what to show for a failure; an interceptor reports every failed request to monitoring and rethrows. Each concern lives in one place.',
      },
      {
        title: 'Keep stale data while reloading',
        text: "`httpResource` keeps the previous value during `'reloading'`, so a list can stay visible with a small refresh indicator instead of flashing an empty state.",
      },
      {
        title: 'Validate with `parse`',
        text: '`httpResource(..., { parse })` runs a function on the raw body, a good place to plug in a schema validator so unexpected data becomes an error state instead of a broken template.',
      },
    ],
    docs: [
      doc(
        'Angular: Reactive data fetching with httpResource',
        'https://angular.dev/guide/http/http-resource',
      ),
      doc('Angular: Making HTTP requests', 'https://angular.dev/guide/http/making-requests'),
      doc(
        'Angular API: HttpErrorResponse',
        'https://angular.dev/api/common/http/HttpErrorResponse',
      ),
    ],
  },

  // ------------------------------------------------------------------ ng-http-interceptors
  {
    skillId: 'ng-http-interceptors',
    version: 1,
    versions: 'Angular 20 and later (functional interceptors)',
    summary:
      'Interceptors are functions that every `HttpClient` request passes through, the place for cross-cutting work such as auth headers, logging, error reporting and caching.',
    objectives: [
      'Write an `HttpInterceptorFn` that changes a request with `clone` and passes it on.',
      'Register interceptors with `provideHttpClient(withInterceptors([...]))` and predict their order.',
      'Handle responses and errors in an interceptor without hiding them from callers.',
      'Pass per-request options to interceptors with `HttpContextToken`.',
      'Recognize class-based interceptors and what they need to keep working.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'An interceptor sits between `HttpClient` and the network. It receives the outgoing request and `next`, a function that hands the request to the rest of the chain, and returns the observable of events that comes back. It can change the request on the way out, watch or transform the response on the way back, handle errors, or answer without calling `next` at all (a cache).',
      },
      {
        kind: 'code',
        caption: 'An auth interceptor, limited to the app’s own API, and its registration.',
        code: ts(`import { ApplicationConfig, Injectable, inject, signal } from '@angular/core';
import { HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';

@Injectable({ providedIn: 'root' })
export class AuthSession {
  readonly accessToken = signal<string | null>(null);
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthSession).accessToken();
  if (!token || !req.url.startsWith('/api/')) {
    return next(req);
  }
  return next(req.clone({ setHeaders: { Authorization: \`Bearer \${token}\` } }));
};

export const appConfig: ApplicationConfig = {
  providers: [provideHttpClient(withInterceptors([authInterceptor]))],
};`),
      },
      {
        kind: 'paragraph',
        text: 'Requests are immutable. `req.clone({...})` returns a copy with changes (`setHeaders`, `setParams`, `headers`, `url`, `body`, `context`), and the interceptor must pass that copy to `next`. Interceptors run in an injection context, so `inject()` works at the top of the function.',
      },
      {
        kind: 'paragraph',
        text: 'Interceptors are a feature of the HTTP client, so they are registered where the client is configured: `provideHttpClient(withInterceptors([...]))` in the application configuration (a lazy route can configure its own). They see every request made through that `HttpClient`, including those from `httpResource` and from libraries, which is why they must be careful about which URLs they touch.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Never attach credentials to every URL. Interceptors also see requests to third-party services, so check the URL (or use a context token) before adding tokens or cookies.',
      },
    ],
    concepts: [
      {
        term: '`HttpInterceptorFn`',
        text: '`(req: HttpRequest<unknown>, next: HttpHandlerFn) => Observable<HttpEvent<unknown>>`. Usually it returns `next(req)` or `next(modified)`, possibly piped through operators.',
      },
      {
        term: 'Order',
        text: 'Interceptors are nested in array order: the first one sees the request first and passes it to the second, and so on to the backend. Responses travel back the other way, so the last interceptor sees the response first.',
      },
      {
        term: 'The event stream',
        text: 'What `next` returns is a stream of `HttpEvent`s: a "sent" event, progress events if requested, then the `HttpResponse`. `HttpClient` hands callers only the body, but an interceptor sees every event, so filter with `event instanceof HttpResponse` when you mean the response.',
      },
      {
        term: 'Errors',
        text: 'An interceptor sees a failure before the caller does. Use `catchError` to report it, refresh a token, or map it to a clearer error, then rethrow with `throwError`. Returning `EMPTY` would hide the failure from every caller.',
      },
      {
        term: '`HttpContextToken`',
        text: 'A typed, per-request option with a default: `new HttpContextToken<boolean>(() => false)`. A caller sets it with `context: new HttpContext().set(TOKEN, true)`, and an interceptor reads it with `req.context.get(TOKEN)`.',
      },
      {
        term: 'Class-based interceptors',
        text: 'Older code implements `HttpInterceptor` and registers the class with the multi-provider token `HTTP_INTERCEPTORS`. `provideHttpClient` only picks those up when you add `withInterceptorsFromDi()`. Converting them to functions is the long-term fix.',
      },
    ],
    examples: [
      {
        title: 'Two interceptors, in and out',
        goal: 'See the order on the way out and on the way back.',
        code: ts(
          `import { Injectable, inject } from '@angular/core';
import {
  HttpClient,
  HttpInterceptorFn,
  HttpResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { createApplication } from '@angular/platform-browser';
import { tap } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class Credentials {
  readonly token = 'abc123';
}

const addAuth: HttpInterceptorFn = (req, next) => {
  const token = inject(Credentials).token;
  console.log('auth: out');
  return next(req.clone({ setHeaders: { Authorization: 'Bearer ' + token } })).pipe(
    tap((event) => {
      if (event instanceof HttpResponse) console.log('auth: back');
    }),
  );
};

const logRequests: HttpInterceptorFn = (req, next) => {
  console.log('log: out, authorized =', req.headers.has('Authorization'));
  return next(req).pipe(
    tap((event) => {
      if (event instanceof HttpResponse) console.log('log: back', event.status);
    }),
  );
};

// The testing backend stands in for the server.
const app = await createApplication({
  providers: [provideHttpClient(withInterceptors([addAuth, logRequests])), provideHttpClientTesting()],
});
const http = app.injector.get(HttpClient);
const server = app.injector.get(HttpTestingController);

http.get('/api/profile').subscribe(() => console.log('caller: got data'));
const request = server.expectOne('/api/profile');
console.log('server sees:', request.request.headers.get('Authorization'));
request.flush({ name: 'Maya' });
app.destroy();`,
          `auth: out
log: out, authorized = true
server sees: Bearer abc123
log: back 200
auth: back
caller: got data`,
        ),
        steps: [
          '`addAuth` is first in the array, so it runs first and passes a clone with the header to `logRequests`.',
          '`logRequests` therefore already sees the header. Swap the array and the logger would see the request without it, though the server would still receive it.',
          'The response comes back through `logRequests` first, then `addAuth`, then reaches the caller: the chain is nested.',
          'Both `tap`s filter for `HttpResponse`; without that, each would also log the "sent" event.',
        ],
      },
      {
        title: 'A per-request switch and error reporting',
        goal: 'Skip auth for one public request, and report failures without hiding them.',
        code: ts(
          `import { Injectable, inject } from '@angular/core';
import {
  HttpClient,
  HttpContext,
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { createApplication } from '@angular/platform-browser';
import { catchError, throwError } from 'rxjs';

export const PUBLIC_REQUEST = new HttpContextToken<boolean>(() => false);

@Injectable({ providedIn: 'root' })
export class ErrorLog {
  record(entry: string): void {
    console.log('reported:', entry);
  }
}

const addAuth: HttpInterceptorFn = (req, next) =>
  req.context.get(PUBLIC_REQUEST) ? next(req) : next(req.clone({ setHeaders: { Authorization: 'Bearer t-1' } }));

const reportErrors: HttpInterceptorFn = (req, next) => {
  const log = inject(ErrorLog);
  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      log.record(req.method + ' ' + req.url + ' -> ' + error.status);
      return throwError(() => error);
    }),
  );
};

const app = await createApplication({
  providers: [provideHttpClient(withInterceptors([addAuth, reportErrors])), provideHttpClientTesting()],
});
const http = app.injector.get(HttpClient);
const server = app.injector.get(HttpTestingController);

http.get('/api/news', { context: new HttpContext().set(PUBLIC_REQUEST, true) }).subscribe();
console.log('news has auth:', server.expectOne('/api/news').request.headers.has('Authorization'));

http.get('/api/account').subscribe({ error: (e: HttpErrorResponse) => console.log('caller sees', e.status) });
const account = server.expectOne('/api/account');
console.log('account has auth:', account.request.headers.has('Authorization'));
account.flush(null, { status: 500, statusText: 'Server Error' });
app.destroy();`,
          `news has auth: false
account has auth: true
reported: GET /api/account -> 500
caller sees 500`,
        ),
        steps: [
          'The token defaults to `false`, so ordinary requests get the header; only the request that set it to `true` skips auth.',
          '`reportErrors` sees the failure first (it is closer to the backend), records it, and rethrows the same error.',
          'The caller still receives the error and can show its own message; logging is not its concern any more.',
          'The same token idea stops an interceptor from intercepting its own token-refresh request, which would otherwise loop through the chain again.',
        ],
      },
      {
        title: 'Answering from a cache',
        goal: 'Serve repeated GETs of reference data without a network call.',
        code: ts(`import { HttpEvent, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { Observable, of, tap } from 'rxjs';

const cache = new Map<string, HttpResponse<unknown>>();

export const referenceCache: HttpInterceptorFn = (req, next): Observable<HttpEvent<unknown>> => {
  if (req.method !== 'GET' || !req.url.startsWith('/api/reference/')) {
    return next(req);
  }
  const key = req.urlWithParams;
  const hit = cache.get(key);
  if (hit) {
    return of(hit.clone());
  }
  return next(req).pipe(
    tap((event) => {
      if (event instanceof HttpResponse) cache.set(key, event);
    }),
  );
};`),
        steps: [
          'Only GETs to one URL prefix are cached; everything else goes straight to `next`.',
          'The key is `urlWithParams`, so `?country=us` and `?country=ca` are cached separately.',
          'On a hit the interceptor returns its own observable and never calls `next`: interceptors after it and the backend see nothing.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Passing on the original request',
        text: '`req.clone(...)` does not change `req`. Cloning with new headers and then calling `next(req)` with the original sends the request without the header. Pass the clone.',
        wrong: ts(`import { HttpInterceptorFn } from '@angular/common/http';

export const localeInterceptor: HttpInterceptorFn = (req, next) => {
  req.clone({ setHeaders: { 'Accept-Language': 'fr-CA' } });
  return next(req);
};`),
        right: ts(`import { HttpInterceptorFn } from '@angular/common/http';

export const localeInterceptor: HttpInterceptorFn = (req, next) =>
  next(req.clone({ setHeaders: { 'Accept-Language': 'fr-CA' } }));`),
      },
      {
        title: 'Trying to mutate the request',
        text: '`req.headers` is read-only, and `HttpHeaders` is immutable, so `req.headers.set(...)` has no effect on the request. Changes always go through `clone`. Header values must be strings: write `String(count)`, not a number.',
      },
      {
        title: 'Registering a function the legacy way',
        text: 'A function is not a provider, and the `HTTP_INTERCEPTORS` token expects objects with an `intercept` method, so neither place makes a functional interceptor run. Functions go in `withInterceptors([...])`; only class-based interceptors use `HTTP_INTERCEPTORS`, together with `withInterceptorsFromDi()`.',
      },
      {
        title: 'Logging every event as a response',
        text: 'A bare `tap` on `next(req)` runs for the sent event too, so logs appear twice and the first event has no status at all. Check `event instanceof HttpResponse`.',
      },
      {
        title: 'Hiding failures',
        text: 'An interceptor that returns `EMPTY` or a fake success on error leaves callers unable to react. Report or transform, then rethrow.',
      },
    ],
    api: [
      {
        name: 'withInterceptors',
        signature: 'provideHttpClient(withInterceptors([a, b]))',
        summary: 'Registers functional interceptors, run in array order.',
      },
      {
        name: 'HttpRequest.clone',
        signature: 'req.clone({ setHeaders?, setParams?, headers?, url?, body?, context? })',
        summary: 'A modified copy of an immutable request.',
      },
      {
        name: 'HttpHandlerFn',
        signature: '(req) => Observable<HttpEvent<unknown>>',
        summary: 'The `next` function: the rest of the chain.',
      },
      {
        name: 'HttpContextToken / HttpContext',
        signature: 'new HttpContextToken<T>(() => default); new HttpContext().set(token, value)',
        summary: 'Per-request values that interceptors read with `req.context.get`.',
      },
      {
        name: 'withInterceptorsFromDi',
        signature: 'provideHttpClient(withInterceptorsFromDi())',
        summary: 'Keeps legacy `HTTP_INTERCEPTORS` classes working.',
      },
    ],
    patterns: [
      {
        title: 'A small, ordered chain',
        text: 'A typical order is: auth (add credentials), retry for safe requests, error reporting, logging. Keep each interceptor focused on one job, and write the order down next to the array.',
      },
      {
        title: 'Token refresh on 401',
        text: 'Catch a 401, call the refresh endpoint (marked with a context token so the interceptor ignores it), then retry the original request with the new token. Share one refresh between parallel requests.',
      },
      {
        title: 'Loading indicators',
        text: 'Count requests in flight in a signal service: increment before `next`, decrement in `finalize`. The header shows a progress bar while the count is above zero.',
      },
    ],
    docs: [
      doc('Angular: Interceptors', 'https://angular.dev/guide/http/interceptors'),
      doc('Angular API: withInterceptors', 'https://angular.dev/api/common/http/withInterceptors'),
      doc('Angular API: HttpContextToken', 'https://angular.dev/api/common/http/HttpContextToken'),
    ],
  },

  // ------------------------------------------------------------------ ng-http-testing
  {
    skillId: 'ng-http-testing',
    version: 1,
    versions: 'Angular 20 and later (`provideHttpClientTesting`)',
    summary:
      'Angular’s testing backend records every request instead of sending it, so a test can check exactly what a service asked for and answer with any response, error or network failure.',
    objectives: [
      'Set up `provideHttpClient()` and `provideHttpClientTesting()` in the right order.',
      'Find requests with `expectOne`, `match` and `expectNone`, and assert on method, URL, body and headers.',
      'Answer requests with `flush` (data or an error status) and `error` (a network failure).',
      'Finish tests with `verify()` to catch unexpected or missing requests.',
      'Test code that uses `httpResource`, which sends and settles asynchronously.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A unit test should not reach a real server. `provideHttpClientTesting()` replaces the backend behind `HttpClient` with one that records each request and waits. The test injects `HttpTestingController`, finds the request it expects, checks it, and answers it. Everything above the backend (your service, interceptors, `HttpClient` itself) runs for real.',
      },
      {
        kind: 'list',
        items: [
          'Provide `provideHttpClient(...)` first and `provideHttpClientTesting()` after it: both configure the backend, and the later provider wins.',
          'Start the request (subscribe, or keep the promise from `firstValueFrom`) before expecting it: an HTTP observable sends nothing until subscribed.',
          'Answer with `flush` before awaiting the result: the testing backend never answers on its own.',
          'End with `verify()`, which fails if any request is still open.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'The samples below are written as plain top-level code so they can run here. In a project the same lines sit inside `it(...)` blocks, with the setup in `beforeEach`, and the test runner does the environment setup at the top for you.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: "Match the exact URL, or `{ method, url }`. A loose predicate such as `url.includes('book')` also matches a misspelled endpoint, and the test passes while production gets 404s.",
      },
    ],
    concepts: [
      {
        term: '`expectOne`',
        text: 'Finds exactly one open request and returns its `TestRequest`; it throws when there are none or several. Accepts a URL string (compared with the full URL including the query string), `{ method, url }`, or a predicate on the request.',
      },
      {
        term: '`match` and `expectNone`',
        text: '`match` returns all matching open requests (possibly none) without failing. `expectNone` asserts that no matching request was made, useful for caches and guards.',
      },
      {
        term: '`TestRequest`',
        text: '`request` is the `HttpRequest` the backend received: `method`, `url`, `urlWithParams`, `params`, `headers`, `body`. `cancelled` tells whether the caller unsubscribed.',
      },
      {
        term: '`flush` and `error`',
        text: "`flush(body, { status, statusText, headers })` answers synchronously; a 4xx or 5xx status becomes an `HttpErrorResponse` with the body in `error`. `error(new ProgressEvent('error'))` simulates a network failure (status `0` unless you pass one).",
      },
      {
        term: '`verify`',
        text: 'Throws if requests are still open. Requests canceled by `switchMap` or `unsubscribe` also count, unless you call `verify({ ignoreCancelled: true })`.',
      },
    ],
    examples: [
      {
        title: 'Testing a service: request, answer, assert',
        goal: 'Check what a booking service sends, and how it handles a success and a conflict.',
        code: ts(
          `import { HttpClient, HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Injectable, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { firstValueFrom } from 'rxjs';

interface Booking {
  id: number;
  guest: string;
}

@Injectable({ providedIn: 'root' })
export class BookingApi {
  private readonly http = inject(HttpClient);
  upcoming(page: number) {
    return this.http.get<Booking[]>('/api/bookings', { params: { page } });
  }
  cancel(id: number) {
    return this.http.post<Booking>(\`/api/bookings/\${id}/cancel\`, { reason: 'guest request' });
  }
}

// Test-runner setup (an Angular CLI project does this for you):
try { TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting()); } catch {}
TestBed.resetTestingModule();

// beforeEach
TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
const api = TestBed.inject(BookingApi);
const httpTesting = TestBed.inject(HttpTestingController);

// it('loads a page of bookings')
const page = firstValueFrom(api.upcoming(2));
const listRequest = httpTesting.expectOne('/api/bookings?page=2');
console.log(listRequest.request.method);
listRequest.flush([{ id: 8, guest: 'Lee' }]);
console.log((await page)[0].guest);

// it('reports a conflict')
const failures: HttpErrorResponse[] = [];
api.cancel(8).subscribe({ error: (e: HttpErrorResponse) => failures.push(e) });
const cancelRequest = httpTesting.expectOne({ method: 'POST', url: '/api/bookings/8/cancel' });
console.log(JSON.stringify(cancelRequest.request.body));
cancelRequest.flush({ message: 'Too late to cancel' }, { status: 409, statusText: 'Conflict' });
console.log(failures[0].status, failures[0].error.message);

// afterEach
httpTesting.verify();
console.log('no open requests');`,
          `GET
Lee
{"reason":"guest request"}
409 Too late to cancel
no open requests`,
        ),
        steps: [
          '`firstValueFrom` subscribes at once, so the request exists; the promise is kept, not awaited yet.',
          'The URL string includes the query: the service must have sent `page=2`.',
          'Only after `flush` is the promise awaited; awaiting first would hang, because nothing answers until the test does.',
          '`{ method, url }` also checks the verb, and `request.body` shows exactly what the service posted.',
          'Flushing a 409 turns the response into an `HttpErrorResponse` with the server body in `error`.',
        ],
      },
      {
        title: 'Several requests, failures and leftovers',
        goal: 'Use `match`, simulate a network error, and see `verify` catch an open request.',
        code: ts(
          `import { HttpClient, HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';

// Test-runner setup (an Angular CLI project does this for you):
try { TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting()); } catch {}
TestBed.resetTestingModule();

TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
const http = TestBed.inject(HttpClient);
const httpTesting = TestBed.inject(HttpTestingController);

http.get('/api/stock').subscribe({
  error: (e: HttpErrorResponse) => console.log('status', e.status),
});
httpTesting.expectOne('/api/stock').error(new ProgressEvent('error'));

http.get('/api/stock', { params: { store: 'north' } }).subscribe();
http.get('/api/stock', { params: { store: 'south' } }).subscribe();
const open = httpTesting.match((r) => r.url === '/api/stock');
console.log(open.map((r) => r.request.params.get('store')).join(' '));

http.get('/api/prices').subscribe();
try {
  httpTesting.verify();
} catch {
  console.log('verify failed: a request is still open');
}
httpTesting.expectOne('/api/prices').flush([]);
open.forEach((r) => r.flush([]));
httpTesting.verify();
console.log('clean');`,
          `status 0
north south
verify failed: a request is still open
clean`,
        ),
        steps: [
          '`error` with a `ProgressEvent` behaves like a dropped connection: status `0`.',
          '`match` with a predicate on `url` (the path without the query) returns both stock requests, in the order they were made.',
          'The prices request is never answered at first, so `verify` throws, which is how a test catches calls nobody expected.',
          'Once every request is answered, `verify` passes.',
        ],
      },
      {
        title: 'Testing `httpResource`',
        goal: 'Let the resource send its request and apply the response before asserting.',
        code: ts(
          `import { ApplicationRef, Injectable } from '@angular/core';
import { httpResource, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';

@Injectable({ providedIn: 'root' })
export class WeatherStore {
  readonly today = httpResource<{ summary: string }>(() => '/api/weather/today');
}

// Test-runner setup (an Angular CLI project does this for you):
try { TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting()); } catch {}
TestBed.resetTestingModule();

TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
const store = TestBed.inject(WeatherStore);
const httpTesting = TestBed.inject(HttpTestingController);

console.log('before tick:', httpTesting.match('/api/weather/today').length);
TestBed.tick();
httpTesting.expectOne('/api/weather/today').flush({ summary: 'Sunny' });
await TestBed.inject(ApplicationRef).whenStable();
console.log(store.today.status(), store.today.value()?.summary);
httpTesting.verify();`,
          `before tick: 0
resolved Sunny`,
        ),
        steps: [
          'Creating the store does not send anything yet: the resource starts its request from an effect.',
          '`TestBed.tick()` runs change detection and effects, so the request appears and `expectOne` finds it.',
          'The resource applies the response asynchronously; awaiting `whenStable()` lets it settle before reading its signals.',
          'With a component, `await fixture.whenStable()` plays the same role.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'The testing provider first',
        text: '`providers: [provideHttpClientTesting(), provideHttpClient()]` puts the real backend back, because the later provider wins. Requests then go to the network and `expectOne` finds none. Put `provideHttpClientTesting()` last.',
      },
      {
        title: 'Awaiting before flushing',
        text: '`await firstValueFrom(service.load())` followed by `expectOne(...).flush(...)` never reaches the flush: the await waits for a response only the test can give. Keep the promise, flush, then await.',
      },
      {
        title: 'Expecting a request nobody subscribed to',
        text: 'A service method that returns an observable sends nothing until something subscribes, so `expectOne` reports "found none". Subscribe (or call `firstValueFrom`) first.',
      },
      {
        title: 'URL strings without the query',
        text: 'A string passed to `expectOne` must equal the URL with parameters, such as `/api/bookings?page=2`. To match on the path alone, use a predicate on `request.url`, and check the params separately.',
      },
      {
        title: 'Using `expectOne` for repeated calls',
        text: '`expectOne` fails when two requests match (two subscriptions, a retry). Use `match` when several are expected, and assert the count, so accidental duplicates are still caught.',
      },
    ],
    api: [
      {
        name: 'provideHttpClientTesting',
        signature: 'providers: [provideHttpClient(), provideHttpClientTesting()]',
        summary: 'Replaces the backend with one that records requests.',
      },
      {
        name: 'HttpTestingController.expectOne',
        signature: 'expectOne(url | { method?, url? } | (req) => boolean): TestRequest',
        summary: 'Exactly one matching open request, or a failure.',
      },
      {
        name: 'HttpTestingController.match / expectNone',
        signature: 'match(criteria): TestRequest[]; expectNone(criteria)',
        summary: 'Zero or more matches; or assert that none exist.',
      },
      {
        name: 'TestRequest.flush / error',
        signature:
          "flush(body, { status?, statusText?, headers? }); error(new ProgressEvent('error'), opts?)",
        summary: 'Answer with a response, an error status, or a network failure.',
      },
      {
        name: 'HttpTestingController.verify',
        signature: 'verify({ ignoreCancelled? })',
        summary: 'Fails while requests are still open.',
      },
    ],
    patterns: [
      {
        title: 'One describe block per API service',
        text: 'Configure the providers in `beforeEach`, call `verify()` in `afterEach`, and give every endpoint a success test and at least one failure test (a 4xx, a 5xx or a network error).',
      },
      {
        title: 'Interceptors under test',
        text: 'Register the real interceptors with `provideHttpClient(withInterceptors([...]))` in the test, make a request through `HttpClient`, and assert on the headers the `TestRequest` received.',
      },
      {
        title: 'Components that load data',
        text: 'Create the component, run change detection so it starts its requests, flush them, then `await fixture.whenStable()` and assert on the rendered DOM: loading, data and error states each get a test.',
      },
    ],
    docs: [
      doc('Angular: Testing HTTP requests', 'https://angular.dev/guide/http/testing'),
      doc(
        'Angular API: HttpTestingController',
        'https://angular.dev/api/common/http/testing/HttpTestingController',
      ),
    ],
  },
];
