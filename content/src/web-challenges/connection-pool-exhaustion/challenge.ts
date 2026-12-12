import type { WebChallengeSource, WebReferenceTopic, WebTest } from '@pracstack/content-model';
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

/**
 * Enterprise incident: checkout holds one database transaction (and with it a
 * pooled connection, row locks, and on SQLite the write lock) while it waits
 * about 800 ms for the payment gateway. With a 2-connection pool and a 400 ms
 * connection timeout (Spring Boot) or a 0.4 s SQLite lock timeout (Django),
 * concurrent checkouts fail. The fix splits the checkout: reserve in a short
 * transaction, call the gateway outside any transaction, record the outcome in
 * a second short transaction (a decline marks the order PAYMENT_FAILED and
 * gives the stock back).
 *
 * The provided fake gateway records, per call, whether the calling thread had
 * a transaction open (and, Spring Boot, how many pooled connections were in
 * use); /api/_diagnostics/gateway-calls reports the last request's calls and
 * /api/_diagnostics/load-test runs concurrent checkouts in the application.
 *
 * Products: 1, 2, 3 visible tests; 4, 5, 6, 7 hidden tests; 8 and 10 task
 * tests; 9 the load test (stock 1000).
 */
const dir = challengeDir(import.meta.url);

const checkout = (productId: number, quantity: number, cardToken: string) => ({
  productId,
  quantity,
  cardToken,
});

const gatewayCalls = (calls: number) =>
  http.get('/api/_diagnostics/gateway-calls', {
    status: 200,
    json: [
      json.equals('gatewayCalls', calls),
      json.equals('callsInsideTransaction', 0),
      json.equals('safe', true),
    ],
  });

const stock = (productId: number, value: number) =>
  http.get(`/api/products/${productId}`, { status: 200, json: [json.equals('stock', value)] });

/**
 * Task tests (both frameworks): they call the two short transactions directly
 * through probe endpoints (<framework>/probes), so each step can be checked
 * before checkout() uses it. Product 8 (stock 25) and product 10 (stock 40) are
 * used by no other test.
 */
const TASK_TESTS: readonly WebTest[] = [
  test(
    'task-reserve',
    'task',
    'Reserving stores a PENDING_PAYMENT order and takes the stock; a short or unknown product changes nothing',
    [
      http.post('/__probe/reserve/8?quantity=2', undefined, {
        status: 200,
        json: [
          json.equals('result', 'reserved'),
          json.type('orderId', 'number'),
          json.equals('amount', 159.8),
        ],
        capture: { orderId: 'orderId' },
      }),
      http.get('/api/orders/{{orderId}}', {
        status: 200,
        json: [
          json.equals('status', 'PENDING_PAYMENT'),
          json.equals('productId', 8),
          json.equals('quantity', 2),
        ],
      }),
      stock(8, 23),
      http.post('/__probe/reserve/8?quantity=24', undefined, {
        status: 200,
        json: [json.equals('result', 'out-of-stock')],
      }),
      stock(8, 23),
      http.post('/__probe/reserve/999999?quantity=1', undefined, {
        status: 200,
        json: [json.equals('result', 'unknown-product')],
      }),
    ],
  ),
  test(
    'task-complete-checkout',
    'task',
    'Completing stores PAID with the reference, or PAYMENT_FAILED with the stock given back',
    [
      http.post('/__probe/reserve/10?quantity=3', undefined, {
        status: 200,
        capture: { paid: 'orderId' },
      }),
      http.post('/__probe/complete/{{paid}}?approved=true', undefined, {
        status: 200,
        json: [json.equals('status', 'PAID'), json.equals('paymentReference', 'PAY-PROBE')],
      }),
      http.get('/api/orders/{{paid}}', {
        status: 200,
        json: [json.equals('status', 'PAID'), json.equals('paymentReference', 'PAY-PROBE')],
      }),
      stock(10, 37),
      http.post('/__probe/reserve/10?quantity=5', undefined, {
        status: 200,
        capture: { failed: 'orderId' },
      }),
      stock(10, 32),
      http.post('/__probe/complete/{{failed}}?approved=false', undefined, {
        status: 200,
        json: [json.equals('status', 'PAYMENT_FAILED')],
      }),
      http.get('/api/orders/{{failed}}', {
        status: 200,
        json: [json.equals('status', 'PAYMENT_FAILED'), json.type('paymentReference', 'null')],
      }),
      stock(10, 37),
    ],
  ),
];

const DIAGNOSTICS_SUMMARY =
  '`GET /api/_diagnostics/gateway-calls` reports the payment gateway calls of the last request: `{ method, path, gatewayCalls, callsInsideTransaction, safe }` (Spring Boot also `callsHoldingConnection`). `POST /api/_diagnostics/load-test?checkouts=4` runs that many checkouts of product 9 at the same time inside the application and returns `{ checkouts, succeeded, failed, errors, gatewayCalls, callsInsideTransaction, allSucceeded }`. Every gateway call is also printed to the Output tab.';

const HTTP_REFERENCES: readonly WebReferenceTopic[] = [
  HTTP_TOPICS.created,
  HTTP_TOPICS.notFound,
  HTTP_TOPICS.conflict,
];

export const source: WebChallengeSource = {
  challenge: {
    id: 'connection-pool-exhaustion',
    version: 1,
    title: 'Fix Checkout Timeouts Under Load',
    summary:
      'Checkout works for one customer at a time but fails during a sale: every checkout holds a database transaction while it waits for the payment provider. Keep the database free during the call without losing a payment or a unit of stock.',
    difficulty: 'hard',
    category: 'database',
    estimatedMinutes: 50,
    access: 'free',
    competencies: [
      'spring-boot',
      'spring-data-jpa',
      'django',
      'production-support',
      'troubleshooting',
      'high-availability',
    ],
    prerequisiteSkills: [],
    objectives: [
      'Explain why a transaction held across a slow remote call exhausts a connection pool (or a database lock) under load.',
      'Reproduce a concurrency incident with a load test and confirm the cause with diagnostics.',
      'Split a long transaction into short ones around an external call.',
      'Keep data consistent across the split: a pending state, then the payment outcome, and compensation (stock given back) when the payment is declined.',
    ],
    learning: {
      primary: [
        'Finding what a request holds while it waits: a transaction, a pooled connection, row locks.',
        'Restructuring checkout into reserve (short transaction), the gateway call (no transaction) and complete (short transaction).',
        'Recording a declined payment as a compensating step: PAYMENT_FAILED and the stock given back.',
      ],
      supporting: [
        'How @Transactional joins an outer transaction (propagation REQUIRED), and why a separate bean is needed for the proxy (Spring Boot).',
        'transaction.atomic() as a decorator or a block, and nesting (Django).',
        'Atomic conditional updates (`stock = stock - n where stock >= n`).',
        'Detached entities: a change outside a transaction is not saved (Spring Boot).',
      ],
      provided: [
        'The project setup, the database (H2 or SQLite), the products (seed data) and the order model with its statuses.',
        'The fake payment gateway (about 800 ms per call, deterministic answers) and the diagnostics endpoints, including the load test.',
        'The checkout, order and product endpoints with their validation; the atomic stock updates.',
        'The pool settings (Spring Boot: 2 connections, 400 ms timeout) and the SQLite lock timeout (Django: 0.4 s), read-only.',
      ],
      extensions: [
        'Retries, idempotency keys, timeouts on the gateway call and cleaning up orders left in PENDING_PAYMENT after a crash are not part of this assignment.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Incident INC-5126, reported by the on-call engineer during the winter sale: "Checkout errors spiked to 60%. The logs are full of `Connection is not available, request timed out` (Spring Boot) and `database is locked` (Django). The database itself is idle. Single test orders work fine." The payment provider takes almost a second per charge, and the checkout code keeps its database transaction open for that whole second, so a handful of simultaneous customers use up every connection. Your job is to fix the checkout so the database is never held while the payment provider is called.',
      },
      { kind: 'heading', text: 'The checkout contract' },
      {
        kind: 'list',
        items: [
          '`POST /api/checkouts` with `{ "productId": 1, "quantity": 2, "cardToken": "tok_visa" }`. Validation is provided: a missing product id, a quantity outside 1 to 10 or a missing card token returns 400 with `{ "errors": { ... } }`.',
          'An unknown product returns 404 and not enough stock returns 409 with `{ "message", "productId" }`. In these cases nothing changes and the payment gateway is not called.',
          'Otherwise the stock is taken and an order is stored with status `PENDING_PAYMENT` and `amount` = unit price × quantity; then the card is charged.',
          "Approved: the order becomes `PAID` with the gateway's `paymentReference`; the response is 201 Created with a `Location` header `/api/orders/{id}` and the order.",
          'Declined (card token `tok_declined`): the order becomes `PAYMENT_FAILED` (no reference) and its stock is given back; the response is 402 Payment Required with the order.',
          'An order is `{ "id", "productId", "quantity", "amount", "status", "paymentReference" }`; `GET /api/orders/{id}` returns it and `GET /api/products/{id}` returns `{ "id", "name", "unitPrice", "stock" }`.',
        ],
      },
      { kind: 'heading', text: 'Reproducing the incident' },
      {
        kind: 'list',
        items: [
          'Send `POST /api/_diagnostics/load-test` from the HTTP client: it runs 4 checkouts at the same time inside the application and reports how many failed and why.',
          "Send a checkout, then `GET /api/_diagnostics/gateway-calls`: it shows the last request's gateway calls, how many happened inside a database transaction (`callsInsideTransaction`) and whether the database was left alone during all of them (`safe`). The Output tab prints a line for every gateway call.",
          'Spring Boot: the pool has 2 connections and a request waits at most 400 ms for one. Django: SQLite has one write lock, and a transaction waits at most 0.4 s for it. Both are read-only settings: making the pool bigger or the timeout longer only moves the limit.',
        ],
      },
      { kind: 'heading', text: 'The target' },
      {
        kind: 'list',
        items: [
          'Every gateway call happens outside any database transaction (`safe` is true), while the contract above still holds.',
          'The load test reports `allSucceeded: true` for 4 and for 6 simultaneous checkouts.',
        ],
      },
      { kind: 'heading', text: 'What is provided' },
      {
        kind: 'paragraph',
        text: 'You only change code inside the highlighted editable regions: the checkout and its two short database steps, reserve and complete. Everything else is provided and read-only. The Tasks tab lists the steps with hints; the Reference tab explains the APIs.',
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox with a fresh database, and tests send it real HTTP requests, in order, against one running instance. Visible tests show their requests and expectations; hidden tests check other products, declined payments, validation and a heavier load test, and report only their category.',
      },
    ],
    endpoints: [
      {
        method: 'POST',
        path: '/api/checkouts',
        summary: 'Check out one product: reserve the stock, charge the card, record the outcome.',
        exampleBody: JSON.stringify(checkout(1, 2, 'tok_visa'), null, 2),
        responses: [
          '201 Created with Location and the PAID order',
          '402 Payment Required with the PAYMENT_FAILED order',
          '400 Bad Request with { "errors": { ... } }',
          '404 Not Found for an unknown product',
          '409 Conflict with { "message", "productId" } when the stock is too low',
        ],
      },
      {
        method: 'GET',
        path: '/api/orders/1',
        summary: 'One order (provided).',
        responses: ['200 OK with the order', '404 Not Found'],
      },
      {
        method: 'GET',
        path: '/api/products/1',
        summary: 'One product with its stock (provided).',
        responses: ['200 OK with the product', '404 Not Found'],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/gateway-calls',
        summary:
          'The payment gateway calls of the last request and whether a transaction was open.',
        responses: ['200 OK with { "gatewayCalls", "callsInsideTransaction", "safe", ... }'],
      },
      {
        method: 'POST',
        path: '/api/_diagnostics/load-test?checkouts=4',
        summary: 'Runs 1 to 8 simultaneous checkouts of product 9 inside the application.',
        responses: ['200 OK with { "succeeded", "failed", "errors", "allSucceeded", ... }'],
      },
    ],
    hints: [
      'Reproduce first: run the load test, then a single checkout followed by the gateway-calls diagnostics. Which line of the checkout runs while the transaction is open?',
      'Do not make the pool bigger or wait longer: the fix is to hold the database only for the few milliseconds of real database work.',
      'Split the checkout in three: a short transaction that reserves (stock and a PENDING_PAYMENT order), the gateway call with no transaction, and a short transaction that records the outcome.',
      'A declined payment happens after the first transaction has committed, so nothing rolls it back: give the stock back yourself in the second transaction.',
    ],
    visibleTests: [
      test(
        'checkout-pays-order',
        'checkout',
        'A checkout charges the card outside any transaction, returns HTTP 201 with the PAID order, stores it and takes the stock',
        [
          http.post('/api/checkouts', checkout(1, 2, 'tok_visa'), {
            status: 201,
            json: [
              json.type('id', 'number'),
              json.equals('productId', 1),
              json.equals('quantity', 2),
              json.equals('amount', 178),
              json.equals('status', 'PAID'),
              json.type('paymentReference', 'string'),
            ],
            headers: [{ name: 'Location', matches: '/api/orders/\\d+$' }],
            capture: { id: 'id' },
          }),
          gatewayCalls(1),
          http.get('/api/orders/{{id}}', {
            status: 200,
            json: [json.equals('status', 'PAID'), json.type('paymentReference', 'string')],
          }),
          stock(1, 48),
        ],
      ),
      test(
        'declined-payment',
        'declined-payments',
        'A declined card returns HTTP 402 with a PAYMENT_FAILED order, and the stock is given back',
        [
          http.post('/api/checkouts', checkout(2, 3, 'tok_declined'), {
            status: 402,
            json: [
              json.equals('status', 'PAYMENT_FAILED'),
              json.equals('amount', 76.5),
              json.type('paymentReference', 'null'),
            ],
            capture: { id: 'id' },
          }),
          gatewayCalls(1),
          http.get('/api/orders/{{id}}', {
            status: 200,
            json: [json.equals('status', 'PAYMENT_FAILED')],
          }),
          stock(2, 100),
        ],
      ),
      test(
        'load-test',
        'load',
        'Four simultaneous checkouts all succeed (POST /api/_diagnostics/load-test)',
        [
          http.post('/api/_diagnostics/load-test?checkouts=4', undefined, {
            status: 200,
            json: [
              json.equals('succeeded', 4),
              json.equals('callsInsideTransaction', 0),
              json.equals('allSucceeded', true),
            ],
          }),
        ],
      ),
      test(
        'out-of-stock-not-charged',
        'stock',
        'Not enough stock returns HTTP 409 without calling the gateway or changing the stock',
        [
          http.post('/api/checkouts', checkout(3, 5, 'tok_visa'), {
            status: 409,
            json: [json.equals('productId', 3)],
          }),
          http.get('/api/_diagnostics/gateway-calls', {
            status: 200,
            json: [json.equals('gatewayCalls', 0)],
          }),
          stock(3, 2),
        ],
      ),
    ],
  },
  hiddenTests: [
    test('paid-order-persisted', 'persistence', 'stores the PAID status and reference', [
      http.post('/api/checkouts', checkout(5, 1, 'tok_mastercard'), {
        status: 201,
        json: [json.equals('status', 'PAID'), json.equals('amount', 64.95)],
        capture: { id: 'id' },
      }),
      http.get('/api/orders/{{id}}', {
        status: 200,
        json: [
          json.equals('status', 'PAID'),
          json.type('paymentReference', 'string'),
          json.equals('quantity', 1),
          json.equals('amount', 64.95),
        ],
      }),
      stock(5, 29),
    ]),
    test(
      'decline-releases-stock',
      'declined-payments',
      'gives the stock of a declined order back so it can be sold again',
      [
        http.post('/api/checkouts', checkout(4, 10, 'tok_declined'), {
          status: 402,
          json: [json.equals('status', 'PAYMENT_FAILED')],
          capture: { id: 'id' },
        }),
        gatewayCalls(1),
        stock(4, 20),
        http.get('/api/orders/{{id}}', {
          status: 200,
          json: [json.equals('status', 'PAYMENT_FAILED'), json.type('paymentReference', 'null')],
        }),
        http.post('/api/checkouts', checkout(4, 10, 'tok_visa'), {
          status: 201,
          json: [json.equals('status', 'PAID')],
        }),
        http.post('/api/checkouts', checkout(4, 10, 'tok_visa'), {
          status: 201,
          json: [json.equals('status', 'PAID')],
        }),
        stock(4, 0),
      ],
    ),
    test(
      'gateway-outside-transaction',
      'transactions',
      'calls the gateway with no transaction open, for approved and declined payments',
      [
        http.post('/api/checkouts', checkout(7, 1, 'tok_visa'), { status: 201 }),
        http.get('/api/_diagnostics/gateway-calls', {
          status: 200,
          json: [
            json.equals('path', '/api/checkouts'),
            json.equals('gatewayCalls', 1),
            json.equals('callsInsideTransaction', 0),
            json.equals('safe', true),
          ],
        }),
        http.post('/api/checkouts', checkout(7, 2, 'tok_declined'), { status: 402 }),
        gatewayCalls(1),
        stock(7, 14),
      ],
    ),
    test('heavier-load', 'load', 'six simultaneous checkouts all succeed', [
      http.post('/api/_diagnostics/load-test?checkouts=6', undefined, {
        status: 200,
        json: [
          json.equals('succeeded', 6),
          json.equals('gatewayCalls', 6),
          json.equals('callsInsideTransaction', 0),
          json.equals('allSucceeded', true),
        ],
      }),
    ]),
    test(
      'invalid-not-charged',
      'validation',
      'rejects invalid input and unknown products without calling the gateway',
      [
        http.post('/api/checkouts', checkout(1, 0, 'tok_visa'), {
          status: 400,
          json: [json.exists('errors.quantity')],
        }),
        http.post('/api/checkouts', checkout(1, 11, 'tok_visa'), {
          status: 400,
          json: [json.exists('errors.quantity')],
        }),
        http.post(
          '/api/checkouts',
          { productId: 1, quantity: 1 },
          { status: 400, json: [json.exists('errors.cardToken')] },
        ),
        http.post('/api/checkouts', checkout(999999, 1, 'tok_visa'), {
          status: 404,
          json: [json.equals('productId', 999999)],
        }),
        http.get('/api/_diagnostics/gateway-calls', {
          status: 200,
          json: [json.equals('gatewayCalls', 0)],
        }),
      ],
    ),
    test('stock-limit', 'stock', 'sells the last units and then answers 409', [
      http.post('/api/checkouts', checkout(6, 10, 'tok_visa'), {
        status: 201,
        json: [json.equals('amount', 350)],
      }),
      stock(6, 0),
      http.post('/api/checkouts', checkout(6, 1, 'tok_visa'), {
        status: 409,
        json: [json.equals('productId', 6)],
      }),
      http.get('/api/_diagnostics/gateway-calls', {
        status: 200,
        json: [json.equals('gatewayCalls', 0)],
      }),
      stock(6, 0),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 · Spring Data JPA (Hibernate 7) · HikariCP',
      database: 'h2',
      editable: [
        'src/main/java/com/pracstack/checkout/service/CheckoutService.java',
        'src/main/java/com/pracstack/checkout/service/CheckoutTransactions.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/checkout/CheckoutApplication.java',
        'src/main/java/com/pracstack/checkout/diagnostics/DiagnosticsController.java',
        'src/main/java/com/pracstack/checkout/diagnostics/DiagnosticsFilter.java',
        'src/main/java/com/pracstack/checkout/diagnostics/GatewayCallLog.java',
      ],
      entryFile: 'src/main/java/com/pracstack/checkout/service/CheckoutService.java',
      spring: { mainClass: 'com.pracstack.checkout.CheckoutApplication', librarySet: 'jpa' },
      taskTests: TASK_TESTS,
      guide: {
        modes: ['guided', 'interview'],
        tasks: [
          {
            id: 'reserve',
            title: 'Reserve the stock in a short transaction',
            description:
              'Implement `CheckoutTransactions.reserve`: find the product, take the stock with `takeStock`, store a PENDING_PAYMENT order and return a `Reservation`, all in one transaction of its own. The current checkout code shows how; move that part here.',
            file: 'src/main/java/com/pracstack/checkout/service/CheckoutTransactions.java',
            region: 'reserve',
            acceptance: [
              'The order is stored as PENDING_PAYMENT with amount = unit price × quantity, and the stock goes down.',
              'An unknown product throws `UnknownProductException`, too little stock `OutOfStockException`; neither changes anything.',
            ],
            concepts: ['@Transactional on a separate bean', 'Atomic conditional update'],
            hints: [
              'This step does only database work, so it can be a transaction of a few milliseconds. It ends (commits) when the method returns.',
              '`@Transactional` on the method; `products.findById(id).orElseThrow(() -> new UnknownProductException(id))`; `products.takeStock(id, quantity)` returns 0 when the stock is too low (it needs a transaction); `orders.save(new CustomerOrder(productId, quantity, amount))` returns the order with its id.',
              'Copy the first half of the current `checkout` (up to `orders.save`), annotate the method with `@Transactional`, and end with `return new Reservation(order.getId(), amount);`.',
            ],
            references: [
              'spring-transactional-propagation',
              'project-checkout-model',
              'project-repositories',
            ],
            verifiedBy: ['task-reserve', 'hidden:stock', 'hidden:validation'],
          },
          {
            id: 'complete',
            title: 'Record the outcome in a second short transaction',
            description:
              "Implement `CheckoutTransactions.complete`: load the order and record the gateway's answer in a transaction of its own. Approved: PAID with the reference. Declined: PAYMENT_FAILED, and give the stock back (the reservation has already committed, so nothing rolls it back).",
            file: 'src/main/java/com/pracstack/checkout/service/CheckoutTransactions.java',
            region: 'complete',
            acceptance: [
              'GET /api/orders/{id} shows the new status (and the reference when paid).',
              "After a declined payment the product's stock is back where it was.",
            ],
            concepts: ['Dirty checking', 'Detached entities', 'Compensating actions'],
            hints: [
              'Changes to an entity are saved only if it is managed, that is loaded inside the transaction that commits them. Outside a transaction, `findById` returns a detached copy and changing it saves nothing.',
              '`@Transactional`; `orders.findById(orderId).orElseThrow()`; `order.markPaid(payment.reference())` or `order.markPaymentFailed()`; `products.giveBackStock(order.getProductId(), order.getQuantity())`; `OrderView.of(order)`.',
              'Inside a `@Transactional` method: load the order, `if (payment.approved()) markPaid(...) else { markPaymentFailed(); giveBackStock(...); }`, then `return OrderView.of(order);` (the change is saved at commit).',
            ],
            references: [
              'spring-transactional-propagation',
              'jpa-managed-entities',
              'project-checkout-model',
              'project-repositories',
            ],
            verifiedBy: [
              'task-complete-checkout',
              'hidden:persistence',
              'hidden:declined-payments',
            ],
          },
          {
            id: 'split-checkout',
            title: 'Call the gateway outside any transaction',
            description:
              'Rewrite `CheckoutService.checkout` so it holds no transaction: reserve, then charge the card, then complete. Remove its `@Transactional`, or the two steps join its transaction and the gateway is called with it still open.',
            file: 'src/main/java/com/pracstack/checkout/service/CheckoutService.java',
            region: 'checkout',
            acceptance: [
              '`GET /api/_diagnostics/gateway-calls` after a checkout shows `"callsInsideTransaction": 0` and `"safe": true`.',
              'The load test reports `allSucceeded: true`; approved checkouts return 201, declined ones 402.',
            ],
            concepts: [
              'Transaction boundaries',
              'Propagation REQUIRED',
              'Remote calls outside transactions',
            ],
            hints: [
              'A transaction that is open when the gateway is called keeps its pooled connection (and its row locks) for the whole call. Which method opens it?',
              'With the default propagation (REQUIRED), a `@Transactional` method called from inside another transaction joins it instead of starting its own; REQUIRES_NEW would start a second one and hold two connections. So `checkout` itself must not be `@Transactional`. `transactions.reserve(request)`, `gateway.charge(orderId, amount, cardToken)`, `transactions.complete(orderId, payment)`.',
              '`Reservation r = transactions.reserve(request); PaymentResult payment = gateway.charge(r.orderId(), r.amount(), request.cardToken()); OrderView order = transactions.complete(r.orderId(), payment);` then return `Paid(order)` or `Declined(order)`.',
            ],
            references: ['spring-transactional-propagation', 'hikari-pool', 'project-diagnostics'],
            verifiedBy: [
              'checkout-pays-order',
              'declined-payment',
              'load-test',
              'out-of-stock-not-charged',
              'hidden:transactions',
              'hidden:load',
            ],
            requires: ['reserve', 'complete'],
          },
        ],
        references: [
          {
            id: 'spring-transactional-propagation',
            title: '@Transactional and propagation',
            source: 'framework',
            section: 'Transactions',
            summary:
              'A `@Transactional` method of a Spring bean runs in a transaction that holds one pooled JDBC connection from begin to commit. Propagation REQUIRED (the default) joins a transaction that is already open on the thread; REQUIRES_NEW suspends it and opens a second one (a second connection). The annotation works through a proxy, so it applies when another bean calls the method, not when the class calls its own method.',
            signatures: [
              '@Transactional',
              '@Transactional(propagation = Propagation.REQUIRES_NEW)',
              'TransactionSynchronizationManager.isActualTransactionActive()',
            ],
            example:
              '@Service\nclass Shelves {\n    @Transactional\n    public void moveBook(long bookId, long shelfId) { ... } // commits on return\n}',
            docUrl:
              'https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/tx-propagation.html',
          },
          {
            id: 'jpa-managed-entities',
            title: 'Managed and detached entities',
            source: 'framework',
            section: 'Transactions',
            summary:
              "An entity loaded inside a transaction is managed: Hibernate compares it with its loaded state at commit and writes the changes (dirty checking), with no explicit save. Loaded outside a transaction (with `spring.jpa.open-in-view=false`), the repository's own short transaction has ended and the entity is detached: changing it changes only the Java object.",
            signatures: ['Optional<T> findById(ID id)', '<S extends T> S save(S entity)'],
            docUrl: 'https://docs.hibernate.org/orm/7.0/userguide/html_single/#pc',
          },
          {
            id: 'hikari-pool',
            title: 'HikariCP connection pool',
            source: 'framework',
            section: 'Transactions',
            summary:
              'Spring Boot\'s default pool. `maximum-pool-size` connections exist at most; a thread that needs one when all are in use waits `connection-timeout` milliseconds and then fails with "Connection is not available, request timed out". Each open transaction keeps one connection until it ends, so the time a transaction stays open, not the time spent in SQL, decides how many requests the pool can serve.',
            signatures: [
              'spring.datasource.hikari.maximum-pool-size=2',
              'spring.datasource.hikari.connection-timeout=400',
            ],
            docUrl: 'https://github.com/brettwooldridge/HikariCP#gear-configuration-knobs-baby',
          },
          {
            id: 'project-checkout-model',
            title: 'CustomerOrder, Reservation, OrderView, CheckoutResult (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'A new `CustomerOrder(productId, quantity, amount)` is PENDING_PAYMENT; `markPaid(reference)` and `markPaymentFailed()` change its status. `Reservation(orderId, amount)` is what reserve returns. `OrderView.of(order)` is the API shape. `CheckoutResult.Paid(order)` answers 201, `CheckoutResult.Declined(order)` 402. `PaymentResult` has `approved()` and `reference()`.',
            signatures: [
              'record Reservation(long orderId, BigDecimal amount)',
              'static OrderView of(CustomerOrder order)',
              'PaymentResult charge(long orderId, BigDecimal amount, String cardToken)',
            ],
          },
          {
            id: 'project-repositories',
            title: 'ProductRepository and OrderRepository (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`takeStock` subtracts in one UPDATE only if enough stock is left and returns 1 (taken) or 0 (too little). `giveBackStock` adds it back. Both need a transaction: without one they throw `TransactionRequiredException`.',
            signatures: [
              'int takeStock(long id, int quantity)',
              'int giveBackStock(long id, int quantity)',
              'Optional<CustomerOrder> findById(Long id)',
            ],
          },
          {
            id: 'project-diagnostics',
            title: 'Diagnostics (provided)',
            source: 'project',
            section: 'Project code',
            summary: DIAGNOSTICS_SUMMARY,
          },
          ...HTTP_REFERENCES,
        ],
      },
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'sqlite',
      editable: ['shop/services.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'shop/__init__.py',
        'shop/apps.py',
        'shop/urls.py',
        'shop/diagnostics.py',
        'shop/migrations/__init__.py',
        'shop/migrations/0001_initial.py',
        'fixtures/seed.json',
      ],
      entryFile: 'shop/services.py',
      taskTests: TASK_TESTS,
      guide: {
        modes: ['guided', 'interview'],
        tasks: [
          {
            id: 'reserve',
            title: 'Reserve the stock in a short transaction',
            description:
              'Implement `reserve(product_id, quantity)`: find the product, take the stock with a conditional update, create a PENDING_PAYMENT order and return a `Reservation`, inside one `transaction.atomic()` block of its own. The current `checkout` shows how; move that part here.',
            file: 'shop/services.py',
            region: 'reserve',
            acceptance: [
              'The order is stored as PENDING_PAYMENT with amount = unit price × quantity, and the stock goes down.',
              'An unknown product raises `UnknownProduct`, too little stock `OutOfStock`; neither changes anything.',
            ],
            concepts: ['transaction.atomic as a block', 'Atomic conditional update'],
            hints: [
              'This step does only database work, so its transaction lasts a few milliseconds. It commits when the `with` block ends.',
              '`with transaction.atomic():`; `Product.objects.filter(pk=..., stock__gte=quantity).update(stock=F("stock") - quantity)` returns the number of rows changed (0 when the stock is too low); `Order.objects.create(product=..., quantity=..., amount=...)`; `Reservation(order_id=..., amount=...)`.',
              'Move the first half of the current `checkout` (up to `Order.objects.create`) into a `with transaction.atomic():` block, then `return Reservation(order_id=order.id, amount=amount)`.',
            ],
            references: ['django-transactions', 'django-atomic-nesting', 'project-shop'],
            verifiedBy: ['task-reserve', 'hidden:stock', 'hidden:validation'],
          },
          {
            id: 'complete',
            title: 'Record the outcome in a second short transaction',
            description:
              'Implement `complete(order_id, payment)`: in a `transaction.atomic()` block of its own, load the order and record the answer. Approved: PAID with the reference. Declined: PAYMENT_FAILED, and give the stock back (the reservation has already committed, so nothing rolls it back). Return the order.',
            file: 'shop/services.py',
            region: 'complete',
            acceptance: [
              'GET /api/orders/{id} shows the new status (and the reference when paid).',
              "After a declined payment the product's stock is back where it was.",
            ],
            concepts: ['Saving model changes', 'Compensating actions'],
            hints: [
              'Setting attributes on a model instance changes only the Python object: the row changes when you call `save()`.',
              '`Order.objects.get(pk=order_id)`; `payment.approved` and `payment.reference`; `PAID` and `PAYMENT_FAILED` from `.models`; `Product.objects.filter(pk=order.product_id).update(stock=F("stock") + order.quantity)`; `order.save()`.',
              '`with transaction.atomic():` load the order; `if payment.approved:` set status and reference, `else:` set PAYMENT_FAILED and give the stock back; `order.save()`; return the order.',
            ],
            references: ['django-transactions', 'project-shop'],
            verifiedBy: [
              'task-complete-checkout',
              'hidden:persistence',
              'hidden:declined-payments',
            ],
          },
          {
            id: 'split-checkout',
            title: 'Call the gateway outside any transaction',
            description:
              "Rewrite `checkout` so it holds no transaction: `reserve`, then `gateway.charge`, then `complete`. Remove the `@transaction.atomic` decorator, or the two blocks become savepoints inside it and the gateway is called with the transaction (and SQLite's write lock) still held.",
            file: 'shop/services.py',
            region: 'checkout',
            acceptance: [
              '`GET /api/_diagnostics/gateway-calls` after a checkout shows `"callsInsideTransaction": 0` and `"safe": true`.',
              'The load test reports `allSucceeded: true`; approved checkouts return 201, declined ones 402.',
            ],
            concepts: [
              'Transaction boundaries',
              'Nested atomic blocks (savepoints)',
              'Remote calls outside transactions',
            ],
            hints: [
              "While a transaction is open, SQLite's write lock (on PostgreSQL: the connection and the row locks) stays with this request, so everyone else waits for the whole gateway call. Which line opens the transaction?",
              'An `atomic` block inside another one does not commit on its own: it becomes a savepoint of the outer transaction. So `checkout` itself must not be atomic. `reserve(product_id, quantity)`, `gateway.charge(order_id, amount, card_token)`, `complete(order_id, payment)`.',
              '`r = reserve(product_id, quantity)`, `payment = gateway.charge(r.order_id, r.amount, card_token)`, `return complete(r.order_id, payment)`.',
            ],
            references: ['django-atomic-nesting', 'sqlite-locking', 'project-diagnostics'],
            verifiedBy: [
              'checkout-pays-order',
              'declined-payment',
              'load-test',
              'out-of-stock-not-charged',
              'hidden:transactions',
              'hidden:load',
            ],
            requires: ['reserve', 'complete'],
          },
        ],
        references: [
          DJANGO_TOPICS.transactions,
          {
            id: 'django-atomic-nesting',
            title: 'Nested atomic blocks',
            source: 'framework',
            section: 'Transactions',
            summary:
              '`transaction.atomic` works as a decorator or a `with` block. The outermost block opens the transaction and commits when it exits; an inner block only creates a savepoint, so nothing is committed until the outermost one ends. `connection.in_atomic_block` tells whether a transaction is open.',
            signatures: [
              '@transaction.atomic',
              'with transaction.atomic():',
              'connection.in_atomic_block',
            ],
            example:
              'def move_book(book_id, shelf_id):\n    with transaction.atomic():\n        ...  # commits here, at the end of the block',
            docUrl:
              'https://docs.djangoproject.com/en/5.2/topics/db/transactions/#controlling-transactions-explicitly',
          },
          {
            id: 'sqlite-locking',
            title: 'SQLite locking',
            source: 'framework',
            section: 'Transactions',
            summary:
              'SQLite allows one writing transaction at a time. With `transaction_mode: IMMEDIATE`, a transaction takes the write lock when it begins and keeps it until it commits; another connection waits up to `timeout` seconds and then fails with "database is locked". On PostgreSQL the same mistake holds a pooled connection and row locks instead.',
            signatures: ['"OPTIONS": {"timeout": 0.4, "transaction_mode": "IMMEDIATE"}'],
            docUrl:
              'https://docs.djangoproject.com/en/5.2/ref/databases/#database-is-locked-errors',
          },
          {
            id: 'project-shop',
            title: 'Models, gateway and checkout types (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`Product(name, unit_price, stock)`; `Order(product, quantity, amount, status, payment_reference)`, status `PENDING_PAYMENT` by default, then `PAID` or `PAYMENT_FAILED`. `gateway.charge(order_id, amount, card_token)` takes about 800 ms and returns `PaymentResult(approved, reference)`. `Reservation(order_id, amount)`, `UnknownProduct(product_id)` and `OutOfStock(product_id)` are in `checkout_types.py`.',
            signatures: [
              'gateway.charge(order_id, amount, card_token) -> PaymentResult',
              'Reservation(order_id, amount)',
            ],
          },
          {
            id: 'project-diagnostics',
            title: 'Diagnostics (provided)',
            source: 'project',
            section: 'Project code',
            summary: DIAGNOSTICS_SUMMARY,
          },
          ...HTTP_REFERENCES,
        ],
      },
    }),
  ],
};

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
