import type {
  WebChallengeSource,
  WebImplementationGuide,
  WebReferenceTopic,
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
import { CACHING_TOPICS } from '../references/caching';
import { HTTP_TOPICS } from '../references/http';

/**
 * Enterprise incident: a regional sales report is cached for 60 minutes; at
 * the top of every hour the entry expires and every request that arrives
 * recomputes it at once (a cache stampede). The learner adds single flight per
 * region: one caller recomputes, the others wait and reuse its result; other
 * regions are not held up; a failed computation is not remembered.
 *
 * The provided calculator takes about 300 ms and records every computation
 * (region, start, end). POST /api/_diagnostics/load moves the cache clock 60
 * minutes and calls the service from N threads released together, then
 * reports computations per region, overlaps between regions, and whether every
 * caller got the current figures. Callers get at most 4 s (request timeout 5 s).
 *
 * Regions: emea (V1, H1), apac (V2), amer and anz (V3), nordics and latam
 * (H2), anz (H3, after a clock move), mea (H4), amer, apac, emea (H5),
 * latam and nordics read again in H5 and H6. Each load moves the clock, so
 * tests never depend on what an earlier test cached.
 */
const dir = challengeDir(import.meta.url);

const TOTALS = {
  amer: 3233.34,
  apac: 3212.46,
  emea: 3215.94,
  latam: 3219.42,
  nordics: 3222.9,
  anz: 3226.38,
  mea: 3229.86,
} as const;

const report = (region: keyof typeof TOTALS) =>
  http.get(`/api/reports/${region}`, {
    status: 200,
    json: [
      json.equals('region', region),
      json.equals('orders', 12),
      json.equals('totalSales', TOTALS[region]),
      json.type('generatedAt', 'string'),
    ],
  });

const computations = (count: number) =>
  http.get('/api/_diagnostics/computations/last-request', {
    status: 200,
    json: [json.equals('computations', count), json.equals('servedFromCache', count === 0)],
  });

const DIAGNOSTICS_SUMMARY =
  '`GET /api/_diagnostics/computations/last-request` reports how many report computations ran during the previous request: `{ "method", "path", "computations", "servedFromCache" }`. `POST /api/_diagnostics/load?requests=12&regions=emea,apac` reproduces the top of the hour: it moves the cache clock 60 minutes (every cached report expires) and then calls the report service from `requests` threads (1 to 24) released at the same moment, the regions taken in turn. It waits up to 4 s and returns `{ "requests", "regions", "succeeded", "failed", "errors", "computations", "computationsPerRegion", "maxConcurrentComputations", "maxConcurrentPerRegion", "regionsComputedConcurrently", "singleFlight", "allCorrect" }`: `singleFlight` is true when every region was computed exactly once, `regionsComputedConcurrently` when computations of different regions overlapped in time, and `allCorrect` when every caller got its region\'s current figures. `POST /api/_diagnostics/clock/advance?minutes=61` moves the cache clock; `POST /api/_diagnostics/fail-next-computation?region=anz` makes the next computation of that region fail like a database timeout. Every computation is printed to the Output tab.';

const HTTP_REFERENCES: readonly WebReferenceTopic[] = [
  HTTP_TOPICS.ok,
  HTTP_TOPICS.notFound,
  {
    id: 'http-503',
    title: '503 Service Unavailable',
    source: 'language',
    section: 'HTTP',
    summary:
      'The server cannot handle the request right now, for example because a dependency (the database) timed out. The condition is temporary: a client may retry later, and the server must not keep answering 503 once the dependency is back.',
    docUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/503',
  },
];

type Framework = 'spring-boot' | 'django';

function guide(framework: Framework): WebImplementationGuide {
  const spring = framework === 'spring-boot';
  const file = spring
    ? 'src/main/java/com/pracstack/reports/reports/ReportService.java'
    : 'sales/services.py';
  return {
    modes: ['guided', 'interview'],
    tasks: [
      {
        id: 'lock-per-region',
        title: 'Keep one lock per region',
        description: spring
          ? 'Add a field that hands every caller the same lock object for the same region, and a different one for each region, created once and safe to use from many threads.'
          : 'Add a module-level structure that hands every caller the same lock for the same region, and a different one for each region, created once and safe to use from many threads.',
        file,
        region: 'report-flight-state',
        acceptance: [
          'Two callers asking for the same region get the same lock; callers for different regions get different locks.',
          'A burst on two regions computes both at the same time (`regionsComputedConcurrently: true`).',
        ],
        concepts: ['Per-key locking', 'Thread-safe maps'],
        hints: [
          'One lock for the whole service would make every region wait for the slowest one. One lock per call would exclude nobody. You need one per region.',
          spring
            ? '`ConcurrentHashMap.computeIfAbsent(key, k -> new ReentrantLock())` creates the lock once and returns that same object to every thread that asks for the key.'
            : '`dict.setdefault(key, threading.Lock())` is atomic: the first caller stores its lock, everyone after gets the stored one.',
          spring
            ? '`private final ConcurrentHashMap<String, ReentrantLock> locks = new ConcurrentHashMap<>();` (imports `java.util.concurrent.ConcurrentHashMap` and `java.util.concurrent.locks.ReentrantLock`).'
            : '`_locks = {}` at module level (and `import threading` in the imports region).',
        ],
        references: [spring ? 'java-per-key-locking' : 'python-per-key-locking', 'cache-stampede'],
        verifiedBy: ['regions-do-not-wait-for-each-other', 'hidden:isolation'],
      },
      {
        id: 'single-flight-recompute',
        title: 'Recompute once per region, then reuse the result',
        description: spring
          ? 'Change `getReport` so that on a miss only one caller per region computes the report; the callers that arrive meanwhile wait and then return the report it cached, without computing again. A hit must stay as fast as before (no locking).'
          : 'Change `get_report` so that on a miss only one caller per region computes the report; the callers that arrive meanwhile wait and then return the report it cached, without computing again. A hit must stay as fast as before (no locking).',
        file,
        region: 'report-single-flight',
        acceptance: [
          'The load test reports `computations: 1` and `singleFlight: true` for a burst on one region, and every caller gets the current report (`allCorrect: true`).',
          'A cached report is still served without computing (`computations: 0`).',
        ],
        concepts: ['Single flight', 'Double-checked cache read', 'Cache stampede'],
        hints: [
          'Run the load test on the starter: how many computations does one expired report cause? Every caller that misses before the first one has cached the result computes it again.',
          "Take the region's lock only on a miss. After acquiring it, read the cache again: the caller before you may have cached a fresh report while you waited, and then you must return it instead of computing.",
          spring
            ? '`ReentrantLock lock = locks.computeIfAbsent(region, r -> new ReentrantLock()); lock.lock(); try { re-check the cache; compute; put; return } finally { lock.unlock(); }`'
            : '`lock = _locks.setdefault(region, threading.Lock())`, then `with lock:` re-check `report_cache.get(region)`, otherwise compute, `report_cache.put(...)` and return.',
        ],
        references: [
          'cache-stampede',
          spring ? 'java-per-key-locking' : 'python-per-key-locking',
          'project-report-cache',
          'project-diagnostics',
        ],
        verifiedBy: ['burst-recomputes-once', 'report-cached-for-an-hour', 'hidden:stampede'],
        requires: ['lock-per-region'],
      },
      {
        id: 'failure-not-remembered',
        title: 'Do not let one failure stick',
        description:
          'When the computation fails (the database times out), the callers waiting on it may fail with 503 too, but the failure must not stay attached to the region: the next request computes again. Check what your code leaves behind when the calculator throws.',
        file,
        region: 'report-single-flight',
        acceptance: [
          'After a failed computation, the next request for the region returns 200 with a fresh report.',
          'A burst after a failure computes once and every caller succeeds.',
        ],
        concepts: ['Exception safety', 'Releasing locks in finally'],
        hints: [
          'Use `POST /api/_diagnostics/fail-next-computation?region=anz`, then request the anz report twice. The first may be 503; the second must be 200.',
          spring
            ? 'A lock must be released in `finally`. If you used a `CompletableFuture` per region instead, complete it exceptionally and remove it from the map whether the computation succeeded or not; a failed future left in the map answers every later caller with the same failure.'
            : 'A `with lock:` block releases the lock even when the block raises. If you used a `Future` per region instead, set the exception and remove it from the dict whether the computation succeeded or not; a failed future left there answers every later caller with the same failure.',
          spring
            ? 'With the lock version, `lock.unlock()` in `finally` is all it takes: the exception propagates (503), the lock is free, and nothing was cached, so the next caller computes.'
            : 'With the lock version, `with lock:` is all it takes: the exception propagates (503), the lock is released, and nothing was cached, so the next caller computes.',
        ],
        references: [
          spring ? 'java-per-key-locking' : 'python-per-key-locking',
          'project-diagnostics',
          'http-503',
        ],
        verifiedBy: ['burst-recomputes-once', 'hidden:failures'],
        requires: ['single-flight-recompute'],
      },
    ],
    references: [
      CACHING_TOPICS.stampede,
      CACHING_TOPICS.cacheAside,
      spring ? CACHING_TOPICS.javaPerKeyLocking : CACHING_TOPICS.pythonPerKeyLocking,
      {
        id: 'project-report-cache',
        title: spring
          ? 'ReportCache and ReportCalculator (provided)'
          : 'report_cache and calculator (provided)',
        source: 'project',
        section: 'Project code',
        summary: spring
          ? '`cache.get(region)` returns the cached `SalesReport` or `null` when there is none or it has expired (60 minutes on the cache clock); `cache.put(region, report)` caches it. `calculator.compute(region)` reads the database and takes about 300 ms; it may throw `ReportUnavailableException` (answered with 503, also when wrapped in another exception). Both are thread-safe.'
          : '`report_cache.get(region)` returns the cached `SalesReport` or `None` when there is none or it has expired (60 minutes on the cache clock); `report_cache.put(region, report)` caches it. `calculator.compute(region)` reads the database and takes about 0.3 s; it may raise `ReportUnavailable` (answered with 503, also when chained to another exception). Both are thread-safe.',
        signatures: spring
          ? [
              'SalesReport get(String region)',
              'void put(String region, SalesReport report)',
              'SalesReport compute(String region)',
            ]
          : [
              'report_cache.get(region) -> SalesReport | None',
              'report_cache.put(region, report)',
              'calculator.compute(region) -> SalesReport',
            ],
      },
      {
        id: 'project-diagnostics',
        title: 'Diagnostics and the load test (provided)',
        source: 'project',
        section: 'Project code',
        summary: DIAGNOSTICS_SUMMARY,
        example:
          '# HTTP client:\nPOST /api/_diagnostics/load?requests=12&regions=apac\n# starter → { "computations": 12, "singleFlight": false, ... }\n# fixed   → { "computations": 1, "singleFlight": true, "allCorrect": true, ... }',
      },
      ...HTTP_REFERENCES,
    ],
  };
}

export const source: WebChallengeSource = {
  challenge: {
    id: 'cache-stampede',
    version: 1,
    title: 'Stop the Top-of-the-Hour Cache Stampede',
    summary:
      'Every hour on the hour the cached sales report expires and every dashboard recomputes it at once, overloading the database. Let one request per region recompute while the others wait for its result, without making regions wait for each other.',
    difficulty: 'hard',
    category: 'performance',
    estimatedMinutes: 45,
    access: 'free',
    competencies: [
      'caching',
      'concurrency',
      'spring-boot',
      'django',
      'production-support',
      'high-availability',
    ],
    prerequisiteSkills: [],
    objectives: [
      'Explain why an expiring cache entry causes a burst of identical recomputations (a cache stampede).',
      'Implement single flight with a lock per key and a second cache check after acquiring it.',
      'Keep unrelated keys independent: a burst on one region must not hold up another.',
      'Make the single flight exception-safe so a failed computation is retried by the next request.',
    ],
    learning: {
      primary: [
        'Single flight per key: one caller recomputes, the others wait and reuse its result.',
        'The double-checked cache read after acquiring the lock.',
        'Per-key locks instead of one global lock; releasing them on failure.',
      ],
      supporting: [
        'Reproducing a concurrency incident with an in-process load test and reading its verdicts.',
        '`ConcurrentHashMap.computeIfAbsent`, `ReentrantLock` and `CompletableFuture` (Spring Boot); `threading.Lock`, `dict.setdefault` and `concurrent.futures.Future` (Django).',
        'Why `synchronized` on a string built per call, or on a new object, excludes nobody.',
      ],
      provided: [
        'The project setup, the database (H2 or SQLite) with 84 sales in 7 regions.',
        'The report cache (60-minute TTL on a fake clock) and the expensive report calculation (about 300 ms).',
        'The report endpoint, the diagnostics endpoints and the in-process load test.',
      ],
      extensions: [
        'Stale-while-revalidate, refresh-ahead, TTL jitter and distributed locks (several application instances) are not part of this assignment.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Incident INC-5188, reported by the database team: "Every hour, at :00, CPU on the reporting database hits 100% for about a minute and the sales dashboards time out. The query log shows the same regional sales report query running two hundred times in the same second." The report is cached for 60 minutes. When the entry expires, every dashboard request that arrives before it is cached again misses and recomputes the same report: a cache stampede. Your job is to make sure an expired report is computed once per region, however many requests arrive at that moment.',
      },
      { kind: 'heading', text: 'The contract' },
      {
        kind: 'list',
        items: [
          '`GET /api/reports/{region}` returns `{ "region", "orders", "totalSales", "generatedAt" }` (regions `amer`, `apac`, `emea`, `latam`, `nordics`, `anz`, `mea`; anything else is 404). `generatedAt` is the cache clock time of the computation.',
          'A cached report is served without computing it. Reports are cached for 60 minutes (provided, read-only).',
          'When the report of a region has expired (or was never computed), it is computed once, however many requests for that region arrive meanwhile: the others wait for that computation and return its result. Every caller gets the current figures.',
          'Regions are independent: a computation of one region never waits for another region.',
          'If the computation fails, the callers waiting on it may get 503 with `{ "message" }`, but nothing is remembered: the next request for that region computes again.',
        ],
      },
      { kind: 'heading', text: 'Reproducing the incident' },
      {
        kind: 'list',
        items: [
          'Send `POST /api/_diagnostics/load?requests=12&regions=apac` from the HTTP client. It moves the cache clock to the next hour, so every cached report expires, then calls the report service from 12 threads released at the same moment, and reports how many computations ran (`computations`, `computationsPerRegion`), whether each region was computed exactly once (`singleFlight`), whether different regions were computed at the same time (`regionsComputedConcurrently`) and whether every caller got the current figures (`allCorrect`).',
          'Send `GET /api/reports/emea` twice, each followed by `GET /api/_diagnostics/computations/last-request`, to see a miss and a hit. `POST /api/_diagnostics/fail-next-computation?region=anz` makes the next computation of a region fail like a database timeout.',
          'The Output tab prints every computation, how many were running at that moment, and every load test result.',
        ],
      },
      { kind: 'heading', text: 'What is provided' },
      {
        kind: 'paragraph',
        text: 'You only change code inside the highlighted editable regions of the report service: its shared state and the method that returns a report. The cache, the calculation, the endpoint and the diagnostics are provided and read-only. Removing the cache is not a fix: the tests check that a cached report is served without computing. The Tasks tab lists the steps with hints; the Reference tab explains the APIs.',
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox with a fresh database, and tests send it real HTTP requests, in order, against one running instance. Visible tests show their requests and expectations; hidden tests check heavier bursts, bursts on several regions, failed computations, correct figures and caching, and report only their category.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/reports/emea',
        summary: 'The sales report of a region (cached for 60 minutes).',
        responses: [
          '200 OK with { "region", "orders", "totalSales", "generatedAt" }',
          '404 Not Found for an unknown region',
          '503 Service Unavailable with { "message" } when the computation failed',
        ],
      },
      {
        method: 'POST',
        path: '/api/_diagnostics/load?requests=12&regions=emea,apac',
        summary: 'The top of the hour: expires every report, then 1 to 24 simultaneous calls.',
        responses: ['200 OK with { "computations", "singleFlight", "allCorrect", ... }'],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/computations/last-request',
        summary: 'Report computations during the previous request.',
        responses: ['200 OK with { "computations", "servedFromCache", ... }'],
      },
      {
        method: 'POST',
        path: '/api/_diagnostics/clock/advance?minutes=61',
        summary: 'Moves the cache clock forward.',
        responses: ['200 OK with { "clock" }'],
      },
      {
        method: 'POST',
        path: '/api/_diagnostics/fail-next-computation?region=anz',
        summary: 'The next computation of the region fails like a database timeout.',
        responses: ['200 OK', '400 Bad Request for an unknown region'],
      },
    ],
    hints: [
      'Run the load test first: one expired report, 12 callers, how many computations?',
      'Only the first caller for a region should compute; the others wait for it and then find the fresh report in the cache.',
      'Lock per region, not globally, and check the cache again after you get the lock.',
      'Make sure a failure releases whatever the waiting callers are blocked on.',
    ],
    visibleTests: [
      test(
        'report-cached-for-an-hour',
        'caching',
        'A report is computed on the first request and served from the cache on the second',
        [report('emea'), computations(1), report('emea'), computations(0)],
      ),
      test(
        'burst-recomputes-once',
        'stampede',
        'Twelve simultaneous requests for an expired report compute it once, and every caller gets it',
        [
          http.post('/api/_diagnostics/load?requests=12&regions=apac', undefined, {
            status: 200,
            json: [
              json.equals('succeeded', 12),
              json.equals('computations', 1),
              json.equals('singleFlight', true),
              json.equals('allCorrect', true),
            ],
          }),
        ],
      ),
      test(
        'regions-do-not-wait-for-each-other',
        'isolation',
        'A burst on two regions computes each region once, both at the same time',
        [
          http.post('/api/_diagnostics/load?requests=12&regions=amer,anz', undefined, {
            status: 200,
            json: [
              json.equals('computationsPerRegion.amer', 1),
              json.equals('computationsPerRegion.anz', 1),
              json.equals('singleFlight', true),
              json.equals('regionsComputedConcurrently', true),
              json.equals('allCorrect', true),
            ],
          }),
        ],
      ),
    ],
  },
  hiddenTests: [
    test(
      'heavier-burst-single-flight',
      'stampede',
      'computes once for twenty simultaneous callers',
      [
        http.post('/api/_diagnostics/load?requests=20&regions=emea', undefined, {
          status: 200,
          json: [
            json.equals('succeeded', 20),
            json.equals('computations', 1),
            json.equals('maxConcurrentPerRegion', 1),
            json.equals('singleFlight', true),
            json.equals('allCorrect', true),
          ],
        }),
      ],
    ),
    test(
      'two-region-burst-in-parallel',
      'isolation',
      'computes two regions once each and at the same time',
      [
        http.post('/api/_diagnostics/load?requests=16&regions=nordics,latam', undefined, {
          status: 200,
          json: [
            json.equals('succeeded', 16),
            json.equals('computationsPerRegion.nordics', 1),
            json.equals('computationsPerRegion.latam', 1),
            json.equals('maxConcurrentComputations', 2),
            json.equals('regionsComputedConcurrently', true),
            json.equals('allCorrect', true),
          ],
        }),
      ],
    ),
    test(
      'failed-computation-retried',
      'failures',
      'answers 503 for a failed computation and computes again on the next request',
      [
        http.post('/api/_diagnostics/clock/advance?minutes=61', undefined, { status: 200 }),
        http.post('/api/_diagnostics/fail-next-computation?region=anz', undefined, {
          status: 200,
        }),
        http.get('/api/reports/anz', { status: 503, json: [json.type('message', 'string')] }),
        report('anz'),
        computations(1),
        report('anz'),
        computations(0),
      ],
    ),
    test(
      'burst-after-failure-recovers',
      'failures',
      'serves a burst correctly after a burst whose computation failed',
      [
        http.post('/api/_diagnostics/fail-next-computation?region=mea', undefined, {
          status: 200,
        }),
        http.post('/api/_diagnostics/load?requests=8&regions=mea', undefined, { status: 200 }),
        http.post('/api/_diagnostics/load?requests=8&regions=mea', undefined, {
          status: 200,
          json: [
            json.equals('failed', 0),
            json.equals('computations', 1),
            json.equals('singleFlight', true),
            json.equals('allCorrect', true),
          ],
        }),
      ],
    ),
    test(
      'every-caller-gets-its-region',
      'correctness',
      'gives every caller the figures of its own region, and 404 for an unknown region',
      [
        http.post('/api/_diagnostics/load?requests=12&regions=amer,apac,emea', undefined, {
          status: 200,
          json: [
            json.equals('succeeded', 12),
            json.equals('singleFlight', true),
            json.equals('regionsComputedConcurrently', true),
            json.equals('allCorrect', true),
          ],
        }),
        report('latam'),
        report('apac'),
        http.get('/api/reports/atlantis', { status: 404 }),
      ],
    ),
    test(
      'cache-still-serves-reports',
      'caching',
      'serves a cached report without computing it, and computes it again after 60 minutes',
      [
        report('nordics'),
        report('nordics'),
        computations(0),
        http.post('/api/_diagnostics/clock/advance?minutes=61', undefined, { status: 200 }),
        report('nordics'),
        computations(1),
        report('nordics'),
        computations(0),
      ],
    ),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 · Spring Data JPA (Hibernate 7)',
      database: 'h2',
      editable: ['src/main/java/com/pracstack/reports/reports/ReportService.java'],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/reports/ReportsApplication.java',
        'src/main/java/com/pracstack/reports/reports/ReportCache.java',
        'src/main/java/com/pracstack/reports/reports/ReportCalculator.java',
        'src/main/java/com/pracstack/reports/reports/FakeClock.java',
        'src/main/java/com/pracstack/reports/diagnostics/ComputationsFilter.java',
        'src/main/java/com/pracstack/reports/diagnostics/DiagnosticsController.java',
      ],
      entryFile: 'src/main/java/com/pracstack/reports/reports/ReportService.java',
      spring: { mainClass: 'com.pracstack.reports.ReportsApplication', librarySet: 'jpa' },
      guide: guide('spring-boot'),
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'sqlite',
      editable: ['sales/services.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'sales/__init__.py',
        'sales/apps.py',
        'sales/calculator.py',
        'sales/clock.py',
        'sales/report_cache.py',
        'sales/diagnostics.py',
        'sales/urls.py',
        'sales/migrations/__init__.py',
        'sales/migrations/0001_initial.py',
        'fixtures/seed.json',
      ],
      entryFile: 'sales/services.py',
      guide: guide('django'),
    }),
  ],
};

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
