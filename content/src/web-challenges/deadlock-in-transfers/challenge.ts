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
import { SPRING_TOPICS } from '../references/spring-boot';

/**
 * Deadlocks in money transfers. Each transfer locks both account rows with
 * SELECT ... FOR UPDATE, in request order (from, then to), so A→B and B→A at
 * the same moment each hold one lock and wait for the other's. The starter
 * also debits before checking the balance and then returns (instead of
 * throwing), so the transaction commits a debit on a rejected transfer.
 *
 * Grading is deterministic: the provided POST /api/_diagnostics/concurrent-transfers
 * runs both directions on two threads, and the provided LockRecorder makes each
 * thread wait after its first lock until the other has its first lock too
 * (CyclicBarrier with an 800 ms timeout). With request-order locking that is a
 * real deadlock: H2 detects it and rolls one transfer back (CannotAcquireLockException),
 * or LOCK_TIMEOUT (2 s) ends it; with ascending-id locking
 * the second thread queues for the first row and the barrier times out. The
 * recorder also reports the lock order, so the verdict does not depend on
 * timing alone.
 *
 * Accounts per test: 1 and 2 (transfer), 7 and 8 (insufficient funds, then the
 * concurrent insufficient case), 3 and 4 (concurrent), 5 and 6 (reverse
 * direction), 11 and 12 (concurrent, higher id first), 9 and 10 (boundary).
 * The ledger total (17925.25) holds whatever ran before it.
 */
const dir = challengeDir(import.meta.url);

const SPRING = 'src/main/java/com/pracstack/bank';
const SERVICE = `${SPRING}/service/TransferService.java`;

const concurrent = (
  accountA: number,
  accountB: number,
  amountAToB: number,
  amountBToA: number,
) => ({ accountA, accountB, amountAToB, amountBToA });

const REFERENCES: readonly WebReferenceTopic[] = [
  {
    id: 'deadlock-lock-ordering',
    title: 'Deadlocks and lock ordering',
    source: 'language',
    section: 'Concurrency',
    summary:
      'A deadlock needs two transactions that each hold a lock the other one wants: T1 locks row 3 and waits for row 4, while T2 locked row 4 and waits for row 3. Neither can continue; the database ends it with a deadlock error or a lock timeout and rolls one (or both) back. The standard prevention is a global lock order: every transaction that needs several rows locks them in the same order (for example ascending primary key). Then the second transaction waits for the first row instead of grabbing a different one, and no cycle can form.',
    example:
      '// Two locks, one global order:\nlong first = Math.min(idA, idB);\nlong second = Math.max(idA, idB);\nlock(first);\nlock(second);',
    docUrl: 'https://www.h2database.com/html/advanced.html#mvcc',
  },
  {
    id: 'jpa-pessimistic-lock',
    title: 'Pessimistic locks (PESSIMISTIC_WRITE, SELECT ... FOR UPDATE)',
    source: 'framework',
    section: 'Persistence',
    summary:
      '`entityManager.find(Type.class, id, LockModeType.PESSIMISTIC_WRITE)` reads a row and locks it (`select ... for update`) until the transaction ends. Another transaction asking for the same lock waits. When it cannot get the lock in time, Spring reports a `PessimisticLockingFailureException` (for example `CannotAcquireLockException`) and the transaction is rolled back.',
    signatures: ['<T> T EntityManager.find(Class<T> type, Object id, LockModeType lockMode)'],
    docUrl:
      'https://jakarta.ee/specifications/persistence/3.2/apidocs/jakarta.persistence/jakarta/persistence/LockModeType.html',
  },
  {
    id: 'spring-transactional-rollback',
    title: '@Transactional: when it commits, when it rolls back',
    source: 'framework',
    section: 'Transactions',
    summary:
      'A `@Transactional` method runs in one transaction. If it throws an unchecked exception (RuntimeException or Error) the transaction is rolled back; if it returns normally, whatever it returns, the transaction commits, including every change made to managed entities before the return. Returning an error result after changing an entity therefore saves that change.',
    example:
      '@Transactional\npublic Result reserve(long id) {\n    Book book = books.findById(id).orElseThrow();\n    if (book.copies() == 0) return Result.NONE_LEFT; // check first: nothing changed yet\n    book.takeCopy();\n    return Result.OK;\n}',
    docUrl:
      'https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/rolling-back.html',
  },
  {
    id: 'project-account-locks',
    title: 'AccountLocks and Account (provided)',
    source: 'project',
    section: 'Project code',
    summary:
      '`locks.lock(id)` locks one account row (`select ... for update`) and returns it, or `Optional.empty()` when the account does not exist. Lock every account you change through it: it is how the diagnostics see your lock order. `Account.debit(amount)` and `credit(amount)` change the balance; `debit` does not check anything. Changes to locked accounts are written when the transaction commits.',
    signatures: [
      'Optional<Account> AccountLocks.lock(long accountId)',
      'BigDecimal Account.getBalance()',
      'void Account.debit(BigDecimal amount)',
      'void Account.credit(BigDecimal amount)',
      'Transfer transfers.save(new Transfer(fromId, toId, amount))',
    ],
  },
  {
    id: 'project-transfer-result',
    title: 'TransferResult (provided)',
    source: 'project',
    section: 'Project code',
    summary:
      '`Completed(transfer, fromBalance, toBalance)` → 201; `InsufficientFunds(accountId, balance)` → 422 with the unchanged balance of the account to debit; `AccountNotFound(accountId)` → 404. The controller maps them; lock timeouts become 503 with `Retry-After` (ApiExceptionHandler).',
  },
  {
    id: 'project-diagnostics',
    title: 'The concurrency diagnostics (provided)',
    source: 'project',
    section: 'Project code',
    summary:
      '`POST /api/_diagnostics/concurrent-transfers` with `{ "accountA": 3, "accountB": 4, "amountAToB": 40.00, "amountBToA": 15.00 }` runs A→B and B→A at the same time through your `transfer` method, each made to wait after its first lock until the other has its first lock too. It answers each transfer\'s `outcome`, `error`, `lockOrder` and `elapsedMs`, the final balances, `lockFailures`, `locksInAscendingOrder` and the verdict `deadlockFree`. `GET /api/_diagnostics/ledger` returns the total of all balances and the number of negative balances.',
  },
  SPRING_TOPICS.bigDecimal,
  HTTP_TOPICS.notFound,
  {
    id: 'http-422',
    title: '422 Unprocessable Content',
    source: 'language',
    section: 'HTTP',
    summary:
      'The request is well-formed and valid, but the server cannot do what it asks because of the state of the data, e.g. not enough money in the account. Nothing may have changed.',
    docUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/422',
  },
];

const tasks: WebTask[] = [
  {
    id: 'lock-in-order',
    title: 'Lock the two accounts in ascending id order',
    description:
      'Report: "Transfers between two accounts in opposite directions fail with 503 when they run at the same moment." `transfer` locks `from` and then `to`, so A→B and B→A each hold one row and wait for the other. Lock the lower account id first, always, and keep the direction of the transfer.',
    file: SERVICE,
    region: 'transfer',
    acceptance: [
      'The diagnostics run of 3→4 and 4→3 at the same time returns `deadlockFree: true`: both transfers complete, each locked its accounts in ascending id order.',
      'Both balances are right afterwards: 500 − 40 + 15 = 475 and 500 + 40 − 15 = 525.',
    ],
    concepts: ['Deadlocks', 'Lock ordering', 'SELECT ... FOR UPDATE'],
    hints: [
      'Two transfers can only deadlock if they take the same two locks in different orders. Choose an order that does not depend on the direction of the transfer.',
      '`Math.min(fromId, toId)` and `Math.max(fromId, toId)` give the lock order; `locks.lock(id)` locks one account. Afterwards you still need to know which locked account is `from` and which is `to`.',
      'Lock `first = Math.min(...)`, then `second = Math.max(...)` (404 if either is empty); then `Account from = fromId == firstId ? first.get() : second.get();` and the same for `to`.',
    ],
    references: [
      'deadlock-lock-ordering',
      'jpa-pessimistic-lock',
      'project-account-locks',
      'project-diagnostics',
    ],
    verifiedBy: ['opposite-transfers-do-not-deadlock', 'hidden:deadlock'],
  },
  {
    id: 'keep-direction',
    title: 'Still debit the sender and credit the receiver',
    description:
      'Sorting the locks must not change who pays: a transfer from 6 to 5 takes money from 6, even though 5 is locked first. Unknown accounts still return `AccountNotFound`.',
    file: SERVICE,
    region: 'transfer',
    acceptance: [
      'A transfer from a higher to a lower account id debits the higher one.',
      'The response shows `fromBalance` (sender) and `toBalance` (receiver).',
    ],
    concepts: ['Separating lock order from business meaning'],
    hints: [
      'The lock order is about rows; the transfer is about roles. Keep both.',
      'Compare the locked ids with `fromId` and `toId` to pick the `Account` objects.',
      'Call `from.debit(amount)` and `to.credit(amount)` on the accounts chosen by role, and report `from.getBalance()` and `to.getBalance()` in `Completed`.',
    ],
    references: ['project-account-locks', 'project-transfer-result'],
    verifiedBy: ['transfers-money', 'hidden:transfers', 'hidden:not-found'],
  },
  {
    id: 'check-before-debit',
    title: 'Reject insufficient funds without changing anything',
    description:
      'Report: "A customer\'s transfer was rejected for insufficient funds, and their balance went negative anyway." The code debits first and then returns `InsufficientFunds`: returning normally commits the transaction, debit included. Check first.',
    file: SERVICE,
    region: 'transfer',
    acceptance: [
      'A transfer of more than the balance returns 422 with the unchanged balance, and neither account changes.',
      'Transferring exactly the whole balance is allowed (the balance becomes 0.00).',
      'The total of all balances never changes and no balance is negative.',
    ],
    concepts: ['@Transactional commit and rollback', 'BigDecimal comparison', 'Boundaries'],
    hints: [
      'A rejected transfer must leave no trace. Ask yourself whether the transaction commits or rolls back when the method returns a result object.',
      '`balance.compareTo(amount) < 0` means "less than" for BigDecimal (do not use `equals` or `signum` after debiting).',
      '`if (from.getBalance().compareTo(amount) < 0) return new TransferResult.InsufficientFunds(fromId, from.getBalance());` before `from.debit(amount)`.',
    ],
    references: [
      'spring-transactional-rollback',
      'java-big-decimal',
      'http-422',
      'project-transfer-result',
    ],
    verifiedBy: ['insufficient-funds-changes-nothing', 'hidden:funds', 'hidden:ledger'],
  },
];

export const source: WebChallengeSource = {
  challenge: {
    id: 'deadlock-in-transfers',
    version: 1,
    title: 'Incident: Deadlocks in Money Transfers',
    summary:
      'Opposite transfers between the same two accounts lock each other out, and a rejected transfer still takes the money. Fix the lock order and the transaction so concurrent transfers complete and money is never lost.',
    difficulty: 'hard',
    category: 'debugging',
    estimatedMinutes: 40,
    access: 'free',
    competencies: ['concurrency', 'database-locking', 'transactions', 'jpa', 'production-support'],
    prerequisiteSkills: [
      'spring-boot/sb-transactions',
      'spring-boot/sb-data-jpa',
      'java/java-concurrency',
    ],
    objectives: [
      'Explain how two transactions deadlock when they lock the same rows in different orders.',
      'Prevent deadlocks with a global lock order (ascending id) while keeping the business meaning of the operation.',
      'Use pessimistic row locks (PESSIMISTIC_WRITE / SELECT ... FOR UPDATE) in a Spring transaction.',
      'Know that a @Transactional method that returns normally commits: check business rules before changing entities.',
      'Read diagnostic output (outcomes, lock order, timings) to confirm a concurrency fix.',
    ],
    learning: {
      primary: [
        'Locking the two accounts of a transfer in ascending id order, whatever the direction.',
        'Debiting the sender and crediting the receiver after sorting the locks.',
        'Checking funds before changing anything, so a rejected transfer commits nothing.',
      ],
      supporting: [
        'Pessimistic locks and lock timeouts in H2.',
        '@Transactional commit and rollback rules.',
        'BigDecimal comparison with compareTo.',
      ],
      provided: [
        'Project setup, entities, repositories, seed data, the controllers and request validation.',
        'AccountLocks (row locks through JPA) and the H2 lock timeout (2 s) in read-only configuration.',
        'The concurrency diagnostics endpoint and lock recorder that force the worst interleaving, and the ledger endpoint.',
        'Answering 503 with Retry-After when a lock cannot be acquired in time.',
      ],
      extensions: [
        'Automatic retries of failed transactions, optimistic locking for transfers and idempotency keys are out of scope.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: "You maintain the transfer service of a small bank. It moves money between customer accounts stored in an H2 database through Spring Data JPA, and it locks both account rows of a transfer so two transfers can never overwrite each other's balance.",
      },
      { kind: 'heading', text: 'The incident' },
      {
        kind: 'list',
        items: [
          'Payments operations, Monday 08:02: "Payroll and supplier refunds run at the same time. Every morning a few transfers fail with 503 "The accounts are busy". It is always a pair of accounts sending money to each other at the same moment."',
          'Database log: "Deadlock detected" on the ACCOUNT table, each time for two transactions that each held one account row and waited for the other one.',
          'Customer care, same day: "Fatima Zahra tried to send 80.00 with 50.00 in her account. The app said insufficient funds, but her balance now shows −30.00."',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Your job: make concurrent transfers in opposite directions complete, and make a rejected transfer change nothing. You only edit the body of `TransferService.transfer` (the highlighted region). The Tasks tab has the steps and hints; the Reference tab explains the locking and transaction APIs.',
      },
      { kind: 'heading', text: 'The contract' },
      {
        kind: 'list',
        items: [
          '`POST /api/transfers` with `{ "fromAccountId", "toAccountId", "amount" }` moves `amount` from one account to another. Invalid input (missing ids, the same account twice, an amount that is not positive or has more than 2 decimal places) is answered with 400 by the provided controller.',
          'Success: 201 Created, a `Location` header `/api/transfers/{id}`, and `{ "id", "fromAccountId", "toAccountId", "amount", "fromBalance", "toBalance" }` with both balances after the transfer.',
          'An unknown account: 404. Not enough money in the sender\'s account (less than `amount`; exactly the whole balance is allowed): 422 with `{ "message", "accountId", "balance" }` where `balance` is the sender\'s unchanged balance.',
          'A rejected transfer changes nothing. Money is conserved: the total of all balances (17925.25 in the seed data) never changes, and no balance is ever negative.',
          'Lock order: a transfer locks both of its accounts through `AccountLocks.lock`, lower account id first. This is the bank-wide convention: the nightly interest job and the card settlement service lock accounts in ascending id order too, so any other order can deadlock with them.',
          '`GET /api/accounts` and `GET /api/accounts/{id}` return accounts as `{ "id", "owner", "balance" }`.',
        ],
      },
      { kind: 'heading', text: 'Reproducing a deadlock on demand' },
      {
        kind: 'paragraph',
        text: 'Concurrency bugs rarely show up when you send one request at a time, so the project includes a read-only diagnostics endpoint. `POST /api/_diagnostics/concurrent-transfers` with `{ "accountA": 3, "accountB": 4, "amountAToB": 40.00, "amountBToA": 15.00 }` runs the transfers 3→4 and 4→3 at the same time on two threads, through your `transfer` method. A test hook makes each transfer wait (at most 0.8 s) after its first lock until the other transfer has its first lock too: the unlucky timing production hits by chance, every time. H2 detects a deadlock and rolls one of the transactions back (or gives up waiting for a lock after 2 seconds). The response lists, per transfer, the `outcome` (`completed`, `insufficient-funds`, `account-not-found` or `failed` with the `error`), the `lockOrder` (account ids in the order they were locked) and `elapsedMs`; then the final balances, `lockFailures`, `locksInAscendingOrder` and the verdict `deadlockFree` (no failures and every transfer locked in ascending order). Call it from the HTTP client before and after your fix, and watch the Output tab: every `select ... for update` is logged.',
      },
      {
        kind: 'paragraph',
        text: '`GET /api/_diagnostics/ledger` returns `{ "accounts", "total", "negativeBalances" }` so you can check that money is conserved.',
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'The project is built and started in a sandbox with fresh seed data; tests send real HTTP requests in order against one running instance, each test with its own accounts. Visible tests show the requests and expectations, including the diagnostics call and its expected verdict. Hidden tests check transfers in the other direction, concurrent transfers where the first account has the higher id, a concurrent run where one transfer lacks funds, the exact-balance boundary, validation, unknown accounts and the ledger, and report only their category.',
      },
    ],
    endpoints: [
      {
        method: 'POST',
        path: '/api/transfers',
        summary: 'Move money from one account to another.',
        exampleBody: JSON.stringify({ fromAccountId: 1, toAccountId: 2, amount: 250.0 }, null, 2),
        responses: [
          '201 Created with Location and the transfer with both new balances',
          '400 Bad Request with { "errors": { ... } }',
          '404 Not Found: unknown account',
          '422 Unprocessable Content: insufficient funds (nothing changed)',
          '503 Service Unavailable with Retry-After: the accounts stayed locked too long (nothing changed)',
        ],
      },
      {
        method: 'GET',
        path: '/api/accounts/3',
        summary: 'One account with its balance.',
        responses: ['200 OK with { "id", "owner", "balance" }', '404 Not Found'],
      },
      {
        method: 'GET',
        path: '/api/accounts',
        summary: 'All accounts, ordered by id.',
        responses: ['200 OK with an array of accounts'],
      },
      {
        method: 'POST',
        path: '/api/_diagnostics/concurrent-transfers',
        summary:
          'Diagnostics (read-only, provided): run A→B and B→A at the same time and report outcomes, lock order and a verdict.',
        exampleBody: JSON.stringify(concurrent(3, 4, 40, 15), null, 2),
        responses: [
          '200 OK with { "transfers": [...], "accounts": [...], "lockFailures", "locksInAscendingOrder", "deadlockFree" }',
        ],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/ledger',
        summary: 'Diagnostics (read-only, provided): total of all balances and negative balances.',
        responses: ['200 OK with { "accounts", "total", "negativeBalances" }'],
      },
    ],
    hints: [
      'Run the diagnostics endpoint first and read `lockOrder` and `error` of both transfers: each one holds the account the other one wants.',
      'A global lock order breaks the cycle: if both transfers want account 3 first, the second simply waits for the first to finish.',
      'Sorting the locks must not swap the roles: the sender is still debited.',
      'A @Transactional method that returns (instead of throwing) commits every change it made. Decide before you change a balance.',
    ],
    visibleTests: [
      test(
        'transfers-money',
        'transfers',
        'A transfer of 250.00 from account 1 to account 2 returns 201 with both new balances, and they are stored',
        [
          http.post(
            '/api/transfers',
            { fromAccountId: 1, toAccountId: 2, amount: 250.0 },
            {
              status: 201,
              headers: [{ name: 'Location', matches: '/api/transfers/\\d+$' }],
              json: [
                json.equals('fromAccountId', 1),
                json.equals('toAccountId', 2),
                json.equals('amount', 250),
                json.equals('fromBalance', 9750),
                json.equals('toBalance', 2750),
              ],
            },
          ),
          http.get('/api/accounts/1', { status: 200, json: [json.equals('balance', 9750)] }),
          http.get('/api/accounts/2', { status: 200, json: [json.equals('balance', 2750)] }),
        ],
      ),
      test(
        'insufficient-funds-changes-nothing',
        'funds',
        'Sending 80.00 from account 8 (balance 50.00) returns 422 with the unchanged balance, and neither account changes',
        [
          http.post(
            '/api/transfers',
            { fromAccountId: 8, toAccountId: 7, amount: 80.0 },
            {
              status: 422,
              json: [json.equals('accountId', 8), json.equals('balance', 50)],
            },
          ),
          http.get('/api/accounts/8', { status: 200, json: [json.equals('balance', 50)] }),
          http.get('/api/accounts/7', { status: 200, json: [json.equals('balance', 300)] }),
        ],
      ),
      test(
        'opposite-transfers-do-not-deadlock',
        'deadlock',
        'Transfers 3→4 (40.00) and 4→3 (15.00) at the same time both complete, locking in ascending id order (diagnostics verdict deadlockFree: true)',
        [
          http.post('/api/_diagnostics/concurrent-transfers', concurrent(3, 4, 40, 15), {
            status: 200,
            json: [
              json.equals('transfers.0.outcome', 'completed'),
              json.equals('transfers.1.outcome', 'completed'),
              json.equals('lockFailures', 0),
              json.equals('locksInAscendingOrder', true),
              json.equals('deadlockFree', true),
            ],
          }),
          http.get('/api/accounts/3', { status: 200, json: [json.equals('balance', 475)] }),
          http.get('/api/accounts/4', { status: 200, json: [json.equals('balance', 525)] }),
        ],
      ),
    ],
  },
  hiddenTests: [
    test(
      'reverse-direction-transfer',
      'transfers',
      'a transfer from a higher to a lower account id debits the sender',
      [
        http.post(
          '/api/transfers',
          { fromAccountId: 6, toAccountId: 5, amount: 100.0 },
          {
            status: 201,
            json: [
              json.equals('fromAccountId', 6),
              json.equals('fromBalance', 700),
              json.equals('toBalance', 1300),
            ],
          },
        ),
        http.get('/api/accounts/6', { status: 200, json: [json.equals('balance', 700)] }),
        http.get('/api/accounts/5', { status: 200, json: [json.equals('balance', 1300)] }),
      ],
    ),
    test(
      'concurrent-higher-id-first',
      'deadlock',
      'concurrent transfers 12→11 and 11→12 complete, both locking 11 before 12',
      [
        http.post('/api/_diagnostics/concurrent-transfers', concurrent(12, 11, 100, 30), {
          status: 200,
          json: [
            json.equals('transfers.0.outcome', 'completed'),
            json.equals('transfers.1.outcome', 'completed'),
            json.equals('transfers.0.lockOrder', [11, 12]),
            json.equals('transfers.1.lockOrder', [11, 12]),
            json.equals('deadlockFree', true),
          ],
        }),
        http.get('/api/accounts/12', { status: 200, json: [json.equals('balance', 930)] }),
        http.get('/api/accounts/11', { status: 200, json: [json.equals('balance', 1070)] }),
      ],
    ),
    test(
      'concurrent-insufficient-funds',
      'deadlock',
      'in a concurrent pair, a transfer without funds is rejected cleanly and the other completes',
      [
        http.post('/api/_diagnostics/concurrent-transfers', concurrent(8, 7, 100, 20), {
          status: 200,
          json: [
            json.equals('transfers.0.outcome', 'insufficient-funds'),
            json.equals('transfers.1.outcome', 'completed'),
            json.equals('deadlockFree', true),
          ],
        }),
        http.get('/api/accounts/8', { status: 200, json: [json.equals('balance', 70)] }),
        http.get('/api/accounts/7', { status: 200, json: [json.equals('balance', 280)] }),
      ],
    ),
    test(
      'whole-balance-boundary',
      'funds',
      'the whole balance can be sent; one cent more is refused and changes nothing',
      [
        http.post(
          '/api/transfers',
          { fromAccountId: 9, toAccountId: 10, amount: 75.25 },
          {
            status: 201,
            json: [json.equals('fromBalance', 0), json.equals('toBalance', 75.25)],
          },
        ),
        http.post(
          '/api/transfers',
          { fromAccountId: 9, toAccountId: 10, amount: 0.01 },
          { status: 422, json: [json.equals('accountId', 9), json.equals('balance', 0)] },
        ),
        http.get('/api/accounts/9', { status: 200, json: [json.equals('balance', 0)] }),
        http.get('/api/accounts/10', { status: 200, json: [json.equals('balance', 75.25)] }),
      ],
    ),
    test('invalid-transfers', 'validation', 'invalid transfer requests are refused with 400', [
      http.post(
        '/api/transfers',
        { fromAccountId: 1, toAccountId: 2, amount: 0 },
        { status: 400, json: [json.exists('errors.amount')] },
      ),
      http.post(
        '/api/transfers',
        { fromAccountId: 1, toAccountId: 2, amount: -5 },
        { status: 400, json: [json.exists('errors.amount')] },
      ),
      http.post(
        '/api/transfers',
        { fromAccountId: 1, toAccountId: 2, amount: 1.001 },
        { status: 400, json: [json.exists('errors.amount')] },
      ),
      http.post(
        '/api/transfers',
        { fromAccountId: 1, toAccountId: 1, amount: 5 },
        { status: 400, json: [json.exists('errors.toAccountId')] },
      ),
      http.post(
        '/api/transfers',
        { fromAccountId: 1, amount: 5 },
        { status: 400, json: [json.exists('errors.toAccountId')] },
      ),
    ]),
    test('unknown-accounts', 'not-found', 'a transfer with an unknown account returns 404', [
      http.post(
        '/api/transfers',
        { fromAccountId: 1, toAccountId: 999999, amount: 10 },
        { status: 404 },
      ),
      http.post(
        '/api/transfers',
        { fromAccountId: 999999, toAccountId: 2, amount: 10 },
        { status: 404 },
      ),
      http.get('/api/accounts/999999', { status: 404 }),
    ]),
    test(
      'ledger-conserved',
      'ledger',
      'after every transfer above, the total of all balances is unchanged and none is negative',
      [
        http.get('/api/_diagnostics/ledger', {
          status: 200,
          json: [
            json.equals('accounts', 12),
            json.equals('total', 17925.25),
            json.equals('negativeBalances', 0),
          ],
        }),
      ],
    ),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 · Spring Data JPA (Hibernate 7)',
      database: 'h2',
      editable: [SERVICE],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/resources/data.sql',
        `${SPRING}/BankApplication.java`,
        `${SPRING}/diagnostics/DiagnosticsController.java`,
        `${SPRING}/diagnostics/LockRecorder.java`,
      ],
      entryFile: SERVICE,
      spring: { mainClass: 'com.pracstack.bank.BankApplication', librarySet: 'jpa' },
      guide: { modes: ['guided', 'interview'], tasks, references: REFERENCES },
    }),
  ],
};

export const mutants: readonly Mutant[] = readMutants(dir, 'spring-boot');
