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
 * Validate User Registration: one sign-up endpoint with real-world rules
 * (normalization, password policy, cross-field checks, unique emails), the
 * same HTTP contract in ASP.NET Core, Spring Boot and Django REST Framework.
 * All data is synthetic; there is no real authentication provider.
 */
const dir = challengeDir(import.meta.url);

const HTTP_REFERENCES: readonly WebReferenceTopic[] = [
  HTTP_TOPICS.created,
  HTTP_TOPICS.badRequest,
  HTTP_TOPICS.notFound,
  HTTP_TOPICS.conflict,
];

const VALID_PASSWORD = 'Valid-Password-42';

/** A valid registration body for `email`, with optional overrides. */
const registration = (
  email: string,
  overrides: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> => ({
  email,
  displayName: 'Test User',
  password: VALID_PASSWORD,
  confirmPassword: VALID_PASSWORD,
  acceptTerms: true,
  ...overrides,
});

const grace = {
  email: 'grace@example.com',
  displayName: 'Grace Hopper',
  password: 'Compiler-Pioneer-1952',
  confirmPassword: 'Compiler-Pioneer-1952',
  acceptTerms: true,
};

const ALL_FIELDS = ['email', 'displayName', 'password', 'confirmPassword', 'acceptTerms'];

/** A password that follows every rule (for task tests). */
const PROBE_PASSWORD = 'Correct Horse 9 Battery';

/**
 * Task test of the password policy, through a test-only probe endpoint
 * (<framework>/probes) that calls the password rules directly.
 */
const PASSWORD_TASK_TEST: WebTest = test(
  'task-password-rules',
  'task',
  'The password rules report each broken rule, and nothing for a good password',
  [
    http.post(
      '/__probe/password-errors',
      { password: 'short', localPart: 'pat' },
      { status: 200, json: [json.equals('errors.length', 3)] },
    ),
    http.post(
      '/__probe/password-errors',
      { password: PROBE_PASSWORD, localPart: 'pat' },
      { status: 200, json: [json.equals('errors.length', 0)] },
    ),
    http.post(
      '/__probe/password-errors',
      { password: 'PatrickRules2026', localPart: 'patrick' },
      { status: 200, json: [json.equals('errors.length', 1)] },
    ),
  ],
);

/**
 * Task tests of the service-based implementations (Spring Boot, ASP.NET Core):
 * they call RegistrationService through probe endpoints, so validation and
 * storage can each be checked before the POST endpoint exists. Probe emails are
 * unique: the tests share one running application with the HTTP tests.
 */
const SERVICE_TASK_TESTS: readonly WebTest[] = [
  PASSWORD_TASK_TEST,
  test('task-validate-fields', 'task', 'register(…) reports every invalid field together', [
    http.post(
      '/__probe/register',
      {},
      {
        status: 200,
        json: [
          json.equals('result', 'invalid'),
          json.exists('errors.email'),
          json.exists('errors.displayName'),
          json.exists('errors.confirmPassword'),
          json.exists('errors.acceptTerms'),
        ],
      },
    ),
    http.post(
      '/__probe/register',
      {
        email: 'not-an-email',
        displayName: 'P',
        password: PROBE_PASSWORD,
        confirmPassword: 'Different Horse 9 Battery',
        acceptTerms: false,
      },
      {
        status: 200,
        json: [
          json.equals('result', 'invalid'),
          json.exists('errors.email'),
          json.exists('errors.displayName'),
          json.exists('errors.confirmPassword'),
          json.exists('errors.acceptTerms'),
        ],
      },
    ),
  ]),
  test(
    'task-reject-duplicates-store',
    'task',
    'register(…) stores a new account with a hashed password, and returns Duplicate for a taken email',
    [
      http.post(
        '/__probe/register',
        {
          email: 'probe.store@example.com',
          displayName: 'Probe Store',
          password: PROBE_PASSWORD,
          confirmPassword: PROBE_PASSWORD,
          acceptTerms: true,
        },
        {
          status: 200,
          json: [
            json.equals('result', 'created'),
            json.type('account.id', 'number'),
            json.equals('account.email', 'probe.store@example.com'),
            json.equals('account.passwordHashed', true),
          ],
        },
      ),
      http.post(
        '/__probe/register',
        {
          email: 'PROBE.STORE@example.com',
          displayName: 'Probe Store Again',
          password: PROBE_PASSWORD,
          confirmPassword: PROBE_PASSWORD,
          acceptTerms: true,
        },
        { status: 200, json: [json.equals('result', 'duplicate')] },
      ),
    ],
  ),
];

/** Task tests of the Django implementation: the password rules and the serializer, through probes. */
const DJANGO_TASK_TESTS: readonly WebTest[] = [
  PASSWORD_TASK_TEST,
  test(
    'task-validate-fields',
    'task',
    'The serializer normalizes the fields and reports every invalid one',
    [
      http.post(
        '/__probe/validate',
        {},
        {
          status: 200,
          json: [
            json.exists('errors.email'),
            json.exists('errors.displayName'),
            json.exists('errors.confirmPassword'),
            json.exists('errors.acceptTerms'),
          ],
        },
      ),
      http.post(
        '/__probe/validate',
        {
          email: ' Probe.Valid@Example.COM ',
          displayName: ' Probe Valid ',
          password: PROBE_PASSWORD,
          confirmPassword: PROBE_PASSWORD,
          acceptTerms: true,
        },
        {
          status: 200,
          json: [
            json.equals('errors', {}),
            json.equals('data.email', 'probe.valid@example.com'),
            json.equals('data.display_name', 'Probe Valid'),
          ],
        },
      ),
    ],
  ),
];

export const source: WebChallengeSource = {
  challenge: {
    id: 'user-registration',
    version: 2,
    title: 'Validate User Registration',
    summary:
      'Finish a sign-up endpoint: normalize the input, enforce a password policy, report every invalid field, reject taken emails, and never store or return the password.',
    difficulty: 'easy',
    category: 'business-logic',
    estimatedMinutes: 30,
    access: 'free',
    competencies: ['input-validation', 'rest-apis', 'security'],
    prerequisiteSkills: [],
    objectives: [
      'Normalize input (trim, lower-case) before validating it and before checking for duplicates.',
      'Report every invalid field in one 400 response, including rules that compare two fields.',
      'Keep secrets out of storage and responses: store a password hash, return only public fields.',
      'Make a failed request leave no trace in the stored data.',
    ],
    learning: {
      primary: [
        'The password policy, one message per broken rule.',
        'Normalizing input and reporting every invalid field at once, including rules that compare two fields.',
        'A duplicate check (409) after validation, and storing only a password hash.',
        'Answering 201 with Location and only the public fields, 400 or 409.',
      ],
      supporting: [
        'Null-safe trimming and lower-casing.',
        'Collecting errors per field in a map or dictionary.',
        'The framework type that builds a response with a status and headers.',
      ],
      provided: [
        'Project setup, dependencies, startup and URL configuration.',
        'The account store seeded with ada@example.com, and GET /api/registrations/{id}.',
        'The request, response and account models, and the result type of the register operation.',
        'The email rule (EmailAddress / is_valid_email) and the email local part: the assignment is not about email syntax.',
        'Password hashing (PBKDF2 with a salt): call the provided hasher.',
        'Django: serializer fields declared so that validate() always runs (DRF otherwise skips it when a field fails).',
        'Answering 400 for a body that is not valid JSON (the framework does it).',
      ],
      extensions: ['Email confirmation, login and password reset are not part of this assignment.'],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'A community learning site is opening sign-ups. A colleague created the project: accounts are kept in a store seeded with one account (`ada@example.com`), `GET /api/registrations/{id}` already works, and a password hasher is ready. Your job is to implement `POST /api/registrations`. All data in this challenge is synthetic.',
      },
      {
        kind: 'paragraph',
        text: 'You only write code inside the highlighted editable regions of the assignment files; everything else is provided and read-only. The Tasks tab lists each step, opens the right place in the code, and has hints. The Reference tab explains the APIs you need, including the provided email rule and password hasher.',
      },
      { kind: 'heading', text: 'Requirements' },
      {
        kind: 'list',
        items: [
          '`POST /api/registrations` takes a JSON body `{ "email", "displayName", "password", "confirmPassword", "acceptTerms" }`.',
          'Trim `email` and `displayName`, and lower-case `email`, before validating them and before checking for duplicates. Do not trim or change the password.',
          '`email` is required and must contain exactly one `@` with text before it, no spaces, and a domain (the part after `@`) that contains a `.` but does not start or end with one. This rule is provided (`EmailAddress` / `is_valid_email`): you call it, you do not write it.',
          '`displayName` is required and must be 2 to 40 characters long after trimming.',
          '`password` is required, at least 12 characters long, and contains an upper-case letter (`A`-`Z`), a lower-case letter (`a`-`z`) and a digit (`0`-`9`). When the email is valid, the password must not contain the part of the email before the `@`, ignoring case.',
          '`confirmPassword` is required and must be exactly equal to `password`.',
          '`acceptTerms` must be `true`.',
          'Invalid input returns 400 with a JSON body `{ "errors": { "<field>": ["message", ...] } }` that lists every invalid field at once (`email`, `displayName`, `password`, `confirmPassword`, `acceptTerms`). A body that is not valid JSON also returns 400.',
          'Emails are unique, ignoring case: when the input is valid but the email is already registered, return 409 Conflict.',
          'On success return 201 Created, a `Location` header ending in `/api/registrations/{id}`, and the account as JSON with exactly `id`, `email` and `displayName`.',
          'Store only a hash of the password (use the provided hasher). Never return the password, the confirmation or the hash, and never store anything for a request that fails.',
        ],
      },
      { kind: 'heading', text: 'Validation contract' },
      {
        kind: 'list',
        items: [
          'A missing field (`null` or absent) counts as an empty string (and `acceptTerms` as not accepted), so an empty body `{}` reports all five fields.',
          'Normalize first: trim `email` and `displayName`, lower-case `email`. The password and its confirmation are used exactly as sent (no trimming).',
          '`displayName`: 2 to 40 characters after trimming; only spaces counts as empty.',
          '`password`: one message per broken rule: at least 12 characters, an upper-case letter A-Z, a lower-case letter a-z, a digit 0-9, and (only when the email is valid) it must not contain the email local part (the text before `@`), compared ignoring case.',
          '`confirmPassword`: invalid when empty or not exactly equal to the password.',
          '`acceptTerms`: only the JSON value `true` is accepted.',
          'All checks run on every request: report every invalid field together in one 400 response. Each field maps to a list with at least one message; the wording is up to you.',
          'A body that is not valid JSON gets 400 from the framework already; you do not handle it.',
          'Duplicates are checked only for valid input, comparing the normalized email ignoring case: 409, with an empty body or `{ "errors": { "email": [...] } }`.',
        ],
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance. Visible tests show their requests and expectations; hidden tests check edge cases and report only their category. JSON is compared by value: property order does not matter.',
      },
    ],
    endpoints: [
      {
        method: 'POST',
        path: '/api/registrations',
        summary: 'Register an account.',
        exampleBody: JSON.stringify(grace, null, 2),
        responses: [
          '201 Created with Location and { id, email, displayName }',
          '400 Bad Request with { "errors": { ... } } listing every invalid field',
          '409 Conflict when the email is already registered',
        ],
      },
      {
        method: 'GET',
        path: '/api/registrations/1',
        summary: 'One account (already implemented).',
        responses: ['200 OK with { id, email, displayName }', '404 Not Found'],
      },
    ],
    hints: [
      'Normalize first, then validate, then check for duplicates, then store: in that order.',
      'Collect errors in a dictionary/map keyed by field name and return them all at once; do not stop at the first problem.',
      'Rules that compare fields (password vs. email, confirmation vs. password) must still run when another field is invalid.',
      'Return a response object with only the public fields, never the stored account itself.',
      'Django REST Framework skips `validate()` when a field fails its own validation: keep all checks in one place if you need every error at once.',
    ],
    visibleTests: [
      test(
        'registers-user',
        'registering',
        'Registering a valid account returns HTTP 201 with a Location header and only the public fields, and it can be read back',
        [
          http.post('/api/registrations', grace, {
            status: 201,
            json: [
              json.type('id', 'number'),
              json.equals('email', 'grace@example.com'),
              json.equals('displayName', 'Grace Hopper'),
              json.absent('password'),
            ],
            headers: [{ name: 'Location', matches: '/api/registrations/\\d+$' }],
            capture: { id: 'id' },
          }),
          http.get('/api/registrations/{{id}}', {
            status: 200,
            json: [
              json.equals('email', 'grace@example.com'),
              json.equals('displayName', 'Grace Hopper'),
            ],
          }),
        ],
      ),
      test(
        'rejects-weak-password',
        'validation',
        'A weak password and a confirmation that does not match return HTTP 400 for those two fields only',
        [
          http.post(
            '/api/registrations',
            {
              email: 'alan@example.com',
              displayName: 'Alan Turing',
              password: 'enigma',
              confirmPassword: 'enigma2',
              acceptTerms: true,
            },
            {
              status: 400,
              json: [
                json.exists('errors.password'),
                json.exists('errors.confirmPassword'),
                json.absent('errors.email'),
                json.absent('errors.displayName'),
                json.absent('errors.acceptTerms'),
              ],
            },
          ),
        ],
      ),
      test(
        'rejects-taken-email',
        'duplicates',
        'Registering an email that is already registered returns HTTP 409',
        [http.post('/api/registrations', registration('ada@example.com'), { status: 409 })],
      ),
      test('unknown-registration', 'not-found', 'Reading an unknown account returns HTTP 404', [
        http.get('/api/registrations/999999', { status: 404 }),
      ]),
    ],
  },
  hiddenTests: [
    test('normalizes-input', 'normalization', 'trims the input and lower-cases the email', [
      http.post(
        '/api/registrations',
        registration('  Katherine.Johnson@Example.COM ', {
          displayName: '  Katherine Johnson  ',
          password: 'Orbital-Math-1962',
          confirmPassword: 'Orbital-Math-1962',
        }),
        {
          status: 201,
          json: [
            json.equals('email', 'katherine.johnson@example.com'),
            json.equals('displayName', 'Katherine Johnson'),
          ],
          capture: { id: 'id' },
        },
      ),
      http.get('/api/registrations/{{id}}', {
        status: 200,
        json: [
          json.equals('email', 'katherine.johnson@example.com'),
          json.equals('displayName', 'Katherine Johnson'),
        ],
      }),
    ]),
    test(
      'duplicate-ignoring-case',
      'duplicates',
      'treats emails that differ only in case as taken',
      [
        http.post('/api/registrations', registration('dorothy@example.com'), { status: 201 }),
        http.post('/api/registrations', registration(' DOROTHY@Example.com '), { status: 409 }),
        http.post('/api/registrations', registration('ADA@EXAMPLE.COM'), { status: 409 }),
      ],
    ),
    test('every-invalid-field', 'validation', 'lists every invalid field in one response', [
      http.post(
        '/api/registrations',
        {
          email: 'not-an-email',
          displayName: 'A',
          password: 'short',
          confirmPassword: 'different',
          acceptTerms: false,
        },
        { status: 400, json: ALL_FIELDS.map((f) => json.exists(`errors.${f}`)) },
      ),
    ]),
    test('required-fields', 'validation', 'reports every missing field', [
      http.post(
        '/api/registrations',
        {},
        {
          status: 400,
          json: ALL_FIELDS.map((f) => json.exists(`errors.${f}`)),
        },
      ),
      http.post(
        '/api/registrations',
        registration('blank.name@example.com', { displayName: '   ' }),
        {
          status: 400,
          json: [
            json.exists('errors.displayName'),
            json.absent('errors.email'),
            json.absent('errors.password'),
          ],
        },
      ),
    ]),
    test('email-format', 'validation', 'applies every email rule', [
      ...[
        'plainaddress',
        'two@@example.com',
        'a@b@example.com',
        'john doe@example.com',
        '@example.com',
        'john@',
        'john@localhost',
        'john@.example.com',
        'john@example.',
      ].map((email) =>
        http.post('/api/registrations', registration(email), {
          status: 400,
          json: [json.exists('errors.email'), json.absent('errors.password')],
        }),
      ),
    ]),
    test(
      'display-name-length',
      'validation',
      'allows display names of 2 to 40 characters after trimming',
      [
        http.post(
          '/api/registrations',
          registration('short.name@example.com', { displayName: ' J ' }),
          {
            status: 400,
            json: [json.exists('errors.displayName')],
          },
        ),
        http.post(
          '/api/registrations',
          registration('long.name@example.com', { displayName: 'x'.repeat(41) }),
          { status: 400, json: [json.exists('errors.displayName')] },
        ),
        http.post(
          '/api/registrations',
          registration('long.name@example.com', { displayName: `  ${'y'.repeat(40)} ` }),
          { status: 201, json: [json.equals('displayName', 'y'.repeat(40))] },
        ),
        http.post('/api/registrations', registration('bo@example.com', { displayName: ' Bo ' }), {
          status: 201,
          json: [json.equals('displayName', 'Bo')],
        }),
      ],
    ),
    test('password-rules', 'validation', 'applies every password rule', [
      ...['Abcdefghi12', 'alllowercase123', 'ALLUPPERCASE123', 'NoDigitsHereAtAll'].map(
        (password) =>
          http.post(
            '/api/registrations',
            registration('policy@example.com', { password, confirmPassword: password }),
            { status: 400, json: [json.exists('errors.password'), json.absent('errors.email')] },
          ),
      ),
      http.post(
        '/api/registrations',
        registration('policy@example.com', {
          password: 'Exactly12Chr',
          confirmPassword: 'Exactly12Chr',
        }),
        { status: 201 },
      ),
    ]),
    test(
      'password-contains-email',
      'validation',
      'rejects a password that contains the email name, ignoring case',
      [
        http.post(
          '/api/registrations',
          registration('grace.hopper@navy.example.com', {
            password: 'Grace.Hopper-1906',
            confirmPassword: 'Grace.Hopper-1906',
          }),
          { status: 400, json: [json.exists('errors.password'), json.absent('errors.email')] },
        ),
        http.post(
          '/api/registrations',
          registration('grace.hopper@navy.example.com', {
            password: 'Navy-Admiral-1906',
            confirmPassword: 'Navy-Admiral-1906',
          }),
          { status: 201 },
        ),
      ],
    ),
    test('terms-must-be-accepted', 'validation', 'requires acceptTerms to be true', [
      http.post('/api/registrations', registration('terms@example.com', { acceptTerms: false }), {
        status: 400,
        json: [json.exists('errors.acceptTerms'), json.absent('errors.email')],
      }),
      http.post(
        '/api/registrations',
        registration('terms@example.com', { acceptTerms: undefined }),
        {
          status: 400,
          json: [json.exists('errors.acceptTerms')],
        },
      ),
    ]),
    test('never-returns-password', 'security', 'never returns the password or its hash', [
      http.post(
        '/api/registrations',
        registration('private@example.com', { displayName: 'Private Person' }),
        {
          status: 201,
          json: [
            json.equals('displayName', 'Private Person'),
            json.absent('password'),
            json.absent('confirmPassword'),
            json.absent('passwordHash'),
            json.absent('password_hash'),
          ],
          capture: { id: 'id' },
        },
      ),
      http.get('/api/registrations/{{id}}', {
        status: 200,
        json: [
          json.equals('email', 'private@example.com'),
          json.absent('password'),
          json.absent('passwordHash'),
          json.absent('password_hash'),
        ],
      }),
    ]),
    test(
      'failed-registration-stores-nothing',
      'security',
      'stores nothing when a registration fails',
      [
        http.post('/api/registrations', registration('ghost@example.com', { acceptTerms: false }), {
          status: 400,
        }),
        http.post(
          '/api/registrations',
          registration('ghost@example.com', { confirmPassword: 'Something-Else-42' }),
          { status: 400 },
        ),
        http.post('/api/registrations', registration('ghost@example.com'), { status: 201 }),
      ],
    ),
    test('invalid-json', 'validation', 'rejects a body that is not JSON', [
      http.post('/api/registrations', '{"email": "broken@example.com"', { status: 400 }),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'aspnetcore',
      status: 'available',
      runtime: '.NET 10 · ASP.NET Core 10 (controllers)',
      database: 'in-memory',
      editable: ['Controllers/RegistrationsController.cs', 'Services/RegistrationService.cs'],
      configuration: ['RegistrationApi.csproj', 'Program.cs'],
      entryFile: 'Services/RegistrationService.cs',
      taskTests: SERVICE_TASK_TESTS,
      guide: serviceGuide('csharp', {
        controller: 'Controllers/RegistrationsController.cs',
        service: 'Services/RegistrationService.cs',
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
            id: 'project-email-address',
            title: 'EmailAddress (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'The email rule of this API (one `@` with text before it, no whitespace, a domain with a `.` not at its start or end) and the local part of a valid email. Call them on the trimmed, lower-cased email.',
            signatures: [
              'static bool EmailAddress.IsValid(string? email)',
              'static string EmailAddress.LocalPart(string email)',
            ],
          },
          {
            id: 'project-password-hasher',
            title: 'PasswordHasher (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'Makes a salted PBKDF2 hash of a password. Store the hash, never the password; the same password gives a different hash each time.',
            signatures: ['static string PasswordHasher.Hash(string password)'],
          },
          {
            id: 'project-account-repository',
            title: 'IAccountRepository (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'The account store, injected as `repository`. `FindByEmail` already ignores case.',
            signatures: [
              'UserAccount? Find(int id)',
              'UserAccount? FindByEmail(string email)',
              'UserAccount Add(string email, string displayName, string passwordHash)',
            ],
          },
          {
            id: 'project-register-result',
            title: 'RegisterResult and RegistrationResponse (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`Register` returns `Created(Account)`, `Invalid(Errors)` or `Duplicate`. `RegistrationResponse.From(account)` keeps only id, email and displayName: return it, never the stored account.',
            signatures: [
              'record RegisterResult.Created(UserAccount Account)',
              'record RegisterResult.Invalid(IDictionary<string, string[]> Errors)',
              'record RegisterResult.Duplicate',
              'static RegistrationResponse RegistrationResponse.From(UserAccount account)',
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
        'src/main/java/com/pracstack/registration/web/RegistrationController.java',
        'src/main/java/com/pracstack/registration/service/RegistrationService.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/registration/RegistrationApplication.java',
      ],
      entryFile: 'src/main/java/com/pracstack/registration/service/RegistrationService.java',
      taskTests: SERVICE_TASK_TESTS,
      spring: {
        mainClass: 'com.pracstack.registration.RegistrationApplication',
        librarySet: 'core',
      },
      guide: serviceGuide('java', {
        controller: 'src/main/java/com/pracstack/registration/web/RegistrationController.java',
        service: 'src/main/java/com/pracstack/registration/service/RegistrationService.java',
        references: [
          SPRING_TOPICS.mappings,
          SPRING_TOPICS.requestBody,
          SPRING_TOPICS.responseEntity,
          SPRING_TOPICS.created,
          SPRING_TOPICS.httpStatus,
          SPRING_TOPICS.errorBody,
          SPRING_TOPICS.switchPatterns,
          SPRING_TOPICS.strings,
          SPRING_TOPICS.maps,
          {
            id: 'java-char-checks',
            title: 'Checking characters of a string',
            source: 'language',
            section: 'Java',
            summary:
              "`text.chars()` is a stream of the characters (as ints): `anyMatch(c -> c >= '0' && c <= '9')` tests for a digit, `noneMatch` for its absence. A plain loop with `charAt(i)` works as well.",
            signatures: [
              'IntStream String.chars()',
              'boolean IntStream.anyMatch(IntPredicate p)',
              'boolean IntStream.noneMatch(IntPredicate p)',
            ],
            docUrl:
              'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/CharSequence.html',
          },
          {
            id: 'project-email-address',
            title: 'EmailAddress (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'The email rule of this API (one `@` with text before it, no whitespace, a domain with a `.` not at its start or end) and the local part of a valid email. Call them on the trimmed, lower-cased email.',
            signatures: [
              'static boolean EmailAddress.isValid(String email)',
              'static String EmailAddress.localPart(String email)',
            ],
          },
          {
            id: 'project-password-hasher',
            title: 'PasswordHasher (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'Makes a salted PBKDF2 hash of a password. Store the hash, never the password; the same password gives a different hash each time.',
            signatures: ['static String PasswordHasher.hash(String password)'],
          },
          {
            id: 'project-account-repository',
            title: 'AccountRepository (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'The account store, injected as `repository`. `findByEmail` already ignores case.',
            signatures: [
              'Optional<UserAccount> findById(long id)',
              'Optional<UserAccount> findByEmail(String email)',
              'UserAccount add(String email, String displayName, String passwordHash)',
            ],
          },
          {
            id: 'project-register-result',
            title: 'RegisterResult and RegistrationResponse (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`register` returns `Created(account)`, `Invalid(errors)` or `Duplicate()` (a sealed interface). `RegistrationResponse.from(account)` keeps only id, email and displayName: return it, never the stored account.',
            signatures: [
              'record RegisterResult.Created(UserAccount account)',
              'record RegisterResult.Invalid(Map<String, List<String>> errors)',
              'record RegisterResult.Duplicate()',
              'static RegistrationResponse RegistrationResponse.from(UserAccount account)',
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
      editable: ['accounts/serializers.py', 'accounts/views.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'accounts/__init__.py',
        'accounts/apps.py',
        'accounts/urls.py',
        'accounts/migrations/__init__.py',
        'accounts/migrations/0001_initial.py',
        'fixtures/seed.json',
      ],
      entryFile: 'accounts/serializers.py',
      taskTests: DJANGO_TASK_TESTS,
      guide: {
        modes: ['guided', 'interview'],
        tasks: [
          {
            id: 'password-rules',
            title: 'Apply the password policy',
            description:
              'Implement `password_errors(password, local_part_of_email)`: a list with one message per rule the password breaks.',
            file: 'accounts/serializers.py',
            region: 'password-rules',
            acceptance: [
              'Shorter than 12 characters, no A-Z, no a-z, no 0-9: one message each.',
              'When `local_part_of_email` is not None and the password contains it, ignoring case: a message.',
              'An acceptable password gives `[]`.',
            ],
            concepts: ['Validation rules', 'Iterating over characters'],
            hints: [
              'Check every rule separately and collect a message for each one that fails: a password can break several rules at once.',
              'Use `PASSWORD_MIN_LENGTH` and `len(password)`; `any("0" <= c <= "9" for c in password)` tests for a digit; compare the local part with `password.lower()`.',
              '`if not any("A" <= c <= "Z" for c in password): errors.append("Password needs an upper-case letter.")`, the same shape for the other rules, then `return errors`.',
            ],
            references: ['python-strings', 'drf-field-validation'],
            verifiedBy: ['task-password-rules', 'hidden:validation'],
          },
          {
            id: 'validate-fields',
            title: 'Normalize and validate every field',
            description:
              'Implement `RegisterRequestSerializer.validate(attrs)`: normalize the fields, check every rule, raise one `ValidationError` with every invalid field, or return `{"email", "display_name", "password"}` with the normalized values.',
            file: 'accounts/serializers.py',
            region: 'validate',
            acceptance: [
              'A missing field counts as empty; `{}` reports all five fields.',
              'The email is trimmed and lower-cased, the display name trimmed, the password unchanged.',
              'Every invalid field is reported in one error, including the password-vs-email and confirmation rules.',
            ],
            concepts: [
              'Object-level validation',
              'Normalization before validation',
              'Cross-field rules',
            ],
            hints: [
              'Normalize first, then run every check and collect errors in a dictionary; raise only once, at the end. The fields are declared so that this method always runs.',
              '`attrs.get("email") or ""` handles missing values; `is_valid_email(email)` and `local_part(email)` are provided; `password_errors(...)` is your policy; `serializers.ValidationError(errors)` with a dict reports several fields.',
              'Build `errors = {}`, add `errors["email"] = [...]` and so on for each failing rule (`attrs.get("acceptTerms") is not True` for the terms), then `if errors: raise serializers.ValidationError(errors)` and return the normalized dict.',
            ],
            references: [
              'drf-serializer-validation',
              'project-is-valid-email',
              'python-strings',
              'http-400',
            ],
            verifiedBy: ['task-validate-fields', 'hidden:validation', 'hidden:normalization'],
            // Its test expects a good password to pass the password rules.
            requires: ['password-rules'],
          },
          {
            id: 'reject-duplicates-store',
            title: 'Reject taken emails and store a hash',
            description:
              'In `RegistrationListView.post`, after validation passes, answer 409 when the email is already registered (ignoring case); otherwise create the account with `hash_password(password)`.',
            file: 'accounts/views.py',
            region: 'register',
            acceptance: [
              '`ADA@EXAMPLE.COM` is rejected with 409 and nothing is stored.',
              'Only the password hash is stored; failed requests store nothing.',
            ],
            concepts: ['Business rules', 'Case-insensitive lookups', 'Password hashing'],
            hints: [
              'Validate first; only valid input reaches the duplicate check, and only a new email is stored.',
              '`UserAccount.objects.filter(email__iexact=...).exists()` finds a duplicate; `UserAccount.objects.create(email=..., display_name=..., password_hash=hash_password(...))` stores the account.',
              '`data = serializer.validated_data`, then `if UserAccount.objects.filter(email__iexact=data["email"]).exists(): return Response(..., status=status.HTTP_409_CONFLICT)`.',
            ],
            references: ['django-querysets', 'project-hash-password', 'http-409'],
            verifiedBy: ['rejects-taken-email', 'hidden:duplicates', 'hidden:security'],
            // The POST test goes through the serializer.
            requires: ['validate-fields', 'password-rules'],
          },
          {
            id: 'answer-post',
            title: 'Answer POST /api/registrations',
            description:
              'Complete the view: 400 with `{"errors": serializer.errors}` for invalid input, and 201 with a Location header and only the public fields for a new account.',
            file: 'accounts/views.py',
            region: 'register',
            acceptance: [
              'Valid input: 201, `Location: /api/registrations/<id>`, and exactly `id`, `email`, `displayName`.',
              'Invalid input: 400 with `{"errors": {...}}`.',
            ],
            concepts: [
              'Serializer validation',
              '201 Created and Location',
              'Public response fields',
            ],
            hints: [
              'The request serializer validates; the provided `RegistrationSerializer` turns a stored account into its public fields.',
              '`serializer = RegisterRequestSerializer(data=request.data)`, `serializer.is_valid()`, `serializer.errors`; `Response(data, status=..., headers={"Location": ...})`.',
              '`return Response(RegistrationSerializer(account).data, status=status.HTTP_201_CREATED, headers={"Location": f"/api/registrations/{account.pk}"})`',
            ],
            references: ['drf-serializer-validation', 'drf-response', 'http-201', 'http-400'],
            verifiedBy: [
              'registers-user',
              'rejects-weak-password',
              'hidden:security',
              'hidden:validation',
            ],
            // The POST tests go through the serializer and the storage code.
            requires: ['validate-fields', 'password-rules', 'reject-duplicates-store'],
          },
        ],
        references: [
          DJANGO_TOPICS.apiView,
          DJANGO_TOPICS.response,
          DJANGO_TOPICS.serializerValidation,
          DJANGO_TOPICS.fieldValidation,
          DJANGO_TOPICS.querysets,
          DJANGO_TOPICS.pythonStrings,
          {
            id: 'project-is-valid-email',
            title: 'is_valid_email and local_part (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'In `accounts/validation.py`: the email rule of this API (one `@` with text before it, no whitespace, a domain with a `.` not at its start or end), and the part before `@` of a valid email. Call them on the trimmed, lower-cased email.',
            signatures: ['def is_valid_email(value) -> bool', 'def local_part(email) -> str'],
          },
          {
            id: 'project-hash-password',
            title: 'hash_password (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'In `accounts/passwords.py`: a salted PBKDF2 hash of a password. Store it in `password_hash`, never the password.',
            signatures: ['def hash_password(password: str) -> str'],
          },
          {
            id: 'project-serializer-fields',
            title: 'Why the request fields are all optional (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'DRF runs `validate()` only when every field passed its own checks. The provided fields accept anything (missing, blank, null, untrimmed), so `validate()` always runs and can report every invalid field together. Do your checks in `validate()`.',
          },
          ...HTTP_REFERENCES,
        ],
      },
    }),
  ],
};

/** Tasks of the controller/service frameworks (Spring Boot and ASP.NET Core). */
function serviceGuide(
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
        id: 'password-rules',
        title: 'Apply the password policy',
        description: java
          ? 'Implement `passwordErrors(password, localPart)`: a list with one message per rule the password breaks.'
          : 'Implement `PasswordErrors(password, localPart)`: a list with one message per rule the password breaks.',
        file: files.service,
        region: 'password-rules',
        acceptance: [
          'Shorter than 12 characters, no A-Z, no a-z, no 0-9: one message each.',
          'When the local part is not null and the password contains it, ignoring case: a message.',
          'An acceptable password gives an empty list.',
        ],
        concepts: ['Validation rules', 'Checking characters'],
        hints: [
          'Check every rule separately and collect a message for each one that fails: a password can break several rules at once.',
          java
            ? "Use `PASSWORD_MIN_LENGTH`; `password.chars().noneMatch(c -> c >= '0' && c <= '9')` tests for a missing digit; compare the local part with `password.toLowerCase(Locale.ROOT)`."
            : "Use `PasswordMinLength`; `password.Any(c => c is >= '0' and <= '9')` tests for a digit; `password.Contains(localPart, StringComparison.OrdinalIgnoreCase)` compares ignoring case.",
          java
            ? '`if (password.length() < PASSWORD_MIN_LENGTH) errors.add("Password must be at least 12 characters.");`, the same shape for each rule, then `return errors;`.'
            : '`if (password.Length < PasswordMinLength) errors.Add("Password must be at least 12 characters.");`, the same shape for each rule, then `return errors;`.',
        ],
        references: java ? ['java-char-checks', 'java-strings'] : ['csharp-strings'],
        verifiedBy: ['task-password-rules', 'hidden:validation'],
      },
      {
        id: 'validate-fields',
        title: 'Normalize and validate every field',
        description: java
          ? 'In `register`, normalize the input (a missing field is `null`), check every field, and return `Invalid` with all the errors at once.'
          : 'In `Register`, normalize the input (a missing field is `null`), check every field, and return `Invalid` with all the errors at once.',
        file: files.service,
        region: 'register',
        acceptance: [
          'A missing field counts as empty; `{}` reports all five fields.',
          'The email is trimmed and lower-cased, the display name trimmed, the password unchanged.',
          'Every invalid field is reported together, including the password-vs-email and confirmation rules.',
        ],
        concepts: [
          'Normalization before validation',
          'Collecting errors per field',
          'Cross-field rules',
        ],
        hints: [
          'Normalize first, then run every check, collecting errors per field; return them only at the end so no field is skipped.',
          java
            ? 'The provided `EmailAddress.isValid(email)` and `EmailAddress.localPart(email)`; your `passwordErrors(...)`; `Boolean.TRUE.equals(request.acceptTerms())` handles `null`; `new RegisterResult.Invalid(errors)`.'
            : 'The provided `EmailAddress.IsValid(email)` and `EmailAddress.LocalPart(email)`; your `PasswordErrors(...)`; `request.AcceptTerms != true` handles `null`; `new RegisterResult.Invalid(errors)`.',
          java
            ? '`String email = request.email() == null ? "" : request.email().trim().toLowerCase(Locale.ROOT);` … `Map<String, List<String>> errors = new LinkedHashMap<>();` … `if (!errors.isEmpty()) return new RegisterResult.Invalid(errors);`'
            : '`var email = request.Email?.Trim().ToLowerInvariant() ?? "";` … `var errors = new Dictionary<string, string[]>();` … `if (errors.Count > 0) return new RegisterResult.Invalid(errors);`',
        ],
        references: java
          ? ['project-email-address', 'java-strings', 'java-collecting-errors', 'http-400']
          : ['project-email-address', 'csharp-strings', 'csharp-collecting-errors', 'http-400'],
        verifiedBy: ['task-validate-fields', 'hidden:validation', 'hidden:normalization'],
      },
      {
        id: 'reject-duplicates-store',
        title: 'Reject taken emails and store a hash',
        description:
          'After validation passes, return `Duplicate` when the email is already registered (the repository ignores case); otherwise store the account with the hashed password and return `Created`.',
        file: files.service,
        region: 'register',
        acceptance: [
          '`ADA@EXAMPLE.COM` is rejected as a duplicate and nothing is stored.',
          'Only the hash of the password is stored; failed requests store nothing.',
        ],
        concepts: ['Business rules in the service', 'Password hashing'],
        hints: [
          'This runs only for valid input: a request that fails validation must leave no trace.',
          java
            ? '`repository.findByEmail(email).isPresent()`; `repository.add(email, displayName, PasswordHasher.hash(password))`.'
            : '`repository.FindByEmail(email) is not null`; `repository.Add(email, displayName, PasswordHasher.Hash(password))`.',
          java
            ? '`if (repository.findByEmail(email).isPresent()) return new RegisterResult.Duplicate();` then `return new RegisterResult.Created(repository.add(...));`'
            : '`if (repository.FindByEmail(email) is not null) return new RegisterResult.Duplicate();` then `return new RegisterResult.Created(repository.Add(...));`',
        ],
        references: [
          'project-account-repository',
          'project-password-hasher',
          'project-register-result',
          'http-409',
        ],
        verifiedBy: ['task-reject-duplicates-store', 'hidden:duplicates', 'hidden:security'],
        // Its test stores a valid account: validation and the password rules must accept it.
        requires: ['validate-fields', 'password-rules'],
      },
      {
        id: 'answer-post',
        title: 'Answer POST /api/registrations',
        description: java
          ? 'Add a controller method for `POST /api/registrations` that reads the JSON body, calls `registrations.register(request)` and turns each result into a response with only the public fields.'
          : 'Add an action for `POST /api/registrations` that takes the request body, calls `registrations.Register(request)` and turns each result into a response with only the public fields.',
        file: files.controller,
        region: 'register',
        acceptance: [
          '`Created`: 201, `Location` ending in `/api/registrations/{id}`, and exactly `id`, `email`, `displayName`.',
          '`Invalid`: 400 with `{ "errors": { ... } }`.',
          '`Duplicate`: 409.',
        ],
        concepts: java
          ? ['@PostMapping and @RequestBody', 'ResponseEntity.created', 'Public response models']
          : ['[HttpPost] and model binding', 'CreatedAtAction', 'Public response models'],
        hints: [
          'Three outcomes, three responses; the body of a 201 is the public view of the account, not the stored account (it has the hash).',
          java
            ? '`@PostMapping` with `@RequestBody RegisterRequest request`; `ResponseEntity.created(URI.create(...)).body(RegistrationResponse.from(account))`; `ResponseEntity.badRequest()`, `ResponseEntity.status(HttpStatus.CONFLICT)`.'
            : '`[HttpPost]` on a method taking `RegisterRequest request`; `CreatedAtAction(nameof(GetById), new { id = ... }, RegistrationResponse.From(account))`; `BadRequest(new { errors = ... })`, `Conflict(...)`.',
          java
            ? '`return switch (registrations.register(request)) { case RegisterResult.Created created -> ...; case RegisterResult.Invalid invalid -> ...; case RegisterResult.Duplicate duplicate -> ...; };` with return type `ResponseEntity<?>`.'
            : '`return registrations.Register(request) switch { RegisterResult.Created created => CreatedAtAction(...), RegisterResult.Invalid invalid => BadRequest(new { errors = invalid.Errors }), RegisterResult.Duplicate => Conflict(), _ => throw new InvalidOperationException() };`',
        ],
        references: java
          ? [
              'spring-method-mappings',
              'spring-request-body',
              'spring-created',
              'spring-response-entity',
              'spring-json-error-body',
              'java-switch-patterns',
              'project-register-result',
              'http-201',
            ]
          : [
              'aspnet-attribute-routing',
              'aspnet-model-binding',
              'aspnet-created-at-action',
              'aspnet-action-results',
              'aspnet-anonymous-bodies',
              'csharp-switch-expression',
              'project-register-result',
              'http-201',
            ],
        verifiedBy: [
          'registers-user',
          'rejects-weak-password',
          'rejects-taken-email',
          'hidden:security',
        ],
        // The POST tests go through the service.
        requires: ['password-rules', 'validate-fields', 'reject-duplicates-store'],
      },
    ] satisfies WebTask[],
  };
}

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'aspnetcore'),
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
