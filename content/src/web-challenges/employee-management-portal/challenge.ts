import type { WebChallengeSource, WebImplementationGuide, WebTest } from '@pracstack/content-model';
import { angularImplementation } from '../angular';
import { challengeDir, readMutants, type Mutant } from '../helpers';
import { topics } from '../references/angular';
import {
  button,
  click,
  fill,
  heading,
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
 * Employee Management Portal (Angular, medium): routing (routes, routerLink,
 * route parameters as inputs, programmatic navigation, a wildcard route), an
 * HTTP service, and a typed reactive edit form that saves with PUT.
 */
const dir = challengeDir(import.meta.url);

const EMPLOYEES = [
  {
    id: 1,
    name: 'Dana Whitfield',
    jobTitle: 'VP of Operations',
    department: 'Operations',
    email: 'dana.whitfield@brightline.example',
    managerId: null,
    managerName: null,
  },
  {
    id: 2,
    name: 'Priya Raman',
    jobTitle: 'Senior Software Engineer',
    department: 'Engineering',
    email: 'priya.raman@brightline.example',
    managerId: 4,
    managerName: 'Marcus Lee',
  },
  {
    id: 3,
    name: 'Tom Herrera',
    jobTitle: 'Logistics Coordinator',
    department: 'Operations',
    email: 'tom.herrera@brightline.example',
    managerId: 1,
    managerName: 'Dana Whitfield',
  },
  {
    id: 4,
    name: 'Marcus Lee',
    jobTitle: 'Engineering Manager',
    department: 'Engineering',
    email: 'marcus.lee@brightline.example',
    managerId: 1,
    managerName: 'Dana Whitfield',
  },
];

/** Different people for hidden tests (no hard-coded names or ids). */
const OTHER_EMPLOYEES = [
  {
    id: 10,
    name: 'Grace Okafor',
    jobTitle: 'Finance Director',
    department: 'Finance',
    email: 'grace.okafor@brightline.example',
    managerId: null,
    managerName: null,
  },
  {
    id: 11,
    name: 'Leo Brandt',
    jobTitle: 'Payroll Specialist',
    department: 'Finance',
    email: 'leo.brandt@brightline.example',
    managerId: 10,
    managerName: 'Grace Okafor',
  },
  {
    id: 12,
    name: 'Mia Santos',
    jobTitle: 'Recruiter',
    department: 'People',
    email: 'mia.santos@brightline.example',
    managerId: 10,
    managerName: 'Grace Okafor',
  },
];

const LIST = items('Employees');
const NOT_FOUND = heading('Employee not found');

const visibleTests: readonly WebTest[] = [
  uiTest(
    'list-links',
    'list',
    'The list shows every employee, and a name opens their details',
    [
      step(
        waitForApi(),
        see.count(LIST, 4, 'four employees are listed'),
        see.texts(LIST, {
          includes: ['Dana Whitfield', 'Priya Raman', 'Senior Software Engineer', 'Tom Herrera'],
        }),
        see.visible(link('Priya Raman'), 'each name is a link'),
      ),
      step(click(link('Priya Raman'))),
      step(
        waitForApi(),
        see.url({ equals: '/employees/2' }),
        see.visible(heading('Priya Raman')),
        see.text(testId('job-title'), { equals: 'Senior Software Engineer' }),
      ),
    ],
    { path: '/employees' },
  ),
  uiTest(
    'details-by-id',
    'details',
    'Opening /employees/3 shows that employee',
    [
      step(
        waitForApi(),
        see.visible(heading('Tom Herrera')),
        see.text(testId('job-title'), { equals: 'Logistics Coordinator' }),
        see.text(testId('department'), { equals: 'Operations' }),
        see.text(testId('email'), { equals: 'tom.herrera@brightline.example' }),
        see.requests({ where: { method: 'GET', path: '/api/employees/3' }, atLeast: 1 }),
      ),
    ],
    { path: '/employees/3' },
  ),
  uiTest(
    'unknown-id',
    'not-found',
    'An unknown id shows “Employee not found” with a link back to the list',
    [
      step(waitForApi(), see.visible(NOT_FOUND, 'the page says “Employee not found”')),
      step(click(link('Back to employees'))),
      step(waitForApi(), see.url({ equals: '/employees' }), see.count(LIST, 4)),
    ],
    { path: '/employees/99' },
  ),
  uiTest('redirect-home', 'routes', 'The home page redirects to /employees', [
    step(waitForApi(), see.url({ equals: '/employees' }), see.count(LIST, 4)),
  ]),
  uiTest(
    'edit-link',
    'edit-form',
    'Edit employee opens the form filled with the employee’s values',
    [
      step(waitForApi()),
      step(click(link('Edit employee'))),
      step(
        waitForApi(),
        see.url({ equals: '/employees/2/edit' }),
        see.visible(heading('Edit Priya Raman')),
        see.value(label('Name'), { equals: 'Priya Raman' }),
        see.value(label('Job title'), { equals: 'Senior Software Engineer' }),
        see.value(label('Department'), { equals: 'Engineering' }),
        see.value(label('Email'), { equals: 'priya.raman@brightline.example' }),
      ),
    ],
    { path: '/employees/2' },
  ),
  uiTest(
    'edit-saves',
    'save',
    'Save changes sends PUT and then shows the details with the new values',
    [
      step(waitForApi()),
      step(fill(label('Job title'), 'Staff Software Engineer')),
      step(select(label('Department'), 'Sales')),
      step(click(button('Save changes'))),
      step(waitForApi()),
      step(
        waitForApi(),
        see.requests({
          where: {
            method: 'PUT',
            path: '/api/employees/2',
            body: { name: 'Priya Raman', jobTitle: 'Staff Software Engineer', department: 'Sales' },
          },
          times: 1,
        }),
        see.url({ equals: '/employees/2' }),
        see.text(testId('job-title'), { equals: 'Staff Software Engineer' }),
        see.text(testId('department'), { equals: 'Sales' }),
      ),
    ],
    { path: '/employees/2/edit' },
  ),
];

const hiddenTests: readonly WebTest[] = [
  uiTest(
    'other-employees',
    'list',
    'Other data: the list and the links come from the API',
    [
      step(
        waitForApi(),
        see.url({ equals: '/employees' }),
        see.count(LIST, 3),
        see.texts(LIST, { inOrder: ['Grace Okafor', 'Leo Brandt', 'Mia Santos'] }),
      ),
      step(click(link('Leo Brandt'))),
      step(
        waitForApi(),
        see.url({ equals: '/employees/11' }),
        see.visible(heading('Leo Brandt')),
        see.text(testId('job-title'), { equals: 'Payroll Specialist' }),
      ),
    ],
    { api: { collections: { employees: OTHER_EMPLOYEES } } },
  ),
  uiTest(
    'deleted-employee',
    'not-found',
    'An employee removed meanwhile (the API answers 404) shows “Employee not found”',
    [
      step(waitForApi()),
      step(click(link('Marcus Lee'))),
      step(
        waitForApi(),
        see.url({ equals: '/employees/4' }),
        see.visible(NOT_FOUND),
        see.hidden(heading('Marcus Lee')),
      ),
      step(click(link('Back to employees'))),
      step(waitForApi(), see.url({ equals: '/employees' })),
    ],
    {
      path: '/employees',
      api: {
        behaviors: [
          {
            method: 'GET',
            path: '/api/employees/4',
            status: 404,
            body: { message: 'No employee with id 4.' },
          },
        ],
      },
    },
  ),
  uiTest(
    'unknown-page',
    'routes',
    'A path no route matches shows “Employee not found”',
    [step(waitForApi(), see.visible(NOT_FOUND), see.visible(link('Back to employees')))],
    { path: '/reports/2026' },
  ),
  uiTest(
    'manager-link',
    'details',
    'Following the manager link loads the manager (same page, new id)',
    [
      step(waitForApi(), see.visible(heading('Tom Herrera'))),
      step(click(link('Dana Whitfield'))),
      step(
        waitForApi(),
        see.url({ equals: '/employees/1' }),
        see.visible(heading('Dana Whitfield')),
        see.text(testId('job-title'), { equals: 'VP of Operations' }),
        see.requests({ where: { method: 'GET', path: '/api/employees/1' }, atLeast: 1 }),
      ),
    ],
    { path: '/employees/3' },
  ),
  uiTest(
    'save-keeps-other-fields',
    'save',
    'PUT replaces the record: the body keeps the fields the form does not edit',
    [
      step(waitForApi()),
      step(fill(label('Email'), 'p.raman@brightline.example')),
      step(click(button('Save changes'))),
      step(waitForApi()),
      step(
        waitForApi(),
        see.requests({
          where: {
            method: 'PUT',
            path: '/api/employees/2',
            body: { email: 'p.raman@brightline.example', managerId: 4, managerName: 'Marcus Lee' },
          },
          times: 1,
        }),
        see.url({ equals: '/employees/2' }),
        see.text(testId('email'), { equals: 'p.raman@brightline.example' }),
        see.visible(link('Marcus Lee'), 'the manager is still shown'),
      ),
    ],
    { path: '/employees/2/edit' },
  ),
  uiTest(
    'save-error',
    'save',
    'A failed save stays on the form and shows the error',
    [
      step(waitForApi()),
      step(fill(label('Job title'), 'Principal Engineer')),
      step(click(button('Save changes'))),
      step(
        waitForApi(),
        see.url({ equals: '/employees/2/edit' }),
        see.text(role('alert'), { contains: 'Could not save the changes. Please try again.' }),
        see.value(label('Job title'), { equals: 'Principal Engineer' }),
      ),
    ],
    {
      path: '/employees/2/edit',
      api: {
        behaviors: [
          {
            method: 'PUT',
            path: '/api/employees/:id',
            status: 500,
            body: { message: 'Something went wrong.' },
          },
        ],
      },
    },
  ),
  uiTest(
    'edit-other-employee',
    'edit-form',
    'Other data: the form is filled from the API for the id in the URL',
    [
      step(
        waitForApi(),
        see.visible(heading('Edit Mia Santos')),
        see.value(label('Name'), { equals: 'Mia Santos' }),
        see.value(label('Department'), { equals: 'People' }),
        see.value(label('Email'), { equals: 'mia.santos@brightline.example' }),
      ),
      step(fill(label('Name'), 'Mia Santos-Reyes')),
      step(click(button('Save changes'))),
      step(waitForApi()),
      step(
        waitForApi(),
        see.url({ equals: '/employees/12' }),
        see.visible(heading('Mia Santos-Reyes')),
      ),
    ],
    { path: '/employees/12/edit', api: { collections: { employees: OTHER_EMPLOYEES } } },
  ),
  uiTest(
    'invalid-form',
    'validation',
    'An invalid form shows its errors and sends nothing',
    [
      step(waitForApi()),
      step(fill(label('Name'), '')),
      step(fill(label('Email'), 'priya.raman')),
      step(click(button('Save changes'))),
      step(
        waitForApi(),
        see.visible(text('Name is required')),
        see.visible(text('Enter a valid email address')),
        see.requests({ where: { method: 'PUT' }, times: 0 }),
        see.url({ equals: '/employees/2/edit' }),
      ),
    ],
    { path: '/employees/2/edit' },
  ),
];

const guide: WebImplementationGuide = {
  modes: ['guided', 'interview', 'open'],
  tasks: [
    {
      id: 'define-routes',
      title: 'Define the routes',
      description:
        "In `app.routes.ts`, map the paths to the provided components: `employees`, `employees/:id`, `employees/:id/edit`, a redirect from `''` and a `**` route for everything else.",
      file: 'src/app/app.routes.ts',
      region: 'routes',
      acceptance: [
        '`/` redirects to `/employees`.',
        '`/employees` shows the list, `/employees/2` the details, `/employees/2/edit` the form.',
        'Any other path shows “Employee not found”.',
      ],
      concepts: ['Routes', 'redirectTo and pathMatch', 'route parameters', 'wildcard route'],
      hints: [
        'Each route maps a path (without a leading slash) to a component. The router takes the first route that matches, so the catch-all comes last.',
        "A redirect is `{ path: '', pathMatch: 'full', redirectTo: … }`; a parameter is a `:name` segment; `'**'` matches any path.",
        "`{ path: 'employees/:id', component: EmployeeDetails }`, and the same shape for the list, the edit page and `'**'` → `NotFound`.",
      ],
      references: ['ng-routes'],
      verifiedBy: ['redirect-home', 'unknown-id', 'hidden:routes'],
    },
    {
      id: 'employee-service',
      title: 'Complete the employee service',
      description:
        'Implement `get(id)` (GET `/api/employees/:id`) and `update(employee)` (PUT `/api/employees/:id` with the whole employee as the body) in `EmployeeApi`, like the provided `list()`.',
      file: 'src/app/employees/employee-api.ts',
      region: 'requests',
      acceptance: [
        '`get(3)` requests GET /api/employees/3.',
        '`update(employee)` sends PUT /api/employees/<id> with every field of the employee.',
      ],
      concepts: ['HttpClient', 'typed responses', 'REST: PUT replaces a record'],
      hints: [
        'The service hides the URLs from the components: they call `get` and `update` and receive observables of `Employee`.',
        '`this.http.get<Employee>(url)` and `this.http.put<Employee>(url, body)`; build the URL from `this.baseUrl` and the id.',
        'PUT replaces the whole record: pass the employee itself as the body, e.g. `this.http.put<Employee>(`${this.baseUrl}/${employee.id}`, …)`.',
      ],
      references: ['ng-http-get', 'ng-http-write', 'ng-injectable'],
      verifiedBy: ['details-by-id', 'edit-saves', 'hidden:save'],
    },
    {
      id: 'list-links',
      title: 'Link the list to the details',
      description:
        'In the list template, show one item per employee with a `routerLink` to `/employees/<id>` named after the employee, then the job title and the department.',
      file: 'src/app/employees/employee-list.html',
      region: 'employee-items',
      acceptance: [
        'The list “Employees” has one item per employee, e.g. “Priya Raman Senior Software Engineer · Engineering”.',
        'Clicking a name opens `/employees/<id>` without reloading the page.',
      ],
      concepts: ['@for and track', 'routerLink with parameters'],
      hints: [
        'A `routerLink` navigates inside the application; `href` would reload the whole page.',
        '`@for (employee of employees(); track employee.id)`, and `[routerLink]="[\'/employees\', employee.id]"` on an `<a>`.',
        '`<li><a [routerLink]="…">{{ employee.name }}</a> <span class="muted">{{ employee.jobTitle }} · …</span></li>`.',
      ],
      references: ['ng-for', 'ng-router-link'],
      verifiedBy: ['list-links', 'hidden:list'],
      requires: ['define-routes', 'details-load'],
    },
    {
      id: 'details-load',
      title: 'Load the employee from the route',
      description:
        'In `EmployeeDetails`, declare the `id` input (bound from `:id`), load the employee whenever the id changes, and set `notFound` when the API answers 404.',
      file: 'src/app/employees/employee-details.ts',
      region: 'load',
      acceptance: [
        '`/employees/3` shows Tom Herrera’s details.',
        'The manager link (another employee, same component) shows the manager.',
        'An unknown or deleted id (404) shows “Employee not found”.',
      ],
      concepts: ['route parameters as inputs', 'toObservable + switchMap', 'HttpErrorResponse'],
      hints: [
        'The router binds `:id` to an input with the same name (as a string). When a link goes from one employee to another, the component stays and only the input changes: react to every change, not only the first value.',
        '`input.required<string>()`; `toObservable(this.id)` emits each id; `switchMap` loads the employee for it; `catchError` sees an `HttpErrorResponse` with `status`; `takeUntilDestroyed()` stops at the end.',
        'In the constructor: `toObservable(this.id).pipe(switchMap((id) => this.api.get(Number(id)).pipe(catchError(…))), takeUntilDestroyed()).subscribe((e) => this.employee.set(e))`.',
      ],
      references: [
        'ng-route-input',
        'rx-to-signal',
        'rx-switch-map',
        'rx-catch-error',
        'ng-http-error',
        'rx-take-until-destroyed',
      ],
      verifiedBy: ['details-by-id', 'unknown-id', 'hidden:details', 'hidden:not-found'],
      requires: ['define-routes', 'employee-service'],
    },
    {
      id: 'edit-form',
      title: 'Validate the form',
      description:
        'Add validators to the typed form: name, job title and department are required; email is required and must be an email address.',
      file: 'src/app/employees/employee-edit.ts',
      region: 'form',
      acceptance: [
        'An empty Name shows “Name is required” after Save changes.',
        'An email such as “priya.raman” shows “Enter a valid email address”.',
      ],
      concepts: ['typed reactive forms', 'Validators'],
      hints: [
        'Validation belongs to the controls: the provided template already shows the messages when a control has the matching error.',
        '`Validators.required` and `Validators.email`, in the `validators` option of each `FormControl`.',
        "`email: new FormControl('', { nonNullable: true, validators: [Validators.required, …] })`.",
      ],
      references: ['ng-form-group', 'ng-validators'],
      verifiedBy: ['edit-link', 'hidden:validation'],
      requires: ['define-routes', 'employee-service', 'edit-load', 'edit-save'],
    },
    {
      id: 'edit-load',
      title: 'Fill the form',
      description:
        'In `EmployeeEdit`, declare the `id` input, load the employee, keep it in `employee` and put its name, job title, department and email into the form (404 → `notFound`).',
      file: 'src/app/employees/employee-edit.ts',
      region: 'load',
      acceptance: [
        '`/employees/2/edit` shows “Edit Priya Raman” with her values in the fields.',
        'Another employee’s edit page shows that employee’s values.',
      ],
      concepts: ['route parameters as inputs', 'setValue on a FormGroup'],
      hints: [
        'Same as the details page, plus one step: once the employee arrives, copy its values into the form.',
        '`this.form.setValue({ … })` needs every control; `patchValue` accepts a subset.',
        'In `subscribe`: `this.employee.set(employee); this.form.setValue({ name: employee.name, jobTitle: …, department: …, email: … });`.',
      ],
      references: ['ng-route-input', 'rx-switch-map', 'ng-form-group'],
      verifiedBy: ['edit-link', 'hidden:edit-form'],
      requires: ['define-routes', 'employee-service'],
    },
    {
      id: 'edit-save',
      title: 'Save and show the details',
      description:
        'Implement `save()`: stop with every error shown if the form is invalid; otherwise PUT the employee with the form’s values and, when the API answers, navigate to `/employees/<id>`. On an error, set `saveError` and stay.',
      file: 'src/app/employees/employee-edit.ts',
      region: 'save',
      acceptance: [
        'Save changes sends one PUT /api/employees/<id> whose body has the new values and the unchanged fields (such as managerId).',
        'After the response, the details page shows the new values.',
        'A failed save shows “Could not save the changes. Please try again.” and keeps the form.',
      ],
      concepts: ['Router.navigate', 'form submit', 'getRawValue', 'error handling'],
      hints: [
        'Navigate only after the API confirmed the save, otherwise a failed save would look like a success.',
        '`inject(Router)`; `this.form.invalid` and `markAllAsTouched()`; `{ ...current, ...this.form.getRawValue() }` keeps the other fields; `subscribe({ next, error })`.',
        "`this.api.update(…).subscribe({ next: (saved) => void this.router.navigate(['/employees', saved.id]), error: () => … })`.",
      ],
      references: ['ng-router-navigate', 'ng-form-errors', 'ng-http-write', 'rx-subscribe'],
      verifiedBy: ['edit-saves', 'hidden:save', 'hidden:validation'],
      requires: ['define-routes', 'employee-service', 'edit-load', 'details-load'],
    },
  ],
  references: topics(
    'ng-routes',
    'ng-router-link',
    'ng-route-input',
    'ng-router-navigate',
    'ng-injectable',
    'ng-http-get',
    'ng-http-write',
    'ng-http-error',
    'rx-subscribe',
    'rx-switch-map',
    'rx-catch-error',
    'rx-to-signal',
    'rx-take-until-destroyed',
    'ng-form-group',
    'ng-validators',
    'ng-form-errors',
    'ng-for',
  ).concat([
    {
      id: 'project-employee-api',
      title: 'EmployeeApi',
      source: 'project',
      section: 'Provided code',
      summary:
        'The service for the employees API (`/api/employees`). `list()` is provided; you write `get(id)` and `update(employee)`. The API answers 404 `{ message }` for an unknown id and 400 for a missing required field.',
      signatures: [
        'list(): Observable<Employee[]>',
        'get(id: number): Observable<Employee>',
        'update(employee: Employee): Observable<Employee>',
      ],
    },
    {
      id: 'project-employee',
      title: 'Employee and the provided components',
      source: 'project',
      section: 'Provided code',
      summary:
        '`Employee` has `id`, `name`, `jobTitle`, `department`, `email`, `managerId` and `managerName`. `NotFound` shows “Employee not found” with a “Back to employees” link. The details and edit templates are provided and read the `employee`, `notFound` and `saveError` signals.',
      signatures: [
        'interface Employee { id: number; name: string; jobTitle: string; department: string; email: string; managerId: number | null; managerName: string | null }',
      ],
    },
  ]),
};

export const source: WebChallengeSource = {
  challenge: {
    id: 'employee-management-portal',
    version: 1,
    title: 'Build an Employee Management Portal',
    summary:
      'Route between an employee list, details and an edit form: route parameters as inputs, an HTTP service, a validated reactive form that saves with PUT, and a not-found page.',
    difficulty: 'medium',
    category: 'frontend',
    stack: 'frontend',
    frontend: {
      mockApi: {
        basePath: '/api',
        latencyMs: 150,
        collections: [
          {
            name: 'employees',
            items: EMPLOYEES,
            required: ['name', 'jobTitle', 'department', 'email'],
          },
        ],
      },
      previewPath: '/employees',
    },
    estimatedMinutes: 75,
    access: 'free',
    competencies: ['angular', 'angular-routing', 'angular-forms', 'rest-apis', 'rxjs'],
    prerequisiteSkills: [
      'angular/ng-signals',
      'angular/ng-routes',
      'angular/ng-reactive-forms',
      'angular/ng-http-client',
    ],
    objectives: [
      'Define routes with a parameter, a redirect and a wildcard, and navigate with routerLink.',
      'Read a route parameter as a component input and reload when it changes.',
      'Write an HTTP service for GET and PUT and handle a 404 response.',
      'Validate a typed reactive form, save it, and navigate after the API confirms.',
    ],
    learning: {
      primary: [
        'route definitions',
        'routerLink',
        'route parameters as inputs (withComponentInputBinding)',
        'Router.navigate after saving',
        'typed reactive form validation',
        'HttpClient GET / PUT',
      ],
      supporting: ['toObservable + switchMap', 'catchError and HttpErrorResponse', 'PUT replaces'],
      provided: [
        'The layout, the not-found page and the details and edit templates',
        'The Employee model, the department list and EmployeeApi.list()',
        'app.config.ts with provideRouter(routes, withComponentInputBinding()) and provideHttpClient()',
        'Angular workspace, bootstrap and build configuration',
      ],
      extensions: [
        'A route guard that warns about unsaved changes (canDeactivate)',
        'A “New employee” page that POSTs',
        'Route titles (the `title` property)',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Brightline’s HR team keeps its employee directory in a REST API. The layout, the pages’ templates and the not-found page are ready; you connect the pages with the router, complete the API service, and make the edit form validate and save.',
      },
      {
        kind: 'list',
        items: [
          'Routes (`src/app/app.routes.ts`): `/employees` (list), `/employees/:id` (details), `/employees/:id/edit` (edit form); `/` redirects to `/employees`; any other path shows the provided `NotFound` page (“Employee not found” with a link “Back to employees”).',
          '`EmployeeApi` (`employee-api.ts`): `get(id)` → GET `/api/employees/:id`; `update(employee)` → PUT `/api/employees/:id` with the whole employee as the body (PUT replaces the record).',
          'List (`employee-list.html`): in the list named “Employees”, one item per employee: a link with the employee’s name to `/employees/<id>`, then the job title and the department.',
          'Details (`employee-details.ts`): an `id` input bound from `:id`; load the employee each time the id changes (the “Manager” link opens another employee on the same page); a 404 from the API sets `notFound` (“Employee not found”).',
          'Edit (`employee-edit.ts`): the same `id` input; fill the form (fields labeled “Name”, “Job title”, “Department”, “Email”); validators: all required, email must be an email address (the template shows “Name is required”, “Enter a valid email address”, …).',
          '“Save changes”: if invalid, show the errors and send nothing; otherwise PUT and, after the response, navigate to `/employees/<id>`. If the save fails, set `saveError` (“Could not save the changes. Please try again.”) and stay on the form.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'The details page shows the job title, department and email (`data-testid` `job-title`, `department`, `email`) and the links “Edit employee” and “Back to employees”. The preview keeps the router’s URL in its address bar. Styling is not graded.',
      },
    ],
    endpoints: [],
    hints: [
      'A component reached by a route parameter is reused when only the parameter changes: react to the input, not just its first value.',
      'Navigate after the API confirms the save, not before.',
    ],
    visibleTests,
  },
  hiddenTests,
  implementations: [
    angularImplementation(dir, {
      status: 'available',
      database: 'none',
      routing: true,
      editable: [
        'src/app/app.routes.ts',
        'src/app/employees/employee-api.ts',
        'src/app/employees/employee-list.html',
        'src/app/employees/employee-details.ts',
        'src/app/employees/employee-edit.ts',
      ],
      entryFile: 'src/app/app.routes.ts',
      guide,
    }),
  ],
};

export const mutants: readonly Mutant[] = readMutants(dir, 'angular');
