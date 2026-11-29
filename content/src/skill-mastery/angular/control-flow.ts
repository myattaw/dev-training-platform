import type { QuestionSource } from '@pracstack/content-model';
import { html, plain } from '../helpers';
import {
  blankFamily,
  choiceFamilyFor,
  logsFamily,
  multiSelectFamily,
  ngCompilesFamily,
  renderFamily,
  scenarioFamily,
} from './builders';

const CORE = "import { Component, signal } from '@angular/core';";

// ---------------------------------------------------------------- @if, @else and @switch

export const ifSwitch: readonly QuestionSource[] = [
  ...renderFamily(
    'ng-if-switch-basics',
    1,
    'Only the branch whose condition holds is rendered; the other one is not in the DOM at all.',
    [
      {
        key: 'false-branch',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @if (loggedIn()) {
      <p>Welcome back</p>
    } @else {
      <p>Please sign in</p>
    }
  \`,
})
export class App {
  loggedIn = signal(false);
}`,
        correct: 'Please sign in',
        wrong: ['Welcome back', 'Welcome back Please sign in', ''],
        why: '`loggedIn()` is `false`, so the `@else` branch is rendered and the `@if` branch is not created.',
      },
      {
        key: 'after-toggle',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="open.set(!open())">Toggle</button>
    @if (open()) {
      <p>Details</p>
    }
  \`,
})
export class App {
  open = signal(false);
}`,
        actions: [{ click: 'button', times: 2 }],
        correct: 'Toggle',
        wrong: ['Toggle Details', 'Toggle Details Details', 'Details'],
        why: 'Two clicks set `open` to `true` and back to `false`, so the paragraph is created and then removed again; only the button is left.',
      },
      {
        key: 'truthy-string',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @if (note()) {
      <p>Note: {{ note() }}</p>
    } @else {
      <p>No note</p>
    }
  \`,
})
export class App {
  note = signal(' ');
}`,
        correct: 'Note:',
        wrong: ['No note', 'Note: No note', ''],
        why: '`@if` uses JavaScript truthiness: a string with one space is truthy, so the first branch renders (the space disappears when whitespace is collapsed).',
      },
    ],
  ),
  ...renderFamily(
    'ng-if-switch-else-if-order',
    2,
    'Conditions in an `@if` / `@else if` chain are tested from top to bottom, and the first true one wins.',
    [
      {
        key: 'broad-first',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @if (score() >= 50) {
      <p>Pass</p>
    } @else if (score() >= 90) {
      <p>Distinction</p>
    } @else {
      <p>Fail</p>
    }
  \`,
})
export class App {
  score = signal(95);
}`,
        correct: 'Pass',
        wrong: ['Distinction', 'Pass Distinction', 'Fail'],
        why: '95 is at least 50, so the first branch wins and the `@else if` is never tested. Put the narrower condition (`>= 90`) first.',
      },
      {
        key: 'narrow-first',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @if (stock() === 0) {
      <p>Sold out</p>
    } @else if (stock() < 5) {
      <p>Only {{ stock() }} left</p>
    } @else {
      <p>In stock</p>
    }
  \`,
})
export class App {
  stock = signal(3);
}`,
        correct: 'Only 3 left',
        wrong: ['In stock', 'Sold out', 'Only 3 left In stock'],
        why: '3 is not 0, so the first condition fails; `3 < 5` is true, so the second branch renders and the rest of the chain is skipped.',
      },
    ],
  ),
  ...renderFamily(
    'ng-if-switch-as-alias',
    3,
    '`@if (expr; as name)` stores the value under a name, but the block still only renders when the value is truthy.',
    [
      {
        key: 'object',
        code: `${CORE}

interface User {
  name: string;
  role: string;
}

@Component({
  selector: 'app-root',
  template: \`
    @if (user(); as u) {
      <p>{{ u.name }} ({{ u.role }})</p>
    } @else {
      <p>Guest</p>
    }
  \`,
})
export class App {
  user = signal<User | null>({ name: 'Ada', role: 'admin' });
}`,
        correct: 'Ada (admin)',
        wrong: ['Guest', 'Ada (admin) Guest', '(admin)'],
        why: 'The signal holds an object, which is truthy, so the block renders and `u` is the `User` (narrowed from `User | null`).',
      },
      {
        key: 'zero',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @if (unread(); as count) {
      <p>{{ count }} new messages</p>
    } @else {
      <p>No new messages</p>
    }
  \`,
})
export class App {
  unread = signal(0);
}`,
        correct: 'No new messages',
        wrong: ['0 new messages', '0 new messages No new messages', 'new messages'],
        why: '`as` does not change the test: 0 is falsy, so the `@else` branch renders. Compare explicitly (`unread() !== null`) when 0 is a meaningful value.',
      },
    ],
  ),
  ...renderFamily(
    'ng-if-switch-switch',
    2,
    '`@switch` compares the value with each `@case` using `===` and renders only the first match.',
    [
      {
        key: 'match',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @switch (status()) {
      @case ('draft') { <span>Draft</span> }
      @case ('published') { <span>Live</span> }
      @default { <span>Unknown</span> }
    }
  \`,
})
export class App {
  status = signal('published');
}`,
        correct: 'Live',
        wrong: ['Draft Live', 'Live Unknown', 'Unknown'],
        why: "`'published'` equals the second case, so only that case renders; `@switch` has no fall-through and `@default` is only used when nothing matches.",
      },
      {
        key: 'strict-equality',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @switch (level()) {
      @case (1) { <span>Low</span> }
      @case (2) { <span>High</span> }
      @default { <span>Other</span> }
    }
  \`,
})
export class App {
  level = signal<number | string>('2');
}`,
        correct: 'Other',
        wrong: ['High', 'Low', 'High Other'],
        why: "Cases are compared with `===`: the string `'2'` is not the number `2`, so `@default` renders. Values read from inputs or query strings are often strings.",
      },
    ],
  ),
  ...renderFamily(
    'ng-if-switch-nested',
    3,
    'Evaluate the outer block first; inner blocks only exist inside the branch that was rendered.',
    [
      {
        key: 'if-in-switch',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @switch (role()) {
      @case ('admin') {
        <h2>Admin</h2>
        @if (canDelete()) { <button>Delete</button> }
      }
      @default { <h2>Member</h2> }
    }
  \`,
})
export class App {
  role = signal('admin');
  canDelete = signal(false);
}`,
        correct: 'Admin',
        wrong: ['Admin Delete', 'Member', 'Admin Member'],
        why: 'The admin case renders, and inside it `canDelete()` is false, so the button is not created.',
      },
      {
        key: 'switch-in-if',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="step.update((s) => s + 1)">Next</button>
    @if (step() < 3) {
      @switch (step()) {
        @case (0) { <p>Cart</p> }
        @case (1) { <p>Address</p> }
        @default { <p>Payment</p> }
      }
    } @else {
      <p>Done</p>
    }
  \`,
})
export class App {
  step = signal(0);
}`,
        actions: [{ click: 'button', times: 2 }],
        correct: 'Next Payment',
        wrong: ['Next Address', 'Next Done', 'Next Cart Address Payment'],
        why: 'After two clicks `step()` is 2: the `@if` is true, and in the `@switch` neither case 0 nor case 1 matches, so `@default` renders.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-if-switch-compile',
    3,
    'Control-flow blocks are parsed and type-checked: look at how the blocks connect and what each name refers to.',
    [
      {
        key: 'orphan-else',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    <p>Status</p>
    @else {
      <p>Offline</p>
    }
  \`,
})
export class App {
  online = signal(true);
}`,
        compiles: false,
        why: '`@else` is only valid directly after an `@if` (or `@else if`) block; on its own the template parser reports it as an unrecognized block.',
      },
      {
        key: 'alias-outside',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @if (user(); as u) {
      <p>{{ u.name }}</p>
    }
    <p>Signed in as {{ u.name }}</p>
  \`,
})
export class App {
  user = signal<{ name: string } | null>(null);
}`,
        compiles: false,
        why: 'The `as u` alias only exists inside the `@if` block; outside it, `u` is looked up on the component, which has no such property.',
      },
      {
        key: 'text-in-switch',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @switch (mode()) {
      Mode:
      @case ('a') { <span>A</span> }
      @default { <span>Other</span> }
    }
  \`,
})
export class App {
  mode = signal('a');
}`,
        compiles: false,
        why: 'A `@switch` block may only contain `@case` and `@default` blocks (and whitespace); put shared content outside it.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-if-switch-exhaustive',
    5,
    '`@default never;` asks the template type checker to prove that every possible value has a `@case`.',
    [
      {
        key: 'missing-case',
        code: `${CORE}

type Status = 'open' | 'closed' | 'archived';

@Component({
  selector: 'app-root',
  template: \`
    @let s = status();
    @switch (s) {
      @case ('open') { <span>Open</span> }
      @case ('closed') { <span>Closed</span> }
      @default never;
    }
  \`,
})
export class App {
  status = signal<Status>('open');
}`,
        compiles: false,
        why: "`'archived'` has no case, so the value reaching `@default never;` is not `never`, and the type checker reports it. This catches a new union member that the template forgot.",
      },
      {
        key: 'all-cases',
        code: `${CORE}

type Status = 'open' | 'closed';

@Component({
  selector: 'app-root',
  template: \`
    @let s = status();
    @switch (s) {
      @case ('open') { <span>Open</span> }
      @case ('closed') { <span>Closed</span> }
      @default never;
    }
  \`,
})
export class App {
  status = signal<Status>('open');
}`,
        compiles: true,
        why: 'Every member of the union has a case, so the narrowed `s` is `never` at the default and the check passes. Switching on the `@let` variable (not on `status()` directly) is what lets the type checker narrow it.',
      },
      {
        key: 'string-type',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @let s = status();
    @switch (s) {
      @case ('open') { <span>Open</span> }
      @case ('closed') { <span>Closed</span> }
      @default never;
    }
  \`,
})
export class App {
  status = signal('open');
}`,
        compiles: false,
        why: "`signal('open')` is a `WritableSignal<string>`: any string could reach the default, so it cannot be `never`. The exhaustive check needs a union type.",
      },
      {
        key: 'signal-call',
        code: `${CORE}

type Status = 'open' | 'closed';

@Component({
  selector: 'app-root',
  template: \`
    @switch (status()) {
      @case ('open') { <span>Open</span> }
      @case ('closed') { <span>Closed</span> }
      @default never;
    }
  \`,
})
export class App {
  status = signal<Status>('open');
}`,
        compiles: false,
        why: 'The check is done with TypeScript narrowing, and TypeScript does not narrow the result of a function call: each `status()` is a fresh `Status`. Read the signal once into a `@let` and switch on that.',
      },
    ],
  ),
  ...logsFamily(
    'ng-if-switch-recreate',
    4,
    'A block that becomes false destroys its contents; when it becomes true again, everything inside is created from scratch.',
    [
      {
        key: 'toggle',
        code: `import { Component, signal } from '@angular/core';

@Component({ selector: 'app-panel', template: '<p>Panel</p>' })
export class Panel {
  constructor() { console.log('create'); }
}

@Component({
  selector: 'app-settings',
  imports: [Panel],
  template: \`
    <button (click)="show.set(!show())">Toggle</button>
    @if (show()) { <app-panel /> }
  \`,
})
export class Settings {
  show = signal(true);
}`,
        component: 'Settings',
        actions: [{ click: 'button', times: 2 }],
        correct: 'create, create',
        wrong: ['create', 'create, create, create', 'create, create, create, create'],
        why: 'The panel is created on the first render, destroyed when `show` becomes false, and a brand-new instance is created when it becomes true again, so any state the first one held is lost.',
      },
      {
        key: 'switch-cases',
        code: `import { Component, input, OnInit, signal } from '@angular/core';

@Component({ selector: 'app-tab', template: '<p>{{ name() }}</p>' })
export class Tab implements OnInit {
  name = input.required<string>();
  ngOnInit() { console.log('init ' + this.name()); }
}

@Component({
  selector: 'app-tabs',
  imports: [Tab],
  template: \`
    <button (click)="tab.set('b')">B</button>
    @switch (tab()) {
      @case ('a') { <app-tab name="a" /> }
      @case ('b') { <app-tab name="b" /> }
    }
  \`,
})
export class Tabs {
  tab = signal('a');
}`,
        component: 'Tabs',
        actions: [{ click: 'button', times: 2 }],
        correct: 'init a, init b',
        wrong: ['init a, init b, init b', 'init a', 'init a, init a, init b'],
        why: 'The first click switches to case b, so tab a is destroyed and tab b is created; the second click sets the same value, the switch result does not change, and nothing new is created.',
      },
    ],
  ),
  ...blankFamily(
    'ng-if-switch-blank',
    2,
    'Use the block keywords themselves: `@else if`, `as` and `@default`.',
    [
      {
        key: 'else-if',
        prompt:
          'Complete the template so a temperature below 0 shows "Freezing", below 20 "Cool", and anything else "Warm".',
        template: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @if (temp() < 0) {
      <p>Freezing</p>
    } {{blank:kw}} (temp() < 20) {
      <p>Cool</p>
    } @else {
      <p>Warm</p>
    }
  \`,
})
export class App {
  temp = signal(12);
}`,
        blanks: { kw: ['@else if'] },
        why: '`@else if (condition)` adds another branch to the chain; it is tested only when the earlier conditions were false.',
      },
      {
        key: 'alias',
        prompt:
          'Complete the block so the template can use the value of `invoice()` under the name `inv`.',
        template: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @if (invoice(); {{blank:kw}} inv) {
      <p>Invoice {{ inv.number }}</p>
    }
  \`,
})
export class App {
  invoice = signal<{ number: string } | null>(null);
}`,
        blanks: { kw: ['as'] },
        why: '`as inv` stores the tested value under a local name, narrowed to its truthy type, so it is read once and usable inside the block.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-if-switch-choose',
    4,
    'Think about what happens to the DOM and to component state in each approach.',
    [
      {
        key: 'keep-state',
        scenario:
          'A settings page has a "Show advanced" toggle. The advanced section holds a child form component; users complain that their half-typed values disappear when they hide and reopen the section.',
        question: 'What is the cause, and the simplest fix?',
        correct:
          '`@if` destroys the child when hidden; hide it with `[hidden]` (or keep the values in a parent or service) so the state survives',
        wrong: [
          '`@if` caches the old child but resets its inputs; add `track` to the `@if` block',
          'Signals are cleared when the template changes; store the values in plain fields instead',
          'Change detection skips hidden components; call `markForCheck()` when reopening',
        ],
        why: '`@if` removes the content from the DOM and destroys its components; when the condition is true again a new instance starts empty. Hiding with `[hidden]` keeps the instance, or the state can live outside the component.',
      },
      {
        key: 'expensive-hidden',
        scenario:
          'A dashboard renders six heavy chart components, each behind a tab. The team used `[hidden]="tab() !== n"` on every chart, and the first load is slow.',
        question: 'Which change helps most?',
        correct:
          'Render each chart only for the selected tab with `@if` or `@switch`, so hidden charts are not created',
        wrong: [
          'Replace `[hidden]` with `[style.display]="\'none\'"` so the browser skips them',
          'Wrap each chart in an `@if (true)` block so Angular creates it lazily',
          'Add `track` to each chart so Angular reuses the DOM nodes',
        ],
        why: '`[hidden]` and `display: none` still create all six components and their data work; `@if` / `@switch` create only the content that is shown (at the cost of re-creating it when switching).',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-if-switch-facts',
    4,
    'Compare the built-in blocks with the old structural directives.',
    [
      {
        key: 'blocks-vs-ngif',
        question: 'Which statements about `@if` / `@switch` in Angular 22 are true?',
        options: [
          'They are part of the template syntax, so they need nothing in `imports`',
          'Inside `@if (x; as y)`, `y` is narrowed to the truthy type of `x`',
          '`*ngIf` and `NgSwitch` are deprecated since Angular 20 in favor of the blocks',
          '`@switch` falls through to the next `@case` unless you add `break`',
          '`@else` can be attached to a `@switch` to handle unmatched values',
        ],
        correct: [
          'They are part of the template syntax, so they need nothing in `imports`',
          'Inside `@if (x; as y)`, `y` is narrowed to the truthy type of `x`',
          '`*ngIf` and `NgSwitch` are deprecated since Angular 20 in favor of the blocks',
        ],
        why: 'Control-flow blocks are built into the compiler and type-narrow their values; `NgIf`, `NgForOf` and `NgSwitch` still work but are deprecated. `@switch` never falls through and uses `@default`, not `@else`.',
      },
      {
        key: 'falsy',
        question:
          'For which values of `value()` does `@if (value()) { … } @else { … }` render the `@else` branch?',
        options: ['`0`', "`''`", '`null`', '`[]`', "`'false'`", '`NaN`'],
        correct: ['`0`', "`''`", '`null`', '`NaN`'],
        why: '`@if` uses JavaScript truthiness. `0`, the empty string, `null` and `NaN` are falsy; an empty array and the string `\'false\'` are truthy, so test `items().length` when you mean "not empty".',
      },
    ],
  ),
  ...choiceFamilyFor(
    'ng-if-switch-legacy',
    5,
    'The old directives desugar to `<ng-template>`; the blocks are compiled directly.',
    [
      {
        key: 'ngif-else',
        question:
          'Legacy code has `<div *ngIf="user; else loading">…</div>` with `<ng-template #loading>Loading…</ng-template>`. What is the recommended migration in Angular 22?',
        correct:
          '`@if (user) { <div>…</div> } @else { Loading… }`, which you can generate with `ng generate @angular/core:control-flow`',
        wrong: [
          'Keep `*ngIf`; the `@if` block cannot express an else branch that uses a template',
          'Replace it with `[hidden]="!user"` and show the loading text next to it',
          '`@if (user; else loading) { <div>…</div> }`, keeping the `<ng-template>`',
        ],
        why: '`NgIf` is deprecated (since 20) but still supported. The block form puts the else content inline, needs no `imports`, and the Angular schematic migrates templates automatically.',
      },
      {
        key: 'desugar',
        question: 'What does Angular turn `<li *ngIf="ready">Ok</li>` into before compiling it?',
        correct: '`<ng-template [ngIf]="ready"><li>Ok</li></ng-template>`',
        wrong: [
          '`<li [ngIf]="ready">Ok</li>`',
          '`<ng-container *ngIf="ready"><li>Ok</li></ng-container>`',
          '`@if (ready) { <li>Ok</li> }`',
        ],
        why: 'The `*` prefix wraps the element in an `<ng-template>` and binds the directive input on it; `NgIf` then creates or clears an embedded view from that template with `ViewContainerRef`.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- @for, track and @empty

const ROW = `@Component({
  selector: 'app-row',
  template: '<button (click)="n.set(n() + 1)">{{ label() }} {{ n() }}</button>',
})
export class Row {
  label = input.required<string>();
  n = signal(0);
}`;

export const forTrack: readonly QuestionSource[] = [
  ...renderFamily(
    'ng-for-track-basics',
    1,
    '`@for` creates its block once per item, in array order.',
    [
      {
        key: 'list',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    <ul>
      @for (fruit of fruits(); track fruit) {
        <li>{{ fruit }}</li>
      }
    </ul>
  \`,
})
export class App {
  fruits = signal(['apple', 'pear', 'plum']);
}`,
        correct: 'apple pear plum',
        wrong: ['apple', 'plum pear apple', 'apple,pear,plum'],
        why: 'One `<li>` is created per array element, in order.',
      },
      {
        key: 'after-add',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="tags.update((t) => [...t, 'new'])">Add</button>
    @for (tag of tags(); track $index) {
      <span>{{ tag }}</span>
    }
  \`,
})
export class App {
  tags = signal(['a', 'b']);
}`,
        actions: [{ click: 'button', times: 2 }],
        correct: 'Add a b new new',
        wrong: ['Add a b new', 'Add new new a b', 'Add a b'],
        why: 'Each click adds a new array with one more `new` at the end, so after two clicks there are four items.',
      },
    ],
  ),
  ...renderFamily(
    'ng-for-track-context',
    2,
    'Inside `@for`, `$index` starts at 0; `$first`, `$last`, `$even`, `$odd` and `$count` describe the position.',
    [
      {
        key: 'index-count',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @for (step of steps(); track step) {
      <p>{{ $index + 1 }}/{{ $count }} {{ step }}</p>
    }
  \`,
})
export class App {
  steps = signal(['Cart', 'Pay']);
}`,
        correct: '1/2 Cart 2/2 Pay',
        wrong: ['0/2 Cart 1/2 Pay', '1/1 Cart 2/2 Pay', '0/1 Cart 1/1 Pay'],
        why: '`$index` is zero-based, so `$index + 1` gives 1 and 2; `$count` is the length of the collection, 2 for every item.',
      },
      {
        key: 'first-last',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @for (name of names(); track name) {
      <span>{{ name }}@if (!$last) {,}</span>
    }
  \`,
})
export class App {
  names = signal(['Ann', 'Bo', 'Cy']);
}`,
        correct: 'Ann, Bo, Cy',
        wrong: ['Ann, Bo, Cy,', 'Ann Bo Cy', 'Ann, Bo Cy'],
        why: '`$last` is true only for the last item, so every name except Cy gets a comma.',
      },
      {
        key: 'even-odd',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @for (row of rows(); track row) {
      @if ($even) { <span>{{ row }}</span> }
    }
  \`,
})
export class App {
  rows = signal(['r1', 'r2', 'r3', 'r4', 'r5']);
}`,
        correct: 'r1 r3 r5',
        wrong: ['r2 r4', 'r1 r2 r3 r4 r5', 'r1 r3'],
        why: '`$even` is based on the zero-based `$index`: indexes 0, 2 and 4 are even, which are r1, r3 and r5.',
      },
    ],
  ),
  ...renderFamily('ng-for-track-empty', 2, '`@empty` renders when the collection has no items.', [
    {
      key: 'initially-empty',
      code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    <h3>Orders</h3>
    @for (o of orders(); track o.id) {
      <p>#{{ o.id }}</p>
    } @empty {
      <p>No orders yet</p>
    }
  \`,
})
export class App {
  orders = signal<{ id: number }[]>([]);
}`,
      correct: 'Orders No orders yet',
      wrong: ['Orders', 'No orders yet', 'Orders # No orders yet'],
      why: 'The array is empty, so the `@empty` block is rendered after the heading.',
    },
    {
      key: 'after-clear',
      code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="items.set([])">Clear</button>
    @for (item of items(); track item) {
      <span>{{ item }}</span>
    } @empty {
      <span>Nothing here</span>
    }
  \`,
})
export class App {
  items = signal(['x', 'y']);
}`,
      actions: [{ click: 'button' }],
      correct: 'Clear Nothing here',
      wrong: ['Clear x y', 'Clear x y Nothing here', 'Clear'],
      why: 'After the click the array is empty: the item views are removed and the `@empty` block is created.',
    },
  ]),
  ...renderFamily(
    'ng-for-track-nested',
    3,
    'Each `@for` has its own `$index`; alias the outer one with `let` to use it in the inner loop.',
    [
      {
        key: 'outer-alias',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @for (row of grid(); track $index; let r = $index) {
      @for (cell of row; track $index) {
        <span>{{ r }}{{ $index }}</span>
      }
    }
  \`,
})
export class App {
  grid = signal([['a', 'b'], ['c']]);
}`,
        correct: '00 01 10',
        wrong: ['00 11 22', '01 02 11', '00 01 02'],
        why: 'Inside the inner loop `$index` refers to the inner loop, and `r` holds the outer index: row 0 has cells 0 and 1, row 1 has cell 0.',
      },
      {
        key: 'groups',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @for (g of groups(); track g.name) {
      <h4>{{ g.name }} ({{ g.members.length }})</h4>
      @for (m of g.members; track m) {
        <span>{{ m }}</span>
      } @empty {
        <span>none</span>
      }
    }
  \`,
})
export class App {
  groups = signal([
    { name: 'Dev', members: ['Ana', 'Raj'] },
    { name: 'Ops', members: [] as string[] },
  ]);
}`,
        correct: 'Dev (2) Ana Raj Ops (0) none',
        wrong: ['Dev (2) Ana Raj Ops (0)', 'Dev Ana Raj Ops none', 'Dev (2) Ana Raj none'],
        why: 'Each group renders its heading, then its own inner loop; the Ops group has no members, so its inner `@empty` block renders.',
      },
    ],
  ),
  ...renderFamily(
    'ng-for-track-state',
    5,
    'The `track` key decides which existing view (and component instance) is reused for each item after the list changes.',
    [
      {
        key: 'index-prepend',
        code: `import { Component, input, signal } from '@angular/core';

${ROW}

@Component({
  selector: 'app-root',
  imports: [Row],
  template: \`
    <button id="add" (click)="items.update((l) => ['Z', ...l])">Add</button>
    @for (it of items(); track $index) { <app-row [label]="it" /> }
  \`,
})
export class App {
  items = signal(['A', 'B']);
}`,
        actions: [{ click: 'app-row button' }, { click: '#add' }],
        question:
          'Each `Row` keeps its own counter `n`. What text does `App` render after you click the first row button (A) once, then click Add? (Text of the elements, separated by single spaces.)',
        correct: 'Add Z 1 A 0 B 0',
        wrong: ['Add Z 0 A 1 B 0', 'Add Z 0 A 0 B 0', 'Add A 1 B 0 Z 0'],
        why: 'With `track $index` the row at index 0 is reused for whatever item is now at index 0. Z takes over the first view, whose counter is 1, and A moves to a view that had 0.',
      },
      {
        key: 'id-prepend',
        code: `import { Component, input, signal } from '@angular/core';

${ROW}

@Component({
  selector: 'app-root',
  imports: [Row],
  template: \`
    <button id="add" (click)="items.update((l) => ['Z', ...l])">Add</button>
    @for (it of items(); track it) { <app-row [label]="it" /> }
  \`,
})
export class App {
  items = signal(['A', 'B']);
}`,
        actions: [{ click: 'app-row button' }, { click: '#add' }],
        question:
          'Each `Row` keeps its own counter `n`. What text does `App` render after you click the first row button (A) once, then click Add? (Text of the elements, separated by single spaces.)',
        correct: 'Add Z 0 A 1 B 0',
        wrong: ['Add Z 1 A 0 B 0', 'Add Z 0 A 0 B 0', 'Add A 1 B 0 Z 0'],
        why: 'Tracking by the item value keeps each view with its item: A keeps its view (counter 1) and a new view is created for Z.',
      },
      {
        key: 'index-remove',
        code: `import { Component, input, signal } from '@angular/core';

${ROW}

@Component({
  selector: 'app-root',
  imports: [Row],
  template: \`
    <button id="drop" (click)="items.update((l) => l.slice(1))">Drop first</button>
    @for (it of items(); track $index) { <app-row [label]="it" /> }
  \`,
})
export class App {
  items = signal(['A', 'B', 'C']);
}`,
        actions: [{ click: 'app-row button', nth: 1, times: 2 }, { click: '#drop' }],
        question:
          'Each `Row` keeps its own counter `n`. What text does `App` render after you click the B row button twice, then click Drop first? (Text of the elements, separated by single spaces.)',
        correct: 'Drop first B 0 C 2',
        wrong: ['Drop first B 2 C 0', 'Drop first A 0 B 2', 'Drop first B 0 C 0'],
        why: 'With `track $index` the last view (index 2) is removed and the others are reused by position: B moves to the first view (counter 0) and C to the second view, which holds the 2 clicks made on B.',
      },
    ],
  ),
  ...logsFamily(
    'ng-for-track-recreate',
    4,
    'When `track` finds the same key, the view is kept; a new key means a new view (and new child components).',
    [
      {
        key: 'identity-rename',
        code: `import { Component, input, OnInit, signal } from '@angular/core';

@Component({ selector: 'app-user-a', template: '{{ name() }}' })
export class UserItem implements OnInit {
  name = input.required<string>();
  ngOnInit() { console.log('init ' + this.name()); }
}

@Component({
  selector: 'app-users-a',
  imports: [UserItem],
  template: \`
    <button (click)="rename()">Rename</button>
    @for (u of users(); track u) { <app-user-a [name]="u.name" /> }
  \`,
})
export class UserList {
  users = signal([{ id: 1, name: 'Ann' }, { id: 2, name: 'Bo' }]);
  rename() {
    this.users.update((l) => l.map((u) => (u.id === 2 ? { ...u, name: 'Bea' } : u)));
  }
}`,
        component: 'UserList',
        actions: [{ click: 'button' }],
        correct: 'init Ann, init Bo, init Bea',
        wrong: ['init Ann, init Bo', 'init Ann, init Bo, init Ann, init Bea', 'init Bea'],
        why: '`track u` tracks by object identity. The immutable update replaces Bo with a new object, which counts as a new item: its old component is destroyed and a new one is created (losing any state it had).',
      },
      {
        key: 'id-rename',
        code: `import { Component, input, OnInit, signal } from '@angular/core';

@Component({ selector: 'app-user-b', template: '{{ name() }}' })
export class UserItem implements OnInit {
  name = input.required<string>();
  ngOnInit() { console.log('init ' + this.name()); }
}

@Component({
  selector: 'app-users-b',
  imports: [UserItem],
  template: \`
    <button (click)="rename()">Rename</button>
    @for (u of users(); track u.id) { <app-user-b [name]="u.name" /> }
  \`,
})
export class UserList {
  users = signal([{ id: 1, name: 'Ann' }, { id: 2, name: 'Bo' }]);
  rename() {
    this.users.update((l) => l.map((u) => (u.id === 2 ? { ...u, name: 'Bea' } : u)));
  }
}`,
        component: 'UserList',
        actions: [{ click: 'button' }],
        correct: 'init Ann, init Bo',
        wrong: ['init Ann, init Bo, init Bea', 'init Ann, init Bo, init Ann, init Bea', 'init Bea'],
        why: 'The renamed object still has id 2, so `track u.id` keeps its view and component; Angular only updates the `name` input, and `ngOnInit` does not run again.',
      },
      {
        key: 'id-prepend',
        code: `import { Component, input, OnInit, signal } from '@angular/core';

@Component({ selector: 'app-user-c', template: '{{ name() }}' })
export class UserItem implements OnInit {
  name = input.required<string>();
  ngOnInit() { console.log('init ' + this.name()); }
}

@Component({
  selector: 'app-users-c',
  imports: [UserItem],
  template: \`
    <button (click)="users.update((l) => [{ id: 9, name: 'Cy' }, ...l])">Add</button>
    @for (u of users(); track u.id) { <app-user-c [name]="u.name" /> }
  \`,
})
export class UserList {
  users = signal([{ id: 1, name: 'Ann' }, { id: 2, name: 'Bo' }]);
}`,
        component: 'UserList',
        actions: [{ click: 'button' }],
        correct: 'init Ann, init Bo, init Cy',
        wrong: [
          'init Ann, init Bo, init Cy, init Ann, init Bo',
          'init Cy, init Ann, init Bo',
          'init Ann, init Bo',
        ],
        why: 'Ids 1 and 2 still match existing views, so those components are kept and only moved down; only the new item with id 9 gets a new component.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-for-track-compile',
    3,
    '`track` is mandatory, and the contextual variables only exist inside their own loop.',
    [
      {
        key: 'no-track',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @for (item of items()) {
      <li>{{ item }}</li>
    }
  \`,
})
export class App {
  items = signal(['a', 'b']);
}`,
        compiles: false,
        why: '`@for` requires a `track` expression; without it the template does not compile. Use a unique id, or `$index` for static lists.',
      },
      {
        key: 'track-index',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @for (item of items(); track $index) {
      <li>{{ item }}</li>
    }
  \`,
})
export class App {
  items = signal(['a', 'b']);
}`,
        compiles: true,
        why: '`track $index` is valid; it ties views to positions, which is fine for lists that never reorder.',
      },
      {
        key: 'index-outside',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @for (item of items(); track item) {
      <li>{{ item }}</li>
    }
    <p>Last index: {{ $index }}</p>
  \`,
})
export class App {
  items = signal(['a', 'b']);
}`,
        compiles: false,
        why: '`$index` is only defined inside the `@for` block; outside it, the template looks for a `$index` property on the component.',
      },
    ],
  ),
  ...blankFamily(
    'ng-for-track-blank',
    3,
    'Contextual variables can be renamed with `let name = $variable` after the `track` expression.',
    [
      {
        key: 'let-index',
        prompt: 'Complete the loop so the template can use the index as `i`.',
        template: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @for (song of songs(); track song.id; {{blank:let}} i = $index) {
      <p>{{ i + 1 }}. {{ song.title }}</p>
    }
  \`,
})
export class App {
  songs = signal([{ id: 1, title: 'Intro' }]);
}`,
        blanks: { let: ['let'] },
        why: '`let i = $index` creates an alias for the contextual variable, which is how you reach an outer loop’s index from a nested loop.',
      },
      {
        key: 'track-id',
        prompt: 'Complete the loop so each row is tracked by the invoice id.',
        template: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @for (inv of invoices(); {{blank:track}}) {
      <p>{{ inv.total }}</p>
    }
  \`,
})
export class App {
  invoices = signal([{ id: 'A-1', total: 120 }]);
}`,
        blanks: { track: ['track inv.id'] },
        why: '`track inv.id` gives each row a stable key, so rows survive refreshes and reorders.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-for-track-choose-key',
    4,
    'A good track key is unique and stays the same for the same item across updates.',
    [
      {
        key: 'polling',
        scenario:
          'A table of 500 orders is refreshed from the server every 10 seconds. Each refresh returns new objects for the same orders, and the template uses `@for (o of orders(); track o)`. Users lose row focus and expanded details on every refresh.',
        question: 'What should change?',
        correct:
          'Track by `o.id`, so rows whose id is unchanged keep their DOM and component state',
        wrong: [
          'Track by `$index`, because indexes never change between refreshes',
          'Remove `track` so Angular compares the objects field by field',
          'Copy the old objects into the new array so the references match',
        ],
        why: 'Tracking by identity sees every refreshed object as new, so all rows are rebuilt. A stable id lets Angular keep each row and only update its bindings; `$index` would mix rows up when orders are inserted or removed.',
      },
      {
        key: 'duplicates',
        scenario:
          'A tag list uses `@for (tag of tags(); track tag)`. In development the console warns about duplicated keys, because users can add the same tag twice.',
        question: 'What is the best fix?',
        correct:
          'Give each entry a unique id (or prevent duplicates); `track` must identify one item uniquely',
        wrong: [
          'Ignore it; duplicate keys only affect the order of the rows',
          'Use `track tag.length` so equal tags are spread out',
          'Wrap the loop in `@if (tags().length)` to silence the warning',
        ],
        why: 'With duplicated keys Angular cannot tell which view belongs to which item, so updates can reuse the wrong row. Store `{ id, label }` objects or de-duplicate the list.',
      },
      {
        key: 'static-list',
        scenario:
          'A footer renders a fixed list of five link labels from a constant array that never changes at run time.',
        question: 'Which `track` expression is appropriate?',
        correct:
          '`track $index` (or the label) is fine; the list never reorders, so reuse is not an issue',
        wrong: [
          'A generated `crypto.randomUUID()` per item, to be safe',
          'No `track` at all, since the list is constant',
          '`track $count`, so all links share one view',
        ],
        why: 'For static lists any stable key works and `$index` is simplest. A random key would change on every evaluation and force re-creation; `track` is always required.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-for-track-facts',
    3,
    'Recall what `@for` provides and what it requires.',
    [
      {
        key: 'context-vars',
        question: 'Which of these are contextual variables available inside an `@for` block?',
        options: ['`$index`', '`$count`', '`$odd`', '`$length`', '`$middle`', '`$last`'],
        correct: ['`$index`', '`$count`', '`$odd`', '`$last`'],
        why: '`@for` provides `$index`, `$count`, `$first`, `$last`, `$even` and `$odd`; `$length` and `$middle` do not exist (use `$count`, and `!$first && !$last`).',
      },
      {
        key: 'vs-ngfor',
        question: 'Which statements about `@for` compared with `*ngFor` are true?',
        options: [
          '`@for` requires `track`; `*ngFor` made `trackBy` optional',
          '`@for` supports an `@empty` block',
          '`@for` needs `NgFor` in the component’s `imports`',
          '`NgForOf` is deprecated since Angular 20',
          '`@for` can only iterate arrays of objects',
        ],
        correct: [
          '`@for` requires `track`; `*ngFor` made `trackBy` optional',
          '`@for` supports an `@empty` block',
          '`NgForOf` is deprecated since Angular 20',
        ],
        why: '`@for` is built into the template syntax, always needs `track`, and adds `@empty`. It iterates any iterable, including arrays of primitives; `NgForOf` remains supported but deprecated.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'ng-for-track-legacy',
    1,
    'Map the old `*ngFor` syntax onto the block syntax.',
    [
      {
        key: 'migrate',
        question:
          'Which `@for` block is equivalent to `<li *ngFor="let p of people; let i = index">{{ i }} {{ p }}</li>`?',
        correct: '`@for (p of people; track $index; let i = $index) { <li>{{ i }} {{ p }}</li> }`',
        wrong: [
          '`@for (let p of people; let i = index) { <li>{{ i }} {{ p }}</li> }`',
          '`@for (p in people; track p) { <li>{{ $i }} {{ p }}</li> }`',
          '`@for (p of people) { <li>{{ index }} {{ p }}</li> }`',
        ],
        why: 'The block uses `item of list` without `let`, requires `track`, and the index is `$index` (aliased with `let i = $index`). The migration schematic uses `track $index` when there was no `trackBy`.',
      },
      {
        key: 'track-by',
        question:
          'Legacy code has `*ngFor="let u of users; trackBy: trackById"` with `trackById(i: number, u: User) { return u.id; }`. What is the simplest block form?',
        correct: '`@for (u of users; track u.id) { … }`',
        wrong: [
          '`@for (u of users; trackBy: trackById) { … }`',
          '`@for (u of users; track trackById) { … }`',
          '`@for (u of users; track $index) { … }`',
        ],
        why: '`track` takes an expression, not a function reference: `u.id` says the same thing as the old `trackBy` function, without the extra method.',
      },
    ],
  ),
  ...renderFamily('ng-for-track-iterables', 2, '`@for` works with any iterable, not only arrays.', [
    {
      key: 'map-entries',
      code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @for (entry of stock(); track entry[0]) {
      <p>{{ entry[0] }}={{ entry[1] }}</p>
    }
  \`,
})
export class App {
  stock = signal(new Map([['pens', 4], ['ink', 0]]));
}`,
      correct: 'pens=4 ink=0',
      wrong: ['ink=0 pens=4', 'pens ink', 'pens=4'],
      why: 'Iterating a `Map` yields `[key, value]` pairs in insertion order, so the block renders one paragraph per entry.',
    },
    {
      key: 'set',
      code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`
    @for (tag of tags(); track tag) {
      <span>#{{ tag }}</span>
    }
    <p>{{ tags().size }} tags</p>
  \`,
})
export class App {
  tags = signal(new Set(['ui', 'api', 'ui']));
}`,
      correct: '#ui #api 2 tags',
      wrong: ['#ui #api #ui 3 tags', '#ui #api #ui 2 tags', '#api #ui 2 tags'],
      why: 'A `Set` drops the duplicate `ui`, keeps insertion order, and `@for` iterates it directly; its values are unique, which also makes them safe track keys.',
    },
  ]),
];

/** Shown, not compiled: an `@else` attached to a `@for`. */
export const _unused = [html(''), plain('')];
