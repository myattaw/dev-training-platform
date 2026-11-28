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
 * Implement Consistent Error Handling: an inventory API whose services throw
 * on purpose (not found, conflict, invalid input) and whose supplier
 * integration fails. The learner writes ONE central handler per framework
 * (IExceptionHandler, @RestControllerAdvice, DRF EXCEPTION_HANDLER) that
 * answers every error in the documented format and never leaks internals.
 * Hidden tests compare whole error bodies, so any extra field (stack trace,
 * exception type, internal message) fails them.
 */
const dir = challengeDir(import.meta.url);

const INTERNAL = { error: { code: 'internal', message: 'An unexpected error occurred.' } };
const UNREADABLE = {
  error: { code: 'validation_failed', message: 'The request body could not be read.', fields: {} },
};
const notFound = (sku: string) => ({
  error: { code: 'not_found', message: `Item ${sku} was not found.` },
});
const conflict = (message: string) => ({ error: { code: 'conflict', message } });

export const source: WebChallengeSource = {
  challenge: {
    id: 'consistent-error-handling',
    version: 2,
    title: 'Implement Consistent Error Handling',
    summary:
      'An inventory API leaks stack traces and answers every failure differently. Add one central error handler that maps each failure to the documented format and status code, and never reveals internals.',
    difficulty: 'medium',
    category: 'backend',
    estimatedMinutes: 45,
    access: 'free',
    competencies: ['error-handling', 'rest-apis', 'security'],
    prerequisiteSkills: [],
    objectives: [
      'Handle errors in one central place instead of in every controller or view.',
      'Map domain failures to 400, 404, 409 and 500 with a consistent JSON error format.',
      'Turn framework errors (unreadable request bodies, unknown routes) into the right responses.',
      'Keep stack traces, exception types and internal messages on the server, out of responses.',
    ],
    learning: {
      primary: [
        'One central error handler that maps each exception type to a status, a code and a message.',
        'Turning framework errors (unreadable bodies, unknown routes) into the right responses.',
        'Keeping exception messages, types and stack traces out of responses, and logging them instead.',
      ],
      supporting: [
        'The framework hook for central handling (IExceptionHandler, @RestControllerAdvice, DRF EXCEPTION_HANDLER).',
        'Logging on the server.',
      ],
      provided: [
        'The inventory services, controllers or views, storage and seed data (they already throw the right exceptions).',
        'The domain exception types and their client-safe messages.',
        'A small helper that builds the documented error body (ApiErrors / error_response).',
        'Project setup, startup and the wiring that calls your handler.',
      ],
      extensions: ['Problem Details (RFC 9457) responses are not part of this assignment.'],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'A warehouse team runs a small inventory API: items with a `sku`, a `name` and a `quantity` in stock. The services already enforce the rules and throw on purpose when something is wrong, and controllers or views never catch anything. The only error handling is a temporary debugging handler that answers 500 for everything and shows exception messages, types and stack traces to any client. The front-end team needs one predictable error format, and the security review requires that internals never leave the server.',
      },
      {
        kind: 'paragraph',
        text: 'Replace the debugging handler with one central error-handling mechanism: the exception handler in `Errors/` (ASP.NET Core), the `@RestControllerAdvice` class (Spring Boot), or the function configured as DRF `EXCEPTION_HANDLER` (Django). You only edit the highlighted editable regions of those files; the services, controllers and views are provided and read-only. A provided helper (`ApiErrors` / `error_response`) builds the error body, so you decide only the status, code and message. The Tasks tab lists each step with hints.',
      },
      { kind: 'heading', text: 'Error format' },
      {
        kind: 'paragraph',
        text: 'Every error response has the JSON body `{ "error": { "code": "...", "message": "..." } }` and nothing else. Only `validation_failed` adds a third property, `fields`: an object mapping field names to lists of messages.',
      },
      {
        kind: 'list',
        items: [
          'Invalid input (`InvalidInputException` / `InvalidInputError`): 400, code `validation_failed`, the exception message, and `fields` from the exception.',
          'A request body that cannot be read (malformed JSON, or a value the framework cannot convert, such as text where a number is expected): 400, code `validation_failed`, message `The request body could not be read.`, and `fields` set to `{}`. Django checks types in the service, so there a wrong type is reported like other invalid input.',
          'An unknown item (`NotFoundException` / `NotFoundError`): 404, code `not_found`, and the exception message.',
          'A conflict (`ConflictException` / `ConflictError`), such as reserving more units than are in stock or creating a SKU that exists: 409, code `conflict`, and the exception message.',
          'Anything else is unexpected: 500, code `internal`, and exactly the message `An unexpected error occurred.`. Log the exception on the server instead.',
          'The messages of the not-found, conflict and invalid-input exceptions are written for clients and are safe to return. Never return any other exception message, an exception type name, a stack trace or a file path.',
          'Requests the framework rejects before your code runs (an unknown route, an unsupported method) keep their status code (404, 405), never 500, and must not reveal internals; using the error format for them is optional.',
          'Successful responses must not change.',
        ],
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance. Visible tests show their requests and expectations; hidden tests check edge cases and report only their category. Hidden tests compare whole error bodies, so an extra property fails them. JSON is compared by value: property order does not matter.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/items',
        summary: 'All items, ordered by SKU.',
        responses: ['200 OK with an array of { sku, name, quantity }'],
      },
      {
        method: 'GET',
        path: '/api/items/KBD-101',
        summary: 'One item.',
        responses: ['200 OK with the item', '404 not_found'],
      },
      {
        method: 'POST',
        path: '/api/items',
        summary:
          'Create an item. sku: three capital letters, a dash and three digits; name: 1-80 characters; quantity: a whole number from 0 to 10000.',
        exampleBody: JSON.stringify(
          { sku: 'DSK-404', name: 'Standing desk', quantity: 12 },
          null,
          2,
        ),
        responses: [
          '201 Created with Location and the item',
          '400 validation_failed with fields',
          '409 conflict when the SKU exists',
        ],
      },
      {
        method: 'POST',
        path: '/api/items/MON-202/reservations',
        summary:
          'Reserve units: quantity is a whole number of at least 1. Returns the updated item.',
        exampleBody: JSON.stringify({ quantity: 2 }, null, 2),
        responses: [
          '200 OK with the item',
          '400 validation_failed',
          '404 not_found',
          '409 conflict when not enough units are in stock',
        ],
      },
      {
        method: 'GET',
        path: '/api/items/CBL-303/supplier-quote',
        summary:
          'Asks the supplier for a quote. The supplier gateway is offline in this environment, so this always fails unexpectedly for an existing item.',
        responses: ['500 internal', '404 not_found'],
      },
    ],
    hints: [
      'Map each exception type to a status, a code and a message in one place; let everything else fall through to `internal`.',
      'Unreadable bodies never reach your controller or view: ASP.NET Core answers them through `ApiBehaviorOptions.InvalidModelStateResponseFactory`, Spring throws `HttpMessageNotReadableException`, and DRF raises `ParseError`.',
      'In Spring, a catch-all `@ExceptionHandler(Exception.class)` also receives framework errors such as `NoResourceFoundException` (unknown route); those implement `ErrorResponse` and carry their own status.',
      'Log the full exception for unexpected errors: the details belong in the server log, not in the response.',
    ],
    visibleTests: [
      test('lists-items', 'reading', 'Listing items still returns HTTP 200 with the stock', [
        http.get('/api/items', {
          status: 200,
          json: [json.contains('', { sku: 'KBD-101', name: 'Mechanical keyboard', quantity: 25 })],
        }),
      ]),
      test(
        'unknown-item',
        'not-found',
        'An unknown item returns HTTP 404 with code not_found and its message',
        [
          http.get('/api/items/ZZZ-999', {
            status: 404,
            json: [
              json.equals('error.code', 'not_found'),
              json.equals('error.message', 'Item ZZZ-999 was not found.'),
            ],
          }),
        ],
      ),
      test(
        'invalid-item',
        'validation',
        'Invalid input returns HTTP 400 validation_failed with every invalid field',
        [
          http.post(
            '/api/items',
            { sku: 'keyboard', name: '', quantity: -1 },
            {
              status: 400,
              json: [
                json.equals('error.code', 'validation_failed'),
                json.equals('error.message', 'One or more fields are invalid.'),
                json.exists('error.fields.sku'),
                json.exists('error.fields.name'),
                json.exists('error.fields.quantity'),
              ],
            },
          ),
        ],
      ),
      test(
        'over-reservation',
        'conflict',
        'Reserving more than is in stock returns HTTP 409 conflict',
        [
          http.post(
            '/api/items/MON-202/reservations',
            { quantity: 1000 },
            {
              status: 409,
              json: [
                json.equals('error.code', 'conflict'),
                json.equals('error.message', 'Only 8 units of MON-202 are in stock.'),
              ],
            },
          ),
        ],
      ),
      test(
        'unexpected-error',
        'internal',
        'An unexpected failure returns HTTP 500 internal with only the generic message',
        [
          http.get('/api/items/KBD-101/supplier-quote', {
            status: 500,
            json: [
              json.equals('error.code', 'internal'),
              json.equals('error.message', 'An unexpected error occurred.'),
            ],
          }),
        ],
      ),
      test(
        'malformed-json',
        'validation',
        'A body that is not valid JSON returns HTTP 400 validation_failed with no field errors',
        [
          http.post('/api/items', '{"sku": "LMP-', {
            status: 400,
            json: [
              json.equals('', {
                error: {
                  code: 'validation_failed',
                  message: 'The request body could not be read.',
                  fields: {},
                },
              }),
            ],
          }),
        ],
      ),
      test(
        'unknown-route',
        'routing',
        'An unknown route keeps HTTP 404 and an unsupported method keeps HTTP 405',
        [
          http.get('/api/suppliers', { status: 404 }),
          http.delete('/api/items/MON-202', { status: 405 }),
        ],
      ),
    ],
  },
  hiddenTests: [
    test(
      'internal-reveals-nothing',
      'no-leaks',
      'an unexpected error reveals nothing but the generic message',
      [
        http.get('/api/items/CBL-303/supplier-quote', {
          status: 500,
          json: [json.equals('', INTERNAL)],
        }),
      ],
    ),
    test('not-found-body', 'not-found', 'every not-found error has exactly the documented body', [
      http.get('/api/items/NOP-404', { status: 404, json: [json.equals('', notFound('NOP-404'))] }),
      http.post(
        '/api/items/NOP-405/reservations',
        { quantity: 1 },
        { status: 404, json: [json.equals('', notFound('NOP-405'))] },
      ),
      http.get('/api/items/NOP-406/supplier-quote', {
        status: 404,
        json: [json.equals('', notFound('NOP-406'))],
      }),
    ]),
    test('conflict-body', 'conflict', 'conflicts have exactly the documented body', [
      http.post(
        '/api/items',
        { sku: 'CAM-501', name: 'Webcam', quantity: 3 },
        {
          status: 201,
          json: [json.equals('', { sku: 'CAM-501', name: 'Webcam', quantity: 3 })],
        },
      ),
      http.post(
        '/api/items/CAM-501/reservations',
        { quantity: 4 },
        { status: 409, json: [json.equals('', conflict('Only 3 units of CAM-501 are in stock.'))] },
      ),
      http.post(
        '/api/items/CAM-501/reservations',
        { quantity: 3 },
        { status: 200, json: [json.equals('quantity', 0)] },
      ),
      http.post(
        '/api/items/CAM-501/reservations',
        { quantity: 1 },
        { status: 409, json: [json.equals('', conflict('Only 0 units of CAM-501 are in stock.'))] },
      ),
      http.post(
        '/api/items',
        { sku: 'CAM-501', name: 'Another webcam', quantity: 9 },
        { status: 409, json: [json.equals('', conflict('Item CAM-501 already exists.'))] },
      ),
    ]),
    test('validation-body', 'validation', 'validation errors have exactly the documented body', [
      http.post(
        '/api/items',
        { sku: 'abc-123', name: 'Desk lamp', quantity: 5 },
        {
          status: 400,
          json: [
            json.equals('', {
              error: {
                code: 'validation_failed',
                message: 'One or more fields are invalid.',
                fields: { sku: ['SKU must look like ABC-123.'] },
              },
            }),
          ],
        },
      ),
      http.post(
        '/api/items/KBD-101/reservations',
        { quantity: 0 },
        {
          status: 400,
          json: [
            json.equals('', {
              error: {
                code: 'validation_failed',
                message: 'One or more fields are invalid.',
                fields: { quantity: ['Quantity must be a whole number of at least 1.'] },
              },
            }),
          ],
        },
      ),
    ]),
    test('validation-every-field', 'validation', 'lists every missing field', [
      http.post(
        '/api/items',
        {},
        {
          status: 400,
          json: [
            json.equals('error.code', 'validation_failed'),
            json.exists('error.fields.sku'),
            json.exists('error.fields.name'),
            json.exists('error.fields.quantity'),
          ],
        },
      ),
      http.post(
        '/api/items/KBD-101/reservations',
        {},
        {
          status: 400,
          json: [
            json.equals('error.code', 'validation_failed'),
            json.exists('error.fields.quantity'),
          ],
        },
      ),
    ]),
    test(
      'unreadable-body',
      'validation',
      'answers malformed JSON with validation_failed and no parser details',
      [
        http.post('/api/items', '{"sku": "BAD', {
          status: 400,
          json: [json.equals('', UNREADABLE)],
        }),
        http.post('/api/items/KBD-101/reservations', '{"quantity": ', {
          status: 400,
          json: [json.equals('', UNREADABLE)],
        }),
      ],
    ),
    test('wrong-type', 'validation', 'answers a value of the wrong type with validation_failed', [
      http.post(
        '/api/items/KBD-101/reservations',
        { quantity: 'two' },
        {
          status: 400,
          json: [
            json.equals('error.code', 'validation_failed'),
            json.type('error.message', 'string'),
            json.type('error.fields', 'object'),
          ],
        },
      ),
      http.get('/api/items/KBD-101', { status: 200, json: [json.equals('quantity', 25)] }),
    ]),
    test(
      'framework-errors',
      'routing',
      'unknown routes and unsupported methods keep their status',
      [
        http.get('/api/warehouses', { status: 404 }),
        http.get('/api/items/KBD-101/history', { status: 404 }),
        http.delete('/api/items/KBD-101', { status: 405 }),
      ],
    ),
    test('success-unchanged', 'success', 'successful requests still work', [
      http.post(
        '/api/items',
        { sku: 'DSK-404', name: '  Standing desk ', quantity: 12 },
        {
          status: 201,
          json: [json.equals('', { sku: 'DSK-404', name: 'Standing desk', quantity: 12 })],
          headers: [{ name: 'Location', matches: '/api/items/DSK-404$' }],
        },
      ),
      http.post(
        '/api/items/DSK-404/reservations',
        { quantity: 5 },
        {
          status: 200,
          json: [json.equals('', { sku: 'DSK-404', name: 'Standing desk', quantity: 7 })],
        },
      ),
      http.get('/api/items/DSK-404', { status: 200, json: [json.equals('quantity', 7)] }),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'aspnetcore',
      status: 'available',
      runtime: '.NET 10 · ASP.NET Core 10 (controllers)',
      database: 'in-memory',
      editable: ['Errors/ErrorHandling.cs', 'Errors/ApiExceptionHandler.cs'],
      configuration: ['InventoryApi.csproj', 'Program.cs'],
      entryFile: 'Errors/ErrorHandling.cs',
      // Checks the debugging middleware is gone, whatever the handler answers yet.
      taskTests: [
        test(
          'debug-details-removed',
          'no-leaks',
          'An unexpected failure no longer shows the exception type or stack trace',
          [
            http.get('/api/items/KBD-101/supplier-quote', {
              status: 500,
              json: [json.absent('exception'), json.absent('stackTrace')],
            }),
          ],
        ),
      ],
      guide: guide('aspnetcore'),
    }),
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 (Spring MVC)',
      database: 'in-memory',
      editable: ['src/main/java/com/pracstack/inventory/web/ApiExceptionHandler.java'],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/inventory/InventoryApplication.java',
      ],
      entryFile: 'src/main/java/com/pracstack/inventory/web/ApiExceptionHandler.java',
      spring: { mainClass: 'com.pracstack.inventory.InventoryApplication', librarySet: 'core' },
      guide: guide('spring-boot'),
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'sqlite',
      editable: ['inventory/exceptions.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'inventory/__init__.py',
        'inventory/apps.py',
        'inventory/urls.py',
        'inventory/migrations/__init__.py',
        'inventory/migrations/0001_initial.py',
        'fixtures/seed.json',
      ],
      entryFile: 'inventory/exceptions.py',
      guide: guide('django'),
    }),
  ],
};

type Fw = 'aspnetcore' | 'spring-boot' | 'django';

function guide(fw: Fw): WebImplementationGuide {
  const pick = <T>(values: Readonly<Record<Fw, T>>): T => values[fw];
  const handler = pick({
    aspnetcore: { file: 'Errors/ApiExceptionHandler.cs', region: 'handler' },
    'spring-boot': {
      file: 'src/main/java/com/pracstack/inventory/web/ApiExceptionHandler.java',
      region: 'handlers',
    },
    django: { file: 'inventory/exceptions.py', region: 'handler' },
  });
  const mapDomain: WebTask = {
    id: 'map-domain',
    title: 'Map the domain exceptions',
    description: pick({
      aspnetcore:
        'In `TryHandleAsync`, answer `InvalidInputException` (400 `validation_failed` with its fields), `NotFoundException` (404 `not_found`) and `ConflictException` (409 `conflict`) with their own messages, write the body and return `true`.',
      'spring-boot':
        'Add one `@ExceptionHandler` method each for `InvalidInputException` (400 `validation_failed` with its fields), `NotFoundException` (404 `not_found`) and `ConflictException` (409 `conflict`), using their own messages.',
      django:
        'In `api_exception_handler`, answer `InvalidInputError` (400 `validation_failed` with its fields), `NotFoundError` (404 `not_found`) and `ConflictError` (409 `conflict`) with their own messages.',
    }),
    ...handler,
    acceptance: [
      '`GET /api/items/ZZZ-999` returns 404 with exactly `{ "error": { "code": "not_found", "message": "Item ZZZ-999 was not found." } }`.',
      'Invalid input returns 400 `validation_failed` with the exception message and its `fields`.',
      'Reserving more than is in stock returns 409 `conflict` with the exception message.',
    ],
    concepts: [
      'Central exception handling',
      'Mapping exceptions to status codes',
      'A consistent error format',
    ],
    hints: [
      'Each of the three exception types the services throw on purpose has one status, one code and a message that is safe to return as it is.',
      pick({
        aspnetcore:
          'Use a `switch` expression on `exception` with type patterns; `ApiErrors.Of(code, message)` and `ApiErrors.Of(code, message, fields)` build the bodies. Set `httpContext.Response.StatusCode`, then `await httpContext.Response.WriteAsJsonAsync(body, cancellationToken)` (the method must become `async`).',
        'spring-boot':
          '`@ExceptionHandler(NotFoundException.class)` on a method taking the exception; `ApiErrors.response(HttpStatus.NOT_FOUND, "not_found", ex.getMessage())` builds the response. `InvalidInputException.fields()` gives the fields.',
        django:
          '`isinstance(exc, NotFoundError)` and friends; `error_response(404, "not_found", str(exc))` builds the response; `exc.fields` holds an `InvalidInputError`\'s fields.',
      }),
      pick({
        aspnetcore:
          '`var (status, body) = exception switch { NotFoundException e => (StatusCodes.Status404NotFound, ApiErrors.Of("not_found", e.Message)), ... };`',
        'spring-boot':
          '`@ExceptionHandler(ConflictException.class) public ResponseEntity<Map<String, Object>> conflict(ConflictException ex) { return ApiErrors.response(HttpStatus.CONFLICT, "conflict", ex.getMessage()); }`',
        django:
          '`if isinstance(exc, ConflictError): return error_response(409, "conflict", str(exc))` (and the same shape for the other two).',
      }),
    ],
    references: [
      pick({
        aspnetcore: 'aspnet-exception-handler',
        'spring-boot': 'spring-exception-handler',
        django: 'drf-exception-handler',
      }),
      'project-domain-errors',
      'project-error-builder',
      'http-404',
      'http-409',
    ],
    verifiedBy: [
      'unknown-item',
      'invalid-item',
      'over-reservation',
      'hidden:not-found',
      'hidden:conflict',
    ],
  };
  const hideInternal: WebTask = {
    id: 'hide-internal',
    title: 'Hide unexpected errors',
    description:
      'Answer every other exception with 500 and exactly `{ "error": { "code": "internal", "message": "An unexpected error occurred." } }`, and log the exception on the server. The supplier quote endpoint fails this way.',
    ...handler,
    acceptance: [
      '`GET /api/items/KBD-101/supplier-quote` returns 500 with exactly the generic body: no exception message, type name or stack trace.',
      'The exception is written to the server log (visible in the Output tab after Run tests).',
    ],
    concepts: ['Not leaking internals', 'Logging on the server'],
    hints: [
      'Anything that is not one of the documented exceptions is a bug or an outage: the client learns only that something went wrong; the details go to the log.',
      pick({
        aspnetcore:
          'The `_` arm of the switch is the fallback. The injected `logger` has `LogError(exception, "message")`.',
        'spring-boot':
          '`@ExceptionHandler(Exception.class)` catches everything the more specific handlers do not. `LoggerFactory.getLogger(ApiExceptionHandler.class)` gives a logger with `error("message", ex)`.',
        django:
          'The last statement of the function handles everything left. `logging.getLogger(__name__).error("message", exc_info=exc)` logs it. Returning `None` would let Django answer with its own HTML page: return the error body instead.',
      }),
      pick({
        aspnetcore:
          '`_ => (StatusCodes.Status500InternalServerError, ApiErrors.Of("internal", "An unexpected error occurred."))`, and log when the status is 500.',
        'spring-boot':
          '`log.error("Unhandled exception", ex); return ApiErrors.response(HttpStatus.INTERNAL_SERVER_ERROR, "internal", "An unexpected error occurred.");`',
        django:
          '`logger.error("Unhandled exception", exc_info=exc)` then `return error_response(500, "internal", "An unexpected error occurred.")`.',
      }),
    ],
    references: [
      pick({
        aspnetcore: 'aspnet-exception-handler',
        'spring-boot': 'spring-exception-handler',
        django: 'drf-exception-handler',
      }),
      'error-logging',
      'http-500',
    ],
    verifiedBy: ['unexpected-error', 'hidden:no-leaks'],
  };
  const unreadable = (where: { file: string; region: string }): WebTask => ({
    id: 'unreadable-body',
    title: 'Answer unreadable request bodies',
    description: pick({
      aspnetcore:
        'A body that is not valid JSON (or has a value of the wrong type) never reaches a controller: `[ApiController]` answers it first. Make that answer 400 with exactly `{ "error": { "code": "validation_failed", "message": "The request body could not be read.", "fields": {} } }`.',
      'spring-boot':
        'A body that is not valid JSON (or has a value of the wrong type) makes Spring throw before the controller runs. Answer it with 400 and exactly `{ "error": { "code": "validation_failed", "message": "The request body could not be read.", "fields": {} } }`.',
      django:
        'A body that is not valid JSON makes DRF raise a parse error when the view reads it. Answer it with 400 and exactly `{ "error": { "code": "validation_failed", "message": "The request body could not be read.", "fields": {} } }`.',
    }),
    ...where,
    acceptance: [
      '`POST /api/items` with `{"sku": "BAD` returns 400 with exactly the body above (no parser message).',
      '`{"quantity": "two"}` returns 400 `validation_failed` and changes nothing.',
    ],
    concepts: ['Framework errors before your code runs', 'Not leaking parser details'],
    hints: [
      'This error is raised by the framework, not by the services, and its own message names internal classes. Find the framework exception (or hook) for it.',
      pick({
        aspnetcore:
          'Configure `ApiBehaviorOptions.InvalidModelStateResponseFactory` in `AddApiErrorHandling` (it needs `using Microsoft.AspNetCore.Mvc;`).',
        'spring-boot':
          'Spring throws `HttpMessageNotReadableException` (package `org.springframework.http.converter`): give it its own `@ExceptionHandler`.',
        django: 'DRF raises `rest_framework.exceptions.ParseError`.',
      }),
      pick({
        aspnetcore:
          '`services.Configure<ApiBehaviorOptions>(o => o.InvalidModelStateResponseFactory = _ => new BadRequestObjectResult(ApiErrors.Of("validation_failed", "The request body could not be read.", new Dictionary<string, string[]>())));`',
        'spring-boot':
          '`return ApiErrors.response(HttpStatus.BAD_REQUEST, "validation_failed", "The request body could not be read.", Map.of());`',
        django:
          '`if isinstance(exc, exceptions.ParseError): return error_response(400, "validation_failed", "The request body could not be read.", {})`',
      }),
    ],
    references: [
      pick({
        aspnetcore: 'aspnet-invalid-model-state',
        'spring-boot': 'spring-exception-handler',
        django: 'drf-exception-handler',
      }),
      'project-error-builder',
      'http-400',
    ],
    verifiedBy: ['malformed-json', 'hidden:validation'],
  });
  const frameworkErrors: WebTask = {
    id: 'framework-errors',
    title: "Keep the framework's own client errors",
    description: pick({
      aspnetcore: '',
      'spring-boot':
        'An unknown route or an unsupported method also reaches your catch-all handler. It must keep its status (404, 405), not become a 500, and not reveal internals.',
      django:
        'An unknown item URL, an unsupported method and other DRF client errors also reach your handler. They must keep their status (404, 405), not become a 500, and not reveal internals.',
    }),
    ...handler,
    acceptance: [
      '`GET /api/warehouses` and `GET /api/items/KBD-101/history` return 404.',
      '`DELETE /api/items/KBD-101` returns 405.',
    ],
    concepts: ['Framework exceptions', 'Catch-all handlers'],
    hints: [
      "A catch-all handler receives the framework's own client errors too. Recognize them and keep the status they already carry.",
      pick({
        aspnetcore: '',
        'spring-boot':
          "Spring's framework exceptions (such as `NoResourceFoundException`, `HttpRequestMethodNotSupportedException`) implement `org.springframework.web.ErrorResponse`, which has `getStatusCode()`.",
        django:
          "DRF's client errors are `exceptions.APIException` subclasses with a `status_code` below 500; an unknown object is `Http404` or `exceptions.NotFound`.",
      }),
      pick({
        aspnetcore: '',
        'spring-boot':
          'In the catch-all: `if (ex instanceof ErrorResponse framework && framework.getStatusCode().is4xxClientError()) return ApiErrors.response(framework.getStatusCode(), ...);` before the 500.',
        django:
          '`if isinstance(exc, exceptions.APIException) and exc.status_code < 500: return error_response(exc.status_code, ...)` before the 500 (handle `Http404` with 404).',
      }),
    ],
    references: [
      pick({
        aspnetcore: 'aspnet-exception-handler',
        'spring-boot': 'spring-framework-errors',
        django: 'drf-exception-handler',
      }),
      'http-404',
    ],
    verifiedBy: ['unknown-route', 'hidden:routing'],
  };
  const tasks: WebTask[] = pick({
    aspnetcore: [
      {
        id: 'remove-debug-middleware',
        title: 'Replace the debugging middleware',
        description:
          'In `UseApiErrorHandling`, remove the temporary middleware that shows exception details, and use the exception-handler middleware instead (`app.UseExceptionHandler()`). Routing already answers unknown routes (404) and unsupported methods (405) itself.',
        file: 'Errors/ErrorHandling.cs',
        region: 'use-middleware',
        acceptance: [
          'No response contains an exception message, type name or stack trace.',
          'Unknown routes return 404 and unsupported methods 405, as before.',
        ],
        concepts: ['Middleware order', 'Exception-handler middleware'],
        hints: [
          'The temporary middleware catches every exception before your handler can. Errors should flow to one central handler instead.',
          '`app.UseExceptionHandler()` sends exceptions to the registered `IExceptionHandler`s.',
          'Replace the whole `app.Use(async (context, next) => { ... });` block with `app.UseExceptionHandler();` and keep `return app;`.',
        ],
        references: ['aspnet-middleware', 'aspnet-exception-handler'],
        verifiedBy: ['debug-details-removed', 'hidden:no-leaks', 'hidden:routing'],
      },
      {
        ...unreadable({ file: 'Errors/ErrorHandling.cs', region: 'add-services' }),
        title: 'Register the handler and answer unreadable bodies',
        description:
          'In `AddApiErrorHandling`, register `ApiExceptionHandler` (and the problem-details services `UseExceptionHandler` needs), and make `[ApiController]`\'s automatic answer to unreadable bodies (invalid JSON, wrong value types) use exactly `{ "error": { "code": "validation_failed", "message": "The request body could not be read.", "fields": {} } }`.',
        hints: [
          'The handler only runs when it is registered as a service. Unreadable bodies never reach it: `[ApiController]` answers them before the action, so they need their own hook.',
          '`services.AddExceptionHandler<ApiExceptionHandler>()` and `services.AddProblemDetails()`; `ApiBehaviorOptions.InvalidModelStateResponseFactory` decides the automatic 400 (add `using Microsoft.AspNetCore.Mvc;`).',
          '`services.Configure<ApiBehaviorOptions>(o => o.InvalidModelStateResponseFactory = _ => new BadRequestObjectResult(ApiErrors.Of("validation_failed", "The request body could not be read.", new Dictionary<string, string[]>())));`',
        ],
        references: [
          'aspnet-exception-handler',
          'aspnet-invalid-model-state',
          'aspnet-dependency-injection',
          'project-error-builder',
          'http-400',
        ],
        verifiedBy: ['malformed-json', 'hidden:validation'],
      },
      // The handler runs only once it is registered and the debug middleware is gone.
      { ...mapDomain, requires: ['remove-debug-middleware', 'unreadable-body'] },
      { ...hideInternal, requires: ['remove-debug-middleware', 'unreadable-body'] },
    ],
    'spring-boot': [mapDomain, unreadable(handler), frameworkErrors, hideInternal],
    django: [mapDomain, unreadable(handler), frameworkErrors, hideInternal],
  });
  const references: WebReferenceTopic[] = [
    ...pick<WebReferenceTopic[]>({
      aspnetcore: [
        ASPNET_TOPICS.exceptionHandler,
        ASPNET_TOPICS.invalidModelState,
        ASPNET_TOPICS.middleware,
        ASPNET_TOPICS.dependencyInjection,
        ASPNET_TOPICS.switchExpression,
      ],
      'spring-boot': [
        SPRING_TOPICS.exceptionHandler,
        SPRING_TOPICS.httpStatus,
        {
          id: 'spring-framework-errors',
          title: "Spring MVC's own exceptions: ErrorResponse",
          source: 'framework',
          section: 'Errors',
          summary:
            'Exceptions Spring MVC raises itself (unknown route: `NoResourceFoundException`; unsupported method: `HttpRequestMethodNotSupportedException`; …) implement `ErrorResponse`, whose `getStatusCode()` is the status they should keep. A catch-all `@ExceptionHandler(Exception.class)` receives them too.',
          signatures: [
            'HttpStatusCode ErrorResponse.getStatusCode()',
            'boolean HttpStatusCode.is4xxClientError()',
          ],
          docUrl:
            'https://docs.spring.io/spring-framework/docs/current/javadoc-api/org/springframework/web/ErrorResponse.html',
        },
      ],
      django: [DJANGO_TOPICS.exceptionHandler, DJANGO_TOPICS.response],
    }),
    {
      id: 'project-domain-errors',
      title: pick({
        aspnetcore: 'Domain exceptions (Errors/DomainExceptions.cs)',
        'spring-boot': 'Domain exceptions (errors/*.java)',
        django: 'Domain errors (inventory/errors.py)',
      }),
      source: 'project',
      section: 'Project code',
      summary:
        'What the services throw on purpose. Their messages are written for clients and safe to return; any other exception is unexpected and its message is internal.',
      signatures: pick({
        aspnetcore: [
          'class NotFoundException(string message)',
          'class ConflictException(string message)',
          'class InvalidInputException(IDictionary<string, string[]> fields)  // Message, Fields',
        ],
        'spring-boot': [
          'class NotFoundException(String message)',
          'class ConflictException(String message)',
          'class InvalidInputException(Map<String, List<String>> fields)  // getMessage(), fields()',
        ],
        django: [
          'class NotFoundError(Exception)',
          'class ConflictError(Exception)',
          'class InvalidInputError(Exception)  # str(exc), exc.fields',
        ],
      }),
    },
    {
      id: 'project-error-builder',
      title: pick({
        aspnetcore: 'ApiErrors.Of (provided)',
        'spring-boot': 'ApiErrors.response (provided)',
        django: 'error_response (provided)',
      }),
      source: 'project',
      section: 'Project code',
      summary:
        'Builds the documented error body so you only choose the status, code and message. Pass fields only for validation_failed (an empty map for `{}`).',
      signatures: pick({
        aspnetcore: [
          'static object ApiErrors.Of(string code, string message)',
          'static object ApiErrors.Of(string code, string message, IDictionary<string, string[]> fields)',
        ],
        'spring-boot': [
          'static ResponseEntity<Map<String, Object>> ApiErrors.response(HttpStatusCode status, String code, String message)',
          'static ResponseEntity<Map<String, Object>> ApiErrors.response(HttpStatusCode status, String code, String message, Map<String, List<String>> fields)',
        ],
        django: ['def error_response(status, code, message, fields=None) -> Response'],
      }),
    },
    {
      id: 'error-logging',
      title: 'Logging unexpected errors',
      source: 'language',
      section: 'Errors',
      summary: pick({
        aspnetcore:
          '`logger.LogError(exception, "Unhandled exception for {Path}", httpContext.Request.Path)` writes the exception with its stack trace to the server log, never to the client.',
        'spring-boot':
          '`private static final Logger log = LoggerFactory.getLogger(MyClass.class);` then `log.error("Unhandled exception", ex)` writes the exception with its stack trace to the server log.',
        django:
          '`logger = logging.getLogger(__name__)` at module level, then `logger.error("Unhandled exception", exc_info=exc)` writes the traceback to the server log.',
      }),
    },
    HTTP_TOPICS.badRequest,
    HTTP_TOPICS.notFound,
    HTTP_TOPICS.conflict,
    HTTP_TOPICS.serverError,
  ];
  return { modes: ['guided', 'interview'], tasks, references };
}

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'aspnetcore'),
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
