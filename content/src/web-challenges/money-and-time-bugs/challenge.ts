import type {
  WebChallengeSource,
  WebImplementationGuide,
  WebReferenceTopic,
  WebTask,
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
import { DJANGO_TOPICS } from '../references/django';
import { SPRING_TOPICS } from '../references/spring-boot';

/**
 * Money and time bugs in a billing service:
 *
 * 1. Invoice amounts are computed with binary floating point, the tax is not
 *    rounded per line and the total is rounded once at the end: INV-1001 is a
 *    cent short (52.80 instead of 52.81).
 * 2. Amounts are written to JSON through a double ("50.3", "1.000135E7").
 * 3. The nightly jobs are scheduled by wall-clock time: the 01:30 billing job
 *    ran twice on 2026-11-01 (fall back) and the 02:30 usage rollup did not run
 *    on 2026-03-08 (spring forward).
 *
 * The scheduler is tested through a read-only diagnostics endpoint that runs
 * the learner's isDue on a fake clock (5-minute ticks) and lists the runs.
 */
const dir = challengeDir(import.meta.url);

const quote = (lines: readonly [number, string, string][]) => ({
  lines: lines.map(([quantity, unitPrice, taxRate], i) => ({
    description: `Item ${i + 1}`,
    quantity,
    unitPrice,
    taxRate,
  })),
});
const simulate = (job: string, from: string, to: string) =>
  `/api/_diagnostics/simulate-scheduler?job=${job}&from=${from}&to=${to}`;
const runs = (instants: readonly string[]) => [
  json.equals('count', instants.length),
  ...instants.map((instant, i) => json.equals(`runs.${i}.instant`, instant)),
];

/** Task test: lineTax / line_tax through a test-only probe, before the invoice code is fixed. */
const TASK_TESTS: readonly WebTest[] = [
  test(
    'task-line-tax',
    'task',
    'The tax of one line is exact and rounded half-up to cents: 20.10 × 5% = 1.01, 0.50 × 5% = 0.03, 2.90 × 5% = 0.15',
    [
      http.post(
        '/__probe/line-tax',
        { net: '20.10', taxRate: '0.0500' },
        { status: 200, json: [json.equals('tax', '1.01')] },
      ),
      http.post(
        '/__probe/line-tax',
        { net: '0.50', taxRate: '0.0500' },
        { status: 200, json: [json.equals('tax', '0.03')] },
      ),
      http.post(
        '/__probe/line-tax',
        { net: '2.90', taxRate: '0.0500' },
        { status: 200, json: [json.equals('tax', '0.15')] },
      ),
    ],
  ),
];

export const source: WebChallengeSource = {
  challenge: {
    id: 'money-and-time-bugs',
    version: 1,
    title: 'Fix Money and Time Bugs in Billing',
    summary:
      'Finance finds invoices a cent off, and the nightly billing job ran twice when daylight saving time ended. Fix the money arithmetic, the JSON format of amounts and a time-zone-aware scheduler.',
    difficulty: 'hard',
    category: 'business-logic',
    estimatedMinutes: 60,
    access: 'free',
    competencies: ['business-logic', 'date-time-handling', 'debugging', 'backend-development'],
    prerequisiteSkills: [],
    objectives: [
      'Explain why binary floating point cannot represent most cent amounts, and compute money with exact decimals.',
      'Apply a stated rounding rule exactly: per line, half-up, to cents.',
      'Write money in JSON as decimal strings so no client parses it into a float.',
      'Schedule local-time jobs across daylight saving time: once per local date, the first occurrence in an overlap, a defined time in a gap.',
    ],
    learning: {
      primary: [
        'Replacing double / float arithmetic with BigDecimal / Decimal.',
        'Rounding each line tax half-up to cents, and summing rounded amounts.',
        'Formatting amounts as strings with exactly two decimals.',
        'Deciding when a nightly job is due from instants, a time zone and the local date of the last run.',
      ],
      supporting: [
        'Rounding modes: half-up versus half-even (banker’s rounding, the Python Decimal default).',
        'java.time (ZonedDateTime, ZoneId) and Python zoneinfo: overlaps, gaps and fold.',
        'Why comparing local wall-clock times breaks twice a year.',
      ],
      provided: [
        'Project setup, the invoice entities/models, seed invoices and the invoice and quote endpoints.',
        'The jobs, their times and the 5-minute scheduler tick.',
        'The scheduler simulation at GET /api/_diagnostics/simulate-scheduler (read-only).',
      ],
      extensions: [
        'Currencies other than USD, tax-inclusive prices and per-customer time zones are not part of this assignment.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Two incidents landed on the billing team in the same week. Finance (ticket FIN-418): "Invoice INV-1001 shows a total of 52.80, but our accounting system computes 52.81 from the same lines. Some amounts in the export look like 50.3 or 1.000135E7, and our import rejects them." Operations (ticket OPS-977): "The nightly billing job ran twice on November 1, the day daylight saving time ended, so customers got two invoices. In March, the usage rollup did not run at all on the day the clocks moved forward."',
      },
      {
        kind: 'paragraph',
        text: 'Your job is to make the service match the contract below. You edit only the highlighted regions (the calculator, the money format and the schedule); everything else is provided. Reproduce each report first: `GET /api/invoices/1` for FIN-418 and the scheduler simulation for OPS-977.',
      },
      { kind: 'heading', text: 'Amounts' },
      {
        kind: 'list',
        items: [
          'Every amount is exact: use `BigDecimal` (Java) or `Decimal` (Python) from start to end, never `double` / `float` (0.10 × 3 must be 0.30, not 0.30000000000000004).',
          'For each line: `net` = `unitPrice` × `quantity` (exact); `tax` = `net` × `taxRate`, rounded to cents half-up (0.005 goes up: 1.005 becomes 1.01, 0.025 becomes 0.03); line `total` = `net` + `tax`.',
          'The tax is rounded per line, not on the invoice: `subtotal` = sum of the nets, `taxTotal` = sum of the rounded line taxes, `total` = `subtotal` + `taxTotal`. These sums are not rounded again (they are already whole cents).',
          'Example (INV-1001): 20.10 × 5% = 1.005 → 1.01; 3 × 0.10 tax-exempt = 0.30, tax 0.00; 2 × 14.95 = 29.90 × 5% = 1.495 → 1.50. Subtotal 50.30, tax 2.51, total 52.81.',
        ],
      },
      { kind: 'heading', text: 'Money in JSON' },
      {
        kind: 'list',
        items: [
          'Every amount (`unitPrice`, `net`, `tax`, `total`, `subtotal`, `taxTotal`) is a JSON string with exactly two decimals and no exponent: `"0.30"`, `"52.81"`, `"10000000.00"`. Strings keep clients (JavaScript, spreadsheets) from turning amounts into floating-point numbers.',
          '`GET /api/invoices/{id}` returns `{ "id", "number", "customer", "currency", "lines": [{ "description", "quantity", "unitPrice", "taxRate", "net", "tax", "total" }], "subtotal", "taxTotal", "total" }` (404 if unknown). `taxRate` is a string with four decimals, e.g. `"0.0500"` (provided).',
          '`POST /api/invoices/quote` with `{ "lines": [{ "description", "quantity", "unitPrice": "19.99", "taxRate": "0.0825" }] }` prices lines without storing anything and returns the same shape without `id`, `number`, `customer` and `currency`. Invalid input returns 400 (provided).',
        ],
      },
      { kind: 'heading', text: 'Nightly jobs' },
      {
        kind: 'list',
        items: [
          'Two jobs run every night at a New York wall-clock time (zone `America/New_York`): `nightly-billing` at 01:30 and `usage-rollup` at 02:30. A scheduler wakes up every 5 minutes and calls your `isDue(jobTime, now, lastRun)` / `is_due(job_time, now, last_run)`: `now` is the current instant, `lastRun` the instant of the previous run (or null / None).',
          'A job runs at most once per New York calendar date. It is due at the first tick at or after its scheduled instant on that date, if it has not run on that date yet (so a scheduler started later in the day still runs it that day).',
          'Fall back (first Sunday of November): 01:00–02:00 happens twice. A job whose time occurs twice runs once, at the first occurrence (01:30 EDT = 05:30 UTC on 2026-11-01), not again at 01:30 EST.',
          'Spring forward (second Sunday of March): 02:00–03:00 does not exist. A job whose time does not exist runs later by the length of the gap: 02:30 becomes 03:30 EDT (07:30 UTC on 2026-03-08), exactly 2 h 30 min after local midnight. This is what `ZonedDateTime.of(...)` and `datetime(..., tzinfo=ZoneInfo(...))` (fold=0) give by default.',
          'Diagnostics (read-only): `GET /api/_diagnostics/simulate-scheduler?job=nightly-billing&from=2026-10-31T04:00:00Z&to=2026-11-03T04:00:00Z` runs your code on a fake clock, one tick every 5 minutes from `from` (a UTC instant on a 5-minute boundary) up to `to` (exclusive, at most 14 days later), and returns `{ "job", "time", "zone", "count", "runs": [{ "instant", "local" }] }`, e.g. `{ "instant": "2026-11-01T05:30:00Z", "local": "2026-11-01T01:30:00-04:00" }`. Call it from the HTTP client.',
        ],
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance. Visible tests show their requests and expectations; hidden tests check other invoices, quotes, rounding cases and scheduler periods, and report only their category. Amounts are compared as strings, exactly. The Tasks tab has a task test that calls the line tax directly.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/invoices/1',
        summary: 'An invoice with its computed amounts (invoices 1, 2 and 3 are seeded).',
        responses: ['200 OK with the invoice', '404 Not Found'],
      },
      {
        method: 'POST',
        path: '/api/invoices/quote',
        summary: 'Price lines without storing them.',
        exampleBody: JSON.stringify(quote([[1, '20.10', '0.0500']]), null, 2),
        responses: ['200 OK with lines and totals', '400 Bad Request with { "errors": { ... } }'],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/simulate-scheduler?job=nightly-billing&from=2026-10-31T04:00:00Z&to=2026-11-03T04:00:00Z',
        summary:
          'Runs the scheduler on a fake clock (read-only). Jobs: nightly-billing (01:30), usage-rollup (02:30).',
        responses: ['200 OK with { "count", "runs": [{ "instant", "local" }] }', '400 Bad Request'],
      },
    ],
    hints: [
      'Reproduce first: GET /api/invoices/1 and compare every amount with the example in the contract; then simulate both jobs over 2026-10-31 to 2026-11-03 and 2026-03-07 to 2026-03-10.',
      'A double cannot hold 0.10 or 20.10 exactly. Build decimals from the stored decimals (never from a double) and stay in decimals.',
      'Round where the contract says, once: each line tax. Half-up is not the default rounding of Python’s Decimal.quantize.',
      'Do not compare wall-clock times. Turn the job time on today’s local date into an instant with the zone, compare instants, and remember runs by local date.',
    ],
    visibleTests: [
      test(
        'invoice-totals-to-the-cent',
        'rounding',
        'INV-1001 adds up to 52.81: each line tax is rounded half-up, then summed',
        [
          http.get('/api/invoices/1', {
            status: 200,
            json: [
              json.equals('number', 'INV-1001'),
              json.equals('lines.0.net', '20.10'),
              json.equals('lines.0.tax', '1.01'),
              json.equals('lines.0.total', '21.11'),
              json.equals('lines.1.net', '0.30'),
              json.equals('lines.1.tax', '0.00'),
              json.equals('lines.2.tax', '1.50'),
              json.equals('subtotal', '50.30'),
              json.equals('taxTotal', '2.51'),
              json.equals('total', '52.81'),
            ],
          }),
        ],
      ),
      test(
        'amounts-are-strings',
        'money-format',
        'Amounts are JSON strings with two decimals and no exponent ("10000000.00", "7.50")',
        [
          http.get('/api/invoices/2', {
            status: 200,
            json: [
              json.equals('lines.0.unitPrice', '5000000.00'),
              json.equals('lines.0.net', '10000000.00'),
              json.equals('lines.1.tax', '100.00'),
              json.equals('subtotal', '10001250.00'),
              json.equals('total', '10001350.00'),
            ],
          }),
          http.post('/api/invoices/quote', quote([[1, '7.5', '0']]), {
            status: 200,
            json: [
              json.equals('lines.0.unitPrice', '7.50'),
              json.equals('lines.0.net', '7.50'),
              json.equals('lines.0.tax', '0.00'),
              json.equals('total', '7.50'),
            ],
          }),
        ],
      ),
      test(
        'quote-rounds-each-line',
        'rounding',
        'A quote rounds each line tax half-up: 1.005 → 1.01 and 0.005 → 0.01, so the tax is 1.02',
        [
          http.post(
            '/api/invoices/quote',
            quote([
              [1, '20.10', '0.0500'],
              [1, '0.10', '0.0500'],
            ]),
            {
              status: 200,
              json: [
                json.equals('lines.0.tax', '1.01'),
                json.equals('lines.1.tax', '0.01'),
                json.equals('subtotal', '20.20'),
                json.equals('taxTotal', '1.02'),
                json.equals('total', '21.22'),
              ],
            },
          ),
        ],
      ),
      test(
        'fall-back-runs-once',
        'scheduling',
        'Over the fall-back weekend nightly-billing (01:30) runs once per date, at the first 01:30 on November 1',
        [
          http.get(simulate('nightly-billing', '2026-10-31T04:00:00Z', '2026-11-03T04:00:00Z'), {
            status: 200,
            json: [
              ...runs(['2026-10-31T05:30:00Z', '2026-11-01T05:30:00Z', '2026-11-02T06:30:00Z']),
              json.equals('runs.1.local', '2026-11-01T01:30:00-04:00'),
              json.equals('runs.2.local', '2026-11-02T01:30:00-05:00'),
            ],
          }),
        ],
      ),
      test(
        'spring-forward-runs',
        'scheduling',
        'Over the spring-forward weekend usage-rollup (02:30) runs every date, at 03:30 EDT on March 8',
        [
          http.get(simulate('usage-rollup', '2026-03-07T05:00:00Z', '2026-03-10T04:00:00Z'), {
            status: 200,
            json: [
              ...runs(['2026-03-07T07:30:00Z', '2026-03-08T07:30:00Z', '2026-03-09T06:30:00Z']),
              json.equals('runs.1.local', '2026-03-08T03:30:00-04:00'),
            ],
          }),
        ],
      ),
    ],
  },
  hiddenTests: [
    test('per-line-rounding', 'rounding', 'rounds every line tax, then sums', [
      http.post(
        '/api/invoices/quote',
        quote([
          [1, '0.30', '0.0500'],
          [1, '0.50', '0.0500'],
          [1, '0.70', '0.0500'],
        ]),
        {
          status: 200,
          json: [
            json.equals('lines.0.tax', '0.02'),
            json.equals('lines.1.tax', '0.03'),
            json.equals('lines.2.tax', '0.04'),
            json.equals('subtotal', '1.50'),
            json.equals('taxTotal', '0.09'),
            json.equals('total', '1.59'),
          ],
        },
      ),
    ]),
    test('half-up', 'rounding', 'rounds a half cent up, never to even', [
      http.post('/api/invoices/quote', quote([[1, '1.30', '0.0500']]), {
        status: 200,
        json: [json.equals('lines.0.tax', '0.07'), json.equals('total', '1.37')],
      }),
      http.post('/api/invoices/quote', quote([[2, '0.25', '0.05']]), {
        status: 200,
        json: [json.equals('lines.0.net', '0.50'), json.equals('lines.0.tax', '0.03')],
      }),
    ]),
    test('exact-invoice', 'arithmetic', 'computes INV-1003 exactly', [
      http.get('/api/invoices/3', {
        status: 200,
        json: [
          json.equals('lines.0.net', '9.90'),
          json.equals('lines.0.tax', '0.50'),
          json.equals('lines.1.tax', '0.15'),
          json.equals('lines.2.net', '2.90'),
          json.equals('lines.2.tax', '0.15'),
          json.equals('lines.3.net', '1.40'),
          json.equals('lines.3.tax', '0.12'),
          json.equals('lines.3.total', '1.52'),
          json.equals('subtotal', '17.10'),
          json.equals('taxTotal', '0.92'),
          json.equals('total', '18.02'),
        ],
      }),
    ]),
    test('exact-quote', 'arithmetic', 'never goes through binary floating point', [
      http.post(
        '/api/invoices/quote',
        quote([
          [3, '0.10', '0'],
          [3, '3.30', '0.0500'],
          [1, '2.90', '0.0500'],
        ]),
        {
          status: 200,
          json: [
            json.equals('lines.0.net', '0.30'),
            json.equals('lines.1.net', '9.90'),
            json.equals('lines.1.tax', '0.50'),
            json.equals('lines.2.tax', '0.15'),
            json.equals('subtotal', '13.10'),
            json.equals('taxTotal', '0.65'),
            json.equals('total', '13.75'),
          ],
        },
      ),
    ]),
    test(
      'money-format',
      'money-format',
      'writes large, small and whole amounts with two decimals',
      [
        http.post(
          '/api/invoices/quote',
          quote([
            [1, '10000000', '0'],
            [100, '0.01', '0'],
          ]),
          {
            status: 200,
            json: [
              json.equals('lines.0.unitPrice', '10000000.00'),
              json.equals('lines.0.net', '10000000.00'),
              json.equals('lines.0.taxRate', '0.0000'),
              json.equals('lines.1.unitPrice', '0.01'),
              json.equals('lines.1.net', '1.00'),
              json.equals('taxTotal', '0.00'),
              json.equals('total', '10000001.00'),
            ],
          },
        ),
      ],
    ),
    test(
      'gap-day',
      'scheduling',
      'runs a job whose time does not exist later by the gap (03:30 EDT)',
      [
        http.get(simulate('usage-rollup', '2026-03-08T05:00:00Z', '2026-03-09T05:00:00Z'), {
          status: 200,
          json: [
            ...runs(['2026-03-08T07:30:00Z']),
            json.equals('runs.0.local', '2026-03-08T03:30:00-04:00'),
          ],
        }),
      ],
    ),
    test('spring-forward-billing', 'scheduling', 'keeps 01:30 on the days around spring forward', [
      http.get(simulate('nightly-billing', '2026-03-07T05:00:00Z', '2026-03-10T04:00:00Z'), {
        status: 200,
        json: runs(['2026-03-07T06:30:00Z', '2026-03-08T06:30:00Z', '2026-03-09T05:30:00Z']),
      }),
    ]),
    test('fall-back-rollup', 'scheduling', 'keeps 02:30 on the days around fall back', [
      http.get(simulate('usage-rollup', '2026-10-31T04:00:00Z', '2026-11-03T04:00:00Z'), {
        status: 200,
        json: [
          ...runs(['2026-10-31T06:30:00Z', '2026-11-01T07:30:00Z', '2026-11-02T07:30:00Z']),
          json.equals('runs.1.local', '2026-11-01T02:30:00-05:00'),
        ],
      }),
    ]),
    test(
      'fall-back-day-only',
      'scheduling',
      'runs once on the fall-back date itself, at the first 01:30',
      [
        http.get(simulate('nightly-billing', '2026-11-01T04:00:00Z', '2026-11-02T05:00:00Z'), {
          status: 200,
          json: [
            ...runs(['2026-11-01T05:30:00Z']),
            json.equals('runs.0.local', '2026-11-01T01:30:00-04:00'),
          ],
        }),
      ],
    ),
    test(
      'catch-up',
      'scheduling',
      'runs at once when started later in the day, then at the usual time',
      [
        http.get(simulate('nightly-billing', '2026-06-10T18:00:00Z', '2026-06-12T04:00:00Z'), {
          status: 200,
          json: runs(['2026-06-10T18:00:00Z', '2026-06-11T05:30:00Z']),
        }),
      ],
    ),
    test('ordinary-days', 'scheduling', 'runs at the same local time on ordinary days', [
      http.get(simulate('nightly-billing', '2026-07-05T04:00:00Z', '2026-07-12T04:00:00Z'), {
        status: 200,
        json: [
          json.equals('count', 7),
          json.equals('runs.0.instant', '2026-07-05T05:30:00Z'),
          json.equals('runs.6.instant', '2026-07-11T05:30:00Z'),
        ],
      }),
      http.get(simulate('usage-rollup', '2026-01-11T05:00:00Z', '2026-01-14T05:00:00Z'), {
        status: 200,
        json: runs(['2026-01-11T07:30:00Z', '2026-01-12T07:30:00Z', '2026-01-13T07:30:00Z']),
      }),
      http.get(simulate('nightly-billing', '2026-07-01T04:00:00Z', '2026-07-01T05:30:00Z'), {
        status: 200,
        json: [json.equals('count', 0)],
      }),
    ]),
    test('unknown-invoice', 'reading', 'answers 404 for an unknown invoice', [
      http.get('/api/invoices/999999', { status: 404 }),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 (Spring MVC, Spring Data JPA, Hibernate 7)',
      database: 'h2',
      editable: [
        'src/main/java/com/pracstack/billing/invoicing/InvoiceCalculator.java',
        'src/main/java/com/pracstack/billing/invoicing/Money.java',
        'src/main/java/com/pracstack/billing/schedule/BillingSchedule.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/billing/BillingApplication.java',
        'src/main/java/com/pracstack/billing/data/SeedData.java',
        'src/main/java/com/pracstack/billing/diagnostics/SchedulerSimulationController.java',
      ],
      entryFile: 'src/main/java/com/pracstack/billing/invoicing/InvoiceCalculator.java',
      spring: { mainClass: 'com.pracstack.billing.BillingApplication', librarySet: 'jpa' },
      taskTests: TASK_TESTS,
      guide: guide('spring-boot'),
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'sqlite',
      editable: ['billing/calculator.py', 'billing/money.py', 'billing/schedule.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'config/sql_log.py',
        'billing/__init__.py',
        'billing/apps.py',
        'billing/urls.py',
        'billing/diagnostics.py',
        'billing/migrations/__init__.py',
        'billing/migrations/0001_initial.py',
        'fixtures/seed.json',
      ],
      entryFile: 'billing/calculator.py',
      taskTests: TASK_TESTS,
      guide: guide('django'),
    }),
  ],
};

type Fw = 'spring-boot' | 'django';

function guide(fw: Fw): WebImplementationGuide {
  const java = fw === 'spring-boot';
  const calculator = java
    ? 'src/main/java/com/pracstack/billing/invoicing/InvoiceCalculator.java'
    : 'billing/calculator.py';
  const money = java
    ? 'src/main/java/com/pracstack/billing/invoicing/Money.java'
    : 'billing/money.py';
  const schedule = java
    ? 'src/main/java/com/pracstack/billing/schedule/BillingSchedule.java'
    : 'billing/schedule.py';
  const floatingPoint: WebReferenceTopic = {
    id: 'floating-point-money',
    title: 'Why money is never a double or float',
    source: 'language',
    section: 'Money',
    summary:
      'Binary floating point stores the nearest binary fraction: 0.1 is really 0.1000000000000000055…, the double computed for 2.9 × 0.05 is 0.14499999999999999000… (it may still print as 0.145), so rounding it half-up gives 0.14, not 0.15. Decimal types store the digits you wrote. Build them from strings or from other decimals, never from a double or float.',
    docUrl: 'https://docs.python.org/3/tutorial/floatingpoint.html',
  };
  const roundingModes: WebReferenceTopic = {
    id: 'rounding-modes',
    title: 'Half-up versus half-even',
    source: 'language',
    section: 'Money',
    summary:
      'Half-up rounds an exact half away from zero (0.025 → 0.03, 0.065 → 0.07). Half-even ("banker’s rounding") rounds it to the even neighbor (0.025 → 0.02, 0.065 → 0.06). Java’s setScale needs the mode spelled out; Python’s Decimal.quantize uses half-even unless you pass rounding=ROUND_HALF_UP.',
  };
  const dst: WebReferenceTopic = {
    id: 'dst-overlaps-gaps',
    title: 'Daylight saving time: overlaps and gaps',
    source: 'language',
    section: 'Time',
    summary:
      'In New York, the first Sunday of November repeats 01:00–01:59 (EDT −04:00, then EST −05:00): one local time, two instants (an overlap). The second Sunday of March skips 02:00–02:59: those local times have no instant (a gap). Code that compares wall-clock times runs twice in the overlap and never in the gap. Compare instants, and identify "today" by the local date.',
    docUrl: 'https://www.iana.org/time-zones',
  };
  const simulator: WebReferenceTopic = {
    id: 'project-scheduler-simulation',
    title: 'Jobs and the scheduler simulation (provided)',
    source: 'project',
    section: 'Project code',
    summary: java
      ? '`ScheduledJobs.ZONE` (America/New_York), `ScheduledJobs.TICK` (5 minutes), `ScheduledJobs.TIMES` (nightly-billing 01:30, usage-rollup 02:30). `GET /api/_diagnostics/simulate-scheduler?job=…&from=…&to=…` calls `isDue(jobTime, tick, lastRun)` every 5 minutes on a fake clock and lists the runs (instant and New York local time).'
      : '`jobs.ZONE` (ZoneInfo("America/New_York")), `jobs.TICK` (5 minutes), `jobs.TIMES` (nightly-billing 01:30, usage-rollup 02:30). `GET /api/_diagnostics/simulate-scheduler?job=…&from=…&to=…` calls `is_due(job_time, tick, last_run)` every 5 minutes on a fake clock (aware UTC datetimes) and lists the runs.',
  };
  const calculatorTopic: WebReferenceTopic = {
    id: 'project-calculator',
    title: 'Calculator types (provided)',
    source: 'project',
    section: 'Project code',
    summary: java
      ? 'Records: `LineInput(int quantity, BigDecimal unitPrice, BigDecimal taxRate)`, `LineAmounts(BigDecimal net, BigDecimal tax, BigDecimal total)`, `InvoiceAmounts(List<LineAmounts> lines, BigDecimal subtotal, BigDecimal taxTotal, BigDecimal total)`. Unit prices come from DECIMAL(12,2) columns or quote strings; rates from DECIMAL(6,4).'
      : 'Dataclasses in amounts.py: `LineInput(quantity, unit_price, tax_rate)`, `LineAmounts(net, tax, total)`, `InvoiceAmounts(lines, subtotal, tax_total, total)`. Prices and rates are already `Decimal` (from DecimalField columns or quote strings). `CENT = Decimal("0.01")`.',
  };
  const frameworkTopics: WebReferenceTopic[] = java
    ? [
        SPRING_TOPICS.bigDecimal,
        {
          id: 'java-zoned-date-time',
          title: 'ZonedDateTime, ZoneId and Instant',
          source: 'language',
          section: 'Time',
          summary:
            '`instant.atZone(zone)` gives the local date and time at an instant. `ZonedDateTime.of(date, time, zone)` resolves a local time: in an overlap it takes the earlier offset, in a gap it moves the time later by the gap’s length. `toInstant()`, `isBefore`, `equals` compare instants. `LocalDateTime` has no zone: comparing two of them compares wall clocks.',
          signatures: [
            'ZonedDateTime Instant.atZone(ZoneId zone)',
            'static ZonedDateTime ZonedDateTime.of(LocalDate date, LocalTime time, ZoneId zone)',
            'LocalDate ZonedDateTime.toLocalDate()',
            'Instant ZonedDateTime.toInstant()',
            'boolean Instant.isBefore(Instant other)',
          ],
          example:
            'ZoneId paris = ZoneId.of("Europe/Paris");\nInstant opening = ZonedDateTime.of(LocalDate.of(2026, 3, 29), LocalTime.of(9, 0), paris).toInstant();',
          docUrl:
            'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/time/ZonedDateTime.html',
        },
      ]
    : [
        DJANGO_TOPICS.decimal,
        {
          id: 'python-zoneinfo',
          title: 'zoneinfo and aware datetimes',
          source: 'language',
          section: 'Time',
          summary:
            '`dt.astimezone(ZoneInfo("Europe/Paris"))` gives the local date and time at an instant. `datetime.combine(date, time, tzinfo=zone)` resolves a local time with fold=0: in an overlap the first occurrence, in a gap the offset before the transition (the time lands later by the gap). Comparing datetimes with different tzinfo compares instants; with the same tzinfo (or naive ones) it compares wall clocks.',
          signatures: [
            'datetime.astimezone(tz)',
            'datetime.combine(date, time, tzinfo=zone)',
            'datetime.date()',
          ],
          example:
            'paris = ZoneInfo("Europe/Paris")\nopening = datetime.combine(date(2026, 3, 29), time(9, 0), tzinfo=paris)',
          docUrl: 'https://docs.python.org/3/library/zoneinfo.html',
        },
      ];
  const tasks: WebTask[] = [
    {
      id: 'round-line-tax',
      title: 'Compute the line tax exactly',
      description: java
        ? '`lineTax(net, taxRate)` goes through `double`. Compute it with `BigDecimal` only and round it to cents, half-up.'
        : '`line_tax(net, tax_rate)` goes through `float`. Compute it with `Decimal` only and round it to cents, half-up.',
      file: calculator,
      region: 'line-tax',
      acceptance: [
        '20.10 × 0.05 = 1.01; 0.50 × 0.05 = 0.03; 2.90 × 0.05 = 0.15 (the double result 0.14499… would round to 0.14).',
      ],
      concepts: ['Exact decimals', 'Half-up rounding'],
      hints: [
        'The inputs are already exact decimals; converting them to binary floating point is what loses the cent. Multiply as decimals and round once, half-up.',
        java
          ? '`net.multiply(taxRate)` is exact; `setScale(2, RoundingMode.HALF_UP)` rounds to cents.'
          : '`net * tax_rate` is exact; `.quantize(CENT, rounding=ROUND_HALF_UP)` rounds to cents (plain `quantize(CENT)` rounds half-even).',
        java
          ? '`return net.multiply(taxRate).setScale(2, RoundingMode.HALF_UP);`'
          : '`return (net * tax_rate).quantize(CENT, rounding=ROUND_HALF_UP)`',
      ],
      references: java
        ? ['java-big-decimal', 'rounding-modes', 'floating-point-money']
        : ['python-decimal', 'rounding-modes', 'floating-point-money'],
      verifiedBy: ['task-line-tax', 'hidden:rounding'],
    },
    {
      id: 'exact-invoice-amounts',
      title: 'Compute the invoice amounts exactly',
      description: java
        ? '`calculate(lines)` sums doubles and rounds the total once. Compute every amount with `BigDecimal`, use `lineTax` for each line, and sum the rounded line taxes.'
        : '`calculate(lines)` sums floats and rounds the total once. Compute every amount with `Decimal`, use `line_tax` for each line, and sum the rounded line taxes.',
      file: calculator,
      region: 'invoice-amounts',
      acceptance: [
        'INV-1001: subtotal 50.30, tax 2.51, total 52.81.',
        'Line nets are exact (3 × 0.10 = 0.30); totals are sums of the line amounts, not rounded again.',
      ],
      concepts: ['Exact decimals', 'Where to round'],
      hints: [
        'Round per line, then add up: rounding once at the end (or rounding the summed exact taxes) gives a different cent whenever several lines have half cents.',
        java
          ? '`unitPrice().multiply(BigDecimal.valueOf(quantity()))` for the net, `lineTax(net, taxRate())`, `add` to accumulate (start from `BigDecimal.ZERO`).'
          : '`line.unit_price * line.quantity` for the net, `line_tax(net, line.tax_rate)`, `+=` to accumulate (start from `Decimal("0.00")`).',
        java
          ? 'For each line: net, tax, `new LineAmounts(net, tax, net.add(tax))`, add net to subtotal and tax to taxTotal; return `new InvoiceAmounts(amounts, subtotal, taxTotal, subtotal.add(taxTotal))`.'
          : 'For each line: net, tax, `LineAmounts(net, tax, net + tax)`, add net to subtotal and tax to tax_total; return `InvoiceAmounts(amounts, subtotal, tax_total, subtotal + tax_total)`.',
      ],
      references: java
        ? ['java-big-decimal', 'project-calculator', 'floating-point-money']
        : ['python-decimal', 'project-calculator', 'floating-point-money'],
      verifiedBy: ['invoice-totals-to-the-cent', 'quote-rounds-each-line', 'hidden:arithmetic'],
      requires: ['round-line-tax', 'format-money'],
    },
    {
      id: 'format-money',
      title: 'Write amounts as strings with two decimals',
      description: java
        ? '`Money.format(amount)` writes amounts through a double ("50.3", "1.0E7"). Return the decimal itself with exactly two decimals and no exponent.'
        : '`format_money(amount)` writes amounts through a float ("50.3", "10000000.0"). Return the decimal itself with exactly two decimals.',
      file: money,
      region: 'format',
      acceptance: ['7.5 → "7.50"; 10000000 → "10000000.00"; 0 → "0.00".'],
      concepts: ['Money in JSON', 'Decimal scale'],
      hints: [
        'The amount is already exact; only its written form is wrong. Fix the number of decimals without going through a binary floating-point number.',
        java
          ? '`setScale(2, ...)` sets two decimals; `toPlainString()` never uses an exponent (`toString()` can, e.g. "1E+7").'
          : '`amount.quantize(CENT)` sets two decimals; `str()` of a Decimal writes its digits.',
        java
          ? '`return amount.setScale(2, RoundingMode.UNNECESSARY).toPlainString();` (UNNECESSARY throws if an amount was not whole cents, which exposes a missing rounding instead of hiding it).'
          : '`return str(amount.quantize(CENT))`',
      ],
      references: java
        ? ['java-big-decimal', 'floating-point-money']
        : ['python-decimal', 'floating-point-money'],
      verifiedBy: ['amounts-are-strings', 'hidden:money-format'],
    },
    {
      id: 'once-per-local-date',
      title: 'Run once per local date when clocks fall back',
      description: java
        ? '`isDue` compares wall-clock times, so the 01:30 job runs twice on 2026-11-01. Decide from instants: today’s scheduled instant in New York, and whether the job already ran on today’s local date.'
        : '`is_due` compares wall-clock times, so the 01:30 job runs twice on 2026-11-01. Decide from instants: today’s scheduled instant in New York, and whether the job already ran on today’s local date.',
      file: schedule,
      region: 'is-due',
      acceptance: [
        'nightly-billing runs at 05:30 UTC on 2026-11-01 (the first 01:30) and not again at 06:30 UTC.',
        'A scheduler started later in the day runs the job at once, still once for that date.',
      ],
      concepts: ['Instants versus local times', 'Overlaps', 'Idempotent scheduling'],
      hints: [
        'Two different instants show 01:30 on November 1. "Already ran today" must be decided by the local date of the last run, not by the wall clock or by elapsed hours.',
        java
          ? '`now.atZone(ZONE).toLocalDate()` is today in New York; `ZonedDateTime.of(today, jobTime, ZONE).toInstant()` is today’s scheduled instant (earlier offset in an overlap); `lastRun.atZone(ZONE).toLocalDate()`.'
          : '`now.astimezone(ZONE).date()` is today in New York; `datetime.combine(today, job_time, tzinfo=ZONE)` is today’s scheduled time (fold=0: the first occurrence); `last_run.astimezone(ZONE).date()`.',
        java
          ? '`return !now.isBefore(scheduled) && !(lastRun != null && lastRun’s local date equals today);`'
          : '`return now >= scheduled and not (last_run is not None and last_run’s local date == today)` (compare `now`, which is UTC, with `scheduled`, which is New York: different tzinfo, so Python compares instants).',
      ],
      references: java
        ? ['java-zoned-date-time', 'dst-overlaps-gaps', 'project-scheduler-simulation']
        : ['python-zoneinfo', 'dst-overlaps-gaps', 'project-scheduler-simulation'],
      verifiedBy: ['fall-back-runs-once', 'hidden:scheduling'],
    },
    {
      id: 'missing-local-time',
      title: 'Run a job whose time does not exist',
      description:
        'On 2026-03-08 the clocks jump from 02:00 to 03:00 EST/EDT, so 02:30 never shows on the wall clock and usage-rollup is skipped. It must run at 03:30 EDT (07:30 UTC), later by the length of the gap.',
      file: schedule,
      region: 'is-due',
      acceptance: [
        'usage-rollup runs at 07:30 UTC on 2026-03-08 (03:30 EDT), and at 06:30 UTC (02:30 EDT) on 2026-03-09.',
      ],
      concepts: ['Gaps', 'Resolving local times'],
      hints: [
        'A local time that does not exist still has to be turned into an instant by a rule. The contract’s rule is the one the time libraries apply by default; comparing local times instead gives 03:00.',
        java
          ? '`ZonedDateTime.of(date, LocalTime.of(2, 30), ZONE)` on 2026-03-08 is 03:30-04:00. Comparing `LocalDateTime`s would make the job due at 03:00, the first wall-clock time after 02:30.'
          : '`datetime.combine(date, time(2, 30), tzinfo=ZONE)` on 2026-03-08 is 07:30 UTC. Comparing it with a New York datetime (same tzinfo) compares wall clocks and is true at 03:00; compare with the UTC `now`.',
        'If the previous task compares instants (`now` against the scheduled instant), the gap works too; check with the simulation from 2026-03-07T05:00:00Z to 2026-03-10T04:00:00Z.',
      ],
      references: java
        ? ['java-zoned-date-time', 'dst-overlaps-gaps', 'project-scheduler-simulation']
        : ['python-zoneinfo', 'dst-overlaps-gaps', 'project-scheduler-simulation'],
      verifiedBy: ['spring-forward-runs', 'hidden:scheduling'],
    },
  ];
  return {
    modes: ['guided', 'interview'],
    tasks,
    references: [floatingPoint, roundingModes, dst, calculatorTopic, simulator, ...frameworkTopics],
  };
}

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
