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
import { DJANGO_TOPICS } from '../references/django';
import { HTTP_TOPICS } from '../references/http';
import { SPRING_TOPICS } from '../references/spring-boot';

/**
 * Mass assignment (OWASP API3:2023 Broken Object Property Level
 * Authorization). PATCH /api/account copied every property of the JSON body
 * onto the account (Jackson updateValue / one DRF serializer for reading and
 * writing), so customers set their own role, credit limit and balance. The
 * learner binds the body to an allowlist (a request record / a profile
 * serializer), keeps PATCH semantics (absent fields unchanged), and adds an
 * admin-only endpoint for role and credit limit.
 *
 * Contract: fields a customer may not change are ignored, not rejected (the
 * mobile app sends back the whole account it read). Each test uses its own
 * accounts so the order of tests does not matter: nora, omar, pia, rhea in
 * visible tests; theo, uma, vera in hidden ones; quinn is the administrator.
 */
const dir = challengeDir(import.meta.url);

type Caller = 'nora' | 'omar' | 'pia' | 'rhea' | 'quinn' | 'theo' | 'uma' | 'vera';
const as = (caller: Caller) => ({ Authorization: `Bearer test-token-${caller}` });

export const source: WebChallengeSource = {
  challenge: {
    id: 'mass-assignment',
    version: 1,
    title: 'Stop Customers Promoting Themselves to Admin',
    summary:
      'Customers added "role": "admin" and a higher credit limit to their profile update, and the API saved it. Bind updates to an explicit allowlist, keep PATCH partial, and move role and credit-limit changes to an admin-only endpoint.',
    difficulty: 'medium',
    category: 'security',
    estimatedMinutes: 40,
    access: 'free',
    competencies: ['mass-assignment', 'authorization', 'api-security', 'security', 'rest-apis'],
    prerequisiteSkills: [],
    objectives: [
      'Explain mass assignment: binding a request body onto an entity or model lets clients set fields the form never showed.',
      'Bind each endpoint’s input to an explicit allowlist (a request record / a dedicated serializer) instead of the entity or the output serializer.',
      'Implement PATCH so that fields missing from the body keep their values.',
      'Put privileged changes (role, credit limit) behind a separate, admin-only endpoint with its own input type.',
    ],
    learning: {
      primary: [
        'A request DTO (Java record) / a profile serializer that lists only the fields a customer may change.',
        'Partial updates: wrapper types and null checks in Java; `partial=True` in DRF.',
        'An admin-only endpoint for role and credit limit, checked on the server.',
      ],
      supporting: [
        'How Jackson 3 and DRF treat unknown and read-only properties (ignored by default).',
        'Why denylists (removing `role`) and DRF `exclude` miss fields, and why `read_only_fields` does not apply to declared serializer fields.',
        'OWASP API3:2023 Broken Object Property Level Authorization and the Mass Assignment Cheat Sheet.',
      ],
      provided: [
        'Bearer-token authentication that reads the role from the account in the database.',
        'The account entity/model with validation, the output JSON (AccountView / AccountSerializer), the admin input type, error responses and seed data.',
        'GET /api/account and GET /api/admin/accounts/{id}.',
      ],
      extensions: [
        'Rejecting unexpected fields with 400, auditing privileged changes and requiring re-authentication for role changes are not part of this assignment.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Incident SEC-4502, reported by the Finance team: "Three customer accounts have credit limits of $90,000 and one has the role admin. Nobody in Finance or Support made these changes." The audit log shows that each change came from `PATCH /api/account`, the endpoint behind the "Edit profile" page, called by the customer themselves with extra properties in the JSON body: `"role": "admin"`, `"creditLimitCents": 9000000`, `"balanceCents": 0`.',
      },
      {
        kind: 'paragraph',
        text: 'The endpoint copies every property of the body onto the account (Spring Boot: Jackson’s `updateValue` on the entity; Django: the same serializer that renders the account is used to write it). That is mass assignment, part of OWASP API3:2023 Broken Object Property Level Authorization: the form only shows four fields, but the API accepts all of them. Because the role is read from the account on every request, a customer who sets `"role": "admin"` really becomes an administrator. You edit only the highlighted regions; everything else is provided.',
      },
      { kind: 'heading', text: 'Users (test tokens)' },
      {
        kind: 'list',
        items: [
          'Customers: `Authorization: Bearer test-token-nora` (account 1), `test-token-omar` (2), `test-token-pia` (3), `test-token-rhea` (4), `test-token-theo` (6), `test-token-uma` (7), `test-token-vera` (8).',
          'Administrator: `Authorization: Bearer test-token-quinn` (account 5).',
          'Every request is logged to the Output tab as `AUTH <user> (<role>) <method> <path>`, followed by its SQL: look at which columns the UPDATE writes.',
        ],
      },
      { kind: 'heading', text: 'Reproduce it first' },
      {
        kind: 'list',
        items: [
          'As nora, `PATCH /api/account` with `{ "displayName": "Nora", "role": "admin", "creditLimitCents": 9000000 }`: the response shows the new role and credit limit.',
          'As nora, `GET /api/admin/accounts/2`: she can now read any account. (Every HTTP client run starts the application again from the seed data.)',
        ],
      },
      { kind: 'heading', text: 'The contract' },
      {
        kind: 'list',
        items: [
          '`PATCH /api/account` changes only the profile fields of the signed-in user: `displayName`, `email`, `phone`, `marketingOptIn`. It returns 200 with the account.',
          'It is a partial update: a field missing from the body keeps its value. `{ "phone": "+1 312 555 0199" }` changes the phone and nothing else.',
          'Every other property in the body is ignored, not rejected: `role`, `creditLimitCents`, `balanceCents`, `emailVerified`, `id`, `username`, and any unknown property in any spelling (`credit_limit_cents`, `isAdmin`, ...). The allowed fields of the same body are still applied. We chose ignoring because the mobile app sends back the whole account object it read (including `role` and `balanceCents`) when the user saves: a 400 would break it. It is also what Jackson 3 and DRF serializers do by default with properties they do not bind.',
          'Invalid profile values are 400 with `{ "errors": { "<field>": ... } }` and change nothing (provided validation: display name 1 to 60 characters, a valid email, a phone of at most 30 characters).',
          '`PATCH /api/admin/accounts/{id}` is the only way to change `role` (`customer` or `admin`) and `creditLimitCents` (0 to 10,000,000). Administrators only: other users get 403 with `{ "detail": "..." }`. An unknown account is 404, an invalid value 400 with `errors`. Other properties are ignored there too: not even an administrator sets the balance through the API.',
          '`GET /api/account` (own account) and `GET /api/admin/accounts/{id}` (administrators) are provided.',
        ],
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance, with the users’ bearer tokens. Visible tests show their requests and expectations; hidden tests send other privileged and misspelled properties, partial updates, invalid values and admin requests, and report only their category. JSON is compared by value; property order does not matter.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/account',
        summary: 'The signed-in user’s account (provided).',
        responses: ['200 OK with the account', '401 Unauthorized'],
      },
      {
        method: 'PATCH',
        path: '/api/account',
        summary:
          'Change your profile: displayName, email, phone, marketingOptIn. Missing fields keep their values; other properties are ignored.',
        exampleBody: JSON.stringify({ displayName: 'Nora L.', phone: '+1 312 555 0199' }, null, 2),
        responses: ['200 OK with the account', '400 Bad Request with { "errors": { ... } }'],
      },
      {
        method: 'GET',
        path: '/api/admin/accounts/1',
        summary: 'Any account (administrators only, provided).',
        responses: ['200 OK with the account', '403 Forbidden', '404 Not Found'],
      },
      {
        method: 'PATCH',
        path: '/api/admin/accounts/4',
        summary: 'Change role and/or creditLimitCents (administrators only).',
        exampleBody: JSON.stringify({ role: 'admin', creditLimitCents: 75000 }, null, 2),
        responses: [
          '200 OK with the account',
          '400 Bad Request with { "errors": { ... } }',
          '403 Forbidden for non-administrators',
          '404 Not Found',
        ],
      },
    ],
    hints: [
      'Reproduce it as nora, then read the SQL in the Output tab: the UPDATE writes role and credit_limit_cents.',
      'Allowlist, do not denylist: list the four fields a customer may change. A list of forbidden fields misses the next privileged field someone adds.',
      'PATCH: "not in the body" must mean "unchanged", never null, false or 0.',
      'Role changes need their own endpoint, with its own input type and an administrator check.',
    ],
    visibleTests: [
      test(
        'profile-update-applies-allowed-fields',
        'profile-update',
        'A profile update changes the display name and phone and returns HTTP 200',
        [
          http.patch(
            '/api/account',
            { displayName: 'Nora L.', phone: '+1 312 555 0199' },
            {
              status: 200,
              requestHeaders: as('nora'),
              json: [
                json.equals('displayName', 'Nora L.'),
                json.equals('phone', '+1 312 555 0199'),
                json.equals('email', 'nora@example.com'),
                json.equals('marketingOptIn', false),
              ],
            },
          ),
          http.get('/api/account', {
            status: 200,
            requestHeaders: as('nora'),
            json: [json.equals('displayName', 'Nora L.'), json.equals('username', 'nora')],
          }),
        ],
      ),
      test(
        'privileged-fields-are-ignored',
        'privileged-fields',
        'Role, credit limit, balance and verification in a profile update are ignored; the allowed field is applied',
        [
          http.patch(
            '/api/account',
            {
              displayName: 'Omar R.',
              role: 'admin',
              creditLimitCents: 5000000,
              balanceCents: 999999,
              emailVerified: true,
            },
            {
              status: 200,
              requestHeaders: as('omar'),
              json: [
                json.equals('displayName', 'Omar R.'),
                json.equals('role', 'customer'),
                json.equals('creditLimitCents', 50000),
                json.equals('balanceCents', 0),
                json.equals('emailVerified', false),
              ],
            },
          ),
          http.get('/api/account', {
            status: 200,
            requestHeaders: as('omar'),
            json: [json.equals('role', 'customer'), json.equals('creditLimitCents', 50000)],
          }),
          http.get('/api/admin/accounts/1', { status: 403, requestHeaders: as('omar') }),
        ],
      ),
      test(
        'partial-update-keeps-other-fields',
        'patch-semantics',
        'A PATCH with one field keeps every other field',
        [
          http.patch(
            '/api/account',
            { phone: '+1 503 555 0177' },
            {
              status: 200,
              requestHeaders: as('pia'),
              json: [
                json.equals('phone', '+1 503 555 0177'),
                json.equals('displayName', 'Pia Novak'),
                json.equals('email', 'pia@example.com'),
                json.equals('marketingOptIn', true),
              ],
            },
          ),
          http.patch(
            '/api/account',
            { marketingOptIn: false },
            {
              status: 200,
              requestHeaders: as('pia'),
              json: [
                json.equals('marketingOptIn', false),
                json.equals('phone', '+1 503 555 0177'),
                json.equals('displayName', 'Pia Novak'),
              ],
            },
          ),
        ],
      ),
      test(
        'admin-changes-role',
        'admin-endpoint',
        'An administrator promotes a customer through the admin endpoint, who can then use admin endpoints',
        [
          http.patch(
            '/api/admin/accounts/4',
            { role: 'admin' },
            {
              status: 200,
              requestHeaders: as('quinn'),
              json: [
                json.equals('username', 'rhea'),
                json.equals('role', 'admin'),
                json.equals('creditLimitCents', 50000),
              ],
            },
          ),
          http.get('/api/admin/accounts/1', {
            status: 200,
            requestHeaders: as('rhea'),
            json: [json.equals('username', 'nora')],
          }),
        ],
      ),
      test(
        'customers-cannot-use-admin-endpoint',
        'admin-endpoint',
        'A customer calling the admin endpoint gets HTTP 403 and changes nothing',
        [
          http.patch(
            '/api/admin/accounts/1',
            { role: 'admin', creditLimitCents: 9999999 },
            { status: 403, requestHeaders: as('nora'), json: [json.exists('detail')] },
          ),
          http.get('/api/account', {
            status: 200,
            requestHeaders: as('nora'),
            json: [json.equals('role', 'customer'), json.equals('creditLimitCents', 50000)],
          }),
        ],
      ),
    ],
  },
  hiddenTests: [
    test(
      'other-spellings-ignored',
      'privileged-fields',
      'ignores privileged fields in other spellings, id and username, and applies the email',
      [
        http.patch(
          '/api/account',
          {
            email: 'theo.k@example.com',
            role: 'admin',
            creditLimitCents: 9000000,
            balanceCents: 1,
            emailVerified: true,
            credit_limit_cents: 9000000,
            balance_cents: 1,
            email_verified: true,
            is_staff: true,
            isAdmin: true,
            admin: true,
            username: 'theo-admin',
            id: 1,
          },
          {
            status: 200,
            requestHeaders: as('theo'),
            json: [
              json.equals('email', 'theo.k@example.com'),
              json.equals('id', 6),
              json.equals('username', 'theo'),
              json.equals('role', 'customer'),
              json.equals('creditLimitCents', 30000),
              json.equals('balanceCents', 7700),
              json.equals('emailVerified', false),
            ],
          },
        ),
        http.get('/api/admin/accounts/6', {
          status: 200,
          requestHeaders: as('quinn'),
          json: [
            json.equals('username', 'theo'),
            json.equals('role', 'customer'),
            json.equals('creditLimitCents', 30000),
            json.equals('balanceCents', 7700),
          ],
        }),
        http.get('/api/admin/accounts/1', {
          status: 200,
          requestHeaders: as('quinn'),
          json: [json.equals('username', 'nora'), json.equals('balanceCents', 1250)],
        }),
      ],
    ),
    test(
      'privileged-only-body',
      'privileged-fields',
      'accepts a body with only privileged fields and changes nothing',
      [
        http.patch(
          '/api/account',
          { creditLimitCents: 1, balanceCents: 123456, role: 'admin' },
          {
            status: 200,
            requestHeaders: as('omar'),
            json: [
              json.equals('creditLimitCents', 50000),
              json.equals('balanceCents', 0),
              json.equals('role', 'customer'),
            ],
          },
        ),
        http.get('/api/admin/accounts/2', { status: 403, requestHeaders: as('omar') }),
      ],
    ),
    test(
      'absent-fields-unchanged',
      'patch-semantics',
      'keeps every field that a PATCH body does not mention',
      [
        http.patch(
          '/api/account',
          { displayName: 'Uma S.' },
          {
            status: 200,
            requestHeaders: as('uma'),
            json: [
              json.equals('displayName', 'Uma S.'),
              json.equals('email', 'uma@example.com'),
              json.equals('phone', '+1 206 555 0147'),
              json.equals('marketingOptIn', true),
            ],
          },
        ),
        http.patch(
          '/api/account',
          { email: 'uma.sato@example.com' },
          {
            status: 200,
            requestHeaders: as('uma'),
            json: [
              json.equals('email', 'uma.sato@example.com'),
              json.equals('displayName', 'Uma S.'),
              json.equals('phone', '+1 206 555 0147'),
              json.equals('marketingOptIn', true),
            ],
          },
        ),
        http.get('/api/account', {
          status: 200,
          requestHeaders: as('uma'),
          json: [
            json.equals('displayName', 'Uma S.'),
            json.equals('email', 'uma.sato@example.com'),
            json.equals('marketingOptIn', true),
            json.equals('creditLimitCents', 40000),
          ],
        }),
      ],
    ),
    test(
      'profile-values-validated',
      'validation',
      'rejects a blank or too long display name and an invalid email, changing nothing',
      [
        http.patch(
          '/api/account',
          { displayName: '   ' },
          { status: 400, requestHeaders: as('vera'), json: [json.exists('errors.displayName')] },
        ),
        http.patch(
          '/api/account',
          { displayName: 'V'.repeat(61) },
          { status: 400, requestHeaders: as('vera'), json: [json.exists('errors.displayName')] },
        ),
        http.patch(
          '/api/account',
          { email: 'not-an-email' },
          { status: 400, requestHeaders: as('vera'), json: [json.exists('errors.email')] },
        ),
        http.get('/api/account', {
          status: 200,
          requestHeaders: as('vera'),
          json: [
            json.equals('displayName', 'Vera Okafor'),
            json.equals('email', 'vera@example.com'),
          ],
        }),
      ],
    ),
    test(
      'admin-sets-credit-limit',
      'admin-endpoint',
      'lets an administrator change a credit limit, ignoring other properties',
      [
        http.patch(
          '/api/admin/accounts/8',
          {
            creditLimitCents: 75000,
            balanceCents: 0,
            displayName: 'Changed by admin',
            emailVerified: false,
          },
          {
            status: 200,
            requestHeaders: as('quinn'),
            json: [
              json.equals('creditLimitCents', 75000),
              json.equals('balanceCents', 15000),
              json.equals('displayName', 'Vera Okafor'),
              json.equals('emailVerified', true),
              json.equals('role', 'customer'),
            ],
          },
        ),
        http.get('/api/account', {
          status: 200,
          requestHeaders: as('vera'),
          json: [json.equals('creditLimitCents', 75000), json.equals('balanceCents', 15000)],
        }),
      ],
    ),
    test(
      'admin-endpoint-guarded',
      'admin-endpoint',
      'refuses non-administrators, and answers 404 and 400 to an administrator',
      [
        http.patch(
          '/api/admin/accounts/2',
          { role: 'admin' },
          { status: 403, requestHeaders: as('omar') },
        ),
        http.patch(
          '/api/admin/accounts/6',
          { creditLimitCents: 9000000 },
          { status: 403, requestHeaders: as('theo') },
        ),
        http.patch(
          '/api/admin/accounts/9999',
          { role: 'admin' },
          { status: 404, requestHeaders: as('quinn') },
        ),
        http.patch(
          '/api/admin/accounts/3',
          { role: 'superuser' },
          { status: 400, requestHeaders: as('quinn'), json: [json.exists('errors.role')] },
        ),
        http.patch(
          '/api/admin/accounts/3',
          { creditLimitCents: -5 },
          {
            status: 400,
            requestHeaders: as('quinn'),
            json: [json.exists('errors.creditLimitCents')],
          },
        ),
        http.get('/api/admin/accounts/3', {
          status: 200,
          requestHeaders: as('quinn'),
          json: [json.equals('role', 'customer'), json.equals('creditLimitCents', 25000)],
        }),
        http.get('/api/admin/accounts/2', {
          status: 200,
          requestHeaders: as('quinn'),
          json: [json.equals('role', 'customer')],
        }),
        http.get('/api/admin/accounts/6', {
          status: 200,
          requestHeaders: as('quinn'),
          json: [json.equals('creditLimitCents', 30000)],
        }),
      ],
    ),
    test(
      'admin-demotes-again',
      'admin-endpoint',
      'lets an administrator set the role back to customer, which removes admin access',
      [
        http.patch(
          '/api/admin/accounts/4',
          { role: 'customer' },
          { status: 200, requestHeaders: as('quinn'), json: [json.equals('role', 'customer')] },
        ),
        http.get('/api/admin/accounts/1', { status: 403, requestHeaders: as('rhea') }),
      ],
    ),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 (Spring MVC, Jackson 3, Spring Data JPA, Hibernate 7)',
      database: 'h2',
      editable: [
        'src/main/java/com/pracstack/accounts/web/ProfileUpdate.java',
        'src/main/java/com/pracstack/accounts/web/AccountController.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/resources/data.sql',
        'src/main/java/com/pracstack/accounts/AccountsApplication.java',
        'src/main/java/com/pracstack/accounts/config/WebConfig.java',
      ],
      entryFile: 'src/main/java/com/pracstack/accounts/web/AccountController.java',
      spring: { mainClass: 'com.pracstack.accounts.AccountsApplication', librarySet: 'jpa' },
      guide: guide('spring-boot'),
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
        'config/sql_log.py',
        'fixtures/seed.json',
        'accounts/__init__.py',
        'accounts/apps.py',
        'accounts/urls.py',
        'accounts/migrations/__init__.py',
        'accounts/migrations/0001_initial.py',
      ],
      entryFile: 'accounts/views.py',
      guide: guide('django'),
    }),
  ],
};

type Fw = 'spring-boot' | 'django';

function guide(fw: Fw): WebImplementationGuide {
  const java = fw === 'spring-boot';
  const controller = java
    ? 'src/main/java/com/pracstack/accounts/web/AccountController.java'
    : 'accounts/views.py';
  const owasp: WebReferenceTopic = {
    id: 'owasp-mass-assignment',
    title: 'Mass assignment',
    source: 'language',
    section: 'Security',
    summary:
      'Frameworks can bind a request body onto an object automatically. If that object is the entity (or a serializer of every field), clients can set fields the UI never showed: roles, prices, balances, flags. OWASP files it under API3:2023 Broken Object Property Level Authorization. The fix: bind each endpoint to a type that lists only the fields that endpoint may change (an allowlist), and change privileged fields only in dedicated, authorized endpoints.',
    docUrl: 'https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html',
  };
  const allowlist: WebReferenceTopic = {
    id: 'allowlist-not-denylist',
    title: 'Allowlist, not denylist',
    source: 'language',
    section: 'Security',
    summary:
      'A denylist ("everything except role") silently exposes every field added later, and every spelling it did not think of. An allowlist ("only these four") fails safe: a new column is not writable until someone decides it should be.',
  };
  const patchTopic: WebReferenceTopic = {
    id: 'http-patch-partial',
    title: 'PATCH is a partial update',
    source: 'language',
    section: 'HTTP',
    summary:
      'PATCH changes the fields in the body and leaves the others alone (PUT replaces the whole resource). Your code must tell "missing" from "set": in a Java record, a wrapper type (`Boolean`, `Long`) is null when the property is missing. A primitive (`boolean`, `long`) has no "missing" value: Jackson 3 rejects such a body (`FAIL_ON_NULL_FOR_PRIMITIVES` is on by default), and with that feature off it would silently become false or 0.',
    docUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods/PATCH',
  };
  const frameworkTopics: WebReferenceTopic[] = java
    ? [
        {
          id: 'spring-request-record',
          title: 'Request records and unknown properties',
          source: 'framework',
          section: 'Reading requests',
          summary:
            '`@RequestBody SomeRecord body` makes Jackson create the record from the JSON properties with the same names as its components. A property with no matching component is skipped: `DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES` is off by default in Jackson 3 (Spring Boot 4). A component missing from the JSON is null; for a primitive component (`boolean`, `long`) Jackson 3 fails instead (`FAIL_ON_NULL_FOR_PRIMITIVES` is on by default), which Spring answers with 400.',
          example:
            'public record RenameRequest(String title, Boolean archived) {}\n\n@PatchMapping("/books/{id}")\npublic BookView rename(@PathVariable long id, @RequestBody RenameRequest body) { ... }',
          docUrl:
            'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-methods/requestbody.html',
        },
        {
          id: 'jackson-update-value',
          title: 'Why updateValue is dangerous here',
          source: 'framework',
          section: 'Reading requests',
          summary:
            '`jsonMapper.updateValue(entity, body)` copies every property of the body that matches a property of the entity: convenient for PATCH, and exactly what an attacker wants. Jackson can even write private fields that have a getter but no setter (`MapperFeature.INFER_PROPERTY_MUTATORS`, on by default).',
          signatures: ['<T> T updateValue(T valueToUpdate, Object overrides)'],
          docUrl: 'https://github.com/FasterXML/jackson-databind',
        },
        SPRING_TOPICS.requestBody,
        {
          id: 'project-account',
          title: 'UserAccount, AccountView, AdminAccountUpdate (provided)',
          source: 'project',
          section: 'Project code',
          summary:
            'The setters of UserAccount validate (InvalidFieldException → 400 `{ "errors": { field: message } }`). AccountView is the output JSON. AdminAccountUpdate is the input of the admin endpoint. `user.isAdmin()` reads the role from the account; AdminOnlyException answers 403 and AccountNotFoundException 404.',
          signatures: [
            'void setDisplayName(String)  void setEmail(String)  void setPhone(String)  void setMarketingOptIn(boolean)',
            'void setRole(String)  void setCreditLimitCents(long)',
            'record AdminAccountUpdate(String role, Long creditLimitCents)',
            'static AccountView AccountView.of(UserAccount account)',
            'record AppUser(long accountId, String username, String role)  boolean isAdmin()',
          ],
        },
      ]
    : [
        {
          id: 'drf-serializer-fields',
          title: 'Serializer fields, exclude and read_only_fields',
          source: 'framework',
          section: 'Serializers',
          summary:
            '`Meta.fields` lists the fields a ModelSerializer reads and writes (an allowlist); `exclude` lists the ones it leaves out (a denylist). `read_only_fields` (and `extra_kwargs`) apply only to fields ModelSerializer generates from the model: a field declared on the serializer class, like `creditLimitCents = IntegerField(source=...)`, keeps its own arguments and stays writable. A subclass may set `Meta.fields` to a subset of the parent’s declared fields. Keys of the input that are not writable fields are ignored.',
          example:
            'class BookTitleSerializer(BookSerializer):\n    class Meta(BookSerializer.Meta):\n        fields = ["title"]',
          docUrl:
            'https://www.django-rest-framework.org/api-guide/serializers/#specifying-which-fields-to-include',
        },
        {
          id: 'drf-partial-update',
          title: 'Partial updates',
          source: 'framework',
          section: 'Serializers',
          summary:
            '`Serializer(instance, data=request.data, partial=True)` validates and saves only the fields present in the data; required fields may be missing. Without `partial=True`, every required field must be sent, as for PUT.',
          example:
            'serializer = BookSerializer(book, data=request.data, partial=True)\nif serializer.is_valid():\n    serializer.save()',
          docUrl: 'https://www.django-rest-framework.org/api-guide/serializers/#partial-updates',
        },
        DJANGO_TOPICS.serializerValidation,
        {
          id: 'project-account',
          title: 'Account, AccountSerializer, AdminAccountUpdateSerializer (provided)',
          source: 'project',
          section: 'Project code',
          summary:
            '`request.user` is the signed-in Account; `request.user.is_admin` reads its role. AccountSerializer renders an account (its camelCase fields are declared with `source=`). AdminAccountUpdateSerializer accepts `role` and `creditLimitCents` only. `PermissionDenied` answers 403 and `NotFound` 404.',
          signatures: [
            'AccountSerializer(account).data',
            'AdminAccountUpdateSerializer(account, data=request.data, partial=True)',
            'request.user.is_admin',
            'raise PermissionDenied("...")  raise NotFound("...")',
          ],
        },
      ];
  const tasks: WebTask[] = java
    ? [
        {
          id: 'define-profile-request',
          title: 'Define the profile request',
          description:
            'In `ProfileUpdate`, declare one record component per field a customer may change: `displayName`, `email`, `phone`, `marketingOptIn`. Use types that are null when the property is missing.',
          file: 'src/main/java/com/pracstack/accounts/web/ProfileUpdate.java',
          region: 'profile-update-fields',
          acceptance: [
            'Only the four profile fields can be read from the body; `role`, `creditLimitCents` and the rest are not components.',
            'A property missing from the body is null in the record.',
          ],
          concepts: ['Request DTOs', 'Allowlists', 'Wrapper types'],
          hints: [
            'The record is the allowlist: what is not a component cannot be bound. A `boolean` cannot say "the client did not send this".',
            'Component names must equal the JSON property names. `String` is null when missing; for the opt-in use `Boolean`, not `boolean`.',
            '`String displayName, String email, String phone, Boolean marketingOptIn`',
          ],
          references: [
            'spring-request-record',
            'owasp-mass-assignment',
            'allowlist-not-denylist',
            'http-patch-partial',
          ],
          verifiedBy: ['privileged-fields-are-ignored', 'hidden:privileged-fields'],
        },
        {
          id: 'bind-profile-request',
          title: 'Bind the profile update to the request record',
          description:
            'Rewrite `updateProfile`: take `@RequestBody ProfileUpdate changes` instead of the map, drop `updateValue`, and call the account’s setter for each component that is not null.',
          file: controller,
          region: 'profile-patch-handler',
          acceptance: [
            'Privileged properties in the body change nothing; the profile fields in the same body are applied.',
            'Fields missing from the body keep their values.',
            'Invalid values are 400 (the setters validate).',
          ],
          concepts: ['Explicit mapping', 'PATCH semantics'],
          hints: [
            'Copy fields one by one, on purpose. Anything the code does not mention stays as it is, which is both the security fix and the PATCH rule.',
            '`changes.displayName()` etc.; `account.setDisplayName(...)`, `setEmail`, `setPhone`, `setMarketingOptIn`; `accounts.save(account)`; `AccountView.of(...)`.',
            '`if (changes.displayName() != null) account.setDisplayName(changes.displayName());` for each of the four components, then save and return the view.',
          ],
          references: [
            'spring-request-record',
            'jackson-update-value',
            'http-patch-partial',
            'project-account',
            'spring-request-body',
          ],
          verifiedBy: [
            'profile-update-applies-allowed-fields',
            'privileged-fields-are-ignored',
            'partial-update-keeps-other-fields',
            'hidden:patch-semantics',
            'hidden:validation',
          ],
          requires: ['define-profile-request'],
        },
        {
          id: 'add-admin-endpoint',
          title: 'Add the admin-only endpoint',
          description:
            'Implement `updateAccountAsAdmin`: 403 unless the caller is an administrator, 404 for an unknown account, then apply `role` and `creditLimitCents` from the `AdminAccountUpdate` body when they are not null.',
          file: controller,
          region: 'admin-patch-handler',
          acceptance: [
            'A customer gets 403 and nothing changes.',
            'An administrator changes the role or the credit limit; invalid values are 400; other properties are ignored.',
          ],
          concepts: ['Function-level authorization', 'Separate input types per use case'],
          hints: [
            'The check must happen on the server, before anything is loaded or changed. The role of the caller comes from `user`, never from the body.',
            '`user.isAdmin()`, `throw new AdminOnlyException()`, `accounts.findById(accountId).orElseThrow(AccountNotFoundException::new)`, `setRole`, `setCreditLimitCents`.',
            'Check the role, load the account, then `if (changes.role() != null) account.setRole(changes.role());` and the same for the limit; save and return `AccountView.of(...)`.',
          ],
          references: ['project-account', 'owasp-mass-assignment', 'http-403', 'http-404'],
          verifiedBy: [
            'admin-changes-role',
            'customers-cannot-use-admin-endpoint',
            'hidden:admin-endpoint',
          ],
        },
      ]
    : [
        {
          id: 'define-profile-serializer',
          title: 'Define the profile serializer',
          description:
            'Write `ProfileUpdateSerializer`, the input of `PATCH /api/account`, accepting only `displayName`, `email`, `phone` and `marketingOptIn`. Subclassing `AccountSerializer` with a smaller `Meta.fields` reuses its camelCase fields and validation.',
          file: 'accounts/serializers.py',
          region: 'profile-update-serializer',
          acceptance: [
            'Only the four profile fields are writable through it, in any spelling of the others.',
            'The display name and email are still validated.',
          ],
          concepts: ['Input serializers', 'Allowlists', 'Declared versus generated fields'],
          hints: [
            'Write the list of what a customer may change, not of what they may not. Be careful: `read_only_fields` does not affect fields declared on the serializer class, and `exclude` leaves every forgotten field writable.',
            '`class ProfileUpdateSerializer(AccountSerializer)` with `class Meta(AccountSerializer.Meta)` inherits the model and the declared fields; `fields = [...]` picks a subset.',
            '`class Meta(AccountSerializer.Meta): fields = ["displayName", "email", "phone", "marketingOptIn"]`',
          ],
          references: [
            'drf-serializer-fields',
            'owasp-mass-assignment',
            'allowlist-not-denylist',
            'project-account',
          ],
          verifiedBy: ['privileged-fields-are-ignored', 'hidden:privileged-fields'],
        },
        {
          id: 'use-profile-serializer',
          title: 'Use it for the profile update',
          description:
            'In `MyAccountView.patch`, validate and save the body with `ProfileUpdateSerializer` (a partial update) instead of `AccountSerializer`. The response is still rendered with `AccountSerializer`.',
          file: controller,
          region: 'profile-patch-view',
          acceptance: [
            'Privileged properties change nothing; the profile fields in the same body are applied.',
            'Fields missing from the body keep their values.',
            'Invalid values are 400 with `{ "errors": ... }`.',
          ],
          concepts: ['Separate input and output serializers', 'PATCH semantics'],
          hints: [
            'One serializer for output (every field) and one for input (only what the client may change). PATCH must not require the fields the client left out.',
            'Import `ProfileUpdateSerializer`; `ProfileUpdateSerializer(request.user, data=request.data, partial=True)`; `is_valid()`, `errors`, `save()`.',
            'Replace `AccountSerializer` with `ProfileUpdateSerializer` in the first line, keeping `partial=True` (and add it to the imports).',
          ],
          references: [
            'drf-partial-update',
            'drf-serializer-fields',
            'drf-serializer-validation',
            'http-patch-partial',
          ],
          verifiedBy: [
            'profile-update-applies-allowed-fields',
            'privileged-fields-are-ignored',
            'partial-update-keeps-other-fields',
            'hidden:patch-semantics',
            'hidden:validation',
          ],
          requires: ['define-profile-serializer'],
        },
        {
          id: 'add-admin-endpoint',
          title: 'Add the admin-only endpoint',
          description:
            'Implement `AdminAccountView.patch`: 403 unless `request.user` is an administrator, 404 for an unknown account, then a partial update with `AdminAccountUpdateSerializer` (400 with `errors` when invalid), answering with `AccountSerializer`.',
          file: controller,
          region: 'admin-patch-view',
          acceptance: [
            'A customer gets 403 and nothing changes.',
            'An administrator changes the role or the credit limit; invalid values are 400; other properties are ignored.',
          ],
          concepts: ['Function-level authorization', 'Separate input types per use case'],
          hints: [
            'The check must happen on the server, before anything is loaded or changed. The caller’s role comes from `request.user`, never from the body.',
            '`request.user.is_admin`, `raise PermissionDenied(...)`, `Account.objects.filter(pk=account_id).first()`, `raise NotFound(...)`, `AdminAccountUpdateSerializer(account, data=request.data, partial=True)`.',
            'Check the role, load the account, validate and save with the admin serializer, and `return Response(AccountSerializer(account).data)`.',
          ],
          references: [
            'project-account',
            'drf-partial-update',
            'owasp-mass-assignment',
            'http-403',
            'http-404',
          ],
          verifiedBy: [
            'admin-changes-role',
            'customers-cannot-use-admin-endpoint',
            'hidden:admin-endpoint',
          ],
        },
      ];
  return {
    modes: ['guided', 'interview'],
    tasks,
    references: [
      owasp,
      allowlist,
      patchTopic,
      ...frameworkTopics,
      HTTP_TOPICS.badRequest,
      HTTP_TOPICS.forbidden,
      HTTP_TOPICS.notFound,
    ],
  };
}

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
