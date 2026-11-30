import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, html, text, ts } from '../helpers';

/**
 * Samples that use TestBed run as plain top-level code. Their first lines are
 * the setup a test runner does once (an Angular CLI project does it for you);
 * the try/catch lets several samples share one process.
 */
const TEST_SETUP = `// Test-runner setup (an Angular CLI project does this for you):
try { TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting()); } catch {}
TestBed.resetTestingModule();`;
const TEST_IMPORTS = `import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';`;

export const advancedLessons: readonly LessonSource[] = [
  // ------------------------------------------------------------------ ng-state-management
  {
    skillId: 'ng-state-management',
    version: 1,
    versions: 'Angular 20 and later (signals, zoneless by default since Angular 21)',
    summary:
      'Where state lives in a signals-based Angular app: local signals for one component, small signal stores in services for shared data, and derived values computed instead of stored.',
    objectives: [
      'Decide whether a piece of state belongs in a component, a feature service or a root service.',
      'Build a signal store that keeps its writable signals private and exposes read-only signals and methods.',
      'Derive values with `computed` instead of storing copies that can drift apart.',
      'Update arrays and objects immutably so signals notify everything that depends on them.',
      'Model a request as one status union instead of separate loading, error and data flags.',
      'Judge when a state library such as NgRx Signal Store is worth adding.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'State is any value that changes while the app runs: whether a menu is open, what is in a basket, the result of a request. Two questions decide where it lives: who needs to read it, and who is allowed to change it. Keep state as close to its users as possible, and move it up only as far as sharing requires.',
      },
      {
        kind: 'list',
        items: [
          'Needed by one component only: a `signal` field in that component, created and destroyed with it.',
          'Shared by a parent and its children: keep it in the parent, pass it down with inputs, and let children report changes with outputs.',
          "Shared by distant parts of the app (a header badge, product pages, checkout): a service with `providedIn: 'root'` that holds signals. Every component injects the same instance.",
          'Shared inside one feature only: a service listed in the feature route’s `providers`, so it exists while that feature is in use.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'A service that holds signals is often called a signal store. Its convention is short: the writable signals are private, the outside world gets read-only views and `computed` values, and every change goes through a method with a meaningful name.',
      },
      {
        kind: 'code',
        caption: 'A signal store: private writable state, public read-only views, named methods.',
        code: ts(`import { computed, Injectable, signal } from '@angular/core';

export interface Book {
  readonly isbn: string;
  readonly title: string;
  readonly price: number;
}

@Injectable({ providedIn: 'root' })
export class ReadingListStore {
  // Writable, but only inside this class.
  private readonly _books = signal<readonly Book[]>([]);

  // Read-only for everyone else: Signal<...> has no set or update.
  readonly books = this._books.asReadonly();
  readonly size = computed(() => this._books().length);
  readonly totalPrice = computed(() => this._books().reduce((sum, b) => sum + b.price, 0));

  add(book: Book): void {
    this._books.update((list) => [...list, book]);
  }

  remove(isbn: string): void {
    this._books.update((list) => list.filter((b) => b.isbn !== isbn));
  }
}`),
      },
      {
        kind: 'paragraph',
        text: 'Two rules keep a store trustworthy. Never store what can be computed: `size` and `totalPrice` are derived, so no method can forget to update them. And never change a value in place: a signal compares the old and the new value with `Object.is`, so pushing into the same array is not a change, and nothing that depends on the signal hears about it.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'In a zoneless app, rendering is scheduled by a short list of things: signal notifications, template events and input changes. A mutated array sends no notification: a `computed` keeps its cached value, and a change made outside an event handler (a timer, a response) may never reach the screen.',
      },
    ],
    concepts: [
      {
        term: 'Local state',
        text: 'A `signal` inside a component, for values nobody else needs, such as an expanded flag or the draft text of a search box. It disappears with the component, and nothing else can change it by accident.',
      },
      {
        term: 'Signal store',
        text: 'An injectable class that owns writable signals privately and exposes `asReadonly()` views, `computed` values and methods. Because a read-only `Signal` has no `set` or `update`, the compiler stops other code from writing the state directly. Marking a public `WritableSignal` field `readonly` does not do this: it only prevents reassigning the field.',
      },
      {
        term: 'Derived state',
        text: 'Anything that can be calculated from other state belongs in `computed`. It is cached, recalculated lazily on the next read after a source changed, and cannot drift. The same idea applies to selections: store the selected id and derive the object from the list, rather than keeping a copy of the object.',
      },
      {
        term: 'Immutable updates',
        text: '`update(fn)` stores whatever `fn` returns. Return a new array (`[...list, item]`, `filter`, `map`) or a new object (`{ ...obj, field: value }`) so the signal sees a different reference and notifies its dependents.',
      },
      {
        term: 'One status for a request',
        text: 'Separate `loading`, `error` and `data` signals allow combinations that make no sense, such as a spinner next to an error next to stale data. A single signal holding a discriminated union (`idle`, `loading`, `ready` with data, `failed` with a reason) allows exactly one state at a time, and TypeScript narrows on the `status` field in code and in `@switch` blocks.',
      },
      {
        term: 'Instance scope',
        text: "Two components see the same state only if the injector hands them one shared instance. `providedIn: 'root'` gives one instance for the app. Listing the store in a component’s `providers` gives every instance of that component its own private copy: right for per-widget state, a bug when you meant to share.",
      },
    ],
    syntax: [
      {
        title: 'The shape of a signal store',
        code: fragment(
          'typescript',
          `private readonly _state = signal<State>(initial);     // writable, private
readonly state = this._state.asReadonly();             // Signal<State>, read-only
readonly derived = computed(() => pick(this._state())); // cached, read-only
change(arg: Arg) { this._state.update((s) => next(s, arg)); } // the only way in`,
        ),
      },
    ],
    examples: [
      {
        title: 'Derived values stay in sync',
        goal: 'Keep a count and a total that always match the selected seats, without storing either.',
        code: ts(
          `import { computed, signal } from '@angular/core';

interface Seat {
  readonly code: string;
  readonly price: number;
}

class SeatSelection {
  private readonly _seats = signal<readonly Seat[]>([]);
  readonly count = computed(() => this._seats().length);
  readonly total = computed(() => this._seats().reduce((sum, s) => sum + s.price, 0));

  pick(seat: Seat): void {
    this._seats.update((list) => [...list, seat]);
  }
  release(code: string): void {
    this._seats.update((list) => list.filter((s) => s.code !== code));
  }
}

const selection = new SeatSelection();
selection.pick({ code: 'A1', price: 40 });
selection.pick({ code: 'B7', price: 25 });
console.log(selection.count(), selection.total());
selection.release('A1');
console.log(selection.count(), selection.total());`,
          '2 65\n1 25',
        ),
        steps: [
          'The only stored state is the list of seats; `count` and `total` are `computed` from it.',
          'Each method returns a new array, so the signal changes and both computed values are marked stale.',
          'After two picks the reads give 2 seats and 40 + 25 = 65; after releasing `A1`, 1 seat and 25.',
          'No method mentions `count` or `total`, so a new method (say, `clear`) cannot forget them.',
        ],
      },
      {
        title: 'Select by id, derive the object',
        goal: 'Show the latest data for the selected room, even after the list is updated.',
        code: ts(
          `import { computed, signal } from '@angular/core';

interface Room {
  readonly id: number;
  readonly name: string;
  readonly rate: number;
}

const rooms = signal<readonly Room[]>([
  { id: 1, name: 'Garden', rate: 120 },
  { id: 2, name: 'Tower', rate: 180 },
]);
const selectedId = signal<number | null>(2);
const selected = computed(() => rooms().find((r) => r.id === selectedId()) ?? null);

console.log(selected()?.rate);
rooms.update((list) => list.map((r) => (r.id === 2 ? { ...r, rate: 150 } : r)));
console.log(selected()?.rate);`,
          '180\n150',
        ),
        steps: [
          'The selection is just an id; the room object is looked up in a `computed`.',
          'The price change replaces room 2 with a new object inside a new array.',
          '`selected` depends on both `rooms` and `selectedId`, so it recomputes and shows 150.',
          'Had the selection stored a copy of the room, it would still show 180.',
        ],
      },
      {
        title: 'One status for a request',
        goal: 'Track a load from start to success or failure with a single signal.',
        code: ts(
          `import { computed, signal } from '@angular/core';

type QuoteState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; quotes: readonly string[] }
  | { status: 'failed'; reason: string };

class QuoteStore {
  private readonly _state = signal<QuoteState>({ status: 'idle' });
  readonly state = this._state.asReadonly();
  readonly quoteCount = computed(() => {
    const s = this._state();
    return s.status === 'ready' ? s.quotes.length : 0;
  });

  async load(fetchQuotes: () => Promise<string[]>): Promise<void> {
    this._state.set({ status: 'loading' });
    try {
      this._state.set({ status: 'ready', quotes: await fetchQuotes() });
    } catch (e) {
      this._state.set({ status: 'failed', reason: e instanceof Error ? e.message : 'unknown' });
    }
  }
}

const store = new QuoteStore();
const pending = store.load(async () => ['Be kind', 'Ship it']);
console.log(store.state().status);
await pending;
console.log(store.state().status, store.quoteCount());

await store.load(async () => {
  throw new Error('offline');
});
const s = store.state();
console.log(s.status === 'failed' ? s.reason : s.status);`,
          'loading\nready 2\noffline',
        ),
        steps: [
          '`load` sets `loading` synchronously, before its first `await`, so the first log shows `loading`.',
          'When the promise resolves, the state becomes `ready` and carries the quotes; `quoteCount` narrows on `status` to read them.',
          'The failing load replaces the whole state with `failed`: old quotes and the error can never be shown together.',
          'Outside the store, code must check `status` before it can touch `quotes` or `reason`: the compiler enforces it.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Mutating the current value inside `update`',
        text: 'Pushing into the array (or assigning a property of the object) and returning the same reference is not a change for the signal. Computed values keep their cached result, and zoneless rendering is never scheduled. Return a new array or object.',
        wrong: fragment(
          'typescript',
          `this._books.update((list) => {
  list.push(book); // same array: no notification
  return list;
});`,
        ),
        right: fragment('typescript', 'this._books.update((list) => [...list, book]);'),
      },
      {
        title: 'Storing a value that could be derived',
        text: 'A `count` signal kept next to the list it counts, or a copy of the selected object kept next to the list it came from, must be updated by every method. Sooner or later one forgets, and the UI disagrees with itself. Derive it with `computed`, and select by id.',
      },
      {
        title: 'Separate flags for loading, error and data',
        text: 'Three independent signals allow eight combinations, most of them wrong. Resetting them carefully at the start of each request only hides the problem. Use one signal with a status union, so each state carries exactly the data it needs.',
      },
      {
        title: 'Exposing the writable signal',
        text: 'A public `readonly items = signal(...)` lets any component call `items.set(...)`, bypassing the store’s methods and any rules they enforce. Keep the writable signal private and expose `asReadonly()`.',
      },
      {
        title: 'Providing a shared store again on a component',
        text: 'Adding a root store to a component’s `providers` creates a new instance for that component and its children. Their changes then go to a private copy that the rest of the app never sees. Remove the component provider when the state is meant to be shared.',
      },
    ],
    api: [
      {
        name: 'signal',
        signature: 'signal<T>(initial: T): WritableSignal<T>',
        summary: 'A writable value that notifies its dependents when it gets a new value.',
      },
      {
        name: 'computed',
        signature: 'computed<T>(fn: () => T): Signal<T>',
        summary: 'A read-only, cached value derived from other signals; recalculated lazily.',
      },
      {
        name: 'asReadonly',
        signature: 'writable.asReadonly(): Signal<T>',
        summary: 'A read-only view of the same value, without `set` or `update`.',
      },
      {
        name: 'update / set',
        signature: 'writable.update(fn: (v: T) => T) / writable.set(v: T)',
        summary: 'Replace the value; dependents are notified only if `Object.is` says it changed.',
      },
      {
        name: 'Injectable',
        signature: "@Injectable({ providedIn: 'root' })",
        summary: 'Makes a class injectable; `providedIn: root` gives one app-wide instance.',
      },
    ],
    patterns: [
      {
        title: 'A store per feature',
        text: 'State that only one feature uses can live in a store provided on that feature’s route. It is created when the user enters the feature and is shared by all of its components, without being visible elsewhere.',
        code: ts(`import { Component, inject, Injectable, signal } from '@angular/core';
import { Routes } from '@angular/router';

@Injectable() // no providedIn: the route below provides it
export class OrdersStore {
  private readonly _filter = signal('open');
  readonly filter = this._filter.asReadonly();
  showAll(): void {
    this._filter.set('all');
  }
}

@Component({ selector: 'app-order-list', template: '<p>Showing {{ store.filter() }} orders</p>' })
export class OrderListPage {
  protected readonly store = inject(OrdersStore);
}

@Component({ selector: 'app-order-detail', template: '<p>Filter kept: {{ store.filter() }}</p>' })
export class OrderDetailPage {
  protected readonly store = inject(OrdersStore);
}

export const ordersRoutes: Routes = [
  {
    path: '',
    providers: [OrdersStore], // one instance for every page in this branch
    children: [
      { path: '', component: OrderListPage },
      { path: ':id', component: OrderDetailPage },
    ],
  },
];`),
      },
      {
        title: 'Templates read the status',
        text: 'Components inject the store and switch on its status. With `@let` the state is read once, and each `@case` sees the narrowed type.',
        code: ts(`import { Component, inject, Injectable, signal } from '@angular/core';

type InboxState =
  | { status: 'loading' }
  | { status: 'ready'; unread: number }
  | { status: 'failed'; reason: string };

@Injectable({ providedIn: 'root' })
export class InboxStore {
  private readonly _state = signal<InboxState>({ status: 'loading' });
  readonly state = this._state.asReadonly();
}

@Component({
  selector: 'app-inbox-summary',
  template: \`
    @let inbox = store.state();
    @switch (inbox.status) {
      @case ('loading') { <p>Checking mail…</p> }
      @case ('ready') { <p>{{ inbox.unread }} unread</p> }
      @case ('failed') { <p role="alert">Mail unavailable: {{ inbox.reason }}</p> }
    }
  \`,
})
export class InboxSummary {
  protected readonly store = inject(InboxStore);
}`),
      },
      {
        title: 'When a state library is worth it',
        text: 'Signal services cover shared state for most apps. A library such as NgRx (Store or Signal Store) earns its learning curve when many teams share one codebase, when many features react to the same events (sign-out, switching tenants), when you want devtools that show every state change, or when dozens of stores repeat the same entity, loading and error code. Adopt it for a concrete problem, and apply it consistently.',
      },
    ],
    docs: [
      doc('Angular: Signals', 'https://angular.dev/guide/signals'),
      doc('Angular API: computed', 'https://angular.dev/api/core/computed'),
      doc(
        'Angular: Creating an injectable service',
        'https://angular.dev/guide/di/creating-injectable-service',
      ),
    ],
  },

  // ------------------------------------------------------------------ ng-testing-components
  {
    skillId: 'ng-testing-components',
    version: 1,
    versions:
      'Angular 21 and later (zoneless tests; components OnPush by default since Angular 22)',
    summary:
      'Testing a component with `TestBed`: render it, drive it through its inputs and its DOM the way a parent or a user would, and assert on what it shows and emits.',
    objectives: [
      'Configure `TestBed` for a standalone component and create a `ComponentFixture`.',
      'Query and interact with the rendered DOM through `nativeElement` and `debugElement`.',
      'Choose between `fixture.detectChanges()` and `await fixture.whenStable()` in a zoneless test.',
      'Set inputs with `componentRef.setInput` and observe outputs by subscribing to them.',
      'Replace a heavy child component and render each state of a `@defer` block on demand.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: '`TestBed` builds a small Angular environment for a test: an injector and a compiler. `TestBed.createComponent(Type)` creates the component inside a host element and returns a `ComponentFixture`, the handle you use to reach the instance, the DOM and change detection.',
      },
      {
        kind: 'paragraph',
        text: 'New projects are zoneless, and since Angular 22 components are `OnPush` by default. In a test that means nothing re-renders on its own just because time passed. Signal writes, `setInput` and template events mark the component for checking and schedule a render; the test then renders right away with `fixture.detectChanges()`, or waits for the scheduled render with `await fixture.whenStable()`.',
      },
      {
        kind: 'code',
        caption:
          'A complete component test, written as plain code so it runs here. In a project, the body sits inside `it(...)`, and the runner does the setup lines.',
        code: ts(
          `import { Component, signal } from '@angular/core';
${TEST_IMPORTS}

@Component({
  selector: 'app-like-button',
  template: '<button (click)="like()">Like</button> <span class="total">{{ likes() }}</span>',
})
export class LikeButton {
  protected readonly likes = signal(0);
  protected like(): void {
    this.likes.update((n) => n + 1);
  }
}

${TEST_SETUP}

TestBed.configureTestingModule({ imports: [LikeButton] });
const fixture = TestBed.createComponent(LikeButton);
await fixture.whenStable(); // the first render
const host = fixture.nativeElement as HTMLElement;
host.querySelector('button')!.click();
host.querySelector('button')!.click();
await fixture.whenStable(); // the render the clicks scheduled
console.log(host.querySelector('.total')!.textContent);`,
          '2',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Test behavior, not implementation. Assert on what a user or a parent can observe: rendered text, the state of controls, emitted outputs. A test that spies on a private method or checks how often a `computed` ran breaks at the next refactoring even though nothing visible changed.',
      },
    ],
    concepts: [
      {
        term: 'Testing module',
        text: '`TestBed.configureTestingModule` takes the same kind of metadata as a component: standalone components, directives and pipes go in `imports`, services and stubs in `providers`. `declarations` is only for legacy `standalone: false` components.',
      },
      {
        term: '`ComponentFixture`',
        text: '`componentInstance` is the component class instance, `componentRef` its `ComponentRef` (for `setInput`), `nativeElement` the host DOM element (typed `any`, so many tests cast it to `HTMLElement`), and `debugElement` an Angular-aware wrapper around it.',
      },
      {
        term: 'Rendering now or later',
        text: '`fixture.detectChanges()` runs change detection synchronously. `await fixture.whenStable()` waits until Angular has finished the work it scheduled, including rendering. Until the first change detection, bindings such as `{{ value() }}` have not been evaluated, so text nodes are empty.',
      },
      {
        term: 'Debug elements',
        text: '`debugElement.query(By.css(selector))` and `By.directive(Type)` find elements; `.componentInstance` on the result gives a child component. `query` is typed as `DebugElement` but returns `null` when nothing matches. `triggerEventHandler(name, event)` calls the Angular listeners bound to that event without dispatching a DOM event; `nativeElement.click()` dispatches a real one.',
      },
      {
        term: 'OnPush and plain fields',
        text: 'Assigning a plain field from the test (`fixture.componentInstance.title = ...`) does not mark an `OnPush` component dirty, so `detectChanges()` skips it and the DOM keeps the old value. Drive components through signals, `setInput` and DOM events instead.',
      },
      {
        term: 'Inputs from a test',
        text: '`fixture.componentRef.setInput(name, value)` sets an input exactly as a parent binding would and marks the component for check. It uses the public name (the alias, if there is one), works for signal and decorator inputs alike, and a required input must be set before the first change detection. A signal input has no `set` method.',
      },
      {
        term: 'Outputs from a test',
        text: 'Subscribe to an `output()` on `componentInstance` to collect what it emits. `emit` is synchronous, so values arrive right after the click that caused them, without waiting for change detection. Checking that an output did not fire is just as useful.',
      },
    ],
    examples: [
      {
        title: 'Required and aliased inputs',
        goal: 'Render a component that needs inputs, then change one and see the DOM follow.',
        code: ts(
          `import { Component, input } from '@angular/core';
${TEST_IMPORTS}

@Component({
  selector: 'app-price-tag',
  template: '<p>{{ label() }}: {{ amount() }} {{ currency() }}</p>',
})
export class PriceTag {
  readonly amount = input.required<number>();
  readonly currency = input('EUR');
  readonly label = input('Price', { alias: 'caption' });
}

${TEST_SETUP}

const fixture = TestBed.createComponent(PriceTag);
fixture.componentRef.setInput('amount', 12); // required: before the first render
fixture.componentRef.setInput('caption', 'Sale'); // the public (alias) name
fixture.detectChanges();
const shown = () => (fixture.nativeElement as HTMLElement).textContent?.trim();
console.log(shown());

fixture.componentRef.setInput('currency', 'USD');
await fixture.whenStable();
console.log(shown());`,
          'Sale: 12 EUR\nSale: 12 USD',
        ),
        steps: [
          '`amount` is required, so it is set before `detectChanges()`; the other order fails with NG0950.',
          'The label input is aliased, so the test uses `caption`, the name a parent template would bind.',
          'Changing `currency` later marks the component for check; `whenStable()` waits for that render.',
          'Nothing touches `componentInstance`: the test talks to the component as its parent does.',
        ],
      },
      {
        title: 'Clicks and outputs',
        goal: 'Check what a component emits, and that it emits nothing when locked.',
        code: ts(
          `import { Component, input, output } from '@angular/core';
${TEST_IMPORTS}
import { By } from '@angular/platform-browser';

type Vote = 'up' | 'down';

@Component({
  selector: 'app-vote-bar',
  template: \`<button class="up" (click)="cast('up')">Up</button>
    <button class="down" (click)="cast('down')">Down</button>\`,
})
export class VoteBar {
  readonly locked = input(false);
  readonly voted = output<Vote>();
  protected cast(vote: Vote): void {
    if (!this.locked()) this.voted.emit(vote);
  }
}

${TEST_SETUP}

const fixture = TestBed.createComponent(VoteBar);
const votes: Vote[] = [];
fixture.componentInstance.voted.subscribe((v) => votes.push(v));
fixture.detectChanges();

(fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.down')!.click();
fixture.debugElement.query(By.css('.up')).triggerEventHandler('click', null);

fixture.componentRef.setInput('locked', true);
fixture.detectChanges();
fixture.debugElement.query(By.css('.up')).triggerEventHandler('click', null);

console.log(votes.join(','));`,
          'down,up',
        ),
        steps: [
          'The test subscribes to `voted` before interacting, like a parent listening with `(voted)`.',
          'A native `click()` and `triggerEventHandler` both reach the `(click)` listener; each emits once.',
          'After `locked` is set, the third click runs the handler, but the guard stops the emit.',
          'The assertion is on the emitted values, in order: `down`, then `up`, and nothing for the locked click.',
        ],
      },
      {
        title: 'Replacing a heavy child',
        goal: 'Test a page without rendering its map widget, and check what the page passes to it.',
        code: ts(
          `import { Component, input } from '@angular/core';
${TEST_IMPORTS}
import { By } from '@angular/platform-browser';

@Component({ selector: 'app-map-widget', template: '<canvas></canvas>' })
export class MapWidget {
  readonly pins = input<readonly string[]>([]);
}

@Component({ selector: 'app-map-widget', template: '' })
export class MapWidgetStub {
  readonly pins = input<readonly string[]>([]);
}

@Component({
  selector: 'app-store-locator',
  imports: [MapWidget],
  template: '<h2>Our stores</h2><app-map-widget [pins]="cities" />',
})
export class StoreLocator {
  protected readonly cities = ['Oslo', 'Lyon'];
}

${TEST_SETUP}

TestBed.overrideComponent(StoreLocator, {
  remove: { imports: [MapWidget] },
  add: { imports: [MapWidgetStub] },
});
const fixture = TestBed.createComponent(StoreLocator);
fixture.detectChanges();
const stub = fixture.debugElement.query(By.directive(MapWidgetStub)).componentInstance as MapWidgetStub;
console.log(stub.pins().join(' + '));`,
          'Oslo + Lyon',
        ),
        steps: [
          '`overrideComponent` changes `StoreLocator`’s metadata for this test only: the real widget is removed from its imports and the stub added.',
          'The stub has the same selector and the same `pins` input, so the parent’s template binds to it unchanged.',
          '`By.directive(MapWidgetStub)` finds the stub’s element, and `componentInstance` exposes its inputs.',
          'The test proves what the page passes down without loading a canvas or a mapping library.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Reading the DOM right after a change',
        text: 'In a zoneless test, a click or a signal write updates state immediately but only schedules the render. Reading the DOM on the next line sees the old content, and an element inside an `@if` that just became true is still `null`. Await `fixture.whenStable()` (or call `fixture.detectChanges()`) first.',
        wrong: fragment(
          'typescript',
          `button.click();
expect(host.querySelector('.error')!.textContent).toContain('Required'); // still null`,
        ),
        right: fragment(
          'typescript',
          `button.click();
await fixture.whenStable();
expect(host.querySelector('.error')!.textContent).toContain('Required');`,
        ),
      },
      {
        title: 'Setting a required input too late',
        text: 'The first change detection reads every input. If a required input has no value yet, Angular throws NG0950. Call `setInput` for required inputs before the first `detectChanges()` or `whenStable()`.',
      },
      {
        title: 'Writing to the component instance',
        text: 'Assigning a plain field has no effect on an `OnPush` component’s next render, and a signal input cannot be assigned or `set` at all. Use `componentRef.setInput` for inputs, and the DOM for user actions. A `model()` input is the exception: it is writable, so `set` works on it too.',
      },
      {
        title: 'Using the class property name of an aliased input',
        text: "`setInput` resolves names the way templates do, so an input declared as `input(0, { alias: 'pageSize' })` must be set as `pageSize`. Passing the property name fails at runtime with NG0303, even though it compiles.",
      },
      {
        title: 'Asserting on internals',
        text: 'Expecting a private method to have been called, or a signal to have a certain type, ties the test to today’s implementation. Assert on rendered output, emitted values and control states, and the test will survive a rewrite that keeps the behavior.',
      },
    ],
    api: [
      {
        name: 'TestBed.configureTestingModule',
        signature: 'configureTestingModule({ imports?, providers?, deferBlockBehavior? })',
        summary: 'Sets up the testing environment for the current test.',
      },
      {
        name: 'TestBed.createComponent',
        signature: 'createComponent<T>(type: Type<T>): ComponentFixture<T>',
        summary: 'Creates the component in a host element; synchronous.',
      },
      {
        name: 'fixture.detectChanges / whenStable',
        signature: 'detectChanges(): void / whenStable(): Promise<any>',
        summary: 'Render now, or wait until scheduled rendering and other pending work is done.',
      },
      {
        name: 'componentRef.setInput',
        signature: 'setInput(name: string, value: unknown): void',
        summary: 'Sets an input by its public name, as a parent binding would.',
      },
      {
        name: 'debugElement.query',
        signature: 'query(By.css(selector) | By.directive(Type)): DebugElement',
        summary: 'Finds the first matching element (or `null`); `queryAll` returns every match.',
      },
      {
        name: 'TestBed.overrideComponent',
        signature: 'overrideComponent(Type, { set? | add? | remove? })',
        summary: 'Changes a component’s metadata (imports, providers, template) for one test.',
      },
      {
        name: 'fixture.getDeferBlocks',
        signature: 'getDeferBlocks(): Promise<DeferBlockFixture[]>',
        summary: 'The `@defer` blocks in the view; `render(DeferBlockState.X)` shows a state.',
      },
    ],
    patterns: [
      {
        title: 'Rendering each state of a `@defer` block',
        text: 'With `DeferBlockBehavior.Manual`, triggers never fire on their own, so the test decides which state is on screen: placeholder, loading, complete or error.',
        code: ts(
          `import { Component } from '@angular/core';
import { DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';

@Component({
  selector: 'app-review-list',
  template: \`@defer (on viewport) { <p>5 reviews</p> }
    @placeholder { <p>Reviews below</p> }
    @loading { <p>Fetching reviews</p> }\`,
})
export class ReviewList {}

${TEST_SETUP}

TestBed.configureTestingModule({ deferBlockBehavior: DeferBlockBehavior.Manual });
const fixture = TestBed.createComponent(ReviewList);
fixture.detectChanges();
const shown = () => (fixture.nativeElement as HTMLElement).textContent?.trim();
console.log(shown());

const [reviews] = await fixture.getDeferBlocks();
await reviews.render(DeferBlockState.Loading);
console.log(shown());
await reviews.render(DeferBlockState.Complete);
console.log(shown());`,
          'Reviews below\nFetching reviews\n5 reviews',
        ),
      },
      {
        title: 'Drive the component like a user',
        text: 'Type into inputs by setting `value` and dispatching an `input` event, click real buttons, then await `whenStable()` and read the DOM. Tests written this way also catch template mistakes, such as a handler bound to the wrong element, that tests calling methods directly would miss.',
      },
    ],
    docs: [
      doc(
        'Angular: Basics of testing components',
        'https://angular.dev/guide/testing/components-basics',
      ),
      doc(
        'Angular: Component testing scenarios',
        'https://angular.dev/guide/testing/components-scenarios',
      ),
      doc('Angular API: ComponentFixture', 'https://angular.dev/api/core/testing/ComponentFixture'),
      doc(
        'Angular API: DeferBlockFixture',
        'https://angular.dev/api/core/testing/DeferBlockFixture',
      ),
    ],
  },

  // ------------------------------------------------------------------ ng-testing-services
  {
    skillId: 'ng-testing-services',
    version: 1,
    versions: 'Angular 21 and later (zoneless tests, functional providers)',
    summary:
      'Testing the non-visual parts of an Angular app: services through the test injector, HTTP code against a backend the test controls, routes with `RouterTestingHarness`, and choosing between unit and integration tests.',
    objectives: [
      'Get services from the test injector with `TestBed.inject`, and register test-only providers.',
      'Replace a dependency with a typed stub using `useValue` or `useClass`.',
      'Test HTTP code with `provideHttpClientTesting` and `HttpTestingController`, including error responses.',
      'Navigate real routes, guards and route-bound inputs with `RouterTestingHarness`.',
      'Run scheduled effects with `TestBed.tick()`, and use timer tools that work without Zone.js.',
      'Decide what belongs in a unit test and what in an integration test.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: "Each test gets a fresh injector: the runner resets `TestBed` between tests, so even `providedIn: 'root'` services start clean. Within one test, `TestBed.inject(Token)` always returns the same instance, created on first use together with its dependencies.",
      },
      {
        kind: 'paragraph',
        text: 'The central technique is replacing dependencies. A provider passed to `configureTestingModule` wins over the default for every consumer in that test, so the service under test talks to a stub instead of the network, the clock or the storage.',
      },
      {
        kind: 'code',
        caption: 'A service test with a typed stub for its dependency.',
        code: ts(
          `import { inject, Injectable } from '@angular/core';
${TEST_IMPORTS}

@Injectable({ providedIn: 'root' })
export class ExchangeRates {
  rate(currency: string): number {
    throw new Error(\`would call a live API for \${currency}\`);
  }
}

@Injectable({ providedIn: 'root' })
export class FareCalculator {
  private readonly rates = inject(ExchangeRates);
  inCurrency(euros: number, currency: string): number {
    return Math.round(euros * this.rates.rate(currency) * 100) / 100;
  }
}

${TEST_SETUP}

// Typed against the real class, so a wrong return type is a compile error.
const fakeRates: Pick<ExchangeRates, 'rate'> = { rate: (c) => (c === 'USD' ? 1.1 : 1) };
TestBed.configureTestingModule({ providers: [{ provide: ExchangeRates, useValue: fakeRates }] });

const calculator = TestBed.inject(FareCalculator);
console.log(calculator.inCurrency(20, 'USD'), calculator.inCurrency(20, 'EUR'));`,
          '22 20',
        ),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: "`useValue` is typed `any`, so an untyped stub object is never checked against the class it replaces. Declaring the stub with a type such as `Pick<RealService, 'method'>` makes the compiler catch a stub that no longer matches.",
      },
    ],
    concepts: [
      {
        term: '`TestBed.inject`',
        text: 'Returns the instance for a token from the test’s root injector. A service that is `@Injectable()` without `providedIn` must first be listed in `providers`, just as in the app; `imports` is for components, directives, pipes and NgModules.',
      },
      {
        term: '`useValue` and `useClass`',
        text: '`useValue` hands out the object you pass. `useClass` lets the injector create one instance of a fake class; injecting the original token again returns that same instance, so the test can read counters or recorded calls from it.',
      },
      {
        term: 'Component providers come first',
        text: 'A component that lists a service in its own `providers` gets it from its element injector, which is asked before the test’s root injector. A stub in `configureTestingModule` never reaches it; override the component’s providers with `TestBed.overrideComponent(Type, { set: { providers: [...] } })`.',
      },
      {
        term: 'Testing HTTP',
        text: '`provideHttpClient()` gives the real `HttpClient`; `provideHttpClientTesting()`, listed after it, swaps the backend for one that records requests. `HttpTestingController` finds them (`expectOne`, `match`), answers them (`flush`, with an error status to test failures) and checks that none are left (`verify`). `HttpClient` observables are cold: a request is sent only when something subscribes.',
      },
      {
        term: '`RouterTestingHarness`',
        text: '`await RouterTestingHarness.create()` renders a root `<router-outlet>`; `await harness.navigateByUrl(url, Type?)` runs a real navigation with guards and resolvers and returns the routed component. Configure the router with the same features as the app, for example `withComponentInputBinding()` if pages read route parameters as inputs.',
      },
      {
        term: 'Effects and time',
        text: 'Effects are scheduled, not run at the moment a signal changes. `TestBed.tick()` runs pending work, including effects, once with the latest values; it does not advance timers. `fakeAsync`, `tick(ms)` and `flush()` from `@angular/core/testing` need Zone.js; in a zoneless project use the runner’s fake timers (for example `vi.useFakeTimers()` in Vitest) or await real time.',
      },
      {
        term: 'Unit versus integration',
        text: 'A unit test checks one class with its collaborators replaced: fast, precise, cheap to keep. An integration test renders several real pieces together (pages, child components, the router) and fakes only the edges such as HTTP: more confidence in the wiring, but slower and broken by changes anywhere. Put many cases in unit tests and keep a few integration tests for the important flows.',
      },
    ],
    examples: [
      {
        title: 'An HTTP service, success and failure',
        goal: 'Check the request a service sends, what it makes of the response, and how it reports a server error.',
        code: ts(
          `import { HttpClient, HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { inject, Injectable } from '@angular/core';
${TEST_IMPORTS}
import { map } from 'rxjs';

interface DayForecast {
  readonly day: string;
  readonly high: number;
}

@Injectable({ providedIn: 'root' })
export class ForecastApi {
  private readonly http = inject(HttpClient);
  warmestDay(city: string) {
    return this.http
      .get<DayForecast[]>('/api/forecast', { params: { city } })
      .pipe(map((days) => days.reduce((a, b) => (b.high > a.high ? b : a)).day));
  }
}

${TEST_SETUP}

TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
const backend = TestBed.inject(HttpTestingController);
const api = TestBed.inject(ForecastApi);

api.warmestDay('Lisbon').subscribe((day) => console.log('warmest:', day));
const req = backend.expectOne((r) => r.url === '/api/forecast');
console.log(req.request.method, req.request.params.get('city'));
req.flush([
  { day: 'Mon', high: 19 },
  { day: 'Tue', high: 24 },
]);

api.warmestDay('Oslo').subscribe({
  error: (e: HttpErrorResponse) => console.log('failed:', e.status),
});
backend
  .expectOne((r) => r.url === '/api/forecast')
  .flush('maintenance', { status: 503, statusText: 'Service Unavailable' });

backend.verify();`,
          'GET Lisbon\nwarmest: Tue\nfailed: 503',
        ),
        steps: [
          'Subscribing sends the request; nothing is delivered until the test calls `flush`.',
          'A string given to `expectOne` must equal the whole URL including the query string, so a predicate on `r.url` is simpler when there are parameters.',
          'Flushing a body runs the service’s `map`, and the subscriber logs `Tue`.',
          'Flushing with status 503 makes `HttpClient` emit an `HttpErrorResponse`, so the error path is tested without a server.',
          '`verify()` fails if any request was left unanswered, which catches requests the test did not expect.',
        ],
      },
      {
        title: 'Routes, guards and route inputs',
        goal: 'Check that a guard redirects signed-out users, and that a signed-in user sees the routed page with its parameter.',
        code: ts(
          `import { Component, inject, Injectable, input, signal } from '@angular/core';
${TEST_IMPORTS}
import { provideLocationMocks } from '@angular/common/testing';
import { provideRouter, Router, withComponentInputBinding, type Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

@Injectable({ providedIn: 'root' })
export class Session {
  readonly signedIn = signal(false);
}

@Component({ selector: 'app-profile', template: '<h1>Profile of {{ handle() }}</h1>' })
export class ProfilePage {
  readonly handle = input('');
}

@Component({ selector: 'app-sign-in', template: '<h1>Please sign in</h1>' })
export class SignInPage {}

export const routes: Routes = [
  {
    path: 'profiles/:handle',
    component: ProfilePage,
    canActivate: [() => inject(Session).signedIn() || inject(Router).parseUrl('/sign-in')],
  },
  { path: 'sign-in', component: SignInPage },
];

${TEST_SETUP}

TestBed.configureTestingModule({
  // provideLocationMocks keeps the browser's real history out of the test.
  providers: [provideRouter(routes, withComponentInputBinding()), provideLocationMocks()],
});
const harness = await RouterTestingHarness.create();

await harness.navigateByUrl('/profiles/mira');
console.log(TestBed.inject(Router).url, '|', harness.routeNativeElement?.textContent);

TestBed.inject(Session).signedIn.set(true);
const page = await harness.navigateByUrl('/profiles/mira', ProfilePage);
console.log(page.handle(), '|', harness.routeNativeElement?.textContent);`,
          '/sign-in | Please sign in\nmira | Profile of mira',
        ),
        steps: [
          'The routes are the real ones; only the session state is set by the test.',
          'Signed out, the guard returns a `UrlTree`, so the router cancels the navigation and goes to `/sign-in`.',
          'Signed in, `navigateByUrl(url, ProfilePage)` returns the routed instance (and fails if a different component was routed).',
          '`withComponentInputBinding()` is what turns `:handle` into the `handle` input; without it the input keeps its default.',
        ],
      },
      {
        title: 'Effects run when the test says so',
        goal: 'Test a service whose effect saves the latest value.',
        code: ts(
          `import { effect, Injectable, signal } from '@angular/core';
${TEST_IMPORTS}

@Injectable({ providedIn: 'root' })
export class DraftAutosave {
  readonly text = signal('');
  readonly writes: string[] = [];
  constructor() {
    effect(() => {
      this.writes.push(this.text());
    });
  }
}

${TEST_SETUP}

const autosave = TestBed.inject(DraftAutosave);
autosave.text.set('Hel');
autosave.text.set('Hello');
console.log(autosave.writes.length);
TestBed.tick();
console.log(autosave.writes.join(','));`,
          '0\nHello',
        ),
        steps: [
          'Creating the service schedules its effect; the two writes happen before it ever runs.',
          'So the first log shows that nothing was saved yet.',
          '`TestBed.tick()` runs the effect once, with the current value `Hello`; the intermediate `Hel` is never seen.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Only `provideHttpClientTesting()`',
        text: 'The testing provider replaces the backend but does not provide `HttpClient` itself, so injecting a service that uses it fails with a `NullInjectorError`. List `provideHttpClient()` first, then `provideHttpClientTesting()`.',
        right: fragment(
          'typescript',
          'providers: [provideHttpClient(), provideHttpClientTesting()]',
        ),
      },
      {
        title: 'Expecting a request nobody subscribed to',
        text: 'Calling a method that returns an `HttpClient` observable only builds the request. Until something subscribes, the testing backend sees nothing and `expectOne` reports that no request was found. Subscribe first, then expect and flush.',
      },
      {
        title: 'Untyped stubs',
        text: 'A `useValue` object returning a string where the real method returns a number compiles, and the test may pass for the wrong reason. Give stubs a type derived from the real class so they break when the class changes.',
      },
      {
        title: 'Stubbing a service the component provides itself',
        text: 'If the component has `providers: [Clock]`, a `Clock` stub in the testing module is never used: the component’s own injector answers first. Override the component’s providers instead.',
        right: fragment(
          'typescript',
          `TestBed.overrideComponent(Dashboard, {
  set: { providers: [{ provide: Clock, useValue: fakeClock }] },
});`,
        ),
      },
      {
        title: 'Router tests that drift from the app',
        text: 'A test that calls `provideRouter(routes)` without the features the app uses (input binding, title strategy, preloading) can fail, or pass, for reasons that have nothing to do with the app. Export the router features from one place and use them in both.',
      },
    ],
    api: [
      {
        name: 'TestBed.inject',
        signature: 'inject<T>(token: ProviderToken<T>): T',
        summary: 'The instance for a token from the test injector; created on first use.',
      },
      {
        name: 'provideHttpClientTesting',
        signature: 'provideHttpClientTesting(): Provider[]',
        summary:
          'Replaces the HTTP backend with one the test controls; use after `provideHttpClient()`.',
      },
      {
        name: 'HttpTestingController',
        signature: 'expectOne(match) / match(match) / expectNone(match) / verify()',
        summary: 'Finds recorded requests and checks that none are left open.',
      },
      {
        name: 'TestRequest.flush',
        signature: 'flush(body, { status?, statusText?, headers? })',
        summary: 'Answers a request; a non-2xx status produces an `HttpErrorResponse`.',
      },
      {
        name: 'RouterTestingHarness',
        signature: 'await RouterTestingHarness.create(); await harness.navigateByUrl(url, Type?)',
        summary: 'Runs real navigations in a test and exposes the routed component and element.',
      },
      {
        name: 'TestBed.tick',
        signature: 'TestBed.tick(): void',
        summary:
          'Runs pending Angular work such as effects and change detection; does not move time.',
      },
    ],
    patterns: [
      {
        title: 'One router configuration for app and tests',
        text: 'Export the routes and the router features from the app, and build the test’s `provideRouter` from the same exports. A route test then fails only when the app would.',
        code: ts(`import { ApplicationConfig } from '@angular/core';
import { provideRouter, Routes, withComponentInputBinding } from '@angular/router';

// app.routes.ts: the single source for routes and router features
export const routes: Routes = [];
export const routerFeatures = [withComponentInputBinding()];

// app.config.ts (a route test calls the same provideRouter line)
export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes, ...routerFeatures)],
};`),
      },
      {
        title: '`verify()` after every HTTP test',
        text: 'Calling `httpMock.verify()` in an `afterEach` catches requests a test forgot to answer, such as a second request a page sends on startup. An unanswered request usually means an untested code path.',
      },
      {
        title: 'Many unit tests, a few flows',
        text: 'Pricing rules, validators and stores get thorough unit tests. A handful of integration tests render the main flows (sign in, place an order) with the real router and child components, and fake only HTTP. End-to-end tests against a deployed backend stay rarer still.',
      },
    ],
    docs: [
      doc('Angular: Testing services', 'https://angular.dev/guide/testing/services'),
      doc('Angular: Testing HTTP requests', 'https://angular.dev/guide/http/testing'),
      doc(
        'Angular API: RouterTestingHarness',
        'https://angular.dev/api/router/testing/RouterTestingHarness',
      ),
    ],
  },

  // ------------------------------------------------------------------ ng-architecture
  {
    skillId: 'ng-architecture',
    version: 1,
    versions: 'Angular 20 and later (standalone, `@defer`, signals; OnPush by default since 22)',
    summary:
      'Structuring an Angular app so it can grow: feature folders, container and presentational components, lazy routes and `@defer` blocks for a small initial bundle, signals for cheap updates, and the tools for finding what is slow or broken.',
    objectives: [
      'Organize code into feature folders, and use `shared/` and `core/` only for what truly belongs there.',
      'Split components into containers that own data and presentational components that use inputs and outputs.',
      'Keep the initial bundle small with lazy routes and `@defer` blocks, choosing a suitable trigger.',
      'Avoid repeated work with `computed`, stable `track` keys and immutable updates.',
      'Debug a running app with the `ng` console helpers, the error reference and Angular DevTools.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Architecture in an Angular app comes down to two questions: where does code live, and when is it loaded. A feature-based layout answers the first; lazy routes and deferrable views answer the second.',
      },
      {
        kind: 'list',
        items: [
          '`features/orders/`: everything the orders feature needs, its routes, pages, components, store and API service. A component used only here stays here.',
          '`shared/`: generic building blocks that know nothing about any feature, such as a button, a date pipe or a tooltip directive. Move code here only when a second feature needs it.',
          '`core/`: things the app needs exactly once, such as authentication, interceptors, error handling and the layout shell. It is a folder convention; there is no `CoreModule` to import any more.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Inside a feature, split components by responsibility. A container (smart) component, usually the routed page, injects services and owns the state. Presentational components receive data through inputs and report what the user did through outputs. They never fetch, so they can be reused with other data and tested with a plain input.',
      },
      {
        kind: 'code',
        caption:
          'A container that owns the state, and a presentational table that only renders and reports.',
        code: ts(`import { Component, computed, input, output, signal } from '@angular/core';

export interface Ticket {
  readonly id: number;
  readonly title: string;
  readonly open: boolean;
}

@Component({
  selector: 'app-ticket-table',
  template: \`
    @for (t of tickets(); track t.id) {
      <div>
        {{ t.title }}
        <button type="button" [disabled]="!t.open" (click)="resolved.emit(t.id)">Resolve</button>
      </div>
    } @empty {
      <p>No tickets</p>
    }
  \`,
})
export class TicketTable {
  readonly tickets = input.required<readonly Ticket[]>();
  readonly resolved = output<number>();
}

@Component({
  selector: 'app-tickets-page',
  imports: [TicketTable],
  template: \`
    <p>{{ openCount() }} open</p>
    <app-ticket-table [tickets]="tickets()" (resolved)="resolve($event)" />
  \`,
})
export class TicketsPage {
  protected readonly tickets = signal<readonly Ticket[]>([
    { id: 1, title: 'Printer offline', open: true },
    { id: 2, title: 'New laptop', open: false },
  ]);
  protected readonly openCount = computed(() => this.tickets().filter((t) => t.open).length);

  protected resolve(id: number): void {
    this.tickets.update((list) => list.map((t) => (t.id === id ? { ...t, open: false } : t)));
  }
}`),
      },
      {
        kind: 'paragraph',
        text: 'Data flows down, events flow up: the table cannot change its input, it only emits `resolved`. The page updates its signal immutably, and the new array flows back down. If nobody listens to the output, nothing changes.',
      },
    ],
    concepts: [
      {
        term: 'Lazy routes',
        text: 'A route with `component: AdminPage` and a static import puts that page, and everything it uses, in the initial bundle. `loadComponent: () => import(...)` or `loadChildren` (for a feature’s route array) turns it into a separate chunk that is downloaded only when someone navigates there.',
      },
      {
        term: 'Deferrable views',
        text: '`@defer` splits out the standalone components, directives and pipes used inside the block, provided nothing else in the file references them eagerly, and loads them when a trigger fires. Until then the `@placeholder` is shown. Unlike `@if`, it changes what is downloaded, not just what is rendered.',
      },
      {
        term: 'Triggers',
        text: 'Without a trigger a block uses `on idle`. Others: `on viewport` (scrolled into view), `on interaction` and `on hover` (the user reaches for it), `on immediate`, `on timer(2s)` and `when condition`. Several can be combined, and the first one to fire wins. `prefetch on ...` downloads the code earlier than it renders. Viewport, interaction and hover watch the placeholder unless you pass a template reference, such as `on hover(helpIcon)`.',
      },
      {
        term: 'Sub-blocks',
        text: '`@placeholder (minimum 300ms)` is shown before the trigger; `@loading (after 100ms; minimum 400ms)` while the chunk downloads, only if it takes longer than `after` and then for at least `minimum`, which avoids flicker; `@error` if loading fails. `after` belongs only to `@loading`.',
      },
      {
        term: 'Cheap change detection',
        text: 'Components are `OnPush` by default, and signals tell Angular exactly which views to check. Keep it cheap: replace expensive function calls in templates with `computed` (cached until a source changes), give `@for` a stable `track` key such as `item.id` so refreshed data reuses DOM elements, and update signals immutably.',
        code: ts(
          `import { computed, signal } from '@angular/core';

let sorts = 0;
const scores = signal([72, 95, 64]);
const leaderboard = computed(() => {
  sorts++;
  return [...scores()].sort((a, b) => b - a);
});

leaderboard();
leaderboard();
console.log(sorts, leaderboard()[0]);
scores.update((s) => [...s, 99]);
scores.update((s) => [...s, 50]);
console.log(sorts);
console.log(leaderboard()[0], sorts);`,
          '1 95\n1\n99 2',
        ),
      },
      {
        term: 'Provider scope',
        text: 'A provider is visible to the injector it is registered in and that injector’s descendants. Siblings cannot see each other’s component providers, and a plain `@Injectable()` must be provided somewhere. Put state where every consumer is below it: a common parent, the feature route, or root.',
      },
    ],
    syntax: [
      {
        title: 'A deferrable view with every sub-block',
        code: html(`@defer (on viewport; prefetch on idle) {
  <app-sales-chart />
} @placeholder (minimum 300ms) {
  <div class="chart-skeleton"></div>
} @loading (after 100ms; minimum 400ms) {
  <p>Loading chart…</p>
} @error {
  <p>The chart could not be loaded.</p>
}`),
      },
    ],
    examples: [
      {
        title: 'A heavy widget below the fold',
        goal: 'Keep a chart and its library out of the product page’s initial load without a layout jump.',
        code: ts(`import { Component } from '@angular/core';

// In a real app this lives in its own file, so the compiler can split it out.
@Component({ selector: 'app-price-history', template: '<svg width="600" height="240"></svg>' })
export class PriceHistory {}

@Component({
  selector: 'app-product-page',
  imports: [PriceHistory],
  template: \`
    <h1>Trail shoes</h1>
    @defer (on viewport; prefetch on idle) {
      <app-price-history />
    } @placeholder {
      <div style="height: 240px">Price history</div>
    } @loading (after 150ms; minimum 300ms) {
      <p>Loading chart…</p>
    }
  \`,
})
export class ProductPage {}`),
        steps: [
          '`on viewport` renders the chart when its placeholder scrolls into view; the placeholder is the element being watched.',
          '`prefetch on idle` downloads the chunk as soon as the browser is idle, so scrolling down rarely waits.',
          'The placeholder has the chart’s height, so the page does not shift when the chart arrives.',
          '`@loading` appears only if loading takes over 150 ms, and then stays at least 300 ms.',
          'The deferral works only if `PriceHistory` is used nowhere else in the page’s file outside the block.',
        ],
      },
      {
        title: 'Splitting the route table',
        goal: 'Load each feature only when it is visited.',
        code: fragment(
          'typescript',
          `import { Routes } from '@angular/router';
import { HomePage } from './home/home-page'; // the first screen stays eager

export const routes: Routes = [
  { path: '', component: HomePage },
  {
    path: 'reports',
    loadComponent: () => import('./features/reports/reports-page').then((m) => m.ReportsPage),
  },
  {
    path: 'settings',
    loadChildren: () => import('./features/settings/settings.routes').then((m) => m.settingsRoutes),
  },
];`,
        ),
        steps: [
          'Only `HomePage` is imported statically, because users see it first.',
          'The dynamic `import()` calls become separate chunks; the bundler follows them automatically.',
          '`loadChildren` hands a whole feature (its own route array and providers) to the router at once.',
          'If the lazy file uses a default export, the `.then((m) => ...)` step can be left out.',
          'If the build reports a budget warning, look for static imports of pages most users never open.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Moving everything to `shared/`',
        text: 'A component that knows about orders, or one only the orders pages use, belongs in the orders feature. A `shared/` folder full of feature code couples every feature to every other and defeats lazy loading.',
      },
      {
        title: 'Hiding with `@if` to save bytes',
        text: '`@if` decides what is rendered, but the component’s code is still in the bundle. To delay the download, use `@defer`. And a dependency that is also used outside the block in the same template stays eager, so the block saves nothing.',
      },
      {
        title: 'Tracking by object identity',
        text: '`track item` treats every freshly loaded object as a new item, so a refresh destroys and recreates every row. Track by a stable key such as `item.id`; `$index` is only right for static lists.',
        wrong: html('@for (row of rows(); track row) { <app-row [row]="row" /> }'),
        right: html('@for (row of rows(); track row.id) { <app-row [row]="row" /> }'),
      },
      {
        title: 'Expensive functions in templates',
        text: 'A call such as `{{ summarize(orders()) }}` runs every time the component is checked. Move it into a `computed` and read that instead; computing once in `ngOnInit` would miss later changes.',
      },
      {
        title: 'Raising the budget instead of finding the cause',
        text: 'A bundle budget warning is a signal, not noise. Before raising the limit, look for eagerly imported routes, large libraries used on one page and widgets that could be deferred.',
      },
    ],
    api: [
      {
        name: 'loadComponent / loadChildren',
        signature: "loadComponent: () => import('./page')",
        summary: 'Lazy-load a routed component or a feature’s routes as a separate chunk.',
      },
      {
        name: '@defer',
        signature:
          '@defer (on idle | viewport | interaction | hover | immediate | timer(t); when cond)',
        summary:
          'Loads the block’s standalone dependencies lazily and renders them on the trigger.',
      },
      {
        name: 'ng.getComponent',
        signature: 'ng.getComponent(element)',
        summary: 'Development builds only: the component instance that owns an element (try `$0`).',
      },
      {
        name: 'ng.applyChanges',
        signature: 'ng.applyChanges(component)',
        summary: 'Development builds only: marks a component for check and runs change detection.',
      },
    ],
    patterns: [
      {
        title: 'Debugging a running app',
        text: 'In a development build, select an element in the browser’s Elements panel and run `ng.getComponent($0)` in the console to inspect its component. Every `NGxxxx` error code has a page on angular.dev/errors with the cause and the fix (NG0100, for example, is a binding that changed after it was checked). The Angular DevTools profiler records each change detection cycle and the time spent per component, which shows what is checked too often.',
      },
      {
        title: 'Budgets as guardrails',
        text: 'Keep the initial-bundle budget in `angular.json` tight and treat a warning as a review item. Combined with lazy features and deferred widgets, it keeps start-up time from creeping up release after release.',
      },
      {
        title: 'Feature state on the route',
        text: 'A store used by one feature goes in that feature route’s `providers`. It is created with the feature, shared by its pages, and invisible to the rest of the app. If the header suddenly needs it, that is the sign it belongs in root.',
      },
    ],
    docs: [
      doc('Angular: Deferred loading with @defer', 'https://angular.dev/guide/templates/defer'),
      doc('Angular: Define routes', 'https://angular.dev/guide/routing/define-routes'),
      doc('Angular coding style guide', 'https://angular.dev/style-guide'),
      doc('Angular DevTools', 'https://angular.dev/tools/devtools'),
    ],
  },

  // ------------------------------------------------------------------ ng-security-a11y
  {
    skillId: 'ng-security-a11y',
    version: 1,
    versions: 'Angular 20 and later (functional guards and interceptors)',
    summary:
      'How Angular protects against cross-site scripting and where that protection ends, how to build authentication with functional guards and interceptors without trusting the browser, and how to make components work with a keyboard and a screen reader.',
    objectives: [
      'Explain how interpolation, `[innerHTML]` and URL bindings are escaped or sanitized, and why `bypassSecurityTrust…` is dangerous.',
      'Attach credentials to API requests with a functional interceptor, and only for your own API.',
      'Write guards that return `true`, a `UrlTree` or a `RedirectCommand`, and keep real authorization on the server.',
      'Bind ARIA state with `[attr.…]`, and prefer native elements for interactive controls.',
      'Manage focus and announcements when content changes without a page load.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Angular treats every bound value as untrusted. Interpolation and `[textContent]` insert text, so markup inside data is shown as characters and never parsed. Bindings that do interpret their value are sanitized for their context.',
      },
      {
        kind: 'list',
        items: [
          'HTML: `[innerHTML]` parses the string and removes scripts, event-handler attributes such as `onerror`, and other dangerous markup.',
          'URL: `[href]` and similar bindings keep `https:`, `mailto:` and relative URLs, but prefix dangerous schemes such as `javascript:` with `unsafe:`, which makes the link inert.',
          'Resource URL: values that load code, such as `<iframe [src]>`, are rejected unless you explicitly mark them as trusted.',
        ],
      },
      {
        kind: 'code',
        caption: 'The same untrusted data in three bindings.',
        code: ts(`import { Component } from '@angular/core';

@Component({
  selector: 'app-guest-comment',
  template: \`
    <p>{{ body }}</p>
    <div [innerHTML]="body"></div>
    <a [href]="homepage">Website</a>
  \`,
})
export class GuestComment {
  // Imagine both values came from another user.
  protected readonly body = '<em>Nice!</em><img src="x" onerror="alert(1)">';
  protected readonly homepage = 'javascript:alert(document.cookie)';
}`),
      },
      {
        kind: 'paragraph',
        text: 'The paragraph shows the tags literally. The `div` renders the emphasis and the image, but without the `onerror` handler. The link’s `href` becomes `unsafe:javascript:...`, and Angular logs a warning in development. `DomSanitizer.bypassSecurityTrustHtml`, `...Url` and `...ResourceUrl` switch this protection off for one value. They exist for values you fully control; passing user content through them turns Angular’s protection into an XSS hole.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Add a Content Security Policy for defense in depth. With a nonce-based policy, put the per-response nonce on the root element (`<app-root ngCspNonce="...">`) or provide the `CSP_NONCE` token, and Angular adds it to the styles it inserts. Trusted Types (`require-trusted-types-for \'script\'`) make the browser reject raw strings written to sinks such as `innerHTML`, while Angular’s sanitized values still pass.',
      },
      {
        kind: 'paragraph',
        text: 'Authentication follows one rule: the browser belongs to the user, who can change any client code and call the API with any tool. Guards and hidden buttons decide what the UI shows; the server must check identity and permissions on every request.',
      },
    ],
    concepts: [
      {
        term: 'Trusting a value',
        text: 'A `bypassSecurityTrust…` call is a promise that the value is safe. Make it only for values you built from fixed parts and strictly validated input, for example a known video origin plus an id that matches `^[a-z0-9-]+$`. Never for HTML or URLs typed by users.',
      },
      {
        term: 'Functional interceptors',
        text: 'An `HttpInterceptorFn` receives the request and `next`. Requests are immutable, so it calls `req.clone({ setHeaders: {...} })` and passes the copy on. Register interceptors with `provideHttpClient(withInterceptors([...]))`; they run in the order listed and can use `inject()`.',
      },
      {
        term: 'Tokens and cookies',
        text: 'Attach a bearer token only to requests for your own API’s origin; otherwise every third-party API you call receives your users’ tokens. If the session is an HttpOnly cookie on another subdomain, `withCredentials: true` makes the browser send it, and injected scripts cannot read it.',
      },
      {
        term: 'Guard results',
        text: 'A `CanActivateFn` returns `true` to continue, `false` to cancel, a `UrlTree` (from `router.createUrlTree` or `router.parseUrl`) or a `RedirectCommand` to redirect, either directly or as an Observable or Promise. Returning a redirect is preferred over calling `router.navigate` inside the guard.',
      },
      {
        term: 'Token refresh',
        text: 'When an access token expires, several requests can fail with 401 at once. The interceptor should start one refresh, let the other failed requests wait for it, then retry them with the new token, and it must not try to refresh the refresh request itself.',
      },
      {
        term: 'Native elements first',
        text: 'A `<button>` is focusable, activates with Enter and Space, and is announced as a button; a `<a href>` does the same for navigation. A clickable `div` has none of this. Every input needs a label: `<label for>` (visually hidden if needed) or `aria-label`; a placeholder disappears while typing and is not a dependable name.',
      },
      {
        term: 'ARIA bindings',
        text: 'ARIA attributes are not element properties, so dynamic ones are bound with `[attr.aria-expanded]`, `[attr.aria-describedby]` and so on. The value is written as a string, and binding `null` removes the attribute. Fixed values are written as plain attributes.',
      },
      {
        term: 'Announcements and focus',
        text: 'An element with `aria-live="polite"` announces changes to its content; it must already be in the page before the text changes. In a single-page app, browsers do not move focus on navigation, so move it to the new page’s main heading (with `tabindex="-1"`). A dialog keeps focus inside while open and returns it to the button that opened it.',
      },
    ],
    examples: [
      {
        title: 'Credentials for your own API only',
        goal: 'Add the access token to API requests without leaking it to other hosts.',
        code: ts(`import { HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, inject, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class AuthSession {
  readonly accessToken = signal<string | null>(null);
}

const API_ORIGIN = 'https://api.harbor-books.example';

export const apiAuthInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthSession).accessToken();
  if (!token || !req.url.startsWith(API_ORIGIN + '/')) {
    return next(req);
  }
  return next(req.clone({ setHeaders: { Authorization: \`Bearer \${token}\` } }));
};

export const appConfig: ApplicationConfig = {
  providers: [provideHttpClient(withInterceptors([apiAuthInterceptor]))],
};`),
        steps: [
          'The interceptor reads the token through `inject`, which works because interceptors run in an injection context.',
          'Requests to any other origin, or made while signed out, pass through untouched.',
          '`clone` with `setHeaders` returns a modified copy; the original request is never changed.',
          '`withInterceptors` registers it for every `HttpClient` request in the app.',
        ],
      },
      {
        title: 'A guard that redirects with a return URL',
        goal: 'Send signed-out users to the sign-in page and bring them back afterwards; send users without the role elsewhere.',
        code: ts(`import { inject, Injectable, signal } from '@angular/core';
import { CanActivateFn, RedirectCommand, Router } from '@angular/router';

interface User {
  readonly name: string;
  readonly roles: readonly string[];
}

@Injectable({ providedIn: 'root' })
export class CurrentUser {
  readonly user = signal<User | null>(null);
}

export const editorGuard: CanActivateFn = (_route, state) => {
  const router = inject(Router);
  const user = inject(CurrentUser).user();
  if (!user) {
    return router.createUrlTree(['/sign-in'], { queryParams: { next: state.url } });
  }
  if (!user.roles.includes('editor')) {
    return new RedirectCommand(router.parseUrl('/no-access'));
  }
  return true;
};`),
        steps: [
          '`state.url` is the URL the user tried to open; passing it as a query parameter lets the sign-in page return there.',
          'Both redirects are returned, not started: the router cancels the current navigation and performs the new one.',
          '`RedirectCommand` also accepts navigation options, such as `skipLocationChange`, as a second argument.',
          'The editor API must still check the role on the server. The guard only spares honest users a page they cannot use.',
        ],
      },
      {
        title: 'An accessible filter panel',
        goal: 'Make a toggle, a validated field and a result count usable with a screen reader.',
        code: ts(`import { Component, computed, signal } from '@angular/core';

@Component({
  selector: 'app-filter-panel',
  template: \`
    <button type="button" [attr.aria-expanded]="open()" (click)="open.set(!open())">
      Filters
    </button>
    @if (open()) {
      <label for="min-price">Minimum price</label>
      <input
        #min
        id="min-price"
        type="number"
        [attr.aria-invalid]="invalid() || null"
        [attr.aria-describedby]="invalid() ? 'min-price-error' : null"
        (input)="minPrice.set(min.valueAsNumber)"
      />
      @if (invalid()) {
        <p id="min-price-error">Enter a price of 0 or more.</p>
      }
    }
    <p aria-live="polite">{{ resultText() }}</p>
  \`,
})
export class FilterPanel {
  protected readonly open = signal(false);
  protected readonly minPrice = signal(0);
  protected readonly invalid = computed(() => this.minPrice() < 0);
  protected readonly resultText = computed(() => \`\${this.invalid() ? 0 : 42} results\`);
}`),
        steps: [
          'A real `<button>` gives keyboard support; `[attr.aria-expanded]` tells screen readers whether the panel is open.',
          'The `label` with a matching `for` gives the field an accessible name.',
          'While the value is valid, both ARIA bindings evaluate to `null`, so the attributes are absent instead of pointing at a missing message.',
          'The live region exists from the start, so each new result count is announced.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Bypassing the sanitizer for user content',
        text: 'Wrapping user-written HTML in `bypassSecurityTrustHtml` because the sanitizer removed some styling lets any author store a script that runs for every reader. Accept the sanitized output, or sanitize on the server with a vetted library, but do not bypass.',
        wrong: fragment(
          'typescript',
          'this.html = sanitizer.bypassSecurityTrustHtml(review.body);',
        ),
        right: html('<div [innerHTML]="review.body"></div>'),
      },
      {
        title: 'Treating guards as security',
        text: 'A guard runs in the user’s browser, so it can be removed or skipped, and the API behind the page can be called directly. Use guards for navigation and UX; enforce authentication and roles on every server endpoint.',
      },
      {
        title: 'Sending the token everywhere',
        text: 'An interceptor that adds `Authorization` to every request also sends it to third-party APIs. HTTPS protects the header in transit, not from the server that receives it. Check the request URL, or let requests opt in through an `HttpContext` token.',
      },
      {
        title: 'Clickable `div`s',
        text: 'A `div` with `(click)` cannot be reached with Tab or activated with Enter, and is not announced as interactive. Adding `role="button"`, `tabindex` and key handlers can fix it, but a `<button>` already does all of that correctly.',
        wrong: html('<div class="card" (click)="openOrder()">Order 2210</div>'),
        right: html('<button type="button" class="card" (click)="openOrder()">Order 2210</button>'),
      },
      {
        title: 'Live regions created with their message',
        text: 'Inserting an `aria-live` element together with its text is often not announced: assistive technology watches regions that already exist. Render the region from the start and change only its content.',
      },
    ],
    api: [
      {
        name: 'DomSanitizer',
        signature: 'bypassSecurityTrustHtml | Url | ResourceUrl | Style | Script(value)',
        summary: 'Marks a value as trusted, skipping sanitization; only for values you control.',
      },
      {
        name: 'HttpInterceptorFn',
        signature:
          '(req: HttpRequest<unknown>, next: HttpHandlerFn) => Observable<HttpEvent<unknown>>',
        summary: 'A functional interceptor; register with `withInterceptors([...])`.',
      },
      {
        name: 'CanActivateFn',
        signature: '(route, state) => MaybeAsync<GuardResult>',
        summary: '`GuardResult` is `boolean | UrlTree | RedirectCommand`.',
      },
      {
        name: 'RedirectCommand',
        signature: 'new RedirectCommand(urlTree, navigationBehaviorOptions?)',
        summary: 'A guard or resolver result that redirects with navigation options.',
      },
      {
        name: 'CSP_NONCE',
        signature: '{ provide: CSP_NONCE, useValue: nonce }',
        summary: 'The nonce Angular adds to the `<style>` elements it creates.',
      },
    ],
    patterns: [
      {
        title: 'Focus after navigation',
        text: 'Listen for `NavigationEnd` in the app shell, then move focus to the new page’s `<h1>` (given `tabindex="-1"`) once it has rendered, and set a meaningful page title with the route’s `title`. Screen reader users then hear that the page changed. For dialogs, menus and focus traps, the CDK (`@angular/cdk/a11y`, `@angular/cdk/dialog`) provides tested building blocks, including `LiveAnnouncer`.',
      },
      {
        title: 'Validated trust for embeds',
        text: 'When an embed URL must be trusted, build it in one function from a fixed origin and an id checked against a strict pattern, and make that function the only place in the code base that calls `bypassSecurityTrustResourceUrl`. Reviews then only need to check one place.',
        code: html(`<!-- index.html: the server writes a fresh nonce into every response -->
<app-root ngCspNonce="RANDOM_PER_RESPONSE"></app-root>`),
      },
    ],
    docs: [
      doc('Angular: Security', 'https://angular.dev/best-practices/security'),
      doc('Angular: Accessibility', 'https://angular.dev/best-practices/a11y'),
      doc(
        'OWASP: Cross Site Scripting Prevention Cheat Sheet',
        'https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html',
      ),
      doc(
        'MDN: ARIA live regions',
        'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions',
      ),
    ],
  },

  // ------------------------------------------------------------------ ng-ngmodules
  {
    skillId: 'ng-ngmodules',
    version: 1,
    versions: 'Angular 2 through 22 (module-based code; still compiled by Angular 22)',
    summary:
      'How module-based Angular works, so you can read and maintain it: `@NgModule` declarations, imports and exports, the `*ngIf` and `*ngFor` directives, decorator inputs and outputs, and constructor injection.',
    objectives: [
      'Read an `@NgModule` and say what each of its arrays is for.',
      'Explain why a component is usable in one template and unknown in another.',
      'Read and write `*ngIf` with `else` and `as`, and `*ngFor` with its index variables and `trackBy`.',
      'Pass data with `@Input()` and events with `@Output()` and `EventEmitter`.',
      'Recognize constructor injection, `@Inject` and `@Optional`, and module provider pitfalls in lazy-loaded code.',
      'Combine NgModules and standalone components in the same app.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Before standalone components became the default (Angular 19), every component, directive and pipe belonged to an NgModule. Many production apps still look like that, and Angular 22 still compiles them. A component that is declared in a module must now say `standalone: false`.',
      },
      {
        kind: 'code',
        caption: 'A shared UI module and a feature module that uses it.',
        code: ts(`import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, NgModule, Output } from '@angular/core';

@Component({
  selector: 'app-status-pill',
  standalone: false,
  template: '<span [ngClass]="{ late: late }">{{ label }}</span>',
})
export class StatusPill {
  @Input() label = '';
  @Input() late = false;
}

@NgModule({
  declarations: [StatusPill], // owned by this module
  imports: [CommonModule], // what StatusPill's template needs (ngClass)
  exports: [StatusPill], // what modules importing this one may use
})
export class SharedUiModule {}

interface Shipment {
  readonly id: string;
  readonly city: string;
  readonly late: boolean;
}

@Component({
  selector: 'app-shipment-list',
  standalone: false,
  template: \`
    <p *ngIf="shipments.length === 0; else list">No shipments</p>
    <ng-template #list>
      <ul>
        <li *ngFor="let s of shipments; let i = index; trackBy: byId" (click)="picked.emit(s.id)">
          {{ i + 1 }}. {{ s.city }} <app-status-pill [label]="s.late ? 'Late' : 'On time'" [late]="s.late" />
        </li>
      </ul>
    </ng-template>
  \`,
})
export class ShipmentList {
  @Input() shipments: readonly Shipment[] = [];
  @Output() picked = new EventEmitter<string>();
  byId(_index: number, s: Shipment): string {
    return s.id;
  }
}

@NgModule({
  declarations: [ShipmentList],
  imports: [CommonModule, SharedUiModule],
  exports: [ShipmentList],
})
export class ShipmentsModule {}`),
      },
      {
        kind: 'list',
        items: [
          '`declarations`: the components, directives and pipes the module owns. Each non-standalone one is declared in exactly one module.',
          '`imports`: other NgModules (or standalone components) whose exports this module’s templates use.',
          '`exports`: what modules importing this one may use. Declarations are private until exported.',
          '`providers`: services registered in the injector of the module that is loaded (the root injector for eager modules).',
          '`bootstrap`: in the root `AppModule` only, the component created at startup when `main.ts` calls `bootstrapModule(AppModule)`.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'The visibility rule explains most errors in legacy code: a template can use its own module’s declarations, plus whatever the modules it imports export. Nothing is global. "is not a known element" almost always means a missing import or a missing export.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: '`*ngIf`, `*ngFor` and `*ngSwitch` are deprecated since Angular 20 but still work; `@if`, `@for` and `@switch` are recommended. `NgClass` and `NgStyle` are not deprecated, although `[class.name]`, `[class]` and `[style.prop]` bindings usually do the same job without a directive.',
      },
    ],
    concepts: [
      {
        term: '`CommonModule`',
        text: 'Exports the classic directives (`NgIf`, `NgFor`, `NgSwitch`, `NgClass`, `NgStyle`, ...) and the common pipes (`date`, `currency`, `async`, ...). A module or standalone component can import it whole, or import single pieces such as `NgIf` or `DatePipe`.',
      },
      {
        term: '`*ngIf`',
        text: 'Creates its element when the condition is truthy and removes it otherwise (it is not just hidden). `; else other` renders the `<ng-template #other>` instead, and `as name` stores the condition’s value in a template variable, typically for an object that may be `null`.',
      },
      {
        term: '`*ngFor`',
        text: 'Repeats its element for each item. Local variables `index`, `count`, `first`, `last`, `even` and `odd` are available with `let i = index`; `index` starts at 0, and `even` and `odd` refer to it. `trackBy: fn` names a function `(index, item) => key` that lets Angular reuse elements when the list is replaced.',
      },
      {
        term: 'Decorator inputs and outputs',
        text: "`@Input() name = ''` is a plain field that Angular assigns when the parent’s binding changes; `@Input({ required: true }) id!: number` makes the template compiler insist on a binding. An input setter (`@Input() set value(v) {...}`) runs on every change. `@Output() saved = new EventEmitter<T>()` emits with `saved.emit(value)`, which the parent receives as `$event`.",
        code: ts(
          `import { EventEmitter } from '@angular/core';

const saved = new EventEmitter<string>();
const subscription = saved.subscribe((name) => console.log('saved', name));
saved.emit('draft-1');
subscription.unsubscribe();
saved.emit('draft-2');
console.log(saved.observed);`,
          'saved draft-1\nfalse',
        ),
      },
      {
        term: 'Constructor injection',
        text: 'Legacy classes receive dependencies as constructor parameters. An access modifier such as `private readonly api: ProductApi` declares and assigns a field in one go, and the parameter type tells Angular what to inject. Tokens that are not classes need `@Inject(TOKEN)`; `@Optional()` gives `null` when nothing is provided.',
      },
      {
        term: 'Mixing standalone and modules',
        text: 'An NgModule can import a standalone component, which is how new components enter a module-based app. A standalone component can import an NgModule and use its exports. But a `standalone: false` component cannot be imported directly, and a standalone component cannot be declared.',
      },
      {
        term: 'Lazy modules and providers',
        text: "Each lazy-loaded NgModule is given a child injector of its own. If it imports a module that lists a service in `providers`, it creates a second instance of that service, separate from the one the eager part of the app uses. That is why `providedIn: 'root'` and the `forRoot()` / `forChild()` convention exist.",
      },
    ],
    examples: [
      {
        title: 'Constructor injection with a token and an optional dependency',
        goal: 'Read a legacy component that gets a service, a configuration value and an optional logger from the injector.',
        code: ts(`import { Component, Inject, Injectable, InjectionToken, Optional } from '@angular/core';

export const SUPPORT_EMAIL = new InjectionToken<string>('SUPPORT_EMAIL');

@Injectable({ providedIn: 'root' })
export class OpeningHours {
  today(): string {
    return '9:00 to 17:00';
  }
}

@Injectable()
export class UsageLog {
  record(event: string): void {
    console.log(event);
  }
}

@Component({
  selector: 'app-help-footer',
  standalone: false,
  template: '<p>Open {{ hours.today() }}. <a [href]="mailto" (click)="opened()">Email us</a></p>',
})
export class HelpFooter {
  readonly mailto: string;

  constructor(
    readonly hours: OpeningHours,
    @Inject(SUPPORT_EMAIL) email: string,
    @Optional() private readonly log: UsageLog | null,
  ) {
    this.mailto = 'mailto:' + email;
  }

  opened(): void {
    this.log?.record('support email opened');
  }
}`),
        steps: [
          '`readonly hours: OpeningHours` is a parameter property: the field is declared and assigned from the injected value, and the template can use it.',
          '`email` is a plain parameter (no modifier), so it exists only inside the constructor; `@Inject(SUPPORT_EMAIL)` says which value to inject, because the type `string` cannot.',
          '`@Optional()` turns a missing `UsageLog` provider into `null` instead of an error, so the code uses `?.`.',
          'The modern form of each line is an `inject()` call in a field initializer.',
        ],
      },
      {
        title: 'A configurable module in a standalone app',
        goal: 'Keep using a legacy module with a `forRoot()` method after the app moved to `bootstrapApplication`.',
        code: ts(`import {
  ApplicationConfig,
  importProvidersFrom,
  InjectionToken,
  ModuleWithProviders,
  NgModule,
} from '@angular/core';

export const ANALYTICS_SITE = new InjectionToken<string>('ANALYTICS_SITE');

@NgModule({})
export class AnalyticsModule {
  static forRoot(siteId: string): ModuleWithProviders<AnalyticsModule> {
    return { ngModule: AnalyticsModule, providers: [{ provide: ANALYTICS_SITE, useValue: siteId }] };
  }
}

export const appConfig: ApplicationConfig = {
  providers: [importProvidersFrom(AnalyticsModule.forRoot('site-42'))],
};`),
        steps: [
          '`forRoot()` returns a `ModuleWithProviders`: the module plus providers meant for the root injector only.',
          'A standalone component’s `imports` rejects it, because component imports cannot carry application providers.',
          '`importProvidersFrom` extracts the providers so they can go in the application configuration (or a route’s `providers`).',
          'Feature modules use a `forChild()` variant without the root providers; `RouterModule.forRoot` in a lazy module would create a second router.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Declaring a standalone component',
        text: 'Since Angular 19 a component without `standalone: false` is standalone, and putting it in `declarations` is a compile error. Either add `standalone: false`, or list the component in the module’s `imports` (and `exports`, to pass it on).',
      },
      {
        title: 'Forgetting to export',
        text: 'A module that declares a component but does not export it keeps it private. Every other module that imports it gets "is not a known element" for that selector. Add the component to `exports`.',
        wrong: fragment('typescript', '@NgModule({ declarations: [StatusPill] })'),
        right: fragment(
          'typescript',
          '@NgModule({ declarations: [StatusPill], exports: [StatusPill] })',
        ),
      },
      {
        title: 'Importing a declared component into a standalone one',
        text: 'A standalone component cannot list a `standalone: false` component in its `imports`. Import the NgModule that declares and exports it instead.',
      },
      {
        title: 'Service providers in a shared module',
        text: "Listing a stateful service in `SharedModule.providers` gives every lazy module that imports `SharedModule` its own copy. Changes made in the lazy feature then do not show up elsewhere. Use `@Injectable({ providedIn: 'root' })` for app-wide singletons.",
      },
      {
        title: 'Expecting `index` to start at 1',
        text: '`*ngFor` indexes from 0, and `even` and `odd` follow that index, so the first item is even. Show `i + 1` for human numbering.',
      },
    ],
    api: [
      {
        name: 'NgModule',
        signature: '@NgModule({ declarations, imports, exports, providers, bootstrap })',
        summary: 'Groups declarations, controls their visibility and registers providers.',
      },
      {
        name: 'NgIf / NgFor',
        signature: '*ngIf="cond; else tpl" / *ngFor="let x of list; let i = index; trackBy: fn"',
        summary:
          'Classic structural directives; deprecated since 20, replaced by `@if` and `@for`.',
      },
      {
        name: 'Input / Output',
        signature: '@Input() x = v; @Output() changed = new EventEmitter<T>();',
        summary: 'Decorator-based inputs and outputs; `EventEmitter` extends RxJS `Subject`.',
      },
      {
        name: 'Inject / Optional',
        signature: 'constructor(@Inject(TOKEN) v: T, @Optional() s: S | null)',
        summary: 'Parameter decorators for tokens and optional dependencies.',
      },
      {
        name: 'importProvidersFrom',
        signature: 'importProvidersFrom(...modules): EnvironmentProviders',
        summary: 'Uses an NgModule’s providers in a standalone application or route.',
      },
    ],
    patterns: [
      {
        title: 'Reading an unfamiliar module-based app',
        text: 'Start at `main.ts` (`bootstrapModule(AppModule)`), then follow `AppModule.imports` to find the router module and the feature modules. For any component, find the module that declares it, then that module’s imports, to know what its template can use.',
      },
      {
        title: 'New code in an old app',
        text: 'Write new components as standalone and add them to the `imports` of the module that needs them. They can import legacy NgModules for shared pieces, so the app moves forward without a big-bang rewrite.',
        code: ts(`import { CommonModule } from '@angular/common';
import { Component, NgModule } from '@angular/core';

// New: standalone, written with today's APIs.
@Component({ selector: 'app-visits-chart', template: '<p>Visits chart</p>' })
export class VisitsChart {}

// Old: declared in a module.
@Component({
  selector: 'app-legacy-dashboard',
  standalone: false,
  template: '<h1 *ngIf="ready">Dashboard</h1><app-visits-chart />',
})
export class LegacyDashboard {
  ready = true;
}

@NgModule({
  imports: [CommonModule, VisitsChart], // standalone components are imported, not declared
  declarations: [LegacyDashboard],
})
export class DashboardModule {}`),
      },
    ],
    docs: [
      doc('Angular: NgModules', 'https://angular.dev/guide/ngmodules/overview'),
      doc('Angular API: NgModule', 'https://angular.dev/api/core/NgModule'),
      doc('Angular API: NgFor', 'https://angular.dev/api/common/NgFor'),
      doc('Angular API: EventEmitter', 'https://angular.dev/api/core/EventEmitter'),
    ],
  },

  // ------------------------------------------------------------------ ng-migration
  {
    skillId: 'ng-migration',
    version: 1,
    versions: 'Angular 22 (migrations from `@angular/core` schematics)',
    summary:
      'Moving a module-based Angular codebase to modern Angular in small, safe steps with the official schematics: standalone components, built-in control flow, signal inputs and outputs, and `inject()`.',
    objectives: [
      'Pick the right `ng generate @angular/core:…` migration for each change, and run them one at a time.',
      'Run the standalone migration’s three modes in order, verifying after each.',
      'Map `*ngIf`, `*ngFor` and `*ngSwitch` to `@if`, `@for` and `@switch`, including `else`, `as` and `trackBy`.',
      'Convert decorator inputs and outputs to `input()`, `output()` and `model()`, and fix what the migration skips.',
      'Replace constructor injection with `inject()` fields in a safe order, and keep tests working with `setInput`.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Angular ships its code migrations as schematics in `@angular/core`. Each does one mechanical job, rewrites every reference it can analyze, and can be limited to a folder with `--path`. A large app can therefore move one step and one feature at a time while the team keeps shipping. Old and new styles keep working side by side throughout.',
      },
      {
        kind: 'code',
        caption: 'The migrations, one command each.',
        code: text(`ng generate @angular/core:control-flow            # *ngIf/*ngFor/*ngSwitch -> @if/@for/@switch
ng generate @angular/core:standalone              # three modes, run one after another
ng generate @angular/core:signal-input-migration  # @Input() -> input()
ng generate @angular/core:output-migration        # @Output() + EventEmitter -> output()
ng generate @angular/core:signal-queries-migration # @ViewChild & co. -> viewChild() & co.
ng generate @angular/core:inject                  # constructor parameters -> inject()
ng generate @angular/core:cleanup-unused-imports  # remove imports templates no longer use`),
      },
      {
        kind: 'list',
        items: [
          'Run one migration per pull request, then build, test and review it before the next. Small merges avoid long-lived branches that conflict with feature work.',
          'Control flow is a good first step: it touches templates only, and built-in blocks need no imports, which simplifies the standalone conversion.',
          'The standalone migration has three modes, meant to run in this order: `convert-to-standalone` (components import what their templates use; modules stay), `prune-ng-modules` (deletes modules that became empty), `standalone-bootstrap` (`bootstrapModule` becomes `bootstrapApplication`).',
          'Signal inputs, outputs and queries, then `inject()`, can follow in any order.',
        ],
      },
      {
        kind: 'note',
        tone: 'warning',
        text: '`ng update` to Angular 22 keeps the old behavior where a default changed. Components are now `OnPush` by default, so it adds `changeDetection: ChangeDetectionStrategy.Eager` (the old always-check behavior, formerly `Default`) to every component; and strict template checking is now on by default, so it adds `"strictTemplates": false` to `tsconfig.json` if the project never set it. Remove both gradually, component by component and feature by feature.',
      },
    ],
    concepts: [
      {
        term: 'Control flow mapping',
        text: '`*ngIf="x; else other"` becomes `@if (x) {...} @else {...}`, and `*ngIf="x as y"` becomes `@if (x; as y)`. `*ngFor` with `trackBy` becomes `@for (item of items; track key)`, where `key` is what the `trackBy` function returned; `index` becomes `$index`, and an `@empty` block replaces a separate empty-state `*ngIf`. `[ngSwitch]` with `*ngSwitchCase` and `*ngSwitchDefault` becomes `@switch`, `@case` and `@default`.',
      },
      {
        term: 'Imports after the standalone conversion',
        text: 'In a module, `CommonModule` made every pipe and directive available. A standalone component sees only what it imports, so a template using `currency` needs `CurrencyPipe` in `imports`. The schematic adds these; hand-converted components often forget them. The `common-to-standalone` migration replaces a whole `CommonModule` import with the individual pieces.',
      },
      {
        term: 'Signal inputs',
        text: '`@Input() hint?: string` becomes `input<string>()` (type `InputSignal<string | undefined>`), `@Input({ required: true }) id!: number` becomes `input.required<number>()`, and every read becomes a call: `hint()`. Signal inputs are read-only, so the migration skips inputs the component writes to and can leave a TODO; refactor those to `computed`, `linkedSignal` or `model()` by hand.',
      },
      {
        term: 'Outputs and `model()`',
        text: '`@Output() saved = new EventEmitter<T>()` becomes `output<T>()`, which returns an `OutputEmitterRef`. It is not an RxJS `Subject`: code that piped the emitter needs `outputToObservable` from `@angular/core/rxjs-interop`. An `@Input() value` with a matching `@Output() valueChange` pair can be merged by hand into one `model()`, which supports `[(value)]` two-way binding.',
        code: ts(`import { Component, model } from '@angular/core';

@Component({
  selector: 'app-star-rating',
  template: \`@for (n of [1, 2, 3, 4, 5]; track n) {
    <button type="button" (click)="rating.set(n)">{{ n <= rating() ? '★' : '☆' }}</button>
  }\`,
})
export class StarRating {
  // Replaces @Input() rating = 0 and @Output() ratingChange = new EventEmitter<number>().
  readonly rating = model(0);
}`),
      },
      {
        term: '`inject()` fields',
        text: '`constructor(private readonly api: ProductApi)` becomes `private readonly api = inject(ProductApi);`. Parameter decorators become options: `@Optional()` is `inject(Logger, { optional: true })` (type `Logger | null`), and `@Self()`, `@SkipSelf()` and `@Host()` become `self`, `skipSelf` and `host`. Field initializers run top to bottom, so injected fields must come before fields that use them.',
      },
      {
        term: 'Tests that survive',
        text: "A test that assigns `fixture.componentInstance.title = ...` breaks when `title` becomes a signal input. `fixture.componentRef.setInput('title', ...)` works for decorator and signal inputs alike, so switching tests to it first makes the input migration painless.",
      },
    ],
    examples: [
      {
        title: 'Templates: before and after the control flow migration',
        goal: 'See how each structural directive maps to a built-in block.',
        code: ts(`import { Component } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';

interface Task {
  readonly id: number;
  readonly title: string;
}

@Component({
  selector: 'app-tasks-before',
  imports: [NgIf, NgFor],
  template: \`
    <ul *ngIf="tasks.length > 0; else none">
      <li *ngFor="let t of tasks; let i = index; trackBy: byId">{{ i + 1 }}. {{ t.title }}</li>
    </ul>
    <ng-template #none><p>Nothing to do</p></ng-template>
  \`,
})
export class TasksBefore {
  tasks: Task[] = [{ id: 7, title: 'Water plants' }];
  byId(_i: number, t: Task): number {
    return t.id;
  }
}

@Component({
  selector: 'app-tasks-after',
  template: \`
    @if (tasks.length > 0) {
      <ul>
        @for (t of tasks; track t.id; let i = $index) {
          <li>{{ i + 1 }}. {{ t.title }}</li>
        }
      </ul>
    } @else {
      <p>Nothing to do</p>
    }
  \`,
})
export class TasksAfter {
  tasks: Task[] = [{ id: 7, title: 'Water plants' }];
}`),
        steps: [
          'The `trackBy` function returned `t.id`, so the new loop tracks `t.id` and the function can be deleted.',
          '`index` is `$index` in `@for`, and is still zero-based.',
          'The `else` template became an `@else` block, and the `ng-template` with its `#none` reference is gone.',
          'An `@empty` block inside `@for` could later replace the outer `@if`, but that is a hand edit, not part of the migration.',
          'The new component needs no `NgIf` or `NgFor` imports: built-in blocks are part of the template syntax.',
        ],
      },
      {
        title: 'Components: decorators to signals and `inject()`',
        goal: 'Convert inputs, outputs and constructor injection, and avoid the ordering trap.',
        code: ts(`import { Component, computed, inject, Injectable, input, output } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Currency {
  readonly code = 'EUR';
}

@Injectable()
export class AuditTrail {
  note(message: string): void {
    console.log(message);
  }
}

@Component({
  selector: 'app-basket-line',
  template: '<p>{{ label() }}</p><button type="button" (click)="remove()">Remove</button>',
})
export class BasketLine {
  // Was: constructor(private currency: Currency, @Optional() private audit: AuditTrail | null)
  private readonly currency = inject(Currency); // injected fields first
  private readonly audit = inject(AuditTrail, { optional: true });

  // Was: @Input({ required: true }) name!: string; @Input() quantity = 1;
  readonly name = input.required<string>();
  readonly quantity = input(1);
  // Was: @Output() removed = new EventEmitter<string>();
  readonly removed = output<string>();

  // Was: an ngOnChanges hook that rebuilt a label field.
  protected readonly label = computed(() => \`\${this.quantity()} × \${this.name()} (\${this.currency.code})\`);

  protected remove(): void {
    this.audit?.note('removed ' + this.name());
    this.removed.emit(this.name());
  }
}`),
        steps: [
          'The `inject()` calls sit at the top, because later initializers (`label`) read `this.currency`.',
          '`{ optional: true }` replaces `@Optional()` and gives the type `AuditTrail | null`.',
          'Inputs are read by calling them: `name()`, `quantity()`. Assigning to them would not compile.',
          'The derived label is a `computed` instead of a field rebuilt in `ngOnChanges`, so it can never be stale.',
        ],
      },
      {
        title: 'A test written to survive the migration',
        goal: 'Set an input from a test in a way that works before and after `@Input` becomes `input()`.',
        code: ts(
          `import { Component, input } from '@angular/core';
${TEST_IMPORTS}

@Component({ selector: 'app-greeting-card', template: '<p>Dear {{ recipient() }},</p>' })
export class GreetingCard {
  readonly recipient = input('friend');
}

${TEST_SETUP}

const fixture = TestBed.createComponent(GreetingCard);
fixture.componentRef.setInput('recipient', 'Noor');
await fixture.whenStable();
console.log((fixture.nativeElement as HTMLElement).textContent?.trim());`,
          'Dear Noor,',
        ),
        steps: [
          '`setInput` sets the input by name, as a parent template would.',
          'The same line worked when `recipient` was an `@Input()` field, so the test did not change during the migration.',
          'Assigning `componentInstance.recipient` would now be a compile error, because the field holds an `InputSignal`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Running every migration at once',
        text: 'One huge branch with all schematics applied is hard to review and collides with every feature merged meanwhile. Migrate one concern at a time, optionally one folder at a time with `--path`, and merge each step.',
      },
      {
        title: 'Converting to standalone by hand and forgetting imports',
        text: 'Removing `standalone: false` from a component without adding what its template uses fails to compile: pipes and directives that `CommonModule` used to provide are now unknown. Let the schematic do it, or import each piece.',
        wrong: fragment(
          'typescript',
          `@Component({ selector: 'app-total', template: '{{ sum | currency }}' })`,
        ),
        right: ts(`import { CurrencyPipe } from '@angular/common';
import { Component } from '@angular/core';

@Component({ selector: 'app-total', imports: [CurrencyPipe], template: '{{ sum | currency }}' })
export class Total {
  sum = 42.5;
}`),
      },
      {
        title: 'Reading a signal input without calling it',
        text: 'After the input migration, `{{ title.length }}` refers to the `InputSignal` object, not its value, and strict templates report an error. Every read becomes a call: `title().length`. Templates outside the analyzed path are the usual place where this shows up.',
      },
      {
        title: 'Writing to an input',
        text: 'Code that normalized an input in `ngOnChanges` (`this.name = this.name.trim()`) cannot keep doing so with a signal input, and the migration skips such inputs. Derive a separate value with `computed`, or use `linkedSignal` or `model()` if the component really must change it.',
        right: fragment(
          'typescript',
          `readonly name = input('');
protected readonly cleanName = computed(() => this.name().trim());`,
        ),
      },
      {
        title: 'Using an injected field before it is declared',
        text: 'Constructor parameters existed before any field initializer ran, so their order never mattered. After moving to `inject()` fields, a field that reads `this.settings` above the line that injects it is a compile error. Keep injected fields first.',
      },
    ],
    api: [
      {
        name: '@angular/core:standalone',
        signature:
          'ng g @angular/core:standalone --mode=convert-to-standalone|prune-ng-modules|standalone-bootstrap',
        summary: 'Converts declarations, removes empty modules, then switches the bootstrap.',
      },
      {
        name: '@angular/core:control-flow',
        signature: 'ng g @angular/core:control-flow [--path=src/app/feature]',
        summary: 'Rewrites `*ngIf`, `*ngFor` and `*ngSwitch` to built-in blocks.',
      },
      {
        name: '@angular/core:signal-input-migration',
        signature: 'ng g @angular/core:signal-input-migration [--path] [--best-effort-mode]',
        summary: 'Converts `@Input()` to `input()` and updates references; skips unsafe inputs.',
      },
      {
        name: '@angular/core:output-migration',
        signature: 'ng g @angular/core:output-migration [--path]',
        summary: 'Converts `@Output()` emitters to `output()`.',
      },
      {
        name: '@angular/core:inject',
        signature: 'ng g @angular/core:inject [--path]',
        summary: 'Converts constructor parameters to `inject()` fields.',
      },
      {
        name: 'outputToObservable',
        signature: 'outputToObservable(ref: OutputRef<T>): Observable<T>',
        summary: 'Turns an `output()` into an Observable for code that used RxJS operators on it.',
      },
    ],
    patterns: [
      {
        title: 'Migrate feature by feature',
        text: 'Pick a leaf feature, run the next migration with `--path` pointing at it, fix what the schematic reports, and merge. Shared modules go last, once their consumers are standalone; then `prune-ng-modules` and `standalone-bootstrap` finish the job.',
      },
      {
        title: 'Clean up after `ng update`',
        text: 'Track the `ChangeDetectionStrategy.Eager` lines and the `strictTemplates: false` flag as migration debt. Remove `Eager` from a component once it relies only on signals, inputs and events; turn strict templates on per feature and fix the real type errors it finds, such as nullable values and loosely typed `$event`.',
      },
    ],
    docs: [
      doc(
        'Angular: Migration to standalone',
        'https://angular.dev/reference/migrations/standalone',
      ),
      doc(
        'Angular: Migration to control flow syntax',
        'https://angular.dev/reference/migrations/control-flow',
      ),
      doc(
        'Angular: Migration to signal inputs',
        'https://angular.dev/reference/migrations/signal-inputs',
      ),
      doc(
        'Angular: Migration to inject()',
        'https://angular.dev/reference/migrations/inject-function',
      ),
    ],
  },
];
