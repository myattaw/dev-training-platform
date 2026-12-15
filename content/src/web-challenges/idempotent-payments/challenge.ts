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
 * Idempotent payments: a mobile client retries POST /api/payments after a
 * timeout and customers are charged twice. The learner adds Idempotency-Key
 * handling: keys stored in the database under a unique constraint and reserved
 * before the card is charged, stored outcomes (approved and declined) replayed
 * with the same status and body, 422 for a key reused with a different body,
 * 400 without a key.
 *
 * The processor sandbox logs every charge (GET /api/_diagnostics/charges): how
 * many times an order was charged, and whether each charge happened after its
 * key was stored. Header values in tests are literal, so every test uses its
 * own keys and order ids (all tests share one running application).
 */
const dir = challengeDir(import.meta.url);

const KEY = 'Idempotency-Key';
const payment = (orderId: string, amount: string, cardToken = 'tok_visa') => ({
  orderId,
  amount,
  currency: 'USD',
  cardToken,
});
const charges = (orderId: string, count: number, reserved?: boolean) =>
  http.get(`/api/_diagnostics/charges?orderId=${orderId}`, {
    status: 200,
    json: [
      json.equals('count', count),
      ...(reserved === undefined ? [] : [json.equals('everyChargeReserved', reserved)]),
    ],
  });

export const source: WebChallengeSource = {
  challenge: {
    id: 'idempotent-payments',
    version: 1,
    title: 'Stop Double Charges with Idempotency Keys',
    summary:
      'A mobile app retries payments after a timeout and customers are charged twice. Make POST /api/payments idempotent: store each Idempotency-Key in the database, reserve it before charging, and replay the stored outcome to retries.',
    difficulty: 'hard',
    category: 'database',
    estimatedMinutes: 50,
    access: 'free',
    competencies: ['idempotency', 'database-transactions', 'rest-apis', 'backend-development'],
    prerequisiteSkills: [],
    objectives: [
      'Explain why retries of a non-idempotent POST cause duplicate side effects.',
      'Implement the Idempotency-Key contract: 400 without a key, replay of the stored outcome, 422 for a key reused with a different body.',
      'Use a database unique constraint, and the order "reserve the key, then charge", so the guarantee holds when two retries arrive at the same time.',
      'Replay failed outcomes (declined payments) as faithfully as successful ones.',
    ],
    learning: {
      primary: [
        'Reserving the Idempotency-Key in the database (unique constraint) before calling the payment processor.',
        'Storing the outcome (status and payment) and replaying it to retries with the same status and body, for approved and declined payments.',
        'Comparing a request fingerprint to reject a key reused with a different body (422).',
        'Rejecting requests without a key (400).',
      ],
      supporting: [
        'When an ORM sends an INSERT (Hibernate flush versus Django create).',
        'Transactions: everything stored in a failed request is rolled back.',
        'The IETF Idempotency-Key header draft and how payment APIs use it.',
      ],
      provided: [
        'Project setup, the entities/models and the idempotency table with its unique constraint.',
        'Validation of the body, the request fingerprint helper, the payment JSON shape.',
        'The processor sandbox and its charge log at GET /api/_diagnostics/charges.',
        'Answering 409 when a concurrent request hits the unique constraint (exception handler / view).',
      ],
      extensions: [
        'Expiring old keys, scoping keys per customer and recovering keys stuck "in progress" after a crash are not part of this assignment.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Incident PAY-2291, reported by Customer Support: "Since the new mobile release, customers on slow connections are charged twice for one order." The mobile team explains that the app waits 10 seconds for `POST /api/payments`; on a timeout it sends the same request again. The first request was usually still running and succeeded, so the retry charged the card a second time.',
      },
      {
        kind: 'paragraph',
        text: 'The fix agreed with the mobile team follows the IETF Idempotency-Key HTTP header draft (used by payment APIs such as Stripe and Adyen): the app sends a unique `Idempotency-Key` header with each payment and reuses it for every retry of that payment. Your job is to make the API honor it. You edit only the highlighted regions; everything else is provided.',
      },
      { kind: 'heading', text: 'Reproduce it first' },
      {
        kind: 'list',
        items: [
          'In the HTTP client, send `POST /api/payments` twice with the same body and the same `Idempotency-Key` header, then `GET /api/_diagnostics/charges?orderId=<your orderId>`: `count` is 2, the card was charged twice.',
          'The diagnostics endpoint is the payment processor sandbox (read-only). It returns `{ "orderId", "count", "everyChargeReserved", "charges": [...] }`: `count` is how many times that order was charged; `everyChargeReserved` is true when every one of those charges happened after its Idempotency-Key was already stored in the database.',
          'Card tokens: `tok_insufficient_funds` and `tok_card_declined` are declined with that reason; any other token (e.g. `tok_visa`) is approved.',
        ],
      },
      { kind: 'heading', text: 'The contract' },
      {
        kind: 'list',
        items: [
          '`POST /api/payments` with a JSON body `{ "orderId": "ORD-1001", "amount": "25.00", "currency": "USD", "cardToken": "tok_visa" }` and an `Idempotency-Key` header.',
          'A missing, blank or longer than 255 characters `Idempotency-Key` returns 400 with `{ "error": "..." }` and charges nothing.',
          'An invalid body returns 400 with `{ "errors": { ... } }` (provided validation). Invalid requests are not stored: the client may fix the body and retry with the same key.',
          'The first valid request with a key charges the card once and returns 201 Created with the payment (approved), or 402 Payment Required with the payment (declined, with `declineReason`). A payment is `{ "id", "orderId", "amount", "currency", "status", "processorReference", "declineReason" }`; `amount` is a string with two decimals.',
          'A retry with the same key and the same body does not charge again: it returns the stored outcome, the same status (201 or 402) and the same body (the same payment `id`).',
          'Declined outcomes are stored and replayed too: retrying a declined payment with the same key returns the same 402 and does not charge again. To try another card, the app sends a new key.',
          'The same key with a different body (any field differs) returns 422 Unprocessable Content with `{ "error": "..." }` and charges nothing. The draft recommends 422 for this case and 409 Conflict for a retry that arrives while the first request is still in progress.',
          'Different keys are different payments, even with identical bodies.',
        ],
      },
      { kind: 'heading', text: 'Why the database, and why the order matters' },
      {
        kind: 'list',
        items: [
          'Idempotency records live in the `idempotency_records` table, whose `idempotency_key` column has a UNIQUE constraint. Two retries that arrive at the same moment can both find no record; only one of them can insert it. The insert of the other one fails on the constraint (in many databases after waiting for the first transaction to commit), its transaction is rolled back, and it gets 409 (provided).',
          'That protects the card only if the key is inserted before the card is charged. "Look up, charge, then store the key" lets both concurrent requests charge. The diagnostics report this as `everyChargeReserved: false`.',
          'Spring Boot: `save` may delay the INSERT until the next flush; `saveAndFlush` sends it at once. Django: `objects.create` sends the INSERT at once. `pay` runs in one transaction, so a failure rolls back the reservation too.',
          'Tests send requests one after another, so they cannot race two requests; the diagnostics check the order instead.',
        ],
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance. Visible tests show their requests, headers and expectations; hidden tests check more retries, declines, mismatched bodies and keys, and report only their category. Every test uses its own keys and order ids. JSON is compared by value; property order does not matter.',
      },
    ],
    endpoints: [
      {
        method: 'POST',
        path: '/api/payments',
        summary: 'Take a payment. Send the header Idempotency-Key: <unique value per payment>.',
        exampleBody: JSON.stringify(payment('ORD-1001', '25.00'), null, 2),
        responses: [
          '201 Created with the payment (approved)',
          '402 Payment Required with the payment (declined)',
          'The same status and body again for a retry with the same key and body',
          '400 Bad Request without an Idempotency-Key, or with an invalid body',
          '422 Unprocessable Content when the key was used with a different body',
          '409 Conflict while the first request with the key is still in progress',
        ],
      },
      {
        method: 'GET',
        path: '/api/payments?orderId=ORD-1001',
        summary: 'Payments of an order, oldest first (provided).',
        responses: ['200 OK with an array of payments'],
      },
      {
        method: 'GET',
        path: '/api/payments/1',
        summary: 'One payment (provided).',
        responses: ['200 OK with the payment', '404 Not Found'],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/charges?orderId=ORD-1001',
        summary: 'Processor sandbox (read-only): how often the order was charged.',
        responses: ['200 OK with { "orderId", "count", "everyChargeReserved", "charges" }'],
      },
    ],
    hints: [
      'Reproduce the double charge with the HTTP client: two identical requests with the same Idempotency-Key header, then the diagnostics.',
      'Order matters: look up the key, then reserve it (insert), then charge, then store the outcome. Never charge before the key is in the database.',
      'A replay answers with the stored status, not a new one: 201 stays 201 and 402 stays 402.',
      'Compare the stored fingerprint with the new request before replaying: same key with a different body is 422.',
    ],
    visibleTests: [
      test(
        'first-request-charges-once',
        'charging',
        'A payment with a new key returns HTTP 201, charges once, and the key was stored before the charge',
        [
          http.post('/api/payments', payment('ORD-1001', '25.00'), {
            status: 201,
            requestHeaders: { [KEY]: 'visible-key-1001' },
            json: [
              json.type('id', 'number'),
              json.equals('orderId', 'ORD-1001'),
              json.equals('amount', '25.00'),
              json.equals('status', 'approved'),
            ],
          }),
          charges('ORD-1001', 1, true),
        ],
      ),
      test(
        'retry-is-replayed',
        'replay',
        'A retry with the same key and body returns the same HTTP 201 and payment, and does not charge again',
        [
          http.post('/api/payments', payment('ORD-1002', '42.50'), {
            status: 201,
            requestHeaders: { [KEY]: 'visible-key-1002' },
            capture: { id: 'id' },
          }),
          http.post('/api/payments', payment('ORD-1002', '42.50'), {
            status: 201,
            requestHeaders: { [KEY]: 'visible-key-1002' },
            json: [
              json.equals('orderId', 'ORD-1002'),
              json.equals('amount', '42.50'),
              json.equals('status', 'approved'),
            ],
            capture: { replayId: 'id' },
          }),
          charges('ORD-1002', 1),
          http.get('/api/payments?orderId=ORD-1002', {
            status: 200,
            json: [json.equals('length', 1)],
          }),
          http.get('/api/payments/{{replayId}}', {
            status: 200,
            json: [json.equals('orderId', 'ORD-1002')],
          }),
        ],
      ),
      test(
        'declined-is-replayed',
        'declines',
        'A declined payment returns HTTP 402; its retry returns the same 402 without charging again',
        [
          http.post('/api/payments', payment('ORD-1003', '99.00', 'tok_insufficient_funds'), {
            status: 402,
            requestHeaders: { [KEY]: 'visible-key-1003' },
            json: [
              json.equals('status', 'declined'),
              json.equals('declineReason', 'insufficient_funds'),
            ],
          }),
          http.post('/api/payments', payment('ORD-1003', '99.00', 'tok_insufficient_funds'), {
            status: 402,
            requestHeaders: { [KEY]: 'visible-key-1003' },
            json: [
              json.equals('status', 'declined'),
              json.equals('declineReason', 'insufficient_funds'),
            ],
          }),
          charges('ORD-1003', 1),
        ],
      ),
      test(
        'key-reused-with-different-body',
        'mismatch',
        'Reusing a key with a different amount returns HTTP 422 and charges nothing',
        [
          http.post('/api/payments', payment('ORD-1004', '40.00'), {
            status: 201,
            requestHeaders: { [KEY]: 'visible-key-1004' },
          }),
          http.post('/api/payments', payment('ORD-1004', '45.00'), {
            status: 422,
            requestHeaders: { [KEY]: 'visible-key-1004' },
            json: [json.exists('error')],
          }),
          charges('ORD-1004', 1),
          http.get('/api/payments?orderId=ORD-1004', {
            status: 200,
            json: [json.equals('length', 1), json.equals('0.amount', '40.00')],
          }),
        ],
      ),
      test(
        'missing-key',
        'key-validation',
        'A payment without an Idempotency-Key returns HTTP 400 and charges nothing',
        [
          http.post('/api/payments', payment('ORD-1005', '15.00'), {
            status: 400,
            json: [json.exists('error')],
          }),
          charges('ORD-1005', 0),
        ],
      ),
    ],
  },
  hiddenTests: [
    test('replay-keeps-status', 'replay', 'every retry returns 201 and the same payment', [
      http.post('/api/payments', payment('ORD-2001', '12.00'), {
        status: 201,
        requestHeaders: { [KEY]: 'hidden-key-2001' },
      }),
      http.post('/api/payments', payment('ORD-2001', '12.00'), {
        status: 201,
        requestHeaders: { [KEY]: 'hidden-key-2001' },
        json: [json.equals('status', 'approved'), json.equals('amount', '12.00')],
      }),
      http.post('/api/payments', payment('ORD-2001', '12.00'), {
        status: 201,
        requestHeaders: { [KEY]: 'hidden-key-2001' },
        json: [json.equals('orderId', 'ORD-2001'), json.exists('processorReference')],
        capture: { replayId: 'id' },
      }),
      http.get('/api/payments/{{replayId}}', {
        status: 200,
        json: [json.equals('orderId', 'ORD-2001')],
      }),
      http.get('/api/payments?orderId=ORD-2001', {
        status: 200,
        json: [json.equals('length', 1)],
      }),
      charges('ORD-2001', 1),
    ]),
    test(
      'reserve-before-charge',
      'reservation',
      'stores the key before charging, for approved and declined payments',
      [
        http.post('/api/payments', payment('ORD-2002', '7.25'), {
          status: 201,
          requestHeaders: { [KEY]: 'hidden-key-2002a' },
        }),
        http.post('/api/payments', payment('ORD-2002', '8.25', 'tok_card_declined'), {
          status: 402,
          requestHeaders: { [KEY]: 'hidden-key-2002b' },
        }),
        charges('ORD-2002', 2, true),
      ],
    ),
    test(
      'different-body-rejected',
      'mismatch',
      'rejects a reused key when any field differs, and still replays the original body',
      [
        http.post('/api/payments', payment('ORD-2003', '10.00'), {
          status: 201,
          requestHeaders: { [KEY]: 'hidden-key-2003' },
        }),
        http.post('/api/payments', payment('ORD-2003', '10.00', 'tok_mastercard'), {
          status: 422,
          requestHeaders: { [KEY]: 'hidden-key-2003' },
          json: [json.exists('error')],
        }),
        http.post('/api/payments', payment('ORD-2003-B', '10.00'), {
          status: 422,
          requestHeaders: { [KEY]: 'hidden-key-2003' },
        }),
        http.post('/api/payments', payment('ORD-2003', '10.00'), {
          status: 201,
          requestHeaders: { [KEY]: 'hidden-key-2003' },
          json: [json.equals('orderId', 'ORD-2003'), json.equals('status', 'approved')],
        }),
        charges('ORD-2003', 1),
        charges('ORD-2003-B', 0),
      ],
    ),
    test('declined-outcome-stored', 'declines', 'replays a declined outcome with 402', [
      http.post('/api/payments', payment('ORD-2004', '310.00', 'tok_card_declined'), {
        status: 402,
        requestHeaders: { [KEY]: 'hidden-key-2004' },
      }),
      http.post('/api/payments', payment('ORD-2004', '310.00', 'tok_card_declined'), {
        status: 402,
        requestHeaders: { [KEY]: 'hidden-key-2004' },
        json: [json.equals('status', 'declined'), json.equals('declineReason', 'card_declined')],
      }),
      http.post('/api/payments', payment('ORD-2004', '310.00', 'tok_card_declined'), {
        status: 402,
        requestHeaders: { [KEY]: 'hidden-key-2004' },
      }),
      charges('ORD-2004', 1),
      http.get('/api/payments?orderId=ORD-2004', {
        status: 200,
        json: [json.equals('length', 1), json.equals('0.status', 'declined')],
      }),
    ]),
    test(
      'keys-are-independent',
      'charging',
      'treats different keys as different payments, even with the same body',
      [
        http.post('/api/payments', payment('ORD-2005', '5.00'), {
          status: 201,
          requestHeaders: { [KEY]: 'hidden-key-2005a' },
        }),
        http.post('/api/payments', payment('ORD-2005', '5.00'), {
          status: 201,
          requestHeaders: { [KEY]: 'hidden-key-2005b' },
        }),
        http.get('/api/payments?orderId=ORD-2005', {
          status: 200,
          json: [json.equals('length', 2)],
        }),
        charges('ORD-2005', 2),
      ],
    ),
    test(
      'key-required',
      'key-validation',
      'rejects a missing, blank or too long key without charging',
      [
        http.post('/api/payments', payment('ORD-2006', '9.99'), {
          status: 400,
          json: [json.exists('error')],
        }),
        http.post('/api/payments', payment('ORD-2006', '9.99'), {
          status: 400,
          requestHeaders: { [KEY]: '   ' },
        }),
        http.post('/api/payments', payment('ORD-2006', '9.99'), {
          status: 400,
          requestHeaders: { [KEY]: 'k'.repeat(256) },
        }),
        charges('ORD-2006', 0),
        http.post('/api/payments', payment('ORD-2006', '9.99'), {
          status: 201,
          requestHeaders: { [KEY]: 'k'.repeat(255) },
        }),
      ],
    ),
    test('invalid-body-not-stored', 'validation', 'an invalid body does not use up the key', [
      http.post('/api/payments', payment('ORD-2007', 'abc'), {
        status: 400,
        requestHeaders: { [KEY]: 'hidden-key-2007' },
        json: [json.exists('errors.amount')],
      }),
      http.post('/api/payments', payment('ORD-2007', '20.00'), {
        status: 201,
        requestHeaders: { [KEY]: 'hidden-key-2007' },
        json: [json.equals('amount', '20.00')],
      }),
      charges('ORD-2007', 1),
    ]),
    test('unknown-payment', 'reading', 'answers 404 for an unknown payment', [
      http.get('/api/payments/999999', { status: 404 }),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 (Spring MVC, Spring Data JPA, Hibernate 7)',
      database: 'h2',
      editable: [
        'src/main/java/com/pracstack/payments/service/PaymentService.java',
        'src/main/java/com/pracstack/payments/web/PaymentController.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/payments/PaymentsApplication.java',
        'src/main/java/com/pracstack/payments/diagnostics/ChargeDiagnosticsController.java',
      ],
      entryFile: 'src/main/java/com/pracstack/payments/service/PaymentService.java',
      spring: { mainClass: 'com.pracstack.payments.PaymentsApplication', librarySet: 'jpa' },
      guide: guide('spring-boot'),
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'sqlite',
      editable: ['payments/services.py', 'payments/views.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'config/sql_log.py',
        'payments/__init__.py',
        'payments/apps.py',
        'payments/urls.py',
        'payments/diagnostics.py',
        'payments/migrations/__init__.py',
        'payments/migrations/0001_initial.py',
      ],
      entryFile: 'payments/services.py',
      guide: guide('django'),
    }),
  ],
};

type Fw = 'spring-boot' | 'django';

function guide(fw: Fw): WebImplementationGuide {
  const java = fw === 'spring-boot';
  const service = java
    ? 'src/main/java/com/pracstack/payments/service/PaymentService.java'
    : 'payments/services.py';
  const controller = java
    ? 'src/main/java/com/pracstack/payments/web/PaymentController.java'
    : 'payments/views.py';
  const idempotencyDraft: WebReferenceTopic = {
    id: 'idempotency-key-header',
    title: 'The Idempotency-Key header',
    source: 'language',
    section: 'HTTP',
    summary:
      'An IETF draft for making POST and PATCH fault-tolerant. The client sends a unique key per operation and reuses it for retries. The server stores the key with a fingerprint of the request and its response. Same key and same body: replay the stored response. Missing key (when required): 400. Same key, different body: 422. First request still in progress: 409.',
    docUrl: 'https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/',
  };
  const status402: WebReferenceTopic = {
    id: 'http-402',
    title: '402 Payment Required',
    source: 'language',
    section: 'HTTP',
    summary:
      'Payment APIs (Stripe, for example) answer 402 when a valid request could not be completed because the card was declined. Here the body is the declined payment.',
    docUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/402',
  };
  const status422: WebReferenceTopic = {
    id: 'http-422',
    title: '422 Unprocessable Content',
    source: 'language',
    section: 'HTTP',
    summary:
      'The request is well-formed but cannot be processed as sent. The Idempotency-Key draft uses it for a key reused with a different request body.',
    docUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/422',
  };
  const processorTopic: WebReferenceTopic = {
    id: 'project-processor',
    title: 'Payment processor sandbox (provided)',
    source: 'project',
    section: 'Project code',
    summary:
      'Every `charge` call charges the card. The sandbox logs each charge and whether its Idempotency-Key was already stored in the database at that moment. `GET /api/_diagnostics/charges?orderId=...` returns `{ "orderId", "count", "everyChargeReserved", "charges" }`.',
    signatures: java
      ? [
          'ChargeResult charge(String idempotencyKey, String orderId, BigDecimal amount, String currency, String cardToken)',
          'record ChargeResult(boolean approved, String reference, String declineReason)',
        ]
      : [
          'processor.charge(idempotency_key, order_id, amount, currency, card_token) -> ChargeResult',
          'ChargeResult(approved, reference, decline_reason)',
        ],
  };
  const recordTopic: WebReferenceTopic = java
    ? {
        id: 'project-idempotency-record',
        title: 'IdempotencyRecord and its repository (provided)',
        source: 'project',
        section: 'Project code',
        summary:
          'One row per key in `idempotency_records` (UNIQUE `idempotency_key`). A new record is "in progress" (`isCompleted()` false) until `complete(status, paymentId)` stores the outcome. Inside the `@Transactional` method, changes to a loaded or saved record are written at commit.',
        signatures: [
          'new IdempotencyRecord(String idempotencyKey, String requestFingerprint)',
          'void complete(int responseStatus, long paymentId)',
          'boolean isCompleted()',
          'String getRequestFingerprint()  Integer getResponseStatus()  Long getPaymentId()',
          'Optional<IdempotencyRecord> findByIdempotencyKey(String key)',
          'IdempotencyRecord saveAndFlush(IdempotencyRecord record)',
          'static PaymentResponse PaymentResponse.error(int status, String message)',
          'static PaymentView PaymentView.of(Payment payment)',
        ],
      }
    : {
        id: 'project-idempotency-record',
        title: 'IdempotencyRecord (provided)',
        source: 'project',
        section: 'Project code',
        summary:
          'One row per key (`idempotency_key` is UNIQUE). A new record is "in progress" (`is_completed` False) until `complete(status, payment)` stores the outcome and saves it. `error(status, message)` builds an error response; `payment_json(payment)` the payment body.',
        signatures: [
          'IdempotencyRecord.objects.create(idempotency_key=..., request_fingerprint=...)',
          'IdempotencyRecord.objects.filter(idempotency_key=key).first()',
          'record.complete(response_status, payment)',
          'record.is_completed  record.request_fingerprint  record.response_status  record.payment',
          'error(status, message) -> (status, {"error": message})',
          'payment_json(payment) -> dict',
        ],
      };
  const frameworkTopics: WebReferenceTopic[] = java
    ? [
        {
          id: 'spring-request-header',
          title: '@RequestHeader',
          source: 'framework',
          section: 'Reading requests',
          summary:
            'Binds a request header to a parameter. With `required = false` a missing header is `null` instead of an automatic 400, so your code decides the response.',
          example:
            '@GetMapping("/books")\npublic List<Book> list(@RequestHeader(name = "X-Tenant", required = false) String tenant) { ... }',
          docUrl:
            'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-methods/requestheader.html',
        },
        {
          id: 'spring-data-flush',
          title: 'save versus saveAndFlush',
          source: 'framework',
          section: 'Data access',
          summary:
            'Inside a transaction, `save` makes a new entity managed; Hibernate may send the INSERT later, at the next flush (before a query that needs it, or at commit). `saveAndFlush` sends it now, so constraint violations surface now. With IDENTITY ids, Hibernate inserts on `save` already, but do not rely on that.',
          signatures: ['<S extends T> S save(S entity)', '<S extends T> S saveAndFlush(S entity)'],
          example: 'Book book = books.saveAndFlush(new Book("isbn-1"));  // INSERT sent now',
          docUrl: 'https://docs.spring.io/spring-data/jpa/reference/jpa/entity-persistence.html',
        },
        {
          id: 'spring-transactional',
          title: '@Transactional',
          source: 'framework',
          section: 'Data access',
          summary:
            'The whole method runs in one database transaction: it commits when the method returns and rolls back when it throws a runtime exception. Managed entities changed inside it are written at commit (dirty checking).',
          docUrl:
            'https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html',
        },
        SPRING_TOPICS.responseEntity,
        SPRING_TOPICS.optional,
      ]
    : [
        {
          id: 'django-request-headers',
          title: 'request.headers',
          source: 'framework',
          section: 'Reading requests',
          summary:
            'A case-insensitive mapping of the request headers: `request.headers.get("X-Tenant")` is `None` when the header is missing.',
          docUrl:
            'https://docs.djangoproject.com/en/5.2/ref/request-response/#django.http.HttpRequest.headers',
        },
        {
          id: 'django-create-unique',
          title: 'objects.create and unique constraints',
          source: 'framework',
          section: 'Data access',
          summary:
            '`Model.objects.create(...)` sends the INSERT immediately. A field with `unique=True` makes the database reject a duplicate with `IntegrityError`; inside `transaction.atomic`, the whole block is then rolled back.',
          example: 'Book.objects.create(isbn="isbn-1")  # INSERT sent now',
          docUrl: 'https://docs.djangoproject.com/en/5.2/ref/models/querysets/#create',
        },
        DJANGO_TOPICS.transactions,
        DJANGO_TOPICS.querysets,
        DJANGO_TOPICS.response,
      ];
  const tasks: WebTask[] = [
    {
      id: 'require-key',
      title: 'Require an Idempotency-Key',
      description: java
        ? 'In `PaymentController.pay`, answer 400 `{ "error": "..." }` when the `Idempotency-Key` header is missing, blank or longer than `MAX_KEY_LENGTH` (255), before anything is charged.'
        : 'In `PaymentListView.post`, answer 400 `{"error": "..."}` when the `Idempotency-Key` header is missing, blank or longer than `MAX_KEY_LENGTH` (255), before anything is charged.',
      file: controller,
      region: 'require-key',
      acceptance: [
        'No header, a blank header or a 256-character key: 400 with an `error` message; the order is not charged.',
        'A 255-character key is accepted.',
      ],
      concepts: ['Request headers', 'Validating before side effects'],
      hints: [
        'The key is the only way to recognize a retry, so a payment without one must be refused before the service runs.',
        java
          ? 'The parameter is already bound with `@RequestHeader(..., required = false)`: it is `null` when missing. `isBlank()`, `length()`, `ResponseEntity.badRequest().body(Map.of("error", ...))`.'
          : '`idempotency_key` is already read with `request.headers.get(...)`: it is `None` when missing. `.strip()`, `len(...)`, `Response({"error": ...}, status=400)`.',
        java
          ? '`if (idempotencyKey == null || idempotencyKey.isBlank() || idempotencyKey.length() > MAX_KEY_LENGTH) return ResponseEntity.badRequest().body(...);` (import `java.util.Map`).'
          : '`if not idempotency_key or not idempotency_key.strip() or len(idempotency_key) > MAX_KEY_LENGTH: return Response(...)`',
      ],
      references: java
        ? ['spring-request-header', 'spring-response-entity', 'http-400', 'idempotency-key-header']
        : ['django-request-headers', 'drf-response', 'http-400', 'idempotency-key-header'],
      verifiedBy: ['missing-key', 'hidden:key-validation'],
    },
    {
      id: 'reserve-key',
      title: 'Reserve the key before charging',
      description: java
        ? 'In the `reserve` region, insert a new `IdempotencyRecord` for the key and fingerprint so that the INSERT reaches the database before `processor.charge` runs. Keep it in a variable named `record` for the next task.'
        : 'In the `reserve` region, create an `IdempotencyRecord` for the key and fingerprint before `processor.charge` runs. Keep it in a variable named `record` for the next task.',
      file: service,
      region: 'reserve',
      acceptance: [
        'Every charge happens after its key is stored: the diagnostics report `everyChargeReserved: true`.',
        'A second request inserting the same key at the same time fails on the unique constraint and gets 409 before charging (provided handler).',
      ],
      concepts: ['Unique constraints', 'Insert-first locking', 'When the ORM sends SQL'],
      hints: [
        'Think about two retries arriving at the same moment: both look up the key and find nothing. Only the database can make one of them lose, and only if the key is inserted before the card is charged.',
        java
          ? '`new IdempotencyRecord(idempotencyKey, fingerprint)` builds an in-progress record; `records.saveAndFlush(...)` sends the INSERT now (a plain `save` may wait for the next flush).'
          : '`IdempotencyRecord.objects.create(idempotency_key=..., request_fingerprint=...)` builds the in-progress record and sends the INSERT now.',
        java
          ? '`IdempotencyRecord record = records.saveAndFlush(new IdempotencyRecord(idempotencyKey, fingerprint));`'
          : '`record = IdempotencyRecord.objects.create(idempotency_key=idempotency_key, request_fingerprint=fingerprint)`',
      ],
      references: java
        ? [
            'project-idempotency-record',
            'spring-data-flush',
            'spring-transactional',
            'project-processor',
          ]
        : [
            'project-idempotency-record',
            'django-create-unique',
            'django-transactions',
            'project-processor',
          ],
      verifiedBy: ['first-request-charges-once', 'hidden:reservation'],
    },
    {
      id: 'store-outcome',
      title: 'Store the outcome',
      description:
        'After the payment is saved, complete the reserved record with the response status (201 or 402) and the payment, so that retries can be answered from it.',
      file: service,
      region: 'store-outcome',
      acceptance: [
        'Approved and declined outcomes are both stored: retrying a declined payment does not charge again.',
      ],
      concepts: ['Persisting responses', 'Failed outcomes are outcomes too'],
      hints: [
        'A decline is a final answer for this key: storing only successes lets a retry charge the card again.',
        java
          ? '`record.complete(status, payment.getId())`: the record is managed by the transaction, so the change is written at commit.'
          : '`record.complete(status, payment)` stores the status and the payment and saves the record.',
        java
          ? 'One line, for both outcomes: `record.complete(status, payment.getId());`'
          : 'One line, for both outcomes: `record.complete(status, payment)`',
      ],
      references: java
        ? ['project-idempotency-record', 'spring-transactional', 'http-402']
        : ['project-idempotency-record', 'http-402'],
      verifiedBy: ['retry-is-replayed', 'declined-is-replayed', 'hidden:declines'],
      requires: ['reserve-key'],
    },
    {
      id: 'replay-retry',
      title: 'Replay a retry',
      description: java
        ? 'In the `replay` region, look the key up. If a completed record exists for the same body, return its stored status with the stored payment (`PaymentView.of`), without charging.'
        : 'In the `replay` region, look the key up. If a completed record exists for the same body, return its stored status with the stored payment (`payment_json`), without charging.',
      file: service,
      region: 'replay',
      acceptance: [
        'A retry returns the same status as the first response (201 or 402), never a new one.',
        'The body is the same payment (same `id`); the order is charged once.',
        'A record still in progress answers 409.',
      ],
      concepts: ['Replaying stored responses', 'Idempotency'],
      hints: [
        'The retry must look exactly like the first response to the client: same status, same payment. Nothing is created, but the status stays what it was.',
        java
          ? '`records.findByIdempotencyKey(key)` returns an `Optional`; `isCompleted()`, `getResponseStatus()`, `getPaymentId()`; `payments.findById(id)`; `PaymentResponse.error(409, ...)`.'
          : '`IdempotencyRecord.objects.filter(idempotency_key=...).first()`; `is_completed`, `response_status`, `payment`; `error(409, ...)`.',
        java
          ? 'If present: in progress → 409; otherwise `return new PaymentResponse(previous.getResponseStatus(), PaymentView.of(payments.findById(previous.getPaymentId()).orElseThrow()));`'
          : 'If found: in progress → `error(409, ...)`; otherwise `return previous.response_status, payment_json(previous.payment)`',
      ],
      references: java
        ? ['project-idempotency-record', 'java-optional', 'idempotency-key-header', 'http-201']
        : ['project-idempotency-record', 'django-querysets', 'idempotency-key-header', 'http-201'],
      verifiedBy: ['retry-is-replayed', 'declined-is-replayed', 'hidden:replay'],
      requires: ['reserve-key', 'store-outcome'],
    },
    {
      id: 'reject-reused-key',
      title: 'Reject a key reused with a different body',
      description:
        'Before replaying, compare the stored request fingerprint with the fingerprint of this request. If they differ, answer 422 with `{ "error": "..." }` and charge nothing.',
      file: service,
      region: 'replay',
      acceptance: [
        'Same key, any field different (amount, card, order): 422, no charge.',
        'The original body with that key is still replayed.',
      ],
      concepts: ['Request fingerprints', 'Detecting client bugs'],
      hints: [
        'A key identifies one operation. If the body changed, the client has a bug; replaying the old payment would hide it, and charging would break the key.',
        java
          ? '`fingerprint` is already computed for this request; the record has `getRequestFingerprint()`. `PaymentResponse.error(422, ...)`.'
          : '`fingerprint` is already computed for this request; the record has `request_fingerprint`. `error(422, ...)`.',
        'Check the fingerprint first, before the in-progress check and the replay: `if stored fingerprint != fingerprint → 422`.',
      ],
      references: ['project-idempotency-record', 'http-422', 'idempotency-key-header'],
      verifiedBy: ['key-reused-with-different-body', 'hidden:mismatch'],
      requires: ['reserve-key', 'store-outcome'],
    },
  ];
  return {
    modes: ['guided', 'interview'],
    tasks,
    references: [
      idempotencyDraft,
      recordTopic,
      processorTopic,
      ...frameworkTopics,
      HTTP_TOPICS.created,
      HTTP_TOPICS.badRequest,
      HTTP_TOPICS.conflict,
      status402,
      status422,
    ],
  };
}

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
