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
import { HTTP_TOPICS } from '../references/http';
import { RESILIENCE_TOPICS } from '../references/resilience';

/**
 * Enterprise incident: the shipping-quote endpoint calls the carrier's rate API
 * with no timeouts. When the carrier hung, every quote request hung with it
 * until all server threads were stuck. The learner adds a connect timeout and a
 * response (read) timeout, keeps the whole quote (two attempts included) within
 * an 800 ms budget, and answers with an estimate (the last known rate, or the
 * flat rate) marked `estimated: true` when the carrier has no answer in time.
 *
 * The fake carrier is a real HTTP server on a local port (provided): healthy,
 * slow (450 ms), hanging (never answers, drops after 2 s), failing (503) or
 * unreachable (a listening socket with a full accept queue: the connect hangs).
 * Diagnostics: POST /api/_diagnostics/carrier-mode, GET /api/_diagnostics/last-quote
 * (server-side duration with a `withinBudget` verdict, limit 800 + 300 ms) and
 * POST /api/_diagnostics/connect-check (fetchQuote with a 3 s timeout against the
 * unreachable address must fail within 1.2 s).
 *
 * Every test uses its own ZIP code and weight (last known rates are kept in
 * memory for the whole run) and sets the carrier mode it needs.
 */
const dir = challengeDir(import.meta.url);

const mode = (m: 'healthy' | 'slow' | 'hanging' | 'failing' | 'unreachable') =>
  http.post(`/api/_diagnostics/carrier-mode?mode=${m}`, undefined, {
    status: 200,
    json: [json.equals('mode', m)],
  });

const quote = (
  zip: string,
  weightKg: number,
  amount: number,
  source: 'carrier' | 'last-known' | 'flat-rate',
) =>
  http.get(`/api/shipping-quotes?zip=${zip}&weightKg=${weightKg}`, {
    status: 200,
    json: [
      json.equals('zip', zip),
      json.equals('weightKg', weightKg),
      json.equals('amount', amount),
      json.equals('currency', 'USD'),
      json.equals('estimated', source !== 'carrier'),
      json.equals('source', source),
    ],
  });

const withinBudget = (carrierRequests?: number) =>
  http.get('/api/_diagnostics/last-quote', {
    status: 200,
    json: [
      json.equals('withinBudget', true),
      ...(carrierRequests === undefined ? [] : [json.equals('carrierRequests', carrierRequests)]),
    ],
  });

const connectCheck = http.post('/api/_diagnostics/connect-check', undefined, {
  status: 200,
  json: [json.equals('outcome', 'carrier-error'), json.equals('failedFast', true)],
});

/**
 * Task tests (both frameworks): the carrier call and the fallback are called
 * directly through probe endpoints (<framework>/probes), so each step can be
 * checked on its own. ZIP codes 46201 and 55401 are used by no other test.
 */
const TASK_TESTS: readonly WebTest[] = [
  test(
    'task-carrier-response-timeout',
    'task',
    'A carrier call gives up after the time it is given when the carrier hangs, and still returns a healthy answer',
    [
      http.post(
        '/__probe/carrier-fetch?zip=46201&weightKg=2&timeoutMs=500&mode=hanging',
        undefined,
        {
          status: 200,
          json: [json.equals('result', 'carrier-error'), json.equals('withinTimeout', true)],
        },
      ),
      http.post(
        '/__probe/carrier-fetch?zip=46201&weightKg=2&timeoutMs=500&mode=healthy',
        undefined,
        { status: 200, json: [json.equals('result', 'quote'), json.equals('amount', 13.75)] },
      ),
    ],
  ),
  test(
    'task-fallback-estimates',
    'task',
    'The fallback is the flat rate until the carrier has quoted that parcel, then the last known rate',
    [
      mode('healthy'),
      http.post('/__probe/fallback?zip=55401&weightKg=4', undefined, {
        status: 200,
        json: [
          json.equals('amount', 17.99),
          json.equals('estimated', true),
          json.equals('source', 'flat-rate'),
        ],
      }),
      quote('55401', 4, 19.75, 'carrier'),
      http.post('/__probe/fallback?zip=55401&weightKg=4', undefined, {
        status: 200,
        json: [
          json.equals('amount', 19.75),
          json.equals('estimated', true),
          json.equals('source', 'last-known'),
        ],
      }),
    ],
  ),
];

const DIAGNOSTICS_SUMMARY =
  'Provided and read-only. Every HTTP client run starts a fresh application with the carrier healthy, so switch the mode in the same run as the quotes you send. `POST /api/_diagnostics/carrier-mode?mode=hanging` switches the fake carrier: `healthy` (about 20 ms), `slow` (450 ms), `hanging` (accepts the connection and never answers; the fake drops it after 2 s), `failing` (503 at once) or `unreachable` (the connection is never accepted). `GET /api/_diagnostics/last-quote` reports the last quote: `{ "zip", "weightKg", "outcome", "durationMs", "budgetMs": 800, "limitMs": 1100, "withinBudget", "carrierMode", "carrierRequests" }`; `durationMs` is measured inside the application around the quote, and `withinBudget` allows 300 ms on top of the budget for the rest of the request. `POST /api/_diagnostics/connect-check` calls the carrier client with a 3-second timeout against the unreachable address and reports `{ "outcome", "elapsedMs", "limitMs": 1200, "failedFast" }`. The Output tab prints a line per quote (with OVER BUDGET when it was too slow), per carrier request and per failed attempt.';

const HTTP_REFERENCES: readonly WebReferenceTopic[] = [HTTP_TOPICS.ok, HTTP_TOPICS.badRequest];

const SHARED_TASK_TEXT = {
  fallbackTitle: 'Answer with an estimate',
  budgetTitle: 'Keep the whole quote within 800 ms',
  fallbackAcceptance: [
    'Without a carrier rate for that ZIP code and weight: the flat rate, `"estimated": true`, `"source": "flat-rate"`.',
    'After the carrier has quoted that parcel: its last rate, `"estimated": true`, `"source": "last-known"`.',
  ],
  budgetAcceptance: [
    'Hanging, failing and unreachable carriers: 200 with an estimate, and `GET /api/_diagnostics/last-quote` shows `"withinBudget": true`.',
    'A slow carrier (450 ms) still gives its own rate (`"estimated": false`).',
    'Once the carrier answers again, quotes come from the carrier again.',
  ],
};

export const source: WebChallengeSource = {
  challenge: {
    id: 'missing-timeouts',
    version: 1,
    title: 'Stop a Hanging Carrier from Freezing Checkout',
    summary:
      "The shipping carrier's rate API started hanging, and every checkout page hung with it until the server ran out of threads. Add connect and response timeouts, keep each quote within an 800 ms budget across retries, and answer with a marked estimate when the carrier cannot answer in time.",
    difficulty: 'hard',
    category: 'backend',
    estimatedMinutes: 45,
    access: 'free',
    competencies: [
      'spring-boot',
      'django',
      'production-support',
      'troubleshooting',
      'reliability',
      'error-handling',
    ],
    prerequisiteSkills: [],
    objectives: [
      'Explain how one slow dependency without timeouts ties up every server thread.',
      'Set a connect timeout and a response (read) timeout on an HTTP client, and state what each one covers.',
      'Keep a request with retries within a time budget by giving each attempt only the time that remains.',
      'Degrade gracefully: answer with a clearly marked estimate instead of an error or a hang.',
    ],
    learning: {
      primary: [
        'A connect timeout and a response timeout on the carrier call (JDK HttpClient; Python http.client sockets).',
        'A deadline for the whole quote shared by both attempts.',
        'A fallback: the last known carrier rate, or the flat rate, marked `estimated: true`.',
      ],
      supporting: [
        'What each timeout covers: the JDK request timeout stops at the response headers; a Python socket timeout applies to each operation, not to the whole response.',
        'Why a monotonic clock (`System.nanoTime()`, `time.monotonic()`) measures durations.',
        'Reproducing a dependency incident with diagnostics and reading the Output tab.',
      ],
      provided: [
        'The fake carrier: a real HTTP server on a local port with five modes, and its diagnostics.',
        'The quotes endpoint with its validation and timing, the last known rates store and the flat rate.',
        'The carrier request itself (URI, status check, parsing) around the regions you edit.',
      ],
      extensions: [
        'A carrier that trickles its response body byte by byte defeats both timeouts here; it needs a deadline on reading the body too (`sendAsync(...).get(remaining)`, or a deadline check between reads). Circuit breakers and backoff are the subject of the retry-storm-circuit-breaker challenge.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Incident SHIP-4410, reported by the on-call engineer on Black Friday: "From 10:02 the cart page stopped loading. The app servers were up but every request thread was busy: thread dumps showed all of them inside the call to ParcelCo\'s rate API, waiting for an answer that never came. The carrier fixed their load balancer at 10:41; we were down for 39 minutes for a feature that only shows a shipping price." The quote code calls the carrier without any timeout, so a carrier that accepts connections and never answers holds each request (and its thread) for as long as the connection stays open. Your job is to make the quote endpoint stay fast whatever the carrier does.',
      },
      { kind: 'heading', text: 'The quote contract' },
      {
        kind: 'list',
        items: [
          '`GET /api/shipping-quotes?zip=94107&weightKg=2` returns 200 with `{ "zip", "weightKg", "amount", "currency": "USD", "estimated", "source" }`. Validation is provided: a ZIP code that is not 5 digits, or a weight that is not a whole number from 1 to 30, returns 400 with `{ "errors": { ... } }`.',
          'When the carrier answers in time: its rate, `"estimated": false`, `"source": "carrier"`. The carrier normally answers in about 20 ms and on a busy day in up to 450 ms; such an answer must be used, not replaced by an estimate.',
          'When it does not (it hangs, cannot be reached, answers with an error status, or runs out of time): 200 with an estimate, `"estimated": true`. The estimate is the last rate the carrier gave for the same ZIP code and weight (`"source": "last-known"`), or, if it never gave one, the flat rate of 9.99 + 2.00 per kg (`"source": "flat-rate"`). Never a 5xx and never a hang.',
          'The whole quote takes at most 800 ms, both carrier attempts included (the code tries the carrier twice, because it sometimes drops a connection). When the carrier answers again, quotes come from the carrier again.',
          'The carrier client has a connect timeout of at most 500 ms (a connection on a working network opens in a few milliseconds) and a response timeout: no attempt may wait longer than the time it is given.',
        ],
      },
      { kind: 'heading', text: 'Reproducing the incident' },
      {
        kind: 'list',
        items: [
          'The carrier is a fake HTTP server inside the application (provided). Every HTTP client run starts a fresh application with a healthy carrier, so send `POST /api/_diagnostics/carrier-mode?mode=hanging` first in the same run, then `GET /api/shipping-quotes?zip=10001&weightKg=3`, then `GET /api/_diagnostics/last-quote` to see how long the quote took (`durationMs`) and whether it stayed within the budget (`withinBudget`, which allows 300 ms on top of the 800 ms for the rest of the request).',
          'The modes: `healthy`, `slow` (450 ms), `hanging` (never answers; the fake drops the connection after 2 s so tests finish, the real carrier hung for minutes), `failing` (503 at once) and `unreachable` (the connection is never accepted, so the connect hangs).',
          '`POST /api/_diagnostics/connect-check` calls your carrier client with a 3-second timeout against the unreachable address and reports whether the connect timeout ended it within 1.2 s (`failedFast`).',
          'The Output tab prints a line per quote with its duration (OVER BUDGET when too slow), a line per carrier request, and every failed attempt.',
        ],
      },
      { kind: 'heading', text: 'What is provided' },
      {
        kind: 'paragraph',
        text: 'You only change code inside the highlighted editable regions: the HTTP client settings, the carrier request, the quote with its attempts, and the fallback. The endpoint, validation, the fake carrier, the last known rates store and the flat rate are provided and read-only. The Tasks tab lists the steps with hints; the Reference tab explains the APIs.',
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance. Visible tests show their requests and expectations; hidden tests check other parcels, the unreachable and failing carrier, the budget with both attempts, recovery after an outage, slow answers and validation, and report only their category. Timing verdicts come from the application itself and allow generous margins.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/shipping-quotes?zip=94107&weightKg=2',
        summary: 'A shipping quote: the carrier rate, or an estimate within 800 ms.',
        responses: [
          '200 OK with { "zip", "weightKg", "amount", "currency", "estimated", "source" }',
          '400 Bad Request with { "errors": { ... } }',
        ],
      },
      {
        method: 'POST',
        path: '/api/_diagnostics/carrier-mode?mode=hanging',
        summary: 'Switches the fake carrier: healthy, slow, hanging, failing or unreachable.',
        responses: ['200 OK with { "mode" }', '400 Bad Request for an unknown mode'],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/last-quote',
        summary: 'How long the last quote took, measured in the application.',
        responses: ['200 OK with { "durationMs", "withinBudget", "carrierRequests", ... }'],
      },
      {
        method: 'POST',
        path: '/api/_diagnostics/connect-check',
        summary: 'Calls the carrier client against an address that never accepts the connection.',
        responses: ['200 OK with { "outcome", "elapsedMs", "failedFast" }'],
      },
    ],
    hints: [
      'Reproduce first: switch the carrier to `hanging`, ask for a quote and read `last-quote` and the Output tab. How long did it take, and how many carrier requests were made?',
      'A timeout only turns a hang into an error; the quote still needs an answer. Decide what the customer sees when the carrier fails.',
      'Two attempts with an 800 ms timeout each can take 1.6 s. Give each attempt only what is left of the budget.',
    ],
    visibleTests: [
      test(
        'carrier-quote-healthy',
        'carrier-quotes',
        "With a healthy carrier, a quote returns the carrier's rate (not estimated) within the budget",
        [mode('healthy'), quote('94107', 2, 16.25, 'carrier'), withinBudget(1)],
      ),
      test(
        'hanging-carrier-flat-rate',
        'hanging-carrier',
        'When the carrier hangs, a quote for a new parcel returns the flat rate, marked estimated, within the budget',
        [mode('hanging'), quote('10001', 3, 15.99, 'flat-rate'), withinBudget(), mode('healthy')],
      ),
      test(
        'last-known-rate-estimate',
        'fallback',
        'When the carrier answers 503, a quote for a parcel it quoted before returns that last known rate, marked estimated',
        [
          mode('healthy'),
          quote('60601', 5, 23, 'carrier'),
          mode('failing'),
          quote('60601', 5, 23, 'last-known'),
          withinBudget(),
          mode('healthy'),
        ],
      ),
      test(
        'slow-carrier-rate-used',
        'slow-carrier',
        "A slow carrier answer (450 ms) is used: the carrier's rate, not an estimate",
        [mode('slow'), quote('30301', 1, 10.5, 'carrier'), withinBudget(1), mode('healthy')],
      ),
      test(
        'connect-timeout-check',
        'connect-timeout',
        'The carrier client gives up on a connection that is never accepted within 1.2 s (POST /api/_diagnostics/connect-check)',
        [connectCheck],
      ),
    ],
  },
  hiddenTests: [
    test(
      'unreachable-carrier-estimate',
      'connect-timeout',
      'answers with an estimate within the budget when the carrier cannot be reached',
      [
        mode('unreachable'),
        quote('73301', 4, 17.99, 'flat-rate'),
        withinBudget(0),
        connectCheck,
        mode('healthy'),
      ],
    ),
    test(
      'error-status-estimate',
      'carrier-errors',
      'answers with the flat rate when the carrier answers 503',
      [mode('failing'), quote('02139', 2, 13.99, 'flat-rate'), withinBudget(), mode('healthy')],
    ),
    test(
      'retries-share-budget',
      'budget',
      'keeps a quote against a hanging carrier within the budget, both attempts included',
      [
        mode('healthy'),
        quote('98101', 6, 27.25, 'carrier'),
        mode('hanging'),
        quote('98101', 6, 27.25, 'last-known'),
        withinBudget(),
        quote('98102', 7, 23.99, 'flat-rate'),
        withinBudget(),
        mode('healthy'),
      ],
    ),
    test(
      'recovers-after-outage',
      'recovery',
      'uses the carrier again as soon as it answers again',
      [
        mode('hanging'),
        quote('33101', 2, 13.99, 'flat-rate'),
        withinBudget(),
        mode('healthy'),
        quote('33101', 2, 13.25, 'carrier'),
        withinBudget(1),
      ],
    ),
    test(
      'slow-answers-not-replaced',
      'slow-carrier',
      'uses answers that arrive within the budget, not estimates',
      [
        mode('slow'),
        quote('85001', 8, 32.25, 'carrier'),
        withinBudget(1),
        quote('85001', 9, 35, 'carrier'),
        mode('healthy'),
      ],
    ),
    test('healthy-carrier-exact', 'carrier-quotes', 'returns the exact carrier rate', [
      mode('healthy'),
      quote('20001', 12, 40.25, 'carrier'),
      withinBudget(1),
      quote('20001', 12, 40.25, 'carrier'),
    ]),
    test('quote-validation', 'validation', 'rejects invalid ZIP codes and weights', [
      http.get('/api/shipping-quotes?zip=9410&weightKg=2', {
        status: 400,
        json: [json.exists('errors.zip')],
      }),
      http.get('/api/shipping-quotes?zip=94107&weightKg=0', {
        status: 400,
        json: [json.exists('errors.weightKg')],
      }),
      http.get('/api/shipping-quotes?zip=94107&weightKg=31', {
        status: 400,
        json: [json.exists('errors.weightKg')],
      }),
      http.get('/api/shipping-quotes?weightKg=2', {
        status: 400,
        json: [json.exists('errors.zip')],
      }),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 · java.net.http.HttpClient',
      database: 'none',
      editable: [
        'src/main/java/com/pracstack/shipping/carrier/CarrierClient.java',
        'src/main/java/com/pracstack/shipping/quote/QuoteService.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/shipping/ShippingApplication.java',
        'src/main/java/com/pracstack/shipping/diagnostics/DiagnosticsController.java',
        'src/main/java/com/pracstack/shipping/diagnostics/QuoteTimings.java',
      ],
      entryFile: 'src/main/java/com/pracstack/shipping/quote/QuoteService.java',
      spring: { mainClass: 'com.pracstack.shipping.ShippingApplication', librarySet: 'core' },
      taskTests: TASK_TESTS,
      guide: {
        modes: ['guided', 'interview'],
        tasks: [
          {
            id: 'connect-timeout',
            title: 'Give the HTTP client a connect timeout',
            description:
              'The HttpClient is built once in the `CarrierClient` constructor, without any timeout. Add a connect timeout of at most 500 ms, so an address that never accepts the connection fails fast instead of waiting for the operating system to give up (minutes).',
            file: 'src/main/java/com/pracstack/shipping/carrier/CarrierClient.java',
            region: 'carrier-connect-timeout',
            acceptance: [
              '`POST /api/_diagnostics/connect-check` returns `"outcome": "carrier-error"` and `"failedFast": true`.',
            ],
            concepts: ['Connect timeout', 'HttpClient.Builder'],
            hints: [
              'Opening a TCP connection is a separate phase from waiting for the answer. A connection on a working network opens in milliseconds; when it does not, waiting longer rarely helps.',
              '`HttpClient.Builder.connectTimeout(Duration)`; the failure is an `HttpConnectTimeoutException`, an `IOException`, which the provided code already turns into a `CarrierException`.',
              'Add `.connectTimeout(Duration.ofMillis(300))` to the builder chain.',
            ],
            references: ['jdk-http-client-timeouts', 'project-diagnostics'],
            verifiedBy: ['connect-timeout-check', 'hidden:connect-timeout'],
          },
          {
            id: 'response-timeout',
            title: 'Bound each carrier request',
            description:
              '`fetchQuote(zip, weightKg, timeout)` receives how long this attempt may take, but ignores it: when the carrier accepts the connection and never answers, `http.send` waits until the connection closes. Make the request time out after `timeout`.',
            file: 'src/main/java/com/pracstack/shipping/carrier/CarrierClient.java',
            region: 'carrier-response-timeout',
            acceptance: [
              'Against a hanging carrier, `fetchQuote` throws a `CarrierException` after about `timeout`.',
              'A healthy or slow carrier still returns its rate.',
            ],
            concepts: ['Response timeout', 'HttpRequest.Builder.timeout'],
            hints: [
              'The connect timeout does not help here: the connection opens at once, and then nothing arrives. The limit has to be on the request itself.',
              '`HttpRequest.Builder.timeout(Duration)` covers connecting and waiting for the response headers; the timeout throws `HttpTimeoutException` (an `IOException`).',
              'Add `.timeout(timeout)` to the request builder.',
            ],
            references: ['jdk-http-client-timeouts', 'project-carrier'],
            verifiedBy: ['task-carrier-response-timeout', 'hidden:budget', 'hidden:recovery'],
          },
          {
            id: 'fallback-estimate',
            title: SHARED_TASK_TEXT.fallbackTitle,
            description:
              'Implement `QuoteService.fallback(zip, weightKg)`: the last rate the carrier gave for this ZIP code and weight, or else the flat rate, both marked estimated. `quote` will use it when the carrier has no answer in time.',
            file: 'src/main/java/com/pracstack/shipping/quote/QuoteService.java',
            region: 'fallback-quote',
            acceptance: SHARED_TASK_TEXT.fallbackAcceptance,
            concepts: ['Graceful degradation', 'Stale data, clearly marked'],
            hints: [
              'A slightly old carrier rate is a better guess than a flat rate, and either is better than an error page. Both must say they are estimates.',
              '`lastKnown.find(zip, weightKg)` returns an `Optional<BigDecimal>`; `ShippingQuote.lastKnown(zip, weightKg, amount)` and `ShippingQuote.flatRate(zip, weightKg)` build the two estimates.',
              '`return lastKnown.find(...).map(amount -> ShippingQuote.lastKnown(...)).orElseGet(() -> ShippingQuote.flatRate(...));`',
            ],
            references: ['graceful-degradation', 'project-carrier'],
            verifiedBy: [
              'task-fallback-estimates',
              'last-known-rate-estimate',
              'hidden:carrier-errors',
            ],
          },
          {
            id: 'quote-budget',
            title: SHARED_TASK_TEXT.budgetTitle,
            description:
              'Rewrite `quote` so the whole quote, both attempts included, fits in `QUOTE_BUDGET` (800 ms): compute a deadline once, give each attempt only the time that remains, stop when too little is left, and answer with `fallback(...)` instead of throwing when no attempt succeeded.',
            file: 'src/main/java/com/pracstack/shipping/quote/QuoteService.java',
            region: 'quote-within-budget',
            acceptance: SHARED_TASK_TEXT.budgetAcceptance,
            concepts: ['Deadline across retries', 'Monotonic clock', 'Fallback on failure'],
            hints: [
              'A timeout per attempt multiplies by the number of attempts. The budget belongs to the whole quote, so measure the time left before every attempt.',
              '`long deadline = System.nanoTime() + QUOTE_BUDGET.toNanos();` before the loop; `Duration.ofNanos(deadline - System.nanoTime())` is what remains; pass it to `carrier.fetchQuote(...)`.',
              'In the loop: compute `remaining`; `if (remaining.toMillis() < 50) break;`; try `fetchQuote(zip, weightKg, remaining)` (remember and return the carrier quote); after the loop `return fallback(zip, weightKg);`.',
            ],
            references: ['time-budget-deadline', 'jdk-http-client-timeouts', 'project-diagnostics'],
            verifiedBy: [
              'hanging-carrier-flat-rate',
              'last-known-rate-estimate',
              'slow-carrier-rate-used',
              'carrier-quote-healthy',
              'hidden:budget',
              'hidden:recovery',
              'hidden:slow-carrier',
              'hidden:connect-timeout',
            ],
            requires: ['response-timeout', 'fallback-estimate'],
          },
        ],
        references: [
          RESILIENCE_TOPICS.jdkHttpClientTimeouts,
          RESILIENCE_TOPICS.timeBudget,
          RESILIENCE_TOPICS.fallbacks,
          {
            id: 'project-carrier',
            title: 'CarrierClient, ShippingQuote, LastKnownQuotes, FlatRate (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`CarrierClient.fetchQuote(zip, weightKg, timeout)` sends `GET /rates` to the fake carrier (`FakeCarrier.rateUri`), checks for status 200, parses the amount and turns every `IOException` (timeouts included) and error status into a `CarrierException`. `ShippingQuote.fromCarrier`, `lastKnown` and `flatRate` build the JSON shape. `LastKnownQuotes.remember/find` keeps the last carrier rate per ZIP code and weight in memory. `FlatRate.forWeight(kg)` is 9.99 + 2.00 per kg.',
            signatures: [
              'CarrierQuote fetchQuote(String zip, int weightKg, Duration timeout)',
              'Optional<BigDecimal> find(String zip, int weightKg)',
              'static ShippingQuote lastKnown(String zip, int weightKg, BigDecimal amount)',
              'static ShippingQuote flatRate(String zip, int weightKg)',
            ],
          },
          {
            id: 'project-diagnostics',
            title: 'Fake carrier and diagnostics (provided)',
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
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16 · http.client',
      database: 'none',
      editable: ['quotes/carrier_client.py', 'quotes/services.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'quotes/__init__.py',
        'quotes/apps.py',
        'quotes/urls.py',
        'quotes/diagnostics.py',
      ],
      entryFile: 'quotes/services.py',
      taskTests: TASK_TESTS,
      guide: {
        modes: ['guided', 'interview'],
        tasks: [
          {
            id: 'connect-timeout',
            title: 'Give the connection a connect timeout',
            description:
              '`fetch_quote` opens the connection with `http.client.HTTPConnection(host, port)` and no timeout, so a connect to an address that never accepts it waits until the operating system gives up (minutes). Give the connect a timeout of at most 0.5 s.',
            file: 'quotes/carrier_client.py',
            region: 'carrier-connect-timeout',
            acceptance: [
              '`POST /api/_diagnostics/connect-check` returns `"outcome": "carrier-error"` and `"failedFast": true`.',
            ],
            concepts: ['Connect timeout', 'Socket timeouts'],
            hints: [
              'Opening a TCP connection is a separate phase from waiting for the answer. A connection on a working network opens in milliseconds; when it does not, waiting longer rarely helps.',
              '`HTTPConnection(host, port, timeout=seconds)` uses that timeout for `connect()` and keeps it on the socket afterwards. A timeout raises `TimeoutError`, an `OSError`, which the provided code turns into a `CarrierError`.',
              'Pass `timeout=0.3` to `HTTPConnection(...)`; the next task sets a different timeout for the response.',
            ],
            references: ['python-socket-timeouts', 'project-diagnostics'],
            verifiedBy: ['connect-timeout-check', 'hidden:connect-timeout'],
          },
          {
            id: 'response-timeout',
            title: 'Bound each carrier request',
            description:
              '`fetch_quote(zip_code, weight_kg, timeout)` receives how long this attempt may take (seconds), but ignores it. After the connect, make sending the request and reading the answer wait at most `timeout`, so a carrier that accepts the connection and never answers raises an error.',
            file: 'quotes/carrier_client.py',
            region: 'carrier-read-timeout',
            acceptance: [
              'Against a hanging carrier, `fetch_quote` raises `CarrierError` after about `timeout`.',
              'A healthy or slow carrier (450 ms) still returns its rate.',
            ],
            concepts: ['Read timeout', 'socket.settimeout'],
            hints: [
              'The socket keeps the timeout it was connected with. A short connect timeout is too short for the answer of a busy carrier, and no timeout at all waits forever.',
              'After `conn.connect()`, the socket is `conn.sock`; `socket.settimeout(seconds)` changes the limit for every later send and read.',
              'Call `conn.sock.settimeout(timeout)` before `conn.request(...)`.',
            ],
            references: ['python-socket-timeouts', 'project-carrier'],
            verifiedBy: ['task-carrier-response-timeout', 'hidden:budget', 'hidden:recovery'],
          },
          {
            id: 'fallback-estimate',
            title: SHARED_TASK_TEXT.fallbackTitle,
            description:
              'Implement `fallback(zip_code, weight_kg)`: the last rate the carrier gave for this ZIP code and weight, or else the flat rate, both marked estimated. `quote` will use it when the carrier has no answer in time.',
            file: 'quotes/services.py',
            region: 'fallback-quote',
            acceptance: SHARED_TASK_TEXT.fallbackAcceptance,
            concepts: ['Graceful degradation', 'Stale data, clearly marked'],
            hints: [
              'A slightly old carrier rate is a better guess than a flat rate, and either is better than an error page. Both must say they are estimates.',
              '`last_known.find(zip_code, weight_kg)` returns the amount or `None`; `ShippingQuote.last_known(zip_code, weight_kg, amount)` and `ShippingQuote.flat_rate(zip_code, weight_kg)` build the two estimates.',
              '`amount = last_known.find(...)`; if it is not `None` return the last-known quote, otherwise the flat-rate quote.',
            ],
            references: ['graceful-degradation', 'project-carrier'],
            verifiedBy: [
              'task-fallback-estimates',
              'last-known-rate-estimate',
              'hidden:carrier-errors',
            ],
          },
          {
            id: 'quote-budget',
            title: SHARED_TASK_TEXT.budgetTitle,
            description:
              'Rewrite `quote` so the whole quote, both attempts included, fits in `QUOTE_BUDGET` (0.8 s): compute a deadline once, give each attempt only the time that remains, stop when too little is left, and return `fallback(...)` instead of raising when no attempt succeeded.',
            file: 'quotes/services.py',
            region: 'quote-within-budget',
            acceptance: SHARED_TASK_TEXT.budgetAcceptance,
            concepts: ['Deadline across retries', 'Monotonic clock', 'Fallback on failure'],
            hints: [
              'A timeout per attempt multiplies by the number of attempts. The budget belongs to the whole quote, so measure the time left before every attempt.',
              '`import time`; `deadline = time.monotonic() + QUOTE_BUDGET` before the loop; `deadline - time.monotonic()` is what remains; pass it to `carrier_client.fetch_quote(...)`.',
              'In the loop: `remaining = deadline - time.monotonic()`; `if remaining < 0.05: break`; try `fetch_quote(zip_code, weight_kg, remaining)` (remember and return the carrier quote); after the loop `return fallback(zip_code, weight_kg)`.',
            ],
            references: ['time-budget-deadline', 'python-socket-timeouts', 'project-diagnostics'],
            verifiedBy: [
              'hanging-carrier-flat-rate',
              'last-known-rate-estimate',
              'slow-carrier-rate-used',
              'carrier-quote-healthy',
              'hidden:budget',
              'hidden:recovery',
              'hidden:slow-carrier',
              'hidden:connect-timeout',
            ],
            requires: ['response-timeout', 'fallback-estimate'],
          },
        ],
        references: [
          RESILIENCE_TOPICS.pythonSocketTimeouts,
          RESILIENCE_TOPICS.timeBudget,
          RESILIENCE_TOPICS.fallbacks,
          {
            id: 'project-carrier',
            title: 'fetch_quote, ShippingQuote, last_known, flat_rate (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`carrier_client.fetch_quote(zip_code, weight_kg, timeout)` sends `GET /rates` to the fake carrier (`fake_carrier.rate_address`), checks for status 200, parses the amount and turns every `OSError` (timeouts included), `http.client.HTTPException` and error status into a `CarrierError`. `ShippingQuote.from_carrier`, `last_known` and `flat_rate` build the JSON shape. `last_known.remember/find` keeps the last carrier rate per ZIP code and weight in memory. `flat_rate(kg)` is 9.99 + 2.00 per kg.',
            signatures: [
              'fetch_quote(zip_code, weight_kg, timeout) -> CarrierQuote',
              'last_known.find(zip_code, weight_kg) -> Decimal | None',
              'ShippingQuote.last_known(zip_code, weight_kg, amount)',
              'ShippingQuote.flat_rate(zip_code, weight_kg)',
            ],
          },
          {
            id: 'project-diagnostics',
            title: 'Fake carrier and diagnostics (provided)',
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
