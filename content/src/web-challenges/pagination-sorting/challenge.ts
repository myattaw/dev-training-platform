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
import { ASPNET_TOPICS } from '../references/aspnetcore';
import { DJANGO_TOPICS } from '../references/django';
import { HTTP_TOPICS } from '../references/http';
import { SPRING_TOPICS } from '../references/spring-boot';

/**
 * Pagination and Sorting: page through a read-only order history with
 * validated page, pageSize, sort and direction parameters. One HTTP contract,
 * three framework implementations.
 */
const dir = challengeDir(import.meta.url);

const HTTP_REFERENCES: readonly WebReferenceTopic[] = [HTTP_TOPICS.ok, HTTP_TOPICS.badRequest];

/** `items.length` and the ids, in order, of the items on a page. */
const items = (...expected: number[]) => [
  json.equals('items.length', expected.length),
  ...expected.map((id, i) => json.equals(`items.${i}.id`, id)),
];

/** The paging numbers of a response. */
const paging = (page: number, pageSize: number, totalPages: number) => [
  json.equals('page', page),
  json.equals('pageSize', pageSize),
  json.equals('totalCount', 25),
  json.equals('totalPages', totalPages),
];

/**
 * Task tests of the controller/service implementations (Spring Boot, ASP.NET
 * Core): they call OrderService.getPage through a test-only probe endpoint
 * (<framework>/probes) with raw query values, so the service tasks can be
 * checked before the controller passes its parameters on. The history is
 * read-only, so they cannot disturb the other tests.
 */
const SERVICE_TASK_TESTS: readonly WebTest[] = [
  test(
    'task-validate-parameters',
    'task',
    'getPage(…) reports each invalid parameter, and only those',
    [
      http.get('/__probe/page?pageSize=51', {
        status: 400,
        json: [json.exists('errors.pageSize'), json.absent('errors.page')],
      }),
      http.get('/__probe/page?page=-3&sort=name&direction=sideways', {
        status: 400,
        json: [
          json.exists('errors.page'),
          json.exists('errors.sort'),
          json.exists('errors.direction'),
          json.absent('errors.pageSize'),
        ],
      }),
    ],
  ),
  test(
    'task-take-page',
    'task',
    'getPage(…) skips and takes the right orders and computes the totals',
    [
      http.get('/__probe/page?page=2&pageSize=4', {
        status: 200,
        json: [...paging(2, 4, 7), ...items(5, 6, 7, 8)],
      }),
    ],
  ),
  test(
    'task-sort-stable',
    'task',
    'getPage(…) sorts by total, largest first, ties by the smaller id',
    [
      http.get('/__probe/page?sort=total&direction=desc&pageSize=5', {
        status: 200,
        json: [...paging(1, 5, 5), ...items(8, 25, 18, 5, 22)],
      }),
    ],
  ),
];

export const source: WebChallengeSource = {
  challenge: {
    id: 'pagination-sorting',
    version: 2,
    title: 'Pagination and Sorting',
    summary:
      'Page through an order history: validated page and pageSize, a whitelist of sort fields, stable ordering and correct totals.',
    difficulty: 'medium',
    category: 'rest-apis',
    estimatedMinutes: 45,
    access: 'free',
    competencies: ['rest-apis', 'pagination', 'sorting'],
    prerequisiteSkills: [],
    objectives: [
      'Return one page of a list together with page, pageSize, totalCount and totalPages.',
      'Compute the items of a page without off-by-one errors, including the last and beyond-the-last page.',
      'Sort only on a whitelist of fields, in both directions, with a tie-breaker that keeps the order stable.',
      'Validate paging and sorting parameters and report every invalid one with 400.',
    ],
    learning: {
      primary: [
        'Reading optional query parameters and answering 400 with every invalid one.',
        'Applying defaults and ranges to page and pageSize, and a whitelist to sort and direction.',
        'Sorting on the chosen field in either direction with id as a stable tie-breaker.',
        'Skipping and taking the right orders for a page, and computing totalCount and totalPages.',
      ],
      supporting: [
        'Collecting errors per parameter in a map or dictionary.',
        'Comparators / ordering in the framework or language.',
        'Integer division that rounds up.',
      ],
      provided: [
        'Project setup, dependencies and startup; the read-only order history (25 orders).',
        'The order model, the page model and the result type of the service.',
        'QueryValues / query_values: trimming, treating blank as missing, and recognizing whole numbers (the assignment is not about parsing or regular expressions).',
        'JSON serialization of orders (totals as numbers, dates as yyyy-mm-dd).',
      ],
      extensions: [
        'Filtering, cursor-based paging and multi-column sorting are not part of this assignment.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'The customer service team browses the order history in a table with page buttons and sortable columns. The endpoint currently ignores its query parameters and always returns the first ten orders. Your job is to return one page at a time, sorted the way the table asks, with the numbers the table needs to draw its page buttons. The order history is read-only.',
      },
      {
        kind: 'paragraph',
        text: 'An order is `{ "id", "customer", "total", "orderDate", "status" }`, where `total` is a JSON number (for example `45.5`) and `orderDate` is a date string such as `2026-03-02`.',
      },
      { kind: 'heading', text: 'Requirements' },
      {
        kind: 'list',
        items: [
          '`GET /api/orders` returns 200 with `{ "items": [...], "page", "pageSize", "totalCount", "totalPages" }`. `totalCount` is the number of orders, and `totalPages` is `totalCount` divided by `pageSize`, rounded up.',
          'All four query parameters are optional. Leading and trailing spaces are ignored, and a missing or blank parameter takes its default: `page=1`, `pageSize=10`, `sort=id`, `direction=asc`.',
          '`page` is a whole number of at least 1. `pageSize` is a whole number from 1 to 50. Anything else (`0`, `-1`, `abc`, `1.5`, `51`) returns 400.',
          'Page 1 holds the first `pageSize` orders, page 2 the next ones, and so on. A page after the last one returns 200 with an empty `items` array and the correct `page`, `pageSize`, `totalCount` and `totalPages`.',
          '`sort` is exactly one of `id`, `customer`, `total`, `orderDate` (case matters). Any other value returns 400. `direction` is exactly `asc` or `desc`; any other value returns 400.',
          'The order must be stable: when two orders have the same value in the sort field, the one with the smaller `id` comes first, in both directions.',
          'Errors use the format `{ "errors": { "<parameter>": ["message", ...] } }` and list every invalid parameter (`page`, `pageSize`, `sort`, `direction`) at once, and only those. Each maps to a list with at least one message; the wording is up to you.',
          'Sorting compares values as their types: `total` as a number, `orderDate` as a date, `customer` as text (the names are plain ASCII, so ordinal and culture order agree).',
        ],
      },
      { kind: 'heading', text: 'What is provided' },
      {
        kind: 'paragraph',
        text: 'You only write code inside the highlighted editable regions; the rest of the project is provided and read-only. A small helper reads raw query values for you: it trims them, treats a blank value as missing, and tells you whether a text is a whole number (so `abc`, `1.5` and `1e3` are not). Deciding defaults, ranges and messages is your part. The Tasks tab lists the steps with hints; the Reference tab explains the APIs you need.',
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance. Visible tests show their requests and expectations; hidden tests check edge cases and report only their category. JSON is compared by value: property order does not matter, and `120.00` equals `120`.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/orders',
        summary: 'The first page: 10 orders sorted by id.',
        responses: ['200 OK with { items, page, pageSize, totalCount, totalPages }'],
      },
      {
        method: 'GET',
        path: '/api/orders?page=2&pageSize=5&sort=total&direction=desc',
        summary: 'Any page, sorted by a whitelisted field in either direction.',
        responses: [
          '200 OK with { items, page, pageSize, totalCount, totalPages }',
          '400 Bad Request with { "errors": { ... } }',
        ],
      },
    ],
    hints: [
      'Validate all four parameters first and collect every message in a dictionary or map keyed by parameter name.',
      'Page `p` skips `(p - 1) * pageSize` orders and then takes `pageSize` of them.',
      'Round up with whole numbers: `(totalCount + pageSize - 1) / pageSize`.',
      'Map each allowed sort name to a field or comparator explicitly; never pass the raw parameter to the data layer.',
      'Reverse only the primary sort key for `desc`, then add `id` ascending as the second key.',
    ],
    visibleTests: [
      test(
        'default-page',
        'pagination',
        'Without parameters, the first page holds 10 orders sorted by id, with the paging numbers',
        [
          http.get('/api/orders', {
            status: 200,
            json: [
              ...paging(1, 10, 3),
              json.type('items', 'array'),
              json.equals('items.length', 10),
              json.equals('items.0.id', 1),
              json.equals('items.9.id', 10),
              json.contains('items', {
                id: 1,
                customer: 'Olivia Brown',
                total: 120,
                orderDate: '2026-03-02',
                status: 'Delivered',
              }),
            ],
          }),
        ],
      ),
      test('second-page', 'pagination', 'page=2 returns orders 11 to 20 with the paging numbers', [
        http.get('/api/orders?page=2&pageSize=10', {
          status: 200,
          json: [...paging(2, 10, 3), ...items(11, 12, 13, 14, 15, 16, 17, 18, 19, 20)],
        }),
      ]),
      test(
        'sorted-by-total-desc',
        'sorting',
        'Sorting by total, largest first, breaks ties by the smaller id',
        [
          http.get('/api/orders?sort=total&direction=desc&pageSize=5', {
            status: 200,
            json: [
              ...paging(1, 5, 5),
              ...items(8, 25, 18, 5, 22),
              json.equals('items.0.total', 300),
            ],
          }),
        ],
      ),
      test(
        'rejects-large-page-size',
        'validation',
        'A page size over 50 returns HTTP 400 naming pageSize (and only pageSize)',
        [
          http.get('/api/orders?pageSize=51', {
            status: 400,
            json: [json.exists('errors.pageSize'), json.absent('errors.page')],
          }),
        ],
      ),
    ],
  },
  hiddenTests: [
    test('last-page-is-partial', 'pagination', 'returns the remaining orders on the last page', [
      http.get('/api/orders?page=3', {
        status: 200,
        json: [...paging(3, 10, 3), ...items(21, 22, 23, 24, 25)],
      }),
      http.get('/api/orders?page=4&pageSize=7', {
        status: 200,
        json: [...paging(4, 7, 4), ...items(22, 23, 24, 25)],
      }),
      http.get('/api/orders?page=3&pageSize=12', {
        status: 200,
        json: [...paging(3, 12, 3), ...items(25)],
      }),
    ]),
    test('page-beyond-last', 'pagination', 'returns an empty page after the last one', [
      http.get('/api/orders?page=4', {
        status: 200,
        json: [...paging(4, 10, 3), json.type('items', 'array'), json.equals('items.length', 0)],
      }),
      http.get('/api/orders?page=2&pageSize=50', {
        status: 200,
        json: [...paging(2, 50, 1), json.equals('items.length', 0)],
      }),
    ]),
    test('skip-take-exact', 'pagination', 'starts each page right after the previous one', [
      http.get('/api/orders?page=2&pageSize=5&sort=total', {
        status: 200,
        json: [...paging(2, 5, 5), ...items(2, 4, 9, 17, 24)],
      }),
      http.get('/api/orders?page=3&pageSize=4', {
        status: 200,
        json: [...paging(3, 4, 7), ...items(9, 10, 11, 12)],
      }),
    ]),
    test('largest-page-size', 'pagination', 'accepts page sizes from 1 to 50', [
      http.get('/api/orders?pageSize=50', {
        status: 200,
        json: [
          ...paging(1, 50, 1),
          json.equals('items.length', 25),
          json.equals('items.24.id', 25),
        ],
      }),
      http.get('/api/orders?pageSize=1&page=25', {
        status: 200,
        json: [...paging(25, 1, 25), ...items(25)],
      }),
    ]),
    test('ties-break-by-id', 'sorting', 'orders equal values by id, in both directions', [
      http.get('/api/orders?sort=total', {
        status: 200,
        json: items(21, 6, 15, 11, 19, 2, 4, 9, 17, 24),
      }),
      http.get('/api/orders?sort=total&direction=desc&page=2&pageSize=5', {
        status: 200,
        json: items(12, 1, 20, 23, 16),
      }),
      http.get('/api/orders?sort=customer&direction=desc&pageSize=6', {
        status: 200,
        json: items(8, 1, 6, 18, 4, 14),
      }),
    ]),
    test('sorts-every-field', 'sorting', 'sorts by each whitelisted field', [
      http.get('/api/orders?sort=customer&pageSize=4', {
        status: 200,
        json: [...items(20, 5, 15, 23), json.equals('items.0.customer', 'Amelia White')],
      }),
      http.get('/api/orders?sort=orderDate&direction=asc&pageSize=5', {
        status: 200,
        json: [...items(2, 5, 13, 1, 9), json.equals('items.3.orderDate', '2026-03-02')],
      }),
      http.get('/api/orders?sort=orderDate&direction=desc&pageSize=4', {
        status: 200,
        json: [...items(23, 25, 21, 19), json.equals('items.0.orderDate', '2026-03-15')],
      }),
      http.get('/api/orders?sort=id&direction=desc&pageSize=3', {
        status: 200,
        json: items(25, 24, 23),
      }),
    ]),
    test('invalid-numbers', 'validation', 'rejects page numbers and sizes that are not allowed', [
      http.get('/api/orders?page=0', { status: 400, json: [json.exists('errors.page')] }),
      http.get('/api/orders?page=-1', { status: 400, json: [json.exists('errors.page')] }),
      http.get('/api/orders?page=abc', { status: 400, json: [json.exists('errors.page')] }),
      http.get('/api/orders?page=1.5', { status: 400, json: [json.exists('errors.page')] }),
      http.get('/api/orders?pageSize=0', {
        status: 400,
        json: [json.exists('errors.pageSize'), json.absent('errors.page')],
      }),
      http.get('/api/orders?page=x&pageSize=ten', {
        status: 400,
        json: [json.exists('errors.page'), json.exists('errors.pageSize')],
      }),
    ]),
    test('sort-whitelist', 'validation', 'accepts only the listed sort fields and directions', [
      http.get('/api/orders?sort=status', { status: 400, json: [json.exists('errors.sort')] }),
      http.get('/api/orders?sort=Total', { status: 400, json: [json.exists('errors.sort')] }),
      http.get('/api/orders?sort=order_date', { status: 400, json: [json.exists('errors.sort')] }),
      http.get('/api/orders?direction=down', {
        status: 400,
        json: [json.exists('errors.direction'), json.absent('errors.sort')],
      }),
      http.get('/api/orders?sort=total&direction=DESC', {
        status: 400,
        json: [json.exists('errors.direction')],
      }),
      http.get('/api/orders?page=0&sort=price&direction=up', {
        status: 400,
        json: [
          json.exists('errors.page'),
          json.exists('errors.sort'),
          json.exists('errors.direction'),
        ],
      }),
    ]),
    test('defaults-and-blanks', 'edge-cases', 'uses the defaults for missing or blank parameters', [
      http.get('/api/orders?page=&pageSize=&sort=&direction=', {
        status: 200,
        json: [...paging(1, 10, 3), json.equals('items.0.id', 1), json.equals('items.length', 10)],
      }),
      http.get('/api/orders?direction=desc', {
        status: 200,
        json: [...paging(1, 10, 3), json.equals('items.0.id', 25), json.equals('items.9.id', 16)],
      }),
      http.get('/api/orders?sort=%20customer%20&page=%202%20', {
        status: 200,
        json: [...paging(2, 10, 3), json.equals('items.0.id', 22)],
      }),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'aspnetcore',
      status: 'available',
      runtime: '.NET 10 · ASP.NET Core 10 (controllers)',
      database: 'in-memory',
      editable: ['Controllers/OrdersController.cs', 'Services/OrderService.cs'],
      configuration: ['OrderHistory.csproj', 'Program.cs'],
      entryFile: 'Services/OrderService.cs',
      taskTests: SERVICE_TASK_TESTS,
      guide: guide('csharp', {
        controller: 'Controllers/OrdersController.cs',
        service: 'Services/OrderService.cs',
        references: [
          ASPNET_TOPICS.binding,
          ASPNET_TOPICS.results,
          ASPNET_TOPICS.anonymousBodies,
          ASPNET_TOPICS.dictionary,
          ASPNET_TOPICS.linq,
          ASPNET_TOPICS.switchExpression,
          {
            id: 'project-query-values',
            title: 'QueryValues (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`Clean` trims a raw query value and returns null when it is missing or blank; `WholeNumber` returns the int a cleaned text spells, or null for `abc`, `1.5`, `1e3` or numbers too large for an int.',
            signatures: [
              'static string? QueryValues.Clean(string? raw)',
              'static int? QueryValues.WholeNumber(string? text)',
            ],
          },
          {
            id: 'project-order-repository',
            title: 'IOrderRepository, Order and PagedResult (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`repository.All()` returns the 25 orders in no guaranteed order. `PagedResult<Order>(Items, Page, PageSize, TotalCount, TotalPages)` is the JSON body of a page. `GetPage` returns `PageResult.Found(page)` or `PageResult.Invalid(errors)`.',
            signatures: [
              'IReadOnlyList<Order> All()',
              'record Order(int Id, string Customer, decimal Total, DateOnly OrderDate, string Status)',
              'record PagedResult<T>(IReadOnlyList<T> Items, int Page, int PageSize, int TotalCount, int TotalPages)',
            ],
          },
          ...HTTP_REFERENCES,
        ],
      }),
    }),
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 (Spring MVC)',
      database: 'in-memory',
      editable: [
        'src/main/java/com/pracstack/orders/web/OrderController.java',
        'src/main/java/com/pracstack/orders/service/OrderService.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/orders/OrderApplication.java',
      ],
      entryFile: 'src/main/java/com/pracstack/orders/service/OrderService.java',
      spring: { mainClass: 'com.pracstack.orders.OrderApplication', librarySet: 'core' },
      taskTests: SERVICE_TASK_TESTS,
      guide: guide('java', {
        controller: 'src/main/java/com/pracstack/orders/web/OrderController.java',
        service: 'src/main/java/com/pracstack/orders/service/OrderService.java',
        references: [
          SPRING_TOPICS.requestParam,
          SPRING_TOPICS.responseEntity,
          SPRING_TOPICS.errorBody,
          SPRING_TOPICS.maps,
          SPRING_TOPICS.streams,
          SPRING_TOPICS.switchPatterns,
          {
            id: 'java-comparators',
            title: 'Comparator: comparing, reversed, thenComparing',
            source: 'language',
            section: 'Java',
            summary:
              '`Comparator.comparing(Book::title)` orders by a key (`comparingLong` for a `long`). `.reversed()` flips the whole comparator built so far, so reverse the primary key first and add the tie-breaker after: `.thenComparingLong(Book::id)` stays ascending.',
            signatures: [
              'static <T, U extends Comparable<? super U>> Comparator<T> comparing(Function<? super T, ? extends U> key)',
              'Comparator<T> reversed()',
              'Comparator<T> thenComparingLong(ToLongFunction<? super T> key)',
            ],
            docUrl:
              'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Comparator.html',
          },
          {
            id: 'project-query-values',
            title: 'QueryValues (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`clean` trims a raw query value and returns null when it is missing or blank; `wholeNumber` returns the `Integer` a cleaned text spells, or null for `abc`, `1.5`, `1e3` or numbers too large for an int.',
            signatures: [
              'static String QueryValues.clean(String raw)',
              'static Integer QueryValues.wholeNumber(String text)',
            ],
          },
          {
            id: 'project-order-repository',
            title: 'OrderRepository, Order and PagedResult (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`repository.findAll()` returns the 25 orders in no guaranteed order. `PagedResult<Order>(items, page, pageSize, totalCount, totalPages)` is the JSON body of a page. `getPage` returns `PageResult.Found(page)` or `PageResult.Invalid(errors)`.',
            signatures: [
              'List<Order> findAll()',
              'record Order(long id, String customer, BigDecimal total, LocalDate orderDate, String status)',
              'record PagedResult<T>(List<T> items, int page, int pageSize, int totalCount, int totalPages)',
            ],
          },
          ...HTTP_REFERENCES,
        ],
      }),
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'sqlite',
      editable: ['orders/views.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'orders/__init__.py',
        'orders/apps.py',
        'orders/urls.py',
        'orders/migrations/__init__.py',
        'orders/migrations/0001_initial.py',
        'fixtures/seed.json',
      ],
      entryFile: 'orders/views.py',
      guide: {
        modes: ['guided', 'interview'],
        tasks: [
          {
            id: 'validate-parameters',
            title: 'Validate the parameters',
            description:
              'In `OrderListView.get`, read `page`, `pageSize`, `sort` and `direction` from `request.query_params`, apply the defaults, check each one, and answer 400 with every invalid parameter.',
            file: 'orders/views.py',
            region: 'get-page',
            acceptance: [
              'Missing or blank parameters take the defaults (page 1, pageSize 10, sort id, direction asc).',
              '`page` below 1, `pageSize` outside 1–50, anything that is not a whole number, an unknown `sort` (case matters) or `direction` returns 400.',
              'The 400 body is `{"errors": {...}}` listing every invalid parameter, and only those.',
            ],
            concepts: ['Query parameters', 'Defaults and ranges', 'Whitelists', '400 Bad Request'],
            hints: [
              'Treat each parameter on its own: missing → default; present → it must be valid, or it gets an entry in the errors. Only when there are no errors do you query the data.',
              '`request.query_params.get("page")` gives the raw text or None. The provided `clean(raw)` trims it (None when blank) and `whole_number(text)` gives an int or None. `SORT_FIELDS` maps the allowed sort names to model fields.',
              '`text = clean(params.get("page"))`; if not None: `value = whole_number(text)`; if it is None or below 1 → `errors["page"] = ["..."]`. Same shape for pageSize (1 to MAX_PAGE_SIZE). Then `if errors: return Response({"errors": errors}, status=status.HTTP_400_BAD_REQUEST)`.',
            ],
            references: ['drf-api-view', 'project-query-values', 'drf-response', 'http-400'],
            verifiedBy: ['rejects-large-page-size', 'hidden:validation', 'hidden:edge-cases'],
          },
          {
            id: 'sort-stable',
            title: 'Sort with a stable tie-breaker',
            description:
              'Order the orders by the chosen field in the chosen direction; orders with equal values are ordered by the smaller `id` first, in both directions.',
            file: 'orders/views.py',
            region: 'get-page',
            acceptance: [
              '`sort=total&direction=desc` starts with order 8 (300.00), then 25 (also 300.00, larger id).',
              'Every whitelisted field sorts in both directions.',
            ],
            concepts: ['QuerySet ordering', 'Stable sorting'],
            hints: [
              'Sort on two keys: the chosen field first (flipped for desc), then id, which is never flipped.',
              '`Order.objects.order_by(...)` takes several fields; a leading `-` makes one descending. `SORT_FIELDS[sort]` is the model field name (`orderDate` → `order_date`).',
              '`ordering = f"-{field}" if direction == "desc" else field`, then `Order.objects.order_by(ordering, "id")`.',
            ],
            references: ['django-querysets'],
            verifiedBy: ['sorted-by-total-desc', 'hidden:sorting'],
            // Its test asks for a page size of 5.
            requires: ['take-page'],
          },
          {
            id: 'take-page',
            title: 'Take the page and compute the totals',
            description:
              'Return the orders of the requested page with `page`, `pageSize`, `totalCount` and `totalPages`. A page after the last one is 200 with an empty `items` list.',
            file: 'orders/views.py',
            region: 'get-page',
            acceptance: [
              'Page `p` holds the orders after the first `(p - 1) * pageSize`, at most `pageSize` of them.',
              '`totalPages` is `totalCount / pageSize` rounded up (25 orders, pageSize 10 → 3).',
              'Page 4 of 3 is 200 with `items: []` and the same totals.',
            ],
            concepts: ['Offset paging', 'QuerySet slicing', 'Rounding up with integers'],
            hints: [
              'Work out where the page starts, slice that many orders, and compute the totals from the full count, not from the page.',
              'A QuerySet can be sliced: `orders[start:end]`. `orders.count()` is the total. `//` is integer division in Python.',
              '`start = (page - 1) * page_size`, `items = orders[start:start + page_size]`, `total_pages = (total_count + page_size - 1) // page_size`; serialize `items` with `OrderSerializer(items, many=True).data`.',
            ],
            references: ['django-querysets', 'drf-response', 'http-200'],
            verifiedBy: ['default-page', 'second-page', 'hidden:pagination'],
          },
        ],
        references: [
          DJANGO_TOPICS.apiView,
          DJANGO_TOPICS.response,
          DJANGO_TOPICS.querysets,
          {
            id: 'project-query-values',
            title: 'clean and whole_number (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'In `orders/query_values.py`. `clean(raw)` trims a raw query value and returns None when it is missing or blank; `whole_number(text)` returns the int a cleaned text spells, or None for `abc`, `1.5`, `1e3` or `1_000`.',
            signatures: ['def clean(raw) -> str | None', 'def whole_number(text) -> int | None'],
          },
          {
            id: 'project-order-serializer',
            title: 'Order and OrderSerializer (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`Order` has `customer`, `total`, `order_date` and `status`; the serializer writes them as `customer`, `total`, `orderDate`, `status`. `SORT_FIELDS` maps API sort names to model fields.',
            signatures: [
              'SORT_FIELDS = {"id": "id", "customer": "customer", "total": "total", "orderDate": "order_date"}',
            ],
          },
          ...HTTP_REFERENCES,
        ],
      },
    }),
  ],
};

/** Tasks of the controller/service frameworks (Spring Boot and ASP.NET Core). */
function guide(
  language: 'java' | 'csharp',
  files: {
    readonly controller: string;
    readonly service: string;
    readonly references: readonly WebReferenceTopic[];
  },
): WebImplementationGuide {
  const java = language === 'java';
  return {
    modes: ['guided', 'interview'],
    references: files.references,
    tasks: [
      {
        id: 'read-parameters',
        title: 'Read the query parameters',
        description: java
          ? 'Give `getPage` four optional `String` query parameters (`page`, `pageSize`, `sort`, `direction`), pass them to `orders.getPage`, and answer 400 with `{ "errors": ... }` for `Invalid`.'
          : 'Give `GetPage` four optional `string?` query parameters (`page`, `pageSize`, `sort`, `direction`), pass them to `orders.GetPage`, and answer 400 with `{ "errors": ... }` for `Invalid`.',
        file: files.controller,
        region: 'get-page',
        acceptance: [
          'The four parameters reach the service as text (missing ones as null), so the service decides what is valid.',
          '`Invalid` becomes 400 with `{ "errors": { ... } }`; `Found` stays 200 with the page.',
        ],
        concepts: java
          ? ['@RequestParam', 'Optional parameters', 'ResponseEntity.badRequest']
          : ['[FromQuery]', 'Optional parameters', 'BadRequest'],
        hints: java
          ? [
              'Read them as text, not as numbers: if Spring converted `abc` to an int itself, it would answer its own 400 without your errors body.',
              '`@RequestParam(required = false) String page` is null when the parameter is missing. `ResponseEntity.badRequest().body(Map.of("errors", invalid.errors()))` is the 400.',
              'Add the four `@RequestParam(required = false) String …` parameters, call `orders.getPage(page, pageSize, sort, direction)`, and in the `Invalid` case return the bad request instead of `internalServerError()`.',
            ]
          : [
              'Read them as text, not as numbers: if model binding converted `abc` to an int, [ApiController] would answer its own 400 without your errors body.',
              '`[FromQuery] string? page` is null when the parameter is missing. `BadRequest(new { errors = invalid.Errors })` is the 400.',
              'Add the four `[FromQuery] string? …` parameters, call `orders.GetPage(page, pageSize, sort, direction)`, and add a `PageResult.Invalid invalid => BadRequest(...)` arm.',
            ],
        references: java
          ? ['spring-request-param', 'spring-response-entity', 'spring-json-error-body', 'http-400']
          : [
              'aspnet-model-binding',
              'aspnet-action-results',
              'aspnet-anonymous-bodies',
              'http-400',
            ],
        verifiedBy: ['rejects-large-page-size', 'second-page', 'hidden:validation'],
        // Its tests go through the service: validation and paging must work.
        requires: ['validate-parameters', 'take-page'],
      },
      {
        id: 'validate-parameters',
        title: 'Validate the parameters',
        description: java
          ? 'At the start of `getPage`, apply the defaults and check each parameter; return `new PageResult.Invalid(errors)` with every invalid one.'
          : 'At the start of `GetPage`, apply the defaults and check each parameter; return `new PageResult.Invalid(errors)` with every invalid one.',
        file: files.service,
        region: 'get-page',
        acceptance: [
          'Missing or blank parameters take the defaults (page 1, pageSize 10, sort id, direction asc).',
          '`page` below 1, `pageSize` outside 1–50, anything that is not a whole number, an unknown `sort` (case matters) or `direction` is invalid.',
          'Every invalid parameter is reported at once, and only those.',
        ],
        concepts: ['Defaults and ranges', 'Whitelists', 'Collecting errors per parameter'],
        hints: [
          'Treat each parameter on its own: missing → default; present → it must be valid, or it gets an entry in the errors. Only when there are no errors do you sort and page.',
          java
            ? 'The provided `QueryValues.clean(raw)` trims a value (null when blank) and `QueryValues.wholeNumber(text)` gives an `Integer` or null. Use `DEFAULT_PAGE`, `DEFAULT_PAGE_SIZE`, `MAX_PAGE_SIZE`, `SORT_FIELDS.contains(...)`, and `errors.put("page", List.of("..."))`.'
            : 'The provided `QueryValues.Clean(raw)` trims a value (null when blank) and `QueryValues.WholeNumber(text)` gives an `int?`. Use `DefaultPage`, `DefaultPageSize`, `MaxPageSize`, `SortFields.Contains(...)`, and `errors["page"] = ["..."];`.',
          java
            ? '`String text = QueryValues.clean(page); if (text != null) { Integer value = QueryValues.wholeNumber(text); if (value == null || value < 1) errors.put("page", ...); else pageNumber = value; }`, the same for pageSize with the upper limit, then `if (!errors.isEmpty()) return new PageResult.Invalid(errors);`.'
            : '`var text = QueryValues.Clean(page); if (text is not null) { if (QueryValues.WholeNumber(text) is int v && v >= 1) pageNumber = v; else errors["page"] = [...]; }`, the same for pageSize with the upper limit, then `if (errors.Count > 0) return new PageResult.Invalid(errors);`.',
        ],
        references: java
          ? ['project-query-values', 'java-collecting-errors', 'http-400']
          : ['project-query-values', 'csharp-collecting-errors', 'http-400'],
        verifiedBy: ['task-validate-parameters', 'hidden:validation', 'hidden:edge-cases'],
      },
      {
        id: 'sort-stable',
        title: 'Sort with a stable tie-breaker',
        description:
          'Order the orders by the chosen field in the chosen direction; orders with equal values are ordered by the smaller `id` first, in both directions.',
        file: files.service,
        region: 'get-page',
        acceptance: [
          '`sort=total&direction=desc` starts with order 8 (300.00), then 25 (also 300.00, larger id).',
          'Every whitelisted field sorts in both directions.',
        ],
        concepts: java
          ? ['Comparator', 'Stable sorting']
          : ['LINQ OrderBy/ThenBy', 'Stable sorting'],
        hints: [
          'Sort on two keys: the chosen field first (flipped for desc), then id, which is never flipped.',
          java
            ? 'Pick a comparator per field with a `switch` (`Comparator.comparing(Order::total)`, …). `.reversed()` flips what you have built so far; `.thenComparingLong(Order::id)` adds the tie-breaker.'
            : 'Pick the key per field with a `switch` (`o => o.Total`, …). `OrderBy` / `OrderByDescending` sort by the key; `.ThenBy(o => o.Id)` adds the tie-breaker.',
          java
            ? 'Build the field comparator, `if (desc) comparator = comparator.reversed();`, then `comparator = comparator.thenComparingLong(Order::id);` (reversing after the tie-breaker would flip the ids too).'
            : '`var sorted = descending ? all.OrderByDescending(key) : all.OrderBy(key);` then `sorted.ThenBy(o => o.Id)`. A local function `IOrderedEnumerable<Order> By<TKey>(Func<Order, TKey> key)` avoids repeating it per field.',
        ],
        references: java
          ? ['java-comparators', 'java-switch-patterns']
          : ['csharp-linq', 'csharp-switch-expression'],
        verifiedBy: ['task-sort-stable', 'hidden:sorting'],
        // Its test asks for a page size of 5.
        requires: ['take-page'],
      },
      {
        id: 'take-page',
        title: 'Take the page and compute the totals',
        description:
          'Return the orders of the requested page with `page`, `pageSize`, `totalCount` and `totalPages`. A page after the last one is 200 with an empty `items` list.',
        file: files.service,
        region: 'get-page',
        acceptance: [
          'Page `p` holds the orders after the first `(p - 1) * pageSize`, at most `pageSize` of them.',
          '`totalPages` is `totalCount / pageSize` rounded up (25 orders, pageSize 10 → 3).',
          'Page 4 of 3 is 200 with `items: []` and the same totals.',
        ],
        concepts: ['Offset paging', 'Rounding up with integers'],
        hints: [
          'Work out how many sorted orders come before the page, skip them, take at most pageSize, and compute the totals from the full count.',
          java
            ? '`stream().sorted(comparator).skip(n).limit(size).toList()`; integer division `a / b` rounds down. Use a `long` for the skip count so a huge page number cannot overflow.'
            : '`.Skip(n).Take(size).ToList()`; integer division `a / b` rounds down. `Skip` takes an int: check a huge page number against the count first.',
          java
            ? '`long skip = (long) (pageNumber - 1) * size;` … `int totalPages = (all.size() + size - 1) / size;` then `new PageResult.Found(new PagedResult<>(items, pageNumber, size, all.size(), totalPages))`.'
            : '`var skip = (long)(pageNumber - 1) * size;` … `var totalPages = (all.Count + size - 1) / size;` then `new PageResult.Found(new PagedResult<Order>(items, pageNumber, size, all.Count, totalPages))`.',
        ],
        references: java
          ? ['java-streams', 'project-order-repository', 'http-200']
          : ['csharp-linq', 'project-order-repository', 'http-200'],
        verifiedBy: ['task-take-page', 'hidden:pagination'],
      },
    ] satisfies WebTask[],
  };
}

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'aspnetcore'),
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
