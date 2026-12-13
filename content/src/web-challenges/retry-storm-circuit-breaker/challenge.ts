import type {
  HttpTestStep,
  WebChallengeSource,
  WebReferenceTopic,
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
import { HTTP_TOPICS } from '../references/http';
import { RESILIENCE_TOPICS } from '../references/resilience';

/**
 * Enterprise incident: the product page calls the inventory service and retries
 * every failure immediately, five times. During an inventory outage that
 * multiplied the load about five times and kept the service down. The learner
 * retries only retryable failures (502, 503, 504, timeouts), at most 3 attempts,
 * with exponential backoff and ±20% jitter (200 ms base, 2 s cap), and adds a
 * circuit breaker: 5 consecutive failures open it, open fails fast with 503 and
 * Retry-After, after 30 s one trial call is let through (half-open), success
 * closes it and failure opens it again.
 *
 * Time is fake: the provided Sleeper records the requested delays and moves the
 * application's clock (a java.time.Clock / clock.now_ms()) instead of
 * blocking, and diagnostics move the clock forward. Every test starts with
 * POST /api/_diagnostics/reset (healthy inventory, empty call log, a new closed
 * breaker), so tests do not depend on each other.
 */
const dir = challengeDir(import.meta.url);

/** Units in stock of SKU-n (the fake inventory's rule). */
const stock = (n: number) => (n * 7) % 23;

const reset = http.post('/api/_diagnostics/reset', undefined, {
  status: 200,
  json: [json.equals('reset', true)],
});

const script = (query: string) =>
  http.post(`/api/_diagnostics/inventory?${query}`, undefined, { status: 200 });

const advance = (seconds: number) =>
  http.post(`/api/_diagnostics/clock/advance?seconds=${seconds}`, undefined, { status: 200 });

const available = (n: number) =>
  http.get(`/api/products/SKU-${n}/availability`, {
    status: 200,
    json: [
      json.equals('sku', `SKU-${n}`),
      json.equals('available', stock(n)),
      json.equals('inStock', stock(n) > 0),
    ],
  });

const unavailable = (n: number, reason?: 'inventory-unavailable' | 'circuit-open') =>
  http.get(`/api/products/SKU-${n}/availability`, {
    status: 503,
    json: reason ? [json.equals('reason', reason)] : [],
  });

const failFast = (n: number, retryAfter: number) =>
  http.get(`/api/products/SKU-${n}/availability`, {
    status: 503,
    json: [json.equals('reason', 'circuit-open'), json.equals('retryAfterSeconds', retryAfter)],
    headers: [{ name: 'Retry-After', matches: `^${retryAfter}$` }],
  });

const calls = (count: number, extra: { sleeps?: number; backoffOk?: boolean } = {}) =>
  http.get('/api/_diagnostics/inventory-calls', {
    status: 200,
    json: [
      json.equals('inventoryCalls', count),
      ...(extra.sleeps === undefined ? [] : [json.equals('sleeps', extra.sleeps)]),
      ...(extra.backoffOk === undefined ? [] : [json.equals('backoffOk', extra.backoffOk)]),
    ],
  });

const circuit = (state: 'CLOSED' | 'OPEN') =>
  http.get('/api/_diagnostics/circuit', { status: 200, json: [json.equals('state', state)] });

/** Inventory down (503): two requests make 5 failed calls and open the circuit. */
const openTheCircuit = (n: number): HttpTestStep[] => [
  script('down=true&failure=503'),
  unavailable(n, 'inventory-unavailable'),
  calls(3),
  unavailable(n),
  calls(2),
  circuit('OPEN'),
];

/** Task tests (both frameworks): the policy and the breaker are called directly through probes. */
const TASK_TESTS: readonly WebTest[] = [
  test(
    'task-retryable-failures',
    'task',
    'Timeouts, 502, 503 and 504 are retryable; 400, 404 and 500 are not',
    [
      ...(['timeout', '502', '503', '504'] as const).map((f) =>
        http.post(`/__probe/retryable?failure=${f}`, undefined, {
          status: 200,
          json: [json.equals('retryable', true)],
        }),
      ),
      ...(['400', '404', '500'] as const).map((f) =>
        http.post(`/__probe/retryable?failure=${f}`, undefined, {
          status: 200,
          json: [json.equals('retryable', false)],
        }),
      ),
    ],
  ),
  test(
    'task-breaker-walk',
    'task',
    'A new breaker opens after 5 failures, fails fast for 30 s, lets one trial call through, and closes on success',
    [
      http.post('/__probe/breaker-walk', undefined, {
        status: 200,
        json: [
          json.equals('afterFourFailures', 'CLOSED'),
          json.equals('allowedAfterFourFailures', true),
          json.equals('afterFiveFailures', 'OPEN'),
          json.equals('allowedWhileOpen', false),
          json.equals('retryAfterSeconds', 30),
          json.equals('retryAfterSecondsLater', 20),
          json.equals('trialAllowed', true),
          json.equals('secondTrialAllowed', false),
          json.equals('afterFailedTrial', 'OPEN'),
          json.equals('allowedAfterFailedTrial', false),
          json.equals('trialAllowedAgain', true),
          json.equals('afterSuccessfulTrial', 'CLOSED'),
          json.equals('allowedAfterClosing', true),
        ],
      }),
    ],
  ),
];

const DIAGNOSTICS_SUMMARY =
  'Provided and read-only. `POST /api/_diagnostics/reset`: a healthy inventory, an empty call log and a new, closed circuit breaker (the clock keeps its time). `POST /api/_diagnostics/inventory?failNext=2&failure=503` makes the next 2 calls fail; `?down=true&failure=503` makes every call fail until `?down=false`; `failure` is 500, 502, 503, 504 or `timeout` (a timeout moves the clock 1 s, the client timeout). `POST /api/_diagnostics/clock/advance?seconds=30` moves the clock. `GET /api/_diagnostics/inventory-calls` reports the last request: `{ "inventoryCalls", "sleeps", "sleepsMs", "backoffOk", "calls": [{ "atMs", "sku", "outcome" }] }`; `backoffOk` is true when there was a sleep before every retry and each one was in its range. `GET /api/_diagnostics/circuit` returns `{ "state", "clockMs", "inventoryCallsSinceReset" }` (state comes from your breaker). `GET /api/_diagnostics/backoff-check` asks your backoff delay for retries 1 to 7, 200 times each, and reports `{ "nominalMs", "minMs", "maxMs", "increasing", "capped", "jittered", "withinRange", "ok" }`. `POST /api/_diagnostics/half-open-race?requests=3` sends that many availability requests at the same moment (the inventory answers after 300 ms) and reports `{ "inventoryCalls", "succeeded", "failedFast", "singleTrial", "state" }`. The Output tab prints every inventory call and sleep with the clock time.';

const HTTP_REFERENCES: readonly WebReferenceTopic[] = [
  HTTP_TOPICS.ok,
  HTTP_TOPICS.notFound,
  HTTP_TOPICS.badRequest,
];

const ACCEPTANCE = {
  retryable: [
    '`GET /api/products/SKU-404/availability` answers 404 after exactly one inventory call (`GET /api/_diagnostics/inventory-calls`).',
    'Timeouts, 502, 503 and 504 are retried; 400, 404 and 500 are not.',
  ],
  backoff: [
    '`GET /api/_diagnostics/backoff-check` reports `"ok": true`.',
    'Delays: about 200, 400, 800, 1600, 2000, 2000 ms for retries 1 to 6, each multiplied by a random factor from 0.8 to 1.2.',
  ],
  retryLoop: [
    'After two 503s the third attempt succeeds: 200, 3 inventory calls, 2 sleeps, `"backoffOk": true`.',
    'At most 3 attempts; an exhausted request answers 503 `"reason": "inventory-unavailable"`.',
    'While the circuit is open: 503 `"reason": "circuit-open"` with `Retry-After`, and no inventory call.',
  ],
  outcomes: [
    'Four failures in a row leave the circuit CLOSED; the fifth opens it.',
    'A success resets the count: failures separated by successes never open it.',
    'A failed trial call opens the circuit again; a successful one closes it.',
  ],
  permission: [
    'OPEN: no call is allowed for 30 s from the moment it opened; `retryAfterSeconds` is the time left, rounded up.',
    'After the cooldown: exactly one trial call is allowed until its outcome is recorded.',
  ],
};

export const source: WebChallengeSource = {
  challenge: {
    id: 'retry-storm-circuit-breaker',
    version: 1,
    title: 'Stop a Retry Storm with Backoff and a Circuit Breaker',
    summary:
      'The inventory service had a short outage, and the product page turned it into a long one: every request retried immediately five times, multiplying the load. Retry only what can succeed, back off exponentially with jitter, and add a circuit breaker that fails fast with Retry-After.',
    difficulty: 'hard',
    category: 'backend',
    estimatedMinutes: 60,
    access: 'free',
    competencies: [
      'spring-boot',
      'django',
      'production-support',
      'reliability',
      'error-handling',
      'microservices',
    ],
    prerequisiteSkills: [],
    objectives: [
      'Explain how immediate retries multiply load on a failing dependency (a retry storm) and prolong an outage.',
      'Decide which failures are worth retrying (timeouts, 502, 503, 504) and which are not (400, 404, 500).',
      'Implement capped exponential backoff with jitter.',
      'Implement a circuit breaker with closed, open and half-open states, a single trial call and a Retry-After answer.',
    ],
    learning: {
      primary: [
        'Classifying failures as retryable or not.',
        'Exponential backoff with a cap and ±20% jitter, through an injectable sleeper.',
        'A retry loop with at most 3 attempts that respects the circuit breaker.',
        'A thread-safe circuit breaker: consecutive failures, a cooldown measured with an injected clock, one half-open trial call.',
      ],
      supporting: [
        'Why jitter matters when many clients failed at the same moment.',
        'Testing time-based code with an injected clock and sleeper instead of real waiting.',
        '503 Service Unavailable with a Retry-After header.',
      ],
      provided: [
        'The fake inventory service with scriptable failures and a timestamped call log.',
        'The adjustable clock, the recording sleeper and the diagnostics endpoints (reset, scripting, backoff check, half-open race).',
        'The availability endpoint and its error answers (404, 400, 503, and 503 with Retry-After for CircuitOpenException).',
      ],
      extensions: [
        'Retry budgets (a cap on retries across all requests), honoring a Retry-After header sent by the inventory service, bulkheads and failure-rate windows (as in Resilience4j) are not part of this assignment.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Incident INV-7730, from the post-incident review: "At 14:05 the inventory service lost one of its database replicas and started answering 503 to about half of its requests. Its own dashboards show the load jumping from 1,200 to 5,800 requests per second within a minute: the storefront retried every failed call immediately, five times. The extra load kept the service saturated, and a 3-minute blip became a 47-minute outage. Other services that called the storefront then timed out too." The storefront\'s availability code is what you fix: retry less, retry later, and stop calling a service that is clearly down.',
      },
      { kind: 'heading', text: 'The availability contract' },
      {
        kind: 'list',
        items: [
          '`GET /api/products/SKU-100/availability` returns 200 with `{ "sku", "available", "inStock" }` from the inventory service.',
          'The inventory answers 404 for an unknown product (SKU-404) and 400 for a malformed SKU; the endpoint answers the same status with `{ "message", "sku" }` (provided).',
          'Retry only failures that can go away: timeouts, 502, 503 and 504. Never retry 400, 404 or 500 (a 500 is a bug in the inventory service; sending the same request again fails the same way).',
          'At most 3 attempts per request. Before retry n (n = 1, 2, ...) wait min(2000 ms, 200 ms × 2^(n−1)) × a random factor from 0.8 to 1.2 (the cap applies before the jitter): about 200, 400, 800, 1600, then 2000 ms. Wait with the provided `Sleeper`, never `Thread.sleep` / `time.sleep`.',
          'When all attempts fail, the endpoint answers 503 with `"reason": "inventory-unavailable"` (provided, from the last failure).',
        ],
      },
      { kind: 'heading', text: 'The circuit breaker contract' },
      {
        kind: 'list',
        items: [
          'One breaker for the inventory service, shared by all requests. Every attempt goes through it: ask it before the call, and tell it the outcome afterwards.',
          'CLOSED: calls go through. A retryable failure counts as a failure; an answer (stock, or a 400/404/500) does not. 5 consecutive failures open the circuit; a success resets the count.',
          'OPEN: no call reaches the inventory service. The request fails at once with 503, `"reason": "circuit-open"`, `"retryAfterSeconds"` and a `Retry-After` header with the seconds left of the 30-second cooldown, rounded up (provided for `CircuitOpenException`). A request that is retrying stops as soon as the circuit is open.',
          'HALF_OPEN: once 30 s have passed since it opened, exactly one trial call is allowed; every other request still fails fast until the trial ends. A successful trial closes the circuit; a failed one opens it again for another 30 s.',
          'Time comes from the provided clock (`java.time.Clock` / `clock.now_ms()`), which moves only when the sleeper sleeps or the diagnostics move it.',
        ],
      },
      { kind: 'heading', text: 'Reproducing the incident' },
      {
        kind: 'list',
        items: [
          'In one HTTP client run: `POST /api/_diagnostics/inventory?down=true&failure=503`, then `GET /api/products/SKU-100/availability` a few times, then `GET /api/_diagnostics/inventory-calls` after each one: five immediate calls per request, no waiting, and nothing ever stops.',
          "`POST /api/_diagnostics/reset` gives a healthy inventory, an empty call log and a new closed breaker; `POST /api/_diagnostics/clock/advance?seconds=30` moves time forward; `GET /api/_diagnostics/circuit` shows your breaker's state.",
          '`GET /api/_diagnostics/backoff-check` checks your backoff delays against the formula, and `POST /api/_diagnostics/half-open-race?requests=3` checks that a half-open breaker lets only one of several simultaneous requests through.',
          'The Output tab prints every inventory call and every sleep with the clock time, so you can see the gaps between retries.',
        ],
      },
      { kind: 'heading', text: 'What is provided' },
      {
        kind: 'paragraph',
        text: 'You only change code inside the highlighted editable regions: the retry policy (which failures, how long to wait), the circuit breaker and the retry loop. The endpoint, the fake inventory, the clock, the sleeper and the diagnostics are provided and read-only. The Tasks tab lists the steps with hints; the Reference tab explains the concepts.',
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance; each test begins with a reset. Visible tests show their requests and expectations; hidden tests check other failure statuses, the attempt limit, the backoff formula, how failures are counted, Retry-After values, the half-open trial (including simultaneous requests) and recovery, and report only their category.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/products/SKU-100/availability',
        summary: 'The stock of one product, from the inventory service.',
        responses: [
          '200 OK with { "sku", "available", "inStock" }',
          '404 Not Found / 400 Bad Request with { "message", "sku" }',
          '503 Service Unavailable with { "reason": "inventory-unavailable" }',
          '503 Service Unavailable with Retry-After and { "reason": "circuit-open", "retryAfterSeconds" }',
        ],
      },
      {
        method: 'POST',
        path: '/api/_diagnostics/inventory?down=true&failure=503',
        summary:
          'Scripts inventory failures: failNext=N, down=true|false, failure=500|502|503|504|timeout.',
        responses: ['200 OK with { "failNext", "down", "failure" }'],
      },
      {
        method: 'POST',
        path: '/api/_diagnostics/reset',
        summary: 'Healthy inventory, empty call log, a new closed circuit breaker.',
        responses: ['200 OK with { "reset": true, "clockMs" }'],
      },
      {
        method: 'POST',
        path: '/api/_diagnostics/clock/advance?seconds=30',
        summary: "Moves the application's clock forward.",
        responses: ['200 OK with { "clockMs" }'],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/inventory-calls',
        summary: 'The inventory calls and backoff sleeps of the last request.',
        responses: ['200 OK with { "inventoryCalls", "sleeps", "sleepsMs", "backoffOk", "calls" }'],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/circuit',
        summary: "Your circuit breaker's state.",
        responses: ['200 OK with { "state", "clockMs", "inventoryCallsSinceReset" }'],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/backoff-check',
        summary: 'Samples your backoff delays and checks them against the formula.',
        responses: ['200 OK with { "increasing", "capped", "jittered", "withinRange", "ok", ... }'],
      },
      {
        method: 'POST',
        path: '/api/_diagnostics/half-open-race?requests=3',
        summary: 'Sends simultaneous requests to a half-open breaker.',
        responses: ['200 OK with { "inventoryCalls", "succeeded", "failedFast", "singleTrial" }'],
      },
    ],
    hints: [
      'Reproduce first: make the inventory fail and watch `inventory-calls` and the Output tab. How many calls does one page view cost, and how far apart are they?',
      'Each piece can be checked on its own: `backoff-check` for the delays, `circuit` for the breaker state, `inventory-calls` for the retry loop.',
      'The breaker is shared by every request: keep its state changes inside its synchronized/locked methods, and think about what happens when two requests ask for the trial call at the same moment.',
    ],
    visibleTests: [
      test(
        'availability-from-inventory',
        'availability',
        'A healthy inventory gives the stock with one call',
        [reset, available(100), calls(1, { sleeps: 0 }), available(115), circuit('CLOSED')],
      ),
      test(
        'unknown-sku-not-retried',
        'retry-classification',
        'A 404 from the inventory is answered at once: one call, no retries',
        [
          reset,
          http.get('/api/products/SKU-404/availability', {
            status: 404,
            json: [json.equals('sku', 'SKU-404')],
          }),
          calls(1, { sleeps: 0 }),
        ],
      ),
      test(
        'retries-with-backoff',
        'backoff',
        'Two 503s, then success: 3 calls with a backoff sleep before each retry',
        [
          reset,
          script('failNext=2&failure=503'),
          available(101),
          calls(3, { sleeps: 2, backoffOk: true }),
        ],
      ),
      test(
        'backoff-delays-checked',
        'backoff',
        'The backoff delays grow exponentially, are capped and jittered (GET /api/_diagnostics/backoff-check)',
        [
          http.get('/api/_diagnostics/backoff-check', {
            status: 200,
            json: [json.equals('ok', true)],
          }),
        ],
      ),
      test(
        'circuit-opens-fails-fast',
        'circuit-breaker',
        'Five failed calls open the circuit; then requests fail fast with 503 and Retry-After, without calling the inventory',
        [reset, ...openTheCircuit(102), failFast(102, 30), calls(0)],
      ),
      test(
        'half-open-trial-closes',
        'half-open',
        'After the 30 s cooldown one trial call goes through; when it succeeds the circuit closes',
        [
          reset,
          ...openTheCircuit(103),
          advance(31),
          script('down=false'),
          available(103),
          calls(1),
          circuit('CLOSED'),
        ],
      ),
    ],
  },
  hiddenTests: [
    test(
      'retryable-statuses-retried',
      'retry-classification',
      'retries timeouts, 502 and 504, and not 500 or 400',
      [
        reset,
        script('failNext=1&failure=502'),
        available(104),
        calls(2, { sleeps: 1, backoffOk: true }),
        script('failNext=1&failure=504'),
        available(105),
        calls(2),
        script('failNext=1&failure=timeout'),
        available(106),
        calls(2),
        script('failNext=1&failure=500'),
        unavailable(107, 'inventory-unavailable'),
        calls(1, { sleeps: 0 }),
        http.get('/api/products/SKU-X/availability', {
          status: 400,
          json: [json.equals('sku', 'SKU-X')],
        }),
        calls(1, { sleeps: 0 }),
      ],
    ),
    test('not-found-single-call', 'retry-classification', 'does not retry a 404', [
      reset,
      http.get('/api/products/SKU-777/availability', { status: 404 }),
      calls(1, { sleeps: 0 }),
      available(108),
    ]),
    test('attempts-capped', 'retry-limits', 'stops after 3 attempts with backoff between them', [
      reset,
      script('failNext=4&failure=503'),
      unavailable(109, 'inventory-unavailable'),
      calls(3, { sleeps: 2, backoffOk: true }),
      available(109),
    ]),
    test('backoff-formula', 'backoff', 'delays follow min(cap, base × 2^(n−1)) with ±20% jitter', [
      http.get('/api/_diagnostics/backoff-check', {
        status: 200,
        json: [
          json.equals('increasing', true),
          json.equals('capped', true),
          json.equals('jittered', true),
          json.equals('withinRange', true),
          json.equals('ok', true),
        ],
      }),
    ]),
    test(
      'success-resets-failures',
      'failure-counting',
      'failures separated by successes never open the circuit',
      [
        reset,
        script('failNext=2&failure=503'),
        available(110),
        script('failNext=2&failure=503'),
        available(110),
        script('failNext=2&failure=503'),
        available(110),
        calls(3),
        circuit('CLOSED'),
      ],
    ),
    test(
      'client-errors-not-failures',
      'failure-counting',
      'does not count 404 answers as failures of the inventory service',
      [
        reset,
        ...[1, 2, 3, 4, 5, 6].map(() =>
          http.get('/api/products/SKU-404/availability', { status: 404 }),
        ),
        circuit('CLOSED'),
        available(111),
        calls(1),
      ],
    ),
    test(
      'open-circuit-retry-after',
      'circuit-breaker',
      'answers Retry-After with the seconds left of the cooldown',
      [
        reset,
        ...openTheCircuit(112),
        failFast(112, 30),
        advance(12),
        failFast(112, 18),
        calls(0),
        advance(10),
        failFast(112, 8),
        calls(0),
        circuit('OPEN'),
      ],
    ),
    test(
      'half-open-trial-fails',
      'half-open',
      'opens the circuit again when the trial call fails',
      [
        reset,
        ...openTheCircuit(113),
        advance(31),
        unavailable(113),
        calls(1),
        failFast(113, 30),
        calls(0),
        circuit('OPEN'),
      ],
    ),
    test(
      'half-open-single-trial',
      'half-open',
      'lets only one of several simultaneous requests through as the trial call',
      [
        reset,
        ...openTheCircuit(114),
        advance(31),
        script('down=false'),
        http.post('/api/_diagnostics/half-open-race?requests=3', undefined, {
          status: 200,
          json: [
            json.equals('inventoryCalls', 1),
            json.equals('succeeded', 1),
            json.equals('failedFast', 2),
            json.equals('singleTrial', true),
            json.equals('state', 'CLOSED'),
          ],
        }),
      ],
    ),
    test(
      'cooldown-respected',
      'recovery',
      'keeps failing fast before the cooldown ends, and recovers after it',
      [
        reset,
        ...openTheCircuit(120),
        script('down=false'),
        advance(20),
        failFast(120, 10),
        calls(0),
        advance(11),
        available(120),
        calls(1),
        available(120),
        calls(1),
        circuit('CLOSED'),
      ],
    ),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1',
      database: 'none',
      editable: [
        'src/main/java/com/pracstack/availability/resilience/RetryPolicy.java',
        'src/main/java/com/pracstack/availability/resilience/CircuitBreaker.java',
        'src/main/java/com/pracstack/availability/service/AvailabilityService.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/availability/AvailabilityApplication.java',
        'src/main/java/com/pracstack/availability/diagnostics/BackoffCheck.java',
        'src/main/java/com/pracstack/availability/diagnostics/DiagnosticsController.java',
        'src/main/java/com/pracstack/availability/diagnostics/DiagnosticsFilter.java',
        'src/main/java/com/pracstack/availability/diagnostics/RequestRecorder.java',
      ],
      entryFile: 'src/main/java/com/pracstack/availability/service/AvailabilityService.java',
      spring: {
        mainClass: 'com.pracstack.availability.AvailabilityApplication',
        librarySet: 'core',
      },
      taskTests: TASK_TESTS,
      guide: {
        modes: ['guided', 'interview'],
        tasks: [
          {
            id: 'retryable-failures',
            title: 'Retry only failures that can go away',
            description:
              'Implement `RetryPolicy.isRetryable(failure)`: true for a timeout and for 502, 503 and 504; false for everything else (400, 404, 500).',
            file: 'src/main/java/com/pracstack/availability/resilience/RetryPolicy.java',
            region: 'retryable-failures',
            acceptance: ACCEPTANCE.retryable,
            concepts: ['Transient and permanent failures', 'Idempotent reads'],
            hints: [
              'Ask: if the same request were sent again in a second, could the answer be different? An overloaded or restarting service, yes; an unknown product, no.',
              '`InventoryException.isTimeout()` and `status()` (0 for a timeout).',
              '`return failure.isTimeout() || failure.status() == 502 || ... ;`',
            ],
            references: ['retry-backoff-jitter', 'project-inventory'],
            verifiedBy: ['task-retryable-failures', 'hidden:retry-classification'],
          },
          {
            id: 'backoff-delay',
            title: 'Back off exponentially, with jitter',
            description:
              'Implement `RetryPolicy.backoffDelay(retry)`: min(MAX_DELAY, BASE_DELAY × 2^(retry−1)), multiplied by a random factor between 1 − JITTER and 1 + JITTER (0.8 to 1.2). The cap applies before the jitter.',
            file: 'src/main/java/com/pracstack/availability/resilience/RetryPolicy.java',
            region: 'backoff-delay',
            acceptance: ACCEPTANCE.backoff,
            concepts: ['Exponential backoff', 'Jitter', 'Capped delays'],
            hints: [
              'Doubling the wait gives a struggling service more and more room; the cap keeps a page from waiting forever; the random factor spreads out clients that failed at the same moment.',
              '`BASE_DELAY.toMillis() << (retry - 1)` doubles (keep the shift small for large retries); `Math.min` caps; `ThreadLocalRandom.current().nextDouble(1 - JITTER, 1 + JITTER)`; `Duration.ofMillis(Math.round(...))`.',
              '`long nominal = Math.min(MAX_DELAY.toMillis(), BASE_DELAY.toMillis() << Math.min(retry - 1, 20));` then multiply by the random factor.',
            ],
            references: ['retry-backoff-jitter', 'project-diagnostics'],
            verifiedBy: ['backoff-delays-checked', 'hidden:backoff'],
          },
          {
            id: 'breaker-outcomes',
            title: 'Open the circuit after 5 consecutive failures',
            description:
              'Give `CircuitBreaker` its state (CLOSED, OPEN or HALF_OPEN, the consecutive failure count, when it opened, whether a trial call is running) and implement `onSuccess`, `onFailure` and `state`. A failure in CLOSED counts; the 5th in a row opens the circuit and remembers `clock.instant()`. A success closes it and resets the count. A failure while HALF_OPEN (the trial failed) opens it again.',
            file: 'src/main/java/com/pracstack/availability/resilience/CircuitBreaker.java',
            region: 'breaker-outcomes',
            acceptance: ACCEPTANCE.outcomes,
            concepts: ['Circuit breaker states', 'Consecutive failures', 'Injected clock'],
            hints: [
              'The breaker is a small state machine. Write down what each event (success, failure) does in each state before writing code.',
              'Fields such as `CircuitState state = CircuitState.CLOSED`, `int consecutiveFailures`, `Instant openedAt`, `boolean trialInFlight`; the time is `clock.instant()`, never `Instant.now()`.',
              '`onSuccess`: count = 0, no trial, CLOSED. `onFailure`: no trial; count++; if HALF_OPEN or count >= FAILURE_THRESHOLD: OPEN, `openedAt = clock.instant()`, count = 0.',
            ],
            references: ['circuit-breaker', 'project-clock-sleeper'],
            verifiedBy: [
              'task-breaker-walk',
              'circuit-opens-fails-fast',
              'hidden:failure-counting',
              'hidden:circuit-breaker',
            ],
          },
          {
            id: 'breaker-permission',
            title: 'Fail fast while open, then allow one trial call',
            description:
              "Implement `allowRequest()` and `retryAfterSeconds()`. CLOSED: allowed. OPEN: not allowed until COOLDOWN has passed since it opened; then it becomes HALF_OPEN and allows exactly one trial call; further calls are refused until the trial's outcome is recorded. `retryAfterSeconds` is the time left of the cooldown in whole seconds, rounded up, at least 1.",
            file: 'src/main/java/com/pracstack/availability/resilience/CircuitBreaker.java',
            region: 'breaker-permission',
            acceptance: ACCEPTANCE.permission,
            concepts: ['Half-open state', 'Single trial call', 'Retry-After'],
            hints: [
              'Without a cooldown the breaker would never find out that the service is back; with unlimited trial calls a recovering service would get the whole storm again.',
              '`clock.instant().isBefore(openedAt.plus(COOLDOWN))`; `Duration.between(now, openedAt.plus(COOLDOWN)).toMillis()`; round up with `(ms + 999) / 1000`.',
              '`allowRequest`: if OPEN and the cooldown is over, switch to HALF_OPEN; CLOSED → true; HALF_OPEN without a trial → set the trial flag, true; otherwise false.',
            ],
            references: ['circuit-breaker', 'http-503-retry-after', 'project-clock-sleeper'],
            verifiedBy: [
              'task-breaker-walk',
              'half-open-trial-closes',
              'hidden:half-open',
              'hidden:recovery',
              'hidden:circuit-breaker',
            ],
            requires: ['breaker-outcomes'],
          },
          {
            id: 'retry-loop',
            title: 'Retry through the breaker, with backoff',
            description:
              'Rewrite `availability(sku)`: at most `RetryPolicy.MAX_ATTEMPTS` attempts. Before each attempt ask the breaker (`circuit.current()`); if it refuses, throw `new CircuitOpenException(breaker.retryAfterSeconds())`. Report every outcome to it. Do not retry a failure that is not retryable; before each retry, `sleeper.sleep(policy.backoffDelay(n))`. Rethrow the last failure when the attempts are used up.',
            file: 'src/main/java/com/pracstack/availability/service/AvailabilityService.java',
            region: 'retry-loop',
            acceptance: ACCEPTANCE.retryLoop,
            concepts: ['Retry loop', 'Fail fast', 'Injected sleeper'],
            hints: [
              'Each attempt is a separate call through the breaker, so the breaker sees every failure, and a request that is retrying stops as soon as the circuit opens.',
              '`breaker.allowRequest()`, `inventory.fetchStock(sku)`, `breaker.onSuccess()` / `onFailure()`, `policy.isRetryable(e)`, `policy.backoffDelay(attempt)`, `sleeper.sleep(...)`. A 404 is an answer: it is not a failure of the service.',
              '`for (int attempt = 1; ; attempt++) { if (!allowRequest) throw open; try { fetch; onSuccess; return; } catch (InventoryException e) { if (!retryable) { onSuccess; throw e; } onFailure; if (attempt >= MAX_ATTEMPTS) throw e; sleep(backoffDelay(attempt)); } }`',
            ],
            references: [
              'retry-backoff-jitter',
              'circuit-breaker',
              'project-inventory',
              'project-clock-sleeper',
              'project-diagnostics',
            ],
            verifiedBy: [
              'availability-from-inventory',
              'unknown-sku-not-retried',
              'retries-with-backoff',
              'circuit-opens-fails-fast',
              'half-open-trial-closes',
              'hidden:retry-limits',
              'hidden:retry-classification',
            ],
            requires: [
              'retryable-failures',
              'backoff-delay',
              'breaker-outcomes',
              'breaker-permission',
            ],
          },
        ],
        references: [
          RESILIENCE_TOPICS.retryBackoff,
          RESILIENCE_TOPICS.circuitBreaker,
          RESILIENCE_TOPICS.retryAfter,
          {
            id: 'project-inventory',
            title: 'FakeInventory and InventoryException (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              "`FakeInventory.fetchStock(sku)` stands for `GET /stock/{sku}` on the warehouse's inventory service: it returns a `StockLevel(sku, available)` or throws `InventoryException`, whose `status()` is the HTTP status (400, 404, 500, 502, 503, 504) or 0 with `isTimeout()` true. The controller turns an `InventoryException` into 404, 400 or 503, and a `CircuitOpenException(retryAfterSeconds)` into 503 with `Retry-After`.",
            signatures: [
              'StockLevel fetchStock(String sku)',
              'int status()',
              'boolean isTimeout()',
              'new CircuitOpenException(long retryAfterSeconds)',
            ],
          },
          {
            id: 'project-clock-sleeper',
            title: 'AdjustableClock, Sleeper and InventoryCircuit (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`AdjustableClock` is a `java.time.Clock` that moves only when told to; `CircuitBreaker` receives it in its constructor (`clock.instant()`). `Sleeper.sleep(Duration)` is the only way to wait: the `RecordingSleeper` records the delay for the diagnostics and moves the clock forward instead of blocking. `InventoryCircuit.current()` is the one breaker of the inventory service; a diagnostics reset replaces it with a new one.',
            signatures: [
              'Instant clock.instant()',
              'void sleeper.sleep(Duration duration)',
              'CircuitBreaker circuit.current()',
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
      database: 'none',
      editable: [
        'availability/retry_policy.py',
        'availability/circuit_breaker.py',
        'availability/services.py',
      ],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'availability/__init__.py',
        'availability/apps.py',
        'availability/urls.py',
        'availability/diagnostics.py',
        'availability/recorder.py',
      ],
      entryFile: 'availability/services.py',
      taskTests: TASK_TESTS,
      guide: {
        modes: ['guided', 'interview'],
        tasks: [
          {
            id: 'retryable-failures',
            title: 'Retry only failures that can go away',
            description:
              'Implement `is_retryable(failure)`: true for a timeout and for 502, 503 and 504; false for everything else (400, 404, 500).',
            file: 'availability/retry_policy.py',
            region: 'retryable-failures',
            acceptance: ACCEPTANCE.retryable,
            concepts: ['Transient and permanent failures', 'Idempotent reads'],
            hints: [
              'Ask: if the same request were sent again in a second, could the answer be different? An overloaded or restarting service, yes; an unknown product, no.',
              '`failure.timeout` (a bool) and `failure.status` (0 for a timeout).',
              '`return failure.timeout or failure.status in (...)`',
            ],
            references: ['retry-backoff-jitter', 'project-inventory'],
            verifiedBy: ['task-retryable-failures', 'hidden:retry-classification'],
          },
          {
            id: 'backoff-delay',
            title: 'Back off exponentially, with jitter',
            description:
              'Implement `backoff_delay(retry)` in seconds: min(MAX_DELAY, BASE_DELAY × 2^(retry−1)), multiplied by a random factor between 1 − JITTER and 1 + JITTER (0.8 to 1.2). The cap applies before the jitter.',
            file: 'availability/retry_policy.py',
            region: 'backoff-delay',
            acceptance: ACCEPTANCE.backoff,
            concepts: ['Exponential backoff', 'Jitter', 'Capped delays'],
            hints: [
              'Doubling the wait gives a struggling service more and more room; the cap keeps a page from waiting forever; the random factor spreads out clients that failed at the same moment.',
              '`BASE_DELAY * 2 ** (retry - 1)` doubles (keep the exponent small for large retries); `min(MAX_DELAY, ...)` caps; `random.uniform(1 - JITTER, 1 + JITTER)` (`import random`).',
              '`nominal = min(MAX_DELAY, BASE_DELAY * 2 ** min(retry - 1, 20))`, then multiply by the random factor.',
            ],
            references: ['retry-backoff-jitter', 'project-diagnostics'],
            verifiedBy: ['backoff-delays-checked', 'hidden:backoff'],
          },
          {
            id: 'breaker-outcomes',
            title: 'Open the circuit after 5 consecutive failures',
            description:
              'Give `CircuitBreaker` its state in `__init__` (CLOSED, OPEN or HALF_OPEN, the consecutive failure count, when it opened, whether a trial call is running) and implement `on_success`, `on_failure` and `state`. A failure in CLOSED counts; the 5th in a row opens the circuit and remembers `self._clock.now_ms()`. A success closes it and resets the count. A failure while HALF_OPEN (the trial failed) opens it again.',
            file: 'availability/circuit_breaker.py',
            region: 'breaker-outcomes',
            acceptance: ACCEPTANCE.outcomes,
            concepts: ['Circuit breaker states', 'Consecutive failures', 'Injected clock'],
            hints: [
              'The breaker is a small state machine. Write down what each event (success, failure) does in each state before writing code.',
              'Attributes such as `self._state = CLOSED`, `self._failures = 0`, `self._opened_at_ms = None`, `self._trial_in_flight = False`; change them inside `with self._lock:`; the time is `self._clock.now_ms()`, never `time.monotonic()`.',
              '`on_success`: count 0, no trial, CLOSED. `on_failure`: no trial; count += 1; if HALF_OPEN or count >= FAILURE_THRESHOLD: OPEN, remember `now_ms()`, count 0.',
            ],
            references: ['circuit-breaker', 'project-clock-sleeper'],
            verifiedBy: [
              'task-breaker-walk',
              'circuit-opens-fails-fast',
              'hidden:failure-counting',
              'hidden:circuit-breaker',
            ],
          },
          {
            id: 'breaker-permission',
            title: 'Fail fast while open, then allow one trial call',
            description:
              "Implement `allow_request()` and `retry_after_seconds()`. CLOSED: allowed. OPEN: not allowed until COOLDOWN_MS has passed since it opened; then it becomes HALF_OPEN and allows exactly one trial call; further calls are refused until the trial's outcome is recorded. `retry_after_seconds` is the time left of the cooldown in whole seconds, rounded up, at least 1.",
            file: 'availability/circuit_breaker.py',
            region: 'breaker-permission',
            acceptance: ACCEPTANCE.permission,
            concepts: ['Half-open state', 'Single trial call', 'Retry-After'],
            hints: [
              'Without a cooldown the breaker would never find out that the service is back; with unlimited trial calls a recovering service would get the whole storm again.',
              '`self._clock.now_ms() >= self._opened_at_ms + COOLDOWN_MS`; the clock counts whole milliseconds, so `math.ceil(remaining_ms / 1000)` rounds up exactly.',
              '`allow_request`: if OPEN and the cooldown is over, switch to HALF_OPEN; CLOSED → True; HALF_OPEN without a trial → set the trial flag, True; otherwise False.',
            ],
            references: ['circuit-breaker', 'http-503-retry-after', 'project-clock-sleeper'],
            verifiedBy: [
              'task-breaker-walk',
              'half-open-trial-closes',
              'hidden:half-open',
              'hidden:recovery',
              'hidden:circuit-breaker',
            ],
            requires: ['breaker-outcomes'],
          },
          {
            id: 'retry-loop',
            title: 'Retry through the breaker, with backoff',
            description:
              'Rewrite `availability(sku)`: at most `retry_policy.MAX_ATTEMPTS` attempts. Before each attempt ask the breaker (`inventory_breaker()`); if it refuses, `raise CircuitOpen(breaker.retry_after_seconds())`. Report every outcome to it. Do not retry a failure that is not retryable; before each retry, `sleeper.sleep(retry_policy.backoff_delay(n))`. Re-raise the last failure when the attempts are used up.',
            file: 'availability/services.py',
            region: 'retry-loop',
            acceptance: ACCEPTANCE.retryLoop,
            concepts: ['Retry loop', 'Fail fast', 'Injected sleeper'],
            hints: [
              'Each attempt is a separate call through the breaker, so the breaker sees every failure, and a request that is retrying stops as soon as the circuit opens.',
              '`breaker.allow_request()`, `fake_inventory.fetch_stock(sku)`, `breaker.on_success()` / `on_failure()`, `retry_policy.is_retryable(e)`, `retry_policy.backoff_delay(attempt)`, `sleeper.sleep(...)`. A 404 is an answer: it is not a failure of the service.',
              'Loop over attempts: refuse → raise CircuitOpen; try fetch → on_success, return; except InventoryError: not retryable → on_success, raise; on_failure; last attempt → raise; sleep(backoff_delay(attempt)).',
            ],
            references: [
              'retry-backoff-jitter',
              'circuit-breaker',
              'project-inventory',
              'project-clock-sleeper',
              'project-diagnostics',
            ],
            verifiedBy: [
              'availability-from-inventory',
              'unknown-sku-not-retried',
              'retries-with-backoff',
              'circuit-opens-fails-fast',
              'half-open-trial-closes',
              'hidden:retry-limits',
              'hidden:retry-classification',
            ],
            requires: [
              'retryable-failures',
              'backoff-delay',
              'breaker-outcomes',
              'breaker-permission',
            ],
          },
        ],
        references: [
          RESILIENCE_TOPICS.retryBackoff,
          RESILIENCE_TOPICS.circuitBreaker,
          RESILIENCE_TOPICS.retryAfter,
          {
            id: 'project-inventory',
            title: 'fake_inventory and the errors (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              "`fake_inventory.fetch_stock(sku)` stands for `GET /stock/{sku}` on the warehouse's inventory service: it returns a `StockLevel(sku, available)` or raises `InventoryError`, whose `status` is the HTTP status (400, 404, 500, 502, 503, 504) or 0 with `timeout` True. The view turns an `InventoryError` into 404, 400 or 503, and `CircuitOpen(retry_after_seconds)` into 503 with `Retry-After`.",
            signatures: [
              'fake_inventory.fetch_stock(sku) -> StockLevel',
              'InventoryError.status, InventoryError.timeout',
              'CircuitOpen(retry_after_seconds)',
            ],
          },
          {
            id: 'project-clock-sleeper',
            title: 'Clock, sleeper and inventory_breaker (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              "`clock.now_ms()` is the application's time in whole milliseconds; it moves only when told to. `CircuitBreaker` receives the clock in `__init__`. `sleeper.sleep(seconds)` is the only way to wait: it records the delay for the diagnostics and moves the clock forward instead of blocking. `breakers.inventory_breaker()` is the one breaker of the inventory service; a diagnostics reset replaces it with a new one.",
            signatures: [
              'clock.now_ms() -> int',
              'sleeper.sleep(seconds)',
              'inventory_breaker() -> CircuitBreaker',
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
