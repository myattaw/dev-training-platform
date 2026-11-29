import type { QuestionSource } from '@pracstack/content-model';
import { plain } from '../helpers';
import {
  blankFamily,
  choiceFamilyFor,
  logsFamily,
  multiSelectFamily,
  ngCompilesFamily,
  renderFamily,
  scenarioFamily,
  throwsFamily,
} from './builders';
import { componentFamilies, pick } from './families';

// ---------------------------------------------------------------- ng-services-inject

/** The first Angular questions (ids frozen) stay with the skill that teaches them. */
export const servicesInject: readonly QuestionSource[] = [
  ...pick(componentFamilies, 'ng-host-and-inject'),
  ...choiceFamilyFor(
    'ng-services-inject-provided-in',
    1,
    'Think about who creates the service and how many instances exist.',
    [
      {
        key: 'root',
        question: "What does `@Injectable({ providedIn: 'root' })` on a service class mean?",
        correct:
          'The application injector creates one shared instance the first time something injects it',
        wrong: [
          'Every component that injects it gets its own new instance',
          'The service is created when the application starts, even if nothing uses it',
          'The service can only be injected into the root `App` component',
        ],
        why: "`providedIn: 'root'` registers the service in the application (root) injector. It is created lazily on first injection and then shared; if nothing injects it, the build can drop it (tree shaking).",
      },
      {
        key: 'no-provider',
        question:
          'A class has `@Injectable()` with no `providedIn`, and no `providers` array lists it. A component calls `inject(ReportService)`. What happens?',
        correct: 'Angular throws `NG0201`: no provider was found for `ReportService`',
        wrong: [
          'Angular creates a root instance automatically because of the decorator',
          'The component gets `undefined` and fails later when it calls a method',
          'The compiler reports the missing provider as a template error',
        ],
        why: 'A bare `@Injectable()` only makes the class injectable (it can receive dependencies). Something still has to provide it: `providedIn`, a `providers` array, or an application config.',
      },
    ],
  ),
  ...renderFamily(
    'ng-services-inject-shared-state',
    2,
    'A root service is a single object; every component that injects it sees the same state.',
    [
      {
        key: 'two-components',
        code: `import { Component, Injectable, inject, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Cart {
  readonly count = signal(0);
}

@Component({
  selector: 'app-add-button',
  template: '<button (click)="cart.count.update((n) => n + 1)">Add</button>',
})
export class AddButton {
  readonly cart = inject(Cart);
}

@Component({
  selector: 'app-root',
  imports: [AddButton],
  template: '<app-add-button /><p>Items: {{ cart.count() }}</p>',
})
export class App {
  readonly cart = inject(Cart);
}`,
        actions: [{ click: 'button', times: 3 }],
        correct: 'Add Items: 3',
        wrong: ['Add Items: 0', 'Add Items: 1', 'Add Items:'],
        why: '`AddButton` and `App` receive the same `Cart` instance from the root injector, so the count signal the button updates is the one `App` reads, and the view refreshes.',
      },
      {
        key: 'two-buttons',
        code: `import { Component, Injectable, inject, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Votes {
  readonly total = signal(0);
}

@Component({
  selector: 'app-vote',
  template: '<button (click)="votes.total.set(votes.total() + 1)">{{ votes.total() }}</button>',
})
export class Vote {
  readonly votes = inject(Votes);
}

@Component({
  selector: 'app-root',
  imports: [Vote],
  template: '<app-vote /><app-vote />',
})
export class App {}`,
        actions: [
          { click: 'button', nth: 0 },
          { click: 'button', nth: 1 },
        ],
        correct: '2 2',
        wrong: ['1 1', '1 2', '2 0'],
        why: 'Both `app-vote` components inject the one root `Votes` instance, so each click adds to the same total and both buttons show it.',
      },
    ],
  ),
  ...blankFamily(
    'ng-services-inject-blanks',
    2,
    'A service is marked with a decorator and read with a function.',
    [
      {
        key: 'provided-in',
        prompt: 'Complete the code so one shared instance of the service exists for the whole app.',
        template: `import { Injectable } from '@angular/core';

@Injectable({ providedIn: {{blank:scope}} })
export class Clock {
  now(): number {
    return Date.now();
  }
}`,
        blanks: { scope: ["'root'", '"root"'] },
        why: "`providedIn: 'root'` provides the service in the application injector, so every consumer shares one instance.",
      },
      {
        key: 'inject-fn',
        prompt: 'Complete the field so the component receives the `Clock` service.',
        template: `import { Component, Injectable, inject } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Clock {
  now(): number {
    return Date.now();
  }
}

@Component({ selector: 'app-time', template: '<p>{{ clock.now() }}</p>' })
export class Time {
  readonly clock = {{blank:fn}}(Clock);
}`,
        blanks: { fn: ['inject'] },
        why: '`inject(Clock)` asks the current injector for `Clock`. It works in a field initializer because fields are initialized while Angular constructs the component.',
      },
      {
        key: 'constructor',
        prompt:
          'Complete the constructor so Angular passes the `Clock` service (constructor injection).',
        template: `import { Component, Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Clock {
  now(): number {
    return Date.now();
  }
}

@Component({ selector: 'app-time', template: '<p>{{ clock.now() }}</p>' })
export class Time {
  constructor(readonly clock: {{blank:type}}) {}
}`,
        blanks: { type: ['Clock'] },
        why: 'With constructor injection, the parameter type is the token Angular resolves. It is still supported; `inject()` is the recommended style in new code.',
      },
    ],
  ),
  ...logsFamily(
    'ng-services-inject-lazy-creation',
    3,
    'A root service is created on the first `inject`, not when the app starts.',
    [
      {
        key: 'first-inject',
        component: 'App',
        code: `import { Component, Injectable, inject } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Analytics {
  constructor() {
    console.log('analytics created');
  }
}

@Component({ selector: 'app-si-lazy-a', template: '' })
export class App {
  constructor() {
    console.log('app start');
    inject(Analytics);
    inject(Analytics);
    console.log('app end');
  }
}`,
        correct: 'app start, analytics created, app end',
        wrong: [
          'analytics created, app start, app end',
          'app start, analytics created, analytics created, app end',
          'app start, app end',
        ],
        why: 'The root injector creates `Analytics` the first time it is requested and returns the same instance for the second call, so the constructor runs once, between the two logs.',
      },
      {
        key: 'two-consumers',
        component: 'App',
        code: `import { Component, Injectable, inject } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Session {
  constructor() {
    console.log('session');
  }
}

@Component({ selector: 'app-si-lazy-badge', template: '' })
export class Badge {
  readonly session = inject(Session);
  constructor() {
    console.log('badge');
  }
}

@Component({ selector: 'app-si-lazy-b', imports: [Badge], template: '<app-si-lazy-badge /><app-si-lazy-badge />' })
export class App {}`,
        correct: 'session, badge, badge',
        wrong: [
          'badge, session, badge, session',
          'session, badge, session, badge',
          'badge, badge, session',
        ],
        why: 'Field initializers run before the constructor body, so the first badge creates `Session` before logging. The second badge gets the existing instance.',
      },
      {
        key: 'never-injected',
        component: 'App',
        code: `import { Component, Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Exporter {
  constructor() {
    console.log('exporter');
  }
}

@Component({ selector: 'app-si-lazy-c', template: '' })
export class App {
  constructor() {
    console.log('app');
  }
}`,
        correct: 'app',
        wrong: ['exporter, app', 'app, exporter', 'exporter'],
        why: 'Nothing injects `Exporter`, so it is never created. Importing a class or decorating it does not instantiate it.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-services-inject-context-errors',
    3,
    '`inject()` works only while Angular is creating something.',
    [
      {
        key: 'ng-on-init',
        component: 'App',
        error: 'NG0203',
        code: `import { Component, Injectable, OnInit, inject } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Settings {
  theme = 'dark';
}

@Component({ selector: 'app-root', template: '<p>{{ theme }}</p>' })
export class App implements OnInit {
  theme = '';
  ngOnInit() {
    this.theme = inject(Settings).theme;
  }
}`,
        correct: 'It fails with `NG0203`: `inject()` is called outside an injection context',
        wrong: [
          'It renders `dark`, because `ngOnInit` runs right after construction',
          'It fails with `NG0201`, because `Settings` has no provider in `ngOnInit`',
          'It renders an empty paragraph, because `inject()` returns `undefined` there',
        ],
        why: 'Lifecycle hooks run after construction, outside the injection context. Move the call to a field initializer (`settings = inject(Settings)`) and read it in `ngOnInit`.',
      },
      {
        key: 'click-handler',
        component: 'App',
        actions: [{ click: 'button' }],
        error: 'NG0203',
        code: `import { Component, Injectable, inject } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Toasts {
  show(message: string) {
    console.log(message);
  }
}

@Component({ selector: 'app-root', template: '<button (click)="save()">Save</button>' })
export class App {
  save() {
    inject(Toasts).show('saved');
  }
}`,
        correct: 'The click fails with `NG0203`: `inject()` is called outside an injection context',
        wrong: [
          'The click logs `saved`',
          'Rendering fails with `NG0201` before the button appears',
          'The click does nothing, because `inject()` returns `null` in event handlers',
        ],
        why: 'An event handler runs long after the component was created, so there is no injection context. Inject `Toasts` in a field and call `this.toasts.show(...)` in the handler.',
      },
      {
        key: 'effect-callback',
        component: 'App',
        error: 'NG0203',
        code: `import { Component, Injectable, effect, inject, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Audit {
  log(event: string) {
    console.log(event);
  }
}

@Component({ selector: 'app-root', template: '<p>{{ page() }}</p>' })
export class App {
  readonly page = signal('home');
  constructor() {
    effect(() => inject(Audit).log('viewed ' + this.page()));
  }
}`,
        correct: 'It fails with `NG0203`: the effect function runs later, outside the constructor',
        wrong: [
          'It logs `viewed home`, because the effect was created inside the constructor',
          'It fails with `NG0201`, because effects use a different injector',
          'It logs nothing, because effects never run in zoneless apps',
        ],
        why: 'The injection context lasts only while the constructor runs. The effect function is scheduled and runs afterwards, so inject `Audit` in a field and use that reference inside the effect.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-services-inject-where',
    3,
    'Ask whether Angular is currently constructing something or running a factory.',
    [
      {
        key: 'component',
        question: 'Where in a component can you call `inject()`?',
        options: [
          'A field initializer',
          'The constructor body',
          '`ngOnInit`',
          'A click handler method',
          'A `subscribe` callback',
        ],
        correct: ['A field initializer', 'The constructor body'],
        why: 'Field initializers and the constructor run while Angular creates the instance, which is an injection context. Hooks, handlers and callbacks run later.',
      },
      {
        key: 'functions',
        question:
          'Which of these run in an injection context, so `inject()` works directly inside them?',
        options: [
          'A functional route guard (`CanActivateFn`)',
          'A `useFactory` provider function',
          'The function passed to `runInInjectionContext(injector, fn)`',
          'A plain helper function called from `ngOnInit`',
          'An `async` function after its first `await`',
        ],
        correct: [
          'A functional route guard (`CanActivateFn`)',
          'A `useFactory` provider function',
          'The function passed to `runInInjectionContext(injector, fn)`',
        ],
        why: 'The router, the injector and `runInInjectionContext` call those functions inside an injection context. A helper called from a hook inherits no context, and code after an `await` runs later.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-services-inject-field-order',
    4,
    'Class fields are initialized top to bottom; constructor parameters are not fields yet.',
    [
      {
        key: 'inject-then-use',
        code: `import { Component, Injectable, inject } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Config {
  readonly appName = 'Shop';
}

@Component({ selector: 'app-root', template: '<h1>{{ title }}</h1>' })
export class App {
  private readonly config = inject(Config);
  readonly title = this.config.appName;
}`,
        compiles: true,
        why: '`config` is initialized first, so the next field can read it. This is one reason `inject()` is the recommended style.',
      },
      {
        key: 'use-before-inject',
        code: `import { Component, Injectable, inject } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Config {
  readonly appName = 'Shop';
}

@Component({ selector: 'app-root', template: '<h1>{{ title }}</h1>' })
export class App {
  readonly title = this.config.appName;
  private readonly config = inject(Config);
}`,
        compiles: false,
        why: 'TypeScript reports that `config` is used before its initialization: fields run in order, so `title` would read a field that is not set yet.',
      },
      {
        key: 'parameter-property',
        code: `import { Component, Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Config {
  readonly appName = 'Shop';
}

@Component({ selector: 'app-root', template: '<h1>{{ title }}</h1>' })
export class App {
  readonly title = this.config.appName;
  constructor(private readonly config: Config) {}
}`,
        compiles: false,
        why: 'With standard class fields, field initializers run before parameter properties are assigned, so TypeScript rejects reading `this.config` in a field. Assign `title` in the constructor, or use `inject()`.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-services-inject-design',
    4,
    'Compare what each style requires from the class and its callers.',
    [
      {
        key: 'base-class',
        scenario:
          'Twelve page components extend a `BasePage` class whose constructor takes `Router` and `Title`. Adding a third dependency to `BasePage` means editing every subclass constructor and its `super(...)` call.',
        question: 'What change removes this coupling?',
        correct: 'Have `BasePage` get its dependencies with `inject()` in field initializers',
        wrong: [
          'Provide `BasePage` in `providedIn: root` so subclasses share it',
          'Make the subclasses pass `null` for dependencies they do not need',
          'Mark the extra dependency `@Optional()` in the base constructor',
        ],
        why: 'With `inject()`, the base class resolves its own dependencies, so subclasses call `super()` with no arguments and do not change when the base class gains a dependency.',
      },
      {
        key: 'helper-fn',
        scenario:
          'A team writes `function currentUser() { return inject(Auth).user(); }` and calls it from a component field (`user = currentUser();`) and from a button handler. The field works; the button throws `NG0203`.',
        question: 'What is the best fix?',
        correct:
          'Keep calling the helper only from injection contexts, and in the handler use a value injected earlier',
        wrong: [
          'Wrap the helper body in `try`/`catch` and return `null` on error',
          "Add `providedIn: 'root'` to the component so its methods get a context",
          'Replace `inject()` with `new Auth()` inside the helper',
        ],
        why: 'Helpers that call `inject()` inherit the caller’s context. A field initializer has one; a click handler does not. Creating `new Auth()` would bypass DI and break shared state.',
      },
      {
        key: 'service-decorator',
        scenario:
          "A code review asks why a new service uses `@Service()` instead of `@Injectable({ providedIn: 'root' })`. The project is on Angular 22.",
        question: 'What does `@Service()` with no options do?',
        correct: 'It makes the class automatically provided, like a root-provided `@Injectable`',
        wrong: [
          'It creates a new instance for every component that injects it',
          'It requires listing the class in `bootstrapApplication` providers',
          'It is an alias for `@Component` without a template',
        ],
        why: '`@Service()` is a newer, shorter decorator for automatically provided services; `@Service({ autoProvided: false })` opts out so you provide it yourself. `@Injectable` remains fully supported.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- ng-providers

export const providers: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-providers-recipes',
    1,
    'A provider says which token it answers and how the value is made.',
    [
      {
        key: 'use-value',
        question: 'Which provider supplies a ready-made object, such as a configuration constant?',
        correct: "`{ provide: APP_CONFIG, useValue: { apiUrl: '/api' } }`",
        wrong: [
          "`{ provide: APP_CONFIG, useClass: { apiUrl: '/api' } }`",
          "`{ provide: APP_CONFIG, useExisting: { apiUrl: '/api' } }`",
          "`{ provide: APP_CONFIG, useFactory: { apiUrl: '/api' } }`",
        ],
        why: '`useValue` returns the given value as is. `useClass` needs a class, `useFactory` a function and `useExisting` another token.',
      },
      {
        key: 'use-class',
        question: 'What does `{ provide: Logger, useClass: ConsoleLogger }` do?',
        correct:
          'Requests for `Logger` get an instance of `ConsoleLogger`, created by the injector',
        wrong: [
          'Requests for `ConsoleLogger` get an instance of `Logger`',
          'Requests for `Logger` get the `ConsoleLogger` class itself, not an instance',
          'Both tokens share one instance that already exists elsewhere',
        ],
        why: '`useClass` substitutes the implementation: code keeps injecting `Logger` and receives a new `ConsoleLogger` from that injector. Sharing an existing instance is `useExisting`.',
      },
      {
        key: 'use-factory',
        question: 'When is `useFactory` the right choice?',
        correct:
          'When the value must be computed at run time, for example from other injected values',
        wrong: [
          'When the value is a constant known at build time',
          'When two tokens must point to one instance',
          'When a component needs a new instance of a class with no dependencies',
        ],
        why: 'A factory function runs in an injection context, so it can call `inject()` (or receive `deps`) and decide what to return. Constants use `useValue`; aliases use `useExisting`.',
      },
    ],
  ),
  ...blankFamily(
    'ng-providers-token-blanks',
    2,
    'Values that are not classes need a typed token.',
    [
      {
        key: 'create-token',
        prompt: 'Complete the code to create a typed token for the API base URL and provide it.',
        template: `import { InjectionToken } from '@angular/core';

export const API_URL = new {{blank:cls}}<string>('API_URL');

export const providers = [{ provide: API_URL, {{blank:kind}}: 'https://api.example.com' }];`,
        blanks: { cls: ['InjectionToken'], kind: ['useValue'] },
        why: 'A string has no class to use as a token, so `InjectionToken<string>` names it and carries the type; `useValue` supplies the string.',
      },
      {
        key: 'token-factory',
        prompt: 'Complete the token so it has a default value without any provider.',
        template: `import { InjectionToken } from '@angular/core';

export const PAGE_SIZE = new InjectionToken<number>('PAGE_SIZE', {
  providedIn: 'root',
  {{blank:key}}: () => 20,
});`,
        blanks: { key: ['factory'] },
        why: 'A token with `providedIn` and `factory` provides itself: the factory supplies the default, and any explicit provider overrides it.',
      },
      {
        key: 'optional',
        prompt: 'Complete the call so a missing provider gives `null` instead of an error.',
        template: `import { Component, InjectionToken, inject } from '@angular/core';

export const BANNER = new InjectionToken<string>('BANNER');

@Component({ selector: 'app-banner', template: '<p>{{ text }}</p>' })
export class Banner {
  readonly text = inject(BANNER, { {{blank:opt}}: true }) ?? 'Welcome';
}`,
        blanks: { opt: ['optional'] },
        why: 'With `{ optional: true }`, `inject` returns `null` when nothing provides the token, and its type becomes `string | null`.',
      },
    ],
  ),
  ...renderFamily(
    'ng-providers-identity',
    3,
    'Does the provider create a new instance or point to one that already exists?',
    [
      {
        key: 'use-existing',
        code: `import { Component, Injectable, inject } from '@angular/core';

@Injectable()
export class Logger {
  readonly id = Math.random();
}

@Injectable()
export class AppLogger extends Logger {}

@Component({
  selector: 'app-root',
  template: '<p>{{ a === b }}</p>',
  providers: [AppLogger, { provide: Logger, useExisting: AppLogger }],
})
export class App {
  readonly a = inject(Logger);
  readonly b = inject(AppLogger);
}`,
        correct: 'true',
        wrong: ['false', 'undefined', 'NaN'],
        why: '`useExisting` makes `Logger` an alias: asking for it returns the `AppLogger` instance the same injector already holds.',
      },
      {
        key: 'use-class',
        code: `import { Component, Injectable, inject } from '@angular/core';

@Injectable()
export class Logger {
  readonly id = Math.random();
}

@Injectable()
export class AppLogger extends Logger {}

@Component({
  selector: 'app-root',
  template: '<p>{{ a === b }}</p>',
  providers: [AppLogger, { provide: Logger, useClass: AppLogger }],
})
export class App {
  readonly a = inject(Logger);
  readonly b = inject(AppLogger);
}`,
        correct: 'false',
        wrong: ['true', 'undefined', 'null'],
        why: 'Each provider creates its own instance: `useClass` builds a second `AppLogger` for the `Logger` token, separate from the one provided for `AppLogger`.',
      },
      {
        key: 'last-wins',
        code: `import { Component, InjectionToken, inject } from '@angular/core';

export const THEME = new InjectionToken<string>('THEME');

@Component({
  selector: 'app-root',
  template: '<p>{{ theme }}</p>',
  providers: [
    { provide: THEME, useValue: 'light' },
    { provide: THEME, useValue: 'dark' },
  ],
})
export class App {
  readonly theme = inject(THEME);
}`,
        correct: 'dark',
        wrong: ['light', 'light dark', 'light,dark'],
        why: 'Without `multi: true`, a later provider for the same token in the same injector replaces the earlier one.',
      },
    ],
  ),
  ...renderFamily('ng-providers-factories', 3, 'Follow where the factory gets its inputs.', [
    {
      key: 'deps',
      code: `import { Component, InjectionToken, inject } from '@angular/core';

export const LANG = new InjectionToken<string>('LANG');

export class Greeter {
  constructor(readonly lang: string) {}
  greet(): string {
    return this.lang === 'de' ? 'Hallo' : 'Hello';
  }
}

@Component({
  selector: 'app-root',
  template: '<p>{{ greeter.greet() }}</p>',
  providers: [
    { provide: LANG, useValue: 'de' },
    { provide: Greeter, useFactory: (lang: string) => new Greeter(lang), deps: [LANG] },
  ],
})
export class App {
  readonly greeter = inject(Greeter);
}`,
      correct: 'Hallo',
      wrong: ['Hello', 'de', 'Hallo Hello'],
      why: '`deps: [LANG]` tells the injector what to pass to the factory, so it receives `de` and builds a German greeter.',
    },
    {
      key: 'inject-in-factory',
      code: `import { Component, InjectionToken, inject } from '@angular/core';

export const DEBUG = new InjectionToken<boolean>('DEBUG');
export const LOG_LEVEL = new InjectionToken<string>('LOG_LEVEL');

@Component({
  selector: 'app-root',
  template: '<p>{{ level }}</p>',
  providers: [
    { provide: DEBUG, useValue: false },
    { provide: LOG_LEVEL, useFactory: () => (inject(DEBUG) ? 'verbose' : 'errors') },
  ],
})
export class App {
  readonly level = inject(LOG_LEVEL);
}`,
      correct: 'errors',
      wrong: ['verbose', 'false', 'errors verbose'],
      why: 'A factory runs in an injection context, so it can call `inject(DEBUG)` instead of listing `deps`. `DEBUG` is `false`, so it returns `errors`.',
    },
    {
      key: 'token-default',
      code: `import { Component, InjectionToken, inject } from '@angular/core';

export const CURRENCY = new InjectionToken<string>('CURRENCY', {
  providedIn: 'root',
  factory: () => 'USD',
});

@Component({ selector: 'app-price', template: '<span>{{ currency }}</span>' })
export class Price {
  readonly currency = inject(CURRENCY);
}

@Component({
  selector: 'app-root',
  imports: [Price],
  template: '<app-price />',
  providers: [{ provide: CURRENCY, useValue: 'EUR' }],
})
export class App {}`,
      correct: 'EUR',
      wrong: ['USD', 'USD EUR', 'CURRENCY'],
      why: 'The token’s factory is only a fallback. `App` provides `EUR`, and `Price` is inside `App`, so its lookup finds that provider first.',
    },
  ]),
  ...renderFamily(
    'ng-providers-multi',
    4,
    'With `multi: true`, providers add to a list instead of replacing each other.',
    [
      {
        key: 'collect',
        code: `import { Component, InjectionToken, inject } from '@angular/core';

export const VALIDATORS = new InjectionToken<string[]>('VALIDATORS');

@Component({
  selector: 'app-root',
  template: '<p>{{ rules.join(" ") }}</p>',
  providers: [
    { provide: VALIDATORS, useValue: 'required', multi: true },
    { provide: VALIDATORS, useValue: 'email', multi: true },
  ],
})
export class App {
  readonly rules = inject(VALIDATORS);
}`,
        correct: 'required email',
        wrong: ['email', 'required', 'email required'],
        why: 'Each `multi` provider contributes one entry, and injecting the token returns the array in registration order.',
      },
      {
        key: 'child-replaces',
        code: `import { Component, InjectionToken, inject } from '@angular/core';

export const PLUGINS = new InjectionToken<string[]>('PLUGINS');

@Component({
  selector: 'app-editor',
  template: '<p>{{ plugins.join(" ") }}</p>',
  providers: [{ provide: PLUGINS, useValue: 'spellcheck', multi: true }],
})
export class Editor {
  readonly plugins = inject(PLUGINS);
}

@Component({
  selector: 'app-root',
  imports: [Editor],
  template: '<app-editor />',
  providers: [
    { provide: PLUGINS, useValue: 'bold', multi: true },
    { provide: PLUGINS, useValue: 'italic', multi: true },
  ],
})
export class App {}`,
        correct: 'spellcheck',
        wrong: ['bold italic spellcheck', 'bold italic', 'spellcheck bold italic'],
        why: 'A `multi` list belongs to one injector. `Editor` has its own providers for the token, so its lookup stops there and does not merge the parent’s entries.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-providers-missing',
    3,
    'Every token needs a provider somewhere on the lookup path.',
    [
      {
        key: 'plain-token',
        component: 'App',
        error: 'NG0201',
        code: `import { Component, InjectionToken, inject } from '@angular/core';

export const API_URL = new InjectionToken<string>('API_URL');

@Component({ selector: 'app-root', template: '<p>{{ url }}</p>' })
export class App {
  readonly url = inject(API_URL);
}`,
        correct: 'It fails with `NG0201`: no provider for `InjectionToken API_URL`',
        wrong: [
          'It renders `API_URL`, the token’s description',
          'It renders an empty paragraph, because a missing token is `undefined`',
          'It fails with `NG0203`, because tokens cannot be injected in fields',
        ],
        why: 'A token without a `factory` is only a name. Provide it (for example `{ provide: API_URL, useValue: ... }` in the app config), or inject it with `{ optional: true }`.',
      },
      {
        key: 'alias-target',
        component: 'App',
        error: 'NG0201',
        code: `import { Component, Injectable, inject } from '@angular/core';

@Injectable()
export class Storage {}

@Injectable()
export class LocalStorage extends Storage {}

@Component({
  selector: 'app-root',
  template: '<p>ready</p>',
  providers: [{ provide: Storage, useExisting: LocalStorage }],
})
export class App {
  readonly storage = inject(Storage);
}`,
        correct:
          'It fails with `NG0201`: `useExisting` points to `LocalStorage`, which nothing provides',
        wrong: [
          'It renders `ready`; `useExisting` creates `LocalStorage` when needed',
          'It renders `ready` with a plain `Storage` instance as a fallback',
          'It fails with `NG0203`, because aliases need a factory',
        ],
        why: '`useExisting` only redirects to another token; it never creates anything. Add `LocalStorage` to the providers, or use `useClass: LocalStorage` instead.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-providers-typing',
    4,
    'The token types what `inject` returns; check what the compiler can see.',
    [
      {
        key: 'value-not-checked',
        code: `import { InjectionToken } from '@angular/core';

export const RETRIES = new InjectionToken<number>('RETRIES');

export const providers = [{ provide: RETRIES, useValue: 'three' }];`,
        compiles: true,
        why: 'Provider objects are not checked against the token’s type, so a wrong `useValue` compiles and fails only at run time. Keep token values next to their tokens, or wrap them in a typed `provideX()` function.',
      },
      {
        key: 'inject-typed',
        code: `import { Component, InjectionToken, inject } from '@angular/core';

export const RETRIES = new InjectionToken<number>('RETRIES');

@Component({ selector: 'app-root', template: '' })
export class App {
  readonly label: string = inject(RETRIES);
}`,
        compiles: false,
        why: '`inject(RETRIES)` is typed `number` by the token, so assigning it to a `string` field is a type error.',
      },
      {
        key: 'multi-typed',
        code: `import { Component, InjectionToken, inject } from '@angular/core';

export const FEATURES = new InjectionToken<string[]>('FEATURES');

@Component({ selector: 'app-root', template: '' })
export class App {
  readonly count: number = inject(FEATURES).length;
}`,
        compiles: true,
        why: 'For `multi` providers the token is typed as the array, so `inject(FEATURES)` is `string[]` and `.length` is a number.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-providers-design',
    5,
    'Pick the recipe that matches what must change and what must stay shared.',
    [
      {
        key: 'per-environment',
        scenario:
          'The same build is deployed to staging and production; each loads `/config.json` before start-up. Services need the API base URL without importing an environment file.',
        question: 'What is the most maintainable setup?',
        correct:
          'An `InjectionToken<AppConfig>` provided with `useValue` from the loaded JSON when bootstrapping',
        wrong: [
          'A global `window.config` variable read directly by each service',
          "A `Config` class with `providedIn: 'root'` that hard-codes both URLs",
          '`useExisting` pointing the token at `HttpClient`',
        ],
        why: 'A token decouples consumers from where the value comes from: services call `inject(APP_CONFIG)`, tests provide a fake value, and the bootstrap code decides the real one.',
      },
      {
        key: 'two-interfaces',
        scenario:
          'A `NotificationCenter` service implements both `Notifier` (used by features) and `Inbox` (used by the header). Both must see the same notifications.',
        question: 'How should `Notifier` and `Inbox` be provided?',
        correct: 'Provide `NotificationCenter` once and map both tokens to it with `useExisting`',
        wrong: [
          'Map both tokens to it with `useClass: NotificationCenter`',
          'Map both tokens with `useFactory: () => new NotificationCenter()`',
          'Provide each token with `multi: true`',
        ],
        why: '`useExisting` aliases both tokens to one instance. `useClass` and a `new` factory each create a separate instance, splitting the state.',
      },
      {
        key: 'library-setup',
        scenario:
          'A shared analytics library needs an API key token, an HTTP interceptor and an error handler registered. Teams forget one of the three providers.',
        question: 'What is the usual Angular pattern for this?',
        correct:
          'Export a `provideAnalytics(key)` function that returns all providers via `makeEnvironmentProviders`',
        wrong: [
          'Ask every team to copy the three providers from the README',
          "Give each class `providedIn: 'root'` and remove the token",
          'Register the providers inside the library’s first component',
        ],
        why: 'A `provideX()` function bundles related providers behind a typed API, like `provideRouter` or `provideHttpClient`, so apps add one line to their config.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- ng-injector-scope

const COUNTER = (
  providersLine: string,
) => `import { Component, Injectable, inject, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Counter {
  readonly value = signal(0);
}

@Component({
  selector: 'app-counter',${providersLine}
  template: '<button (click)="counter.value.update((n) => n + 1)">{{ counter.value() }}</button>',
})
export class CounterButton {
  readonly counter = inject(Counter);
}

@Component({
  selector: 'app-root',
  imports: [CounterButton],
  template: '<app-counter /><app-counter />',
})
export class App {}`;

export const injectorScope: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-injector-scope-basics',
    1,
    'Where a provider is listed decides who shares the instance.',
    [
      {
        key: 'component-providers',
        question: 'A component lists `providers: [FilterState]`. Which code gets that instance?',
        correct: 'That component and the components inside its template',
        wrong: [
          'Every component in the application',
          'Only the component itself, not its children',
          'Only components created after it in the same module',
        ],
        why: 'Component providers live in that component’s element injector. Its own code and its descendants find them first; other parts of the app do not.',
      },
      {
        key: 'lookup',
        question: 'When a component calls `inject(Theme)`, where does Angular look first?',
        correct: 'In the component’s own injector, then its parents, then the application injector',
        wrong: [
          'In the application injector, then the component’s parents',
          'Only in the application injector',
          'In the most recently created component',
        ],
        why: 'Resolution walks up from the requesting element through the component tree and then the environment injectors; the closest provider wins.',
      },
    ],
  ),
  ...renderFamily('ng-injector-scope-instances', 2, 'Count how many `Counter` instances exist.', [
    {
      key: 'root',
      code: COUNTER(''),
      actions: [{ click: 'button', nth: 0, times: 2 }],
      correct: '2 2',
      wrong: ['2 0', '1 1', '0 2'],
      why: 'Both buttons inject the single root `Counter`, so clicking the first one changes the value both display.',
    },
    {
      key: 'component',
      code: COUNTER('\n  providers: [Counter],'),
      actions: [{ click: 'button', nth: 0, times: 2 }],
      correct: '2 0',
      wrong: ['2 2', '1 1', '0 2'],
      why: '`providers: [Counter]` on the component gives each `app-counter` its own instance, so only the first one counts the clicks.',
    },
  ]),
  ...renderFamily(
    'ng-injector-scope-nearest',
    3,
    'Walk up from the component that injects until you find a provider.',
    [
      {
        key: 'parent-provides',
        code: `import { Component, InjectionToken, inject } from '@angular/core';

export const THEME = new InjectionToken<string>('THEME', {
  providedIn: 'root',
  factory: () => 'light',
});

@Component({ selector: 'app-swatch', template: '<span>{{ theme }}</span>' })
export class Swatch {
  readonly theme = inject(THEME);
}

@Component({
  selector: 'app-panel',
  imports: [Swatch],
  template: '<app-swatch />',
  providers: [{ provide: THEME, useValue: 'dark' }],
})
export class Panel {}

@Component({
  selector: 'app-root',
  imports: [Panel, Swatch],
  template: '<app-panel /><app-swatch />',
})
export class App {}`,
        correct: 'dark light',
        wrong: ['dark dark', 'light light', 'light dark'],
        why: 'The swatch inside `Panel` finds the panel’s `dark` provider. The second swatch is a child of `App` only, so it falls back to the root default `light`.',
      },
      {
        key: 'self-shadow',
        code: `import { Component, InjectionToken, inject } from '@angular/core';

export const THEME = new InjectionToken<string>('THEME', {
  providedIn: 'root',
  factory: () => 'light',
});

@Component({
  selector: 'app-swatch',
  template: '<span>{{ theme }}</span>',
  providers: [{ provide: THEME, useValue: 'blue' }],
})
export class Swatch {
  readonly theme = inject(THEME);
}

@Component({
  selector: 'app-root',
  imports: [Swatch],
  template: '<app-swatch />',
  providers: [{ provide: THEME, useValue: 'dark' }],
})
export class App {}`,
        correct: 'blue',
        wrong: ['dark', 'light', 'dark blue'],
        why: 'The lookup starts at the requesting component, and `Swatch` provides the token itself, so it never reaches `App` or the root default.',
      },
    ],
  ),
  ...renderFamily(
    'ng-injector-scope-view-providers',
    4,
    'Projected content belongs to the template that wrote it, not the one that displays it.',
    [
      {
        key: 'view-providers',
        code: `import { Component, InjectionToken, inject } from '@angular/core';

export const LABEL = new InjectionToken<string>('LABEL', {
  providedIn: 'root',
  factory: () => 'root',
});

@Component({ selector: 'app-tag', template: '<span>{{ label }}</span>' })
export class Tag {
  readonly label = inject(LABEL);
}

@Component({
  selector: 'app-card',
  imports: [Tag],
  template: '<ng-content /><app-tag />',
  viewProviders: [{ provide: LABEL, useValue: 'card' }],
})
export class Card {}

@Component({
  selector: 'app-root',
  imports: [Card, Tag],
  template: '<app-card><app-tag /></app-card>',
})
export class App {}`,
        correct: 'root card',
        wrong: ['card card', 'root root', 'card root'],
        why: '`viewProviders` are visible only to the card’s own template. The projected `app-tag` was written in `App`’s template, so it does not see them and gets the root value.',
      },
      {
        key: 'providers',
        code: `import { Component, InjectionToken, inject } from '@angular/core';

export const LABEL = new InjectionToken<string>('LABEL', {
  providedIn: 'root',
  factory: () => 'root',
});

@Component({ selector: 'app-tag', template: '<span>{{ label }}</span>' })
export class Tag {
  readonly label = inject(LABEL);
}

@Component({
  selector: 'app-card',
  imports: [Tag],
  template: '<ng-content /><app-tag />',
  providers: [{ provide: LABEL, useValue: 'card' }],
})
export class Card {}

@Component({
  selector: 'app-root',
  imports: [Card, Tag],
  template: '<app-card><app-tag /></app-card>',
})
export class App {}`,
        correct: 'card card',
        wrong: ['root card', 'root root', 'card root'],
        why: '`providers` on the card are visible to its view and to content projected into it, because the projected tag sits inside the card’s host element.',
      },
    ],
  ),
  ...renderFamily(
    'ng-injector-scope-modifiers',
    4,
    '`self` looks only here; `skipSelf` starts at the parent.',
    [
      {
        key: 'skip-self',
        code: `import { Component, InjectionToken, inject } from '@angular/core';

export const LEVEL = new InjectionToken<string>('LEVEL');

@Component({
  selector: 'app-node',
  template: '<span>{{ parent }}</span>',
  providers: [{ provide: LEVEL, useValue: 'child' }],
})
export class Node {
  readonly parent = inject(LEVEL, { skipSelf: true });
}

@Component({
  selector: 'app-root',
  imports: [Node],
  template: '<app-node />',
  providers: [{ provide: LEVEL, useValue: 'parent' }],
})
export class App {}`,
        correct: 'parent',
        wrong: ['child', 'child parent', 'null'],
        why: '`skipSelf: true` ignores the component’s own provider and starts the lookup at its parent, which provides `parent`. This is how a nested component finds the enclosing instance of the same service.',
      },
      {
        key: 'self-optional',
        code: `import { Component, InjectionToken, inject } from '@angular/core';

export const LEVEL = new InjectionToken<string>('LEVEL');

@Component({ selector: 'app-node', template: '<span>{{ own }}</span>' })
export class Node {
  readonly own = inject(LEVEL, { self: true, optional: true }) ?? 'none';
}

@Component({
  selector: 'app-root',
  imports: [Node],
  template: '<app-node />',
  providers: [{ provide: LEVEL, useValue: 'parent' }],
})
export class App {}`,
        correct: 'none',
        wrong: ['parent', 'null', 'LEVEL'],
        why: '`self: true` looks only in the component’s own injector. `Node` provides nothing, so the optional lookup returns `null` and the fallback `none` is shown.',
      },
    ],
  ),
  ...logsFamily(
    'ng-injector-scope-lifetime',
    3,
    'A service provided by a component lives and dies with that component.',
    [
      {
        key: 'destroyed-with-component',
        component: 'App',
        actions: [{ click: 'button' }],
        code: `import { Component, Injectable, OnDestroy, signal } from '@angular/core';

@Injectable()
export class DraftState implements OnDestroy {
  constructor() {
    console.log('draft created');
  }
  ngOnDestroy() {
    console.log('draft destroyed');
  }
}

@Component({ selector: 'app-is-editor', template: 'editor', providers: [DraftState] })
export class Editor {
  constructor(readonly draft: DraftState) {}
}

@Component({
  selector: 'app-is-life-a',
  imports: [Editor],
  template: '<button (click)="open.set(false)">Close</button>@if (open()) { <app-is-editor /> }',
})
export class App {
  readonly open = signal(true);
}`,
        correct: 'draft created, draft destroyed',
        wrong: ['draft created', 'draft destroyed', 'draft created, draft created'],
        why: 'The `DraftState` instance belongs to the editor’s injector. When `@if` removes the editor, that injector is destroyed and the service’s `ngOnDestroy` runs.',
      },
      {
        key: 'recreated',
        component: 'App',
        actions: [{ click: 'button', times: 2 }],
        code: `import { Component, Injectable, inject, signal } from '@angular/core';

@Injectable()
export class WizardState {
  constructor() {
    console.log('wizard state');
  }
}

@Component({ selector: 'app-is-wizard', template: 'wizard', providers: [WizardState] })
export class Wizard {
  readonly state = inject(WizardState);
}

@Component({
  selector: 'app-is-life-b',
  imports: [Wizard],
  template: '<button (click)="open.set(!open())">Toggle</button>@if (open()) { <app-is-wizard /> }',
})
export class App {
  readonly open = signal(true);
}`,
        correct: 'wizard state, wizard state',
        wrong: ['wizard state', 'wizard state, wizard state, wizard state', 'nothing is logged'],
        why: 'The first wizard creates a state; closing destroys it with the component; opening again creates a fresh wizard and a fresh `WizardState`. That reset is the point of component-level providers.',
      },
    ],
  ),
  ...blankFamily(
    'ng-injector-scope-blanks',
    2,
    'One array scopes a service to a component; one option skips the component itself.',
    [
      {
        key: 'component-scope',
        prompt: 'Complete the component so each `app-order-form` gets its own `OrderDraft`.',
        template: `import { Component, Injectable, inject } from '@angular/core';

@Injectable()
export class OrderDraft {
  items: string[] = [];
}

@Component({
  selector: 'app-order-form',
  template: '<p>{{ draft.items.length }}</p>',
  {{blank:key}}: [OrderDraft],
})
export class OrderForm {
  readonly draft = inject(OrderDraft);
}`,
        blanks: { key: ['providers', 'viewProviders'] },
        why: 'Listing the service in the component’s `providers` (or `viewProviders`) creates one instance per component instance, destroyed with it.',
      },
      {
        key: 'skip-self',
        prompt:
          'Complete the call so a nested menu gets its parent menu’s `MenuState`, not its own.',
        template: `import { Component, Injectable, inject } from '@angular/core';

@Injectable()
export class MenuState {
  open = false;
}

@Component({ selector: 'app-menu', template: '<ng-content />', providers: [MenuState] })
export class Menu {
  readonly state = inject(MenuState);
  readonly parent = inject(MenuState, { {{blank:opt}}: true, optional: true });
}`,
        blanks: { opt: ['skipSelf'] },
        why: '`skipSelf` starts the lookup at the parent injector, so a nested `Menu` finds the enclosing menu’s state; `optional` gives `null` for the top-level menu.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-injector-scope-state-bugs',
    3,
    'Decide how long the state should live and who should share it.',
    [
      {
        key: 'rows-share',
        scenario:
          "Each row in a product table has an expand toggle stored in `RowState`, a service with `providedIn: 'root'`. Expanding one row expands all of them.",
        question: 'What is the fix?',
        correct: 'Remove `providedIn` and list `RowState` in the row component’s `providers`',
        wrong: [
          'Add `RowState` to the app config providers as well',
          'Inject `RowState` with `{ optional: true }` in each row',
          'Make the expanded flag a signal inside the root service',
        ],
        why: 'A root service is one instance for the whole app, so every row shares one flag. Providing it on the row component gives each row its own instance.',
      },
      {
        key: 'stale-wizard',
        scenario:
          "A checkout wizard keeps its steps in `CheckoutState` (`providedIn: 'root'`). After finishing an order and starting a new one, the old address is still filled in.",
        question: 'Which change resets the state for every new checkout with the least code?',
        correct: 'Provide `CheckoutState` on the wizard’s top component so it is recreated with it',
        wrong: [
          'Call `location.reload()` after each finished order',
          'Inject `CheckoutState` with `skipSelf` in each step',
          'Provide `CheckoutState` in every step component',
        ],
        why: 'Component-level providers tie the state’s lifetime to the wizard; the steps inside it share one instance. Providing it per step would give each step its own, disconnected state.',
      },
      {
        key: 'route-scope',
        scenario:
          'The admin area is a lazy route with `providers: [AdminApi]`. A developer expects `AdminApi` to be destroyed when the user leaves `/admin`, but its subscriptions keep running.',
        question: 'What explains this?',
        correct:
          'Route providers live in an environment injector that stays alive after navigation unless injector cleanup is enabled',
        wrong: [
          'Route providers are merged into the root injector at start-up',
          'Lazy routes create a new `AdminApi` on every navigation, and old ones leak',
          'Route `providers` are ignored for lazy routes',
        ],
        why: 'A route’s `providers` create an environment injector shared by that route and its children. By default it is kept after leaving; `withAutoCleanupInjectors()` (Angular 22.2) opts in to destroying unused route injectors.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-injector-scope-placement',
    3,
    'Match the provider’s location to who must share the instance and for how long.',
    [
      {
        key: 'app-wide',
        question: 'Which of these should usually be one instance for the whole application?',
        options: [
          'The signed-in user’s session',
          'An HTTP API client for the backend',
          'The expanded/collapsed flag of one tree node',
          'The unsaved values of one open edit dialog',
          'The selection state of one data table among several',
        ],
        correct: ['The signed-in user’s session', 'An HTTP API client for the backend'],
        why: 'App-wide concerns belong in root-provided services. State that belongs to one node, dialog or table should be provided by that component so each instance gets its own copy.',
      },
      {
        key: 'where-listed',
        question:
          'A `ReportFilters` service must be shared by all components under the `/reports` route and its child routes, but not used elsewhere. Which placements achieve sharing across those components?',
        options: [
          'The `providers` array of the `/reports` route',
          'The `providers` of the component that the `/reports` route renders',
          "`@Injectable({ providedIn: 'root' })`",
          'The `providers` of every child component that injects it',
        ],
        correct: [
          'The `providers` array of the `/reports` route',
          'The `providers` of the component that the `/reports` route renders',
        ],
        why: 'Route providers and the route’s top component both scope one instance to that part of the app (the component version is also destroyed on leaving). Root makes it global, and per-child providers split it into separate instances.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-injector-scope-debug',
    5,
    'Read the error source and which injector was searched.',
    [
      {
        key: 'host-error',
        scenario:
          'A `TabPanel` component injects its `Tabs` parent. It works inside `<app-tabs>`, but a developer used it on its own and got:',
        code: plain('NG0201: No provider found for `Tabs`. Source: Environment Injector.'),
        question: 'What is the best way to make the dependency clear and safe?',
        correct:
          'Inject `Tabs` with `{ optional: true }` and show a clear message, or require use inside `app-tabs`',
        wrong: [
          "Add `providedIn: 'root'` to the `Tabs` component class",
          'Provide `Tabs` with `useValue: null` in the app config',
          'Replace `inject(Tabs)` with `new Tabs()`',
        ],
        why: 'A child that needs an ancestor component finds it through the element injector tree; outside `app-tabs` the search reaches the environment injector and fails. A root `Tabs` would be a different, empty instance.',
      },
      {
        key: 'two-instances',
        scenario:
          "A `UserStore` has `providedIn: 'root'`. A feature component also lists `providers: [UserStore]`. After login, the header shows the user but the feature page shows nobody.",
        question: 'What is happening?',
        correct:
          'The feature component and its children use their own `UserStore`, separate from the root one the header uses',
        wrong: [
          '`providedIn` and `providers` together throw an error that was swallowed',
          'The root store is destroyed when the feature component is created',
          'Signals in a service cannot be read from two components',
        ],
        why: 'A component provider shadows the root instance for that subtree. Remove the component-level provider to share the root store.',
      },
    ],
  ),
  ...renderFamily(
    'ng-injector-scope-directive-providers',
    5,
    'Every directive on an element contributes its providers to that element’s injector.',
    [
      {
        key: 'same-element',
        code: `import { Component, Directive, InjectionToken, inject } from '@angular/core';

export const TONE = new InjectionToken<string>('TONE', { providedIn: 'root', factory: () => 'root' });

@Directive({ selector: '[appQuiet]', providers: [{ provide: TONE, useValue: 'quiet' }] })
export class Quiet {}

@Component({ selector: 'app-tone-bell', template: '<span>{{ tone }}</span>' })
export class Bell {
  readonly tone = inject(TONE);
}

@Component({ selector: 'app-tone-a', imports: [Bell, Quiet], template: '<app-tone-bell appQuiet /><app-tone-bell />' })
export class App {}`,
        correct: 'quiet root',
        wrong: ['quiet quiet', 'root root', 'root quiet'],
        why: 'The `appQuiet` directive’s providers join the injector of the element it sits on, so the bell on that element gets `quiet`. The second bell has no such directive and falls back to the root factory.',
      },
      {
        key: 'descendants',
        code: `import { Component, Directive, InjectionToken, inject } from '@angular/core';

export const TONE = new InjectionToken<string>('TONE', { providedIn: 'root', factory: () => 'root' });

@Directive({ selector: '[appLoud]', providers: [{ provide: TONE, useValue: 'loud' }] })
export class Loud {}

@Component({ selector: 'app-tone-horn', template: '<span>{{ tone }}</span>' })
export class Horn {
  readonly tone = inject(TONE);
}

@Component({
  selector: 'app-tone-b',
  imports: [Horn, Loud],
  template: '<section appLoud><app-tone-horn /></section><app-tone-horn />',
})
export class App {}`,
        correct: 'loud root',
        wrong: ['root root', 'loud loud', 'root loud'],
        why: 'A directive on a plain `<section>` still creates providers on that element’s injector, and every component inside the section looks there first. The horn outside the section does not see them. This is how a directive can configure a whole subtree.',
      },
    ],
  ),
];
