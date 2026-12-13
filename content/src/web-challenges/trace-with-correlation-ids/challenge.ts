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
import { HTTP_TOPICS } from '../references/http';

/**
 * Trace a Checkout with Correlation IDs: support cannot follow a failed
 * checkout across the API, the payment service and the logs. The learner
 * accepts or generates an X-Correlation-Id per request (validated: 8 to 64
 * letters, digits or hyphens, otherwise a new UUID), puts it in the logging
 * context (SLF4J MDC / a ContextVar read by a logging.Filter) and clears it
 * afterwards, returns it in the response header and in problem+json error
 * bodies, and propagates it to the payment service. Then, from the logs of a
 * customer's failed checkout, they find and fix the real bug: amounts sent to
 * the payment service in "cents" for every currency (100x too much for JPY,
 * 10x too little for KWD).
 *
 * The payment service runs in the same application and is called over real
 * HTTP on 127.0.0.1, so its requests go through the learner's filter or
 * middleware too. Provided diagnostics: an in-memory log capture
 * (/api/_diagnostics/logs), the last request's log lines and whether the
 * context was clean after it (/api/_diagnostics/last-request: an outermost
 * provided filter/middleware checks the MDC / ContextVar once the learner's
 * code returned, which is how a pooled thread leaks the id into the next
 * request), and the header the payment service received.
 *
 * Header values are literal in tests, so each test uses its own ids and
 * customer emails; log assertions match whole messages without order refs.
 */
const dir = challengeDir(import.meta.url);

type Fw = 'spring-boot' | 'django';

const HEADER = 'X-Correlation-Id';
const UUID = '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
const INCIDENT_ID = 'c0a8e2f4-7d1b-4e5a-9c3f-2b6d8e0a4f17';
const PROBLEM_JSON = { name: 'Content-Type', matches: 'application/problem\\+json' };

const cart = (customerEmail: string, currency: string, items: readonly [string, number][]) => ({
  customerEmail,
  currency,
  items: items.map(([sku, quantity]) => ({ sku, quantity })),
});
const withId = (id: string) => ({ [HEADER]: id });
const echoes = (id: string) => [{ name: HEADER, matches: `^${id}$` }];
const generated = [{ name: HEADER, matches: UUID }];
const started = (email: string, items: number, currency: string) =>
  `Checkout started for ${email}: ${items} item(s), currency ${currency}`;

/** A checkout with an incoming id that must come back unchanged. */
const checkoutWith = (id: string, body: unknown, status = 201) =>
  http.post('/api/checkout', body, {
    status,
    requestHeaders: withId(id),
    headers: echoes(id),
  });
/** A checkout whose id must be a new UUID (no header, or an invalid one). */
const checkoutGetsNewId = (body: unknown, id?: string, status = 201) =>
  http.post('/api/checkout', body, {
    status,
    ...(id === undefined ? {} : { requestHeaders: withId(id) }),
    headers: generated,
  });
const lastRequest = (assertions: Parameters<typeof json.equals>[] = []) =>
  http.get('/api/_diagnostics/last-request', {
    status: 200,
    json: [
      json.equals('contextClearedAfterRequest', true),
      ...assertions.map(([path, value]) => json.equals(path, value)),
    ],
  });
const lastPaymentCall = (
  receivedCorrelationId: string | undefined,
  extra: [string, unknown][] = [],
) =>
  http.get('/api/_diagnostics/payment-calls/last', {
    status: 200,
    json: [
      json.equals('propagated', true),
      ...(receivedCorrelationId === undefined
        ? [json.type('receivedCorrelationId', 'string')]
        : [json.equals('receivedCorrelationId', receivedCorrelationId)]),
      ...extra.map(([path, value]) => json.equals(path, value)),
    ],
  });

export const source: WebChallengeSource = {
  challenge: {
    id: 'trace-with-correlation-ids',
    version: 1,
    title: 'Trace a Checkout with Correlation IDs',
    summary:
      'Support cannot follow a failed checkout across the API, the payment service and the logs. Give every request a validated correlation id, put it in every log line and error response, pass it to the payment service, then use the trace to find the bug behind a customer’s declined payment.',
    difficulty: 'medium',
    category: 'debugging',
    estimatedMinutes: 55,
    access: 'free',
    competencies: ['observability', 'logging', 'distributed-tracing'],
    prerequisiteSkills: [],
    learning: {
      primary: [
        'A correlation id per request: accepted from the caller when it is valid, generated otherwise, and returned in the response header.',
        'Putting the id into the logging context so every log line carries it, and clearing it when the request is done (threads are reused).',
        'Propagating the id to downstream services, so one id finds the whole trace.',
        'Error responses (problem details) that carry the id the customer can quote to support.',
        'Debugging from logs: following one request through two services to the line where a value goes wrong.',
      ],
      supporting: [
        'Validating untrusted header values before they reach logs (length, allowed characters; full matches).',
        'Currency minor units: why 100 is the wrong factor for JPY and KWD.',
        'Reading logs through a log search by id, the way support does.',
      ],
      provided: [
        'The checkout, catalog, exchange rates and the payment service (called over HTTP), with their log lines.',
        'The log pattern, an in-memory log capture and its search endpoint, and the HTTP client to the payment service.',
        'Diagnostics: the last request’s log lines and context check, and the header the payment service received.',
      ],
      extensions: [
        'W3C Trace Context (`traceparent`), OpenTelemetry and Micrometer Tracing spans, structured JSON logs, propagating the id to message queues and async executors are not part of this assignment.',
      ],
    },
    objectives: [
      'Accept a valid incoming correlation id or generate one, and return it on every response.',
      'Attach the id to every log line of a request through the logging context, and clean the context up afterwards.',
      'Propagate the id to a downstream service call.',
      'Include the id in error responses.',
      'Use a correlation id to trace a failed request through the logs and fix the bug it reveals.',
    ],
    instructions: [
      {
        kind: 'paragraph',
        text: 'An online coffee-equipment shop sells in five currencies. `POST /api/checkout` prices the cart in USD, converts it to the customer’s currency, and charges it through the payment service (another service, called over HTTP). Each of them logs what it does, but nothing ties the lines of one checkout together.',
      },
      { kind: 'heading', text: 'Incident reports' },
      {
        kind: 'list',
        items: [
          'Support (INC-8841): "A customer in Japan gets \'Payment declined\' every time, with a cart of a Burr Coffee Grinder and a Gooseneck Kettle. Their card works elsewhere. We searched the logs around the time of the error and found hundreds of interleaved checkout lines; we could not tell which were theirs, or what the payment service saw."',
          'Platform team: "From this release on, every service accepts `X-Correlation-Id` from its caller (the web shop sends one), generates one when it is missing, logs it on every line, returns it, and passes it on. Error pages show it, so customers can quote it."',
        ],
      },
      { kind: 'heading', text: 'The contract' },
      {
        kind: 'list',
        items: [
          'Every response (success or error) has an `X-Correlation-Id` header. When the request has a valid `X-Correlation-Id` (8 to 64 characters, each a letter, a digit or `-`; the whole value must match), the response returns that value. Otherwise (missing, too short, too long, any other character), the service generates a new random UUID (lowercase, like `9b2f6a3e-1c4d-4e8f-a0b1-c2d3e4f5a6b7`) and uses it instead; it never rejects the request because of the header.',
          'Every log line written while handling the request, in the checkout and in the payment service, carries that id (Spring: in the SLF4J MDC under `correlationId`; Django: in the `correlation_id` ContextVar, copied to each record by your logging filter). When the request is done, the context is cleared: a thread that handled one request must not carry its id into the next.',
          'The call to the payment service sends the same id in `X-Correlation-Id`.',
          'Error responses are problem details (`application/problem+json`): `{ "type", "title", "status", "detail", "correlationId" }`, plus `"reason"` for a declined payment. 400 "Invalid checkout request" for an invalid body (also malformed JSON), 402 "Payment declined", 502 "Payment service unavailable".',
          '`POST /api/checkout` with `{ "customerEmail", "currency", "items": [{ "sku", "quantity" }] }` returns 201 with `{ "orderRef", "status": "PAID", "currency", "amount", "amountMinor" }`: `amount` is a string with the currency’s decimals, `amountMinor` the amount in the currency’s minor unit (cents for USD, yen for JPY, fils for KWD: 1 KWD = 1000 fils). Currencies: USD, EUR, GBP, JPY, KWD.',
        ],
      },
      { kind: 'heading', text: 'Diagnostics' },
      {
        kind: 'list',
        items: [
          '`GET /api/_diagnostics/logs?correlationId=...` is the log search support uses: the captured lines with that id, oldest first, each `{ "logger", "level", "message", "correlationId", "thread" }`. `?contains=text` finds lines by message instead (`allCorrelated` tells whether every one of them has an id).',
          '`GET /api/_diagnostics/last-request` shows the last request outside `/api/_diagnostics/`: its response’s `responseCorrelationId`, the log lines it produced (with the payment service’s), `everyLineHasResponseId`, and `contextClearedAfterRequest`, checked by a provided filter (middleware) around yours once your code returned.',
          '`GET /api/_diagnostics/payment-calls/last` shows the last charge the payment service received: `receivedCorrelationId` (the header it got), `callerCorrelationId` (the id the checkout was logging under) and `propagated`.',
          'The Output tab shows every log line with its id in brackets (`[-]` when it has none).',
        ],
      },
      { kind: 'heading', text: 'Catalog and rates' },
      {
        kind: 'paragraph',
        text: 'Products (USD): MUG-SET 24.50, GRINDER 89.90, KETTLE 64.00, ESPRESSO 1299.00, SCALE 32.00. Rates per USD: EUR 0.92, GBP 0.79, JPY 151.20, KWD 0.3071 (converted amounts are rounded half up to the currency’s decimals). The payment service declines a single charge over 5000 USD, 4600 EUR, 4000 GBP, 750000 JPY or 1500 KWD.',
      },
      { kind: 'heading', text: 'INC-8841 once the tracing works' },
      {
        kind: 'paragraph',
        text: `The customer’s error page showed the reference \`${INCIDENT_ID}\`. Production logs are not available in the sandbox, so support replays the customer’s request with that id: \`POST /api/checkout\` with \`X-Correlation-Id: ${INCIDENT_ID}\` and \`{ "customerEmail": "haru@example.jp", "currency": "JPY", "items": [{ "sku": "GRINDER", "quantity": 1 }, { "sku": "KETTLE", "quantity": 1 }] }\`. Then read its trace with the log search, find the line where the amount goes wrong, and fix it for every currency.`,
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance, with and without `X-Correlation-Id`. They check the response headers and bodies, search the captured logs by id, read the last-request and payment-call diagnostics, and replay checkouts in several currencies. Hidden tests cover more invalid ids, error responses and currencies, and report only their category.',
      },
    ],
    endpoints: [
      {
        method: 'POST',
        path: '/api/checkout',
        summary: 'Check out a cart (send X-Correlation-Id to choose the id).',
        exampleBody: JSON.stringify(
          cart('haru@example.jp', 'JPY', [
            ['GRINDER', 1],
            ['KETTLE', 1],
          ]),
          null,
          2,
        ),
        responses: [
          '201 Created with { "orderRef", "status", "currency", "amount", "amountMinor" }',
          '400 Bad Request (problem details)',
          '402 Payment Required (problem details with "reason")',
          '502 Bad Gateway (problem details)',
        ],
      },
      {
        method: 'GET',
        path: `/api/_diagnostics/logs?correlationId=${INCIDENT_ID}`,
        summary: 'Log search: the captured log lines of one correlation id (or ?contains=text).',
        responses: ['200 OK with { "count", "allCorrelated", "lines" }'],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/last-request',
        summary: 'The last request: its id, its log lines, and whether the context was cleared.',
        responses: ['200 OK', '404 Not Found before the first request'],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/payment-calls/last',
        summary: 'The last charge the payment service received, and the id header it got.',
        responses: ['200 OK', '404 Not Found before the first charge'],
      },
    ],
    hints: [
      'One place sees every request first and last: put the id in there, and take it out there.',
      'An id that comes from outside is untrusted input; it ends up in every log line.',
      'The logging context belongs to the thread, and threads outlive requests.',
      'Read the trace of the failed checkout from top to bottom and compare the amounts each line mentions.',
    ],
    visibleTests: [
      test(
        'valid-caller-id-is-returned',
        'correlation-id',
        'A checkout with a valid X-Correlation-Id gets the same id back; one without gets a new UUID',
        [
          checkoutWith('shop-web-7f3a9c21', cart('ana@example.com', 'USD', [['MUG-SET', 2]])),
          checkoutGetsNewId(cart('ben@example.com', 'USD', [['SCALE', 1]])),
        ],
      ),
      test(
        'invalid-caller-ids-are-replaced',
        'validation',
        'Ids that are too short, too long or contain other characters are replaced by a new UUID; a 64-character id is kept',
        [
          checkoutGetsNewId(cart('cy@example.com', 'USD', [['SCALE', 1]]), 'abc'),
          checkoutGetsNewId(cart('cy@example.com', 'USD', [['SCALE', 1]]), 'order 1001; DROP'),
          checkoutGetsNewId(cart('cy@example.com', 'USD', [['SCALE', 1]]), 'a'.repeat(65)),
          checkoutWith('b'.repeat(64), cart('cy@example.com', 'USD', [['SCALE', 1]])),
        ],
      ),
      test(
        'every-log-line-has-the-id',
        'log-context',
        'The log lines of a checkout carry its id, the context is cleared afterwards, and the next request without a header logs under a new id',
        [
          checkoutWith('trace-cara-0003', cart('cara@example.com', 'EUR', [['GRINDER', 1]])),
          http.get('/api/_diagnostics/logs?correlationId=trace-cara-0003', {
            status: 200,
            json: [
              json.contains('lines', {
                logger: 'checkout',
                message: started('cara@example.com', 1, 'EUR'),
              }),
              json.contains('lines', {
                logger: 'checkout',
                message: 'Cart total 89.90 USD = 82.71 EUR at 0.92 EUR per USD',
              }),
            ],
          }),
          lastRequest([['responseCorrelationId', 'trace-cara-0003']]),
          checkoutGetsNewId(cart('dan@example.com', 'USD', [['KETTLE', 1]])),
          http.get('/api/_diagnostics/logs?contains=dan@example.com', {
            status: 200,
            json: [
              json.equals('allCorrelated', true),
              json.notContains('lines', { correlationId: 'trace-cara-0003' }),
            ],
          }),
          lastRequest(),
        ],
      ),
      test(
        'payment-service-gets-the-id',
        'propagation',
        'The payment service receives the checkout’s id, so its log lines are found under the same id',
        [
          checkoutWith('trace-eve-0004', cart('eve@example.com', 'GBP', [['KETTLE', 2]])),
          lastPaymentCall('trace-eve-0004'),
          http.get('/api/_diagnostics/logs?correlationId=trace-eve-0004', {
            status: 200,
            json: [json.contains('lines', { logger: 'payment-service' })],
          }),
          lastRequest([['everyLineHasResponseId', true]]),
        ],
      ),
      test(
        'errors-carry-the-id',
        'error-responses',
        'An invalid checkout (400) and a declined payment (402) return problem details with the correlation id, in the body and the header',
        [
          http.post('/api/checkout', cart('fay@example.com', 'XYZ', [['SCALE', 1]]), {
            status: 400,
            requestHeaders: withId('trace-fay-0005'),
            headers: [...echoes('trace-fay-0005'), PROBLEM_JSON],
            json: [
              json.equals('title', 'Invalid checkout request'),
              json.equals('status', 400),
              json.equals('correlationId', 'trace-fay-0005'),
            ],
          }),
          http.post('/api/checkout', cart('fay@example.com', 'USD', [['ESPRESSO', 4]]), {
            status: 402,
            requestHeaders: withId('trace-fay-0006'),
            headers: [...echoes('trace-fay-0006'), PROBLEM_JSON],
            json: [
              json.equals('title', 'Payment declined'),
              json.equals('reason', 'amount-over-limit'),
              json.equals('correlationId', 'trace-fay-0006'),
            ],
          }),
        ],
      ),
      test(
        'incident-checkout-is-charged-correctly',
        'minor-units',
        'INC-8841: the customer’s JPY cart is charged 23270 yen, not declined',
        [
          http.post(
            '/api/checkout',
            cart('haru@example.jp', 'JPY', [
              ['GRINDER', 1],
              ['KETTLE', 1],
            ]),
            {
              status: 201,
              requestHeaders: withId(INCIDENT_ID),
              json: [
                json.equals('status', 'PAID'),
                json.equals('amount', '23270'),
                json.equals('amountMinor', 23270),
              ],
            },
          ),
          http.get('/api/_diagnostics/payment-calls/last', {
            status: 200,
            json: [json.equals('amountMinor', 23270), json.equals('outcome', 'APPROVED')],
          }),
        ],
      ),
    ],
  },
  hiddenTests: [
    test(
      'caller-ids-echoed-on-every-response',
      'correlation-id',
      'a valid id comes back on success, on malformed JSON and on a declined payment; 8 characters is enough',
      [
        checkoutWith(
          '3f9d2a61-8b7c-4e5f-9a0b-1c2d3e4f5a6b',
          cart('gil@example.com', 'USD', [['MUG-SET', 1]]),
        ),
        checkoutWith('ABCD-123', cart('gil@example.com', 'USD', [['MUG-SET', 1]])),
        http.post('/api/checkout', 'not json', {
          status: 400,
          requestHeaders: withId('gil-malformed-01'),
          headers: echoes('gil-malformed-01'),
        }),
        checkoutWith('gil-declined-01', cart('gil@example.com', 'JPY', [['ESPRESSO', 5]]), 402),
        checkoutGetsNewId(cart('gil@example.com', 'USD', [['MUG-SET', 1]])),
      ],
    ),
    test(
      'invalid-ids-never-used',
      'validation',
      'ids with 7 or 65+ characters, underscores, dots, slashes or markup are replaced and never reach the logs',
      [
        checkoutGetsNewId(cart('hal@example.com', 'USD', [['SCALE', 1]]), 'abcdefg'),
        checkoutGetsNewId(cart('hal@example.com', 'USD', [['SCALE', 1]]), 'hal_invalid_0001'),
        checkoutGetsNewId(cart('hal@example.com', 'USD', [['SCALE', 1]]), '../../etc/passwd'),
        checkoutGetsNewId(
          cart('hal@example.com', 'USD', [['SCALE', 1]]),
          'x<script>alert(1)</script>',
        ),
        checkoutGetsNewId(cart('hal@example.com', 'USD', [['SCALE', 1]]), `${'c'.repeat(64)}-tail`),
        checkoutGetsNewId(cart('hal@example.com', 'USD', [['SCALE', 1]]), 'hal.example.0001'),
        http.get('/api/_diagnostics/logs?correlationId=abcdefg', {
          status: 200,
          json: [json.equals('count', 0)],
        }),
        http.get(`/api/_diagnostics/logs?correlationId=${'c'.repeat(64)}`, {
          status: 200,
          json: [json.equals('count', 0)],
        }),
        lastRequest([['everyLineHasResponseId', true]]),
      ],
    ),
    test(
      'context-cleared-between-requests',
      'log-context',
      'after a request with an id, the next requests (one invalid, one valid, no header) log under their own new ids and leave the context clean',
      [
        checkoutWith('trace-ian-0007', cart('ian@example.com', 'USD', [['SCALE', 1]])),
        lastRequest([['responseCorrelationId', 'trace-ian-0007']]),
        http.post('/api/checkout', cart('jo@example.com', 'USD', []), {
          status: 400,
          headers: generated,
        }),
        lastRequest([['everyLineHasResponseId', true]]),
        http.get('/api/_diagnostics/logs?contains=jo@example.com', {
          status: 200,
          json: [
            json.equals('allCorrelated', true),
            json.notContains('lines', { correlationId: 'trace-ian-0007' }),
          ],
        }),
        checkoutGetsNewId(cart('kai@example.com', 'EUR', [['MUG-SET', 1]])),
        http.get('/api/_diagnostics/logs?correlationId=trace-ian-0007', {
          status: 200,
          json: [
            json.contains('lines', { message: started('ian@example.com', 1, 'USD') }),
            json.notContains('lines', { message: started('jo@example.com', 0, 'USD') }),
            json.notContains('lines', { message: started('kai@example.com', 1, 'EUR') }),
          ],
        }),
        lastRequest([['everyLineHasResponseId', true]]),
      ],
    ),
    test(
      'payment-service-logs-under-caller-id',
      'propagation',
      'the payment service receives the id also when the checkout generated it, and logs under it',
      [
        checkoutGetsNewId(cart('lea@example.com', 'KWD', [['SCALE', 2]])),
        lastPaymentCall(undefined),
        lastRequest([['everyLineHasResponseId', true]]),
        checkoutWith('trace-lea-0008', cart('lea@example.com', 'USD', [['SCALE', 2]])),
        lastPaymentCall('trace-lea-0008', [['callerCorrelationId', 'trace-lea-0008']]),
        http.get('/api/_diagnostics/logs?correlationId=trace-lea-0008', {
          status: 200,
          json: [
            json.contains('lines', { logger: 'payment-service' }),
            json.contains('lines', { logger: 'checkout' }),
            json.equals('allCorrelated', true),
          ],
        }),
      ],
    ),
    test(
      'problem-details-carry-id',
      'error-responses',
      'malformed JSON, unknown products and declined payments answer problem details with the id, also a generated one',
      [
        http.post('/api/checkout', 'not json', {
          status: 400,
          requestHeaders: withId('trace-max-0009'),
          headers: [PROBLEM_JSON],
          json: [json.equals('correlationId', 'trace-max-0009'), json.equals('status', 400)],
        }),
        http.post('/api/checkout', cart('max@example.com', 'USD', [['TEAPOT', 1]]), {
          status: 400,
          headers: [...generated, PROBLEM_JSON],
          json: [
            json.type('correlationId', 'string'),
            json.equals('title', 'Invalid checkout request'),
          ],
        }),
        http.post('/api/checkout', cart('max@example.com', 'EUR', [['ESPRESSO', 4]]), {
          status: 402,
          requestHeaders: withId('trace-max-0010'),
          headers: [PROBLEM_JSON],
          json: [
            json.equals('correlationId', 'trace-max-0010'),
            json.equals('reason', 'amount-over-limit'),
            json.equals('status', 402),
          ],
        }),
      ],
    ),
    test(
      'charges-in-minor-units',
      'minor-units',
      'KWD (3 decimals), USD and EUR (2) and JPY (0) are charged in their own minor units; a real JPY over-limit cart is still declined',
      [
        http.post('/api/checkout', cart('noa@example.com', 'KWD', [['GRINDER', 1]]), {
          status: 201,
          json: [json.equals('amount', '27.608'), json.equals('amountMinor', 27608)],
        }),
        http.get('/api/_diagnostics/payment-calls/last', {
          status: 200,
          json: [json.equals('amountMinor', 27608), json.equals('currency', 'KWD')],
        }),
        http.post('/api/checkout', cart('noa@example.com', 'USD', [['SCALE', 1]]), {
          status: 201,
          json: [json.equals('amount', '32.00'), json.equals('amountMinor', 3200)],
        }),
        http.post('/api/checkout', cart('noa@example.com', 'EUR', [['GRINDER', 1]]), {
          status: 201,
          json: [json.equals('amount', '82.71'), json.equals('amountMinor', 8271)],
        }),
        http.post('/api/checkout', cart('noa@example.com', 'JPY', [['MUG-SET', 3]]), {
          status: 201,
          json: [json.equals('amount', '11113'), json.equals('amountMinor', 11113)],
        }),
        http.post('/api/checkout', cart('noa@example.com', 'JPY', [['ESPRESSO', 5]]), {
          status: 402,
          json: [json.equals('reason', 'amount-over-limit')],
        }),
      ],
    ),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 (Spring MVC, RestClient, SLF4J and Logback)',
      database: 'none',
      editable: [
        'src/main/java/com/pracstack/checkout/tracing/CorrelationIdFilter.java',
        'src/main/java/com/pracstack/checkout/payment/PaymentClientConfig.java',
        'src/main/java/com/pracstack/checkout/shop/CheckoutErrors.java',
        'src/main/java/com/pracstack/checkout/shop/MoneyConverter.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/checkout/CheckoutApplication.java',
        'src/main/java/com/pracstack/checkout/logs/DiagnosticsController.java',
      ],
      entryFile: 'src/main/java/com/pracstack/checkout/tracing/CorrelationIdFilter.java',
      spring: { mainClass: 'com.pracstack.checkout.CheckoutApplication', librarySet: 'core' },
      guide: guide('spring-boot'),
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'none',
      editable: ['shop/correlation.py', 'shop/errors.py', 'shop/money.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'shop/__init__.py',
        'shop/apps.py',
        'shop/urls.py',
        'shop/diagnostics.py',
      ],
      entryFile: 'shop/correlation.py',
      guide: guide('django'),
    }),
  ],
};

function guide(fw: Fw): WebImplementationGuide {
  const pick = <T>(values: Readonly<Record<Fw, T>>): T => values[fw];
  const filterFile = pick({
    'spring-boot': 'src/main/java/com/pracstack/checkout/tracing/CorrelationIdFilter.java',
    django: 'shop/correlation.py',
  });
  const clientFile = pick({
    'spring-boot': 'src/main/java/com/pracstack/checkout/payment/PaymentClientConfig.java',
    django: 'shop/correlation.py',
  });
  const errorsFile = pick({
    'spring-boot': 'src/main/java/com/pracstack/checkout/shop/CheckoutErrors.java',
    django: 'shop/errors.py',
  });
  const moneyFile = pick({
    'spring-boot': 'src/main/java/com/pracstack/checkout/shop/MoneyConverter.java',
    django: 'shop/money.py',
  });
  const references: WebReferenceTopic[] = [
    {
      id: 'correlation-ids',
      title: 'Correlation ids',
      source: 'language',
      section: 'Tracing requests',
      summary:
        'A correlation id is one value that every service handling a request logs and passes on, so one search finds the whole story. The edge (or the first service) generates it; every service accepts it from its caller in a header (commonly `X-Correlation-Id` or `X-Request-Id`), returns it in the response, puts it in its logging context and sends it with every outgoing call. W3C Trace Context (`traceparent`) and OpenTelemetry formalize the same idea with trace and span ids.',
      docUrl: 'https://www.w3.org/TR/trace-context/',
    },
    {
      id: 'untrusted-ids',
      title: 'Incoming ids are untrusted input',
      source: 'language',
      section: 'Tracing requests',
      summary:
        'Anyone can send any header. An id that goes into every log line must be short and made of safe characters, or it can flood the logs, break log parsers, or forge lines (log injection). Validate the whole value against an allow list (a full match, not "contains a valid part") and replace an invalid one with a generated id rather than rejecting the request: tracing must never break the business.',
      docUrl: 'https://owasp.org/www-community/attacks/Log_Injection',
    },
    {
      id: 'minor-units',
      title: 'Currency minor units',
      source: 'language',
      section: 'Money',
      summary:
        'Card processors take amounts as integers in the currency’s minor unit. The number of decimals depends on the currency (ISO 4217): 2 for USD, EUR and GBP, 0 for JPY and KRW, 3 for KWD, BHD and JOD. Multiplying by 100 for every currency charges 100 times too much in yen and 10 times too little in dinars.',
      docUrl: 'https://www.iso.org/iso-4217-currency-codes.html',
    },
    {
      id: 'project-diagnostics',
      title: 'Log search and diagnostics (provided)',
      source: 'project',
      section: 'Project code',
      summary:
        '`GET /api/_diagnostics/logs?correlationId=...` (or `?contains=text`) searches the captured log lines. `GET /api/_diagnostics/last-request` shows the last request’s response id, its log lines, `everyLineHasResponseId` and `contextClearedAfterRequest`. `GET /api/_diagnostics/payment-calls/last` shows the header the payment service received and whether it matches the caller’s id (`propagated`).',
    },
    ...pick<WebReferenceTopic[]>({
      'spring-boot': [
        {
          id: 'project-correlation-id',
          title: 'CorrelationId (provided)',
          source: 'project',
          section: 'Project code',
          summary:
            '`CorrelationId.HEADER` is `"X-Correlation-Id"`, `CorrelationId.MDC_KEY` is `"correlationId"` (the log pattern prints `%X{correlationId}` and the log capture reads it), and `CorrelationId.VALID` is the unanchored pattern `[A-Za-z0-9-]{8,64}`: `VALID.matcher(value).matches()` tests the whole value. `ExchangeRates.fractionDigits(currency)` returns the decimals of a currency.',
          signatures: [
            'static final String HEADER, MDC_KEY',
            'static final Pattern VALID',
            'int ExchangeRates.fractionDigits(String currency)',
          ],
        },
        {
          id: 'slf4j-mdc',
          title: 'SLF4J MDC',
          source: 'framework',
          section: 'Logging',
          summary:
            'The Mapped Diagnostic Context is a per-thread map that the logging backend adds to every log event (`%X{key}` in a Logback pattern). `MDC.put(key, value)` sets a value for the current thread, `MDC.get(key)` reads it, `MDC.remove(key)` removes it. Servlet containers serve requests from a pool of reused threads, so a value put during a request must be removed in a `finally` block, or the next request on that thread starts with it.',
          signatures: [
            'static void MDC.put(String key, String value)',
            'static String MDC.get(String key)',
            'static void MDC.remove(String key)',
          ],
          docUrl: 'https://www.slf4j.org/manual.html#mdc',
        },
        {
          id: 'once-per-request-filter',
          title: 'OncePerRequestFilter',
          source: 'framework',
          section: 'Filters',
          summary:
            'A servlet filter that runs once per request around everything else of the request (`chain.doFilter(request, response)` runs the rest: other filters, the controller, the exception handlers). Code before the call runs first, code after it runs when the response is ready, and a `finally` block runs even when the chain throws. Headers must be set before the response is committed: once the body is written, `setHeader` is silently ignored, so set response headers before calling the chain.',
          signatures: [
            'protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)',
            'String request.getHeader(String name)',
            'void response.setHeader(String name, String value)',
            'UUID.randomUUID().toString()',
          ],
          docUrl:
            'https://docs.spring.io/spring-framework/docs/current/javadoc-api/org/springframework/web/filter/OncePerRequestFilter.html',
        },
        {
          id: 'rest-client-interceptor',
          title: 'RestClient request interceptors',
          source: 'framework',
          section: 'Calling other services',
          summary:
            'A `ClientHttpRequestInterceptor` runs for every request of a RestClient, on the calling thread, before it is sent: it can add headers with `request.getHeaders().set(name, value)` and must return `execution.execute(request, body)`. One interceptor covers every call of the client, so no call site can forget the header.',
          signatures: [
            'ClientHttpResponse intercept(HttpRequest request, byte[] body, ClientHttpRequestExecution execution)',
            'request.getHeaders().set(String name, String value)',
          ],
          docUrl:
            'https://docs.spring.io/spring-framework/reference/integration/rest-clients.html#rest-http-interface-interceptors',
        },
        {
          id: 'problem-detail',
          title: 'ProblemDetail',
          source: 'framework',
          section: 'Error responses',
          summary:
            'Spring’s RFC 9457 problem details: `ProblemDetail.forStatusAndDetail(status, detail)`, `setTitle(...)`, and `setProperty(name, value)` for extra members, which are written at the top level of the JSON (`{ "type", "title", "status", "detail", "name": value }`). Returned from an `@ExceptionHandler`, it is written as `application/problem+json`.',
          signatures: ['void setProperty(String name, Object value)'],
          docUrl:
            'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-ann-rest-exceptions.html',
        },
        {
          id: 'big-decimal-shift',
          title: 'BigDecimal: moving the decimal point',
          source: 'language',
          section: 'Money',
          summary:
            '`amount.movePointRight(n)` multiplies by 10^n exactly; `longValueExact()` converts to a long and throws if a fraction would be lost. `Currency.getInstance("JPY").getDefaultFractionDigits()` returns 0.',
          signatures: [
            'BigDecimal movePointRight(int n)',
            'long longValueExact()',
            'int Currency.getDefaultFractionDigits()',
          ],
          docUrl:
            'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/math/BigDecimal.html',
        },
      ],
      django: [
        {
          id: 'project-correlation-id',
          title: 'request_context (provided)',
          source: 'project',
          section: 'Project code',
          summary:
            '`HEADER` is `"X-Correlation-Id"`; `VALID` is the unanchored pattern `[A-Za-z0-9-]{8,64}`: `VALID.fullmatch(value)` tests the whole value; `correlation_id` is the ContextVar that holds the id of the request being handled (default None). The log format prints `record.correlation_id`; the log capture treats None, "" and "-" as no id. `rates.CURRENCY_DECIMALS[currency]` is the number of decimals of a currency.',
          signatures: [
            'HEADER = "X-Correlation-Id"',
            'VALID = re.compile(r"[A-Za-z0-9-]{8,64}")',
            'correlation_id: ContextVar[str | None]',
            'CURRENCY_DECIMALS: dict[str, int]',
          ],
        },
        {
          id: 'context-vars',
          title: 'contextvars.ContextVar',
          source: 'language',
          section: 'Logging',
          summary:
            '`var.set(value)` sets the value for the current context (thread or asyncio task) and returns a token; `var.reset(token)` restores the previous value; `var.get()` reads it (or the default). A value set during a request stays in a reused worker thread until it is reset, so reset it in a `finally` block.',
          signatures: ['token = var.set(value)', 'var.reset(token)', 'var.get()'],
          docUrl: 'https://docs.python.org/3/library/contextvars.html',
        },
        {
          id: 'django-middleware',
          title: 'Django middleware',
          source: 'framework',
          section: 'Middleware',
          summary:
            'A middleware is a callable built with `get_response`; `__call__(request)` runs code before `self.get_response(request)` (the rest of the stack and the view) and after it, with the response, whose headers can be set like a dict: `response["X-Name"] = value`. Django turns exceptions from the view into responses before they reach the middleware. `request.headers.get("X-Name")` reads a header (case-insensitive).',
          signatures: [
            'def __call__(self, request): response = self.get_response(request); return response',
            'request.headers.get(name)',
            'response[name] = value',
          ],
          docUrl: 'https://docs.djangoproject.com/en/5.2/topics/http/middleware/',
        },
        {
          id: 'logging-filter',
          title: 'logging.Filter',
          source: 'language',
          section: 'Logging',
          summary:
            'A filter attached to a handler runs for every record the handler receives; `filter(record)` can add attributes to the record (which a format string then prints, `%(name)s`) and returns True to keep the record. Every record must get the attribute, or formatting fails.',
          signatures: ['def filter(self, record): record.attribute = ...; return True'],
          docUrl: 'https://docs.python.org/3/library/logging.html#filter-objects',
        },
        {
          id: 'python-uuid',
          title: 'uuid.uuid4',
          source: 'language',
          section: 'Tracing requests',
          summary: '`str(uuid.uuid4())` is a new random UUID in lowercase, 36 characters.',
          signatures: ['str(uuid.uuid4())'],
          docUrl: 'https://docs.python.org/3/library/uuid.html#uuid.uuid4',
        },
        {
          id: 'decimal-scaleb',
          title: 'Decimal: moving the decimal point',
          source: 'language',
          section: 'Money',
          summary:
            '`amount.scaleb(n)` multiplies a Decimal by 10**n exactly; `int(...)` then drops the (now empty) fraction. `Decimal("23270").scaleb(0)` is 23270, `Decimal("27.608").scaleb(3)` is 27608.',
          signatures: ['Decimal.scaleb(n)'],
          docUrl: 'https://docs.python.org/3/library/decimal.html#decimal.Decimal.scaleb',
        },
      ],
    }),
    HTTP_TOPICS.badRequest,
  ];
  const tasks: WebTask[] = [
    {
      id: 'accept-or-generate',
      title: 'Accept or generate the id',
      description: pick({
        'spring-boot':
          'Implement `resolve`: keep a valid incoming id, otherwise generate a UUID. In the filter, resolve the id of every request and return it in the `X-Correlation-Id` response header.',
        django:
          'Implement `resolve_correlation_id`: keep a valid incoming id, otherwise generate a UUID. In the middleware, resolve the id of every request and return it in the `X-Correlation-Id` response header.',
      }),
      file: filterFile,
      region: 'resolve-correlation-id',
      acceptance: [
        'A valid id (8 to 64 letters, digits or hyphens) comes back unchanged in the response header.',
        'A missing, too short, too long or otherwise invalid id is replaced by a new lowercase UUID.',
        'Every response has the header, including errors.',
      ],
      concepts: ['Correlation ids', 'Validating untrusted headers'],
      hints: [
        'The header is untrusted input that will be written into every log line. Decide what you accept, and what you do with everything else (the request still has to work).',
        pick({
          'spring-boot':
            '`CorrelationId.VALID.matcher(value).matches()` tests the whole value (`find()` would accept anything that contains 8 valid characters); `UUID.randomUUID().toString()` generates one; `request.getHeader(CorrelationId.HEADER)` reads it.',
          django:
            '`VALID.fullmatch(value)` tests the whole value (`match` only anchors the start, `search` anything inside); `str(uuid.uuid4())` generates one; `request.headers.get(HEADER)` reads it.',
        }),
        pick({
          'spring-boot':
            '`return incoming != null && VALID.matcher(incoming).matches() ? incoming : UUID.randomUUID().toString();` In the filter: `String id = resolve(request.getHeader(CorrelationId.HEADER)); response.setHeader(CorrelationId.HEADER, id);` before `chain.doFilter`: after it, the response may already be committed.',
          django:
            '`return incoming if incoming is not None and VALID.fullmatch(incoming) else str(uuid.uuid4())`. In the middleware: `cid = resolve_correlation_id(request.headers.get(HEADER))`, then after `self.get_response(request)`: `response[HEADER] = cid`.',
        }),
      ],
      references: [
        'correlation-ids',
        'untrusted-ids',
        'project-correlation-id',
        pick({ 'spring-boot': 'once-per-request-filter', django: 'python-uuid' }),
      ],
      verifiedBy: [
        'valid-caller-id-is-returned',
        'invalid-caller-ids-are-replaced',
        'hidden:correlation-id',
        'hidden:validation',
      ],
    },
    {
      id: 'log-context',
      title: 'Put the id in every log line, then clean up',
      description: pick({
        'spring-boot':
          'In the filter, put the id in the MDC under `CorrelationId.MDC_KEY` for the whole request, and remove it when the request is done, also when it fails. Check `/api/_diagnostics/last-request` and the log search.',
        django:
          'In the middleware, set the `correlation_id` ContextVar for the whole request and reset it when the request is done, also when it fails; in `CorrelationIdLogFilter`, copy it to every record. Check `/api/_diagnostics/last-request` and the log search.',
      }),
      file: filterFile,
      region: pick({ 'spring-boot': 'correlation-filter', django: 'correlation-middleware' }),
      acceptance: [
        'Every log line of a request carries the request’s id: the log search by id finds them.',
        'After the request, the context holds no id (`contextClearedAfterRequest: true`).',
        'The next request without a header logs under its own new id, never the previous one.',
      ],
      concepts: ['Logging context', 'Thread reuse', 'try/finally cleanup'],
      hints: [
        'Logging frameworks attach a per-thread context to every line, so the id needs to be in it while the rest of the request runs, and gone afterwards: the thread will serve someone else next.',
        pick({
          'spring-boot':
            '`MDC.put(CorrelationId.MDC_KEY, id)` before `chain.doFilter(...)`, and `MDC.remove(CorrelationId.MDC_KEY)` in a `finally` block around it.',
          django:
            '`token = correlation_id.set(cid)` before `self.get_response(request)`, and `correlation_id.reset(token)` in a `finally` block; in the filter, `record.correlation_id = correlation_id.get() or "-"` and `return True`.',
        }),
        pick({
          'spring-boot':
            'Order: resolve, `MDC.put`, `setHeader`, then `try { chain.doFilter(request, response); } finally { MDC.remove(...); }`.',
          django:
            'Order: resolve, `set`, `try: response = self.get_response(request)` / `finally: correlation_id.reset(token)`, set the header, `return response`.',
        }),
      ],
      references: [
        pick({ 'spring-boot': 'slf4j-mdc', django: 'context-vars' }),
        pick({ 'spring-boot': 'once-per-request-filter', django: 'django-middleware' }),
        'project-diagnostics',
      ],
      verifiedBy: ['every-log-line-has-the-id', 'hidden:log-context'],
      requires: ['accept-or-generate'],
    },
    {
      id: 'propagate-id',
      title: 'Pass the id to the payment service',
      description: pick({
        'spring-boot':
          'In the RestClient interceptor, add the current request’s id as `X-Correlation-Id` to every outgoing call, so the payment service logs under the same id.',
        django:
          'In `outgoing_headers`, return the current request’s id as `X-Correlation-Id`, so the payment service logs under the same id.',
      }),
      file: clientFile,
      region: 'propagate-correlation-header',
      acceptance: [
        'The payment service receives the id the checkout logs under, also a generated one (`propagated: true`).',
        'The log search by id returns the payment service’s lines too.',
      ],
      concepts: ['Propagation', 'Distributed tracing'],
      hints: [
        'The payment service runs your filter too: whatever it receives in the header becomes its id. Where can the outgoing call find the id of the request that makes it?',
        pick({
          'spring-boot':
            'The interceptor runs on the request’s thread, so `MDC.get(CorrelationId.MDC_KEY)` has the id; `request.getHeaders().set(CorrelationId.HEADER, id)` adds it.',
          django: '`correlation_id.get()` has the id of the request that makes the call.',
        }),
        pick({
          'spring-boot':
            'Read the id, set the header when it is not null, then `return execution.execute(request, body);`.',
          django: '`cid = correlation_id.get()` and `return {HEADER: cid} if cid else {}`.',
        }),
      ],
      references: [
        'correlation-ids',
        pick({ 'spring-boot': 'rest-client-interceptor', django: 'context-vars' }),
        'project-diagnostics',
      ],
      verifiedBy: ['payment-service-gets-the-id', 'hidden:propagation'],
      requires: ['accept-or-generate', 'log-context'],
    },
    {
      id: 'error-body-id',
      title: 'Put the id in error responses',
      description:
        'Add the request’s id as `correlationId` to every problem details response, so the customer’s error page can show it.',
      file: errorsFile,
      region: 'problem-correlation-id',
      acceptance: [
        '400 and 402 responses have `correlationId` equal to the response’s `X-Correlation-Id`, also when it was generated.',
      ],
      concepts: ['Problem details', 'Supportable errors'],
      hints: [
        'The error handler runs inside the request, so the id is still in the logging context.',
        pick({
          'spring-boot':
            '`problem.setProperty(name, value)` adds a top-level member; `MDC.get(...)` has the id.',
          django: '`body` is a dict; `correlation_id.get()` has the id.',
        }),
        pick({
          'spring-boot': '`problem.setProperty("correlationId", MDC.get(CorrelationId.MDC_KEY));`',
          django: '`body["correlationId"] = correlation_id.get()`',
        }),
      ],
      references: [
        pick({ 'spring-boot': 'problem-detail', django: 'project-correlation-id' }),
        'http-400',
      ],
      verifiedBy: ['errors-carry-the-id', 'hidden:error-responses'],
      requires: ['accept-or-generate', 'log-context'],
    },
    {
      id: 'fix-from-trace',
      title: 'Find INC-8841 in the trace and fix it',
      description: `Replay the customer’s checkout with \`X-Correlation-Id: ${INCIDENT_ID}\` (see the instructions), read \`/api/_diagnostics/logs?correlationId=${INCIDENT_ID}\` from top to bottom, and fix the line where the amount goes wrong, for every currency.`,
      file: moneyFile,
      region: 'minor-units',
      acceptance: [
        'The customer’s JPY cart is charged 23270 (yen) and paid.',
        'KWD amounts are charged in fils (27.608 KWD is 27608), USD and EUR in cents.',
      ],
      concepts: ['Debugging from logs', 'Currency minor units'],
      hints: [
        'Compare the cart total in yen with what the payment service says it was asked to charge. Then ask whether the same mistake can hit another currency the other way round.',
        pick({
          'spring-boot':
            'The number of decimals is per currency: `rates.fractionDigits(currency)` (or `Currency.getInstance(currency).getDefaultFractionDigits()`).',
          django: 'The number of decimals is per currency: `CURRENCY_DECIMALS[currency]`.',
        }),
        pick({
          'spring-boot':
            '`amount.movePointRight(rates.fractionDigits(currency)).longValueExact()`. A special case for JPY alone leaves KWD wrong.',
          django:
            '`int(amount.scaleb(CURRENCY_DECIMALS[currency]))`. A special case for JPY alone leaves KWD wrong.',
        }),
      ],
      references: [
        'minor-units',
        pick({ 'spring-boot': 'big-decimal-shift', django: 'decimal-scaleb' }),
        'project-diagnostics',
      ],
      verifiedBy: ['incident-checkout-is-charged-correctly', 'hidden:minor-units'],
    },
  ];
  if (fw === 'django') {
    // The logging filter is the other half of "every log line has the id" in Django.
    tasks.splice(2, 0, {
      ...tasks[1]!,
      id: 'log-filter',
      title: 'Copy the id onto every log record',
      description:
        'In `CorrelationIdLogFilter.filter`, set `record.correlation_id` from the ContextVar (or "-" when there is none) and keep the record.',
      region: 'correlation-log-filter',
      requires: ['log-context'],
    });
  }
  return { modes: ['guided', 'interview'], tasks, references };
}

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
