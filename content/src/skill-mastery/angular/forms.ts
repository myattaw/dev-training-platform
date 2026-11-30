import type { QuestionSource } from '@pracstack/content-model';
import {
  blankFamily,
  choiceFamilyFor,
  logsFamily,
  multiSelectFamily,
  ngCompilesFamily,
  ngTypes,
  outputFamily,
  renderFamily,
  scenarioFamily,
  throwsFamily,
  typeFamily,
} from './builders';

/**
 * Forms: template-driven forms, typed reactive forms, validators, form state,
 * FormArray, and Signal Forms (`@angular/forms/signals`, stable since 22.0).
 */

const CORE = "import { Component } from '@angular/core';";
const TDF = `${CORE}\nimport { FormsModule } from '@angular/forms';`;

// ---------------------------------------------------------------- Template-driven forms

export const templateForms: readonly QuestionSource[] = [
  ...renderFamily(
    'ng-template-forms-ngmodel-binding',
    2,
    '`[(ngModel)]` writes back on every `input` event; `[ngModel]` alone only reads.',
    [
      {
        key: 'two-way',
        code: `${TDF}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`<input [(ngModel)]="city" /><p>City: {{ city }}</p>\`,
})
export class App {
  city = 'Oslo';
}`,
        actions: [{ input: 'input', value: 'Rome' }],
        correct: 'City: Rome',
        wrong: ['City: Oslo', 'City:', 'City: OsloRome'],
        why: '`[(ngModel)]` is a property binding plus an `(ngModelChange)` event binding: the value accessor listens to `input` and writes `Rome` back to `city`.',
      },
      {
        key: 'one-way',
        code: `${TDF}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`<input [ngModel]="city" /><p>City: {{ city }}</p>\`,
})
export class App {
  city = 'Oslo';
}`,
        actions: [{ input: 'input', value: 'Rome' }],
        correct: 'City: Oslo',
        wrong: ['City: Rome', 'City:', 'City: OsloRome'],
        why: 'Without the banana-in-a-box syntax there is no `(ngModelChange)` binding, so the typed text stays in the control and never reaches `city`.',
      },
      {
        key: 'signal',
        code: `${CORE.replace('Component', 'Component, signal')}
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`<input [(ngModel)]="city" /><p>{{ city().length }} letters</p>\`,
})
export class App {
  city = signal('Oslo');
}`,
        actions: [{ input: 'input', value: 'Paris' }],
        correct: '5 letters',
        wrong: ['4 letters', '0 letters', '9 letters'],
        why: 'Two-way binding accepts a `WritableSignal`: Angular calls `city.set(...)` on every change, and the template rereads `city()`.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-template-forms-name-attribute',
    3,
    'Inside a `<form>`, `NgForm` registers every `ngModel` under a key. Where does that key come from?',
    [
      {
        key: 'missing-name',
        code: `${TDF}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`<form><input [(ngModel)]="email" /></form>\`,
})
export class App {
  email = '';
}`,
        component: 'App',
        error: 'name attribute must be set',
        correct:
          'It throws: inside a form, `ngModel` needs a `name` attribute (or `standalone: true` in `ngModelOptions`)',
        wrong: [
          'It renders; the control is registered under the key `email`',
          'It renders; the control is registered under the key `0`',
          'It renders, but typing does not update `email`',
        ],
        why: '`NgForm` keeps its controls in a map keyed by `name`. Without one Angular cannot register the control and throws. Outside a `<form>` the attribute is not needed.',
      },
      {
        key: 'group-without-form',
        code: `${TDF}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`<div ngModelGroup="address"><input name="city" [(ngModel)]="city" /></div>\`,
})
export class App {
  city = '';
}`,
        component: 'App',
        error: 'NG0201',
        correct:
          'It throws: `ngModelGroup` needs a parent `NgForm` (no provider for `ControlContainer`)',
        wrong: [
          'It renders; `ngModelGroup` creates its own form',
          'It renders; the group is ignored outside a form',
          'It is a compile error because `ngModelGroup` is not imported',
        ],
        why: '`ngModelGroup` injects the parent control container from a `<form>` (or another group). Outside a form there is none, so dependency injection fails at run time.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-template-forms-module-import',
    2,
    'Template-driven directives (`ngModel`, `ngForm`, `ngModelGroup`) come from one NgModule that the component must import.',
    [
      {
        key: 'no-import',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`<input [(ngModel)]="name" />\`,
})
export class App {
  name = '';
}`,
        compiles: false,
        why: 'Without `FormsModule` in `imports`, `ngModel` is not a known property of `<input>`, and strict templates report it.',
      },
      {
        key: 'export-as',
        code: `${CORE}

@Component({
  selector: 'app-root',
  template: \`<form #f="ngForm"><button>Save</button></form>\`,
})
export class App {}`,
        compiles: false,
        why: '`#f="ngForm"` asks for a directive exported as `ngForm`. Without `FormsModule` there is none on the `<form>`, which is a compile error.',
      },
      {
        key: 'imported',
        code: `${TDF}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`<form #f="ngForm" (ngSubmit)="save(f.value)">
    <input name="name" ngModel required />
  </form>\`,
})
export class App {
  save(value: unknown) {
    console.log(value);
  }
}`,
        compiles: true,
        why: 'With `FormsModule` imported, `NgForm` attaches to every `<form>`, exports itself as `ngForm`, and emits `ngSubmit`.',
      },
    ],
  ),
  ...renderFamily(
    'ng-template-forms-validity',
    3,
    'Template-driven validators are HTML attributes (`required`, `minlength`, `email`) that `FormsModule` turns into validator directives.',
    [
      {
        key: 'required',
        code: `${TDF}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`<form #f="ngForm">
    <input name="name" ngModel required />
  </form>
  <p>{{ f.valid ? 'ok' : 'invalid' }}</p>\`,
})
export class App {}`,
        correct: 'invalid',
        wrong: ['ok', 'invalid ok', ''],
        why: 'The `required` attribute adds the required validator; the field starts empty, so the form is invalid until the user types.',
      },
      {
        key: 'minlength',
        code: `${TDF}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`<form #f="ngForm">
    <input name="code" ngModel minlength="4" />
  </form>
  <p>{{ f.valid ? 'ok' : 'invalid' }}</p>\`,
})
export class App {}`,
        actions: [{ input: 'input', value: 'abc' }],
        correct: 'invalid',
        wrong: ['ok', 'invalid ok', ''],
        why: '`minlength="4"` adds a length validator; `abc` has 3 characters, so the control and therefore the form are invalid.',
      },
      {
        key: 'minlength-empty',
        code: `${TDF}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`<form #f="ngForm">
    <input name="code" ngModel minlength="4" />
  </form>
  <p>{{ f.valid ? 'ok' : 'invalid' }}</p>\`,
})
export class App {}`,
        correct: 'ok',
        wrong: ['invalid', 'invalid ok', ''],
        why: 'Length validators skip empty values on purpose: an empty optional field is valid. Add `required` if the field must be filled in.',
      },
    ],
  ),
  ...renderFamily(
    'ng-template-forms-form-value',
    3,
    '`NgForm.value` is an object built from the `name` of every registered control; `ngModelGroup` nests an object.',
    [
      {
        key: 'group',
        code: `${TDF}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`<form #f="ngForm">
    <div ngModelGroup="address"><input name="city" ngModel /></div>
  </form>
  <p>{{ f.value.address?.city }}</p>\`,
})
export class App {}`,
        actions: [{ input: 'input', value: 'Lima' }],
        correct: 'Lima',
        wrong: ['', 'undefined', '[object Object]'],
        why: 'The group adds an `address` object to the form value, and the control is registered inside it as `city`, so the path is `f.value.address.city`.',
      },
      {
        key: 'flat',
        code: `${TDF}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`<form #f="ngForm">
    <input name="first" ngModel /><input name="last" ngModel />
  </form>
  <p>{{ f.value.first }}-{{ f.value.last }}</p>\`,
})
export class App {}`,
        actions: [{ input: 'input', value: 'Ada', nth: 1 }],
        correct: '-Ada',
        wrong: ['Ada-', 'Ada-Ada', '-'],
        why: 'The second input is registered as `last`; the first stays empty. `ngModel` without a binding still creates a control whose value starts as an empty string.',
      },
    ],
  ),
  ...logsFamily(
    'ng-template-forms-submit',
    3,
    '`(ngSubmit)` fires when the form is submitted, whether or not it is valid.',
    [
      {
        key: 'invalid-still-submits',
        code: `${TDF}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`<form #f="ngForm" (ngSubmit)="save(f.valid, f.submitted)">
    <input name="email" ngModel required />
    <button type="submit">Save</button>
  </form>\`,
})
export class App {
  save(valid: boolean | null, submitted: boolean) {
    console.log(valid, submitted);
  }
}`,
        component: 'App',
        actions: [{ click: 'button' }],
        correct: 'false true',
        wrong: ['Nothing is logged', 'true true', 'false false'],
        why: 'Angular does not block submission of an invalid form: `ngSubmit` fires and `submitted` becomes `true`. Checking `f.valid` (or disabling the button) is your job.',
      },
      {
        key: 'value',
        code: `${TDF}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`<form #f="ngForm" (ngSubmit)="save(f.value)">
    <input name="qty" ngModel />
    <button type="submit">Save</button>
  </form>\`,
})
export class App {
  save(value: { qty: string }) {
    console.log(typeof value.qty, value.qty);
  }
}`,
        component: 'App',
        actions: [{ input: 'input', value: '3' }, { click: 'button' }],
        correct: 'string 3',
        wrong: ['number 3', 'undefined undefined', 'string'],
        why: 'A text input’s value accessor passes the string from the DOM. Use `type="number"` (which uses the number value accessor) or convert it yourself if you need a number.',
      },
    ],
  ),
  ...blankFamily(
    'ng-template-forms-references',
    2,
    'Template reference variables can point at a directive instance through its `exportAs` name.',
    [
      {
        key: 'ng-form',
        prompt:
          'Complete the reference so `f` is the `NgForm` directive and the button reflects its validity.',
        template: `${TDF}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`<form #f="{{blank:export}}" (ngSubmit)="save()">
    <input name="email" ngModel required email />
    <button [disabled]="f.invalid">Save</button>
  </form>\`,
})
export class App {
  save() {}
}`,
        blanks: { export: ['ngForm'] },
        why: '`NgForm` is exported as `ngForm`; a bare `#f` would point at the `<form>` element, which has no `invalid` property.',
      },
      {
        key: 'ng-model',
        prompt: 'Complete the reference so the message can read the control’s state.',
        template: `${TDF}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`<input name="email" [(ngModel)]="email" required #emailCtrl="{{blank:export}}" />
  @if (emailCtrl.invalid && emailCtrl.touched) {
    <p>Email is required</p>
  }\`,
})
export class App {
  email = '';
}`,
        blanks: { export: ['ngModel'] },
        why: '`NgModel` is exported as `ngModel`, so `emailCtrl` exposes `invalid`, `touched`, `errors` and the other control properties.',
      },
      {
        key: 'submit-event',
        prompt: 'Complete the event that `NgForm` emits when the form is submitted.',
        template: `${TDF}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`<form #f="ngForm" ({{blank:event}})="save(f.value)">
    <input name="email" ngModel />
    <button type="submit">Save</button>
  </form>\`,
})
export class App {
  save(value: unknown) {}
}`,
        blanks: { event: ['ngSubmit', 'submit'] },
        why: '`ngSubmit` is the form directive’s output and is the usual choice; binding the native `submit` event also works. `NgForm` handles `submit` itself (setting `submitted` and preventing the page reload) and then emits `ngSubmit`.',
      },
    ],
  ),
  ...typeFamily(
    'ng-template-forms-untyped',
    4,
    'Template-driven forms build their controls at run time from the template, so the TypeScript side cannot know the shape.',
    [
      {
        key: 'form-value',
        code: "import { NgForm } from '@angular/forms';\ndeclare const f: NgForm;\nconst value = f.value;",
        expression: 'value',
        correct: 'any',
        wrong: ['{ [key: string]: string }', 'Record<string, unknown>', 'unknown'],
        why: '`NgForm.value` is `any`: nothing in TypeScript describes which `name`s the template registers. Typed reactive forms exist to close this gap.',
      },
      {
        key: 'model-value',
        code: "import { NgModel } from '@angular/forms';\ndeclare const ctrl: NgModel;\nconst value = ctrl.value;",
        expression: 'value',
        correct: 'any',
        wrong: ['string', 'string | null', 'unknown'],
        why: '`NgModel.value` is `any`; your component property (`[(ngModel)]="email"`) is where the real type lives.',
      },
      {
        key: 'errors',
        code: "import { NgModel } from '@angular/forms';\ndeclare const ctrl: NgModel;\nconst errors = ctrl.errors;",
        expression: 'errors',
        correct: 'ValidationErrors | null',
        wrong: ['string[]', 'ValidationErrors', 'Record<string, boolean>'],
        why: 'Errors are a `ValidationErrors` object keyed by error name, or `null` when the control is valid (or has not been registered yet).',
      },
    ],
    ngTypes,
  ),
  ...scenarioFamily(
    'ng-template-forms-debugging',
    3,
    'Compare what the template binds with what `NgForm` registers.',
    [
      {
        key: 'standalone',
        scenario:
          'A search box inside a checkout form uses `<input name="search" [(ngModel)]="search" [ngModelOptions]="{ standalone: true }" />`. The search works, but `f.value` on submit has no `search` key.',
        question: 'Why?',
        correct:
          '`standalone: true` keeps the control out of the parent `NgForm`, so it is not part of its value or validity',
        wrong: [
          '`f.value` only contains controls that have a validator',
          'The `name` attribute is ignored when `[(ngModel)]` is used',
          '`f.value` is only filled in after `ngSubmit` completes',
        ],
        why: 'A standalone `ngModel` behaves like one outside a form: it is not registered with `NgForm`. That is the intended way to keep helper inputs out of the submitted value.',
      },
      {
        key: 'duplicate-name',
        scenario:
          'A form shows two address inputs, both with `name="street"` and their own `[(ngModel)]`. Typing in one changes the other.',
        question: 'What is the cause?',
        correct:
          'Both `ngModel`s register under the same name, so they share a single control in `NgForm`',
        wrong: [
          'Two-way binding always synchronizes inputs of the same type',
          'The browser copies values between inputs with the same `name`',
          'The component property is shared because both are strings',
        ],
        why: '`NgForm` keys controls by `name`; the second registration reuses the first control. Give each field a unique name, or group them with `ngModelGroup`.',
      },
      {
        key: 'ngmodel-type',
        scenario:
          'A template-driven form has `<input type="number" name="age" ngModel />` and `<input name="zip" ngModel />`. The backend complains that `zip` is a string while `age` is fine.',
        question: 'What explains the difference?',
        correct:
          'The number value accessor parses `type="number"` inputs; text inputs always give strings',
        wrong: [
          '`ngModel` guesses the type from the characters typed',
          '`age` is a number because its name suggests one',
          'Both are strings; the backend converts `age` itself',
        ],
        why: '`FormsModule` picks a value accessor per element: `NumberValueAccessor` for `type="number"`, `DefaultValueAccessor` (strings) for plain text inputs.',
      },
    ],
  ),
  ...logsFamily(
    'ng-template-forms-async-registration',
    5,
    'Template-driven controls are added to `NgForm` asynchronously, after the view is created.',
    [
      {
        key: 'after-view-init',
        code: `import { AfterViewInit, Component, viewChild } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`<form><input name="email" ngModel /></form>\`,
})
export class App implements AfterViewInit {
  form = viewChild.required(NgForm);
  ngAfterViewInit() {
    console.log(Object.keys(this.form().controls).length);
    setTimeout(() => console.log(Object.keys(this.form().controls).length));
  }
}`,
        component: 'App',
        correct: '0, 1',
        wrong: ['1, 1', '0, 0', '1, 0'],
        why: '`NgModel` registers its control with the form in a resolved promise, after the current change detection pass. Code that reads `controls` synchronously in `ngAfterViewInit` sees an empty form; reactive forms do not have this delay.',
      },
      {
        key: 'set-value',
        code: `import { AfterViewInit, Component, viewChild } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`<form><input name="email" ngModel /><button>Send</button></form>\`,
})
export class App implements AfterViewInit {
  form = viewChild.required(NgForm);
  ngAfterViewInit() {
    console.log(this.form().value.email);
    setTimeout(() => console.log(this.form().value.email === ''));
  }
}`,
        component: 'App',
        correct: 'undefined, true',
        wrong: [', true', 'undefined, false', 'null, true'],
        why: 'At `ngAfterViewInit` the control is not registered yet, so `email` is missing from the value. One task later the control exists with its initial empty string.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-template-forms-concepts',
    1,
    'Think about where the form model lives in each approach.',
    [
      {
        key: 'true-statements',
        question: 'Which statements about template-driven forms are true?',
        options: [
          '`FormsModule` must be imported by the component',
          'Each `ngModel` inside a `<form>` needs a unique `name`',
          'The form model is created from the template by directives',
          'The form value is fully typed from the template',
          'Validators are declared in the component class',
        ],
        correct: [
          '`FormsModule` must be imported by the component',
          'Each `ngModel` inside a `<form>` needs a unique `name`',
          'The form model is created from the template by directives',
        ],
        why: 'Directives create the controls from the template, so the value is `any` and validators are attributes in the template. That is the trade-off against reactive forms.',
      },
      {
        key: 'when-to-use',
        question: 'For which forms is the template-driven approach a reasonable choice?',
        options: [
          'A small login form with two fields',
          'A newsletter sign-up box with one email field',
          'A large form whose fields are added and removed at run time',
          'A form whose cross-field rules need unit tests without a template',
        ],
        correct: [
          'A small login form with two fields',
          'A newsletter sign-up box with one email field',
        ],
        why: 'Template-driven forms are concise for small, static forms. Dynamic structure and logic you want to test in isolation are easier with reactive forms or Signal Forms.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'ng-template-forms-ngmodel-change',
    4,
    '`[(ngModel)]` expands into a property binding and an event binding.',
    [
      {
        key: 'expand',
        question: 'What does `[(ngModel)]="email"` expand to?',
        correct: '`[ngModel]="email" (ngModelChange)="email = $event"`',
        wrong: [
          '`[value]="email" (input)="email = $event"`',
          '`[ngModel]="email" (change)="email = $event"`',
          '`[ngModel]="email" (ngModel)="email = $event.target.value"`',
        ],
        why: 'Banana-in-a-box binds the input `ngModel` and listens to the output `ngModelChange`. Splitting them lets you run code on each change, e.g. `(ngModelChange)="search($event)"`.',
      },
      {
        key: 'event-order',
        question:
          'With `[ngModel]="email" (ngModelChange)="onChange($event)"` and no other binding, what does `onChange` receive when the user types `a` into an empty field?',
        correct: '`a`, while `email` keeps its old value until `onChange` assigns it',
        wrong: [
          'An `InputEvent` object',
          '`a`, and `email` is already updated',
          'Nothing; `ngModelChange` fires on blur',
        ],
        why: '`ngModelChange` emits the new view value. Nothing writes `email` unless your handler does, which is how you intercept or transform the value.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- Typed reactive forms

const RF = `${CORE}\nimport { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';`;
const FC = "import { FormControl, FormGroup } from '@angular/forms';";

export const reactiveForms: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-reactive-forms-basics',
    1,
    'Reactive forms build the form model in the component class and bind it in the template.',
    [
      {
        key: 'module',
        question:
          'What must a standalone component import to use `[formGroup]` and `formControlName`?',
        correct: '`ReactiveFormsModule`',
        wrong: ['`FormsModule`', '`FormBuilder`', '`HttpClientModule`'],
        why: '`ReactiveFormsModule` declares the reactive directives. `FormsModule` holds the template-driven ones; `FormBuilder` is a service, not something you import into a template.',
      },
      {
        key: 'model-location',
        question: 'Where does the form model of a reactive form live?',
        correct: 'In the component class, as `FormControl` and `FormGroup` objects',
        wrong: [
          'In the template, created by directives',
          'In the browser’s native form element',
          'In a global store provided by `ReactiveFormsModule`',
        ],
        why: 'You create the controls in TypeScript and bind them to inputs; the template only connects them. That makes the structure typed and testable without rendering.',
      },
    ],
  ),
  ...typeFamily(
    'ng-reactive-forms-control-type',
    2,
    'A `FormControl` can be reset, and by default reset puts `null` in it.',
    [
      {
        key: 'default',
        code: `${FC}\nconst name = new FormControl('');`,
        expression: 'name',
        correct: 'FormControl<string | null>',
        wrong: ['FormControl<string>', "FormControl<''>", 'FormControl<any>'],
        why: 'The type comes from the initial value, plus `null`, because `reset()` sets the value to `null` unless the control is non-nullable.',
      },
      {
        key: 'non-nullable',
        code: `${FC}\nconst name = new FormControl('', { nonNullable: true });`,
        expression: 'name',
        correct: 'FormControl<string>',
        wrong: ['FormControl<string | null>', 'FormControl<string | undefined>', "FormControl<''>"],
        why: '`nonNullable: true` makes `reset()` return to the initial value instead of `null`, so `null` drops out of the type.',
      },
      {
        key: 'null-start',
        code: `${FC}\nconst age = new FormControl(null);`,
        expression: 'age',
        correct: 'FormControl<null>',
        wrong: ['FormControl<any>', 'FormControl<number | null>', 'FormControl<unknown>'],
        why: 'With only `null` to infer from, the control’s type is `FormControl<null>`, and `setValue(30)` would not compile. Write `new FormControl<number | null>(null)`.',
      },
    ],
    ngTypes,
  ),
  ...typeFamily(
    'ng-reactive-forms-group-value',
    4,
    'Disabled controls are left out of `value`, so TypeScript cannot promise that any key is present.',
    [
      {
        key: 'value',
        code: `${FC}\nconst form = new FormGroup({\n  name: new FormControl(''),\n  age: new FormControl(0),\n});\nconst v = form.value;`,
        expression: 'v',
        correct: 'Partial<{ name: string | null; age: number | null }>',
        wrong: [
          '{ name: string | null; age: number | null }',
          '{ name: string; age: number }',
          'Partial<{ name: string; age: number }>',
        ],
        why: '`value` omits disabled controls, so every key is optional. The nullable control types add `| null`.',
      },
      {
        key: 'raw',
        code: `${FC}\nconst form = new FormGroup({\n  name: new FormControl(''),\n  age: new FormControl(0),\n});\nconst v = form.getRawValue();`,
        expression: 'v',
        correct: '{ name: string | null; age: number | null }',
        wrong: [
          'Partial<{ name: string | null; age: number | null }>',
          '{ name: string; age: number }',
          '{ name?: string; age?: number }',
        ],
        why: '`getRawValue()` includes disabled controls too, so every key is guaranteed; only the controls’ own nullability remains.',
      },
      {
        key: 'non-nullable-builder',
        code: `import { inject } from '@angular/core';\nimport { FormBuilder } from '@angular/forms';\ndeclare const fb: FormBuilder;\nconst form = fb.nonNullable.group({ name: '', age: 0 });\nconst v = form.getRawValue();`,
        expression: 'v',
        correct: '{ name: string; age: number }',
        wrong: [
          '{ name: string | null; age: number | null }',
          'Partial<{ name: string; age: number }>',
          '{ name: any; age: any }',
        ],
        why: '`fb.nonNullable` creates every control with `nonNullable: true`, so the raw value has no `null`s.',
      },
    ],
    ngTypes,
  ),
  ...ngCompilesFamily(
    'ng-reactive-forms-set-shape',
    3,
    '`setValue` replaces the whole value and must match the form’s shape exactly; `patchValue` accepts a part of it.',
    [
      {
        key: 'set-missing',
        code: `${FC}\nconst form = new FormGroup({\n  name: new FormControl(''),\n  email: new FormControl(''),\n});\nform.setValue({ name: 'Ada' });`,
        compiles: false,
        why: '`setValue` on a group requires a value for every control; `email` is missing. Use `patchValue` to update only some controls.',
      },
      {
        key: 'patch-partial',
        code: `${FC}\nconst form = new FormGroup({\n  name: new FormControl(''),\n  email: new FormControl(''),\n});\nform.patchValue({ name: 'Ada' });`,
        compiles: true,
        why: '`patchValue` takes a `Partial` of the value and leaves the other controls as they are.',
      },
      {
        key: 'null-non-nullable',
        code: `${FC}\nconst name = new FormControl('', { nonNullable: true });\nname.setValue(null);`,
        compiles: false,
        why: 'A non-nullable control is `FormControl<string>`; `null` is not a `string`.',
      },
    ],
  ),
  ...logsFamily(
    'ng-reactive-forms-set-vs-patch',
    2,
    'Only the controls you pass are changed by `patchValue`.',
    [
      {
        key: 'patch',
        code: `${FC}\nconst form = new FormGroup({\n  name: new FormControl('Ada'),\n  city: new FormControl('Paris'),\n});\nform.patchValue({ city: 'Rome' });\nconsole.log(form.value.name, form.value.city);`,
        correct: 'Ada Rome',
        wrong: ['null Rome', 'undefined Rome', 'Ada Paris'],
        why: '`patchValue` updates only the controls you name and leaves the others as they were, so `name` stays `Ada` and `city` becomes `Rome`. `setValue` would instead require a value for every control and throw if one were missing.',
      },
      {
        key: 'nested-patch',
        code: `${FC}\nconst form = new FormGroup({\n  address: new FormGroup({\n    street: new FormControl('Main St'),\n    zip: new FormControl('1000'),\n  }),\n});\nform.patchValue({ address: { zip: '2000' } });\nconsole.log(form.value.address?.street, form.value.address?.zip);`,
        correct: 'Main St 2000',
        wrong: ['undefined 2000', 'null 2000', 'Main St 1000'],
        why: '`patchValue` recurses into nested groups and only touches the keys it is given, so `street` keeps its value.',
      },
    ],
  ),
  ...logsFamily(
    'ng-reactive-forms-raw-value',
    3,
    'Disabling a control takes it out of `value`, but not out of the model.',
    [
      {
        key: 'disabled-key',
        code: `${FC}\nconst form = new FormGroup({\n  id: new FormControl(7),\n  name: new FormControl('Ada'),\n});\nform.controls.id.disable();\nconsole.log(Object.keys(form.value).join('+'));\nconsole.log(Object.keys(form.getRawValue()).join('+'));`,
        correct: 'name, id+name',
        wrong: ['id+name, id+name', 'name, name', 'id+name, name'],
        why: '`value` skips disabled controls; `getRawValue()` includes them. Use `getRawValue()` when a read-only field (an id, a computed total) must still be sent to the server.',
      },
      {
        key: 'all-disabled',
        code: `${FC}\nconst form = new FormGroup({\n  a: new FormControl(1),\n  b: new FormControl(2),\n});\nform.disable();\nconsole.log(Object.keys(form.value).join('+'));`,
        correct: 'a+b',
        wrong: ['', 'a', 'b'],
        why: 'When every control is disabled, the group is disabled and its `value` falls back to including all controls, a long-standing special case.',
      },
    ],
  ),
  ...renderFamily(
    'ng-reactive-forms-binding',
    2,
    'The directives write the typed text into the control; the template reads the control’s `value`.',
    [
      {
        key: 'form-control',
        code: `${CORE}
import { FormControl, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<input [formControl]="search" /><p>Searching for {{ search.value }}</p>\`,
})
export class App {
  search = new FormControl('books');
}`,
        actions: [{ input: 'input', value: 'maps' }],
        correct: 'Searching for maps',
        wrong: ['Searching for books', 'Searching for', 'Searching for booksmaps'],
        why: '`[formControl]` sets the control’s value on every `input` event; the `input` event also triggers change detection, so the template shows `maps`.',
      },
      {
        key: 'form-group',
        code: `${RF}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<form [formGroup]="form">
    <input formControlName="first" /><input formControlName="last" />
  </form>
  <p>{{ form.value.first }} {{ form.value.last }}</p>\`,
})
export class App {
  form = new FormGroup({ first: new FormControl('Ada'), last: new FormControl('King') });
}`,
        actions: [{ input: 'input', value: 'Lovelace', nth: 1 }],
        correct: 'Ada Lovelace',
        wrong: ['Ada King', 'Lovelace King', 'Lovelace'],
        why: '`formControlName="last"` connects the second input to `form.controls.last`; the first control keeps its initial value.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-reactive-forms-directive-errors',
    3,
    'Reactive directives look up their control at run time; the template compiler does not check the names.',
    [
      {
        key: 'no-parent',
        code: `${RF}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<form><input formControlName="email" /></form>\`,
})
export class App {
  form = new FormGroup({ email: new FormControl('') });
}`,
        component: 'App',
        error: 'formControlName must be used with a parent formGroup',
        correct:
          'It throws: `formControlName` needs a parent `[formGroup]` (or `formArrayName`) to look up `email`',
        wrong: [
          'It renders; Angular finds `form` on the component by name',
          'It renders an input that is not connected to any control',
          'It is a compile error: `formControlName` is not a known attribute',
        ],
        why: 'The `<form>` is missing `[formGroup]="form"`. Without a parent container, `formControlName` has nowhere to look up the name.',
      },
      {
        key: 'typo',
        code: `${RF}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<form [formGroup]="form"><input formControlName="emial" /></form>\`,
})
export class App {
  form = new FormGroup({ email: new FormControl('') });
}`,
        component: 'App',
        error: 'Cannot find control with path',
        correct: 'It throws: there is no control named `emial` in the group',
        wrong: [
          'It is a compile error: `emial` is not a key of the group',
          'It renders; the input creates a new control `emial`',
          'It renders; the input falls back to `email`',
        ],
        why: '`formControlName` is a plain string, so the typo is only found at run time, when the directive looks up the control in the group.',
      },
      {
        key: 'no-accessor',
        code: `${RF}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<form [formGroup]="form"><div formControlName="rating"></div></form>\`,
})
export class App {
  form = new FormGroup({ rating: new FormControl(3) });
}`,
        component: 'App',
        error: 'No value accessor',
        correct:
          'It throws: a `<div>` has no `ControlValueAccessor`, so the control cannot be connected',
        wrong: [
          'It renders `3` inside the `<div>`',
          'It renders an empty `<div>` and keeps the value 3',
          'It is a compile error: `formControlName` is not allowed on a `<div>`',
        ],
        why: 'Form directives talk to elements through a value accessor. Native inputs, selects and textareas have one; a custom component must implement `ControlValueAccessor` to be used with `formControlName`.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-reactive-forms-template-types',
    3,
    '`[formControl]` expects a `FormControl`; `form.get(...)` returns something less specific.',
    [
      {
        key: 'get',
        code: `${RF}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<input [formControl]="form.get('name')" />\`,
})
export class App {
  form = new FormGroup({ name: new FormControl('') });
}`,
        compiles: false,
        why: '`get` returns `AbstractControl | null`, which is not a `FormControl`. Use the typed `form.controls.name` instead.',
      },
      {
        key: 'controls',
        code: `${RF}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<input [formControl]="form.controls.name" />\`,
})
export class App {
  form = new FormGroup({ name: new FormControl('') });
}`,
        compiles: true,
        why: '`form.controls.name` is typed as `FormControl<string | null>`, exactly what `[formControl]` accepts.',
      },
      {
        key: 'name-typo',
        code: `${RF}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<form [formGroup]="form"><input formControlName="nmae" /></form>\`,
})
export class App {
  form = new FormGroup({ name: new FormControl('') });
}`,
        compiles: true,
        why: '`formControlName` is a string attribute that is not checked against the group’s keys; the typo only fails at run time.',
      },
    ],
  ),
  ...blankFamily(
    'ng-reactive-forms-builder',
    2,
    '`FormBuilder` is an injectable service with shorthand for controls and groups.',
    [
      {
        key: 'non-nullable',
        prompt: "Complete the code so `reset()` returns `name` to `''` instead of `null`.",
        template: `import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<form [formGroup]="form"><input formControlName="name" /></form>\`,
})
export class App {
  private fb = inject(FormBuilder);
  form = this.fb.{{blank:prop}}.group({ name: '' });
}`,
        blanks: { prop: ['nonNullable'] },
        why: '`fb.nonNullable` is a `NonNullableFormBuilder`: every control it creates has `nonNullable: true`.',
      },
      {
        key: 'inject-nnfb',
        prompt: 'Inject the builder whose controls are all non-nullable.',
        template: `import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<form [formGroup]="form"><input formControlName="email" /></form>\`,
})
export class App {
  form = inject({{blank:token}}).group({ email: '' });
}`,
        blanks: { token: ['NonNullableFormBuilder'] },
        why: '`NonNullableFormBuilder` can be injected directly; it is the same builder you get from `inject(FormBuilder).nonNullable`.',
      },
    ],
  ),
  ...outputFamily(
    'ng-reactive-forms-value-changes',
    5,
    [
      '`valueChanges` emits on every `setValue` / `patchValue`, unless you pass `{ emitEvent: false }`.',
    ],
    [
      {
        key: 'emit-event',
        code: `import { FormControl } from '@angular/forms';\nconst c = new FormControl(1);\nc.valueChanges.subscribe((v) => console.log(v));\nc.setValue(2);\nc.setValue(3, { emitEvent: false });\nc.patchValue(4);\nconsole.log('end', c.value);`,
        output: '2\n4\nend 4',
        why: '`valueChanges` is not a `BehaviorSubject`: it does not emit the initial `1`. The silent `setValue(3)` changes the value without emitting.',
      },
      {
        key: 'group',
        code: `import { FormControl, FormGroup } from '@angular/forms';\nconst form = new FormGroup({ a: new FormControl(1), b: new FormControl(2) });\nform.valueChanges.subscribe((v) => console.log(v.a, v.b));\nform.controls.a.setValue(10);\nform.patchValue({ a: 20, b: 30 });`,
        output: '10 2\n20 30',
        why: 'A child’s change bubbles up to the group. `patchValue` on the group updates both controls but the group emits only once, after all of them.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-reactive-forms-design',
    4,
    'Prefer APIs that keep the types: they turn run-time surprises into compile errors.',
    [
      {
        key: 'reset-null',
        scenario:
          "After `form.reset()`, a component crashes in `form.value.title!.trim()` with “Cannot read properties of null”. The form was built with `new FormGroup({ title: new FormControl('') })`.",
        question: 'What is the best fix?',
        correct:
          "Create the control with `nonNullable: true` (or use `fb.nonNullable`), so `reset()` restores `''`",
        wrong: [
          "Call `setValue('')` in a `setTimeout` after every reset",
          'Replace `reset()` with `markAsPristine()`',
          'Remove the non-null assertion and keep the form as it is',
        ],
        why: 'Nullable controls reset to `null`, and the `!` hid exactly that from the compiler. Non-nullable controls reset to their initial value and their type has no `null`.',
      },
      {
        key: 'get-path',
        scenario:
          "A team reads nested values with `this.form.get('address.zip')?.value`. After renaming `zip` to `postalCode`, the code still compiles but the value is always `undefined`.",
        question: 'Which change would have made the rename a compile error?',
        correct:
          'Read `this.form.controls.address.controls.postalCode.value` (or `form.value.address?.postalCode`)',
        wrong: [
          "Use `this.form.get(['address', 'zip'])` with an array path",
          'Add `strictTemplates` to the TypeScript configuration',
          "Cast the result: `this.form.get('address.zip') as FormControl<string>`",
        ],
        why: '`get` takes a string path that TypeScript does not validate against the form (it falls back to `AbstractControl | null`). Typed `controls` and `value` follow the real structure.',
      },
      {
        key: 'api-patch',
        scenario:
          'A form edits a user (`name`, `email`). The API returns `{ id, name, email, createdAt }`. A developer calls `form.setValue(user)` and gets a run-time error about an unexpected control.',
        question: 'Which call loads the data correctly?',
        correct:
          '`form.patchValue(user)`, which ignores the keys that are not controls of the form',
        wrong: [
          '`form.setValue(user)` after adding `{ emitEvent: false }`',
          '`form.reset(user)` followed by `form.disable()`',
          '`form.setValue({ ...user })` to copy the object first',
        ],
        why: '`setValue` is strict at run time: every control needs a value and every key needs a control. `patchValue` sets what matches and ignores the rest.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- Validators

const V = "import { FormControl, FormGroup, Validators } from '@angular/forms';";

export const validators: readonly QuestionSource[] = [
  ...multiSelectFamily(
    'ng-validators-built-in',
    1,
    'Built-in validators are static members of `Validators`; some take a parameter, some are used as they are.',
    [
      {
        key: 'exist',
        question: 'Which of these are built-in validators on `Validators`?',
        options: [
          '`Validators.required`',
          '`Validators.minLength(3)`',
          '`Validators.pattern(/^[A-Z]+$/)`',
          '`Validators.unique`',
          '`Validators.date`',
        ],
        correct: [
          '`Validators.required`',
          '`Validators.minLength(3)`',
          '`Validators.pattern(/^[A-Z]+$/)`',
        ],
        why: 'The built-ins are `required`, `requiredTrue`, `email`, `min`, `max`, `minLength`, `maxLength`, `pattern`, `nullValidator`, `compose` and `composeAsync`. Uniqueness or dates need your own validators.',
      },
      {
        key: 'factories',
        question: 'Which of these are validator factories that must be called with an argument?',
        options: [
          '`Validators.min`',
          '`Validators.maxLength`',
          '`Validators.pattern`',
          '`Validators.required`',
          '`Validators.email`',
        ],
        correct: ['`Validators.min`', '`Validators.maxLength`', '`Validators.pattern`'],
        why: '`required` and `email` are validator functions themselves. `min`, `maxLength` and `pattern` return a validator configured by their argument.',
      },
    ],
  ),
  ...logsFamily(
    'ng-validators-errors-object',
    2,
    'A control’s `errors` holds one key per failing validator, or is `null` when the value is valid.',
    [
      {
        key: 'required',
        code: `${V}\nconst c = new FormControl('', Validators.required);\nconsole.log(c.valid, c.hasError('required'));\nc.setValue('x');\nconsole.log(c.valid, c.errors);`,
        correct: 'false true, true null',
        wrong: ['false true, true {}', 'true false, true null', 'false false, true undefined'],
        why: "`required` fails for `''`. Once the value passes every validator, `errors` is `null` (not an empty object).",
      },
      {
        key: 'min-length-detail',
        code: `${V}\nconst c = new FormControl('ab', Validators.minLength(4));\nconst e = c.getError('minlength');\nconsole.log(e.requiredLength, e.actualLength);`,
        correct: '4 2',
        wrong: ['2 4', '4 undefined', 'true true'],
        why: 'The `minlength` error (lower case) carries `requiredLength` and `actualLength`, useful for messages like “2 of 4 characters”.',
      },
      {
        key: 'several',
        code: `${V}\nconst c = new FormControl('7', [Validators.required, Validators.pattern(/^[0-9]{3}$/), Validators.maxLength(2)]);\nconsole.log(Object.keys(c.errors ?? {}).join('+'));`,
        correct: 'pattern',
        wrong: ['required+pattern', 'pattern+maxlength', 'maxlength'],
        why: 'All validators run: `required` passes, `maxLength(2)` passes for one character, only `pattern` fails.',
      },
    ],
  ),
  ...logsFamily(
    'ng-validators-empty-values',
    3,
    'Most built-in validators deliberately accept an empty value; only `required` (and `requiredTrue`) reject it.',
    [
      {
        key: 'email-empty',
        code: `${V}\nconst a = new FormControl('', Validators.email);\nconst b = new FormControl('ada@', Validators.email);\nconsole.log(a.valid, b.valid);`,
        correct: 'true false',
        wrong: ['false false', 'true true', 'false true'],
        why: '`email` skips empty values so an optional email field can be left blank. Combine it with `required` for a mandatory one.',
      },
      {
        key: 'min-null',
        code: `${V}\nconst age = new FormControl<number | null>(null, Validators.min(18));\nconsole.log(age.valid);\nage.setValue(12);\nconsole.log(age.valid);`,
        correct: 'true, false',
        wrong: ['false, false', 'true, true', 'false, true'],
        why: '`min` ignores `null`; a missing age is not “less than 18”. Only an actual value below 18 fails.',
      },
      {
        key: 'pattern-empty',
        code: `${V}\nconst zip = new FormControl('', Validators.pattern(/^[0-9]{5}$/));\nconsole.log(zip.valid, zip.errors);`,
        correct: 'true null',
        wrong: ['false null', 'true {}', 'false [object Object]'],
        why: 'Like the other value validators, `pattern` treats an empty value as valid; add `Validators.required` if the field is mandatory.',
      },
    ],
  ),
  ...logsFamily(
    'ng-validators-pattern-anchors',
    5,
    'A string pattern and a `RegExp` pattern are treated differently.',
    [
      {
        key: 'string-vs-regexp',
        code: `${V}\nconst a = new FormControl('a12', Validators.pattern('[0-9]+'));\nconst b = new FormControl('a12', Validators.pattern(/[0-9]+/));\nconsole.log(a.valid, b.valid);`,
        correct: 'false true',
        wrong: ['true true', 'false false', 'true false'],
        why: 'A string pattern is wrapped in `^` and `$`, so it must match the whole value. A `RegExp` is used as written, and `/[0-9]+/` finds digits anywhere. Anchor your regexes explicitly.',
      },
      {
        key: 'anchored-regexp',
        code: `${V}\nconst a = new FormControl('12a', Validators.pattern(/^[0-9]+$/));\nconst b = new FormControl('12', Validators.pattern('[0-9]+'));\nconsole.log(a.valid, b.valid);`,
        correct: 'false true',
        wrong: ['true true', 'false false', 'true false'],
        why: 'The anchored regex rejects the trailing letter; the string pattern is anchored implicitly and `12` is all digits.',
      },
    ],
  ),
  ...blankFamily(
    'ng-validators-custom-fn',
    3,
    'A validator receives the control and returns an errors object, or `null` when the value is fine.',
    [
      {
        key: 'return-null',
        prompt: 'Complete the validator so a valid value has no errors.',
        template: `import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const noSpaces: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  String(control.value ?? '').includes(' ') ? { noSpaces: true } : {{blank:ok}};`,
        blanks: { ok: ['null'] },
        why: 'Returning `null` means “no errors”. An empty object `{}` would also type-check here, but Angular counts any object as errors, so the control would always be invalid.',
      },
      {
        key: 'return-type',
        prompt: 'Complete the return type of the validator.',
        template: `import { AbstractControl, ValidationErrors } from '@angular/forms';

export function forbidden(word: string) {
  return (control: AbstractControl): {{blank:type}} =>
    control.value === word ? { forbidden: { word } } : null;
}`,
        blanks: { type: ['ValidationErrors | null', 'null | ValidationErrors'] },
        why: 'Validators return `ValidationErrors | null`; this is exactly the `ValidatorFn` signature, so the factory’s result can be passed to a control.',
      },
      {
        key: 'factory',
        prompt: 'Complete the type so the factory can be passed to a control’s validators.',
        template: `import { AbstractControl, ValidatorFn } from '@angular/forms';

export function startsWith(prefix: string): {{blank:type}} {
  return (control: AbstractControl) =>
    String(control.value ?? '').startsWith(prefix) ? null : { startsWith: { prefix } };
}`,
        blanks: { type: ['ValidatorFn'] },
        why: 'A factory that takes configuration returns a `ValidatorFn`, the same shape as `Validators.minLength(3)`.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-validators-custom-types',
    3,
    'A `ValidatorFn` must return `ValidationErrors | null`, synchronously.',
    [
      {
        key: 'boolean',
        code: `import { AbstractControl, FormControl } from '@angular/forms';\nconst even = (c: AbstractControl) => c.value % 2 === 0;\nconst n = new FormControl(2, even);`,
        compiles: false,
        why: 'A validator does not return a boolean: it returns an errors object such as `{ even: true }` or `null`.',
      },
      {
        key: 'errors-object',
        code: `import { AbstractControl, FormControl } from '@angular/forms';\nconst even = (c: AbstractControl) => (c.value % 2 === 0 ? null : { even: true });\nconst n = new FormControl(2, even);`,
        compiles: true,
        why: 'The function returns `{ even: boolean } | null`, which matches `ValidationErrors | null`.',
      },
      {
        key: 'async-as-sync',
        code: `import { AbstractControl, FormControl } from '@angular/forms';\nimport { of } from 'rxjs';\nconst taken = (c: AbstractControl) => of(c.value === 'admin' ? { taken: true } : null);\nconst user = new FormControl('', taken);`,
        compiles: true,
        why: 'It compiles, which makes this bug dangerous: `ValidationErrors` is an object with `any` values, so an `Observable` fits the sync signature. At run time the observable object itself counts as errors and the control is always invalid. Pass it in `asyncValidators` instead.',
      },
      {
        key: 'async-option',
        code: `import { AbstractControl, FormControl } from '@angular/forms';\nimport { of } from 'rxjs';\nconst taken = (c: AbstractControl) => of(c.value === 'admin' ? { taken: true } : null);\nconst user = new FormControl('', { asyncValidators: [taken] });`,
        compiles: true,
        why: 'Async validators go in `asyncValidators`; they may return an `Observable` or a `Promise` of `ValidationErrors | null`.',
      },
    ],
  ),
  ...logsFamily(
    'ng-validators-cross-field',
    4,
    'A validator on a `FormGroup` sees all its controls, and its errors are stored on the group.',
    [
      {
        key: 'match',
        code: `import { AbstractControl, FormControl, FormGroup } from '@angular/forms';
const match = (g: AbstractControl) =>
  g.get('password')?.value === g.get('confirm')?.value ? null : { mismatch: true };
const form = new FormGroup(
  { password: new FormControl('secret'), confirm: new FormControl('secrte') },
  { validators: match },
);
console.log(form.hasError('mismatch'), form.controls.confirm.valid);`,
        correct: 'true true',
        wrong: ['true false', 'false false', 'false true'],
        why: "The error lives on the group, so `confirm` itself is valid. Show the message from `form.hasError('mismatch')`, not from the control.",
      },
      {
        key: 'date-range',
        code: `import { AbstractControl, FormControl, FormGroup } from '@angular/forms';
const range = (g: AbstractControl) =>
  g.value.from <= g.value.to ? null : { range: true };
const form = new FormGroup(
  { from: new FormControl(5), to: new FormControl(3) },
  { validators: range },
);
form.controls.to.setValue(8);
console.log(form.valid, form.errors);`,
        correct: 'true null',
        wrong: ['false null', 'false [object Object]', 'true {}'],
        why: 'Changing a child revalidates its ancestors, so the group validator runs again and the error disappears.',
      },
    ],
  ),
  ...outputFamily(
    'ng-validators-async-pending',
    4,
    [
      'Async validators run only after all sync validators pass, and the control is `PENDING` while they run.',
    ],
    [
      {
        key: 'pending',
        code: `import { AbstractControl, FormControl } from '@angular/forms';
import { delay, of } from 'rxjs';
const unique = (c: AbstractControl) =>
  of(c.value === 'admin' ? { taken: true } : null).pipe(delay(10));
const user = new FormControl('admin', { asyncValidators: [unique] });
console.log(user.status);
setTimeout(() => console.log(user.status, user.hasError('taken')), 50);`,
        output: 'PENDING\nINVALID true',
        why: 'While the observable has not emitted, the status is `PENDING`; when it emits `{ taken: true }` the control becomes `INVALID`.',
      },
      {
        key: 'sync-first',
        code: `import { AbstractControl, FormControl, Validators } from '@angular/forms';
import { delay, of } from 'rxjs';
const unique = (c: AbstractControl) => {
  console.log('checking', c.value);
  return of(null).pipe(delay(10));
};
const user = new FormControl('', { validators: [Validators.required], asyncValidators: [unique] });
console.log(user.status);
user.setValue('ada');
console.log(user.status);`,
        output: 'INVALID\nchecking ada\nPENDING',
        why: 'With the empty value `required` fails, so the async validator is skipped (no request). Once the sync validators pass, it runs and the control is `PENDING` until it answers.',
      },
    ],
  ),
  ...logsFamily(
    'ng-validators-dynamic',
    4,
    'Changing validators does not recalculate validity on its own.',
    [
      {
        key: 'add-validators',
        code: `${V}\nconst phone = new FormControl('');\nphone.addValidators(Validators.required);\nconsole.log(phone.valid);\nphone.updateValueAndValidity();\nconsole.log(phone.valid);`,
        correct: 'true, false',
        wrong: ['false, false', 'true, true', 'false, true'],
        why: '`addValidators` only changes the list. The status is recalculated on the next value change or when you call `updateValueAndValidity()`.',
      },
      {
        key: 'set-validators',
        code: `${V}\nconst code = new FormControl('ab', Validators.minLength(3));\ncode.setValidators(Validators.maxLength(5));\nconsole.log(code.valid);\ncode.setValue('ab');\nconsole.log(code.valid);`,
        correct: 'false, true',
        wrong: ['true, true', 'false, false', 'true, false'],
        why: '`setValidators` replaces the list, but the old result stays until validation runs again; the next `setValue` validates with `maxLength(5)` only.',
      },
    ],
  ),
  ...renderFamily(
    'ng-validators-messages',
    2,
    'Read the error keys with `hasError` to pick the message.',
    [
      {
        key: 'min-length',
        code: `${CORE}
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<input [formControl]="pin" />
  @if (pin.hasError('required')) { <p>PIN is required</p> }
  @if (pin.hasError('minlength')) { <p>PIN is too short</p> }\`,
})
export class App {
  pin = new FormControl('', [Validators.required, Validators.minLength(4)]);
}`,
        actions: [{ input: 'input', value: '12' }],
        correct: 'PIN is too short',
        wrong: ['PIN is required', 'PIN is required PIN is too short', ''],
        why: 'After typing `12`, `required` passes and `minLength(4)` fails, so only the `minlength` message shows.',
      },
      {
        key: 'max',
        code: `${CORE}
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<input type="number" [formControl]="qty" />
  @if (qty.hasError('max')) { <p>At most {{ qty.getError('max').max }}</p> }
  @if (qty.hasError('min')) { <p>At least {{ qty.getError('min').min }}</p> }\`,
})
export class App {
  qty = new FormControl(1, [Validators.min(1), Validators.max(10)]);
}`,
        actions: [{ input: 'input', value: '12' }],
        correct: 'At most 10',
        wrong: ['At least 1', 'At most 12', ''],
        why: 'The number input gives the control `12`, which fails `max(10)`. The `max` error object carries the limit (`max`) and the value (`actual`).',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-validators-debugging',
    3,
    'Ask where the validator is attached and when it runs.',
    [
      {
        key: 'group-error-on-control',
        scenario:
          "A sign-up form has a group validator that returns `{ mismatch: true }`. The template shows `@if (form.controls.confirm.hasError('mismatch')) { <p>Passwords differ</p> }`, but the message never appears.",
        question: 'Why?',
        correct:
          "The error is stored on the group, so it must be read with `form.hasError('mismatch')`",
        wrong: [
          'Group validators only run on submit',
          '`hasError` only works for built-in validators',
          'The validator must return `false` instead of an object',
        ],
        why: 'A validator’s errors belong to the control it is attached to. A group validator can also call `setErrors` on a child, but by default the result is on the group.',
      },
      {
        key: 'async-flood',
        scenario:
          'A username field has an async validator that calls `GET /users/exists?name=…`. The network tab shows a request for every keystroke.',
        question: 'Which change reduces the requests most directly?',
        correct:
          "Create the control with `updateOn: 'blur'`, so validation runs when the user leaves the field",
        wrong: [
          'Move the validator into `validators` instead of `asyncValidators`',
          'Add `Validators.required` after the async validator in the list',
          'Call `markAsPristine()` after every request',
        ],
        why: "`updateOn: 'blur'` updates the value and runs validators on blur only. Debouncing inside the validator (e.g. `timer(300).pipe(switchMap(...))`) is the alternative when you need live feedback.",
      },
      {
        key: 'empty-email',
        scenario:
          "A contact form uses `email: new FormControl('', Validators.email)`. QA reports that the form can be submitted with the email left empty, although email is mandatory.",
        question: 'What is missing?',
        correct: '`Validators.required`: the email validator accepts an empty value',
        wrong: [
          '`Validators.pattern` with an email regex instead of `Validators.email`',
          'An async validator to check the address exists',
          '`nonNullable: true` on the control',
        ],
        why: 'Format validators let empty values pass so optional fields work. A mandatory field needs `required` in addition to the format check.',
      },
    ],
  ),
];
// ---------------------------------------------------------------- Form state

export const formState: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-form-state-flags',
    1,
    '`dirty` is about the value, `touched` is about focus.',
    [
      {
        key: 'dirty',
        question: 'When does a control become `dirty`?',
        correct: 'When the user changes its value in the UI',
        wrong: [
          'When the user focuses and leaves the field',
          'When any code calls `setValue` on it',
          'When it has a validation error',
        ],
        why: '`dirty` (the opposite of `pristine`) records that the user edited the value. Programmatic changes leave it as it is.',
      },
      {
        key: 'touched',
        question: 'When does a control become `touched`?',
        correct: 'When the user leaves the field (a `blur` event)',
        wrong: [
          'On the first keystroke in the field',
          'As soon as the field is rendered',
          'When the value differs from the initial value',
        ],
        why: '`touched` is set on blur, so a user who is still typing in the field for the first time does not see errors yet.',
      },
    ],
  ),
  ...logsFamily(
    'ng-form-state-programmatic',
    2,
    'Interaction flags record what the user did, not what the code did.',
    [
      {
        key: 'set-value',
        code: `${FC}\nconst c = new FormControl('a');\nc.setValue('b');\nconsole.log(c.dirty, c.touched, c.value);`,
        correct: 'false false b',
        wrong: ['true false b', 'true true b', 'false false a'],
        why: '`setValue` changes the value but not the interaction flags. Call `markAsDirty()` yourself if code changes should count as edits.',
      },
      {
        key: 'mark-all',
        code: `${FC}\nconst form = new FormGroup({\n  name: new FormControl(''),\n  address: new FormGroup({ city: new FormControl('') }),\n});\nform.markAllAsTouched();\nconsole.log(form.touched, form.controls.address.controls.city.touched);`,
        correct: 'true true',
        wrong: ['true false', 'false true', 'false false'],
        why: '`markAllAsTouched` walks the whole tree, nested groups included. `markAsTouched` on the group would only mark the group itself.',
      },
      {
        key: 'mark-group',
        code: `${FC}\nconst form = new FormGroup({ name: new FormControl('') });\nform.markAsTouched();\nconsole.log(form.touched, form.controls.name.touched);`,
        correct: 'true false',
        wrong: ['true true', 'false false', 'false true'],
        why: '`markAsTouched` marks the control and its ancestors, not its descendants. Use `markAllAsTouched` to reveal errors on every field.',
      },
    ],
  ),
  ...renderFamily(
    'ng-form-state-user-input',
    3,
    'Typing dispatches `input`; leaving the field dispatches `blur`. Which flag needs which?',
    [
      {
        key: 'typing',
        code: `${CORE}
import { FormControl, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<input [formControl]="name" />
  <p>dirty: {{ name.dirty }}, touched: {{ name.touched }}</p>\`,
})
export class App {
  name = new FormControl('');
}`,
        actions: [{ input: 'input', value: 'Ada' }],
        correct: 'dirty: true, touched: false',
        wrong: [
          'dirty: true, touched: true',
          'dirty: false, touched: false',
          'dirty: false, touched: true',
        ],
        why: 'The `input` event changes the value from the UI, which marks the control dirty. `touched` waits for the `blur` event.',
      },
      {
        key: 'update-on-blur',
        code: `${CORE}
import { FormControl, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<input [formControl]="name" />
  <p>value: {{ name.value }}, dirty: {{ name.dirty }}</p>\`,
})
export class App {
  name = new FormControl('Bo', { updateOn: 'blur' });
}`,
        actions: [{ input: 'input', value: 'Ada' }],
        correct: 'value: Bo, dirty: false',
        wrong: ['value: Ada, dirty: true', 'value: Ada, dirty: false', 'value: Bo, dirty: true'],
        why: "With `updateOn: 'blur'` the control keeps the typed text pending and only takes it (and becomes dirty and revalidates) when the field loses focus.",
      },
    ],
  ),
  ...logsFamily(
    'ng-form-state-disable',
    3,
    'A disabled control is neither valid nor invalid, and it no longer counts for its parent.',
    [
      {
        key: 'status',
        code: `${V}\nconst c = new FormControl('', Validators.required);\nc.disable();\nconsole.log(c.status, c.valid, c.invalid);`,
        correct: 'DISABLED false false',
        wrong: ['INVALID false true', 'DISABLED true false', 'VALID true false'],
        why: 'Disabling sets the status to `DISABLED` and skips validation, so `valid` and `invalid` are both `false`.',
      },
      {
        key: 'parent',
        code: `${V}\nconst form = new FormGroup({\n  name: new FormControl('Ada'),\n  vat: new FormControl('', Validators.required),\n});\nconsole.log(form.valid);\nform.controls.vat.disable();\nconsole.log(form.valid);`,
        correct: 'false, true',
        wrong: ['false, false', 'true, true', 'true, false'],
        why: 'The group ignores disabled children: with the required `vat` field disabled, the remaining controls are valid, so the form is valid.',
      },
      {
        key: 'enable',
        code: `${V}\nconst form = new FormGroup({ vat: new FormControl('', Validators.required) });\nform.controls.vat.disable();\nform.controls.vat.enable();\nconsole.log(form.status);`,
        correct: 'INVALID',
        wrong: ['VALID', 'DISABLED', 'PENDING'],
        why: '`enable()` revalidates the control, and the empty required value makes it, and the group, invalid again.',
      },
    ],
  ),
  ...logsFamily(
    'ng-form-state-reset',
    3,
    '`reset()` restores the value and the interaction flags; what value depends on the control’s nullability.',
    [
      {
        key: 'flags',
        code: `${FC}\nconst c = new FormControl('a');\nc.markAsDirty();\nc.markAsTouched();\nc.reset();\nconsole.log(c.value, c.dirty, c.touched);`,
        correct: 'null false false',
        wrong: ['a false false', 'null true true', 'a true false'],
        why: '`reset()` makes the control pristine and untouched again, and, because it is nullable, sets the value to `null`.',
      },
      {
        key: 'non-nullable',
        code: `${FC}\nconst c = new FormControl('a', { nonNullable: true });\nc.setValue('b');\nc.reset();\nconsole.log(c.value, c.defaultValue);`,
        correct: 'a a',
        wrong: ['null a', 'b a', ' a'],
        why: 'A non-nullable control remembers its initial value as `defaultValue`, and `reset()` returns to it.',
      },
      {
        key: 'with-value',
        code: `${FC}\nconst form = new FormGroup({\n  name: new FormControl('Ada', { nonNullable: true }),\n  city: new FormControl('Rome'),\n});\nform.reset({ city: 'Oslo' });\nconsole.log(form.value.name, form.value.city);`,
        correct: 'Ada Oslo',
        wrong: ['null Oslo', 'undefined Oslo', 'Ada Rome'],
        why: 'A value passed to `reset` wins; controls without one go back to their default, the initial value for `name` because it is non-nullable.',
      },
    ],
  ),
  ...renderFamily(
    'ng-form-state-show-errors',
    3,
    'Messages that wait for `touched` stay hidden until the field is left or touched programmatically.',
    [
      {
        key: 'mark-all-on-submit',
        code: `${RF.replace('FormGroup,', 'FormGroup, Validators,')}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<form [formGroup]="form" (ngSubmit)="save()">
    <input formControlName="email" />
    @if (form.controls.email.invalid && form.controls.email.touched) { <p>Email is required</p> }
    <button type="submit">Send</button>
  </form>\`,
})
export class App {
  form = new FormGroup({ email: new FormControl('', Validators.required) });
  save() {
    if (this.form.invalid) this.form.markAllAsTouched();
  }
}`,
        actions: [{ click: 'button' }],
        correct: 'Email is required Send',
        wrong: ['Send', 'Email is required', 'Send Email is required'],
        why: 'The field was never blurred, but `markAllAsTouched()` on an invalid submit marks it touched, so the message appears above the button.',
      },
      {
        key: 'no-mark',
        code: `${RF.replace('FormGroup,', 'FormGroup, Validators,')}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<form [formGroup]="form" (ngSubmit)="save()">
    <input formControlName="email" />
    @if (form.controls.email.invalid && form.controls.email.touched) { <p>Required</p> }
    <button type="submit">Send</button>
  </form>\`,
})
export class App {
  form = new FormGroup({ email: new FormControl('', Validators.required) });
  save() {
    if (this.form.valid) console.log('saved');
  }
}`,
        actions: [{ click: 'button' }],
        correct: 'Send',
        wrong: ['Required Send', 'Required', 'Send saved'],
        why: 'Submitting does not touch the controls, so the condition stays false and the user gets no feedback at all. Mark them touched on submit, or also check `submitted` on `FormGroupDirective`.',
      },
      {
        key: 'dirty-condition',
        code: `${RF.replace('FormGroup,', 'FormGroup, Validators,')}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<form [formGroup]="form">
    <input formControlName="code" />
    @if (form.controls.code.invalid && form.controls.code.dirty) { <p>At least 3 characters</p> }
  </form>\`,
})
export class App {
  form = new FormGroup({ code: new FormControl('', Validators.minLength(3)) });
}`,
        actions: [{ input: 'input', value: 'ab' }],
        correct: 'At least 3 characters',
        wrong: ['', 'At least 3 characters ab', 'ab'],
        why: 'Typing makes the control dirty and `ab` fails `minLength(3)`, so the message appears while the user types. Input values are not part of the text.',
      },
    ],
  ),
  ...blankFamily('ng-form-state-submit', 2, 'On an invalid submit, reveal every error and stop.', [
    {
      key: 'mark-all',
      prompt: 'Complete the submit handler so every invalid field shows its error message.',
      template: `${RF.replace('FormGroup,', 'FormGroup, Validators,')}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<form [formGroup]="form" (ngSubmit)="save()"><input formControlName="name" /></form>\`,
})
export class App {
  form = new FormGroup({ name: new FormControl('', Validators.required) });
  save() {
    if (this.form.invalid) {
      this.form.{{blank:method}}();
      return;
    }
  }
}`,
      blanks: { method: ['markAllAsTouched'] },
      why: '`markAllAsTouched()` marks every control in the tree as touched, which is what “show errors after touched” templates check.',
    },
    {
      key: 'disable-button',
      prompt:
        'Complete the binding so the button is disabled while the form is invalid or still validating.',
      template: `${RF.replace('FormGroup,', 'FormGroup, Validators,')}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<form [formGroup]="form"><input formControlName="name" />
    <button [disabled]="!form.{{blank:flag}}">Save</button></form>\`,
})
export class App {
  form = new FormGroup({ name: new FormControl('', Validators.required) });
}`,
      blanks: { flag: ['valid'] },
      why: '`valid` is only `true` when there are no errors and no pending async validators, so `!form.valid` covers both. `form.invalid` would let the user click while validation is pending.',
    },
  ]),
  ...ngCompilesFamily(
    'ng-form-state-status-types',
    4,
    'Status values are an upper-case string union, and directive flags can be `null`.',
    [
      {
        key: 'lower-case',
        code: `${FC}\nconst c = new FormControl('');\nif (c.status === 'pending') console.log('wait');`,
        compiles: false,
        why: "`status` is `FormControlStatus`: `'VALID' | 'INVALID' | 'PENDING' | 'DISABLED'`. TypeScript reports a comparison with `'pending'` as having no overlap.",
      },
      {
        key: 'upper-case',
        code: `${FC}\nconst c = new FormControl('');\nif (c.status === 'PENDING') console.log('wait');`,
        compiles: true,
        why: 'The upper-case literal is a member of `FormControlStatus`.',
      },
      {
        key: 'directive-valid',
        code: `import { NgForm } from '@angular/forms';\ndeclare const f: NgForm;\nconst ok: boolean = f.valid;`,
        compiles: false,
        why: 'On a directive (`NgForm`, `NgModel`, `FormGroupDirective`) `valid` is `boolean | null`, because the directive may not have a control yet. On a `FormControl` it is a plain `boolean`.',
      },
    ],
  ),
  ...logsFamily(
    'ng-form-state-pending',
    5,
    '`valid` and `invalid` are not opposites: there are four statuses.',
    [
      {
        key: 'group-pending',
        code: `import { FormControl, FormGroup } from '@angular/forms';
import { delay, of } from 'rxjs';
const slow = () => of(null).pipe(delay(10));
const form = new FormGroup({
  user: new FormControl('ada', { asyncValidators: [slow] }),
  city: new FormControl('Rome'),
});
console.log(form.status, form.valid, form.invalid);`,
        correct: 'PENDING false false',
        wrong: ['VALID true false', 'PENDING false true', 'INVALID false true'],
        why: 'A pending child makes the group `PENDING`, in which it is neither valid nor invalid. A submit button guarded by `form.invalid` would be enabled here.',
      },
      {
        key: 'invalid-wins',
        code: `import { FormControl, FormGroup, Validators } from '@angular/forms';
import { delay, of } from 'rxjs';
const slow = () => of(null).pipe(delay(10));
const form = new FormGroup({
  user: new FormControl('ada', { asyncValidators: [slow] }),
  city: new FormControl('', Validators.required),
});
console.log(form.status);`,
        correct: 'PENDING',
        wrong: ['INVALID', 'VALID', 'DISABLED'],
        why: 'A pending child takes precedence over an invalid sibling: the group is `PENDING`, so `form.invalid` is `false` although `city` is invalid. Only errors on the group itself make it `INVALID` right away.',
      },
    ],
  ),
  ...outputFamily(
    'ng-form-state-events',
    5,
    ['`control.events` emits typed event objects for value, status, pristine and touched changes.'],
    [
      {
        key: 'touched-event',
        code: `import { FormControl, PristineChangeEvent, TouchedChangeEvent } from '@angular/forms';
const c = new FormControl('');
c.events.subscribe((e) => {
  if (e instanceof TouchedChangeEvent) console.log('touched', e.touched);
  if (e instanceof PristineChangeEvent) console.log('pristine', e.pristine);
});
c.markAsTouched();
c.markAsDirty();
c.setValue('x');`,
        output: 'touched true\npristine false',
        why: '`markAsTouched` and `markAsDirty` emit their events; `setValue` emits value and status events, which this subscriber ignores. Unlike `valueChanges`, `events` also reports touched and pristine changes.',
      },
      {
        key: 'status-event',
        code: `import { FormControl, StatusChangeEvent, Validators } from '@angular/forms';
const c = new FormControl('', Validators.required);
c.events.subscribe((e) => {
  if (e instanceof StatusChangeEvent) console.log(e.status);
});
c.setValue('a');
c.setValue('b');
c.setValue('');`,
        output: 'VALID\nVALID\nINVALID',
        why: 'A status event is emitted on every validation run, even when the status did not change (the second `VALID`). Add `distinctUntilChanged` if you only care about transitions.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-form-state-debugging',
    4,
    'Check which flag the template or handler relies on.',
    [
      {
        key: 'errors-on-load',
        scenario:
          'A new customer form shows “Name is required” in red the moment it opens, before the user has done anything. The template uses `@if (form.controls.name.invalid) { … }`.',
        question: 'What is the usual fix?',
        correct: 'Also require `touched` (or a submitted flag) before showing the message',
        wrong: [
          'Remove `Validators.required` and validate on the server',
          "Initialize the control with `null` instead of `''`",
          'Call `updateValueAndValidity()` in `ngOnInit`',
        ],
        why: 'A required field is invalid from the start; that is correct. Showing the message only after interaction (or submit) is a UX decision the template has to make.',
      },
      {
        key: 'disabled-attribute',
        scenario:
          'A developer writes `<input formControlName="email" [disabled]="locked()" />`. The console warns about it, and the control’s `disabled` state does not follow `locked()`.',
        question: 'What is the recommended approach?',
        correct:
          'Call `control.disable()` / `enable()` from the class (e.g. in an `effect` on `locked`)',
        wrong: [
          'Use `[attr.disabled]` instead so the browser disables it',
          'Wrap the input in a `<fieldset>` with `[disabled]`',
          'Use `[readonly]` and keep the control enabled',
        ],
        why: 'With reactive forms the control is the source of truth for disabled state. The `[disabled]` attribute only changes the DOM, so validity and `value` would not match what the user sees.',
      },
      {
        key: 'pending-submit',
        scenario:
          'A form uses `<button [disabled]="form.invalid">`. Users can click it while the async “username taken” check is still running, and the server rejects the duplicate name.',
        question: 'Which condition should the button use?',
        correct: '`[disabled]="!form.valid"`, which is also true while the form is `PENDING`',
        wrong: [
          '`[disabled]="form.invalid && form.dirty"`',
          '`[disabled]="form.pristine"`',
          '`[disabled]="form.errors !== null"`',
        ],
        why: 'During async validation the status is `PENDING`, so `invalid` is `false`. `!valid` blocks both invalid and pending forms.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- FormArray

const FA = "import { FormArray, FormControl, FormGroup } from '@angular/forms';";
const RFA = `${CORE}\nimport { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';`;

export const formArrays: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-form-arrays-basics',
    1,
    'Choose the container by how the fields are identified: by fixed names, or by position in a list.',
    [
      {
        key: 'phone-numbers',
        question: 'A user can enter any number of phone numbers. Which container fits best?',
        correct: '`FormArray<FormControl<string>>`',
        wrong: [
          '`FormGroup` with keys `phone1` … `phone10`',
          'One `FormControl<string>` holding a comma-separated list',
          '`FormGroup<{ phones: FormControl<string> }>`',
        ],
        why: 'A `FormArray` holds a variable number of controls of the same kind, each with its own validation and state.',
      },
      {
        key: 'fixed-fields',
        question: 'A form always has `street`, `city` and `zip`. Which container fits best?',
        correct: '`FormGroup` with one control per field',
        wrong: [
          '`FormArray` of three controls',
          '`FormRecord` with string keys',
          'Three unrelated `FormControl`s without a container',
        ],
        why: 'Known, named fields belong in a `FormGroup`, which types each key. Arrays are for lists; `FormRecord` for keys only known at run time.',
      },
    ],
  ),
  ...logsFamily(
    'ng-form-arrays-ops',
    2,
    'A `FormArray` works like a list of controls: `push`, `insert`, `removeAt`, `at`, `length`.',
    [
      {
        key: 'push-remove',
        code: `${FA}\nconst tags = new FormArray([new FormControl('a'), new FormControl('b')]);\ntags.push(new FormControl('c'));\ntags.removeAt(0);\nconsole.log(tags.length, tags.value.join('+'));`,
        correct: '2 b+c',
        wrong: ['3 a+b+c', '2 a+c', '2 a+b'],
        why: "`FormArray` works like a list of controls: `push` adds `c` at the end (`a, b, c`), then `removeAt(0)` removes the first control, leaving `b` and `c`. `length` is 2 and `value` is `['b', 'c']`.",
      },
      {
        key: 'insert-at',
        code: `${FA}\nconst steps = new FormArray([new FormControl('wash'), new FormControl('dry')]);\nsteps.insert(1, new FormControl('rinse'));\nconsole.log(steps.at(1).value, steps.at(-1).value);`,
        correct: 'rinse dry',
        wrong: ['dry rinse', 'rinse undefined', 'wash dry'],
        why: '`insert(1, …)` places the control at index 1 and shifts the others; `at` accepts negative indexes counted from the end.',
      },
      {
        key: 'clear',
        code: `${FA}\nconst items = new FormArray([new FormControl(1), new FormControl(2)]);\nitems.clear();\nitems.push(new FormControl(3));\nconsole.log(items.length, items.value.join('+'));`,
        correct: '1 3',
        wrong: ['3 1+2+3', '0', '1 1'],
        why: '`clear()` removes every control (the array object stays the same, so template bindings keep working).',
      },
    ],
  ),
  ...typeFamily(
    'ng-form-arrays-types',
    3,
    'A `FormArray` is typed by the control type of its items.',
    [
      {
        key: 'builder',
        code: `import { FormBuilder } from '@angular/forms';\ndeclare const fb: FormBuilder;\nconst tags = fb.nonNullable.array(['angular']);`,
        expression: 'tags',
        correct: 'FormArray<FormControl<string>>',
        wrong: [
          'FormArray<string>',
          'FormControl<string[]>',
          'FormArray<FormControl<string | null>>',
        ],
        why: '`fb.nonNullable.array([...])` wraps each value in a non-nullable `FormControl`.',
      },
      {
        key: 'value',
        code: `${FA}\nconst prices = new FormArray([new FormControl(10)]);\nconst v = prices.value;`,
        expression: 'v',
        correct: '(number | null)[]',
        wrong: ['number[]', 'Partial<number>[]', 'FormControl<number | null>[]'],
        why: 'The value is an array of the items’ values; the controls are nullable, so each item is `number | null`.',
      },
      {
        key: 'group-items',
        code: `${FA}\nconst lines = new FormArray([\n  new FormGroup({ sku: new FormControl(''), qty: new FormControl(1) }),\n]);\nconst first = lines.at(0);`,
        expression: 'first',
        correct: 'FormGroup<{ sku: FormControl<string | null>; qty: FormControl<number | null> }>',
        wrong: ['AbstractControl', '{ sku: string | null; qty: number | null }', 'FormGroup<any>'],
        why: '`at` returns the typed item control, so `lines.at(0).controls.qty` is typed too.',
      },
    ],
    ngTypes,
  ),
  ...renderFamily(
    'ng-form-arrays-render',
    3,
    'Each button changes the array; the `@for` block renders one row per control.',
    [
      {
        key: 'add',
        code: `${RFA}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<form [formGroup]="form">
    <div formArrayName="emails">
      @for (ctrl of form.controls.emails.controls; track ctrl) {
        <input [formControlName]="$index" />
      }
    </div>
  </form>
  <button (click)="add()">Add</button>
  <p>{{ form.controls.emails.length }} emails</p>\`,
})
export class App {
  form = new FormGroup({ emails: new FormArray([new FormControl('')]) });
  add() {
    this.form.controls.emails.push(new FormControl(''));
  }
}`,
        actions: [{ click: 'button', times: 2 }],
        correct: 'Add 3 emails',
        wrong: ['Add 1 emails', 'Add 2 emails', '3 emails Add'],
        why: 'The array starts with one control and each click pushes another. Input values are not text, so only the button and the paragraph show.',
      },
      {
        key: 'remove',
        code: `${RFA}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`@for (ctrl of items.controls; track ctrl) {
    <p>{{ ctrl.value }} <button (click)="items.removeAt($index)">x</button></p>
  }\`,
})
export class App {
  items = new FormArray([new FormControl('tea'), new FormControl('milk'), new FormControl('jam')]);
}`,
        actions: [{ click: 'button', nth: 1 }],
        correct: 'tea x jam x',
        wrong: ['milk x jam x', 'tea x milk x', 'tea x milk x jam x'],
        why: 'The second button removes index 1, `milk`. Tracking by the control object keeps the remaining rows attached to the right controls.',
      },
      {
        key: 'group-rows',
        code: `${RFA}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`@for (line of lines.controls; track line) {
    <p>{{ line.value.sku }}: {{ line.value.qty }}</p>
  }
  <p>Total: {{ total() }}</p>\`,
})
export class App {
  lines = new FormArray([
    new FormGroup({ sku: new FormControl('A1'), qty: new FormControl(2) }),
    new FormGroup({ sku: new FormControl('B2'), qty: new FormControl(3) }),
  ]);
  total() {
    return this.lines.getRawValue().reduce((sum, l) => sum + (l.qty ?? 0), 0);
  }
}`,
        correct: 'A1: 2 B2: 3 Total: 5',
        wrong: ['A1: 2 B2: 3 Total: 23', 'A1: 2 Total: 5', 'Total: 5'],
        why: 'Each item is a `FormGroup`, so `line.value` is an object; the total sums the `qty` values of the raw array value.',
      },
    ],
  ),
  ...blankFamily(
    'ng-form-arrays-template',
    3,
    'Inside `formArrayName`, children are addressed by their index.',
    [
      {
        key: 'array-name',
        prompt: 'Complete the directive that makes the `tags` array the parent of the inputs.',
        template: `${RFA}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<form [formGroup]="form">
    <div {{blank:directive}}="tags">
      @for (tag of form.controls.tags.controls; track tag) {
        <input [formControlName]="$index" />
      }
    </div>
  </form>\`,
})
export class App {
  form = new FormGroup({ tags: new FormArray([new FormControl('')]) });
}`,
        blanks: { directive: ['formArrayName'] },
        why: '`formArrayName` looks up the array in the parent group; the `[formControlName]="$index"` children then look up their control by index.',
      },
      {
        key: 'group-name',
        prompt: 'Complete the binding that makes each row’s `FormGroup` the parent of its inputs.',
        template: `${RFA}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<form [formGroup]="form">
    <div formArrayName="lines">
      @for (line of form.controls.lines.controls; track line) {
        <div [{{blank:directive}}]="$index">
          <input formControlName="sku" /><input formControlName="qty" />
        </div>
      }
    </div>
  </form>\`,
})
export class App {
  form = new FormGroup({
    lines: new FormArray([new FormGroup({ sku: new FormControl(''), qty: new FormControl(1) })]),
  });
}`,
        blanks: { directive: ['formGroupName'] },
        why: '`[formGroupName]="$index"` selects the item group by index; `formControlName` inside it then finds `sku` and `qty`. The brackets matter: the index is a number, not the string `"$index"`.',
      },
      {
        key: 'push',
        prompt: 'Complete the method that adds an empty row.',
        template: `import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder } from '@angular/forms';

@Component({ selector: 'app-root', template: '' })
export class App {
  private fb = inject(NonNullableFormBuilder);
  emails = this.fb.array(['']);
  addEmail() {
    this.emails.{{blank:method}}(this.fb.control(''));
  }
}`,
        blanks: { method: ['push'] },
        why: '`push` appends a control at the end; `insert(index, control)` would add it at a position.',
      },
    ],
  ),
  ...logsFamily(
    'ng-form-arrays-validity',
    3,
    'An array is invalid when an item is invalid, or when a validator on the array itself fails.',
    [
      {
        key: 'item-invalid',
        code: `${FA}\nimport { Validators } from '@angular/forms';\nconst emails = new FormArray([\n  new FormControl('ada@example.com', Validators.email),\n  new FormControl('nope', Validators.email),\n]);\nconsole.log(emails.valid);\nemails.removeAt(1);\nconsole.log(emails.valid);`,
        correct: 'false, true',
        wrong: ['true, true', 'false, false', 'true, false'],
        why: 'The invalid second item makes the array invalid; removing it revalidates the array.',
      },
      {
        key: 'array-validator',
        code: `${FA}\nimport { Validators } from '@angular/forms';\nconst a = new FormArray<FormControl<string | null>>([], Validators.minLength(1));\nconst b = new FormArray<FormControl<string | null>>([], Validators.required);\nconsole.log(a.valid, b.valid);`,
        correct: 'true false',
        wrong: ['false false', 'true true', 'false true'],
        why: 'Like every length validator, `minLength` lets empty values pass, and an empty array counts as empty. For “at least one item”, put `Validators.required` on the array (or write a custom validator).',
      },
    ],
  ),
  ...throwsFamily(
    'ng-form-arrays-errors',
    4,
    'Array directives and `setValue` check the structure at run time.',
    [
      {
        key: 'array-name-without-group',
        code: `${RFA}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<div formArrayName="tags"><input [formControlName]="0" /></div>\`,
})
export class App {
  tags = new FormArray([new FormControl('')]);
}`,
        component: 'App',
        error: 'formArrayName must be used with a parent formGroup',
        correct:
          'It throws: `formArrayName` must be inside a `[formGroup]`; a standalone array needs `[formArray]` instead',
        wrong: [
          'It renders; Angular finds `tags` on the component by name',
          'It renders an input not connected to any control',
          'It is a compile error: `formArrayName` is not a known attribute',
        ],
        why: '`formArrayName` looks the name up in a parent group. For an array that is a component field, bind it directly with `[formArray]="tags"`.',
      },
      {
        key: 'set-value-length',
        code: `${FA}\nconst tags = new FormArray([new FormControl('a'), new FormControl('b')]);\ntags.setValue(['x']);`,
        error: 'Must supply a value for form control at index: 1',
        correct: 'It throws: `setValue` needs a value for every item (index 1 is missing)',
        wrong: [
          'It sets item 0 to `x` and removes item 1',
          'It sets item 0 to `x` and leaves item 1 as `b`',
          'It replaces the array with one new control',
        ],
        why: "`setValue` does not change the array’s length. Use `patchValue(['x'])` to update only the first item, or `clear()` and `push` to rebuild the list.",
      },
      {
        key: 'index-out-of-range',
        code: `${RFA}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`<form [formGroup]="form"><div formArrayName="tags">
    <input [formControlName]="1" />
  </div></form>\`,
})
export class App {
  form = new FormGroup({ tags: new FormArray([new FormControl('')]) });
}`,
        component: 'App',
        error: 'Cannot find control with path',
        correct: 'It throws: there is no control at `tags -> 1`',
        wrong: [
          'It renders an empty input and creates the control',
          'It renders the input bound to index 0',
          'It is a compile error: the index is out of range',
        ],
        why: 'Indexes are looked up at run time; render rows from the array’s `controls` so the template cannot ask for an index that does not exist.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-form-arrays-typed',
    3,
    'Typed arrays only accept controls of their item type.',
    [
      {
        key: 'wrong-item',
        code: `${FA}\nconst qtys = new FormArray([new FormControl(1)]);\nqtys.push(new FormControl('2'));`,
        compiles: false,
        why: 'The array is `FormArray<FormControl<number | null>>`, so a `FormControl<string | null>` cannot be pushed.',
      },
      {
        key: 'group-shape',
        code: `${FA}\nconst lines = new FormArray([\n  new FormGroup({ sku: new FormControl(''), qty: new FormControl(1) }),\n]);\nlines.push(new FormGroup({ sku: new FormControl('') }));`,
        compiles: false,
        why: 'Every item must be the same `FormGroup` type; the pushed group lacks `qty`. A helper such as `newLine()` keeps rows consistent.',
      },
      {
        key: 'patch-items',
        code: `${FA}\nconst qtys = new FormArray([new FormControl(1), new FormControl(2)]);\nqtys.patchValue([5]);`,
        compiles: true,
        why: '`patchValue` on an array accepts fewer items and updates them by index, leaving the rest.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-form-arrays-debugging',
    4,
    'Look at how rows are identified when items move or disappear.',
    [
      {
        key: 'track-index',
        scenario:
          'Rows of a `FormArray` are rendered with `@for (row of lines.controls; track $index)`, and each row has a child component holding local UI state (an expanded panel). After `removeAt(0)`, the expanded state jumps to the wrong row.',
        question: 'What fixes it?',
        correct: '`track row`: track by the control object, so each view stays with its control',
        wrong: [
          'Call `lines.updateValueAndValidity()` after removing',
          'Replace `removeAt(0)` with `setValue` of the remaining values',
          'Wrap the `@for` in an `@if` that recreates the list',
        ],
        why: 'With `track $index`, the view at index 0 is reused for what used to be row 1. Tracking the control identity moves views with their controls.',
      },
      {
        key: 'load-data',
        scenario:
          'An edit page receives an order with three lines and calls `this.form.patchValue(order)`. The form’s `lines` array was created with one empty row, and only the first line shows up.',
        question: 'Why, and what is the fix?',
        correct:
          '`patchValue` does not add array items; rebuild `lines` with one group per line (e.g. `clear()` then `push`) first',
        wrong: [
          '`patchValue` skips arrays; use `setValue(order)` instead',
          'The form needs `markAllAsTouched()` before `patchValue`',
          'The array must be created with `nonNullable: true`',
        ],
        why: 'Both `patchValue` and `setValue` only fill existing controls (and `setValue` would throw for the missing items). The structure has to match the data before you set values.',
      },
      {
        key: 'record',
        scenario:
          'A settings form shows one checkbox per feature flag; the flag names come from the server (`{ darkMode: true, beta: false, … }`) and change over time.',
        question: 'Which form model fits best?',
        correct: '`FormRecord<FormControl<boolean>>`, adding one control per key from the response',
        wrong: [
          '`FormArray<FormControl<boolean>>`, matching flags by position',
          'A `FormGroup` with every flag hard-coded',
          'A single `FormControl<object>` holding the whole response',
        ],
        why: '`FormRecord` is a typed group whose keys are not known at compile time; all controls share one type. An array would lose the names.',
      },
    ],
  ),
  ...typeFamily(
    'ng-form-arrays-record',
    5,
    '`FormRecord` is a `FormGroup` with string keys of one control type.',
    [
      {
        key: 'record-value',
        code: "import { FormControl, FormRecord } from '@angular/forms';\nconst flags = new FormRecord({ beta: new FormControl(false, { nonNullable: true }) });\nconst v = flags.getRawValue();",
        expression: 'v',
        correct: '{ [key: string]: boolean }',
        wrong: ['{ beta: boolean }', 'boolean[]', 'Partial<{ beta: boolean }>'],
        why: 'A record is keyed by any string, so the raw value is an index signature, not the keys of the initial object.',
      },
      {
        key: 'record-control',
        code: "import { FormControl, FormRecord } from '@angular/forms';\nconst flags = new FormRecord<FormControl<boolean>>({});\nflags.addControl('beta', new FormControl(true, { nonNullable: true }));\nconst beta = flags.controls['beta'];",
        expression: 'beta',
        correct: 'FormControl<boolean>',
        wrong: ['FormControl<boolean> | undefined', 'AbstractControl', 'boolean'],
        why: 'The record’s `controls` is an index signature of the control type. Without `noUncheckedIndexedAccess` TypeScript does not add `undefined`, so check that a key exists yourself.',
      },
      {
        key: 'array-raw',
        code: `${FA}\nconst rows = new FormArray([new FormGroup({ done: new FormControl(false, { nonNullable: true }) })]);\nconst v = rows.value;`,
        expression: 'v',
        correct: 'Partial<{ done: boolean }>[]',
        wrong: ['{ done: boolean }[]', 'boolean[]', 'Partial<{ done: boolean }[]>'],
        why: 'Each item group’s `value` is a `Partial` (a disabled control would be left out), so the array value is an array of partials. `getRawValue()` gives `{ done: boolean }[]`.',
      },
    ],
    ngTypes,
  ),
];
// ---------------------------------------------------------------- Signal Forms

const SF = "import { Component, signal } from '@angular/core';";

export const signalForms: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-signal-forms-basics',
    1,
    'Signal Forms (`@angular/forms/signals`, stable since Angular 22) start from a signal that holds your data.',
    [
      {
        key: 'model',
        question: 'In Signal Forms, what is the source of truth for the form’s values?',
        correct: 'A `WritableSignal` with your data model, passed to `form()`',
        wrong: [
          'A tree of `FormControl` objects created in the class',
          'The `name` attributes of the inputs in the template',
          'A store service provided by `FormsModule`',
        ],
        why: '`form(model)` builds a field tree on top of the signal: editing a field writes into the model, and setting the model updates the fields.',
      },
      {
        key: 'directive',
        question: 'Which binding connects an `<input>` to the `email` field of `f = form(model)`?',
        correct: '`[formField]="f.email"`, with `FormField` in the component’s `imports`',
        wrong: [
          '`formControlName="email"`, with `ReactiveFormsModule` imported',
          '`[(ngModel)]="f.email"`, with `FormsModule` imported',
          '`[field]="f.email"`, with `Field` in the component’s `imports`',
        ],
        why: 'The Signal Forms directive is `FormField` with the selector `[formField]`. It takes the field from the typed field tree, so a wrong name is a compile error.',
      },
    ],
  ),
  ...renderFamily(
    'ng-signal-forms-binding',
    2,
    'Typing into a bound input writes the new value into the model signal.',
    [
      {
        key: 'text',
        code: `${SF}
import { FormField, form } from '@angular/forms/signals';

@Component({
  selector: 'app-root',
  imports: [FormField],
  template: \`<input [formField]="f.name" /><p>Hello {{ model().name }}</p>\`,
})
export class App {
  model = signal({ name: 'Ada' });
  f = form(this.model);
}`,
        actions: [{ input: 'input', value: 'Grace' }],
        correct: 'Hello Grace',
        wrong: ['Hello Ada', 'Hello', 'Hello AdaGrace'],
        why: 'The `FormField` directive writes the typed text into the field’s value, which is the `name` property of the model signal.',
      },
      {
        key: 'number',
        code: `${SF}
import { FormField, form } from '@angular/forms/signals';

@Component({
  selector: 'app-root',
  imports: [FormField],
  template: \`<input type="number" [formField]="f.qty" /><p>{{ model().qty * 2 }}</p>\`,
})
export class App {
  model = signal({ qty: 1 });
  f = form(this.model);
}`,
        actions: [{ input: 'input', value: '4' }],
        correct: '8',
        wrong: ['2', '44', 'NaN'],
        why: 'For a `type="number"` input bound to a number field, the directive parses the text, so the model receives the number `4`.',
      },
      {
        key: 'model-to-field',
        code: `${SF}
import { FormField, form } from '@angular/forms/signals';

@Component({
  selector: 'app-root',
  imports: [FormField],
  template: \`<input [formField]="f.city" />
  <button (click)="model.set({ city: 'Lima' })">Load</button>
  <p>{{ f.city().value() }}</p>\`,
})
export class App {
  model = signal({ city: 'Oslo' });
  f = form(this.model);
}`,
        actions: [{ click: 'button' }],
        correct: 'Load Lima',
        wrong: ['Load Oslo', 'Load', 'Lima Load'],
        why: 'The field tree reads from the model, so replacing the model signal updates `f.city().value()` (and the input). There is no `setValue` or `patchValue` to call.',
      },
    ],
  ),
  ...logsFamily(
    'ng-signal-forms-validation',
    3,
    'Schema rules add validation errors to a field’s `errors()` signal; empty values only fail `required`.',
    [
      {
        key: 'required-email',
        code: `${SF}
import { email, form, required } from '@angular/forms/signals';

@Component({ selector: 'app-root', template: '' })
export class App {
  model = signal({ email: '' });
  f = form(this.model, (p) => {
    required(p.email);
    email(p.email);
  });
  constructor() {
    console.log(this.f.email().errors().map((e) => e.kind).join('+'));
    this.model.set({ email: 'ada@' });
    console.log(this.f.email().errors().map((e) => e.kind).join('+'));
  }
}`,
        component: 'App',
        correct: 'required, email',
        wrong: ['required+email, email', 'required, required+email', 'email, email'],
        why: 'The empty value fails only `required` (`email` skips empty values); `ada@` passes `required` but fails `email`.',
      },
      {
        key: 'min-length',
        code: `${SF}
import { form, minLength } from '@angular/forms/signals';

@Component({ selector: 'app-root', template: '' })
export class App {
  model = signal({ password: 'abc' });
  f = form(this.model, (p) => {
    minLength(p.password, 8);
  });
  constructor() {
    console.log(this.f.password().valid(), this.f().valid());
    this.f.password().value.set('correct horse');
    console.log(this.f.password().valid(), this.f().valid());
  }
}`,
        component: 'App',
        correct: 'false false, true true',
        wrong: ['false true, true true', 'true true, true true', 'false false, false false'],
        why: 'The root field (`f()`) is valid only when all its children are. Setting the field’s `value` signal revalidates immediately; validity is computed from signals.',
      },
      {
        key: 'conditional',
        code: `${SF}
import { form, required } from '@angular/forms/signals';

@Component({ selector: 'app-root', template: '' })
export class App {
  model = signal({ company: false, vat: '' });
  f = form(this.model, (p) => {
    required(p.vat, { when: ({ valueOf }) => valueOf(p.company) });
  });
  constructor() {
    console.log(this.f.vat().valid());
    this.f.company().value.set(true);
    console.log(this.f.vat().valid(), this.f.vat().required());
  }
}`,
        component: 'App',
        correct: 'true, false true',
        wrong: ['false, false true', 'true, true false', 'true, false false'],
        why: '`when` makes the rule reactive: once `company` is `true`, `vat` is required (also exposed as the `required()` signal) and its empty value fails.',
      },
    ],
  ),
  ...typeFamily(
    'ng-signal-forms-types',
    3,
    'Calling a field gives its state; each state property is a signal.',
    [
      {
        key: 'field-value',
        code: "import { signal } from '@angular/core';\nimport { FieldTree } from '@angular/forms/signals';\ndeclare const f: FieldTree<{ name: string; age: number }>;\nconst value = f.age().value;",
        expression: 'value',
        correct: 'WritableSignal<number>',
        wrong: ['number', 'Signal<number>', 'FormControl<number>'],
        why: 'A field’s `value` is a `WritableSignal` of the model property’s exact type: no `| null` is added, unlike nullable reactive controls.',
      },
      {
        key: 'valid',
        code: "import { FieldTree } from '@angular/forms/signals';\ndeclare const f: FieldTree<{ name: string }>;\nconst valid = f.name().valid;",
        expression: 'valid',
        correct: 'Signal<boolean>',
        wrong: ['boolean', 'WritableSignal<boolean>', 'boolean | null'],
        why: 'Validity is derived from the value and the rules, so it is a read-only `Signal<boolean>`.',
      },
      {
        key: 'nested',
        code: "import { FieldTree } from '@angular/forms/signals';\ndeclare const f: FieldTree<{ address: { city: string } }>;\nconst city = f.address.city().value();",
        expression: 'city',
        correct: 'string',
        wrong: ['string | null', 'WritableSignal<string>', 'string | undefined'],
        why: 'Nested objects become nested fields (`f.address.city`). Calling the field and then `value()` reads the current string.',
      },
    ],
    ngTypes,
  ),
  ...ngCompilesFamily(
    'ng-signal-forms-template',
    3,
    'The field tree is typed from the model, and `[formField]` is a directive that must be imported.',
    [
      {
        key: 'typo',
        code: `${SF}
import { FormField, form } from '@angular/forms/signals';

@Component({
  selector: 'app-root',
  imports: [FormField],
  template: \`<input [formField]="f.nmae" />\`,
})
export class App {
  model = signal({ name: '' });
  f = form(this.model);
}`,
        compiles: false,
        why: '`f` has the shape of the model, so `f.nmae` does not exist and strict templates report it. With reactive forms, `formControlName="nmae"` would only fail at run time.',
      },
      {
        key: 'no-import',
        code: `${SF}
import { form } from '@angular/forms/signals';

@Component({
  selector: 'app-root',
  template: \`<input [formField]="f.name" />\`,
})
export class App {
  model = signal({ name: '' });
  f = form(this.model);
}`,
        compiles: false,
        why: 'Without `FormField` in `imports`, `formField` is not a known property of `<input>`.',
      },
      {
        key: 'ok',
        code: `${SF}
import { FormField, form, required } from '@angular/forms/signals';

@Component({
  selector: 'app-root',
  imports: [FormField],
  template: \`<input [formField]="f.name" />
  @if (f.name().touched() && f.name().invalid()) { <p>Name is required</p> }\`,
})
export class App {
  model = signal({ name: '' });
  f = form(this.model, (p) => required(p.name));
}`,
        compiles: true,
        why: 'The directive is imported, the field exists, and `touched()` / `invalid()` are signals on the field state.',
      },
      {
        key: 'set-value-type',
        code: `${SF}
import { form } from '@angular/forms/signals';

@Component({ selector: 'app-root', template: '' })
export class App {
  model = signal({ age: 30 });
  f = form(this.model);
  clear() {
    this.f.age().value.set(null);
  }
}`,
        compiles: false,
        why: 'The field’s value is `WritableSignal<number>`, so `null` is rejected. If the field may be empty, say so in the model type: `signal<{ age: number | null }>(…)`.',
      },
    ],
  ),
  ...blankFamily(
    'ng-signal-forms-schema',
    2,
    'Rules are functions from `@angular/forms/signals` called on a path inside the schema function.',
    [
      {
        key: 'required',
        prompt: 'Complete the schema so `name` must be filled in.',
        template: `${SF}
import { FormField, form, required } from '@angular/forms/signals';

@Component({ selector: 'app-root', imports: [FormField], template: \`<input [formField]="f.name" />\` })
export class App {
  model = signal({ name: '' });
  f = form(this.model, (p) => {
    {{blank:rule}}(p.name);
  });
}`,
        blanks: { rule: ['required'] },
        why: '`required(path)` adds the rule to that path; it fails for an empty string, `null` or `undefined`.',
      },
      {
        key: 'min-length',
        prompt: 'Complete the rule so the password needs at least 8 characters.',
        template: `${SF}
import { FormField, form, minLength } from '@angular/forms/signals';

@Component({ selector: 'app-root', imports: [FormField], template: \`<input type="password" [formField]="f.password" />\` })
export class App {
  model = signal({ password: '' });
  f = form(this.model, (p) => {
    {{blank:rule}}(p.password, 8);
  });
}`,
        blanks: { rule: ['minLength'] },
        why: 'Signal Forms rules take the path first and the limit second: `minLength(p.password, 8)`. Note the camel case, unlike the reactive error key `minlength`.',
      },
      {
        key: 'directive',
        prompt: 'Complete the binding that connects the input to the `email` field.',
        template: `${SF}
import { FormField, email, form } from '@angular/forms/signals';

@Component({
  selector: 'app-root',
  imports: [FormField],
  template: \`<input type="email" [{{blank:directive}}]="f.email" />\`,
})
export class App {
  model = signal({ email: '' });
  f = form(this.model, (p) => email(p.email));
}`,
        blanks: { directive: ['formField'] },
        why: 'The `FormField` directive’s input is `formField`; it binds value, touched state and attributes such as `required` between the field and the element.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-signal-forms-injection-context',
    4,
    '`form()` creates signals and effects that need an injector.',
    [
      {
        key: 'in-method',
        code: `${SF}
import { form } from '@angular/forms/signals';

@Component({ selector: 'app-root', template: '<button (click)="start()">Start</button>' })
export class App {
  model = signal({ title: '' });
  start() {
    const f = form(this.model);
    console.log(f.title().value());
  }
}`,
        component: 'App',
        actions: [{ click: 'button' }],
        error: 'NG0203',
        correct:
          'It throws `NG0203`: `form()` must run in an injection context (or receive an `injector` option)',
        wrong: [
          'It logs an empty line',
          'It logs `undefined`, because the form is created lazily',
          'It is a compile error: `form()` can only be a field initializer',
        ],
        why: 'Create the form in a field initializer or the constructor. If you really need it later, pass `{ injector }` (an injected `Injector`) as the options.',
      },
      {
        key: 'module-scope',
        code: `import { signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';

const model = signal({ email: '' });
export const loginForm = form(model, (p) => required(p.email));`,
        error: 'NG0203',
        correct:
          'It throws `NG0203` when the module loads: there is no injection context at module scope',
        wrong: [
          'It works: a module-level form is shared by every component',
          'It works, but validation only starts once a component reads it',
          'It is a compile error: `form()` needs a component',
        ],
        why: 'Unlike `signal()`, `form()` needs an injector. Create forms inside components or services, where field initializers run in an injection context.',
      },
    ],
  ),
  ...logsFamily(
    'ng-signal-forms-submit',
    4,
    '`submit()` marks the whole form as touched, and runs the action only when the form is not invalid.',
    [
      {
        key: 'invalid',
        code: `${SF}
import { form, required, submit } from '@angular/forms/signals';

@Component({ selector: 'app-root', template: '' })
export class App {
  model = signal({ email: '' });
  f = form(this.model, (p) => required(p.email));
  async ngOnInit() {
    const ok = await submit(this.f, async () => {
      console.log('saving');
    });
    console.log(ok, this.f.email().touched());
  }
}`,
        component: 'App',
        correct: 'false true',
        wrong: ['saving, true true', 'false false', 'saving, false true'],
        why: 'The required email is empty, so the action is skipped and `submit` resolves to `false`. It still marks every field touched, which reveals the error messages.',
      },
      {
        key: 'valid',
        code: `${SF}
import { form, required, submit } from '@angular/forms/signals';

@Component({ selector: 'app-root', template: '' })
export class App {
  model = signal({ email: 'ada@example.com' });
  f = form(this.model, (p) => required(p.email));
  async ngOnInit() {
    const ok = await submit(this.f, async (field) => {
      console.log('saving', field().value().email);
    });
    console.log(ok);
  }
}`,
        component: 'App',
        correct: 'saving ada@example.com, true',
        wrong: ['true', 'saving ada@example.com, false', 'saving undefined, true'],
        why: 'The form is valid, so the action runs with the field tree; returning nothing means no server errors, so `submit` resolves to `true`.',
      },
      {
        key: 'server-error',
        code: `${SF}
import { form, submit } from '@angular/forms/signals';

@Component({ selector: 'app-root', template: '' })
export class App {
  model = signal({ username: 'admin' });
  f = form(this.model);
  async ngOnInit() {
    const ok = await submit(this.f, async (field) => ({
      kind: 'taken',
      fieldTree: field.username,
    }));
    console.log(ok, this.f.username().errors().map((e) => e.kind).join('+'));
  }
}`,
        component: 'App',
        correct: 'false taken',
        wrong: ['true taken', 'false', 'true'],
        why: 'Errors returned by the action are attached to the field named by `fieldTree`, so a server-side “username taken” shows up like any other validation error, and `submit` resolves to `false`.',
      },
    ],
  ),
  ...logsFamily(
    'ng-signal-forms-field-state',
    3,
    'Field state is a set of signals: `value`, `valid`, `touched`, `dirty`, `disabled` and more.',
    [
      {
        key: 'dirty',
        code: `${SF}
import { form } from '@angular/forms/signals';

@Component({ selector: 'app-root', template: '' })
export class App {
  model = signal({ city: 'Oslo' });
  f = form(this.model);
  constructor() {
    this.model.set({ city: 'Rome' });
    console.log(this.f.city().value(), this.f.city().dirty());
    this.f.city().markAsDirty();
    console.log(this.f().dirty());
  }
}`,
        component: 'App',
        correct: 'Rome false, true',
        wrong: ['Rome true, true', 'Oslo false, false', 'Rome false, false'],
        why: 'Changing the model from code is not a user edit, so the field stays pristine; `markAsDirty()` sets it, and the parent `f()` reports a dirty child.',
      },
      {
        key: 'disabled',
        code: `${SF}
import { disabled, form, required } from '@angular/forms/signals';

@Component({ selector: 'app-root', template: '' })
export class App {
  model = signal({ locked: true, code: '' });
  f = form(this.model, (p) => {
    required(p.code);
    disabled(p.code, { when: ({ valueOf }) => valueOf(p.locked) });
  });
  constructor() {
    console.log(this.f.code().disabled(), this.f().valid(), Object.keys(this.f().value()).join('+'));
  }
}`,
        component: 'App',
        correct: 'true true locked+code',
        wrong: ['true false locked+code', 'true true locked', 'false false locked+code'],
        why: 'A disabled field does not count for validity, but unlike reactive forms its value stays in the model: the model is plain data, and `value()` is always all of it.',
      },
    ],
  ),
  ...logsFamily(
    'ng-signal-forms-custom-validate',
    5,
    '`validate` returns `null` (or nothing) for success, or an error object with a `kind`.',
    [
      {
        key: 'cross-field',
        code: `${SF}
import { form, validate } from '@angular/forms/signals';

@Component({ selector: 'app-root', template: '' })
export class App {
  model = signal({ password: 'secret', confirm: 'secrte' });
  f = form(this.model, (p) => {
    validate(p.confirm, ({ value, valueOf }) =>
      value() === valueOf(p.password) ? null : { kind: 'mismatch' },
    );
  });
  constructor() {
    console.log(this.f.confirm().invalid(), this.f.password().invalid());
    this.f.password().value.set('secrte');
    console.log(this.f.confirm().invalid());
  }
}`,
        component: 'App',
        correct: 'true false, false',
        wrong: ['false false, false', 'true true, false', 'true false, true'],
        why: 'The rule is attached to `confirm`, so the error is on that field, and `valueOf(p.password)` makes it depend on `password`: changing the password revalidates `confirm` automatically.',
      },
      {
        key: 'message',
        code: `${SF}
import { form, validate } from '@angular/forms/signals';

@Component({ selector: 'app-root', template: '' })
export class App {
  model = signal({ qty: 0 });
  f = form(this.model, (p) => {
    validate(p.qty, ({ value }) =>
      value() % 6 === 0 ? undefined : { kind: 'box', message: 'Order in boxes of 6' },
    );
  });
  constructor() {
    this.model.set({ qty: 8 });
    const error = this.f.qty().errors()[0];
    console.log(error?.kind, error?.message);
  }
}`,
        component: 'App',
        correct: 'box Order in boxes of 6',
        wrong: ['undefined undefined', 'box undefined', 'mismatch Order in boxes of 6'],
        why: '`0` passes (no error), `8` does not: the returned object becomes an entry in `errors()`, with its `kind` and optional `message`.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-signal-forms-vs-reactive',
    3,
    'Compare where the data lives and how each API is typed.',
    [
      {
        key: 'migration',
        scenario:
          'A team migrates a reactive profile form to Signal Forms. In the old code, `form.value` left out the disabled `id` control, and they used `getRawValue()` to send it.',
        question: 'What changes with Signal Forms?',
        correct:
          'The model signal always holds all the data, `id` included; disabling only affects state and validation',
        wrong: [
          'Signal Forms also omit disabled fields; there is a `rawValue()` signal instead',
          'Disabled fields are removed from the model signal',
          'Signal Forms do not support disabled fields',
        ],
        why: 'In Signal Forms the model is your data and fields are a view on it, so nothing is dropped from it. Disabled, hidden and readonly are field state.',
      },
      {
        key: 'when-to-choose',
        scenario:
          'A new feature in an Angular 22 app needs a typed form with cross-field validation and a value that other `computed` signals depend on.',
        question: 'Which statement is accurate?',
        correct:
          'Signal Forms are stable in 22 and fit well: the value and state are signals that `computed` can read directly',
        wrong: [
          'Signal Forms are experimental; reactive forms are the only stable option',
          'Only template-driven forms can be read from `computed`',
          'Reactive forms must be converted with `toSignal` before they can be typed',
        ],
        why: 'Signal Forms became `@publicApi` in 22.0. Reactive forms stay fully supported, but bridging their observables into signals (`toSignal(form.valueChanges)`) is extra work.',
      },
      {
        key: 'null-reset',
        scenario:
          'In reactive forms, a developer had to add `nonNullable: true` everywhere so `reset()` would not put `null` into string fields.',
        question: 'How does Signal Forms handle a field typed `string`?',
        correct:
          'The field’s type is exactly the model’s `string`; nothing adds `null` unless the model type allows it',
        wrong: [
          'It also needs `nonNullable: true` on each field',
          'Every field is `string | null` until a `required` rule is added',
          "It converts `null` to `''` with a global setting",
        ],
        why: 'Field types come straight from the model signal’s type, so nullability is decided where the data is declared.',
      },
    ],
  ),
];
