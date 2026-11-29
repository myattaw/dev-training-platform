import type { WebChallengeSource, WebImplementationGuide, WebTest } from '@pracstack/content-model';
import { angularImplementation } from '../angular';
import { challengeDir, readMutants, type Mutant } from '../helpers';
import { topics } from '../references/angular';
import {
  button,
  click,
  fill,
  items,
  label,
  role,
  rows,
  see,
  select,
  step,
  testId,
  text,
  uiTest,
  waitForApi,
} from '../ui';

/**
 * Expense Tracker (Angular, medium): a typed reactive form with validators and
 * messages, the currency and date pipes, totals per category as computed
 * values, and saving / deleting through a provided API service.
 */
const dir = challengeDir(import.meta.url);

const EXPENSES = [
  {
    id: 1,
    description: 'Flight to Denver client visit',
    amount: 412.8,
    category: 'Travel',
    date: '2026-11-03',
  },
  {
    id: 2,
    description: 'Team lunch with new hires',
    amount: 86.4,
    category: 'Meals',
    date: '2026-11-05',
  },
  {
    id: 3,
    description: 'Ergonomic keyboard',
    amount: 129.99,
    category: 'Office supplies',
    date: '2026-11-07',
  },
  {
    id: 4,
    description: 'Design tool annual license',
    amount: 240,
    category: 'Software',
    date: '2026-11-10',
  },
  {
    id: 5,
    description: 'Hotel, two nights in Denver',
    amount: 318,
    category: 'Travel',
    date: '2026-11-04',
  },
];

const OTHER_EXPENSES = [
  {
    id: 31,
    description: 'Coffee with a prospect',
    amount: 12.25,
    category: 'Meals',
    date: '2026-10-02',
  },
  {
    id: 32,
    description: 'Video call subscription',
    amount: 99,
    category: 'Software',
    date: '2026-10-06',
  },
  {
    id: 33,
    description: 'Sandwiches for a workshop',
    amount: 7.75,
    category: 'Meals',
    date: '2026-10-09',
  },
];

const EXPENSE_ROWS = rows('Expenses');
const TOTALS = items('Totals by category');
const TOTAL = testId('total');
const DESCRIPTION = label('Description');
const AMOUNT = label('Amount');
const CATEGORY = label('Category');
const DATE = label('Date');
const ADD = button('Add expense');
const ALERT = role('alert');
const loaded = waitForApi();

const enter = (description: string, amount: string, category: string, date: string) => [
  step(fill(DESCRIPTION, description)),
  step(fill(AMOUNT, amount)),
  step(select(CATEGORY, category)),
  step(fill(DATE, date)),
];

const visibleTests: readonly WebTest[] = [
  uiTest(
    'shows-expenses',
    'list',
    'The table lists every expense with formatted dates and amounts',
    [
      step(
        loaded,
        see.count(EXPENSE_ROWS, 5, 'five expenses are listed'),
        see.texts(EXPENSE_ROWS, {
          someMatch: ['Nov 3, 2026.*Flight to Denver client visit.*Travel.*\\$412\\.80'],
          says: 'a row reads “Nov 3, 2026 · Flight to Denver client visit · Travel · $412.80”',
        }),
        see.texts(EXPENSE_ROWS, { includes: ['$240.00', 'Office supplies'] }),
        see.visible(button('Delete Ergonomic keyboard')),
      ),
    ],
  ),
  uiTest('shows-totals', 'totals', 'The totals add the amounts per category and overall', [
    step(
      loaded,
      see.text(TOTAL, { equals: '$1,187.19' }),
      see.texts(TOTALS, {
        inOrder: ['Travel', 'Meals', 'Office supplies', 'Software'],
        length: 4,
      }),
      see.texts(TOTALS, {
        someMatch: ['^Travel \\$730\\.80$', '^Meals \\$86\\.40$', '^Software \\$240\\.00$'],
      }),
    ),
  ]),
  uiTest('adds-expense', 'save', 'Add expense saves it, lists it and resets the form', [
    step(loaded),
    ...enter('Taxi to the airport', '45.50', 'Travel', '2026-11-12'),
    step(click(ADD)),
    step(
      waitForApi(),
      see.requests({
        where: {
          method: 'POST',
          path: '/api/expenses',
          body: {
            description: 'Taxi to the airport',
            amount: 45.5,
            category: 'Travel',
            date: '2026-11-12',
          },
        },
        times: 1,
      }),
      see.count(EXPENSE_ROWS, 6),
      see.texts(EXPENSE_ROWS, { someMatch: ['Nov 12, 2026.*Taxi to the airport.*\\$45\\.50'] }),
      see.text(TOTAL, { equals: '$1,232.69' }),
      see.texts(TOTALS, { someMatch: ['^Travel \\$776\\.30$'] }),
      see.value(DESCRIPTION, { equals: '' }),
    ),
  ]),
  uiTest('validation', 'validation', 'An incomplete form shows messages and sends nothing', [
    step(loaded),
    step(
      click(ADD),
      see.visible(text('Description is required.')),
      see.visible(text('Amount is required.')),
      see.visible(text('Date is required.')),
      see.requests({ where: { method: 'POST' }, times: 0 }),
    ),
    step(fill(DESCRIPTION, 'Parking'), see.hidden(text('Description is required.'))),
  ]),
  uiTest('deletes-expense', 'delete', 'Delete removes the expense from the API and the table', [
    step(loaded),
    step(click(button('Delete Ergonomic keyboard'))),
    step(
      waitForApi(),
      see.requests({ where: { method: 'DELETE', path: '/api/expenses/3' }, times: 1 }),
      see.count(EXPENSE_ROWS, 4),
      see.texts(EXPENSE_ROWS, { notContains: 'Ergonomic keyboard' }),
      see.text(TOTAL, { equals: '$1,057.20' }),
      see.texts(TOTALS, { notContains: 'Office supplies', length: 3 }),
    ),
  ]),
];

const hiddenTests: readonly WebTest[] = [
  uiTest('amount-minimum', 'validation', 'The amount must be at least 0.01', [
    step(loaded),
    ...enter('Coffee for the team', '0', 'Meals', '2026-11-14'),
    step(
      click(ADD),
      see.visible(text('Amount must be at least 0.01.')),
      see.requests({ where: { method: 'POST' }, times: 0 }),
    ),
    step(fill(AMOUNT, '4.25')),
    step(click(ADD)),
    step(
      waitForApi(),
      see.requests({ where: { method: 'POST', body: { amount: 4.25 } }, times: 1 }),
      see.count(EXPENSE_ROWS, 6),
      see.hidden(text('Amount must be at least 0.01.')),
    ),
  ]),
  uiTest('description-length', 'validation', 'The description has at most 80 characters', [
    step(loaded),
    ...enter('x'.repeat(81), '10', 'Software', '2026-11-14'),
    step(
      click(ADD),
      see.visible(text('Description must be at most 80 characters.')),
      see.requests({ where: { method: 'POST' }, times: 0 }),
    ),
  ]),
  uiTest('add-then-delete', 'save', 'A saved expense keeps the id the API gave it', [
    step(loaded),
    ...enter('Printer ink', '38.99', 'Office supplies', '2026-11-15'),
    step(click(ADD)),
    step(
      waitForApi(),
      see.count(EXPENSE_ROWS, 6),
      see.value(CATEGORY, { equals: 'Travel' }),
      see.hidden(text('Description is required.')),
    ),
    step(click(button('Delete Printer ink'))),
    step(
      waitForApi(),
      see.requests({ where: { method: 'DELETE', path: '/api/expenses/6' }, times: 1 }),
      see.count(EXPENSE_ROWS, 5),
      see.texts(EXPENSE_ROWS, { notContains: 'Printer ink' }),
      see.text(TOTAL, { equals: '$1,187.19' }),
    ),
  ]),
  uiTest(
    'other-expenses',
    'totals',
    'Totals list only the categories that have expenses',
    [
      step(
        loaded,
        see.count(EXPENSE_ROWS, 3),
        see.text(TOTAL, { equals: '$119.00' }),
        see.texts(TOTALS, {
          length: 2,
          someMatch: ['^Meals \\$20\\.00$', '^Software \\$99\\.00$'],
        }),
      ),
    ],
    { api: { collections: { expenses: OTHER_EXPENSES } } },
  ),
  uiTest(
    'no-expenses',
    'list',
    'With no expenses, the table says so and the total is zero',
    [
      step(
        loaded,
        see.visible(text('No expenses yet.')),
        see.text(TOTAL, { equals: '$0.00' }),
        see.count(TOTALS, 0),
      ),
      ...enter('Parking downtown', '18', 'Travel', '2026-11-20'),
      step(click(ADD)),
      step(
        waitForApi(),
        see.hidden(text('No expenses yet.')),
        see.texts(TOTALS, { equals: ['Travel $18.00'] }),
      ),
    ],
    { api: { collections: { expenses: [] } } },
  ),
  uiTest(
    'delete-fails',
    'delete',
    'When a delete fails, the expense stays and an alert says so',
    [
      step(loaded),
      step(click(button('Delete Hotel, two nights in Denver'))),
      step(
        waitForApi(),
        see.requests({ where: { method: 'DELETE', path: '/api/expenses/5' }, times: 1 }),
        see.count(EXPENSE_ROWS, 5),
        see.text(ALERT, { equals: 'Could not delete the expense. Try again.' }),
        see.text(TOTAL, { equals: '$1,187.19' }),
      ),
    ],
    {
      api: {
        behaviors: [
          { method: 'DELETE', path: '/api/expenses/:id', status: 500, body: { message: 'Oops' } },
        ],
      },
    },
  ),
  uiTest(
    'save-fails',
    'save',
    'When a save fails, nothing is added and the form keeps its values',
    [
      step(loaded),
      ...enter('Conference ticket', '299', 'Travel', '2026-11-21'),
      step(click(ADD)),
      step(
        waitForApi(),
        see.count(EXPENSE_ROWS, 5),
        see.text(ALERT, { equals: 'Could not save the expense. Try again.' }),
        see.value(DESCRIPTION, { equals: 'Conference ticket' }),
      ),
    ],
    {
      api: {
        behaviors: [
          { method: 'POST', path: '/api/expenses', status: 500, body: { message: 'Oops' } },
        ],
      },
    },
  ),
];

const guide: WebImplementationGuide = {
  modes: ['guided', 'interview', 'open'],
  tasks: [
    {
      id: 'form',
      title: 'Define the form',
      description:
        "Make `form` a typed `FormGroup` with validators: description (required, at most 80 characters), amount (`number | null`, required, at least 0.01), category (a `Category`, `'Travel'` by default) and date (required). The template’s fields are already bound to these names.",
      file: 'src/app/expenses/expense-tracker.ts',
      region: 'form',
      acceptance: [
        '`form.getRawValue()` is typed `{ description: string; amount: number | null; category: Category; date: string }`.',
        'An amount of 0 or a description of 81 characters makes the form invalid.',
        'After a reset, the category is “Travel” again.',
      ],
      concepts: ['typed reactive forms', 'nonNullable controls', 'Validators'],
      hints: [
        'The control types come from their initial values. `nonNullable: true` makes a control reset to its initial value instead of null, so its type has no `null`.',
        "`new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(80)] })`; for the amount, `new FormControl<number | null>(null, [...])`; for the category, `new FormControl<Category>('Travel', { nonNullable: true })`.",
        'Amount: `[Validators.required, Validators.min(0.01)]`. Date: `{ nonNullable: true, validators: [Validators.required] }`.',
      ],
      references: ['ng-form-group', 'ng-validators', 'project-validation-messages'],
      verifiedBy: ['validation', 'adds-expense', 'hidden:validation'],
    },
    {
      id: 'feedback',
      title: 'Show validation messages',
      description:
        'Implement `errorFor(name)`: once the control is touched, the provided `validationMessage(FIELD_LABELS[name], control.errors)`; otherwise `null`. The template shows it under the field.',
      file: 'src/app/expenses/expense-tracker.ts',
      region: 'feedback',
      acceptance: [
        'Submitting an empty form shows “Description is required.”, “Amount is required.” and “Date is required.”.',
        'A message goes away as soon as the field is valid; untouched fields show none.',
      ],
      concepts: ['control state (touched, errors)', 'validation feedback'],
      hints: [
        'Do not greet the user with errors: show a message only after they left the field or tried to submit (both mark it touched).',
        '`this.form.controls[name]` is the typed control; it has `touched` and `errors`.',
        '`const control = this.form.controls[name]; return control.touched ? validationMessage(…) : null;`',
      ],
      references: ['ng-form-errors', 'project-validation-messages'],
      verifiedBy: ['validation', 'hidden:validation'],
      requires: ['form', 'save'],
    },
    {
      id: 'save',
      title: 'Save expenses',
      description:
        'Implement `save()`: when the form is invalid, `markAllAsTouched()` and stop. Otherwise send the values with `ExpenseService.create`, add the expense the API returns (it has the new id) to `expenses`, and reset the form. On error, set `problem` to “Could not save the expense. Try again.”',
      file: 'src/app/expenses/expense-tracker.ts',
      region: 'save',
      acceptance: [
        'A valid form sends one `POST /api/expenses` with description, amount, category and date.',
        'The saved expense appears with its new id (deleting it right away works); the form is empty again.',
        'An invalid form sends nothing; a failed save keeps the values and shows the alert.',
      ],
      concepts: ['form validity', 'getRawValue', 'subscribe next / error', 'immutable updates'],
      hints: [
        'Only the server knows the new id: update the list with what `create` emits, not with the form’s values.',
        '`this.form.getRawValue()` gives the typed values; `.subscribe({ next: (saved) => …, error: () => … })` handles both outcomes.',
        'In `next`: `this.expenses.update((list) => [...list, saved]); this.form.reset();`.',
      ],
      references: ['ng-http-write', 'ng-signal-update', 'project-expense-service'],
      verifiedBy: ['adds-expense', 'hidden:save'],
      requires: ['form', 'rows'],
    },
    {
      id: 'remove',
      title: 'Delete expenses',
      description:
        'Implement `remove(expense)`: `ExpenseService.remove(expense.id)`, and only when it succeeds take the expense out of `expenses`. On error, keep it and set `problem` to “Could not delete the expense. Try again.”',
      file: 'src/app/expenses/expense-tracker.ts',
      region: 'remove',
      acceptance: [
        'Delete sends `DELETE /api/expenses/<id>` and the row goes away.',
        'When the API fails, the row stays and the alert shows the message.',
      ],
      concepts: ['HTTP DELETE', 'updating state after a response', 'filter'],
      hints: [
        'The list should show what the server has: remove the row once the server confirms.',
        'Subscribe to `this.service.remove(expense.id)` with `next` and `error`.',
        '`next: () => this.expenses.update((list) => list.filter((e) => e.id !== expense.id))`.',
      ],
      references: [
        'ng-http-write',
        'ng-http-error',
        'ts-array-immutable',
        'project-expense-service',
      ],
      verifiedBy: ['deletes-expense', 'hidden:delete'],
      requires: ['rows'],
    },
    {
      id: 'totals',
      title: 'Calculate the totals',
      description:
        'Make `total` the sum of all amounts, and `categoryTotals` one `{ category, amount }` per category that has expenses, in `CATEGORIES` order — both `computed` from `expenses`.',
      file: 'src/app/expenses/expense-tracker.ts',
      region: 'totals',
      acceptance: [
        'The starting data totals $1,187.19, with Travel $730.80, Meals $86.40, Office supplies $129.99 and Software $240.00.',
        'A category without expenses is not listed.',
      ],
      concepts: ['computed', 'reduce', 'grouping'],
      hints: [
        'Totals are derived from the expenses: they follow every save and delete by themselves when they are `computed`.',
        '`reduce((sum, e) => sum + e.amount, 0)` adds up; map over `CATEGORIES` to get the categories in order, and drop the empty ones.',
        '`CATEGORIES.map((category) => ({ category, amount: … })).filter(…)`.',
      ],
      references: ['ng-computed', 'ts-array-reduce'],
      verifiedBy: ['shows-totals', 'hidden:totals'],
      requires: ['category-totals'],
    },
    {
      id: 'rows',
      title: 'List the expenses',
      description:
        'In the table’s body, one row per expense: the date with the `date` pipe (“Nov 3, 2026”), the description, the category, the amount with the `currency` pipe (“$412.80”) and a “Delete <description>” button. With no expenses, one row “No expenses yet.”',
      file: 'src/app/expenses/expense-tracker.html',
      region: 'expense-rows',
      acceptance: [
        'A row reads “Nov 3, 2026 · Flight to Denver client visit · Travel · $412.80”.',
        'Its button is named “Delete Flight to Denver client visit”.',
      ],
      concepts: ['pipes', '@for and @empty', 'attribute binding'],
      hints: [
        'Pipes format values in the template without changing the data: the API keeps `2026-11-03` and `412.8`.',
        "`{{ expense.date | date: 'MMM d, y' }}` and `{{ expense.amount | currency: 'USD' }}`; both pipes are already imported.",
        '`@for (expense of expenses(); track expense.id) { <tr> <td>{{ … | date: … }}</td> … <td><button type="button" [attr.aria-label]="\'Delete \' + expense.description" (click)="remove(expense)">Delete</button></td> </tr> } @empty { … }`.',
      ],
      references: ['ng-pipes', 'ng-for', 'ng-attribute-binding'],
      verifiedBy: ['shows-expenses', 'hidden:list'],
    },
    {
      id: 'category-totals',
      title: 'Show the totals',
      description:
        'In the list named “Totals by category”, one item per entry of `categoryTotals()`: “<category> <amount>”, the amount with the `currency` pipe, e.g. “Travel $730.80”.',
      file: 'src/app/expenses/expense-tracker.html',
      region: 'category-totals',
      acceptance: [
        'The items read “Travel $730.80”, “Meals $86.40”, “Office supplies $129.99”, “Software $240.00”.',
      ],
      concepts: ['pipes', '@for'],
      hints: [
        'Same pipe as the table, over the computed list.',
        '`@for (line of categoryTotals(); track line.category)`.',
        "`<li>{{ line.category }} {{ line.amount | currency: 'USD' }}</li>`.",
      ],
      references: ['ng-pipes', 'ng-for'],
      verifiedBy: ['shows-totals', 'hidden:totals'],
    },
  ],
  references: topics(
    'ng-form-group',
    'ng-validators',
    'ng-form-errors',
    'ng-pipes',
    'ng-for',
    'ng-attribute-binding',
    'ng-computed',
    'ng-signal-update',
    'ng-http-write',
    'ng-http-error',
    'ts-array-reduce',
    'ts-array-immutable',
  ).concat([
    {
      id: 'project-expense-service',
      title: 'ExpenseService',
      source: 'project',
      section: 'Provided code',
      summary:
        'The expenses API. Each method returns an Observable that sends one request when subscribed to. The component already loads the list into `expenses` with `list()`.',
      signatures: [
        'list(): Observable<Expense[]>',
        'create(expense: NewExpense): Observable<Expense>  // POST, emits the saved expense with its id',
        'remove(id: number): Observable<void>  // DELETE',
      ],
    },
    {
      id: 'project-validation-messages',
      title: 'validationMessage(label, errors)',
      source: 'project',
      section: 'Provided code',
      summary:
        'Turns a control’s `errors` into the message to show, or null when there are none. `FIELD_LABELS` has the label of each field.',
      signatures: [
        'validationMessage(label: string, errors: ValidationErrors | null): string | null',
        "FIELD_LABELS: { description: 'Description'; amount: 'Amount'; date: 'Date' }",
      ],
      example:
        "validationMessage('Amount', { required: true })            // 'Amount is required.'\nvalidationMessage('Amount', { min: { min: 0.01, actual: 0 } }) // 'Amount must be at least 0.01.'",
    },
  ]),
};

export const source: WebChallengeSource = {
  challenge: {
    id: 'expense-tracker',
    version: 1,
    title: 'Build an Expense Tracker',
    summary:
      'Record expenses with a typed, validated reactive form, format them with pipes, total them per category, and save and delete them through an API.',
    difficulty: 'medium',
    category: 'frontend',
    stack: 'frontend',
    frontend: {
      mockApi: {
        basePath: '/api',
        latencyMs: 150,
        collections: [
          {
            name: 'expenses',
            items: EXPENSES,
            required: ['description', 'amount', 'category', 'date'],
          },
        ],
      },
    },
    estimatedMinutes: 50,
    access: 'free',
    competencies: ['angular', 'angular-forms', 'angular-signals', 'rest-apis', 'frontend-state'],
    prerequisiteSkills: [
      'angular/ng-reactive-forms',
      'angular/ng-validators',
      'angular/ng-pipes',
      'angular/ng-signals',
      'angular/ng-http-client',
    ],
    objectives: [
      'Build a typed reactive form with validators and show messages at the right time.',
      'Format dates and amounts with the date and currency pipes.',
      'Derive overall and per-category totals with computed signals.',
      'Update local state from API responses when saving and deleting.',
    ],
    learning: {
      primary: ['typed reactive forms', 'validators and messages', 'pipes', 'computed totals'],
      supporting: [
        'subscribing with next and error',
        'using the id the server returns',
        '@for / @empty in a table',
      ],
      provided: [
        'ExpenseService (GET, POST and DELETE /api/expenses) and the initial load',
        'The Expense model, the categories and the validation messages helper',
        'The form’s markup, the alert, the table’s header and the styles',
        'Angular workspace, bootstrap, HttpClient and build configuration',
      ],
      extensions: ['Edit an expense in place (PUT)', 'Filter the table by month'],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Harbor & Pine Consulting’s staff record their business expenses in a small web app. The form’s markup, the API service and the message helper are ready; you build the form model, its feedback, saving, deleting and the totals in `src/app/expenses/expense-tracker.ts` and the table and totals in `src/app/expenses/expense-tracker.html`.',
      },
      {
        kind: 'list',
        items: [
          'The form has the fields Description (required, at most 80 characters), Amount (required, at least 0.01), Category (Travel by default) and Date (required), and the button “Add expense”.',
          'Messages from the provided `validationMessage` show under a field once it is touched, e.g. “Description is required.”, “Amount must be at least 0.01.”. An invalid form sends nothing.',
          'A valid form is sent as `POST /api/expenses`; the saved expense (with the id the API returns) is added to the table and the form is reset. A failed save shows “Could not save the expense. Try again.” in the alert and keeps the values.',
          'The table named “Expenses” shows one row per expense: the date like “Nov 3, 2026”, the description, the category, the amount like “$412.80” and a button “Delete <description>”. With none, it shows “No expenses yet.”',
          'Delete sends `DELETE /api/expenses/<id>` and removes the row once it succeeds; a failure keeps the row and shows “Could not delete the expense. Try again.”',
          'The list named “Totals by category” has one item per category with expenses, in the order Travel, Meals, Office supplies, Software, like “Travel $730.80”; `<strong data-testid="total">` (provided) shows the overall total like “$1,187.19”.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Run the tests to build the app, see it in the preview and check your work. The tests may use other expenses than the preview. Styling is up to you and is not graded.',
      },
    ],
    endpoints: [],
    hints: [
      'Let the server’s response drive the list: add what `create` returns, remove after `remove` succeeds.',
      'Totals are `computed` from `expenses`; they never need their own state.',
    ],
    visibleTests,
  },
  hiddenTests,
  implementations: [
    angularImplementation(dir, {
      status: 'available',
      database: 'none',
      editable: [
        'src/app/expenses/expense-tracker.ts',
        'src/app/expenses/expense-tracker.html',
        'src/app/expenses/expense-tracker.css',
      ],
      entryFile: 'src/app/expenses/expense-tracker.ts',
      guide,
    }),
  ],
};

export const mutants: readonly Mutant[] = readMutants(dir, 'angular');
