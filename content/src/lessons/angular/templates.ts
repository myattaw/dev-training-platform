import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, ts } from '../helpers';

const VERSIONS = 'Angular 20 and later (standalone, signals and built-in control flow)';

// ---------------------------------------------------------------- Standalone components

const standaloneComponents: LessonSource = {
  skillId: 'ng-standalone-components',
  version: 1,
  versions: VERSIONS,
  summary:
    'A component is a class plus metadata that says where it appears (the selector), what it shows (the template and styles) and what its template may use (the imports).',
  objectives: [
    'Read and write the metadata of a standalone component: `selector`, `template` or `templateUrl`, `styles` and `imports`.',
    'Choose between element, attribute and combined selectors, and predict which elements become component hosts.',
    'List every component, directive and pipe a template uses in `imports`, and recognize the error when one is missing.',
    'Explain how emulated style encapsulation scopes CSS, and style the host element with `:host`.',
    'Project the content written inside a host element with `<ng-content />`.',
  ],
  introduction: [
    {
      kind: 'paragraph',
      text: 'Every piece of an Angular user interface is a component: a TypeScript class decorated with `@Component`. The decorator’s metadata tells the compiler three things. The `selector` says which elements in other templates become this component. The `template` (or `templateUrl`) and `styles` say what it renders and how it looks. The `imports` say which other components, directives and pipes its template is allowed to use.',
    },
    {
      kind: 'code',
      caption: 'A complete standalone component and a parent that uses it.',
      code: ts(`import { Component } from '@angular/core';

@Component({
  selector: 'app-weather-tile',
  template: \`
    <h3>{{ city }}</h3>
    <p>{{ celsius }} °C</p>
  \`,
  styles: \`
    :host { display: block; padding: 0.75rem; border: 1px solid #cbd5e1; }
    h3 { margin: 0; }
  \`,
})
export class WeatherTile {
  protected city = 'Oslo';
  protected celsius = 4;
}

@Component({
  selector: 'app-root',
  imports: [WeatherTile],
  template: '<app-weather-tile /><app-weather-tile />',
})
export class App {}`),
    },
    {
      kind: 'paragraph',
      text: 'Each element that matches a selector gets its own instance of the class, so the parent above shows two independent tiles. Components are standalone by default since Angular 19: there is no NgModule to declare them in, and `standalone: true` is redundant (older code still has it, and `ng update` removes it).',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Built-in template syntax such as `@if`, `@for`, `[class.x]` or `(click)` needs no import. Only classes you reference by selector or by pipe name do.',
    },
  ],
  concepts: [
    {
      term: 'Selector',
      text: 'A CSS selector matched against the elements of other templates. An element name (`app-weather-tile`) is the usual choice; an attribute selector (`[appCard]`) or a combination (`button[appCard]`) turns an existing native element into the host. A comma separates alternatives that each match.',
    },
    {
      term: 'Template and styles',
      text: 'Use an inline `template` for small components or a `templateUrl` pointing to an HTML file for larger ones, never both. Likewise `styles` holds inline CSS (a string or an array of strings) while `styleUrl` or `styleUrls` point to files.',
    },
    {
      term: '`imports`',
      text: 'The list of components, directives and pipes this one template may use. Each component has its own list: importing something in the root component does not make it available anywhere else. Services are not imported here; they come from providers and `inject()`.',
    },
    {
      term: 'Style encapsulation',
      text: 'With the default `ViewEncapsulation.Emulated`, Angular rewrites the component’s CSS selectors with a generated attribute that only elements of its own template carry, so the rules neither leak out nor reach into child components. `None` makes the rules global; `ShadowDom` uses the browser’s shadow DOM.',
      code: ts(`import { Component, ViewEncapsulation } from '@angular/core';

@Component({
  selector: 'app-print-theme',
  template: '',
  // These rules apply to the whole page, like a global stylesheet.
  styles: '@media print { nav { display: none; } }',
  encapsulation: ViewEncapsulation.None,
})
export class PrintTheme {}`),
    },
    {
      term: '`:host`',
      text: 'Inside a component’s styles, `:host` targets the component’s own host element. Custom elements are `display: inline` by default, so a component that draws a box usually starts with `:host { display: block; }`.',
    },
    {
      term: 'Content projection',
      text: 'A component renders its own template inside the host element, replacing whatever the parent wrote between the tags. Put `<ng-content />` in the template to mark where that original content should appear.',
    },
  ],
  syntax: [
    {
      title: 'Component metadata at a glance',
      code: fragment(
        'typescript',
        `@Component({
  selector: 'app-name',            // or '[appName]', or 'button[appName]'
  imports: [OtherComponent, DatePipe],
  template: '...',                 // or templateUrl: './name.html'
  styles: '...',                   // or styleUrl: './name.css'
})
export class Name {}`,
      ),
    },
  ],
  examples: [
    {
      title: 'A panel that wraps the parent’s content',
      goal: 'Build a reusable panel with a heading, and let each parent decide what goes inside it.',
      code: ts(`import { Component } from '@angular/core';

@Component({
  selector: 'app-panel',
  template: \`
    <header>Notice</header>
    <ng-content />
  \`,
  styles: \`
    :host { display: block; border-left: 4px solid #2563eb; padding: 0.5rem 1rem; }
    header { font-weight: 600; }
  \`,
})
export class Panel {}

@Component({
  selector: 'app-root',
  imports: [Panel],
  template: \`
    <app-panel>
      <p>The library closes early on Friday.</p>
    </app-panel>
  \`,
})
export class App {}`),
      steps: [
        '`App` lists `Panel` in `imports`, so the compiler matches `<app-panel>` to the component.',
        'The panel’s template renders inside the `<app-panel>` element: first the header, then whatever the parent wrote, at the `<ng-content />` position.',
        'Without `<ng-content />` the paragraph would silently disappear, because the component’s template replaces the host’s content.',
        'The `header` rule is scoped: a `<header>` elsewhere on the page is not affected, and the parent’s paragraph is not styled by the panel either.',
      ],
    },
    {
      title: 'An attribute selector on a native element',
      goal: 'Add an icon to real `<button>` elements while keeping their native behavior (focus, keyboard, form submission).',
      code: ts(`import { Component } from '@angular/core';

@Component({
  selector: 'button[appAddButton]',
  template: '<span aria-hidden="true">+ </span><ng-content />',
})
export class AddButton {}

@Component({
  selector: 'app-root',
  imports: [AddButton],
  template: \`
    <button appAddButton type="button">Add song</button>
    <a appAddButton href="/songs/new">Add song</a>
  \`,
})
export class App {}`),
      steps: [
        'The selector `button[appAddButton]` matches only `<button>` elements that carry the attribute.',
        'The button becomes the component’s host, so it renders `+ Add song` and is still a real, accessible button.',
        'The `<a>` also has the attribute but is not a button, so no component is created there: it is just an unknown attribute and the link keeps its text.',
      ],
    },
    {
      title: 'Sharing a group of imports',
      goal: 'Reuse the same set of building blocks in several components without repeating each name.',
      code: ts(`import { Component } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';

@Component({ selector: 'app-price-tag', template: '<span>tag</span>' })
export class PriceTag {}

export const SHOP_UI = [PriceTag, CurrencyPipe, DatePipe];

@Component({
  selector: 'app-cart',
  imports: [SHOP_UI],
  template: '<app-price-tag /> {{ total | currency }} {{ updated | date }}',
})
export class Cart {
  protected total = 18.5;
  protected updated = new Date(2026, 0, 15);
}`),
      steps: [
        '`imports` accepts nested arrays, and the compiler flattens them, as long as it can resolve them statically.',
        'Each component still chooses what it imports: `SHOP_UI` is just a constant, not a global registration.',
        'Pipes are imported by class (`CurrencyPipe`) and used in the template by name (`currency`).',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Using a component without importing it',
      text: 'A template only knows what its own `imports` list. Forgetting the entry makes the compiler report an unknown element (or, for a pipe, that no pipe with that name exists). Importing it in some other component does not help.',
      wrong: fragment(
        'typescript',
        `@Component({
  selector: 'app-root',
  template: '<app-weather-tile />', // error: not a known element
})`,
      ),
      right: fragment(
        'typescript',
        `@Component({
  selector: 'app-root',
  imports: [WeatherTile],
  template: '<app-weather-tile />',
})`,
      ),
    },
    {
      title: 'A selector that does not match the tag',
      text: 'The compiler matches by selector, not by class name. If the selector is `app-order-list`, writing `<app-orderlist>` matches nothing and is reported as unknown, even though the class is imported. Copy the selector exactly.',
    },
    {
      title: 'Silencing errors with `CUSTOM_ELEMENTS_SCHEMA`',
      text: 'The schema tells the compiler to accept any unknown element with a dash. It exists for Web Components from other libraries; adding it to fix an "unknown element" error hides real typos and missing imports instead of fixing them.',
    },
    {
      title: 'Expecting parent styles to reach a child component',
      text: 'Emulated encapsulation scopes each component’s rules to its own template. A rule in the parent does not style elements inside a child component. Style the child in its own `styles`, expose a CSS custom property, or put truly global rules in the global stylesheet.',
    },
    {
      title: 'Giving both `template` and `templateUrl`',
      text: 'A component has exactly one template source, and the compiler rejects metadata with both. The same is true for `styles` next to `styleUrl` pointing at the same rules: pick inline or file.',
    },
  ],
  api: [
    {
      name: '@Component',
      signature: '@Component({ selector, template | templateUrl, styles | styleUrl, imports })',
      summary: 'Declares a class as a component and describes how it is matched and rendered.',
    },
    {
      name: 'ViewEncapsulation',
      signature: 'Emulated | None | ShadowDom',
      summary: 'How the component’s styles are scoped; `Emulated` is the default.',
    },
    {
      name: '<ng-content />',
      signature: '<ng-content /> or <ng-content select="header" />',
      summary: 'Marks where the host element’s original content is projected.',
    },
    {
      name: 'standalone: false',
      summary:
        'Only for legacy components declared in an NgModule; a standalone component imports the module that exports them.',
    },
  ],
  patterns: [
    {
      title: 'Prefix your selectors',
      text: 'Custom element names must contain a dash, and a project prefix (`app-`, or a team prefix such as `acme-`) keeps them distinct from native tags and from library components. The CLI applies the prefix from `angular.json` when it generates a component.',
    },
    {
      title: 'One file set per component',
      text: 'Larger components usually live in `name.ts`, `name.html` and `name.css` with `templateUrl` and `styleUrl`; small presentational pieces keep an inline template. Either way, the class stays the single unit you import.',
    },
  ],
  docs: [
    doc('Angular: Anatomy of a component', 'https://angular.dev/guide/components'),
    doc('Angular: Component selectors', 'https://angular.dev/guide/components/selectors'),
    doc('Angular: Styling components', 'https://angular.dev/guide/components/styling'),
    doc('Angular: Content projection', 'https://angular.dev/guide/components/content-projection'),
  ],
};

// ---------------------------------------------------------------- Interpolation, property and attribute binding

const interpolationBinding: LessonSource = {
  skillId: 'ng-interpolation-binding',
  version: 1,
  versions: VERSIONS,
  summary:
    'Interpolation and property bindings push component state into the page and keep it up to date; knowing what an expression may contain and what the browser receives avoids most template bugs.',
  objectives: [
    'Show values as text with `{{ }}` and predict how numbers, booleans, `null`, arrays and objects appear.',
    'Use `?.` and `??` to handle missing data, and know when `||` gives the wrong answer.',
    'Bind DOM properties with `[property]` and HTML attributes with `[attr.name]`, and choose between them.',
    'Recognize what template expressions may not contain: assignments, `new`, and JavaScript globals.',
    'Move expensive or changing calculations out of the template into `computed` signals.',
  ],
  introduction: [
    {
      kind: 'paragraph',
      text: 'A template expression is a small piece of JavaScript-like code that Angular evaluates against the component instance. Between double braces, the result becomes text; in square brackets, the result is written to a property of the element. Whenever a signal read by the expression changes, Angular evaluates it again and updates only that part of the page.',
    },
    {
      kind: 'code',
      caption: 'Text, a DOM property and an attribute, all driven by signals.',
      code: ts(`import { Component, computed, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <h2>{{ playlist() }} ({{ tracks() }} tracks)</h2>
    <p>{{ minutes() }} min</p>
    <button [disabled]="tracks() === 0" [attr.aria-label]="'Play ' + playlist()">Play</button>
  \`,
})
export class App {
  protected playlist = signal('Road trip');
  protected tracks = signal(12);
  protected seconds = signal(2730);
  protected minutes = computed(() => Math.round(this.seconds() / 60));
}`),
    },
    {
      kind: 'paragraph',
      text: 'Signals are read by calling them: `playlist()` returns the value and lets Angular track the dependency. Writing `{{ playlist }}` would interpolate the signal function itself, which is never what you want.',
    },
    {
      kind: 'list',
      items: [
        'Allowed: member reads, method calls, arithmetic, comparisons, ternaries, `!`, `?.`, `??`, array and object literals, template literals, and pipes.',
        'Not allowed in bindings: assignments (`=`, `+=`, `++`), `new`, and globals such as `Math`, `Date`, `JSON` or `window`. Names are looked up on the component (and template variables), not on the global scope.',
      ],
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'An expression should not change state while it is evaluated. In development mode Angular checks bindings a second time and throws `ExpressionChangedAfterItHasBeenChecked` (NG0100) if a value differs, for example when a template calls a method that returns a new random id every time.',
    },
  ],
  concepts: [
    {
      term: 'How values become text',
      text: 'Interpolation converts the result to a string. `null` and `undefined` become empty text; everything else goes through the same conversion as `String(value)`: `false` shows as `false`, an array is joined with commas, and a plain object shows `[object Object]` unless its class defines `toString()`.',
      code: ts(
        `class Temperature {
  constructor(private readonly celsius: number) {}
  toString(): string {
    return this.celsius + ' °C';
  }
}

console.log(String(new Temperature(21)));
console.log(String(['red', 'green']));
console.log(String({ id: 7 }));`,
        `21 °C
red,green
[object Object]`,
      ),
    },
    {
      term: 'Text, never HTML',
      text: 'Interpolation writes a text node, so a string containing `<em>` shows the characters, not an emphasized word. This is what protects templates from HTML injection. Binding `[innerHTML]` does parse HTML, and Angular sanitizes the value first, removing scripts and other unsafe content.',
    },
    {
      term: 'Property binding',
      text: '`[name]="expr"` sets the DOM property `name` of the element (or an input of a component or directive). Property names follow the DOM, not HTML: the property is `colSpan` while the attribute is `colspan`, and `<img>` has `src`, not `source`. Binding an unknown property is a compile error.',
    },
    {
      term: 'Attribute binding',
      text: '`[attr.name]="expr"` sets an HTML attribute with `setAttribute`. Use it when there is no matching property: ARIA attributes, `colspan`, `data-*`, SVG attributes. A `null` or `undefined` value removes the attribute; any other value, including `false`, is written as text.',
    },
    {
      term: 'Missing data',
      text: '`a?.b` stops and returns `undefined` when `a` is `null` or `undefined`, instead of throwing. `x ?? fallback` replaces only `null` and `undefined`, while `x || fallback` replaces every falsy value, including `0` and the empty string.',
    },
  ],
  syntax: [
    {
      title: 'The three one-way bindings',
      code: fragment(
        'html',
        `<p>{{ expression }}</p>                  <!-- text -->
<input [value]="expression" />            <!-- DOM property or input -->
<td [attr.colspan]="expression"></td>     <!-- HTML attribute -->`,
      ),
    },
  ],
  examples: [
    {
      title: 'A profile line that tolerates missing data',
      goal: 'Show a contact’s company and loyalty points even when parts of the data are missing.',
      code: ts(`import { Component, signal } from '@angular/core';

interface Contact {
  name: string;
  company?: { name: string };
  points: number | null;
}

@Component({
  selector: 'app-root',
  template: \`
    <p>{{ contact()?.name }} works at {{ contact()?.company?.name ?? 'an unknown company' }}</p>
    <p>Points: {{ contact()?.points ?? 'not enrolled' }}</p>
    <p>{{ \\\`Card for \\\${contact()?.name}\\\` }}</p>
  \`,
})
export class App {
  protected contact = signal<Contact | null>({ name: 'Priya', points: 0 });
}`),
      steps: [
        '`contact()?.company?.name` stops at the missing `company` and yields `undefined` instead of throwing.',
        '`??` then supplies the fallback, so the first line reads `Priya works at an unknown company`.',
        'Points are `0`, which `??` keeps: the line shows `Points: 0`. With `||` the valid zero would have been replaced by `not enrolled`.',
        'Untagged template literals work in template expressions too: the last line reads `Card for Priya`.',
      ],
    },
    {
      title: 'Properties versus attributes',
      goal: 'Make a table cell span columns and give an icon button an accessible name.',
      code: ts(`import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <table>
      <tr><td [attr.colspan]="columns()">Summary</td></tr>
      <tr><td [colSpan]="columns()">Also works: the DOM property</td></tr>
    </table>
    <button [attr.aria-label]="label()" [disabled]="busy()">x</button>
    <img [src]="avatar()" [alt]="label()" />
  \`,
})
export class App {
  protected columns = signal(3);
  protected label = signal<string | null>('Close dialog');
  protected busy = signal(false);
  protected avatar = signal('/assets/avatar.png');
}`),
      steps: [
        '`[attr.colspan]` writes the HTML attribute; `[colSpan]` writes the camel-case DOM property. `[colspan]` would fail to compile, because no property has that name.',
        '`[attr.aria-label]` sets the ARIA attribute. If `label()` becomes `null`, Angular removes the attribute entirely.',
        "`[disabled]` is a boolean property, so bind a real boolean. The string `'false'` is non-empty and would disable the button.",
        '`[src]` and `[alt]` are ordinary DOM properties of the image.',
      ],
    },
    {
      title: 'Calculations belong in the class',
      goal: 'Show a rounded total and the current year without breaking the template rules.',
      code: ts(`import { Component, computed, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: '<p>{{ total() }} in total, {{ year }}</p>',
})
export class App {
  protected prices = signal([4.25, 10.5, 3.1]);
  protected total = computed(() => Math.round(this.prices().reduce((sum, p) => sum + p, 0)));
  protected year = new Date().getFullYear();
}`),
      steps: [
        'The template cannot call `Math.round` or `new Date()`: neither `Math` nor `Date` is a member of the component, and `new` is not part of the expression language.',
        'The class computes both values with ordinary TypeScript, where every global is available.',
        '`computed` caches the total and recalculates only when `prices` changes; a plain method called from the template would run on every check.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Forgetting to call the signal',
      text: '`{{ count }}` or `[value]="count"` passes the signal function, not its value. Interpolation then shows the function’s source, and a boolean binding treats the function as truthy. Always call the signal in the template: `count()`.',
    },
    {
      title: 'Binding a string where a boolean is expected',
      text: 'Square brackets take an expression. `[hidden]="\'false\'"` passes a non-empty string, which the DOM treats as `true`. Write `[hidden]="false"` or bind a boolean signal.',
    },
    {
      title: 'Binding an attribute name as a property',
      text: 'Property bindings use DOM property names. When the compiler says it "can\'t bind to" something on a native element, either use the property’s real name (`colSpan`, `readOnly`) or switch to an attribute binding with `attr.`.',
      wrong: fragment('html', '<td [colspan]="span()"></td>'),
      right: fragment('html', '<td [attr.colspan]="span()"></td>'),
    },
    {
      title: 'Using `||` for defaults when 0 or an empty string is valid',
      text: '`||` replaces every falsy value. For counts, prices and optional text where `0` or `""` are real values, use `??`, which only replaces `null` and `undefined`.',
    },
    {
      title: 'Expecting interpolation to render markup',
      text: 'Interpolated strings are always text. If you really need rich content, bind `[innerHTML]` and accept that Angular sanitizes it, or better, model the content as data and render elements in the template.',
    },
  ],
  api: [
    {
      name: '{{ }}',
      signature: '{{ expression }}',
      summary: 'Interpolation: the result as text; `null` and `undefined` show as empty text.',
    },
    {
      name: '[property]',
      signature: '[property]="expression"',
      summary: 'Sets a DOM property, or an input of a component or directive.',
    },
    {
      name: '[attr.name]',
      signature: '[attr.name]="expression"',
      summary: 'Sets or removes (for `null` and `undefined`) an HTML attribute.',
    },
    {
      name: '[innerHTML]',
      signature: '[innerHTML]="htmlString"',
      summary: 'Parses the string as HTML after Angular’s sanitizer removes unsafe content.',
    },
  ],
  patterns: [
    {
      title: 'Derived display values as `computed`',
      text: 'Totals, labels, formatted names and filtered lists usually belong in `computed` signals. The template stays a simple list of reads, and each value is recalculated only when its inputs change.',
    },
    {
      title: 'Accessible names from data',
      text: "Icon-only buttons and links get `[attr.aria-label]` from the same data the visible UI uses, for example `'Remove ' + item().name`, so screen reader users hear which item an action applies to.",
    },
  ],
  docs: [
    doc(
      'Angular: Binding dynamic text, properties and attributes',
      'https://angular.dev/guide/templates/binding',
    ),
    doc('Angular: Expression syntax', 'https://angular.dev/guide/templates/expression-syntax'),
    doc('Angular: Security (sanitization)', 'https://angular.dev/best-practices/security'),
  ],
};

// ---------------------------------------------------------------- Event binding and template references

const eventBinding: LessonSource = {
  skillId: 'ng-event-binding',
  version: 1,
  versions: VERSIONS,
  summary:
    'Event bindings run component code when something happens in the page, and template reference variables give that code direct access to elements, components and directives.',
  objectives: [
    'Listen to DOM events and component outputs with `(event)="statement"`.',
    'Use `$event`, and know its type for DOM events, key-filtered events and outputs.',
    'Filter keyboard events by key and modifiers, such as `keydown.escape` or `keydown.shift.enter`.',
    'Read elements through `#ref` template reference variables, and know their scope and limits.',
    'Handle bubbling and default browser behavior with `stopPropagation` and `preventDefault`.',
  ],
  introduction: [
    {
      kind: 'paragraph',
      text: 'Parentheses listen, square brackets set. `(click)="select(book)"` registers a listener on the element; when the event fires, Angular runs the statement in the component’s context. Unlike a binding expression, an event statement may change state: it can assign, call methods, and chain several statements with `;`.',
    },
    {
      kind: 'code',
      caption: 'A counter with three listeners.',
      code: ts(`import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <p>Cups of tea today: {{ cups() }}</p>
    <button (click)="cups.update((n) => n + 1)">Add</button>
    <button (click)="cups.set(0); resets = resets + 1">Reset</button>
    <button (dblclick)="cups.update((n) => n + 2)">Double-click for two</button>
  \`,
})
export class App {
  protected cups = signal(0);
  protected resets = 0;
}`),
    },
    {
      kind: 'paragraph',
      text: 'Inside an event binding, `$event` holds what the event delivered. For a DOM event it is the event object (a `MouseEvent`, `InputEvent`, `KeyboardEvent`…). For a component output it is the value the child emitted. `$event` exists only in event bindings.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'A listener that runs, or a signal that changes, is what tells Angular to refresh the view. Signals are written with `set` or `update`; assigning `cups = 0` would try to replace the signal itself and does not compile.',
    },
  ],
  concepts: [
    {
      term: 'Event statements',
      text: 'The text between the quotes is one or more statements evaluated against the component. They may assign fields, call methods and pass literals or template variables as arguments. Pipes are not allowed there; transform the value in the handler instead.',
    },
    {
      term: 'Typed `$event`',
      text: 'With strict templates, `$event` gets a type from the element and the event name: `(click)` gives a `PointerEvent` or `MouseEvent`, `(keydown)` a `KeyboardEvent`. For a listener on an element, the type checker may also narrow `$event.target` to that element type. A handler whose parameter type does not match is a compile error.',
    },
    {
      term: 'Key filters',
      text: 'Angular can filter keyboard events for you: `(keyup.enter)` fires only for Enter, `(keydown.escape)` only for Escape, and modifiers go before the key, as in `(keydown.control.s)`. For these pseudo-events the type checker types `$event` as plain `Event`, so a handler should accept `Event` or no argument.',
    },
    {
      term: 'Template reference variables',
      text: '`#name` on an element gives the template a name for that DOM element; on a component it names the component instance; with `#name="exportName"` it names a directive that declares `exportAs`. The name is visible in the template block where it is declared, including blocks nested inside it, but not outside its own `@if` or `@for`.',
    },
    {
      term: 'Bubbling and default actions',
      text: 'Most DOM events bubble: a click on a button inside a clickable row also reaches the row’s listener. `$event.stopPropagation()` stops that. Separately, the browser has default actions, such as following a link or submitting a form with a page reload; `$event.preventDefault()` cancels those.',
    },
  ],
  syntax: [
    {
      title: 'Listener forms',
      code: fragment(
        'html',
        `<button (click)="save()">Save</button>
<input (keydown.escape)="clear()" (input)="onInput($event)" />
<input #email /> <button (click)="invite(email.value)">Invite</button>
<app-rating (rated)="score.set($event)" />`,
      ),
    },
  ],
  examples: [
    {
      title: 'A search box with keyboard shortcuts',
      goal: 'Store the typed text, search on Enter, and clear on Escape.',
      code: ts(`import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <input
      [value]="query()"
      (input)="query.set($event.target.value)"
      (keyup.enter)="search()"
      (keydown.escape)="query.set('')"
    />
    <p>Last search: {{ lastSearch() }}</p>
  \`,
})
export class App {
  protected query = signal('');
  protected lastSearch = signal('none yet');

  protected search(): void {
    this.lastSearch.set(this.query().trim());
  }
}`),
      steps: [
        'For `(input)` on an `<input>`, the type checker knows the target is an `HTMLInputElement`, so `$event.target.value` is a `string`.',
        '`(keyup.enter)` runs `search()` only for the Enter key; no `if` on `event.key` is needed.',
        'Escape resets the signal, and the `[value]` binding writes the empty string back into the field.',
        'In a plain TypeScript handler that takes `Event`, you would still cast: `(event.target as HTMLInputElement).value`.',
      ],
    },
    {
      title: 'Reading an element through a template reference',
      goal: 'Add a tag from a text field when a button is clicked, then empty the field.',
      code: ts(`import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <input #tagField placeholder="New tag" />
    <button (click)="addTag(tagField.value); tagField.value = ''">Add</button>
    <p>{{ tags().join(', ') }}</p>
  \`,
})
export class App {
  protected tags = signal<string[]>(['urgent']);

  protected addTag(tag: string): void {
    if (tag.trim()) this.tags.update((list) => [...list, tag.trim()]);
  }
}`),
      steps: [
        '`#tagField` names the `<input>` element, so `tagField.value` is its current text at the moment of the click.',
        'Two statements run in order: the tag is added, then the field is emptied through the same reference.',
        'The paragraph updates because `tags` is a signal that changed. Typing alone would not refresh anything that reads `tagField.value`, since no listener runs and no signal changes.',
      ],
    },
    {
      title: 'A clickable row with its own delete button',
      goal: 'Open a message when its row is clicked, but only delete it when the delete button is clicked.',
      code: ts(`import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <div class="row" (click)="opened.set('Invoice 17')">
      Invoice 17
      <button (click)="remove(); $event.stopPropagation()">Delete</button>
    </div>
    <p>Opened: {{ opened() }}, deleted: {{ deleted() }}</p>
  \`,
})
export class App {
  protected opened = signal('nothing');
  protected deleted = signal(false);

  protected remove(): void {
    this.deleted.set(true);
  }
}`),
      steps: [
        'A click on the button first runs the button’s listener.',
        'Without `stopPropagation()` the click would then bubble to the row and open the message too.',
        'With it, only `remove()` runs: the page shows `Opened: nothing, deleted: true`.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Writing `onclick` or `[click]`',
      text: 'A plain `onclick="save()"` attribute is handled by the browser and looks for a global `save` function, not your component method. `[click]` is a property binding, not a listener. Angular listens only with parentheses: `(click)`.',
    },
    {
      title: 'Assigning to a signal',
      text: 'A signal field holds a function. `(click)="open = true"` tries to replace it and fails to type-check; `(click)="open() = true"` assigns to a call, which is not allowed. Write `open.set(true)` or `open.update((v) => !v)`.',
    },
    {
      title: 'Typing a key-filtered handler as `KeyboardEvent`',
      text: 'For `(keyup.enter)` and friends the type checker only knows `$event` is an `Event`, so passing it to a parameter of type `KeyboardEvent` is an error. Usually the handler does not need the event at all, because the filter already checked the key.',
      wrong: fragment(
        'html',
        '<input (keyup.enter)="submit($event)" />  <!-- submit(e: KeyboardEvent) -->',
      ),
      right: fragment('html', '<input (keyup.enter)="submit()" />'),
    },
    {
      title: 'Using a template reference outside its block',
      text: 'A `#ref` declared inside an `@if` or `@for` block exists only in that block. Referring to it from outside makes the compiler look for a component member with that name. Move the code into the block, or keep the value in a signal.',
    },
    {
      title: 'Forgetting the browser’s default action',
      text: 'A `(submit)` listener on a native `<form>` still lets the browser reload the page. Call `$event.preventDefault()`, or use `(ngSubmit)` from the forms package, which prevents it for you.',
    },
  ],
  api: [
    {
      name: '(event)',
      signature: '(event)="statement; statement"',
      summary: 'Listens to a DOM event or a component output and runs the statements.',
    },
    {
      name: '$event',
      summary: 'The DOM event object, or the emitted value for an output.',
    },
    {
      name: 'Key filters',
      signature: '(keydown.escape), (keyup.enter), (keydown.shift.tab)',
      summary: 'Keyboard listeners that fire only for the named key and modifiers.',
    },
    {
      name: '#ref',
      signature: '#ref or #ref="exportAsName"',
      summary: 'A template-only name for an element, component instance or exported directive.',
    },
  ],
  patterns: [
    {
      title: 'Thin handlers in the template',
      text: 'Keep event statements short: one method call or one signal write. Validation, API calls and multi-step logic belong in a method, where they can be tested and named.',
    },
    {
      title: 'Child-to-parent events',
      text: 'A child declares `voted = output<number>()` and calls `voted.emit(1)`; the parent listens with `(voted)="..."`. Here `$event` is the number itself, not a DOM event, and its type comes from the output.',
      code: ts(`import { Component, output, signal } from '@angular/core';

@Component({
  selector: 'app-thumbs',
  template: '<button (click)="voted.emit(1)">Up</button><button (click)="voted.emit(-1)">Down</button>',
})
export class Thumbs {
  readonly voted = output<number>();
}

@Component({
  selector: 'app-root',
  imports: [Thumbs],
  template: '<app-thumbs (voted)="score.update((s) => s + $event)" /><p>Score {{ score() }}</p>',
})
export class App {
  protected score = signal(0);
}`),
    },
  ],
  docs: [
    doc('Angular: Adding event listeners', 'https://angular.dev/guide/templates/event-listeners'),
    doc('Angular: Variables in templates', 'https://angular.dev/guide/templates/variables'),
    doc('Angular: Custom events with outputs', 'https://angular.dev/guide/components/outputs'),
  ],
};

// ---------------------------------------------------------------- Class and style binding

const classStyleBinding: LessonSource = {
  skillId: 'ng-class-style-binding',
  version: 1,
  versions: VERSIONS,
  summary:
    'Class and style bindings let the template switch CSS classes and set style values from component state, while the design itself stays in the stylesheet.',
  objectives: [
    'Toggle one class with `[class.name]` and one style property with `[style.property]`, including units such as `.px` and `.%`.',
    'Bind several classes or styles at once with `[class]` and `[style]` using strings, arrays or objects.',
    'Predict how bound classes combine with static `class` attributes and which binding wins for the same class or property.',
    'Set CSS custom properties from component state to theme a whole component.',
    'Replace legacy `NgClass` and `NgStyle` with the built-in bindings.',
  ],
  introduction: [
    {
      kind: 'paragraph',
      text: 'Most visual state changes are a class turning on or off: selected, invalid, expanded. Angular binds classes and styles directly, without any import, and merges them with the classes and styles already written in the template.',
    },
    {
      kind: 'code',
      caption: 'One class, one style with a unit, and a value removed with null.',
      code: ts(`import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <li class="task" [class.done]="done()" [class.is-late]="daysLate() > 0">Water the plants</li>
    <div
      class="meter"
      [style.width.%]="percent()"
      [style.background-color]="percent() === 100 ? 'seagreen' : null"
    ></div>
  \`,
})
export class App {
  protected done = signal(false);
  protected daysLate = signal(2);
  protected percent = signal(65);
}`),
    },
    {
      kind: 'paragraph',
      text: 'Here the list item always keeps `task`, gets `is-late` because the expression is `true`, and does not get `done`. The meter is `65%` wide, and its background color is left to the stylesheet until it reaches 100, because a `null` style value means "set nothing".',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Bind classes for states and keep colors, spacing and transitions in CSS. A `[style]` binding is for values that are really computed at run time, such as a width, a position or a user-chosen color.',
    },
  ],
  concepts: [
    {
      term: '`[class.name]`',
      text: 'Adds the class when the expression is truthy and removes it when falsy. It touches only that one class. Class names with dashes work as written: `[class.is-open]`.',
    },
    {
      term: '`[class]` with several classes',
      text: 'Accepts a space-separated string, an array of class names, or an object whose keys are class names and whose values decide (by truthiness) whether each one is applied. Static classes from the `class` attribute are kept in every case.',
      code: ts(`import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <span class="badge" [class]="'badge-lg rounded'">string</span>
    <span class="badge" [class]="['badge-' + tone(), 'rounded']">array</span>
    <span class="badge" [class]="{ muted: !active(), pulse: unread() > 0 }">object</span>
  \`,
})
export class App {
  protected tone = signal('warning');
  protected active = signal(true);
  protected unread = signal(3);
}`),
    },
    {
      term: '`[style.property]` and units',
      text: 'Sets one CSS property. A unit suffix appends to a number: `[style.height.px]="40"` writes `40px`, and `.%`, `.em`, `.rem` or `.vh` work the same way. Without a unit, a bare number is not a valid length and the browser ignores it.',
    },
    {
      term: '`[style]` with several properties',
      text: "Takes a string like `'color: red; margin: 0'` or an object of property names to values. Dashed names must be quoted as object keys (`{ 'font-weight': 600 }`) or written in camel case. A `null` or `undefined` value leaves that property unset.",
    },
    {
      term: 'Which binding wins',
      text: 'When several sources set the same class or style, the more specific one wins: `[class.x]` beats the same class in a `[class]` map, and `[style.color]` beats `color` in a `[style]` object. Bindings in the template also win over host bindings that a component or directive puts on its own element.',
    },
  ],
  syntax: [
    {
      title: 'All class and style binding forms',
      code: fragment(
        'html',
        `<div [class.active]="isActive()"></div>
<div [class]="'a b'"></div>   <div [class]="['a', name()]"></div>   <div [class]="{ a: flag() }"></div>
<div [style.width.px]="size()"></div>   <div [style.--accent]="color()"></div>
<div [style]="{ color: tint(), 'font-size': '1.25rem' }"></div>`,
      ),
    },
  ],
  examples: [
    {
      title: 'A selectable list of plans',
      goal: 'Highlight the chosen plan and mark the plan that is sold out.',
      code: ts(`import { Component, signal } from '@angular/core';

interface Plan {
  id: string;
  label: string;
  seatsLeft: number;
}

@Component({
  selector: 'app-root',
  template: \`
    @for (plan of plans; track plan.id) {
      <button
        class="plan"
        [class.selected]="plan.id === chosen()"
        [class]="{ 'sold-out': plan.seatsLeft === 0 }"
        (click)="chosen.set(plan.id)"
      >
        {{ plan.label }}
      </button>
    }
  \`,
  styles: '.selected { outline: 2px solid #2563eb; } .sold-out { opacity: 0.5; }',
})
export class App {
  protected plans: Plan[] = [
    { id: 'basic', label: 'Basic', seatsLeft: 0 },
    { id: 'pro', label: 'Pro', seatsLeft: 14 },
  ];
  protected chosen = signal('pro');
}`),
      steps: [
        'Every button keeps its static class `plan`.',
        '`[class.selected]` compares each plan with the chosen id, so exactly one button is outlined; a click moves the class.',
        'The object form adds `sold-out` only where `seatsLeft === 0`. A seat count of `0` used directly as the value would be falsy, so compare explicitly when you mean "is zero".',
        'The CSS stays in `styles`; the template only says which state applies.',
      ],
    },
    {
      title: 'A progress bar with a computed width',
      goal: 'Draw a bar whose width and color follow a value from 0 to 100.',
      code: ts(`import { Component, computed, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <div class="track">
      <div class="fill" [style.width.%]="progress()" [style.background-color]="color()"></div>
    </div>
    <p [style]="{ 'font-weight': progress() === 100 ? 700 : null }">{{ progress() }}%</p>
  \`,
  styles: '.track { height: 8px; background: #e5e7eb; } .fill { height: 100%; }',
})
export class App {
  protected progress = signal(40);
  protected color = computed(() => (this.progress() < 30 ? 'crimson' : 'teal'));
}`),
      steps: [
        '`[style.width.%]` writes `40%`; when `progress` changes, only that style is updated.',
        'The color is a `computed` signal, so the threshold logic stays in the class and the template just reads it.',
        'In the `[style]` object, `font-weight` is set only at 100; `null` otherwise means the stylesheet decides.',
      ],
    },
    {
      title: 'Theming a component with a CSS custom property',
      goal: 'Let a card take an accent color from data while all rules that use it stay in the stylesheet.',
      code: ts(`import { Component, input } from '@angular/core';

@Component({
  selector: 'app-team-card',
  host: { '[style.--accent]': 'accent()' },
  template: '<h3>{{ team() }}</h3><ng-content />',
  styles: \`
    :host { display: block; border-top: 4px solid var(--accent, gray); }
    h3 { color: var(--accent, black); }
  \`,
})
export class TeamCard {
  readonly team = input.required<string>();
  readonly accent = input('steelblue');
}

@Component({
  selector: 'app-root',
  imports: [TeamCard],
  template: '<app-team-card team="Design" accent="orchid">Five members</app-team-card>',
})
export class App {}`),
      steps: [
        'The `host` binding sets the custom property `--accent` once, on the card’s own element.',
        'Every rule in the stylesheet reads it with `var(--accent, ...)`, including rules for child elements, since custom properties inherit.',
        'Stylesheets cannot contain template expressions, so this is the cleanest bridge between component data and CSS.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Passing the signal instead of its value',
      text: 'In `[class.open]="expanded"` the binding receives the signal function, and any function is truthy, so the class is always on. Call the signal: `[class.open]="expanded()"`.',
      wrong: fragment('html', '<section [class.open]="expanded">'),
      right: fragment('html', '<section [class.open]="expanded()">'),
    },
    {
      title: 'Forgetting the unit',
      text: '`[style.width]="sidebarWidth()"` with a number writes a unitless value, which the browser rejects for lengths. Add the unit to the binding (`[style.width.px]`) or bind a complete string such as `\'240px\'`.',
    },
    {
      title: 'Using `ngClass` without importing it',
      text: '`NgClass` and `NgStyle` are directives from `@angular/common`, so `[ngClass]` fails to compile unless the component imports `NgClass`. New code does not need them at all: `[class]` and `[style]` accept the same object shapes and are built in.',
    },
    {
      title: 'Expecting `[class]` to remove static classes',
      text: 'A `[class]` binding is merged with the `class` attribute; it never wipes the static classes. If a class must sometimes be absent, bind it instead of writing it statically.',
    },
  ],
  api: [
    {
      name: '[class.name]',
      signature: '[class.name]="condition"',
      summary: 'Toggles one class by truthiness.',
    },
    {
      name: '[class]',
      signature: '[class]="string | string[] | Record<string, unknown>"',
      summary: 'Applies several classes; merged with static classes.',
    },
    {
      name: '[style.prop.unit]',
      signature: '[style.prop]="value" or [style.prop.px]="number"',
      summary: 'Sets one CSS property, appending the unit if given; `null` unsets it.',
    },
    {
      name: '[style]',
      signature: '[style]="string | Record<string, unknown>"',
      summary: 'Sets several CSS properties at once.',
    },
    {
      name: 'NgClass, NgStyle',
      summary:
        'Legacy directives from `@angular/common`; still supported, but the built-in bindings are preferred.',
    },
  ],
  patterns: [
    {
      title: 'State classes, BEM-style',
      text: 'Teams often bind modifier classes (`[class.card--selected]`, `[class.field--invalid]`) and keep every visual detail in the component stylesheet. Designers can change the look without touching templates.',
    },
    {
      title: 'Host classes from a component',
      text: "A component can describe its own state on its host element with `host: { '[class.compact]': 'dense()' }`. Parent templates still override it, since template bindings have higher priority than host bindings.",
    },
  ],
  docs: [
    doc(
      'Angular: Binding dynamic text, properties and attributes',
      'https://angular.dev/guide/templates/binding',
    ),
    doc('Angular: Styling components', 'https://angular.dev/guide/components/styling'),
    doc('Angular API: NgClass', 'https://angular.dev/api/common/NgClass'),
  ],
};

// ---------------------------------------------------------------- Two-way binding

const twoWayBinding: LessonSource = {
  skillId: 'ng-two-way-binding',
  version: 1,
  versions: VERSIONS,
  summary:
    'Two-way binding keeps a value in sync between a parent and a form control or child component; it is shorthand for one property binding plus one event binding.',
  objectives: [
    'Expand `[(x)]="v"` into its property binding and its `xChange` event binding.',
    'Bind form fields with `[(ngModel)]`, importing `FormsModule`, to fields, property paths or writable signals.',
    'Split `[(ngModel)]` into `[ngModel]` and `(ngModelChange)` to transform values on their way back.',
    'Create a two-way bindable component input with `model()`.',
    'Recognize the compile-time and run-time errors two-way binding produces.',
  ],
  introduction: [
    {
      kind: 'paragraph',
      text: 'The banana in a box, `[( )]`, combines square brackets (value in) and parentheses (event out). When the parent changes the value, the control shows it; when the user or child changes it, the new value is written back to the parent. Angular does not have a special channel for this: it is pure template sugar.',
    },
    {
      kind: 'code',
      caption: '`ngModel` with signals: text and a checkbox.',
      code: ts(`import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`
    <label>Nickname <input [(ngModel)]="nickname" /></label>
    <label><input type="checkbox" [(ngModel)]="newsletter" /> Newsletter</label>
    <p>{{ nickname() }}: {{ newsletter() ? 'subscribed' : 'not subscribed' }}</p>
  \`,
})
export class App {
  protected nickname = signal('kit');
  protected newsletter = signal(false);
}`),
    },
    {
      kind: 'paragraph',
      text: 'Notice that the signal is passed without parentheses. A two-way binding needs a target it can write to; for a `WritableSignal` Angular reads it with `nickname()` for the property half and calls `nickname.set(...)` for the event half. For a checkbox, `ngModel` binds the checked state instead of the text.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: '`ngModel` is a directive from `@angular/forms`. Without `FormsModule` in the component’s `imports`, the compiler reports that `ngModel` is not a known property of `input`.',
    },
  ],
  concepts: [
    {
      term: 'The expansion',
      text: '`[(size)]="fontSize"` means `[size]="fontSize"` plus `(sizeChange)="fontSize = $event"`. Any component or directive with an input `x` and an output named `xChange` supports `[(x)]`, which is why the naming convention matters.',
      code: fragment(
        'html',
        `<app-zoom [(level)]="zoom" />
<!-- is the same as, for a plain field: -->
<app-zoom [level]="zoom" (levelChange)="zoom = $event" />
<!-- and for a writable signal: -->
<app-zoom [level]="zoom()" (levelChange)="zoom.set($event)" />`,
      ),
    },
    {
      term: 'Writable targets',
      text: 'The expression inside `[( )]` must be assignable: a field (`city`), a property path (`draft.title`) or a writable signal (`nickname`). A call such as `nickname()` or a computed expression like `first() + last()` has nowhere to store the new value, so the compiler rejects it.',
    },
    {
      term: '`model()`',
      text: 'In a child component, `value = model(0)` declares an input `value` and an output `valueChange` at once, as a signal the child can also `set` or `update`. Every write from inside the child emits `valueChange`.',
    },
    {
      term: 'Value accessors',
      text: '`ngModel` talks to elements through a `ControlValueAccessor`. Angular ships them for `input`, `textarea` and `select`; a `<div>` has none, so `ngModel` on it fails at run time. A custom form component can implement the interface to support `ngModel`.',
    },
    {
      term: '`ngModel` inside a form',
      text: 'When an `ngModel` sits inside a `<form>` while `FormsModule` is imported, it registers itself with the form under its `name`, so it needs a `name` attribute (or `[ngModelOptions]="{ standalone: true }"`); otherwise Angular throws at run time.',
    },
  ],
  examples: [
    {
      title: 'Normalizing input on its way back',
      goal: 'Let users type a username but always store it trimmed and in lower case.',
      code: ts(`import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`
    <input [ngModel]="username()" (ngModelChange)="username.set($event.trim().toLowerCase())" />
    <p>Stored as: {{ username() }}</p>
  \`,
})
export class App {
  protected username = signal('');
}`),
      steps: [
        'Splitting the banana gives you the event half to edit: `(ngModelChange)` receives the new view value as `$event`.',
        'The handler stores the normalized string, so typing `Maya_K ` stores `maya_k`.',
        'If you kept only `[ngModel]`, the binding would be one-way: the field shows the value, and nothing ever writes the typed text back.',
      ],
    },
    {
      title: 'A child component with a `model()` input',
      goal: 'Build a text-size control that a parent can bind two-way and also reset.',
      code: ts(`import { Component, model, signal } from '@angular/core';

@Component({
  selector: 'app-text-size',
  template: \`
    <button (click)="size.update((s) => s - 2)">A-</button>
    {{ size() }}px
    <button (click)="size.update((s) => s + 2)">A+</button>
  \`,
})
export class TextSize {
  readonly size = model(16);
}

@Component({
  selector: 'app-root',
  imports: [TextSize],
  template: \`
    <app-text-size [(size)]="articleSize" />
    <p [style.font-size.px]="articleSize()">Preview text</p>
    <button (click)="articleSize.set(16)">Reset</button>
  \`,
})
export class App {
  protected articleSize = signal(18);
}`),
      steps: [
        'The child starts at the parent’s 18, because the property half passes `articleSize()` down.',
        'Clicking `A+` updates the model signal to 20; that also emits `sizeChange`, and the event half writes 20 into `articleSize`, so the preview grows.',
        'The parent’s Reset sets its own signal to 16, and the property half sends that back down to the child.',
        'With only `[size]` the child would still change its own value, but the parent would never hear about it.',
      ],
    },
    {
      title: 'Two-way binding without `model()`',
      goal: 'See that the convention, not a special API, is what makes `[( )]` work.',
      code: ts(`import { Component, input, output, signal } from '@angular/core';

@Component({
  selector: 'app-switch',
  template: '<button (click)="enabledChange.emit(!enabled())">{{ enabled() ? "On" : "Off" }}</button>',
})
export class Switch {
  readonly enabled = input(false);
  readonly enabledChange = output<boolean>();
}

@Component({
  selector: 'app-root',
  imports: [Switch],
  template: '<app-switch [(enabled)]="wifi" /> <p>Wi-Fi {{ wifi() ? "enabled" : "disabled" }}</p>',
})
export class App {
  protected wifi = signal(true);
}`),
      steps: [
        'The child has an input `enabled` and an output `enabledChange`: the `xChange` pair the compiler looks for.',
        'The child never changes its own input (inputs are read-only inside the component); it only emits the requested value.',
        'The parent’s `wifi` signal is updated by the event half and flows back down through the property half.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Calling the signal inside `[( )]`',
      text: '`[(ngModel)]="title()"` would make the event half assign to a function call. Pass the signal itself, `[(ngModel)]="title"`, and Angular handles reading and writing.',
      wrong: fragment('html', '<input [(ngModel)]="title()" />'),
      right: fragment('html', '<input [(ngModel)]="title" />'),
    },
    {
      title: 'Binding to an expression that cannot be written',
      text: 'Two-way binding needs a place to store the value. For a derived value, bind one-way with `[ngModel]` and decide in `(ngModelChange)` which real field or signal to update.',
    },
    {
      title: 'Mismatched types between both sides',
      text: 'With strict templates, the bound value must fit the child’s input type and the emitted type must fit the target. Binding a `string` signal to a `model<number>()` fails in both directions; convert in a split binding or fix the type.',
    },
    {
      title: '`ngModel` without a `name` inside a form',
      text: 'Inside a `<form>` the directive registers with the parent `NgForm` and needs a `name` to do so. Add `name="email"` to each control; the error at run time says exactly that.',
    },
    {
      title: 'Using two-way binding for one-off actions',
      text: 'Two-way binding pushes every intermediate change to the parent. When the parent should only hear about a deliberate action, such as "Apply filters", a plain `output()` is the clearer contract.',
    },
  ],
  api: [
    {
      name: '[(x)]',
      signature: '[(x)]="target"',
      summary: 'Shorthand for `[x]="target"` plus `(xChange)` writing `$event` back to the target.',
    },
    {
      name: 'NgModel',
      signature: '[(ngModel)], [ngModel], (ngModelChange)',
      summary:
        'Two-way binding for form controls; provided by `FormsModule` from `@angular/forms`.',
    },
    {
      name: 'model',
      signature: 'model<T>(initial?) or model.required<T>()',
      summary: 'A writable input signal plus a matching `Change` output in one declaration.',
    },
  ],
  patterns: [
    {
      title: 'Reusable form-like components',
      text: 'Date pickers, toggles, sliders and rating widgets expose their value with `model()`, so parents can use `[(value)]` with a signal and still read or reset it at any time.',
    },
    {
      title: 'Quick forms, then real forms',
      text: '`[(ngModel)]` is ideal for a search box or a settings toggle. Once a form needs validation, grouped values and submission state, move to template-driven forms with `ngForm`, reactive forms or signal forms.',
    },
  ],
  docs: [
    doc('Angular: Two-way binding', 'https://angular.dev/guide/templates/two-way-binding'),
    doc('Angular: Model inputs', 'https://angular.dev/guide/components/inputs'),
    doc('Angular API: NgModel', 'https://angular.dev/api/forms/NgModel'),
  ],
};

// ---------------------------------------------------------------- @if, @else and @switch

const ifSwitch: LessonSource = {
  skillId: 'ng-if-switch',
  version: 1,
  versions: VERSIONS,
  summary:
    '`@if` and `@switch` render a part of the template only when it applies, creating and destroying its elements and components as the condition changes.',
  objectives: [
    'Write `@if`, `@else if` and `@else` chains and predict which branch renders.',
    'Name a tested value with `as`, knowing its scope and that the test is still truthiness.',
    'Use `@switch`, `@case` and `@default`, and remember that cases compare with `===` and never fall through.',
    'Make the type checker prove a switch is exhaustive with `@default never;`.',
    'Choose between removing content with `@if` and hiding it with `[hidden]`.',
  ],
  introduction: [
    {
      kind: 'paragraph',
      text: 'Built-in control-flow blocks are part of the template syntax: they need no import and the compiler type-checks them. A block whose condition is false is not hidden; its contents are not in the DOM at all, and any components inside it do not exist.',
    },
    {
      kind: 'code',
      caption: 'A chain of conditions, tested from top to bottom.',
      code: ts(`import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    @if (basket().length === 0) {
      <p>Your basket is empty.</p>
    } @else if (basket().length === 1) {
      <p>One item in your basket.</p>
    } @else {
      <p>{{ basket().length }} items in your basket.</p>
    }
  \`,
})
export class App {
  protected basket = signal(['pears', 'bread']);
}`),
    },
    {
      kind: 'paragraph',
      text: 'The first condition that is true wins and the rest are not evaluated, so order matters: put the narrow conditions before the broad ones. Conditions use JavaScript truthiness. `0`, `""`, `null`, `undefined` and `NaN` are falsy; an empty array and the string `\'false\'` are truthy, so test `list.length` when you mean "not empty".',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'The old `*ngIf` and `[ngSwitch]` directives still work but are deprecated. `ng generate @angular/core:control-flow` migrates templates to the block syntax.',
    },
  ],
  concepts: [
    {
      term: '`as` aliases',
      text: '`@if (order(); as o)` evaluates `order()` once and names the result `o` inside the block, narrowed to its truthy type (for example `Order` instead of `Order | null`). The alias only exists inside that block, and it does not change the test: a value of `0` is still falsy.',
    },
    {
      term: '`@switch`',
      text: 'Compares one value with each `@case` using `===` and renders only the first match; there is no fall-through and no `break`. `@default` renders when no case matches. Only `@case` and `@default` blocks may appear directly inside a `@switch`.',
    },
    {
      term: 'Exhaustive switches',
      text: 'Ending a switch with `@default never;` asks the type checker to prove that every member of a union type has a case. When someone adds a new member to the union, the template stops compiling until it handles it.',
    },
    {
      term: 'Created and destroyed',
      text: 'When a condition becomes false, the block’s DOM and components are destroyed. When it becomes true again, everything is created from scratch, so state kept inside those components (typed text, scroll position, counters) starts over.',
    },
  ],
  syntax: [
    {
      title: 'Block shapes',
      code: fragment(
        'html',
        `@if (condition) { ... } @else if (other) { ... } @else { ... }
@if (value(); as v) { {{ v.name }} }
@switch (expr) { @case (a) { ... } @case (b) { ... } @default { ... } }`,
      ),
    },
  ],
  examples: [
    {
      title: 'Showing loaded data with an alias',
      goal: 'Show a delivery once it has loaded and a placeholder until then.',
      code: ts(`import { Component, signal } from '@angular/core';

interface Delivery {
  courier: string;
  eta: string;
}

@Component({
  selector: 'app-root',
  template: \`
    @if (delivery(); as d) {
      <p>{{ d.courier }} arrives at {{ d.eta }}</p>
    } @else {
      <p>Looking up your delivery...</p>
    }
  \`,
})
export class App {
  protected delivery = signal<Delivery | null>(null);

  constructor() {
    setTimeout(() => this.delivery.set({ courier: 'Swift Bikes', eta: '14:20' }), 500);
  }
}`),
      steps: [
        'At first `delivery()` is `null`, which is falsy, so the `@else` placeholder renders.',
        'When the signal is set, the `@if` branch is created and the placeholder is destroyed.',
        'Inside the block, `d` has type `Delivery`, so `d.courier` type-checks without `?.`.',
        'Using `d` after the closing brace would not compile: the alias belongs to the block.',
      ],
    },
    {
      title: 'An exhaustive switch over a union',
      goal: 'Render a label per connection state, and let the compiler catch a forgotten state.',
      code: ts(`import { Component, input } from '@angular/core';

type Connection = 'online' | 'offline' | 'syncing';

@Component({
  selector: 'app-connection-label',
  template: \`
    @let state = connection();
    @switch (state) {
      @case ('online') { <span>Connected</span> }
      @case ('offline') { <span>No connection</span> }
      @case ('syncing') { <span>Syncing changes</span> }
      @default never;
    }
  \`,
})
export class ConnectionLabel {
  readonly connection = input.required<Connection>();
}`),
      steps: [
        'Each `@case` is compared with `===`, and only the matching one renders.',
        '`@default never;` claims that no value can reach the default. The type checker narrows `state` case by case and accepts the claim only if all three members are covered.',
        'The switch reads a `@let` variable instead of calling `connection()` directly, because TypeScript narrows variables, not the results of repeated function calls.',
        "Adding `'error'` to `Connection` now produces a compile error until a case is added. This only works with a union type; a plain `string` can never be exhausted.",
      ],
    },
    {
      title: 'Remove or hide?',
      goal: 'Keep a draft editor’s typed text when the user switches between Edit and Preview.',
      code: ts(`import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="previewing.set(!previewing())">Toggle preview</button>
    <textarea [hidden]="previewing()"></textarea>
    @if (previewing()) {
      <p>Preview mode</p>
    }
  \`,
})
export class App {
  protected previewing = signal(false);
}`),
      steps: [
        'The `<textarea>` is only hidden with `[hidden]`, so it stays in the DOM and keeps whatever the user typed.',
        'Had it been inside an `@if`, switching to preview would destroy it, and switching back would create an empty one.',
        'The opposite trade-off applies to heavy content: `[hidden]` still creates and updates everything, while `@if` creates only what is shown.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Broad conditions first',
      text: 'In `@if (score >= 50) {...} @else if (score >= 90) {...}` the second branch can never render, because every score of 90 also passes the first test. Order the chain from the most specific condition to the least.',
    },
    {
      title: 'Treating `0` as "present"',
      text: '`@if (unreadCount(); as n)` skips the block when the count is `0`, even with an alias. When zero is meaningful, test explicitly: `@if (unreadCount() !== null)`.',
    },
    {
      title: 'Expecting `@switch` to convert types',
      text: "Cases use strict equality, so the string `'3'` does not match `@case (3)`. Values from inputs, query parameters and storage are often strings; convert them in the class before switching.",
    },
    {
      title: 'Content between cases, or `@else` in a switch',
      text: 'A `@switch` may only contain `@case` and `@default` blocks, and its fallback is `@default`, not `@else`. Shared markup belongs outside the switch.',
      wrong: fragment(
        'html',
        `@switch (mode()) {
  <h2>Mode</h2>
  @case ('a') { A }
} @else { other }`,
      ),
      right: fragment(
        'html',
        `<h2>Mode</h2>
@switch (mode()) {
  @case ('a') { A }
  @default { other }
}`,
      ),
    },
    {
      title: 'A stray `@else`',
      text: '`@else` must follow an `@if` or `@else if` block directly. Anything between them, apart from whitespace, breaks the chain and the parser reports an unknown block.',
    },
  ],
  api: [
    {
      name: '@if',
      signature: '@if (expr; as name) { } @else if (expr) { } @else { }',
      summary: 'Renders the first branch whose condition is truthy.',
    },
    {
      name: '@switch',
      signature: '@switch (expr) { @case (value) { } @default { } }',
      summary: 'Renders the first case equal (`===`) to the value, or the default.',
    },
    {
      name: '@default never;',
      summary: 'An exhaustiveness check: compiles only if every union member has a case.',
    },
    {
      name: '@let',
      signature: '@let name = expr;',
      summary: 'Declares a read-only template variable, useful for narrowing and reuse.',
    },
  ],
  patterns: [
    {
      title: 'Loading, error and data states',
      text: 'A common page template is `@if (error()) {...} @else if (data(); as d) {...} @else { loading }`. With a discriminated status union, a `@switch` on the status with `@default never;` is even safer.',
    },
    {
      title: 'Recognizing the legacy form',
      text: 'Older templates write `<p *ngIf="user; else loading">` plus an `<ng-template #loading>`. The asterisk wraps the element in an `<ng-template>`, and `NgIf` creates or clears a view from it. The block form compiles directly and puts the `@else` content inline.',
    },
  ],
  docs: [
    doc('Angular: Control flow', 'https://angular.dev/guide/templates/control-flow'),
    doc('Angular API: @if', 'https://angular.dev/api/core/@if'),
    doc('Angular API: @switch', 'https://angular.dev/api/core/@switch'),
  ],
};

// ---------------------------------------------------------------- @for, track and @empty

const forTrack: LessonSource = {
  skillId: 'ng-for-track',
  version: 1,
  versions: VERSIONS,
  summary:
    '`@for` renders a block once per item of a collection, and its `track` expression tells Angular which existing rows to keep when the collection changes.',
  objectives: [
    'Repeat a block with `@for` and show a fallback with `@empty`.',
    'Use `$index`, `$count`, `$first`, `$last`, `$even` and `$odd`, and rename them with `let`.',
    'Nest loops and reach an outer loop’s index from an inner one.',
    'Choose a `track` key that is unique and stable, and predict which rows and components are kept or re-created.',
    'Translate legacy `*ngFor` with `trackBy` into the block syntax.',
  ],
  introduction: [
    {
      kind: 'paragraph',
      text: '`@for (item of collection; track key)` creates its block once per item, in order. The `track` expression is required: it gives every item a key, and after an update Angular reuses the view (the DOM nodes and any components inside) whose key matches, creating views only for new keys and destroying views whose keys disappeared.',
    },
    {
      kind: 'code',
      caption: 'A list with a stable key and an empty state.',
      code: ts(`import { Component, signal } from '@angular/core';

interface Song {
  id: number;
  title: string;
  artist: string;
}

@Component({
  selector: 'app-root',
  template: \`
    <ol>
      @for (song of queue(); track song.id) {
        <li>{{ song.title }} by {{ song.artist }}</li>
      } @empty {
        <li>The queue is empty.</li>
      }
    </ol>
    <button (click)="queue.set([])">Clear</button>
  \`,
})
export class App {
  protected queue = signal<Song[]>([
    { id: 31, title: 'Blue Hour', artist: 'Tamsin' },
    { id: 48, title: 'Northbound', artist: 'The Ferns' },
  ]);
}`),
    },
    {
      kind: 'paragraph',
      text: 'After Clear, both item views are removed and the `@empty` block is created in their place. `@for` iterates any iterable, not only arrays: a `Set` gives its values, and a `Map` gives `[key, value]` pairs, both in insertion order.',
    },
  ],
  concepts: [
    {
      term: 'Contextual variables',
      text: 'Inside the block, `$index` is the zero-based position and `$count` the collection’s length; `$first`, `$last`, `$even` and `$odd` are booleans derived from them (even and odd refer to the zero-based index). They exist only inside their own `@for`.',
      code: ts(`import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    @for (stop of stops(); track stop; let n = $index, total = $count, last = $last) {
      <span [class.stripe]="$odd">{{ n + 1 }}/{{ total }} {{ stop }}</span>
      @if (!last) {
        <span> then </span>
      }
    }
  \`,
})
export class App {
  protected stops = signal(['Lyon', 'Turin', 'Genoa']);
}`),
    },
    {
      term: '`let` aliases',
      text: 'After the `track` expression, `let name = $variable` renames a contextual variable. This matters most in nested loops, where the inner loop’s `$index` hides the outer one.',
    },
    {
      term: 'What `track` decides',
      text: 'Angular compares keys before and after an update. Same key: the view is kept, moved if needed, and only its bindings are updated (a child component keeps its state and `ngOnInit` does not run again). New key: a new view is created. Missing key: that view is destroyed.',
    },
    {
      term: 'Choosing a key',
      text: 'A good key is unique within the list and stays the same for the same item over time: usually a database id. `track $index` ties views to positions, which is fine for lists that never reorder. `track item` uses object identity, which breaks as soon as you replace objects with updated copies.',
    },
  ],
  syntax: [
    {
      title: 'The full block',
      code: fragment(
        'html',
        `@for (item of items(); track item.id; let i = $index, isLast = $last) {
  ...
} @empty {
  ...
}`,
      ),
    },
  ],
  examples: [
    {
      title: 'Why identity is a poor key with immutable updates',
      goal: 'See what an immutable rename does to object identity, and what that means for `track`.',
      code: ts(
        `interface Member {
  id: number;
  name: string;
}

const before: Member[] = [
  { id: 1, name: 'Lina' },
  { id: 2, name: 'Omar' },
];
const after = before.map((m) => (m.id === 2 ? { ...m, name: 'Omar K.' } : m));

console.log(after[0] === before[0], after[1] === before[1]);
console.log(after[1].id === before[1].id);`,
        `true false
true`,
      ),
      steps: [
        'The update keeps Lina’s object but replaces Omar’s with a new object, as signal-friendly code usually does.',
        'With `track m`, Angular sees Omar as a brand-new item: his row and any component in it are destroyed and re-created, losing focus, input text or local state.',
        'With `track m.id`, the key `2` is unchanged, so the row is kept and only the name binding updates.',
      ],
    },
    {
      title: 'Nested loops with an outer index',
      goal: 'Label every seat in a small theater with its row and seat number.',
      code: ts(`import { Component, signal } from '@angular/core';

interface Row {
  label: string;
  seats: number[];
}

@Component({
  selector: 'app-root',
  template: \`
    @for (row of rows(); track row.label; let r = $index) {
      <div>
        @for (seat of row.seats; track seat) {
          <span>{{ row.label }}{{ seat }} (row {{ r + 1 }}, position {{ $index + 1 }})</span>
        } @empty {
          <em>Row {{ row.label }} is closed</em>
        }
      </div>
    }
  \`,
})
export class App {
  protected rows = signal<Row[]>([
    { label: 'A', seats: [1, 2, 3] },
    { label: 'B', seats: [] },
  ]);
}`),
      steps: [
        'Inside the inner loop, `$index` belongs to the inner loop: it counts seats.',
        'The outer loop’s position is available under its alias `r`, declared with `let r = $index`.',
        'Each inner loop has its own `@empty`, so row B shows `Row B is closed` while row A shows three seats.',
      ],
    },
    {
      title: 'Iterating a Map',
      goal: 'Render vote totals kept in a `Map` without converting it to an array first.',
      code: ts(`import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    @for (entry of votes(); track entry[0]) {
      <p>{{ entry[0] }}: {{ entry[1] }}</p>
    }
  \`,
})
export class App {
  protected votes = signal(
    new Map<string, number>([
      ['Tabs', 41],
      ['Spaces', 38],
    ]),
  );
}`),
      steps: [
        'A `Map` yields `[key, value]` tuples in insertion order, typed here as `[string, number]`.',
        'Map keys are unique by definition, so the key (`entry[0]`) is a natural track expression.',
        'To update the votes, set a new `Map` on the signal; mutating the existing one would not notify the signal.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Leaving out `track`',
      text: 'Unlike the old `*ngFor`, `@for` does not compile without a `track` expression. If the list is static, `track $index` is enough; otherwise track a unique id.',
    },
    {
      title: '`track $index` on a list that changes order',
      text: 'With position keys, inserting an item at the top makes every existing view take over the item that is now at its position. Component state (an expanded panel, a half-typed comment) then appears next to the wrong item. Track an id instead.',
      wrong: fragment(
        'html',
        '@for (task of tasks(); track $index) { <app-task-editor [task]="task" /> }',
      ),
      right: fragment(
        'html',
        '@for (task of tasks(); track task.id) { <app-task-editor [task]="task" /> }',
      ),
    },
    {
      title: 'Duplicate keys',
      text: 'When two items share a key (for example a list of plain strings with repeats tracked by value), Angular cannot tell their views apart and may reuse the wrong one; development builds warn about it. Give each item a unique id, or de-duplicate the list.',
    },
    {
      title: 'Using `$index` outside the loop',
      text: 'Contextual variables exist only inside their own block. Outside, the template looks for a component member named `$index` and fails to compile. Compute counts in the class or use `$count` inside the loop.',
    },
    {
      title: 'Inventing variables',
      text: 'The set is fixed: `$index`, `$count`, `$first`, `$last`, `$even`, `$odd`. There is no `$length` or `$middle`; write `!$first && !$last` for the middle items.',
    },
  ],
  api: [
    {
      name: '@for',
      signature: '@for (item of iterable; track key; let a = $index) { } @empty { }',
      summary: 'Renders the block per item; `track` is required.',
    },
    {
      name: '$index, $count',
      summary: 'Zero-based position, and the number of items.',
    },
    {
      name: '$first, $last, $even, $odd',
      summary: 'Position booleans; even and odd follow the zero-based `$index`.',
    },
    {
      name: '@empty',
      summary: 'Rendered instead of the items when the collection is empty.',
    },
  ],
  patterns: [
    {
      title: 'Server data with ids',
      text: 'Lists loaded from an API almost always have an id; track it. When the list is refreshed, rows that still exist keep their DOM and components, and the update is fast and flicker-free.',
    },
    {
      title: 'Migrating `*ngFor`',
      text: '`<li *ngFor="let t of tasks; index as i; trackBy: byId">` becomes `@for (t of tasks; track t.id; let i = $index)`. The old contextual names had no `$` (`index`, `last`); the `trackBy` method becomes an inline expression; and the control-flow migration uses `track $index` where no `trackBy` existed, which is worth revisiting for dynamic lists.',
    },
  ],
  docs: [
    doc('Angular: Control flow', 'https://angular.dev/guide/templates/control-flow'),
    doc('Angular API: @for', 'https://angular.dev/api/core/@for'),
  ],
};

// ---------------------------------------------------------------- Built-in and custom pipes

const pipes: LessonSource = {
  skillId: 'ng-pipes',
  version: 1,
  versions: VERSIONS,
  summary:
    'Pipes format values for display right in the template, from dates and currencies to your own transformations, without changing the data itself.',
  objectives: [
    'Format text, numbers, currencies, percentages and dates with the built-in pipes and their arguments.',
    'Chain pipes and predict how they combine with other operators in an expression.',
    'Use `async` to show the latest value of an observable or promise.',
    'Write a custom pipe with `@Pipe` and `transform`, including extra arguments.',
    'Explain pure versus impure pipes and why immutable updates matter.',
  ],
  introduction: [
    {
      kind: 'paragraph',
      text: "A pipe takes the value on its left and returns a display version: `{{ price | currency }}`. Arguments follow colons: `{{ total | number: '1.2-2' }}`. The underlying value is not modified, so the same field can be shown in several formats.",
    },
    {
      kind: 'code',
      caption: 'Pipes are imported like components and used by name.',
      code: ts(`import { Component, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, PercentPipe, UpperCasePipe } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [CurrencyPipe, DatePipe, PercentPipe, UpperCasePipe],
  template: \`
    <h2>{{ product() | uppercase }}</h2>
    <p>{{ price() | currency: 'EUR' }}, {{ discount() | percent }} off</p>
    <p>Offer ends {{ endsAt() | date: 'MMM d, y, HH:mm' : 'UTC' }}</p>
  \`,
})
export class App {
  protected product = signal('trail shoes');
  protected price = signal(89.9);
  protected discount = signal(0.15);
  protected endsAt = signal(new Date(Date.UTC(2026, 11, 31, 18, 0)));
}`),
    },
    {
      kind: 'list',
      items: [
        'Text: `uppercase`, `lowercase`, `titlecase`, `slice: start : end`.',
        "Numbers: `number: 'minInt.minFrac-maxFrac'`, `currency: code : display : digits`, `percent: digits`.",
        'Dates: `date: format : timezone : locale`.',
        'Debugging and data: `json`, `keyvalue` (object or `Map` to sorted `{ key, value }` pairs), `async`.',
      ],
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'Built-in pipes are not global. Each one must be in the component’s `imports`, or the compiler reports that no pipe with that name is found.',
    },
  ],
  concepts: [
    {
      term: 'Number formats',
      text: 'The digits argument reads `minIntegerDigits.minFractionDigits-maxFractionDigits`. Values are rounded to the maximum and padded to the minimum. `currency` defaults to USD with two decimals; `percent` multiplies by 100 and shows no decimals by default. Separators come from the locale (en-US unless `LOCALE_ID` says otherwise).',
      code: ts(
        `import { CurrencyPipe, DecimalPipe, PercentPipe } from '@angular/common';

const decimal = new DecimalPipe('en-US');
const currency = new CurrencyPipe('en-US');
const percent = new PercentPipe('en-US');

console.log(decimal.transform(1234.5, '1.2-2'));
console.log(decimal.transform(3.14159, '1.0-3'));
console.log(currency.transform(9.5));
console.log(currency.transform(1200, 'JPY'));
console.log(percent.transform(0.237));
console.log(percent.transform(0.237, '1.1-1'));`,
        `1,234.50
3.142
$9.50
¥1,200
24%
23.7%`,
      ),
    },
    {
      term: 'Dates and time zones',
      text: "Without a time zone argument, `date` formats in the time zone of the device running the app, so two users can see different days for the same instant. Pass a zone such as `'UTC'` or `'+0100'`, or set an app-wide default with `DATE_PIPE_DEFAULT_OPTIONS`.",
      code: ts(
        `import { DatePipe } from '@angular/common';

const date = new DatePipe('en-US');
const launch = Date.UTC(2026, 2, 9, 23, 30); // months are zero-based: 2 is March

console.log(date.transform(launch, 'yyyy-MM-dd HH:mm', 'UTC'));
console.log(date.transform(launch, 'yyyy-MM-dd HH:mm', '+0100'));
console.log(date.transform(launch, 'mediumDate', 'UTC'));`,
        `2026-03-09 23:30
2026-03-10 00:30
Mar 9, 2026`,
      ),
    },
    {
      term: 'Chaining and precedence',
      text: "Pipes apply left to right, each receiving the previous result: `name | slice: 0 : 3 | uppercase`. Inside a ternary, a pipe after the last branch belongs to that branch alone: `ok ? 'yes' : 'no' | uppercase` formats only `'no'`. Add parentheses: `(ok ? 'yes' : 'no') | uppercase`.",
    },
    {
      term: '`async`',
      text: 'Subscribes to an observable (or waits for a promise), returns the latest value and marks the view for update on each emission, and unsubscribes when the view is destroyed. Before the first value it returns `null`. Each `| async` in a template is its own subscription.',
    },
    {
      term: 'Pure and impure',
      text: 'Pipes are pure by default: Angular calls `transform` again only when the input or an argument is a different value (for objects and arrays, a different reference). Mutating an array with `push` keeps the reference, so a pure pipe keeps its old result. `pure: false` makes the pipe run on every change detection pass.',
    },
  ],
  examples: [
    {
      title: 'Writing a custom pipe',
      goal: 'Show file sizes in a readable unit, with an optional number of decimals.',
      code: ts(
        `import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'fileSize' })
export class FileSizePipe implements PipeTransform {
  transform(bytes: number, decimals = 1): string {
    const units = ['B', 'KB', 'MB', 'GB'];
    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
      value /= 1024;
      unit++;
    }
    return (unit === 0 ? value : value.toFixed(decimals)) + ' ' + units[unit];
  }
}

const pipe = new FileSizePipe();
console.log(pipe.transform(512));
console.log(pipe.transform(1536));
console.log(pipe.transform(5_242_880, 0));`,
        `512 B
1.5 KB
5 MB`,
      ),
      steps: [
        '`@Pipe({ name })` gives the template name; the class is standalone by default and is imported where it is used.',
        '`PipeTransform` declares `transform`, which receives the piped value first and then one parameter per argument.',
        'In a template, `{{ upload.size | fileSize }}` uses the default of one decimal, and `{{ upload.size | fileSize: 0 }}` passes `0` as `decimals`.',
        "Strict templates type-check arguments against `transform`’s parameters: `fileSize: '2'` is a compile error.",
      ],
    },
    {
      title: 'An observable in the template',
      goal: 'Show a countdown from an observable without subscribing in the class.',
      code: ts(`import { Component } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { interval, map, take } from 'rxjs';

@Component({
  selector: 'app-root',
  imports: [AsyncPipe],
  template: \`
    @if (secondsLeft$ | async; as s) {
      <p>Starting in {{ s }}...</p>
    } @else {
      <p>Get ready</p>
    }
  \`,
})
export class App {
  protected secondsLeft$ = interval(1000).pipe(
    map((i) => 3 - i),
    take(3),
  );
}`),
      steps: [
        'Before the first emission `async` returns `null`, so the `@else` text shows.',
        'Each emission (3, 2, 1) updates the alias `s`; the pipe schedules the view refresh itself.',
        '`@if (... | async; as s)` subscribes once and names the value; repeating `| async` in several places would subscribe several times, which repeats HTTP requests for cold observables.',
        'When the component is destroyed, the pipe unsubscribes, so there is nothing to clean up.',
      ],
    },
    {
      title: 'Pure pipes and immutable updates',
      goal: 'Keep a pure summary pipe in sync with a list that grows.',
      code: ts(`import { Component, Pipe, PipeTransform, signal } from '@angular/core';

@Pipe({ name: 'longest' })
export class LongestPipe implements PipeTransform {
  transform(words: readonly string[]): string {
    return words.reduce((best, w) => (w.length > best.length ? w : best), '');
  }
}

@Component({
  selector: 'app-root',
  imports: [LongestPipe],
  template: \`
    <p>Longest word: {{ words() | longest }}</p>
    <button (click)="add('extraordinary')">Add</button>
  \`,
})
export class App {
  protected words = signal(['cat', 'giraffe']);

  protected add(word: string): void {
    this.words.update((list) => [...list, word]);
  }
}`),
      steps: [
        'The pipe is pure, so Angular caches its result for the current array reference.',
        '`update` with a spread creates a new array, so the pipe runs again and shows `extraordinary`.',
        'Had `add` called `this.words().push(word)`, the reference would be the same: the signal would not notify, and the pipe would keep showing `giraffe`.',
        'Making the pipe impure would hide the bug at the cost of running it on every check; immutable updates are the better fix.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Forgetting to import the pipe',
      text: '`{{ title | titlecase }}` needs `TitleCasePipe` in the component’s `imports`. Older code imported `CommonModule` for all of them; new code imports each pipe it uses.',
    },
    {
      title: 'Using a pipe in an event binding',
      text: 'Pipes are allowed in text and property bindings, not in event statements. `(click)="save(name | uppercase)"` does not compile; transform the value inside `save` instead.',
    },
    {
      title: 'Surprising dates across time zones',
      text: 'A date stored as UTC midnight can show as the previous day for users west of UTC. Decide which zone the UI should use and pass it to the pipe, or provide `DATE_PIPE_DEFAULT_OPTIONS` with a `timezone` for the whole app.',
    },
    {
      title: 'Expecting a non-English locale to just work',
      text: 'Pipes format with `LOCALE_ID`, not the browser language, and only en-US data is built in. For another locale, provide `LOCALE_ID` and register the locale data (the CLI’s i18n setup does this for you); passing a locale as a pipe argument also requires its data.',
    },
    {
      title: 'Heavy impure pipes',
      text: 'A `pure: false` pipe that filters or sorts a large list runs on every change detection pass. Prefer a pure pipe with immutable updates, or a `computed` signal that recalculates only when its inputs change.',
    },
  ],
  api: [
    {
      name: '@Pipe',
      signature: "@Pipe({ name: 'fileSize', pure?: boolean })",
      summary: 'Declares a pipe; pure by default.',
    },
    {
      name: 'PipeTransform',
      signature: 'transform(value, ...args)',
      summary: 'The method Angular calls with the piped value and the colon-separated arguments.',
    },
    {
      name: 'DatePipe',
      signature: 'date: format? : timezone? : locale?',
      summary: 'Formats a `Date`, timestamp or ISO string.',
    },
    {
      name: 'CurrencyPipe',
      signature: 'currency: code? : display? : digits? : locale?',
      summary: 'Formats money; USD and the symbol by default.',
    },
    {
      name: 'AsyncPipe',
      signature: 'observable$ | async',
      summary: 'The latest emitted or resolved value, `null` before the first one.',
    },
    {
      name: 'KeyValuePipe, JsonPipe',
      summary:
        '`keyvalue` lists entries sorted by key; `json` prints `JSON.stringify` output with indentation.',
    },
  ],
  patterns: [
    {
      title: 'App-wide formatting defaults',
      text: 'Provide formatting defaults once in the application configuration instead of repeating arguments in every template.',
      code: ts(`import { ApplicationConfig, DEFAULT_CURRENCY_CODE, LOCALE_ID } from '@angular/core';
import { DATE_PIPE_DEFAULT_OPTIONS, registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';

registerLocaleData(localeFr);

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: LOCALE_ID, useValue: 'fr' },
    { provide: DEFAULT_CURRENCY_CODE, useValue: 'EUR' },
    { provide: DATE_PIPE_DEFAULT_OPTIONS, useValue: { timezone: 'Europe/Paris', dateFormat: 'longDate' } },
  ],
};`),
    },
    {
      title: 'Small, focused custom pipes',
      text: 'Good custom pipes are pure functions of their input: initials from a name, a relative time label, a file size. Anything that needs services, HTTP or state usually belongs in a component or a `computed` signal instead.',
    },
  ],
  docs: [
    doc('Angular: Pipes', 'https://angular.dev/guide/templates/pipes'),
    doc(
      'Angular: Creating custom pipes',
      'https://angular.dev/guide/templates/pipes#creating-custom-pipes',
    ),
    doc('Angular API: DatePipe', 'https://angular.dev/api/common/DatePipe'),
    doc('Angular API: AsyncPipe', 'https://angular.dev/api/common/AsyncPipe'),
  ],
};

// ---------------------------------------------------------------- Attribute directives and host bindings

const directives: LessonSource = {
  skillId: 'ng-directives',
  version: 1,
  versions: VERSIONS,
  summary:
    'Directives add behavior to elements you already have, such as hover effects, keyboard handling or accessibility attributes, and can be composed onto components as host directives.',
  objectives: [
    'Write an attribute directive with a selector, inputs and a `host` object of listeners and bindings.',
    'Know when a directive applies: its selector must match and it must be in the template’s `imports`.',
    'Expose a directive to the template with `exportAs` and reach the host element with `inject(ElementRef)`.',
    'Compose behavior onto a component with `hostDirectives`, exposing inputs and outputs explicitly.',
    'Recognize structural directives, `TemplateRef` and `ViewContainerRef`, and the legacy `*ngIf` and `*ngFor`.',
  ],
  introduction: [
    {
      kind: 'paragraph',
      text: 'A component is a directive with a template. An attribute directive has no template of its own: it attaches to an existing element and changes how that element looks or behaves. Every element its selector matches gets a separate instance, with its own state.',
    },
    {
      kind: 'code',
      caption: 'A directive with an input, two listeners and two host bindings.',
      code: ts(`import { Component, Directive, input, signal } from '@angular/core';

@Directive({
  selector: '[appHoverHighlight]',
  host: {
    '(mouseenter)': 'hovered.set(true)',
    '(mouseleave)': 'hovered.set(false)',
    '[class.is-hovered]': 'hovered()',
    '[style.background-color]': 'hovered() ? highlightColor() : null',
  },
})
export class HoverHighlight {
  readonly highlightColor = input('#fef3c7');
  protected readonly hovered = signal(false);
}

@Component({
  selector: 'app-root',
  imports: [HoverHighlight],
  template: \`
    <ul>
      <li appHoverHighlight>Default color</li>
      <li appHoverHighlight highlightColor="#dbeafe">Blue on hover</li>
    </ul>
  \`,
})
export class App {}`),
    },
    {
      kind: 'paragraph',
      text: 'In the `host` object, keys in parentheses are event listeners and keys in square brackets are property, attribute, class or style bindings on the host element, exactly like template syntax. Plain keys set static attributes. Angular recommends `host` over the older `@HostListener` and `@HostBinding` decorators, which still work.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'If the directive is missing from `imports`, `appHoverHighlight` is just an unknown attribute: the template still compiles and the directive silently does nothing. Only a property binding to one of its inputs (such as `[highlightColor]`) or a `#ref` to its `exportAs` name makes the compiler complain.',
    },
  ],
  concepts: [
    {
      term: 'Selectors',
      text: 'Directives use CSS selectors too, almost always an attribute in square brackets: `[appTrim]`. Combining it with an element name, `input[appTrim]`, limits where it applies. A bare name would match an element tag, which is what components do.',
    },
    {
      term: 'Inputs',
      text: 'Directive inputs are bound like component inputs: `[highlightColor]="c"` or, for strings, a static attribute. An input named exactly like the selector receives the selector attribute’s value, so `<span appBadge="new">` sets the `appBadge` input to `new` (and a bare `appBadge` sets it to an empty string).',
    },
    {
      term: '`exportAs` and template references',
      text: 'With `exportAs: \'collapse\'`, a template can write `#c="collapse"` to get the directive instance and call its methods or read its signals. Without `exportAs`, such a reference cannot be resolved.',
    },
    {
      term: 'The host element',
      text: '`inject(ElementRef)` gives the host element’s wrapper, and `nativeElement` is the DOM node. Prefer host bindings, and `Renderer2` for imperative changes, over direct DOM calls; they work with server rendering, and never reach outside the host with `document.querySelector`.',
    },
    {
      term: 'Host directives',
      text: '`hostDirectives: [Pressable]` in a component applies `Pressable` to every instance’s host element automatically. Host directives are created before the component, so it can `inject` them. Their inputs and outputs stay private unless the component lists them, optionally with an alias.',
    },
    {
      term: 'Structural directives',
      text: 'A directive used with `*` receives a `TemplateRef` (the element wrapped in an `<ng-template>`) and decides how many views to create in its `ViewContainerRef`. Only one `*` directive is allowed per element. The built-in `@if` and `@for` replaced most hand-written ones, and `*ngIf` and `*ngFor` are deprecated.',
    },
  ],
  examples: [
    {
      title: 'A directive the template can control',
      goal: 'Make any section collapsible and let a button elsewhere in the template toggle it.',
      code: ts(`import { Component, Directive, signal } from '@angular/core';

@Directive({
  selector: '[appCollapse]',
  exportAs: 'collapse',
  host: {
    '[hidden]': 'collapsed()',
    '[attr.aria-hidden]': 'collapsed() ? "true" : null',
  },
})
export class Collapse {
  readonly collapsed = signal(false);
  toggle(): void {
    this.collapsed.update((c) => !c);
  }
}

@Component({
  selector: 'app-root',
  imports: [Collapse],
  template: \`
    <button (click)="details.toggle()">{{ details.collapsed() ? 'Show' : 'Hide' }} details</button>
    <section appCollapse #details="collapse">Shipping takes 2 to 4 days.</section>
  \`,
})
export class App {}`),
      steps: [
        '`#details="collapse"` refers to the `Collapse` instance on the section, not to the `<section>` element.',
        'The button calls `toggle()`; the signal changes, and the host bindings hide the section and set `aria-hidden`.',
        'A second `<section appCollapse>` would get its own instance with its own `collapsed` state.',
      ],
    },
    {
      title: 'Working with the host element',
      goal: 'Select all text in an input when it receives focus.',
      code: ts(`import { Directive, ElementRef, Renderer2, inject } from '@angular/core';

@Directive({
  selector: 'input[appSelectOnFocus]',
  host: { '(focus)': 'selectAll()' },
})
export class SelectOnFocus {
  private readonly input = inject<ElementRef<HTMLInputElement>>(ElementRef);
  private readonly renderer = inject(Renderer2);

  constructor() {
    this.renderer.setAttribute(this.input.nativeElement, 'spellcheck', 'false');
  }

  protected selectAll(): void {
    this.input.nativeElement.select();
  }
}`),
      steps: [
        'The selector `input[appSelectOnFocus]` makes the directive apply only to `<input>` elements, so `nativeElement` really is an `HTMLInputElement`.',
        'The focus listener lives in `host`, scoped to this element; Angular removes it when the element is destroyed.',
        '`Renderer2` sets an attribute without touching DOM APIs directly. Calling `select()` is a browser-only action, which is fine inside an event that only happens in the browser.',
      ],
    },
    {
      title: 'Composing behavior with host directives',
      goal: 'Give a chip component press feedback and an accessible label from reusable directives.',
      code: ts(`import { Component, Directive, inject, input, signal } from '@angular/core';

@Directive({
  host: {
    '(pointerdown)': 'pressed.set(true)',
    '(pointerup)': 'pressed.set(false)',
    '[class.pressed]': 'pressed()',
  },
})
export class Pressable {
  readonly pressed = signal(false);
}

@Directive({ host: { '[attr.aria-label]': 'ariaText()' } })
export class AriaText {
  readonly ariaText = input<string>();
}

@Component({
  selector: 'app-chip',
  hostDirectives: [Pressable, { directive: AriaText, inputs: ['ariaText: describedAs'] }],
  template: '{{ text() }}{{ press.pressed() ? " (pressed)" : "" }}',
})
export class Chip {
  readonly text = input.required<string>();
  protected readonly press = inject(Pressable);
}

@Component({
  selector: 'app-root',
  imports: [Chip],
  template: '<app-chip text="Vegan" describedAs="Filter: vegan dishes" />',
})
export class App {}`),
      steps: [
        'Directives used only as host directives need no selector: they are never matched in templates.',
        'Angular creates `Pressable` and `AriaText` on each `<app-chip>` host before the `Chip` itself, so `inject(Pressable)` in the component returns that chip’s instance.',
        "`inputs: ['ariaText: describedAs']` exposes the directive’s `ariaText` input as `describedAs` on the chip. Without that entry, binding it from the parent would not compile.",
        '`Pressable` has no exposed inputs or outputs; it only adds behavior.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Forgetting to import the directive',
      text: 'An unmatched attribute is valid HTML, so a missing import often produces no error, only a directive that never runs. When behavior is missing, check `imports` first, then the selector spelling.',
    },
    {
      title: 'Expecting one shared instance',
      text: 'Each matching element gets its own directive instance. State that must be shared across elements belongs in a service or in a parent directive the others inject.',
    },
    {
      title: 'Querying the document from a directive',
      text: '`document.querySelector(...)` reaches outside the host, depends on timing, and fails during server rendering. Use host bindings and listeners for the host itself, and inputs or injection for anything else.',
      wrong: fragment('typescript', "document.querySelector('.price')!.classList.add('flash');"),
      right: fragment('typescript', "host: { '[class.flash]': 'flashing()' }"),
    },
    {
      title: 'Binding a host directive input that was not exposed',
      text: "Inputs and outputs of host directives are not part of the component’s public API by default. List them in the `hostDirectives` entry (`inputs: ['name']`, `outputs: ['name']`) before binding them from a parent.",
    },
    {
      title: 'Injecting a directive that is not above you',
      text: 'A directive can inject another directive or component on its own element or an ancestor element. If none is there, injection fails at run time; place the element inside the provider, or use `inject(Type, { optional: true })` when the parent is truly optional.',
    },
  ],
  api: [
    {
      name: '@Directive',
      signature: "@Directive({ selector: '[appX]', host: { ... }, exportAs?, hostDirectives? })",
      summary: 'Declares an attribute (or structural) directive; standalone by default.',
    },
    {
      name: 'host',
      signature: "{ '(event)': 'handler()', '[prop]': 'expr', 'role': 'button' }",
      summary:
        'Listeners, bindings and static attributes for the host element. `window:` and `document:` targets are allowed for listeners.',
    },
    {
      name: 'ElementRef',
      signature: 'inject(ElementRef).nativeElement',
      summary: 'The host DOM element.',
    },
    {
      name: 'Renderer2',
      signature: 'setStyle, addClass, setAttribute, listen',
      summary: 'Imperative DOM changes that also work outside the browser.',
    },
    {
      name: 'hostDirectives',
      signature: "[Dir, { directive: Dir, inputs: ['a: alias'], outputs: ['b'] }]",
      summary: 'Directives applied to every host of a component or directive, created before it.',
    },
    {
      name: 'TemplateRef, ViewContainerRef',
      summary: 'What a structural directive injects to create and clear embedded views.',
    },
  ],
  patterns: [
    {
      title: 'Coordinated directives through injection',
      text: 'A parent directive can hold shared state, and child directives inject it from the element tree. Element injectors follow the template’s nesting, so each panel finds the accordion that wraps it.',
      code: ts(`import { Directive, computed, inject, input, signal } from '@angular/core';

@Directive({ selector: '[appAccordion]' })
export class Accordion {
  readonly openId = signal<string | null>(null);
}

@Directive({
  selector: '[appAccordionPanel]',
  host: { '(click)': 'toggle()', '[class.open]': 'isOpen()' },
})
export class AccordionPanel {
  readonly appAccordionPanel = input.required<string>();
  private readonly accordion = inject(Accordion);
  protected readonly isOpen = computed(() => this.accordion.openId() === this.appAccordionPanel());

  protected toggle(): void {
    this.accordion.openId.set(this.isOpen() ? null : this.appAccordionPanel());
  }
}`),
    },
    {
      title: 'A small structural directive',
      text: 'Structural directives still have a place for reusable rendering rules. This one renders its template only for a given role; it is used as `<button *appForRole="\'editor\'">Edit</button>`.',
      code: ts(`import { Directive, Injectable, TemplateRef, ViewContainerRef, effect, inject, input, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Session {
  readonly role = signal('viewer');
}

@Directive({ selector: '[appForRole]' })
export class ForRole {
  readonly appForRole = input.required<string>();
  private readonly template = inject(TemplateRef<unknown>);
  private readonly container = inject(ViewContainerRef);
  private readonly session = inject(Session);

  constructor() {
    effect(() => {
      this.container.clear();
      if (this.session.role() === this.appForRole()) {
        this.container.createEmbeddedView(this.template);
      }
    });
  }
}`),
    },
  ],
  docs: [
    doc(
      'Angular: Attribute directives',
      'https://angular.dev/guide/directives/attribute-directives',
    ),
    doc(
      'Angular: Directive composition API',
      'https://angular.dev/guide/directives/directive-composition-api',
    ),
    doc(
      'Angular: Structural directives',
      'https://angular.dev/guide/directives/structural-directives',
    ),
    doc('Angular: Component host elements', 'https://angular.dev/guide/components/host-elements'),
  ],
};

export const templatesLessons: readonly LessonSource[] = [
  standaloneComponents,
  interpolationBinding,
  eventBinding,
  classStyleBinding,
  twoWayBinding,
  ifSwitch,
  forTrack,
  pipes,
  directives,
];
