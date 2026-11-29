import type { QuestionSource } from '@pracstack/content-model';
import { plain } from '../helpers';
import {
  blankFamily,
  choiceFamilyFor,
  compilesFamily,
  logsFamily,
  multiSelectFamily,
  ngCompilesFamily,
  outputFamily,
  renderFamily,
  scenarioFamily,
  throwsFamily,
} from './builders';
import { pick, signalFamilies } from './families';

// ---------------------------------------------------------------- Writable and computed signals

/** The first Angular questions (ids frozen) stay with the skill that teaches them. */
export const signalBasics: readonly QuestionSource[] = [
  ...pick(
    signalFamilies,
    'ng-signal-basics',
    'ng-signal-types',
    'ng-signal-writes',
    'ng-signal-writes-checked',
    'ng-computed-behaviour',
  ),
  ...outputFamily(
    'ng-signals-print-values',
    1,
    ['Follow each write in order; a read returns the latest value.'],
    [
      {
        key: 'set-update',
        code: `import { signal } from '@angular/core';

const count = signal(2);
count.update((c) => c * 3);
count.set(count() + 1);
console.log(count());`,
        output: '7',
        why: '`update` turns 2 into 6, then `set(count() + 1)` reads 6 and stores 7.',
      },
      {
        key: 'readonly-view',
        code: `import { signal } from '@angular/core';

const status = signal('draft');
const view = status.asReadonly();
status.set('sent');
console.log(view());`,
        output: 'sent',
        why: '`asReadonly()` is a read-only view of the same signal, not a copy, so it shows every later write.',
      },
      {
        key: 'computed-total',
        code: `import { computed, signal } from '@angular/core';

const price = signal(10);
const quantity = signal(3);
const total = computed(() => price() * quantity());
console.log(total());
quantity.set(5);
console.log(total());`,
        output: '30\n50',
        why: '`total` depends on both signals it reads, so after `quantity` changes the next read recalculates 10 × 5.',
      },
    ],
  ),
  ...renderFamily(
    'ng-signals-render-derived',
    3,
    'Event handlers write the signals; computed values follow on the next render.',
    [
      {
        key: 'cart-total',
        code: `import { Component, computed, signal } from '@angular/core';

@Component({
  selector: 'app-cart-total',
  template: '<button (click)="add()">Add</button><p>{{ count() }} items, {{ total() }} USD</p>',
})
export class App {
  readonly prices = signal<number[]>([5]);
  readonly count = computed(() => this.prices().length);
  readonly total = computed(() => this.prices().reduce((sum, p) => sum + p, 0));
  add(): void {
    this.prices.update((list) => [...list, 10]);
  }
}`,
        actions: [{ click: 'button', times: 2 }],
        correct: 'Add 3 items, 25 USD',
        wrong: ['Add 1 items, 5 USD', 'Add 3 items, 15 USD', 'Add 2 items, 20 USD'],
        why: 'Each click adds a new array with one more price, so both computed signals recalculate: 3 prices adding up to 5 + 10 + 10.',
      },
      {
        key: 'step-counter',
        code: `import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-step-counter',
  template:
    '<button class="step" (click)="step.set(5)">Step 5</button>' +
    '<button class="inc" (click)="increment()">+</button><p>{{ count() }}</p>',
})
export class App {
  readonly step = signal(1);
  readonly count = signal(0);
  increment(): void {
    this.count.update((c) => c + this.step());
  }
}`,
        actions: [{ click: '.inc' }, { click: '.step' }, { click: '.inc' }],
        correct: 'Step 5 + 6',
        wrong: ['Step 5 + 2', 'Step 5 + 10', 'Step 5 + 11'],
        why: 'The first click adds the step 1, then the step becomes 5 and the second `+` adds 5: 0 + 1 + 5 = 6.',
      },
    ],
  ),
  ...outputFamily(
    'ng-computed-recompute-count',
    4,
    ['A computed runs only when it is read, and only if a dependency changed since its last run.'],
    [
      {
        key: 'lazy-memo',
        code: `import { computed, signal } from '@angular/core';

let runs = 0;
const a = signal(1);
const doubled = computed(() => {
  runs++;
  return a() * 2;
});
console.log(runs);
doubled();
doubled();
console.log(runs);
a.set(5);
a.set(6);
console.log(runs);
console.log(doubled(), runs);`,
        output: '0\n1\n1\n12 2',
        why: 'Nothing runs until the first read; the second read reuses the memoized value; the two writes only mark it stale, so it recalculates once, on the next read.',
      },
      {
        key: 'same-value',
        code: `import { computed, signal } from '@angular/core';

let runs = 0;
const name = signal('Ada');
const upper = computed(() => {
  runs++;
  return name().toUpperCase();
});
upper();
name.set('Ada');
upper();
name.set('Grace');
upper();
upper();
console.log(runs);`,
        output: '2',
        why: 'Setting the value it already holds is not a change (`Object.is`), so only the switch to `Grace` makes `upper` run again; repeated reads reuse the cached result.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-computed-no-writes',
    4,
    'A computed must be a pure calculation of the signals it reads.',
    [
      {
        key: 'write-inside',
        code: `import { computed, signal } from '@angular/core';

const count = signal(1);
const reads = signal(0);
const doubled = computed(() => {
  reads.update((r) => r + 1);
  return count() * 2;
});
console.log(doubled());`,
        error: 'NG0600',
        correct: 'It throws NG0600: writing to a signal is not allowed inside a `computed`',
        wrong: [
          'It logs `2` and `reads` becomes 1',
          'It logs `2`, but the write to `reads` is silently skipped',
          'It loops forever, because `doubled` keeps invalidating itself',
        ],
        why: 'Angular forbids signal writes while a computed is calculating, because derived values must not have side effects. Count reads elsewhere, or use an effect for side effects.',
      },
      {
        key: 'cycle',
        code: `import { computed, type Signal, signal } from '@angular/core';

const base = signal(1);
const a: Signal<number> = computed(() => b() + base());
const b: Signal<number> = computed(() => a() + 1);
console.log(b());`,
        error: 'Detected cycle in computations',
        correct: 'It throws an error: the computed signals depend on each other in a cycle',
        wrong: [
          'It logs `NaN`, because `a` is read before it has a value',
          'It logs `2`, because the cycle stops after one step',
          'It logs `undefined`, because neither computed can finish',
        ],
        why: 'Reading `b` calculates `a`, which reads `b` while `b` is still being calculated. Angular detects the cycle and throws instead of recursing.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-signals-derive-or-store',
    4,
    'State that can be calculated from other state should not be stored separately.',
    [
      {
        key: 'total-out-of-sync',
        scenario:
          'A cart component keeps `items` and a separate `total` signal. Every method that changes `items` also calls `total.set(...)`. A newly added `removeItem` method forgot to, and users report wrong totals.',
        question: 'What is the most robust fix?',
        correct: 'Make `total` a `computed` that sums `items()`, so it can never get out of sync',
        wrong: [
          'Add an `effect` that copies the sum into the `total` signal whenever `items` changes',
          'Recalculate `total` in `ngDoCheck` so it is refreshed on every change detection',
          'Add a unit test that checks every method calls `total.set`',
        ],
        why: 'A `computed` derives the value from its dependencies on demand, so no method can forget it. Copying with an effect works but adds a delay and a second source of truth.',
      },
      {
        key: 'public-writable',
        scenario:
          'A `CartStore` service exposes `readonly items = signal<Item[]>([])`. Components all over the app call `store.items.set(...)` directly, and nobody can tell where an invalid cart came from.',
        question: 'How should the store expose its state?',
        correct:
          'Keep the writable signal private, expose `items.asReadonly()`, and offer methods such as `add` and `remove`',
        wrong: [
          'Replace the signal with a public array field that components push to',
          'Turn `items` into a `computed`, so that no component can write it',
          'Expose `computed(() => this.items())` next to the public writable signal',
        ],
        why: '`readonly` only stops reassigning the field, not calling `set`, and a `computed` could not be changed by the store either. A private writable signal with a read-only view puts every change behind the store’s own methods.',
      },
    ],
  ),
  ...outputFamily(
    'ng-computed-dynamic-deps',
    5,
    [
      'Dependencies are the signals read during the last run, and an unchanged result does not notify further.',
    ],
    [
      {
        key: 'conditional-read',
        code: `import { computed, signal } from '@angular/core';

let runs = 0;
const showName = signal(false);
const name = signal('Ada');
const label = computed(() => {
  runs++;
  return showName() ? name() : 'hidden';
});
label();
name.set('Grace');
label();
showName.set(true);
label();
name.set('Linus');
console.log(label(), runs);`,
        output: 'Linus 3',
        why: 'While `showName` is false the function never reads `name`, so changing it does not invalidate `label`. Once `showName` is true, `name` becomes a dependency: runs are 1, then 2, then 3.',
      },
      {
        key: 'equality-cutoff',
        code: `import { computed, signal } from '@angular/core';

let runs = 0;
const n = signal(3);
const isEven = computed(() => n() % 2 === 0);
const label = computed(() => {
  runs++;
  return isEven() ? 'even' : 'odd';
});
label();
n.set(5);
label();
n.set(6);
console.log(label(), runs);`,
        output: 'even 2',
        why: 'Going from 3 to 5, `isEven` recalculates but is still `false`, so `label` does not run again. Only the change to 6 changes `isEven` and reruns `label`.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- Immutable updates and equality

export const immutability: readonly QuestionSource[] = [
  ...pick(signalFamilies, 'ng-signal-options'),
  ...choiceFamilyFor(
    'ng-immutability-why',
    1,
    'Only writing the signal (`set` or `update`) tells its consumers something changed.',
    [
      {
        key: 'push-not-noticed',
        question:
          "Given `const items = signal(['a']);`, code calls `items().push('b')`. Why do computed signals that use `items` not notice?",
        correct:
          'The signal was never written: `push` changed the array it holds, and only `set` or `update` notify',
        wrong: [
          'Signals copy the array on every read, so `push` changed a temporary copy',
          'Signals only notify consumers about primitive values such as numbers',
          'Arrays inside signals are frozen, so `push` is ignored without an error',
        ],
        why: 'A signal tracks which value it holds, not what happens inside that value. Changing the array in place leaves the signal holding the same reference, and nobody is told.',
      },
      {
        key: 'right-update',
        question:
          "Which call adds `'b'` to `const items = signal(['a']);` so that every consumer is notified?",
        correct: "`items.update((list) => [...list, 'b'])`",
        wrong: [
          "`items().push('b')`",
          "`items.update((list) => { list.push('b'); return list; })`",
          "`items().concat('b')`",
        ],
        why: 'Spreading into a new array gives the signal a new reference, so it counts as a change. `concat` also creates a new array, but without `set` or `update` it is never stored.',
      },
    ],
  ),
  ...outputFamily(
    'ng-immutability-mutation-output',
    2,
    ['A signal notifies only when it gets a value that is not `Object.is`-equal to the old one.'],
    [
      {
        key: 'push-read',
        code: `import { computed, signal } from '@angular/core';

const items = signal(['a']);
const count = computed(() => items().length);
console.log(count());
items().push('b');
console.log(count());`,
        output: '1\n1',
        why: '`push` changes the array without writing the signal, so `count` keeps its memoized value of 1.',
      },
      {
        key: 'update-same-array',
        code: `import { computed, signal } from '@angular/core';

const items = signal(['a']);
const count = computed(() => items().length);
console.log(count());
items.update((list) => {
  list.push('b');
  return list;
});
console.log(count());`,
        output: '1\n1',
        why: 'The updater returns the same array it received. By `Object.is` the old and new values are equal, so the write is ignored and `count` is not recalculated.',
      },
      {
        key: 'update-spread',
        code: `import { computed, signal } from '@angular/core';

const items = signal(['a']);
const count = computed(() => items().length);
console.log(count());
items.update((list) => [...list, 'b']);
console.log(count());`,
        output: '1\n2',
        why: 'The spread creates a new array, so the signal changes and `count` recalculates on the next read.',
      },
    ],
  ),
  ...blankFamily(
    'ng-immutability-nested-blank',
    2,
    'Copy every level you change, and keep the parts you do not change.',
    [
      {
        key: 'nested-object',
        prompt:
          'Complete the update so the city changes and the zip code is kept, without mutating.',
        template: `import { signal } from '@angular/core';

const user = signal({ name: 'Ada', address: { city: 'London', zip: 'N1' } });
user.update((u) => ({ ...u, address: { {{blank:spread}}, city: 'Oslo' } }));`,
        blanks: { spread: ['...u.address'] },
        why: 'Both the outer object and the `address` object are new, and `...u.address` copies the zip code before `city` is overwritten.',
      },
      {
        key: 'toggle-item',
        prompt: 'Complete `toggle` so it flips one todo and returns a new list.',
        template: `import { signal } from '@angular/core';

interface Todo {
  id: number;
  done: boolean;
}
const todos = signal<Todo[]>([{ id: 1, done: false }]);
function toggle(id: number): void {
  todos.update((list) => list.{{blank:method}}((t) => (t.id === id ? { ...t, done: !t.done } : t)));
}`,
        blanks: { method: ['map'] },
        why: '`map` returns a new array with a new object for the changed todo, and keeps the other todos as they are.',
      },
      {
        key: 'remove-item',
        prompt: 'Complete `remove` so it returns a new list without the todo.',
        template: `import { signal } from '@angular/core';

interface Todo {
  id: number;
  done: boolean;
}
const todos = signal<Todo[]>([{ id: 1, done: false }]);
function remove(id: number): void {
  todos.update((list) => list.{{blank:method}}((t) => t.id !== id));
}`,
        blanks: { method: ['filter'] },
        why: '`filter` builds a new array, unlike `splice`, which removes in place and keeps the same reference.',
      },
    ],
  ),
  ...renderFamily(
    'ng-immutability-render',
    3,
    'A click refreshes the template, but a computed only recalculates when its signals change.',
    [
      {
        key: 'push-computed',
        code: `import { Component, computed, signal } from '@angular/core';

@Component({
  selector: 'app-push-computed',
  template: '<button (click)="add()">Add</button><p>{{ count() }} tags</p>',
})
export class App {
  readonly tags = signal(['angular']);
  readonly count = computed(() => this.tags().length);
  add(): void {
    this.tags().push('signals');
  }
}`,
        actions: [{ click: 'button', times: 2 }],
        correct: 'Add 1 tags',
        wrong: ['Add 3 tags', 'Add 2 tags', 'Add 0 tags'],
        why: 'The template is refreshed after each click, but `count` is memoized and `tags` was never written, so it keeps returning 1.',
      },
      {
        key: 'spread-computed',
        code: `import { Component, computed, signal } from '@angular/core';

@Component({
  selector: 'app-spread-computed',
  template: '<button (click)="add()">Add</button><p>{{ count() }} tags</p>',
})
export class App {
  readonly tags = signal(['angular']);
  readonly count = computed(() => this.tags().length);
  add(): void {
    this.tags.update((list) => [...list, 'signals']);
  }
}`,
        actions: [{ click: 'button', times: 2 }],
        correct: 'Add 3 tags',
        wrong: ['Add 1 tags', 'Add 2 tags', 'Add 4 tags'],
        why: 'Each click stores a new array, so `count` recalculates: one tag plus two added.',
      },
      {
        key: 'push-direct-read',
        code: `import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-push-direct-read',
  template: '<button (click)="add()">Add</button><p>{{ tags().length }} tags</p>',
})
export class App {
  readonly tags = signal(['angular']);
  add(): void {
    this.tags().push('signals');
  }
}`,
        actions: [{ click: 'button', times: 2 }],
        correct: 'Add 3 tags',
        wrong: ['Add 1 tags', 'Add 2 tags', 'Add 0 tags'],
        why: 'It only appears to work: the click marks this view for refresh, and the template reads the mutated array again. A `computed`, an effect or another component reading `tags` would not be told.',
      },
    ],
  ),
  ...outputFamily(
    'ng-immutability-default-equal',
    3,
    ['By default a signal compares the old and new value with `Object.is`.'],
    [
      {
        key: 'same-reference',
        code: `import { computed, signal } from '@angular/core';

let runs = 0;
const user = signal({ name: 'Ada' });
const greeting = computed(() => {
  runs++;
  return 'Hi ' + user().name;
});
greeting();
user().name = 'Grace';
user.set(user());
console.log(greeting(), runs);`,
        output: 'Hi Ada 1',
        why: 'Setting the same object is not a change by `Object.is`, so `greeting` keeps its cached text, even though the object was mutated underneath it.',
      },
      {
        key: 'equal-content',
        code: `import { computed, signal } from '@angular/core';

let runs = 0;
const user = signal({ name: 'Ada' });
const greeting = computed(() => {
  runs++;
  return 'Hi ' + user().name;
});
greeting();
user.set({ name: 'Ada' });
console.log(greeting(), runs);`,
        output: 'Hi Ada 2',
        why: 'A new object is a different reference, so it counts as a change even with the same content, and `greeting` runs again.',
      },
      {
        key: 'nan',
        code: `import { computed, signal } from '@angular/core';

let runs = 0;
const ratio = signal(NaN);
const label = computed(() => {
  runs++;
  return String(ratio());
});
label();
ratio.set(NaN);
console.log(label(), runs);`,
        output: 'NaN 1',
        why: '`Object.is(NaN, NaN)` is `true` (unlike `NaN === NaN`), so setting `NaN` again is not a change.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-immutability-which-notify',
    3,
    'Ask of each call: does the signal end up holding a different reference?',
    [
      {
        key: 'arrays',
        question:
          'Given `const items = signal([3, 1, 2]);`, which calls notify the consumers of `items`?',
        options: [
          '`items.update((l) => [...l, 4])`',
          '`items.update((l) => l.sort())`',
          '`items.update((l) => l.filter((n) => n > 1))`',
          '`items().reverse()`',
          '`items.update((l) => [...l].sort())`',
        ],
        correct: [
          '`items.update((l) => [...l, 4])`',
          '`items.update((l) => l.filter((n) => n > 1))`',
          '`items.update((l) => [...l].sort())`',
        ],
        why: '`sort` and `reverse` work in place and return the same array, so the signal sees no change. Spreading and `filter` produce new arrays.',
      },
      {
        key: 'objects',
        question:
          "Given `const user = signal({ name: 'Ada', age: 36 });`, which calls notify the consumers of `user`?",
        options: [
          "`user.update((u) => ({ ...u, name: 'Grace' }))`",
          "`user().name = 'Grace'`",
          "`user.update((u) => Object.assign(u, { name: 'Grace' }))`",
          "`user.update((u) => Object.assign({}, u, { name: 'Grace' }))`",
          "`user.set({ name: 'Ada', age: 36 })`",
        ],
        correct: [
          "`user.update((u) => ({ ...u, name: 'Grace' }))`",
          "`user.update((u) => Object.assign({}, u, { name: 'Grace' }))`",
          "`user.set({ name: 'Ada', age: 36 })`",
        ],
        why: '`Object.assign(u, …)` mutates and returns the same object, and assigning `user().name` never writes the signal. A new object counts as a change, even when its content is the same.',
      },
    ],
  ),
  ...outputFamily(
    'ng-immutability-custom-equal',
    4,
    ['When `equal` returns `true`, the new value is treated as no change at all.'],
    [
      {
        key: 'equal-by-id',
        code: `import { signal } from '@angular/core';

const user = signal({ id: 1, name: 'Ada' }, { equal: (a, b) => a.id === b.id });
user.set({ id: 1, name: 'Grace' });
console.log(user().name);
user.set({ id: 2, name: 'Linus' });
console.log(user().name);`,
        output: 'Ada\nLinus',
        why: 'Because `equal` says the first new value equals the old one, the signal keeps the old object: the edited name is lost. Only the different `id` is stored.',
      },
      {
        key: 'computed-equal',
        code: `import { computed, signal } from '@angular/core';

let runs = 0;
const scores = signal([3, 8, 5]);
const passed = computed(() => scores().filter((s) => s >= 5), {
  equal: (a, b) => a.length === b.length && a.every((v, i) => v === b[i]),
});
const label = computed(() => {
  runs++;
  return passed().join('+');
});
label();
scores.set([2, 8, 5]);
label();
scores.set([8, 5, 9]);
console.log(label(), runs);`,
        output: '8+5+9 2',
        why: '`filter` always returns a new array, but the custom `equal` sees `[8, 5]` again after the first change, so `label` does not rerun. The second change adds 9 and reruns it.',
      },
    ],
  ),
  ...compilesFamily(
    'ng-immutability-readonly-types',
    4,
    'Read-only types let the compiler catch in-place mutations of signal values.',
    [
      {
        key: 'readonly-array-push',
        code: `import { signal } from '@angular/core';

const tags = signal<readonly string[]>(['angular']);
tags().push('signals');`,
        compiles: false,
        why: 'A `readonly string[]` has no `push`, so the mutation that would bypass the signal is a compile error.',
      },
      {
        key: 'readonly-array-spread',
        code: `import { signal } from '@angular/core';

const tags = signal<readonly string[]>(['angular']);
tags.update((list) => [...list, 'signals']);`,
        compiles: true,
        why: 'Spreading a read-only array into a new one is allowed, and a mutable `string[]` is assignable to `readonly string[]`.',
      },
      {
        key: 'readonly-object',
        code: `import { signal } from '@angular/core';

interface User {
  readonly name: string;
  readonly roles: readonly string[];
}
const user = signal<User>({ name: 'Ada', roles: [] });
user.update((u) => {
  u.name = 'Grace';
  return u;
});`,
        compiles: false,
        why: "`name` is `readonly`, so assigning it is an error, which also prevents returning the same mutated object. Write `({ ...u, name: 'Grace' })` instead.",
      },
    ],
  ),
  ...scenarioFamily(
    'ng-immutability-bug-reports',
    5,
    'Check whether the signal really got a new value, and what decides that.',
    [
      {
        key: 'orders-badge',
        scenario:
          'After a click on Add, the orders table shows the new row, but the order count badge, a `computed` of `orders().length`, keeps the old number.',
        question: 'What is the cause?',
        code: plain(`addOrder(order: Order): void {
  this.orders().push(order);
}`),
        correct:
          '`push` mutates the array without writing the signal, so the computed keeps its cached count; the table re-read the array only because the click refreshed the view',
        wrong: [
          'Computed signals are refreshed by a timer after the click, so the badge is just late',
          'The badge component needs `ChangeDetectorRef.detectChanges()` after each push',
          'Arrays held in signals must be declared `readonly`, or Angular ignores changes to them',
        ],
        why: 'Use `this.orders.update((list) => [...list, order])`. Code that happens to re-read the array hides the bug until a memoized consumer exposes it.',
      },
      {
        key: 'equal-hides-edit',
        scenario:
          'To avoid needless re-renders, a profile signal was created with `{ equal: (a, b) => a.id === b.id }`. After saving, the form calls `profile.set(updated)` with the new name, but the page keeps showing the old name.',
        question: 'What is going on?',
        correct:
          'The `equal` function reports the new profile as equal, so the signal keeps the old object; compare the fields that matter or drop the custom `equal`',
        wrong: [
          'The page needs `profile.update` instead of `profile.set` for objects',
          'The signal stored the new object, but the template caches the old text until reload',
          'Custom `equal` functions only apply to `computed`, so the call to `set` is ignored',
        ],
        why: 'When `equal` returns `true`, the write is discarded entirely, not just the notification. An `equal` must only call values equal when every consumer would see no difference.',
      },
      {
        key: 'poll-redraws',
        scenario:
          '`visibleRows = computed(() => this.rows().filter((r) => r.active))`. A poll calls `rows.set(freshRows)` every 10 seconds with a new array, even when nothing changed, and an expensive chart that reads `visibleRows` redraws every time.',
        question: 'Which change stops the needless redraws without missing real changes?',
        correct:
          'Give `visibleRows` an `equal` function that compares the rows (for example by id and version), so an unchanged result stops there',
        wrong: [
          'Read `rows` with `untracked` inside `visibleRows`, so the poll no longer affects it',
          'Apply the poll result with `splice` on the existing array instead of calling `set`',
          'Replace `visibleRows` with an effect that writes the filtered rows into a second signal',
        ],
        why: 'A computed that returns an equal result (by its `equal`) does not notify its consumers. `untracked` or in-place mutation would also hide the real changes.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- Effects

export const effects: readonly QuestionSource[] = [
  ...pick(signalFamilies, 'ng-effect-and-untracked'),
  ...choiceFamilyFor(
    'ng-effects-purpose',
    1,
    'Effects are for side effects; derived values belong in `computed`.',
    [
      {
        key: 'what-for',
        question: 'What is `effect()` meant for?',
        correct:
          'Running side effects, such as logging or saving to `localStorage`, when the signals it reads change',
        wrong: [
          'Deriving a new value from other signals for the template to show',
          'Loading data before a route is activated',
          'Defining the order in which components are rendered',
        ],
        why: 'An effect reacts to signal changes by doing something outside the signal graph. It returns no value; use `computed` to derive values.',
      },
      {
        key: 'full-name',
        question:
          'A component has `firstName` and `lastName` signals and shows the full name. What should produce `fullName`?',
        correct: 'A `computed` that joins `firstName()` and `lastName()`',
        wrong: [
          'An `effect` that sets a `fullName` signal whenever either name changes',
          'An `effect` created with the `allowSignalWrites` option',
          'A method called from `ngOnInit` that sets a `fullName` signal',
        ],
        why: 'The full name is pure derived state: a `computed` is always in sync, lazy and memoized, while an effect copying it adds a delay and a second source of truth.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-effects-good-uses',
    2,
    'An effect talks to the world outside signals; it should not compute state for them.',
    [
      {
        key: 'jobs',
        question: 'Which are reasonable jobs for an `effect`?',
        options: [
          'Saving a draft to `localStorage` whenever it changes',
          'Sending an analytics event when the selected tab changes',
          'Calculating the cart total that the template shows',
          'Resetting the selected item to the first one whenever the list changes',
          'Passing new data to a third-party chart library that is not signal-aware',
        ],
        correct: [
          'Saving a draft to `localStorage` whenever it changes',
          'Sending an analytics event when the selected tab changes',
          'Passing new data to a third-party chart library that is not signal-aware',
        ],
        why: 'Storage, analytics and non-Angular libraries are side effects. A total is a `computed`; a selection that resets from a list is a `linkedSignal`.',
      },
      {
        key: 'facts',
        question: 'Which statements about `effect()` in Angular 22 are true?',
        options: [
          'An effect runs at least once after it is created',
          'An effect created in a component is destroyed with the component',
          'Writing a signal inside an effect requires the `allowSignalWrites` option',
          'An effect runs synchronously at the moment a signal it reads is set',
          '`effect()` returns the value its function returns',
        ],
        correct: [
          'An effect runs at least once after it is created',
          'An effect created in a component is destroyed with the component',
        ],
        why: 'Effects run once to find their dependencies, then again after changes, scheduled rather than synchronous. `allowSignalWrites` is deprecated and no longer needed, and `effect()` returns an `EffectRef`.',
      },
    ],
  ),
  ...logsFamily(
    'ng-effects-runs',
    2,
    'An effect runs once to start, then again after each change of a signal it read.',
    [
      {
        key: 'initial',
        code: `import { Component, effect, signal } from '@angular/core';

@Component({
  selector: 'app-counter',
  template: '<button (click)="increment()">+</button>',
})
export class App {
  readonly count = signal(0);
  constructor() {
    effect(() => console.log('count ' + this.count()));
  }
  increment(): void {
    this.count.update((c) => c + 1);
  }
}`,
        component: 'App',
        correct: 'count 0',
        wrong: ['count 0, count 0', 'count 1', 'count undefined'],
        why: 'Every effect runs once after it is created, which is how it learns which signals it depends on. Without a change it does not run again.',
      },
      {
        key: 'after-clicks',
        code: `import { Component, effect, signal } from '@angular/core';

@Component({
  selector: 'app-click-counter',
  template: '<button (click)="increment()">+</button>',
})
export class App {
  readonly count = signal(0);
  constructor() {
    effect(() => console.log('count ' + this.count()));
  }
  increment(): void {
    this.count.update((c) => c + 1);
  }
}`,
        component: 'App',
        actions: [{ click: 'button', times: 2 }],
        correct: 'count 0, count 1, count 2',
        wrong: ['count 1, count 2', 'count 0, count 2', 'count 2'],
        why: 'The first run logs 0; each click changes `count`, and the app settles between the clicks, so the effect runs after each one.',
      },
    ],
  ),
  ...logsFamily(
    'ng-effects-batching',
    3,
    'Effects are scheduled, not run on every write, and only real changes schedule them.',
    [
      {
        key: 'two-writes',
        code: `import { Component, effect, signal } from '@angular/core';

@Component({
  selector: 'app-save-status',
  template: '<button (click)="save()">Save</button>',
})
export class App {
  readonly status = signal('idle');
  constructor() {
    effect(() => console.log('status ' + this.status()));
  }
  save(): void {
    this.status.set('saving');
    this.status.set('saved');
  }
}`,
        component: 'App',
        actions: [{ click: 'button' }],
        correct: 'status idle, status saved',
        wrong: [
          'status idle, status saving, status saved',
          'status saving, status saved',
          'status idle, status saving',
        ],
        why: 'Both writes happen in the same handler before the effect gets a chance to run, so it runs once and sees only the latest value.',
      },
      {
        key: 'same-value',
        code: `import { Component, effect, signal } from '@angular/core';

@Component({
  selector: 'app-theme-toggle',
  template: '<button (click)="light()">Light</button>',
})
export class App {
  readonly theme = signal('light');
  constructor() {
    effect(() => console.log('theme ' + this.theme()));
  }
  light(): void {
    this.theme.set('light');
  }
}`,
        component: 'App',
        actions: [{ click: 'button', times: 2 }],
        correct: 'theme light',
        wrong: [
          'theme light, theme light, theme light',
          'theme light, theme light',
          'theme dark, theme light',
        ],
        why: 'Setting the value the signal already holds is not a change, so the effect is never scheduled again.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-effects-injection-context',
    3,
    '`effect()` needs an injection context to know when to destroy itself.',
    [
      {
        key: 'ng-on-init',
        code: `import { Component, effect, type OnInit, signal } from '@angular/core';

@Component({ selector: 'app-ng-on-init', template: '<p>{{ query() }}</p>' })
export class App implements OnInit {
  readonly query = signal('');
  ngOnInit(): void {
    effect(() => console.log(this.query()));
  }
}`,
        component: 'App',
        error: 'NG0203',
        correct: 'It fails with NG0203: `effect()` can only be used in an injection context',
        wrong: [
          'It logs an empty line once, like an effect in the constructor',
          'It works, but the effect is never destroyed',
          'Nothing happens until `query` changes for the first time',
        ],
        why: '`ngOnInit` runs outside the injection context. Create the effect in the constructor or a field initializer, or pass `{ injector }`.',
      },
      {
        key: 'click-handler',
        code: `import { Component, effect, signal } from '@angular/core';

@Component({ selector: 'app-click-handler', template: '<button (click)="watch()">Watch</button>' })
export class App {
  readonly query = signal('');
  watch(): void {
    effect(() => console.log(this.query()));
  }
}`,
        component: 'App',
        actions: [{ click: 'button' }],
        error: 'NG0203',
        correct: 'The click fails with NG0203: `effect()` can only be used in an injection context',
        wrong: [
          'The click logs an empty line, and every later click adds another effect',
          'The click creates a root effect that lives as long as the app',
          'The click logs nothing, because `query` has not changed',
        ],
        why: 'An event handler is not an injection context, so Angular reports NG0203 to the error handler. If an effect must start later, pass an `injector` saved during construction.',
      },
      {
        key: 'module-scope',
        code: `import { effect, signal } from '@angular/core';

const count = signal(0);
effect(() => console.log(count()));`,
        error: 'NG0203',
        correct: 'It throws NG0203: `effect()` can only be used in an injection context',
        wrong: [
          'It logs `0` once',
          'It logs nothing until `count` changes',
          'It runs the effect synchronously on every `set` from then on',
        ],
        why: 'Unlike `signal` and `computed`, an effect is tied to an injector (for scheduling and cleanup), so top-level code cannot create one.',
      },
    ],
  ),
  ...blankFamily(
    'ng-effects-injector-option',
    3,
    'Save an injector while you are in an injection context, and use it later.',
    [
      {
        key: 'option',
        prompt: 'Complete the code so the effect can be created later, outside the constructor.',
        template: `import { Component, effect, inject, Injector, signal } from '@angular/core';

@Component({ selector: 'app-theme-sync', template: '' })
export class App {
  private readonly injector = inject(Injector);
  readonly theme = signal('light');
  startSync(): void {
    effect(() => localStorage.setItem('theme', this.theme()), { {{blank:option}}: this.injector });
  }
}`,
        blanks: { option: ['injector'] },
        why: 'The `injector` option gives the effect the injection context it needs; it is destroyed with that injector (here, the component).',
      },
      {
        key: 'run-in-context',
        prompt: 'Complete the code so `effect()` runs inside the component’s injection context.',
        template: `import { Component, effect, inject, Injector, runInInjectionContext, signal } from '@angular/core';

@Component({ selector: 'app-theme-context', template: '' })
export class App {
  private readonly injector = inject(Injector);
  readonly theme = signal('light');
  startSync(): void {
    {{blank:fn}}(this.injector, () => {
      effect(() => localStorage.setItem('theme', this.theme()));
    });
  }
}`,
        blanks: { fn: ['runInInjectionContext'] },
        why: '`runInInjectionContext` runs a function as if it were in an injection context, so `effect()` and `inject()` inside it work.',
      },
    ],
  ),
  ...logsFamily(
    'ng-effects-cleanup',
    4,
    'Cleanup registered with `onCleanup` runs before the next run and when the effect is destroyed.',
    [
      {
        key: 'on-cleanup',
        code: `import { Component, effect, signal } from '@angular/core';

@Component({ selector: 'app-on-cleanup', template: '<button (click)="switchRoom()">Switch</button>' })
export class App {
  readonly room = signal('a');
  constructor() {
    effect((onCleanup) => {
      const r = this.room();
      console.log('join ' + r);
      onCleanup(() => console.log('leave ' + r));
    });
  }
  switchRoom(): void {
    this.room.set('b');
  }
}`,
        component: 'App',
        question:
          'What does the console show if you click `button` and the component is then destroyed? (Lines separated by commas.)',
        actions: [{ click: 'button' }],
        correct: 'join a, leave a, join b, leave b',
        wrong: [
          'join a, leave a, join b',
          'join a, join b, leave a, leave b',
          'leave a, join a, leave b, join b',
        ],
        why: 'Before the effect runs again, Angular calls the cleanup from the previous run, so the old room is left before the new one is joined. Destroying the component destroys the effect, which runs the last cleanup.',
      },
      {
        key: 'returned-function',
        code: `import { Component, effect, signal } from '@angular/core';

@Component({ selector: 'app-returned-function', template: '<button (click)="switchRoom()">Switch</button>' })
export class App {
  readonly room = signal('a');
  constructor() {
    effect(() => {
      const r = this.room();
      console.log('join ' + r);
      return () => console.log('leave ' + r);
    });
  }
  switchRoom(): void {
    this.room.set('b');
  }
}`,
        component: 'App',
        question:
          'What does the console show if you click `button` and the component is then destroyed? (Lines separated by commas.)',
        actions: [{ click: 'button' }],
        correct: 'join a, join b',
        wrong: ['join a, leave a, join b, leave b', 'join a, join b, leave a', 'join a, leave a'],
        why: 'Angular ignores a returned function (that is how React’s `useEffect` works, not Angular’s). Register cleanup with the `onCleanup` argument.',
      },
    ],
  ),
  ...logsFamily(
    'ng-effects-untracked-logs',
    4,
    'Every signal read while the effect runs is a dependency, even inside a method it calls.',
    [
      {
        key: 'untracked-page',
        code: `import { Component, effect, signal, untracked } from '@angular/core';

@Component({
  selector: 'app-untracked-page',
  template:
    '<button class="page" (click)="nextPage()">Page</button>' +
    '<button class="user" (click)="user.set(\\'grace\\')">User</button>',
})
export class App {
  readonly user = signal('ada');
  readonly page = signal(1);
  constructor() {
    effect(() => console.log(this.user() + ' ' + untracked(() => this.page())));
  }
  nextPage(): void {
    this.page.update((p) => p + 1);
  }
}`,
        component: 'App',
        actions: [{ click: '.page' }, { click: '.user' }],
        correct: 'ada 1, grace 2',
        wrong: ['ada 1, ada 2, grace 2', 'ada 1, grace 1', 'ada 1, ada 2'],
        why: '`page` is read inside `untracked`, so changing it does not rerun the effect. When `user` changes, the effect runs and reads the current page, 2.',
      },
      {
        key: 'hidden-dependency',
        code: `import { Component, effect, signal } from '@angular/core';

@Component({
  selector: 'app-hidden-dependency',
  template: '<button class="page" (click)="nextPage()">Page</button>',
})
export class App {
  readonly user = signal('ada');
  readonly page = signal(1);
  constructor() {
    effect(() => this.report(this.user()));
  }
  report(user: string): void {
    console.log(user + ' ' + this.page());
  }
  nextPage(): void {
    this.page.update((p) => p + 1);
  }
}`,
        component: 'App',
        actions: [{ click: '.page' }],
        correct: 'ada 1, ada 2',
        wrong: ['ada 1', 'ada 2', 'ada 1, ada 1'],
        why: '`report` reads `page` while the effect is running, so `page` becomes a dependency too. Wrap such calls in `untracked(() => this.report(user))` when only `user` should trigger the effect.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-effects-avoid-writes',
    4,
    'An effect that only copies or resets signal state can usually be replaced.',
    [
      {
        key: 'copy-to-signal',
        scenario:
          "A code review finds `effect(() => this.fullName.set(this.first() + ' ' + this.last()))`. The template briefly shows an outdated name after edits.",
        question: 'What should replace it?',
        correct: "`readonly fullName = computed(() => this.first() + ' ' + this.last())`",
        wrong: [
          'The same effect with `{ allowSignalWrites: true }`',
          'The same effect wrapped in `untracked`',
          'A second effect that also sets `fullName` when the template renders',
        ],
        why: 'Copying derived state through an effect means an extra round of change detection and a value that can lag behind. A `computed` is always current.',
      },
      {
        key: 'allow-signal-writes',
        scenario:
          'Code written for Angular 17 creates effects with `{ allowSignalWrites: true }` so they can write signals. The team is upgrading to Angular 22.',
        question: 'What should they do with that option?',
        correct:
          'Remove it: it is deprecated, signal writes in effects are allowed by default, and each such effect is worth reviewing',
        wrong: [
          'Keep it: without it, effects throw an error when they write a signal',
          'Replace it with `{ manualCleanup: true }`, its new name',
          'Move the writes into `untracked`, which is required for writes since Angular 19',
        ],
        why: 'Since Angular 19 effects may write signals without the flag, which is now deprecated. Allowed is not the same as recommended: many such effects are better as `computed` or `linkedSignal`.',
      },
      {
        key: 'reset-selection',
        scenario:
          'When the `products` input changes, a component resets its `selected` signal to the first product with an effect, but the user must still be able to pick another product.',
        question: 'Which replacement is the recommended one?',
        correct: '`readonly selected = linkedSignal(() => this.products()[0])`',
        wrong: [
          '`readonly selected = computed(() => this.products()[0])`',
          'Resetting `selected` in `ngDoCheck` whenever the list length differs',
          'Keeping the effect but reading `products` with `untracked`',
        ],
        why: '`linkedSignal` is writable like `signal`, yet resets from its source whenever the source changes. A `computed` could not be set by the user.',
      },
    ],
  ),
  ...logsFamily(
    'ng-effects-timing',
    5,
    'Component effects run during change detection, after the constructor and the init hooks.',
    [
      {
        key: 'order',
        code: `import { Component, effect, type OnInit, signal } from '@angular/core';

@Component({ selector: 'app-hook-order', template: '<p>{{ n() }}</p>' })
export class App implements OnInit {
  readonly n = signal(1);
  constructor() {
    console.log('constructor');
    effect(() => console.log('effect ' + this.n()));
  }
  ngOnInit(): void {
    console.log('init');
    this.n.set(2);
  }
}`,
        component: 'App',
        correct: 'constructor, init, effect 2',
        wrong: [
          'constructor, effect 1, init, effect 2',
          'constructor, effect 1, init',
          'effect 1, constructor, init, effect 2',
        ],
        why: 'Creating the effect only schedules it. It first runs during change detection, after `ngOnInit` has already set `n` to 2, so it runs once with the latest value.',
      },
      {
        key: 'effect-writes-display',
        code: `import { Component, effect, signal } from '@angular/core';

@Component({ selector: 'app-effect-writes-display', template: '<button (click)="n.set(5)">Set</button>' })
export class App {
  readonly n = signal(1);
  readonly doubled = signal(0);
  constructor() {
    effect(() => this.doubled.set(this.n() * 2));
    effect(() => console.log('doubled ' + this.doubled()));
  }
}`,
        component: 'App',
        actions: [{ click: 'button' }],
        correct: 'doubled 2, doubled 10',
        wrong: [
          'doubled 0, doubled 2, doubled 10',
          'doubled 0, doubled 10',
          'doubled 2, doubled 2, doubled 10',
        ],
        why: 'The effects first run in the order they were created: the first one writes 2 before the second one ever reads `doubled`, so 0 is never logged. Such chains of effects are hard to follow; `computed(() => this.n() * 2)` needs no effect at all.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- linkedSignal and resource

export const linkedSignalResource: readonly QuestionSource[] = [
  ...pick(signalFamilies, 'ng-linked-signal'),
  ...choiceFamilyFor(
    'ng-linked-resource-purpose',
    1,
    'One is writable state that follows a source; the other loads async values into signals.',
    [
      {
        key: 'size-picker',
        question:
          'A size picker should reset to the first available size whenever the product changes, while the user can still pick another size. Which API fits best?',
        correct: '`linkedSignal`',
        wrong: ['`computed`', '`resource`', '`effect` that calls `set`'],
        why: '`linkedSignal` is a writable signal whose value is recomputed whenever its source changes. A `computed` cannot be set by the user.',
      },
      {
        key: 'load-user',
        question:
          'Which API loads a user with an async function whenever a `userId` signal changes, and exposes the value, loading status and error as signals?',
        correct: '`resource`',
        wrong: [
          '`linkedSignal`',
          '`computed` with an `async` function',
          '`effect` that awaits a `fetch`',
        ],
        why: '`resource` reruns its `loader` when `params` change and offers `value()`, `status()`, `isLoading()` and `error()`. A computed with an async function would just hold a Promise.',
      },
    ],
  ),
  ...outputFamily(
    'ng-linked-signal-output',
    2,
    ['A linked signal keeps a value you set until its source changes.'],
    [
      {
        key: 'reset-on-change',
        code: `import { linkedSignal, signal } from '@angular/core';

const sizes = signal(['S', 'M', 'L']);
const selected = linkedSignal(() => sizes()[0]);
selected.set('L');
console.log(selected());
sizes.set(['XS', 'S']);
console.log(selected());`,
        output: 'L\nXS',
        why: 'The user’s choice `L` is kept until `sizes` changes; then the computation runs again and picks the new first size.',
      },
      {
        key: 'same-source',
        code: `import { linkedSignal, signal } from '@angular/core';

const page = signal(1);
const title = linkedSignal(() => 'Page ' + page());
title.set('Custom');
page.set(1);
console.log(title());
page.set(2);
console.log(title());`,
        output: 'Custom\nPage 2',
        why: 'Setting `page` to the value it already has is no change, so the custom title stays. A real change to 2 recomputes it.',
      },
    ],
  ),
  ...compilesFamily(
    'ng-linked-signal-writes',
    3,
    '`linkedSignal` returns a `WritableSignal` typed by its computation.',
    [
      {
        key: 'set-linked',
        code: `import { linkedSignal, signal } from '@angular/core';

const product = signal('book');
const quantity = linkedSignal({ source: product, computation: () => 1 });
quantity.set(5);`,
        compiles: true,
        why: 'Unlike `computed`, a linked signal is writable; its value is reset to 1 whenever `product` changes.',
      },
      {
        key: 'set-wrong-type',
        code: `import { linkedSignal, signal } from '@angular/core';

const page = signal(1);
const offset = linkedSignal({ source: page, computation: (p) => p * 20 });
offset.set('40');`,
        compiles: false,
        why: 'The computation returns a `number`, so the signal is a `WritableSignal<number>` and a string is rejected.',
      },
      {
        key: 'computation-source-type',
        code: `import { linkedSignal, signal } from '@angular/core';

const query = signal('angular');
const length = linkedSignal({ source: query, computation: (q: number) => q + 1 });`,
        compiles: false,
        why: 'The computation receives the source’s value, a `string`, so declaring its parameter as `number` is a type error.',
      },
    ],
  ),
  ...renderFamily(
    'ng-linked-signal-render',
    3,
    'Local changes stay until the source changes; then the computation decides the value.',
    [
      {
        key: 'reset-quantity',
        code: `import { Component, linkedSignal, signal } from '@angular/core';

@Component({
  selector: 'app-reset-quantity',
  template:
    '<button class="more" (click)="more()">+</button>' +
    '<button class="pen" (click)="product.set(\\'pen\\')">Pen</button>' +
    '<p>{{ product() }} x{{ quantity() }}</p>',
})
export class App {
  readonly product = signal('book');
  readonly quantity = linkedSignal({ source: this.product, computation: () => 1 });
  more(): void {
    this.quantity.update((q) => q + 1);
  }
}`,
        actions: [{ click: '.more', times: 2 }, { click: '.pen' }],
        correct: '+ Pen pen x1',
        wrong: ['+ Pen pen x3', '+ Pen book x3', '+ Pen pen x2'],
        why: 'The two clicks raise the quantity to 3, but switching the product changes the source, so the computation resets it to 1.',
      },
      {
        key: 'minimum-per-product',
        code: `import { Component, linkedSignal, signal } from '@angular/core';

@Component({
  selector: 'app-minimum-per-product',
  template:
    '<button class="more" (click)="more()">+</button>' +
    '<button class="pen" (click)="product.set(\\'pen\\')">Pen</button>' +
    '<p>{{ product() }} x{{ quantity() }}</p>',
})
export class App {
  readonly product = signal('book');
  readonly quantity = linkedSignal({
    source: this.product,
    computation: (p): number => (p === 'pen' ? 10 : 1),
  });
  more(): void {
    this.quantity.update((q) => q + 1);
  }
}`,
        actions: [{ click: '.more' }, { click: '.pen' }, { click: '.more' }],
        correct: '+ Pen pen x11',
        wrong: ['+ Pen pen x3', '+ Pen pen x12', '+ Pen pen x10'],
        why: 'The first `+` makes the book quantity 2; switching to a pen resets it to the pen minimum, 10; the last `+` makes it 11.',
      },
    ],
  ),
  ...blankFamily(
    'ng-resource-options-blank',
    2,
    'A resource has a reactive `params` function and an async `loader` that receives them.',
    [
      {
        key: 'params',
        prompt: 'Complete the option that makes the resource reload when `id` changes.',
        template: `import { Component, resource, signal } from '@angular/core';

@Component({ selector: 'app-user-params', template: '' })
export class App {
  readonly id = signal(1);
  readonly user = resource({
    {{blank:option}}: () => this.id(),
    loader: async ({ params }) => 'User ' + params,
  });
}`,
        blanks: { option: ['params'] },
        why: '`params` is a reactive function: whenever the signals it reads change, the loader runs again with the new value.',
      },
      {
        key: 'loader',
        prompt: 'Complete the option that loads the value.',
        template: `import { Component, resource, signal } from '@angular/core';

@Component({ selector: 'app-user-loader', template: '' })
export class App {
  readonly id = signal(1);
  readonly user = resource({
    params: () => this.id(),
    {{blank:option}}: async ({ params }) => 'User ' + params,
  });
}`,
        blanks: { option: ['loader'] },
        why: 'The `loader` returns a Promise of the value and receives the current `params`.',
      },
      {
        key: 'abort-signal',
        prompt: 'Complete the code so an outdated request is cancelled when `id` changes.',
        template: `import { Component, resource, signal } from '@angular/core';

@Component({ selector: 'app-user-fetch', template: '' })
export class App {
  readonly id = signal(1);
  readonly user = resource({
    params: () => this.id(),
    loader: async ({ params, abortSignal }) => {
      const response = await fetch('/api/users/' + params, { signal: {{blank:signal}} });
      return (await response.json()) as { name: string };
    },
  });
}`,
        blanks: { signal: ['abortSignal'] },
        why: 'The resource aborts the `abortSignal` when new params arrive or it is destroyed; passing it to `fetch` cancels the old request.',
      },
    ],
  ),
  ...renderFamily(
    'ng-resource-render',
    3,
    'Follow the resource’s status: `idle` without params, then `loading`, then `resolved` or `error`.',
    [
      {
        key: 'next-id',
        code: `import { Component, resource, signal } from '@angular/core';

@Component({
  selector: 'app-next-id',
  template:
    '<button (click)="id.set(2)">Next</button>' +
    '@if (user.hasValue()) { <p>{{ user.value() }}</p> } @else { <p>{{ user.status() }}</p> }',
})
export class App {
  readonly id = signal(1);
  readonly user = resource({
    params: () => this.id(),
    loader: async ({ params }) => 'User ' + params,
  });
}`,
        actions: [{ click: 'button' }],
        correct: 'Next User 2',
        wrong: ['Next User 1', 'Next loading', 'Next reloading'],
        why: 'Changing `id` changes the params, so the loader runs again; once it resolves, `value()` is the new user.',
      },
      {
        key: 'idle',
        code: `import { Component, resource, signal } from '@angular/core';

@Component({ selector: 'app-search', template: '<p>{{ results.status() }}</p>' })
export class App {
  readonly query = signal('');
  readonly results = resource({
    params: () => this.query() || undefined,
    loader: async ({ params }) => params.toUpperCase(),
  });
}`,
        correct: 'idle',
        wrong: ['loading', 'resolved', 'error'],
        why: 'When `params` returns `undefined`, the resource has no request: it stays `idle` and the loader does not run.',
      },
      {
        key: 'error',
        code: `import { Component, resource, signal } from '@angular/core';

@Component({
  selector: 'app-user-error',
  template: '<p>{{ user.status() }}</p>@if (user.error(); as e) { <p>{{ e.message }}</p> }',
})
export class App {
  readonly id = signal(7);
  readonly user = resource({
    params: () => this.id(),
    loader: async ({ params }): Promise<string> => {
      throw new Error('User ' + params + ' not found');
    },
  });
}`,
        correct: 'error User 7 not found',
        wrong: ['loading', 'resolved', 'error'],
        why: 'A rejected loader puts the resource in the `error` status and `error()` holds the error; reading `value()` would throw.',
      },
    ],
  ),
  ...renderFamily(
    'ng-resource-local-reload',
    4,
    'A local `set` and a `reload()` change the status in different ways.',
    [
      {
        key: 'local-set',
        code: `import { Component, resource } from '@angular/core';

@Component({
  selector: 'app-local-set',
  template: '<button (click)="rename()">Rename</button><p>{{ name.value() }} {{ name.status() }}</p>',
})
export class App {
  readonly name = resource({ loader: async () => 'Ada' });
  rename(): void {
    this.name.set('Grace');
  }
}`,
        actions: [{ click: 'button' }],
        correct: 'Rename Grace local',
        wrong: ['Rename Grace resolved', 'Rename Ada resolved', 'Rename Grace reloading'],
        why: 'A resource is writable: `set` replaces the value without calling the loader, and the status becomes `local`.',
      },
      {
        key: 'reload',
        code: `import { Component, resource } from '@angular/core';

@Component({
  selector: 'app-version',
  template: '<button (click)="version.reload()">Reload</button><p>{{ version.value() }} {{ version.status() }}</p>',
})
export class App {
  private calls = 0;
  readonly version = resource({ loader: async () => 'v' + ++this.calls });
}`,
        actions: [{ click: 'button' }],
        correct: 'Reload v2 resolved',
        wrong: ['Reload v1 resolved', 'Reload v2 reloading', 'Reload v2 local'],
        why: 'Without `params` the loader runs once; `reload()` runs it again (status `reloading` meanwhile, keeping `v1`), and it ends `resolved` with `v2`.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-resource-api-checked',
    4,
    'In Angular 22 the reactive option is `params`, and the value may be `undefined` without a default.',
    [
      {
        key: 'request-option',
        code: `import { Component, resource, signal } from '@angular/core';

@Component({ selector: 'app-request-option', template: '' })
export class App {
  readonly id = signal(1);
  readonly user = resource({
    request: () => this.id(),
    loader: async ({ request }) => 'User ' + request,
  });
}`,
        compiles: false,
        why: '`request` was the option’s name in the experimental `resource` of Angular 19. It was renamed to `params` (and the loader receives `params`), the name in the stable API.',
      },
      {
        key: 'params-narrowed',
        code: `import { Component, resource, signal } from '@angular/core';

@Component({ selector: 'app-params-narrowed', template: '' })
export class App {
  readonly query = signal('');
  readonly results = resource({
    params: () => this.query() || undefined,
    loader: async ({ params }) => params.toUpperCase(),
  });
}`,
        compiles: true,
        why: 'When `params` returns `undefined` the loader does not run, so inside the loader `params` is typed without `undefined`: here a `string`.',
      },
      {
        key: 'value-maybe-undefined',
        code: `import { Component, computed, resource } from '@angular/core';

@Component({ selector: 'app-value-maybe-undefined', template: '{{ count() }}' })
export class App {
  readonly users = resource({ loader: async () => ['Ada', 'Grace'] });
  readonly count = computed(() => this.users.value().length);
}`,
        compiles: false,
        why: 'Until the loader resolves there is no value, so `value()` is `string[] | undefined`. Check `hasValue()`, use `?.`, or give a `defaultValue`.',
      },
      {
        key: 'default-value',
        code: `import { Component, computed, resource } from '@angular/core';

@Component({ selector: 'app-default-value', template: '{{ count() }}' })
export class App {
  readonly users = resource({ loader: async () => ['Ada', 'Grace'], defaultValue: [] });
  readonly count = computed(() => this.users.value().length);
}`,
        compiles: true,
        why: 'With `defaultValue: []` the resource always has a value (the default while loading), so `value()` is `string[]`.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-resource-scenarios',
    5,
    'A resource is a reactive read: params changes restart it, and `reload` refreshes it.',
    [
      {
        key: 'mutation',
        scenario:
          'A checkout page uses `resource({ params: () => this.order(), loader: ({ params }) => postOrder(params) })` so that the order is sent whenever the user confirms a changed order.',
        question: 'What is the problem with this design?',
        correct:
          'A resource is for reads: every params change reruns the loader and aborts the previous run, so orders can be sent on edits or cancelled mid-request; send the POST from the confirm handler',
        wrong: [
          'Nothing: `resource` runs its loader exactly once per click on confirm',
          'The loader must return an observable for POST requests',
          'The resource needs `defaultValue`, or the POST body is `undefined`',
        ],
        why: '`resource` starts loading on its own whenever params change, and cancels outdated runs. That is right for fetching data and wrong for actions with side effects on the server.',
      },
      {
        key: 'fast-switching',
        scenario:
          'Users click quickly through a customer list. The old code subscribed to an HTTP call per click and sometimes showed the wrong customer. The new code uses a resource with `params: () => this.customerId()` and passes `abortSignal` to `fetch`.',
        question: 'What happens to the earlier requests?',
        correct:
          'Each params change aborts the previous load, and only the result for the latest params becomes the value',
        wrong: [
          'They all finish, and the value is whichever response arrives last',
          'They are queued and applied in click order',
          'The resource ignores new params until the current request finishes',
        ],
        why: 'A resource tracks the current params; a load for outdated params is aborted and its result discarded, so a slow old response cannot overwrite the current customer.',
      },
      {
        key: 'refresh-keeps-rows',
        scenario:
          'A table reads `rows.value()` from a resource. Changing the filter (a params change) empties the table while loading, but the Refresh button, which calls `rows.reload()`, keeps the old rows visible.',
        question: 'Why do the two behave differently?',
        correct:
          'A params change sets the status to `loading` and the value to `undefined` (or the default); `reload()` sets `reloading` and keeps the previous value',
        wrong: [
          '`reload()` returns the cached response without calling the loader',
          'A params change always fails first and then retries the loader',
          '`reload()` only works when the resource has a `defaultValue`',
        ],
        why: 'New params mean the old value belongs to another request, so it is cleared. A reload asks again for the same params, so the old value is still meaningful until the new one arrives.',
      },
    ],
  ),
];
