import type {
  HttpTestStep,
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
 * Role-Based Access Control: secure an expense-report API with bearer tokens,
 * roles and object ownership. Identities are synthetic: fixed test tokens in a
 * read-only identity store, no identity provider and no real credentials.
 */
const dir = challengeDir(import.meta.url);

const ALICE = 'Bearer test-token-alice';
const BOB = 'Bearer test-token-bob';
const ADMIN = 'Bearer test-token-admin';

/** Sends a step with an Authorization header (the value exactly as given). */
const withAuth = (authorization: string, step: HttpTestStep): HttpTestStep => ({
  ...step,
  request: {
    ...step.request,
    headers: { ...step.request.headers, Authorization: authorization },
  },
});
const user = {
  alice: (step: HttpTestStep) => withAuth(ALICE, step),
  bob: (step: HttpTestStep) => withAuth(BOB, step),
  admin: (step: HttpTestStep) => withAuth(ADMIN, step),
};

const bearerChallenge = [{ name: 'WWW-Authenticate', matches: '^Bearer' }];

const HTTP_REFERENCES: readonly WebReferenceTopic[] = [
  HTTP_TOPICS.unauthorized,
  HTTP_TOPICS.forbidden,
  HTTP_TOPICS.notFound,
  HTTP_TOPICS.conflict,
  HTTP_TOPICS.created,
];

/** The provided identity pieces, described per language. */
function identityTopics(language: 'java' | 'csharp' | 'python'): WebReferenceTopic[] {
  const sig = {
    java: {
      token: 'static Optional<String> BearerToken.fromHeader(String header)',
      find: 'Optional<AppUser> IdentityStore.findByToken(String token)',
      user: [
        'record AppUser(String username, String role)',
        'boolean AppUser.isAdmin()',
        'AppUser.REQUEST_ATTRIBUTE',
      ],
    },
    csharp: {
      token: 'static string? BearerToken.FromHeader(string? header)',
      find: 'AppUser? IdentityStore.FindByToken(string token)',
      user: [
        'record AppUser(string Username, string Role)',
        'bool AppUser.IsAdmin',
        'static void CurrentUser.Set(HttpContext context, AppUser user)',
        'static AppUser? CurrentUser.Get(HttpContext context)',
      ],
    },
    python: {
      token: 'def bearer_token(header) -> str | None',
      find: 'def find_by_token(token) -> Identity | None',
      user: ['Identity.username', 'Identity.is_admin', 'Identity.is_authenticated (always True)'],
    },
  }[language];
  return [
    {
      id: 'project-bearer-token',
      title: 'Reading the bearer token (provided)',
      source: 'project',
      section: 'Project code',
      summary:
        'Returns the token of a well-formed `Bearer <token>` header (the scheme in any case, one space, a non-empty token, returned exactly as sent), and nothing for a missing header, another scheme, no scheme or no token.',
      signatures: [sig.token],
    },
    {
      id: 'project-identities',
      title: 'Identity store and users (provided)',
      source: 'project',
      section: 'Project code',
      summary:
        'Three test tokens: `test-token-alice` (alice, employee), `test-token-bob` (bob, employee), `test-token-admin` (admin, admin). Tokens are case-sensitive; an unknown token gives nothing.',
      signatures: [sig.find, ...sig.user],
    },
  ];
}

/** Tasks of the frameworks with one authentication class and one controller. */
function guide(language: 'java' | 'csharp'): WebImplementationGuide {
  const java = language === 'java';
  const auth = java
    ? 'src/main/java/com/pracstack/expenses/security/BearerTokenInterceptor.java'
    : 'Security/BearerTokenMiddleware.cs';
  const controller = java
    ? 'src/main/java/com/pracstack/expenses/web/ReportController.java'
    : 'Controllers/ReportsController.cs';
  const caller = java
    ? 'a `@RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser caller` parameter'
    : 'the provided `Caller` property';
  const tasks: WebTask[] = [
    {
      id: 'authenticate',
      title: 'Authenticate every request',
      description: java
        ? 'In `preHandle` (registered for every endpoint except the health check), turn the Authorization header into a user, or stop the request with 401.'
        : 'In `InvokeAsync` (run for every request), let `GET /api/health` through, turn the Authorization header of every other request into a user, or stop it with 401.',
      file: auth,
      region: 'authenticate',
      acceptance: [
        'No header, another scheme, no token or an unknown token: 401 with `WWW-Authenticate: Bearer`.',
        '`bearer test-token-alice` works (any scheme case); `Bearer TEST-TOKEN-ALICE` does not (tokens are case-sensitive).',
        'An unauthenticated request gets 401 before any id, role or body is looked at.',
      ],
      concepts: java
        ? ['HandlerInterceptor', '401 vs 403', 'Request attributes']
        : ['Middleware', '401 vs 403', 'HttpContext.Items'],
      hints: [
        'Authentication answers one question: who is calling? If you cannot tell, the answer is 401, never 403, and the request stops here.',
        java
          ? 'The provided `BearerToken.fromHeader(...)` gives the token; `identities.findByToken(token)` gives the user. `response.setStatus(...)`, `response.setHeader("WWW-Authenticate", "Bearer")` and `return false` stop the request; `request.setAttribute(AppUser.REQUEST_ATTRIBUTE, user)` passes the user on.'
          : 'The provided `BearerToken.FromHeader(...)` gives the token; `identities.FindByToken(token)` gives the user. Set `context.Response.StatusCode` and `context.Response.Headers.WWWAuthenticate`, then return without calling `next`; `CurrentUser.Set(context, user)` passes the user on.',
        java
          ? '`Optional<AppUser> user = BearerToken.fromHeader(request.getHeader("Authorization")).flatMap(identities::findByToken);` then: empty → 401 + header + `return false`; otherwise store it and `return true`.'
          : 'If the path starts with `/api/health`, call `next`. Otherwise: `var token = BearerToken.FromHeader(context.Request.Headers.Authorization.ToString());`, find the user; null → 401 + header + return; otherwise `CurrentUser.Set` and `await next(context)`.',
      ],
      references: [
        java ? 'spring-handler-interceptor' : 'aspnet-middleware',
        'project-bearer-token',
        'project-identities',
        'http-401',
      ],
      verifiedBy: [
        'requires-a-token',
        'health-is-public',
        'accepts-a-valid-token',
        'rejects-an-unknown-token',
        'hidden:authentication',
      ],
    },
    {
      id: 'list-own',
      title: 'List only the reports the caller may see',
      description: 'Employees get only their own reports; admins get every report (ordered by id).',
      file: controller,
      region: 'list-reports',
      acceptance: ["alice sees reports 1 and 3, never bob's; admin sees all of them."],
      concepts: ['Object ownership', 'Role checks'],
      hints: [
        'The list depends on who is asking: filter it by the caller.',
        java
          ? 'Add ' +
            caller +
            ' to the method; `caller.isAdmin()` and `report.owner().equals(caller.username())` decide.'
          : 'Use ' + caller + '; `Caller.IsAdmin` and `report.Owner == Caller.Username` decide.',
        java
          ? '`return reports.findAll().stream().filter(r -> caller.isAdmin() || r.owner().equals(caller.username())).toList();`'
          : '`return reports.All().Where(r => Caller.IsAdmin || r.Owner == Caller.Username).ToList();`',
      ],
      references: ['project-identities'],
      verifiedBy: [
        'employee-lists-own-reports',
        'admin-sees-all-reports',
        'hidden:object-ownership',
      ],
      // Every report endpoint needs an authenticated caller.
      requires: ['authenticate'],
    },
    {
      id: 'hide-others',
      title: "Hide other people's reports",
      description:
        'Answer one report to its owner or an admin. Anyone else gets 404, exactly as for a report that does not exist.',
      file: controller,
      region: 'read-report',
      acceptance: ["bob gets 404 for alice's report 1; alice gets 200; admin gets 200."],
      concepts: ['Object ownership', '404 to hide existence'],
      hints: [
        "403 would tell bob that report 1 exists. Treat someone else's report as missing.",
        java
          ? 'Add ' +
            caller +
            '; `Optional.filter(...)` keeps the report only when the caller may see it, and `ResponseEntity.of` turns an empty Optional into 404.'
          : 'Use ' +
            caller +
            ': a report that is null, or owned by someone else while the caller is no admin, is `NotFound()`.',
        java
          ? '`return ResponseEntity.of(reports.findById(id).filter(r -> caller.isAdmin() || r.owner().equals(caller.username())));`'
          : '`return report is not null && (Caller.IsAdmin || report.Owner == Caller.Username) ? Ok(report) : NotFound();`',
      ],
      references: [
        java ? 'spring-response-entity-of' : 'aspnet-action-results',
        'http-404',
        'project-identities',
      ],
      verifiedBy: ['employee-reads-own-report', 'hidden:object-ownership'],
      requires: ['authenticate'],
    },
    {
      id: 'owner-from-caller',
      title: 'Own new reports by the caller',
      description:
        'The owner of a new report is the authenticated caller. `owner` (still sent by an old app), `status`, `approvedBy` and `id` in the body are ignored. Validation is provided.',
      file: controller,
      region: 'create-report',
      acceptance: [
        'bob creating a report with `"owner": "alice"` gets a report owned by bob.',
        '201 with a `Location` header and the report; 400 for invalid input (provided).',
      ],
      concepts: ['Never trusting client-supplied identity'],
      hints: [
        "Who owns the report is a fact about the request's credentials, not about its body.",
        java
          ? 'Add ' + caller + ' and pass `caller.username()` to `reports.add`.'
          : 'Pass `Caller.Username` to `reports.Add`.',
        java
          ? '`reports.add(caller.username(), request.title().trim(), request.amountCents())`'
          : '`reports.Add(Caller.Username, request.Title!.Trim(), request.AmountCents!.Value)`',
      ],
      references: ['http-201', 'project-identities'],
      verifiedBy: ['creates-report', 'hidden:object-ownership', 'hidden:validation'],
      requires: ['authenticate'],
    },
    {
      id: 'admins-approve',
      title: 'Let only admins approve',
      description:
        'Approving is for admins. Check the role before anything else: employees get 403 for any id, existing or not, their own or not. The approver is the caller.',
      file: controller,
      region: 'approve-report',
      acceptance: [
        'Employees: 403 for every id (also their own reports and unknown ids); nothing changes.',
        'Admin: 404 for an unknown report, 409 when already approved, otherwise 200 with `approvedBy` = `admin`.',
      ],
      concepts: ['Role-based authorization', '403 Forbidden'],
      hints: [
        'An employee is known (so not 401) but not allowed (403). If you look the report up first, an unknown id would answer 404 and reveal less consistently: check the role first.',
        java
          ? 'Change the parameter to a required ' +
            caller +
            '; `ResponseEntity.status(HttpStatus.FORBIDDEN)` answers 403.'
          : '`Caller.IsAdmin` tells the role; `StatusCode(StatusCodes.Status403Forbidden, ...)` answers 403. Approve with `Caller.Username`.',
        java
          ? 'First line: `if (!caller.isAdmin()) return ResponseEntity.status(HttpStatus.FORBIDDEN).body(...);`, then the provided lookups, and approve with `caller.username()`.'
          : 'First line: `if (!Caller.IsAdmin) return StatusCode(StatusCodes.Status403Forbidden, new { error = "..." });`, then the provided lookups, and `reports.Approve(id, Caller.Username)`.',
      ],
      references: [
        java ? 'spring-http-status' : 'aspnet-action-results',
        'http-403',
        'http-409',
        'project-identities',
      ],
      verifiedBy: [
        'employee-cannot-approve',
        'admin-approves',
        'hidden:authorization',
        'hidden:business-rules',
      ],
      // admin-approves first creates bob's report through the create endpoint.
      requires: ['authenticate', 'owner-from-caller'],
    },
  ];
  return {
    modes: ['guided', 'interview'],
    tasks,
    references: java
      ? [
          SPRING_TOPICS.interceptor,
          SPRING_TOPICS.responseEntity,
          SPRING_TOPICS.responseEntityOf,
          SPRING_TOPICS.httpStatus,
          SPRING_TOPICS.optional,
          SPRING_TOPICS.streams,
          ...identityTopics('java'),
          ...HTTP_REFERENCES,
        ]
      : [
          ASPNET_TOPICS.middleware,
          ASPNET_TOPICS.results,
          ASPNET_TOPICS.linq,
          ...identityTopics('csharp'),
          ...HTTP_REFERENCES,
        ],
  };
}

const DJANGO_GUIDE: WebImplementationGuide = {
  modes: ['guided', 'interview'],
  tasks: [
    {
      id: 'authenticate',
      title: 'Authenticate bearer tokens',
      description:
        'Implement `BearerTokenAuthentication.authenticate`: no Authorization header means no credentials (return `None`); a known token gives the user; anything else fails.',
      file: 'reports/authentication.py',
      region: 'authenticate',
      acceptance: [
        'A known token returns `(user, token)`; `bearer test-token-alice` works, `Bearer TEST-TOKEN-ALICE` does not.',
        'Another scheme, no token or an unknown token raise `AuthenticationFailed` (answered with 401).',
      ],
      concepts: ['DRF authentication classes', '401 vs 403'],
      hints: [
        'Three outcomes: no credentials at all, valid credentials, or credentials that are wrong.',
        'The provided `bearer_token(header)` gives the token or `None`; `find_by_token(token)` gives the user or `None`. Raise `AuthenticationFailed("...")` for wrong credentials. `authenticate_header` is provided, so DRF answers 401.',
        '`header = request.META.get("HTTP_AUTHORIZATION")`; if it is `None` return `None`; otherwise look up `find_by_token(bearer_token(header))` (when there is a token) and raise or return `(user, token)`.',
      ],
      references: ['drf-authentication', 'project-bearer-token', 'project-identities', 'http-401'],
      verifiedBy: ['accepts-a-valid-token', 'rejects-an-unknown-token', 'hidden:authentication'],
      // The bearer authentication is attached to the report views by the require-token task.
      requires: ['require-token'],
    },
    {
      id: 'require-token',
      title: 'Require a token on every report endpoint',
      description:
        'Every report view inherits from `AuthenticatedView`. Give it the bearer authentication and a permission that requires an authenticated user.',
      file: 'reports/views.py',
      region: 'report-access',
      acceptance: [
        'A report request without a token returns 401 with `WWW-Authenticate: Bearer`.',
        'Authentication comes first: 401 even for unknown ids or invalid bodies.',
      ],
      concepts: ['authentication_classes', 'permission_classes'],
      hints: [
        'Authentication says who the caller is; a permission must refuse callers that are nobody.',
        '`authentication_classes` lists `BearerTokenAuthentication`; `IsAuthenticated` from `rest_framework.permissions` refuses anonymous requests with 401.',
        '`authentication_classes = [BearerTokenAuthentication]` and `permission_classes = [IsAuthenticated]` (import both).',
      ],
      references: ['drf-authentication', 'drf-permissions', 'http-401'],
      verifiedBy: ['requires-a-token', 'hidden:authentication'],
    },
    {
      id: 'admin-permission',
      title: 'Write the admin permission',
      description: '`IsAdmin.has_permission` lets only admins through.',
      file: 'reports/permissions.py',
      region: 'is-admin',
      acceptance: [
        'Admins pass; employees do not (DRF then answers 403 with the provided message).',
      ],
      concepts: ['Custom permission classes'],
      hints: [
        'A permission answers yes or no for the authenticated caller.',
        '`request.user` is the `Identity`; it has `is_admin`.',
        '`return bool(request.user and request.user.is_admin)`',
      ],
      references: ['drf-permissions', 'project-identities', 'http-403'],
      verifiedBy: ['employee-cannot-approve', 'hidden:authorization'],
      requires: ['authenticate', 'require-token'],
    },
    {
      id: 'list-own',
      title: 'List only the reports the caller may see',
      description: 'Employees get only their own reports; admins get every report (ordered by id).',
      file: 'reports/views.py',
      region: 'list-reports',
      acceptance: ["alice sees reports 1 and 3, never bob's; admin sees all of them."],
      concepts: ['Object ownership', 'Filtering querysets'],
      hints: [
        'The list depends on who is asking: filter it by the caller.',
        '`request.user.is_admin` and `request.user.username`; `.filter(owner=...)` narrows a queryset.',
        'Keep `ExpenseReport.objects.order_by("id")`, and when the caller is no admin add `.filter(owner=request.user.username)`.',
      ],
      references: ['django-querysets', 'project-identities'],
      verifiedBy: [
        'employee-lists-own-reports',
        'admin-sees-all-reports',
        'hidden:object-ownership',
      ],
      requires: ['authenticate', 'require-token'],
    },
    {
      id: 'hide-others',
      title: "Hide other people's reports",
      description:
        'Answer one report to its owner or an admin. Anyone else gets 404, exactly as for a report that does not exist.',
      file: 'reports/views.py',
      region: 'read-report',
      acceptance: ["bob gets 404 for alice's report 1; alice and admin get 200."],
      concepts: ['Object ownership', '404 to hide existence'],
      hints: [
        "403 would tell bob that report 1 exists. Treat someone else's report as missing.",
        'Compare `report.owner` with `request.user.username`, unless `request.user.is_admin`.',
        '`if report is None or not (request.user.is_admin or report.owner == request.user.username):` answer the same 404.',
      ],
      references: ['django-querysets', 'http-404', 'project-identities'],
      verifiedBy: ['employee-reads-own-report', 'hidden:object-ownership'],
      requires: ['authenticate', 'require-token'],
    },
    {
      id: 'owner-from-caller',
      title: 'Own new reports by the caller',
      description:
        'The owner of a new report is the authenticated caller; `owner` in the body (still sent by an old app) is ignored. Validation is provided by `ReportSerializer`.',
      file: 'reports/views.py',
      region: 'create-report',
      acceptance: ['bob creating a report with `"owner": "alice"` gets a report owned by bob.'],
      concepts: ['Never trusting client-supplied identity'],
      hints: [
        "Who owns the report is a fact about the request's credentials, not about its body.",
        '`serializer.save(owner=...)` sets the owner; `request.user.username` is the caller.',
        '`report = serializer.save(owner=request.user.username)`',
      ],
      references: ['drf-serializer-validation', 'http-201', 'project-identities'],
      verifiedBy: ['creates-report', 'hidden:object-ownership', 'hidden:validation'],
      requires: ['authenticate', 'require-token'],
    },
    {
      id: 'admins-approve',
      title: 'Let only admins approve',
      description:
        '`ApproveReportView` is for admins: give it permission classes so employees get 403 for any id, before the report is looked up.',
      file: 'reports/views.py',
      region: 'approve-access',
      acceptance: ['Employees: 403 for every id (their own reports and unknown ids too).'],
      concepts: ['Role-based authorization', 'Combining permissions'],
      hints: [
        'Permissions run before the view method, so a role check there comes before any lookup.',
        'A class attribute `permission_classes` on the view replaces the inherited one: keep `IsAuthenticated` and add `IsAdmin`.',
        '`permission_classes = [IsAuthenticated, IsAdmin]` (import `IsAdmin` from `.permissions`).',
      ],
      references: ['drf-permissions', 'http-403'],
      verifiedBy: ['employee-cannot-approve', 'hidden:authorization'],
      requires: ['authenticate', 'require-token'],
    },
    {
      id: 'record-approver',
      title: 'Record who approved',
      description:
        'The approval logic (404, 409) is provided; `approved_by` must be the admin who approved.',
      file: 'reports/views.py',
      region: 'approve-report',
      acceptance: ['An approved report has `approvedBy` = `admin`.'],
      concepts: ['Identity from credentials'],
      hints: [
        'The approver is the authenticated caller.',
        '`request.user.username`.',
        '`report.approved_by = request.user.username`',
      ],
      references: ['project-identities'],
      verifiedBy: ['admin-approves', 'hidden:business-rules'],
      requires: ['authenticate', 'require-token', 'owner-from-caller', 'admins-approve'],
    },
  ],
  references: [
    DJANGO_TOPICS.authentication,
    DJANGO_TOPICS.permissions,
    DJANGO_TOPICS.apiView,
    DJANGO_TOPICS.querysets,
    DJANGO_TOPICS.serializerValidation,
    ...identityTopics('python'),
    ...HTTP_REFERENCES,
  ],
};

export const source: WebChallengeSource = {
  challenge: {
    id: 'role-based-access-control',
    version: 2,
    title: 'Role-Based Access Control',
    summary:
      'Secure an expense-report API: authenticate bearer tokens, enforce roles and ownership, and answer 401, 403 and 404 where each is correct.',
    difficulty: 'hard',
    category: 'auth',
    estimatedMinutes: 60,
    access: 'free',
    competencies: ['authorization', 'authentication', 'security', 'rest-apis'],
    prerequisiteSkills: [],
    objectives: [
      'Authenticate requests from a bearer token in one place (middleware, interceptor or authentication class).',
      'Tell 401 Unauthorized (who are you?) from 403 Forbidden (you may not do this).',
      "Enforce object ownership so users cannot read other people's data, and hide what they may not see.",
      'Take the owner of new data from the authenticated identity, never from the request body.',
    ],
    learning: {
      primary: [
        'Authenticating every request but the public one in one place, and answering 401 with a Bearer challenge.',
        'Telling 401 (unknown caller) from 403 (known caller, not allowed).',
        "Enforcing ownership: filtering lists, and answering 404 for other people's reports.",
        'Checking the role before anything else for admin-only actions.',
        'Taking the owner and the approver from the authenticated identity, never from the body.',
      ],
      supporting: [
        'Where the framework runs code before the endpoints (middleware, interceptor, authentication class).',
        'How the endpoints read the authenticated user.',
      ],
      provided: [
        'Reading the token out of the Authorization header (BearerToken helpers): parsing strings is not the objective.',
        'The identity store with the three test tokens, and the user type with its role.',
        'Registering the middleware or interceptor (Program.cs, WebConfig) and the public health check.',
        'Input validation of new reports, the repository and the seeded reports.',
        'Django: authenticate_header, which DRF needs to answer 401 instead of 403.',
      ],
      extensions: [
        'Real identity providers, password hashing, JWT signatures and token expiry are not part of this assignment.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: "Finance is moving expense reports into an internal API. A colleague wrote the endpoints, but nothing is secured yet: anyone can read every report, create reports in someone else's name and approve them. Secure the API before it goes live. Identities come from a read-only identity store; in this sandbox they are fixed test tokens (no real identity provider and no real credentials).",
      },
      { kind: 'heading', text: 'Test identities' },
      {
        kind: 'list',
        items: [
          '`test-token-alice`: user `alice`, role `employee`.',
          '`test-token-bob`: user `bob`, role `employee`.',
          '`test-token-admin`: user `admin`, role `admin`.',
          'Seeded reports: 1 (`alice`, submitted), 2 (`bob`, submitted), 3 (`alice`, approved by `admin`).',
        ],
      },
      { kind: 'heading', text: 'Authentication' },
      {
        kind: 'list',
        items: [
          '`GET /api/health` is public. Every other endpoint requires the header `Authorization: Bearer <token>`.',
          'The scheme `Bearer` is case-insensitive (`bearer` works too); the token after one space is case-sensitive.',
          'A missing header, another scheme (for example `Basic`), a header without a scheme, a missing token or an unknown token returns 401 Unauthorized with the header `WWW-Authenticate: Bearer`.',
          'Authentication comes first: an unauthenticated request gets 401 even when the report does not exist or the body is invalid.',
          'Provided: `BearerToken` (`bearer_token` in Django) returns the token of a well-formed `Bearer <token>` header and nothing for any other header. You decide what happens next: look the token up in the identity store, answer 401, or remember the user for the endpoints.',
        ],
      },
      { kind: 'heading', text: 'Authorization' },
      {
        kind: 'list',
        items: [
          '`GET /api/reports`: employees get only their own reports; admins get every report. Ordered by id.',
          "`GET /api/reports/{id}`: the owner and admins get 200. Anyone else gets 404 Not Found, exactly as for a report that does not exist, so ids of other people's reports are not revealed.",
          '`POST /api/reports` with `{ "title", "amountCents" }`: any authenticated user. The owner is always the caller: `owner`, `status`, `approvedBy` or `id` in the body are ignored. New reports are `submitted`. Returns 201 with a `Location` header ending in `/api/reports/{id}` and the report.',
          "`POST /api/reports/{id}/approve`: admins only. Employees get 403 Forbidden, also for their own reports and for ids that do not exist. For an admin: 404 for an unknown report, 409 Conflict if it is already approved, otherwise 200 with the report, now `approved` with `approvedBy` set to the admin's username.",
          'Validation (already implemented): `title` is required, trimmed, at most 100 characters; `amountCents` is an integer from 1 to 1000000. Invalid input returns 400 with `{ "errors": { "<field>": [...] } }`.',
          'A report is `{ "id", "owner", "title", "amountCents", "status", "approvedBy" }`.',
        ],
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance. Visible tests show their requests, headers and expectations; hidden tests report only their category. JSON is compared by value: property order does not matter.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/health',
        summary: 'Health check (public).',
        responses: ['200 OK with { "status": "ok" }'],
      },
      {
        method: 'GET',
        path: '/api/reports',
        summary: 'Reports the caller may see. Header: Authorization: Bearer test-token-alice',
        responses: ['200 OK with an array of reports', '401 Unauthorized'],
      },
      {
        method: 'GET',
        path: '/api/reports/1',
        summary: 'One report (owner or admin).',
        responses: [
          '200 OK with the report',
          '401 Unauthorized',
          "404 Not Found (also for someone else's report)",
        ],
      },
      {
        method: 'POST',
        path: '/api/reports',
        summary: 'Create a report owned by the caller.',
        exampleBody: JSON.stringify({ title: 'Taxi to the airport', amountCents: 4200 }, null, 2),
        responses: [
          '201 Created with Location and the report',
          '400 Bad Request with { "errors": { ... } }',
          '401 Unauthorized',
        ],
      },
      {
        method: 'POST',
        path: '/api/reports/2/approve',
        summary: 'Approve a report (admins only). Header: Authorization: Bearer test-token-admin',
        responses: [
          '200 OK with the approved report',
          '401 Unauthorized',
          '403 Forbidden for employees',
          '404 Not Found',
          '409 Conflict when already approved',
        ],
      },
    ],
    hints: [
      'Authenticate in one place that runs before every report endpoint, and keep the controllers or views for authorization decisions.',
      '401 means the server does not know who you are; 403 means it knows and the answer is no. An unknown token is the first case.',
      'Split the header at the first space, compare the scheme ignoring case, and look the token up exactly as sent.',
      'Django REST Framework answers 403 instead of 401 for unauthenticated requests unless the first authentication class returns a value from `authenticate_header` (provided in this project).',
      'For reads, filter by owner in the query or check the owner before answering; for creates, set the owner from the authenticated user, not from the body.',
    ],
    visibleTests: [
      test(
        'health-is-public',
        'authentication',
        'The health check returns HTTP 200 without a token',
        [http.get('/api/health', { status: 200, json: [json.equals('status', 'ok')] })],
      ),
      test(
        'requires-a-token',
        'authentication',
        'A request without a token returns HTTP 401 with WWW-Authenticate: Bearer',
        [http.get('/api/reports', { status: 401, headers: bearerChallenge })],
      ),
      test(
        'accepts-a-valid-token',
        'authentication',
        'A request with a valid token is let through (HTTP 200)',
        [user.bob(http.get('/api/reports', { status: 200 }))],
      ),
      test(
        'rejects-an-unknown-token',
        'authentication',
        'A request with an unknown token returns HTTP 401 with WWW-Authenticate: Bearer',
        [
          withAuth(
            'Bearer not-a-real-token',
            http.get('/api/reports', { status: 401, headers: bearerChallenge }),
          ),
        ],
      ),
      test(
        'employee-sees-own-reports',
        'authorization',
        'An employee sees only their own reports',
        [
          user.alice(
            http.get('/api/reports', {
              status: 200,
              json: [
                json.contains('', { id: 1, owner: 'alice', title: 'Client dinner' }),
                json.contains('', { id: 3, owner: 'alice', status: 'approved' }),
                json.notContains('', { owner: 'bob' }),
              ],
            }),
          ),
          user.alice(
            http.get('/api/reports/1', {
              status: 200,
              json: [json.equals('owner', 'alice'), json.equals('amountCents', 8450)],
            }),
          ),
        ],
      ),
      test(
        'employee-lists-own-reports',
        'authorization',
        'An employee listing reports gets only their own',
        [
          user.bob(
            http.get('/api/reports', {
              status: 200,
              json: [
                json.contains('', { id: 2, owner: 'bob' }),
                json.notContains('', { owner: 'alice' }),
              ],
            }),
          ),
        ],
      ),
      test(
        'employee-reads-own-report',
        'authorization',
        "An employee can read their own report, and gets HTTP 404 for another employee's",
        [
          user.alice(
            http.get('/api/reports/3', { status: 200, json: [json.equals('owner', 'alice')] }),
          ),
          user.alice(http.get('/api/reports/2', { status: 404 })),
        ],
      ),
      test('admin-sees-all-reports', 'authorization', 'An admin sees every report', [
        user.admin(
          http.get('/api/reports', {
            status: 200,
            json: [
              json.contains('', { id: 1, owner: 'alice' }),
              json.contains('', { id: 2, owner: 'bob' }),
            ],
          }),
        ),
      ]),
      test('creates-report', 'reports', 'Creating a report returns HTTP 201, owned by the caller', [
        user.alice(
          http.post(
            '/api/reports',
            { title: 'Taxi to the airport', amountCents: 4200 },
            {
              status: 201,
              json: [
                json.type('id', 'number'),
                json.equals('owner', 'alice'),
                json.equals('title', 'Taxi to the airport'),
                json.equals('amountCents', 4200),
                json.equals('status', 'submitted'),
              ],
              headers: [{ name: 'Location', matches: '/api/reports/\\d+$' }],
              capture: { id: 'id' },
            },
          ),
        ),
        user.alice(
          http.get('/api/reports/{{id}}', {
            status: 200,
            json: [json.equals('title', 'Taxi to the airport')],
          }),
        ),
      ]),
      test(
        'employee-cannot-approve',
        'authorization',
        'An employee approving a report gets HTTP 403, and nothing changes',
        [
          user.bob(http.post('/api/reports/2/approve', undefined, { status: 403 })),
          user.admin(
            http.get('/api/reports/2', { status: 200, json: [json.equals('status', 'submitted')] }),
          ),
        ],
      ),
      test(
        'admin-approves',
        'reports',
        'An admin approves a submitted report: HTTP 200, approved by admin',
        [
          user.bob(
            http.post(
              '/api/reports',
              { title: 'Parking at client site', amountCents: 1800 },
              { status: 201, capture: { id: 'id' } },
            ),
          ),
          user.admin(
            http.post('/api/reports/{{id}}/approve', undefined, {
              status: 200,
              json: [
                json.equals('status', 'approved'),
                json.equals('approvedBy', 'admin'),
                json.equals('owner', 'bob'),
              ],
            }),
          ),
          user.bob(
            http.get('/api/reports/{{id}}', {
              status: 200,
              json: [json.equals('status', 'approved'), json.equals('approvedBy', 'admin')],
            }),
          ),
        ],
      ),
    ],
  },
  hiddenTests: [
    test(
      'cannot-read-others-reports',
      'object-ownership',
      "hides other people's reports from employees",
      [
        user.alice(
          http.post(
            '/api/reports',
            { title: 'Hotel in Lisbon', amountCents: 31250 },
            { status: 201, capture: { id: 'id' } },
          ),
        ),
        user.bob(http.get('/api/reports/{{id}}', { status: 404 })),
        user.bob(http.get('/api/reports/1', { status: 404 })),
        user.bob(
          http.get('/api/reports', {
            status: 200,
            json: [
              json.contains('', { id: 2, owner: 'bob' }),
              json.notContains('', { title: 'Hotel in Lisbon' }),
              json.notContains('', { owner: 'alice' }),
            ],
          }),
        ),
        user.admin(
          http.get('/api/reports/{{id}}', { status: 200, json: [json.equals('owner', 'alice')] }),
        ),
      ],
    ),
    test(
      'cannot-approve-others-reports',
      'authorization',
      'forbids employees to approve any report, including their own',
      [
        user.alice(
          http.post(
            '/api/reports',
            { title: 'Team lunch', amountCents: 9600 },
            { status: 201, capture: { id: 'id' } },
          ),
        ),
        user.bob(http.post('/api/reports/{{id}}/approve', undefined, { status: 403 })),
        user.alice(http.post('/api/reports/{{id}}/approve', undefined, { status: 403 })),
        user.bob(http.post('/api/reports/999999/approve', undefined, { status: 403 })),
        user.alice(
          http.get('/api/reports/{{id}}', {
            status: 200,
            json: [json.equals('status', 'submitted')],
          }),
        ),
      ],
    ),
    test('body-cannot-forge-owner', 'object-ownership', 'ignores ownership fields in the body', [
      user.bob(
        http.post(
          '/api/reports',
          {
            title: 'Forged lunch',
            amountCents: 1500,
            owner: 'alice',
            status: 'approved',
            approvedBy: 'admin',
            id: 1,
          },
          {
            status: 201,
            json: [json.equals('owner', 'bob'), json.equals('status', 'submitted')],
            capture: { id: 'id' },
          },
        ),
      ),
      user.alice(http.get('/api/reports/{{id}}', { status: 404 })),
      user.bob(
        http.get('/api/reports/{{id}}', {
          status: 200,
          json: [json.equals('owner', 'bob'), json.equals('title', 'Forged lunch')],
        }),
      ),
      user.alice(
        http.get('/api/reports', {
          status: 200,
          json: [json.notContains('', { title: 'Forged lunch' })],
        }),
      ),
      user.alice(
        http.get('/api/reports/1', { status: 200, json: [json.equals('title', 'Client dinner')] }),
      ),
    ]),
    test(
      'authorization-header-variants',
      'authentication',
      'accepts only a well-formed bearer token',
      [
        withAuth(
          'test-token-alice',
          http.get('/api/reports', { status: 401, headers: bearerChallenge }),
        ),
        withAuth('Bearer', http.get('/api/reports', { status: 401 })),
        withAuth(
          'Bearer test-token-mallory',
          http.get('/api/reports', { status: 401, headers: bearerChallenge }),
        ),
        withAuth('Basic dGVzdDp0ZXN0', http.get('/api/reports', { status: 401 })),
        withAuth('Bearer TEST-TOKEN-ALICE', http.get('/api/reports', { status: 401 })),
        withAuth(
          'bearer test-token-alice',
          http.get('/api/reports', {
            status: 200,
            json: [json.contains('', { id: 1, owner: 'alice' })],
          }),
        ),
      ],
    ),
    test(
      'authentication-comes-first',
      'authentication',
      'answers 401 before looking at ids, roles or bodies',
      [
        http.get('/api/reports/1', { status: 401 }),
        http.get('/api/reports/999999', { status: 401 }),
        http.post('/api/reports', { title: 'No token', amountCents: 100 }, { status: 401 }),
        http.post('/api/reports', { title: '' }, { status: 401 }),
        http.post('/api/reports/2/approve', undefined, { status: 401, headers: bearerChallenge }),
        withAuth(
          'Bearer test-token-mallory',
          http.post('/api/reports/2/approve', undefined, { status: 401 }),
        ),
        user.admin(
          http.get('/api/reports', {
            status: 200,
            json: [
              json.notContains('', { title: 'No token' }),
              json.contains('', { id: 2, status: 'submitted' }),
            ],
          }),
        ),
      ],
    ),
    test('approval-rules', 'business-rules', 'handles unknown and already approved reports', [
      user.admin(http.post('/api/reports/3/approve', undefined, { status: 409 })),
      user.admin(http.post('/api/reports/999999/approve', undefined, { status: 404 })),
      user.admin(http.get('/api/reports/999999', { status: 404 })),
      user.admin(
        http.get('/api/reports/3', {
          status: 200,
          json: [json.equals('status', 'approved'), json.equals('approvedBy', 'admin')],
        }),
      ),
    ]),
    test('create-validation', 'validation', 'validates new reports', [
      user.alice(
        http.post(
          '/api/reports',
          { title: '   ', amountCents: 100 },
          { status: 400, json: [json.exists('errors.title')] },
        ),
      ),
      user.alice(
        http.post(
          '/api/reports',
          { title: 'Snacks', amountCents: 0 },
          { status: 400, json: [json.exists('errors.amountCents')] },
        ),
      ),
      user.alice(
        http.post(
          '/api/reports',
          { title: 'x'.repeat(101), amountCents: 100 },
          { status: 400, json: [json.exists('errors.title')] },
        ),
      ),
      user.alice(
        http.post(
          '/api/reports',
          { title: '  Printer paper  ', amountCents: 1_000_000 },
          {
            status: 201,
            json: [json.equals('title', 'Printer paper'), json.equals('owner', 'alice')],
          },
        ),
      ),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'aspnetcore',
      status: 'available',
      runtime: '.NET 10 · ASP.NET Core 10 (controllers)',
      database: 'in-memory',
      editable: ['Security/BearerTokenMiddleware.cs', 'Controllers/ReportsController.cs'],
      configuration: ['ExpenseApi.csproj', 'Program.cs'],
      entryFile: 'Security/BearerTokenMiddleware.cs',
      guide: guide('csharp'),
    }),
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 (Spring MVC)',
      database: 'in-memory',
      editable: [
        'src/main/java/com/pracstack/expenses/security/BearerTokenInterceptor.java',
        'src/main/java/com/pracstack/expenses/web/ReportController.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/expenses/ExpenseApplication.java',
        'src/main/java/com/pracstack/expenses/config/WebConfig.java',
      ],
      entryFile: 'src/main/java/com/pracstack/expenses/security/BearerTokenInterceptor.java',
      spring: { mainClass: 'com.pracstack.expenses.ExpenseApplication', librarySet: 'core' },
      guide: guide('java'),
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'sqlite',
      editable: ['reports/authentication.py', 'reports/permissions.py', 'reports/views.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'reports/__init__.py',
        'reports/apps.py',
        'reports/urls.py',
        'reports/migrations/__init__.py',
        'reports/migrations/0001_initial.py',
        'fixtures/seed.json',
      ],
      entryFile: 'reports/authentication.py',
      guide: DJANGO_GUIDE,
    }),
  ],
};

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'aspnetcore'),
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
