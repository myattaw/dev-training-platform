import type {
  UiTarget,
  WebChallengeSource,
  WebImplementationGuide,
  WebTest,
} from '@pracstack/content-model';
import { angularImplementation } from '../angular';
import { challengeDir, readMutants, type Mutant } from '../helpers';
import { topics } from '../references/angular';
import {
  button,
  click,
  role,
  rows,
  see,
  step,
  testId,
  text,
  uiTest,
  waitForApi,
  within,
} from '../ui';

/**
 * Reusable Data Table (Angular, medium): a presentational component with
 * signal inputs and an output, sorting with aria-sort, pagination and an
 * empty state. The provided page uses it twice (employees and departments,
 * different columns and page sizes), so the table must be generic.
 */
const dir = challengeDir(import.meta.url);

const table = (name: string): UiTarget => role('table', name, true);
const nav = (name: string): UiTarget => role('navigation', `${name} pages`, true);
const EMP = 'Employees';
const DEP = 'Departments';
const header = (t: string, h: string) => within(role('columnheader', h, true), table(t));
const sortButton = (t: string, h: string) => within(button(h), table(t));
const pager = (t: string, b: 'Previous' | 'Next') => within(button(b), nav(t));
const pageStatus = (t: string) => within(testId('page-status'), nav(t));
const sortBy = (t: string, h: string) => click(sortButton(t, h));
const ready = () => step(waitForApi());

const EMPLOYEES = [
  {
    id: 1,
    name: 'Ada Lovelace',
    department: 'Engineering',
    startDate: '2021-04-12',
    salary: 128000,
  },
  {
    id: 2,
    name: 'Grace Hopper',
    department: 'Engineering',
    startDate: '2019-09-01',
    salary: 142000,
  },
  { id: 3, name: 'Tomás Ortega', department: 'Finance', startDate: '2022-01-17', salary: 91000 },
  { id: 4, name: 'Mira Patel', department: 'Finance', startDate: '2020-06-08', salary: 99500 },
  { id: 5, name: 'Linus Chen', department: 'Sales', startDate: '2023-03-20', salary: 72000 },
  { id: 6, name: 'Zoe Adams', department: 'Marketing', startDate: '2018-11-05', salary: 88000 },
  { id: 7, name: 'Omar Haddad', department: 'Operations', startDate: '2024-02-26', salary: 67000 },
  {
    id: 8,
    name: 'Hana Suzuki',
    department: 'Engineering',
    startDate: '2022-08-15',
    salary: 115000,
  },
  { id: 9, name: 'Carlos Mendes', department: 'Sales', startDate: '2021-10-04', salary: 79500 },
  { id: 10, name: 'Ingrid Berg', department: 'Marketing', startDate: '2019-05-13', salary: 94000 },
  {
    id: 11,
    name: 'Kwame Mensah',
    department: 'Operations',
    startDate: '2020-12-01',
    salary: 71000,
  },
  { id: 12, name: 'Beatriz Lima', department: 'Finance', startDate: '2023-07-10', salary: 86000 },
];

const DEPARTMENTS = [
  { id: 1, name: 'Engineering', location: 'Building A', headcount: 42 },
  { id: 2, name: 'Finance', location: 'Building B', headcount: 18 },
  { id: 3, name: 'Marketing', location: 'Building B', headcount: 12 },
  { id: 4, name: 'Operations', location: 'Warehouse', headcount: 27 },
  { id: 5, name: 'Sales', location: 'Building C', headcount: 35 },
  { id: 6, name: 'Legal', location: 'Building A', headcount: 6 },
  { id: 7, name: 'Support', location: 'Remote', headcount: 9 },
];

const visibleTests: readonly WebTest[] = [
  uiTest('renders-table', 'render', 'The employees table shows its headers and the first page', [
    ready(),
    step(
      undefined,
      see.texts(within(role('columnheader'), table(EMP)), {
        inOrder: ['Name', 'Department', 'Start date', 'Salary'],
      }),
      see.count(rows(EMP), 5, 'five rows per page'),
      see.texts(rows(EMP), {
        inOrder: ['Ada Lovelace', 'Grace Hopper', 'Tomás Ortega', 'Mira Patel', 'Linus Chen'],
      }),
      see.texts(rows(EMP), { includes: ['Ada Lovelace Engineering 2021-04-12 $128,000'] }),
      see.visible(button('Select Ada Lovelace')),
      see.text(pageStatus(EMP), { equals: 'Page 1 of 3' }),
    ),
  ]),
  uiTest('sorts-by-name', 'sorting', 'Clicking Name sorts ascending, clicking again descending', [
    ready(),
    step(
      sortBy(EMP, 'Name'),
      see.attribute(header(EMP, 'Name'), 'aria-sort', { equals: 'ascending' }),
      see.texts(rows(EMP), {
        inOrder: ['Ada Lovelace', 'Beatriz Lima', 'Carlos Mendes', 'Grace Hopper', 'Hana Suzuki'],
      }),
    ),
    step(
      sortBy(EMP, 'Name'),
      see.attribute(header(EMP, 'Name'), 'aria-sort', { equals: 'descending' }),
      see.texts(rows(EMP), {
        inOrder: ['Zoe Adams', 'Tomás Ortega', 'Omar Haddad', 'Mira Patel', 'Linus Chen'],
      }),
    ),
  ]),
  uiTest('paginates', 'paging', 'Previous and Next move between pages; the last page is partial', [
    ready(),
    step(undefined, see.disabled(pager(EMP, 'Previous'), 'Previous is disabled on page 1')),
    step(
      click(pager(EMP, 'Next')),
      see.text(pageStatus(EMP), { equals: 'Page 2 of 3' }),
      see.texts(rows(EMP), {
        inOrder: ['Zoe Adams', 'Omar Haddad', 'Hana Suzuki', 'Carlos Mendes', 'Ingrid Berg'],
      }),
      see.enabled(pager(EMP, 'Previous')),
    ),
    step(
      click(pager(EMP, 'Next')),
      see.text(pageStatus(EMP), { equals: 'Page 3 of 3' }),
      see.count(rows(EMP), 2, 'the last page has the two remaining rows'),
      see.disabled(pager(EMP, 'Next'), 'Next is disabled on the last page'),
    ),
    step(click(pager(EMP, 'Previous')), see.text(pageStatus(EMP), { equals: 'Page 2 of 3' })),
  ]),
  uiTest('selects-row', 'selection', 'Select emits the row and the page shows it', [
    ready(),
    step(undefined, see.text(testId('selected-employee'), { equals: 'No employee selected' })),
    step(
      click(button('Select Mira Patel')),
      see.text(testId('selected-employee'), { equals: 'Selected: Mira Patel (Finance)' }),
    ),
  ]),
  uiTest(
    'second-table',
    'instances',
    'The departments table has its own columns, page size and sorting',
    [
      ready(),
      step(
        undefined,
        see.texts(within(role('columnheader'), table(DEP)), {
          inOrder: ['Department', 'Location', 'Headcount'],
        }),
        see.count(rows(DEP), 3, 'three rows per page'),
        see.text(pageStatus(DEP), { equals: 'Page 1 of 3' }),
        see.count(sortButton(DEP, 'Location'), 0, 'Location is not sortable: no button'),
      ),
      step(
        sortBy(DEP, 'Headcount'),
        see.texts(rows(DEP), { inOrder: ['Legal', 'Support', 'Marketing'] }),
        see.attribute(header(DEP, 'Headcount'), 'aria-sort', { equals: 'ascending' }),
        see.texts(rows(EMP), {
          inOrder: ['Ada Lovelace', 'Grace Hopper'],
          says: 'the employees table is unchanged',
        }),
      ),
    ],
  ),
  uiTest(
    'empty-state',
    'empty',
    'A table without rows says “No rows to show”',
    [
      ready(),
      step(
        undefined,
        see.visible(within(text('No rows to show'), table(DEP))),
        see.text(pageStatus(DEP), { equals: 'Page 1 of 1' }),
        see.disabled(pager(DEP, 'Previous')),
        see.disabled(pager(DEP, 'Next')),
        see.hidden(within(text('No rows to show'), table(EMP))),
      ),
    ],
    { api: { collections: { departments: [] } } },
  ),
];

const hiddenTests: readonly WebTest[] = [
  uiTest('sorts-numbers', 'sorting', 'Salary sorts by amount, not by its text', [
    ready(),
    step(
      sortBy(EMP, 'Salary'),
      see.texts(rows(EMP), {
        inOrder: ['Omar Haddad', 'Kwame Mensah', 'Linus Chen', 'Carlos Mendes', 'Beatriz Lima'],
      }),
    ),
    step(
      sortBy(EMP, 'Salary'),
      see.texts(rows(EMP), { inOrder: ['Grace Hopper', 'Ada Lovelace', 'Hana Suzuki'] }),
    ),
  ]),
  uiTest(
    'switch-sort-column',
    'sorting',
    'Another column sorts ascending by it, whatever the previous direction',
    [
      ready(),
      step(sortBy(EMP, 'Name')),
      step(sortBy(EMP, 'Name')),
      step(
        sortBy(EMP, 'Department'),
        see.attribute(header(EMP, 'Department'), 'aria-sort', { equals: 'ascending' }),
        see.attribute(header(EMP, 'Name'), 'aria-sort', { equals: 'none' }),
        see.texts(rows(EMP), {
          inOrder: ['Ada Lovelace', 'Grace Hopper', 'Hana Suzuki', 'Tomás Ortega', 'Mira Patel'],
        }),
      ),
      step(
        sortBy(EMP, 'Start date'),
        see.texts(rows(EMP), { inOrder: ['Zoe Adams', 'Ingrid Berg', 'Grace Hopper'] }),
      ),
    ],
  ),
  uiTest('sort-resets-page', 'paging', 'Sorting goes back to page 1', [
    ready(),
    step(click(pager(EMP, 'Next'))),
    step(click(pager(EMP, 'Next'))),
    step(
      sortBy(EMP, 'Name'),
      see.text(pageStatus(EMP), { equals: 'Page 1 of 3' }),
      see.texts(rows(EMP), { inOrder: ['Ada Lovelace', 'Beatriz Lima'] }),
      see.disabled(pager(EMP, 'Previous')),
    ),
  ]),
  uiTest(
    'exact-pages',
    'paging',
    'Rows that fill the pages exactly make no empty extra page',
    [
      ready(),
      step(
        undefined,
        see.text(pageStatus(EMP), { equals: 'Page 1 of 2' }),
        see.text(pageStatus(DEP), { equals: 'Page 1 of 1' }),
        see.disabled(pager(DEP, 'Next')),
      ),
      step(click(pager(EMP, 'Next'))),
      step(
        undefined,
        see.text(pageStatus(EMP), { equals: 'Page 2 of 2' }),
        see.count(rows(EMP), 5),
        see.disabled(pager(EMP, 'Next')),
      ),
    ],
    {
      api: {
        collections: { employees: EMPLOYEES.slice(0, 10), departments: DEPARTMENTS.slice(0, 3) },
      },
    },
  ),
  uiTest(
    'independent-instances',
    'instances',
    'Paging and selecting in one table leave the other alone',
    [
      ready(),
      step(
        click(pager(DEP, 'Next')),
        see.text(pageStatus(DEP), { equals: 'Page 2 of 3' }),
        see.texts(rows(DEP), { inOrder: ['Operations', 'Sales', 'Legal'] }),
        see.text(pageStatus(EMP), { equals: 'Page 1 of 3' }),
      ),
      step(
        click(button('Select Legal')),
        see.text(testId('selected-department'), { equals: 'Selected: Legal (Building A)' }),
        see.text(testId('selected-employee'), { equals: 'No employee selected' }),
      ),
    ],
  ),
  uiTest(
    'empty-employees',
    'empty',
    'The empty state follows the data: no employees, but departments',
    [
      ready(),
      step(
        undefined,
        see.visible(within(text('No rows to show'), table(EMP))),
        see.text(pageStatus(EMP), { equals: 'Page 1 of 1' }),
        see.hidden(within(text('No rows to show'), table(DEP))),
        see.count(rows(DEP), 2),
      ),
    ],
    {
      api: {
        collections: {
          employees: [],
          departments: [
            { id: 1, name: 'Research', location: 'Lab 2', headcount: 4 },
            { id: 2, name: 'Facilities', location: 'Annex', headcount: 11 },
          ],
        },
      },
    },
  ),
  uiTest('select-after-sort', 'selection', 'Select emits the row shown, after sorting and paging', [
    ready(),
    step(sortBy(EMP, 'Salary')),
    step(sortBy(EMP, 'Salary')),
    step(
      click(pager(EMP, 'Next')),
      see.texts(rows(EMP), { inOrder: ['Tomás Ortega', 'Zoe Adams', 'Beatriz Lima'] }),
    ),
    step(
      click(button('Select Tomás Ortega')),
      see.text(testId('selected-employee'), { equals: 'Selected: Tomás Ortega (Finance)' }),
    ),
  ]),
];

const TABLE_TS = 'src/app/table/data-table.ts';
const TABLE_HTML = 'src/app/table/data-table.html';

const guide: WebImplementationGuide = {
  modes: ['guided', 'interview', 'open'],
  tasks: [
    {
      id: 'declare-api',
      title: 'Declare the inputs and the output',
      description:
        'The table’s public API: `rows` and `columns` are required signal inputs, `pageSize` is optional (default 5), and `rowSelected` is an output that emits a `Row`. The page binds Employees with the default page size and Departments with `[pageSize]="3"`.',
      file: TABLE_TS,
      region: 'api',
      acceptance: [
        'The Employees table shows 5 rows per page; the Departments table 3.',
        'A table without `rows` or `columns` does not compile.',
      ],
      concepts: ['input()', 'input.required()', 'output()'],
      hints: [
        'Inputs that every use of the component must bind are required; the others have a default.',
        '`input.required<readonly Row[]>()`, `input(5)` and `output<Row>()`.',
        '`readonly rows = input.required<readonly Row[]>();` and the same for `columns`; `readonly pageSize = input(5);`.',
      ],
      references: ['ng-input', 'ng-output', 'project-table-types'],
      verifiedBy: ['renders-table', 'second-table', 'hidden:instances'],
      requires: ['render-rows', 'paginate'],
    },
    {
      id: 'render-rows',
      title: 'Render the headers and rows',
      description:
        'In the template, show one header cell per column and one row per row of `visibleRows()`, with a cell per column (`cellText(row, column)`) and a Select button.',
      file: TABLE_HTML,
      region: 'body',
      acceptance: [
        'The Employees headers read Name, Department, Start date, Salary; the Departments headers Department, Location, Headcount.',
        'Each row reads like “Ada Lovelace Engineering 2021-04-12 $128,000” and has a button named “Select <first cell>”.',
      ],
      concepts: ['@for over a signal input', 'nested @for', 'attribute binding'],
      hints: [
        'The table is generic: loop over `columns()` for both the header cells and each row’s cells, never name a field.',
        '`@for (row of visibleRows(); track row.id)`, inside it `@for (column of columns(); track column.key)`; the button’s name comes from `[attr.aria-label]`.',
        '`<button type="button" [attr.aria-label]="\'Select \' + cellText(row, columns()[0])" (click)="select(row)">Select</button>`',
      ],
      references: ['ng-for', 'ng-attribute-binding', 'project-table-types'],
      verifiedBy: ['renders-table', 'second-table'],
    },
    {
      id: 'sort-rows',
      title: 'Sort by a column',
      description:
        'Implement `sortBy(column)`, `ariaSort(column)` and `sortedRows`: the first click on a sortable header sorts ascending, the next descending; another column starts ascending again. Sorting goes back to page 1.',
      file: TABLE_TS,
      region: 'sorting',
      acceptance: [
        'Numbers sort by value (Salary, Headcount), text alphabetically: use the provided `compareValues`.',
        'The sorted header has `aria-sort="ascending"` or `"descending"`; the other sortable headers `"none"`; Location has none.',
      ],
      concepts: ['signals for UI state', 'computed', 'sorting a copy', 'aria-sort'],
      hints: [
        'Keep the sort column and direction in signals; derive the sorted rows from them with `computed`, never sort the input itself.',
        'Copy before sorting (`[...rows].sort(…)`); flip the sign of `compareValues(a[key], b[key])` for descending; `this.page.set(1)` in `sortBy`.',
        "`if (this.sortKey() === column.key) { this.sortDirection.update(…) } else { this.sortKey.set(column.key); this.sortDirection.set('ascending'); }`",
      ],
      references: ['ng-computed', 'ng-signal-update', 'ts-array-sort', 'project-table-types'],
      verifiedBy: ['sorts-by-name', 'second-table', 'hidden:sorting'],
      requires: ['render-rows', 'sort-headers', 'paginate'],
    },
    {
      id: 'sort-headers',
      title: 'Make the headers sort buttons',
      description:
        'In the header row, a sortable column’s header is a button named after the column that calls `sortBy(column)`; every header has `[attr.aria-sort]="ariaSort(column)"`.',
      file: TABLE_HTML,
      region: 'header',
      acceptance: [
        'Name, Department, Start date, Salary and Headcount are buttons; Location is plain text.',
      ],
      concepts: ['@if', 'event binding', 'accessible sorting'],
      hints: [
        'Screen readers announce the sort state from the header cell’s `aria-sort`, and the button makes the header keyboard-operable.',
        '`<th scope="col" [attr.aria-sort]="ariaSort(column)">` with `@if (column.sortable) { <button …> } @else { … }`.',
        '`<button type="button" (click)="sortBy(column)">{{ column.header }}</button>`',
      ],
      references: ['ng-if', 'ng-event-binding', 'ng-attribute-binding'],
      verifiedBy: ['sorts-by-name', 'second-table'],
    },
    {
      id: 'paginate',
      title: 'Paginate',
      description:
        'Implement `pageCount`, `visibleRows`, `previous()` and `next()`, and disable Previous on the first page and Next on the last one. The status reads “Page 1 of 3”.',
      file: TABLE_TS,
      region: 'paging',
      acceptance: [
        '12 employees at 5 per page make 3 pages; the last one has 2 rows.',
        '10 rows at 5 per page make exactly 2 pages; no rows make “Page 1 of 1”.',
      ],
      concepts: ['computed', 'slice', 'boundaries'],
      hints: [
        'The page is state (a signal); the page count and the visible rows are derived from the sorted rows and `pageSize()`.',
        '`Math.ceil(length / pageSize)` (at least 1); `slice(start, start + pageSize)` with `start = (page - 1) * pageSize`.',
        '`protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.sortedRows().length / this.pageSize())));`',
      ],
      references: ['ng-computed', 'ng-signal-update', 'ng-property-binding'],
      verifiedBy: ['paginates', 'empty-state', 'hidden:paging'],
      requires: ['render-rows'],
    },
    {
      id: 'emit-selection',
      title: 'Emit the selected row',
      description:
        'Implement `select(row)`: emit the row through `rowSelected`. The page shows the selected employee (“Selected: Mira Patel (Finance)”) or department under each table.',
      file: TABLE_TS,
      region: 'select',
      acceptance: [
        'Select emits exactly the row it belongs to, also after sorting and paging.',
        'Selecting in one table does not change the other’s selection.',
      ],
      concepts: ['output()', 'emit'],
      hints: [
        'A presentational component does not store or show the selection: it tells its parent.',
        '`this.rowSelected.emit(…)`; the parent listens with `(rowSelected)="…"`.',
        'Pass the row object itself from the template, not an index into `rows()`.',
      ],
      references: ['ng-output', 'ng-event-binding'],
      verifiedBy: ['selects-row', 'hidden:selection', 'hidden:instances'],
      requires: ['render-rows'],
    },
    {
      id: 'empty-state',
      title: 'Show an empty state',
      description:
        'Without rows, the body shows a single row with one cell spanning every column: “No rows to show”.',
      file: TABLE_HTML,
      region: 'body',
      acceptance: [
        'An empty table shows “No rows to show”, “Page 1 of 1” and two disabled buttons.',
      ],
      concepts: ['@empty', 'colspan'],
      hints: [
        'The `@for` block has a companion for an empty list.',
        '`} @empty { <tr>…</tr> }` with `[attr.colspan]="columns().length + 1"`.',
        '`<td [attr.colspan]="columns().length + 1">No rows to show</td>`',
      ],
      references: ['ng-for', 'ng-attribute-binding'],
      verifiedBy: ['empty-state', 'hidden:empty'],
      requires: ['paginate'],
    },
    {
      id: 'pager-buttons',
      title: 'Disable the pager at its ends',
      description: 'In the pager, disable Previous on page 1 and Next on the last page.',
      file: TABLE_HTML,
      region: 'pager',
      acceptance: [
        'Previous is disabled on page 1; Next on the last page (and both with one page).',
      ],
      concepts: ['property binding'],
      hints: [
        'Compare the current page with the first and the last page.',
        '`[disabled]="page() === 1"` and the same with `pageCount()`.',
        '`<button type="button" [disabled]="page() === pageCount()" (click)="next()">Next</button>`',
      ],
      references: ['ng-property-binding'],
      verifiedBy: ['paginates', 'empty-state', 'hidden:paging'],
      requires: ['paginate'],
    },
  ],
  references: topics(
    'ng-input',
    'ng-output',
    'ng-computed',
    'ng-signal-update',
    'ng-for',
    'ng-if',
    'ng-event-binding',
    'ng-attribute-binding',
    'ng-property-binding',
    'ts-array-sort',
  ).concat([
    {
      id: 'project-table-types',
      title: 'table-types.ts',
      source: 'project',
      section: 'Provided code',
      summary:
        '`Row` (an `id` and named cell values), `Column` (`key`, `header`, `sortable`, `format`), `SortDirection`, `cellText(row, column)` (the formatted cell text; the component exposes it to the template) and `compareValues(a, b)` (numbers by value, text alphabetically, for an ascending sort).',
      signatures: [
        'cellText(row: Row, column: Column): string',
        'compareValues(a: CellValue | undefined, b: CellValue | undefined): number',
      ],
      example:
        "cellText({ id: 1, salary: 128000 }, { key: 'salary', header: 'Salary', format: formatUsd }) // '$128,000'\ncompareValues(9, 12) // negative: 9 first",
    },
    {
      id: 'aria-sort',
      title: 'aria-sort',
      source: 'framework',
      section: 'Accessibility',
      summary:
        'Set on a column header to tell assistive technology how the table is sorted: `ascending`, `descending`, or `none` for a sortable column that is not the sort column. Leave it off columns that cannot sort.',
      docUrl:
        'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-sort',
      example: '<th scope="col" aria-sort="ascending"><button type="button">Name</button></th>',
    },
  ]),
};

export const source: WebChallengeSource = {
  challenge: {
    id: 'reusable-data-table',
    version: 1,
    title: 'Build a Reusable Data Table',
    summary:
      'A generic, presentational table component with signal inputs, an output, accessible sorting, pagination and an empty state, used twice on one page.',
    difficulty: 'medium',
    category: 'frontend',
    stack: 'frontend',
    frontend: {
      mockApi: {
        basePath: '/api',
        collections: [
          { name: 'employees', items: EMPLOYEES },
          { name: 'departments', items: DEPARTMENTS },
        ],
      },
    },
    estimatedMinutes: 55,
    access: 'free',
    competencies: [
      'angular',
      'angular-components',
      'angular-signals',
      'frontend-state',
      'accessibility',
    ],
    prerequisiteSkills: [
      'angular/ng-component-io',
      'angular/ng-signals',
      'angular/ng-for-track',
      'angular/ng-component-design',
    ],
    objectives: [
      'Design a presentational component with required and optional signal inputs and an output.',
      'Derive sorted and paged rows with computed signals, keeping sort and page state in the component.',
      'Make sorting accessible with header buttons and aria-sort.',
      'Handle pagination boundaries and an empty state.',
    ],
    learning: {
      primary: ['signal inputs and outputs', 'computed sorting and paging', 'generic templates'],
      supporting: ['aria-sort and header buttons', '@for / @empty', 'disabled boundaries'],
      provided: [
        'The Row and Column types, cellText and compareValues',
        'The directory page that uses the table twice and shows the selections',
        'The API service and the column definitions',
        'Table styles, Angular workspace, bootstrap and build configuration',
      ],
      extensions: [
        'A third click that removes the sort',
        'A page-size select',
        'Keyboard row selection',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Northwind’s directory needs one table component for every list it shows. The page (`src/app/app.ts`) already uses it twice: Employees (default page size) and Departments (`[pageSize]="3"`), with different columns. You build the table in `src/app/table/data-table.ts` and `data-table.html`; it must not know which data it shows.',
      },
      {
        kind: 'list',
        items: [
          'Inputs `rows` and `columns` (required) and `pageSize` (default 5); an output `rowSelected` that emits a Row.',
          'The tables are named by `caption` (“Employees”, “Departments”). One header per column; sortable headers are buttons named after the column (e.g. “Name”) with `aria-sort` “ascending”, “descending” or “none”.',
          'The first click sorts ascending, the next descending; another column starts ascending. Sorting goes back to page 1. Numbers sort by value.',
          'Each row has a cell per column and a button named “Select <first cell>” (e.g. “Select Ada Lovelace”) that emits the row; the page shows “Selected: <name> (…)”.',
          'Under the table, the pager (“Employees pages”) has Previous and Next buttons and the status “Page 1 of 3”. Previous is disabled on page 1, Next on the last page; with no rows it reads “Page 1 of 1”.',
          'Without rows the body shows “No rows to show”.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'The data comes from the mock API (GET /api/employees and /api/departments) through the provided service. Styling is up to you and is not graded.',
      },
    ],
    endpoints: [],
    hints: [
      'Never sort or slice the input array in place: derive new arrays with computed.',
      'The table only reads `columns()` to decide what to show; it never names a field like `name` or `salary`.',
    ],
    visibleTests,
  },
  hiddenTests,
  implementations: [
    angularImplementation(dir, {
      status: 'available',
      database: 'none',
      editable: [TABLE_TS, TABLE_HTML, 'src/app/table/data-table.css'],
      entryFile: TABLE_TS,
      guide,
    }),
  ],
};

export const mutants: readonly Mutant[] = readMutants(dir, 'angular');
