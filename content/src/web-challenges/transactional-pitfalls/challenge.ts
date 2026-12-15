import type { WebChallengeSource, WebReferenceTopic, WebTask } from '@pracstack/content-model';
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
 * Transactional Pitfalls (Spring Boot, Spring Data JPA, H2): a running checkout
 * service whose data ends up half-written. Four transaction bugs, each its own
 * task, all fixed with transaction configuration (annotations), not new logic:
 *
 * 1. Self-invocation: the controller calls `checkout`, which calls the
 *    `@Transactional placeOrder` on `this`, so no transaction applies: every
 *    repository call commits on its own and an out-of-stock line leaves the
 *    earlier lines' stock reduced.
 * 2. Rollback rules: `PaymentDeclinedException` is checked, and checked
 *    exceptions commit by default: a declined card leaves stock reserved and a
 *    PENDING order.
 * 3. Propagation: the declined-payment record (AttemptLog, a separate bean)
 *    joins the checkout transaction (REQUIRED), so once 1 and 2 are fixed it is
 *    rolled back with the order; it needs REQUIRES_NEW.
 * 4. Rollback-only: LoyaltyService.award throws for customers without a
 *    loyalty account; the exception crosses award's transactional proxy, which
 *    marks the shared transaction rollback-only, and the catch in placeOrder
 *    cannot undo that: the commit fails with UnexpectedRollbackException (500).
 *
 * Bugs 3 and 4 are hidden while bug 1 is there (no shared transaction); their
 * tasks require the earlier ones. The committed state is read through the
 * contract endpoints; /api/_diagnostics/last-request reports the physical
 * commits and rollbacks of the last request.
 *
 * Products and customers are dedicated to tests so stock and points checks do
 * not depend on each other: visible tests use products 1–6 and customers
 * C-1xx, hidden tests products 7–16 and customers C-2xx/C-3xx.
 */
const dir = challengeDir(import.meta.url);

const SERVICE = 'src/main/java/com/pracstack/checkout/service';

const order = (customerId: string, paymentToken: string, lines: readonly [number, number][]) => ({
  customerId,
  paymentToken,
  lines: lines.map(([productId, quantity]) => ({ productId, quantity })),
});

const lastRequest = '/api/_diagnostics/last-request';

const SPRING_TX = 'https://docs.spring.io/spring-framework/reference/data-access/transaction';

const REFERENCES: readonly WebReferenceTopic[] = [
  {
    id: 'spring-transactional-proxy',
    title: '@Transactional and the proxy',
    source: 'framework',
    section: 'Transactions',
    summary:
      'Spring applies `@Transactional` with a proxy around the bean: the transaction starts when a call from another bean enters the proxy and ends (commit or rollback) when that call returns or throws. A call from one method to another of the same object (`this.other()`, or just `other()`) never passes the proxy, so the annotation of the called method is ignored (self-invocation). Put the annotation on the method other beans call, or move the method to another bean.',
    signatures: [
      '@Transactional',
      '@Transactional(rollbackFor = ..., noRollbackFor = ..., propagation = ...)',
    ],
    example:
      '@Service\nclass LibraryService {\n    @Transactional            // applies: BookController calls lend(...) on the bean\n    public void lend(long bookId) { reserve(bookId); }\n\n    @Transactional            // ignored when called from lend(): same object\n    public void reserve(long bookId) { ... }\n}',
    docUrl: `${SPRING_TX}/declarative/annotations.html`,
  },
  {
    id: 'spring-rollback-rules',
    title: 'Rollback rules: rollbackFor and noRollbackFor',
    source: 'framework',
    section: 'Transactions',
    summary:
      'By default a transaction rolls back when a RuntimeException or an Error leaves the transactional method, and COMMITS when a checked exception (a subclass of Exception that is not a RuntimeException) leaves it. `rollbackFor = SomeCheckedException.class` adds a rollback rule; `noRollbackFor = SomeRuntimeException.class` removes one. The rules belong to the method whose proxy started or joined the transaction: a rule on a self-invoked method does nothing.',
    signatures: [
      '@Transactional(rollbackFor = BookUnavailableException.class)',
      '@Transactional(noRollbackFor = NoWaitingListException.class)',
    ],
    example:
      '@Transactional(rollbackFor = BookUnavailableException.class)\npublic Loan lend(long bookId) throws BookUnavailableException { ... }',
    docUrl: `${SPRING_TX}/declarative/rolling-back.html`,
  },
  {
    id: 'spring-propagation',
    title: 'Propagation: REQUIRED, REQUIRES_NEW and others',
    source: 'framework',
    section: 'Transactions',
    summary:
      '`REQUIRED` (the default) joins the caller’s transaction, or starts one if there is none: whatever it writes commits or rolls back with the caller. `REQUIRES_NEW` suspends the caller’s transaction and runs in a new, independent one that commits when the method returns, even if the caller rolls back later (it uses a second database connection meanwhile). `NESTED` is a savepoint in the same transaction: an outer rollback removes it too. `SUPPORTS` joins a transaction when there is one. Propagation, like every attribute, only applies to calls through the proxy.',
    signatures: [
      '@Transactional(propagation = Propagation.REQUIRES_NEW)',
      'import org.springframework.transaction.annotation.Propagation;',
    ],
    example:
      '@Service\nclass AccessLog {   // a separate bean, called from LibraryService\n    @Transactional(propagation = Propagation.REQUIRES_NEW)\n    public void recordRefusal(long bookId) { ... }   // kept even if the lending rolls back\n}',
    docUrl: `${SPRING_TX}/declarative/tx-propagation.html`,
  },
  {
    id: 'spring-rollback-only',
    title: 'Rollback-only and UnexpectedRollbackException',
    source: 'framework',
    section: 'Transactions',
    summary:
      'When a method that joined an existing transaction throws an exception its rollback rules roll back for, the proxy cannot roll back on its own: it marks the whole transaction rollback-only. Catching the exception in the caller does not clear the mark. When the outer method then returns normally, the commit turns into a rollback and Spring throws `UnexpectedRollbackException` ("Transaction silently rolled back because it has been marked as rollback-only"). Fixes: do not let an expected outcome cross a transactional proxy as an exception (return a result instead), exclude it with `noRollbackFor` on the called method, or give the called method its own transaction (`REQUIRES_NEW`).',
    signatures: [
      'org.springframework.transaction.UnexpectedRollbackException',
      '@Transactional(noRollbackFor = ...)',
    ],
    docUrl: `${SPRING_TX}/strategies.html`,
  },
  {
    id: 'project-diagnostics',
    title: 'Transaction diagnostics (provided)',
    source: 'project',
    section: 'Project code',
    summary:
      '`GET /api/_diagnostics/last-request` returns `{ "method", "path", "status", "transactions", "committed", "rolledBack" }` for the last request outside /api/_diagnostics: `transactions` lists every physical database transaction that ended during it, in order ("commit" or "rollback"). A method that joins an existing transaction is not a physical transaction. The Output tab shows the SQL statements and the transaction manager’s log: "Creating new transaction", "Participating in existing transaction", "Suspending current transaction", "Initiating transaction rollback".',
  },
  {
    id: 'project-checkout',
    title: 'The checkout code (provided)',
    source: 'project',
    section: 'Project code',
    summary:
      '`CheckoutController` calls `checkoutService.checkout(request)` and turns `PaymentDeclinedException` into 402, `OutOfStockException` into 409 and `UnknownProductException` into 404. `placeOrder` reserves stock line by line, stores the order as PENDING, charges the card (`PaymentGateway.charge` throws the checked `PaymentDeclinedException` for tok_declined and tok_no_funds), records a decline with `AttemptLog.recordDeclined`, marks the order PAID and awards loyalty points with `LoyaltyService.award`, catching `LoyaltyAccountMissingException`. Spring Data repository methods run in their own transaction when none is active, and join the active one otherwise.',
    signatures: [
      'OrderView checkout(CheckoutRequest request) throws PaymentDeclinedException',
      'OrderView placeOrder(CheckoutRequest request) throws PaymentDeclinedException',
      'void AttemptLog.recordDeclined(String customerId, String reason)',
      'void LoyaltyService.award(String customerId, int points)',
    ],
  },
  HTTP_TOPICS.conflict,
  HTTP_TOPICS.serverError,
];

const TASKS: WebTask[] = [
  {
    id: 'transaction-boundary',
    title: 'An out-of-stock order leaves stock half-updated',
    description:
      'Warehouse report: an order failed with "out of stock" for the second line, yet the first line’s stock went down. Reproduce it: `POST /api/checkout` for C-102 with two Monitor Arms (product 3) and five USB-C Docks (product 2, only 3 in stock), then `GET /api/_diagnostics/last-request` and `GET /api/products/3`. Make the whole checkout one transaction.',
    file: `${SERVICE}/CheckoutService.java`,
    region: 'transaction-boundary',
    acceptance: [
      'A checkout that fails with 409 or 404 changes no stock and stores no order.',
      'The failed checkout commits no database transaction (`committed` is 0 in the diagnostics).',
      'A successful checkout still returns 201 with the PAID order.',
    ],
    concepts: ['Transactional proxies', 'Self-invocation', 'Transaction boundaries'],
    hints: [
      '`placeOrder` is annotated `@Transactional`, but the diagnostics show several commits for one request: each repository call ran in its own transaction. Who calls `placeOrder`, and does that call go through the Spring proxy?',
      'The controller calls `checkout` on the bean (through the proxy); `checkout` calls `placeOrder` on `this`, which bypasses the proxy, so the annotation on `placeOrder` never applies. The transaction must start at the method other beans call.',
      'Annotate `checkout` with `@Transactional` (the transaction then covers `placeOrder` too, as a plain method call). Send the same request again: the diagnostics should show one rollback and no commit.',
    ],
    references: [
      'spring-transactional-proxy',
      'project-diagnostics',
      'project-checkout',
      'http-409',
    ],
    verifiedBy: ['out-of-stock-changes-nothing', 'hidden:atomicity'],
  },
  {
    id: 'rollback-on-decline',
    title: 'A declined card still reserves stock',
    description:
      'Support report: customers whose card was declined see an error, but a PENDING order shows up in their history and the stock stays reserved. Reproduce it with `paymentToken` `tok_declined` for C-103 and one Webcam (product 4), then read `/api/products/4` and `/api/orders?customerId=C-103`.',
    file: `${SERVICE}/CheckoutService.java`,
    region: 'transaction-boundary',
    acceptance: [
      'A declined payment returns 402 with `{ "error": "payment-declined", "reason" }`, changes no stock and stores no order.',
      'The same customer can retry with a valid card, and only that order is stored.',
    ],
    concepts: ['Rollback rules', 'Checked exceptions'],
    hints: [
      'The transaction does end, but it commits. Which exceptions make Spring roll back by default, and what kind of exception is `PaymentDeclinedException`?',
      '`PaymentDeclinedException extends Exception`: a checked exception, and by default a transaction commits when a checked exception leaves the method. `@Transactional` has an attribute to roll back for it as well. It has to be on the method whose proxy started the transaction.',
      'On `checkout`: `@Transactional(rollbackFor = PaymentDeclinedException.class)`. Keep the exception checked: the controller turns it into 402. A rule on the self-invoked `placeOrder` would be ignored.',
    ],
    references: ['spring-rollback-rules', 'spring-transactional-proxy', 'project-checkout'],
    verifiedBy: ['declined-payment-changes-nothing', 'hidden:rollback'],
  },
  {
    id: 'keep-declined-attempt',
    title: 'Declined payments disappear from the attempt log',
    description:
      'Fraud team: every declined payment must be in the checkout-attempt log (`GET /api/checkout-attempts?customerId=...`), even though the order itself is rolled back. Before your rollback fix the record survived only because nothing rolled back. Now it is rolled back with the order. Make the record independent of the checkout’s transaction.',
    file: `${SERVICE}/AttemptLog.java`,
    region: 'record-declined',
    acceptance: [
      'After a declined payment, the attempt log has one PAYMENT_DECLINED entry with the reason, and stock and orders are unchanged.',
      'Successful and out-of-stock checkouts add no entry.',
    ],
    concepts: ['Propagation', 'REQUIRES_NEW', 'Independent transactions'],
    hints: [
      'With the default propagation, `recordDeclined` joins the checkout’s transaction, so its insert is rolled back with everything else. It needs a transaction of its own that commits before the checkout rolls back.',
      '`Propagation.REQUIRES_NEW` suspends the caller’s transaction and runs the method in a new one. `AttemptLog` is a separate bean, so the call from `CheckoutService` goes through its proxy and the propagation applies.',
      '`@Transactional(propagation = Propagation.REQUIRES_NEW)` on `recordDeclined` (import `org.springframework.transaction.annotation.Propagation`). Putting `REQUIRES_NEW` on another method of `AttemptLog` that `recordDeclined` calls would be self-invocation again, and would not work.',
    ],
    references: ['spring-propagation', 'spring-transactional-proxy', 'project-diagnostics'],
    verifiedBy: ['declined-attempt-is-logged', 'hidden:audit'],
    // The bug only shows once a declined checkout rolls back.
    requires: ['rollback-on-decline'],
  },
  {
    id: 'loyalty-rollback-only',
    title: 'Customers without a loyalty account get HTTP 500',
    description:
      'Loyalty team: the loyalty step is best effort, and a customer without a loyalty account must still be able to order. With one transaction around the checkout, C-106 (no account) gets HTTP 500 and the Output tab shows `UnexpectedRollbackException: Transaction silently rolled back because it has been marked as rollback-only`, although `placeOrder` catches `LoyaltyAccountMissingException`. Fix it without losing the points of customers who have an account.',
    file: `${SERVICE}/LoyaltyService.java`,
    region: 'award',
    acceptance: [
      'A customer without a loyalty account gets 201 and a PAID order; the stock goes down.',
      'A customer with an account gets one point per whole dollar of the total; a declined payment awards nothing.',
    ],
    concepts: [
      'Rollback-only transactions',
      'UnexpectedRollbackException',
      'Exceptions across proxies',
    ],
    hints: [
      'The exception is caught, but only after it passed the transactional proxy of `award`. What does that proxy do with a runtime exception when the transaction it joined belongs to someone else?',
      'A method that joined a transaction cannot roll back alone: its proxy marks the whole transaction rollback-only, and the commit at the end of `checkout` then fails. `noRollbackFor` on `award` tells its proxy that this exception is not a reason to roll back. (Returning without throwing when there is no account also works.)',
      'On `award`: `@Transactional(noRollbackFor = LoyaltyAccountMissingException.class)`. A `noRollbackFor` on `checkout` comes too late: `award`’s proxy has already marked the transaction.',
    ],
    references: ['spring-rollback-only', 'spring-rollback-rules', 'http-500'],
    verifiedBy: ['order-without-loyalty-account', 'hidden:loyalty'],
    // The shared transaction this bug needs exists only once the checkout is one transaction.
    requires: ['transaction-boundary'],
  },
];

export const source: WebChallengeSource = {
  challenge: {
    id: 'transactional-pitfalls',
    version: 1,
    title: 'Transactional Pitfalls: Half-Written Orders',
    summary:
      'A Spring Boot checkout service leaves orders half-written: stock reduced for failed orders, PENDING orders for declined cards, lost fraud records, and HTTP 500 for customers without a loyalty account. Find out where each transaction really starts and ends, and fix it.',
    difficulty: 'hard',
    category: 'database',
    estimatedMinutes: 60,
    access: 'free',
    competencies: ['transactions', 'debugging', 'spring-data-jpa'],
    prerequisiteSkills: [],
    learning: {
      primary: [
        'Finding where a transaction really starts: @Transactional applies only to calls through the Spring proxy, never to self-invocation.',
        'Rollback rules: checked exceptions commit by default; rollbackFor and noRollbackFor, on the right method.',
        'Propagation: keeping a record that must survive a rollback with REQUIRES_NEW in a separate bean.',
        'Rollback-only transactions: why catching an exception thrown through an inner transactional proxy still ends in UnexpectedRollbackException.',
        'Proving what was committed with HTTP requests and transaction diagnostics instead of trusting the response.',
      ],
      supporting: [
        'Spring Data repository methods run in their own transaction when none is active.',
        'Reading the transaction manager log in the application output.',
        'HTTP 402, 404 and 409 for business outcomes.',
      ],
      provided: [
        'The whole checkout logic, entities, repositories, controllers and seed data (H2 in memory).',
        'A fake payment gateway with test card tokens.',
        'The transaction diagnostics endpoint, SQL logging and transaction manager logging.',
      ],
      extensions: [
        'Optimistic locking for concurrent checkouts, refunds and a real payment provider are not part of this assignment.',
      ],
    },
    objectives: [
      'Explain why a @Transactional method called on this runs without a transaction, and fix the transaction boundary.',
      'Make a checked exception roll back a transaction with a rollback rule on the right method.',
      'Keep an audit record that must survive a rollback with REQUIRES_NEW in a separate bean.',
      'Diagnose UnexpectedRollbackException caused by an exception crossing an inner transactional proxy.',
      'Verify committed state through the API and the diagnostics endpoint after each fix.',
    ],
    instructions: [
      {
        kind: 'paragraph',
        text: 'You are on call for the checkout service of an online office-supplies shop (Spring Boot, Spring Data JPA, Hibernate, an H2 in-memory database). Since the last release, several teams report data that is "half written". The checkout logic itself is correct and provided; the problems are all about where transactions start, end, commit and roll back. Every fix is a change to transaction configuration in a highlighted editable region.',
      },
      { kind: 'heading', text: 'Incident reports' },
      {
        kind: 'list',
        items: [
          'Warehouse (INC-4101): "An order for 2 Monitor Arms and 5 USB-C Docks failed with out of stock, but the Monitor Arm stock went down by 2."',
          'Support (INC-4102): "Customers whose card was declined got an error, yet a PENDING order appears in their history and the stock is reserved."',
          'Fraud team (INC-4103): "We rely on the checkout-attempt log to spot card testing. Every declined payment must be recorded there, even though the order is not placed."',
          'Loyalty team (INC-4104): "Loyalty points are best effort. A customer without a loyalty account must still be able to check out. A colleague who tried a transaction fix in staging saw HTTP 500 and UnexpectedRollbackException for those customers."',
        ],
      },
      {
        kind: 'paragraph',
        text: 'INC-4103 and INC-4104 are hidden by the first bug: while there is no shared transaction, nothing is rolled back at all. They appear as soon as you fix INC-4101 and INC-4102. That is expected; the Tasks tab marks those tasks "Cannot be verified yet" until then.',
      },
      { kind: 'heading', text: 'The contract' },
      {
        kind: 'list',
        items: [
          '`POST /api/checkout` with `{ "customerId", "paymentToken", "lines": [{ "productId", "quantity" }] }`. Card tokens: `tok_declined` (reason `card-declined`) and `tok_no_funds` (reason `insufficient-funds`) are declined; any other token, such as `tok_visa`, is charged.',
          'Success: 201 Created, a `Location` header `/api/orders/{id}`, and the order `{ "id", "customerId", "status": "PAID", "total", "lines": [{ "productId", "quantity", "unitPrice" }] }`. The stock of every product goes down by its quantity, and a customer with a loyalty account gets one point per whole dollar of the total.',
          'All or nothing: a checkout that fails changes no stock and stores no order. Not enough stock: 409 `{ "error": "out-of-stock", "productId" }`. Unknown product: 404 `{ "error": "unknown-product", "productId" }`. Declined card: 402 `{ "error": "payment-declined", "reason" }`. Invalid body: 400.',
          'A declined payment, and only a declined payment, adds an entry `{ "id", "customerId", "outcome": "PAYMENT_DECLINED", "reason" }` to the checkout-attempt log, which stays even though the checkout is rolled back.',
          'A customer without a loyalty account checks out normally (201) and gets no points.',
          'Reading what was committed: `GET /api/products/{id}` (`{ "id", "name", "price", "stock" }`), `GET /api/orders?customerId=C-101` (oldest first), `GET /api/orders/{id}`, `GET /api/checkout-attempts?customerId=C-101` and `GET /api/loyalty/{customerId}` (`{ "customerId", "points" }`, 404 without an account).',
        ],
      },
      { kind: 'heading', text: 'Transaction diagnostics' },
      {
        kind: 'paragraph',
        text: '`GET /api/_diagnostics/last-request` (read-only, provided) describes the last request outside /api/_diagnostics: `{ "method", "path", "status", "transactions": ["commit", "rollback", ...], "committed", "rolledBack" }`. It counts physical database transactions: a method that joins an existing transaction is not one. Send it with the HTTP client right after the request you are investigating. The Output tab also shows every SQL statement and the transaction manager’s log ("Creating new transaction with name [...]", "Participating in existing transaction", "Initiating transaction rollback").',
      },
      { kind: 'heading', text: 'Seed data' },
      {
        kind: 'list',
        items: [
          'Products 1–16, for example 1 Mechanical Keyboard (89.00, stock 50), 2 USB-C Dock (129.00, stock 3), 3 Monitor Arm (45.00, stock 20), 4 Webcam (64.50, stock 10), 5 Desk Lamp (30.00, stock 10), 6 Headset (79.00, stock 10). `GET /api/products` lists them all.',
          'Loyalty accounts: C-101 (120 points), C-105, C-301 and C-401. Every other customer has none.',
        ],
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance. After each failing checkout they read the stock, the orders, the attempt log or the diagnostics to check what was really committed. Hidden tests check other failure points (a third line out of stock, an unknown product, a retry after a decline, several declines in a row) and report only their category. JSON is compared by value: numbers compare numerically.',
      },
    ],
    endpoints: [
      {
        method: 'POST',
        path: '/api/checkout',
        summary: 'Check out: reserve stock, store the order, charge the card, award points.',
        exampleBody: JSON.stringify(
          order('C-102', 'tok_visa', [
            [3, 2],
            [2, 5],
          ]),
          null,
          2,
        ),
        responses: [
          '201 Created with Location and the PAID order',
          '400 Bad Request',
          '402 Payment Required with { "error": "payment-declined", "reason" }',
          '404 Not Found with { "error": "unknown-product", "productId" }',
          '409 Conflict with { "error": "out-of-stock", "productId" }',
        ],
      },
      {
        method: 'GET',
        path: '/api/products/3',
        summary: 'One product with its committed stock.',
        responses: ['200 OK with the product', '404 Not Found'],
      },
      {
        method: 'GET',
        path: '/api/orders?customerId=C-102',
        summary: 'The committed orders of a customer, oldest first.',
        responses: ['200 OK with an array of orders'],
      },
      {
        method: 'GET',
        path: '/api/orders/1',
        summary: 'One order.',
        responses: ['200 OK with the order', '404 Not Found'],
      },
      {
        method: 'GET',
        path: '/api/checkout-attempts?customerId=C-104',
        summary: 'The checkout-attempt log of a customer (declined payments), oldest first.',
        responses: ['200 OK with an array of attempts'],
      },
      {
        method: 'GET',
        path: '/api/loyalty/C-101',
        summary: 'The loyalty points of a customer.',
        responses: ['200 OK with { "customerId", "points" }', '404 Not Found without an account'],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/last-request',
        summary:
          'Diagnostics: the physical transactions committed and rolled back by the last request.',
        responses: [
          '200 OK with { "method", "path", "status", "transactions", "committed", "rolledBack" }',
        ],
      },
    ],
    hints: [
      'Reproduce each report, then call `GET /api/_diagnostics/last-request`: how many transactions did one checkout commit? One correct checkout is one transaction.',
      'A `@Transactional` method only gets a transaction when another bean calls it through the Spring proxy.',
      'Checked exceptions do not roll back a transaction unless you say so.',
      'A record that must survive a rollback needs its own transaction, started through a proxy.',
      'An exception that crosses a transactional proxy inside someone else’s transaction marks that transaction rollback-only, even if you catch it afterwards.',
    ],
    visibleTests: [
      test(
        'reads-shop-data',
        'reading',
        'Products, loyalty points and a customer without orders can be read (provided)',
        [
          http.get('/api/products/2', {
            status: 200,
            json: [
              json.equals('name', 'USB-C Dock'),
              json.equals('price', 129),
              json.equals('stock', 3),
            ],
          }),
          http.get('/api/loyalty/C-101', { status: 200, json: [json.equals('points', 120)] }),
          http.get('/api/loyalty/C-106', { status: 404 }),
          http.get('/api/orders?customerId=C-100', {
            status: 200,
            json: [json.equals('length', 0)],
          }),
          http.get(lastRequest, {
            status: 200,
            json: [json.equals('path', '/api/orders'), json.type('transactions', 'array')],
          }),
        ],
      ),
      test(
        'places-order',
        'checkout',
        'A paid checkout returns HTTP 201 with the PAID order, lowers the stock and awards points (already works)',
        [
          http.post('/api/checkout', order('C-101', 'tok_visa', [[1, 2]]), {
            status: 201,
            json: [
              json.type('id', 'number'),
              json.equals('customerId', 'C-101'),
              json.equals('status', 'PAID'),
              json.equals('total', 178),
              json.equals('lines.0.productId', 1),
              json.equals('lines.0.quantity', 2),
              json.equals('lines.0.unitPrice', 89),
            ],
            headers: [{ name: 'Location', matches: '/api/orders/\\d+$' }],
            capture: { id: 'id' },
          }),
          http.get('/api/orders/{{id}}', { status: 200, json: [json.equals('status', 'PAID')] }),
          http.get('/api/products/1', { status: 200, json: [json.equals('stock', 48)] }),
          http.get('/api/loyalty/C-101', { status: 200, json: [json.equals('points', 298)] }),
        ],
      ),
      test(
        'out-of-stock-changes-nothing',
        'atomicity',
        'INC-4101: an order whose second line is out of stock returns HTTP 409, commits no transaction and changes no stock',
        [
          http.post(
            '/api/checkout',
            order('C-102', 'tok_visa', [
              [3, 2],
              [2, 5],
            ]),
            {
              status: 409,
              json: [json.equals('error', 'out-of-stock'), json.equals('productId', 2)],
            },
          ),
          http.get(lastRequest, {
            status: 200,
            json: [json.equals('path', '/api/checkout'), json.equals('committed', 0)],
          }),
          http.get('/api/products/3', { status: 200, json: [json.equals('stock', 20)] }),
          http.get('/api/products/2', { status: 200, json: [json.equals('stock', 3)] }),
          http.get('/api/orders?customerId=C-102', {
            status: 200,
            json: [json.equals('length', 0)],
          }),
        ],
      ),
      test(
        'declined-payment-changes-nothing',
        'rollback',
        'INC-4102: a declined card returns HTTP 402, keeps the stock and stores no order',
        [
          http.post('/api/checkout', order('C-103', 'tok_declined', [[4, 1]]), {
            status: 402,
            json: [
              json.equals('error', 'payment-declined'),
              json.equals('reason', 'card-declined'),
            ],
          }),
          http.get('/api/products/4', { status: 200, json: [json.equals('stock', 10)] }),
          http.get('/api/orders?customerId=C-103', {
            status: 200,
            json: [json.equals('length', 0)],
          }),
        ],
      ),
      test(
        'declined-attempt-is-logged',
        'audit',
        'INC-4103: a declined card is rolled back but stays in the checkout-attempt log',
        [
          http.post('/api/checkout', order('C-104', 'tok_no_funds', [[5, 1]]), {
            status: 402,
            json: [json.equals('reason', 'insufficient-funds')],
          }),
          http.get('/api/products/5', { status: 200, json: [json.equals('stock', 10)] }),
          http.get('/api/checkout-attempts?customerId=C-104', {
            status: 200,
            json: [
              json.equals('length', 1),
              json.equals('0.outcome', 'PAYMENT_DECLINED'),
              json.equals('0.reason', 'insufficient-funds'),
            ],
          }),
        ],
      ),
      test(
        'order-without-loyalty-account',
        'loyalty',
        'INC-4104: a customer without a loyalty account checks out with HTTP 201 and the order is stored',
        [
          http.post('/api/checkout', order('C-106', 'tok_visa', [[6, 1]]), {
            status: 201,
            json: [json.equals('status', 'PAID'), json.equals('total', 79)],
          }),
          http.get('/api/orders?customerId=C-106', {
            status: 200,
            json: [json.equals('length', 1), json.equals('0.status', 'PAID')],
          }),
          http.get('/api/products/6', { status: 200, json: [json.equals('stock', 9)] }),
          http.get('/api/loyalty/C-106', { status: 404 }),
        ],
      ),
    ],
  },
  hiddenTests: [
    test(
      'third-line-out-of-stock',
      'atomicity',
      'an order whose third line is out of stock changes none of the three products',
      [
        http.post(
          '/api/checkout',
          order('C-201', 'tok_visa', [
            [7, 2],
            [8, 3],
            [9, 5],
          ]),
          { status: 409, json: [json.equals('productId', 9)] },
        ),
        http.get(lastRequest, { status: 200, json: [json.equals('committed', 0)] }),
        http.get('/api/products/7', { status: 200, json: [json.equals('stock', 10)] }),
        http.get('/api/products/8', { status: 200, json: [json.equals('stock', 10)] }),
        http.get('/api/products/9', { status: 200, json: [json.equals('stock', 2)] }),
        http.get('/api/orders?customerId=C-201', { status: 200, json: [json.equals('length', 0)] }),
        http.get('/api/checkout-attempts?customerId=C-201', {
          status: 200,
          json: [json.equals('length', 0)],
        }),
      ],
    ),
    test(
      'unknown-product-changes-nothing',
      'atomicity',
      'an order with an unknown product in its second line returns 404 and changes nothing',
      [
        http.post(
          '/api/checkout',
          order('C-202', 'tok_visa', [
            [12, 1],
            [999, 1],
          ]),
          { status: 404, json: [json.equals('productId', 999)] },
        ),
        http.get('/api/products/12', { status: 200, json: [json.equals('stock', 10)] }),
        http.get('/api/orders?customerId=C-202', { status: 200, json: [json.equals('length', 0)] }),
      ],
    ),
    test(
      'declined-then-retry',
      'rollback',
      'a declined two-line order changes nothing; the retry with a valid card is stored once',
      [
        http.post(
          '/api/checkout',
          order('C-203', 'tok_declined', [
            [10, 1],
            [11, 2],
          ]),
          { status: 402, json: [json.equals('error', 'payment-declined')] },
        ),
        http.get('/api/products/10', { status: 200, json: [json.equals('stock', 5)] }),
        http.get('/api/products/11', { status: 200, json: [json.equals('stock', 10)] }),
        http.get('/api/orders?customerId=C-203', { status: 200, json: [json.equals('length', 0)] }),
        http.post(
          '/api/checkout',
          order('C-203', 'tok_visa', [
            [10, 1],
            [11, 2],
          ]),
          { status: 201, json: [json.equals('status', 'PAID'), json.equals('total', 297)] },
        ),
        http.get('/api/products/10', { status: 200, json: [json.equals('stock', 4)] }),
        http.get('/api/products/11', { status: 200, json: [json.equals('stock', 8)] }),
        http.get('/api/orders?customerId=C-203', {
          status: 200,
          json: [
            json.equals('length', 1),
            json.equals('0.status', 'PAID'),
            json.equals('0.total', 297),
          ],
        }),
      ],
    ),
    test(
      'attempt-log-entries',
      'audit',
      'every declined payment is logged with its reason; successful and out-of-stock checkouts are not',
      [
        http.post('/api/checkout', order('C-204', 'tok_declined', [[13, 1]]), { status: 402 }),
        http.post('/api/checkout', order('C-204', 'tok_no_funds', [[13, 1]]), { status: 402 }),
        http.get('/api/products/13', { status: 200, json: [json.equals('stock', 10)] }),
        http.get('/api/checkout-attempts?customerId=C-204', {
          status: 200,
          json: [
            json.equals('length', 2),
            json.equals('0.reason', 'card-declined'),
            json.equals('1.reason', 'insufficient-funds'),
            json.equals('1.outcome', 'PAYMENT_DECLINED'),
          ],
        }),
        http.post('/api/checkout', order('C-204', 'tok_visa', [[13, 1]]), { status: 201 }),
        http.post('/api/checkout', order('C-204', 'tok_visa', [[13, 50]]), { status: 409 }),
        http.get('/api/checkout-attempts?customerId=C-204', {
          status: 200,
          json: [json.equals('length', 2)],
        }),
        http.get('/api/orders?customerId=C-204', { status: 200, json: [json.equals('length', 1)] }),
      ],
    ),
    test(
      'loyalty-best-effort',
      'loyalty',
      'customers without an account check out normally; customers with one get their points, and a decline awards none',
      [
        http.post('/api/checkout', order('C-205', 'tok_visa', [[14, 2]]), {
          status: 201,
          json: [json.equals('status', 'PAID'), json.equals('total', 19)],
        }),
        http.get('/api/orders?customerId=C-205', { status: 200, json: [json.equals('length', 1)] }),
        http.get('/api/products/14', { status: 200, json: [json.equals('stock', 8)] }),
        http.post('/api/checkout', order('C-301', 'tok_visa', [[16, 1]]), { status: 201 }),
        http.get('/api/loyalty/C-301', { status: 200, json: [json.equals('points', 75)] }),
        http.post('/api/checkout', order('C-301', 'tok_declined', [[16, 1]]), { status: 402 }),
        http.get('/api/loyalty/C-301', { status: 200, json: [json.equals('points', 75)] }),
        http.get('/api/products/16', { status: 200, json: [json.equals('stock', 9)] }),
      ],
    ),
    test('order-readback', 'reading', 'stores the order with its lines in order', [
      http.post(
        '/api/checkout',
        order('C-206', 'tok_visa', [
          [15, 1],
          [14, 1],
        ]),
        { status: 201, capture: { id: 'id' } },
      ),
      http.get('/api/orders/{{id}}', {
        status: 200,
        json: [
          json.equals('customerId', 'C-206'),
          json.equals('status', 'PAID'),
          json.equals('total', 108.5),
          json.equals('lines.length', 2),
          json.equals('lines.0.productId', 15),
          json.equals('lines.1.productId', 14),
          json.equals('lines.1.unitPrice', 9.5),
        ],
      }),
      http.get('/api/orders/999999', { status: 404 }),
      http.post('/api/checkout', order('C-206', 'tok_visa', []), { status: 400 }),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 (Spring MVC, Spring Data JPA, Hibernate 7)',
      database: 'h2',
      editable: [
        `${SERVICE}/CheckoutService.java`,
        `${SERVICE}/AttemptLog.java`,
        `${SERVICE}/LoyaltyService.java`,
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/checkout/CheckoutApplication.java',
        'src/main/java/com/pracstack/checkout/data/SeedData.java',
        'src/main/java/com/pracstack/checkout/diagnostics/CountingTransactionManager.java',
        'src/main/java/com/pracstack/checkout/diagnostics/DiagnosticsController.java',
        'src/main/java/com/pracstack/checkout/diagnostics/DiagnosticsFilter.java',
        'src/main/java/com/pracstack/checkout/diagnostics/TransactionConfig.java',
        'src/main/java/com/pracstack/checkout/diagnostics/TransactionLog.java',
      ],
      entryFile: `${SERVICE}/CheckoutService.java`,
      spring: { mainClass: 'com.pracstack.checkout.CheckoutApplication', librarySet: 'jpa' },
      guide: { modes: ['guided', 'interview'], tasks: TASKS, references: REFERENCES },
    }),
  ],
};

export const mutants: readonly Mutant[] = readMutants(dir, 'spring-boot');
