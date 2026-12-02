import type { QuestionSource } from '@pracstack/content-model';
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

/**
 * Templates: interpolation, property and attribute binding, event binding,
 * class and style binding, and two-way binding.
 */

const CORE = "import { Component, signal } from '@angular/core';";
const FORMS =
  "import { Component, signal } from '@angular/core';\nimport { FormsModule } from '@angular/forms';";

// ---------------------------------------------------------------- Interpolation, property and attribute binding

export const interpolationBinding: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-interpolation-binding-basics',
    1,
    'Interpolation turns the value of an expression into text and keeps it up to date.',
    [
      {
        key: 'what',
        question:
          "A component has `title = signal('Orders')` and its template contains `<h1>{{ title() }}</h1>`. What does the interpolation do?",
        correct: 'It shows the current value as text and updates it when the signal changes',
        wrong: [
          'It shows `title()` literally, because the braces only mark a comment',
          'It shows the value once at startup and never updates it',
          'It inserts the value as HTML, so tags in the string become elements',
        ],
        why: 'Interpolation evaluates the expression, converts the result to a string and writes it into a text node. Reading a signal in the template makes Angular refresh that text when the signal changes.',
      },
      {
        key: 'call',
        question:
          'Why does the template write `{{ count() }}` with parentheses when `count` is a signal?',
        correct: 'Calling the signal reads its value and lets Angular track the dependency',
        wrong: [
          'The parentheses tell Angular to escape the value as HTML',
          'Without parentheses Angular reads the value but does not update it',
          'The parentheses are optional; `{{ count }}` shows the same number',
        ],
        why: 'A signal is a getter function. `{{ count }}` would interpolate the function itself, not its value; `count()` returns the value and registers the read.',
      },
    ],
  ),
  ...renderFamily(
    'ng-interpolation-binding-values',
    2,
    'Interpolation converts the value to a string; `null` and `undefined` become an empty string.',
    [
      {
        key: 'null',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: '<p>Hello {{ name() }}!</p>',\n})\nexport class App {\n  name = signal<string | null>(null);\n}`,
        correct: 'Hello !',
        wrong: ['Hello null!', 'Hello undefined!', 'Hello {{ name() }}!'],
        why: 'Angular renders `null` and `undefined` as an empty string instead of the words `null` or `undefined`.',
      },
      {
        key: 'boolean',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: '<p>Admin: {{ isAdmin() }}</p>',\n})\nexport class App {\n  isAdmin = signal(false);\n}`,
        correct: 'Admin: false',
        wrong: ['Admin:', 'Admin: 0', 'Admin: no'],
        why: 'Only `null` and `undefined` become empty text; `false` is converted with `String(false)` and shows as `false`.',
      },
      {
        key: 'array',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: '<p>Tags: {{ tags() }}</p>',\n})\nexport class App {\n  tags = signal(['new', 'sale']);\n}`,
        correct: 'Tags: new,sale',
        wrong: ['Tags: new sale', 'Tags: [object Array]', 'Tags: ["new","sale"]'],
        why: 'An array is converted with `String(...)`, which joins the items with commas and no spaces. Use `@for` or `join` to control the output.',
      },
      {
        key: 'arithmetic',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: '<p>{{ qty() }} x {{ price() }} = {{ qty() * price() }}</p>',\n})\nexport class App {\n  qty = signal(3);\n  price = signal(4);\n}`,
        correct: '3 x 4 = 12',
        wrong: ['3 x 4 = 34', '3 x 4 = qty() * price()', '3 x 4 ='],
        why: 'Template expressions support arithmetic; both signals hold numbers, so `*` multiplies them before the result is converted to text.',
      },
    ],
  ),
  ...renderFamily(
    'ng-interpolation-binding-safe-navigation',
    3,
    '`?.` stops at `null` or `undefined`; `??` replaces only `null` and `undefined`, while `||` replaces every falsy value.',
    [
      {
        key: 'optional-chain',
        code: `${CORE}\n\ninterface User {\n  name: string;\n  address?: { city: string };\n}\n\n@Component({\n  selector: 'app-root',\n  template: '<p>City: {{ user()?.address?.city ?? "unknown" }}</p>',\n})\nexport class App {\n  user = signal<User | null>({ name: 'Ana' });\n}`,
        correct: 'City: unknown',
        wrong: ['City:', 'City: undefined', 'City: Ana'],
        why: 'The user exists but has no address, so `address?.city` is `undefined` and `??` supplies the fallback `unknown`.',
      },
      {
        key: 'null-user',
        code: `${CORE}\n\ninterface User {\n  name: string;\n}\n\n@Component({\n  selector: 'app-root',\n  template: '<p>Signed in as {{ user()?.name }}</p>',\n})\nexport class App {\n  user = signal<User | null>(null);\n}`,
        correct: 'Signed in as',
        wrong: [
          'Signed in as null',
          'Signed in as undefined',
          'Nothing: the template throws a TypeError',
        ],
        why: '`user()?.name` evaluates to `undefined` instead of throwing, and interpolation renders `undefined` as empty text.',
      },
      {
        key: 'or-versus-nullish',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: '<p>{{ stock() || "none" }} / {{ stock() ?? "none" }}</p>',\n})\nexport class App {\n  stock = signal(0);\n}`,
        correct: 'none / 0',
        wrong: ['0 / 0', 'none / none', '0 / none'],
        why: '`0` is falsy, so `||` replaces it; `??` replaces only `null` and `undefined`, so it keeps `0`. Use `??` when 0 or an empty string are valid values.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-interpolation-binding-expression-rules',
    3,
    'Template expressions see only the component’s members (and template variables), and they must not change state.',
    [
      {
        key: 'assignment',
        code: `import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<p>{{ count = 5 }}</p>',\n})\nexport class App {\n  count = 0;\n}`,
        compiles: false,
        why: 'Bindings must not contain assignments: an expression that changes state while it is rendered would make the view unpredictable. Assignments belong in event bindings.',
      },
      {
        key: 'global',
        code: `import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<p>{{ Math.max(a, b) }}</p>',\n})\nexport class App {\n  a = 3;\n  b = 7;\n}`,
        compiles: false,
        why: 'Templates do not see JavaScript globals such as `Math`, `window` or `JSON`; `Math` is looked up on the component and does not exist there. Compute the value in the class (for example with `computed`).',
      },
      {
        key: 'template-literal',
        code: "import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<p>{{ `Hi ${name()}` }}</p>',\n})\nexport class App {\n  name = signal('Ana');\n}",
        compiles: true,
        why: 'Recent Angular versions support untagged template literals in template expressions, so this renders `Hi Ana`.',
      },
      {
        key: 'new-object',
        code: `import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<p>Year {{ new Date().getFullYear() }}</p>',\n})\nexport class App {}`,
        compiles: false,
        why: 'The template expression language has no `new` operator (and does not see the global `Date`). Create the value in the class, for example `year = new Date().getFullYear()`.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-interpolation-binding-property-attribute',
    4,
    'A `[name]` binding targets a DOM property; `[attr.name]` sets an HTML attribute, which also works when no property exists.',
    [
      {
        key: 'colspan',
        code: `import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<table><tr><td [colspan]="span">Total</td></tr></table>',\n})\nexport class App {\n  span = 2;\n}`,
        compiles: false,
        why: 'The DOM property is `colSpan`, not `colspan`, so Angular reports that it cannot bind to `colspan`. Use `[attr.colspan]` or `[colSpan]`.',
      },
      {
        key: 'attr-colspan',
        code: `import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<table><tr><td [attr.colspan]="span">Total</td></tr></table>',\n})\nexport class App {\n  span = 2;\n}`,
        compiles: true,
        why: '`[attr.colspan]` sets the HTML attribute directly, which needs no matching DOM property.',
      },
      {
        key: 'attr-aria',
        code: `import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<button [attr.aria-label]="label()">X</button>',\n})\nexport class App {\n  label = signal('Close dialog');\n}`,
        compiles: true,
        why: '`[attr.aria-label]` sets the ARIA attribute and removes it when the value is `null`. Recent Angular versions also accept `[aria-label]` directly, but `attr.` works for any attribute.',
      },
      {
        key: 'unknown-property',
        code: `import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<img [source]="url()" alt="Logo">',\n})\nexport class App {\n  url = signal('/logo.png');\n}`,
        compiles: false,
        why: '`img` has no `source` property, so the binding is rejected at compile time. The property is `src`.',
      },
    ],
  ),
  ...renderFamily(
    'ng-interpolation-binding-property-render',
    3,
    'Interpolation and `[textContent]` always produce text; only `[innerHTML]` parses HTML, and Angular sanitizes it first.',
    [
      {
        key: 'escaped',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: '<p>{{ note() }}</p>',\n})\nexport class App {\n  note = signal('<b>Hi</b>');\n}`,
        correct: '<b>Hi</b>',
        wrong: ['Hi', '&lt;b&gt;Hi&lt;/b&gt;', 'b Hi /b'],
        why: 'Interpolation writes a text node, so the tags appear as characters instead of becoming a `<b>` element. This is what protects templates from HTML injection.',
      },
      {
        key: 'inner-html',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: '<p [innerHTML]="note()"></p>',\n})\nexport class App {\n  note = signal('<b>Hi</b> there');\n}`,
        correct: 'Hi there',
        wrong: ['<b>Hi</b> there', 'Hithere', 'Nothing: `innerHTML` cannot be bound'],
        why: '`[innerHTML]` parses the string as HTML, so `<b>` becomes an element and only its text is shown.',
      },
      {
        key: 'sanitized',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: '<div [innerHTML]="html()"></div>',\n})\nexport class App {\n  html = signal('<script>alert(1)</script><b>Safe</b>');\n}`,
        correct: 'Safe',
        wrong: [
          'alert(1) Safe',
          '<script>alert(1)</script> Safe',
          'Nothing: Angular throws on unsafe HTML',
        ],
        why: 'Angular sanitizes values bound to `innerHTML`: it removes the `<script>` element with its content and keeps the safe markup (logging a warning in development mode).',
      },
    ],
  ),
  ...blankFamily(
    'ng-interpolation-binding-complete',
    2,
    'Use `[property]` for DOM properties and `[attr.name]` for attributes without a property.',
    [
      {
        key: 'aria',
        prompt:
          'Complete the binding so the button gets an `aria-label` attribute from the `label` signal.',
        template:
          "import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<button [{{blank:target}}]=\"label()\">X</button>',\n})\nexport class App {\n  label = signal('Close');\n}",
        blanks: { target: ['attr.aria-label'] },
        why: '`attr.` followed by the attribute name binds the HTML attribute, which is how ARIA attributes are set.',
      },
      {
        key: 'disabled',
        prompt: 'Complete the binding so the button is disabled while `saving()` is true.',
        template:
          "import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<button [{{blank:prop}}]=\"saving()\">Save</button>',\n})\nexport class App {\n  saving = signal(false);\n}",
        blanks: { prop: ['disabled'] },
        why: '`disabled` is a boolean DOM property; binding it to a boolean adds and removes the disabled state.',
      },
      {
        key: 'src',
        prompt: 'Complete the binding so the image shows the URL held by `avatarUrl`.',
        template:
          "import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<img [src]=\"{{blank:expr}}\" alt=\"Avatar\">',\n})\nexport class App {\n  avatarUrl = signal('/me.png');\n}",
        blanks: { expr: ['avatarUrl()'] },
        why: 'The right-hand side is an expression: the signal must be called to pass its value, not the signal function.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-interpolation-binding-scenarios',
    4,
    'Think about what the bound value really is at run time, and how often the expression runs.',
    [
      {
        key: 'string-false',
        scenario:
          'A teammate writes `<button [disabled]="\'false\'">Pay</button>` to make sure the button is enabled. Users report that the button cannot be clicked.',
        question: 'What is the cause?',
        correct: "The string `'false'` is truthy, so the `disabled` property becomes true",
        wrong: [
          'Property bindings are applied only after the first click',
          'The quotes make Angular treat `disabled` as an attribute, which always disables',
          'Angular ignores bindings on `disabled` and reads the static attribute',
        ],
        why: 'The expression `\'false\'` is a non-empty string, and the DOM converts it to `true` for the boolean property. Bind a real boolean, such as `[disabled]="false"` or a signal.',
      },
      {
        key: 'remove-attribute',
        scenario:
          'A table cell uses `[attr.title]="hint()"`. When there is no hint, the cell should have no `title` attribute at all, not an empty one.',
        question: 'What should `hint()` return in that case?',
        correct: '`null`, which makes Angular remove the attribute',
        wrong: [
          'An empty string, which makes Angular remove the attribute',
          '`false`, which makes Angular remove the attribute',
          'Nothing works: attribute bindings can only add attributes',
        ],
        why: 'Attribute bindings remove the attribute for `null` or `undefined`. An empty string sets `title=""`, and `false` sets `title="false"`.',
      },
      {
        key: 'expensive-call',
        scenario:
          'A dashboard template contains `{{ totalRevenue() }}`, where `totalRevenue()` is a plain method that loops over 50,000 orders. Profiling shows it runs many times during normal use.',
        question: 'What is the best fix?',
        correct: 'Store the orders in a signal and expose the total as a `computed` signal',
        wrong: [
          'Wrap the call in `[innerHTML]` so it is evaluated once',
          'Move the method into the template as a longer expression',
          'Replace the interpolation with `[attr.title]`, which is cached',
        ],
        why: 'A plain method in a template runs every time the component is checked. A `computed` signal caches its result and recalculates only when the orders change.',
      },
      {
        key: 'side-effect',
        scenario:
          'In development, a page shows error NG0100 (“Expression has changed after it was checked”) for `<p>Ticket {{ nextId() }}</p>`, where `nextId()` increments a counter and returns it.',
        question: 'What does the error point to?',
        correct:
          'The expression has a side effect, so a second evaluation returns a different value',
        wrong: [
          'Interpolation cannot call methods; only fields and signals are allowed',
          'The counter must be a `private` field for the template to use it',
          'Production builds will show the same error to users',
        ],
        why: 'In development mode Angular re-checks bindings and compares the values; a template expression that changes state produces a different result each time. Generate the id in the class (in an event handler or constructor) and bind to the stored value.',
      },
    ],
  ),
  ...renderFamily(
    'ng-interpolation-binding-stringify',
    5,
    'Interpolation converts non-string values the way `String(value)` does, so `toString()` decides what appears.',
    [
      {
        key: 'to-string',
        code: `${CORE}\n\nclass Money {\n  constructor(private cents: number) {}\n  toString() {\n    return '$' + (this.cents / 100).toFixed(2);\n  }\n}\n\n@Component({\n  selector: 'app-root',\n  template: '<p>Total: {{ total() }}</p>',\n})\nexport class App {\n  total = signal(new Money(1250));\n}`,
        correct: 'Total: $12.50',
        wrong: ['Total: [object Object]', 'Total: 1250', 'Total: {"cents":1250}'],
        why: 'Converting an object to a string calls its `toString()`, so the class decides the text. A pipe or a `computed` string is usually clearer than relying on `toString()`.',
      },
      {
        key: 'plain-object',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: '<p>User: {{ user() }}</p>',\n})\nexport class App {\n  user = signal({ id: 7, name: 'Ana' });\n}`,
        correct: 'User: [object Object]',
        wrong: ['User: {"id":7,"name":"Ana"}', 'User: Ana', 'User:'],
        why: 'A plain object has the default `toString()`, which returns `[object Object]`. Interpolate a property such as `user().name`, or use the `json` pipe while debugging.',
      },
      {
        key: 'nested-array',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: '<p>{{ grid() }} ({{ grid().length }})</p>',\n})\nexport class App {\n  grid = signal([[1, 2], [3], []]);\n}`,
        correct: '1,2,3, (3)',
        wrong: ['1,2,3 (3)', '[[1,2],[3],[]] (3)', '1,2,3, (4)'],
        why: 'Array `toString()` joins items with commas, converting inner arrays the same way; the empty inner array becomes an empty string, which leaves a trailing comma. The outer array still has 3 items.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- Event binding and template references

export const eventBinding: readonly QuestionSource[] = [
  ...choiceFamilyFor('ng-event-binding-basics', 1, 'Parentheses listen; square brackets set.', [
    {
      key: 'syntax',
      question:
        'Which template code calls the component’s `save()` method when the button is clicked?',
      correct: '`<button (click)="save()">Save</button>`',
      wrong: [
        '`<button [click]="save()">Save</button>`',
        '`<button onclick="save()">Save</button>`',
        '`<button {{click}}="save()">Save</button>`',
      ],
      why: '`(event)="statement"` registers a listener that runs the statement in the component’s context. A plain `onclick` attribute would look for a global `save` function instead.',
    },
    {
      key: 'event-object',
      question: 'In `<input (input)="onInput($event)">`, what is `$event`?',
      correct: 'The DOM `Event` object that the browser dispatched',
      wrong: [
        'The current text of the input, as a string',
        'A reference to the `<input>` element',
        'The component instance that owns the template',
      ],
      why: 'For a DOM event, `$event` is the event object itself. The text is at `($event.target as HTMLInputElement).value`, which is why many templates pass the element through a template reference instead.',
    },
  ]),
  ...renderFamily(
    'ng-event-binding-clicks',
    2,
    'Each click runs the statement once; the view then shows the new signal values.',
    [
      {
        key: 'counter',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: '<button (click)="count.update(c => c + 1)">+</button><p>{{ count() }}</p>',\n})\nexport class App {\n  count = signal(0);\n}`,
        actions: [{ click: 'button', times: 3 }],
        correct: '+ 3',
        wrong: ['+ 0', '+ 1', '+ 6'],
        why: 'Each click runs `update` once, so three clicks take the count from 0 to 3.',
      },
      {
        key: 'argument',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: \`\n    <button class="small" (click)="add(1)">+1</button>\n    <button class="big" (click)="add(10)">+10</button>\n    <p>{{ total() }}</p>\n  \`,\n})\nexport class App {\n  total = signal(0);\n  add(n: number) {\n    this.total.update((t) => t + n);\n  }\n}`,
        actions: [{ click: '.big' }, { click: '.small', times: 2 }],
        correct: '+1 +10 12',
        wrong: ['+1 +10 11', '+1 +10 21', '+1 +10 3'],
        why: 'The handler receives the literal argument from each binding: 10 once and 1 twice makes 12.',
      },
      {
        key: 'two-statements',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: '<button (click)="clicks.set(clicks() + 1); last.set(\\'reset\\')">Go</button><p>{{ clicks() }} {{ last() }}</p>',\n})\nexport class App {\n  clicks = signal(0);\n  last = signal('none');\n}`,
        actions: [{ click: 'button', times: 2 }],
        correct: 'Go 2 reset',
        wrong: ['Go 1 reset', 'Go 2 none', 'Go 0 none'],
        why: 'An event binding may contain several statements separated by `;`; both run on every click.',
      },
    ],
  ),
  ...renderFamily(
    'ng-event-binding-input',
    3,
    'Read the typed text from the element: `$event.target` (cast) or a template reference variable.',
    [
      {
        key: 'event-target',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: '<input (input)="onInput($event)"><p>{{ name().toUpperCase() }}</p>',\n})\nexport class App {\n  name = signal('');\n  onInput(event: Event) {\n    this.name.set((event.target as HTMLInputElement).value);\n  }\n}`,
        actions: [{ input: 'input', value: 'ana' }],
        correct: 'ANA',
        wrong: ['ana', '[object InputEvent]', ''],
        why: 'The handler reads the value from the event target, stores it in the signal, and the template shows it in upper case. The input’s own value is not part of the rendered text.',
      },
      {
        key: 'template-ref',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: '<input #box (input)="size.set(box.value.length)"><p>{{ size() }} characters</p>',\n})\nexport class App {\n  size = signal(0);\n}`,
        actions: [{ input: 'input', value: 'hello' }],
        correct: '5 characters',
        wrong: ['0 characters', 'hello characters', '1 characters'],
        why: '`#box` refers to the `<input>` element, so `box.value` is the typed text, and its length is 5.',
      },
      {
        key: 'button-reads-ref',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: \`\n    <input #city value="Oslo">\n    <button (click)="saved.set(city.value)">Save</button>\n    <p>Saved: {{ saved() }}</p>\n  \`,\n})\nexport class App {\n  saved = signal('-');\n}`,
        actions: [{ input: 'input', value: 'Rome' }, { click: 'button' }],
        correct: 'Save Saved: Rome',
        wrong: ['Save Saved: Oslo', 'Save Saved: -', 'Save Saved: Oslo Rome'],
        why: 'The template reference gives the button handler the live element, so it reads the current value `Rome` at click time.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-event-binding-event-types',
    4,
    'Strict templates give `$event` a type from the element and the event name; compare it with the handler’s parameter type.',
    [
      {
        key: 'input-target',
        code: `import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<input (input)="name.set($event.target.value)">',\n})\nexport class App {\n  name = signal('');\n}`,
        compiles: true,
        why: 'For this listener on an `<input>`, Angular 22’s template type checker types `$event.target` as the `HTMLInputElement`, so `.value` is a `string`. In a plain TypeScript handler that takes `Event`, you would still need a cast.',
      },
      {
        key: 'div-target',
        code: `import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<div (click)="picked.set($event.target.value)"><button>A</button></div>',\n})\nexport class App {\n  picked = signal('');\n}`,
        compiles: false,
        why: 'A click on the `<div>` can come from any child, so `$event.target` stays `EventTarget | null`, which has no `value`. Read the data from a template reference or pass an explicit argument instead.',
      },
      {
        key: 'wrong-event-type',
        code: `import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<button (click)="onKey($event)">Go</button>',\n})\nexport class App {\n  onKey(event: KeyboardEvent) {\n    console.log(event.key);\n  }\n}`,
        compiles: false,
        why: 'A `click` delivers a mouse (pointer) event, not a `KeyboardEvent`, so passing `$event` to `onKey` is a type error.',
      },
      {
        key: 'key-filter',
        code: `import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<input (keyup.enter)="submit($event)">',\n})\nexport class App {\n  submit(event: KeyboardEvent) {\n    console.log(event.key);\n  }\n}`,
        compiles: false,
        why: 'The type checker does not know the DOM type of a key-filtered event such as `keyup.enter`, so `$event` is typed as plain `Event`, which is not assignable to `KeyboardEvent`. Accept `Event` in the handler, or call it without `$event`.',
      },
    ],
  ),
  ...blankFamily(
    'ng-event-binding-key-filters',
    2,
    'Angular lets you name the key, and modifiers, right in the event name.',
    [
      {
        key: 'enter',
        prompt: 'Complete the binding so `add()` runs only when the user releases the Enter key.',
        template:
          "import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<input ({{blank:event}})=\"add()\">',\n})\nexport class App {\n  add() {}\n}",
        blanks: { event: ['keyup.enter'] },
        why: '`keyup.enter` is a `keyup` listener that Angular calls only for the Enter key, so no `if (event.key === ...)` is needed.',
      },
      {
        key: 'escape',
        prompt: 'Complete the binding so `cancel()` runs when the user presses Escape.',
        template:
          "import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<input (keydown.{{blank:key}})=\"cancel()\">',\n})\nexport class App {\n  cancel() {}\n}",
        blanks: { key: ['escape'] },
        why: 'The key name follows the event name: `keydown.escape` fires only for the Escape key.',
      },
      {
        key: 'modifier',
        prompt: 'Complete the binding so `send()` runs for Shift + Enter, but not for Enter alone.',
        template:
          "import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<textarea (keydown.{{blank:combo}})=\"send()\"></textarea>',\n})\nexport class App {\n  send() {}\n}",
        blanks: { combo: ['shift.enter'] },
        why: 'Modifiers are written before the key, separated by dots: `keydown.shift.enter` matches only when Shift is held.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-event-binding-statements',
    3,
    'Event bindings run statements, so they may assign; `$event` exists only inside event bindings.',
    [
      {
        key: 'assign-field',
        code: `import { Component } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<button (click)="open = !open">Toggle</button>',\n})\nexport class App {\n  open = false;\n}`,
        compiles: true,
        why: 'Unlike property bindings, event bindings may assign to component fields. (With signals you would write `open.set(!open())`.)',
      },
      {
        key: 'assign-signal',
        code: `import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<button (click)="open = true">Open</button>',\n})\nexport class App {\n  open = signal(false);\n}`,
        compiles: false,
        why: '`open` is a `WritableSignal<boolean>`; assigning `true` to it is a type error. Use `open.set(true)`.',
      },
      {
        key: 'event-in-property',
        code: `import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<input [title]="$event">',\n})\nexport class App {\n  tip = signal('');\n}`,
        compiles: false,
        why: '`$event` is defined only in event bindings. In a property binding Angular looks for a component member named `$event`, which does not exist.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-event-binding-scenarios',
    4,
    'Think about the browser’s default behavior and how events travel through the DOM.',
    [
      {
        key: 'form-reload',
        scenario:
          'A search form is `<form (submit)="search()"><input #q><button>Go</button></form>`. Clicking Go runs `search()`, but the page then reloads and the results vanish.',
        question: 'What is the most direct fix in this template?',
        correct:
          'Call `$event.preventDefault()` in the submit handler (or use a forms directive that does it)',
        wrong: [
          'Change `(submit)` to `[submit]`, so Angular handles the event',
          'Move `(submit)` to the `<input>` element',
          'Add `#q` to the button so the form knows the input',
        ],
        why: 'A native form submit navigates by default. `preventDefault()` stops it; with `FormsModule` or `ReactiveFormsModule`, the `ngSubmit` event takes care of that for you.',
      },
      {
        key: 'row-click',
        scenario:
          'Each table row has `(click)="openDetails(order)"`, and each row contains a Delete button with `(click)="remove(order)"`. Clicking Delete removes the order but also opens its details.',
        question: 'Why, and what fixes it?',
        correct:
          'The click bubbles from the button to the row; call `$event.stopPropagation()` in the button handler',
        wrong: [
          'Angular runs every listener in the template; give the button a template reference variable',
          'The row listener is registered twice; move it to the `<tbody>` element',
          'Event bindings are global; rename one of the handlers',
        ],
        why: 'DOM events bubble up through ancestor elements, so the row’s listener also sees the click. Stopping propagation in the button’s handler keeps it from reaching the row.',
      },
      {
        key: 'ref-scope',
        scenario:
          'A template has `@if (editing()) { <input #title> }` and, after the `@if` block, `<button (click)="save(title.value)">Save</button>`. The compiler rejects the button.',
        question: 'Why?',
        correct: 'A template reference is visible only inside the block that declares it',
        wrong: [
          'Template references must be declared after the elements that use them',
          'Template references cannot be passed to methods',
          'Only components, not DOM elements, can have template references',
        ],
        why: '`@if` creates its own template scope; `#title` exists only inside it. Move the button into the block, or keep the value in a signal.',
      },
    ],
  ),
  ...renderFamily(
    'ng-event-binding-bubbling',
    4,
    'A click on an inner element also reaches the listeners on its ancestors unless propagation is stopped.',
    [
      {
        key: 'bubbles',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: \`\n    <div (click)="outer.update(n => n + 1)">\n      <button (click)="inner.update(n => n + 1)">Hit</button>\n    </div>\n    <p>{{ inner() }}/{{ outer() }}</p>\n  \`,\n})\nexport class App {\n  inner = signal(0);\n  outer = signal(0);\n}`,
        actions: [{ click: 'button', times: 2 }],
        correct: 'Hit 2/2',
        wrong: ['Hit 2/0', 'Hit 0/2', 'Hit 1/1'],
        why: 'The click event bubbles from the button to the `<div>`, so both handlers run on every click.',
      },
      {
        key: 'stopped',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: \`\n    <div (click)="outer.update(n => n + 1)">\n      <button (click)="inner.update(n => n + 1); $event.stopPropagation()">Hit</button>\n    </div>\n    <p>{{ inner() }}/{{ outer() }}</p>\n  \`,\n})\nexport class App {\n  inner = signal(0);\n  outer = signal(0);\n}`,
        actions: [{ click: 'button', times: 2 }],
        correct: 'Hit 2/0',
        wrong: ['Hit 2/2', 'Hit 0/0', 'Hit 1/0'],
        why: '`$event.stopPropagation()` stops the event at the button, so the `<div>` listener never runs.',
      },
    ],
  ),
  ...renderFamily(
    'ng-event-binding-template-ref-updates',
    4,
    'A template reference gives access to the element, but reading it does not make the view refresh.',
    [
      {
        key: 'no-listener',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: '<input #box><p>You typed: {{ box.value }}</p>',\n})\nexport class App {}`,
        actions: [{ input: 'input', value: 'hi' }],
        correct: 'You typed:',
        wrong: ['You typed: hi', 'You typed: undefined', 'You typed: [object HTMLInputElement]'],
        why: 'Nothing tells Angular that the view needs a refresh: there is no listener and no signal change, so the text from the first render stays. Store the value in a signal from an `(input)` listener instead.',
      },
      {
        key: 'with-signal',
        code: `${CORE}\n\n@Component({\n  selector: 'app-root',\n  template: '<input #box (input)="text.set(box.value)"><p>You typed: {{ text() }}</p>',\n})\nexport class App {\n  text = signal('');\n}`,
        actions: [{ input: 'input', value: 'hi' }],
        correct: 'You typed: hi',
        wrong: ['You typed:', 'You typed: h', 'You typed: hi hi'],
        why: 'The listener writes the value into a signal; the signal change schedules a refresh, so the paragraph shows `hi`.',
      },
    ],
  ),
  ...renderFamily(
    'ng-event-binding-output-event',
    5,
    'On a component’s output, `$event` is the emitted value, not a DOM event.',
    [
      {
        key: 'number',
        code: `import { Component, output, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-stars',\n  template: '<button (click)="rated.emit(4)">Rate</button>',\n})\nexport class Stars {\n  rated = output<number>();\n}\n\n@Component({\n  selector: 'app-root',\n  imports: [Stars],\n  template: '<app-stars (rated)="score.set($event * 2)" /><p>{{ score() }}</p>',\n})\nexport class App {\n  score = signal(0);\n}`,
        actions: [{ click: 'button' }],
        correct: 'Rate 8',
        wrong: ['Rate 4', 'Rate 0', 'Rate [object PointerEvent]'],
        why: 'For a component output, `$event` is the value passed to `emit`, here 4, so the parent stores 8.',
      },
      {
        key: 'object',
        code: `import { Component, output, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-picker',\n  template: '<button (click)="picked.emit({ id: 7, name: \\'Tea\\' })">Pick</button>',\n})\nexport class Picker {\n  picked = output<{ id: number; name: string }>();\n}\n\n@Component({\n  selector: 'app-root',\n  imports: [Picker],\n  template: '<app-picker (picked)="choice.set($event.name)" /><p>{{ choice() }}</p>',\n})\nexport class App {\n  choice = signal('none');\n}`,
        actions: [{ click: 'button' }],
        correct: 'Pick Tea',
        wrong: ['Pick none', 'Pick 7', 'Pick [object Object]'],
        why: '`$event` is typed as the output’s payload, so `$event.name` is the string `Tea`.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-event-binding-valid-handlers',
    2,
    'Event bindings run statements in the component’s context.',
    [
      {
        key: 'which',
        question:
          'The component has `count = signal(0)` and a method `log(message: string)`. Which event bindings are valid?',
        options: [
          '`(click)="count.set(0)"`',
          '`(click)="log(\'clicked\'); count.set(1)"`',
          '`(click)="count() = 1"`',
          '`(keyup.enter)="log(\'enter\')"`',
          '`[click]="log(\'clicked\')"`',
        ],
        correct: [
          '`(click)="count.set(0)"`',
          '`(click)="log(\'clicked\'); count.set(1)"`',
          '`(keyup.enter)="log(\'enter\')"`',
        ],
        why: 'Statements may call methods and be chained with `;`, and key filters are part of the event name. You cannot assign to a call like `count()`, and `[click]` is a property binding, not a listener.',
      },
      {
        key: 'refs',
        question:
          'A template contains `<input #email type="email">`. Which statements about `#email` are true?',
        options: [
          'It refers to the `<input>` DOM element',
          'It can be used anywhere in the same template scope',
          'Reading `email.value` in an interpolation updates on every keystroke by itself',
          'It becomes a property of the component class',
        ],
        correct: [
          'It refers to the `<input>` DOM element',
          'It can be used anywhere in the same template scope',
        ],
        why: 'A template reference variable is a template-only name for the element (or a component or directive instance). It is not a class property, and reading it does not trigger change detection.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- Class and style binding

/** A component that logs the element's classes when the button is clicked. */
const probe = (name: string, attrs: string, fields: string, read: string) =>
  `${CORE}\n\n@Component({\n  selector: 'app-${name}',\n  template: \`<p #p ${attrs}>Item</p><button (click)="show(p)">Show</button>\`,\n})\nexport class App {\n${fields ? `${fields}\n` : ''}  show(el: HTMLElement) {\n    console.log(${read});\n  }\n}`;

const classProbe = (name: string, attrs: string, fields: string) =>
  probe(name, attrs, fields, 'el.className');

/** The same, logging the element's style attribute. */
const styleProbe = (name: string, attrs: string, fields: string) =>
  probe(name, attrs, fields, "el.getAttribute('style')");

const SHOW = [{ click: 'button' }] as const;

export const classStyleBinding: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-class-style-binding-basics',
    1,
    'One class or one style property per binding: `[class.name]` and `[style.property]`.',
    [
      {
        key: 'single-class',
        question: 'What does `<li [class.done]="task.completed">` do?',
        correct: 'Adds the `done` class while `task.completed` is truthy and removes it otherwise',
        wrong: [
          'Replaces all classes of the `<li>` with the value of `task.completed`',
          'Sets an attribute named `class.done` on the `<li>`',
          'Adds the `done` class once, at the first render only',
        ],
        why: 'A `[class.name]` binding toggles exactly one class and leaves the element’s other classes alone.',
      },
      {
        key: 'unit',
        question:
          'The component has `width = signal(240)`. Which binding gives the element a width of 240 pixels?',
        correct: '`[style.width.px]="width()"`',
        wrong: ['`[style.width]="width()"`', '`[width.px]="width()"`', '`[class.width]="width()"`'],
        why: 'The unit suffix tells Angular to append `px` to the number. Without it, `240` alone is not a valid CSS width and is ignored.',
      },
    ],
  ),
  ...logsFamily(
    'ng-class-style-binding-single-class',
    2,
    '`[class.name]` adds or removes one class; static classes in `class="..."` stay.',
    [
      {
        key: 'with-static',
        code: classProbe(
          'card',
          'class="card" [class.selected]="selected()"',
          '  selected = signal(true);',
        ),
        component: 'App',
        actions: SHOW,
        correct: 'card selected',
        wrong: ['selected', 'card', 'card selected=true'],
        why: 'The static `card` class is kept and `[class.selected]` adds `selected` because the value is `true`.',
      },
      {
        key: 'falsy',
        code: classProbe('row', 'class="row" [class.empty]="count()"', '  count = signal(0);'),
        component: 'App',
        actions: SHOW,
        correct: 'row',
        wrong: ['row empty', 'row empty-0', 'empty'],
        why: 'The class binding uses truthiness: `0` is falsy, so `empty` is not added.',
      },
      {
        key: 'dashes',
        code: classProbe(
          'status',
          '[class.is-active]="active()" [class.is-locked]="locked()"',
          '  active = signal(true);\n  locked = signal(false);',
        ),
        component: 'App',
        actions: SHOW,
        correct: 'is-active',
        wrong: ['is-active is-locked', 'isActive', 'active'],
        why: 'Class names with dashes work directly in `[class.is-active]`; only the truthy binding adds its class.',
      },
    ],
  ),
  ...logsFamily(
    'ng-class-style-binding-class-map',
    3,
    '`[class]` accepts a string, an array or an object of class names to booleans, and it is merged with static classes.',
    [
      {
        key: 'object',
        code: classProbe(
          'action',
          'class="btn" [class]="{ primary: primary(), wide: wide() }"',
          '  primary = signal(true);\n  wide = signal(false);',
        ),
        component: 'App',
        actions: SHOW,
        correct: 'btn primary',
        wrong: ['primary', 'btn primary wide', 'btn [object Object]'],
        why: 'With an object, each key whose value is truthy becomes a class. The static `btn` class is kept.',
      },
      {
        key: 'array',
        code: classProbe('tag', '[class]="[\'card\', size()]"', "  size = signal('large');"),
        component: 'App',
        actions: SHOW,
        correct: 'card large',
        wrong: ['card,large', 'card size()', 'large'],
        why: 'An array lists class names; the second item is the current value of `size()`, not the text `size()`.',
      },
      {
        key: 'string',
        code: classProbe('note', 'class="note" [class]="kind()"', "  kind = signal('alert bold');"),
        component: 'App',
        actions: SHOW,
        correct: 'note alert bold',
        wrong: ['alert bold', 'note', 'note alert-bold'],
        why: 'A string is split on spaces into class names, and the static class stays in addition to them.',
      },
    ],
  ),
  ...logsFamily(
    'ng-class-style-binding-styles',
    3,
    '`[style.prop.unit]` appends the unit; `[style]` takes an object; `null` removes a style.',
    [
      {
        key: 'unit',
        code: styleProbe('bar', '[style.width.px]="width()"', '  width = signal(120);'),
        component: 'App',
        actions: SHOW,
        correct: 'width: 120px;',
        wrong: ['width: 120;', 'width.px: 120;', 'width: 120 px;'],
        why: 'The `.px` suffix makes Angular write `120px`, a valid CSS length.',
      },
      {
        key: 'object',
        code: styleProbe(
          'label',
          "[style]=\"{ color: 'red', 'font-weight': weight() }\"",
          "  weight = signal('bold');",
        ),
        component: 'App',
        actions: SHOW,
        correct: 'color: red; font-weight: bold;',
        wrong: ['color: red;', 'font-weight: bold;', 'color: red; font-weight: weight();'],
        why: 'An object binding sets one CSS property per key; dashed names need quotes as object keys.',
      },
      {
        key: 'null-removes',
        code: styleProbe(
          'spacer',
          'style="margin: 0px;" [style.color]="color()"',
          '  color = signal<string | null>(null);',
        ),
        component: 'App',
        actions: SHOW,
        correct: 'margin: 0px;',
        wrong: ['margin: 0px; color: null;', 'color: null;', 'margin: 0px; color: ;'],
        why: 'A `null` style value means “no value”: Angular does not set `color`, and the static style remains.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-class-style-binding-ngclass',
    3,
    'Built-in directives such as `NgClass` must be imported before the template can use them; `[class]` needs no import.',
    [
      {
        key: 'missing-import',
        code: `import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<p [ngClass]="{ error: invalid() }">Name</p>',\n})\nexport class App {\n  invalid = signal(true);\n}`,
        compiles: false,
        why: 'Without `NgClass` in `imports`, `ngClass` is not a known property of `<p>`. Either import `NgClass` or, preferably, use the built-in `[class]` binding.',
      },
      {
        key: 'imported',
        code: `import { NgClass } from '@angular/common';\nimport { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  imports: [NgClass],\n  template: '<p [ngClass]="{ error: invalid() }">Name</p>',\n})\nexport class App {\n  invalid = signal(true);\n}`,
        compiles: true,
        why: 'With `NgClass` imported the directive works. New code can use `[class]="{ error: invalid() }"` instead, which needs no import.',
      },
      {
        key: 'builtin-class',
        code: `import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<p [class]="{ error: invalid() }" [style.font-size.rem]="1.5">Name</p>',\n})\nexport class App {\n  invalid = signal(true);\n}`,
        compiles: true,
        why: '`[class]` and `[style.x]` are built into the template syntax, so no directive import is needed.',
      },
    ],
  ),
  ...blankFamily(
    'ng-class-style-binding-complete',
    2,
    'The binding target starts with `class` or `style`; a unit can follow the style property.',
    [
      {
        key: 'class',
        prompt:
          'Complete the binding so the input gets the `invalid` class while `hasError()` is true.',
        template:
          "import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<input [{{blank:target}}]=\"hasError()\">',\n})\nexport class App {\n  hasError = signal(false);\n}",
        blanks: { target: ['class.invalid'] },
        why: '`class.invalid` toggles the single class `invalid` from a boolean.',
      },
      {
        key: 'unit',
        prompt: 'Complete the binding so the bar is `progress()` percent wide.',
        template:
          "import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<div class=\"bar\" [style.width.{{blank:unit}}]=\"progress()\"></div>',\n})\nexport class App {\n  progress = signal(40);\n}",
        blanks: { unit: ['%'] },
        why: 'Any CSS unit can follow the property: `[style.width.%]` writes `40%`.',
      },
      {
        key: 'map',
        prompt: 'Complete the binding so the card gets the classes whose values are true.',
        template:
          "import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<div [{{blank:target}}]=\"{ open: open(), muted: muted() }\">Card</div>',\n})\nexport class App {\n  open = signal(true);\n  muted = signal(false);\n}",
        blanks: { target: ['class'] },
        why: '`[class]` with an object adds the keys whose values are truthy and removes the others.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-class-style-binding-scenarios',
    4,
    'Prefer the built-in bindings and keep the design in CSS; bind only what changes.',
    [
      {
        key: 'theme-color',
        scenario:
          'A component lets each tenant pick a brand color at run time. The color is used by a dozen rules in the component’s stylesheet (borders, hover states, focus rings).',
        question: 'What is the cleanest way to apply it?',
        correct:
          'Bind a CSS custom property, such as `[style.--brand]="brand()"`, and use `var(--brand)` in the stylesheet',
        wrong: [
          'Add a `[style.x]` binding for every rule on every element that uses the color',
          'Generate a new class name for each color and bind it with `[class]`',
          'Write the color into the stylesheet with interpolation, such as `color: {{ brand() }}`',
        ],
        why: 'Angular can bind CSS custom properties. Setting the variable once on the host element lets every rule in the stylesheet use it, and stylesheets themselves cannot contain template expressions.',
      },
      {
        key: 'ngclass-migration',
        scenario:
          'During a migration you find `[ngClass]="{ active: isActive, disabled: isDisabled }"` in many templates, with `NgClass` imported in each component.',
        question: 'What is the recommended modern replacement?',
        correct: '`[class]="{ active: isActive, disabled: isDisabled }"`, which needs no import',
        wrong: [
          "`class=\"{{ isActive ? 'active' : '' }}\"`, which needs no import",
          '`[attr.class]="{ active: isActive, disabled: isDisabled }"`',
          '`[style]="{ active: isActive, disabled: isDisabled }"`',
        ],
        why: 'The built-in `[class]` binding accepts the same object shape as `ngClass`. `NgClass` is still supported, but the Angular team recommends the native bindings for new code.',
      },
      {
        key: 'signal-not-called',
        scenario:
          'A component has `isActive = signal(false)` and the template `<li [class.active]="isActive">Home</li>`. The item always looks active.',
        question: 'Why?',
        correct: 'The binding passes the signal function, which is truthy, instead of calling it',
        wrong: [
          'Class bindings are evaluated once, before the signal is created',
          '`[class.active]` ignores `false` and only reacts to `null`',
          'Signals cannot be used in class bindings; a plain field is required',
        ],
        why: 'Without the parentheses the binding receives the signal itself, and any function is truthy. Write `[class.active]="isActive()"`.',
      },
    ],
  ),
  ...logsFamily(
    'ng-class-style-binding-uncalled-signal',
    4,
    'What value does the binding receive when the signal is not called?',
    [
      {
        key: 'class',
        code: classProbe('nav-item', '[class.active]="isActive"', '  isActive = signal(false);'),
        component: 'App',
        actions: SHOW,
        correct: 'active',
        wrong: ['', 'false', 'isActive'],
        why: 'The binding receives the signal function, which is truthy, so `active` is added even though the value is `false`. Call the signal: `isActive()`.',
      },
      {
        key: 'toggle',
        code: `${CORE}\n\n@Component({\n  selector: 'app-menu',\n  template: '<p #p [class.open]="open()">Menu</p><button (click)="open.set(!open()); show(p)">Toggle</button>',\n})\nexport class App {\n  open = signal(false);\n  show(el: HTMLElement) {\n    console.log(el.className || 'none');\n  }\n}`,
        component: 'App',
        actions: [{ click: 'button', times: 2 }],
        correct: 'none, open',
        wrong: ['open, none', 'open, open', 'none, none'],
        why: 'The handler logs before Angular refreshes the view: at the first click the class is not applied yet, and at the second it still shows the state from the first click.',
      },
    ],
  ),
  ...logsFamily(
    'ng-class-style-binding-precedence',
    5,
    'When several bindings touch the same class or style, the more specific template binding wins.',
    [
      {
        key: 'class',
        code: classProbe('chip', '[class]="\'a b\'" [class.a]="false"', ''),
        component: 'App',
        actions: SHOW,
        correct: 'b',
        wrong: ['a b', 'a', 'b a'],
        why: 'A `[class.a]` binding has higher priority than the `[class]` binding for the same class, so `a` is removed.',
      },
      {
        key: 'style',
        code: styleProbe('swatch', '[style]="{ color: \'red\' }" [style.color]="\'blue\'"', ''),
        component: 'App',
        actions: SHOW,
        correct: 'color: blue;',
        wrong: ['color: red;', 'color: red; color: blue;', 'color: blue; color: red;'],
        why: 'A single-property binding like `[style.color]` takes precedence over the same property in a `[style]` object.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- Two-way binding

export const twoWayBinding: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-two-way-binding-basics',
    1,
    'Square brackets around parentheses: a property binding and an event binding in one.',
    [
      {
        key: 'syntax',
        question: 'What does `[(ngModel)]="name"` on an `<input>` do?',
        correct: 'It shows `name` in the input and writes the typed text back to `name`',
        wrong: [
          'It shows `name` in the input but never changes it',
          'It writes the typed text to `name` but does not show its initial value',
          'It renders the text `ngModel` next to the input',
        ],
        why: 'Two-way binding combines a property binding (value into the input) and an event binding (new value back into the component).',
      },
      {
        key: 'module',
        question:
          'A standalone component uses `[(ngModel)]` in its template. What must its `imports` contain?',
        correct: '`FormsModule`',
        wrong: [
          '`ReactiveFormsModule`',
          '`CommonModule`',
          'Nothing: `ngModel` is built into the template syntax',
        ],
        why: '`ngModel` is a directive from `@angular/forms`; `FormsModule` provides it (along with the other template-driven forms directives).',
      },
    ],
  ),
  ...renderFamily(
    'ng-two-way-binding-ngmodel',
    2,
    'The input shows the component value, and typing writes back to it.',
    [
      {
        key: 'typing',
        code: `${FORMS}\n\n@Component({\n  selector: 'app-root',\n  imports: [FormsModule],\n  template: '<input [(ngModel)]="name"><p>Hello, {{ name() }}</p>',\n})\nexport class App {\n  name = signal('Ana');\n}`,
        actions: [{ input: 'input', value: 'Bo' }],
        correct: 'Hello, Bo',
        wrong: ['Hello, Ana', 'Hello, AnaBo', 'Hello,'],
        why: '`[(ngModel)]` writes the new input value back into the signal, and the paragraph shows it.',
      },
      {
        key: 'checkbox',
        code: `${FORMS}\n\n@Component({\n  selector: 'app-root',\n  imports: [FormsModule],\n  template: '<input type="checkbox" [(ngModel)]="agree"><p>{{ agree() ? "Thanks" : "Please agree" }}</p>',\n})\nexport class App {\n  agree = signal(false);\n}`,
        actions: [{ click: 'input' }],
        correct: 'Thanks',
        wrong: ['Please agree', 'true', 'Thanks Please agree'],
        why: 'For a checkbox, `ngModel` binds the `checked` state; one click makes `agree` true.',
      },
      {
        key: 'plain-field',
        code: `import { Component } from '@angular/core';\nimport { FormsModule } from '@angular/forms';\n\n@Component({\n  selector: 'app-root',\n  imports: [FormsModule],\n  template: '<input [(ngModel)]="city"><p>{{ city.length }} letters</p>',\n})\nexport class App {\n  city = 'Rome';\n}`,
        actions: [{ input: 'input', value: 'Lisbon' }],
        correct: '6 letters',
        wrong: ['4 letters', '10 letters', '0 letters'],
        why: 'Two-way binding also works with a plain field: the event half assigns `city = $event`, and the event marks the view for refresh.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-two-way-binding-targets',
    2,
    'The `ngModel` directive must be imported, and the bound expression must be something you can write to.',
    [
      {
        key: 'no-forms-module',
        code: `import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-root',\n  template: '<input [(ngModel)]="name">',\n})\nexport class App {\n  name = signal('');\n}`,
        compiles: false,
        why: 'Without `FormsModule` in `imports`, `ngModel` is not a known property of `<input>`.',
      },
      {
        key: 'signal',
        code: `import { Component, signal } from '@angular/core';\nimport { FormsModule } from '@angular/forms';\n\n@Component({\n  selector: 'app-root',\n  imports: [FormsModule],\n  template: '<input [(ngModel)]="name">',\n})\nexport class App {\n  name = signal('');\n}`,
        compiles: true,
        why: 'Two-way binding accepts a `WritableSignal` directly: Angular reads it for the property and calls `set` for the event.',
      },
      {
        key: 'called-signal',
        code: `import { Component, signal } from '@angular/core';\nimport { FormsModule } from '@angular/forms';\n\n@Component({\n  selector: 'app-root',\n  imports: [FormsModule],\n  template: '<input [(ngModel)]="name()">',\n})\nexport class App {\n  name = signal('');\n}`,
        compiles: false,
        why: '`name()` is a value, not a target: the event half would have to assign to a function call. Pass the signal itself: `[(ngModel)]="name"`.',
      },
    ],
  ),
  ...blankFamily(
    'ng-two-way-binding-expansion',
    3,
    '`[(x)]="v"` is short for `[x]="v"` plus `(xChange)="v = $event"`.',
    [
      {
        key: 'ngmodel-event',
        prompt: 'Complete the long form of `[(ngModel)]="title"`.',
        template:
          "import { Component } from '@angular/core';\nimport { FormsModule } from '@angular/forms';\n\n@Component({\n  selector: 'app-root',\n  imports: [FormsModule],\n  template: '<input [ngModel]=\"title\" ({{blank:event}})=\"title = $event\">',\n})\nexport class App {\n  title = '';\n}",
        blanks: { event: ['ngModelChange'] },
        why: 'The event half of `[(ngModel)]` listens to `ngModelChange`, whose `$event` is the new value.',
      },
      {
        key: 'ngmodel-statement',
        prompt: 'Complete the long form of `[(ngModel)]="title"` for a signal.',
        template:
          "import { Component, signal } from '@angular/core';\nimport { FormsModule } from '@angular/forms';\n\n@Component({\n  selector: 'app-root',\n  imports: [FormsModule],\n  template: '<input [ngModel]=\"title()\" (ngModelChange)=\"{{blank:statement}}\">',\n})\nexport class App {\n  title = signal('');\n}",
        blanks: { statement: ['title.set($event)'] },
        why: 'With a signal, the property half reads `title()` and the event half writes the emitted value with `set`.',
      },
      {
        key: 'custom',
        prompt:
          'The `app-size` component has an input `size` and an output `sizeChange`. Complete the binding so it is two-way.',
        template:
          "import { Component, input, output, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-size',\n  template: '<button (click)=\"sizeChange.emit(size() + 1)\">{{ size() }}</button>',\n})\nexport class Size {\n  size = input(0);\n  sizeChange = output<number>();\n}\n\n@Component({\n  selector: 'app-root',\n  imports: [Size],\n  template: '<app-size {{blank:binding}}=\"fontSize\" />',\n})\nexport class App {\n  fontSize = signal(14);\n}",
        blanks: { binding: ['[(size)]'] },
        why: 'Any input `x` paired with an output `xChange` supports `[(x)]`; `model()` declares both in one line.',
      },
    ],
  ),
  ...renderFamily(
    'ng-two-way-binding-model',
    3,
    '`model()` creates an input and a matching `Change` output; only `[( )]` sends changes back to the parent.',
    [
      {
        key: 'two-way',
        code: `import { Component, model, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-stepper',\n  template: '<button (click)="value.update(v => v + 1)">+</button>',\n})\nexport class Stepper {\n  value = model(0);\n}\n\n@Component({\n  selector: 'app-root',\n  imports: [Stepper],\n  template: '<app-stepper [(value)]="qty" /><p>Qty {{ qty() }}</p>',\n})\nexport class App {\n  qty = signal(5);\n}`,
        actions: [{ click: 'button', times: 2 }],
        correct: '+ Qty 7',
        wrong: ['+ Qty 5', '+ Qty 2', '+ Qty 52'],
        why: 'The child starts from the parent’s 5; each `update` on the model signal also emits `valueChange`, which the two-way binding writes back to `qty`.',
      },
      {
        key: 'one-way',
        code: `import { Component, model, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-stepper',\n  template: '<button (click)="value.update(v => v + 1)">{{ value() }}</button>',\n})\nexport class Stepper {\n  value = model(0);\n}\n\n@Component({\n  selector: 'app-root',\n  imports: [Stepper],\n  template: '<app-stepper [value]="qty()" /><p>Qty {{ qty() }}</p>',\n})\nexport class App {\n  qty = signal(5);\n}`,
        actions: [{ click: 'button', times: 2 }],
        correct: '7 Qty 5',
        wrong: ['7 Qty 7', '5 Qty 5', '2 Qty 5'],
        why: 'With only `[value]`, the child changes its own model value (5 to 7), but nothing listens to `valueChange`, so the parent keeps 5.',
      },
      {
        key: 'parent-reset',
        code: `import { Component, model, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-toggle',\n  template: '<button class="toggle" (click)="on.set(!on())">{{ on() ? "ON" : "OFF" }}</button>',\n})\nexport class Toggle {\n  on = model(false);\n}\n\n@Component({\n  selector: 'app-root',\n  imports: [Toggle],\n  template: '<app-toggle [(on)]="lights" /><button class="reset" (click)="lights.set(false)">Reset</button>',\n})\nexport class App {\n  lights = signal(false);\n}`,
        actions: [{ click: '.toggle' }, { click: '.reset' }],
        correct: 'OFF Reset',
        wrong: ['ON Reset', 'OFF', 'ON OFF Reset'],
        why: 'The toggle turns `lights` on through the two-way binding; the parent’s reset sets `lights` to false, and the property half passes that back down to the child.',
      },
    ],
  ),
  ...renderFamily(
    'ng-two-way-binding-split',
    4,
    'Splitting `[(ngModel)]` lets you transform the value on its way back, or forget to write it back.',
    [
      {
        key: 'transform',
        code: `${FORMS}\n\n@Component({\n  selector: 'app-root',\n  imports: [FormsModule],\n  template: '<input [ngModel]="code()" (ngModelChange)="code.set($event.toUpperCase())"><p>{{ code() }}</p>',\n})\nexport class App {\n  code = signal('');\n}`,
        actions: [{ input: 'input', value: 'ab12' }],
        correct: 'AB12',
        wrong: ['ab12', 'ab12 AB12', ''],
        why: 'The event half receives the typed `ab12` and stores the upper-case version, which the paragraph shows.',
      },
      {
        key: 'one-way-only',
        code: `${FORMS}\n\n@Component({\n  selector: 'app-root',\n  imports: [FormsModule],\n  template: '<input [ngModel]="email()"><p>Email: {{ email() }}</p>',\n})\nexport class App {\n  email = signal('a@b.io');\n}`,
        actions: [{ input: 'input', value: 'x@y.io' }],
        correct: 'Email: a@b.io',
        wrong: ['Email: x@y.io', 'Email:', 'Email: a@b.iox@y.io'],
        why: '`[ngModel]` alone is one-way: the input shows the value, but nothing writes the typed text back to `email`.',
      },
      {
        key: 'event-only',
        code: `${FORMS}\n\n@Component({\n  selector: 'app-root',\n  imports: [FormsModule],\n  template: '<input ngModel (ngModelChange)="count.set($event.length)"><p>{{ count() }}</p>',\n})\nexport class App {\n  count = signal(0);\n}`,
        actions: [{ input: 'input', value: 'four' }],
        correct: '4',
        wrong: ['0', 'four', '1'],
        why: '`ngModelChange` fires with the new value on each input event, so the handler stores its length.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-two-way-binding-writable',
    4,
    'The expression in `[( )]` must be writable and its type must match the bound input.',
    [
      {
        key: 'expression',
        code: `import { Component, signal } from '@angular/core';\nimport { FormsModule } from '@angular/forms';\n\n@Component({\n  selector: 'app-root',\n  imports: [FormsModule],\n  template: '<input [(ngModel)]="first() + \\' Silva\\'">',\n})\nexport class App {\n  first = signal('Ana');\n}`,
        compiles: false,
        why: "A two-way binding needs a target it can write to: a field, a property path or a writable signal. A computed expression like `first() + ' Silva'` has nowhere to store the typed value, so Angular rejects it.",
      },
      {
        key: 'property-path',
        code: `import { Component } from '@angular/core';\nimport { FormsModule } from '@angular/forms';\n\n@Component({\n  selector: 'app-root',\n  imports: [FormsModule],\n  template: '<input [(ngModel)]="user.name">',\n})\nexport class App {\n  user = { name: 'Ana' };\n}`,
        compiles: true,
        why: 'A property path is assignable, so the event half can write `user.name = $event`.',
      },
      {
        key: 'model-type',
        code: `import { Component, model, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-rating',\n  template: '<span>{{ stars() }}</span>',\n})\nexport class Rating {\n  stars = model(0);\n}\n\n@Component({\n  selector: 'app-root',\n  imports: [Rating],\n  template: '<app-rating [(stars)]="label" />',\n})\nexport class App {\n  label = signal('five');\n}`,
        compiles: false,
        why: '`stars` is a `model<number>`, but `label` holds a string, so neither direction of the binding type-checks.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-two-way-binding-design',
    3,
    'Two-way binding is a convenience for a value that both sides may change.',
    [
      {
        key: 'model-vs-input',
        scenario:
          'You are writing a reusable `app-date-picker`. The parent should pass in a date, and the picker should update the parent’s date when the user picks a new one.',
        question: 'Which declaration fits best?',
        correct: '`date = model<Date | null>(null)` in the picker, used as `[(date)]="dueDate"`',
        wrong: [
          '`date = input<Date | null>(null)` and write to it with `date.set(...)` in the picker',
          'Inject the parent component into the picker and assign its field directly',
          '`date = signal<Date | null>(null)` in the picker, used as `[date]="dueDate()"`',
        ],
        why: '`model()` declares an input plus a `dateChange` output, and the picker can `set` it. Inputs are read-only inside the child, and injecting the parent couples the components.',
      },
      {
        key: 'when-not',
        scenario:
          'A filter panel should send the chosen filters to the parent only when the user presses Apply, not on every keystroke.',
        question: 'What should the panel expose?',
        correct: 'An `output()` such as `applied` that emits the filters when Apply is clicked',
        wrong: [
          'A `model()` for each filter, bound with `[( )]` in the parent',
          '`[(ngModel)]` on the panel element in the parent template',
          'A public field that the parent reads every second',
        ],
        why: 'Two-way binding propagates every change immediately. When the parent should hear only about a deliberate action, a plain output is the clearer contract.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-two-way-binding-runtime-errors',
    5,
    '`ngModel` needs a value accessor for the element, and a `name` when it is inside a `<form>`.',
    [
      {
        key: 'form-without-name',
        code: `${FORMS}\n\n@Component({\n  selector: 'app-root',\n  imports: [FormsModule],\n  template: '<form><input [(ngModel)]="email"></form>',\n})\nexport class App {\n  email = signal('');\n}`,
        component: 'App',
        error: 'name',
        correct:
          'It fails: inside a `<form>`, `ngModel` needs a `name` attribute (or `standalone: true` in `ngModelOptions`)',
        wrong: [
          'It renders normally, and the input is two-way bound',
          'It renders the input, but typing never updates `email`',
          'It fails because `<form>` requires `ReactiveFormsModule`',
        ],
        why: 'Inside a form, `ngModel` registers itself with the parent `NgForm` under its `name`. Without one, Angular throws an error explaining that the name attribute must be set.',
      },
      {
        key: 'no-value-accessor',
        code: `${FORMS}\n\n@Component({\n  selector: 'app-root',\n  imports: [FormsModule],\n  template: '<div [(ngModel)]="notes"></div>',\n})\nexport class App {\n  notes = signal('');\n}`,
        component: 'App',
        error: 'value accessor',
        correct: 'It fails: there is no value accessor that connects `ngModel` to a `<div>`',
        wrong: [
          'It renders the value as the text of the `<div>`',
          'It renders normally but the binding is ignored',
          'It fails to compile because `ngModel` only exists on `<input>`',
        ],
        why: '`ngModel` writes through a `ControlValueAccessor`. Angular provides them for inputs, selects and textareas; a `<div>` has none, so creating the control fails at run time. A custom component can implement one.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-two-way-binding-facts',
    3,
    'Write out what `[(x)]="v"` expands to before deciding.',
    [
      {
        key: 'expansion',
        question: 'Which statements about `<app-volume [(level)]="volume" />` are true?',
        options: [
          'It is equivalent to `[level]="volume"` plus `(levelChange)="volume = $event"` (or `volume.set($event)` for a signal)',
          '`app-volume` needs an input `level` and an output `levelChange`, for example from `level = model(0)`',
          '`volume` may be a `WritableSignal` or a plain field',
          'It works with any output name, as long as there is an input named `level`',
          '`volume` may be a `computed` signal',
        ],
        correct: [
          'It is equivalent to `[level]="volume"` plus `(levelChange)="volume = $event"` (or `volume.set($event)` for a signal)',
          '`app-volume` needs an input `level` and an output `levelChange`, for example from `level = model(0)`',
          '`volume` may be a `WritableSignal` or a plain field',
        ],
        why: 'The banana-in-a-box syntax relies on the `xChange` naming convention, and the target must be writable: a field, a property path or a writable signal.',
      },
      {
        key: 'model-child',
        question:
          'A child component declares `stars = model(0)` and a parent uses `<app-rating [(stars)]="rating" />`. Which statements are true?',
        options: [
          'Calling `this.stars.set(4)` inside the child also updates `rating` in the parent',
          '`model()` declares both an input `stars` and an output `starsChange`',
          'A one-way binding such as `<app-rating [stars]="3" />` is also allowed',
          '`rating` must be a signal: a plain field cannot be bound with `[(stars)]`',
          'The parent sees the new value only after it calls `stars()` itself',
        ],
        correct: [
          'Calling `this.stars.set(4)` inside the child also updates `rating` in the parent',
          '`model()` declares both an input `stars` and an output `starsChange`',
          'A one-way binding such as `<app-rating [stars]="3" />` is also allowed',
        ],
        why: 'A model input is an input plus a matching `starsChange` output: writing to it emits the change, and the two-way binding writes it back into `rating`, which may be a plain field or a writable signal. It still works as an ordinary input for one-way bindings.',
      },
    ],
  ),
];
