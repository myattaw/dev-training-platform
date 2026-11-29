import type { QuestionSource } from '@pracstack/content-model';
import { plain } from '../helpers';
import {
  blankFamily,
  multiSelectFamily,
  ngCompilesFamily,
  outputFamily,
  scenarioFamily,
  typeFamily,
  whichCompileFamily,
} from './builders';

/**
 * Testing questions. Test code is written as plain top-level code (no
 * `describe` / `it`, which the checker does not declare) and run with the real
 * TestBed in a DOM, zoneless, as in a new Angular 22 project. The first lines
 * of every runnable snippet are the setup a test runner normally does once.
 */

const TESTING = "import { TestBed } from '@angular/core/testing';";
const RUNNER =
  "import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';";
/** The setup the test runner does (an Angular CLI project does it for you). */
const SETUP = `// Test-runner setup (an Angular CLI project does this for you):
try { TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting()); } catch {}
TestBed.resetTestingModule();`;

const COUNTER = `@Component({
  selector: 'app-counter',
  template: '<button (click)="add()">+</button><p>{{ count() }}</p>',
})
export class Counter {
  readonly count = signal(0);
  add() {
    this.count.update((c) => c + 1);
  }
}`;

const fixtureTypes = (code: string): string => {
  const lines: string[] = [];
  if (!/\bComponentFixture\b/.test(code))
    lines.push("import type { ComponentFixture } from '@angular/core/testing';");
  const core = ['ComponentRef', 'DebugElement'].filter((t) => !new RegExp(`\\b${t}\\b`).test(code));
  if (core.length) lines.push(`import type { ${core.join(', ')} } from '@angular/core';`);
  return lines.join('\n');
};

// ---------------------------------------------------------------- ng-testing-components

export const components: readonly QuestionSource[] = [
  ...blankFamily(
    'ng-testing-components-setup',
    1,
    'A standalone component is set up like an import, created by `TestBed`, then rendered.',
    [
      {
        key: 'imports',
        prompt: 'Complete the test setup for the standalone `Counter` component.',
        template: `import { Component, signal } from '@angular/core';\n${TESTING}\n${COUNTER}\nTestBed.configureTestingModule({ {{blank:key}}: [Counter] });`,
        blanks: { key: ['imports'] },
        why: 'Standalone components are added to the testing module’s `imports`, just like a standalone component imports another one. `declarations` is only for legacy `standalone: false` components.',
      },
      {
        key: 'create',
        prompt: 'Complete the code that creates the component and its fixture.',
        template: `import { Component, signal } from '@angular/core';\n${TESTING}\n${COUNTER}\nTestBed.configureTestingModule({ imports: [Counter] });\nconst fixture = TestBed.{{blank:method}}(Counter);`,
        blanks: { method: ['createComponent'] },
        why: '`TestBed.createComponent` instantiates the component in a host element and returns a `ComponentFixture` to inspect and drive it.',
      },
      {
        key: 'render',
        prompt:
          'Complete the code so the template is rendered right away, synchronously, before the assertion.',
        template: `import { Component, signal } from '@angular/core';\n${TESTING}\n${COUNTER}\nconst fixture = TestBed.createComponent(Counter);\nfixture.{{blank:method}}();\nconst text = fixture.nativeElement.querySelector('p').textContent;`,
        blanks: { method: ['detectChanges'] },
        why: '`fixture.detectChanges()` runs change detection immediately. `await fixture.whenStable()` also renders, but asynchronously.',
      },
    ],
  ),
  ...typeFamily(
    'ng-testing-components-fixture-types',
    2,
    'The fixture wraps the component; `debugElement` and `nativeElement` are two views of its DOM.',
    [
      {
        key: 'fixture',
        code: `import { Component, signal } from '@angular/core';\n${TESTING}\n${COUNTER}\nconst fixture = TestBed.createComponent(Counter);`,
        expression: 'fixture',
        correct: 'ComponentFixture<Counter>',
        wrong: ['Counter', 'ComponentRef<Counter>', 'Promise<ComponentFixture<Counter>>'],
        why: '`createComponent` is synchronous and returns a `ComponentFixture`: the component instance is `fixture.componentInstance`, the `ComponentRef` is `fixture.componentRef`.',
      },
      {
        key: 'query',
        code: `import { Component, signal } from '@angular/core';\n${TESTING}\nimport { By } from '@angular/platform-browser';\n${COUNTER}\nconst fixture = TestBed.createComponent(Counter);\nconst heading = fixture.debugElement.query(By.css('h1'));`,
        expression: 'heading',
        correct: 'DebugElement',
        wrong: ['DebugElement | null', 'HTMLElement', 'Element'],
        why: '`query` is typed as `DebugElement`, yet it returns `null` when nothing matches (this template has no `h1`). Assert that the element exists before using it.',
      },
      {
        key: 'native',
        code: `import { Component, signal } from '@angular/core';\n${TESTING}\n${COUNTER}\nconst fixture = TestBed.createComponent(Counter);\nconst root = fixture.nativeElement;`,
        expression: 'root',
        correct: 'any',
        wrong: ['HTMLElement', 'Element', 'Counter'],
        why: '`ComponentFixture.nativeElement` is `any` (the fixture is not tied to a platform), so `querySelector` results are untyped too. Many teams write `fixture.nativeElement as HTMLElement`.',
      },
    ],
    fixtureTypes,
  ),
  ...blankFamily(
    'ng-testing-components-queries',
    2,
    'The native element is the DOM; the debug element wraps it with Angular-aware helpers.',
    [
      {
        key: 'native-query',
        prompt: 'Complete the code that reads the paragraph’s text from the DOM.',
        template: `import { Component, signal } from '@angular/core';\n${TESTING}\n${COUNTER}\nconst fixture = TestBed.createComponent(Counter);\nfixture.detectChanges();\nconst text = fixture.nativeElement.{{blank:method}}('p').textContent;`,
        blanks: { method: ['querySelector'] },
        why: '`nativeElement` is the host DOM element, so the standard `querySelector` finds the first match inside the component.',
      },
      {
        key: 'by-css',
        prompt: 'Complete the code that finds the button through the debug element.',
        template: `import { Component, signal } from '@angular/core';\n${TESTING}\nimport { By } from '@angular/platform-browser';\n${COUNTER}\nconst fixture = TestBed.createComponent(Counter);\nconst button = fixture.debugElement.query(By.{{blank:method}}('button'));`,
        blanks: { method: ['css'] },
        why: '`By.css(selector)` is the predicate for CSS selectors; `By.directive(Type)` finds elements by a directive or component.',
      },
      {
        key: 'trigger',
        prompt:
          'Complete the code that runs the button’s `(click)` handler through the debug element.',
        template: `import { Component, signal } from '@angular/core';\n${TESTING}\nimport { By } from '@angular/platform-browser';\n${COUNTER}\nconst fixture = TestBed.createComponent(Counter);\nconst button = fixture.debugElement.query(By.css('button'));\nbutton.{{blank:method}}('click', null);`,
        blanks: { method: ['triggerEventHandler'] },
        why: '`triggerEventHandler` calls the Angular listeners bound to that event with the given event object. It does not dispatch a real DOM event; `nativeElement.click()` does.',
      },
    ],
  ),
  ...outputFamily(
    'ng-testing-components-timing',
    3,
    [
      'In a zoneless test, DOM updates after a change are scheduled, not immediate.',
      '`detectChanges()` renders now; `await whenStable()` waits for the scheduled render.',
    ],
    [
      {
        key: 'click-then-stable',
        code: `import { Component, signal } from '@angular/core';\n${TESTING}\n${RUNNER}\n${COUNTER}\n${SETUP}\n\nconst fixture = TestBed.createComponent(Counter);\nfixture.detectChanges();\nfixture.nativeElement.querySelector('button').click();\nconsole.log(fixture.nativeElement.querySelector('p').textContent);\nawait fixture.whenStable();\nconsole.log(fixture.nativeElement.querySelector('p').textContent);`,
        output: '0\n1',
        why: 'The click updates the signal at once, but the DOM is only refreshed by the change detection the click schedules. `await fixture.whenStable()` waits for it, so the second read shows 1.',
      },
      {
        key: 'before-first-render',
        code: `import { Component, signal } from '@angular/core';\n${TESTING}\n${RUNNER}\n${COUNTER}\n${SETUP}\n\nconst fixture = TestBed.createComponent(Counter);\nconst p = fixture.nativeElement.querySelector('p');\nconsole.log('[' + p.textContent + ']');\nfixture.detectChanges();\nconsole.log('[' + p.textContent + ']');`,
        output: '[]\n[0]',
        why: '`createComponent` creates the elements, but bindings such as `{{ count() }}` are only evaluated by the first change detection. Until then the paragraph is empty.',
      },
      {
        key: 'set-then-detect',
        code: `import { Component, signal } from '@angular/core';\n${TESTING}\n${RUNNER}\n${COUNTER}\n${SETUP}\n\nconst fixture = TestBed.createComponent(Counter);\nfixture.detectChanges();\nfixture.componentInstance.count.set(5);\nconsole.log(fixture.nativeElement.querySelector('p').textContent);\nfixture.detectChanges();\nconsole.log(fixture.nativeElement.querySelector('p').textContent);`,
        output: '0\n5',
        why: 'Setting the signal marks the view for refresh but does not touch the DOM. The synchronous `fixture.detectChanges()` renders the new value.',
      },
    ],
  ),
  ...outputFamily(
    'ng-testing-components-onpush-fixture',
    4,
    [
      'Components are `OnPush` by default in Angular 22.',
      'What tells Angular that this component needs to be checked again?',
    ],
    [
      {
        key: 'plain-field',
        code: `import { Component } from '@angular/core';\n${TESTING}\n${RUNNER}\n\n@Component({ selector: 'app-title', template: '<h1>{{ title }}</h1>' })\nexport class Title {\n  title = 'Draft';\n}\n\n${SETUP}\n\nconst fixture = TestBed.createComponent(Title);\nfixture.detectChanges();\nfixture.componentInstance.title = 'Final';\nfixture.detectChanges();\nconsole.log(fixture.nativeElement.textContent);`,
        output: 'Draft',
        why: 'In Angular 22 components are `OnPush` by default: assigning a plain field from the test does not mark the view dirty, so `detectChanges()` skips it. Use a signal, or an input set with `setInput`.',
      },
      {
        key: 'set-input',
        code: `import { Component, input } from '@angular/core';\n${TESTING}\n${RUNNER}\n\n@Component({ selector: 'app-title', template: '<h1>{{ title() }}</h1>' })\nexport class Title {\n  readonly title = input('Draft');\n}\n\n${SETUP}\n\nconst fixture = TestBed.createComponent(Title);\nfixture.componentRef.setInput('title', 'Final');\nawait fixture.whenStable();\nconsole.log(fixture.nativeElement.textContent);`,
        output: 'Final',
        why: '`setInput` sets the input the way a parent binding would and marks the component for check, so the next change detection renders it even with `OnPush`.',
      },
    ],
  ),
  ...whichCompileFamily(
    'ng-testing-components-inputs',
    3,
    'Signal inputs are read-only from outside; the `ComponentRef` sets them by name.',
    [
      {
        key: 'input',
        question: 'Which of these statements compile in the test?',
        prelude: `import { Component, input } from '@angular/core';\n${TESTING}\n\n@Component({ selector: 'app-badge', template: '<span>{{ label() }}</span>' })\nexport class Badge {\n  readonly label = input('New');\n}\n\nconst fixture = TestBed.createComponent(Badge);`,
        options: [
          "fixture.componentRef.setInput('label', 'Sale');",
          "fixture.componentInstance.label.set('Sale');",
          "fixture.componentRef.setInput('price', 10);",
          'const shown: string = fixture.componentInstance.label();',
        ],
        correct: [
          "fixture.componentRef.setInput('label', 'Sale');",
          "fixture.componentRef.setInput('price', 10);",
          'const shown: string = fixture.componentInstance.label();',
        ],
        why: '`InputSignal` has no `set`; inputs are set through `componentRef.setInput(name, value)`. That call takes any string, so a wrong name such as `price` compiles and only fails when it runs (NG0303).',
      },
      {
        key: 'model',
        question: 'Which of these statements compile in the test?',
        prelude: `import { Component, model } from '@angular/core';\n${TESTING}\n\n@Component({ selector: 'app-toggle', template: '<button (click)="on.set(!on())">{{ on() }}</button>' })\nexport class Toggle {\n  readonly on = model(false);\n}\n\nconst fixture = TestBed.createComponent(Toggle);`,
        options: [
          'fixture.componentInstance.on.set(true);',
          "fixture.componentRef.setInput('on', true);",
          'fixture.componentInstance.onChange.subscribe(() => {});',
          "fixture.componentRef.setInput('on');",
        ],
        correct: [
          'fixture.componentInstance.on.set(true);',
          "fixture.componentRef.setInput('on', true);",
        ],
        why: 'A `model()` is a writable signal and also an input, so both `set` and `setInput` work. Its `onChange` output exists only in templates, not as a class property, and `setInput` needs a value.',
      },
    ],
  ),
  ...outputFamily(
    'ng-testing-components-outputs',
    3,
    [
      'An `output()` can be subscribed to from the test, like a parent listening to it.',
      'Count what was emitted, and when.',
    ],
    [
      {
        key: 'rating',
        code: `import { Component, output } from '@angular/core';\n${TESTING}\n${RUNNER}\n\n@Component({\n  selector: 'app-rating',\n  template: '@for (n of [1, 2, 3]; track n) { <button (click)="rate.emit(n)">{{ n }}</button> }',\n})\nexport class Rating {\n  readonly rate = output<number>();\n}\n\n${SETUP}\n\nconst fixture = TestBed.createComponent(Rating);\nconst emitted: number[] = [];\nfixture.componentInstance.rate.subscribe((n) => emitted.push(n));\nfixture.detectChanges();\nconst buttons = fixture.nativeElement.querySelectorAll('button');\nbuttons[2].click();\nbuttons[0].click();\nconsole.log(emitted.join(' '));`,
        output: '3 1',
        why: 'Subscribing to `rate` collects every emitted value in order. `emit` is synchronous, so the values are there right after the clicks, without waiting for change detection.',
      },
      {
        key: 'guarded',
        code: `import { Component, output, signal } from '@angular/core';\n${TESTING}\n${RUNNER}\n\n@Component({\n  selector: 'app-name-form',\n  template: '<button (click)="submit()">Save</button>',\n})\nexport class NameForm {\n  readonly name = signal('');\n  readonly saved = output<string>();\n  submit() {\n    if (this.name().trim()) this.saved.emit(this.name());\n  }\n}\n\n${SETUP}\n\nconst fixture = TestBed.createComponent(NameForm);\nlet count = 0;\nfixture.componentInstance.saved.subscribe(() => count++);\nfixture.detectChanges();\nfixture.nativeElement.querySelector('button').click();\nfixture.componentInstance.name.set('Ada');\nfixture.nativeElement.querySelector('button').click();\nconsole.log(count);`,
        output: '1',
        why: 'The first click happens with an empty name, so nothing is emitted; the second one emits. Testing that an output does not fire is as important as testing that it does.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-testing-components-failures',
    4,
    'Read the error message: it names what was missing at the moment of the check.',
    [
      {
        key: 'required-input',
        scenario:
          'The component declares `readonly id = input.required<number>();`. The test below fails.',
        code: plain(
          "it('shows the order', () => {\n  const fixture = TestBed.createComponent(OrderCard);\n  fixture.detectChanges();\n  fixture.componentRef.setInput('id', 42);\n  // ...\n});\n\nError: NG0950: Input \"id\" is required but no value is available yet.",
        ),
        question: 'What is the fix?',
        correct: "Call `setInput('id', 42)` before the first `detectChanges()`",
        wrong: [
          'Add `OrderCard` to `declarations` instead of `imports`',
          'Wrap the test in `fakeAsync` so the input arrives in time',
          'Replace `setInput` with `componentInstance.id = 42`',
        ],
        why: 'The first change detection reads the required input, so it must be set first, as a parent template would. Assigning the field would replace the signal and does not compile.',
      },
      {
        key: 'conditional-element',
        scenario:
          'A form shows `<p class="error">` inside `@if (submitted())`. In a zoneless test, the code below throws `TypeError: Cannot read properties of null (reading \'textContent\')`.',
        code: plain(
          "fixture.detectChanges();\nfixture.nativeElement.querySelector('button').click();\nconst error = fixture.nativeElement.querySelector('.error');\nexpect(error.textContent).toContain('Name is required');",
        ),
        question: 'What is the most likely reason?',
        correct: 'The DOM has not been updated yet: `await fixture.whenStable()` after the click',
        wrong: [
          'The `.error` selector cannot match elements created by `@if`',
          'Clicks on native elements do not run Angular event handlers',
          'The template must be compiled first with `compileComponents()`',
        ],
        why: 'The click sets `submitted`, but the `@if` block is only created by the change detection that follows. Wait for it with `await fixture.whenStable()` (or call `fixture.detectChanges()`).',
      },
      {
        key: 'aliased-input',
        scenario:
          "The component declares `readonly id = input(0, { alias: 'userId' });`. The test calls `fixture.componentRef.setInput('id', 7)`.",
        code: plain(
          "Error: NG0303: Can't set value of the 'id' input on the 'UserCard' component.\nMake sure that the 'id' property is declared as an input using the input() or\nmodel() function or the @Input() decorator.",
        ),
        question: 'Why does it fail?',
        correct: "`setInput` uses the public (alias) name, so it must be `setInput('userId', 7)`",
        wrong: [
          '`setInput` only works with inputs declared with `@Input()`',
          'The input must be `required` to be set from a test',
          'The fixture has to be rendered before any input can be set',
        ],
        why: '`setInput` sets an input as a parent template would, and templates bind to the alias (`[userId]`). The class property name is not visible from outside.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-testing-components-what-to-assert',
    4,
    'A good test still passes after a refactoring that keeps the behavior.',
    [
      {
        key: 'cart',
        question:
          'A `CartSummary` component shows the total of its items and emits `checkout` when the button is clicked. Which assertions test behavior rather than implementation details?',
        options: [
          "After `setInput('items', …)`, the rendered total reads `$30.00`",
          'Clicking the Checkout button emits `checkout` once',
          'The private `recalculate()` method was called twice',
          'The component has a `total` property of type `Signal<number>`',
          'The Checkout button is disabled when there are no items',
        ],
        correct: [
          "After `setInput('items', …)`, the rendered total reads `$30.00`",
          'Clicking the Checkout button emits `checkout` once',
          'The Checkout button is disabled when there are no items',
        ],
        why: 'Behavior is what a user or a parent component can observe: rendered text, emitted outputs, the state of controls. Spying on private methods or checking internal fields breaks as soon as the code is restructured.',
      },
      {
        key: 'search',
        question:
          'A `UserSearch` component filters a list as the user types. Which assertions belong in its component test?',
        options: [
          'Typing `ad` into the search box leaves only matching names in the list',
          'Typing a term with no match shows the “No users found” message',
          'The `filtered` computed signal was recomputed exactly once',
          'The template contains an `@for` block with `track user.id`',
          'Clearing the box shows all users again',
        ],
        correct: [
          'Typing `ad` into the search box leaves only matching names in the list',
          'Typing a term with no match shows the “No users found” message',
          'Clearing the box shows all users again',
        ],
        why: 'Drive the component like a user (type, then read the DOM). How often a computed signal runs or how the template is written are details the next refactoring may change without changing behavior.',
      },
    ],
  ),
  ...outputFamily(
    'ng-testing-components-overrides',
    5,
    [
      '`TestBed.overrideComponent` changes a component’s metadata for this test only.',
      'The fake child must have the same selector and inputs as the real one.',
    ],
    [
      {
        key: 'swap-child',
        code: `import { Component } from '@angular/core';\n${TESTING}\n${RUNNER}\n\n@Component({ selector: 'app-chart', template: '<canvas>real chart</canvas>' })\nexport class Chart {}\n\n@Component({ selector: 'app-chart', template: 'fake chart' })\nexport class FakeChart {}\n\n@Component({ selector: 'app-dashboard', imports: [Chart], template: '<h1>Sales</h1><app-chart />' })\nexport class Dashboard {}\n\n${SETUP}\n\nTestBed.overrideComponent(Dashboard, {\n  remove: { imports: [Chart] },\n  add: { imports: [FakeChart] },\n});\nconst fixture = TestBed.createComponent(Dashboard);\nfixture.detectChanges();\nconsole.log(fixture.nativeElement.querySelector('app-chart').textContent);`,
        output: 'fake chart',
        why: 'The override removes the real `Chart` from `Dashboard`’s imports and adds `FakeChart`, which matches the same `<app-chart>` element. Useful to keep a heavy child (charts, maps) out of a parent’s test.',
      },
      {
        key: 'fake-with-input',
        code: `import { Component, input } from '@angular/core';\n${TESTING}\n${RUNNER}\n\n@Component({ selector: 'app-chart', template: '<canvas></canvas>' })\nexport class Chart {\n  readonly points = input<number[]>([]);\n}\n\n@Component({ selector: 'app-chart', template: 'fake {{ points().length }}' })\nexport class FakeChart {\n  readonly points = input<number[]>([]);\n}\n\n@Component({ selector: 'app-dashboard', imports: [Chart], template: '<app-chart [points]="[4, 8, 15]" />' })\nexport class Dashboard {}\n\n${SETUP}\n\nTestBed.overrideComponent(Dashboard, { set: { imports: [FakeChart] } });\nconst fixture = TestBed.createComponent(Dashboard);\nfixture.detectChanges();\nconsole.log(fixture.nativeElement.textContent);`,
        output: 'fake 3',
        why: '`set` replaces the whole `imports` list. The fake declares the same `points` input, so the parent’s binding reaches it and the test can check what the parent passes down.',
      },
    ],
  ),
  ...outputFamily(
    'ng-testing-components-defer',
    5,
    [
      'TestBed can render each state of a `@defer` block on demand.',
      'Check how `deferBlockBehavior` is configured.',
    ],
    [
      {
        key: 'manual',
        code: `import { Component } from '@angular/core';\nimport { DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';\n${RUNNER}\n\n@Component({\n  selector: 'app-report',\n  template: '@defer (on viewport) { <p>Chart</p> } @placeholder { <p>Loading</p> }',\n})\nexport class Report {}\n\n${SETUP}\n\nTestBed.configureTestingModule({ deferBlockBehavior: DeferBlockBehavior.Manual });\nconst fixture = TestBed.createComponent(Report);\nfixture.detectChanges();\nconsole.log(fixture.nativeElement.textContent);\nconst [block] = await fixture.getDeferBlocks();\nawait block.render(DeferBlockState.Complete);\nconsole.log(fixture.nativeElement.textContent);`,
        output: 'Loading\nChart',
        why: 'With `Manual` behavior the triggers never fire on their own: the placeholder stays until the test renders a state with `getDeferBlocks()` and `render(DeferBlockState.Complete)`.',
      },
      {
        key: 'loading-state',
        code: `import { Component } from '@angular/core';\nimport { DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';\n${RUNNER}\n\n@Component({\n  selector: 'app-report',\n  template: '@defer (on idle) { <p>Chart</p> } @loading { <p>Fetching</p> } @placeholder { <p>Soon</p> }',\n})\nexport class Report {}\n\n${SETUP}\n\nTestBed.configureTestingModule({ deferBlockBehavior: DeferBlockBehavior.Manual });\nconst fixture = TestBed.createComponent(Report);\nfixture.detectChanges();\nconst [block] = await fixture.getDeferBlocks();\nawait block.render(DeferBlockState.Loading);\nconsole.log(fixture.nativeElement.textContent);`,
        output: 'Fetching',
        why: '`render(DeferBlockState.Loading)` shows the `@loading` block, so the test can check the loading UI without timing tricks; `Error` and `Complete` work the same way.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- ng-testing-services

const CART = `@Injectable({ providedIn: 'root' })
export class Cart {
  readonly items = signal<string[]>([]);
  readonly count = computed(() => this.items().length);
  add(item: string) {
    this.items.update((list) => [...list, item]);
  }
}`;

const PRICES = `@Injectable({ providedIn: 'root' })
export class PriceApi {
  price(sku: string): number {
    throw new Error(\`no network in tests: \${sku}\`);
  }
}

@Injectable({ providedIn: 'root' })
export class Checkout {
  private readonly api = inject(PriceApi);
  total(skus: string[]) {
    return skus.reduce((sum, sku) => sum + this.api.price(sku), 0);
  }
}`;

const ITEMS_API = `@Injectable({ providedIn: 'root' })
export class ItemsApi {
  private readonly http = inject(HttpClient);
  list() {
    return this.http.get<{ id: number }[]>('/api/items');
  }
}`;
const HTTP_IMPORTS = `import { Injectable, inject } from '@angular/core';
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';`;

const ITEM_PAGE = `@Component({ selector: 'app-item', template: '<h1>Item {{ id() }}</h1>' })
export class ItemPage {
  readonly id = input('');
}`;
const ROUTER_IMPORTS = `import { Component, inject, input } from '@angular/core';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';`;

const CLOCK = `@Injectable()
export class Clock {
  now() {
    return 'real';
  }
}

@Component({ selector: 'app-time', providers: [Clock], template: '<p>{{ time }}</p>' })
export class Time {
  readonly time = inject(Clock).now();
}`;

const THEME_STORE = `@Injectable({ providedIn: 'root' })
export class ThemeStore {
  readonly theme = signal('light');
  readonly saved: string[] = [];
  constructor() {
    effect(() => {
      this.saved.push(this.theme());
    });
  }
}`;

export const services: readonly QuestionSource[] = [
  ...blankFamily(
    'ng-testing-services-inject',
    1,
    'Services come from the test injector, configured by the testing module.',
    [
      {
        key: 'inject',
        prompt: 'Complete the code that gets the `Cart` service in a test.',
        template: `import { Injectable, computed, signal } from '@angular/core';\n${TESTING}\n\n${CART}\n\nconst cart = TestBed.{{blank:method}}(Cart);\ncart.add('pen');`,
        blanks: { method: ['inject'] },
        why: '`TestBed.inject(token)` returns the instance from the test’s root injector, creating it (and its dependencies) on first use.',
      },
      {
        key: 'providers',
        prompt:
          '`AuditLog` is `@Injectable()` without `providedIn`. Complete the setup so the test can inject it.',
        template: `import { Injectable } from '@angular/core';\n${TESTING}\n\n@Injectable()\nexport class AuditLog {\n  readonly entries: string[] = [];\n}\n\nTestBed.configureTestingModule({ {{blank:key}}: [AuditLog] });\nconst log = TestBed.inject(AuditLog);`,
        blanks: { key: ['providers'] },
        why: 'A service that is not `providedIn` an injector must be listed in `providers`, in the test just as in the app. `imports` is for components, directives, pipes and NgModules.',
      },
    ],
  ),
  ...outputFamily(
    'ng-testing-services-run',
    2,
    [
      '`TestBed.inject` returns the injector’s single instance of a root service.',
      'The test runner resets TestBed before each test.',
    ],
    [
      {
        key: 'basic',
        code: `import { Injectable, computed, signal } from '@angular/core';\n${TESTING}\n${RUNNER}\n\n${CART}\n\n${SETUP}\n\nconst cart = TestBed.inject(Cart);\ncart.add('pen');\ncart.add('ink');\nconsole.log(cart.count());`,
        output: '2',
        why: 'A service test needs no component: inject the service, call its methods, and assert on what it exposes. The computed `count` reflects both items.',
      },
      {
        key: 'same-instance',
        code: `import { Injectable, computed, signal } from '@angular/core';\n${TESTING}\n${RUNNER}\n\n${CART}\n\n${SETUP}\n\nconst first = TestBed.inject(Cart);\nfirst.add('pen');\nconst second = TestBed.inject(Cart);\nconsole.log(second.count(), first === second);`,
        output: '1 true',
        why: 'Within one test the injector hands out the same root instance every time, so state written through one reference is visible through the other.',
      },
      {
        key: 'reset',
        code: `import { Injectable, computed, signal } from '@angular/core';\n${TESTING}\n${RUNNER}\n\n${CART}\n\n${SETUP}\n\nTestBed.inject(Cart).add('pen');\n// The runner does this between two tests:\nTestBed.resetTestingModule();\nconsole.log(TestBed.inject(Cart).count());`,
        output: '0',
        why: 'Resetting the testing module throws away its injector, so the next test gets a fresh `Cart`. That is why state does not leak between tests, even for root services.',
      },
    ],
  ),
  ...outputFamily(
    'ng-testing-services-stubs',
    2,
    [
      'A provider in the testing module replaces the real dependency for every consumer.',
      'Follow which implementation `Checkout` really calls.',
    ],
    [
      {
        key: 'use-value',
        code: `import { Injectable, inject } from '@angular/core';\n${TESTING}\n${RUNNER}\n\n${PRICES}\n\n${SETUP}\n\nTestBed.configureTestingModule({\n  providers: [{ provide: PriceApi, useValue: { price: () => 5 } }],\n});\nconsole.log(TestBed.inject(Checkout).total(['pen', 'ink']));`,
        output: '10',
        why: '`{ provide: PriceApi, useValue: … }` makes every `inject(PriceApi)` in this test return the stub, so `Checkout` is tested without the network: 5 + 5.',
      },
      {
        key: 'use-class',
        code: `import { Injectable, inject } from '@angular/core';\n${TESTING}\n${RUNNER}\n\n${PRICES}\n\nclass FakePriceApi {\n  calls = 0;\n  price(sku: string) {\n    this.calls++;\n    return sku === 'pen' ? 2 : 3;\n  }\n}\n\n${SETUP}\n\nTestBed.configureTestingModule({ providers: [{ provide: PriceApi, useClass: FakePriceApi }] });\nconst total = TestBed.inject(Checkout).total(['pen', 'ink']);\nconst fake = TestBed.inject(PriceApi) as unknown as FakePriceApi;\nconsole.log(total, fake.calls);`,
        output: '5 2',
        why: 'With `useClass`, the injector creates one `FakePriceApi`; injecting `PriceApi` again returns that same instance, so the test can read how often it was called.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-testing-services-stub-typing',
    3,
    'Provider objects are not type-checked against the token; your own variables are.',
    [
      {
        key: 'unchecked-use-value',
        code: `import { Injectable, inject } from '@angular/core';\n${TESTING}\n\n${PRICES}\n\nTestBed.configureTestingModule({\n  providers: [{ provide: PriceApi, useValue: { price: () => 'free' } }],\n});`,
        compiles: true,
        why: '`useValue` is typed `any`, so a stub that returns a string where `PriceApi` returns a number compiles. The test may then pass for the wrong reason: type your stubs.',
      },
      {
        key: 'typed-stub',
        code: `import { Injectable, inject } from '@angular/core';\n${TESTING}\n\n${PRICES}\n\nconst fake: Pick<PriceApi, 'price'> = { price: () => 'free' };\nTestBed.configureTestingModule({ providers: [{ provide: PriceApi, useValue: fake }] });`,
        compiles: false,
        why: "Typing the stub as `Pick<PriceApi, 'price'>` makes the compiler check it: a function returning a string is not a `price` returning a number.",
      },
      {
        key: 'private-field',
        code: `import { Injectable, inject } from '@angular/core';\n${TESTING}\n\n${PRICES}\n\nconst checkout = TestBed.inject(Checkout);\nconst api = checkout.api;`,
        compiles: false,
        why: '`api` is private, so the test cannot reach it. Replace the dependency through a provider instead of poking at internals.',
      },
    ],
  ),
  ...blankFamily(
    'ng-testing-services-http-setup',
    3,
    'The real `HttpClient` talks to a testing backend that the test controls.',
    [
      {
        key: 'providers',
        prompt: 'Complete the providers so `HttpClient` requests go to the testing backend.',
        template: `${HTTP_IMPORTS}\n${TESTING}\n\n${ITEMS_API}\n\nTestBed.configureTestingModule({\n  providers: [provideHttpClient(), {{blank:fn}}()],\n});\nconst httpMock = TestBed.inject(HttpTestingController);`,
        blanks: { fn: ['provideHttpClientTesting'] },
        why: '`provideHttpClientTesting()` replaces the backend with one that records requests; it goes after `provideHttpClient()`. `HttpClientTestingModule` is the deprecated module form.',
      },
      {
        key: 'expect-flush',
        prompt: 'Complete the test: find the one request to `/api/items`, then answer it.',
        template: `${HTTP_IMPORTS}\n${TESTING}\n\n${ITEMS_API}\n\nTestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });\nconst httpMock = TestBed.inject(HttpTestingController);\nTestBed.inject(ItemsApi).list().subscribe();\nconst req = httpMock.{{blank:find}}('/api/items');\nreq.{{blank:answer}}([{ id: 1 }]);`,
        blanks: { find: ['expectOne'], answer: ['flush'] },
        why: '`expectOne` fails unless exactly one request matches and returns it; `flush` delivers the response body, which completes the observable the service returned.',
      },
    ],
  ),
  ...outputFamily(
    'ng-testing-services-http-run',
    3,
    [
      '`HttpClient` observables are cold: no subscription, no request.',
      'The test decides what each request answers.',
    ],
    [
      {
        key: 'success',
        code: `${HTTP_IMPORTS}\n${TESTING}\n${RUNNER}\n\n${ITEMS_API}\n\n${SETUP}\n\nTestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });\nconst httpMock = TestBed.inject(HttpTestingController);\nTestBed.inject(ItemsApi).list().subscribe((items) => console.log(items.length));\nconst req = httpMock.expectOne('/api/items');\nconsole.log(req.request.method);\nreq.flush([{ id: 1 }, { id: 2 }]);\nhttpMock.verify();`,
        output: 'GET\n2',
        why: 'The subscription sends the request, the test inspects it, and nothing is delivered until `flush`. `verify()` then confirms no request is left unanswered.',
      },
      {
        key: 'error',
        code: `${HTTP_IMPORTS}\nimport { HttpErrorResponse } from '@angular/common/http';\n${TESTING}\n${RUNNER}\n\n${ITEMS_API}\n\n${SETUP}\n\nTestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });\nconst httpMock = TestBed.inject(HttpTestingController);\nTestBed.inject(ItemsApi).list().subscribe({\n  next: () => console.log('data'),\n  error: (e: HttpErrorResponse) => console.log(e.status),\n});\nhttpMock.expectOne('/api/items').flush('Not found', { status: 404, statusText: 'Not Found' });`,
        output: '404',
        why: 'Flushing with an error status makes `HttpClient` emit an `HttpErrorResponse`, so the error path runs. That is how error handling is tested without a server.',
      },
      {
        key: 'cold',
        code: `${HTTP_IMPORTS}\n${TESTING}\n${RUNNER}\n\n${ITEMS_API}\n\n${SETUP}\n\nTestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });\nconst httpMock = TestBed.inject(HttpTestingController);\nconst items$ = TestBed.inject(ItemsApi).list();\nconsole.log(httpMock.match('/api/items').length);\nitems$.subscribe();\nconsole.log(httpMock.match('/api/items').length);`,
        output: '0\n1',
        why: 'Calling `list()` only builds the observable; the request is made on `subscribe`. A test that forgets to subscribe sees no request at all.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-testing-services-unit-vs-integration',
    3,
    'Weigh what each test proves against what it costs to write, run and maintain.',
    [
      {
        key: 'pricing-rules',
        scenario:
          'A `DiscountService` has twelve pricing rules (coupons, bulk discounts, member prices). The checkout page shows the result.',
        question: 'Where should most of the rule cases be tested?',
        correct: 'In unit tests of `DiscountService`, with a few page tests for the main flow',
        wrong: [
          'In page tests, one per rule, through the rendered checkout form',
          'Only in end-to-end tests against the staging backend',
          'Nowhere: pricing rules are business logic, not Angular code',
        ],
        why: 'Logic with many cases is cheapest and clearest to test directly on the service. A few integration tests then prove the page wires it up, without repeating every case through the DOM.',
      },
      {
        key: 'real-children',
        scenario:
          'A test renders `OrderPage` with its real child components, the real router (`provideRouter`) and `provideHttpClientTesting()`, then clicks through the order flow.',
        question: 'Which statement about this test is accurate?',
        correct:
          'It is an integration test: more confidence in the wiring, but slower and broken by changes in any part',
        wrong: [
          'It is a unit test, because the HTTP backend is replaced',
          'It cannot work, because routed components must be stubbed',
          'It is an end-to-end test, because the router is real',
        ],
        why: 'Several real units working together make it an integration test, even with HTTP faked. Keep such tests for important flows and test the details in smaller unit tests.',
      },
    ],
  ),
  ...outputFamily(
    'ng-testing-services-component-providers',
    4,
    [
      'Providers in a component’s `providers` array sit in its own injector.',
      'Which injector does the component ask first?',
    ],
    [
      {
        key: 'module-provider',
        code: `import { Component, Injectable, inject } from '@angular/core';\n${TESTING}\n${RUNNER}\n\n${CLOCK}\n\n${SETUP}\n\nTestBed.configureTestingModule({\n  providers: [{ provide: Clock, useValue: { now: () => 'fake' } }],\n});\nconst fixture = TestBed.createComponent(Time);\nfixture.detectChanges();\nconsole.log(fixture.nativeElement.textContent);`,
        output: 'real',
        why: '`Time` provides its own `Clock`, and its element injector is asked before the test’s root injector. The stub in `configureTestingModule` is never reached.',
      },
      {
        key: 'override-component',
        code: `import { Component, Injectable, inject } from '@angular/core';\n${TESTING}\n${RUNNER}\n\n${CLOCK}\n\n${SETUP}\n\nTestBed.overrideComponent(Time, {\n  set: { providers: [{ provide: Clock, useValue: { now: () => 'fake' } }] },\n});\nconst fixture = TestBed.createComponent(Time);\nfixture.detectChanges();\nconsole.log(fixture.nativeElement.textContent);`,
        output: 'fake',
        why: 'Overriding the component’s own `providers` puts the stub where the component looks first.',
      },
    ],
  ),
  ...blankFamily(
    'ng-testing-services-router',
    4,
    '`RouterTestingHarness` navigates with the real router and returns the routed component.',
    [
      {
        key: 'input-binding',
        prompt:
          'The app binds route parameters to inputs. Complete the test setup so `ItemPage` receives `:id` as its `id` input.',
        template: `${ROUTER_IMPORTS}\n${TESTING}\n\n${ITEM_PAGE}\n\nexport async function showsItem(): Promise<void> {\n  TestBed.configureTestingModule({\n    providers: [provideRouter([{ path: 'items/:id', component: ItemPage }], {{blank:feature}}())],\n  });\n  const harness = await RouterTestingHarness.create();\n  const page = await harness.navigateByUrl('/items/7', ItemPage);\n  if (page.id() !== '7') throw new Error(\`expected id 7, got \${page.id()}\`);\n}`,
        blanks: { feature: ['withComponentInputBinding'] },
        why: 'Without `withComponentInputBinding()` the router does not set inputs from parameters and `id` keeps its default. A route test should use the same router features as the app’s `provideRouter`.',
      },
      {
        key: 'create',
        prompt:
          'Complete the code that creates the harness, which renders a root `<router-outlet>`.',
        template: `${ROUTER_IMPORTS}\n${TESTING}\n\n${ITEM_PAGE}\n\nexport async function rendersHeading(): Promise<void> {\n  TestBed.configureTestingModule({\n    providers: [provideRouter([{ path: 'items/:id', component: ItemPage }], withComponentInputBinding())],\n  });\n  const harness = await RouterTestingHarness.{{blank:method}}();\n  await harness.navigateByUrl('/items/3');\n  const text = harness.routeNativeElement?.textContent;\n  if (text !== 'Item 3') throw new Error(\`unexpected heading: \${text}\`);\n}`,
        blanks: { method: ['create'] },
        why: '`RouterTestingHarness.create()` (async) sets up a fixture with an outlet. `navigateByUrl` then runs the real navigation, and `routeNativeElement` is the routed component’s element.',
      },
      {
        key: 'guard-redirect',
        prompt: 'Complete the guard so a signed-out user is redirected to `/login`.',
        template: `${ROUTER_IMPORTS}\n${TESTING}\n\n${ITEM_PAGE}\n\nexport async function redirectsToLogin(): Promise<void> {\n  const signedIn = false;\n  TestBed.configureTestingModule({\n    providers: [\n      provideRouter([\n        {\n          path: 'admin',\n          component: ItemPage,\n          canActivate: [() => signedIn || inject(Router).{{blank:method}}(['/login'])],\n        },\n        { path: 'login', component: ItemPage },\n      ]),\n    ],\n  });\n  const harness = await RouterTestingHarness.create();\n  await harness.navigateByUrl('/admin');\n  const url = TestBed.inject(Router).url;\n  if (url !== '/login') throw new Error(\`expected /login, got \${url}\`);\n}`,
        blanks: { method: ['createUrlTree'] },
        why: 'A guard that returns a `UrlTree` makes the router cancel the navigation and go there instead. The test then checks `Router.url` after navigating with the harness.',
      },
    ],
  ),
  ...outputFamily(
    'ng-testing-services-effects',
    4,
    [
      'Effects are scheduled, not run when a signal changes.',
      '`TestBed.tick()` runs the pending work, including effects.',
    ],
    [
      {
        key: 'tick',
        code: `import { Injectable, effect, signal } from '@angular/core';\n${TESTING}\n${RUNNER}\n\n${THEME_STORE}\n\n${SETUP}\n\nconst store = TestBed.inject(ThemeStore);\nstore.theme.set('dark');\nconsole.log(store.saved.length);\nTestBed.tick();\nconsole.log(store.saved.join(' '));`,
        output: '0\ndark',
        why: 'The effect is scheduled when the service is created and has not run yet when the first log reads it. `TestBed.tick()` runs it once, with the latest value.',
      },
      {
        key: 'tick-twice',
        code: `import { Injectable, effect, signal } from '@angular/core';\n${TESTING}\n${RUNNER}\n\n${THEME_STORE}\n\n${SETUP}\n\nconst store = TestBed.inject(ThemeStore);\nTestBed.tick();\nstore.theme.set('dark');\nstore.theme.set('blue');\nTestBed.tick();\nconsole.log(store.saved.join(' '));`,
        output: 'light blue',
        why: 'Each `tick()` runs the effect once with the current value. The intermediate `dark` was overwritten before the second run, so it is never saved.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-testing-services-async',
    4,
    'Which tools need Zone.js, and what does the project use?',
    [
      {
        key: 'fake-async-vitest',
        scenario:
          'A new Angular 22 project runs its tests with Vitest and has no Zone.js. A colleague copies an old test that wraps the body in `fakeAsync(() => { …; tick(300); … })` to test a debounced search. It fails at once.',
        question: 'What should the test do instead?',
        correct:
          'Use the runner’s fake timers (for example `vi.useFakeTimers()`), or `await` real time',
        wrong: [
          'Call `TestBed.tick(300)` to move the clock forward',
          'Replace `tick(300)` with `flush()` from `@angular/core/testing`',
          'Add `provideZonelessChangeDetection()` to the testing module',
        ],
        why: '`fakeAsync`, `tick` and `flush` need Zone.js’s fake-async zone and do not work in a zoneless Vitest setup. The runner’s own fake timers replace them; `TestBed.tick()` only runs pending Angular work, it does not move time.',
      },
      {
        key: 'zone-project',
        scenario:
          'An older project still loads `zone.js/testing` and Jasmine. A component calls `this.load()` in a `setTimeout(…, 500)`; the test wraps its body in `fakeAsync`.',
        question: 'What makes the delayed result visible in the DOM?',
        correct: '`tick(500)`, then `fixture.detectChanges()` before reading the DOM',
        wrong: [
          '`flushMicrotasks()`, which also runs pending timers',
          '`TestBed.tick()`, which advances timers by their delay',
          'Nothing: `fakeAsync` runs timers immediately',
        ],
        why: 'In the fake-async zone, `tick(500)` runs the timer synchronously; the view is then refreshed with `detectChanges()`. `flushMicrotasks()` does not run timers, and `TestBed.tick()` does not move the clock.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-testing-services-failures',
    5,
    'The message tells you what the test injector or the testing backend saw.',
    [
      {
        key: 'no-http-provider',
        scenario:
          'A test injects `ItemsApi`, which uses `inject(HttpClient)`. The testing module has `providers: [provideHttpClientTesting()]` only.',
        code: plain('NullInjectorError: No provider for _HttpClient!'),
        question: 'What is missing?',
        correct: '`provideHttpClient()` before `provideHttpClientTesting()` in `providers`',
        wrong: [
          '`HttpClient` in the testing module’s `imports`',
          "`providedIn: 'root'` on `ItemsApi`",
          'A call to `httpMock.verify()` before injecting the service',
        ],
        why: '`provideHttpClientTesting()` only swaps the backend; `HttpClient` itself still comes from `provideHttpClient()`. Together they give the real client with a test backend.',
      },
      {
        key: 'no-request',
        scenario: "This test fails although `list()` calls `http.get('/api/items')`.",
        code: plain(
          'const items$ = api.list();\nconst req = httpMock.expectOne(\'/api/items\');\n\nError: Expected one matching request for criteria "Match URL: /api/items", found none.',
        ),
        question: 'Why?',
        correct: 'Nothing subscribed to `items$`, so no request was sent',
        wrong: [
          '`expectOne` needs the full URL including the host name',
          'The request was sent but already answered by `provideHttpClient()`',
          '`expectOne` must be called before `api.list()`',
        ],
        why: '`HttpClient` returns cold observables: the request starts on subscription. Subscribe (and assert in the callback) before calling `expectOne`.',
      },
      {
        key: 'open-request',
        scenario:
          'A test of `ProfilePage` flushes the request to `/api/orders` and ends with `httpMock.verify()`, which fails. The page also loads the user when it starts.',
        code: plain('Error: Expected no open requests, found 1: GET /api/user'),
        question: 'What does this tell you?',
        correct: 'A request the test never answered is still pending: expect and flush it too',
        wrong: [
          '`verify()` must be called before `flush()`',
          'The `/api/user` request reached the real server',
          'The page sent the orders request twice',
        ],
        why: '`verify()` fails when any request is left unanswered. Here the test ignored the user request, which also means it never checked what the page does with that data.',
      },
      {
        key: 'route-input',
        scenario:
          "In the app, `/items/7` shows “Item 7”: `ItemPage` reads the parameter through `readonly id = input('')`. The route test below shows “Item ” instead.",
        code: plain(
          "TestBed.configureTestingModule({\n  providers: [provideRouter([{ path: 'items/:id', component: ItemPage }])],\n});\nconst harness = await RouterTestingHarness.create();\nconst page = await harness.navigateByUrl('/items/7', ItemPage);\nexpect(page.id()).toBe('7'); // fails: received ''",
        ),
        question: 'Why does the test behave differently from the app?',
        correct:
          'The test’s `provideRouter` lacks `withComponentInputBinding()`, which the app uses',
        wrong: [
          'The harness does not support route parameters',
          'The test must call `harness.detectChanges()` before reading the input',
          'Inputs are only set by the router when the app is zoneless',
        ],
        why: 'Route parameters reach inputs only with `withComponentInputBinding()`. Share the app’s router features with the tests (for example by exporting the same `provideRouter` call) so they cannot drift apart.',
      },
    ],
  ),
];
