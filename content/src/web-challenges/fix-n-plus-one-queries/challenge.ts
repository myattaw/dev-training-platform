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
import {
  DJANGO_FETCH_TOPICS,
  JPA_TOPICS,
  N_PLUS_ONE,
  sqlDiagnosticsTopic,
} from '../references/data-access';

/**
 * Fix N+1 Queries: an orders dashboard API that is correct but runs one query
 * per order (and per customer, and per order total in Django). The learner
 * measures the SQL statements of a request with the provided, read-only
 * diagnostics endpoint and fixes the queries so the statement count no longer
 * grows with the number of orders. Tests check the data (order, contents,
 * draft orders without lines) and the statement budget.
 *
 * Seed data (identical in both frameworks): 25 customers, 100 orders, 200
 * lines. Order n belongs to customer 1 when n % 4 == 1, otherwise to customer
 * (n % 24) + 2; it has n % 5 lines (multiples of 5 are drafts without lines).
 * Customers 3, 7, 11, 15, 19 and 23 have no orders.
 */
const dir = challengeDir(import.meta.url);

const DASHBOARD_BUDGET = 5;
const HISTORY_BUDGET = 3;

const lastRequest = (path: string, budget: number) =>
  http.get(`/api/_diagnostics/last-request?maxQueries=${budget}`, {
    status: 200,
    json: [
      json.equals('path', path),
      json.equals('maxQueries', budget),
      json.equals('withinBudget', true),
    ],
  });

const order1 = {
  id: 1,
  number: 'SO-10001',
  status: 'placed',
  placedOn: '2026-10-01',
  customer: { id: 1, name: 'Riverbend Logistics', tier: 'gold' },
  lines: [
    { id: 1, sku: 'MS-202', productName: 'Wireless mouse', quantity: 2, unitPriceCents: 2900 },
  ],
  totalCents: 5800,
};

export const source: WebChallengeSource = {
  challenge: {
    id: 'fix-n-plus-one-queries',
    version: 1,
    title: 'Fix N+1 Queries in an Orders Dashboard',
    summary:
      'An orders dashboard API returns the right data but runs hundreds of SQL statements per request. Measure the queries, find where they come from, and fetch the customers and order lines in a constant number of statements.',
    difficulty: 'medium',
    category: 'performance',
    estimatedMinutes: 40,
    access: 'free',
    competencies: [
      'jpa',
      'spring-data-jpa',
      'django',
      'sql',
      'production-support',
      'troubleshooting',
    ],
    prerequisiteSkills: [],
    objectives: [
      'Measure how many SQL statements a request runs, and read them in the application output.',
      'Recognize the N+1 pattern: one query for a list, then one more per row for an association.',
      'Fetch a to-one association (the customer) and a to-many association (the lines) with the list, without duplicate or missing rows.',
      'Choose between a fetch join, an entity graph and batch fetching (Spring), or select_related and prefetch_related (Django), and know why EAGER mappings are not a fix.',
    ],
    learning: {
      primary: [
        'Finding the cause of an N+1 incident from the SQL log and a statement count.',
        'Fetching the associations a response needs in the query: the customer (to-one) and the lines (to-many) of every order.',
        'Keeping the result correct while optimizing: order, draft orders without lines, no duplicates.',
      ],
      supporting: [
        'Lazy loading, and why a correct-looking loop runs one query per row.',
        'Inner versus left joins for associations that can be empty.',
        'Django: why .aggregate() on a related manager ignores prefetched rows.',
      ],
      provided: [
        'A running Spring Boot (Spring Data JPA, Hibernate 7, H2) or Django (SQLite) project with entities, seed data, services, views and JSON mapping.',
        'The read-only SQL diagnostics: a statement counter, SQL logging, and GET /api/_diagnostics/last-request.',
      ],
      extensions: [
        'Measuring with production-sized data, or adding indexes: the seed data and schema are fixed here.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Incident INC-4821, raised by the operations team: "The orders dashboard takes 9 seconds to load since we passed 5,000 orders, and the database CPU spikes every time someone opens a key account page." The API returns the right data, and its tests pass. A database administrator attached a trace: one request ran thousands of almost identical `SELECT ... WHERE id = ?` statements.',
      },
      {
        kind: 'paragraph',
        text: 'Your copy of the service has 100 orders, enough to see the same pattern: one statement for the list, then more statements for every order. Reproduce it, find which associations are loaded one row at a time, and change the queries so the number of statements per request stays small and constant. The responses must not change.',
      },
      { kind: 'heading', text: 'Measuring SQL statements' },
      {
        kind: 'list',
        items: [
          'The project has read-only SQL diagnostics. Every SQL statement is printed in the Output tab, and each request ends with a summary line: `GET /api/orders ran <n> SQL statement(s)`.',
          '`GET /api/_diagnostics/last-request?maxQueries=N` returns `{ "method", "path", "queries", "maxQueries", "withinBudget" }` for the previous request (requests to `/api/_diagnostics` are not counted). In the HTTP client, send the request you want to measure, then this one, in the same run.',
          'The diagnostics, the database configuration, the seed data and the services or views that map the data to JSON are provided and read-only. You change only the highlighted editable regions.',
        ],
      },
      { kind: 'heading', text: 'The data' },
      {
        kind: 'list',
        items: [
          '25 customers (ids 1–25); customer 1, Riverbend Logistics, is the key account with 25 orders. Customers 3, 7, 11, 15, 19 and 23 have no orders.',
          '100 orders (ids 1–100, numbers `SO-10001` to `SO-10100`). Orders 5, 10, 15, … 100 are drafts without lines; the others have one to four lines.',
          'The data is read-only: no endpoint changes it.',
        ],
      },
      { kind: 'heading', text: 'The contract' },
      {
        kind: 'list',
        items: [
          '`GET /api/orders` returns 200 with every order, ordered by id, each exactly once: `{ "id", "number", "status", "placedOn", "customer": { "id", "name", "tier" }, "lines": [ { "id", "sku", "productName", "quantity", "unitPriceCents" } ], "totalCents" }`. Lines are ordered by id; a draft has `"lines": []` and `"totalCents": 0`.',
          `\`GET /api/orders\` runs at most ${DASHBOARD_BUDGET} SQL statements, however many orders there are.`,
          '`GET /api/customers/{id}/orders` returns 200 with `{ "customer": { "id", "name", "tier" }, "orders": [ ... ] }`: the customer\'s orders ordered by id, with the same fields as above except `customer`. A customer without orders has `"orders": []`. An unknown customer returns 404.',
          `\`GET /api/customers/{id}/orders\` runs at most ${HISTORY_BUDGET} SQL statements, however many orders the customer has.`,
        ],
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox with the seed data, and tests send it real HTTP requests. Each budget test calls an endpoint, then asks the diagnostics endpoint whether it stayed within its budget. Visible tests show their requests and expectations; hidden tests check more customers, draft orders, ordering and duplicates, and report only their category. Deleting work is never a fix: the data is checked as carefully as the statement count.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/orders',
        summary: 'Every order with its customer and lines, ordered by id.',
        responses: ['200 OK with an array of orders'],
      },
      {
        method: 'GET',
        path: '/api/customers/1/orders',
        summary: 'A customer and their orders with lines, ordered by id.',
        responses: ['200 OK with { customer, orders }', '404 Not Found'],
      },
      {
        method: 'GET',
        path: `/api/_diagnostics/last-request?maxQueries=${DASHBOARD_BUDGET}`,
        summary: 'SQL statements of the previous request (read-only diagnostics).',
        responses: ['200 OK with { method, path, queries, maxQueries, withinBudget }'],
      },
    ],
    hints: [
      'Measure first: send GET /api/orders, then GET /api/_diagnostics/last-request, and read the SQL in the Output tab. Which statement repeats, and with which table?',
      'Every association the JSON mapping reads (the customer, the lines) must be loaded with the orders, not one order at a time.',
      'An inner join drops the rows that have nothing to join: draft orders have no lines.',
    ],
    visibleTests: [
      test(
        'lists-dashboard',
        'correctness',
        'The dashboard returns all 100 orders ordered by id, each with its customer and lines',
        [
          http.get('/api/orders', {
            status: 200,
            json: [
              json.equals('length', 100),
              json.equals('0', order1),
              json.equals('1.id', 2),
              json.equals('1.customer', { id: 4, name: 'Summit Dental Studio', tier: 'standard' }),
              json.equals('1.lines.length', 2),
              json.equals('1.totalCents', 81600),
              json.equals('99.id', 100),
            ],
          }),
        ],
      ),
      test(
        'dashboard-query-budget',
        'query-budget',
        `GET /api/orders runs at most ${DASHBOARD_BUDGET} SQL statements`,
        [http.get('/api/orders', { status: 200 }), lastRequest('/api/orders', DASHBOARD_BUDGET)],
      ),
      test(
        'customer-history',
        'correctness',
        "A customer's page returns the customer and their four orders with lines and totals",
        [
          http.get('/api/customers/2/orders', {
            status: 200,
            json: [
              json.equals('customer', { id: 2, name: 'Bluebird Bakery', tier: 'standard' }),
              json.equals('orders.length', 4),
              json.equals('orders.0.id', 24),
              json.equals('orders.0.number', 'SO-10024'),
              json.equals('orders.0.lines.length', 4),
              json.equals('orders.0.totalCents', 142600),
              json.equals('orders.3.id', 96),
              json.equals('orders.3.totalCents', 8900),
              json.absent('orders.0.customer'),
            ],
          }),
        ],
      ),
      test(
        'customer-history-query-budget',
        'query-budget',
        `The key account's page (25 orders) runs at most ${HISTORY_BUDGET} SQL statements`,
        [
          http.get('/api/customers/1/orders', { status: 200 }),
          lastRequest('/api/customers/1/orders', HISTORY_BUDGET),
        ],
      ),
    ],
  },
  hiddenTests: [
    test('dashboard-budget', 'query-budget', 'the dashboard stays within its budget', [
      http.get('/api/orders', { status: 200, json: [json.equals('length', 100)] }),
      lastRequest('/api/orders', DASHBOARD_BUDGET),
    ]),
    test('history-budget', 'query-budget', 'customer pages stay within their budget', [
      http.get('/api/customers/9/orders', { status: 200, json: [json.equals('orders.length', 4)] }),
      lastRequest('/api/customers/9/orders', HISTORY_BUDGET),
      http.get('/api/customers/1/orders', {
        status: 200,
        json: [json.equals('orders.length', 25)],
      }),
      lastRequest('/api/customers/1/orders', HISTORY_BUDGET),
    ]),
    test('dashboard-drafts', 'correctness', 'draft orders without lines are listed', [
      http.get('/api/orders', {
        status: 200,
        json: [
          json.equals('4.id', 5),
          json.equals('4.status', 'draft'),
          json.equals('4.lines', []),
          json.equals('4.totalCents', 0),
          json.equals('4.customer.id', 1),
          json.equals('99.id', 100),
          json.equals('99.lines', []),
          json.equals('99.customer', { id: 6, name: 'Ironwood Fitness', tier: 'gold' }),
        ],
      }),
    ]),
    test('dashboard-order', 'correctness', 'every order appears once, ordered by id', [
      http.get('/api/orders', {
        status: 200,
        json: [
          json.equals('length', 100),
          json.equals('2.id', 3),
          json.equals('2.totalCents', 87300),
          json.equals('3.id', 4),
          json.equals('3.lines.length', 4),
          json.equals('3.lines.0.id', 7),
          json.equals('3.lines.3.id', 10),
          json.equals('49.id', 50),
          json.equals('50.id', 51),
          json.equals('97.id', 98),
          json.equals('98.id', 99),
          json.equals('98.totalCents', 96200),
          json.equals('98.customer.name', 'Orchard Street Books'),
        ],
      }),
    ]),
    test('history-details', 'correctness', "the key account's orders, drafts included", [
      http.get('/api/customers/1/orders', {
        status: 200,
        json: [
          json.equals('customer', { id: 1, name: 'Riverbend Logistics', tier: 'gold' }),
          json.equals('orders.length', 25),
          json.equals('orders.0.id', 1),
          json.equals('orders.1.id', 5),
          json.equals('orders.1.lines', []),
          json.equals('orders.1.totalCents', 0),
          json.equals('orders.2.id', 9),
          json.equals('orders.2.totalCents', 95600),
          json.equals('orders.2.lines.length', 4),
          json.equals('orders.24.id', 97),
          json.equals('orders.24.totalCents', 53500),
        ],
      }),
    ]),
    test('history-edge-cases', 'edge-cases', 'a customer without orders, and an unknown customer', [
      http.get('/api/customers/3/orders', {
        status: 200,
        json: [
          json.equals('customer', { id: 3, name: 'Cedar Lane Furniture', tier: 'standard' }),
          json.equals('orders', []),
        ],
      }),
      http.get('/api/customers/999/orders', { status: 404 }),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 · Spring Data JPA (Hibernate 7)',
      database: 'h2',
      editable: [
        'src/main/java/com/pracstack/orders/data/SalesOrderRepository.java',
        'src/main/java/com/pracstack/orders/model/SalesOrder.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/orders/OrdersApplication.java',
        'src/main/java/com/pracstack/orders/data/SeedData.java',
        'src/main/java/com/pracstack/orders/diagnostics/DiagnosticsController.java',
        'src/main/java/com/pracstack/orders/diagnostics/SqlDiagnostics.java',
        'src/main/java/com/pracstack/orders/diagnostics/SqlDiagnosticsFilter.java',
        'src/main/java/com/pracstack/orders/diagnostics/SqlStatementCounter.java',
      ],
      entryFile: 'src/main/java/com/pracstack/orders/data/SalesOrderRepository.java',
      spring: { mainClass: 'com.pracstack.orders.OrdersApplication', librarySet: 'jpa' },
      guide: guide('spring-boot'),
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'sqlite',
      editable: ['orders/services.py', 'orders/serializers.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'config/diagnostics.py',
        'orders/__init__.py',
        'orders/apps.py',
        'orders/urls.py',
        'orders/migrations/__init__.py',
        'orders/migrations/0001_initial.py',
        'fixtures/seed.json',
      ],
      entryFile: 'orders/services.py',
      guide: guide('django'),
    }),
  ],
};

type Fw = 'spring-boot' | 'django';

function guide(fw: Fw): WebImplementationGuide {
  const spring = fw === 'spring-boot';
  const repo = 'src/main/java/com/pracstack/orders/data/SalesOrderRepository.java';
  const entity = 'src/main/java/com/pracstack/orders/model/SalesOrder.java';
  const measure: WebReferenceTopic = {
    id: 'measure-first',
    title: 'Measure, change one thing, measure again',
    source: 'language',
    section: 'Performance',
    summary:
      'Send the slow request and read the statement count and the SQL in the Output tab. Group the statements: one for the list is expected; a statement that repeats with a different id each time is an association loaded row by row. Fix one association, measure again, and check the response is unchanged.',
  };
  const tasks: WebTask[] = spring
    ? [
        {
          id: 'dashboard-customers',
          title: 'Fetch the customers with the dashboard orders',
          description:
            "Send `GET /api/orders` and then `GET /api/_diagnostics/last-request?maxQueries=5`. The Output tab shows one `select ... from sales_orders` followed by a `select ... from customers ... where id=?` for each customer. Change `findAllByOrderByIdAsc` so each order's customer is loaded in the same statement.",
          file: repo,
          region: 'queries',
          acceptance: [
            'The customers are no longer loaded one at a time when the dashboard is mapped.',
            'Every order is still returned once, ordered by id, with the right customer.',
          ],
          concepts: ['N+1 queries', 'Lazy to-one associations', 'JPQL join fetch', '@EntityGraph'],
          hints: [
            'The service maps every order to JSON and reads `order.getCustomer()`, a lazy reference: each new customer is one more query. The query that loads the orders has to load their customers too.',
            'Put a JPQL query on the method with `@Query` and `join fetch o.customer` (every order has a customer), or keep the derived query and add `@EntityGraph(attributePaths = ...)`. Keep the method name: the service calls it.',
            'For example `@Query("select o from SalesOrder o join fetch o.customer ... order by o.id")`. Measure again: the customer statements are gone, the line statements are next.',
          ],
          references: [
            'n-plus-one',
            'jpa-fetch-join',
            'jpa-entity-graph',
            'project-sql-diagnostics',
            'measure-first',
          ],
          verifiedBy: [
            'lists-dashboard',
            'dashboard-query-budget',
            'hidden:query-budget',
            'hidden:correctness',
          ],
        },
        {
          id: 'dashboard-lines',
          title: 'Load the order lines without one query per order',
          description:
            'After the customers, the dashboard still runs a `select ... from order_lines ... where order_id=?` for every order. Load the lines of all orders with the list: in the same query as the customers (in the repository), or in batches with a mapping option on `lines` here. Draft orders have no lines and must still be listed.',
          file: entity,
          region: 'associations',
          acceptance: [
            `\`GET /api/orders\` runs at most ${DASHBOARD_BUDGET} SQL statements.`,
            'Drafts (orders 5, 10, …) are listed with `"lines": []`; no order appears twice.',
          ],
          concepts: ['Lazy collections', 'left join fetch', '@BatchSize', 'Why EAGER is not a fix'],
          hints: [
            'Two good options: fetch the lines in the dashboard query too, or keep them lazy and let Hibernate load the lines of many orders per statement. Making the mapping EAGER is not one of them: measure it and see.',
            'In the repository: add `left join fetch o.lines` (a left join keeps orders without lines; Hibernate 6+ returns each order once without `distinct`). Or here: annotate `lines` with `@BatchSize(size = ...)` from `org.hibernate.annotations` and add the import.',
            `With a fetch join the dashboard needs 1 statement. With \`@BatchSize(size = 100)\` and the customers fetched in the query it needs 2 (the orders with their customers, then all lines in one batch). Check \`withinBudget\` and that order 5 is still listed with no lines.`,
          ],
          references: [
            'jpa-fetch-join',
            'hibernate-batch-size',
            'jpa-fetch-type',
            'project-sql-diagnostics',
          ],
          verifiedBy: [
            'dashboard-query-budget',
            'lists-dashboard',
            'hidden:query-budget',
            'hidden:correctness',
          ],
          requires: ['dashboard-customers'],
        },
        {
          id: 'customer-history',
          title: "Fix the customer's order history",
          description:
            'The key account page `GET /api/customers/1/orders` loads the customer, its 25 orders, then the lines of each order one by one. Change `findByCustomerIdOrderByIdAsc` so the lines come with the orders.',
          file: repo,
          region: 'queries',
          acceptance: [
            `\`GET /api/customers/{id}/orders\` runs at most ${HISTORY_BUDGET} SQL statements, for 25 orders or 4.`,
            'The orders, their lines and totals are unchanged; a customer without orders has `"orders": []`; an unknown customer is 404.',
          ],
          concepts: ['To-many fetching on a derived query', '@EntityGraph', 'left join fetch'],
          hints: [
            'Same pattern as the dashboard, on a different query: only the lines are loaded row by row here (the customer is loaded once by the service).',
            'Annotate the derived query with `@EntityGraph(attributePaths = "lines")`, or replace it with a `@Query` that has a `where o.customer.id = :customerId`, a `left join fetch` and an `order by`.',
            'With the entity graph the method name keeps deriving the filter and the order: `findByCustomerIdOrderByIdAsc` + `@EntityGraph(...)`. Budget: 1 statement for the customer + 1 for the orders with lines.',
          ],
          references: ['jpa-entity-graph', 'jpa-fetch-join', 'project-sql-diagnostics'],
          verifiedBy: [
            'customer-history',
            'customer-history-query-budget',
            'hidden:query-budget',
            'hidden:edge-cases',
          ],
        },
      ]
    : [
        {
          id: 'dashboard-query',
          title: 'Load the dashboard customers and lines with the orders',
          description:
            'Send `GET /api/orders` and then `GET /api/_diagnostics/last-request?maxQueries=5`. The Output tab shows one query for the orders, then, for every order, a query for its customer and one for its lines. Change `dashboard_orders` so both come with the orders.',
          file: 'orders/services.py',
          region: 'queries',
          acceptance: [
            'The customers and lines are no longer loaded one order at a time.',
            'Every order is still returned once, ordered by id; drafts have `"lines": []`.',
          ],
          concepts: ['N+1 queries', 'select_related', 'prefetch_related'],
          hints: [
            'The serializers read `order.customer` (a foreign key) and `order.lines.all()` (a reverse foreign key) for every order. Each access runs a query unless the queryset loaded them up front.',
            '`select_related(...)` joins a foreign key into the same query; `prefetch_related(...)` loads a reverse relation for all rows in one extra query. Each fits one of the two relations.',
            'Something like `SalesOrder.objects.select_related("customer").prefetch_related(...).order_by("id")`. Measure again: one per-order query is still there (next task).',
          ],
          references: [
            'n-plus-one',
            'django-select-related',
            'django-prefetch-related',
            'project-sql-diagnostics',
            'measure-first',
          ],
          verifiedBy: [
            'lists-dashboard',
            'dashboard-query-budget',
            'hidden:query-budget',
            'hidden:correctness',
          ],
        },
        {
          id: 'order-totals',
          title: 'Compute the totals from the loaded lines',
          description:
            "Even with the lines prefetched, the dashboard runs one more `SELECT SUM(...)` per order: `get_totalCents` asks the database for each order's total. Compute it from the lines that are already loaded.",
          file: 'orders/serializers.py',
          region: 'totals',
          acceptance: [
            `\`GET /api/orders\` runs at most ${DASHBOARD_BUDGET} SQL statements.`,
            '`totalCents` is unchanged: the sum of quantity × unitPriceCents, 0 for a draft.',
          ],
          concepts: ['Prefetch cache', 'aggregate() always queries', 'Computing in Python'],
          hints: [
            'A prefetch caches `order.lines.all()`. Anything else on the related manager (`.aggregate()`, `.filter()`, `.count()`) builds a new query and ignores the cache.',
            'Iterate `order.lines.all()` and add up `quantity * unit_price_cents` in Python. The `F`/`Sum` imports are then unused (remove them from the imports region).',
            '`return sum(line.quantity * line.unit_price_cents for line in order.lines.all())`-style code; `sum` of nothing is 0, as the contract wants for drafts.',
          ],
          references: [
            'django-aggregate-per-row',
            'django-prefetch-related',
            'project-sql-diagnostics',
          ],
          verifiedBy: ['dashboard-query-budget', 'customer-history', 'hidden:query-budget'],
          requires: ['dashboard-query'],
        },
        {
          id: 'customer-history',
          title: "Fix the customer's order history",
          description:
            'The key account page `GET /api/customers/1/orders` loads the customer, its 25 orders, then the lines of each order one by one. Change `customer_orders` so the lines come with the orders.',
          file: 'orders/services.py',
          region: 'queries',
          acceptance: [
            `\`GET /api/customers/{id}/orders\` runs at most ${HISTORY_BUDGET} SQL statements, for 25 orders or 4.`,
            'The orders, their lines and totals are unchanged; a customer without orders has `"orders": []`; an unknown customer is 404.',
          ],
          concepts: ['prefetch_related on a filtered queryset'],
          hints: [
            'Same pattern as the dashboard on a different queryset: the customer is already loaded by the view, only the lines are loaded row by row.',
            '`prefetch_related` works on any queryset, filtered and ordered included.',
            'Add `.prefetch_related(...)` to the filtered queryset. Budget: 1 query for the customer, 1 for the orders, 1 for all their lines.',
          ],
          references: ['django-prefetch-related', 'project-sql-diagnostics'],
          verifiedBy: [
            'customer-history',
            'customer-history-query-budget',
            'hidden:query-budget',
            'hidden:edge-cases',
          ],
          requires: ['order-totals'],
        },
      ];
  const references: WebReferenceTopic[] = [
    sqlDiagnosticsTopic(fw),
    N_PLUS_ONE,
    measure,
    ...(spring
      ? [JPA_TOPICS.fetchJoin, JPA_TOPICS.entityGraph, JPA_TOPICS.batchSize, JPA_TOPICS.fetchType]
      : [
          DJANGO_FETCH_TOPICS.selectRelated,
          DJANGO_FETCH_TOPICS.prefetchRelated,
          DJANGO_FETCH_TOPICS.aggregatePerRow,
          DJANGO_TOPICS.querysets,
        ]),
  ];
  return { modes: ['guided', 'interview'], tasks, references };
}

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
