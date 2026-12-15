import type { WebChallengeSource, WebReferenceTopic } from '@pracstack/content-model';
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
 * Enterprise incident: the nightly supplier import inserts row by row. Spring
 * Boot: one `existsBySku` query and one transaction per row, and IDENTITY ids,
 * which make Hibernate send every INSERT on its own even though JDBC batching
 * is configured. Django: one `exists()` query and one `save()` per row.
 *
 * The feeds are provided server-side (no large request bodies): acme (500
 * valid rows, visible), initech (200, visible re-import), globex (300 rows
 * with invalid rows and duplicates, hidden) and umbrella (400, hidden
 * re-import). Each test imports its own feed, so no test depends on another.
 *
 * Budgets: the diagnostics count database round trips (Spring: statements,
 * JDBC batches and commits; Django: SQL queries). Reference: ~25 (Spring) and
 * ~5 (Django) for 500 rows; the starters ~2,000 and ~1,000. 40 leaves room for
 * any sequence allocation size from 20 and any bulk_create batch size from 15.
 */
const dir = challengeDir(import.meta.url);

const BATCH_BUDGET = 40;
const DEDUPE_BUDGET = 10;

const diagnostics = (maxQueries: number, path: string) =>
  http.get(`/api/_diagnostics/last-request?maxQueries=${maxQueries}`, {
    status: 200,
    json: [json.equals('path', path), json.equals('withinBudget', true)],
  });

const summary = (
  feed: string,
  rows: number,
  imported: number,
  duplicates: number,
  rejected: number,
) =>
  http.post(`/api/imports/${feed}`, undefined, {
    status: 200,
    json: [
      json.equals('feed', feed),
      json.equals('rows', rows),
      json.equals('imported', imported),
      json.equals('duplicates', duplicates),
      json.equals('rejected', rejected),
    ],
  });

const product = (sku: string, fields: Readonly<Record<string, unknown>>) =>
  http.get(`/api/products/${sku}`, {
    status: 200,
    json: Object.entries(fields).map(([k, v]) => json.equals(k, v)),
  });

const DIAGNOSTICS_TOPIC: WebReferenceTopic = {
  id: 'project-diagnostics',
  title: 'Database diagnostics (provided)',
  source: 'project',
  section: 'Project code',
  summary:
    'Every request except `/api/_diagnostics/...` is measured. `GET /api/_diagnostics/last-request?maxQueries=N` returns `{ method, path, queries, maxQueries, withinBudget }` for the last request; the Output tab shows each SQL statement and a summary line per request. Call it from the HTTP client right after the request you want to measure.',
};

const HTTP_REFERENCES: readonly WebReferenceTopic[] = [HTTP_TOPICS.ok, HTTP_TOPICS.notFound];

export const source: WebChallengeSource = {
  challenge: {
    id: 'bulk-import-performance',
    version: 1,
    title: 'Speed Up a Bulk Import',
    summary:
      'The nightly supplier import has started missing its window: it sends thousands of SQL statements for a few hundred rows. Measure it, then make it check duplicates in one query and insert in batches, without changing the result.',
    difficulty: 'medium',
    category: 'performance',
    estimatedMinutes: 40,
    access: 'free',
    competencies: [
      'jpa',
      'spring-data-jpa',
      'django',
      'sql',
      'data-integration',
      'production-support',
    ],
    prerequisiteSkills: [],
    objectives: [
      'Measure what an endpoint sends to the database before changing code.',
      'Replace a per-row lookup with one set-based query.',
      'Explain why IDENTITY ids stop Hibernate from batching inserts, and use a pooled sequence instead (Spring Boot).',
      'Insert many rows with JDBC batches or multi-row INSERT statements inside one transaction.',
      'Keep the import result exactly the same: validation, duplicates and counts.',
    ],
    learning: {
      primary: [
        'Reading the SQL an endpoint sends and the round-trip count from the diagnostics endpoint.',
        'Finding the duplicates of a whole feed with one `IN` query instead of one query per row.',
        'Batching inserts: Spring Boot with a SEQUENCE id generator, JDBC batching and one transaction; Django with `bulk_create` inside `transaction.atomic()`.',
      ],
      supporting: [
        'How Hibernate generates ids (IDENTITY versus SEQUENCE with an allocation size) and when it flushes inserts.',
        'Sets for "seen before" checks while keeping the first occurrence.',
        'Transactions: one commit for the whole import instead of one per row.',
      ],
      provided: [
        'The project setup, the H2 or SQLite database and the seed catalog (20 products).',
        'The supplier feeds (fixed, server-side), the row validation rules and the import and product endpoints.',
        'JDBC batching switched on in the configuration (Spring Boot: batch size 50, inserts ordered).',
        'The diagnostics: SQL logging and GET /api/_diagnostics/last-request.',
      ],
      extensions: [
        'Updating existing products from the feed (an upsert), streaming files larger than memory and parallel imports are not part of this assignment.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Incident INC-4471, reported by the data operations team: "The nightly supplier import now takes longer than its maintenance window, and the database team sees thousands of tiny statements from the catalog service every night. Imports used to be a few hundred rows; suppliers now send thousands." The import gives the right result. It is just far too chatty with the database. Your job is to make it efficient without changing what it imports.',
      },
      { kind: 'heading', text: 'The import contract (already correct: keep it)' },
      {
        kind: 'list',
        items: [
          '`POST /api/imports/{feed}` imports a supplier feed that is already on the server (no request body). `GET /api/feeds` lists the feeds and their number of rows. An unknown feed returns 404.',
          'A row is rejected when it is invalid: a blank SKU or name, a SKU over 40 or a name over 120 characters, or a negative price or stock (the rules are provided).',
          'A valid row is a duplicate when its SKU is already in the catalog or appeared in an earlier valid row of the same feed: the first occurrence wins and the duplicate changes nothing.',
          'Every other row becomes a new product (its name trimmed).',
          'The response is 200 with `{ "feed", "rows", "imported", "duplicates", "rejected" }` (rows = imported + duplicates + rejected).',
          '`GET /api/products/{sku}` returns `{ "id", "sku", "name", "unitPrice", "stock" }` or 404.',
        ],
      },
      { kind: 'heading', text: 'Measuring the database work' },
      {
        kind: 'list',
        items: [
          'Every request (except `/api/_diagnostics/...`) is measured. Right after a request, `GET /api/_diagnostics/last-request?maxQueries=40` returns `{ "method", "path", "queries", "maxQueries", "withinBudget" }` for it. Use it in the HTTP client: send the import, then the diagnostics request.',
          'Spring Boot: `queries` counts database round trips: statements executed one at a time, JDBC batches (one round trip for up to 50 rows) and commits. The response also shows `statements`, `batches`, `batchedRows` and `commits` separately.',
          'Django: `queries` counts the SQL queries sent (a multi-row INSERT is one query).',
          'The Output tab shows the SQL statements and one summary line per request.',
        ],
      },
      { kind: 'heading', text: 'Targets' },
      {
        kind: 'list',
        items: [
          'Importing the 500 rows of `acme-2026-12-01` takes at most 40 database round trips.',
          'Importing a feed whose products all exist already (for example `initech-2026-12-01` a second time) takes at most 10.',
          'The responses and the imported products stay exactly as described above.',
        ],
      },
      { kind: 'heading', text: 'What is provided' },
      {
        kind: 'paragraph',
        text: 'You only change code inside the highlighted editable regions: the import service and, for Spring Boot, how the product id is generated. The feeds, the validation rules, the endpoints, the configuration and the diagnostics are provided and read-only. The Tasks tab lists the steps with hints; the Reference tab explains the APIs.',
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox with a fresh database, and tests send it real HTTP requests, in order, against one running instance. Visible tests show their requests and expectations; hidden tests import other feeds (with invalid rows and duplicates) and check both the imported data and the database round trips.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/feeds',
        summary: 'The supplier feeds on the server and their number of rows (provided).',
        responses: ['200 OK with { "<feed>": <rows>, ... }'],
      },
      {
        method: 'POST',
        path: '/api/imports/acme-2026-12-01',
        summary: 'Import a feed.',
        responses: [
          '200 OK with { "feed", "rows", "imported", "duplicates", "rejected" }',
          '404 Not Found for an unknown feed',
        ],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/last-request?maxQueries=40',
        summary:
          'Database round trips of the last request, and whether they are within maxQueries.',
        responses: ['200 OK with { "method", "path", "queries", "maxQueries", "withinBudget" }'],
      },
      {
        method: 'GET',
        path: '/api/products/ACME-0250',
        summary: 'One product by SKU (provided).',
        responses: ['200 OK with the product', '404 Not Found'],
      },
    ],
    hints: [
      'Measure first: import a feed, call the diagnostics endpoint, and read the SQL in the Output tab. Count what is sent per row.',
      'A "does this SKU exist?" query per row is an N+1 problem: ask the database once for all SKUs of the feed that already exist.',
      'Spring Boot: batching is configured, yet every INSERT is sent alone. Hibernate cannot batch inserts of an entity whose id comes from an IDENTITY column: it must run each INSERT immediately to learn the id.',
      'Send the inserts together inside one transaction: `saveAll` (Spring Data) or `bulk_create` (Django).',
    ],
    visibleTests: [
      test(
        'reimport-checks-skus-once',
        'duplicates',
        'Importing a feed a second time reports every row as a duplicate, with at most 10 database round trips',
        [
          summary('initech-2026-12-01', 200, 200, 0, 0),
          summary('initech-2026-12-01', 200, 0, 200, 0),
          diagnostics(DEDUPE_BUDGET, '/api/imports/initech-2026-12-01'),
        ],
      ),
      test(
        'import-batches-inserts',
        'batching',
        'Importing 500 new products takes at most 40 database round trips, and the products are stored correctly',
        [
          summary('acme-2026-12-01', 500, 500, 0, 0),
          diagnostics(BATCH_BUDGET, '/api/imports/acme-2026-12-01'),
          product('ACME-0250', {
            sku: 'ACME-0250',
            name: 'Acme part 250',
            unitPrice: 0.99,
            stock: 50,
          }),
          product('ACME-0001', { name: 'Acme part 1', unitPrice: 1.99, stock: 7 }),
          product('ACME-0500', { name: 'Acme part 500', unitPrice: 0.99, stock: 0 }),
        ],
      ),
      test(
        'unknown-feed',
        'not-found',
        'An unknown feed and an unknown SKU return HTTP 404 (provided)',
        [
          http.post('/api/imports/no-such-feed', undefined, { status: 404 }),
          http.get('/api/products/NOPE-0001', { status: 404 }),
        ],
      ),
    ],
  },
  hiddenTests: [
    test(
      'mixed-feed-import',
      'data-correctness',
      'imports a feed with invalid rows and duplicates within budget: the first occurrence wins and the catalog keeps its products',
      [
        summary('globex-2026-12-01', 300, 277, 15, 8),
        diagnostics(BATCH_BUDGET, '/api/imports/globex-2026-12-01'),
        product('GLOBEX-0003', { name: 'Globex item 3', unitPrice: 3.99, stock: 21 }),
        product('GLOBEX-0010', { name: 'Globex item 10' }),
        product('GLOBEX-0299', { name: 'Globex item 299', unitPrice: 49.99, stock: 93 }),
        product('GLOBEX-9001', { name: 'Globex legacy part 1', unitPrice: 99, stock: 3 }),
        http.get('/api/products/GLOBEX-0050', { status: 404 }),
        http.get('/api/products/GLOBEX-0075', { status: 404 }),
        http.get('/api/products/GLOBEX-0281', { status: 404 }),
      ],
    ),
    test(
      'large-feed-reimport',
      'duplicates',
      'imports 400 rows within budget, then finds them all as duplicates with one lookup',
      [
        summary('umbrella-2026-12-01', 400, 400, 0, 0),
        diagnostics(BATCH_BUDGET, '/api/imports/umbrella-2026-12-01'),
        summary('umbrella-2026-12-01', 400, 0, 400, 0),
        diagnostics(DEDUPE_BUDGET, '/api/imports/umbrella-2026-12-01'),
        product('UMBRELLA-0400', { name: 'Umbrella item 400', unitPrice: 0.99, stock: 0 }),
      ],
    ),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 · Spring Data JPA (Hibernate 7)',
      database: 'h2',
      editable: [
        'src/main/java/com/pracstack/catalog/service/ProductImportService.java',
        'src/main/java/com/pracstack/catalog/model/Product.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/catalog/CatalogApplication.java',
        'src/main/java/com/pracstack/catalog/diagnostics/CountingDataSource.java',
        'src/main/java/com/pracstack/catalog/diagnostics/DiagnosticsController.java',
        'src/main/java/com/pracstack/catalog/diagnostics/DiagnosticsFilter.java',
        'src/main/java/com/pracstack/catalog/diagnostics/JdbcRoundTrips.java',
      ],
      entryFile: 'src/main/java/com/pracstack/catalog/service/ProductImportService.java',
      spring: { mainClass: 'com.pracstack.catalog.CatalogApplication', librarySet: 'jpa' },
      guide: {
        modes: ['guided', 'interview'],
        tasks: [
          {
            id: 'find-duplicates-in-one-query',
            title: 'Find existing SKUs with one query',
            description:
              'In `importFeed`, stop calling `existsBySku` for every row. Ask the database once, with `findExistingSkus`, which SKUs of the feed are already in the catalog, and keep checking repeats within the feed in memory.',
            file: 'src/main/java/com/pracstack/catalog/service/ProductImportService.java',
            region: 'import-feed',
            acceptance: [
              'Importing `initech-2026-12-01` a second time takes at most 10 database round trips and reports 200 duplicates.',
              'A SKU that appears twice in a feed is imported once, with the values of its first valid row.',
            ],
            concepts: ['N+1 queries', 'Set-based queries (IN)', 'First occurrence wins'],
            hints: [
              'The duplicate check costs one query per row. Ask the database once for every SKU of the feed that it already knows, then decide row by row in memory.',
              "`products.findExistingSkus(skus)` runs `select sku from product where sku in (...)` and returns a `Set<String>`. Validate first (`FeedRowValidator.isValid`) and pass only the valid rows' SKUs. A `HashSet` started with the existing SKUs also catches repeats: `seen.add(sku)` returns false for a SKU it already holds.",
              '`List<FeedRow> valid = rows.stream().filter(FeedRowValidator::isValid).toList(); Set<String> seen = new HashSet<>(products.findExistingSkus(valid.stream().map(FeedRow::sku).toList()));` then, per valid row: `if (!seen.add(row.sku())) duplicates++; else ...`.',
            ],
            references: [
              'project-product-repository',
              'project-feeds',
              'project-diagnostics',
              'java-collections-sets',
            ],
            verifiedBy: [
              'reimport-checks-skus-once',
              'hidden:duplicates',
              'hidden:data-correctness',
            ],
          },
          {
            id: 'batchable-ids',
            title: 'Let Hibernate batch the inserts',
            description:
              'Batching is switched on in `application.properties`, yet every INSERT is sent on its own. Change how `Product` ids are generated so Hibernate knows an id before it inserts the row: a database sequence that hands out ids in blocks.',
            file: 'src/main/java/com/pracstack/catalog/model/Product.java',
            region: 'id-generation',
            acceptance: [
              'Importing 500 new products sends the inserts in JDBC batches (see `batches` and `batchedRows` in the diagnostics).',
              'Fetching ids takes a handful of sequence calls, not one per product.',
            ],
            concepts: [
              'GenerationType.IDENTITY vs SEQUENCE',
              'allocationSize (pooled optimizer)',
              'JDBC batching',
            ],
            hints: [
              'With an IDENTITY column the database creates the id during the INSERT, so Hibernate has to execute each INSERT immediately to find out the id. That turns batching off for this entity. A sequence can hand out ids before any INSERT.',
              '`@GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "...")` with `@SequenceGenerator(name = "...", sequenceName = "product_seq", allocationSize = 50)` (import `jakarta.persistence.SequenceGenerator`). The allocation size lets Hibernate reserve 50 ids per sequence call; with allocationSize = 1 it calls the sequence for every row.',
              'Replace the IDENTITY annotation on `id` with a SEQUENCE generator whose allocation size matches the batch size (50). The schema is created from the entities, so the sequence is created for you.',
            ],
            references: ['jpa-id-generation', 'hibernate-jdbc-batching', 'project-diagnostics'],
            verifiedBy: ['import-batches-inserts', 'hidden:data-correctness'],
            // The import test goes through the duplicate check and the saving code.
            requires: ['find-duplicates-in-one-query'],
          },
          {
            id: 'one-transaction',
            title: 'Insert everything in one transaction',
            description:
              'Each `save` currently runs (and commits) its own transaction. Collect the new products and store them together, in one transaction for the whole import.',
            file: 'src/main/java/com/pracstack/catalog/service/ProductImportService.java',
            region: 'import-feed',
            acceptance: [
              'Importing the 500 rows of `acme-2026-12-01` takes at most 40 database round trips, with one commit.',
              'The summary counts and the stored products are unchanged.',
            ],
            concepts: ['@Transactional', 'saveAll', 'Flush at commit'],
            hints: [
              'Inserts can only be grouped when they are flushed together. A commit per row flushes (and sends) each row alone.',
              "Spring Data's `saveAll(entities)` saves a list in one transaction; `@Transactional` (org.springframework.transaction.annotation) on `importFeed` makes the lookup and the inserts one transaction. Hibernate sends the pending inserts at commit, 50 per batch.",
              "Build a `List<Product>` with `Product.from(row)` for each new row, call `products.saveAll(list)` once, and report `imported` as the list's size and `rejected` as the number of invalid rows.",
            ],
            references: ['spring-transactional', 'spring-data-save-all', 'hibernate-jdbc-batching'],
            verifiedBy: ['import-batches-inserts', 'hidden:data-correctness', 'hidden:duplicates'],
            requires: ['find-duplicates-in-one-query', 'batchable-ids'],
          },
        ],
        references: [
          {
            id: 'jpa-id-generation',
            title: '@GeneratedValue: IDENTITY and SEQUENCE',
            source: 'framework',
            section: 'Data access',
            summary:
              "IDENTITY: the database assigns the id while inserting the row, so the INSERT must run at once. SEQUENCE: the id comes from a database sequence before the INSERT. With `allocationSize = n`, Hibernate reserves n ids per sequence call (the pooled optimizer), so ids cost one call per n rows. The sequence's increment must equal the allocation size; with a generated schema it does.",
            signatures: [
              '@GeneratedValue(strategy = GenerationType.IDENTITY)',
              '@GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "name")',
              '@SequenceGenerator(name = "name", sequenceName = "book_seq", allocationSize = 50)',
            ],
            example:
              '@Id\n@GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "book_ids")\n@SequenceGenerator(name = "book_ids", sequenceName = "book_seq", allocationSize = 20)\nprivate Long id;',
            docUrl:
              'https://jakarta.ee/specifications/persistence/3.2/apidocs/jakarta.persistence/jakarta/persistence/sequencegenerator',
          },
          {
            id: 'hibernate-jdbc-batching',
            title: 'Hibernate JDBC batching',
            source: 'framework',
            section: 'Data access',
            summary:
              '`hibernate.jdbc.batch_size` groups INSERT, UPDATE and DELETE statements of the same SQL into JDBC batches (`addBatch` / `executeBatch`): one round trip for up to n rows. Statements are grouped when they are flushed, usually at commit. Hibernate silently does not batch inserts of entities with IDENTITY ids. `hibernate.order_inserts` sorts inserts by entity so batches stay full.',
            signatures: [
              'spring.jpa.properties.hibernate.jdbc.batch_size=50',
              'spring.jpa.properties.hibernate.order_inserts=true',
            ],
            docUrl: 'https://docs.hibernate.org/orm/7.0/userguide/html_single/#batch',
          },
          {
            id: 'spring-transactional',
            title: '@Transactional',
            source: 'framework',
            section: 'Data access',
            summary:
              'On a public method of a Spring bean, `@Transactional` runs the whole method in one transaction: one commit at the end, or a rollback when a runtime exception leaves the method. Repository calls inside it join that transaction. Without it, each Spring Data repository call runs its own transaction.',
            signatures: ['@Transactional', '@Transactional(readOnly = true)'],
            example:
              '@Transactional\npublic void archive(List<Book> books) {\n    books.forEach(Book::archive);\n    repository.saveAll(books);\n}',
            docUrl:
              'https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html',
          },
          {
            id: 'spring-data-save-all',
            title: 'CrudRepository.saveAll',
            source: 'framework',
            section: 'Data access',
            summary:
              "`saveAll` saves every entity of an iterable in one transaction (or in the caller's transaction) and returns them. New entities are persisted; the SQL is sent when the persistence context is flushed.",
            signatures: ['<S extends T> List<S> saveAll(Iterable<S> entities)'],
            docUrl:
              'https://docs.spring.io/spring-data/commons/reference/repositories/core-concepts.html',
          },
          {
            id: 'java-collections-sets',
            title: 'Set and HashSet',
            source: 'language',
            section: 'Java',
            summary:
              'A `HashSet` answers "seen before?" in constant time. `add(x)` returns false when `x` is already in the set, so one call both checks and records. `new HashSet<>(collection)` starts with existing values.',
            signatures: [
              'boolean add(E e)',
              'boolean contains(Object o)',
              'new HashSet<>(Collection<? extends E> c)',
            ],
            docUrl:
              'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/HashSet.html',
          },
          {
            id: 'project-product-repository',
            title: 'ProductRepository and Product (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`existsBySku` runs one query per call. `findExistingSkus` returns, in one `IN` query, the SKUs of a collection that are already stored. `Product.from(row)` builds a new product from a valid feed row (name trimmed).',
            signatures: [
              'boolean existsBySku(String sku)',
              'Set<String> findExistingSkus(Collection<String> skus)',
              'static Product from(FeedRow row)',
            ],
          },
          {
            id: 'project-feeds',
            title: 'FeedRow, FeedRowValidator and ImportSummary (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`FeedRowValidator.isValid(row)` applies the import rules to one row. `ImportSummary(feed, rows, imported, duplicates, rejected)` is the response. The feeds are in `SupplierFeeds` (fixed rows, see its documentation).',
            signatures: [
              'record FeedRow(String sku, String name, BigDecimal unitPrice, int stock)',
              'static boolean isValid(FeedRow row)',
              'record ImportSummary(String feed, int rows, int imported, int duplicates, int rejected)',
            ],
          },
          DIAGNOSTICS_TOPIC,
          ...HTTP_REFERENCES,
        ],
      },
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'sqlite',
      editable: ['catalog/services.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'catalog/__init__.py',
        'catalog/apps.py',
        'catalog/urls.py',
        'catalog/diagnostics.py',
        'catalog/migrations/__init__.py',
        'catalog/migrations/0001_initial.py',
        'fixtures/seed.json',
      ],
      entryFile: 'catalog/services.py',
      guide: {
        modes: ['guided', 'interview'],
        tasks: [
          {
            id: 'find-duplicates-in-one-query',
            title: 'Find existing SKUs with one query',
            description:
              'In `import_feed`, stop running `Product.objects.filter(sku=...).exists()` for every row. Ask the database once which SKUs of the feed are already in the catalog, and keep checking repeats within the feed in memory.',
            file: 'catalog/services.py',
            region: 'import-feed',
            acceptance: [
              'Importing `initech-2026-12-01` a second time takes at most 10 queries and reports 200 duplicates.',
              'A SKU that appears twice in a feed is imported once, with the values of its first valid row.',
            ],
            concepts: ['N+1 queries', '__in lookups', 'values_list'],
            hints: [
              'The duplicate check costs one query per row. Ask the database once for every SKU of the feed that it already knows, then decide row by row in memory.',
              '`Product.objects.filter(sku__in=skus).values_list("sku", flat=True)` returns the stored SKUs in one query; wrap it in `set(...)`. Validate first with `is_valid_row`, and keep a set of SKUs seen so far so the first occurrence wins.',
              '`valid = [r for r in rows if is_valid_row(r)]`, `seen = set(...values_list("sku", flat=True))`, then per valid row: if its SKU is in `seen` it is a duplicate, else add it to `seen` and keep the row.',
            ],
            references: [
              'django-querysets',
              'django-values-list',
              'project-catalog',
              'project-diagnostics',
            ],
            verifiedBy: [
              'reimport-checks-skus-once',
              'hidden:duplicates',
              'hidden:data-correctness',
            ],
          },
          {
            id: 'bulk-insert',
            title: 'Insert the new products in bulk',
            description:
              'Each `save()` sends its own INSERT (and commits it). Build the new products in memory and insert them with `bulk_create`, inside one `transaction.atomic()` block.',
            file: 'catalog/services.py',
            region: 'import-feed',
            acceptance: [
              'Importing the 500 rows of `acme-2026-12-01` takes at most 40 queries.',
              'The summary counts and the stored products are unchanged.',
            ],
            concepts: ['bulk_create', 'Multi-row INSERT', 'transaction.atomic'],
            hints: [
              'A transaction alone does not help much: 500 `save()` calls are still 500 INSERT statements. Send many rows per statement.',
              '`Product.objects.bulk_create(products, batch_size=200)` inserts a list of unsaved instances with multi-row INSERT statements; `new_product(row)` builds one. `with transaction.atomic():` makes the lookup and the inserts one transaction.',
              'Collect `to_insert.append(new_product(row))` for each new row, call `bulk_create` once, and return `imported = len(to_insert)` and `rejected = len(rows) - len(valid)`.',
            ],
            references: ['django-bulk-create', 'django-transactions', 'project-catalog'],
            verifiedBy: ['import-batches-inserts', 'hidden:data-correctness', 'hidden:duplicates'],
            requires: ['find-duplicates-in-one-query'],
          },
        ],
        references: [
          DJANGO_TOPICS.querysets,
          DJANGO_TOPICS.transactions,
          {
            id: 'django-values-list',
            title: 'values_list and __in',
            source: 'framework',
            section: 'Data access',
            summary:
              '`filter(field__in=values)` matches any of the values in one query. `values_list("field", flat=True)` returns just that column instead of model instances.',
            signatures: [
              'Model.objects.filter(isbn__in=["111", "222"])',
              'QuerySet.values_list("isbn", flat=True)',
            ],
            example:
              'known = set(Book.objects.filter(isbn__in=isbns).values_list("isbn", flat=True))',
            docUrl: 'https://docs.djangoproject.com/en/5.2/ref/models/querysets/#values-list',
          },
          {
            id: 'django-bulk-create',
            title: 'QuerySet.bulk_create',
            source: 'framework',
            section: 'Data access',
            summary:
              '`bulk_create(objs, batch_size=n)` inserts unsaved instances with multi-row INSERT statements, n rows per statement (SQLite also limits the number of parameters per query, so Django may use smaller batches). It does not call `save()` or send signals. `ignore_conflicts=True` silently skips rows that violate a constraint, so you can no longer tell which rows were inserted.',
            signatures: [
              'Model.objects.bulk_create(objs, batch_size=None, ignore_conflicts=False)',
            ],
            example:
              'Book.objects.bulk_create([Book(isbn=i, title=t) for i, t in pairs], batch_size=100)',
            docUrl: 'https://docs.djangoproject.com/en/5.2/ref/models/querysets/#bulk-create',
          },
          {
            id: 'project-catalog',
            title: 'Feeds, validation and Product (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'A feed row is a dict with "sku", "name", "unit_price" (Decimal) and "stock". `is_valid_row(row)` applies the import rules; `new_product(row)` returns an unsaved `Product` (name trimmed). `Product(sku unique, name, unit_price, stock)`. The feeds are in `catalog/feeds.py`.',
            signatures: ['is_valid_row(row) -> bool', 'new_product(row) -> Product'],
          },
          DIAGNOSTICS_TOPIC,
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
