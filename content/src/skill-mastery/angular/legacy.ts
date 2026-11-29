import type { QuestionSource } from '@pracstack/content-model';
import {
  blankFamily,
  choiceFamilyFor,
  ngCompilesFamily,
  ngTypes,
  renderFamily,
  scenarioFamily,
  typeFamily,
} from './builders';

/**
 * Legacy Angular: NgModules, structural directives and decorator-based
 * inputs. Still compiled by the Angular 22 compiler: components declared in an
 * NgModule need `standalone: false`, and `*ngIf` / `*ngFor` (deprecated since
 * 20.0, still supported) need `NgIf` / `NgFor` or `CommonModule` imported.
 */

const BADGE = `@Component({ selector: 'app-badge', standalone: false, template: '<span>New</span>' })
export class Badge {}`;

// ---------------------------------------------------------------- ng-ngmodules

export const ngModules: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-ngmodules-metadata',
    1,
    'Each `@NgModule` array has one job: what the module owns, needs, shares or provides.',
    [
      {
        key: 'declarations',
        question:
          'In a module-based app, where do you list a `standalone: false` component that belongs to the module?',
        correct: '`declarations`',
        wrong: ['`imports`', '`providers`', '`bootstrap`'],
        why: '`declarations` lists the components, directives and pipes the module owns. Each non-standalone one is declared in exactly one module.',
      },
      {
        key: 'exports',
        question:
          '`SharedModule` declares `BadgeComponent`. What must it do so components in `OrdersModule` (which imports `SharedModule`) can use `<app-badge>`?',
        correct: 'List `BadgeComponent` in `SharedModule`’s `exports`',
        wrong: [
          'List `BadgeComponent` in `OrdersModule`’s `declarations` too',
          'List `BadgeComponent` in `SharedModule`’s `providers`',
          'Nothing: importing a module shares all of its declarations',
        ],
        why: 'Declarations are private to their module. `exports` makes them available to every module that imports it.',
      },
      {
        key: 'bootstrap',
        question: 'What does the `bootstrap` array of the root `AppModule` contain?',
        correct: 'The root component that is created at startup, such as `AppComponent`',
        wrong: [
          'Every component that appears on the first page',
          'The services that must exist before the app starts',
          'The modules that are loaded lazily later',
        ],
        why: '`bootstrapModule(AppModule)` creates the components listed in `bootstrap` and attaches them to their selectors in `index.html`. Standalone apps use `bootstrapApplication(App, config)` instead.',
      },
    ],
  ),
  ...renderFamily(
    'ng-ngmodules-ngif-render',
    2,
    '`*ngIf` renders its element when the condition is truthy, otherwise the `else` template if there is one.',
    [
      {
        key: 'else',
        code: `import { Component } from '@angular/core';\nimport { NgIf } from '@angular/common';\n\n@Component({\n  selector: 'app-root',\n  imports: [NgIf],\n  template: \`<p *ngIf="items.length > 0; else empty">{{ items.length }} items</p>\n    <ng-template #empty><p>No items</p></ng-template>\`,\n})\nexport class App {\n  items: string[] = [];\n}`,
        correct: 'No items',
        wrong: ['0 items', '0 items No items', ''],
        why: 'The condition is false, so the `<p>` is not created and the `ng-template` referenced by `else empty` is rendered in its place. An `ng-template` alone renders nothing.',
      },
      {
        key: 'as',
        code: `import { Component } from '@angular/core';\nimport { NgIf } from '@angular/common';\n\n@Component({\n  selector: 'app-root',\n  imports: [NgIf],\n  template: '<p *ngIf="user as u">Hi {{ u.name }}</p><p>Done</p>',\n})\nexport class App {\n  user: { name: string } | null = { name: 'Ada' };\n}`,
        correct: 'Hi Ada Done',
        wrong: ['Done', 'Hi Done', 'Hi u.name Done'],
        why: '`as u` stores the condition’s value in a template variable, so `u` is the user object (already known to be non-null inside the block).',
      },
      {
        key: 'toggle',
        code: `import { Component } from '@angular/core';\nimport { NgIf } from '@angular/common';\n\n@Component({\n  selector: 'app-root',\n  imports: [NgIf],\n  template: \`<button (click)="open = !open">Details</button>\n    <p *ngIf="open">Ships in 2 days</p>\`,\n})\nexport class App {\n  open = true;\n}`,
        actions: [{ click: 'button' }],
        correct: 'Details',
        wrong: ['Details Ships in 2 days', 'Ships in 2 days', 'Details false'],
        why: 'The click flips `open` to `false`, and `*ngIf` removes the paragraph from the DOM (it is not just hidden). Template events mark the component for check even with `OnPush`.',
      },
    ],
  ),
  ...renderFamily(
    'ng-ngmodules-ngfor-render',
    2,
    '`*ngFor` exposes `index`, `first`, `last`, `even` and `odd`, all zero-based.',
    [
      {
        key: 'index-last',
        code: `import { Component } from '@angular/core';\nimport { NgFor } from '@angular/common';\n\n@Component({\n  selector: 'app-root',\n  imports: [NgFor],\n  template: \`<span *ngFor="let c of colors; let i = index; let last = last">\n    {{ i + 1 }}.{{ c }}{{ last ? '' : ';' }}</span>\`,\n})\nexport class App {\n  colors = ['red', 'green', 'blue'];\n}`,
        correct: '1.red; 2.green; 3.blue',
        wrong: ['0.red; 1.green; 2.blue', '1.red; 2.green; 3.blue;', '1.red 2.green 3.blue'],
        why: '`index` starts at 0, so `i + 1` numbers from 1; `last` is true only for the final item, which gets no separator.',
      },
      {
        key: 'odd',
        code: `import { Component } from '@angular/core';\nimport { NgFor } from '@angular/common';\n\n@Component({\n  selector: 'app-root',\n  imports: [NgFor],\n  template: \`<li *ngFor="let n of nums; let odd = odd">{{ n }}{{ odd ? '*' : '' }}</li>\`,\n})\nexport class App {\n  nums = [10, 20, 30];\n}`,
        correct: '10 20* 30',
        wrong: ['10* 20 30*', '10 20 30', '10* 20* 30*'],
        why: '`odd` refers to the zero-based index: only index 1 (the value 20) is odd.',
      },
    ],
  ),
  ...typeFamily(
    'ng-ngmodules-io-types',
    2,
    'Decorator inputs are plain fields; outputs are `EventEmitter` instances.',
    [
      {
        key: 'input',
        code: "import { Component, Input } from '@angular/core';\n\n@Component({ selector: 'app-greeting', template: '<p>Hello {{ name }}</p>' })\nexport class Greeting {\n  @Input() name = '';\n}",
        expression: 'Greeting.name',
        checkExpression: 'Greeting.prototype.name',
        correct: 'string',
        wrong: ['InputSignal<string>', "''", 'string | undefined'],
        why: 'A decorator input is an ordinary property with the type of its initializer. Angular assigns it when the parent’s binding changes.',
      },
      {
        key: 'output',
        code: "import { Component, EventEmitter, Output } from '@angular/core';\n\n@Component({ selector: 'app-rating', template: '<button (click)=\"rated.emit(5)\">5</button>' })\nexport class Rating {\n  @Output() rated = new EventEmitter<number>();\n}",
        expression: 'Rating.rated',
        checkExpression: 'Rating.prototype.rated',
        correct: 'EventEmitter<number>',
        wrong: ['OutputEmitterRef<number>', 'Observable<number>', 'number'],
        why: '`@Output()` fields are `EventEmitter`s, which extend RxJS `Subject`. The modern `output()` function returns an `OutputEmitterRef` instead.',
      },
      {
        key: 'required',
        code: "import { Component, Input } from '@angular/core';\n\n@Component({ selector: 'app-order', template: '<p>#{{ id }}</p>' })\nexport class Order {\n  @Input({ required: true }) id!: number;\n}",
        expression: 'Order.id',
        checkExpression: 'Order.prototype.id',
        correct: 'number',
        wrong: ['number | undefined', 'InputSignal<number>', 'Signal<number>'],
        why: 'The `!` tells TypeScript the field is assigned from outside; `required: true` makes the template compiler insist that parents bind it.',
      },
    ],
    ngTypes,
  ),
  ...blankFamily(
    'ng-ngmodules-di',
    2,
    'Legacy code receives dependencies as constructor parameters.',
    [
      {
        key: 'parameter-property',
        prompt:
          'Complete the constructor so `api` becomes a field of the component (a parameter property).',
        template: `import { Component, Injectable } from '@angular/core';\n\n@Injectable({ providedIn: 'root' })\nexport class ProductApi {\n  list() {\n    return ['Desk', 'Lamp'];\n  }\n}\n\n@Component({ selector: 'app-products', template: '<p>{{ names }}</p>' })\nexport class Products {\n  names = '';\n  constructor({{blank:modifier}} api: ProductApi) {\n    this.names = this.api.list().join(', ');\n  }\n}`,
        blanks: {
          modifier: [
            'private',
            'private readonly',
            'readonly',
            'protected',
            'protected readonly',
            'public',
            'public readonly',
          ],
        },
        why: 'An access modifier (or `readonly`) on a constructor parameter declares and assigns a field in one go. Angular reads the parameter’s type to know what to inject.',
      },
      {
        key: 'inject-token',
        prompt: 'Complete the constructor so the `API_URL` token’s value is injected.',
        template: `import { Component, Inject, InjectionToken } from '@angular/core';\n\nexport const API_URL = new InjectionToken<string>('API_URL');\n\n@Component({ selector: 'app-status', providers: [{ provide: API_URL, useValue: '/api' }], template: '<p>{{ url }}</p>' })\nexport class Status {\n  constructor(@{{blank:decorator}}(API_URL) readonly url: string) {}\n}`,
        blanks: { decorator: ['Inject'] },
        why: 'A `string` type says nothing about which value to inject, so the token is named with `@Inject(API_URL)`. The modern equivalent is `readonly url = inject(API_URL);`.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-ngmodules-template-imports',
    3,
    'A standalone component can use legacy directives, but only the ones it imports.',
    [
      {
        key: 'ngclass-missing',
        code: "import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-tab',\n  template: '<button [ngClass]=\"{ active: selected }\">Tab</button>',\n})\nexport class Tab {\n  selected = true;\n}",
        compiles: false,
        why: 'Without `NgClass` (or `CommonModule`) in `imports`, `ngClass` is an unknown property of `<button>`. A plain `[class.active]="selected"` binding needs no import.',
      },
      {
        key: 'common-module',
        code: "import { Component } from '@angular/core';\nimport { CommonModule } from '@angular/common';\n\n@Component({\n  selector: 'app-tabs',\n  imports: [CommonModule],\n  template: '<button *ngFor=\"let t of tabs\" [ngClass]=\"{ active: t === current }\">{{ t }}</button>',\n})\nexport class Tabs {\n  tabs = ['Info', 'Specs'];\n  current = 'Info';\n}",
        compiles: true,
        why: '`CommonModule` exports `NgFor`, `NgIf`, `NgClass`, `NgStyle` and the common pipes, so importing it makes them all available.',
      },
      {
        key: 'ngstyle-typed',
        code: "import { Component } from '@angular/core';\nimport { NgStyle } from '@angular/common';\n\n@Component({\n  selector: 'app-bar',\n  imports: [NgStyle],\n  template: '<div [ngStyle]=\"{ width: percent + \\'%\\' }\">{{ percent }}</div>',\n})\nexport class Bar {\n  percent = 40;\n}",
        compiles: true,
        why: '`NgStyle` takes an object of style names and values. The modern `[style.width.%]="percent"` does the same without a directive.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-ngmodules-declarations',
    3,
    'A module’s declarations see each other and what its imports export; nothing more.',
    [
      {
        key: 'declared',
        code: `import { Component, NgModule } from '@angular/core';\n\n${BADGE}\n\n@Component({ selector: 'app-card', standalone: false, template: '<app-badge /> Desk' })\nexport class Card {}\n\n@NgModule({ declarations: [Badge, Card], exports: [Card] })\nexport class CardModule {}`,
        compiles: true,
        why: 'Both components are declared in the same module, so `Card`’s template can use `<app-badge>`. Components declared in a module need `standalone: false` since Angular 19.',
      },
      {
        key: 'standalone-declared',
        code: "import { Component, NgModule } from '@angular/core';\n\n@Component({ selector: 'app-badge', template: '<span>New</span>' })\nexport class Badge {}\n\n@NgModule({ declarations: [Badge], exports: [Badge] })\nexport class BadgeModule {}",
        compiles: false,
        why: 'Without `standalone: false` the component is standalone, and standalone components cannot be declared. Put it in the module’s `imports` (and `exports` to re-export it) instead.',
      },
      {
        key: 'not-exported',
        code: `import { Component, NgModule } from '@angular/core';\n\n${BADGE}\n\n@NgModule({ declarations: [Badge] })\nexport class BadgeModule {}\n\n@Component({ selector: 'app-card', standalone: false, template: '<app-badge /> Desk' })\nexport class Card {}\n\n@NgModule({ imports: [BadgeModule], declarations: [Card] })\nexport class CardModule {}`,
        compiles: false,
        why: '`BadgeModule` declares `Badge` but does not export it, so `CardModule`’s components cannot see `<app-badge>`: it is an unknown element.',
      },
      {
        key: 'exported',
        code: `import { Component, NgModule } from '@angular/core';\n\n${BADGE}\n\n@NgModule({ declarations: [Badge], exports: [Badge] })\nexport class BadgeModule {}\n\n@Component({ selector: 'app-card', standalone: false, template: '<app-badge /> Desk' })\nexport class Card {}\n\n@NgModule({ imports: [BadgeModule], declarations: [Card] })\nexport class CardModule {}`,
        compiles: true,
        why: 'Exporting `Badge` from `BadgeModule` makes it available to every module that imports `BadgeModule`, including `CardModule`’s declarations.',
      },
    ],
  ),
  ...renderFamily(
    'ng-ngmodules-io-render',
    3,
    'Data goes down through `@Input()`; events come up through an `EventEmitter`.',
    [
      {
        key: 'emitter',
        code: "import { Component, EventEmitter, Input, Output } from '@angular/core';\n\n@Component({ selector: 'app-stepper', template: '<button (click)=\"stepped.emit(by)\">+{{ by }}</button>' })\nexport class Stepper {\n  @Input() by = 1;\n  @Output() stepped = new EventEmitter<number>();\n}\n\n@Component({\n  selector: 'app-root',\n  imports: [Stepper],\n  template: '<app-stepper [by]=\"5\" (stepped)=\"total = total + $event\" /><p>{{ total }}</p>',\n})\nexport class App {\n  total = 0;\n}",
        actions: [{ click: 'button', times: 2 }],
        correct: '+5 10',
        wrong: ['+1 2', '+5 5', '+5 0'],
        why: 'The parent binds `by` to 5; each click emits 5, and the parent’s handler adds `$event` to `total`.',
      },
      {
        key: 'setter',
        code: "import { Component, Input } from '@angular/core';\n\n@Component({ selector: 'app-initials', template: '<span>{{ initials }}</span>' })\nexport class Initials {\n  initials = '';\n  @Input() set name(value: string) {\n    this.initials = value\n      .split(' ')\n      .map((part) => part[0])\n      .join('');\n  }\n}\n\n@Component({\n  selector: 'app-root',\n  imports: [Initials],\n  template: '<app-initials name=\"Grace Brewster Hopper\" />',\n})\nexport class App {}",
        correct: 'GBH',
        wrong: ['Grace Brewster Hopper', 'G', ''],
        why: 'An input setter runs every time the input is set, a common legacy way to derive state. With signal inputs, a `computed` replaces it.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'ng-ngmodules-status',
    3,
    'Deprecated does not mean broken: know what still works and what is recommended now.',
    [
      {
        key: 'ngif-status',
        question: 'What is the status of `*ngIf` and `*ngFor` in Angular 22?',
        correct: 'Deprecated since 20.0 but still supported; `@if` and `@for` are recommended',
        wrong: [
          'Removed in Angular 20; templates using them no longer compile',
          'Fully supported and recommended alongside `@if` and `@for`',
          'Only available inside NgModule-based components',
        ],
        why: 'The directives still work in module-based and standalone components, so legacy code keeps running. New code uses the built-in control flow, which needs no imports and type-narrows better.',
      },
      {
        key: 'ngclass-status',
        question: 'Which statement about `[ngClass]` in Angular 22 is accurate?',
        correct:
          'It is not deprecated, but `[class]` and `[class.name]` bindings are usually preferred',
        wrong: [
          'It is deprecated together with `*ngIf` and `*ngFor`',
          'It is required whenever more than one class is toggled',
          'It works only with `ChangeDetectionStrategy.Eager`',
        ],
        why: '`NgClass` and `NgStyle` remain supported. Native `[class.active]`, `[class]="{…}"` and `[style.x]` bindings do the same without a directive, and a schematic (`ngclass-to-class`) converts them.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-ngmodules-mixing',
    4,
    'NgModules can import standalone components; standalone components import NgModules, never declarations.',
    [
      {
        key: 'module-imports-standalone',
        code: "import { Component, NgModule } from '@angular/core';\n\n@Component({ selector: 'app-chip', template: '<span>Sale</span>' })\nexport class Chip {}\n\n@Component({ selector: 'app-card', standalone: false, template: '<app-chip /> Desk' })\nexport class Card {}\n\n@NgModule({ imports: [Chip], declarations: [Card], exports: [Card] })\nexport class CardModule {}",
        compiles: true,
        why: 'A standalone component is imported like a module. That is how new standalone components are used inside an app that is still module-based.',
      },
      {
        key: 'standalone-imports-declared',
        code: `import { Component } from '@angular/core';\n\n${BADGE}\n\n@Component({ selector: 'app-card', imports: [Badge], template: '<app-badge /> Desk' })\nexport class Card {}`,
        compiles: false,
        why: 'A `standalone: false` component cannot be imported directly. Import the NgModule that declares and exports it.',
      },
      {
        key: 'standalone-imports-module',
        code: `import { Component, NgModule } from '@angular/core';\n\n${BADGE}\n\n@NgModule({ declarations: [Badge], exports: [Badge] })\nexport class BadgeModule {}\n\n@Component({ selector: 'app-card', imports: [BadgeModule], template: '<app-badge /> Desk' })\nexport class Card {}`,
        compiles: true,
        why: 'Importing `BadgeModule` gives the standalone component everything the module exports, so a new standalone feature can still use legacy shared components.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-ngmodules-provider-scope',
    5,
    'A lazy-loaded NgModule gets its own child injector.',
    [
      {
        key: 'lazy-module-provider',
        scenario:
          'A `CartService` (plain `@Injectable()`) is listed in the `providers` of `SharedModule`. Both the eager `AppModule` and the lazy-loaded `ShopModule` import `SharedModule`. Items added on a shop page are missing in the header’s cart badge.',
        question: 'What is going on?',
        correct:
          'The lazy module’s injector created a second `CartService`, so the shop and the header use different instances',
        wrong: [
          'Lazy modules cannot inject services from shared modules',
          'The header is `OnPush`, so it never sees the new items',
          '`SharedModule` must also be listed in `ShopModule`’s `exports`',
        ],
        why: "Providers of a module imported by a lazy module are registered again in that lazy module’s child injector. Use `@Injectable({ providedIn: 'root' })` for app-wide singletons, or the `forRoot()` pattern.",
      },
      {
        key: 'for-root',
        scenario:
          'A feature module `ShopModule` (lazy-loaded) imports `RouterModule.forRoot(shopRoutes)` instead of `forChild`. Navigation starts to behave strangely.',
        question: 'Why is `forChild` required here?',
        correct:
          '`forRoot` also provides the `Router` itself; calling it in a lazy module creates a second router',
        wrong: [
          "`forRoot` only accepts the root path `''`",
          '`forChild` is faster because it skips route validation',
          '`forRoot` makes the routes load eagerly',
        ],
        why: '`forRoot()` returns the routes plus the router’s providers, meant for the root module only; `forChild()` registers routes without providers. Standalone apps avoid the issue: `provideRouter` at startup, plain route arrays for features.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-ngmodules-for-root-standalone',
    5,
    'A `forRoot()` call returns providers for the application, not something a component can import.',
    [
      {
        key: 'component-imports',
        code: `import { Component, InjectionToken, inject, ModuleWithProviders, NgModule } from '@angular/core';

export const GREETING = new InjectionToken<string>('GREETING');

@NgModule({})
export class GreetingModule {
  static forRoot(text: string): ModuleWithProviders<GreetingModule> {
    return { ngModule: GreetingModule, providers: [{ provide: GREETING, useValue: text }] };
  }
}

@Component({ selector: 'app-hello', imports: [GreetingModule.forRoot('Hi')], template: '{{ text }}' })
export class Hello {
  readonly text = inject(GREETING);
}`,
        compiles: false,
        why: 'Standalone component `imports` accept components, directives, pipes and NgModules, but not a `ModuleWithProviders`: the compiler rejects `forRoot()` there. Its providers belong in the application configuration.',
      },
      {
        key: 'import-providers-from',
        code: `import { Component, importProvidersFrom, InjectionToken, inject, ModuleWithProviders, NgModule } from '@angular/core';

export const GREETING = new InjectionToken<string>('GREETING');

@NgModule({})
export class GreetingModule {
  static forRoot(text: string): ModuleWithProviders<GreetingModule> {
    return { ngModule: GreetingModule, providers: [{ provide: GREETING, useValue: text }] };
  }
}

export const providers = [importProvidersFrom(GreetingModule.forRoot('Hi'))];

@Component({ selector: 'app-hello', template: '{{ text }}' })
export class Hello {
  readonly text = inject(GREETING);
}`,
        compiles: true,
        why: '`importProvidersFrom` extracts the providers of a module (including a `forRoot()` result) so they can be passed to `bootstrapApplication` or a route’s `providers`. That is how standalone apps keep using legacy configurable modules.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- ng-migration

export const migration: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-migration-schematics',
    1,
    'Angular’s migrations are schematics in `@angular/core`, run with `ng generate`.',
    [
      {
        key: 'standalone',
        question: 'Which command starts the migration to standalone components?',
        correct: '`ng generate @angular/core:standalone`',
        wrong: [
          '`ng update @angular/core --standalone`',
          '`ng generate component --standalone`',
          '`ng add @angular/standalone`',
        ],
        why: '`@angular/core:standalone` (full name `standalone-migration`) converts declarations, removes unneeded modules and switches the bootstrap, in separate runs.',
      },
      {
        key: 'control-flow',
        question:
          'Which command converts `*ngIf`, `*ngFor` and `*ngSwitch` to `@if`, `@for` and `@switch`?',
        correct: '`ng generate @angular/core:control-flow`',
        wrong: [
          '`ng generate @angular/core:standalone`',
          '`ng update @angular/common --control-flow`',
          '`ng generate @angular/core:signals`',
        ],
        why: 'The control flow migration rewrites templates (inline and external) and can reformat them. Review the `track` expressions it creates from `trackBy` functions.',
      },
      {
        key: 'inject',
        question: 'Which command converts constructor parameters to `inject()` calls?',
        correct: '`ng generate @angular/core:inject`',
        wrong: [
          '`ng generate @angular/core:signal-input-migration`',
          '`ng update @angular/core --inject`',
          '`ng generate @angular/core:service`',
        ],
        why: '`@angular/core:inject` (full name `inject-migration`) moves constructor injection to `inject()` fields. Signal inputs have their own `signal-input-migration`.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'ng-migration-standalone-steps',
    3,
    'The standalone migration runs in three modes, one after another.',
    [
      {
        key: 'order',
        question: 'In which order are the standalone migration’s modes meant to run?',
        correct:
          'Convert declarations to standalone, then prune unnecessary NgModules, then switch to standalone bootstrap',
        wrong: [
          'Switch the bootstrap first, then convert declarations, then prune NgModules',
          'Prune NgModules first, then convert declarations, then switch the bootstrap',
          'All three at once; the modes are only for reporting',
        ],
        why: '`convert-to-standalone` makes components import what they use, `prune-ng-modules` deletes modules that became empty, and `standalone-bootstrap` replaces `bootstrapModule` with `bootstrapApplication`. Build and test after each run.',
      },
      {
        key: 'after',
        question: 'After running `convert-to-standalone`, what should you expect in the code?',
        correct:
          'Each converted component lists in `imports` what its template uses; the NgModules still exist for now',
        wrong: [
          'All NgModules are deleted and the app is bootstrapped with `bootstrapApplication`',
          'Templates are rewritten to `@if` and `@for`',
          'Constructor injection is replaced by `inject()`',
        ],
        why: 'The first mode only changes declarations. Module removal and the new bootstrap are separate runs, and control flow and `inject()` have their own migrations.',
      },
    ],
  ),
  ...blankFamily(
    'ng-migration-control-flow',
    2,
    'Each structural directive has a built-in block that replaces it.',
    [
      {
        key: 'track-by',
        prompt:
          'The old template was `<li *ngFor="let item of items; trackBy: trackById">` with `trackById = (_: number, item: Item) => item.id`. Complete the migrated loop.',
        template:
          "import { Component } from '@angular/core';\n\ninterface Item {\n  id: number;\n  name: string;\n}\n\n@Component({\n  selector: 'app-list',\n  template: '@for (item of items; track {{blank:track}}) { <li>{{ item.name }}</li> }',\n})\nexport class List {\n  items: Item[] = [{ id: 1, name: 'Desk' }];\n}",
        blanks: { track: ['item.id'] },
        why: 'The `trackBy` function returned `item.id`, so the `track` expression is `item.id`, and the separate function can go. `track` is required in `@for`.',
      },
      {
        key: 'else',
        prompt:
          'The old template was `<p *ngIf="user; else guest">Hi {{ user.name }}</p><ng-template #guest><p>Sign in</p></ng-template>`. Complete the migration.',
        template:
          "import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-hello',\n  template: '@if (user) { <p>Hi {{ user.name }}</p> } {{blank:keyword}} { <p>Sign in</p> }',\n})\nexport class Hello {\n  user: { name: string } | null = null;\n}",
        blanks: { keyword: ['@else'] },
        why: 'The `else` template becomes an `@else` block right after the `@if` block, and the `ng-template` with its reference disappears.',
      },
      {
        key: 'switch',
        prompt:
          'The old template used `[ngSwitch]="status"` with `*ngSwitchCase="\'open\'"` and `*ngSwitchDefault`. Complete the migration.',
        template:
          "import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-status',\n  template: \"@switch (status) { {{blank:keyword}} ('open') { <p>Open</p> } @default { <p>Closed</p> } }\",\n})\nexport class Status {\n  status = 'open';\n}",
        blanks: { keyword: ['@case'] },
        why: '`*ngSwitchCase` becomes `@case (value)` and `*ngSwitchDefault` becomes `@default`, inside a `@switch (expression)` block.',
      },
    ],
  ),
  ...renderFamily(
    'ng-migration-control-flow-render',
    2,
    'The migrated blocks render the same DOM as the directives did.',
    [
      {
        key: 'for-empty',
        code: "import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: `@for (n of names; track n; let i = $index) {\n      <span>{{ i }}:{{ n }}</span>\n    } @empty {\n      <span>none</span>\n    }`,\n})\nexport class App {\n  names = ['Ada', 'Lin'];\n}",
        correct: '0:Ada 1:Lin',
        wrong: ['1:Ada 2:Lin', '0:Ada 1:Lin none', 'Ada Lin'],
        why: '`$index` is zero-based like `*ngFor`’s `index`, and `@empty` renders only when the list is empty, a case `*ngFor` needed a separate `*ngIf` for.',
      },
      {
        key: 'if-alias',
        code: "import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '@if (order; as o) { <p>#{{ o.id }}</p> } @else { <p>No order</p> }',\n})\nexport class App {\n  order: { id: number } | null = { id: 42 };\n}",
        correct: '#42',
        wrong: ['No order', '#42 No order', '#'],
        why: '`*ngIf="order as o"` becomes `@if (order; as o)`; the alias holds the narrowed, non-null value.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-migration-standalone-imports',
    3,
    'After the conversion, a standalone template can use only what its component imports.',
    [
      {
        key: 'pipe-missing',
        code: "import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-price',\n  template: '<p>{{ amount | currency }}</p>',\n})\nexport class Price {\n  amount = 9.5;\n}",
        compiles: false,
        why: 'In the NgModule, `CommonModule` provided the pipe. The standalone component must import `CurrencyPipe` itself; the migration adds such imports, hand-converted code often forgets them.',
      },
      {
        key: 'pipe-imported',
        code: "import { Component } from '@angular/core';\nimport { CurrencyPipe } from '@angular/common';\n\n@Component({\n  selector: 'app-price',\n  imports: [CurrencyPipe],\n  template: '<p>{{ amount | currency }}</p>',\n})\nexport class Price {\n  amount = 9.5;\n}",
        compiles: true,
        why: 'Importing the individual pipe is enough, and keeps unused parts of `CommonModule` out of the component (the `common-to-standalone` migration does this replacement).',
      },
      {
        key: 'control-flow-no-import',
        code: "import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-notes',\n  template: '@for (n of notes; track $index) { <p>{{ n }}</p> } @empty { <p>No notes</p> }',\n})\nexport class Notes {\n  notes: string[] = [];\n}",
        compiles: true,
        why: 'Built-in control flow is part of the template syntax and needs no imports, one reason to migrate it before or with the standalone conversion.',
      },
    ],
  ),
  ...typeFamily(
    'ng-migration-signal-types',
    3,
    'Signal inputs and `output()` have their own types.',
    [
      {
        key: 'optional-input',
        code: "import { Component, input } from '@angular/core';\n\n@Component({ selector: 'app-hint', template: '<p>{{ text() }}</p>' })\nexport class Hint {\n  readonly text = input<string>();\n}",
        expression: 'Hint.text',
        checkExpression: 'Hint.prototype.text',
        correct: 'InputSignal<string | undefined>',
        wrong: ['InputSignal<string>', 'string | undefined', 'Signal<string>'],
        why: 'Without an initial value the input may be unset, so `undefined` is part of its type. `@Input() text?: string` migrates to this.',
      },
      {
        key: 'required-input',
        code: "import { Component, input } from '@angular/core';\n\n@Component({ selector: 'app-order', template: '<p>#{{ id() }}</p>' })\nexport class Order {\n  readonly id = input.required<number>();\n}",
        expression: 'Order.id',
        checkExpression: 'Order.prototype.id',
        correct: 'InputSignal<number>',
        wrong: ['InputSignal<number | undefined>', 'number', 'WritableSignal<number>'],
        why: '`@Input({ required: true }) id!: number` becomes `input.required<number>()`: no `undefined`, and no `!` needed.',
      },
      {
        key: 'output',
        code: "import { Component, output } from '@angular/core';\n\n@Component({ selector: 'app-rating', template: '<button (click)=\"rated.emit(5)\">5</button>' })\nexport class Rating {\n  readonly rated = output<number>();\n}",
        expression: 'Rating.rated',
        checkExpression: 'Rating.prototype.rated',
        correct: 'OutputEmitterRef<number>',
        wrong: ['EventEmitter<number>', 'Observable<number>', 'OutputEmitterRef<void>'],
        why: 'The output migration turns `@Output() rated = new EventEmitter<number>()` into `output<number>()`, which is not an RxJS `Subject`: code that piped it needs `outputToObservable`.',
      },
    ],
    ngTypes,
  ),
  ...ngCompilesFamily(
    'ng-migration-signal-input-usage',
    3,
    'A signal input is read by calling it, and it cannot be assigned.',
    [
      {
        key: 'template-call',
        code: "import { Component, input } from '@angular/core';\n\n@Component({ selector: 'app-greeting', template: '<p>{{ name().toUpperCase() }}</p>' })\nexport class Greeting {\n  readonly name = input('');\n}",
        compiles: true,
        why: 'After the migration, every read is a call: `name()`. The migration rewrites references it can see in the template and the class.',
      },
      {
        key: 'template-no-call',
        code: "import { Component, input } from '@angular/core';\n\n@Component({ selector: 'app-greeting', template: '<p>{{ name.toUpperCase() }}</p>' })\nexport class Greeting {\n  readonly name = input('');\n}",
        compiles: false,
        why: '`name` is now an `InputSignal`, which has no `toUpperCase`. Templates that were not updated (for example, code outside the analyzed folder) fail like this.',
      },
      {
        key: 'assigned',
        code: "import { Component, OnChanges, input } from '@angular/core';\n\n@Component({ selector: 'app-greeting', template: '<p>{{ name() }}</p>' })\nexport class Greeting implements OnChanges {\n  name = input('');\n  ngOnChanges() {\n    this.name = this.name().trim();\n  }\n}",
        compiles: false,
        why: 'Inputs that the component writes to cannot become signal inputs; the migration skips them (or adds a TODO). Derive a value with `computed(() => this.name().trim())` instead.',
      },
    ],
  ),
  ...blankFamily(
    'ng-migration-inject',
    2,
    '`inject()` runs in a field initializer, in the injection context.',
    [
      {
        key: 'service',
        prompt:
          'The old code was `constructor(private readonly api: ProductApi) {}`. Complete the migrated field.',
        template:
          "import { Component, Injectable, inject } from '@angular/core';\n\n@Injectable({ providedIn: 'root' })\nexport class ProductApi {\n  list() {\n    return ['Desk'];\n  }\n}\n\n@Component({ selector: 'app-products', template: '<p>{{ api.list() }}</p>' })\nexport class Products {\n  protected readonly api = {{blank:fn}}(ProductApi);\n}",
        blanks: { fn: ['inject'] },
        why: '`inject(ProductApi)` in a field initializer replaces the constructor parameter; the type is inferred from the token.',
      },
      {
        key: 'optional',
        prompt:
          'The old code was `constructor(@Optional() private logger: Logger | null) {}`. Complete the migrated field so a missing provider gives `null`.',
        template:
          "import { Component, Injectable, inject } from '@angular/core';\n\n@Injectable()\nexport class Logger {\n  log(message: string) {\n    console.log(message);\n  }\n}\n\n@Component({ selector: 'app-save', template: '<button (click)=\"save()\">Save</button>' })\nexport class Save {\n  private readonly logger = inject(Logger, { {{blank:option}}: true });\n  save() {\n    this.logger?.log('saved');\n  }\n}",
        blanks: { option: ['optional'] },
        why: 'Decorators like `@Optional()`, `@Self()` and `@SkipSelf()` become options of `inject()`. With `optional: true` the type is `Logger | null`.',
      },
    ],
  ),
  ...ngCompilesFamily('ng-migration-inject-order', 4, 'Field initializers run top to bottom.', [
    {
      key: 'used-before',
      code: "import { Component, Injectable, inject } from '@angular/core';\n\n@Injectable({ providedIn: 'root' })\nexport class Settings {\n  readonly currency = 'EUR';\n}\n\n@Component({ selector: 'app-price', template: '<p>{{ currency }}</p>' })\nexport class Price {\n  readonly currency = this.settings.currency;\n  private readonly settings = inject(Settings);\n}",
      compiles: false,
      why: '`settings` is used before it is initialized. With constructor parameters the order did not matter; after moving to `inject()` fields, declare them first (the migration takes care of this, hand edits often do not).',
    },
    {
      key: 'declared-first',
      code: "import { Component, Injectable, inject } from '@angular/core';\n\n@Injectable({ providedIn: 'root' })\nexport class Settings {\n  readonly currency = 'EUR';\n}\n\n@Component({ selector: 'app-price', template: '<p>{{ currency }}</p>' })\nexport class Price {\n  private readonly settings = inject(Settings);\n  readonly currency = this.settings.currency;\n}",
      compiles: true,
      why: 'The injected field comes first, so later initializers can use it.',
    },
  ]),
  ...renderFamily(
    'ng-migration-model-render',
    3,
    'A `model()` input supports two-way binding with `[( )]`.',
    [
      {
        key: 'two-way',
        code: "import { Component, model, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-toggle',\n  template: '<button (click)=\"on.set(!on())\">Toggle</button>',\n})\nexport class Toggle {\n  readonly on = model(false);\n}\n\n@Component({\n  selector: 'app-root',\n  imports: [Toggle],\n  template: '<app-toggle [(on)]=\"agreed\" /><p>{{ agreed() }}</p>',\n})\nexport class App {\n  readonly agreed = signal(false);\n}",
        actions: [{ click: 'button' }],
        correct: 'Toggle true',
        wrong: ['Toggle false', 'Toggle', 'true'],
        why: 'The old `@Input() on` + `@Output() onChange` pair becomes one `model()`. Setting it in the child updates the parent’s signal through `[(on)]`.',
      },
      {
        key: 'one-way',
        code: "import { Component, model, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-toggle',\n  template: '<button (click)=\"on.set(!on())\">Toggle {{ on() }}</button>',\n})\nexport class Toggle {\n  readonly on = model(false);\n}\n\n@Component({\n  selector: 'app-root',\n  imports: [Toggle],\n  template: '<app-toggle [on]=\"agreed()\" /><p>{{ agreed() }}</p>',\n})\nexport class App {\n  readonly agreed = signal(false);\n}",
        actions: [{ click: 'button' }],
        correct: 'Toggle true false',
        wrong: ['Toggle true true', 'Toggle false false', 'Toggle false true'],
        why: 'With a one-way `[on]` binding the child’s model changes locally, but nothing writes back to the parent’s `agreed`. Two-way binding needs `[(on)]`.',
      },
    ],
  ),
  ...scenarioFamily('ng-migration-strategy', 4, 'Small, verified steps beat one big rewrite.', [
    {
      key: 'plan',
      scenario:
        'A 300-component module-based app must move to modern Angular while the team keeps shipping features.',
      question: 'Which plan carries the least risk?',
      correct:
        'One migration per pull request (control flow, standalone, `inject`, signal inputs), each built, tested and reviewed',
      wrong: [
        'Run every schematic at once on a long-lived branch and merge it at the end',
        'Rewrite the app from scratch with standalone components',
        'Wait until NgModules are removed from Angular, then migrate',
      ],
      why: 'Each schematic is mechanical and reviewable on its own; small merges avoid painful conflicts with feature work. NgModules and the old directives keep working meanwhile.',
    },
    {
      key: 'skipped-inputs',
      scenario:
        'After `ng generate @angular/core:signal-input-migration`, a few `@Input()` fields are left unchanged, some with a TODO comment.',
      question: 'What is the most likely reason?',
      correct:
        'Those inputs are written to somewhere (or used in a way a read-only signal cannot support)',
      wrong: [
        'The migration only converts inputs of standalone components',
        'The migration converts at most a fixed number of inputs per run',
        'Inputs with default values cannot be signal inputs',
      ],
      why: 'A signal input is read-only, so the migration skips inputs that are assigned or otherwise unsafe to convert. Refactor those by hand (for example to `model()` or a `linkedSignal`), or use `bestEffortMode` and review the result.',
    },
    {
      key: 'tests-break',
      scenario:
        "After migrating `@Input() title` to `title = input('')`, the component works, but its tests fail where they do `fixture.componentInstance.title = 'New'`.",
      question: 'How should the tests be updated?',
      correct: "Use `fixture.componentRef.setInput('title', 'New')`",
      wrong: [
        "Use `fixture.componentInstance.title.set('New')`",
        'Revert the input: signal inputs cannot be tested',
        'Cast with `as any` and keep assigning the field',
      ],
      why: '`setInput` sets the input as a parent template would and works with decorator and signal inputs alike, so tests written this way survive the migration.',
    },
  ]),
  ...scenarioFamily(
    'ng-migration-v22-update',
    5,
    'Read what `ng update` changed: it keeps the old behavior where a default changed.',
    [
      {
        key: 'eager',
        scenario:
          'After `ng update` to Angular 22, every component has gained `changeDetection: ChangeDetectionStrategy.Eager`.',
        question: 'Why, and what can the team do next?',
        correct:
          'Components are now `OnPush` by default; the migration keeps the old behavior, to be removed component by component',
        wrong: [
          '`Eager` is required for zoneless apps and must stay on every component',
          '`Eager` replaces `OnPush`, which was removed in Angular 22',
          'The update failed to detect the strategy and should be run again',
        ],
        why: 'Angular 22 changed the default to `OnPush`. `Eager` (formerly `Default`) preserves the always-check behavior; once a component relies on signals, inputs and events, the line can go.',
      },
      {
        key: 'strict-templates',
        scenario:
          'The same update added `"strictTemplates": false` to `angularCompilerOptions` in `tsconfig.json`, which the project never had before.',
        question: 'What does that tell you?',
        correct:
          'Strict template checking is now on by default; the migration kept it off so existing templates still compile',
        wrong: [
          'Angular 22 removed strict template checking, and the flag documents that',
          'The flag speeds up builds and should stay',
          'Strict templates are incompatible with NgModules',
        ],
        why: 'Turning `strictTemplates` on later surfaces real template type errors (wrong `$event` types, nullable values). Fix them feature by feature, then remove the flag.',
      },
    ],
  ),
];
