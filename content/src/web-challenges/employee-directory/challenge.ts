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
  link,
  role,
  see,
  select,
  step,
  testId,
  text,
  uiTest,
  waitForApi,
} from '../ui';

/**
 * Employee Directory (Angular, easy): a presentational child component with a
 * signal input, built-in control flow, and search / department filters as
 * computed state. The data comes from a provided service (GET /api/employees).
 */
const dir = challengeDir(import.meta.url);

const EMPLOYEES = [
  {
    id: 1,
    name: 'Ava Thompson',
    title: 'Senior Software Engineer',
    department: 'Engineering',
    email: 'ava.thompson@brightline.example',
    location: 'Chicago',
  },
  {
    id: 2,
    name: 'Marcus Lee',
    title: 'Account Executive',
    department: 'Sales',
    email: 'marcus.lee@brightline.example',
    location: 'Denver',
  },
  {
    id: 3,
    name: 'Priya Raman',
    title: 'Financial Analyst',
    department: 'Finance',
    email: 'priya.raman@brightline.example',
    location: 'Chicago',
  },
  {
    id: 4,
    name: 'Daniel Ortiz',
    title: 'QA Engineer',
    department: 'Engineering',
    email: 'daniel.ortiz@brightline.example',
    location: 'Austin',
  },
  {
    id: 5,
    name: 'Grace Kim',
    title: 'Sales Manager',
    department: 'Sales',
    email: 'grace.kim@brightline.example',
    location: 'Seattle',
  },
  {
    id: 6,
    name: 'Samuel Brooks',
    title: 'Recruiter',
    department: 'People Operations',
    email: 'samuel.brooks@brightline.example',
    location: 'Remote',
  },
  {
    id: 7,
    name: 'Hannah Fischer',
    title: 'Engineering Manager',
    department: 'Engineering',
    email: 'hannah.fischer@brightline.example',
    location: 'Chicago',
  },
  {
    id: 8,
    name: 'Leo Martinez',
    title: 'Payroll Specialist',
    department: 'Finance',
    email: 'leo.martinez@brightline.example',
    location: 'Austin',
  },
  {
    id: 9,
    name: 'Olivia Chen',
    title: 'Product Designer',
    department: 'Design',
    email: 'olivia.chen@brightline.example',
    location: 'Seattle',
  },
  {
    id: 10,
    name: 'Noah Patel',
    title: 'Marketing Coordinator',
    department: 'Marketing',
    email: 'noah.patel@brightline.example',
    location: 'Denver',
  },
];

/** Different records for hidden tests: hard-coded names or departments fail. */
const OTHER_EMPLOYEES = [
  {
    id: 21,
    name: 'Zoe Alvarez',
    title: 'Contracts Counsel',
    department: 'Legal',
    email: 'zoe.alvarez@brightline.example',
    location: 'Boston',
  },
  {
    id: 22,
    name: 'Ethan Wright',
    title: 'Platform Engineer',
    department: 'Engineering',
    email: 'ethan.wright@brightline.example',
    location: 'Remote',
  },
  {
    id: 23,
    name: 'Mia Novak',
    title: 'Paralegal',
    department: 'Legal',
    email: 'mia.novak@brightline.example',
    location: 'Boston',
  },
  {
    id: 24,
    name: 'Lucas Brandt',
    title: 'Customer Support Lead',
    department: 'Customer Support',
    email: 'lucas.brandt@brightline.example',
    location: 'Austin',
  },
];

const CARDS = items('Employees');
const SEARCH = label('Search employees');
const DEPARTMENT = label('Department');
const COUNT = testId('result-count');
const EMPTY = 'No employees match your filters.';
const loaded = waitForApi();

const visibleTests: readonly WebTest[] = [
  uiTest('shows-employees', 'cards', 'Every employee is shown as a card with the count', [
    step(
      loaded,
      see.count(CARDS, 10, 'ten employee cards are listed'),
      see.texts(CARDS, {
        includes: ['Ava Thompson', 'Senior Software Engineer', 'Engineering · Chicago'],
      }),
      see.attribute(link('noah.patel@brightline.example'), 'href', {
        equals: 'mailto:noah.patel@brightline.example',
      }),
      see.text(COUNT, { equals: 'Showing 10 of 10 employees' }),
    ),
  ]),
  uiTest('search-by-name', 'search', 'The search finds employees by name', [
    step(loaded),
    step(
      fill(SEARCH, 'grace'),
      see.count(CARDS, 1),
      see.texts(CARDS, { includes: ['Grace Kim', 'Sales Manager'] }),
      see.text(COUNT, { equals: 'Showing 1 of 10 employees' }),
    ),
  ]),
  uiTest('filter-by-department', 'filters', 'The Department select shows only that department', [
    step(
      loaded,
      see.texts(role('option'), {
        inOrder: [
          'All departments',
          'Design',
          'Engineering',
          'Finance',
          'Marketing',
          'People Operations',
          'Sales',
        ],
        says: 'the options are “All departments”, then each department once, alphabetically',
      }),
    ),
    step(
      select(DEPARTMENT, 'Finance'),
      see.count(CARDS, 2),
      see.texts(CARDS, { inOrder: ['Priya Raman', 'Leo Martinez'] }),
      see.text(COUNT, { equals: 'Showing 2 of 10 employees' }),
    ),
  ]),
  uiTest('empty-state', 'empty', 'When nothing matches, the page says so', [
    step(loaded, see.hidden(text(EMPTY))),
    step(
      fill(SEARCH, 'astronaut'),
      see.visible(text(EMPTY), `“${EMPTY}” is shown`),
      see.count(CARDS, 0),
      see.text(COUNT, { equals: 'Showing 0 of 10 employees' }),
    ),
  ]),
  uiTest('clear-filters', 'clear', 'Clear filters shows every employee again', [
    step(loaded),
    step(select(DEPARTMENT, 'Sales')),
    step(fill(SEARCH, 'marcus'), see.count(CARDS, 1)),
    step(
      click(button('Clear filters')),
      see.count(CARDS, 10),
      see.value(SEARCH, { equals: '' }),
      see.text(COUNT, { equals: 'Showing 10 of 10 employees' }),
    ),
  ]),
];

const hiddenTests: readonly WebTest[] = [
  uiTest(
    'other-employees',
    'data',
    'Cards, count and departments come from the loaded data',
    [
      step(
        loaded,
        see.count(CARDS, 4),
        see.texts(CARDS, { includes: ['Zoe Alvarez', 'Contracts Counsel', 'Legal · Boston'] }),
        see.text(COUNT, { equals: 'Showing 4 of 4 employees' }),
        see.texts(role('option'), {
          equals: ['All departments', 'Customer Support', 'Engineering', 'Legal'],
        }),
      ),
      step(
        select(DEPARTMENT, 'Legal'),
        see.texts(CARDS, { inOrder: ['Zoe Alvarez', 'Mia Novak'], length: 2 }),
        see.text(COUNT, { equals: 'Showing 2 of 4 employees' }),
      ),
    ],
    { api: { collections: { employees: OTHER_EMPLOYEES } } },
  ),
  uiTest('search-case-and-spaces', 'search', 'The search ignores case and surrounding spaces', [
    step(loaded),
    step(
      fill(SEARCH, '  ENGINEER '),
      see.texts(CARDS, {
        inOrder: ['Ava Thompson', 'Daniel Ortiz', 'Hannah Fischer'],
        length: 3,
      }),
      see.text(COUNT, { equals: 'Showing 3 of 10 employees' }),
    ),
  ]),
  uiTest('search-by-title', 'search', 'The search also matches job titles', [
    step(loaded),
    step(fill(SEARCH, 'designer'), see.texts(CARDS, { includes: ['Olivia Chen'], length: 1 })),
    step(fill(SEARCH, 'payroll'), see.texts(CARDS, { includes: ['Leo Martinez'], length: 1 })),
  ]),
  uiTest('combined-filters', 'filters', 'Search and department filter together', [
    step(loaded),
    step(select(DEPARTMENT, 'Engineering')),
    step(
      fill(SEARCH, 'manager'),
      see.texts(CARDS, { includes: ['Hannah Fischer'], notContains: 'Grace Kim', length: 1 }),
      see.text(COUNT, { equals: 'Showing 1 of 10 employees' }),
    ),
    step(select(DEPARTMENT, 'Design'), see.visible(text(EMPTY)), see.count(CARDS, 0)),
    step(
      select(DEPARTMENT, 'All departments'),
      see.texts(CARDS, { inOrder: ['Grace Kim', 'Hannah Fischer'], length: 2 }),
    ),
  ]),
  uiTest('clear-resets-both', 'clear', 'Clear filters resets the search and the department', [
    step(loaded),
    step(select(DEPARTMENT, 'Finance')),
    step(fill(SEARCH, 'zzz'), see.visible(text(EMPTY))),
    step(
      click(button('Clear filters')),
      see.count(CARDS, 10),
      see.hidden(text(EMPTY)),
      see.value(DEPARTMENT, { equals: '' }),
      see.value(SEARCH, { equals: '' }),
      see.noErrors(),
    ),
  ]),
];

const guide: WebImplementationGuide = {
  modes: ['guided', 'interview', 'open'],
  tasks: [
    {
      id: 'card-input',
      title: 'Give the card an input',
      description:
        '`EmployeeCard` is a presentational component: it shows the employee its parent gives it. Declare that as a required signal input named `employee`.',
      file: 'src/app/employees/employee-card/employee-card.ts',
      region: 'input',
      acceptance: [
        'The parent can write `<app-employee-card [employee]="employee" />`.',
        'Leaving the input out is a compile error (it is required).',
      ],
      concepts: ['signal inputs', 'presentational components'],
      hints: [
        'An input is how a parent passes data down to a child component. Here the card cannot work without one, so make it required.',
        '`input.required<T>()` declares a required signal input; the template reads it by calling it.',
        '`readonly employee = input.required<Employee>();`',
      ],
      references: ['ng-input', 'ng-component'],
      verifiedBy: ['shows-employees'],
    },
    {
      id: 'card-template',
      title: 'Show the employee',
      description:
        'In the card template, show the name in an `<h3>`, the job title, “<department> · <location>”, and the email as a `mailto:` link.',
      file: 'src/app/employees/employee-card/employee-card.html',
      region: 'card',
      acceptance: [
        'A card reads like “Ava Thompson · Senior Software Engineer · Engineering · Chicago · ava.thompson@brightline.example”.',
        'The email link’s `href` is `mailto:<email>`.',
      ],
      concepts: ['interpolation', 'property binding', 'reading signal inputs'],
      hints: [
        'The input is a signal: call it to get the employee, then read its fields.',
        'Use `{{ employee().name }}` for text and `[href]="…"` to build the link from the email.',
        '`<a [href]="\'mailto:\' + employee().email">{{ employee().email }}</a>`; the department line is `{{ employee().department }} · {{ employee().location }}`.',
      ],
      references: ['ng-interpolation', 'ng-property-binding', 'ng-input'],
      verifiedBy: ['shows-employees', 'hidden:data'],
      requires: ['card-input', 'list'],
    },
    {
      id: 'list',
      title: 'List the employees',
      description:
        'Show the matching employees as cards in a list named “Employees”, or “No employees match your filters.” when there are none.',
      file: 'src/app/employees/employee-directory.html',
      region: 'list',
      acceptance: [
        'There is one list item with an `<app-employee-card>` per employee of `visibleEmployees()`.',
        'With no matches, the list is gone and “No employees match your filters.” shows instead.',
      ],
      concepts: ['@if / @else', '@for and track', 'passing inputs'],
      hints: [
        'Two cases: some employees match (show the list) or none do (show the message). `@if … @else` picks one.',
        'Inside `@if (visibleEmployees().length > 0)`, loop with `@for (employee of visibleEmployees(); track employee.id)` and bind the card’s input with `[employee]`.',
        '`<ul class="cards" aria-label="Employees"> @for (…) { <li><app-employee-card [employee]="employee" /></li> } </ul>`, then `} @else { <p class="empty">No employees match your filters.</p> }`.',
      ],
      references: ['ng-if', 'ng-for', 'ng-input'],
      verifiedBy: ['shows-employees', 'empty-state', 'hidden:filters'],
    },
    {
      id: 'visible',
      title: 'Filter the employees',
      description:
        "Make `visibleEmployees` a `computed` value: the employees whose name or job title contains the search (ignoring case and surrounding spaces) and who are in the selected department (`''` means all).",
      file: 'src/app/employees/employee-directory.ts',
      region: 'visible',
      acceptance: [
        'With no filters, every employee is visible.',
        '“  ENGINEER ” finds the three employees with “engineer” in their title.',
        'Search and department apply together: Engineering + “manager” shows only Hannah Fischer.',
      ],
      concepts: ['computed', 'derived state', 'case-insensitive matching'],
      hints: [
        'Do not store the filtered list: derive it from `employees()`, `query()` and `department()`, so it is always up to date.',
        'Inside `computed(() => …)`, normalize the search once with `trim().toLowerCase()`, then `filter` the employees with both conditions joined by `&&`.',
        "`const query = this.query().trim().toLowerCase();` … `(department === '' || e.department === department) && (query === '' || e.name.toLowerCase().includes(query) || …)`.",
      ],
      references: ['ng-computed', 'ts-string-includes'],
      verifiedBy: ['search-by-name', 'filter-by-department', 'hidden:search', 'hidden:filters'],
      requires: ['list'],
    },
    {
      id: 'departments',
      title: 'Offer the departments',
      description:
        'Make `departments` a `computed` list of the loaded employees’ departments, each once and sorted, and add one `<option>` per department to the Department select.',
      file: 'src/app/employees/employee-directory.ts',
      region: 'departments',
      acceptance: [
        'The select offers “All departments”, then Design, Engineering, Finance, Marketing, People Operations and Sales.',
        'Other data gives other departments: they come from the employees, not from a fixed list.',
      ],
      concepts: ['computed', 'Set for unique values'],
      hints: [
        'The departments are derived from the employees, like the filtered list.',
        '`new Set(…)` drops duplicates; spread it into an array and `sort` it.',
        '`computed(() => [...new Set(this.employees().map((e) => e.department))].sort(…))`.',
      ],
      references: ['ng-computed', 'ts-array-sort'],
      verifiedBy: ['filter-by-department', 'hidden:data'],
    },
    {
      id: 'department-options',
      title: 'Render the department options',
      description:
        'Inside the provided `<select>`, after “All departments”, add one `<option>` per entry of `departments()`, its value and text the department’s name.',
      file: 'src/app/employees/employee-directory.html',
      region: 'department-options',
      acceptance: ['Selecting “Finance” shows only the Finance employees.'],
      concepts: ['@for', 'property binding'],
      hints: [
        'One option per department: a loop over the computed list.',
        '`@for (name of departments(); track name)`: department names are unique, so the name is a fine track key.',
        '`<option [value]="name">{{ name }}</option>` inside the loop.',
      ],
      references: ['ng-for', 'ng-property-binding'],
      verifiedBy: ['filter-by-department', 'hidden:data'],
      requires: ['departments', 'visible'],
    },
    {
      id: 'count',
      title: 'Show the count',
      description:
        'Above the list, a `<p data-testid="result-count">` reads “Showing <shown> of <total> employees”.',
      file: 'src/app/employees/employee-directory.html',
      region: 'count',
      acceptance: [
        'Without filters: “Showing 10 of 10 employees”; searching “grace”: “Showing 1 of 10 employees”.',
      ],
      concepts: ['interpolation of signals'],
      hints: [
        'Both numbers are lengths of lists you already have.',
        '`visibleEmployees().length` is the number shown; `employees().length` is the total.',
        '`<p data-testid="result-count">Showing {{ visibleEmployees().length }} of {{ … }} employees</p>`.',
      ],
      references: ['ng-interpolation'],
      verifiedBy: ['shows-employees', 'search-by-name', 'hidden:data'],
      requires: ['visible'],
    },
    {
      id: 'clear-filters',
      title: 'Clear the filters',
      description:
        'Implement `clearFilters()`: reset the search and the department. The provided fields are bound to the signals, so they reset too.',
      file: 'src/app/employees/employee-directory.ts',
      region: 'filters',
      acceptance: [
        'After Clear filters, every employee shows, the search field is empty and the select shows “All departments”.',
      ],
      concepts: ['writable signals', 'one source of truth'],
      hints: [
        'The fields display the signals’ values (`[value]="query()"`), so resetting the signals resets what the user sees.',
        'Use `set` on both signals.',
        "`this.query.set('');` and the same for `department`.",
      ],
      references: ['ng-signal', 'ng-signal-update'],
      verifiedBy: ['clear-filters', 'hidden:clear'],
      requires: ['list', 'visible'],
    },
  ],
  references: topics(
    'ng-component',
    'ng-input',
    'ng-interpolation',
    'ng-property-binding',
    'ng-if',
    'ng-for',
    'ng-signal',
    'ng-signal-update',
    'ng-computed',
    'ts-string-includes',
    'ts-array-sort',
  ).concat([
    {
      id: 'project-employee-service',
      title: 'EmployeeService',
      source: 'project',
      section: 'Provided code',
      summary:
        'Loads GET /api/employees once and exposes the result as signals. The directory reads them as `employees()` (empty until loaded) and `loaded()`; the template shows “Loading employees…” until then.',
      signatures: [
        'readonly employees: Signal<readonly Employee[]>',
        'readonly loaded: Signal<boolean>',
      ],
    },
  ]),
};

export const source: WebChallengeSource = {
  challenge: {
    id: 'employee-directory',
    version: 1,
    title: 'Build an Employee Directory',
    summary:
      'Show employees as cards from a child component, and filter them by search and department with computed state and built-in control flow.',
    difficulty: 'easy',
    category: 'frontend',
    stack: 'frontend',
    frontend: {
      mockApi: {
        basePath: '/api',
        latencyMs: 120,
        collections: [{ name: 'employees', items: EMPLOYEES }],
      },
    },
    estimatedMinutes: 40,
    access: 'free',
    competencies: ['angular', 'angular-signals', 'angular-components', 'frontend-state'],
    prerequisiteSkills: [
      'angular/ng-signals',
      'angular/ng-component-io',
      'angular/ng-for-track',
      'angular/ng-if-switch',
    ],
    objectives: [
      'Split a page into a container and a presentational child component with a required signal input.',
      'Derive filtered lists and option lists with computed signals instead of storing them.',
      'Render lists and alternatives with @for, track, @if and @else.',
    ],
    learning: {
      primary: ['signal inputs', 'computed values', '@if / @else and @for', 'search filtering'],
      supporting: ['case-insensitive matching', 'unique values with Set', 'property binding'],
      provided: [
        'EmployeeService (loads GET /api/employees as signals)',
        'The Employee model',
        'The filter fields, bound to the query and department signals',
        'Angular workspace, bootstrap, HttpClient and build configuration',
      ],
      extensions: [
        'Keep the filters in the URL query string',
        'Highlight the matching part of the name',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Brightline Logistics wants a staff directory on its intranet. The employees load from `GET /api/employees` through the provided `EmployeeService`; you build the card component (`src/app/employees/employee-card/`) and the directory’s filtering (`src/app/employees/employee-directory.ts` and `.html`).',
      },
      {
        kind: 'list',
        items: [
          'Each employee is a card (`<app-employee-card [employee]="…" />`, a required signal input) showing the name, the job title, “<department> · <location>” and the email as a `mailto:` link.',
          'The cards are the items of a list named “Employees” (`aria-label="Employees"`).',
          'The Search employees field matches the name or the job title, ignoring case and surrounding spaces.',
          'The Department select offers “All departments”, then each department of the loaded employees once, alphabetically. Search and department apply together.',
          '`<p data-testid="result-count">` reads “Showing <shown> of <total> employees”, e.g. “Showing 3 of 10 employees”.',
          'When nothing matches, the list is replaced by “No employees match your filters.”',
          'Clear filters resets the search and the department.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Run the tests to build the app, see it in the preview and check your work. The tests may use other employees than the preview, so derive everything from the data. Styling is up to you and is not graded.',
      },
    ],
    endpoints: [],
    hints: [
      'Filtered lists and the department options are `computed` from `employees()` and the filter signals: they never need their own state.',
      'Normalize the search once (`trim().toLowerCase()`) and compare lowercase names and titles.',
    ],
    visibleTests,
  },
  hiddenTests,
  implementations: [
    angularImplementation(dir, {
      status: 'available',
      database: 'none',
      editable: [
        'src/app/employees/employee-directory.ts',
        'src/app/employees/employee-directory.html',
        'src/app/employees/employee-directory.css',
        'src/app/employees/employee-card/employee-card.ts',
        'src/app/employees/employee-card/employee-card.html',
        'src/app/employees/employee-card/employee-card.css',
      ],
      entryFile: 'src/app/employees/employee-directory.ts',
      guide,
    }),
  ],
};

export const mutants: readonly Mutant[] = readMutants(dir, 'angular');
