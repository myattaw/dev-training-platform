import type { WebReferenceTopic } from '@pracstack/content-model';

/**
 * Reference topics for the data-access ("enterprise incident") challenges:
 * fix-n-plus-one-queries, paginate-with-fetch-joins and
 * lazy-loading-after-transaction. Original, short explanations with generic
 * examples (books and authors, never a challenge's solution) and links to the
 * official documentation. Hibernate 7, Spring Data JPA 4.1, Django 5.2.
 */
const HIBERNATE =
  'https://docs.jboss.org/hibernate/orm/7.0/userguide/html_single/Hibernate_User_Guide.html';
const SPRING_DATA = 'https://docs.spring.io/spring-data/jpa/reference';
const django = (path: string) => `https://docs.djangoproject.com/en/5.2/${path}`;

const t = (topic: WebReferenceTopic): WebReferenceTopic => topic;

/** The diagnostics endpoint, as the projects of these challenges provide it. */
export const sqlDiagnosticsTopic = (framework: 'spring-boot' | 'django'): WebReferenceTopic =>
  t({
    id: 'project-sql-diagnostics',
    title: 'SQL diagnostics: GET /api/_diagnostics/last-request',
    source: 'project',
    section: 'Project code',
    summary:
      framework === 'spring-boot'
        ? 'Provided and read-only. A Hibernate `StatementInspector` (diagnostics/SqlStatementCounter) counts every SQL statement, and a servlet filter records the count of each request, from the first query to the last byte of JSON. `GET /api/_diagnostics/last-request?maxQueries=N` reports the previous request: `{ "method", "path", "queries", "maxQueries", "withinBudget" }`. Send the request you are measuring, then this one, in the same HTTP client run. Every statement is also printed in the Output tab (`org.hibernate.SQL`), with a summary line per request.'
        : 'Provided and read-only. A middleware (config/diagnostics.py) wraps every request in `connection.execute_wrapper` and counts the SQL statements it runs, serializing the response included. `GET /api/_diagnostics/last-request?maxQueries=N` reports the previous request: `{ "method", "path", "queries", "maxQueries", "withinBudget" }`. Send the request you are measuring, then this one, in the same HTTP client run. Every statement is also printed in the Output tab, with a summary line per request.',
    signatures: [
      'GET /api/_diagnostics/last-request',
      'GET /api/_diagnostics/last-request?maxQueries=5',
    ],
    example:
      '# HTTP client, one run:\nGET /api/books\nGET /api/_diagnostics/last-request?maxQueries=3\n# → { "method": "GET", "path": "/api/books", "queries": 41, "maxQueries": 3, "withinBudget": false }',
  });

export const N_PLUS_ONE = t({
  id: 'n-plus-one',
  title: 'The N+1 query problem',
  source: 'framework',
  section: 'Fetching data',
  summary:
    'One query loads N rows; then code touches an association of each row, and the ORM loads it with one more query per row: 1 + N statements. With 10 rows in development nobody notices; with 5,000 in production the page times out. The fix is to tell the ORM, in the query, which associations the code will use, so it loads them in a constant number of statements whatever N is.',
  example:
    '// 1 query for the books ...\nfor (Book b : books.findAll()) {\n    b.getAuthor().getName(); // ... + 1 query per book (lazy load)\n}',
});

/* ---------- Spring Data JPA / Hibernate ---------- */

export const JPA_TOPICS = {
  fetchJoin: t({
    id: 'jpa-fetch-join',
    title: 'JPQL join fetch',
    source: 'framework',
    section: 'Fetching data',
    summary:
      '`join fetch` loads an association in the same SQL statement as its owner and initializes it. Use `join fetch` for a required to-one association and `left join fetch` when the association can be empty (a collection with no elements, an optional reference): an inner join drops the owners that have nothing to join. Since Hibernate 6, an entity query that fetches a collection returns each owner once: `distinct` is no longer needed to remove the duplicate rows of the join. Put the query on a Spring Data repository method with `@Query`; the method name then no longer matters.',
    signatures: [
      '@Query("select b from Book b join fetch b.publisher order by b.id")',
      'left join fetch b.reviews',
    ],
    example:
      '@Query("""\n        select a from Author a\n        left join fetch a.awards\n        where a.country = :country\n        order by a.name""")\nList<Author> findWithAwardsByCountry(String country);',
    docUrl: HIBERNATE,
  }),
  entityGraph: t({
    id: 'jpa-entity-graph',
    title: '@EntityGraph on repository methods',
    source: 'framework',
    section: 'Fetching data',
    summary:
      'Spring Data JPA can fetch associations for a derived query or a `@Query` without changing its text: `@EntityGraph(attributePaths = {...})` lists the associations (dotted paths for nested ones) to load with the result. Hibernate fetches them with joins in the same statement. The method name keeps deriving the query (filter and order).',
    signatures: [
      '@EntityGraph(attributePaths = "reviews")',
      '@EntityGraph(attributePaths = {"publisher", "reviews"})',
    ],
    example:
      '@EntityGraph(attributePaths = {"publisher", "reviews"})\nList<Book> findByGenreOrderByTitleAsc(String genre);',
    docUrl: `${SPRING_DATA}/jpa/query-methods.html#jpa.entity-graph`,
  }),
  batchSize: t({
    id: 'hibernate-batch-size',
    title: '@BatchSize: load lazy associations in batches',
    source: 'framework',
    section: 'Fetching data',
    summary:
      'Hibernate annotation (`org.hibernate.annotations.BatchSize`). On a collection mapping, when one lazy collection is first used, Hibernate also loads the same collection of up to `size` other owners already in the persistence context, with one statement per batch: 100 books with `@BatchSize(size = 50)` on `reviews` need 2 statements instead of 100. The association stays lazy. On an entity class it batches lazy references to that entity. `hibernate.default_batch_fetch_size` sets it for every association (a configuration property).',
    signatures: ['@BatchSize(size = 50)'],
    example:
      '@OneToMany(mappedBy = "book")\n@BatchSize(size = 50)\nprivate List<Review> reviews = new ArrayList<>();',
    docUrl: `${HIBERNATE}#fetching-batch`,
  }),
  fetchType: t({
    id: 'jpa-fetch-type',
    title: 'FetchType.LAZY and EAGER',
    source: 'framework',
    section: 'Fetching data',
    summary:
      '`LAZY` loads an association when it is first used (inside an open persistence context); `EAGER` loads it whenever the owner is loaded. EAGER is not a fix for N+1: for a JPQL or derived query Hibernate still loads eager associations with extra statements per row, and every other query that loads the entity pays for them too. Keep associations LAZY and fetch what each use case needs in its query. To-many associations are LAZY by default; `@ManyToOne` and `@OneToOne` are EAGER unless you say `fetch = FetchType.LAZY`.',
    signatures: ['@ManyToOne(fetch = FetchType.LAZY)', '@OneToMany(mappedBy = "book")'],
    docUrl: `${HIBERNATE}#fetching`,
  }),
  transactionalReadOnly: t({
    id: 'spring-transactional-read-only',
    title: '@Transactional(readOnly = true)',
    source: 'framework',
    section: 'Transactions',
    summary:
      'A Spring bean method annotated with `@Transactional` runs in a transaction, and with it one persistence context (Hibernate session): lazy associations can be loaded while the method runs. When the method returns, the transaction ends and the session closes; entities it returned are detached. `readOnly = true` tells Spring and Hibernate nothing is written (no dirty checking, no flush). It works through a proxy: call the method from another bean (a controller calling a service), not from the same class.',
    signatures: ['@Transactional(readOnly = true)'],
    example:
      '@Service\npublic class BookCatalog {\n    @Transactional(readOnly = true)\n    public List<BookView> list() {\n        return books.findAllWithAuthor().stream().map(BookView::from).toList();\n    }\n}',
    docUrl:
      'https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html',
  }),
  openInView: t({
    id: 'jpa-open-in-view',
    title: 'spring.jpa.open-in-view',
    source: 'framework',
    section: 'Transactions',
    summary:
      'Open Session in View keeps a Hibernate session open for the whole web request, so lazy associations can be loaded while the controller result is serialized. Spring Boot turns it on by default and logs a warning. It hides where queries happen (in JSON serialization, outside any transaction) and holds a database connection until the response is written. Many teams turn it off (`false`): then everything a response needs must be loaded inside the service transaction.',
    signatures: ['spring.jpa.open-in-view=false'],
    docUrl:
      'https://docs.spring.io/spring-boot/reference/data/sql.html#data.sql.jpa-and-spring-data.open-entity-manager-in-view',
  }),
  lazyInitialization: t({
    id: 'jpa-lazy-initialization-exception',
    title: 'LazyInitializationException',
    source: 'framework',
    section: 'Transactions',
    summary:
      'Thrown when code uses a lazy association (a collection or a proxy) that was not loaded while its session was open: "failed to lazily initialize a collection of role: ... - no Session" or "could not initialize proxy - no Session". Typical cause: a controller returns entities, the transaction has already ended, and JSON serialization calls the getters. Fixes: fetch what the response needs in the query and map it to plain DTOs inside the transaction. Not fixes: EAGER mappings, re-enabling open-in-view, `hibernate.enable_lazy_load_no_trans`.',
    signatures: ['org.hibernate.LazyInitializationException'],
    docUrl: `${HIBERNATE}#fetching`,
  }),
  dtos: t({
    id: 'jpa-dto-mapping',
    title: 'Returning DTOs instead of entities',
    source: 'language',
    section: 'Mapping',
    summary:
      'A DTO is a plain object (a Java record) with exactly the fields the API returns. Mapping entities to DTOs inside the transaction makes the response independent of the session: Jackson serializes records, not Hibernate proxies, and only the associations the mapping reads are loaded. The controller then returns the DTOs.',
    example:
      'public record BookView(long id, String title, String authorName) {\n    static BookView from(Book b) {\n        return new BookView(b.getId(), b.getTitle(), b.getAuthor().getName());\n    }\n}',
  }),
  pagination: t({
    id: 'spring-data-pagination',
    title: 'Page, Pageable, PageRequest and PageImpl',
    source: 'framework',
    section: 'Pagination',
    summary:
      'A repository method that takes a `Pageable` and returns `Page<T>` runs the query with a limit and offset (and the sort of the `Pageable`), plus a count query for the total. For `@Query`, Spring Data derives the count query, or uses `countQuery` when given. `Page.getContent()`, `getTotalElements()` and `getTotalPages()` read the result. `new PageImpl<>(content, pageable, total)` builds a page from a list you assembled yourself. A query can return `Page<Long>` (ids only).',
    signatures: [
      'Page<Book> findAll(Pageable pageable)',
      '@Query(value = "select b.id from Book b", countQuery = "select count(b) from Book b")',
      'PageRequest.of(int page, int size, Sort sort)',
      'new PageImpl<>(List<T> content, Pageable pageable, long total)',
    ],
    docUrl: `${SPRING_DATA}/repositories/query-methods-details.html#repositories.special-parameters`,
  }),
  paginationOverFetch: t({
    id: 'hibernate-pagination-collection-fetch',
    title: 'Pagination and collection fetch joins',
    source: 'framework',
    section: 'Pagination',
    summary:
      'SQL `offset`/`fetch first` count rows, and a collection fetch join returns one row per element, so a page cannot simply be cut from the joined rows. Older Hibernate versions dropped the limit from the SQL, loaded every row and paged in memory (warning HHH000104, later HHH90003004): fine with 50 rows, an outage with 500,000. Hibernate 7.4, used here, pages the owners in a subquery and joins their collection to that page: `from (select ... from tickets order by id desc offset ? rows fetch first ? rows only) t left join ticket_comments c ...` (see the SQL log). `hibernate.query.fail_on_pagination_over_collection_fetch=true` makes Hibernate throw instead of paging in memory whenever it cannot page in SQL. Separately, an inner `join fetch` keeps only owners that have elements, so owners without any drop out of the page.',
    signatures: ['hibernate.query.fail_on_pagination_over_collection_fetch=true'],
    docUrl: HIBERNATE,
  }),
  multipleBags: t({
    id: 'hibernate-multiple-bag-fetch',
    title: 'MultipleBagFetchException',
    source: 'framework',
    section: 'Fetching data',
    summary:
      'A `List` mapped without an order column is a "bag" for Hibernate. Fetching two bags in one query (`left join fetch b.reviews left join fetch b.tags`, or an entity graph with both) would multiply the rows (reviews × tags per book) with no way to tell real duplicates apart, so Hibernate refuses it: `MultipleBagFetchException: cannot simultaneously fetch multiple bags`. Here it is thrown when the query runs (the request fails with 500). Options: fetch one collection per query (a second query in the same transaction initializes the other collection of the entities already loaded), `@BatchSize` on the other collection, or map both as `Set`s (then one query can fetch both, at the cost of reviews × tags rows per book). Making only one of them a `Set` is a trap: the query is accepted, but the remaining bag receives each element once per element of the other collection (a book with 3 reviews and 2 tags ends up with 6 reviews).',
    signatures: ['org.hibernate.loader.MultipleBagFetchException'],
    example:
      '// in the same @Transactional method:\nPage<Book> page = books.findPageWithReviews(pageable); // bag 1, paged\nbooks.fetchTags(page.getContent().stream().map(Book::getId).toList()); // bag 2, same instances',
    docUrl: HIBERNATE,
  }),
} as const;

/* ---------- Django ORM ---------- */

export const DJANGO_FETCH_TOPICS = {
  selectRelated: t({
    id: 'django-select-related',
    title: 'select_related: follow foreign keys in the same query',
    source: 'framework',
    section: 'Fetching data',
    summary:
      'Accessing `book.author` runs a query per book unless the author was loaded with it. `select_related("author")` joins the foreign key (and one-to-one) into the same SQL query. Works for "to-one" relations only; follow nested ones with `__` (`"author__agency"`).',
    signatures: ['QuerySet.select_related(*fields)'],
    example: 'Book.objects.select_related("author").order_by("id")',
    docUrl: django('ref/models/querysets/#select-related'),
  }),
  prefetchRelated: t({
    id: 'django-prefetch-related',
    title: 'prefetch_related: load related sets in one extra query',
    source: 'framework',
    section: 'Fetching data',
    summary:
      'For reverse foreign keys and many-to-many relations (`book.reviews.all()`), `prefetch_related("reviews")` runs one extra query for the related objects of all rows and caches them on each row. Only `.all()` uses the cache: `.filter()`, `.order_by()`, `.count()` on the related manager or `.aggregate()` start a new query per row. A `Prefetch("reviews", queryset=...)` object customizes the prefetch query.',
    signatures: ['QuerySet.prefetch_related(*lookups)', 'Prefetch(lookup, queryset=None)'],
    example:
      'books = Book.objects.prefetch_related("reviews")\nfor book in books:\n    stars = [r.stars for r in book.reviews.all()]  # no extra query',
    docUrl: django('ref/models/querysets/#prefetch-related'),
  }),
  aggregatePerRow: t({
    id: 'django-aggregate-per-row',
    title: 'Computing from prefetched rows',
    source: 'framework',
    section: 'Fetching data',
    summary:
      '`book.reviews.aggregate(Avg("stars"))` always runs a query, even when the reviews were prefetched. When the related rows are already loaded, compute in Python over `.all()`; or compute it for every row in the main query with `.annotate(...)`.',
    example:
      '# one query per book:\nbook.reviews.aggregate(total=Sum("stars"))["total"]\n# no query (uses the prefetched reviews):\nsum(r.stars for r in book.reviews.all())',
    docUrl: django('topics/db/aggregation/'),
  }),
} as const;
