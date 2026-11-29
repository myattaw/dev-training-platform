import type { WebChallengeSource, WebImplementationGuide, WebTest } from '@pracstack/content-model';
import { angularImplementation } from '../angular';
import { challengeDir, readMutants, type Mutant } from '../helpers';
import { topics } from '../references/angular';
import {
  button,
  click,
  fill,
  label,
  role,
  see,
  select,
  step,
  text,
  uiTest,
  waitForApi,
} from '../ui';

/**
 * Employee Registration Form (Angular, medium): a typed reactive form with
 * built-in and provided validators, errors shown at the right time, a POST
 * with the documented payload, reset after success, a saving state, and a
 * 409 Conflict from the mock API. Validators and messages are provided: the
 * learner wires them and decides when to show them.
 */
const dir = challengeDir(import.meta.url);

const NAME = label('Full name');
const EMAIL = label('Work email');
const DEPARTMENT = label('Department');
const START = label('Start date');
const EMPLOYEE_ID = label('Employee ID');
const SUBMIT = button('Register employee');
const STATUS = role('status');
const ALERT = role('alert');

const MSG = {
  nameRequired: 'Full name is required.',
  nameTooLong: 'Full name must be 100 characters or fewer.',
  emailRequired: 'Work email is required.',
  emailInvalid: 'Enter a valid work email.',
  departmentRequired: 'Choose a department.',
  startRequired: 'Start date is required.',
  idRequired: 'Employee ID is required.',
  idInvalid: 'Employee ID must look like EMP-1234.',
  duplicate: 'An employee with this email already exists.',
  failed: 'The employee could not be registered. Please try again.',
};

const POST = { method: 'POST', path: '/api/employees' } as const;
const noPost = (says = 'no registration request is sent') =>
  see.requests({ where: POST, times: 0, says });

interface Entry {
  readonly name: string;
  readonly email: string;
  readonly department: string;
  readonly startDate: string;
  readonly employeeId: string;
}

const ADA: Entry = {
  name: 'Ada Lovelace',
  email: 'ada.lovelace@northwind.example',
  department: 'Engineering',
  startDate: '2027-01-04',
  employeeId: 'EMP-1042',
};

/** Steps that fill the whole form. */
const fillForm = (e: Entry) => [
  step(fill(NAME, e.name)),
  step(fill(EMAIL, e.email)),
  step(select(DEPARTMENT, e.department)),
  step(fill(START, e.startDate)),
  step(fill(EMPLOYEE_ID, e.employeeId)),
];

const formIsEmpty = () => [
  see.value(NAME, { equals: '', says: 'Full name is empty again' }),
  see.value(EMAIL, { equals: '', says: 'Work email is empty again' }),
  see.value(DEPARTMENT, { equals: '', says: 'Department is back to “Choose…”' }),
  see.value(START, { equals: '' }),
  see.value(EMPLOYEE_ID, { equals: '' }),
];

const visibleTests: readonly WebTest[] = [
  uiTest(
    'errors-after-submit',
    'validation',
    'No errors before the user does anything; a submit attempt shows every required error and sends nothing',
    [
      step(
        undefined,
        see.hidden(text(MSG.nameRequired), 'no error is shown before the user touches the form'),
        see.hidden(text(MSG.emailRequired)),
        see.hidden(text(MSG.idRequired)),
      ),
      step(
        click(SUBMIT),
        see.visible(text(MSG.nameRequired)),
        see.visible(text(MSG.emailRequired)),
        see.visible(text(MSG.departmentRequired)),
        see.visible(text(MSG.startRequired)),
        see.visible(text(MSG.idRequired)),
        noPost(),
      ),
    ],
  ),
  uiTest(
    'error-after-touch',
    'touched',
    'A field’s error shows once the user leaves it empty, and goes away when it is filled',
    [
      step(
        click(NAME),
        see.hidden(text(MSG.nameRequired), 'no error while the user is still in the field'),
      ),
      step(
        click(EMAIL),
        see.visible(text(MSG.nameRequired), 'leaving Full name empty shows its error'),
      ),
      step(fill(NAME, 'Ada Lovelace'), see.hidden(text(MSG.nameRequired))),
    ],
  ),
  uiTest(
    'format-errors',
    'formats',
    'An invalid email and an invalid employee ID show their format messages',
    [
      step(fill(EMAIL, 'ada')),
      step(fill(EMPLOYEE_ID, 'E-12')),
      step(
        click(SUBMIT),
        see.visible(text(MSG.emailInvalid)),
        see.visible(text(MSG.idInvalid)),
        see.hidden(text(MSG.emailRequired)),
        noPost(),
      ),
    ],
  ),
  uiTest(
    'registers-employee',
    'submit',
    'A valid form sends the documented payload, shows the success message and resets',
    [
      ...fillForm(ADA),
      step(click(SUBMIT)),
      step(
        waitForApi(),
        see.requests({ where: { ...POST, body: { ...ADA } }, times: 1 }),
        see.text(STATUS, { equals: 'Employee registered: Ada Lovelace' }),
        ...formIsEmpty(),
      ),
    ],
  ),
  uiTest(
    'saving-state',
    'saving',
    'The button is disabled while the request is in flight',
    [
      ...fillForm(ADA),
      step(click(SUBMIT), see.disabled(SUBMIT, 'Register employee is disabled while saving')),
      step(waitForApi(), see.enabled(SUBMIT), see.visible(STATUS)),
    ],
    { api: { behaviors: [{ ...POST, latencyMs: 700 }] } },
  ),
  uiTest(
    'duplicate-email',
    'conflict',
    'A 409 Conflict shows “An employee with this email already exists.”',
    [
      ...fillForm({ ...ADA, name: 'Grace B. Hopper', email: 'grace.hopper@northwind.example' }),
      step(click(SUBMIT)),
      step(waitForApi(), see.text(ALERT, { equals: MSG.duplicate }), see.hidden(STATUS)),
    ],
  ),
];

const hiddenTests: readonly WebTest[] = [
  uiTest('only-touched-fields', 'touched', 'Only the fields the user has left show errors', [
    step(click(NAME)),
    step(
      click(START),
      see.visible(text(MSG.nameRequired)),
      see.hidden(text(MSG.emailRequired)),
      see.hidden(text(MSG.departmentRequired)),
      see.hidden(text(MSG.idRequired)),
    ),
  ]),
  uiTest(
    'invalid-employee-id',
    'validation',
    'An employee ID with five digits blocks the submission',
    [
      ...fillForm({ ...ADA, employeeId: 'EMP-12345' }),
      step(click(SUBMIT), see.visible(text(MSG.idInvalid)), noPost()),
      step(fill(EMPLOYEE_ID, 'EMP-1234'), see.hidden(text(MSG.idInvalid))),
      step(click(SUBMIT)),
      step(waitForApi(), see.requests({ where: POST, times: 1 })),
    ],
  ),
  uiTest('invalid-email', 'formats', 'An email without @ blocks the submission', [
    ...fillForm({ ...ADA, email: 'ada.lovelace' }),
    step(click(SUBMIT), see.visible(text(MSG.emailInvalid)), noPost()),
    step(fill(EMAIL, 'ada@northwind.example'), see.hidden(text(MSG.emailInvalid))),
  ]),
  uiTest(
    'name-length-boundary',
    'validation',
    'A 101-character name is rejected; 100 characters are accepted',
    [
      ...fillForm({ ...ADA, name: 'A'.repeat(101) }),
      step(click(SUBMIT), see.visible(text(MSG.nameTooLong)), noPost()),
      step(fill(NAME, 'B'.repeat(100)), see.hidden(text(MSG.nameTooLong))),
      step(click(SUBMIT)),
      step(
        waitForApi(),
        see.requests({ where: { ...POST, body: { name: 'B'.repeat(100) } }, times: 1 }),
      ),
    ],
  ),
  uiTest(
    'register-twice',
    'reset',
    'After a success the empty form shows no errors, and a second employee can be registered',
    [
      ...fillForm(ADA),
      step(click(SUBMIT)),
      step(
        waitForApi(),
        see.visible(STATUS),
        see.hidden(text(MSG.nameRequired), 'the reset form shows no errors'),
        see.hidden(text(MSG.emailRequired)),
        see.hidden(text(MSG.idRequired)),
      ),
      ...fillForm({
        name: 'Linus Chen',
        email: 'linus.chen@northwind.example',
        department: 'Sales',
        startDate: '2027-02-15',
        employeeId: 'EMP-2001',
      }),
      step(click(SUBMIT)),
      step(
        waitForApi(),
        see.text(STATUS, { equals: 'Employee registered: Linus Chen' }),
        see.requests({ where: POST, times: 2 }),
      ),
    ],
  ),
  uiTest(
    'server-error',
    'errors',
    'A server error shows the generic message, keeps the values, and a retry works',
    [
      ...fillForm(ADA),
      step(click(SUBMIT)),
      step(
        waitForApi(),
        see.text(ALERT, { equals: MSG.failed }),
        see.hidden(STATUS),
        see.value(NAME, { equals: 'Ada Lovelace', says: 'the values are kept' }),
        see.enabled(SUBMIT),
      ),
      step(click(SUBMIT)),
      step(
        waitForApi(),
        see.text(STATUS, { equals: 'Employee registered: Ada Lovelace' }),
        see.hidden(ALERT),
      ),
    ],
    {
      api: {
        behaviors: [{ ...POST, status: 500, body: { message: 'Database unavailable.' }, times: 1 }],
      },
    },
  ),
  uiTest(
    'conflict-keeps-form',
    'conflict',
    'After a 409 the values stay, the button works again, and a new email succeeds',
    [
      ...fillForm({ ...ADA, email: 'mira.patel@northwind.example' }),
      step(click(SUBMIT), see.disabled(SUBMIT)),
      step(
        waitForApi(),
        see.text(ALERT, { equals: MSG.duplicate }),
        see.value(EMAIL, { equals: 'mira.patel@northwind.example' }),
        see.enabled(SUBMIT, 'the button is enabled again after the error'),
      ),
      step(fill(EMAIL, 'mira.patel2@northwind.example')),
      step(click(SUBMIT)),
      step(
        waitForApi(),
        see.text(STATUS, { equals: 'Employee registered: Ada Lovelace' }),
        see.hidden(ALERT),
      ),
    ],
    {
      api: {
        latencyMs: 300,
        collections: {
          employees: [
            {
              id: 7,
              name: 'Mira Patel',
              email: 'Mira.Patel@northwind.example',
              department: 'Finance',
              startDate: '2023-09-01',
              employeeId: 'EMP-0007',
            },
          ],
        },
      },
    },
  ),
  uiTest('other-department', 'submit', 'Another department and date are sent as chosen', [
    ...fillForm({
      name: 'Tomás Ortega',
      email: 'tomas.ortega@northwind.example',
      department: 'Finance',
      startDate: '2026-12-31',
      employeeId: 'EMP-0001',
    }),
    step(click(SUBMIT)),
    step(
      waitForApi(),
      see.requests({
        where: {
          ...POST,
          body: {
            name: 'Tomás Ortega',
            email: 'tomas.ortega@northwind.example',
            department: 'Finance',
            startDate: '2026-12-31',
            employeeId: 'EMP-0001',
          },
        },
        times: 1,
      }),
      see.text(STATUS, { equals: 'Employee registered: Tomás Ortega' }),
    ),
  ]),
];

const FORM_TS = 'src/app/employees/employee-form.ts';
const FORM_HTML = 'src/app/employees/employee-form.html';

const guide: WebImplementationGuide = {
  modes: ['guided', 'interview', 'open'],
  tasks: [
    {
      id: 'typed-form',
      title: 'Build the typed form',
      description:
        'Create the form with the provided `NonNullableFormBuilder`: five string controls with their validators. The rules and the employee ID validator are provided in `employee-validation.ts`.',
      file: FORM_TS,
      region: 'form',
      acceptance: [
        'Every field is required.',
        'Full name has at most `NAME_MAX_LENGTH` (100) characters; Work email must be a valid email; Employee ID uses `employeeIdValidator`.',
      ],
      concepts: [
        'NonNullableFormBuilder',
        'typed forms',
        'built-in validators',
        'custom validators',
      ],
      hints: [
        'Each control is declared as `[initialValue, validators]`; several validators go in an array.',
        '`Validators.required`, `Validators.email`, `Validators.maxLength(NAME_MAX_LENGTH)`; a custom `ValidatorFn` such as `employeeIdValidator` goes in the same array.',
        "`name: ['', [Validators.required, Validators.maxLength(NAME_MAX_LENGTH)]], email: ['', [Validators.required, Validators.email]], …`",
      ],
      references: ['ng-form-builder', 'ng-validators', 'project-employee-validation'],
      verifiedBy: ['errors-after-submit', 'format-errors', 'hidden:validation', 'hidden:formats'],
      requires: ['bind-fields'],
    },
    {
      id: 'bind-fields',
      title: 'Bind the fields',
      description:
        'Connect each input and the Department select to its control with `formControlName`. The `<form>` is already bound to `form` and calls `submit()` on `(ngSubmit)`.',
      file: FORM_HTML,
      region: 'fields',
      acceptance: [
        'Typing in “Full name”, “Work email”, “Start date”, “Employee ID” and choosing a Department updates the form’s values.',
        'The labels stay as they are (the tests find the fields by them).',
      ],
      concepts: ['formGroup', 'formControlName'],
      hints: [
        'Inside an element bound with `[formGroup]`, a field joins a control by its name.',
        'Add `formControlName="…"` with the control names: `name`, `email`, `department`, `startDate`, `employeeId`.',
        '`<input id="name" type="text" formControlName="name" aria-describedby="name-error" />`',
      ],
      references: ['ng-form-group'],
      verifiedBy: ['registers-employee', 'hidden:submit'],
    },
    {
      id: 'show-errors',
      title: 'Show errors at the right time',
      description:
        'Implement `showError(field)` and, under each field in the template, show `errorFor(field)` when it returns true: after the user has left the field, or after a submit attempt, never before.',
      file: FORM_TS,
      region: 'show-error',
      acceptance: [
        'No error is visible when the page opens.',
        'Leaving “Full name” empty shows “Full name is required.”; filling it hides the message.',
        'Only the fields the user has left (or all of them, after a submit attempt) show errors.',
      ],
      concepts: ['touched', 'control errors', '@if'],
      hints: [
        'A control knows whether it is invalid and whether the user has left it (`touched`). Show the message only when both are true.',
        '`this.form.controls[field]` gives the control; a submit attempt can mark every control as touched (next task), so `touched` covers both cases.',
        '`const control = this.form.controls[field]; return control.invalid && …;` and in the template `@if (showError(\'email\')) { <p class="error" id="email-error">{{ errorFor(\'email\') }}</p> }`.',
      ],
      references: ['ng-form-errors', 'ng-if', 'project-employee-validation'],
      verifiedBy: ['error-after-touch', 'errors-after-submit', 'hidden:touched'],
      requires: ['typed-form', 'bind-fields'],
    },
    {
      id: 'block-invalid',
      title: 'Block invalid submissions',
      description:
        'In `submit()`, an invalid form reveals every error and stops: no request is sent.',
      file: FORM_TS,
      region: 'submit',
      acceptance: [
        'Clicking “Register employee” on an empty form shows the five required messages.',
        'No POST /api/employees is sent while any field is invalid.',
      ],
      concepts: ['form validity', 'markAllAsTouched'],
      hints: [
        'A submit attempt should behave as if the user had visited every field.',
        '`this.form.invalid` and `this.form.markAllAsTouched()`.',
        '`if (this.form.invalid) { this.form.markAllAsTouched(); return; }`',
      ],
      references: ['ng-form-errors'],
      verifiedBy: ['errors-after-submit', 'format-errors', 'hidden:validation'],
      requires: ['typed-form', 'show-errors'],
    },
    {
      id: 'submit-payload',
      title: 'Submit the registration',
      description:
        'For a valid form, call `this.api.register(…)` with the form’s values and show the success message by setting `registered` to the saved employee’s name.',
      file: FORM_TS,
      region: 'submit',
      acceptance: [
        'One POST /api/employees with `{ name, email, department, startDate, employeeId }`.',
        'The page shows “Employee registered: <name>”.',
      ],
      concepts: ['getRawValue', 'subscribe', 'signals for UI state'],
      hints: [
        'The form’s values already have the shape of `NewEmployee`.',
        '`this.form.getRawValue()` returns every value, typed; `subscribe({ next, error })` handles the answer.',
        '`this.api.register(this.form.getRawValue()).subscribe({ next: (employee) => { this.registered.set(employee.name); … }, error: … })`',
      ],
      references: ['ng-form-errors', 'rx-subscribe', 'ng-signal-update', 'project-employee-api'],
      verifiedBy: ['registers-employee', 'hidden:submit'],
      requires: ['typed-form', 'bind-fields', 'block-invalid'],
    },
    {
      id: 'reset-after-success',
      title: 'Reset after success',
      description:
        'After a successful registration, reset the form: empty values, and no error messages until the user leaves a field or submits again.',
      file: FORM_TS,
      region: 'submit',
      acceptance: [
        'Every field is empty again and Department shows “Choose…”.',
        'The empty form shows no error messages; the next employee can be registered right away.',
      ],
      concepts: ['reset', 'nonNullable initial values'],
      hints: [
        'Clearing the values is not enough: the controls also remember that they were touched.',
        '`reset()` restores the initial values of non-nullable controls and clears `touched` and `dirty`.',
        'In `next`: `this.form.reset();`.',
      ],
      references: ['ng-form-group', 'ng-form-builder'],
      verifiedBy: ['registers-employee', 'hidden:reset'],
      requires: ['submit-payload'],
    },
    {
      id: 'saving-state',
      title: 'Show the saving state',
      description:
        'Set `saving` while the request is in flight (in `submit()`) and disable “Register employee” in the template while it is true.',
      file: FORM_HTML,
      region: 'actions',
      acceptance: [
        'The button is disabled right after a valid submit, and enabled again when the answer arrives, success or error.',
      ],
      concepts: ['property binding', 'signals for UI state'],
      hints: [
        'The button reads a signal; `submit()` sets it before the request and clears it in both callbacks.',
        '`[disabled]="saving()"`; `this.saving.set(true)` / `this.saving.set(false)`.',
        '`<button type="submit" class="primary" [disabled]="saving()">Register employee</button>`',
      ],
      references: ['ng-property-binding', 'ng-signal'],
      verifiedBy: ['saving-state', 'hidden:conflict'],
      requires: ['submit-payload'],
    },
    {
      id: 'handle-conflict',
      title: 'Handle a duplicate email',
      description:
        'When the API answers 409 Conflict, show “An employee with this email already exists.” (`DUPLICATE_EMAIL_MESSAGE`); for any other error show `SAVE_FAILED_MESSAGE`. Keep the values so the user can correct them.',
      file: FORM_TS,
      region: 'submit',
      acceptance: [
        'A 409 shows the duplicate-email alert; a 500 shows “The employee could not be registered. Please try again.”',
        'The form keeps its values and the button works again; a new submit clears the old alert.',
      ],
      concepts: ['HttpErrorResponse', 'error status'],
      hints: [
        'The `error` callback receives an `HttpErrorResponse`: its `status` tells a conflict from other failures.',
        'Set `serverError` from `error.status === 409`; clear `serverError` (and `registered`) at the start of `submit()`.',
        '`error: (error: HttpErrorResponse) => { this.saving.set(false); this.serverError.set(error.status === 409 ? … : …); }`',
      ],
      references: ['ng-http-error', 'project-employee-validation', 'project-employee-api'],
      verifiedBy: ['duplicate-email', 'hidden:conflict', 'hidden:errors'],
      requires: ['submit-payload'],
    },
  ],
  references: topics(
    'ng-form-group',
    'ng-form-builder',
    'ng-validators',
    'ng-form-errors',
    'ng-if',
    'ng-property-binding',
    'ng-signal',
    'ng-signal-update',
    'rx-subscribe',
    'ng-http-error',
  ).concat([
    {
      id: 'project-employee-validation',
      title: 'employee-validation.ts',
      source: 'project',
      section: 'Provided code',
      summary:
        'The form’s rules and messages: `NAME_MAX_LENGTH`, the `employeeIdValidator` (error key `employeeId`), `errorMessage(field, errors)` (the component exposes it as `errorFor(field)`), `DUPLICATE_EMAIL_MESSAGE` and `SAVE_FAILED_MESSAGE`.',
      signatures: [
        'NAME_MAX_LENGTH = 100',
        'employeeIdValidator: ValidatorFn  // { employeeId: true } unless EMP-1234',
        'errorMessage(field: EmployeeField, errors: ValidationErrors | null): string | null',
      ],
      example:
        "errorMessage('name', { required: true }) // 'Full name is required.'\nerrorMessage('employeeId', { employeeId: true }) // 'Employee ID must look like EMP-1234.'",
    },
    {
      id: 'project-employee-api',
      title: 'EmployeeApi',
      source: 'project',
      section: 'Provided code',
      summary:
        '`register(employee)` sends POST /api/employees with the employee as the JSON body. It emits the saved employee (with its `id`), or errors with an `HttpErrorResponse`: 409 for a duplicate email.',
      signatures: ['register(employee: NewEmployee): Observable<Employee>'],
    },
  ]),
};

export const source: WebChallengeSource = {
  challenge: {
    id: 'employee-registration-form',
    version: 1,
    title: 'Build an Employee Registration Form',
    summary:
      'A typed reactive form with validators, errors shown at the right time, a saving state, the documented POST, reset after success and a 409 Conflict.',
    difficulty: 'medium',
    category: 'frontend',
    stack: 'frontend',
    frontend: {
      mockApi: {
        basePath: '/api',
        collections: [
          {
            name: 'employees',
            items: [
              {
                id: 1,
                name: 'Grace Hopper',
                email: 'grace.hopper@northwind.example',
                department: 'Engineering',
                startDate: '2024-03-01',
                employeeId: 'EMP-1001',
              },
            ],
            required: ['name', 'email', 'department', 'startDate', 'employeeId'],
            unique: ['email'],
          },
        ],
        latencyMs: 200,
      },
    },
    estimatedMinutes: 50,
    access: 'free',
    competencies: ['angular', 'angular-forms', 'rest-apis', 'frontend-state', 'accessibility'],
    prerequisiteSkills: [
      'angular/ng-reactive-forms',
      'angular/ng-validators',
      'angular/ng-form-state',
      'angular/ng-http-client',
    ],
    objectives: [
      'Build a typed reactive form with NonNullableFormBuilder and built-in and custom validators.',
      'Show validation errors only after the user leaves a field or tries to submit.',
      'Block invalid submissions and send the documented payload for valid ones.',
      'Reset the form after success and handle a 409 Conflict and other errors.',
    ],
    learning: {
      primary: [
        'typed reactive forms',
        'validators',
        'touched and submit-attempt error display',
        'submit handling',
      ],
      supporting: [
        'reset() of non-nullable controls',
        'HttpErrorResponse status',
        'a saving signal and a disabled button',
      ],
      provided: [
        'The employee ID validator, the name length limit and every error message',
        'The EmployeeApi service (POST /api/employees) and the models',
        'The labels, the success and alert messages, and the page layout',
        'Angular workspace, bootstrap and build configuration',
      ],
      extensions: [
        'Check the email against the API while typing (an async validator)',
        'Ask for confirmation before leaving with unsaved changes',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Northwind HR registers new hires before their first day. The page, the labels, the validation rules and messages (`employee-validation.ts`) and the API service are ready; you build the form behavior in `src/app/employees/employee-form.ts` and its template `employee-form.html`.',
      },
      {
        kind: 'list',
        items: [
          'Five fields, found by their labels: Full name (required, at most 100 characters), Work email (required, a valid email), Department (a select, required), Start date (required) and Employee ID (required, `EMP-` and four digits: `employeeIdValidator`).',
          'Show a field’s message (from `errorFor(field)`, e.g. “Full name is required.”) only after the user has left the field or tried to submit, never when the page opens.',
          'Clicking Register employee on an invalid form shows every error and sends nothing.',
          'A valid form sends `POST /api/employees` with `{ name, email, department, startDate, employeeId }`; the button is disabled while the request is in flight.',
          'On success the page shows “Employee registered: <name>” and the form resets (empty fields, no errors).',
          'A 409 Conflict shows “An employee with this email already exists.”; any other error shows “The employee could not be registered. Please try again.”. The values stay so the user can fix them.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'The preview uses the same mock API as the tests: grace.hopper@northwind.example is already registered. Styling is up to you and is not graded.',
      },
    ],
    endpoints: [],
    hints: [
      'A submit attempt can mark every control as touched, so one rule (invalid and touched) decides when an error shows.',
      '`reset()` clears both the values and the touched state; setting empty values does not.',
    ],
    visibleTests,
  },
  hiddenTests,
  implementations: [
    angularImplementation(dir, {
      status: 'available',
      database: 'none',
      editable: [FORM_TS, FORM_HTML, 'src/app/employees/employee-form.css'],
      entryFile: FORM_TS,
      guide,
    }),
  ],
};

export const mutants: readonly Mutant[] = readMutants(dir, 'angular');
