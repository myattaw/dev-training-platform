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

/**
 * Send the Email After the Commit: a coffee-equipment shop sends "your order
 * is confirmed" from inside the order transaction, before the stock
 * reservation that can still fail and roll the order back. The learner
 * replaces the direct send with a transactional outbox row and implements the
 * relay that sends pending rows after the commit, retrying failures.
 *
 * The contract requires the outbox (not only an after-commit hook): an email
 * sent from an after-commit callback is never sent for a rolled-back order,
 * but it is lost when the mail server is down at that moment, and there is
 * nothing left to retry. Placing an order never talks to the mail server.
 *
 * Every test dispatches until its messages are sent, so no test leaves
 * pending messages behind (the relay sends ALL pending messages); each test
 * uses its own recipients.
 */
const dir = challengeDir(import.meta.url);

type Fw = 'spring-boot' | 'django';

const order = (customerEmail: string, lines: readonly [number, number][]) => ({
  customerEmail,
  lines: lines.map(([productId, quantity]) => ({ productId, quantity })),
});

const sentTo = (email: string) => `/api/_diagnostics/sent-emails?to=${email}`;
const outboxOf = (email: string) => `/api/outbox?recipient=${email}`;
const dispatch = (sent: number, failed: number) =>
  http.post('/api/outbox/dispatch', undefined, {
    status: 200,
    json: [json.equals('sent', sent), json.equals('failed', failed)],
  });
const gateway = (settings: Readonly<Record<string, unknown>>) =>
  http.post('/api/_diagnostics/mail-gateway', settings, { status: 200 });
const count = (path: string, length: number) =>
  http.get(path, { status: 200, json: [json.equals('length', length)] });

export const source: WebChallengeSource = {
  challenge: {
    id: 'send-email-after-commit',
    version: 1,
    title: 'Send the Email After the Commit',
    summary:
      'Customers get "your order is confirmed" for orders that were rolled back, and confirmations vanish when the mail server hiccups. Move the email into a transactional outbox and write the relay that delivers it exactly once per order, with retries.',
    difficulty: 'hard',
    category: 'architecture',
    estimatedMinutes: 50,
    access: 'free',
    competencies: ['transactions', 'transactional-outbox', 'reliability'],
    prerequisiteSkills: [],
    learning: {
      primary: [
        'Why a side effect outside the database (an email) must not happen inside a transaction that can still roll back.',
        'The transactional outbox: the message is a row written in the same transaction as the order.',
        'A relay that sends pending messages after the commit, marks them sent only after the gateway accepted them, and never sends a message twice.',
        'Handling a failing gateway: the message stays pending and is retried, and one failure neither stops nor undoes the other deliveries.',
      ],
      supporting: [
        'Why an after-commit hook (Spring @TransactionalEventListener / TransactionSynchronization, Django transaction.on_commit) prevents emails for rolled-back orders but can still lose messages.',
        'At-least-once delivery and its limits.',
        'Reproducing failures with a fake gateway and diagnostics endpoints.',
      ],
      provided: [
        'The order logic, stock reservation, models or entities, repositories, views or controllers, migrations and seed data.',
        'The outbox table with helpers that record a successful or failed attempt.',
        'A fake mail gateway with diagnostics: the emails it sent, and switches that make it fail.',
        'The dispatch endpoint that runs the relay once (a scheduler in production).',
      ],
      extensions: [
        'A real scheduler, exponential backoff, a maximum number of attempts with a dead-letter status, and idempotency keys at the mail provider are not part of this assignment.',
      ],
    },
    objectives: [
      'Explain why sending an email inside a database transaction can notify customers about orders that never existed.',
      'Write a message to a transactional outbox in the same transaction as the business change.',
      'Implement an outbox relay that sends each message once and marks it sent only after delivery.',
      'Keep failed messages pending for retry without blocking or undoing other deliveries.',
      'Compare the outbox with after-commit hooks and choose the one that cannot lose messages.',
    ],
    instructions: [
      {
        kind: 'paragraph',
        text: 'A coffee-equipment shop confirms every order by email. The order code is provided and correct: it runs in one database transaction and reserves stock as its last step, so an order can still fail (409) and be rolled back after it was created. The confirmation email is sent in the middle of that transaction.',
      },
      { kind: 'heading', text: 'Incident reports' },
      {
        kind: 'list',
        items: [
          'Support (INC-5201): "A customer received \'Your order #57 is confirmed\', but order 57 does not exist and the checkout showed out of stock."',
          'Customer success (INC-5202): "During last night\'s mail server maintenance, orders went through but some customers never got a confirmation, and nothing retried."',
          'A previous attempt moved the email into an after-commit hook. It fixed INC-5201 but not INC-5202: when the mail server fails right after the commit, the message exists nowhere any more and cannot be retried. The team decided on a transactional outbox.',
        ],
      },
      { kind: 'heading', text: 'The design you implement' },
      {
        kind: 'list',
        items: [
          'Placing an order never talks to the mail server. Inside the order transaction it writes one outbox message (recipient, subject, body; status `PENDING`, 0 attempts) for the confirmation email. A rolled-back order therefore leaves no message behind, and a committed order always has one.',
          'The relay (`POST /api/outbox/dispatch`; a scheduler calls it every few seconds in production, the tests and you call it directly) sends every `PENDING` message, oldest first, through the mail gateway and answers `{ "sent": n, "failed": m }` for that run.',
          'A message is marked `SENT` only after the gateway accepted it, and a `SENT` message is never sent again. Every attempt, successful or not, adds 1 to `attempts`.',
          'When the gateway fails (it throws), the message stays `PENDING` with the error in `lastError`, and the next run retries it. A failure does not stop the run: the other pending messages are still sent, and messages already sent in the same run stay `SENT`.',
          'Delivery is at least once: if the relay crashed between sending and recording the success, the email would be sent again on the next run. That is the accepted trade-off of an outbox (and much better than losing it); it is not tested here.',
        ],
      },
      { kind: 'heading', text: 'The contract' },
      {
        kind: 'list',
        items: [
          '`POST /api/orders` with `{ "customerEmail", "lines": [{ "productId", "quantity" }] }` returns 201 with `{ "id", "customerEmail", "total", "status": "CONFIRMED" }` and a `Location` header, 409 `{ "error": "out-of-stock", "productId" }`, 404 `{ "error": "unknown-product", "productId" }` or 400. It answers 201 even when the mail server is down.',
          '`GET /api/orders?email=...` lists a customer’s committed orders; `GET /api/products` the products and their stock.',
          '`GET /api/outbox?recipient=...` lists the outbox messages of a recipient, oldest first: `{ "id", "recipient", "subject", "status", "attempts", "lastError" }`.',
          '`POST /api/outbox/dispatch` runs the relay once and returns `{ "sent", "failed" }`.',
        ],
      },
      { kind: 'heading', text: 'Mail gateway diagnostics' },
      {
        kind: 'list',
        items: [
          'The mail gateway is a provided fake. `GET /api/_diagnostics/sent-emails?to=ana@example.com` lists the emails it really sent to that address, oldest first (`{ "to", "subject", "body" }`); without `to`, all of them.',
          '`POST /api/_diagnostics/mail-gateway` with `{ "failNext": 2 }` makes the next 2 sends fail, and `{ "failTo": "gus@example.com" }` makes every send to that address fail. `{}` makes the gateway work again.',
          'Every email sent or refused is also printed in the Output tab. Use the HTTP client to reproduce both incidents before you change anything.',
        ],
      },
      { kind: 'heading', text: 'Seed data' },
      {
        kind: 'paragraph',
        text: 'Products: 1 Espresso Beans (18.50, stock 100), 2 Milk Frother (45.00, stock 2), 3 Pour-Over Kettle (39.00, stock 50), 4 Tamper (25.00, stock 1), 5 Coffee Scale (32.00, stock 50).',
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance. They place orders, switch the fake mail gateway into failure modes, call the relay, and check the emails really sent and the outbox. Hidden tests cover more failure patterns (several failures in a row, one recipient that keeps failing among others, repeated relay runs) and report only their category.',
      },
    ],
    endpoints: [
      {
        method: 'POST',
        path: '/api/orders',
        summary: 'Place an order; writes the confirmation to the outbox.',
        exampleBody: JSON.stringify(
          order('ben@example.com', [
            [3, 1],
            [2, 5],
          ]),
          null,
          2,
        ),
        responses: [
          '201 Created with the order',
          '400 Bad Request',
          '404 Not Found with { "error": "unknown-product", "productId" }',
          '409 Conflict with { "error": "out-of-stock", "productId" }',
        ],
      },
      {
        method: 'GET',
        path: '/api/orders?email=ana@example.com',
        summary: 'The committed orders of a customer.',
        responses: ['200 OK with an array of orders'],
      },
      {
        method: 'GET',
        path: '/api/outbox?recipient=ana@example.com',
        summary: 'The outbox messages of a recipient, oldest first.',
        responses: ['200 OK with an array of messages'],
      },
      {
        method: 'POST',
        path: '/api/outbox/dispatch',
        summary: 'Run the relay once: send every pending message.',
        responses: ['200 OK with { "sent", "failed" }'],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/sent-emails?to=ana@example.com',
        summary: 'Diagnostics: the emails the fake mail gateway really sent.',
        responses: ['200 OK with an array of { "to", "subject", "body" }'],
      },
      {
        method: 'POST',
        path: '/api/_diagnostics/mail-gateway',
        summary: 'Diagnostics: make the fake mail gateway fail ({} makes it work again).',
        exampleBody: JSON.stringify({ failNext: 1 }, null, 2),
        responses: ['200 OK with the settings'],
      },
    ],
    hints: [
      'An email cannot be rolled back. Anything that leaves the database (email, message, HTTP call) must happen after the commit, from something that survives the commit.',
      'Write the confirmation as an outbox row in the order transaction; the relay sends it later.',
      'Mark a message sent only after the gateway accepted it, and only pick up messages that are still pending.',
      'Catch the gateway failure per message: record it, keep the message pending, and continue with the next one.',
    ],
    visibleTests: [
      test(
        'writes-outbox-message',
        'outbox',
        'INC-5201: placing an order writes one PENDING outbox message and sends no email yet',
        [
          http.post('/api/orders', order('ana@example.com', [[1, 2]]), {
            status: 201,
            json: [
              json.type('id', 'number'),
              json.equals('customerEmail', 'ana@example.com'),
              json.equals('total', 37),
              json.equals('status', 'CONFIRMED'),
            ],
            headers: [{ name: 'Location', matches: '/api/orders/\\d+$' }],
          }),
          count(sentTo('ana@example.com'), 0),
          http.get(outboxOf('ana@example.com'), {
            status: 200,
            json: [
              json.equals('length', 1),
              json.equals('0.status', 'PENDING'),
              json.equals('0.attempts', 0),
              json.type('0.subject', 'string'),
            ],
          }),
          http.post('/api/outbox/dispatch', undefined, { status: 200 }),
        ],
      ),
      test(
        'rolled-back-order-sends-nothing',
        'rollback',
        'INC-5201: an order rolled back by the stock check leaves no outbox message and sends no email',
        [
          http.post(
            '/api/orders',
            order('ben@example.com', [
              [3, 1],
              [2, 5],
            ]),
            {
              status: 409,
              json: [json.equals('error', 'out-of-stock'), json.equals('productId', 2)],
            },
          ),
          count('/api/orders?email=ben@example.com', 0),
          count(outboxOf('ben@example.com'), 0),
          http.post('/api/outbox/dispatch', undefined, { status: 200 }),
          count(sentTo('ben@example.com'), 0),
        ],
      ),
      test(
        'dispatch-sends-once',
        'delivery',
        'The relay sends a pending confirmation once, marks it SENT, and sends nothing on the next run',
        [
          http.post('/api/orders', order('cara@example.com', [[5, 1]]), { status: 201 }),
          dispatch(1, 0),
          http.get(sentTo('cara@example.com'), {
            status: 200,
            json: [json.equals('length', 1), json.equals('0.to', 'cara@example.com')],
          }),
          http.get(outboxOf('cara@example.com'), {
            status: 200,
            json: [json.equals('0.status', 'SENT'), json.equals('0.attempts', 1)],
          }),
          dispatch(0, 0),
          count(sentTo('cara@example.com'), 1),
        ],
      ),
      test(
        'retries-after-outage',
        'retry',
        'INC-5202: when the mail server fails once, the message stays PENDING and the next run sends it',
        [
          gateway({ failNext: 1 }),
          http.post('/api/orders', order('dan@example.com', [[5, 1]]), { status: 201 }),
          dispatch(0, 1),
          count(sentTo('dan@example.com'), 0),
          http.get(outboxOf('dan@example.com'), {
            status: 200,
            json: [
              json.equals('0.status', 'PENDING'),
              json.equals('0.attempts', 1),
              json.type('0.lastError', 'string'),
            ],
          }),
          dispatch(1, 0),
          count(sentTo('dan@example.com'), 1),
          http.get(outboxOf('dan@example.com'), {
            status: 200,
            json: [json.equals('0.status', 'SENT'), json.equals('0.attempts', 2)],
          }),
        ],
      ),
    ],
  },
  hiddenTests: [
    test(
      'rolled-back-orders-never-email',
      'rollback',
      'failed orders (out of stock, unknown product) never produce an email; the successful retry produces exactly one',
      [
        http.post('/api/orders', order('eve@example.com', [[4, 2]]), { status: 409 }),
        http.post('/api/orders', order('eve@example.com', [[999, 1]]), { status: 404 }),
        dispatch(0, 0),
        count(sentTo('eve@example.com'), 0),
        count('/api/orders?email=eve@example.com', 0),
        count(outboxOf('eve@example.com'), 0),
        http.post('/api/orders', order('eve@example.com', [[4, 1]]), { status: 201 }),
        dispatch(1, 0),
        count(sentTo('eve@example.com'), 1),
        count(outboxOf('eve@example.com'), 1),
      ],
    ),
    test(
      'one-email-per-order',
      'delivery',
      'two orders give two emails, and further relay runs send nothing again',
      [
        http.post('/api/orders', order('fay@example.com', [[1, 1]]), { status: 201 }),
        http.post('/api/orders', order('fay@example.com', [[3, 1]]), { status: 201 }),
        dispatch(2, 0),
        dispatch(0, 0),
        dispatch(0, 0),
        count(sentTo('fay@example.com'), 2),
        http.get(outboxOf('fay@example.com'), {
          status: 200,
          json: [
            json.equals('length', 2),
            json.notContains('', { status: 'PENDING' }),
            json.equals('0.attempts', 1),
            json.equals('1.attempts', 1),
          ],
        }),
      ],
    ),
    test(
      'failure-does-not-block-others',
      'retry',
      'a recipient that keeps failing neither blocks nor undoes the other deliveries, and is sent once the gateway works',
      [
        gateway({ failTo: 'gus@example.com' }),
        http.post('/api/orders', order('hal@example.com', [[3, 1]]), { status: 201 }),
        http.post('/api/orders', order('gus@example.com', [[3, 1]]), { status: 201 }),
        http.post('/api/orders', order('ivy@example.com', [[3, 1]]), { status: 201 }),
        dispatch(2, 1),
        count(sentTo('hal@example.com'), 1),
        count(sentTo('ivy@example.com'), 1),
        count(sentTo('gus@example.com'), 0),
        dispatch(0, 1),
        count(sentTo('hal@example.com'), 1),
        http.get(outboxOf('gus@example.com'), {
          status: 200,
          json: [json.equals('0.status', 'PENDING'), json.equals('0.attempts', 2)],
        }),
        gateway({}),
        dispatch(1, 0),
        count(sentTo('gus@example.com'), 1),
        count(sentTo('hal@example.com'), 1),
        count(sentTo('ivy@example.com'), 1),
        http.get(outboxOf('gus@example.com'), {
          status: 200,
          json: [json.equals('0.status', 'SENT'), json.equals('0.attempts', 3)],
        }),
      ],
    ),
    test(
      'order-accepted-while-mail-down',
      'retry',
      'orders are accepted while the mail server is down, and the email goes out after several failed runs',
      [
        gateway({ failNext: 3 }),
        http.post('/api/orders', order('jo@example.com', [[5, 2]]), {
          status: 201,
          json: [json.equals('total', 64)],
        }),
        count('/api/orders?email=jo@example.com', 1),
        dispatch(0, 1),
        dispatch(0, 1),
        dispatch(0, 1),
        count(sentTo('jo@example.com'), 0),
        http.get(outboxOf('jo@example.com'), {
          status: 200,
          json: [json.equals('0.status', 'PENDING'), json.equals('0.attempts', 3)],
        }),
        dispatch(1, 0),
        count(sentTo('jo@example.com'), 1),
        http.get(outboxOf('jo@example.com'), {
          status: 200,
          json: [json.equals('0.status', 'SENT'), json.equals('0.attempts', 4)],
        }),
      ],
    ),
    test('reads-orders', 'reading', 'stores the order and rejects invalid input', [
      http.post('/api/orders', order('kim@example.com', [[1, 1]]), {
        status: 201,
        capture: { id: 'id' },
      }),
      http.get('/api/orders/{{id}}', {
        status: 200,
        json: [json.equals('customerEmail', 'kim@example.com'), json.equals('total', 18.5)],
      }),
      http.get('/api/orders?email=kim@example.com', {
        status: 200,
        json: [json.equals('length', 1), json.equals('0.status', 'CONFIRMED')],
      }),
      http.get('/api/orders/999999', { status: 404 }),
      http.post('/api/orders', { customerEmail: 'kim@example.com', lines: [] }, { status: 400 }),
      dispatch(1, 0),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 (Spring MVC, Spring Data JPA, Hibernate 7)',
      database: 'h2',
      editable: [
        'src/main/java/com/pracstack/shop/service/OrderService.java',
        'src/main/java/com/pracstack/shop/service/OutboxRelay.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/shop/ShopApplication.java',
        'src/main/java/com/pracstack/shop/data/SeedData.java',
        'src/main/java/com/pracstack/shop/diagnostics/MailDiagnosticsController.java',
      ],
      entryFile: 'src/main/java/com/pracstack/shop/service/OrderService.java',
      spring: { mainClass: 'com.pracstack.shop.ShopApplication', librarySet: 'jpa' },
      guide: guide('spring-boot'),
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
      guide: guide('django'),
    }),
  ],
};

function guide(fw: Fw): WebImplementationGuide {
  const pick = <T>(values: Readonly<Record<Fw, T>>): T => values[fw];
  const orderFile = pick({
    'spring-boot': 'src/main/java/com/pracstack/shop/service/OrderService.java',
    django: 'shop/services.py',
  });
  const relayFile = pick({
    'spring-boot': 'src/main/java/com/pracstack/shop/service/OutboxRelay.java',
    django: 'shop/services.py',
  });
  const shared: WebReferenceTopic[] = [
    {
      id: 'transactional-outbox',
      title: 'The transactional outbox',
      source: 'language',
      section: 'Reliable side effects',
      summary:
        'A database transaction cannot roll back an email, a message on a broker or an HTTP call. The outbox pattern writes the message as a row in the same transaction as the business change: both commit, or neither does. A separate relay reads the pending rows after the commit, delivers them, and marks each one sent only after delivery succeeded; failed rows stay pending and are retried. Delivery is at least once: a crash between delivering and marking sent repeats the delivery.',
      docUrl: 'https://microservices.io/patterns/data/transactional-outbox.html',
    },
    {
      id: 'after-commit-hooks',
      title: 'After-commit hooks are not enough',
      source: 'language',
      section: 'Reliable side effects',
      summary: pick({
        'spring-boot':
          '`@TransactionalEventListener(phase = AFTER_COMMIT)` and `TransactionSynchronization.afterCommit()` run code only after a successful commit, so a rolled-back order sends nothing. But the message then exists only in memory: if the mail server fails at that moment (or the application stops), it is lost, and the exception surfaces after the data was already committed.',
        django:
          '`transaction.on_commit(func)` runs `func` only after a successful commit, so a rolled-back order sends nothing. But the message then exists only in memory: if the mail server fails at that moment (or the process stops), it is lost, and the exception surfaces after the data was already committed.',
      }),
      docUrl: pick({
        'spring-boot':
          'https://docs.spring.io/spring-framework/reference/data-access/transaction/event.html',
        django:
          'https://docs.djangoproject.com/en/5.2/topics/db/transactions/#performing-actions-after-commit',
      }),
    },
    {
      id: 'project-outbox',
      title: pick({
        'spring-boot': 'OutboxMessage, OutboxMessageRepository and MailGateway (provided)',
        django: 'OutboxMessage and mail (provided)',
      }),
      source: 'project',
      section: 'Project code',
      summary: pick({
        'spring-boot':
          '`OutboxMessage.pending(to, subject, body)` creates a PENDING message; save it with `outbox.save(...)` (it joins the current transaction). `recordSuccess()` adds an attempt and sets SENT; `recordFailure(error)` adds an attempt and keeps it PENDING (inside a transaction the change is saved at commit; outside one, call `outbox.save(message)`). `outbox.findByStatusOrderByIdAsc(OutboxMessage.PENDING)` returns the pending messages, oldest first. `mail.send(to, subject, body)` sends or throws `MailDeliveryException` (a RuntimeException); it is not transactional. `ConfirmationEmail.forOrder(order)` builds the email; `DispatchResult(sent, failed)` is the relay’s answer.',
        django:
          '`OutboxMessage.objects.create(recipient=..., subject=..., body=...)` creates a PENDING message (inside `transaction.atomic()` it commits or rolls back with the order). `message.record_success()` adds an attempt, sets SENT and saves; `message.record_failure(error)` adds an attempt, keeps it PENDING and saves. `OutboxMessage.objects.filter(status=OutboxMessage.PENDING).order_by("id")` returns the pending messages, oldest first. `mail.send(to, subject, body)` sends or raises `mail.MailDeliveryError`; it is not transactional. `confirmation_email(order)` returns `(to, subject, body)`.',
      }),
      signatures: pick({
        'spring-boot': [
          'static OutboxMessage OutboxMessage.pending(String recipient, String subject, String body)',
          'void recordSuccess()',
          'void recordFailure(String error)',
          'List<OutboxMessage> findByStatusOrderByIdAsc(String status)',
          'void MailGateway.send(String to, String subject, String body)',
          'record DispatchResult(int sent, int failed)',
        ],
        django: [
          'OutboxMessage.objects.create(recipient=..., subject=..., body=...)',
          'message.record_success()',
          'message.record_failure(error)',
          'mail.send(to, subject, body)',
          'class mail.MailDeliveryError(Exception)',
        ],
      }),
    },
    {
      id: 'project-mail-diagnostics',
      title: 'Mail gateway diagnostics (provided)',
      source: 'project',
      section: 'Project code',
      summary:
        '`GET /api/_diagnostics/sent-emails?to=...` lists the emails the fake gateway really sent. `POST /api/_diagnostics/mail-gateway` with `{ "failNext": n }` makes the next n sends fail, `{ "failTo": "x@example.com" }` makes sends to that address fail, `{}` restores it. `POST /api/outbox/dispatch` runs your relay once.',
    },
    HTTP_TOPICS.conflict,
  ];
  const frameworkTopics: WebReferenceTopic[] = pick({
    'spring-boot': [
      {
        id: 'spring-transactional-commit',
        title: '@Transactional: when changes are saved',
        source: 'framework',
        section: 'Transactions',
        summary:
          'Inside a `@Transactional` method, changes to loaded entities are written at commit (dirty checking), and everything commits or rolls back together. A RuntimeException that leaves the method rolls back all of it, including entity changes made earlier in the same method. An exception caught inside the method does not.',
        signatures: ['@Transactional'],
        docUrl:
          'https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html',
      },
    ],
    django: [DJANGO_TOPICS.transactions],
  });
  const tasks: WebTask[] = [
    {
      id: 'write-outbox',
      title: 'Confirmations are sent for orders that were rolled back',
      description: pick({
        'spring-boot':
          'Reproduce INC-5201: order 1 Pour-Over Kettle (3) and 5 Milk Frothers (2, only 2 in stock) for ben@example.com, then read `/api/_diagnostics/sent-emails?to=ben@example.com`. In `placeOrder`, replace the direct `mail.send(...)` with an outbox message written in the same transaction.',
        django:
          'Reproduce INC-5201: order 1 Pour-Over Kettle (3) and 5 Milk Frothers (2, only 2 in stock) for ben@example.com, then read `/api/_diagnostics/sent-emails?to=ben@example.com`. In `place_order`, replace the direct `mail.send(...)` with an outbox message written in the same transaction.',
      }),
      file: orderFile,
      region: 'confirmation',
      acceptance: [
        'A committed order has exactly one PENDING outbox message with 0 attempts, and no email has been sent yet.',
        'An order rolled back by the stock check (409) leaves no outbox message and never produces an email.',
        'Placing an order works (201) even while the mail server is down.',
      ],
      concepts: ['Side effects inside transactions', 'Transactional outbox'],
      hints: [
        'The email leaves the building the moment `send` returns; the rollback a few lines later cannot take it back. Record the intention to send instead, in the database, where the rollback applies.',
        pick({
          'spring-boot':
            '`OutboxMessage.pending(to, subject, body)` builds the row and `outbox.save(...)` stores it; `placeOrder` is `@Transactional`, so the row commits or rolls back with the order. `email.to()`, `email.subject()` and `email.body()` hold the content.',
          django:
            '`OutboxMessage.objects.create(recipient=..., subject=..., body=...)` inside the `transaction.atomic()` block commits or rolls back with the order; `to`, `subject` and `body` are already computed.',
        }),
        pick({
          'spring-boot':
            'Replace the `mail.send(...)` line with `outbox.save(OutboxMessage.pending(email.to(), email.subject(), email.body()));`. An after-commit hook would also fix this incident, but not INC-5202: see the Reference tab.',
          django:
            'Replace the `mail.send(...)` line with `OutboxMessage.objects.create(recipient=to, subject=subject, body=body)`. `transaction.on_commit` would also fix this incident, but not INC-5202: see the Reference tab.',
        }),
      ],
      references: ['transactional-outbox', 'after-commit-hooks', 'project-outbox', 'http-409'],
      verifiedBy: ['writes-outbox-message', 'rolled-back-order-sends-nothing', 'hidden:rollback'],
    },
    {
      id: 'dispatch-pending',
      title: 'Send the pending messages',
      description: pick({
        'spring-boot':
          'Implement `OutboxRelay.dispatch()`: send every PENDING message through the mail gateway, oldest first, mark each one SENT after the gateway accepted it, and return how many were sent.',
        django:
          'Implement `dispatch_outbox()`: send every PENDING message through the mail gateway, oldest first, mark each one SENT after the gateway accepted it, and return how many were sent.',
      }),
      file: relayFile,
      region: 'dispatch',
      acceptance: [
        'One run sends each pending message once and marks it SENT with 1 attempt; `{ "sent": n, "failed": 0 }`.',
        'A second run sends nothing (`{ "sent": 0, "failed": 0 }`): SENT messages are never sent again.',
      ],
      concepts: ['Outbox relay', 'Exactly one delivery per message'],
      hints: [
        'Only messages that are still PENDING are candidates, and a message becomes SENT only after `send` returned without an error.',
        pick({
          'spring-boot':
            '`outbox.findByStatusOrderByIdAsc(OutboxMessage.PENDING)`, `mail.send(m.getRecipient(), m.getSubject(), m.getBody())`, then `m.recordSuccess()`. With `@Transactional` on `dispatch()` the change is saved at commit; without it, call `outbox.save(m)`.',
          django:
            '`OutboxMessage.objects.filter(status=OutboxMessage.PENDING).order_by("id")`, `mail.send(m.recipient, m.subject, m.body)`, then `m.record_success()` (it saves).',
        }),
        pick({
          'spring-boot':
            '`int sent = 0; for (OutboxMessage m : pending) { mail.send(...); m.recordSuccess(); sent++; } return new DispatchResult(sent, 0);` The next task adds failure handling.',
          django:
            '`sent = 0; for m in pending: mail.send(...); m.record_success(); sent += 1` then `return {"sent": sent, "failed": 0}`. The next task adds failure handling.',
        }),
      ],
      references: ['transactional-outbox', 'project-outbox', ...frameworkTopics.map((t) => t.id)],
      verifiedBy: ['dispatch-sends-once', 'hidden:delivery'],
      // Without the outbox message there is nothing to dispatch.
      requires: ['write-outbox'],
    },
    {
      id: 'survive-outage',
      title: 'Survive a mail server outage',
      description:
        'Reproduce INC-5202: `POST /api/_diagnostics/mail-gateway` with `{ "failNext": 1 }`, place an order, run the relay twice and check the outbox and the sent emails. A failed send must leave the message PENDING for the next run, record the error, and not stop or undo the rest of the run.',
      file: relayFile,
      region: 'dispatch',
      acceptance: [
        'A failed message stays PENDING, its `attempts` goes up and `lastError` is set; the run answers it in `failed`.',
        'The next run sends it; it is never sent twice.',
        'Messages after a failing one are still sent in the same run, and messages sent before it stay SENT.',
      ],
      concepts: ['Retries', 'Failure isolation', 'Mark after success'],
      hints: [
        'Handle the failure per message, not per run. And think about the order: what happens to a message that is marked SENT before `send` fails?',
        pick({
          'spring-boot':
            'Catch `MailDeliveryException` around `mail.send(...)` and call `m.recordFailure(e.getMessage())`. If `dispatch()` is `@Transactional`, an exception that leaves it rolls back the SENT marks of messages already sent in this run, so they would be sent again.',
          django:
            'Catch `mail.MailDeliveryError` around `mail.send(...)` and call `m.record_failure(str(error))`. Wrapping the whole run in one `transaction.atomic()` without catching would roll back the SENT marks of messages already sent, so they would be sent again.',
        }),
        pick({
          'spring-boot':
            '`try { mail.send(...); m.recordSuccess(); sent++; } catch (MailDeliveryException e) { m.recordFailure(e.getMessage()); failed++; }` and `return new DispatchResult(sent, failed);`',
          django:
            '`try: mail.send(...)` / `except mail.MailDeliveryError as error: m.record_failure(str(error)); failed += 1` / `else: m.record_success(); sent += 1`, and `return {"sent": sent, "failed": failed}`.',
        }),
      ],
      references: ['transactional-outbox', 'project-outbox', 'project-mail-diagnostics'],
      verifiedBy: ['retries-after-outage', 'hidden:retry'],
      requires: ['write-outbox', 'dispatch-pending'],
    },
  ];
  return {
    modes: ['guided', 'interview'],
    tasks,
    references: [...shared, ...frameworkTopics],
  };
}

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
