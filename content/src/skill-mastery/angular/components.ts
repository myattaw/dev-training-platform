import type { QuestionSource } from '@pracstack/content-model';
import {
  blankFamily,
  choiceFamilyFor,
  logsFamily,
  multiSelectFamily,
  ngCompilesFamily,
  ngTypes,
  renderFamily,
  scenarioFamily,
  throwsFamily,
  typeFamily,
} from './builders';
import { componentFamilies, pick } from './families';

/**
 * Components: signal inputs and outputs, model inputs, content projection,
 * view and content queries, and reusable component design. The first Angular
 * questions (ids frozen) stay with the skill that teaches them.
 */

// ---------------------------------------------------------------- Signal inputs and outputs

const BADGE = `import { Component, input, numberAttribute } from '@angular/core';

@Component({
  selector: 'app-badge',
  template: \`<span>{{ label() }}: {{ count() }}</span>\`,
})
export class Badge {
  readonly label = input.required<string>();
  readonly count = input(0, { transform: numberAttribute });
}`;

const RATING = `import { Component, output, signal } from '@angular/core';

@Component({
  selector: 'app-rating',
  template: \`<button class="two" (click)="picked.emit(2)">2</button>
    <button class="five" (click)="picked.emit(5)">5</button>\`,
})
export class Rating {
  readonly picked = output<number>();
}`;

const LABEL = `import { Component, input, output } from '@angular/core';

@Component({ selector: 'app-label', template: '<span>{{ text() }}</span>' })
export class Label {
  readonly text = input.required<string>();
  readonly saved = output<string>();
}`;

export const componentIo: readonly QuestionSource[] = [
  ...pick(
    componentFamilies,
    'ng-component-io-basics',
    'ng-input-types',
    'ng-output-and-model-types',
    'ng-io-usage',
    'ng-component-class',
    'ng-input-options',
  ),
  ...renderFamily(
    'ng-component-io-parent-child',
    2,
    'Look at what each `<app-badge>` binds, and what the child does with an input nobody binds.',
    [
      {
        key: 'default-value',
        code: `${BADGE}

@Component({
  selector: 'app-root',
  imports: [Badge],
  template: \`<app-badge label="Inbox" [count]="unread" /><app-badge label="Spam" />\`,
})
export class App {
  unread = 3;
}`,
        correct: 'Inbox: 3 Spam: 0',
        wrong: ['Inbox: 3 Spam:', 'Inbox: 3 Spam: undefined', 'Inbox: unread Spam: 0'],
        why: '`[count]="unread"` evaluates `unread` in the parent (3). The second badge binds no `count`, so the input keeps its default `0`.',
      },
      {
        key: 'number-attribute',
        code: `${BADGE}

@Component({
  selector: 'app-root',
  imports: [Badge],
  template: \`<app-badge label="Cart" count="4" /><app-badge label="Gift" count="many" />\`,
})
export class App {}`,
        correct: 'Cart: 4 Gift: NaN',
        wrong: ['Cart: 4 Gift: 0', 'Cart: 4 Gift: many', 'Cart: 4 Gift:'],
        why: 'A static attribute passes a string; the `numberAttribute` transform converts it. `"4"` becomes `4`, and text that is not a number becomes `NaN` (its default fallback), not the input’s default value.',
      },
    ],
  ),
  ...blankFamily(
    'ng-component-io-declare',
    2,
    'Required inputs, outputs and attribute transforms each have their own function.',
    [
      {
        key: 'required-and-output',
        prompt:
          'Complete the child: the parent must always bind `label`, and can listen to `(selected)` to receive a number.',
        template: `import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-option',
  template: \`<button (click)="selected.emit(7)">{{ label() }}</button>\`,
})
export class Option {
  readonly label = {{blank:a}}<string>();
  readonly selected = {{blank:b}}<number>();
}`,
        blanks: { a: ['input.required'], b: ['output'] },
        why: '`input.required` makes a missing binding a compile error in the parent’s template, and `output<number>()` creates the `(selected)` event whose `$event` is a number.',
      },
      {
        key: 'boolean-attribute',
        prompt:
          'Complete the input so a parent can write `<app-switch disabled />` (a bare attribute) and the child still holds a `boolean`.',
        template: `import { booleanAttribute, Component, input } from '@angular/core';

@Component({ selector: 'app-switch', template: '{{ disabled() ? "off" : "on" }}' })
export class Switch {
  readonly disabled = input(false, { transform: {{blank:t}} });
}

@Component({ selector: 'app-root', imports: [Switch], template: '<app-switch disabled />' })
export class App {}`,
        blanks: { t: ['booleanAttribute'] },
        why: 'A bare attribute passes the empty string `""`. Without a transform that is a type error against a `boolean` input; `booleanAttribute` accepts it and turns presence into `true`.',
      },
    ],
  ),
  ...renderFamily(
    'ng-component-io-output-event',
    3,
    'In the parent, `$event` is the value the child passed to `emit`.',
    [
      {
        key: 'last-value',
        code: `${RATING}

@Component({
  selector: 'app-root',
  imports: [Rating],
  template: \`<app-rating (picked)="score.set($event)" /><p>Score: {{ score() }}</p>\`,
})
export class App {
  readonly score = signal(0);
}`,
        actions: [{ click: '.five' }, { click: '.two' }],
        correct: '2 5 Score: 2',
        wrong: ['2 5 Score: 5', '2 5 Score: 7', '2 5 Score: 0'],
        why: 'Each click emits once, and the handler replaces `score` with `$event`: the last emitted value, 2, wins.',
      },
      {
        key: 'accumulate',
        code: `${RATING}

@Component({
  selector: 'app-root',
  imports: [Rating],
  template: \`<app-rating (picked)="add($event)" /><p>Total: {{ total() }}</p>\`,
})
export class App {
  readonly total = signal(0);
  add(stars: number): void {
    this.total.update((t) => t + stars);
  }
}`,
        actions: [{ click: '.five', times: 2 }, { click: '.two' }],
        correct: '2 5 Total: 12',
        wrong: ['2 5 Total: 2', '2 5 Total: 7', '2 5 Total: 10'],
        why: 'The output emits on every click (5, 5, 2) and the parent adds each `$event` to its own state: 12. The child only reports what happened; the parent owns the total.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-component-io-legacy-decorators',
    3,
    'Signal inputs and `output()` change the child’s code, not the parent’s template syntax.',
    [
      {
        key: 'event-emitter',
        scenario:
          'A legacy child declares `@Output() saved = new EventEmitter<string>();` and calls `this.saved.emit(name)`. You migrate it to `readonly saved = output<string>();`, the recommended API today.',
        question: 'What has to change in the parents that use `(saved)="onSaved($event)"`?',
        correct: 'Nothing: the event binding and the type of `$event` stay the same',
        wrong: [
          'They must call `saved.subscribe(...)` in `ngOnInit` instead',
          'They must read the value with `$event()` because outputs are signals',
          'They must switch to `[(saved)]` two-way binding',
        ],
        why: '`output()` returns an `OutputEmitterRef` that the template binds exactly like an `EventEmitter`. It is lighter (no RxJS `Subject`) and is the recommended API; `@Output` with `EventEmitter` remains supported legacy code.',
      },
      {
        key: 'input-decorator',
        scenario:
          'A legacy child has `@Input() price = 0;` and recomputes a `formatted` field in `ngOnChanges` whenever `price` changes.',
        question: 'What is the modern equivalent?',
        correct:
          '`price = input(0)` and `formatted = computed(() => format(this.price()))`, without `ngOnChanges`',
        wrong: [
          '`price = signal(0)` set by the parent through a template reference',
          '`price = input(0)` and copying it into `formatted` once in the constructor',
          '`price = model(0)` and an `effect` that writes `formatted`',
        ],
        why: 'A signal input is reactive by itself, so derived values are `computed` from it and stay in sync. Copying in the constructor reads it before any binding, and an effect that writes state is a roundabout `computed`.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-component-io-template-checks',
    4,
    'The Angular compiler checks how each input is bound in templates, and where a required input is read.',
    [
      {
        key: 'missing-required',
        code: `${LABEL}

@Component({ selector: 'app-root', imports: [Label], template: '<app-label />' })
export class App {}`,
        compiles: false,
        why: '`text` is `input.required`, so the compiler reports that the parent must bind it. That is the point of a required input: the mistake is found at build time.',
      },
      {
        key: 'unknown-input',
        code: `${LABEL}

@Component({
  selector: 'app-root',
  imports: [Label],
  template: '<app-label text="Hi" [color]="\\'red\\'" />',
})
export class App {}`,
        compiles: false,
        why: '`Label` has no `color` input, and `<app-label>` has no such DOM property, so the compiler rejects the binding (“Can’t bind to `color`”).',
      },
      {
        key: 'event-type',
        code: `${LABEL}

@Component({
  selector: 'app-root',
  imports: [Label],
  template: '<app-label text="Hi" (saved)="onSaved($event)" />',
})
export class App {
  onSaved(id: number): void {
    console.log(id);
  }
}`,
        compiles: false,
        why: '`saved` emits strings, so `$event` is a `string` and cannot be passed to a method that expects a `number`.',
      },
      {
        key: 'read-in-initializer',
        code: `import { Component, input } from '@angular/core';

@Component({ selector: 'app-greeting', template: '<p>{{ upper }}</p>' })
export class Greeting {
  readonly name = input.required<string>();
  readonly upper = this.name().toUpperCase();
}`,
        compiles: false,
        why: 'Field initializers run in the constructor, before any binding is applied, so a required input has no value there. The Angular compiler reports this read; derive the value with `computed(() => this.name().toUpperCase())` instead.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-component-io-required-too-early',
    5,
    'When does a parent’s binding reach the child: before or after the class is constructed?',
    [
      {
        key: 'sync-callback',
        component: 'App',
        code: `import { Component, inject, Injectable, input, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Theme {
  current = 'dark';
  watch(fn: (theme: string) => void): void {
    fn(this.current); // calls back at once, then on every change
  }
}

@Component({ selector: 'app-greeting', template: '<p>{{ line() }}</p>' })
export class Greeting {
  readonly name = input.required<string>();
  readonly line = signal('');
  constructor() {
    inject(Theme).watch((t) => this.line.set(this.name() + ' / ' + t));
  }
}

@Component({ selector: 'app-root', imports: [Greeting], template: '<app-greeting name="Ada" />' })
export class App {}`,
        error: 'NG0950',
        correct:
          'It throws NG0950: the callback runs at once, inside the constructor, before the parent has set `name`',
        wrong: [
          'It renders `Ada / dark`',
          'It renders `undefined / dark`, then `Ada / dark`',
          'It renders an empty paragraph until the theme changes',
        ],
        why: 'Inputs are set after the constructor runs, and `watch` (like subscribing to a `BehaviorSubject`) calls back synchronously. The compiler cannot see a read inside a callback, so it fails at run time; derive the line with `computed` from the input and a theme signal instead.',
      },
      {
        key: 'unbound-root',
        component: 'Greeting',
        code: `import { Component, input } from '@angular/core';

@Component({ selector: 'app-greeting', template: '<p>Hi {{ name() }}</p>' })
export class Greeting {
  readonly name = input.required<string>();
}`,
        error: 'NG0950',
        correct:
          'It throws NG0950 during the first render: nothing ever set the required input `name`',
        wrong: [
          'It renders `Hi`',
          'It renders `Hi undefined`',
          'It renders nothing until a parent sets `name`',
        ],
        why: 'The template checker only protects bindings it can see in templates. A component created directly (here as the root, or with `createComponent` without `setInput`) can reach its template with the required input unset, and reading it throws NG0950.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- Model inputs

const STEPPER = `import { Component, model, signal } from '@angular/core';

@Component({
  selector: 'app-stepper',
  template: \`<button (click)="value.set(value() + 1)">+</button><span>{{ value() }}</span>\`,
})
export class Stepper {
  readonly value = model(0);
}`;

/** Selectors differ per question: identical components in one run collide (NG0912). */
const CHOICE = (selector: string) => `import { Component, model } from '@angular/core';

@Component({
  selector: '${selector}',
  template: \`<button class="one" (click)="value.set(1)">1</button>
    <button class="two" (click)="value.set(2)">2</button>\`,
})
export class Choice {
  readonly value = model(1);
}`;

const TOGGLE = `import { Component, model, signal } from '@angular/core';

@Component({ selector: 'app-toggle', template: '<button (click)="checked.set(!checked())">{{ checked() }}</button>' })
export class Toggle {
  readonly checked = model(false);
}`;

export const modelInputs: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-model-inputs-basics',
    1,
    'A model input is an input and an output with the same name plus `Change`.',
    [
      {
        key: 'desugar',
        question:
          'For a child with `readonly value = model(0)`, what does `<app-stepper [(value)]="count" />` stand for?',
        correct:
          'A `[value]` binding plus a `(valueChange)` listener that writes the new value back to `count`',
        wrong: [
          'A `[value]` binding through which the child writes into the parent’s field directly',
          'Two inputs, `value` and `valueChange`, both set by the parent',
          'An `(input)` DOM listener on the `<app-stepper>` element',
        ],
        why: 'The banana-in-a-box `[( )]` combines a property binding and an event binding. `model()` declares both halves: the input `value` and the output `valueChange`.',
      },
      {
        key: 'versus-input',
        question: 'What can a child do with `model(0)` that it cannot do with `input(0)`?',
        correct:
          'Change the value with `set` or `update`, which also notifies the parent through `valueChange`',
        wrong: [
          'Read the value in the template without calling it',
          'Receive a value from a static attribute such as `value="3"`',
          'Have a default value when the parent binds nothing',
        ],
        why: 'An `InputSignal` is read-only for the child. A `ModelSignal` is writable: the child’s writes update its own value and are emitted so a two-way binding can update the parent.',
      },
    ],
  ),
  ...typeFamily(
    'ng-model-inputs-types',
    2,
    'A model without a default value may be `undefined`, unless it is required.',
    [
      {
        key: 'no-default',
        code: `import { Component, model } from '@angular/core';

@Component({ selector: 'app-search-box', template: '' })
export class SearchBox {
  readonly query = model<string>();
}`,
        expression: 'query',
        checkExpression: 'SearchBox.prototype.query',
        correct: 'ModelSignal<string | undefined>',
        wrong: ['ModelSignal<string>', 'InputSignal<string | undefined>', 'WritableSignal<string>'],
        why: 'Like `input<string>()`, a model without a default is `undefined` until the parent binds it, and the type says so.',
      },
      {
        key: 'required',
        code: `import { Component, model } from '@angular/core';

@Component({ selector: 'app-checkbox', template: '' })
export class Checkbox {
  readonly checked = model.required<boolean>();
}`,
        expression: 'checked',
        checkExpression: 'Checkbox.prototype.checked',
        correct: 'ModelSignal<boolean>',
        wrong: [
          'ModelSignal<boolean | undefined>',
          'InputSignal<boolean>',
          'OutputEmitterRef<boolean>',
        ],
        why: '`model.required` forces the parent to bind it, so the value is never `undefined` (reading it before the binding arrives throws instead).',
      },
    ],
    ngTypes,
  ),
  ...blankFamily(
    'ng-model-inputs-bind',
    2,
    'The output of a model input is named after the input, with `Change` appended.',
    [
      {
        key: 'banana',
        prompt:
          'Complete the parent so the toggle and `enabled` stay in sync in both directions (write the whole binding, including brackets).',
        template: `${TOGGLE}

@Component({
  selector: 'app-root',
  imports: [Toggle],
  template: '<app-toggle {{blank:a}}="enabled" /><p>{{ enabled() }}</p>',
})
export class App {
  readonly enabled = signal(true);
}`,
        blanks: { a: ['[(checked)]'] },
        why: '`[(checked)]="enabled"` passes the signal itself: Angular reads it for the input and calls `enabled.set(...)` when `checkedChange` fires.',
      },
      {
        key: 'expanded',
        prompt:
          'Complete the long form of the two-way binding (write the event binding, including parentheses).',
        template: `${TOGGLE}

@Component({
  selector: 'app-root',
  imports: [Toggle],
  template: '<app-toggle [checked]="enabled()" {{blank:b}}="enabled.set($event)" />',
})
export class App {
  readonly enabled = signal(true);
}`,
        blanks: { b: ['(checkedChange)'] },
        why: '`model()` named `checked` creates the output `checkedChange`. Writing both halves by hand is useful when the parent wants to validate or log before accepting the value.',
      },
    ],
  ),
  ...renderFamily(
    'ng-model-inputs-two-way',
    2,
    'Who writes the parent’s signal: only the parent, or the child too?',
    [
      {
        key: 'two-way',
        code: `${STEPPER}

@Component({
  selector: 'app-root',
  imports: [Stepper],
  template: \`<app-stepper [(value)]="count" /><p>Parent: {{ count() }}</p>\`,
})
export class App {
  readonly count = signal(5);
}`,
        actions: [{ click: 'app-stepper button', times: 2 }],
        correct: '+ 7 Parent: 7',
        wrong: ['+ 7 Parent: 5', '+ 2 Parent: 2', '+ 2 Parent: 7'],
        why: 'The child starts from the parent’s 5. Each `value.set` emits `valueChange`, and `[(value)]` writes it back into `count`, so both show 7.',
      },
      {
        key: 'one-way',
        code: `${STEPPER}

@Component({
  selector: 'app-root',
  imports: [Stepper],
  template: \`<app-stepper [value]="count()" /><p>Parent: {{ count() }}</p>\`,
})
export class App {
  readonly count = signal(5);
}`,
        actions: [{ click: 'app-stepper button', times: 2 }],
        correct: '+ 7 Parent: 5',
        wrong: ['+ 7 Parent: 7', '+ 5 Parent: 5', '+ 2 Parent: 5'],
        why: 'With only `[value]`, nobody listens to `valueChange`: the child’s model changes locally to 7 while the parent keeps 5. The two now disagree, which is why one-way binding to a model is usually a bug.',
      },
      {
        key: 'parent-reset',
        code: `${STEPPER}

@Component({
  selector: 'app-root',
  imports: [Stepper],
  template: \`<app-stepper [(value)]="count" />
    <button class="reset" (click)="count.set(0)">Reset</button>\`,
})
export class App {
  readonly count = signal(5);
}`,
        actions: [{ click: 'app-stepper button', times: 3 }, { click: '.reset' }],
        correct: '+ 0 Reset',
        wrong: ['+ 8 Reset', '+ 3 Reset', '+ 5 Reset'],
        why: 'After three clicks both sides hold 8. Resetting the parent’s signal changes the bound input, so the child’s model follows it back to 0.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-model-inputs-binding-checks',
    3,
    'The target of `[( )]` must be something Angular can write to, of the right type.',
    [
      {
        key: 'writable-signal',
        code: `${STEPPER}

@Component({ selector: 'app-root', imports: [Stepper], template: '<app-stepper [(value)]="count" />' })
export class App {
  readonly count = signal(0);
}`,
        compiles: true,
        why: 'Two-way binding accepts a `WritableSignal`: Angular reads it for the input and calls `count.set($event)` on `valueChange`.',
      },
      {
        key: 'called-signal',
        code: `${STEPPER}

@Component({ selector: 'app-root', imports: [Stepper], template: '<app-stepper [(value)]="count()" />' })
export class App {
  readonly count = signal(0);
}`,
        compiles: false,
        why: '`count()` is a value, not a place to write to: `count() = $event` is not assignable. Pass the signal itself, `[(value)]="count"`.',
      },
      {
        key: 'computed-target',
        code: `${STEPPER}
import { computed } from '@angular/core';

@Component({ selector: 'app-root', imports: [Stepper], template: '<app-stepper [(value)]="doubled" />' })
export class App {
  readonly count = signal(1);
  readonly doubled = computed(() => this.count() * 2);
}`,
        compiles: false,
        why: 'A `computed` is read-only, so Angular cannot write the child’s changes back into it. Bind a writable signal (or split into `[value]` and `(valueChange)`).',
      },
      {
        key: 'wrong-type',
        code: `${STEPPER}

@Component({ selector: 'app-root', imports: [Stepper], template: '<app-stepper [(value)]="amount" />' })
export class App {
  readonly amount = signal('5');
}`,
        compiles: false,
        why: 'The model holds a `number`, but `amount` is a `WritableSignal<string>`: neither direction of the binding type-checks.',
      },
    ],
  ),
  ...logsFamily(
    'ng-model-inputs-change-events',
    4,
    'A model emits only when the child changes it to a different value.',
    [
      {
        key: 'same-value',
        component: 'App',
        code: `${CHOICE('app-choice')}

@Component({
  selector: 'app-root',
  imports: [Choice],
  template: '<app-choice (valueChange)="log($event)" />',
})
export class App {
  log(v: number): void {
    console.log(v);
  }
}`,
        actions: [{ click: '.one' }, { click: '.two' }, { click: '.two' }],
        correct: '2',
        wrong: ['1, 2, 2', '1, 2', '2, 2'],
        why: 'The model starts at 1, so setting 1 changes nothing and emits nothing. The first click on 2 emits; the second sets an equal value and is skipped.',
      },
      {
        key: 'parent-write',
        component: 'App',
        code: `${CHOICE('app-picker')}
import { signal } from '@angular/core';

@Component({
  selector: 'app-root',
  imports: [Choice],
  template: \`<app-picker [value]="picked()" (valueChange)="onChange($event)" />
    <button class="parent" (click)="picked.set(2)">Parent</button>\`,
})
export class App {
  readonly picked = signal(1);
  onChange(v: number): void {
    console.log(v);
    this.picked.set(v);
  }
}`,
        actions: [{ click: '.parent' }, { click: '.one' }],
        correct: '1',
        wrong: ['2, 1', '2', '1, 2'],
        why: 'When the parent changes the bound input, the model takes the new value without emitting: `valueChange` reports only the child’s own writes. Clicking 1 afterwards is a real change (2 to 1) and is logged.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-model-inputs-design',
    4,
    'Ask who owns the value, and when the parent should hear about changes.',
    [
      {
        key: 'local-draft',
        scenario:
          'An address editor receives an address from its parent. The user edits fields, and the parent may only see the result when they press Save; Cancel discards the edits.',
        question: 'Which child API fits best?',
        correct:
          '`address = input.required<Address>()`, a local `linkedSignal` draft, and `saved = output<Address>()`',
        wrong: [
          '`address = model.required<Address>()`, updated on every keystroke',
          '`address = input.required<Address>()` and `set` it on every keystroke',
          'Inject the parent component and assign its field on Save',
        ],
        why: 'A model would push every keystroke to the parent at once. An input keeps the parent the owner, a `linkedSignal` gives an editable copy that resets when a new address arrives, and an output delivers the result on Save.',
      },
      {
        key: 'shared-value',
        scenario:
          'You build a star-rating control. Parents always want their own `rating` signal to reflect what the user picked, immediately.',
        question: 'Which child API fits best?',
        correct: '`rating = model(0)`, so parents can write `[(rating)]="rating"`',
        wrong: [
          '`rating = input(0)` and `ratingChange = output<number>()` with a local signal copy',
          '`rating = signal(0)` read by the parent through `viewChild`',
          'A root service holding the rating for all star controls',
        ],
        why: 'When the value really is shared and every change should flow back, `model()` is exactly an input plus a `Change` output with one source of truth. A separate local copy invites the two to drift apart.',
      },
      {
        key: 'signal-forms',
        scenario:
          'A custom date-picker component should be usable with Signal Forms as `<app-date-picker [formField]="form.start" />`.',
        question: 'What must the component provide?',
        correct: 'A `value` model input (it implements `FormValueControl<Date>`)',
        wrong: [
          'An `NG_VALUE_ACCESSOR` provider and nothing else',
          'An output named `formFieldChange`',
          'An `input.required<Date>()` named `formField`',
        ],
        why: 'Signal Forms (`@angular/forms/signals`, stable since 22.0) bind a custom control through the `FormValueControl` contract, whose only required member is `value: ModelSignal<T>`. `ControlValueAccessor` is the reactive and template-driven forms mechanism.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-model-inputs-facts',
    5,
    'Think about which writes emit, and which options a model accepts.',
    [
      {
        key: 'emission',
        question: 'A child declares `readonly value = model(0)`. Which statements are true?',
        options: [
          'The parent can listen with `(valueChange)` without using `[(value)]`',
          'When the parent’s bound value changes, the child emits `valueChange`',
          'Calling `value.set` with the current value emits nothing',
          'A model can declare a `transform` like `input()` can',
        ],
        correct: [
          'The parent can listen with `(valueChange)` without using `[(value)]`',
          'Calling `value.set` with the current value emits nothing',
        ],
        why: '`valueChange` is an ordinary output, emitted only for the child’s own changes to a different value. Models take `alias` and `debugName` options but no `transform`, because a transformed value could not be written back unchanged.',
      },
      {
        key: 'required',
        question:
          'A child declares `readonly checked = model.required<boolean>()`. Which are true?',
        options: [
          'A parent template that does not bind `checked` fails to compile',
          'Reading `checked()` before the parent’s binding arrives is an error',
          'The parent may bind it one way with `[checked]="flag"`',
          'The child can never call `checked.set(...)`',
        ],
        correct: [
          'A parent template that does not bind `checked` fails to compile',
          'Reading `checked()` before the parent’s binding arrives is an error',
          'The parent may bind it one way with `[checked]="flag"`',
        ],
        why: 'Required models are checked like required inputs; reading one too early is a compile error where the compiler can see it (a field initializer) and NG0952 at run time otherwise. One-way binding is allowed; the child can still `set` it, but then only the child sees the change.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-model-inputs-required-too-early',
    5,
    'A required model has no value until the parent’s binding has been applied.',
    [
      {
        key: 'never-bound',
        component: 'Check',
        code: `import { Component, model } from '@angular/core';

@Component({
  selector: 'app-check',
  template: '<button (click)="checked.set(!checked())">{{ checked() ? "on" : "off" }}</button>',
})
export class Check {
  readonly checked = model.required<boolean>();
}`,
        error: 'NG0952',
        correct:
          'It throws NG0952 during the first render: nothing ever set the required model `checked`',
        wrong: ['It renders `off`', 'It renders `on`', 'It renders an empty button'],
        why: 'Templates are checked for missing bindings, but a component created directly (as the root here, or with `createComponent` without `setInput`) can render with a required model unset, and reading it throws NG0952.',
      },
      {
        key: 'update-in-constructor',
        component: 'App',
        code: `import { Component, model, signal } from '@angular/core';

@Component({ selector: 'app-counter', template: '{{ count() }}' })
export class Counter {
  readonly count = model.required<number>();
  constructor() {
    this.count.update((c) => c + 1);
  }
}

@Component({ selector: 'app-root', imports: [Counter], template: '<app-counter [(count)]="n" />' })
export class App {
  readonly n = signal(1);
}`,
        error: 'NG0952',
        correct:
          'It throws NG0952: `update` needs the current value, which a required model does not have yet',
        wrong: [
          'It renders `2`, and the parent’s `n` becomes 2',
          'It renders `1`: writes in the constructor are ignored',
          'It renders `NaN`',
        ],
        why: '`update` reads the current value first. Adjust values in `ngOnInit` or in reaction to user actions, after the parent’s binding has arrived.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- Content projection

const CARD = (template: string) => `import { Component } from '@angular/core';

@Component({
  selector: 'app-card',
  template: \`${template}\`,
})
export class Card {}`;

export const contentProjection: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-content-projection-basics',
    1,
    'Projection moves markup the parent wrote into a place the child chooses.',
    [
      {
        key: 'what',
        question: 'What does `<ng-content />` in a child component’s template do?',
        correct: 'Marks where the markup the parent writes between the child’s tags is placed',
        wrong: [
          'Loads the child’s template from a separate file',
          'Renders the parent component’s whole template a second time',
          'Creates an empty element that the child fills with `innerHTML`',
        ],
        why: 'Content between `<app-card>` and `</app-card>` belongs to the parent; `<ng-content>` decides where in the child’s view it appears.',
      },
      {
        key: 'when',
        question: 'When is content projection the right tool?',
        correct:
          'When the parent should decide arbitrary markup inside a reusable frame, such as a card body or dialog footer',
        wrong: [
          'When the child needs a single string from the parent',
          'When the child must notify the parent of a click',
          'When two sibling components need to share state',
        ],
        why: 'Inputs carry data and outputs carry events. Projection carries markup and components, so a card or dialog can stay generic about what it wraps.',
      },
    ],
  ),
  ...renderFamily(
    'ng-content-projection-default-slot',
    2,
    'Projected content appears where `<ng-content>` is, and only there.',
    [
      {
        key: 'wrap',
        code: `${CARD('<section><h2>News</h2><ng-content /></section>')}

@Component({ selector: 'app-root', imports: [Card], template: '<app-card><p>Hello</p></app-card>' })
export class App {}`,
        correct: 'News Hello',
        wrong: ['Hello News', 'News', 'Hello'],
        why: 'The child’s template renders first, and the parent’s `<p>` is inserted at the `<ng-content>` position, after the heading.',
      },
      {
        key: 'no-slot',
        code: `${CARD('<section><h2>News</h2></section>')}

@Component({ selector: 'app-root', imports: [Card], template: '<app-card><p>Hello</p></app-card>' })
export class App {}`,
        correct: 'News',
        wrong: ['News Hello', 'Hello News', 'Hello'],
        why: 'A component template replaces the element’s content. Without `<ng-content>`, the parent’s markup has nowhere to go and is not rendered.',
      },
      {
        key: 'order',
        code: `${CARD('<ng-content /><footer>Read more</footer>')}

@Component({
  selector: 'app-root',
  imports: [Card],
  template: '<app-card><h3>Title</h3><p>Body</p></app-card>',
})
export class App {}`,
        correct: 'Title Body Read more',
        wrong: ['Read more Title Body', 'Title Read more Body', 'Read more'],
        why: 'Everything the parent wrote goes, in its original order, to the single default slot, which comes before the footer here.',
      },
    ],
  ),
  ...blankFamily(
    'ng-content-projection-syntax',
    2,
    'Slots choose content with a CSS selector; content can pretend to match a selector.',
    [
      {
        key: 'select',
        prompt: 'Complete the child so elements marked `card-footer` go into the footer.',
        template: `import { Component } from '@angular/core';

@Component({
  selector: 'app-card',
  template: '<ng-content /><footer><ng-content {{blank:a}}="[card-footer]" /></footer>',
})
export class Card {}`,
        blanks: { a: ['select'] },
        why: '`select` takes a CSS selector (here an attribute selector) and picks matching top-level projected nodes for that slot.',
      },
      {
        key: 'project-as',
        prompt:
          'Complete the parent so the text (with no wrapping element) lands in the card’s `[card-title]` slot.',
        template: `import { Component } from '@angular/core';

@Component({ selector: 'app-card', template: '<h2><ng-content select="[card-title]" /></h2>' })
export class Card {}

@Component({
  selector: 'app-root',
  imports: [Card],
  template: '<app-card><ng-container {{blank:b}}="[card-title]">Hi {{ name }}</ng-container></app-card>',
})
export class App {
  name = 'Ada';
}`,
        blanks: { b: ['ngProjectAs'] },
        why: '`ngProjectAs` makes a node match a slot’s selector as if it had that attribute; on an `<ng-container>` it projects content without adding an element.',
      },
    ],
  ),
  ...renderFamily(
    'ng-content-projection-select',
    3,
    'Each top-level projected node goes to the first slot whose selector it matches; the rest go to the default slot, if there is one.',
    [
      {
        key: 'attribute-slot',
        code: `${CARD('<header><ng-content select="[card-title]" /></header><main><ng-content /></main>')}

@Component({
  selector: 'app-root',
  imports: [Card],
  template: '<app-card><p>Body</p><h2 card-title>Title</h2></app-card>',
})
export class App {}`,
        correct: 'Title Body',
        wrong: ['Body Title', 'Title', 'Body'],
        why: 'The child’s layout decides the order: the `card-title` heading goes to the header slot, everything else to the default slot in `<main>`.',
      },
      {
        key: 'no-default-slot',
        code: `${CARD('<header><ng-content select="h2" /></header>')}

@Component({
  selector: 'app-root',
  imports: [Card],
  template: '<app-card><h2>Title</h2><p>Body</p></app-card>',
})
export class App {}`,
        correct: 'Title',
        wrong: ['Title Body', 'Body', 'Body Title'],
        why: 'Only nodes matching `h2` have a slot. Without a default `<ng-content />`, the paragraph is not rendered.',
      },
      {
        key: 'two-selectors',
        code: `${CARD('<ng-content select=".note" /><ng-content select="h2" />')}

@Component({
  selector: 'app-root',
  imports: [Card],
  template: '<app-card><h2>A</h2><p class="note">B</p><h2>C</h2></app-card>',
})
export class App {}`,
        correct: 'B A C',
        wrong: ['A B C', 'A C B', 'B'],
        why: 'The `.note` slot comes first in the child’s template, so B renders first; both headings match `h2` and keep their relative order.',
      },
    ],
  ),
  ...renderFamily(
    'ng-content-projection-fallback',
    3,
    'Content inside `<ng-content>` is shown only when nothing is projected into that slot.',
    [
      {
        key: 'default-slot',
        code: `import { Component } from '@angular/core';

@Component({
  selector: 'app-alert',
  template: '<strong>Note:</strong> <ng-content>Nothing to report</ng-content>',
})
export class Alert {}

@Component({
  selector: 'app-root',
  imports: [Alert],
  template: '<app-alert /><app-alert>Disk full</app-alert>',
})
export class App {}`,
        correct: 'Note: Nothing to report Note: Disk full',
        wrong: [
          'Note: Note: Disk full',
          'Note: Nothing to report Note: Nothing to report Disk full',
          'Note: Nothing to report Note: Nothing to report',
        ],
        why: 'Fallback content (available since Angular 18) renders for the first alert, which projects nothing. The second projects text, which replaces the fallback.',
      },
      {
        key: 'named-slot',
        code: `import { Component } from '@angular/core';

@Component({
  selector: 'app-alert',
  template: '<b><ng-content select="[icon]">(i)</ng-content></b> <ng-content />',
})
export class Alert {}

@Component({
  selector: 'app-root',
  imports: [Alert],
  template: '<app-alert>Disk full</app-alert><app-alert><span icon>(!)</span> Offline</app-alert>',
})
export class App {}`,
        correct: '(i) Disk full (!) Offline',
        wrong: [
          'Disk full (!) Offline',
          '(i) Disk full (i) (!) Offline',
          '(i) Disk full (i) Offline',
        ],
        why: 'Each slot has its own fallback. The first alert projects nothing matching `[icon]`, so `(i)` shows; the second provides an icon, which replaces it.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-content-projection-context',
    3,
    'Projected content is part of the parent’s template, even though it renders inside the child.',
    [
      {
        key: 'parent-field',
        code: `import { Component, signal } from '@angular/core';

@Component({ selector: 'app-card', template: '<ng-content />' })
export class Card {
  readonly title = signal('Card');
}

@Component({ selector: 'app-root', imports: [Card], template: '<app-card>{{ user() }}</app-card>' })
export class App {
  readonly user = signal('Ada');
}`,
        compiles: true,
        why: 'The expression is checked against `App`, which declares `user`. Projected content always evaluates in the component that wrote it.',
      },
      {
        key: 'child-field',
        code: `import { Component, signal } from '@angular/core';

@Component({ selector: 'app-card', template: '<ng-content />' })
export class Card {
  readonly title = signal('Card');
}

@Component({ selector: 'app-root', imports: [Card], template: '<app-card>{{ title() }}</app-card>' })
export class App {
  readonly user = signal('Ada');
}`,
        compiles: false,
        why: '`title` belongs to `Card`, but projected content is compiled as part of `App`’s template, where no `title` exists. To let the child supply values to parent markup, use an `<ng-template>` with a context instead.',
      },
      {
        key: 'unimported-child',
        code: `import { Component, input } from '@angular/core';

@Component({ selector: 'app-tag', template: '#{{ label() }}' })
export class Tag {
  readonly label = input('');
}

@Component({ selector: 'app-card', imports: [Tag], template: '<ng-content />' })
export class Card {}

@Component({
  selector: 'app-root',
  imports: [Card],
  template: '<app-card><app-tag [label]="\\'x\\'" /></app-card>',
})
export class App {}`,
        compiles: false,
        why: 'The projected `<app-tag>` is part of `App`’s template, so `App` must import `Tag`; importing it in `Card` does not help. `App` does not know `app-tag`, so it cannot bind `[label]` on it, even though `Tag` has that input.',
      },
    ],
  ),
  ...renderFamily(
    'ng-content-projection-project-as',
    4,
    'Slots match only the top-level nodes the parent projects, by their own selector or `ngProjectAs`.',
    [
      {
        key: 'nested-not-matched',
        code: `${CARD('<p>Head: <ng-content select="[card-title]" /></p><p>Body: <ng-content /></p>')}

@Component({
  selector: 'app-root',
  imports: [Card],
  template: '<app-card><div><span card-title>T</span></div><span>B</span></app-card>',
})
export class App {}`,
        correct: 'Head: Body: T B',
        wrong: ['Head: T Body: B', 'Head: T Body:', 'Head: Body: B'],
        why: 'The marked `<span>` is inside a `<div>`, and only top-level nodes are matched. The whole `<div>` (with T) goes to the default slot, followed by B.',
      },
      {
        key: 'ng-container',
        code: `${CARD('<p>Head: <ng-content select="[card-title]" /></p><p>Body: <ng-content /></p>')}

@Component({
  selector: 'app-root',
  imports: [Card],
  template: \`<app-card>
    <ng-container ngProjectAs="[card-title]"><span>T</span><span>2</span></ng-container>
    <span>B</span>
  </app-card>\`,
})
export class App {}`,
        correct: 'Head: T 2 Body: B',
        wrong: ['Head: Body: T 2 B', 'Head: T Body: 2 B', 'Head: T 2 Body:'],
        why: '`ngProjectAs` makes the `<ng-container>` match `[card-title]`, so both spans inside it move to the header slot together, without an extra wrapper element.',
      },
    ],
  ),
  ...logsFamily(
    'ng-content-projection-lifecycle',
    4,
    'Who creates projected components: the child that shows them, or the parent that wrote them?',
    [
      {
        key: 'hidden-still-created',
        component: 'App',
        code: `import { Component, signal } from '@angular/core';

@Component({ selector: 'app-item', template: 'item' })
export class Item {
  constructor() { console.log('item created'); }
}

@Component({ selector: 'app-panel', template: '@if (open()) { <ng-content /> }' })
export class Panel {
  readonly open = signal(false);
  constructor() { console.log('panel created'); }
}

@Component({ selector: 'app-root', imports: [Panel, Item], template: '<app-panel><app-item /></app-panel>' })
export class App {}`,
        correct: 'panel created, item created',
        wrong: ['panel created', 'item created, panel created', 'item created'],
        why: 'Projected content belongs to the parent’s view, so `App` creates `Item` even though `Panel` never shows it. `@if` around `<ng-content>` hides content; it does not make it lazy.',
      },
      {
        key: 'toggled',
        component: 'App',
        actions: [{ click: 'button', times: 2 }],
        code: `import { Component, signal } from '@angular/core';

@Component({ selector: 'app-chart', template: 'chart' })
export class Chart {
  constructor() { console.log('chart created'); }
}

@Component({
  selector: 'app-panel',
  template: '<button (click)="open.set(!open())">Toggle</button> @if (open()) { <ng-content /> }',
})
export class Panel {
  readonly open = signal(true);
}

@Component({ selector: 'app-root', imports: [Panel, Chart], template: '<app-panel><app-chart /></app-panel>' })
export class App {}`,
        correct: 'chart created',
        wrong: [
          'chart created, chart created',
          'chart created, chart created, chart created',
          'chart created, chart destroyed, chart created',
        ],
        why: 'The projected `Chart` is created once with the parent’s view. Hiding and showing the slot only detaches and reattaches the same nodes; a new instance is never created.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-content-projection-templates',
    5,
    '`<ng-content>` projects content once, created eagerly by the parent. What can do it repeatedly or lazily?',
    [
      {
        key: 'repeat-per-row',
        scenario:
          'A reusable `<app-list>` renders an array of items. Each parent wants to provide its own markup for a row, and the row markup needs the current item.',
        question: 'Which design works?',
        correct:
          'The parent passes an `<ng-template let-item>`; the list reads it with `contentChild(TemplateRef)` and renders it per item with `ngTemplateOutlet` and a context',
        wrong: [
          'Put `<ng-content />` inside the list’s `@for`, so the row markup repeats per item',
          'Give the list one `<ng-content select="[row]">` slot per possible item',
          'Pass the row markup as an HTML string input and bind it with `[innerHTML]`',
        ],
        why: 'Projected content exists once, so `<ng-content>` in a loop shows it only once, and it cannot see the child’s `item`. A template can be stamped out any number of times with a context.',
      },
      {
        key: 'lazy-tab',
        scenario:
          'A tab component projects each tab’s body with `@if (active()) { <ng-content /> }`. One tab contains a heavy chart that loads data when created, and it loads on page open even though its tab is hidden.',
        question: 'What is the cause and fix?',
        correct:
          'Projected content is created by the parent regardless of `@if`; pass the body as an `<ng-template>` (or wrap it in `@defer`) so it is created only when shown',
        wrong: [
          'The `@if` needs a `track` expression to stay lazy',
          'Change detection runs on hidden content; switch the chart to `OnPush`',
          'The chart must be imported in the tab component instead of the page',
        ],
        why: 'Content projection never delays creation. A template (rendered with `ngTemplateOutlet` when active) or a `@defer` block in the parent is what makes the body lazy.',
      },
    ],
  ),
  ...renderFamily(
    'ng-content-projection-template-outlet',
    5,
    'A projected `<ng-template>` can be stamped out many times; each copy sees the parent’s fields plus the context the child passes.',
    [
      {
        key: 'per-item',
        code: `import { Component, contentChild, input, TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';

@Component({
  selector: 'app-tpl-list',
  imports: [NgTemplateOutlet],
  template: \`@for (item of items(); track item) {
    <ng-container *ngTemplateOutlet="row(); context: { $implicit: item }" />
  } <ng-content />\`,
})
export class TplList {
  readonly items = input.required<string[]>();
  readonly row = contentChild.required(TemplateRef);
}

@Component({
  selector: 'app-root',
  imports: [TplList],
  template: \`<app-tpl-list [items]="['a', 'b']">
    <ng-template let-item><b>{{ prefix }}{{ item }}</b></ng-template>
    <i>end</i>
  </app-tpl-list>\`,
})
export class App {
  prefix = '#';
}`,
        correct: '#a #b end',
        wrong: ['end', '#a end', 'a b end'],
        why: 'The `<ng-template>` renders nothing by itself; the list renders it once per item with `$implicit` as `item`. `prefix` comes from `App`, where the template was written. The `<i>` is ordinary content, projected once.',
      },
      {
        key: 'content-in-loop',
        code: `import { Component, input } from '@angular/core';

@Component({
  selector: 'app-loop-list',
  template: \`@for (item of items(); track item) { <span>{{ item }}:</span><ng-content /> }\`,
})
export class LoopList {
  readonly items = input.required<string[]>();
}

@Component({
  selector: 'app-root',
  imports: [LoopList],
  template: \`<app-loop-list [items]="['a', 'b', 'c']"><b>row</b></app-loop-list>\`,
})
export class App {}`,
        correct: 'a: b: c: row',
        wrong: ['a: row b: row c: row', 'row a: b: c:', 'a: row b: c:'],
        why: 'Projected nodes exist once. With `<ng-content>` inside a loop they end up in the last place that claims them, not in every row; repeating markup needs an `<ng-template>` and `ngTemplateOutlet`.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- View and content queries

const CHIP = `import { Component, input, signal, viewChildren } from '@angular/core';

@Component({ selector: 'app-chip', template: '<span>{{ name() }}</span>' })
export class Chip {
  readonly name = input.required<string>();
}`;

const TAB = `import { Component, contentChildren, input, signal, viewChildren } from '@angular/core';

@Component({ selector: 'app-tab', template: '{{ label() }}' })
export class Tab {
  readonly label = input.required<string>();
}`;

export const queries: readonly QuestionSource[] = [
  ...pick(componentFamilies, 'ng-signal-queries'),
  ...choiceFamilyFor(
    'ng-queries-basics',
    1,
    'View queries search the component’s own template; content queries search what the parent projects.',
    [
      {
        key: 'view-vs-content',
        question:
          'A `<app-tabs>` component wants the `<app-tab>` elements the parent writes between its tags. Which query fits?',
        correct: '`contentChildren(Tab)`',
        wrong: ['`viewChildren(Tab)`', '`viewChild(Tab)`', '`inject(Tab)`'],
        why: 'Elements written by the parent between the tags are content. `viewChildren` only sees elements in the tabs component’s own template.',
      },
      {
        key: 'signal-result',
        question: "What does `readonly box = viewChild<ElementRef>('box')` give the component?",
        correct: 'A signal that holds the element’s `ElementRef` once the view has been created',
        wrong: [
          'The `ElementRef` itself, available in the constructor',
          'An Observable that emits each time the element is clicked',
          'A `QueryList` that must be subscribed to',
        ],
        why: 'Signal queries return signals that Angular updates as the view is rendered, so computed values and effects depending on them update automatically.',
      },
    ],
  ),
  ...renderFamily(
    'ng-queries-view-render',
    2,
    'By the time the user can click, the view and its queries are ready.',
    [
      {
        key: 'element-value',
        code: `import { Component, type ElementRef, signal, viewChild } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`<input #box value="Ada" /><button (click)="greet()">Go</button><p>{{ message() }}</p>\`,
})
export class App {
  readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');
  readonly message = signal('');
  greet(): void {
    this.message.set('Hi ' + this.box().nativeElement.value);
  }
}`,
        actions: [{ click: 'button' }],
        correct: 'Go Hi Ada',
        wrong: ['Go', 'Go Hi', 'Go Hi undefined'],
        why: 'The query matches the `#box` template reference variable and gives its `ElementRef`; in a click handler the view exists, so `nativeElement.value` is `Ada`.',
      },
      {
        key: 'children-count',
        code: `${CHIP}

@Component({
  selector: 'app-root',
  imports: [Chip],
  template: \`@for (n of names; track n) { <app-chip [name]="n" /> }
    <button (click)="count.set(chips().length)">Count</button><p>{{ count() }}</p>\`,
})
export class App {
  readonly names = ['a', 'b', 'c'];
  readonly chips = viewChildren(Chip);
  readonly count = signal(0);
}`,
        actions: [{ click: 'button' }],
        correct: 'a b c Count 3',
        wrong: ['a b c Count 0', 'a b c Count 1', 'a b c Count'],
        why: '`viewChildren(Chip)` collects every `Chip` instance in the template, including those created by `@for`, so the array has three entries.',
      },
    ],
  ),
  ...blankFamily(
    'ng-queries-declare',
    2,
    'Choose the query whose result type lets this code compile.',
    [
      {
        key: 'required-view-child',
        prompt:
          'Complete the query so `focus()` compiles without a `?.` check (the input is always in the template).',
        template: `import { Component, type ElementRef, viewChild } from '@angular/core';

@Component({ selector: 'app-search', template: '<input #box />' })
export class Search {
  readonly box = {{blank:a}}<ElementRef<HTMLInputElement>>('box');
  focus(): void {
    this.box().nativeElement.focus();
  }
}`,
        blanks: { a: ['viewChild.required'] },
        why: 'A plain `viewChild` may be `undefined`, so `this.box().nativeElement` would not compile. `viewChild.required` promises a result and removes `undefined` from the type.',
      },
      {
        key: 'content-children',
        prompt: 'Complete the query so `Tabs` sees the `<app-tab>` elements its parent projects.',
        template: `import { Component, contentChildren } from '@angular/core';

@Component({ selector: 'app-tab', template: '' })
export class Tab {}

@Component({ selector: 'app-tabs', template: '<ng-content /> ({{ tabs().length }})' })
export class Tabs {
  readonly tabs = {{blank:b}}(Tab);
}`,
        blanks: { b: ['contentChildren'] },
        why: 'The tabs are projected content, not part of `Tabs`’ own template: `contentChildren` finds them; `viewChildren` would return an empty array.',
      },
    ],
  ),
  ...typeFamily(
    'ng-queries-result-types',
    3,
    'The `read` option changes what you get back for a match; plural queries return read-only arrays.',
    [
      {
        key: 'read-element-ref',
        code: `import { Component, ElementRef, viewChild } from '@angular/core';

@Component({ selector: 'app-chip', template: '' })
export class Chip {}

@Component({ selector: 'app-root', imports: [Chip], template: '<app-chip />' })
export class App {
  readonly chip = viewChild(Chip, { read: ElementRef });
}`,
        expression: 'chip',
        checkExpression: 'App.prototype.chip',
        correct: 'Signal<ElementRef<any> | undefined>',
        wrong: [
          'Signal<Chip | undefined>',
          'Signal<ElementRef<Chip> | undefined>',
          'Signal<ElementRef<any>>',
        ],
        why: 'The query locates the `Chip` component but `read: ElementRef` returns its host element instead of the instance. It is optional, so `undefined` stays in the type.',
      },
      {
        key: 'component',
        code: `import { Component, viewChild } from '@angular/core';

@Component({ selector: 'app-chip', template: '' })
export class Chip {}

@Component({ selector: 'app-root', imports: [Chip], template: '<app-chip />' })
export class App {
  readonly chip = viewChild(Chip);
}`,
        expression: 'chip',
        checkExpression: 'App.prototype.chip',
        correct: 'Signal<Chip | undefined>',
        wrong: ['Signal<Chip>', 'Signal<ElementRef<Chip> | undefined>', 'Chip | undefined'],
        why: 'Querying by class returns the component instance. Without `.required` the type includes `undefined`, for the time before rendering or when the element is conditional.',
      },
      {
        key: 'children-read',
        code: `import { Component, ElementRef, viewChildren } from '@angular/core';

@Component({ selector: 'app-chip', template: '' })
export class Chip {}

@Component({ selector: 'app-root', imports: [Chip], template: '<app-chip /><app-chip />' })
export class App {
  readonly chips = viewChildren(Chip, { read: ElementRef });
}`,
        expression: 'chips',
        checkExpression: 'App.prototype.chips',
        correct: 'Signal<readonly ElementRef<any>[]>',
        wrong: [
          'Signal<readonly Chip[]>',
          'Signal<ElementRef<any>[] | undefined>',
          'QueryList<ElementRef<any>>',
        ],
        why: 'Plural signal queries hold a read-only array (empty when nothing matches, never `undefined`), and `read` maps every match to its `ElementRef`.',
      },
    ],
    ngTypes,
  ),
  ...ngCompilesFamily(
    'ng-queries-optional-checks',
    3,
    'An optional query’s value includes `undefined` in its type.',
    [
      {
        key: 'no-guard',
        code: `import { Component, type ElementRef, viewChild } from '@angular/core';

@Component({ selector: 'app-search', template: '<input #box />' })
export class Search {
  readonly box = viewChild<ElementRef<HTMLInputElement>>('box');
  focus(): void {
    this.box().nativeElement.focus();
  }
}`,
        compiles: false,
        why: '`this.box()` is `ElementRef | undefined`, so accessing `nativeElement` directly is an error under `strict`. Use `this.box()?.nativeElement.focus()` or `viewChild.required`.',
      },
      {
        key: 'guard',
        code: `import { Component, type ElementRef, viewChild } from '@angular/core';

@Component({ selector: 'app-search', template: '@if (open) { <input #box /> }' })
export class Search {
  open = false;
  readonly box = viewChild<ElementRef<HTMLInputElement>>('box');
  focus(): void {
    this.box()?.nativeElement.focus();
  }
}`,
        compiles: true,
        why: 'Optional chaining handles the `undefined` case, which is real here: while `open` is false the input does not exist.',
      },
      {
        key: 'decorator-legacy',
        code: `import { Component, type ElementRef, ViewChild } from '@angular/core';

@Component({ selector: 'app-search', template: '<input #box />' })
export class Search {
  @ViewChild('box') box!: ElementRef<HTMLInputElement>;
  focus(): void {
    this.box().nativeElement.focus();
  }
}`,
        compiles: false,
        why: 'The legacy `@ViewChild` decorator sets a plain property, not a signal, so `this.box()` is not callable: it would be `this.box.nativeElement`. Signal queries (`viewChild`) are the recommended API now; decorator queries remain supported.',
      },
    ],
  ),
  ...logsFamily(
    'ng-queries-timing',
    3,
    'Queries are filled while the view is created, which happens after the constructor.',
    [
      {
        key: 'constructor-vs-after-view',
        component: 'App',
        code: `import { AfterViewInit, Component, type ElementRef, viewChild } from '@angular/core';

@Component({ selector: 'app-root', template: '<input #box />' })
export class App implements AfterViewInit {
  readonly box = viewChild<ElementRef<HTMLElement>>('box');
  constructor() {
    console.log(String(this.box()));
  }
  ngAfterViewInit(): void {
    console.log(this.box()?.nativeElement.tagName);
  }
}`,
        correct: 'undefined, INPUT',
        wrong: ['INPUT, INPUT', 'undefined, undefined', 'INPUT'],
        why: 'In the constructor no view exists yet, so the optional query is `undefined`. By `ngAfterViewInit` the view has been created and the query resolved.',
      },
      {
        key: 'inside-if',
        component: 'App',
        actions: [{ click: 'button' }],
        code: `import { Component, effect, type ElementRef, signal, viewChild } from '@angular/core';

@Component({
  selector: 'app-root',
  template: '<button (click)="show.set(true)">Show</button> @if (show()) { <input #box /> }',
})
export class App {
  readonly show = signal(false);
  readonly box = viewChild<ElementRef>('box');
  constructor() {
    effect(() => console.log(this.box() ? 'found' : 'none'));
  }
}`,
        correct: 'none, found',
        wrong: ['found', 'none', 'none, none'],
        why: 'While `show` is false the input is not rendered, so the query is `undefined`. After the click it renders, the query signal changes, and the effect runs again.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-queries-required-missing',
    4,
    'A required query must have a match whenever it is read.',
    [
      {
        key: 'missing-content',
        component: 'App',
        code: `import { AfterContentInit, Component, contentChild } from '@angular/core';

@Component({ selector: 'app-dialog-title', template: '<ng-content />' })
export class DialogTitle {}

@Component({ selector: 'app-dialog', template: '<ng-content />' })
export class Dialog implements AfterContentInit {
  readonly title = contentChild.required(DialogTitle);
  ngAfterContentInit(): void {
    console.log(this.title());
  }
}

@Component({ selector: 'app-root', imports: [Dialog], template: '<app-dialog><p>Saved.</p></app-dialog>' })
export class App {}`,
        error: 'NG0951',
        correct:
          'It throws NG0951: the parent projects no `<app-dialog-title>`, so the required content query has no result',
        wrong: [
          'It logs `undefined` and renders `Saved.`',
          'It is a compile error: `App` does not pass the required content',
          'It renders `Saved.` and logs nothing until a title is projected',
        ],
        why: 'Unlike a required input, a required query is not checked in the parent’s template: the compiler cannot know what content will be projected. Reading it with no match throws NG0951; use an optional `contentChild` when the content may be absent.',
      },
      {
        key: 'inside-if',
        component: 'App',
        code: `import { afterNextRender, Component, type ElementRef, signal, viewChild } from '@angular/core';

@Component({ selector: 'app-root', template: '@if (ready()) { <canvas #chart></canvas> }' })
export class App {
  readonly ready = signal(false);
  readonly chart = viewChild.required<ElementRef<HTMLCanvasElement>>('chart');
  constructor() {
    afterNextRender(() => console.log(this.chart().nativeElement.width));
  }
}`,
        error: 'NG0951',
        correct:
          'It throws NG0951: after rendering, the canvas does not exist because `ready()` is false',
        wrong: [
          'It logs `300`, the canvas default width',
          'It logs `undefined`',
          'It is a compile error: required queries cannot target elements inside `@if`',
        ],
        why: 'The compiler cannot know whether `@if` will render, so it allows the query; at run time a required query without a match throws. Use an optional `viewChild` for conditional elements.',
      },
    ],
  ),
  ...renderFamily(
    'ng-queries-content-vs-view',
    4,
    'Projected elements are content of the component, not part of its view; and by default content queries look only at top-level projected nodes.',
    [
      {
        key: 'view-misses-content',
        code: `${TAB}

@Component({
  selector: 'app-tabs',
  template: \`<ng-content /><button (click)="seen.set(view().length + '/' + content().length)">Count</button>{{ seen() }}\`,
})
export class Tabs {
  readonly view = viewChildren(Tab);
  readonly content = contentChildren(Tab);
  readonly seen = signal('');
}

@Component({
  selector: 'app-root',
  imports: [Tabs, Tab],
  template: '<app-tabs><app-tab label="A" /><app-tab label="B" /></app-tabs>',
})
export class App {}`,
        actions: [{ click: 'button' }],
        correct: 'A B Count 0/2',
        wrong: ['A B Count 2/2', 'A B Count 2/0', 'A B Count 0/0'],
        why: 'The tabs render inside `Tabs`, but they are declared in `App`’s template: they are `Tabs`’ content, which only `contentChildren` sees.',
      },
      {
        key: 'wrapped-descendants',
        code: `${TAB}

@Component({
  selector: 'app-tabs',
  template: \`<ng-content /><button (click)="seen.set(direct().length + '/' + all().length)">Count</button>{{ seen() }}\`,
})
export class Tabs {
  readonly direct = contentChildren(Tab);
  readonly all = contentChildren(Tab, { descendants: true });
  readonly seen = signal('');
}

@Component({
  selector: 'app-root',
  imports: [Tabs, Tab],
  template: '<app-tabs><app-tab label="A" /><div><app-tab label="B" /></div></app-tabs>',
})
export class App {}`,
        actions: [{ click: 'button' }],
        correct: 'A B Count 1/2',
        wrong: ['A B Count 2/2', 'A B Count 1/1', 'A B Count 0/2'],
        why: '`contentChildren` defaults to `descendants: false`: only direct children of the content count, so the tab wrapped in a `<div>` is missed until you pass `descendants: true`.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-queries-design',
    4,
    'Queries are for imperative access to what is rendered; data still flows through inputs and outputs.',
    [
      {
        key: 'autofocus',
        scenario:
          'A dialog shows its search field inside `@if (open())`. Each time it opens, the field should receive focus.',
        question: 'Which approach is reliable?',
        correct:
          'An optional `viewChild` for the field and an `effect` that calls `focus()` when the query holds an element',
        wrong: [
          'Call `this.field().nativeElement.focus()` in the constructor',
          'Call `focus()` in `ngOnInit`, which runs after every render',
          'Make the query `viewChild.required` so it waits for the element',
        ],
        why: 'The query signal changes whenever the `@if` creates or removes the field, and an effect reacts to that after rendering. The constructor and `ngOnInit` run before the field exists, and `.required` would throw rather than wait.',
      },
      {
        key: 'child-data',
        scenario:
          'A page uses `viewChild(UserForm)` and calls `form().setUser(user)` on every change of the selected user, and reads `form().isDirty` to enable a Save button.',
        question: 'What is the better design?',
        correct:
          'Pass the user with an input and report dirtiness with an output (or a model), so the template shows the data flow',
        wrong: [
          'Keep it, but use `viewChildren` so all forms receive the user',
          'Keep it, but make the query `.required` so it is never `undefined`',
          'Move `setUser` into a constructor parameter of `UserForm`',
        ],
        why: 'Reaching into a child to push data couples the parent to the child’s internals and bypasses change tracking. Queries fit imperative APIs (focus, scroll, play); data belongs in inputs and outputs.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- Reusable component design

const NAME_TAG = (
  child: string,
) => `import { Component, computed, input, OnInit, signal } from '@angular/core';

${child}

@Component({
  selector: 'app-root',
  imports: [NameTag],
  template: \`<app-name-tag [name]="name()" /><button (click)="name.set('grace')">Rename</button>\`,
})
export class App {
  readonly name = signal('ada');
}`;

const DRAFT = `import { Component, input, linkedSignal, signal } from '@angular/core';

@Component({
  selector: 'app-title-editor',
  template: '<input (input)="edit($event)" /><p>{{ draft() }}</p>',
})
export class TitleEditor {
  readonly title = input.required<string>();
  readonly draft = linkedSignal(() => this.title());
  edit(event: Event): void {
    this.draft.set((event.target as HTMLInputElement).value);
  }
}`;

const BUTTON = `import { Component, input } from '@angular/core';

@Component({
  selector: 'app-button',
  host: { '[class.ghost]': 'variant() === "ghost"' },
  template: '<ng-content />',
})
export class AppButton {
  readonly variant = input<'primary' | 'ghost'>('primary');
}`;

export const componentDesign: readonly QuestionSource[] = [
  ...choiceFamilyFor('ng-component-design-basics', 1, 'Separate getting data from showing it.', [
    {
      key: 'presentational',
      question: 'What makes a component “presentational”?',
      correct:
        'It receives data through inputs, reports user actions through outputs, and does not fetch or store app state itself',
      wrong: [
        'It has no TypeScript class, only a template',
        'It is rendered by the router for a URL',
        'It injects the services it needs to load its own data',
      ],
      why: 'Presentational components depend only on their inputs, so they are easy to reuse and test. Container (smart) components inject services, load data and pass it down.',
    },
    {
      key: 'container',
      question: 'What is a container component responsible for?',
      correct:
        'Getting data and state from services, passing it to presentational children, and handling their outputs',
      wrong: [
        'Defining the visual style of every child it renders',
        'Projecting content with `<ng-content>` and nothing else',
        'Wrapping a third-party library so its markup is hidden',
      ],
      why: 'A container connects the application (stores, HTTP, routing) to the UI, so the presentational pieces stay free of those dependencies.',
    },
  ]),
  ...renderFamily(
    'ng-component-design-host',
    2,
    '`host` metadata binds listeners and properties on the component’s own element, without a wrapper.',
    [
      {
        key: 'host-listener',
        code: `import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-like',
  host: { '(click)': 'likes.set(likes() + 1)', role: 'button' },
  template: 'Likes: {{ likes() }}',
})
export class Like {
  readonly likes = signal(0);
}

@Component({ selector: 'app-root', imports: [Like], template: '<app-like /> <app-like />' })
export class App {}`,
        actions: [{ click: 'app-like', times: 2 }],
        correct: 'Likes: 2 Likes: 0',
        wrong: ['Likes: 2 Likes: 2', 'Likes: 1 Likes: 1', 'Likes: 0 Likes: 0'],
        why: 'The host listener is attached to each `<app-like>` element, and each instance has its own state; the action clicks only the first one.',
      },
      {
        key: 'bubbling',
        code: `import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-shout',
  host: { '(input)': 'onInput($event)' },
  template: '<input /><span>{{ text() }}</span>',
})
export class Shout {
  readonly text = signal('');
  onInput(event: Event): void {
    this.text.set((event.target as HTMLInputElement).value.toUpperCase());
  }
}

@Component({ selector: 'app-root', imports: [Shout], template: '<app-shout />' })
export class App {}`,
        actions: [{ input: 'input', value: 'hi' }],
        correct: 'HI',
        wrong: ['hi', '', 'HI hi'],
        why: 'The `input` event bubbles from the inner `<input>` to the host element, where the host listener handles it. Input values are not text, so only the span’s `HI` shows.',
      },
    ],
  ),
  ...blankFamily(
    'ng-component-design-host-syntax',
    2,
    'Host keys use the same syntax as template bindings: `[...]` for properties, `(...)` for events.',
    [
      {
        key: 'class-binding',
        prompt:
          'Complete the `host` key so the `<app-row>` element gets the CSS class `selected` while `selected()` is true (write the key with its quotes).',
        template: `import { Component, input } from '@angular/core';

@Component({
  selector: 'app-row',
  host: { {{blank:a}}: 'selected()' },
  template: '<ng-content />',
})
export class Row {
  readonly selected = input(false);
}`,
        blanks: { a: ["'[class.selected]'", '"[class.selected]"'] },
        why: '`[class.selected]` toggles one class on the host element, exactly like the same binding in a template. Prefer `host` metadata to the `@HostBinding` decorator in new code.',
      },
      {
        key: 'listener',
        prompt:
          'Complete the `host` key so clicking anywhere on the `<app-chip>` element calls `toggle()` (write the key with its quotes).',
        template: `import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-chip',
  host: { {{blank:b}}: 'toggle()' },
  template: '{{ on() ? "on" : "off" }}',
})
export class Chip {
  readonly on = signal(false);
  toggle(): void {
    this.on.update((v) => !v);
  }
}`,
        blanks: { b: ["'(click)'", '"(click)"'] },
        why: '`(click)` in `host` listens on the component’s own element, so no wrapper `<div>` is needed and the whole element is clickable. It replaces the `@HostListener` decorator.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-component-design-scenarios',
    3,
    'Reusable components get data from inputs, keep one owner per value, and stay small.',
    [
      {
        key: 'store-in-presentational',
        scenario:
          'A `UserCard` injects `UserStore` and reads `store.selectedUser()`. Now the team wants to show cards for a list of users and in an email preview with no store.',
        question: 'What change makes the card reusable?',
        correct:
          'Give `UserCard` a `user = input.required<User>()` and let the containers decide which user to pass',
        wrong: [
          'Provide a separate `UserStore` instance for every card',
          'Add a `useStore` boolean input that switches between the store and an input',
          'Copy `UserCard` into a `UserListCard` and an `EmailUserCard`',
        ],
        why: 'A presentational component that depends only on inputs works anywhere. The decision of where data comes from belongs to the container, not to the card.',
      },
      {
        key: 'flag-explosion',
        scenario:
          'A `PanelComponent` has grown inputs `showHeader`, `showIcon`, `iconName`, `showCloseButton`, `footerText` and `showFooterLink`, and each new screen adds another flag.',
        question: 'What is the better design?',
        correct:
          'Content projection: slots such as `[panel-header]` and `[panel-footer]`, so each screen composes the parts it needs',
        wrong: [
          'Group all flags into one `config` object input',
          'Make every flag a `model()` so screens can toggle them',
          'Read the flags from a global settings service instead of inputs',
        ],
        why: 'Configuration flags multiply with every variation. Composition lets callers pass the markup itself, so the panel stays small and new needs do not require new inputs.',
      },
      {
        key: 'two-sources',
        scenario:
          'A `Tabs` component has `selectedIndex = input(0)` and also a private `current = signal(0)` that it changes on click. Parents complain that setting `[selectedIndex]` sometimes has no effect.',
        question: 'What fixes the design?',
        correct:
          'Keep one source of truth: `selectedIndex = model(0)` that the tabs set on click, so parents can use `[(selectedIndex)]`',
        wrong: [
          'Copy `selectedIndex()` into `current` in the constructor',
          'Add an `effect` that writes `current` from the input, and another that writes it back',
          'Ask parents to call a `reset()` method through `viewChild`',
        ],
        why: 'Two signals for the same value drift apart. A model is one value both sides can write, and the parent is notified of the child’s changes.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-component-design-responsibilities',
    3,
    'Ask whether the code needs to know where data comes from or where it goes.',
    [
      {
        key: 'presentational',
        question: 'Which belong in a presentational `ProductCard`?',
        options: [
          '`product = input.required<Product>()`',
          '`addToCart = output<Product>()`',
          '`inject(HttpClient)` to load the product’s reviews',
          '`inject(Router)` to navigate to checkout after a click',
          'A `host` class binding for its `featured` style',
        ],
        correct: [
          '`product = input.required<Product>()`',
          '`addToCart = output<Product>()`',
          'A `host` class binding for its `featured` style',
        ],
        why: 'Inputs, outputs and its own styling keep the card reusable. Loading data and deciding navigation are application concerns for the container that handles `addToCart`.',
      },
      {
        key: 'container',
        question:
          'Which belong in the `ProductPage` container that shows a grid of `ProductCard`s?',
        options: [
          'Injecting `CartStore` and calling `add` when a card emits `addToCart`',
          'Loading the products, for example with `httpResource`',
          'Passing each product to a card with `[product]`',
          'The CSS for the card’s price badge',
          'Reading each card’s internal state through `viewChildren`',
        ],
        correct: [
          'Injecting `CartStore` and calling `add` when a card emits `addToCart`',
          'Loading the products, for example with `httpResource`',
          'Passing each product to a card with `[product]`',
        ],
        why: 'The container wires data and actions to the application. The card’s look belongs to the card, and reaching into children’s state breaks the input/output contract.',
      },
    ],
  ),
  ...logsFamily(
    'ng-component-design-event-flow',
    3,
    'Data goes down through inputs and events come up through outputs. Which component owns `qty`?',
    [
      {
        key: 'round-trip',
        component: 'App',
        actions: [{ click: 'button' }],
        code: `import { Component, effect, input, output, signal } from '@angular/core';

@Component({ selector: 'app-qty-card', template: '<button (click)="add.emit()">Add</button>' })
export class QtyCard {
  readonly qty = input(0);
  readonly add = output();
  constructor() {
    effect(() => console.log('card: ' + this.qty()));
  }
}

@Component({ selector: 'app-root', imports: [QtyCard], template: '<app-qty-card [qty]="qty()" (add)="qty.set(qty() + 1)" />' })
export class App {
  readonly qty = signal(0);
}`,
        correct: 'card: 0, card: 1',
        wrong: ['card: 0', 'card: 1', 'card: 0, card: 0'],
        why: 'The card only announces the click. The container updates the value it owns, and the new value flows back down through the input, so the card’s effect runs again with 1.',
      },
      {
        key: 'local-copy',
        component: 'App',
        actions: [{ click: 'button' }],
        code: `import { Component, effect, input, linkedSignal, signal } from '@angular/core';

@Component({ selector: 'app-local-card', template: '<button (click)="local.set(local() + 1)">{{ local() }}</button>' })
export class LocalCard {
  readonly qty = input(0);
  readonly local = linkedSignal(() => this.qty());
}

@Component({ selector: 'app-root', imports: [LocalCard], template: '<app-local-card [qty]="qty()" />' })
export class App {
  readonly qty = signal(0);
  constructor() {
    effect(() => console.log('page: ' + this.qty()));
  }
}`,
        correct: 'page: 0',
        wrong: ['page: 0, page: 1', 'page: 1', 'page: 0, page: 0'],
        why: 'The card changes only its local copy and emits nothing, so the page’s `qty` never changes and its effect does not run again. The button shows 1 while the page still believes 0: two sources of truth.',
      },
    ],
  ),
  ...renderFamily(
    'ng-component-design-stale-copy',
    4,
    'A value copied from an input once does not follow later changes of the input.',
    [
      {
        key: 'copied-on-init',
        code: NAME_TAG(`@Component({ selector: 'app-name-tag', template: '<p>{{ label }}</p>' })
export class NameTag implements OnInit {
  readonly name = input.required<string>();
  label = '';
  ngOnInit(): void {
    this.label = this.name().toUpperCase();
  }
}`),
        actions: [{ click: 'button' }],
        correct: 'ADA Rename',
        wrong: ['GRACE Rename', 'ada Rename', 'Rename'],
        why: '`ngOnInit` runs once, so `label` keeps the first name. The input changed to `grace`, but nothing recomputes the copy: two sources of truth.',
      },
      {
        key: 'computed',
        code: NAME_TAG(`@Component({ selector: 'app-name-tag', template: '<p>{{ label() }}</p>' })
export class NameTag {
  readonly name = input.required<string>();
  readonly label = computed(() => this.name().toUpperCase());
}`),
        actions: [{ click: 'button' }],
        correct: 'GRACE Rename',
        wrong: ['ADA Rename', 'grace Rename', 'Rename'],
        why: 'A `computed` derived from the input recalculates when the input changes, so the tag follows the parent.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-component-design-api-checks',
    4,
    'A narrow input type and type-checked host bindings catch misuse at build time.',
    [
      {
        key: 'invalid-variant',
        code: `${BUTTON}

@Component({ selector: 'app-root', imports: [AppButton], template: '<app-button variant="danger">Delete</app-button>' })
export class App {}`,
        compiles: false,
        why: "A static attribute is the string literal `\"danger\"`, which is not assignable to `'primary' | 'ghost'`. A union of literals documents the allowed values and enforces them in every template.",
      },
      {
        key: 'valid-variant',
        code: `${BUTTON}

@Component({ selector: 'app-root', imports: [AppButton], template: '<app-button variant="ghost">Cancel</app-button>' })
export class App {}`,
        compiles: true,
        why: '`"ghost"` is one of the allowed literals, so the binding type-checks.',
      },
      {
        key: 'host-typo',
        code: `import { Component, input } from '@angular/core';

@Component({
  selector: 'app-row',
  host: { '[class.active]': 'isActive()' },
  template: '<ng-content />',
})
export class Row {
  readonly active = input(false);
}`,
        compiles: false,
        why: 'Host binding expressions are type-checked against the class like template expressions (in current Angular versions), and `Row` has no `isActive`.',
      },
    ],
  ),
  ...renderFamily(
    'ng-component-design-local-draft',
    5,
    'A `linkedSignal` resets when its source changes, and only then.',
    [
      {
        key: 'new-value-resets',
        code: `${DRAFT}

@Component({
  selector: 'app-root',
  imports: [TitleEditor],
  template: \`<app-title-editor [title]="title()" /><button (click)="title.set('Report v2')">Load</button>\`,
})
export class App {
  readonly title = signal('Report');
}`,
        actions: [{ input: 'input', value: 'Draft' }, { click: 'button' }],
        correct: 'Report v2 Load',
        wrong: ['Draft Load', 'Report Load', 'Draft Report v2 Load'],
        why: 'Typing sets the local draft. When the parent passes a different title, the `linkedSignal` recomputes from its source and discards the draft.',
      },
      {
        key: 'same-value-keeps',
        code: `${DRAFT}

@Component({
  selector: 'app-root',
  imports: [TitleEditor],
  template: \`<app-title-editor [title]="title()" /><button (click)="title.set('Report')">Load</button>\`,
})
export class App {
  readonly title = signal('Report');
}`,
        actions: [{ input: 'input', value: 'Draft' }, { click: 'button' }],
        correct: 'Draft Load',
        wrong: ['Report Load', 'Draft Report Load', 'Load'],
        why: 'Setting the parent’s signal to the value it already has is not a change, so the input and the `linkedSignal` source stay the same and the draft survives. To force a reset, the child needs an explicit action (or a new object identity).',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-component-design-api-tradeoffs',
    5,
    'Good component APIs are typed, granular and use Angular’s event mechanism.',
    [
      {
        key: 'callback-input',
        scenario:
          'A reviewer finds `onSave = input<(value: string) => void>()` in a form component; parents pass `[onSave]="save"`, and `save` uses `this.http`.',
        question: 'What is the problem, and the better API?',
        correct:
          '`save` loses its `this` when passed unbound, and the child calls into the parent; use `saved = output<string>()` and `(saved)="save($event)"`',
        wrong: [
          'Function inputs are not allowed; the template does not compile',
          'Nothing is wrong; callback inputs are the recommended way to report events',
          'It works only with `model()`; change the input to `onSave = model<(value: string) => void>()`',
        ],
        why: 'A method passed as a value is unbound, so `this.http` is `undefined` inside it. Outputs keep the parent in charge of handling the event, in its own context, and make the event visible in the template.',
      },
      {
        key: 'config-object',
        scenario:
          'A chart component takes one input `options = input<{ title?: string; color?: string; showLegend?: boolean }>({})`. Parents write `[options]="{ title: t(), showLegend: true }"`.',
        question: 'Why are separate inputs usually the better API?',
        correct:
          'Each input gets its own default, `required` check, transform and change tracking, so a new title does not look like a change to every option',
        wrong: [
          'Object literals are not allowed in templates',
          'Object inputs are never updated after the first render',
          'Separate inputs make the component render faster in every case',
        ],
        why: 'With one object, any change replaces the whole object and every consumer of `options()` recomputes; defaults must be merged by hand. Separate inputs are granular and self-documenting; an object input fits data that really belongs together.',
      },
    ],
  ),
];
