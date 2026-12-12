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
import { JPA_TOPICS, N_PLUS_ONE, sqlDiagnosticsTopic } from '../references/data-access';

/**
 * Paginate with Fetch Joins: a paginated ticket list whose "remove the last
 * N+1" change fetches two List collections in one query. Hibernate refuses it
 * (MultipleBagFetchException) and every page answers 500. The learner keeps
 * the page in SQL (Hibernate 7.4 pages a collection fetch join with a
 * subquery; in-memory pagination is forbidden by the read-only
 * fail_on_pagination_over_collection_fetch setting) and loads the second
 * collection for the page in a constant number of statements, keeping page
 * contents, order and totals right.
 *
 * Seed data: 115 tickets (ids 1-115, newest = highest id). Ticket n has n % 3
 * labels and n % 4 comments, so tickets 12, 24, ... 108 have neither.
 */
const dir = challengeDir(import.meta.url);

const BUDGET = 6;
const repo = 'src/main/java/com/pracstack/tickets/data/TicketRepository.java';
const service = 'src/main/java/com/pracstack/tickets/service/TicketService.java';
const entity = 'src/main/java/com/pracstack/tickets/model/Ticket.java';

const lastRequest = (path: string) =>
  http.get(`/api/_diagnostics/last-request?maxQueries=${BUDGET}`, {
    status: 200,
    json: [json.equals('path', path), json.equals('withinBudget', true)],
  });

const ticket = {
  t115: {
    id: 115,
    title: 'Typo in welcome email (#1115)',
    status: 'resolved',
    priority: 'normal',
    labels: ['onboarding'],
    commentCount: 3,
    lastCommentBy: 'chen',
  },
  t113: {
    id: 113,
    title: '2FA code never arrives (#1113)',
    status: 'in_progress',
    priority: 'urgent',
    labels: ['bug', 'onboarding'],
    commentCount: 1,
    lastCommentBy: 'dana',
  },
  t108: {
    id: 108,
    title: 'Invoice PDF is blank (#1108)',
    status: 'open',
    priority: 'low',
    labels: [],
    commentCount: 0,
    lastCommentBy: null,
  },
  t95: {
    id: 95,
    title: 'Session expires too early (#1095)',
    status: 'resolved',
    priority: 'normal',
    labels: ['performance', 'ui'],
    commentCount: 3,
    lastCommentBy: 'chen',
  },
  t65: {
    id: 65,
    title: '2FA code never arrives (#1065)',
    status: 'in_progress',
    priority: 'urgent',
    labels: ['mobile', 'performance'],
    commentCount: 1,
    lastCommentBy: 'amara',
  },
  t1: {
    id: 1,
    title: 'Cannot reset password (#1001)',
    status: 'in_progress',
    priority: 'urgent',
    labels: ['bug'],
    commentCount: 1,
    lastCommentBy: 'ben',
  },
};

const pageNumbers = (page: number, size: number, totalPages: number) => [
  json.equals('page', page),
  json.equals('size', size),
  json.equals('totalElements', 115),
  json.equals('totalPages', totalPages),
];

export const source: WebChallengeSource = {
  challenge: {
    id: 'paginate-with-fetch-joins',
    version: 1,
    title: 'Paginate a List That Fetches Two Collections',
    summary:
      'A "fix the N+1" pull request made the paginated ticket console fail on every page with MultipleBagFetchException. Keep pagination in the database, load both collections of the page in a constant number of statements, and keep page contents, order and totals exact.',
    difficulty: 'hard',
    category: 'performance',
    estimatedMinutes: 50,
    access: 'free',
    competencies: ['jpa', 'spring-data-jpa', 'sql', 'production-support', 'troubleshooting'],
    prerequisiteSkills: [],
    objectives: [
      'Explain why Hibernate refuses to fetch two List (bag) collections in one query, and choose a fix that keeps one bag per query.',
      'Keep pagination in the database: read the SQL Hibernate 7 generates for a paged collection fetch join, and why in-memory pagination is forbidden.',
      'Load a second collection for exactly the tickets of a page, with a second query in the same transaction or with batch fetching.',
      'Keep a page correct while optimizing it: order, page contents, owners without elements, and total counts.',
    ],
    learning: {
      primary: [
        'Diagnosing MultipleBagFetchException from the application output and fixing it without giving up pagination.',
        'Loading two collections of a page of tickets in a constant number of SQL statements.',
        'Keeping a paged result exact: newest first, tickets without comments or labels, totalElements and totalPages.',
      ],
      supporting: [
        'Bags (List without an order column) versus sets, and the row product of fetching two collections.',
        'How Hibernate 7.4 pages a collection fetch join with a subquery, and the guard against paging in memory.',
        'Spring Data pagination: Page, Pageable, the derived or explicit count query.',
      ],
      provided: [
        'A running Spring Boot project (Spring Data JPA, Hibernate 7.4, H2) with entities, seed data, the controller and the JSON mapping.',
        'The read-only configuration: open-in-view off, fail_on_pagination_over_collection_fetch on, SQL diagnostics and logging.',
      ],
      extensions: [
        'Keyset (seek) pagination for very deep pages: offset pagination is the contract here.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Incident INC-5107, raised by the support team lead: "Since this morning\'s release the ticket console shows an error on every page." The release contained PR #2291, "remove the last N+1 on the ticket list". Before it, each page of 20 tickets ran 22 SQL statements: the page with its comments, the count, then the labels of each ticket one by one. The PR added a second fetch join for the labels. The application log now shows `MultipleBagFetchException: cannot simultaneously fetch multiple bags`.',
      },
      {
        kind: 'paragraph',
        text: 'Make the console work again without bringing the N+1 back: a page must load in a small, constant number of statements, paged by the database. The platform team keeps `hibernate.query.fail_on_pagination_over_collection_fetch=true` in the read-only configuration: a query that Hibernate could only page in memory (by loading every ticket) fails instead of slowly working.',
      },
      { kind: 'heading', text: 'Measuring SQL statements' },
      {
        kind: 'list',
        items: [
          'Every SQL statement is printed in the Output tab, and each request ends with a summary line: `GET /api/tickets?page=0&size=20 ran <n> SQL statement(s)`. Look at how the page query is paged: `offset ? rows fetch first ? rows only`.',
          '`GET /api/_diagnostics/last-request?maxQueries=N` returns `{ "method", "path", "queries", "maxQueries", "withinBudget" }` for the previous request (requests to `/api/_diagnostics` are not counted). In the HTTP client, send the page request, then this one, in the same run.',
          "The diagnostics, configuration, seed data, controller and JSON mapping (TicketViews) are provided and read-only. You change the highlighted regions of the repository, the service and the entity's collection mappings.",
        ],
      },
      { kind: 'heading', text: 'The data' },
      {
        kind: 'list',
        items: [
          '115 tickets, ids 1–115; a higher id is a newer ticket. Ticket n has n % 3 labels and n % 4 comments: tickets 12, 24, … 108 have neither, others have only one of the two.',
          'Both collections are `List`s: `labels` (an element collection of strings) and `comments` (entities). The data is read-only: no endpoint changes it.',
        ],
      },
      { kind: 'heading', text: 'The contract' },
      {
        kind: 'list',
        items: [
          '`GET /api/tickets?page=0&size=20` returns 200 with `{ "content": [ ... ], "page", "size", "totalElements", "totalPages" }`. Pages start at 0; `size` is 1–50 (default 20). Invalid values return 400 (the controller does it).',
          '`content` holds the tickets of that page, newest first (id descending), each exactly once: `{ "id", "title", "status", "priority", "labels": [sorted names], "commentCount", "lastCommentBy" }`. A ticket without labels has `"labels": []`; without comments, `"commentCount": 0` and `"lastCommentBy": null`.',
          '`totalElements` is the number of tickets (115) and `totalPages` the number of pages for the size. A page after the last one has an empty `content` and the same totals.',
          `A page of up to 20 tickets runs at most ${BUDGET} SQL statements.`,
        ],
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox with the seed data, and tests send it real HTTP requests. Budget tests call a page, then ask the diagnostics endpoint whether it stayed within the budget. Visible tests show their requests and expectations; hidden tests check other pages and sizes, the last and an empty page, order, totals and tickets without comments or labels, and report only their category.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/tickets?page=0&size=20',
        summary: 'One page of tickets, newest first, with labels and comment summary.',
        responses: [
          '200 OK with { content, page, size, totalElements, totalPages }',
          '400 Bad Request for an invalid page or size',
        ],
      },
      {
        method: 'GET',
        path: `/api/_diagnostics/last-request?maxQueries=${BUDGET}`,
        summary: 'SQL statements of the previous request (read-only diagnostics).',
        responses: ['200 OK with { method, path, queries, maxQueries, withinBudget }'],
      },
    ],
    hints: [
      'Reproduce first: GET /api/tickets?page=0&size=20 answers 500, and the Output tab names the exception and the two collections.',
      'Hibernate fetches at most one List (bag) per query. The other collection needs its own statement for the whole page, not one per ticket.',
      'A page is only right if its order, its contents and its totals are right: check tickets without comments, and the last page.',
    ],
    visibleTests: [
      test(
        'first-page',
        'pagination',
        'The first page returns the 20 newest tickets, newest first, with the right totals',
        [
          http.get('/api/tickets?page=0&size=20', {
            status: 200,
            json: [
              json.equals('content.length', 20),
              json.equals('content.0.id', 115),
              json.equals('content.1.id', 114),
              json.equals('content.19.id', 96),
              ...pageNumbers(0, 20, 6),
            ],
          }),
        ],
      ),
      test(
        'ticket-summaries',
        'correctness',
        'Tickets on the page have their sorted labels, comment count and last commenter, also when they have none',
        [
          http.get('/api/tickets?page=0&size=20', {
            status: 200,
            json: [
              json.equals('content.0', ticket.t115),
              json.equals('content.2', ticket.t113),
              json.equals('content.7', ticket.t108),
            ],
          }),
        ],
      ),
      test(
        'first-page-query-budget',
        'query-budget',
        `A page of 20 tickets runs at most ${BUDGET} SQL statements`,
        [
          http.get('/api/tickets?page=0&size=20', { status: 200 }),
          lastRequest('/api/tickets?page=0&size=20'),
        ],
      ),
    ],
  },
  hiddenTests: [
    test('second-page', 'ordering', 'the second page continues newest first', [
      http.get('/api/tickets?page=1&size=20', {
        status: 200,
        json: [
          json.equals('content.length', 20),
          json.equals('content.0', ticket.t95),
          json.equals('content.10.id', 85),
          json.equals('content.18.id', 77),
          json.equals('content.19.id', 76),
          ...pageNumbers(1, 20, 6),
        ],
      }),
    ]),
    test('last-page', 'pagination', 'the last page is partial and ends with the oldest ticket', [
      http.get('/api/tickets?page=5&size=20', {
        status: 200,
        json: [
          json.equals('content.length', 15),
          json.equals('content.0.id', 15),
          json.equals('content.14', ticket.t1),
          ...pageNumbers(5, 20, 6),
        ],
      }),
    ]),
    test('other-size', 'pagination', 'another page size pages the same list', [
      http.get('/api/tickets?page=1&size=50', {
        status: 200,
        json: [
          json.equals('content.length', 50),
          json.equals('content.0', ticket.t65),
          json.equals('content.49.id', 16),
          ...pageNumbers(1, 50, 3),
        ],
      }),
    ]),
    test('empty-page', 'pagination', 'a page after the last one is empty with the same totals', [
      http.get('/api/tickets?page=9&size=20', {
        status: 200,
        json: [json.equals('content', []), ...pageNumbers(9, 20, 6)],
      }),
    ]),
    test(
      'tickets-without-details',
      'correctness',
      'tickets without comments or labels stay on their page',
      [
        http.get('/api/tickets?page=0&size=20', {
          status: 200,
          json: [
            json.equals('content.7', ticket.t108),
            json.equals('content.15.id', 100),
            json.equals('content.15.labels', ['mobile']),
            json.equals('content.15.commentCount', 0),
            json.equals('content.19.id', 96),
            json.equals('content.19.labels', []),
            json.equals('totalElements', 115),
          ],
        }),
      ],
    ),
    test('page-budget', 'query-budget', 'other pages stay within the budget', [
      http.get('/api/tickets?page=2&size=20', {
        status: 200,
        json: [json.equals('content.0.id', 75)],
      }),
      lastRequest('/api/tickets?page=2&size=20'),
      http.get('/api/tickets?page=5&size=20', { status: 200 }),
      lastRequest('/api/tickets?page=5&size=20'),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 · Spring Data JPA (Hibernate 7.4)',
      database: 'h2',
      editable: [repo, service, entity],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/tickets/TicketsApplication.java',
        'src/main/java/com/pracstack/tickets/data/SeedData.java',
        'src/main/java/com/pracstack/tickets/diagnostics/DiagnosticsController.java',
        'src/main/java/com/pracstack/tickets/diagnostics/SqlDiagnostics.java',
        'src/main/java/com/pracstack/tickets/diagnostics/SqlDiagnosticsFilter.java',
        'src/main/java/com/pracstack/tickets/diagnostics/SqlStatementCounter.java',
      ],
      entryFile: repo,
      spring: { mainClass: 'com.pracstack.tickets.TicketsApplication', librarySet: 'jpa' },
      guide: {
        modes: ['guided', 'interview'],
        tasks: [
          {
            id: 'page-loads-again',
            title: 'Make the page load again: one bag per query',
            description:
              'Send `GET /api/tickets?page=0&size=20`: 500, and the Output tab shows `MultipleBagFetchException` naming `comments` and `labels`. Change `findPageWithDetails` so the paged query fetches at most one of the two `List` collections. Keep the paging in this query: the database must still apply the offset and the limit.',
            file: repo,
            region: 'queries',
            acceptance: [
              'Every page answers 200 with the right tickets, newest first, and the right totals.',
              'Tickets without comments (or labels) are still on their page.',
            ],
            concepts: [
              'MultipleBagFetchException',
              'Bags versus sets',
              'left join fetch with Pageable',
            ],
            hints: [
              'Fetching two bags in one query would multiply the rows (comments × labels per ticket), so Hibernate refuses. One bag per query is fine, paginated or not: read the SQL of the paged query in the Output tab and find the subquery that pages the tickets.',
              'Keep `left join fetch t.comments` in the paged `@Query` and remove the labels fetch (rename the method if you like, and the call in TicketService). Keep `countQuery`: a plain `select count(t) from Ticket t` counts tickets, not joined rows.',
              'Use `left join fetch`, not `join fetch`: an inner join keeps only tickets that have comments, and tickets 108, 96, … would disappear from their page while the total still counts them. The labels are lazy again now: the next task loads them.',
            ],
            references: [
              'hibernate-multiple-bag-fetch',
              'hibernate-pagination-collection-fetch',
              'spring-data-pagination',
              'jpa-fetch-join',
            ],
            verifiedBy: [
              'first-page',
              'ticket-summaries',
              'hidden:pagination',
              'hidden:ordering',
              'hidden:correctness',
            ],
          },
          {
            id: 'labels-for-the-page',
            title: 'Load the labels of the whole page in one statement',
            description:
              'With one bag fetched, the page works but runs 22 statements again: one `select ... from ticket_labels where ticket_id=?` per ticket. Load the labels of all tickets of the page at once, inside this read-only transaction, before the page is mapped.',
            file: service,
            region: 'list',
            acceptance: [
              `A page of 20 tickets runs at most ${BUDGET} SQL statements.`,
              'Page contents, order and totals are unchanged.',
            ],
            concepts: ['A second fetch query in the same persistence context', 'Batch fetching'],
            hints: [
              'Hibernate keeps one instance per ticket in the transaction. A second query that fetches the labels of the same tickets initializes the labels of those instances: the page you already hold then has both collections.',
              'Add a repository method like `@Query("select t from Ticket t left join fetch t.labels where t.id in :ids") List<Ticket> fetchLabels(Collection<Long> ids)` and call it here with the ids of `tickets.getContent()`. Alternatively, put `@BatchSize` on `labels` in Ticket.java (next task) and change nothing here.',
              'Call it only when the page has content (`tickets.hasContent()`), then map as before: `TicketPage.of(tickets.map(TicketViews::summary))`. Expect 3 statements: the page with comments, the count, the labels.',
            ],
            references: [
              'hibernate-multiple-bag-fetch',
              'hibernate-batch-size',
              'n-plus-one',
              'project-sql-diagnostics',
            ],
            verifiedBy: [
              'first-page-query-budget',
              'first-page',
              'hidden:query-budget',
              'hidden:pagination',
            ],
            requires: ['page-loads-again'],
          },
          {
            id: 'collection-mappings',
            title: 'Know the mapping alternatives',
            description:
              'The two collections are mapped here. You can leave this region as it is if the service loads the labels with a query. The mapping alternatives: `@BatchSize` on a collection (Hibernate loads it for many tickets per statement), or `Set`s instead of `List`s (no longer bags, so one query can fetch both, at the cost of comments × labels rows per ticket). EAGER is not one of them, and neither is changing only one of the two to a `Set`.',
            file: entity,
            region: 'associations',
            acceptance: [
              `Whatever you choose, a page of 20 runs at most ${BUDGET} statements and returns the same JSON.`,
            ],
            concepts: ['@BatchSize', 'List (bag) versus Set', 'FetchType'],
            hints: [
              'A mapping change affects every query that loads tickets, not just this page. A query-level fix is more local; a mapping-level one is less code. Both are fine here.',
              '`@BatchSize(size = 50)` from `org.hibernate.annotations` on `labels` loads the labels of up to 50 tickets per statement when the first one is used. If you try sets: changing only `labels` to a `Set` makes Hibernate accept both fetch joins, but `comments` is still a bag and receives every comment once per label (ticket 95: 6 comments instead of 3). Both would have to be sets.',
              'Measure each option: `@BatchSize` on `labels` with the comments fetched gives 3 statements for a page of 20.',
            ],
            references: ['hibernate-batch-size', 'hibernate-multiple-bag-fetch', 'jpa-fetch-type'],
            verifiedBy: ['first-page-query-budget', 'hidden:query-budget'],
            requires: ['page-loads-again'],
          },
        ],
        references: [
          sqlDiagnosticsTopic('spring-boot'),
          JPA_TOPICS.multipleBags,
          JPA_TOPICS.paginationOverFetch,
          JPA_TOPICS.pagination,
          JPA_TOPICS.fetchJoin,
          JPA_TOPICS.batchSize,
          JPA_TOPICS.fetchType,
          N_PLUS_ONE,
          {
            id: 'project-ticket-views',
            title: 'TicketViews: TicketSummary and TicketPage',
            source: 'project',
            section: 'Project code',
            summary:
              'Provided JSON mapping. `TicketViews.summary(ticket)` reads both collections (labels sorted, comment count, author of the highest comment id). `TicketPage.of(page)` takes a mapped `Page<TicketSummary>`; `TicketPage.of(pageOfIds, content)` takes the numbers of any page and a content list you assembled (keep the page order).',
            signatures: [
              'static TicketSummary summary(Ticket t)',
              'static TicketPage of(Page<TicketSummary> page)',
              'static TicketPage of(Page<?> page, List<TicketSummary> content)',
            ],
          } satisfies WebReferenceTopic,
        ],
      },
    }),
  ],
};

export const mutants: readonly Mutant[] = readMutants(dir, 'spring-boot');
