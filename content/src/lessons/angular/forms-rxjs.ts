import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, html, text, ts } from '../helpers';

export const formsRxjsLessons: readonly LessonSource[] = [
  // ------------------------------------------------------------ Template-driven forms
  {
    skillId: 'ng-template-forms',
    version: 1,
    versions: 'Angular 20 and later (examples use Angular 22)',
    summary:
      'Template-driven forms let directives in the template build the form model from `ngModel` and `name`, which is quick for small, static forms.',
    objectives: [
      'Import `FormsModule` and bind inputs with `ngModel` and a unique `name`.',
      'Read a form’s value, validity and submitted state through `#ref="ngForm"`.',
      'Add validation with attributes such as `required`, `minlength` and `email`.',
      'Handle `ngSubmit` correctly, including for an invalid form.',
      'Explain why template-driven values are untyped and when reactive forms fit better.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'In a template-driven form you do not create form objects yourself. You import `FormsModule`, put `ngModel` on each input, and the directives create the controls for you. `NgForm` attaches itself to every `<form>` element and collects the controls inside it.',
      },
      {
        kind: 'paragraph',
        text: 'Inside a `<form>`, `NgForm` stores each control under the input’s `name` attribute. So the `name` is not decoration: it is the key of the control in the form’s value. A missing `name` is a run-time error, and two inputs with the same `name` share one control.',
      },
      {
        kind: 'code',
        caption:
          'A small feedback form: validation attributes, a reference to the form, and a submit handler.',
        code: ts(`import { Component } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';

@Component({
  selector: 'app-feedback',
  imports: [FormsModule],
  template: \`
    <form #feedback="ngForm" (ngSubmit)="send(feedback)">
      <input name="author" ngModel required minlength="2" #author="ngModel" />
      @if (author.invalid && (author.touched || feedback.submitted)) {
        <p>Please enter at least two characters.</p>
      }
      <textarea name="comment" ngModel required></textarea>
      <button type="submit">Send</button>
    </form>
  \`,
})
export class Feedback {
  send(form: NgForm) {
    if (form.invalid) return;
    console.log(form.value);
    form.resetForm();
  }
}`),
      },
      {
        kind: 'paragraph',
        text: '`#feedback="ngForm"` gives the template the `NgForm` directive (its `exportAs` name), not the plain `<form>` element. In the same way, `#author="ngModel"` exposes one control’s state: `valid`, `invalid`, `touched`, `dirty` and `errors`.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Angular does not stop an invalid form from being submitted. `ngSubmit` fires anyway and `submitted` becomes `true`; checking validity in the handler (or disabling the button) is your job.',
      },
    ],
    concepts: [
      {
        term: '`FormsModule`',
        text: 'The NgModule that declares `NgModel`, `NgForm`, `NgModelGroup` and the validator directives. A standalone component must list it in `imports`, otherwise `ngModel` is an unknown property and strict templates fail to compile.',
      },
      {
        term: '`[(ngModel)]` is two bindings',
        text: 'The banana-in-a-box form is shorthand for an input binding plus an output binding. With only `[ngModel]`, typed text never reaches your property. Two-way binding also accepts a `WritableSignal`: Angular calls `set` on it for you.',
        code: fragment(
          'html',
          `<input [(ngModel)]="title" />
<!-- is the same as -->
<input [ngModel]="title" (ngModelChange)="title = $event" />`,
        ),
      },
      {
        term: '`ngModel` without a binding',
        text: 'A bare `ngModel` attribute still registers a control, starting as an empty string. Its value lives only in the form, which is enough when you read everything from `form.value` on submit.',
      },
      {
        term: '`ngModelGroup`',
        text: 'Groups controls under one key, so the form value gets a nested object. It needs a parent `<form>` (or another group) to register with.',
      },
      {
        term: 'Validation attributes',
        text: '`required`, `minlength`, `maxlength`, `pattern`, `email`, `min` and `max` become validator directives. Length and format validators accept an empty value on purpose, so an optional field can stay blank; only `required` rejects it.',
      },
      {
        term: 'Value accessors decide the type',
        text: 'A plain text input gives the control a string. `type="number"` uses the number value accessor and gives a number, and checkboxes give booleans.',
      },
      {
        term: 'Untyped by design',
        text: '`NgForm.value` and `NgModel.value` are `any`, because the shape only exists in the template. Your own component properties carry the real types.',
      },
    ],
    syntax: [
      {
        title: 'A control inside a form',
        code: fragment('html', '<input name="key" [(ngModel)]="property" required />'),
        text: 'The `name` is the key in `form.value`; the validators are plain attributes.',
      },
      {
        title: 'References to the directives',
        code: fragment(
          'html',
          `<form #f="ngForm" (ngSubmit)="save(f)">        <!-- NgForm -->
<input name="code" ngModel #code="ngModel" />   <!-- NgModel -->`,
        ),
      },
      {
        title: 'Keep a helper input out of the form',
        code: fragment(
          'html',
          '<input name="filter" [(ngModel)]="filter" [ngModelOptions]="{ standalone: true }" />',
        ),
      },
    ],
    examples: [
      {
        title: 'Nested values and a transformed input',
        goal: 'Build a shipping form whose value has a nested address, a numeric field, and a postcode that is always upper case.',
        code: ts(`import { Component, signal } from '@angular/core';
import { JsonPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-shipping',
  imports: [FormsModule, JsonPipe],
  template: \`
    <form #shipping="ngForm">
      <input name="recipient" [(ngModel)]="recipient" />
      <fieldset ngModelGroup="address">
        <input name="street" ngModel />
        <input
          name="postcode"
          [ngModel]="postcode()"
          (ngModelChange)="postcode.set($event.toUpperCase())"
        />
      </fieldset>
      <input type="number" name="parcels" ngModel />
    </form>
    <pre>{{ shipping.value | json }}</pre>
  \`,
})
export class Shipping {
  readonly recipient = signal('');
  readonly postcode = signal('');
}`),
        steps: [
          '`[(ngModel)]="recipient"` binds a signal two ways: typing calls `recipient.set(...)`.',
          '`ngModelGroup="address"` nests its controls, so the form value looks like `{ recipient, address: { street, postcode }, parcels }`.',
          'The postcode uses the split form: `(ngModelChange)` receives the new text, and the handler stores an upper-case copy, which flows back into the input through `[ngModel]`.',
          '`type="number"` makes `parcels` a number in the value; the text inputs stay strings.',
        ],
      },
      {
        title: 'Submitting only valid data',
        goal: 'Send the form value once, and only when the form is valid.',
        code: ts(`import { Component, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';

@Component({
  selector: 'app-newsletter',
  imports: [FormsModule],
  template: \`
    <form #signup="ngForm" (ngSubmit)="join(signup)">
      <input type="email" name="address" ngModel required email />
      <button type="submit" [disabled]="signup.invalid || joined()">Join</button>
    </form>
    @if (joined()) {
      <p>Thanks for joining!</p>
    }
  \`,
})
export class Newsletter {
  readonly joined = signal(false);

  join(form: NgForm) {
    if (form.invalid) return;
    const { address } = form.value as { address: string };
    console.log('subscribing', address);
    this.joined.set(true);
  }
}`),
        steps: [
          '`required` and `email` together make the field mandatory and well formed; `email` alone would accept an empty field.',
          'The button is disabled while the form is invalid, but the handler still checks `form.invalid`: pressing Enter in a field can submit a form too.',
          '`form.value` is `any`, so the handler states the shape it expects with a type assertion before using it.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Leaving out the `name` attribute',
        text: 'Inside a `<form>`, `ngModel` needs a `name` to register with `NgForm`, and Angular throws without one. If an input really should not be part of the form, use `[ngModelOptions]="{ standalone: true }"` instead.',
        wrong: fragment('html', '<form><input [(ngModel)]="nickname" /></form>'),
        right: fragment('html', '<form><input name="nickname" [(ngModel)]="nickname" /></form>'),
      },
      {
        title: 'Reusing a `name`',
        text: 'Two inputs with the same `name` register one shared control, so typing in one changes the other. Give each field its own name, or put repeated fields in separate `ngModelGroup`s.',
      },
      {
        title: 'Expecting `ngSubmit` to wait for a valid form',
        text: 'The event fires for invalid forms too. Check `form.valid` (or `form.invalid`) in the handler before sending anything.',
      },
      {
        title: 'Expecting numbers from a text input',
        text: 'A plain `<input>` always produces a string, even if the user types digits. Use `type="number"` for numeric fields, or convert the value yourself before sending it.',
      },
      {
        title: 'Reading the controls too early',
        text: '`ngModel` registers its control with the form asynchronously, after the view is created. Code in `ngAfterViewInit` that reads `form.controls` or `form.value` sees an empty form; read them in event handlers instead, or use reactive forms when the class must own the model from the start.',
      },
    ],
    api: [
      {
        name: 'FormsModule',
        signature: "imports: [FormsModule] // from '@angular/forms'",
        summary:
          'Provides the template-driven directives: `ngModel`, `ngForm`, `ngModelGroup` and validators.',
      },
      {
        name: 'NgModel',
        signature: '[(ngModel)]="value" name="key" #ctrl="ngModel"',
        summary:
          'Creates a control for one input; exposes `value`, `valid`, `errors`, `touched` and more.',
      },
      {
        name: 'NgForm',
        signature: '<form #f="ngForm" (ngSubmit)="save(f)">',
        summary:
          'Collects the controls of a form; has `value`, `valid`, `submitted` and `resetForm()`.',
      },
      {
        name: 'NgModelGroup',
        signature: '<div ngModelGroup="key">',
        summary: 'Nests the controls inside it under one key of the form value.',
      },
      {
        name: 'ngModelOptions',
        signature: '[ngModelOptions]="{ standalone: true, updateOn: \'blur\' }"',
        summary: 'Keeps a control out of the parent form, or changes when it updates.',
      },
    ],
    patterns: [
      {
        title: 'Small forms stay small',
        text: 'Login boxes, newsletter sign-ups and simple filters are concise with `ngModel`. When a form grows dynamic fields, cross-field rules you want to unit test, or a typed value you pass around, move it to reactive forms or Signal Forms.',
      },
      {
        title: 'Error messages after interaction',
        text: 'Show a message when the control is invalid and either `touched` or the form has been `submitted`. Users are not greeted with red text before they start, and a failed submit still reveals every problem.',
      },
    ],
    docs: [
      doc(
        'Angular: Template-driven forms',
        'https://angular.dev/guide/forms/template-driven-forms',
      ),
      doc('Angular API: NgModel', 'https://angular.dev/api/forms/NgModel'),
      doc('Angular API: NgForm', 'https://angular.dev/api/forms/NgForm'),
    ],
  },

  // ------------------------------------------------------------ Typed reactive forms
  {
    skillId: 'ng-reactive-forms',
    version: 1,
    versions: 'Angular 14 and later for typed forms (examples use Angular 22)',
    summary:
      'Reactive forms keep a typed form model of `FormControl`s and `FormGroup`s in the component class, so the structure and values are checked by TypeScript and testable without a template.',
    objectives: [
      'Create typed `FormControl`s and `FormGroup`s and predict their inferred types.',
      'Use `nonNullable` controls, `fb.nonNullable` or `NonNullableFormBuilder` to keep `null` out of values.',
      'Choose between `value` and `getRawValue()`, and between `setValue` and `patchValue`.',
      'Bind a model with `[formGroup]`, `formControlName` and `[formControl]`, and know which mistakes only fail at run time.',
      'React to changes with `valueChanges` and silence updates with `emitEvent: false`.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'With reactive forms you build the form model yourself, in TypeScript, and then connect it to inputs. `ReactiveFormsModule` provides the directives: `[formGroup]` on the form, `formControlName` for each child, `formGroupName` for nested groups and `[formControl]` for a control that stands alone.',
      },
      {
        kind: 'code',
        caption: 'A profile editor built with the non-nullable form builder.',
        code: ts(`import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-profile-editor',
  imports: [ReactiveFormsModule],
  template: \`
    <form [formGroup]="profile" (ngSubmit)="save()">
      <input formControlName="displayName" />
      <div formGroupName="contact">
        <input formControlName="phone" />
      </div>
      <button type="submit">Save</button>
    </form>
  \`,
})
export class ProfileEditor {
  private readonly fb = inject(NonNullableFormBuilder);

  readonly profile = this.fb.group({
    displayName: '',
    contact: this.fb.group({ phone: '' }),
  });

  save() {
    // { displayName: string; contact: { phone: string } }
    const data = this.profile.getRawValue();
    console.log(data.contact.phone);
  }
}`),
      },
      {
        kind: 'paragraph',
        text: "Types are inferred from the initial values. A control made with `new FormControl('')` is `FormControl<string | null>`: the `| null` is there because `reset()` sets a plain control to `null`. Non-nullable controls reset to their initial value instead, so their type is just `string`.",
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Inject `NonNullableFormBuilder` (or use `inject(FormBuilder).nonNullable`) for most forms. Every control it creates is non-nullable, which removes a whole class of `null` checks and non-null assertions.',
      },
    ],
    concepts: [
      {
        term: 'Inferred control types',
        text: 'The initial value decides the type, plus `null` unless the control is non-nullable. A control that starts as `null` has nothing better to infer from, so give it a type argument: `new FormControl<Date | null>(null)`.',
        code: ts(`import { FormControl } from '@angular/forms';

const nickname = new FormControl('kit'); // FormControl<string | null>
const level = new FormControl(1, { nonNullable: true }); // FormControl<number>
const birthday = new FormControl<Date | null>(null); // FormControl<Date | null>

level.setValue(level.value + 1);
birthday.setValue(new Date(2000, 0, 1));
nickname.setValue(null);`),
      },
      {
        term: '`value` versus `getRawValue()`',
        text: 'A group’s `value` leaves out disabled controls, so its type is a `Partial` of the full shape. `getRawValue()` includes every control, so every key is guaranteed. Use it when a disabled field (an id, a computed total) must still be sent.',
      },
      {
        term: '`setValue` versus `patchValue`',
        text: '`setValue` replaces the whole value: the compiler wants every key, and at run time a missing or unknown key throws. `patchValue` accepts part of the value, updates what matches, recurses into nested groups and ignores keys that are not controls.',
      },
      {
        term: 'Typed access',
        text: "`form.controls.contact.controls.phone` is fully typed and follows renames. `form.get('contact.phone')` takes a string path and returns `AbstractControl | null`, so the compiler cannot help you, and `[formControl]` will not accept it.",
      },
      {
        term: 'Directive names are strings',
        text: '`formControlName="phone"` is looked up at run time. A typo compiles and then throws “Cannot find control”, and a missing `[formGroup]` parent throws as well.',
      },
      {
        term: '`valueChanges`',
        text: 'An observable that emits after each change to the control’s value, but not its current value on subscribe. A group emits once for a `patchValue` that touches several children. Pass `{ emitEvent: false }` to update quietly, for example when loading data.',
      },
      {
        term: 'Value accessors',
        text: 'The form directives talk to elements through a `ControlValueAccessor`. Native inputs, selects and textareas have one; your own component needs to implement the interface before `formControlName` can use it.',
      },
    ],
    syntax: [
      {
        title: 'Building a model',
        code: fragment(
          'typescript',
          `new FormControl(initial, { nonNullable: true, validators: [...] })
new FormGroup({ key: control, nested: new FormGroup({ ... }) })
inject(NonNullableFormBuilder).group({ key: initial, nested: fb.group({ ... }) })`,
        ),
      },
      {
        title: 'Binding it',
        code: fragment(
          'html',
          `<form [formGroup]="form">
  <input formControlName="key" />
  <div formGroupName="nested"><input formControlName="inner" /></div>
</form>
<input [formControl]="standaloneControl" />`,
        ),
      },
    ],
    examples: [
      {
        title: 'What `reset()` puts back',
        goal: 'Compare a nullable and a non-nullable control after a reset.',
        code: ts(
          `import { FormControl } from '@angular/forms';

const coupon = new FormControl('WELCOME');
const seats = new FormControl(2, { nonNullable: true });

seats.setValue(5);
coupon.reset();
seats.reset();

console.log(coupon.value, seats.value, seats.defaultValue);`,
          'null 2 2',
        ),
        steps: [
          '`coupon` is a plain control, so `reset()` empties it to `null`, which is why its type is `string | null`.',
          '`seats` is non-nullable: it remembers its initial value as `defaultValue` and returns to it.',
          'Code that calls `reset()` on a form of plain controls must cope with `null` everywhere; non-nullable controls avoid that.',
        ],
      },
      {
        title: 'Disabled fields and the raw value',
        goal: 'Send a read-only invoice number together with the editable fields.',
        code: ts(
          `import { FormControl, FormGroup } from '@angular/forms';

const invoice = new FormGroup({
  number: new FormControl('INV-42', { nonNullable: true }),
  total: new FormControl(120, { nonNullable: true }),
  note: new FormControl('', { nonNullable: true }),
});
invoice.controls.number.disable();

console.log(JSON.stringify(invoice.value));
console.log(JSON.stringify(invoice.getRawValue()));`,
          `{"total":120,"note":""}
{"number":"INV-42","total":120,"note":""}`,
        ),
        steps: [
          'Disabling `number` keeps it in the model but takes it out of `value`.',
          'That is why the type of `invoice.value` is `Partial<{ number: string; total: number; note: string }>`.',
          '`getRawValue()` includes disabled controls and is typed with every key present: the right call when building a request body.',
        ],
      },
      {
        title: 'Loading server data into a form',
        goal: 'Fill a settings form from an API response that has more fields than the form.',
        code: ts(
          `import { FormControl, FormGroup } from '@angular/forms';

const settings = new FormGroup({
  theme: new FormControl('light', { nonNullable: true }),
  fontSize: new FormControl(14, { nonNullable: true }),
});
const fromServer = { theme: 'dark', fontSize: 16, updatedAt: '2026-01-05' };

settings.patchValue(fromServer);
console.log(JSON.stringify(settings.getRawValue()));

try {
  settings.setValue(fromServer);
} catch {
  console.log('setValue rejected the response');
}`,
          `{"theme":"dark","fontSize":16}
setValue rejected the response`,
        ),
        steps: [
          '`patchValue` sets `theme` and `fontSize` and ignores `updatedAt`, which is not a control.',
          '`setValue(fromServer)` compiles, because an object with extra properties is still assignable, but at run time `setValue` insists that every key has a control, and throws.',
          'Use `patchValue` for data from outside; use `setValue` when you build the exact value yourself.',
        ],
      },
      {
        title: 'Listening to changes',
        goal: 'See which updates `valueChanges` reports.',
        code: ts(
          `import { FormControl } from '@angular/forms';

const volume = new FormControl(5, { nonNullable: true });
volume.valueChanges.subscribe((v) => console.log('changed to', v));

volume.setValue(6);
volume.setValue(7, { emitEvent: false });
volume.setValue(8);
console.log('now', volume.value);`,
          `changed to 6
changed to 8
now 8`,
        ),
        steps: [
          'Subscribing does not replay the current value `5`.',
          'Each `setValue` emits, except the one with `{ emitEvent: false }`, which changes the value silently.',
          'Because the control is non-nullable, `valueChanges` is `Observable<number>`, so `v` needs no `null` check.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Passing `form.get(...)` to `[formControl]`',
        text: '`get` returns `AbstractControl | null`, which strict templates reject for `[formControl]`. Use the typed `controls` property instead.',
        wrong: fragment('html', '<input [formControl]="form.get(\'email\')" />'),
        right: fragment('html', '<input [formControl]="form.controls.email" />'),
      },
      {
        title: 'Hiding `null` with a non-null assertion',
        text: 'Writing `form.value.title!.trim()` silences the compiler, but after `reset()` the value really is `null` and the code crashes. Make the control non-nullable instead, so the type and the run-time value agree.',
      },
      {
        title: 'Starting a control with a bare `null`',
        text: '`new FormControl(null)` is inferred as `FormControl<null>`, which cannot hold anything else. Give the type explicitly: `new FormControl<number | null>(null)`.',
      },
      {
        title: 'Trusting `formControlName` to be checked',
        text: 'The name is a string. A typo, or a `formControlName` without a parent `[formGroup]`, compiles and fails only when the component renders. Keep names close to the model and cover forms with a rendering test.',
      },
      {
        title: 'Importing the wrong module',
        text: '`[formGroup]` and `formControlName` come from `ReactiveFormsModule`. `FormsModule` holds the template-driven directives, and `FormBuilder` is a service you inject, not something a template imports.',
      },
    ],
    api: [
      {
        name: 'FormControl',
        signature:
          'new FormControl<T>(value, { nonNullable?, validators?, asyncValidators?, updateOn? })',
        summary: 'One value with its validation and interaction state.',
      },
      {
        name: 'FormGroup',
        signature: 'new FormGroup({ key: control, ... }, { validators? })',
        summary: 'A fixed set of named controls; `controls` is typed per key.',
      },
      {
        name: 'NonNullableFormBuilder',
        signature: 'inject(NonNullableFormBuilder).group({ key: initial })',
        summary: 'Shorthand for building controls, groups and arrays that are all non-nullable.',
      },
      {
        name: 'getRawValue',
        signature: 'group.getRawValue()',
        summary: 'The full value, including disabled controls, with every key typed as present.',
      },
      {
        name: 'setValue / patchValue',
        signature: 'control.setValue(value, { emitEvent? }) / group.patchValue(partial)',
        summary: '`setValue` needs the exact shape; `patchValue` updates only what it is given.',
      },
      {
        name: 'valueChanges',
        signature: 'control.valueChanges: Observable<T>',
        summary: 'Emits after every value change; does not emit the current value on subscribe.',
      },
    ],
    patterns: [
      {
        title: 'One builder, typed all the way',
        text: 'Build forms with `NonNullableFormBuilder`, read data with `getRawValue()`, and pass that typed object to your service. The form type then documents the request body, and a renamed field breaks the build instead of production.',
      },
      {
        title: 'Edit pages',
        text: 'Create the form with empty defaults, then `patchValue` the loaded entity (often with `{ emitEvent: false }` so change listeners do not treat loading as an edit). `reset()` brings the form back to the defaults for a “new” page.',
      },
    ],
    docs: [
      doc('Angular: Reactive forms', 'https://angular.dev/guide/forms/reactive-forms'),
      doc('Angular: Typed forms', 'https://angular.dev/guide/forms/typed-forms'),
      doc('Angular API: FormGroup', 'https://angular.dev/api/forms/FormGroup'),
    ],
  },

  // ------------------------------------------------------------ Validators
  {
    skillId: 'ng-validators',
    version: 1,
    versions: 'Angular 14 and later (examples use Angular 22)',
    summary:
      'Validators turn a control’s value into an errors object, or `null`; built-in, custom, cross-field and async validators all follow that one contract.',
    objectives: [
      'Apply built-in validators and tell validator functions from validator factories.',
      'Read `errors`, `hasError` and `getError`, including the details built-in errors carry.',
      'Write a typed custom `ValidatorFn` and a validator factory.',
      'Validate several fields together with a group validator and show its error from the group.',
      'Add async validators, explain the `PENDING` status and change validators at run time.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A validator is a function that receives a control and returns `null` when the value is acceptable, or an object describing what is wrong. Angular runs every validator of a control on each value change, merges the objects into `control.errors`, and sets the status to `VALID` or `INVALID`.',
      },
      {
        kind: 'code',
        caption: 'Built-in validators and the errors they report.',
        code: ts(
          `import { FormControl, Validators } from '@angular/forms';

const username = new FormControl('jo', [
  Validators.required,
  Validators.minLength(3),
  Validators.maxLength(12),
]);
console.log(JSON.stringify(username.errors));

username.setValue('jordan');
console.log(username.errors, username.valid);`,
          `{"minlength":{"requiredLength":3,"actualLength":2}}
null true`,
        ),
      },
      {
        kind: 'paragraph',
        text: 'Notice the shape: one key per failing validator, with details where they are useful. The keys are lower case (`minlength`, `maxlength`) even though the factories are camel case. When everything passes, `errors` is `null`, not an empty object.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: "Most built-in validators accept an empty value: `email`, `pattern`, `min`, `max`, `minLength` and `maxLength` all pass for `''` or `null`. That keeps optional fields optional. Add `Validators.required` when a field must be filled in.",
      },
    ],
    concepts: [
      {
        term: 'Functions and factories',
        text: '`Validators.required`, `Validators.requiredTrue` and `Validators.email` are validators themselves. `min`, `max`, `minLength`, `maxLength` and `pattern` are factories: you call them with a limit and they return a validator.',
      },
      {
        term: 'Reading errors',
        text: "`hasError('min')` answers yes or no; `getError('min')` returns the details, such as `{ min: 1, actual: 0 }`. Templates usually pick one message per error key.",
      },
      {
        term: '`pattern` and anchors',
        text: 'A string pattern is wrapped in `^` and `$`, so it must match the whole value. A `RegExp` is used exactly as written, so `/[a-z]+/` matches any value that contains a letter. Anchor regular expressions yourself.',
      },
      {
        term: 'Custom validators',
        text: 'A `ValidatorFn` is `(control: AbstractControl) => ValidationErrors | null`, synchronous. Return `null` for success; any object, even `{}`, counts as an error. A factory that takes settings returns a `ValidatorFn`.',
      },
      {
        term: 'Cross-field validation',
        text: 'A validator attached to a `FormGroup` sees all its children. Its errors are stored on the group, so read them with `group.hasError(...)`, not on a child. Any child change revalidates the group.',
      },
      {
        term: 'Async validators',
        text: 'Async validators go in `asyncValidators` and return an observable or promise of `ValidationErrors | null`. They run only when all sync validators pass, and while they run the status is `PENDING`. The observable must complete (an HTTP call does).',
      },
      {
        term: 'Changing validators',
        text: '`addValidators`, `removeValidators`, `setValidators` and `clearValidators` only change the list. The status is recalculated on the next value change or when you call `updateValueAndValidity()`.',
      },
    ],
    syntax: [
      {
        title: 'Attaching validators',
        code: fragment(
          'typescript',
          `new FormControl('', [Validators.required, Validators.maxLength(40)])
new FormControl('', { validators: [...], asyncValidators: [...], updateOn: 'blur' })
new FormGroup({ ... }, { validators: groupValidator })`,
        ),
      },
      {
        title: 'The validator contract',
        code: fragment(
          'typescript',
          'const check: ValidatorFn = (control) => (isOk(control.value) ? null : { errorKey: details });',
        ),
      },
    ],
    examples: [
      {
        title: 'A validator factory and a group rule',
        goal: 'Require budgets in steps of 50, and require the low budget to be at most the high one.',
        code: ts(
          `import { AbstractControl, FormControl, FormGroup, ValidationErrors, ValidatorFn } from '@angular/forms';

function multipleOf(step: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value as number | null;
    if (value === null) return null;
    return value % step === 0 ? null : { multipleOf: { step, actual: value } };
  };
}

const orderedRange: ValidatorFn = (group) => {
  const { low, high } = group.value as { low: number; high: number };
  return low <= high ? null : { orderedRange: true };
};

const budget = new FormGroup(
  {
    low: new FormControl(500, { nonNullable: true, validators: multipleOf(50) }),
    high: new FormControl(300, { nonNullable: true, validators: multipleOf(50) }),
  },
  { validators: orderedRange },
);
console.log(budget.hasError('orderedRange'), budget.controls.high.valid);

budget.controls.high.setValue(825);
console.log(budget.hasError('orderedRange'), JSON.stringify(budget.controls.high.errors));`,
          `true true
false {"multipleOf":{"step":50,"actual":825}}`,
        ),
        steps: [
          '`multipleOf(50)` is a factory: it captures `step` and returns the actual validator, the same shape as `Validators.minLength(3)`.',
          'It returns `null` for an empty value, like the built-ins, and an error with details otherwise.',
          'The range rule lives on the group. At first `500 > 300`, so the group has the error while `high` itself is valid.',
          'Setting `high` to 825 revalidates the control and its parent: the range is fine now, but 825 is not a multiple of 50.',
        ],
      },
      {
        title: 'Async validation and the `PENDING` status',
        goal: 'Check whether a URL slug is free, and watch the status while the answer is outstanding.',
        code: ts(
          `import { AbstractControl, FormControl, ValidationErrors, Validators } from '@angular/forms';
import { Observable, Subject, map, take } from 'rxjs';

const checked: string[] = [];
const serverAnswer = new Subject<boolean>();

const slugIsFree = (control: AbstractControl): Observable<ValidationErrors | null> => {
  checked.push(String(control.value));
  return serverAnswer.pipe(
    take(1),
    map((taken) => (taken ? { slugTaken: true } : null)),
  );
};

const slug = new FormControl('', {
  validators: [Validators.required],
  asyncValidators: [slugIsFree],
});
console.log(slug.status, checked.length);

slug.setValue('spring-sale');
console.log(slug.status, checked.join());

serverAnswer.next(true);
console.log(slug.status, slug.hasError('slugTaken'));`,
          `INVALID 0
PENDING spring-sale
INVALID true`,
        ),
        steps: [
          'A `Subject` stands in for the server so the sample controls exactly when the answer arrives.',
          'The empty start value fails `required`, so the async validator is not even called: no request for an empty field.',
          'After `setValue`, the sync validators pass, the async one starts, and the status is `PENDING` until it answers.',
          'When the answer arrives, its error is stored like any other, and the control becomes `INVALID`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Returning a boolean or an empty object',
        text: 'A validator reports errors as an object and success as `null`. A boolean does not type-check, and `{}` type-checks but makes the control permanently invalid.',
        wrong: fragment(
          'typescript',
          "const noSpaces = (c: AbstractControl) => !String(c.value).includes(' ');",
        ),
        right: fragment(
          'typescript',
          "const noSpaces = (c: AbstractControl) => (String(c.value).includes(' ') ? { spaces: true } : null);",
        ),
      },
      {
        title: 'Putting an async validator in `validators`',
        text: '`ValidationErrors` allows any values, so a function returning an observable still compiles as a sync validator. At run time the observable object itself counts as an error. Async validators belong in `asyncValidators`.',
      },
      {
        title: 'Relying on `email` or `pattern` for a mandatory field',
        text: 'Format validators let empty values through. A field that must be filled in needs `Validators.required` as well.',
      },
      {
        title: 'Reading a group error on a child',
        text: "`form.controls.confirm.hasError('mismatch')` stays false when the validator is on the group. Read `form.hasError('mismatch')`, or have the group validator call `setErrors` on the child if the message must sit there.",
      },
      {
        title: 'Changing validators without revalidating',
        text: 'After `addValidators` or `setValidators`, the old status remains until the value changes. Call `updateValueAndValidity()` right after changing the list.',
        right: fragment(
          'typescript',
          `vatNumber.addValidators(Validators.required);
vatNumber.updateValueAndValidity();`,
        ),
      },
    ],
    api: [
      {
        name: 'Validators',
        signature:
          'required, requiredTrue, email, min(n), max(n), minLength(n), maxLength(n), pattern(p)',
        summary: 'The built-in validators; also `nullValidator`, `compose` and `composeAsync`.',
      },
      {
        name: 'ValidatorFn',
        signature: '(control: AbstractControl) => ValidationErrors | null',
        summary: 'The type of a synchronous validator.',
      },
      {
        name: 'AsyncValidatorFn',
        signature:
          '(control) => Observable<ValidationErrors | null> | Promise<ValidationErrors | null>',
        summary: 'The type of an async validator; runs after the sync validators pass.',
      },
      {
        name: 'hasError / getError',
        signature: "control.hasError('key', path?) / control.getError('key', path?)",
        summary: 'Check for an error, or read its details, on the control or a descendant.',
      },
      {
        name: 'updateValueAndValidity',
        signature: 'control.updateValueAndValidity({ onlySelf?, emitEvent? })',
        summary: 'Recalculates value and status, for example after changing validators.',
      },
    ],
    patterns: [
      {
        title: 'Validator libraries',
        text: 'Keep reusable validators and factories in one file of plain functions. They need no Angular setup to test: create a `FormControl` with the value and assert on `errors`.',
      },
      {
        title: 'Fewer server checks',
        text: "Create controls with async validators using `updateOn: 'blur'`, so the server is asked when the user leaves the field instead of on every keystroke, or debounce inside the validator with `timer(300).pipe(switchMap(...))`.",
      },
    ],
    docs: [
      doc('Angular: Validating form input', 'https://angular.dev/guide/forms/form-validation'),
      doc('Angular API: Validators', 'https://angular.dev/api/forms/Validators'),
      doc('Angular API: ValidatorFn', 'https://angular.dev/api/forms/ValidatorFn'),
    ],
  },

  // ------------------------------------------------------------ Form state
  {
    skillId: 'ng-form-state',
    version: 1,
    versions: 'Angular 18 and later for `events` (examples use Angular 22)',
    summary:
      'Every control tracks whether the user changed it, visited it and whether it is valid, pending or disabled; good forms use those flags to show errors and control submission.',
    objectives: [
      'Explain `pristine`/`dirty`, `untouched`/`touched` and the four statuses.',
      'Show error messages at the right moment and reveal them all on submit with `markAllAsTouched`.',
      'Disable and enable controls from the class, and predict the effect on the parent’s value and validity.',
      'Reset a form and predict the values and flags afterwards.',
      'Guard a submit button correctly while async validation is pending.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Alongside its value, every control keeps interaction flags and a status. `dirty` means the user changed the value in the UI; `touched` means the user left the field (a `blur`). Code that calls `setValue` changes neither flag: they record what the user did.',
      },
      {
        kind: 'paragraph',
        text: '`status` is one of `VALID`, `INVALID`, `PENDING` (an async validator is running) or `DISABLED`. The `valid` and `invalid` booleans are only true for their own status, so they are not opposites: a pending or disabled control is neither valid nor invalid.',
      },
      {
        kind: 'code',
        caption:
          'A contact form that shows errors after interaction and reveals all of them on submit.',
        code: ts(`import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

@Component({
  selector: 'app-contact',
  imports: [ReactiveFormsModule],
  template: \`
    <form [formGroup]="contact" (ngSubmit)="send()">
      <input formControlName="email" />
      @if (contact.controls.email.invalid && contact.controls.email.touched) {
        <p>Enter a valid email address.</p>
      }
      <button type="submit" [disabled]="contact.pending">Send</button>
    </form>
  \`,
})
export class Contact {
  readonly contact = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
  });

  send() {
    if (!this.contact.valid) {
      this.contact.markAllAsTouched();
      return;
    }
    console.log('sending', this.contact.getRawValue().email);
    this.contact.reset();
  }
}`),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Checking `!form.valid` in the submit handler covers both `INVALID` and `PENDING`. Checking `form.invalid` would let a form through while its async check is still running.',
      },
    ],
    concepts: [
      {
        term: 'Interaction flags',
        text: '`pristine`/`dirty` follow value edits made through the UI; `untouched`/`touched` follow blur events. Call `markAsDirty()` or `markAsTouched()` yourself when code should count as interaction.',
      },
      {
        term: '`markAsTouched` versus `markAllAsTouched`',
        text: '`markAsTouched()` marks the control and its ancestors, not its children. `markAllAsTouched()` walks the whole subtree, which is what a submit handler needs to reveal every error.',
      },
      {
        term: 'Disabled controls',
        text: 'A disabled control has status `DISABLED`, skips validation, and no longer counts for its parent: it is left out of the parent’s `value` and cannot make it invalid. `enable()` revalidates it.',
      },
      {
        term: 'Reset',
        text: '`reset()` marks controls pristine and untouched and restores values: `null` for plain controls, the initial value for non-nullable ones. `reset(value)` uses the values you pass. It does not change which controls are disabled.',
      },
      {
        term: '`updateOn`',
        text: "By default a control updates on every input event. With `updateOn: 'blur'` the value (and validation, and `dirty`) only changes when the field loses focus; `'submit'` waits for the form submit.",
      },
      {
        term: 'Unified `events`',
        text: '`control.events` emits typed objects: `ValueChangeEvent`, `StatusChangeEvent`, `PristineChangeEvent`, `TouchedChangeEvent`, plus `FormSubmittedEvent` and `FormResetEvent` from the form directive. Unlike `valueChanges`, it also reports touched and pristine changes.',
      },
      {
        term: 'Directive flags can be `null`',
        text: 'On `NgForm`, `NgModel` and `FormGroupDirective`, `valid` and friends are `boolean | null`, because the directive may not have a control yet. On a `FormControl` they are plain booleans.',
      },
    ],
    examples: [
      {
        title: 'What code changes and what it does not',
        goal: 'Predict the flags after programmatic changes and after marking a nested form.',
        code: ts(
          `import { FormControl, FormGroup, Validators } from '@angular/forms';

const booking = new FormGroup({
  guest: new FormControl('', { nonNullable: true, validators: Validators.required }),
  stay: new FormGroup({ nights: new FormControl(1, { nonNullable: true }) }),
});

booking.controls.guest.setValue('Lin');
console.log(booking.dirty, booking.controls.guest.dirty);

booking.markAsTouched();
console.log(booking.touched, booking.controls.stay.controls.nights.touched);

booking.markAllAsTouched();
console.log(booking.controls.stay.controls.nights.touched);`,
          `false false
true false
true`,
        ),
        steps: [
          '`setValue` changes the value but is not a user edit, so nothing becomes dirty.',
          '`markAsTouched()` on the group marks the group (and its ancestors), not the controls inside it.',
          '`markAllAsTouched()` reaches the nested `nights` control as well.',
        ],
      },
      {
        title: 'Disabling, status and reset',
        goal: 'Follow a coupon field that is disabled and a form that is reset.',
        code: ts(
          `import { FormControl, FormGroup, Validators } from '@angular/forms';

const order = new FormGroup({
  coupon: new FormControl('', { nonNullable: true, validators: Validators.required }),
  quantity: new FormControl(2, { nonNullable: true }),
});
console.log(order.status);

const coupon = order.controls.coupon;
coupon.disable();
console.log(order.status, coupon.status, coupon.valid, coupon.invalid);

order.controls.quantity.setValue(5);
order.controls.quantity.markAsDirty();
order.reset();
console.log(order.controls.quantity.value, order.dirty, coupon.disabled);`,
          `INVALID
VALID DISABLED false false
2 false true`,
        ),
        steps: [
          'The empty required coupon makes the whole form `INVALID`.',
          'Once disabled, the coupon is skipped: the form becomes `VALID`, and the coupon is neither valid nor invalid.',
          '`reset()` puts the non-nullable quantity back to its initial `2` and clears `dirty`.',
          'Reset leaves the disabled state alone: the coupon is still disabled.',
        ],
      },
      {
        title: 'Watching interaction with `events`',
        goal: 'Log value and touched changes from one stream.',
        code: ts(
          `import { FormControl, TouchedChangeEvent, ValueChangeEvent } from '@angular/forms';

const city = new FormControl('', { nonNullable: true });
city.events.subscribe((event) => {
  if (event instanceof ValueChangeEvent) console.log('value', event.value);
  if (event instanceof TouchedChangeEvent) console.log('touched', event.touched);
});

city.setValue('Kyoto');
city.markAsTouched();`,
          `value Kyoto
touched true`,
        ),
        steps: [
          '`events` emits instances of event classes; `instanceof` narrows each one to its type.',
          '`setValue` produces a value event (and a status event, which this subscriber ignores).',
          '`markAsTouched()` produces a touched event, something `valueChanges` and `statusChanges` never report.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Showing errors before the user did anything',
        text: 'A required field is invalid from the start, which is correct. Showing the message on `invalid` alone puts red text on a fresh form. Also require `touched` (or a submitted flag), and call `markAllAsTouched()` on a failed submit.',
      },
      {
        title: 'Binding `[disabled]` on a reactive input',
        text: 'With reactive forms the control owns the disabled state. A `[disabled]` attribute only changes the DOM (and Angular warns about it), so `value` and validity no longer match the screen. Call `disable()` and `enable()` from the class, for example from an `effect`.',
        wrong: fragment('html', '<input formControlName="vat" [disabled]="isPrivateCustomer()" />'),
        right: fragment(
          'typescript',
          `effect(() => {
  const vat = this.form.controls.vat;
  if (this.isPrivateCustomer()) vat.disable();
  else vat.enable();
});`,
        ),
      },
      {
        title: 'Treating `invalid` as “not valid”',
        text: 'While an async validator runs, the status is `PENDING`: `invalid` is false, and a button guarded by `[disabled]="form.invalid"` is clickable. Use `!form.valid` (or also check `form.pending`).',
      },
      {
        title: 'Comparing `status` with lower-case strings',
        text: "`status` is typed as `'VALID' | 'INVALID' | 'PENDING' | 'DISABLED'`, so `status === 'pending'` is a compile error. Use the upper-case literals or the `pending` boolean.",
      },
      {
        title: 'Expecting `setValue` to mark the form dirty',
        text: 'Unsaved-changes warnings based on `dirty` ignore values set by code. Call `markAsDirty()` when a programmatic change should count, for example after the user picks a template that fills several fields.',
      },
    ],
    api: [
      {
        name: 'dirty / touched / status',
        signature: 'control.dirty, control.touched, control.status, control.pending',
        summary: 'Interaction flags and validation status of a control or group.',
      },
      {
        name: 'markAllAsTouched',
        signature: 'form.markAllAsTouched()',
        summary: 'Marks every control in the tree as touched, to reveal all errors.',
      },
      {
        name: 'disable / enable',
        signature: 'control.disable({ emitEvent? }) / control.enable()',
        summary: 'Takes a control out of validation and its parent’s value, or puts it back.',
      },
      {
        name: 'reset',
        signature: 'form.reset(value?, { emitEvent? })',
        summary: 'Restores values (or the ones passed) and clears dirty and touched.',
      },
      {
        name: 'events',
        signature: 'control.events: Observable<ControlEvent>',
        summary: 'Typed value, status, pristine, touched, submit and reset events in one stream.',
      },
    ],
    patterns: [
      {
        title: 'The submit handler',
        text: 'If `!form.valid`, call `markAllAsTouched()` and stop. Otherwise read `getRawValue()`, send it, and on success `reset()` (or `markAsPristine()` if the form stays filled in). While saving, disable the button with a `saving` signal so a second click cannot send twice.',
      },
      {
        title: 'Unsaved-changes guard',
        text: 'A route `canDeactivate` guard can ask for confirmation when `form.dirty` is true. Mark the form pristine after a successful save so leaving the page is quiet again.',
      },
    ],
    docs: [
      doc('Angular: Reactive forms', 'https://angular.dev/guide/forms/reactive-forms'),
      doc('Angular API: AbstractControl', 'https://angular.dev/api/forms/AbstractControl'),
      doc('Angular: Validating form input', 'https://angular.dev/guide/forms/form-validation'),
    ],
  },

  // ------------------------------------------------------------ FormArray
  {
    skillId: 'ng-form-arrays',
    version: 1,
    versions: 'Angular 14 and later for typed arrays (examples use Angular 22)',
    summary:
      '`FormArray` holds a variable-length list of controls of one kind, so users can add and remove rows such as order lines, phone numbers or guests at run time.',
    objectives: [
      'Choose between `FormGroup`, `FormArray` and `FormRecord` for a piece of data.',
      'Add, insert, remove and read items with `push`, `insert`, `removeAt`, `at` and `clear`.',
      'Render an array of controls or groups with `formArrayName`, `[formControlName]` and `[formGroupName]`.',
      'Load data of a different length into an array by rebuilding its items first.',
      'Validate the list as a whole, for example “at least one item”.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Use a `FormGroup` when the fields are known and named, and a `FormArray` when the user decides how many there are. Every item is a full control (or a group of controls) with its own value, validation and state, and the array’s value is the list of the items’ values.',
      },
      {
        kind: 'code',
        caption: 'Order lines: a FormArray of FormGroups, with a factory for new rows.',
        code: ts(`import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

@Component({
  selector: 'app-order-lines',
  imports: [ReactiveFormsModule],
  template: \`
    <form [formGroup]="order">
      <div formArrayName="lines">
        @for (line of order.controls.lines.controls; track line) {
          <div [formGroupName]="$index">
            <input formControlName="sku" />
            <input type="number" formControlName="quantity" />
            <button type="button" (click)="removeLine($index)">Remove</button>
          </div>
        }
      </div>
      <button type="button" (click)="addLine()">Add line</button>
      <p>{{ order.controls.lines.length }} lines, {{ totalItems() }} items</p>
    </form>
  \`,
})
export class OrderLines {
  private readonly fb = inject(NonNullableFormBuilder);

  readonly order = this.fb.group({
    lines: this.fb.array([this.newLine()], Validators.required),
  });

  newLine(sku = '', quantity = 1) {
    return this.fb.group({
      sku: [sku, Validators.required],
      quantity: [quantity, Validators.min(1)],
    });
  }

  addLine() {
    this.order.controls.lines.push(this.newLine());
  }

  removeLine(index: number) {
    this.order.controls.lines.removeAt(index);
  }

  totalItems() {
    return this.order.controls.lines.getRawValue().reduce((sum, line) => sum + line.quantity, 0);
  }
}`),
      },
      {
        kind: 'paragraph',
        text: 'In the template, `formArrayName` makes the array the parent, and children are addressed by position: `[formGroupName]="$index"` for a row group, or `[formControlName]="$index"` for a simple control. The brackets matter, because the index is a number expression, not the text `$index`.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Track rows by the control object (`track line`), not by `$index`. When a row is removed, each view then stays with its own control, including any local state such as an expanded panel.',
      },
    ],
    concepts: [
      {
        term: 'List operations',
        text: '`push(control)` appends, `insert(i, control)` places at an index, `removeAt(i)` deletes, `at(i)` reads (negative indexes count from the end), `clear()` empties, and `length` counts. The array object stays the same, so template bindings keep working.',
      },
      {
        term: 'Typed items',
        text: 'A `FormArray<FormControl<string>>` only accepts controls of that type, and `at(i)` returns the typed item. With group items, a factory such as `newLine()` keeps every row the same shape, and a row missing a field does not compile.',
      },
      {
        term: 'Values of an array',
        text: '`value` is an array of the items’ values (each group item’s value is a `Partial`, because disabled children are left out). `getRawValue()` gives the full item types.',
      },
      {
        term: 'Structure before values',
        text: '`setValue` and `patchValue` never add or remove items. `setValue` needs exactly one value per item and throws otherwise; `patchValue` updates the items it has values for. To load a list of a different length, rebuild the items first.',
      },
      {
        term: 'Validating the list',
        text: 'An array is invalid when any item is invalid, or when a validator on the array fails. For “at least one item”, use `Validators.required` on the array: `minLength(1)` lets an empty array pass, like all length validators do with empty values.',
      },
      {
        term: '`FormRecord`',
        text: 'For named entries whose names are only known at run time (feature flags from the server, one checkbox per role), use `FormRecord<FormControl<boolean>>` and `addControl(name, control)`. An array would lose the names.',
        code: ts(`import { FormControl, FormRecord } from '@angular/forms';

const permissions = new FormRecord<FormControl<boolean>>({});
for (const role of ['editor', 'reviewer']) {
  permissions.addControl(role, new FormControl(false, { nonNullable: true }));
}
const chosen: { [role: string]: boolean } = permissions.getRawValue();`),
      },
    ],
    syntax: [
      {
        title: 'An array of simple controls in a template',
        code: fragment(
          'html',
          `<div formArrayName="phones">
  @for (phone of form.controls.phones.controls; track phone) {
    <input [formControlName]="$index" />
  }
</div>`,
        ),
      },
      {
        title: 'An array that is not inside a group',
        code: fragment('html', '<div [formArray]="tags"> ... </div>'),
        text: 'Use `[formArray]` to bind a standalone `FormArray` field; `formArrayName` needs a parent `[formGroup]`.',
      },
    ],
    examples: [
      {
        title: 'List operations step by step',
        goal: 'Build a route of stops and predict the result of each operation.',
        code: ts(
          `import { FormArray, FormControl } from '@angular/forms';

const stop = (city: string) => new FormControl(city, { nonNullable: true });
const route = new FormArray([stop('Lyon'), stop('Turin')]);

route.insert(0, stop('Paris'));
route.push(stop('Milan'));
route.removeAt(2);

console.log(route.length, route.value.join(' > '), route.at(-1).value);`,
          '3 Paris > Lyon > Milan Milan',
        ),
        steps: [
          '`insert(0, ...)` puts Paris first: Paris, Lyon, Turin.',
          '`push` appends Milan: Paris, Lyon, Turin, Milan.',
          '`removeAt(2)` removes the item at index 2, Turin.',
          '`at(-1)` counts from the end and returns the last control, Milan.',
        ],
      },
      {
        title: 'Loading lines from the server',
        goal: 'Show an order with three saved lines in a form that starts with one empty line.',
        code: ts(
          `import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';

interface Line {
  sku: string;
  quantity: number;
}

const newLine = (line: Line = { sku: '', quantity: 1 }) =>
  new FormGroup({
    sku: new FormControl(line.sku, { nonNullable: true }),
    quantity: new FormControl(line.quantity, { nonNullable: true, validators: Validators.min(1) }),
  });

const lines = new FormArray([newLine()]);
const saved: Line[] = [
  { sku: 'TEA-1', quantity: 2 },
  { sku: 'MUG-3', quantity: 1 },
  { sku: 'JAR-7', quantity: 4 },
];

lines.patchValue(saved);
console.log(lines.length, lines.at(0).controls.sku.value);

lines.clear();
for (const line of saved) lines.push(newLine(line));
console.log(lines.length, lines.getRawValue().map((l) => l.sku).join());`,
          `1 TEA-1
3 TEA-1,MUG-3,JAR-7`,
        ),
        steps: [
          '`patchValue` only fills the items that exist: the single row receives the first line and the other two are dropped.',
          'Rebuilding fixes it: `clear()` empties the array, then one group per saved line is pushed.',
          'Using the same `newLine` factory for empty and loaded rows keeps every row the same shape, validators included.',
        ],
      },
      {
        title: 'At least one guest',
        goal: 'Make a guest list invalid while it is empty, and see how item validity counts.',
        code: ts(
          `import { FormArray, FormControl, Validators } from '@angular/forms';

const guest = (name: string) =>
  new FormControl(name, { nonNullable: true, validators: Validators.required });

const guests = new FormArray<FormControl<string>>([], Validators.required);
const loose = new FormArray<FormControl<string>>([], Validators.minLength(1));
console.log(guests.valid, loose.valid);

guests.push(guest(''));
console.log(guests.valid);

guests.at(0).setValue('Noor');
console.log(guests.valid);`,
          `false true
false
true`,
        ),
        steps: [
          '`Validators.required` on the array fails for an empty list; `minLength(1)` treats the empty list as an empty value and lets it pass.',
          'Adding a guest with an empty name satisfies the array’s own rule, but the invalid item makes the array invalid.',
          'Once the item is valid, the array is valid.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using `formArrayName` without a parent group',
        text: '`formArrayName` looks the name up in a parent `[formGroup]` and throws when there is none. Bind an array that is a component field directly with `[formArray]`.',
      },
      {
        title: 'Writing `formControlName="$index"`',
        text: 'Without brackets, the attribute is the literal text `$index`, and no control has that name. Bind it: `[formControlName]="$index"` (and `[formGroupName]="$index"` for group rows).',
      },
      {
        title: 'Expecting `patchValue` or `setValue` to resize the array',
        text: 'Values only fill existing items. `setValue` with fewer or more values than items throws; `patchValue` silently ignores the extra ones. Rebuild the items to match the data first.',
      },
      {
        title: 'Tracking rows by index',
        text: 'With `track $index`, removing the first row reuses its view for the next control, so per-row view state appears to jump. Track the control object instead.',
      },
      {
        title: 'Building rows by hand in several places',
        text: 'A row created inline in `addLine()` can drift from the rows created when loading data (a missing field, a missing validator). Typed arrays catch a missing field; a single factory function catches the rest.',
      },
    ],
    api: [
      {
        name: 'FormArray',
        signature: 'new FormArray<TControl>(controls, validators?)',
        summary: 'An ordered list of controls of one type.',
      },
      {
        name: 'push / insert / removeAt / clear',
        signature: 'array.push(c), array.insert(i, c), array.removeAt(i), array.clear()',
        summary: 'Change the list; each call revalidates the array.',
      },
      {
        name: 'at / length / controls',
        signature: 'array.at(i), array.length, array.controls',
        summary: 'Read items; `at` accepts negative indexes, `controls` feeds `@for`.',
      },
      {
        name: 'formArrayName / [formArray]',
        signature: '<div formArrayName="key"> or <div [formArray]="array">',
        summary: 'Makes an array the parent of the controls inside the element.',
      },
      {
        name: 'FormRecord',
        signature: 'new FormRecord<TControl>({}); record.addControl(name, control)',
        summary: 'A group with string keys known only at run time, all of one control type.',
      },
    ],
    patterns: [
      {
        title: 'Repeating sections',
        text: 'Addresses, phone numbers, invoice lines, survey answers: give the component a `newItem()` factory, `add` and `remove` methods, and render `array.controls` with `@for ... track item`.',
      },
      {
        title: 'Totals from the rows',
        text: 'Derive totals from `getRawValue()` of the array (or from `valueChanges` with `toSignal`) instead of storing them in a control, so they can never disagree with the rows.',
      },
    ],
    docs: [
      doc('Angular API: FormArray', 'https://angular.dev/api/forms/FormArray'),
      doc('Angular: Reactive forms', 'https://angular.dev/guide/forms/reactive-forms'),
      doc('Angular API: FormRecord', 'https://angular.dev/api/forms/FormRecord'),
    ],
  },

  // ------------------------------------------------------------ Signal Forms
  {
    skillId: 'ng-signal-forms',
    version: 1,
    versions: 'Angular 22 and later (Signal Forms are stable since 22.0)',
    summary:
      'Signal Forms build a typed field tree over a signal that holds your data; values, validity and interaction state are all signals, and rules are declared in a schema function.',
    objectives: [
      'Create a form with `form(model, schema)` and bind inputs with the `[formField]` directive.',
      'Read field state (`value`, `valid`, `errors`, `touched`, `dirty`, `disabled`) as signals.',
      'Declare rules with `required`, `email`, `minLength`, `min` and `validate`, including conditional and cross-field rules.',
      'Submit with `submit()` and attach server errors to fields.',
      'Explain how Signal Forms differ from reactive forms: no `null` by default and no values dropped for disabled fields.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Signal Forms, from `@angular/forms/signals`, start from your data. You keep the values in a `WritableSignal`, pass it to `form()`, and get back a field tree with the same shape as the data. Editing an input writes into the model signal; setting the model updates the inputs. There is no separate form value to copy back.',
      },
      {
        kind: 'code',
        caption:
          'A sign-up form: a model signal, a schema with rules, and inputs bound with `[formField]`.',
        code: ts(`import { Component, signal } from '@angular/core';
import { FormField, email, form, min, minLength, required } from '@angular/forms/signals';

interface SignupModel {
  handle: string;
  email: string;
  age: number;
}

@Component({
  selector: 'app-signup',
  imports: [FormField],
  template: \`
    <input [formField]="signup.handle" />
    @if (signup.handle().touched() && signup.handle().invalid()) {
      @for (error of signup.handle().errors(); track error.kind) {
        <p>{{ error.message }}</p>
      }
    }
    <input type="email" [formField]="signup.email" />
    <input type="number" [formField]="signup.age" />
    <p>Ready: {{ signup().valid() }}</p>
  \`,
})
export class Signup {
  readonly account = signal<SignupModel>({ handle: '', email: '', age: 18 });

  readonly signup = form(this.account, (path) => {
    required(path.handle, { message: 'Pick a handle' });
    minLength(path.handle, 3, { message: 'At least 3 characters' });
    required(path.email);
    email(path.email);
    min(path.age, 13);
  });
}`),
      },
      {
        kind: 'paragraph',
        text: 'Two kinds of call appear here. `signup.handle` (no parentheses) is the field, which is what `[formField]` wants. `signup.handle()` (called) returns the field’s state, whose properties are signals: `signup.handle().value()`, `.valid()`, `.errors()`, `.touched()`. The root works the same way: `signup()` is the state of the whole form.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: '`form()` creates signals and effects that need an injector, so call it in a field initializer or constructor, where an injection context exists. In a method or at module level it throws `NG0203`, unless you pass `{ injector }` in the options.',
      },
    ],
    concepts: [
      {
        term: 'The model is the source of truth',
        text: 'The form keeps no copy of the data. `field().value` is a `WritableSignal` that reads and writes the matching part of the model, so `model.set(...)` is how you load data; there is no `setValue` or `patchValue`.',
      },
      {
        term: 'Types come from the model',
        text: 'A field of a `string` property has a `WritableSignal<string>` value: nothing adds `null`. If a field may be empty, say so in the model type, for example `age: number | null`. A typo such as `signup.hande` is a compile error in strict templates.',
      },
      {
        term: 'Schema rules',
        text: 'Rules are functions called on a path inside the schema function: `required(path.x)`, `email(path.x)`, `minLength(path.x, 8)`, `min(path.n, 1)`, `pattern(path.x, /.../)`. Each failure adds an entry with a `kind` (and optional `message`) to `errors()`. Like reactive validators, format and length rules skip empty values.',
      },
      {
        term: 'Reactive conditions',
        text: 'Most rules accept `when`, a function of the field context. `({ valueOf }) => valueOf(path.company)` reads another field, and the rule turns on and off as that value changes. `disabled`, `hidden` and `readonly` take the same `when` option.',
      },
      {
        term: 'Custom and cross-field rules',
        text: '`validate(path, ctx => ...)` returns `null` or `undefined` for success, or an error object with a `kind`. Inside, `ctx.value()` is this field’s value and `ctx.valueOf(otherPath)` reads another field, which also makes the rule rerun when that field changes.',
      },
      {
        term: 'Field state',
        text: 'Each field has `value`, `valid`, `invalid`, `errors`, `pending`, `touched`, `dirty`, `disabled`, `hidden`, `readonly` and `required` signals, plus `markAsTouched()`, `markAsDirty()` and `reset()`. A parent is invalid, touched or dirty when a child is.',
      },
      {
        term: 'Disabled fields keep their value',
        text: 'A disabled field does not count for validation, but its value stays in the model, because the model is just your data. There is no `getRawValue()` to remember.',
      },
    ],
    syntax: [
      {
        title: 'Create and bind',
        code: fragment(
          'typescript',
          `readonly model = signal({ title: '', pages: 0 });
readonly book = form(this.model, (p) => { required(p.title); min(p.pages, 1); });
// template: <input [formField]="book.title" />   imports: [FormField]`,
        ),
      },
      {
        title: 'Read state',
        code: fragment(
          'typescript',
          `book.title().value()     // current value (WritableSignal)
book.title().errors()    // [{ kind: 'required', ... }]
book().valid()           // the whole form`,
        ),
      },
    ],
    examples: [
      {
        title: 'Conditional and cross-field rules',
        goal: 'Require a VAT number only for business customers, and make the second email match the first.',
        code: ts(`import { Component, signal } from '@angular/core';
import { FormField, form, required, validate } from '@angular/forms/signals';

@Component({
  selector: 'app-billing',
  imports: [FormField],
  template: \`
    <label><input type="checkbox" [formField]="billing.business" /> Business</label>
    <input [formField]="billing.vatId" />
    <input [formField]="billing.email" />
    <input [formField]="billing.repeatEmail" />
    @if (billing.repeatEmail().invalid()) {
      <p>The addresses differ.</p>
    }
  \`,
})
export class Billing {
  readonly data = signal({ business: false, vatId: '', email: '', repeatEmail: '' });

  readonly billing = form(this.data, (p) => {
    required(p.vatId, { when: ({ valueOf }) => valueOf(p.business) });
    validate(p.repeatEmail, ({ value, valueOf }) =>
      value() === valueOf(p.email) ? null : { kind: 'emailMismatch' },
    );
  });
}`),
        steps: [
          'While `business` is `false`, the `when` condition is false, so the empty `vatId` is valid. Ticking the checkbox makes it required at once, and `billing.vatId().required()` becomes `true`.',
          'The mismatch rule is attached to `repeatEmail`, so the error appears on that field, which is where the message belongs.',
          'Because the rule reads `valueOf(p.email)`, editing the first address revalidates the second one automatically.',
          'The checkbox binds a boolean field; the directive picks the right behavior for each input type.',
        ],
      },
      {
        title: 'Submitting and server errors',
        goal: 'Save a username, mark everything touched on an invalid attempt, and show a “taken” error from the server on the field.',
        code: ts(`import { Component, inject, Injectable, signal } from '@angular/core';
import { FormField, form, required, submit } from '@angular/forms/signals';

@Injectable({ providedIn: 'root' })
export class AccountApi {
  async claim(name: string): Promise<'ok' | 'taken'> {
    return name === 'admin' ? 'taken' : 'ok';
  }
}

@Component({
  selector: 'app-claim-name',
  imports: [FormField],
  template: \`
    <form (submit)="$event.preventDefault(); save()">
      <input [formField]="claim.username" />
      @for (error of claim.username().errors(); track error.kind) {
        <p>{{ error.kind === 'taken' ? 'That name is taken' : 'A name is required' }}</p>
      }
      <button type="submit" [disabled]="claim().submitting()">Claim</button>
    </form>
  \`,
})
export class ClaimName {
  private readonly api = inject(AccountApi);
  readonly model = signal({ username: '' });
  readonly claim = form(this.model, (p) => required(p.username));

  async save() {
    const ok = await submit(this.claim, async (field) => {
      const result = await this.api.claim(field().value().username);
      return result === 'taken' ? { kind: 'taken', fieldTree: field.username } : undefined;
    });
    console.log(ok ? 'claimed' : 'not claimed');
  }
}`),
        steps: [
          '`submit` first marks every field touched, so all messages become visible.',
          'If the form is invalid, the action is skipped and the promise resolves to `false`.',
          'Otherwise the action runs (with `submitting()` true meanwhile). Returning nothing means success.',
          'Returning an error with a `fieldTree` attaches it to that field, so the server’s “taken” shows up in `username().errors()` next to the client-side errors, and `submit` resolves to `false`.',
        ],
      },
      {
        title: 'Lists of items',
        goal: 'Validate every item of an array field with one schema.',
        code: ts(`import { Component, signal } from '@angular/core';
import { FormField, applyEach, form, min, required } from '@angular/forms/signals';

interface Ticket {
  holder: string;
  quantity: number;
}

@Component({
  selector: 'app-tickets',
  imports: [FormField],
  template: \`
    @for (ticket of tickets.items; track $index) {
      <input [formField]="ticket.holder" />
      <input type="number" [formField]="ticket.quantity" />
    }
    <button (click)="add()">Add ticket</button>
  \`,
})
export class Tickets {
  readonly model = signal<{ items: Ticket[] }>({ items: [{ holder: '', quantity: 1 }] });

  readonly tickets = form(this.model, (p) => {
    applyEach(p.items, (item) => {
      required(item.holder);
      min(item.quantity, 1);
    });
  });

  add() {
    this.model.update((m) => ({ items: [...m.items, { holder: '', quantity: 1 }] }));
  }
}`),
        steps: [
          'An array in the model becomes an array of fields: `tickets.items` can be iterated, and `tickets.items[0]` is the first item’s field tree.',
          '`applyEach` applies the item schema to every element, including items added later.',
          'Adding an item is a plain model update; the field tree follows the model.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Calling `form()` outside an injection context',
        text: 'A form created in a click handler, `ngOnInit` or at module level throws `NG0203`. Create it as a field, or pass an injected `Injector` as `{ injector }`.',
      },
      {
        title: 'Using reactive-forms bindings',
        text: '`formControlName` and `[formControl]` belong to `ReactiveFormsModule`. Signal Forms use the `FormField` directive, imported in the component, with the `[formField]` input.',
        wrong: fragment('html', '<input formControlName="handle" />'),
        right: fragment('html', '<input [formField]="signup.handle" />'),
      },
      {
        title: 'Reading state from the field instead of its state',
        text: 'The field (`signup.handle`) is not itself the state. Call it first: `signup.handle().valid()`, not `signup.handle.valid()`.',
      },
      {
        title: 'Putting `null` into a field typed without it',
        text: 'If the model says `age: number`, then `age().value.set(null)` does not compile. Decide nullability where the data is declared: `signal<{ age: number | null }>(...)`.',
      },
      {
        title: 'Expecting disabled fields to disappear from the value',
        text: 'Unlike reactive forms, a disabled field’s value stays in the model and in `form().value()`. If the server must not receive it, leave it out when building the request.',
      },
    ],
    api: [
      {
        name: 'form',
        signature: 'form(model: WritableSignal<T>, schema?, options?): FieldTree<T>',
        summary: 'Creates the field tree over a model signal; needs an injection context.',
      },
      {
        name: 'FormField',
        signature: '<input [formField]="tree.path" />',
        summary:
          'Binds an element (or a custom control) to a field: value, touched and attributes.',
      },
      {
        name: 'required / email / minLength / min / pattern',
        signature: 'required(path, { when?, message? }); minLength(path, n)',
        summary: 'Built-in rules; each failure adds an error with a `kind` to `errors()`.',
      },
      {
        name: 'validate',
        signature: 'validate(path, ({ value, valueOf }) => error | null | undefined)',
        summary: 'A custom synchronous rule; `valueOf` reads other fields reactively.',
      },
      {
        name: 'disabled / hidden / readonly',
        signature: 'disabled(path, { when: ctx => boolean })',
        summary: 'Field state rules; disabled and hidden fields do not count for validity.',
      },
      {
        name: 'applyEach',
        signature: 'applyEach(path.items, (item) => { ... })',
        summary: 'Applies a schema to every item of an array field.',
      },
      {
        name: 'submit',
        signature: 'submit(tree, async (field) => errors | undefined): Promise<boolean>',
        summary: 'Marks all touched, runs the action if valid, attaches returned errors.',
      },
    ],
    patterns: [
      {
        title: 'Forms that feed computed state',
        text: 'Because the model is a signal, a `computed` can derive a price preview or a summary straight from it, without `valueChanges` or `toSignal`.',
      },
      {
        title: 'Reusable schemas',
        text: 'Wrap rules for a shared shape (an address, a date range) in `schema<Address>((p) => { ... })` and add them to any form with `apply(path.address, addressSchema)`.',
      },
    ],
    docs: [
      doc('Angular: Signal Forms overview', 'https://angular.dev/guide/forms/signals/overview'),
      doc('Angular: Signal Forms validation', 'https://angular.dev/guide/forms/signals/validation'),
      doc('Angular API: form', 'https://angular.dev/api/forms/signals/form'),
    ],
  },

  // ------------------------------------------------------------ RxJS basics
  {
    skillId: 'ng-rxjs-basics',
    version: 1,
    versions: 'RxJS 7.8 with Angular 20 and later',
    summary:
      'An observable is a lazy stream of values over time; knowing when it starts, what each subscriber receives and when it stops is the base of every RxJS pattern in Angular.',
    objectives: [
      'Explain that observables are lazy and that a cold observable runs once per subscriber.',
      'Predict the order of values from synchronous sources, promises and operators.',
      'Transform streams with `map`, `filter` and `tap`, and describe the complete and error contract.',
      'Choose between `Subject`, `BehaviorSubject` and `ReplaySubject` and expose them with `asObservable()`.',
      'End subscriptions correctly with `unsubscribe`, `take` and `finalize`, and spot the ones that leak.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'An `Observable` is a description of work that produces values. Nothing happens when you create one; the producer function runs when someone calls `subscribe`, and it runs again for every new subscriber. That is called cold, and it is why subscribing twice to an `HttpClient` call sends two requests, and subscribing zero times sends none.',
      },
      {
        kind: 'code',
        caption: 'Lazy and cold: the producer runs on subscribe, once per subscriber.',
        code: ts(
          `import { Observable } from 'rxjs';

let runs = 0;
const ticket$ = new Observable<string>((subscriber) => {
  runs++;
  subscriber.next('ticket #' + runs);
  subscriber.complete();
});

console.log('runs before subscribing:', runs);
ticket$.subscribe((t) => console.log('first subscriber got', t));
ticket$.subscribe((t) => console.log('second subscriber got', t));`,
          `runs before subscribing: 0
first subscriber got ticket #1
second subscriber got ticket #2`,
        ),
      },
      {
        kind: 'paragraph',
        text: 'A subscriber can receive three kinds of notification: any number of `next` values, then at most one ending, either `complete` or `error`. After the ending nothing else arrives. An exception thrown inside an operator becomes an `error` notification and ends the stream too.',
      },
      {
        kind: 'paragraph',
        text: 'Operators are functions you pass to `pipe`. Each value travels through the whole pipe before the next one starts: `map` transforms it, `filter` decides whether it continues, and `tap` runs a side effect (such as logging) and passes the value on unchanged.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'By convention, names of observables end in `$` (`orders$`). It is only a naming habit, but it makes it obvious which values must be subscribed to.',
      },
    ],
    concepts: [
      {
        term: 'Synchronous or not',
        text: 'An observable emits synchronously if its producer does: `of(...)` and `from([...])` deliver every value inside the `subscribe` call. Values from a promise always arrive later, in a microtask, even when the promise is already resolved.',
        code: ts(
          `import { from, of } from 'rxjs';

from(Promise.resolve('from a promise')).subscribe((v) => console.log(v));
of('from of').subscribe((v) => console.log(v));
console.log('end of script');`,
          `from of
end of script
from a promise`,
        ),
      },
      {
        term: 'Promises are eager, observables are lazy',
        text: 'A promise starts its work when it is created, and every `then` shares that one result. An observable starts per subscription. That makes observables easy to retry and cancel, and easy to forget to start.',
      },
      {
        term: 'Subjects are hot',
        text: 'A `Subject` is both an observable and an observer: you push values with `next`, and every current subscriber receives them. A late subscriber misses earlier values. `BehaviorSubject` stores the current value and gives it to new subscribers; `ReplaySubject(n)` replays the last `n` values.',
      },
      {
        term: '`asObservable()`',
        text: 'Services keep a subject private and expose `subject.asObservable()`. Consumers can subscribe, but only the service can call `next`.',
      },
      {
        term: 'Ending a subscription',
        text: '`subscription.unsubscribe()` stops delivery without calling the `complete` handler. `take(n)` completes the stream after `n` values. `finalize(fn)` runs on complete, error and unsubscribe alike, so cleanup belongs there.',
      },
      {
        term: 'Which subscriptions leak',
        text: 'Streams that complete on their own (`of`, an HTTP request) clean up by themselves. Streams that never complete (`interval`, `fromEvent`, a subject in a root service, `valueChanges`) keep the subscriber, and everything it references, alive until you end the subscription.',
      },
    ],
    syntax: [
      {
        title: 'Subscribe with an observer',
        code: fragment(
          'typescript',
          `source$.pipe(op1(), op2()).subscribe({
  next: (value) => { ... },
  error: (err) => { ... },
  complete: () => { ... },
});`,
        ),
      },
      {
        title: 'Expose state from a service',
        code: fragment(
          'typescript',
          `private readonly items = new BehaviorSubject<Item[]>([]);
readonly items$ = this.items.asObservable();`,
        ),
      },
    ],
    examples: [
      {
        title: 'One value at a time through the pipe',
        goal: 'Trace values through `tap`, `filter` and `map`.',
        code: ts(
          `import { filter, map, of, tap } from 'rxjs';

of(12, 7, 30)
  .pipe(
    tap((n) => console.log('in', n)),
    filter((n) => n >= 10),
    map((n) => n / 2),
  )
  .subscribe({
    next: (n) => console.log('out', n),
    complete: () => console.log('done'),
  });`,
          `in 12
out 6
in 7
in 30
out 15
done`,
        ),
        steps: [
          '`12` passes the filter, is halved and reaches the subscriber before `7` even starts.',
          '`7` is logged by `tap` and then stopped by `filter`.',
          '`of` completes after its last value, so the `complete` handler runs at the end.',
        ],
      },
      {
        title: 'Three subjects, one late subscriber',
        goal: 'Compare what a subscriber receives when it arrives after two values were pushed.',
        code: ts(
          `import { BehaviorSubject, ReplaySubject, Subject } from 'rxjs';

const plain = new Subject<string>();
const current = new BehaviorSubject('draft');
const recent = new ReplaySubject<string>(2);

for (const status of ['saved', 'published']) {
  plain.next(status);
  current.next(status);
  recent.next(status);
}

plain.subscribe((v) => console.log('Subject:', v));
current.subscribe((v) => console.log('BehaviorSubject:', v));
recent.subscribe((v) => console.log('ReplaySubject:', v));`,
          `BehaviorSubject: published
ReplaySubject: saved
ReplaySubject: published`,
        ),
        steps: [
          'The plain `Subject` keeps nothing, so its late subscriber receives no value at all.',
          'The `BehaviorSubject` always has a current value (it started as `draft`) and hands the latest one to every new subscriber.',
          '`ReplaySubject(2)` buffers the last two values and replays both.',
        ],
      },
      {
        title: 'Stopping a stream three ways',
        goal: 'See the difference between `unsubscribe`, `take` and `finalize`.',
        code: ts(
          `import { Subject, finalize, take } from 'rxjs';

const ticks = new Subject<number>();

const first = ticks.pipe(finalize(() => console.log('A cleanup'))).subscribe({
  next: (n) => console.log('A', n),
  complete: () => console.log('A complete'),
});
ticks.pipe(take(2)).subscribe({
  next: (n) => console.log('B', n),
  complete: () => console.log('B complete'),
});

ticks.next(1);
first.unsubscribe();
ticks.next(2);
ticks.next(3);`,
          `A 1
B 1
A cleanup
B 2
B complete`,
        ),
        steps: [
          'Both subscribers receive `1`.',
          '`unsubscribe()` stops A: `finalize` runs its cleanup, but A’s `complete` handler is never called.',
          '`take(2)` lets B see `2`, then completes the stream on its own; `3` reaches nobody.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Forgetting to subscribe',
        text: '`this.http.post(url, body)` alone sends nothing: the request is made per subscription. Subscribe (or use the `async` pipe, `toSignal`, or a flattening operator in a pipeline that is subscribed).',
      },
      {
        title: 'Subscribing twice to the same request',
        text: 'Two `async` pipes on one HTTP observable, or two `subscribe` calls, make two requests. Subscribe once (`@if (order$ | async; as order)`) or share the result with `shareReplay(1)`.',
      },
      {
        title: 'Using a plain `Subject` for state',
        text: 'A component that subscribes after the value was pushed never sees it. State that late readers need belongs in a `BehaviorSubject` (or a signal).',
      },
      {
        title: 'Transforming values in `tap`',
        text: 'The return value of `tap` is ignored and values pass through unchanged. Use `map` to produce new values; keep `tap` for logging and other side effects.',
        wrong: fragment('typescript', 'prices$.pipe(tap((p) => p * 1.2))'),
        right: fragment('typescript', 'prices$.pipe(map((p) => p * 1.2))'),
      },
      {
        title: 'Leaving endless subscriptions open',
        text: 'A component that subscribes to `interval` or a service subject and never unsubscribes keeps running after it is destroyed, and repeats its work each time it is created again. Use the `async` pipe, `toSignal` or `takeUntilDestroyed`.',
      },
    ],
    api: [
      {
        name: 'Observable',
        signature: 'new Observable<T>((subscriber) => { ... })',
        summary: 'A lazy producer of values; runs per subscription.',
      },
      {
        name: 'of / from',
        signature: 'of(a, b, c) / from(arrayOrPromiseOrIterable)',
        summary: 'Create observables from values, arrays, promises and iterables.',
      },
      {
        name: 'map / filter / tap',
        signature: 'map(v => w), filter(v => boolean), tap(v => sideEffect)',
        summary: 'Transform, select, and observe values without changing them.',
      },
      {
        name: 'Subject / BehaviorSubject / ReplaySubject',
        signature: 'new BehaviorSubject<T>(initial); subject.next(v)',
        summary: 'Hot, multicast sources you push values into.',
      },
      {
        name: 'take / finalize',
        signature: 'take(n), finalize(() => cleanup())',
        summary: 'Complete after n values; run cleanup however the subscription ends.',
      },
    ],
    patterns: [
      {
        title: 'A small store in a service',
        text: 'A root service holds a private `BehaviorSubject`, exposes `asObservable()`, and offers methods that compute the next state and call `next`. Components read it with the `async` pipe or `toSignal`, which subscribe and unsubscribe for them. (Signals now cover most of this; the pattern is still common in existing code.)',
      },
      {
        title: 'HTTP calls',
        text: '`HttpClient` methods return cold observables that emit once and complete. Nothing is sent until something subscribes, and the request is canceled if the subscriber unsubscribes before the response arrives.',
      },
    ],
    docs: [
      doc('RxJS documentation', 'https://rxjs.dev/'),
      doc('Angular: Making HTTP requests', 'https://angular.dev/guide/http/making-requests'),
      doc(
        'MDN: Using promises',
        'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises',
      ),
    ],
  },

  // ------------------------------------------------------------ Flattening operators
  {
    skillId: 'ng-rxjs-flattening',
    version: 1,
    versions: 'RxJS 7.8 with Angular 20 and later',
    summary:
      '`switchMap`, `mergeMap`, `concatMap` and `exhaustMap` turn each value into an inner observable, such as an HTTP request, and differ only in what they do when a new value arrives while one is still running.',
    objectives: [
      'Explain why `map` with a function that returns an observable needs a flattening operator.',
      'Describe how `switchMap`, `mergeMap`, `concatMap` and `exhaustMap` treat overlapping inner observables.',
      'Pick the operator for searches, independent uploads, ordered saves and double-click protection.',
      'Replace nested subscriptions with one flattened pipeline.',
      'Know that canceling a request in the browser does not undo work on the server.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Many streams map values to other streams: a selected id to a request for that record, a click to a save. If you use `map` for that, you get an observable of observables, and nothing subscribes to the inner ones, so no request is ever sent. A flattening operator subscribes to each inner observable for you and emits its values.',
      },
      {
        kind: 'paragraph',
        text: 'The four operators agree on that, and disagree on one question: a new value arrives while the previous inner observable is still running. What now?',
      },
      {
        kind: 'list',
        items: [
          '`switchMap`: cancel the running one and switch to the new one. Only the latest matters.',
          '`mergeMap`: run them side by side. Results arrive in whatever order they finish.',
          '`concatMap`: queue the new one and start it when the running one completes. Order is kept, nothing is lost.',
          '`exhaustMap`: ignore the new value while one is running. The first one wins.',
        ],
      },
      {
        kind: 'code',
        caption:
          'Two saves, a and b, with b’s response arriving first. Subjects stand in for the server, so the timing is exact.',
        code: ts(
          `import { Observable, OperatorFunction, Subject, concatMap, exhaustMap, mergeMap, switchMap } from 'rxjs';

type Flatten = (project: (id: string) => Observable<string>) => OperatorFunction<string, string>;

function trace(label: string, flatten: Flatten) {
  const clicks = new Subject<string>();
  const open = new Map<string, Subject<string>>();
  const log: string[] = [];

  const save = (id: string) => {
    log.push('start ' + id);
    const response = new Subject<string>();
    open.set(id, response);
    return response;
  };
  const respond = (id: string) => {
    const response = open.get(id);
    open.delete(id);
    response?.next('saved ' + id);
    response?.complete();
  };

  clicks.pipe(flatten(save)).subscribe((result) => log.push(result));
  clicks.next('a');
  clicks.next('b');
  respond('b');
  respond('a');
  respond('b');
  console.log(label + ': ' + log.join(', '));
}

trace('switchMap', (save) => switchMap(save));
trace('mergeMap', (save) => mergeMap(save));
trace('concatMap', (save) => concatMap(save));
trace('exhaustMap', (save) => exhaustMap(save));`,
          `switchMap: start a, start b, saved b
mergeMap: start a, start b, saved b, saved a
concatMap: start a, saved a, start b, saved b
exhaustMap: start a, saved a`,
        ),
      },
      {
        kind: 'paragraph',
        text: 'Read each line as a timeline. `switchMap` starts b and drops a, so a’s late answer is never seen. `mergeMap` keeps both and reports them in finishing order, b first. `concatMap` does not even start b until a has completed. `exhaustMap` never starts b at all.',
      },
    ],
    concepts: [
      {
        term: 'Inner and outer observables',
        text: 'The outer observable is the source (clicks, ids, terms). The function you pass returns an inner observable per value. Flattening operators also accept promises and arrays as inner values.',
      },
      {
        term: 'Cancellation is client-side',
        text: '`switchMap` unsubscribes from the previous inner observable, which aborts an HTTP request in the browser. The server may already have received and processed it. That is fine for reads and dangerous for writes.',
      },
      {
        term: 'Limiting concurrency',
        text: '`mergeMap(fn, 3)` runs at most three inner observables at once and queues the rest. With a limit of 1 it behaves like `concatMap`.',
      },
      {
        term: 'One subscription owns everything',
        text: 'With a flattening operator, the outer subscription also owns the inner ones: unsubscribing (or `takeUntilDestroyed`) stops both. A `subscribe` inside a `subscribe` callback creates independent subscriptions that nothing will ever stop.',
      },
    ],
    syntax: [
      {
        title: 'The shape of all four',
        code: fragment(
          'typescript',
          `source$.pipe(switchMap((value) => request(value)))
source$.pipe(mergeMap((value) => request(value), maxConcurrent))`,
        ),
      },
    ],
    examples: [
      {
        title: 'Double-click protection',
        goal: 'Place an order once, even if the button is clicked twice before the server answers.',
        code: ts(`import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, exhaustMap } from 'rxjs';

@Component({
  selector: 'app-checkout',
  template: \`
    <button (click)="placeOrder.next()">Place order</button>
    <p>{{ status() }}</p>
  \`,
})
export class Checkout {
  private readonly http = inject(HttpClient);
  protected readonly placeOrder = new Subject<void>();
  protected readonly status = signal('Ready');

  constructor() {
    this.placeOrder
      .pipe(
        exhaustMap(() => this.http.post<{ id: string }>('/api/orders', { cart: 'current' })),
        takeUntilDestroyed(),
      )
      .subscribe((order) => this.status.set('Order ' + order.id + ' placed'));
  }
}`),
        steps: [
          'Clicks are pushed into a `Subject`, which turns them into a stream the pipeline can reason about.',
          '`exhaustMap` starts the POST for the first click and ignores clicks until that request completes, so a double click places one order.',
          '`concatMap` would be wrong here: it would queue the second click and send a second order.',
          '`takeUntilDestroyed()` comes last, so the whole pipeline, inner request included, stops with the component.',
        ],
      },
      {
        title: 'Replacing a nested subscribe',
        goal: 'Load the record for the current route id without races or leaks.',
        code: ts(`import { HttpClient } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map, switchMap } from 'rxjs';

interface Invoice {
  id: string;
  total: number;
}

@Component({
  selector: 'app-invoice',
  template: '<p>{{ invoice()?.total }}</p>',
})
export class InvoicePage {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);

  readonly invoice = toSignal(
    this.route.paramMap.pipe(
      map((params) => params.get('id') ?? ''),
      switchMap((id) => this.http.get<Invoice>('/api/invoices/' + id)),
    ),
  );
}`),
        steps: [
          'The nested version, `paramMap.subscribe(p => http.get(...).subscribe(...))`, lets a slow response for an old id arrive last and win, and the inner subscriptions are never cleaned up.',
          '`switchMap` cancels the request for the previous id when the route changes, so only the current invoice can be shown.',
          '`toSignal` owns the single subscription and ends it when the component is destroyed.',
        ],
      },
      {
        title: 'Saves in order, uploads in parallel',
        goal: 'Pick operators for an autosave queue and a batch of independent uploads.',
        code: ts(`import { Observable, Subject, concatMap, from, mergeMap } from 'rxjs';

declare function saveDraft(text: string): Observable<void>;
declare function upload(file: File): Observable<string>;

const edits = new Subject<string>();
edits.pipe(concatMap((text) => saveDraft(text))).subscribe();

export function uploadAll(files: File[]): Observable<string> {
  return from(files).pipe(mergeMap((file) => upload(file), 3));
}`),
        steps: [
          'Every edit must be saved, and the server must apply them in order: `concatMap` queues each save behind the previous one.',
          'Uploads do not depend on each other, so `mergeMap` runs them in parallel.',
          'The limit of 3 keeps the browser from opening dozens of connections for a large batch.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using `map` where a flattening operator is needed',
        text: '`ids$.pipe(map((id) => this.http.get(...)))` emits observables, not data, and no request is sent. The type gives it away: `Observable<Observable<T>>`.',
        wrong: fragment('typescript', 'ids$.pipe(map((id) => this.api.load(id)))'),
        right: fragment('typescript', 'ids$.pipe(switchMap((id) => this.api.load(id)))'),
      },
      {
        title: 'Nesting subscriptions',
        text: 'Inner subscriptions created in a `subscribe` callback race each other and outlive the outer one. Flatten with an operator so one subscription owns the whole flow.',
      },
      {
        title: 'Using `switchMap` for writes',
        text: 'A canceled POST or DELETE may still have been processed by the server, so the user cannot tell what happened. Use `exhaustMap` to ignore repeats, `concatMap` to queue them, or `mergeMap` for independent commands such as deleting several rows.',
      },
      {
        title: 'Using `mergeMap` for “latest wins” reads',
        text: 'With overlapping requests, an older response can arrive after a newer one and overwrite it. For searches and selections, use `switchMap`.',
      },
      {
        title: 'Using `exhaustMap` where nothing may be lost',
        text: '`exhaustMap` drops values that arrive during a running request. For autosave, that silently loses edits; `concatMap` keeps them.',
      },
    ],
    api: [
      {
        name: 'switchMap',
        signature: 'switchMap((value) => inner$)',
        summary: 'Cancels the running inner observable when a new value arrives.',
      },
      {
        name: 'mergeMap',
        signature: 'mergeMap((value) => inner$, concurrent?)',
        summary: 'Runs inner observables in parallel, optionally limited.',
      },
      {
        name: 'concatMap',
        signature: 'concatMap((value) => inner$)',
        summary: 'Runs inner observables one after another, in order.',
      },
      {
        name: 'exhaustMap',
        signature: 'exhaustMap((value) => inner$)',
        summary: 'Ignores new values while an inner observable is running.',
      },
    ],
    patterns: [
      {
        title: 'A rule of thumb',
        text: 'Reads where only the latest matters: `switchMap`. Writes that must not repeat: `exhaustMap`. Writes that must all happen in order: `concatMap`. Independent work that can overlap: `mergeMap`.',
      },
    ],
    docs: [
      doc('RxJS documentation', 'https://rxjs.dev/'),
      doc('Angular: Making HTTP requests', 'https://angular.dev/guide/http/making-requests'),
      doc(
        'MDN: AbortController',
        'https://developer.mozilla.org/en-US/docs/Web/API/AbortController',
      ),
    ],
  },

  // ------------------------------------------------------------ Search streams
  {
    skillId: 'ng-rxjs-search',
    version: 1,
    versions: 'RxJS 7.8 with Angular 20 and later',
    summary:
      'A typeahead is the classic RxJS pipeline: wait for a pause in typing, skip repeats and short terms, drop outdated requests, and survive failed ones.',
    objectives: [
      'Build a search pipeline from `valueChanges` with `debounceTime`, `distinctUntilChanged`, `filter` and `switchMap`.',
      'Explain the order of the operators and why it matters.',
      'Normalize terms before comparing them, and know that `distinctUntilChanged` compares with `===`.',
      'Place `catchError` on the inner request so one failure does not end the search box.',
      'Show the results in a template with `toSignal` and an initial value.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Typing “lisbon” produces six input events. Sending six requests wastes the server’s time, and because responses can arrive out of order, the screen might end with the results for “lis”. A search pipeline fixes both, one operator per problem.',
      },
      {
        kind: 'code',
        caption: 'A city search: each operator handles one problem.',
        code: ts(`import { Component, Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Observable, catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class CityApi {
  private readonly cities = ['Lisbon', 'Lima', 'Linz', 'Lyon'];
  search(term: string): Observable<string[]> {
    return of(this.cities.filter((c) => c.toLowerCase().startsWith(term)));
  }
}

@Component({
  selector: 'app-city-search',
  imports: [ReactiveFormsModule],
  template: \`
    <input [formControl]="query" placeholder="City" />
    <ul>
      @for (city of cities(); track city) {
        <li>{{ city }}</li>
      } @empty {
        <li>No cities</li>
      }
    </ul>
  \`,
})
export class CitySearch {
  private readonly api = inject(CityApi);
  readonly query = new FormControl('', { nonNullable: true });

  readonly cities = toSignal(
    this.query.valueChanges.pipe(
      map((q) => q.trim().toLowerCase()),
      debounceTime(250),
      distinctUntilChanged(),
      switchMap((q) =>
        q.length < 2 ? of([]) : this.api.search(q).pipe(catchError(() => of([]))),
      ),
    ),
    { initialValue: [] },
  );
}`),
      },
      {
        kind: 'list',
        items: [
          '`map` normalizes the term, so “Lima ” and “lima” count as the same search.',
          '`debounceTime(250)` waits until 250 ms pass without a new value, then emits only the latest term.',
          '`distinctUntilChanged()` skips a term equal to the previous one (typing a letter and deleting it again).',
          '`switchMap` cancels the request for an outdated term, so an old response can never overwrite newer results.',
          '`catchError` on the inner request turns a failure into an empty list for that one search.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'A non-nullable control makes `valueChanges` an `Observable<string>`. With a plain control it is `Observable<string | null>` (because `reset()` sets `null`), and the pipeline would need a null check first.',
      },
    ],
    concepts: [
      {
        term: '`debounceTime` versus `throttleTime`',
        text: 'Debouncing waits for silence: every new value restarts the timer, so a burst of keystrokes becomes one term. Throttling emits regularly while values keep coming, which suits scroll or resize events, not search.',
        code: text(`keystrokes:   l--i--s----------b--o--n---------->
debounce(250):  ...........lis..............lisbon
              (each key restarts the 250 ms wait)`),
      },
      {
        term: '`distinctUntilChanged` compares neighbors',
        text: 'It compares each value with the previous emitted one, using `===`. Repeats further back still pass, and two objects with the same content are different. Pass a comparator for objects, or map to a string first.',
      },
      {
        term: 'Order of operators',
        text: 'Each operator only sees what the earlier ones let through. Normalize before `distinctUntilChanged`, and filter short terms before the request, never after it, or the expensive call is still made.',
      },
      {
        term: 'Errors end streams',
        text: 'An error that reaches the outer pipeline ends it for good: the search box stops working until the component is recreated. A `catchError` inside `switchMap`, on the request, only ends that inner request.',
      },
      {
        term: 'Short terms: filter or switch to empty',
        text: '`filter((q) => q.length >= 2)` blocks the request but leaves the previous results on screen. Mapping short terms to `of([])` inside `switchMap`, as in the sample above, also clears the list and cancels a pending request.',
      },
    ],
    examples: [
      {
        title: 'Normalizing before comparing',
        goal: 'Avoid repeat searches for terms that differ only in case or spaces.',
        code: ts(
          `import { distinctUntilChanged, map, of } from 'rxjs';

of('Paris', 'paris ', 'Parma', 'parma', 'Paris')
  .pipe(
    map((q) => q.trim().toLowerCase()),
    distinctUntilChanged(),
  )
  .subscribe((q) => console.log('search', q));`,
          `search paris
search parma
search paris`,
        ),
        steps: [
          'After `map`, the first two terms are both `paris`, so the second is skipped.',
          'The same happens for the two spellings of `parma`.',
          'The last `paris` differs from the `parma` just before it, so it passes: `distinctUntilChanged` only looks at the previous value.',
        ],
      },
      {
        title: 'Where `catchError` goes',
        goal: 'Compare a pipeline that catches errors on the request with one that catches them at the end.',
        code: ts(
          `import { Observable, Subject, catchError, of, switchMap, throwError } from 'rxjs';

const lookup = (q: string): Observable<string> =>
  q.includes('!') ? throwError(() => new Error('bad query')) : of('hits for ' + q);

const terms = new Subject<string>();

terms
  .pipe(switchMap((q) => lookup(q).pipe(catchError(() => of('no hits for ' + q)))))
  .subscribe({
    next: (r) => console.log('inner:', r),
    complete: () => console.log('inner: stream ended'),
  });

terms
  .pipe(
    switchMap((q) => lookup(q)),
    catchError(() => of('search unavailable')),
  )
  .subscribe({
    next: (r) => console.log('outer:', r),
    complete: () => console.log('outer: stream ended'),
  });

terms.next('rome');
terms.next('ro!me');
terms.next('oslo');`,
          `inner: hits for rome
outer: hits for rome
inner: no hits for ro!me
outer: search unavailable
outer: stream ended
inner: hits for oslo`,
        ),
        steps: [
          'Both pipelines handle `rome` the same way.',
          'For `ro!me`, the inner `catchError` replaces just that request’s error with a fallback, and the pipeline keeps listening.',
          'In the second pipeline the error escapes `switchMap`. The outer `catchError` swaps the whole stream for one fallback value, which then completes.',
          'So `oslo` is only searched by the first pipeline: the second search box is dead.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Catching errors on the outer stream',
        text: 'A `catchError` after `switchMap` recovers once and then completes, so the search box stops responding after the first failure. Put it on the request inside `switchMap`.',
        wrong: fragment(
          'typescript',
          'terms$.pipe(switchMap((q) => api.search(q)), catchError(() => of([])))',
        ),
        right: fragment(
          'typescript',
          'terms$.pipe(switchMap((q) => api.search(q).pipe(catchError(() => of([])))))',
        ),
      },
      {
        title: 'Using `mergeMap` or `concatMap` for search',
        text: '`mergeMap` lets a slow, outdated response arrive last and overwrite newer results; `concatMap` makes the user wait for every old term. Only `switchMap` drops outdated searches.',
      },
      {
        title: 'Skipping the debounce',
        text: '`switchMap` cancels outdated responses on the client, but every keystroke still sends a request. `debounceTime` stops most of them from being sent at all.',
      },
      {
        title: 'Comparing before normalizing',
        text: 'With `distinctUntilChanged()` before `map(q => q.trim().toLowerCase())`, “Rome” and “rome ” are different terms and both reach the server. Normalize first.',
      },
      {
        title: 'Filtering after the request',
        text: 'A length check placed after `switchMap` filters the results, not the requests: the expensive single-letter search is still sent. Check the term before `switchMap`.',
      },
    ],
    api: [
      {
        name: 'debounceTime',
        signature: 'debounceTime(ms)',
        summary: 'Emits the latest value after `ms` of silence.',
      },
      {
        name: 'distinctUntilChanged',
        signature: 'distinctUntilChanged(compare?)',
        summary: 'Skips a value equal to the previous one (`===` unless you pass a comparator).',
      },
      {
        name: 'catchError',
        signature: 'catchError((err) => fallback$)',
        summary: 'Replaces an error with another observable; the original stream has ended.',
      },
      {
        name: 'EMPTY',
        signature: "import { EMPTY } from 'rxjs'",
        summary: 'Completes without a value: a fallback that shows nothing and keeps going.',
      },
    ],
    patterns: [
      {
        title: 'Filters and sort options',
        text: 'The same pipeline works for any input that triggers a request: price sliders (debounce), category selects (no debounce needed), and combined filter forms using `form.valueChanges`.',
      },
      {
        title: 'Loading indicators',
        text: 'Map each request to `{ loading, results }` states, for example with `startWith({ loading: true, results: [] })` on the inner request, so the template can show a spinner per search.',
      },
    ],
    docs: [
      doc('RxJS documentation', 'https://rxjs.dev/'),
      doc('MDN: Debounce', 'https://developer.mozilla.org/en-US/docs/Glossary/Debounce'),
      doc('Angular: Reactive forms', 'https://angular.dev/guide/forms/reactive-forms'),
    ],
  },

  // ------------------------------------------------------------ Combining streams
  {
    skillId: 'ng-rxjs-combining',
    version: 1,
    versions: 'RxJS 7.8 with Angular 20 and later',
    summary:
      '`combineLatest`, `forkJoin` and `withLatestFrom` combine several streams in different ways, and the `async` pipe shows the result in a template while managing the subscription.',
    objectives: [
      'Use `combineLatest` for values that keep changing, and predict when it first emits.',
      'Use `forkJoin` to wait for several requests, and handle a failing one without losing the rest.',
      'Use `withLatestFrom` when only one stream should trigger, and know when it drops values.',
      'Render observables with the `async` pipe, including falsy values and `null` before the first emission.',
      'Give streams a starting value with `startWith`.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'The three combination functions answer different questions. `combineLatest`: what is the latest value of each of these, every time any of them changes? `forkJoin`: what was the final value of each, once they have all finished? `withLatestFrom`: when this stream emits, what is the current value of that one?',
      },
      {
        kind: 'code',
        caption: '`combineLatest` recomputes whenever any input changes.',
        code: ts(
          `import { BehaviorSubject, combineLatest } from 'rxjs';

const category$ = new BehaviorSubject('all');
const maxPrice$ = new BehaviorSubject(100);

combineLatest({ category: category$, maxPrice: maxPrice$ }).subscribe(({ category, maxPrice }) =>
  console.log(category + ' under ' + maxPrice),
);

maxPrice$.next(50);
category$.next('books');`,
          `all under 100
all under 50
books under 50`,
        ),
      },
      {
        kind: 'paragraph',
        text: '`combineLatest` waits until every input has emitted at least once; after that, each new value from any input produces a new combination. With `BehaviorSubject`s the first combination comes immediately. Passing an object (as here) gives an object of values; passing an array gives a typed tuple.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: '`forkJoin` emits only when every input completes. A `Subject`, `valueChanges` or a router observable never completes, so a `forkJoin` that includes one never emits.',
      },
    ],
    concepts: [
      {
        term: '`forkJoin`',
        text: 'Subscribes to all inputs at once, waits for all of them to complete, then emits one combination of their last values and completes. If any input errors, it errors immediately and the other results are lost; if an input completes without a value, it completes without emitting.',
      },
      {
        term: '`withLatestFrom`',
        text: 'An operator on a source stream: each source value is paired with the latest value of the other stream. Changes of the other stream emit nothing. Source values that arrive before the other stream has a value are dropped silently.',
      },
      {
        term: '`startWith`',
        text: 'Emits a value as soon as you subscribe, before the source’s own values. It gives `combineLatest` inputs a default and templates an initial state.',
      },
      {
        term: 'The `async` pipe',
        text: 'Subscribes when the view renders, returns the latest value, marks the view for checking on each emission, and unsubscribes when the view is destroyed. Before the first emission it returns `null`, so strict templates type it as `T | null`. Standalone components must import `AsyncPipe`.',
      },
      {
        term: 'One subscription per pipe',
        text: 'Each `| async` in a template is its own subscriber. Two pipes on a cold HTTP observable make two requests; subscribe once with `@if (x$ | async; as x)` or `@let`.',
      },
      {
        term: 'Glitches',
        text: 'If two inputs of `combineLatest` derive from the same source, one change arrives as two emissions, the first with a half-updated pair. Computed signals do not have this problem.',
      },
    ],
    syntax: [
      {
        title: 'Array and object forms',
        code: fragment(
          'typescript',
          `combineLatest([a$, b$])             // Observable<[A, B]>
forkJoin({ user: user$, roles: roles$ }) // Observable<{ user: User; roles: Role[] }>
click$.pipe(withLatestFrom(state$))      // Observable<[Click, State]>`,
        ),
      },
      {
        title: 'Reading in a template',
        code: fragment(
          'html',
          `@if (profile$ | async; as profile) { <h2>{{ profile.name }}</h2> } @else { <p>Loading</p> }
@let count = count$ | async;`,
        ),
      },
    ],
    examples: [
      {
        title: 'Loading a page with one optional part',
        goal: 'Load a profile, badges and stats in parallel, and still show the page if badges fail.',
        code: ts(
          `import { catchError, forkJoin, of, throwError } from 'rxjs';

const profile$ = of({ name: 'Rui' });
const badges$ = throwError(() => new Error('timeout'));
const stats$ = of(3, 9);

forkJoin({
  profile: profile$,
  badges: badges$.pipe(catchError(() => of<string[]>([]))),
  stats: stats$,
}).subscribe({
  next: (page) => console.log(page.profile.name, page.badges.length, page.stats),
  complete: () => console.log('complete'),
});`,
          `Rui 0 9
complete`,
        ),
        steps: [
          '`forkJoin` subscribes to all three and waits for each to complete.',
          'Badges fail, but the `catchError` on that input turns the failure into an empty list, so `forkJoin` never sees an error.',
          '`stats$` emitted twice; `forkJoin` keeps only its last value, `9`.',
          'It emits exactly once, then completes. Without the inner `catchError`, the whole page would fail.',
        ],
      },
      {
        title: 'A click that reads the current state',
        goal: 'Save the latest draft when the user clicks, without saving on every edit.',
        code: ts(
          `import { BehaviorSubject, Subject, combineLatest, withLatestFrom } from 'rxjs';

const saveClicks = new Subject<void>();
const draft = new BehaviorSubject('v1');

saveClicks.pipe(withLatestFrom(draft)).subscribe(([, text]) => console.log('save', text));
combineLatest([saveClicks, draft]).subscribe(([, text]) => console.log('combined', text));

draft.next('v2');
saveClicks.next();
draft.next('v3');`,
          `save v2
combined v2
combined v3`,
        ),
        steps: [
          'The edit to `v2` alone emits nothing from either pipeline: no click has happened yet.',
          'The click pairs with the current draft in both pipelines.',
          'The next edit is the difference: `withLatestFrom` stays quiet, but `combineLatest` emits again with the old click, which would trigger a second save.',
        ],
      },
      {
        title: 'A view model with the `async` pipe',
        goal: 'Render combined data once, with a loading state and a count that may be zero.',
        code: ts(`import { AsyncPipe } from '@angular/common';
import { Component } from '@angular/core';
import { combineLatest, map, of } from 'rxjs';

@Component({
  selector: 'app-inbox',
  imports: [AsyncPipe],
  template: \`
    @if (vm$ | async; as vm) {
      <h2>{{ vm.owner }}</h2>
      <p>{{ vm.unread }} unread</p>
    } @else {
      <p>Loading</p>
    }
  \`,
})
export class Inbox {
  private readonly owner$ = of('Mara');
  private readonly unread$ = of(0);

  readonly vm$ = combineLatest([this.owner$, this.unread$]).pipe(
    map(([owner, unread]) => ({ owner, unread })),
  );
}`),
        steps: [
          'One `async` pipe means one subscription for everything the template shows.',
          'The view model is an object, which is truthy even when `unread` is `0`. With `@if (unread$ | async; as unread)` a count of zero would show the loading branch.',
          'Inside the `@if`, `vm` is narrowed to the non-null value, so `vm.owner` type-checks under strict templates.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using `forkJoin` with streams that never complete',
        text: '`forkJoin([this.form.valueChanges, this.http.get(...)])` never emits. Use `combineLatest` for live streams, or `withLatestFrom` if only one should trigger.',
      },
      {
        title: 'Using `combineLatest` for actions',
        text: 'Combining a click stream with state through `combineLatest` repeats the last click whenever the state changes. Actions should drive the pipeline with `withLatestFrom` (or `switchMap`/`exhaustMap` reading the state).',
      },
      {
        title: 'Pairing with a stream that has no value yet',
        text: '`withLatestFrom(subject)` drops source values until the subject has emitted. Use a `BehaviorSubject` or `startWith` on the other stream.',
      },
      {
        title: 'Hiding falsy values with `@if ... as`',
        text: "`@if (total$ | async; as total)` treats `0`, `''` and `false` like “not loaded”. Wrap values in an object, or use `@let total = total$ | async;` and check for `null`.",
        right: fragment(
          'html',
          `@let total = total$ | async;
<p>{{ total ?? 'Loading' }}</p>`,
        ),
      },
      {
        title: 'Forgetting `AsyncPipe` in `imports`',
        text: 'A standalone component must import every pipe its template uses; without `AsyncPipe` the template does not compile.',
      },
    ],
    api: [
      {
        name: 'combineLatest',
        signature: 'combineLatest([a$, b$]) / combineLatest({ a: a$, b: b$ })',
        summary: 'Latest values of all inputs, on every change once all have emitted.',
      },
      {
        name: 'forkJoin',
        signature: 'forkJoin([a$, b$]) / forkJoin({ a: a$, b: b$ })',
        summary: 'Last values of all inputs, once, after all complete.',
      },
      {
        name: 'withLatestFrom',
        signature: 'source$.pipe(withLatestFrom(other$))',
        summary: 'Pairs each source value with the latest value of another stream.',
      },
      {
        name: 'startWith',
        signature: 'source$.pipe(startWith(initial))',
        summary: 'Emits `initial` first, on subscribe.',
      },
      {
        name: 'AsyncPipe',
        signature: '{{ obs$ | async }}',
        summary:
          'Subscribes in the template and unsubscribes on destroy; `null` until the first value.',
      },
    ],
    patterns: [
      {
        title: 'Dashboards',
        text: 'Load independent panels with `forkJoin` when the page should appear all at once, catching errors per panel, or give each panel its own `async` pipe when they may appear one by one.',
      },
      {
        title: 'Filter bars',
        text: 'Keep each filter in a `BehaviorSubject` (or a form), `combineLatest` them, and `switchMap` to the request. Every change refetches with the full current set of filters.',
      },
    ],
    docs: [
      doc('RxJS documentation', 'https://rxjs.dev/'),
      doc('Angular API: AsyncPipe', 'https://angular.dev/api/common/AsyncPipe'),
      doc('Angular: Making HTTP requests', 'https://angular.dev/guide/http/making-requests'),
    ],
  },

  // ------------------------------------------------------------ RxJS interop
  {
    skillId: 'ng-rxjs-interop',
    version: 1,
    versions: 'Angular 20 and later (`rxResource` is stable since Angular 22)',
    summary:
      'Angular’s RxJS interop helpers convert between signals and observables and tie subscriptions to a component’s lifetime, so each tool can do what it is best at.',
    objectives: [
      'Decide when state belongs in a signal and when a flow belongs in an observable.',
      'Turn observables into signals with `toSignal`, choosing between `initialValue` and `requireSync`.',
      'Turn signals into observables with `toObservable`, and explain why it does not emit on every `set`.',
      'End manual subscriptions with `takeUntilDestroyed`, inside and outside an injection context.',
      'Load data that depends on signals with `rxResource`, and read its status, value and error.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Signals hold a current value that templates and `computed` read synchronously. Observables describe things that happen over time: keystrokes, requests, timers, cancellation. Real components need both, and `@angular/core/rxjs-interop` provides the bridges.',
      },
      {
        kind: 'code',
        caption: 'Both directions in one component: a signal search term in, a results signal out.',
        code: ts(`import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, of, switchMap } from 'rxjs';

@Component({
  selector: 'app-recipe-search',
  template: \`
    <input [value]="term()" (input)="term.set($any($event.target).value)" />
    @for (recipe of recipes(); track recipe) {
      <p>{{ recipe }}</p>
    }
  \`,
})
export class RecipeSearch {
  private readonly http = inject(HttpClient);
  readonly term = signal('');

  readonly recipes = toSignal(
    toObservable(this.term).pipe(
      debounceTime(300),
      switchMap((q) =>
        this.http.get<string[]>('/api/recipes', { params: { q } }).pipe(catchError(() => of([]))),
      ),
    ),
    { initialValue: [] },
  );
}`),
      },
      {
        kind: 'paragraph',
        text: 'The term is simple state, so it is a signal. Waiting for a pause and dropping outdated requests is timing and cancellation, so that part is an observable pipeline. `toSignal` brings the results back as a signal for the template.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: '`toSignal`, `toObservable` and `takeUntilDestroyed()` without an argument inject `DestroyRef` (and `toObservable` creates an effect), so they must run in an injection context: a field initializer or the constructor. In `ngOnInit` or an event handler they throw `NG0203`, unless you pass an `injector` (or a `DestroyRef` to `takeUntilDestroyed`).',
      },
    ],
    concepts: [
      {
        term: '`toSignal`',
        text: 'Subscribes immediately, not when the signal is first read, and unsubscribes when the component (or injector) is destroyed. Until the first value, the signal holds `undefined`, so its type is `Signal<T | undefined>`. If the observable errors, reading the signal throws that error.',
        code: ts(`import { toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject, of } from 'rxjs';

const theme$ = new BehaviorSubject<'light' | 'dark'>('light');

export const examples = () => ({
  maybe: toSignal(of(42)), // Signal<number | undefined>
  withDefault: toSignal(of(42), { initialValue: 0 }), // Signal<number>
  current: toSignal(theme$, { requireSync: true }), // Signal<'light' | 'dark'>
});`),
      },
      {
        term: '`initialValue` or `requireSync`',
        text: '`initialValue` gives the signal a value until the observable emits: right for HTTP and other asynchronous sources. `requireSync: true` promises that the observable emits synchronously on subscribe, like a `BehaviorSubject`; if it does not, `toSignal` throws `NG0601`.',
      },
      {
        term: '`toObservable`',
        text: 'Emits the signal’s value from an effect, so it emits asynchronously and only the value at the time the effect runs: several `set` calls in a row produce a single emission with the last value. The first emission is the current value.',
      },
      {
        term: '`takeUntilDestroyed`',
        text: 'Completes a stream when the surrounding component, directive or service is destroyed. Put it last in the pipe, so inner subscriptions created by operators before it are ended too. Outside an injection context, pass a `DestroyRef` injected in a field.',
      },
      {
        term: '`rxResource`',
        text: 'Loads data with an observable whenever a `params` signal computation changes. It unsubscribes from the previous stream when params change, exposes `value()`, `status()`, `error()`, `isLoading()` and `hasValue()`, and stays `idle` while `params` returns `undefined`.',
      },
    ],
    syntax: [
      {
        title: 'The four helpers',
        code: fragment(
          'typescript',
          `readonly user = toSignal(user$, { initialValue: null });
readonly page$ = toObservable(this.page);
source$.pipe(takeUntilDestroyed()).subscribe(...);        // in a constructor
readonly order = rxResource({ params: () => this.id(), stream: ({ params }) => api.load(params) });`,
        ),
      },
    ],
    examples: [
      {
        title: 'Loading by id with `rxResource`',
        goal: 'Load a product whenever the selected id changes, and show loading, error and data states.',
        code: ts(`import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

interface Product {
  name: string;
  price: number;
}

@Component({
  selector: 'app-product-panel',
  template: \`
    <button (click)="productId.set(7)">Show product 7</button>
    @if (product.hasValue()) {
      <h2>{{ product.value().name }}</h2>
    } @else if (product.error()) {
      <p>Could not load the product.</p>
    } @else if (product.isLoading()) {
      <p>Loading</p>
    } @else {
      <p>Pick a product.</p>
    }
  \`,
})
export class ProductPanel {
  private readonly http = inject(HttpClient);
  readonly productId = signal<number | undefined>(undefined);

  readonly product = rxResource({
    params: () => this.productId(),
    stream: ({ params }) => this.http.get<Product>('/api/products/' + params),
  });
}`),
        steps: [
          'While `productId()` is `undefined`, `params` returns `undefined`, so `stream` is not called and the status is `idle`.',
          'Setting an id runs `stream` with it; a later id unsubscribes from the earlier request, so an outdated response is never shown.',
          '`hasValue()` narrows `value()` to `Product` inside the `@if`. Reading `value()` while the resource is in the error state throws, so check first.',
          'Without a `defaultValue`, `product.value` is typed `Product | undefined`.',
        ],
      },
      {
        title: 'Subscriptions started outside the constructor',
        goal: 'Start polling in `ngOnInit` and stop it when the component is destroyed.',
        code: ts(`import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval, map } from 'rxjs';

@Component({
  selector: 'app-uptime',
  template: '<p>Up for {{ seconds() }} s</p>',
})
export class Uptime implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  readonly seconds = signal(0);

  ngOnInit() {
    interval(1000)
      .pipe(
        map((n) => n + 1),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((s) => this.seconds.set(s));
  }
}`),
        steps: [
          '`ngOnInit` is not an injection context, so `takeUntilDestroyed()` without an argument would throw `NG0203` there.',
          'The `DestroyRef` is injected in a field initializer, where injection works, and passed in explicitly.',
          'The operator is the last one in the pipe, so nothing upstream can keep running after the component is gone.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Calling the helpers in lifecycle hooks or handlers',
        text: '`toSignal` in `ngOnInit`, or `toObservable` in a click handler, throws `NG0203`. Declare them as fields, or pass `{ injector }` with an injected `Injector`.',
      },
      {
        title: 'Using `requireSync` with an asynchronous source',
        text: 'A timer, an HTTP request or a plain `Subject` has no value at subscribe time, so `requireSync` fails with `NG0601`. Use `initialValue` instead.',
      },
      {
        title: 'Expecting `toObservable` to see every change',
        text: 'Values set in one synchronous block are collapsed into one emission. If every individual change matters (an event log), push events into a `Subject` instead of a signal.',
      },
      {
        title: 'Subscribing inside an `effect`',
        text: '`effect(() => this.http.get(...).subscribe(...))` starts a new request whenever its signals change and never cancels the old one, so a slow older response can win. Use `rxResource`, or `toObservable` with `switchMap`.',
      },
      {
        title: 'Putting `takeUntilDestroyed` too early',
        text: 'An operator such as `switchMap` placed after `takeUntilDestroyed` can start inner subscriptions that outlive the component. Keep `takeUntilDestroyed` as the last operator.',
        wrong: fragment(
          'typescript',
          'ids$.pipe(takeUntilDestroyed(), switchMap((id) => poll(id)))',
        ),
        right: fragment(
          'typescript',
          'ids$.pipe(switchMap((id) => poll(id)), takeUntilDestroyed())',
        ),
      },
    ],
    api: [
      {
        name: 'toSignal',
        signature: 'toSignal(obs$, { initialValue? | requireSync?, injector? })',
        summary: 'A signal of the latest value; subscribes now, unsubscribes on destroy.',
      },
      {
        name: 'toObservable',
        signature: 'toObservable(signal, { injector? })',
        summary: 'An observable that emits the signal’s value from an effect.',
      },
      {
        name: 'takeUntilDestroyed',
        signature: 'takeUntilDestroyed(destroyRef?)',
        summary: 'Completes the stream when the owner is destroyed.',
      },
      {
        name: 'rxResource',
        signature: 'rxResource({ params: () => p, stream: ({ params }) => obs$, defaultValue? })',
        summary: 'A resource loaded by an observable, reloaded when params change.',
      },
    ],
    patterns: [
      {
        title: 'Signals at the edges, RxJS in the middle',
        text: 'Keep component state in signals, drop into RxJS for debouncing, cancellation and combining streams, and come back with `toSignal` so templates only ever read signals.',
      },
      {
        title: 'Route parameters',
        text: "A component reused across `/items/1` and `/items/2` must react to every change: `toSignal(route.paramMap.pipe(map((p) => p.get('id'))))` follows them, while the snapshot is read only once. Router input binding (`withComponentInputBinding`) is the other option.",
      },
    ],
    docs: [
      doc('Angular: RxJS interop', 'https://angular.dev/ecosystem/rxjs-interop'),
      doc('Angular API: toSignal', 'https://angular.dev/api/core/rxjs-interop/toSignal'),
      doc('Angular API: rxResource', 'https://angular.dev/api/core/rxjs-interop/rxResource'),
      doc(
        'Angular API: takeUntilDestroyed',
        'https://angular.dev/api/core/rxjs-interop/takeUntilDestroyed',
      ),
    ],
  },
];
