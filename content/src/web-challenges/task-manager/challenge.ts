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
  press,
  role,
  see,
  step,
  testId,
  text,
  uiTest,
} from '../ui';

/**
 * Task Manager (Angular, easy): a template-driven form (ngModel + ngSubmit),
 * signals updated immutably, events, and @for with track. No API: the tasks
 * live in the component.
 */
const dir = challengeDir(import.meta.url);

const TASKS = items('Tasks');
const NEW_TASK = label('New task');
const REMAINING = testId('remaining');
const checkbox = (title: string) => role('checkbox', title, true);
const addTask = (title: string) => [step(fill(NEW_TASK, title)), step(click(button('Add task')))];

const visibleTests: readonly WebTest[] = [
  uiTest('shows-tasks', 'list', 'The list shows the team’s tasks and what is left', [
    step(
      undefined,
      see.texts(TASKS, {
        inOrder: ['Review the homepage mockups', 'Update onboarding docs', 'Book team lunch'],
        length: 3,
      }),
      see.checked(checkbox('Book team lunch')),
      see.checked(checkbox('Update onboarding docs'), false),
      see.visible(button('Delete Book team lunch')),
      see.text(REMAINING, { equals: '2 tasks left' }),
    ),
  ]),
  uiTest('adds-task', 'add', 'Add task appends a task and clears the field', [
    ...addTask('Send invoice to Acme'),
    step(
      undefined,
      see.texts(TASKS, {
        inOrder: [
          'Review the homepage mockups',
          'Update onboarding docs',
          'Book team lunch',
          'Send invoice to Acme',
        ],
        length: 4,
      }),
      see.checked(checkbox('Send invoice to Acme'), false),
      see.value(NEW_TASK, { equals: '' }),
      see.text(REMAINING, { equals: '3 tasks left' }),
    ),
  ]),
  uiTest('completes-task', 'complete', 'Checking a task marks it done', [
    step(
      click(checkbox('Review the homepage mockups')),
      see.checked(checkbox('Review the homepage mockups')),
      see.text(REMAINING, { equals: '1 task left' }),
    ),
  ]),
  uiTest('deletes-task', 'delete', 'Delete removes the task', [
    step(
      click(button('Delete Update onboarding docs')),
      see.texts(TASKS, { notContains: 'Update onboarding docs', length: 2 }),
      see.text(REMAINING, { equals: '1 task left' }),
    ),
  ]),
  uiTest('filters-tasks', 'filters', 'All, Active and Completed filter the list', [
    step(
      click(button('Active')),
      see.attribute(button('Active'), 'aria-pressed', { equals: 'true' }),
      see.attribute(button('All'), 'aria-pressed', { equals: 'false' }),
      see.texts(TASKS, {
        inOrder: ['Review the homepage mockups', 'Update onboarding docs'],
        length: 2,
      }),
    ),
    step(
      click(button('Completed')),
      see.attribute(button('Completed'), 'aria-pressed', { equals: 'true' }),
      see.texts(TASKS, { includes: ['Book team lunch'], length: 1 }),
    ),
    step(click(button('All')), see.count(TASKS, 3)),
  ]),
];

const hiddenTests: readonly WebTest[] = [
  uiTest('blank-and-trimmed', 'add', 'Blank titles are ignored; titles are trimmed', [
    ...addTask('   '),
    step(undefined, see.count(TASKS, 3), see.text(REMAINING, { equals: '2 tasks left' })),
    step(fill(NEW_TASK, '  Call the printer  ')),
    step(
      press(NEW_TASK, 'Enter'),
      see.count(TASKS, 4),
      see.visible(button('Delete Call the printer'), 'the task is titled “Call the printer”'),
      see.value(NEW_TASK, { equals: '' }),
    ),
  ]),
  uiTest('unique-ids', 'add', 'Tasks added after a delete stay separate', [
    ...addTask('Draft the newsletter'),
    step(click(button('Delete Update onboarding docs'))),
    ...addTask('Order business cards'),
    step(
      click(checkbox('Order business cards')),
      see.checked(checkbox('Order business cards')),
      see.checked(checkbox('Draft the newsletter'), false),
      see.count(TASKS, 4),
      see.text(REMAINING, { equals: '2 tasks left' }),
    ),
  ]),
  uiTest('singular-plural', 'remaining', 'The count says “task” for one, “tasks” otherwise', [
    step(click(checkbox('Review the homepage mockups'))),
    step(
      click(checkbox('Update onboarding docs')),
      see.text(REMAINING, { equals: '0 tasks left' }),
    ),
    step(click(checkbox('Book team lunch')), see.text(REMAINING, { equals: '1 task left' })),
  ]),
  uiTest('filters-follow-changes', 'filters', 'The filtered list follows changes', [
    step(click(button('Active'))),
    step(
      click(checkbox('Review the homepage mockups')),
      see.texts(TASKS, { includes: ['Update onboarding docs'], length: 1 }),
    ),
    ...addTask('Plan the offsite'),
    step(
      undefined,
      see.texts(TASKS, { inOrder: ['Update onboarding docs', 'Plan the offsite'], length: 2 }),
    ),
    step(
      click(button('Completed')),
      see.texts(TASKS, { inOrder: ['Review the homepage mockups', 'Book team lunch'], length: 2 }),
    ),
  ]),
  uiTest('empty-filter', 'filters', 'A filter with no tasks says so', [
    step(click(button('Completed'))),
    step(
      click(button('Delete Book team lunch')),
      see.visible(text('No tasks to show.')),
      see.text(REMAINING, { equals: '2 tasks left' }),
    ),
    step(click(button('All')), see.hidden(text('No tasks to show.')), see.count(TASKS, 2)),
  ]),
  uiTest('duplicate-titles', 'delete', 'Delete removes only that task, even with the same title', [
    ...addTask('Book team lunch'),
    step(
      click(button('Delete Book team lunch')),
      see.count(TASKS, 3),
      see.texts(TASKS, { includes: ['Book team lunch'] }),
      see.checked(checkbox('Book team lunch'), false),
      see.text(REMAINING, { equals: '3 tasks left' }),
      see.noErrors(),
    ),
  ]),
];

const guide: WebImplementationGuide = {
  modes: ['guided', 'interview', 'open'],
  tasks: [
    {
      id: 'state',
      title: 'Hold the state in signals',
      description:
        "Declare three writable signals: `tasks` (starting with `SEED_TASKS`), `newTitle` (the field’s text, `''`) and `filter` (a `TaskFilter`, `'all'`).",
      file: 'src/app/tasks/task-manager.ts',
      region: 'state',
      acceptance: [
        'The page starts with the three seed tasks.',
        'Everything the template shows comes from these signals or values computed from them.',
      ],
      concepts: ['signal', 'typed signals'],
      hints: [
        'The component is zoneless: Angular updates the page when a signal it read changes. Keep every piece of changing state in a signal.',
        '`signal<T>(initial)` creates a writable signal; give `tasks` the type `readonly Task[]` so nobody pushes into it.',
        '`protected readonly tasks = signal<readonly Task[]>(SEED_TASKS);` and the same idea for `newTitle` and `filter`.',
      ],
      references: ['ng-signal'],
      verifiedBy: ['shows-tasks'],
    },
    {
      id: 'form',
      title: 'Build the New task form',
      description:
        'A template-driven form: an input labeled “New task” two-way bound to `newTitle` with `[(ngModel)]`, and an “Add task” submit button. Submitting (the button or Enter) calls `add()` through `(ngSubmit)`.',
      file: 'src/app/tasks/task-manager.html',
      region: 'form',
      acceptance: [
        'Typing in “New task” updates `newTitle`; setting `newTitle` updates the field.',
        'Clicking “Add task” or pressing Enter in the field adds the task.',
      ],
      concepts: ['template-driven forms', 'ngModel', 'ngSubmit', 'two-way binding'],
      hints: [
        '`FormsModule` is already imported. Inside a `<form>`, `ngModel` needs a `name` attribute.',
        '`[(ngModel)]="newTitle"` binds a writable signal both ways; `(ngSubmit)="add()"` runs on submit without reloading the page.',
        '`<form (ngSubmit)="add()"> <label for="new-task">New task</label> <input id="new-task" name="title" [(ngModel)]="newTitle" /> <button type="submit">Add task</button> </form>`.',
      ],
      references: ['ng-ngmodel', 'ng-event-binding'],
      verifiedBy: ['adds-task', 'hidden:add'],
      requires: ['state', 'add', 'list'],
    },
    {
      id: 'add',
      title: 'Add tasks',
      description:
        'Implement `add()`: trim the title, ignore it when empty, append `{ id, title, done: false }` as a new array, and clear the field. Ids must stay unique, even after a delete.',
      file: 'src/app/tasks/task-manager.ts',
      region: 'add',
      acceptance: [
        '“  Call the printer  ” adds “Call the printer”; a title of only spaces adds nothing.',
        'The field is empty after a task is added.',
      ],
      concepts: ['immutable updates', 'unique ids'],
      hints: [
        'A signal only notices a new value: build a new array with the task at the end instead of pushing into the current one.',
        'Keep a counter for the next id (it starts above the seed ids); `tasks.length + 1` can repeat an id after a delete.',
        "`const title = this.newTitle().trim(); if (!title) return;` then `this.tasks.update((tasks) => [...tasks, { id: this.nextId++, title, done: false }])` and `this.newTitle.set('')`.",
      ],
      references: ['ng-signal-update', 'ts-array-immutable'],
      verifiedBy: ['adds-task', 'hidden:add'],
      requires: ['state', 'list'],
    },
    {
      id: 'list',
      title: 'List the tasks',
      description:
        'In the list named “Tasks”, one item per task of `visibleTasks()`: a checkbox labeled with the title, and a “Delete <title>” button. With nothing to show, one item “No tasks to show.”',
      file: 'src/app/tasks/task-manager.html',
      region: 'list',
      acceptance: [
        'Each task’s checkbox has the task’s title as its accessible name and is checked when the task is done.',
        'Each task has a button named “Delete <title>”.',
      ],
      concepts: ['@for and track', '@empty', 'event binding', 'accessible names'],
      hints: [
        'Track tasks by id, so Angular keeps each row’s elements while the list changes. A `<label>` that wraps the checkbox and the title names the checkbox.',
        '`[checked]="task.done"` shows the state; `(change)="toggle(task.id)"` changes it; `[attr.aria-label]` names the Delete button.',
        '`@for (task of visibleTasks(); track task.id) { <li> <label><input type="checkbox" [checked]="task.done" (change)="toggle(task.id)" /> {{ task.title }}</label> … </li> } @empty { … }`.',
      ],
      references: ['ng-for', 'ng-event-binding', 'ng-property-binding', 'ng-attribute-binding'],
      verifiedBy: ['shows-tasks', 'hidden:filters'],
      requires: ['state', 'visible-tasks'],
    },
    {
      id: 'changes',
      title: 'Complete and delete tasks',
      description:
        'Implement `toggle(id)` (flip `done` of that task) and `remove(id)` (drop that task), each by creating a new array.',
      file: 'src/app/tasks/task-manager.ts',
      region: 'changes',
      acceptance: [
        'Checking a task marks it done; unchecking marks it not done again.',
        'Delete removes only that task, even when another has the same title.',
      ],
      concepts: ['map and filter', 'immutable updates', 'ids instead of titles'],
      hints: [
        'Change or drop the task with that id and keep the others as they are. Compare ids, not titles: titles can repeat.',
        '`tasks.map(…)` with a copy `{ ...t, done: !t.done }` for the matching task; `tasks.filter(…)` for delete.',
        '`this.tasks.update((tasks) => tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)))`.',
      ],
      references: ['ng-signal-update', 'ts-array-immutable'],
      verifiedBy: ['completes-task', 'deletes-task', 'hidden:delete'],
      requires: ['state', 'list'],
    },
    {
      id: 'filter-buttons',
      title: 'Add the filter buttons',
      description:
        'In the “Filter tasks” group, one button per entry of `filters` (All, Active, Completed). Clicking one selects it; the selected one has `aria-pressed="true"`, the others `"false"`.',
      file: 'src/app/tasks/task-manager.html',
      region: 'filters',
      acceptance: ['After clicking Active, Active has aria-pressed “true” and All “false”.'],
      concepts: ['@for over constant data', 'attribute binding', 'event binding'],
      hints: [
        '`aria-pressed` tells assistive technology that a button is a toggle and whether it is on.',
        'Loop over `filters` tracked by `option.value`; bind `[attr.aria-pressed]` to a comparison with `filter()`.',
        '`<button type="button" [attr.aria-pressed]="filter() === option.value" (click)="filter.set(option.value)">{{ option.label }}</button>`.',
      ],
      references: ['ng-for', 'ng-attribute-binding', 'ng-event-binding'],
      verifiedBy: ['filters-tasks', 'hidden:filters'],
      requires: ['state', 'visible-tasks', 'list'],
    },
    {
      id: 'visible-tasks',
      title: 'Filter the tasks',
      description:
        'Make `visibleTasks` a `computed` value: every task for “all”, the tasks not done for “active”, the done ones for “completed”.',
      file: 'src/app/tasks/task-manager.ts',
      region: 'derived',
      acceptance: [
        'Active shows the tasks not done; checking one there takes it out of the list.',
        'A new task shows under Active.',
      ],
      concepts: ['computed', 'derived state'],
      hints: [
        'The filtered list depends on two signals, `tasks` and `filter`; compute it from them so it always follows both.',
        '`computed(() => …)` reads `this.filter()` and `this.tasks()` and returns a filtered array.',
        "`this.tasks().filter((t) => (filter === 'active' ? !t.done : …))`.",
      ],
      references: ['ng-computed'],
      verifiedBy: ['filters-tasks', 'hidden:filters'],
      requires: ['state'],
    },
    {
      id: 'remaining',
      title: 'Count what is left',
      description:
        'Make `remainingLabel` a `computed` text for the tasks not done: “2 tasks left”, “1 task left”, “0 tasks left”. The template already shows it.',
      file: 'src/app/tasks/task-manager.ts',
      region: 'derived',
      acceptance: ['One task left reads “1 task left”; every other number uses “tasks”.'],
      concepts: ['computed', 'pluralization'],
      hints: [
        'Count every task that is not done, whatever the filter shows.',
        'Filter `this.tasks()` and take the length; pick the word with a conditional.',
        "`` `${left} ${left === 1 ? 'task' : 'tasks'} left` ``.",
      ],
      references: ['ng-computed'],
      verifiedBy: ['shows-tasks', 'completes-task', 'hidden:remaining'],
      requires: ['state'],
    },
  ],
  references: topics(
    'ng-signal',
    'ng-signal-update',
    'ng-computed',
    'ng-ngmodel',
    'ng-for',
    'ng-event-binding',
    'ng-property-binding',
    'ng-attribute-binding',
    'ts-array-immutable',
  ).concat([
    {
      id: 'project-task-model',
      title: 'Task, TaskFilter, FILTERS and SEED_TASKS',
      source: 'project',
      section: 'Provided code',
      summary:
        'The task model (`id`, `title`, `done`), the filter type, the filter buttons to show (`value` and `label`) and the three tasks the list starts with (ids 1–3).',
      signatures: [
        "type TaskFilter = 'all' | 'active' | 'completed'",
        'const FILTERS: readonly { value: TaskFilter; label: string }[]',
        'const SEED_TASKS: readonly Task[]',
      ],
    },
  ]),
};

export const source: WebChallengeSource = {
  challenge: {
    id: 'task-manager',
    version: 1,
    title: 'Build a Task Manager',
    summary:
      'Add tasks with a template-driven form, complete, delete and filter them, keeping everything in signals updated immutably.',
    difficulty: 'easy',
    category: 'frontend',
    stack: 'frontend',
    frontend: { mockApi: { basePath: '/api', collections: [] } },
    estimatedMinutes: 40,
    access: 'free',
    competencies: [
      'angular',
      'angular-signals',
      'angular-forms',
      'frontend-state',
      'accessibility',
    ],
    prerequisiteSkills: [
      'angular/ng-signals',
      'angular/ng-template-forms',
      'angular/ng-event-binding',
      'angular/ng-for-track',
    ],
    objectives: [
      'Build a template-driven form with ngModel bound to a signal and ngSubmit.',
      'Update a list held in a signal immutably: append, map and filter by id.',
      'Derive filtered lists and counts with computed signals, and expose toggle state with aria-pressed.',
    ],
    learning: {
      primary: ['template-driven forms', 'signal updates', 'computed values', '@for and track'],
      supporting: ['unique ids', 'accessible names and aria-pressed', 'pluralization'],
      provided: [
        'The Task model, the filter options and the seed tasks',
        'The page layout, the remaining-count line and the styles',
        'Angular workspace, bootstrap and build configuration',
      ],
      extensions: ['Edit a task’s title in place', 'Keep the tasks in localStorage'],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Crestview Studio’s team wants a simple shared task list. You build it in `src/app/tasks/task-manager.ts` and its template `src/app/tasks/task-manager.html`; the model, the filter options and the starting tasks are in `src/app/tasks/task.ts`.',
      },
      {
        kind: 'list',
        items: [
          'A form with a field labeled “New task” and a submit button “Add task” (Enter submits too). The title is trimmed; blank titles are ignored; the field is cleared after adding.',
          'The list named “Tasks” (`aria-label="Tasks"`) shows one item per task: a checkbox whose accessible name is the title (checked when done) and a button named “Delete <title>”.',
          'Three buttons All, Active and Completed filter the list; the selected one has `aria-pressed="true"`, the others `"false"`. With nothing to show, the list has one item “No tasks to show.”',
          '`<p data-testid="remaining">` (provided) shows `remainingLabel()`: “2 tasks left”, “1 task left”, “0 tasks left”.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Run the tests to build the app, see it in the preview and check your work. Styling is up to you and is not graded.',
      },
    ],
    endpoints: [],
    hints: [
      'Never change the array inside a signal: create a new one, so Angular sees the change.',
      'Identify tasks by id: titles can repeat.',
    ],
    visibleTests,
  },
  hiddenTests,
  implementations: [
    angularImplementation(dir, {
      status: 'available',
      database: 'none',
      editable: [
        'src/app/tasks/task-manager.ts',
        'src/app/tasks/task-manager.html',
        'src/app/tasks/task-manager.css',
      ],
      entryFile: 'src/app/tasks/task-manager.ts',
      guide,
    }),
  ],
};

export const mutants: readonly Mutant[] = readMutants(dir, 'angular');
