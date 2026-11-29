import type { QuestionSource } from '@pracstack/content-model';
import {
  blankFamily,
  choiceFamilyFor,
  ngCompilesFamily,
  ngTypes,
  outputFamily,
  renderFamily,
  scenarioFamily,
  typeFamily,
} from './builders';

/** A signal store shared by the render questions: private writable state, public read-only views. */
const todoStore = (
  add: string,
) => `import { Component, computed, inject, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class TodoStore {
  private readonly _todos = signal<string[]>([]);
  readonly count = computed(() => this._todos().length);
  add(todo: string) {
${add}
  }
}

@Component({
  selector: 'app-root',
  template: '<button (click)="store.add(\\'Write tests\\')">Add</button><p>{{ store.count() }} todos</p>',
})
export class App {
  store = inject(TodoStore);
}`;

export const stateManagement: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-state-management-where',
    1,
    'Keep state as close as possible to the code that uses it, and only as far up as it must be shared.',
    [
      {
        key: 'local',
        question:
          'A collapsible panel component tracks whether it is open. Nothing else needs to know. Where should `open` live?',
        correct: 'In a signal inside the panel component',
        wrong: [
          'In a root service, so the state survives navigation',
          'In a query parameter of the current URL',
          'In a global store library, so all state is in one place',
        ],
        why: 'State used by one component belongs to that component: it is created and destroyed with it, and nothing else can change it by accident.',
      },
      {
        key: 'shared',
        question:
          'The header shows the number of items in the cart; the product pages and the checkout change the cart. Where should the cart live?',
        correct: 'In a service provided in root that exposes the cart as signals',
        wrong: [
          'In the header component, which passes it down through inputs',
          'In each page component, kept in sync with outputs',
          'In `localStorage`, read by every component on each render',
        ],
        why: 'State shared by distant parts of the app belongs in a service: every component injects the same instance and reads the same signals.',
      },
    ],
  ),
  ...renderFamily(
    'ng-state-management-shared',
    2,
    'Components share state only when they inject the same instance.',
    [
      {
        key: 'root',
        code: `import { Component, computed, inject, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly items = signal<string[]>([]);
  readonly count = computed(() => this.items().length);
  add(item: string) { this.items.update((items) => [...items, item]); }
}

@Component({ selector: 'app-product', template: '<button (click)="cart.add(\\'tea\\')">Add</button>' })
export class ProductCard { cart = inject(CartStore); }

@Component({ selector: 'app-cart-badge', template: '<span>Cart: {{ cart.count() }}</span>' })
export class CartBadge { cart = inject(CartStore); }

@Component({ selector: 'app-root', imports: [ProductCard, CartBadge], template: '<app-cart-badge /><app-product /><app-product />' })
export class App {}`,
        actions: [
          { click: 'button', nth: 0 },
          { click: 'button', nth: 1 },
        ],
        correct: 'Cart: 2 Add Add',
        wrong: ['Cart: 0 Add Add', 'Cart: 1 Add Add', 'Cart: 1 Add Add Cart: 1'],
        why: 'Both product cards and the badge inject the single root `CartStore`, so both clicks change the same signal and the badge’s `computed` follows.',
      },
      {
        key: 'component-providers',
        code: `import { Component, computed, inject, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly items = signal<string[]>([]);
  readonly count = computed(() => this.items().length);
  add(item: string) { this.items.update((items) => [...items, item]); }
}

@Component({ selector: 'app-product', template: '<button (click)="cart.add(\\'tea\\')">Add</button>', providers: [CartStore] })
export class ProductCard { cart = inject(CartStore); }

@Component({ selector: 'app-cart-badge', template: '<span>Cart: {{ cart.count() }}</span>' })
export class CartBadge { cart = inject(CartStore); }

@Component({ selector: 'app-root', imports: [ProductCard, CartBadge], template: '<app-cart-badge /><app-product /><app-product />' })
export class App {}`,
        actions: [
          { click: 'button', nth: 0 },
          { click: 'button', nth: 1 },
        ],
        correct: 'Cart: 0 Add Add',
        wrong: ['Cart: 2 Add Add', 'Cart: 1 Add Add', 'Cart: 1 Add Add Cart: 1'],
        why: '`providers: [CartStore]` gives every product card its own store, so the clicks change private copies; the badge reads the untouched root instance.',
      },
    ],
  ),
  ...blankFamily(
    'ng-state-management-store-api',
    2,
    'A signal store keeps the writable signal private and exposes read-only signals and methods.',
    [
      {
        key: 'readonly',
        prompt: 'Complete the store so components can read the items but not set them.',
        template: `import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class FavoritesStore {
  private readonly _items = signal<string[]>([]);
  readonly items = this._items.{{blank:method}}();
}`,
        blanks: { method: ['asReadonly'] },
        why: '`asReadonly()` returns a `Signal` view of the same value without `set` or `update`, so only the store’s own methods can change the state.',
      },
      {
        key: 'derived',
        prompt: 'Complete the store so `count` is derived from the items and always matches them.',
        template: `import { computed, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class FavoritesStore {
  private readonly _items = signal<string[]>([]);
  readonly count = {{blank:fn}}(() => this._items().length);
}`,
        blanks: { fn: ['computed'] },
        why: 'A `computed` signal is recalculated from its sources when they change, so derived values cannot drift from the state they come from.',
      },
      {
        key: 'update',
        prompt: 'Complete the method so it adds an item without mutating the current array.',
        template: `import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class FavoritesStore {
  private readonly _items = signal<string[]>([]);
  add(item: string) {
    this._items.{{blank:method}}((items) => [...items, item]);
  }
}`,
        blanks: { method: ['update'] },
        why: '`update` passes the current value and stores the function’s result; returning a new array is what tells the signal that the value changed.',
      },
    ],
  ),
  ...renderFamily(
    'ng-state-management-immutable',
    3,
    'A signal notifies only when it gets a different value; changing an object in place is not a new value.',
    [
      {
        key: 'push',
        code: todoStore(`    this._todos.update((todos) => {
      todos.push(todo);
      return todos;
    });`),
        actions: [{ click: 'button', times: 2 }],
        correct: 'Add 0 todos',
        wrong: ['Add 2 todos', 'Add 1 todos', 'Add todos'],
        why: '`update` returns the same array, so the signal sees no change (`Object.is`) and `count` keeps its cached 0. The data changed, but nothing that depends on it knows.',
      },
      {
        key: 'spread',
        code: todoStore(`    this._todos.update((todos) => [...todos, todo]);`),
        actions: [{ click: 'button', times: 2 }],
        correct: 'Add 2 todos',
        wrong: ['Add 0 todos', 'Add 1 todos', 'Add todos'],
        why: 'Each update returns a new array, so the signal changes, `count` is recalculated and the view shows 2.',
      },
      {
        key: 'object',
        code: `import { Component, computed, inject, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ProfileStore {
  private readonly _profile = signal({ name: 'Ada', city: 'London' });
  readonly greeting = computed(() => 'Hello ' + this._profile().name);
  rename(name: string) {
    this._profile.update((p) => { p.name = name; return p; });
  }
}

@Component({
  selector: 'app-root',
  template: '<button (click)="store.rename(\\'Grace\\')">Rename</button><p>{{ store.greeting() }}</p>',
})
export class App {
  store = inject(ProfileStore);
}`,
        actions: [{ click: 'button' }],
        correct: 'Rename Hello Ada',
        wrong: ['Rename Hello Grace', 'Rename Hello', 'Rename Hello undefined'],
        why: 'The same object comes back, so the signal does not notify and `greeting` stays cached. Write `{ ...p, name }` to create a new object.',
      },
    ],
  ),
  ...typeFamily(
    'ng-state-management-types',
    3,
    'Writable signals and the read-only views of them have different types.',
    [
      {
        key: 'readonly-view',
        code: `import { signal } from '@angular/core';

const _items = signal<string[]>([]);
const items = _items.asReadonly();`,
        expression: 'items',
        correct: 'Signal<string[]>',
        wrong: ['WritableSignal<string[]>', 'readonly string[]', 'Signal<readonly string[]>'],
        why: '`asReadonly()` returns a `Signal<T>` for the same value: callers can read it but the type offers no `set` or `update`.',
      },
      {
        key: 'union',
        code: `import { signal } from '@angular/core';

type LoadState =
  | { status: 'loading' }
  | { status: 'success'; items: string[] }
  | { status: 'error'; message: string };

const state = signal<LoadState>({ status: 'loading' });`,
        expression: 'state',
        correct: 'WritableSignal<LoadState>',
        wrong: ['WritableSignal<{ status: "loading"; }>', 'Signal<LoadState>', 'LoadState'],
        why: 'The explicit type argument makes the signal hold any member of the union, not only the shape of its initial value.',
      },
      {
        key: 'derived',
        code: `import { computed, signal } from '@angular/core';

type LoadState = { status: 'loading' } | { status: 'success'; items: string[] };
const state = signal<LoadState>({ status: 'loading' });

const items = computed(() => {
  const s = state();
  return s.status === 'success' ? s.items : [];
});`,
        expression: 'items',
        correct: 'Signal<string[]>',
        wrong: ['Signal<string[] | undefined>', 'WritableSignal<string[]>', 'Signal<LoadState>'],
        why: 'Checking `status` narrows the union so `s.items` is available, and the empty array fits `string[]`: the derived signal is a read-only `Signal<string[]>`.',
      },
    ],
    ngTypes,
  ),
  ...renderFamily(
    'ng-state-management-status',
    3,
    'Model the request as one state with a `status`; the template shows exactly one branch.',
    [
      {
        key: 'success',
        code: `import { Component, inject, Injectable, signal } from '@angular/core';
import { of } from 'rxjs';

type ProductsState = { status: 'idle' } | { status: 'success'; items: string[] } | { status: 'error'; message: string };

@Injectable({ providedIn: 'root' })
export class ProductStore {
  private readonly _state = signal<ProductsState>({ status: 'idle' });
  readonly state = this._state.asReadonly();
  load() {
    of(['tea', 'coffee']).subscribe({
      next: (items) => this._state.set({ status: 'success', items }),
      error: (e: Error) => this._state.set({ status: 'error', message: e.message }),
    });
  }
}

@Component({
  selector: 'app-root',
  template: \`<button (click)="store.load()">Load</button>
    @let s = store.state();
    @switch (s.status) {
      @case ('idle') { <p>Nothing loaded yet</p> }
      @case ('success') { <p>{{ s.items.length }} products</p> }
      @case ('error') { <p>Error: {{ s.message }}</p> }
    }\`,
})
export class App { store = inject(ProductStore); }`,
        actions: [{ click: 'button' }],
        correct: 'Load 2 products',
        wrong: [
          'Load Nothing loaded yet',
          'Load 2 products Error:',
          'Load Nothing loaded yet 2 products',
        ],
        why: 'The click loads the data and the state becomes `success`; `@switch` renders only that case, and narrowing on `status` makes `s.items` available in it.',
      },
      {
        key: 'error',
        code: `import { Component, inject, Injectable, signal } from '@angular/core';
import { throwError } from 'rxjs';

type ProductsState = { status: 'idle' } | { status: 'success'; items: string[] } | { status: 'error'; message: string };

@Injectable({ providedIn: 'root' })
export class ProductStore {
  private readonly _state = signal<ProductsState>({ status: 'idle' });
  readonly state = this._state.asReadonly();
  load() {
    throwError(() => new Error('Timeout')).subscribe({
      next: (items: string[]) => this._state.set({ status: 'success', items }),
      error: (e: Error) => this._state.set({ status: 'error', message: e.message }),
    });
  }
}

@Component({
  selector: 'app-root',
  template: \`<button (click)="store.load()">Load</button>
    @let s = store.state();
    @switch (s.status) {
      @case ('idle') { <p>Nothing loaded yet</p> }
      @case ('success') { <p>{{ s.items.length }} products</p> }
      @case ('error') { <p>Error: {{ s.message }}</p> }
    }\`,
})
export class App { store = inject(ProductStore); }`,
        actions: [{ click: 'button' }],
        correct: 'Load Error: Timeout',
        wrong: ['Load Nothing loaded yet', 'Load 0 products', 'Load 0 products Error: Timeout'],
        why: 'The request fails, so the single state becomes `error` with its message. Old data and the error can never be shown together by accident.',
      },
      {
        key: 'idle',
        code: `import { Component, inject, Injectable, signal } from '@angular/core';
import { of } from 'rxjs';

type ProductsState = { status: 'idle' } | { status: 'success'; items: string[] } | { status: 'error'; message: string };

@Injectable({ providedIn: 'root' })
export class ProductStore {
  private readonly _state = signal<ProductsState>({ status: 'idle' });
  readonly state = this._state.asReadonly();
  load() {
    of(['tea', 'coffee']).subscribe((items) => this._state.set({ status: 'success', items }));
  }
}

@Component({
  selector: 'app-root',
  template: \`<button (click)="store.load()">Load</button>
    @let s = store.state();
    @switch (s.status) {
      @case ('idle') { <p>Nothing loaded yet</p> }
      @case ('success') { <p>{{ s.items.length }} products</p> }
      @case ('error') { <p>Error: {{ s.message }}</p> }
    }\`,
})
export class App { store = inject(ProductStore); }`,
        correct: 'Load Nothing loaded yet',
        wrong: ['Load 2 products', 'Load 0 products', 'Load'],
        why: 'Nothing has called `load()` yet, so the state is still `idle`. An explicit idle state avoids guessing from `undefined` data whether a request has run.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-state-management-encapsulation',
    3,
    'Only what the store exposes as writable can be written from outside.',
    [
      {
        key: 'readonly-set',
        code: `import { Component, inject, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly _items = signal<string[]>([]);
  readonly items = this._items.asReadonly();
}

@Component({ selector: 'app-cart', template: '<button (click)="clear()">Clear</button>' })
export class Cart {
  store = inject(CartStore);
  clear() { this.store.items.set([]); }
}`,
        compiles: false,
        why: '`items` is a read-only `Signal`, which has no `set`. The store should offer a `clear()` method, so every change goes through code it controls.',
      },
      {
        key: 'public-writable',
        code: `import { Component, inject, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class CartStore {
  readonly items = signal<string[]>([]);
}

@Component({ selector: 'app-cart', template: '<button (click)="clear()">Clear</button>' })
export class Cart {
  store = inject(CartStore);
  clear() { this.store.items.set([]); }
}`,
        compiles: true,
        why: '`readonly` only stops reassigning the field; the signal itself is writable, so any component may change the cart. It compiles, but the store no longer controls its state.',
      },
      {
        key: 'computed-set',
        code: `import { Component, computed, inject, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly _items = signal<string[]>(['tea']);
  readonly count = computed(() => this._items().length);
}

@Component({ selector: 'app-cart', template: '<button (click)="reset()">Reset</button>' })
export class Cart {
  store = inject(CartStore);
  reset() { this.store.count.set(0); }
}`,
        compiles: false,
        why: 'A `computed` signal is always derived from its sources and has no `set`; to change the count, change the items.',
      },
    ],
  ),
  ...outputFamily(
    'ng-state-management-derived',
    4,
    ['Recompute each `computed` from the current state after every change.'],
    [
      {
        key: 'total',
        code: `import { computed, signal } from '@angular/core';

class CartStore {
  private readonly lines = signal([{ name: 'tea', price: 4, qty: 1 }]);
  readonly total = computed(() => this.lines().reduce((sum, l) => sum + l.price * l.qty, 0));
  add(name: string, price: number) {
    this.lines.update((lines) => [...lines, { name, price, qty: 1 }]);
  }
  setQty(name: string, qty: number) {
    this.lines.update((lines) => lines.map((l) => (l.name === name ? { ...l, qty } : l)));
  }
}

const cart = new CartStore();
cart.add('cake', 3);
cart.setQty('tea', 3);
console.log(cart.total());`,
        output: '15',
        why: 'After the changes the lines are tea 4 × 3 and cake 3 × 1, so the derived total is 12 + 3 = 15. The total is never stored, so it cannot be out of date.',
      },
      {
        key: 'filter',
        code: `import { computed, signal } from '@angular/core';

type Filter = 'all' | 'open' | 'done';
const todos = signal([{ title: 'a', done: true }, { title: 'b', done: false }, { title: 'c', done: false }]);
const filter = signal<Filter>('open');
const visible = computed(() =>
  todos().filter((t) => filter() === 'all' || t.done === (filter() === 'done')),
);

console.log(visible().length);
todos.update((list) => list.map((t) => (t.title === 'b' ? { ...t, done: true } : t)));
console.log(visible().length);
filter.set('done');
console.log(visible().length);`,
        output: '2\n1\n2',
        why: '`visible` depends on both `todos` and `filter`: two open todos, then one after `b` is done, then the two done ones once the filter changes.',
      },
      {
        key: 'memoized',
        code: `import { computed, signal } from '@angular/core';

const prices = signal([3, 4]);
const total = computed(() => {
  console.log('compute');
  return prices().reduce((a, b) => a + b, 0);
});

console.log(total());
console.log(total());
prices.update((p) => [...p, 5]);
console.log(total());`,
        output: 'compute\n7\n7\ncompute\n12',
        why: 'A `computed` caches its value: the second read reuses 7 without recomputing; only after `prices` changes does the next read compute again.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-state-management-duplication',
    4,
    'Ask which value is the source of truth, and whether the other could be derived from it.',
    [
      {
        key: 'count',
        scenario:
          'A store has `items = signal<Item[]>([])` and `count = signal(0)`; `add` updates both. A new `removeAll` method forgets `count`, and the badge shows 3 for an empty cart.',
        question: 'What is the best fix?',
        correct: 'Replace `count` with `computed(() => this.items().length)`',
        wrong: [
          'Reset `count` in `removeAll`, and add a unit test for it',
          'Use an `effect` that copies `items().length` into `count`',
          'Make `count` private so components cannot read it',
        ],
        why: 'Derived values should be computed, not stored: then no method can forget to update them. An effect that copies state works, but adds a second source and timing issues.',
      },
      {
        key: 'selected-copy',
        scenario:
          'A store keeps `products` and `selected = signal<Product | null>(null)`, set to a copy of the clicked product. After a price update in `products`, the details panel still shows the old price.',
        question: 'How should the selection be modeled?',
        correct:
          'Store `selectedId` and derive the selected product with `computed` from `products`',
        wrong: [
          'Update `selected` as well whenever a product changes',
          'Store the selected product in the details component instead',
          'Reload all products whenever the details panel opens',
        ],
        why: 'Keeping an id and deriving the object means there is only one copy of each product, so every view sees the latest data.',
      },
      {
        key: 'flags',
        scenario:
          'A component uses `loading`, `error` and `data` signals. After a failed retry the page shows both a spinner and an error message, and stale data underneath.',
        question: 'Which model prevents these impossible combinations?',
        correct:
          "One signal holding a union such as `{ status: 'loading' } | { status: 'success'; data: T } | { status: 'error'; error: string }`",
        wrong: [
          'Reset all three signals at the start of every request',
          'Wrap the three signals in a single `computed`',
          'Replace the booleans with numbers that count pending requests',
        ],
        why: 'With independent flags, every combination is representable, including the wrong ones. A discriminated union allows exactly one state at a time, and the type system enforces it.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-state-management-library',
    5,
    'Weigh what the library would solve against what the team already has; it is a trade-off, not a default.',
    [
      {
        key: 'small-app',
        scenario:
          'A team building a mid-sized internal app has three shared signal stores (user, cart, settings), each under 60 lines and tested. A new developer proposes adding NgRx Store “because real Angular apps use it”.',
        question: 'What is the best response?',
        correct:
          'Keep the signal services: the state is simple and well organized, and a library would add concepts and code without solving a current problem',
        wrong: [
          'Adopt NgRx Store now, because migrating later is impossible',
          'Move all three stores into one large root service to avoid a library',
          'Replace the stores with `localStorage` reads to remove shared state',
        ],
        why: 'Signals and services cover shared state for many apps. Add a library when it solves a concrete need, not by default.',
      },
      {
        key: 'large-app',
        scenario:
          'Twelve teams work on one large app. Many features react to the same events (sign-out, tenant switch), bugs are hard to trace, and teams want enforced conventions and devtools that show every state change.',
        question: 'Which conclusion is most justified?',
        correct:
          'A state library such as NgRx (Store or Signal Store) is worth evaluating, for its shared conventions, event flow and devtools',
        wrong: [
          'More root services will solve it, since a library can never help at this scale',
          'Each team should pick its own state library to stay independent',
          'Move the shared state into component inputs passed down from the root',
        ],
        why: 'At this scale, the costs of a library (learning curve, boilerplate) are outweighed by consistent patterns, traceable state changes and tooling across teams.',
      },
      {
        key: 'repetition',
        scenario:
          'An app has 25 signal stores that each re-implement the same entity list, loading and error handling, with small inconsistencies between them.',
        question: 'What is a sensible next step?',
        correct:
          'Extract the shared pattern into a reusable helper, or adopt a structured option such as NgRx Signal Store, and use it consistently',
        wrong: [
          'Merge all 25 stores into one global store so the code exists once',
          'Remove the loading and error states to reduce the code',
          'Keep copying the code, because stores should never share logic',
        ],
        why: 'Repeated, drifting store code is a real problem a shared abstraction solves; whether it is your own helper or a library, the gain comes from applying it uniformly.',
      },
    ],
  ),
  ...renderFamily(
    'ng-state-management-mutation-pitfalls',
    5,
    'Separate what the signal graph knows (notifications, cached computeds) from what a re-rendered template happens to read.',
    [
      {
        key: 'mixed-reads',
        code: `import { Component, computed, inject, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class TodoStore {
  readonly todos = signal<string[]>([]);
  readonly count = computed(() => this.todos().length);
  add(todo: string) { this.todos.update((t) => { t.push(todo); return t; }); }
}

@Component({
  selector: 'app-root',
  template: '<button (click)="store.add(\\'x\\')">Add</button><p>{{ store.count() }}/{{ store.todos().length }}</p>',
})
export class App { store = inject(TodoStore); }`,
        actions: [{ click: 'button', times: 2 }],
        correct: 'Add 0/2',
        wrong: ['Add 2/2', 'Add 0/0', 'Add 2/0'],
        why: 'The click’s event handling refreshes the view, so reading the array directly shows the mutated length 2, but the signal never changed, so the cached `count` stays 0: inconsistent UI.',
      },
      {
        key: 'no-event',
        code: `import { Component, computed, inject, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class TodoStore {
  readonly todos = signal<string[]>([]);
  readonly count = computed(() => this.todos().length);
  add(todo: string) { this.todos.update((t) => { t.push(todo); return t; }); }
}

@Component({
  selector: 'app-root',
  template: '<p>{{ store.count() }}/{{ store.todos().length }}</p>',
})
export class App {
  store = inject(TodoStore);
  constructor() { setTimeout(() => this.store.add('x'), 10); }
}`,
        correct: '0/0',
        wrong: ['1/1', '0/1', '1/0'],
        why: 'With zoneless change detection, a timer does not trigger rendering; only signal notifications do. The mutation sends none, so the view is never refreshed.',
      },
    ],
  ),
];
