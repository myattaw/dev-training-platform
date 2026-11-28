import type {
  WebChallengeSource,
  WebImplementationGuide,
  WebReferenceTopic,
  WebTask,
} from '@pracstack/content-model';
import {
  challengeDir,
  http,
  implementation,
  json,
  readMutants,
  test,
  type Mutant,
} from '../helpers';
import { ASPNET_TOPICS } from '../references/aspnetcore';
import { DJANGO_TOPICS } from '../references/django';
import { HTTP_TOPICS } from '../references/http';
import { SPRING_TOPICS } from '../references/spring-boot';

/**
 * Fix a Broken Application: a complete, running task-tracking API with five
 * realistic bugs spread over the controller/view, the service and the query
 * code. The same five bugs exist in every framework:
 *
 * 1. POST /api/tasks answers 200 without a Location header instead of 201.
 * 2. The status filter is inverted (it removes the matching tasks).
 * 3. A blank title passes validation (only a missing title is rejected).
 * 4. Changing the status is applied to a copy and never stored.
 * 5. "Overdue" includes tasks due today (<= instead of <).
 */
const dir = challengeDir(import.meta.url);

const venue = { title: 'Book venue for offsite', assignee: 'li', dueDate: '2026-04-02' };

export const source: WebChallengeSource = {
  challenge: {
    id: 'fix-broken-task-api',
    version: 2,
    title: 'Fix a Broken Application',
    summary:
      'A task-tracking API builds and runs, but users keep reporting wrong results. Reproduce the reports, find the bugs and fix them with small, focused changes.',
    difficulty: 'medium',
    category: 'debugging',
    estimatedMinutes: 45,
    access: 'free',
    competencies: ['debugging', 'rest-apis'],
    prerequisiteSkills: [],
    objectives: [
      'Reproduce a reported problem with real HTTP requests before changing code.',
      'Trace a request through the controller or view, the service and the query code.',
      'Recognize common bug patterns: inverted conditions, off-by-one comparisons, changes applied to a copy, missing validation, wrong status codes.',
      'Fix each bug with a small change without breaking behavior that already works.',
    ],
    learning: {
      primary: [
        'Reproducing each bug report with real HTTP requests and comparing the response with the contract.',
        'Tracing a request through the controller or view, the service and the query code to the cause.',
        'Fixing five bugs with small, focused changes: a wrong status code, an inverted filter, missing validation, a change applied to a copy, an off-by-one date comparison.',
      ],
      supporting: [
        'Reading code you did not write, and the framework APIs it uses.',
        'Boundary conditions (strictly before versus on or before).',
        'The difference between changing an object and storing it.',
      ],
      provided: [
        'A complete, running project: setup, startup, models, seed data and storage.',
        'The fixed business date (today = 2026-03-15) in a read-only configuration file.',
        'Answering 400 for a body that is not valid JSON (the framework does it).',
      ],
      extensions: [
        'Restructuring or rewriting the application is not needed: every bug is a small edit.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Your team runs a small task tracker used by several internal tools. The API builds, starts and mostly works, but support has received bug reports since the last release, and some client applications behave strangely. The original developer has left. Your job is to make the API match its contract below.',
      },
      {
        kind: 'paragraph',
        text: 'The contract is the source of truth. Use the HTTP client to reproduce each bug report, read the code to find the cause, and fix it with a small edit. You only edit the code inside the highlighted editable regions of the three assignment files; models, seed data, configuration and startup are provided and read-only. The Tasks tab lists the bug reports, with hints that go from the idea to the exact mistake.',
      },
      { kind: 'heading', text: 'Bug reports from support' },
      {
        kind: 'list',
        items: [
          'Client developers: "Creating a task works, but our client says it failed: it expects 201 Created and a Location header."',
          'Team leads: "Filtering by status shows exactly the tasks we did not ask for."',
          'QA: "We can create tasks whose title is empty or only spaces."',
          'Users: "I mark a task done and it says done, but when I reload the task it is open again."',
          'Managers: "Tasks due today already show up in the overdue list."',
        ],
      },
      { kind: 'heading', text: 'The task resource' },
      {
        kind: 'list',
        items: [
          'A task has `id` (number), `title` (string), `status` (`open`, `in_progress` or `done`), `assignee` (string or null) and `dueDate` (an ISO date string such as `2026-03-20`, or null).',
          'The service works with a fixed business date, today = `2026-03-15`, defined in a read-only configuration file. Do not change it.',
          'A task is overdue when it has a due date strictly before today and its status is not `done`. A task due today is not overdue yet; a task without a due date is never overdue.',
        ],
      },
      { kind: 'heading', text: 'The contract' },
      {
        kind: 'list',
        items: [
          '`GET /api/tasks` returns 200 with all tasks ordered by id. `?status=<status>` returns only the tasks with exactly that status. `?overdue=true` returns only the overdue tasks. Both filters can be combined, and then a task must match both.',
          '`GET /api/tasks/{id}` returns 200 with the task, or 404 when there is none.',
          '`POST /api/tasks` with a JSON body `{ "title", "assignee", "dueDate" }` creates a task with status `open` and returns 201 Created, a `Location` header ending in `/api/tasks/{id}`, and the new task.',
          '`title` is required: it is trimmed and must then contain 1 to 200 characters (missing, empty and whitespace-only titles are invalid). `assignee` and `dueDate` are optional; a missing or blank `assignee` is stored as null. `dueDate`, when given, must be a valid date in the format `yyyy-MM-dd` (`2026-02-30` and `15/03/2026` are invalid).',
          '`PUT /api/tasks/{id}/status` with a JSON body `{ "status" }` changes the status of a task and returns 200 with the updated task. The status must be exactly one of `open`, `in_progress`, `done` (case matters). The change is stored: later requests see it. An unknown task returns 404.',
          'Invalid input returns 400 with a JSON body `{ "errors": { "<field>": ["message", ...] } }` (fields `title`, `dueDate`, `status`), lists every invalid field at once, and changes nothing. Message wording is free. A body that is not valid JSON gets 400 from the framework already.',
        ],
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance. Visible tests show their requests and expectations; hidden tests check the rest of the contract and report only their category. Every bug report has at least one visible test; hidden tests check more cases of the same reports, so also reproduce each report yourself with the HTTP client. JSON is compared by value: property order does not matter.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/tasks?status=open&overdue=true',
        summary: 'Tasks ordered by id; both filters are optional.',
        responses: ['200 OK with an array of tasks'],
      },
      {
        method: 'GET',
        path: '/api/tasks/2',
        summary: 'One task.',
        responses: ['200 OK with the task', '404 Not Found'],
      },
      {
        method: 'POST',
        path: '/api/tasks',
        summary: 'Create a task (status open).',
        exampleBody: JSON.stringify(venue, null, 2),
        responses: [
          '201 Created with Location and the task',
          '400 Bad Request with { "errors": { ... } }',
        ],
      },
      {
        method: 'PUT',
        path: '/api/tasks/5/status',
        summary: 'Change the status of a task.',
        exampleBody: JSON.stringify({ status: 'in_progress' }, null, 2),
        responses: [
          '200 OK with the updated task',
          '400 Bad Request with { "errors": { "status": [...] } }',
          '404 Not Found',
        ],
      },
    ],
    hints: [
      'Reproduce each report with the HTTP client first: compare the response with the contract, then follow the request from the controller or view into the service and the query code.',
      'Look closely at conditions: a filter that removes items keeps the opposite of what its condition says, and `<=` versus `<` matters at a boundary.',
      'If a change looks right in the response but is gone on the next request, check whether the code changes the stored object or only a copy of it.',
      'Validation that checks only for a missing value lets an empty or whitespace-only value through.',
      'Creating a resource has its own status code and a header that points to the new resource.',
    ],
    visibleTests: [
      test('lists-tasks', 'reading', 'Listing tasks returns HTTP 200 with every stored task', [
        http.get('/api/tasks', {
          status: 200,
          json: [
            json.type('', 'array'),
            json.contains('', {
              id: 1,
              title: 'Write release notes',
              status: 'open',
              assignee: 'maria',
              dueDate: '2026-03-10',
            }),
            json.contains('', { id: 6, status: 'done', assignee: null, dueDate: null }),
          ],
        }),
      ]),
      test(
        'gets-one-task',
        'reading',
        'Reading task 2 returns HTTP 200 with it; an unknown id returns HTTP 404',
        [
          http.get('/api/tasks/2', {
            status: 200,
            json: [
              json.equals('id', 2),
              json.equals('title', 'Fix login timeout'),
              json.equals('status', 'in_progress'),
              json.equals('dueDate', '2026-03-14'),
            ],
          }),
          http.get('/api/tasks/999999', { status: 404 }),
        ],
      ),
      test(
        'creates-task',
        'creating',
        'Creating a task returns HTTP 201 with a Location header and an open task that can be read back',
        [
          http.post('/api/tasks', venue, {
            status: 201,
            json: [
              json.type('id', 'number'),
              json.equals('title', 'Book venue for offsite'),
              json.equals('status', 'open'),
              json.equals('assignee', 'li'),
              json.equals('dueDate', '2026-04-02'),
            ],
            headers: [{ name: 'Location', matches: '/api/tasks/\\d+$' }],
            capture: { id: 'id' },
          }),
          http.get('/api/tasks/{{id}}', {
            status: 200,
            json: [json.equals('title', 'Book venue for offsite'), json.equals('status', 'open')],
          }),
        ],
      ),
      test('filters-by-status', 'filtering', 'Filtering by status=done returns only done tasks', [
        http.get('/api/tasks?status=done', {
          status: 200,
          json: [
            json.contains('', { id: 4, status: 'done' }),
            json.contains('', { id: 6, status: 'done' }),
            json.notContains('', { status: 'open' }),
            json.notContains('', { status: 'in_progress' }),
          ],
        }),
      ]),
      test(
        'lists-overdue',
        'filtering',
        'overdue=true returns overdue tasks and leaves out done and future ones',
        [
          http.get('/api/tasks?overdue=true', {
            status: 200,
            json: [
              json.contains('', { id: 1 }),
              json.contains('', { id: 2 }),
              json.notContains('', { id: 4 }),
              json.notContains('', { id: 5 }),
              json.notContains('', { id: 6 }),
            ],
          }),
        ],
      ),
      test(
        'rejects-blank-title',
        'validation',
        'Creating a task whose title is only spaces returns HTTP 400 and stores nothing',
        [
          http.post(
            '/api/tasks',
            { title: '    ', assignee: 'blank-title-check' },
            { status: 400, json: [json.exists('errors.title')] },
          ),
          http.get('/api/tasks', {
            status: 200,
            json: [json.notContains('', { assignee: 'blank-title-check' })],
          }),
        ],
      ),
      test(
        'updates-status',
        'persistence',
        "Changing a task's status returns HTTP 200, and reading the task again shows the new status",
        [
          // 200 or 201: this test is about the status change, not about the create response.
          http.post(
            '/api/tasks',
            { title: 'Water the office plants' },
            { status: [200, 201], capture: { id: 'id' } },
          ),
          http.put(
            '/api/tasks/{{id}}/status',
            { status: 'in_progress' },
            { status: 200, json: [json.equals('status', 'in_progress')] },
          ),
          http.get('/api/tasks/{{id}}', {
            status: 200,
            json: [
              json.equals('status', 'in_progress'),
              json.equals('title', 'Water the office plants'),
            ],
          }),
        ],
      ),
    ],
  },
  hiddenTests: [
    test(
      'overdue-boundary',
      'edge-cases',
      'a task due today is not overdue, one due yesterday is',
      [
        http.get('/api/tasks?overdue=true', {
          status: 200,
          json: [json.notContains('', { id: 3 }), json.notContains('', { id: 7 })],
        }),
        http.post(
          '/api/tasks',
          { title: 'Renew TLS certificate', dueDate: '2026-03-14' },
          { status: 201 },
        ),
        http.post(
          '/api/tasks',
          { title: 'Order team lunch', dueDate: '2026-03-15' },
          { status: 201 },
        ),
        http.get('/api/tasks?overdue=true', {
          status: 200,
          json: [
            json.contains('', { title: 'Renew TLS certificate' }),
            json.notContains('', { title: 'Order team lunch' }),
          ],
        }),
      ],
    ),
    test('blank-title', 'validation', 'rejects a missing, empty or whitespace-only title', [
      http.post(
        '/api/tasks',
        { assignee: 'ghost-missing' },
        { status: 400, json: [json.exists('errors.title')] },
      ),
      http.post(
        '/api/tasks',
        { title: '', assignee: 'ghost-empty' },
        { status: 400, json: [json.exists('errors.title')] },
      ),
      http.post(
        '/api/tasks',
        { title: '   ', assignee: 'ghost-blank' },
        { status: 400, json: [json.exists('errors.title')] },
      ),
      http.get('/api/tasks', {
        status: 200,
        json: [
          json.notContains('', { assignee: 'ghost-empty' }),
          json.notContains('', { assignee: 'ghost-blank' }),
        ],
      }),
    ]),
    test('status-change-persists', 'persistence', 'a status change is stored', [
      http.post(
        '/api/tasks',
        { title: 'Migrate CI runners' },
        { status: 201, capture: { id: 'id' } },
      ),
      http.put(
        '/api/tasks/{{id}}/status',
        { status: 'done' },
        { status: 200, json: [json.equals('status', 'done')] },
      ),
      http.get('/api/tasks/{{id}}', {
        status: 200,
        json: [json.equals('status', 'done'), json.equals('title', 'Migrate CI runners')],
      }),
      http.get('/api/tasks?status=done', {
        status: 200,
        json: [json.contains('', { title: 'Migrate CI runners', status: 'done' })],
      }),
    ]),
    test(
      'done-is-not-overdue',
      'business-rules',
      'completing an overdue task removes it from the overdue list',
      [
        http.post(
          '/api/tasks',
          { title: 'Send March invoices', dueDate: '2026-03-02' },
          { status: 201, capture: { id: 'id' } },
        ),
        http.get('/api/tasks?overdue=true', {
          status: 200,
          json: [json.contains('', { title: 'Send March invoices' })],
        }),
        http.put('/api/tasks/{{id}}/status', { status: 'done' }, { status: 200 }),
        http.get('/api/tasks?overdue=true', {
          status: 200,
          json: [json.notContains('', { title: 'Send March invoices' })],
        }),
      ],
    ),
    test('in-progress-filter', 'filtering', 'filters by in_progress', [
      http.get('/api/tasks?status=in_progress', {
        status: 200,
        json: [
          json.contains('', { id: 2 }),
          json.contains('', { id: 7 }),
          json.notContains('', { status: 'open' }),
          json.notContains('', { status: 'done' }),
        ],
      }),
    ]),
    test('combined-filters', 'filtering', 'combines the status and overdue filters', [
      http.get('/api/tasks?status=open&overdue=true', {
        status: 200,
        json: [
          json.contains('', { id: 1 }),
          json.notContains('', { id: 2 }),
          json.notContains('', { id: 3 }),
          json.notContains('', { id: 5 }),
        ],
      }),
    ]),
    test('invalid-status', 'validation', 'accepts only the exact status values', [
      http.put(
        '/api/tasks/5/status',
        { status: 'finished' },
        { status: 400, json: [json.exists('errors.status')] },
      ),
      http.put(
        '/api/tasks/5/status',
        { status: 'Done' },
        { status: 400, json: [json.exists('errors.status')] },
      ),
      http.get('/api/tasks/5', { status: 200, json: [json.equals('status', 'open')] }),
    ]),
    test('due-date-format', 'validation', 'rejects due dates that are not valid yyyy-MM-dd dates', [
      http.post(
        '/api/tasks',
        { title: 'Impossible date', dueDate: '2026-02-30' },
        { status: 400, json: [json.exists('errors.dueDate'), json.absent('errors.title')] },
      ),
      http.post(
        '/api/tasks',
        { title: 'Wrong format', dueDate: '15/03/2026' },
        { status: 400, json: [json.exists('errors.dueDate')] },
      ),
    ]),
    test('trims-title', 'validation', 'trims the title; assignee and due date are optional', [
      http.post(
        '/api/tasks',
        { title: '  Call the vendor  ' },
        {
          status: 201,
          json: [
            json.equals('title', 'Call the vendor'),
            json.equals('status', 'open'),
            json.equals('assignee', null),
            json.equals('dueDate', null),
          ],
        },
      ),
    ]),
    test('title-length', 'validation', 'allows titles up to 200 characters', [
      http.post(
        '/api/tasks',
        { title: 'x'.repeat(201) },
        { status: 400, json: [json.exists('errors.title')] },
      ),
      http.post('/api/tasks', { title: 'y'.repeat(200) }, { status: 201 }),
    ]),
    test('more-not-found', 'not-found', 'answers 404 for unknown tasks', [
      http.get('/api/tasks/0', { status: 404 }),
      http.put('/api/tasks/999999/status', { status: 'done' }, { status: 404 }),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'aspnetcore',
      status: 'available',
      runtime: '.NET 10 · ASP.NET Core 10 (controllers)',
      database: 'in-memory',
      editable: [
        'Controllers/TasksController.cs',
        'Services/TaskService.cs',
        'Data/TaskRepository.cs',
      ],
      configuration: ['TaskApi.csproj', 'Program.cs', 'Configuration/AppClock.cs'],
      entryFile: 'Controllers/TasksController.cs',
      guide: guide('aspnetcore'),
    }),
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 (Spring MVC)',
      database: 'in-memory',
      editable: [
        'src/main/java/com/pracstack/tasks/web/TaskController.java',
        'src/main/java/com/pracstack/tasks/service/TaskService.java',
        'src/main/java/com/pracstack/tasks/data/TaskRepository.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/tasks/TaskApplication.java',
        'src/main/java/com/pracstack/tasks/config/AppClock.java',
      ],
      entryFile: 'src/main/java/com/pracstack/tasks/web/TaskController.java',
      spring: { mainClass: 'com.pracstack.tasks.TaskApplication', librarySet: 'core' },
      guide: guide('spring-boot'),
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'sqlite',
      editable: ['tasks/views.py', 'tasks/serializers.py', 'tasks/services.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'tasks/__init__.py',
        'tasks/apps.py',
        'tasks/urls.py',
        'tasks/clock.py',
        'tasks/migrations/__init__.py',
        'tasks/migrations/0001_initial.py',
        'fixtures/seed.json',
      ],
      entryFile: 'tasks/views.py',
      guide: guide('django'),
    }),
  ],
};

type Fw = 'aspnetcore' | 'spring-boot' | 'django';

/** The same five bug reports in every framework, with framework-specific places and hints. */
function guide(fw: Fw): WebImplementationGuide {
  const pick = <T>(values: Readonly<Record<Fw, T>>): T => values[fw];
  const files = pick({
    aspnetcore: {
      controller: ['Controllers/TasksController.cs', 'controller'],
      service: ['Services/TaskService.cs', 'service'],
      query: ['Data/TaskRepository.cs', 'repository'],
      validation: ['Services/TaskService.cs', 'service'],
    },
    'spring-boot': {
      controller: ['src/main/java/com/pracstack/tasks/web/TaskController.java', 'controller'],
      service: ['src/main/java/com/pracstack/tasks/service/TaskService.java', 'service'],
      query: ['src/main/java/com/pracstack/tasks/data/TaskRepository.java', 'repository'],
      validation: ['src/main/java/com/pracstack/tasks/service/TaskService.java', 'service'],
    },
    django: {
      controller: ['tasks/views.py', 'views'],
      service: ['tasks/services.py', 'services'],
      query: ['tasks/services.py', 'services'],
      validation: ['tasks/serializers.py', 'serializers'],
    },
  } as const satisfies Record<Fw, Record<string, readonly [string, string]>>);
  const at = (key: keyof typeof files) => ({ file: files[key][0], region: files[key][1] });
  const http = [HTTP_TOPICS.created, HTTP_TOPICS.badRequest, HTTP_TOPICS.notFound];
  const debugging: WebReferenceTopic = {
    id: 'debugging-approach',
    title: 'Reproduce, trace, fix',
    source: 'language',
    section: 'Debugging',
    summary:
      'Reproduce the report with the HTTP client and write down what the contract says should happen. Follow the request: the route (controller or view) → the service → the query or storage code. At each step ask which line turns the right input into the wrong output. Fix that line, then send the same requests again, and run the tests to check nothing that worked broke.',
  };
  const tasks: WebTask[] = [
    {
      id: 'create-response',
      title: 'Creating a task answers 200 instead of 201',
      description:
        'Report: "Creating a task works, but our client says it failed: it expects 201 Created and a Location header." Send `POST /api/tasks` with the HTTP client and compare the status and headers with the contract.',
      ...at('controller'),
      acceptance: [
        '`POST /api/tasks` with a valid body returns 201, a `Location` header ending in `/api/tasks/{id}`, and the task.',
        'Invalid input still returns 400 with the errors.',
      ],
      concepts: ['201 Created', 'Location header', 'Status codes chosen in the HTTP layer'],
      hints: [
        'The task is stored correctly; only the response is wrong. Which layer decides the status code and headers of a response?',
        pick({
          aspnetcore:
            'Look at `TasksController.Create`: the `TaskResult.Ok` case. `ControllerBase` has a helper that answers 201 with a Location built from another action.',
          'spring-boot':
            'Look at `TaskController.create`: the `TaskResult.Ok` case. `ResponseEntity.created(URI)` starts a 201 response with a Location header.',
          django:
            'Look at `TaskListView.post` in views.py: the last `Response(...)`. `Response` takes `status=` and `headers=`.',
        }),
        pick({
          aspnetcore:
            'It returns `Ok(ok.Task)` (200). Return `CreatedAtAction(nameof(GetById), new { id = ok.Task.Id }, ok.Task)` instead.',
          'spring-boot':
            'It returns `ResponseEntity.ok(ok.task())` (200). Return `ResponseEntity.created(URI.create("/api/tasks/" + ok.task().id())).body(ok.task())` (import `java.net.URI`).',
          django:
            'It returns `Response(data)` with the default 200. Add `status=status.HTTP_201_CREATED` and `headers={"Location": f"/api/tasks/{task.pk}"}`.',
        }),
      ],
      references: [
        ...pick({
          aspnetcore: ['aspnet-created-at-action', 'aspnet-action-results'],
          'spring-boot': ['spring-created', 'spring-response-entity'],
          django: ['drf-response'],
        }),
        'http-201',
        'debugging-approach',
      ],
      verifiedBy: ['creates-task'],
    },
    {
      id: 'status-filter',
      title: 'The status filter returns the wrong tasks',
      description:
        'Report: "Filtering by status shows exactly the tasks we did not ask for." Try `GET /api/tasks?status=done` and compare it with the list of all tasks.',
      ...at('query'),
      acceptance: [
        '`?status=done` returns only tasks whose status is `done`; the same for `open` and `in_progress`.',
        'Combined with `overdue=true`, a task must match both filters.',
      ],
      concepts: ['Inverted conditions', 'Filtering collections or querysets'],
      hints: [
        'Compare the filtered list with the full list: the filter keeps exactly the complement. A condition (or the operation around it) is inverted.',
        pick({
          aspnetcore:
            'Look at `TaskRepository.Search`: how the status filter is applied with `RemoveAll`.',
          'spring-boot':
            'Look at `TaskRepository.search`: how the status filter is applied with `removeIf`.',
          django:
            'Look at `search_tasks` in services.py: how the status filter is applied to the queryset.',
        }),
        pick({
          aspnetcore:
            '`RemoveAll(t => t.Status == status)` removes the matching tasks. Remove the ones that do not match: `t.Status != status`.',
          'spring-boot':
            '`removeIf(t -> t.status().equals(status))` removes the matching tasks. Remove the ones that do not match: `!t.status().equals(status)`.',
          django:
            '`tasks.exclude(status=status)` drops the matching tasks. Keep them instead: `tasks.filter(status=status)`.',
        }),
      ],
      references: [
        ...pick({
          aspnetcore: ['csharp-linq'],
          'spring-boot': ['spring-request-param', 'java-streams'],
          django: ['django-querysets'],
        }),
        'debugging-approach',
      ],
      verifiedBy: ['filters-by-status', 'hidden:filtering'],
    },
    {
      id: 'blank-title',
      title: 'Empty and whitespace-only titles are accepted',
      description:
        'Report: "We can create tasks whose title is empty or only spaces." Send `POST /api/tasks` with `"title": ""` and with `"title": "   "`: the contract says both are invalid.',
      ...at('validation'),
      acceptance: [
        'A missing, empty or whitespace-only title returns 400 with `errors.title`, and nothing is stored.',
        'A title with text around spaces is still trimmed and accepted.',
      ],
      concepts: ['Validating required values', 'Trimming before validating'],
      hints: [
        'The validation rejects a title that is missing, but not one that is present and empty after trimming.',
        pick({
          aspnetcore: 'Look at the title check in `TaskService.Create`.',
          'spring-boot': 'Look at the title check in `TaskService.create`.',
          django:
            'Look at how `title` is declared in `TaskSerializer` (serializers.py): DRF trims it, then decides whether a blank value is allowed.',
        }),
        pick({
          aspnetcore:
            '`if (title is null)` lets `""` through (the title is already trimmed). Use `string.IsNullOrEmpty(title)`.',
          'spring-boot':
            '`if (title == null)` lets `""` through (the title is already stripped). Also reject `title.isEmpty()`.',
          django:
            'The field has `allow_blank=True`. Remove it, so the default (`allow_blank=False`) rejects empty titles.',
        }),
      ],
      references: [
        ...pick({
          aspnetcore: ['csharp-strings'],
          'spring-boot': ['java-strings'],
          django: ['drf-char-field', 'drf-serializer-validation'],
        }),
        'http-400',
        'debugging-approach',
      ],
      verifiedBy: ['rejects-blank-title', 'hidden:validation'],
    },
    {
      id: 'status-persists',
      title: 'Status changes are lost',
      description:
        'Report: "I mark a task done and it says done, but when I reload the task it is open again." Send `PUT /api/tasks/5/status` with `{ "status": "done" }`, then `GET /api/tasks/5`.',
      ...at('service'),
      acceptance: [
        'After a successful status change, `GET /api/tasks/{id}` and the status filter show the new status.',
        'Completing an overdue task removes it from `?overdue=true`.',
      ],
      concepts: ['Changing an object versus storing it', 'Immutable copies'],
      hints: [
        'The response shows the new status, so the change is computed; it is just never kept. Where would it need to be written?',
        pick({
          aspnetcore:
            'Look at `TaskService.SetStatus`: `task with { Status = ... }` creates a new record. `TaskRepository` has a method that replaces a stored task.',
          'spring-boot':
            'Look at `TaskService.setStatus`: `withStatus(...)` returns a new `TaskItem`. `TaskRepository` has a method that replaces a stored task.',
          django: 'Look at `set_status` in services.py: it changes the model instance in memory.',
        }),
        pick({
          aspnetcore: 'Call `repository.Update(updated);` before returning the result.',
          'spring-boot': 'Call `repository.save(updated);` before returning the result.',
          django: 'Save it: `task.save(update_fields=["status"])` before returning the task.',
        }),
      ],
      references: [
        ...pick({
          aspnetcore: ['project-task-repository'],
          'spring-boot': ['project-task-repository'],
          django: ['django-model-save'],
        }),
        'debugging-approach',
      ],
      verifiedBy: ['updates-status', 'hidden:persistence', 'hidden:business-rules'],
    },
    {
      id: 'overdue-boundary',
      title: 'Tasks due today count as overdue',
      description:
        'Report: "Tasks due today already show up in the overdue list." Today is 2026-03-15: task 3 is due today and must not be in `GET /api/tasks?overdue=true`.',
      ...at('query'),
      acceptance: [
        'A task due today is not overdue; a task due yesterday is (unless it is done).',
        'Tasks without a due date and done tasks are never overdue.',
      ],
      concepts: ['Off-by-one comparisons', 'Date boundaries'],
      hints: [
        'The rule says strictly before today. Look for a comparison that also accepts the boundary day.',
        pick({
          aspnetcore: 'Look at `IsOverdue` in `TaskRepository`.',
          'spring-boot': 'Look at `isOverdue` in `TaskRepository`.',
          django:
            'Look at the overdue filter in `search_tasks` (services.py): the due-date lookup.',
        }),
        pick({
          aspnetcore: '`due <= today` includes today. Use `due < today`.',
          'spring-boot':
            '`!dueDate.isAfter(today)` means on or before today. Use `dueDate.isBefore(today)`.',
          django: '`due_date__lte=TODAY` includes today. Use `due_date__lt=TODAY`.',
        }),
      ],
      references: [
        ...pick({
          aspnetcore: ['csharp-linq'],
          'spring-boot': ['java-dates'],
          django: ['django-querysets'],
        }),
        'project-clock',
        'debugging-approach',
      ],
      verifiedBy: ['lists-overdue', 'hidden:edge-cases', 'hidden:filtering'],
    },
  ];
  const references: WebReferenceTopic[] = [
    debugging,
    ...pick({
      aspnetcore: [
        ASPNET_TOPICS.results,
        ASPNET_TOPICS.created,
        ASPNET_TOPICS.linq,
        ASPNET_TOPICS.strings,
        {
          id: 'project-task-repository',
          title: 'TaskRepository (in-memory storage)',
          source: 'project',
          section: 'Project code',
          summary:
            'Stores the tasks. `TaskItem` is an immutable record: `task with { Status = ... }` makes a changed copy, which is stored only when passed to `Update`.',
          signatures: [
            'TaskItem? Find(int id)',
            'IReadOnlyList<TaskItem> Search(string? status, bool overdueOnly, DateOnly today)',
            'TaskItem Add(string title, string status, string? assignee, DateOnly? dueDate)',
            'void Update(TaskItem task)',
          ],
        } satisfies WebReferenceTopic,
      ],
      'spring-boot': [
        SPRING_TOPICS.responseEntity,
        SPRING_TOPICS.created,
        SPRING_TOPICS.requestParam,
        SPRING_TOPICS.streams,
        SPRING_TOPICS.strings,
        {
          id: 'project-task-repository',
          title: 'TaskRepository (in-memory storage)',
          source: 'project',
          section: 'Project code',
          summary:
            'Stores the tasks. `TaskItem` is an immutable record: `withStatus(...)` returns a changed copy, which is stored only when passed to `save`.',
          signatures: [
            'Optional<TaskItem> findById(long id)',
            'List<TaskItem> search(String status, boolean overdueOnly, LocalDate today)',
            'TaskItem add(String title, String status, String assignee, LocalDate dueDate)',
            'void save(TaskItem task)',
          ],
        } satisfies WebReferenceTopic,
        {
          id: 'java-dates',
          title: 'Comparing LocalDate values',
          source: 'language',
          section: 'Java',
          summary:
            '`a.isBefore(b)` is strictly before, `a.isAfter(b)` strictly after; `!a.isAfter(b)` therefore means "on or before". `a.isEqual(b)` tests the same day.',
          signatures: [
            'boolean isBefore(ChronoLocalDate other)',
            'boolean isAfter(ChronoLocalDate other)',
          ],
          docUrl:
            'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/time/LocalDate.html',
        } satisfies WebReferenceTopic,
      ],
      django: [
        DJANGO_TOPICS.apiView,
        DJANGO_TOPICS.response,
        DJANGO_TOPICS.serializerValidation,
        DJANGO_TOPICS.charField,
        DJANGO_TOPICS.querysets,
        {
          id: 'django-model-save',
          title: 'Saving a model instance',
          source: 'framework',
          section: 'Data access',
          summary:
            'Changing an attribute (`task.status = "done"`) only changes the Python object. `task.save()` writes it to the database; `update_fields=["status"]` writes only that column.',
          signatures: ['Model.save(update_fields=None)'],
          docUrl: 'https://docs.djangoproject.com/en/5.2/ref/models/instances/#saving-objects',
        } satisfies WebReferenceTopic,
      ],
    }),
    {
      id: 'project-clock',
      title: 'Today: the fixed business date',
      source: 'project',
      section: 'Project code',
      summary: pick({
        aspnetcore:
          '`AppClock.Today` (Configuration/AppClock.cs) is 2026-03-15 in every run, so "overdue" is deterministic.',
        'spring-boot':
          '`AppClock.TODAY` (config/AppClock.java) is 2026-03-15 in every run, so "overdue" is deterministic.',
        django:
          '`TODAY` (tasks/clock.py) is 2026-03-15 in every run, so "overdue" is deterministic.',
      }),
    },
    ...http,
  ];
  return { modes: ['guided', 'interview'], tasks, references };
}

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'aspnetcore'),
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
