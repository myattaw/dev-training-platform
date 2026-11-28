import type {
  WebChallengeSource,
  WebImplementationGuide,
  WebReferenceTopic,
  WebTask,
  WebTest,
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
 * Employee REST API: one business problem, one HTTP contract, three framework
 * implementations (ASP.NET Core, Spring Boot, Django REST Framework). The tests
 * are framework-neutral: they check behavior over HTTP, never implementation
 * details.
 */
const dir = challengeDir(import.meta.url);

/**
 * Task tests of the service-based implementations (Spring Boot, ASP.NET Core):
 * they call EmployeeService through test-only probe endpoints (<framework>/probes),
 * so validation, storage, normalization and duplicates can each be checked
 * before the POST endpoint exists. Probe emails are unique: the tests share one
 * running application with the HTTP tests.
 */
const SERVICE_TASK_TESTS: readonly WebTest[] = [
  test(
    'task-validate-fields',
    'task',
    'validate(…) reports each invalid field, and nothing for valid fields',
    [
      http.post(
        '/__probe/validate',
        { name: '', email: 'not-an-email', department: 'Legal' },
        {
          status: 200,
          json: [
            json.exists('errors.name'),
            json.exists('errors.email'),
            json.exists('errors.department'),
          ],
        },
      ),
      http.post(
        '/__probe/validate',
        { name: 'Probe User', email: 'probe.user@example.com', department: 'Sales' },
        { status: 200, json: [json.equals('errors', {})] },
      ),
      http.post(
        '/__probe/validate',
        { name: 'x'.repeat(101), email: 'a@@b.com', department: 'engineering' },
        {
          status: 200,
          json: [
            json.exists('errors.name'),
            json.exists('errors.email'),
            json.exists('errors.department'),
          ],
        },
      ),
    ],
  ),
  test('task-store-employee', 'task', 'create(…) stores a valid employee and returns Created', [
    http.post(
      '/__probe/create',
      { name: 'Probe Store', email: 'probe.store@example.com', department: 'Sales' },
      {
        status: 200,
        json: [
          json.equals('result', 'created'),
          json.type('employee.id', 'number'),
          json.equals('employee.email', 'probe.store@example.com'),
        ],
      },
    ),
    http.get('/api/employees', {
      status: 200,
      json: [json.contains('', { email: 'probe.store@example.com' })],
    }),
  ]),
  test(
    'task-normalize-input',
    'task',
    'create(…) trims the fields, lower-cases the email, and treats missing fields as empty',
    [
      http.post(
        '/__probe/create',
        { name: '  Probe Trim ', email: ' Probe.Trim@Example.COM ', department: ' Finance ' },
        {
          status: 200,
          json: [
            json.equals('result', 'created'),
            json.equals('employee.name', 'Probe Trim'),
            json.equals('employee.email', 'probe.trim@example.com'),
            json.equals('employee.department', 'Finance'),
          ],
        },
      ),
      http.post(
        '/__probe/create',
        {},
        {
          status: 200,
          json: [
            json.equals('result', 'invalid'),
            json.exists('errors.name'),
            json.exists('errors.email'),
            json.exists('errors.department'),
          ],
        },
      ),
    ],
  ),
  test(
    'task-reject-duplicates',
    'task',
    'create(…) returns Duplicate for an email already used, ignoring case',
    [
      http.post(
        '/__probe/create',
        { name: 'Probe Dup', email: 'probe.dup@example.com', department: 'Support' },
        { status: 200, json: [json.equals('result', 'created')] },
      ),
      http.post(
        '/__probe/create',
        { name: 'Probe Dup Again', email: 'PROBE.DUP@example.com', department: 'Support' },
        { status: 200, json: [json.equals('result', 'duplicate')] },
      ),
    ],
  ),
];

/** Task tests of the Django implementation: the serializer, through a probe endpoint. */
const DJANGO_TASK_TESTS: readonly WebTest[] = [
  test(
    'task-validate-fields',
    'task',
    'the serializer lower-cases the email and reports a bad email or department',
    [
      http.post(
        '/__probe/validate',
        { name: 'Probe User', email: ' Probe.User@Example.COM ', department: 'Sales' },
        {
          status: 200,
          json: [json.equals('errors', {}), json.equals('data.email', 'probe.user@example.com')],
        },
      ),
      http.post(
        '/__probe/validate',
        { name: 'A', email: 'a@@b.com', department: 'engineering' },
        { status: 200, json: [json.exists('errors.email'), json.exists('errors.department')] },
      ),
    ],
  ),
];

const HTTP_REFERENCES: readonly WebReferenceTopic[] = [
  HTTP_TOPICS.ok,
  HTTP_TOPICS.created,
  HTTP_TOPICS.badRequest,
  HTTP_TOPICS.notFound,
  HTTP_TOPICS.conflict,
];

const margaret = {
  name: 'Margaret Hamilton',
  email: 'margaret@example.com',
  department: 'Engineering',
};

export const source: WebChallengeSource = {
  challenge: {
    id: 'employee-rest-api',
    version: 2,
    title: 'Build an Employee REST API',
    summary:
      'Finish an HR service: read employees, create them with validation, reject duplicates and answer with the right status codes.',
    difficulty: 'easy',
    category: 'rest-apis',
    estimatedMinutes: 30,
    access: 'free',
    competencies: ['rest-apis', 'input-validation', 'http-status-codes', 'backend-development'],
    prerequisiteSkills: [],
    objectives: [
      'Map HTTP routes to controller or view code in a real project.',
      'Return 200, 201, 400, 404 and 409 where each is correct.',
      'Validate and normalize input in one place, and report every invalid field.',
      'Keep business rules (duplicates) in the service layer, not in the HTTP layer.',
    ],
    learning: {
      primary: [
        'Routes and controller methods for reading one employee and creating one.',
        'Choosing the response for each outcome: 200, 201 with Location, 400, 404, 409.',
        'Normalizing and validating input, reporting every invalid field at once.',
        'A duplicate check against the repository, as a business rule (409, not 400).',
      ],
      supporting: [
        'Null-safe trimming and lower-casing of strings.',
        'Collecting errors per field in a map or dictionary.',
        'The framework type that builds a response with a status and headers.',
      ],
      provided: [
        'Project setup, dependencies and application startup.',
        'The in-memory employee repository with three seeded employees.',
        'The request and employee models, and the result type of the create operation.',
        'The email rule (EmailValidator / is_valid_email): the assignment is not about regular expressions.',
        'Answering 400 for a body that is not valid JSON (the framework does it).',
        'Listing all employees (GET /api/employees).',
      ],
      extensions: [
        'Updating and deleting employees (PUT, DELETE) are not part of this assignment.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'The HR team is replacing a spreadsheet with an internal service. A colleague started the project: listing employees works, and an in-memory store with three employees is ready. Your job is to finish the API so the HR front end can show one employee and create new ones.',
      },
      {
        kind: 'paragraph',
        text: 'You only write code inside the highlighted editable regions of the files marked as assignment files; everything else is provided and read-only. The Tasks tab lists each step, opens the right place in the code, and has hints. The Reference tab explains the framework APIs you need.',
      },
      { kind: 'heading', text: 'Requirements' },
      {
        kind: 'list',
        items: [
          '`GET /api/employees/{id}` returns 200 with the employee, or 404 when there is none (also for ids such as 0 that never existed).',
          '`POST /api/employees` with a JSON body `{ "name", "email", "department" }` creates an employee and returns 201 Created, a `Location` header ending in `/api/employees/{id}`, and the new employee as JSON (`id`, `name`, `email`, `department`).',
          'Invalid input returns 400 with a JSON body `{ "errors": { "<field>": ["message", ...] } }` listing every invalid field (and only those).',
          'Emails are unique, ignoring case: creating an employee whose email is already used returns 409 Conflict and stores nothing. The 409 body may be empty or `{ "errors": { "email": [...] } }`.',
          'Invalid or duplicate requests never change the stored data.',
        ],
      },
      { kind: 'heading', text: 'Validation contract' },
      {
        kind: 'list',
        items: [
          'Normalize first: trim surrounding whitespace from all three fields; lower-case the email. A missing field (`null` or absent) counts as an empty string. Validate and check duplicates on the normalized values, and store the normalized values.',
          '`name`: required (not empty after trimming), at most 100 characters after trimming.',
          '`email`: valid per the provided email rule: exactly one `@`, at least one character before and after it, no whitespace. Use the provided helper; you do not write this rule yourself.',
          '`department`: exactly one of `Engineering`, `Finance`, `Sales`, `Support` after trimming. Case matters: `engineering` is invalid.',
          'Report all invalid fields together in one 400 response. Each field maps to a list with at least one message; the wording is up to you.',
          'A body that is not valid JSON gets 400 from the framework already; you do not handle it.',
          'Duplicates: compare the normalized email with existing emails ignoring case. A duplicate is checked only for otherwise valid input (invalid input is 400 even if the email is also taken).',
        ],
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance. Visible tests show their requests and expectations; hidden tests check the edge cases of the contract above and report only their category. JSON is compared by value: property order does not matter. Any implementation that follows the contract passes, however you structure it inside the editable regions.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/employees',
        summary: 'All employees, ordered by id (already implemented).',
        responses: ['200 OK with an array of employees'],
      },
      {
        method: 'GET',
        path: '/api/employees/2',
        summary: 'One employee.',
        responses: ['200 OK with the employee', '404 Not Found'],
      },
      {
        method: 'POST',
        path: '/api/employees',
        summary: 'Create an employee.',
        exampleBody: JSON.stringify(margaret, null, 2),
        responses: [
          '201 Created with Location and the employee',
          '400 Bad Request with { "errors": { ... } }',
          '409 Conflict for a duplicate email',
        ],
      },
    ],
    hints: [
      'Start with `GET /api/employees/{id}`: the store already has a find-by-id method.',
      'Collect validation errors in a dictionary/map keyed by field name, then return them all at once.',
      'Normalize (trim, lower-case the email) before you validate and before you check for duplicates.',
      'A duplicate is a business rule, not a validation error: it is 409, not 400.',
    ],
    visibleTests: [
      test(
        'lists-employees',
        'reading',
        'Listing employees returns HTTP 200 with the stored employees',
        [
          http.get('/api/employees', {
            status: 200,
            json: [
              json.type('', 'array'),
              json.contains('', {
                id: 1,
                name: 'Ada Lovelace',
                email: 'ada@example.com',
                department: 'Engineering',
              }),
              json.contains('', { id: 3, name: 'Linus Torvalds' }),
            ],
          }),
        ],
      ),
      test(
        'gets-one-employee',
        'reading',
        'Reading employee 2 returns HTTP 200 with that employee',
        [
          http.get('/api/employees/2', {
            status: 200,
            json: [
              json.equals('id', 2),
              json.equals('name', 'Grace Hopper'),
              json.equals('department', 'Engineering'),
            ],
          }),
        ],
      ),
      test('unknown-employee', 'not-found', 'Reading an unknown employee returns HTTP 404', [
        http.get('/api/employees/999999', { status: 404 }),
      ]),
      test(
        'creates-employee',
        'creating',
        'Creating a valid employee returns HTTP 201 with a Location header, and it can be read back',
        [
          http.post('/api/employees', margaret, {
            status: 201,
            json: [
              json.type('id', 'number'),
              json.equals('name', 'Margaret Hamilton'),
              json.equals('email', 'margaret@example.com'),
            ],
            headers: [{ name: 'Location', matches: '/api/employees/\\d+$' }],
            capture: { id: 'id' },
          }),
          http.get('/api/employees/{{id}}', {
            status: 200,
            json: [json.equals('email', 'margaret@example.com')],
          }),
          http.get('/api/employees', {
            status: 200,
            json: [json.contains('', { email: 'margaret@example.com' })],
          }),
        ],
      ),
      test(
        'rejects-invalid-input',
        'validation',
        'Invalid input returns HTTP 400 listing each invalid field, and only those',
        [
          http.post(
            '/api/employees',
            { name: '', email: 'not-an-email', department: 'Engineering' },
            {
              status: 400,
              json: [
                json.exists('errors.name'),
                json.exists('errors.email'),
                json.absent('errors.department'),
              ],
            },
          ),
        ],
      ),
    ],
  },
  hiddenTests: [
    test('normalizes-input', 'normalization', 'trims fields and lower-cases the email', [
      http.post(
        '/api/employees',
        {
          name: '  Katherine Johnson ',
          email: ' Katherine.Johnson@Example.COM ',
          department: ' Finance ',
        },
        {
          status: 201,
          json: [
            json.equals('name', 'Katherine Johnson'),
            json.equals('email', 'katherine.johnson@example.com'),
            json.equals('department', 'Finance'),
          ],
          capture: { id: 'id' },
        },
      ),
      http.get('/api/employees/{{id}}', {
        status: 200,
        json: [json.equals('email', 'katherine.johnson@example.com')],
      }),
    ]),
    test('duplicate-of-seeded', 'duplicates', 'rejects an email that differs only in case', [
      http.post(
        '/api/employees',
        { name: 'Ada Clone', email: ' ADA@example.com', department: 'Sales' },
        { status: 409 },
      ),
      http.get('/api/employees', {
        status: 200,
        json: [json.notContains('', { name: 'Ada Clone' })],
      }),
    ]),
    test(
      'duplicate-of-created',
      'duplicates',
      'rejects a second employee with a new but repeated email',
      [
        http.post(
          '/api/employees',
          { name: 'Dorothy Vaughan', email: 'dorothy@example.com', department: 'Support' },
          { status: 201 },
        ),
        http.post(
          '/api/employees',
          { name: 'D. Vaughan', email: ' Dorothy@EXAMPLE.com ', department: 'Support' },
          { status: 409 },
        ),
      ],
    ),
    test('email-rules', 'validation', 'applies every email rule', [
      http.post(
        '/api/employees',
        { name: 'A', email: 'a@@b.com', department: 'Sales' },
        { status: 400, json: [json.exists('errors.email')] },
      ),
      http.post(
        '/api/employees',
        { name: 'A', email: 'a b@c.io', department: 'Sales' },
        { status: 400, json: [json.exists('errors.email')] },
      ),
      http.post(
        '/api/employees',
        { name: 'A', email: '@c.io', department: 'Sales' },
        { status: 400, json: [json.exists('errors.email')] },
      ),
      http.post(
        '/api/employees',
        { name: 'A', email: 'a@', department: 'Sales' },
        { status: 400, json: [json.exists('errors.email')] },
      ),
    ]),
    test('required-fields', 'validation', 'reports every missing field', [
      http.post(
        '/api/employees',
        {},
        {
          status: 400,
          json: [
            json.exists('errors.name'),
            json.exists('errors.email'),
            json.exists('errors.department'),
          ],
        },
      ),
      http.post(
        '/api/employees',
        { name: '   ', email: 'blank@example.com', department: 'Sales' },
        { status: 400, json: [json.exists('errors.name')] },
      ),
    ]),
    test('department-rules', 'validation', 'accepts only the listed departments, exactly', [
      http.post(
        '/api/employees',
        { name: 'A', email: 'legal@example.com', department: 'Legal' },
        { status: 400, json: [json.exists('errors.department')] },
      ),
      http.post(
        '/api/employees',
        { name: 'A', email: 'lower@example.com', department: 'engineering' },
        { status: 400, json: [json.exists('errors.department')] },
      ),
    ]),
    test('name-length', 'validation', 'allows names up to 100 characters', [
      http.post(
        '/api/employees',
        { name: 'x'.repeat(101), email: 'long@example.com', department: 'Sales' },
        { status: 400, json: [json.exists('errors.name')] },
      ),
      http.post(
        '/api/employees',
        { name: 'y'.repeat(100), email: 'long@example.com', department: 'Sales' },
        { status: 201 },
      ),
    ]),
    test('invalid-json', 'validation', 'rejects a body that is not JSON', [
      http.post('/api/employees', '{"name": "Broken"', { status: 400 }),
    ]),
    test('no-side-effects', 'validation', 'does not store anything for invalid input', [
      http.post(
        '/api/employees',
        { name: 'Ghost', email: 'ghost@example.com', department: 'Legal' },
        { status: 400 },
      ),
      http.get('/api/employees', {
        status: 200,
        json: [json.notContains('', { email: 'ghost@example.com' })],
      }),
    ]),
    test('more-not-found', 'not-found', 'answers 404 for ids that never existed', [
      http.get('/api/employees/0', { status: 404 }),
      http.get('/api/employees/4000000', { status: 404 }),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'aspnetcore',
      status: 'available',
      runtime: '.NET 10 · ASP.NET Core 10 (controllers)',
      database: 'in-memory',
      editable: ['Controllers/EmployeesController.cs', 'Services/EmployeeService.cs'],
      configuration: ['EmployeeApi.csproj', 'Program.cs'],
      entryFile: 'Controllers/EmployeesController.cs',
      taskTests: SERVICE_TASK_TESTS,
      guide: guide('csharp', {
        controller: 'Controllers/EmployeesController.cs',
        service: 'Services/EmployeeService.cs',
        references: [
          ASPNET_TOPICS.routing,
          ASPNET_TOPICS.binding,
          ASPNET_TOPICS.results,
          ASPNET_TOPICS.created,
          ASPNET_TOPICS.anonymousBodies,
          ASPNET_TOPICS.switchExpression,
          ASPNET_TOPICS.strings,
          ASPNET_TOPICS.dictionary,
          {
            id: 'project-employee-repository',
            title: 'IEmployeeRepository (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'The in-memory store, injected into EmployeeService as `repository`. `FindByEmail` already ignores case. Ids start at 1 and are never reused.',
            signatures: [
              'IReadOnlyList<Employee> All()',
              'Employee? Find(int id)',
              'Employee? FindByEmail(string email)',
              'Employee Add(string name, string email, string department)',
            ],
          },
          {
            id: 'project-email-validator',
            title: 'EmailValidator.IsValid (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'The email rule of this API: exactly one `@`, text on both sides, no whitespace. Call it on the trimmed, lower-cased email.',
            signatures: ['static bool EmailValidator.IsValid(string? email)'],
          },
          {
            id: 'project-create-result',
            title: 'CreateResult (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'What `EmployeeService.Create` returns: `Created(Employee)`, `Invalid(errors)` or `Duplicate`. The controller turns each into a response.',
            signatures: [
              'record CreateResult.Created(Employee Employee)',
              'record CreateResult.Invalid(IDictionary<string, string[]> Errors)',
              'record CreateResult.Duplicate',
            ],
          },
          ...HTTP_REFERENCES,
        ],
      }),
    }),
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 (Spring MVC)',
      database: 'in-memory',
      editable: [
        'src/main/java/com/pracstack/employees/web/EmployeeController.java',
        'src/main/java/com/pracstack/employees/service/EmployeeService.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/employees/EmployeeApplication.java',
      ],
      entryFile: 'src/main/java/com/pracstack/employees/web/EmployeeController.java',
      spring: { mainClass: 'com.pracstack.employees.EmployeeApplication', librarySet: 'core' },
      taskTests: SERVICE_TASK_TESTS,
      guide: guide('java', {
        controller: 'src/main/java/com/pracstack/employees/web/EmployeeController.java',
        service: 'src/main/java/com/pracstack/employees/service/EmployeeService.java',
        references: [
          SPRING_TOPICS.restController,
          SPRING_TOPICS.mappings,
          SPRING_TOPICS.pathVariable,
          SPRING_TOPICS.requestBody,
          SPRING_TOPICS.responseEntity,
          SPRING_TOPICS.responseEntityOf,
          SPRING_TOPICS.created,
          SPRING_TOPICS.httpStatus,
          SPRING_TOPICS.errorBody,
          SPRING_TOPICS.switchPatterns,
          SPRING_TOPICS.optional,
          SPRING_TOPICS.strings,
          SPRING_TOPICS.maps,
          {
            id: 'project-employee-repository',
            title: 'EmployeeRepository (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'The in-memory store, injected into EmployeeService as `repository`. `findByEmail` already ignores case. Ids start at 1 and are never reused.',
            signatures: [
              'List<Employee> findAll()',
              'Optional<Employee> findById(long id)',
              'Optional<Employee> findByEmail(String email)',
              'Employee add(String name, String email, String department)',
            ],
          },
          {
            id: 'project-email-validator',
            title: 'EmailValidator.isValid (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'The email rule of this API: exactly one `@`, text on both sides, no whitespace. Call it on the trimmed, lower-cased email.',
            signatures: ['static boolean EmailValidator.isValid(String email)'],
          },
          {
            id: 'project-create-result',
            title: 'CreateResult (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'What `EmployeeService.create` returns: `Created(employee)`, `Invalid(errors)` or `Duplicate()`. It is a sealed interface, so a `switch` can cover all three.',
            signatures: [
              'record CreateResult.Created(Employee employee)',
              'record CreateResult.Invalid(Map<String, List<String>> errors)',
              'record CreateResult.Duplicate()',
            ],
          },
          ...HTTP_REFERENCES,
        ],
      }),
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'sqlite',
      editable: ['employees/views.py', 'employees/serializers.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'employees/__init__.py',
        'employees/apps.py',
        'employees/urls.py',
        'employees/migrations/__init__.py',
        'employees/migrations/0001_initial.py',
        'fixtures/seed.json',
      ],
      entryFile: 'employees/views.py',
      taskTests: DJANGO_TASK_TESTS,
      guide: {
        modes: ['guided', 'interview'],
        tasks: [
          {
            id: 'read-one',
            title: 'Read one employee',
            description:
              'Implement `EmployeeDetailView.get`: answer `GET /api/employees/<id>` with the employee, or 404 when there is none.',
            file: 'employees/views.py',
            region: 'get-by-id',
            acceptance: [
              '`GET /api/employees/2` returns 200 with Grace Hopper.',
              '`GET /api/employees/999999` and `/api/employees/0` return 404.',
            ],
            concepts: ['APIView methods', 'Querying by primary key', '404 Not Found'],
            hints: [
              'Look the employee up by its primary key; when there is none, answer 404 instead of letting an exception escape.',
              '`Employee.objects.filter(pk=pk).first()` returns the employee or `None`. Serialize one object with `EmployeeSerializer(employee).data`.',
              'If the lookup gave `None`, return `Response(status=status.HTTP_404_NOT_FOUND)`; otherwise return a `Response` with the serialized data (200 is the default).',
            ],
            references: ['drf-api-view', 'django-querysets', 'drf-response', 'http-404'],
            verifiedBy: ['gets-one-employee', 'unknown-employee', 'hidden:not-found'],
          },
          {
            id: 'validate-fields',
            title: 'Validate the email and department',
            description:
              'Add `validate_email` and `validate_department` to `EmployeeSerializer`. DRF already trims every field, requires it, rejects blank values and limits the name to 100 characters.',
            file: 'employees/serializers.py',
            region: 'field-validation',
            acceptance: [
              'The email is stored in lower case; an email that breaks the email rule is reported under `email`.',
              'A department that is not exactly one of DEPARTMENTS (case-sensitive) is reported under `department`.',
            ],
            concepts: ['Field-level validation', 'Normalizing input', 'Provided helpers'],
            hints: [
              'Each `validate_<field>` method receives the already-trimmed value. Return the value you want stored, or raise a validation error.',
              'Use the provided `is_valid_email(value)` for the email rule and the `DEPARTMENTS` list for departments. Raise `serializers.ValidationError("message")` to report a problem.',
              '`validate_email`: lower-case the value, then `if not is_valid_email(value): raise serializers.ValidationError(...)`, and return the lower-cased value. `validate_department`: `if value not in DEPARTMENTS: raise ...`.',
            ],
            references: [
              'drf-field-validation',
              'drf-char-field',
              'project-is-valid-email',
              'python-strings',
            ],
            verifiedBy: ['task-validate-fields', 'hidden:validation', 'hidden:normalization'],
          },
          {
            id: 'answer-post',
            title: 'Answer POST /api/employees',
            description:
              'Implement `EmployeeListView.post`: validate the body with `EmployeeSerializer`, reject duplicate emails, store the employee and answer 201.',
            file: 'employees/views.py',
            region: 'create',
            acceptance: [
              'Valid input: 201, a `Location` header `/api/employees/<id>`, and the new employee as JSON.',
              'Invalid input: 400 with `{"errors": {...}}` (the serializer errors) and nothing stored.',
              'An email already used, ignoring case: 409 and nothing stored.',
            ],
            concepts: [
              'Serializer validation',
              'Case-insensitive lookups',
              '201 Created and Location',
              '409 Conflict',
            ],
            hints: [
              'Validate first; only valid input reaches the duplicate check, and only a new email reaches `save()`.',
              '`serializer.is_valid()` and `serializer.errors`; `serializer.validated_data["email"]` is the normalized email; `Employee.objects.filter(email__iexact=...).exists()` finds a duplicate ignoring case; `serializer.save()` stores and returns the employee.',
              'In order: build the serializer from `request.data` → if not valid, `Response({"errors": serializer.errors}, status=400)` → if the email exists, 409 → `employee = serializer.save()` → `Response(EmployeeSerializer(employee).data, status=201, headers={"Location": ...})`.',
            ],
            references: [
              'drf-serializer-validation',
              'django-querysets',
              'drf-response',
              'http-201',
              'http-400',
              'http-409',
            ],
            verifiedBy: [
              'creates-employee',
              'rejects-invalid-input',
              'hidden:duplicates',
              'hidden:validation',
            ],
            // The POST tests go through the serializer.
            requires: ['validate-fields'],
          },
        ],
        references: [
          DJANGO_TOPICS.apiView,
          DJANGO_TOPICS.response,
          DJANGO_TOPICS.serializerValidation,
          DJANGO_TOPICS.fieldValidation,
          DJANGO_TOPICS.charField,
          DJANGO_TOPICS.querysets,
          DJANGO_TOPICS.pythonStrings,
          {
            id: 'project-is-valid-email',
            title: 'is_valid_email (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'The email rule of this API, in `employees/validation.py`: exactly one `@`, text on both sides, no whitespace. Call it on the trimmed, lower-cased email.',
            signatures: ['def is_valid_email(value) -> bool'],
          },
          {
            id: 'project-employee-model',
            title: 'Employee model and DEPARTMENTS (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`Employee` has `name`, `email` and `department`; `DEPARTMENTS` lists the accepted departments. The serializer declares `email` itself so that duplicates can be answered with 409 by the view.',
            signatures: ['DEPARTMENTS = ["Engineering", "Finance", "Sales", "Support"]'],
          },
          ...HTTP_REFERENCES,
        ],
      },
    }),
  ],
};

/**
 * Tasks of the controller/service frameworks (Spring Boot and ASP.NET Core),
 * which share the same structure with different names.
 */
function guide(
  language: 'java' | 'csharp',
  files: {
    readonly controller: string;
    readonly service: string;
    readonly references: readonly WebReferenceTopic[];
  },
): WebImplementationGuide {
  const java = language === 'java';
  return {
    modes: ['guided', 'interview'],
    references: files.references,
    tasks: [
      {
        id: 'read-one',
        title: 'Read one employee',
        description: java
          ? 'Add a controller method for `GET /api/employees/{id}`: 200 with the employee, or 404 when there is none.'
          : 'Add an action for `GET /api/employees/{id}`: 200 with the employee, or 404 when there is none.',
        file: files.controller,
        region: 'get-by-id',
        acceptance: [
          '`GET /api/employees/2` returns 200 with Grace Hopper.',
          '`GET /api/employees/999999` and `/api/employees/0` return 404.',
        ],
        concepts: java
          ? ['@GetMapping with a path variable', 'Optional', 'ResponseEntity']
          : ['[HttpGet] with a route parameter', 'ActionResult<T>', 'NotFound()'],
        hints: java
          ? [
              'The method needs a route with a variable for the id, and two outcomes: found (200) or not (404).',
              '`@GetMapping("/{id}")` with a `@PathVariable long id` parameter. `employees.findById(id)` returns an `Optional<Employee>`; `ResponseEntity.of(optional)` turns it into 200 or 404.',
              '`public ResponseEntity<Employee> getById(@PathVariable long id) { return ResponseEntity.of(...); }`',
            ]
          : [
              'The action needs a route with a parameter for the id, and two outcomes: found (200) or not (404).',
              '`[HttpGet("{id:int}")]` on a method taking `int id`. `employees.Find(id)` returns the employee or `null`; return `NotFound()` for `null`.',
              '`public ActionResult<Employee> GetById(int id) => employees.Find(id) is { } e ? e : NotFound();`',
            ],
        references: java
          ? [
              'spring-method-mappings',
              'spring-path-variable',
              'spring-response-entity-of',
              'java-optional',
              'http-404',
            ]
          : ['aspnet-attribute-routing', 'aspnet-action-results', 'http-404'],
        verifiedBy: ['gets-one-employee', 'unknown-employee', 'hidden:not-found'],
      },
      {
        id: 'validate-fields',
        title: 'Validate the fields',
        description: java
          ? 'Implement `validate(name, email, department)`: return a map with one entry per invalid field. The values are already trimmed (and the email lower-cased) when it is called.'
          : 'Implement `Validate(name, email, department)`: return a dictionary with one entry per invalid field. The values are already trimmed (and the email lower-cased) when it is called.',
        file: files.service,
        region: 'validate',
        acceptance: [
          'An empty name or one longer than 100 characters is reported under `name`.',
          'An email that breaks the provided email rule is reported under `email`.',
          'A department that is not exactly one of the four is reported under `department`.',
          'Every invalid field is reported, not only the first one.',
        ],
        concepts: ['Input validation', 'Collecting errors per field', 'Provided helpers'],
        hints: [
          'Check each field on its own and record a message for every field that fails; do not stop at the first problem.',
          java
            ? 'Use `NAME_MAX_LENGTH`, the provided `EmailValidator.isValid(email)` and `DEPARTMENTS.contains(department)`. Add an entry with `errors.put("email", List.of("..."))`.'
            : 'Use `NameMaxLength`, the provided `EmailValidator.IsValid(email)` and `Departments.Contains(department)`. Add an entry with `errors["email"] = ["..."];`.',
          java
            ? '`if (!EmailValidator.isValid(email)) errors.put("email", List.of("Email must look like name@example.com."));` and the same shape for `name` and `department`, then `return errors;`.'
            : '`if (!EmailValidator.IsValid(email)) errors["email"] = ["Email must look like name@example.com."];` and the same shape for `name` and `department`, then `return errors;`.',
        ],
        references: java
          ? ['project-email-validator', 'java-collecting-errors', 'java-strings', 'http-400']
          : ['project-email-validator', 'csharp-collecting-errors', 'csharp-strings', 'http-400'],
        verifiedBy: ['task-validate-fields', 'hidden:validation'],
      },
      {
        id: 'normalize-input',
        title: 'Normalize the input',
        description: java
          ? 'In `create`, trim all three fields (a missing field is `null`: treat it as empty) and lower-case the email, then call `validate`.'
          : 'In `Create`, trim all three fields (a missing field is `null`: treat it as empty) and lower-case the email, then call `Validate`.',
        file: files.service,
        region: 'create',
        acceptance: [
          '`"  Katherine Johnson "` is stored as `Katherine Johnson`; `" Katherine.Johnson@Example.COM "` as `katherine.johnson@example.com`.',
          'A request with missing fields reports all three as invalid (no exception).',
          'Invalid input returns `Invalid` with the errors and stores nothing.',
        ],
        concepts: ['Null handling', 'Normalization before validation'],
        hints: [
          'Turn each raw value into its normalized form first, so that validation, the duplicate check and storage all use the same values.',
          java
            ? 'Check for `null` before calling `trim()`; `toLowerCase(Locale.ROOT)` lower-cases the email. `new CreateResult.Invalid(errors)` reports invalid input.'
            : '`request.Name?.Trim() ?? ""` handles `null`; `ToLowerInvariant()` lower-cases the email. `new CreateResult.Invalid(errors)` reports invalid input.',
          java
            ? '`String name = request.name() == null ? "" : request.name().trim();` (and the same for the others), then `var errors = validate(name, email, department); if (!errors.isEmpty()) return new CreateResult.Invalid(errors);`'
            : '`var name = request.Name?.Trim() ?? "";` (and the same for the others), then `var errors = Validate(name, email, department); if (errors.Count > 0) return new CreateResult.Invalid(errors);`',
        ],
        references: java
          ? ['java-strings', 'project-create-result']
          : ['csharp-strings', 'project-create-result'],
        verifiedBy: ['task-normalize-input', 'hidden:normalization'],
        // Its test stores employees and expects the missing-field errors from validate().
        requires: ['validate-fields', 'store-employee'],
      },
      {
        id: 'reject-duplicates',
        title: 'Reject duplicate emails',
        description:
          'After validation passes, ask the repository whether another employee already has this email (case is ignored) and return `Duplicate` if so.',
        file: files.service,
        region: 'create',
        acceptance: [
          '`ADA@example.com` is rejected (Ada already has `ada@example.com`): `Duplicate`, nothing stored.',
          'A second employee with the email of one created earlier is rejected the same way.',
        ],
        concepts: ['Business rules in the service layer', 'Repository lookups'],
        hints: [
          'This is a business rule that needs the stored data, so it lives in the service and runs only for valid input.',
          java
            ? '`repository.findByEmail(email)` returns an `Optional<Employee>` (it ignores case); `isPresent()` tells you whether one exists. Return `new CreateResult.Duplicate()`.'
            : '`repository.FindByEmail(email)` returns the employee or `null` (it ignores case). Return `new CreateResult.Duplicate()`.',
          java
            ? '`if (repository.findByEmail(email).isPresent()) return new CreateResult.Duplicate();`'
            : '`if (repository.FindByEmail(email) is not null) return new CreateResult.Duplicate();`',
        ],
        references: ['project-employee-repository', 'project-create-result', 'http-409'],
        verifiedBy: ['task-reject-duplicates', 'hidden:duplicates'],
        requires: ['store-employee'],
      },
      {
        id: 'store-employee',
        title: 'Store the employee',
        description:
          'Store the normalized employee in the repository and return `Created` with it.',
        file: files.service,
        region: 'create',
        acceptance: [
          'A valid new employee is stored once, with the normalized values, and gets the next id.',
        ],
        concepts: ['Repository writes'],
        hints: [
          'Only valid, non-duplicate input reaches this point; the repository assigns the id.',
          java
            ? '`repository.add(name, email, department)` stores and returns the new `Employee`.'
            : '`repository.Add(name, email, department)` stores and returns the new `Employee`.',
          java
            ? '`return new CreateResult.Created(repository.add(name, email, department));`'
            : '`return new CreateResult.Created(repository.Add(name, email, department));`',
        ],
        references: ['project-employee-repository', 'project-create-result'],
        verifiedBy: ['task-store-employee'],
        requires: ['validate-fields'],
      },
      {
        id: 'answer-post',
        title: 'Answer POST /api/employees',
        description: java
          ? 'Add a controller method for `POST /api/employees` that reads the JSON body, calls `employees.create(request)` and turns each result into a response.'
          : 'Add an action for `POST /api/employees` that takes the request body, calls `employees.Create(request)` and turns each result into a response.',
        file: files.controller,
        region: 'create',
        acceptance: [
          '`Created`: 201, a `Location` header ending in `/api/employees/{id}`, and the employee as JSON.',
          '`Invalid`: 400 with `{ "errors": { ... } }`.',
          '`Duplicate`: 409.',
        ],
        concepts: java
          ? [
              '@PostMapping and @RequestBody',
              'ResponseEntity.created',
              'switch on a sealed interface',
            ]
          : ['[HttpPost] and model binding', 'CreatedAtAction', 'switch expressions'],
        hints: java
          ? [
              'The method has three outcomes to map, one per kind of result; each needs its own status code (and, for 201, a header).',
              '`@PostMapping` with a `@RequestBody CreateEmployeeRequest request` parameter. `ResponseEntity.created(URI.create(...)).body(employee)` gives 201 with Location; `ResponseEntity.badRequest().body(...)` and `ResponseEntity.status(HttpStatus.CONFLICT)` the others. Return `ResponseEntity<?>` because the bodies differ.',
              '`return switch (employees.create(request)) { case CreateResult.Created created -> ResponseEntity.created(...).body(created.employee()); case CreateResult.Invalid invalid -> ...; case CreateResult.Duplicate duplicate -> ...; };`',
            ]
          : [
              'The action has three outcomes to map, one per kind of result; each needs its own status code (and, for 201, a header).',
              '`[HttpPost]` on a method taking `CreateEmployeeRequest request` (read from the body). `CreatedAtAction(nameof(GetById), new { id = ... }, employee)` gives 201 with Location; `BadRequest(new { errors = ... })` and `Conflict(...)` the others.',
              '`return employees.Create(request) switch { CreateResult.Created created => CreatedAtAction(...), CreateResult.Invalid invalid => BadRequest(new { errors = invalid.Errors }), CreateResult.Duplicate => Conflict(), _ => throw new InvalidOperationException() };`',
            ],
        references: java
          ? [
              'spring-method-mappings',
              'spring-request-body',
              'spring-created',
              'spring-response-entity',
              'spring-http-status',
              'spring-json-error-body',
              'java-switch-patterns',
              'http-201',
            ]
          : [
              'aspnet-attribute-routing',
              'aspnet-model-binding',
              'aspnet-created-at-action',
              'aspnet-action-results',
              'aspnet-anonymous-bodies',
              'csharp-switch-expression',
              'http-201',
            ],
        verifiedBy: ['creates-employee', 'rejects-invalid-input', 'hidden:duplicates'],
        // The POST tests go through the service.
        requires: ['validate-fields', 'normalize-input', 'reject-duplicates', 'store-employee'],
      },
    ] satisfies WebTask[],
  };
}

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'aspnetcore'),
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
