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
import { HTTP_TOPICS } from '../references/http';
import { JPA_TOPICS, N_PLUS_ONE, sqlDiagnosticsTopic } from '../references/data-access';

/**
 * Lazy Loading After the Transaction: with open-in-view turned off (read-only
 * configuration), a projects API returns entities from its controller; JSON
 * serialization touches lazy associations after the session has closed and
 * every request answers 500 (LazyInitializationException). The learner maps to
 * DTOs inside a read-only service transaction and fetches what the DTOs need,
 * within a statement budget (so "touch every association in a loop" fails).
 *
 * Seed data: 24 employees, 30 projects. Project n: code PREFIX[n % 6]-(100+n),
 * n % 5 members (multiples of 5 have none), n % 4 milestones (multiples of 4
 * have none). The list is ordered by code, not by id.
 */
const dir = challengeDir(import.meta.url);

const LIST_BUDGET = 3;
const DETAIL_BUDGET = 3;
const base = 'src/main/java/com/pracstack/projects';
const controller = `${base}/web/ProjectController.java`;
const service = `${base}/service/ProjectService.java`;
const repo = `${base}/data/ProjectRepository.java`;

const lastRequest = (path: string, budget: number) =>
  http.get(`/api/_diagnostics/last-request?maxQueries=${budget}`, {
    status: 200,
    json: [json.equals('path', path), json.equals('withinBudget', true)],
  });

const person = (id: number, name: string) => ({ id, name });
const summaries = {
  p6: {
    id: 6,
    code: 'CRM-106',
    name: 'Mobile check-in',
    status: 'active',
    owner: person(7, 'Isabella Rossi'),
    memberCount: 1,
    members: [person(7, 'Isabella Rossi')],
  },
  p12: {
    id: 12,
    code: 'CRM-112',
    name: 'Contract archive',
    status: 'active',
    owner: person(13, 'Zoe Chen'),
    memberCount: 2,
    members: [person(16, 'Benjamin Davis'), person(13, 'Zoe Chen')],
  },
  p28: {
    id: 28,
    code: 'WEB-128',
    name: 'Training platform',
    status: 'on_hold',
    owner: person(21, 'Grace Murphy'),
    memberCount: 3,
    members: [person(11, 'Harper Lee'), person(8, 'Lucas Müller'), person(5, 'Mia Johnson')],
  },
  p30: {
    id: 30,
    code: 'CRM-130',
    name: 'Customer portal',
    status: 'active',
    owner: person(7, 'Isabella Rossi'),
    memberCount: 0,
    members: [],
  },
  p2: {
    id: 2,
    code: 'HR-102',
    name: 'Payroll migration',
    status: 'completed',
    owner: person(11, 'Harper Lee'),
    memberCount: 2,
    members: [person(6, 'Ethan Nguyen'), person(3, 'Sofia Garcia')],
  },
};

const detail7 = {
  id: 7,
  code: 'ERP-107',
  name: 'Supplier onboarding',
  status: 'on_hold',
  owner: person(12, 'Oliver Smith'),
  members: [person(11, 'Harper Lee'), person(8, 'Lucas Müller')],
  milestones: [
    { id: 10, title: 'Kickoff', dueOn: '2027-01-08', done: false },
    { id: 11, title: 'Design sign-off', dueOn: '2027-02-07', done: false },
    { id: 12, title: 'Beta release', dueOn: '2027-03-09', done: false },
  ],
  openMilestones: 3,
};

export const source: WebChallengeSource = {
  challenge: {
    id: 'lazy-loading-after-transaction',
    version: 1,
    title: 'Fix LazyInitializationException Without Open Session in View',
    summary:
      'After open-in-view was turned off, the projects API answers 500 on every request: JSON serialization loads lazy associations after the transaction has ended. Return DTOs mapped inside a read-only transaction, and fetch what they need in a few statements.',
    difficulty: 'medium',
    category: 'debugging',
    estimatedMinutes: 40,
    access: 'free',
    competencies: [
      'jpa',
      'spring-data-jpa',
      'spring-boot',
      'troubleshooting',
      'production-support',
    ],
    prerequisiteSkills: [],
    objectives: [
      'Read a LazyInitializationException and explain where the session ended and where the lazy association was used.',
      'Define the transaction boundary in the service with @Transactional(readOnly = true), and return DTOs instead of entities from the controller.',
      'Fetch the associations the DTOs need in the query, so the fix does not turn into an N+1 problem.',
      'Know why EAGER mappings, re-enabling open-in-view and @Transactional on the controller are not fixes.',
    ],
    learning: {
      primary: [
        'Moving the mapping from entities to response DTOs inside a read-only service transaction.',
        'Returning DTOs from the controller so serialization never touches Hibernate proxies or lazy collections.',
        'Fetching the owner and members for the list, and the details for one project, within a statement budget.',
      ],
      supporting: [
        'How Spring transactions open and close the persistence context around a service method call.',
        'Why open-in-view is turned off in many teams, and what it hid.',
        'Two List collections cannot be fetched in one query; a lazy load inside the transaction is fine for the second.',
      ],
      provided: [
        'A running Spring Boot project (Spring Data JPA, Hibernate 7, H2) with entities, seed data and the DTO records with their mapping (ProjectViews).',
        'The read-only configuration: open-in-view off, SQL diagnostics and logging.',
      ],
      extensions: [
        'Interface or constructor-expression projections that select only the needed columns.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Incident INC-6230, raised by the PMO dashboard team: "Since yesterday\'s deployment the projects API returns 500 for every request." The deployment applied architecture decision ADR-014: `spring.jpa.open-in-view=false`, because open sessions held database connections during slow JSON responses. The application log shows `HttpMessageNotWritableException: Could not write JSON: Could not initialize proxy [com.pracstack.projects.model.Employee#7] - no session`: a Hibernate `LazyInitializationException` thrown while Jackson was writing the response.',
      },
      {
        kind: 'paragraph',
        text: 'The controller returns JPA entities. Jackson serializes them after the controller method returns; with open-in-view off there is no session any more, and the first lazy association it touches fails. Open-in-view stays off (the configuration is read-only). Make the API work again by returning DTOs that are filled inside a read-only service transaction, and load what they need efficiently: the fix must not become an N+1 problem.',
      },
      { kind: 'heading', text: 'Measuring SQL statements' },
      {
        kind: 'list',
        items: [
          'Every SQL statement is printed in the Output tab, and each request ends with a summary line: `GET /api/projects ran <n> SQL statement(s)`.',
          '`GET /api/_diagnostics/last-request?maxQueries=N` returns `{ "method", "path", "queries", "maxQueries", "withinBudget" }` for the previous request (requests to `/api/_diagnostics` are not counted). In the HTTP client, send the request you want to measure, then this one, in the same run.',
          'The entities, seed data, configuration, diagnostics and the DTO records with their mapping (`ProjectViews`) are provided and read-only. You change the highlighted regions of the controller, the service and the repository.',
        ],
      },
      { kind: 'heading', text: 'The data' },
      {
        kind: 'list',
        items: [
          '30 projects (ids 1–30) with codes such as `ERP-101` or `WEB-110`; every project has an owner. Projects 5, 10, … 30 have no members; projects 4, 8, … 28 have no milestones.',
          'All associations are LAZY: `owner` (many-to-one), `members` (many-to-many, a `List`) and `milestones` (one-to-many, a `List`). The data is read-only.',
        ],
      },
      { kind: 'heading', text: 'The contract' },
      {
        kind: 'list',
        items: [
          '`GET /api/projects` returns 200 with every project ordered by code, each once: `{ "id", "code", "name", "status", "owner": { "id", "name" }, "memberCount", "members": [ { "id", "name" } ] }`, members sorted by name. A project without members has `"members": []` and `"memberCount": 0`.',
          `\`GET /api/projects\` runs at most ${LIST_BUDGET} SQL statements.`,
          '`GET /api/projects/{id}` returns 200 with `{ "id", "code", "name", "status", "owner", "members", "milestones": [ { "id", "title", "dueOn", "done" } ], "openMilestones" }`, milestones sorted by due date; `openMilestones` counts those not done. An unknown id returns 404.',
          `\`GET /api/projects/{id}\` runs at most ${DETAIL_BUDGET} SQL statements.`,
          'These are exactly the shapes of the provided records `ProjectSummary` and `ProjectDetail`; `ProjectViews.summary(project)` and `ProjectViews.detail(project)` build them.',
        ],
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox with the seed data, and tests send it real HTTP requests. Budget tests call an endpoint, then ask the diagnostics endpoint whether it stayed within its budget. Visible tests show their requests and expectations; hidden tests check more projects (without members, without milestones), the order, unknown ids and the budgets, and report only their category.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/projects',
        summary: 'Every project with its owner and members, ordered by code.',
        responses: ['200 OK with an array of project summaries'],
      },
      {
        method: 'GET',
        path: '/api/projects/7',
        summary: 'One project with owner, members and milestones.',
        responses: ['200 OK with the project', '404 Not Found'],
      },
      {
        method: 'GET',
        path: `/api/_diagnostics/last-request?maxQueries=${LIST_BUDGET}`,
        summary: 'SQL statements of the previous request (read-only diagnostics).',
        responses: ['200 OK with { method, path, queries, maxQueries, withinBudget }'],
      },
    ],
    hints: [
      'Reproduce first: both endpoints answer 500. Read the exception in the Output tab: which association, and why is there no session?',
      'A persistence context lives as long as the transaction. Everything the response needs must be read before the service method returns, and the controller should return plain records.',
      'Once it works, measure: mapping inside a transaction without fetching loads the owner and the members one project at a time.',
    ],
    visibleTests: [
      test(
        'lists-projects',
        'correctness',
        'The project list returns all 30 projects ordered by code, with owner, member count and members sorted by name',
        [
          http.get('/api/projects', {
            status: 200,
            json: [
              json.equals('length', 30),
              json.equals('0', summaries.p6),
              json.equals('1', summaries.p12),
              json.equals('29', summaries.p28),
            ],
          }),
        ],
      ),
      test(
        'list-query-budget',
        'query-budget',
        `GET /api/projects runs at most ${LIST_BUDGET} SQL statements`,
        [http.get('/api/projects', { status: 200 }), lastRequest('/api/projects', LIST_BUDGET)],
      ),
      test(
        'project-detail',
        'correctness',
        'A project returns its owner, members and milestones sorted by due date, with the open count',
        [http.get('/api/projects/7', { status: 200, json: [json.equals('', detail7)] })],
      ),
      test(
        'detail-query-budget',
        'query-budget',
        `GET /api/projects/{id} runs at most ${DETAIL_BUDGET} SQL statements`,
        [
          http.get('/api/projects/7', { status: 200 }),
          lastRequest('/api/projects/7', DETAIL_BUDGET),
        ],
      ),
    ],
  },
  hiddenTests: [
    test('list-budget', 'query-budget', 'the list stays within its budget', [
      http.get('/api/projects', { status: 200, json: [json.equals('length', 30)] }),
      lastRequest('/api/projects', LIST_BUDGET),
    ]),
    test('detail-budget', 'query-budget', 'project details stay within their budget', [
      http.get('/api/projects/4', { status: 200, json: [json.equals('id', 4)] }),
      lastRequest('/api/projects/4', DETAIL_BUDGET),
      http.get('/api/projects/30', { status: 200, json: [json.equals('id', 30)] }),
      lastRequest('/api/projects/30', DETAIL_BUDGET),
    ]),
    test('projects-without-members', 'correctness', 'projects without members are listed', [
      http.get('/api/projects', {
        status: 200,
        json: [
          json.equals('4', summaries.p30),
          json.equals('26.id', 10),
          json.equals('26.members', []),
          json.equals('26.memberCount', 0),
        ],
      }),
    ]),
    test('list-order', 'ordering', 'the list is ordered by code, each project once', [
      http.get('/api/projects', {
        status: 200,
        json: [
          json.equals('length', 30),
          json.equals('5.code', 'DATA-105'),
          json.equals('10.code', 'ERP-101'),
          json.equals('13.code', 'ERP-119'),
          json.equals('15', summaries.p2),
          json.equals('20.code', 'OPS-103'),
          json.equals('25.code', 'WEB-104'),
          json.equals('25.memberCount', 4),
        ],
      }),
    ]),
    test('detail-edge-cases', 'correctness', 'details without members or without milestones', [
      http.get('/api/projects/10', {
        status: 200,
        json: [
          json.equals('members', []),
          json.equals('owner', person(3, 'Sofia Garcia')),
          json.equals('milestones', [
            { id: 14, title: 'Kickoff', dueOn: '2027-01-11', done: true },
            { id: 15, title: 'Design sign-off', dueOn: '2027-02-10', done: false },
          ]),
          json.equals('openMilestones', 1),
        ],
      }),
      http.get('/api/projects/4', {
        status: 200,
        json: [
          json.equals('code', 'WEB-104'),
          json.equals('members.length', 4),
          json.equals('members.0', person(11, 'Harper Lee')),
          json.equals('milestones', []),
          json.equals('openMilestones', 0),
        ],
      }),
    ]),
    test('unknown-project', 'not-found', 'an unknown project returns 404', [
      http.get('/api/projects/999', { status: 404 }),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 · Spring Data JPA (Hibernate 7)',
      database: 'h2',
      editable: [controller, service, repo],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        `${base}/ProjectsApplication.java`,
        `${base}/data/SeedData.java`,
        `${base}/diagnostics/DiagnosticsController.java`,
        `${base}/diagnostics/SqlDiagnostics.java`,
        `${base}/diagnostics/SqlDiagnosticsFilter.java`,
        `${base}/diagnostics/SqlStatementCounter.java`,
      ],
      entryFile: controller,
      spring: { mainClass: 'com.pracstack.projects.ProjectsApplication', librarySet: 'jpa' },
      guide: {
        modes: ['guided', 'interview'],
        tasks: [
          {
            id: 'map-inside-transaction',
            title: 'Map to DTOs inside a read-only transaction',
            description:
              'The service returns entities and has no transaction: the repository call opens and closes its own session, so everything lazy is out of reach afterwards. Make `list()` and `find(id)` run in a read-only transaction and return `ProjectSummary` and `ProjectDetail` records built with `ProjectViews`.',
            file: service,
            region: 'service',
            acceptance: [
              '`list()` returns `List<ProjectSummary>` and `find(id)` returns `Optional<ProjectDetail>`, built while the transaction is open.',
              'No entity leaves the service.',
            ],
            concepts: ['@Transactional(readOnly = true)', 'Persistence context lifetime', 'DTOs'],
            hints: [
              'Lazy associations can only be loaded while the persistence context that loaded the entity is open. In this project that means: inside a service method with a transaction. Build the response objects there.',
              'Annotate both methods with `@Transactional(readOnly = true)` (`org.springframework.transaction.annotation`) and map with `ProjectViews::summary` and `ProjectViews::detail`. Change the return types; import the records from `ProjectViews`.',
              '`return repository.findAllByOrderByCodeAsc().stream().map(ProjectViews::summary).toList();` works but runs one query per project and per member list: the next task fixes the queries.',
            ],
            references: [
              'spring-transactional-read-only',
              'jpa-lazy-initialization-exception',
              'jpa-dto-mapping',
              'project-views',
            ],
            verifiedBy: [
              'lists-projects',
              'project-detail',
              'hidden:correctness',
              'hidden:ordering',
            ],
          },
          {
            id: 'return-dtos',
            title: 'Return the DTOs from the controller',
            description:
              "The controller methods return `List<Project>` and `ResponseEntity<Project>`. Return the service's records instead, so Jackson serializes plain data and never a Hibernate proxy or lazy collection.",
            file: controller,
            region: 'endpoints',
            acceptance: [
              "`GET /api/projects` and `GET /api/projects/{id}` answer 200 with the contract's JSON; an unknown id answers 404.",
            ],
            concepts: ['Response DTOs', 'Serialization after the controller returns'],
            hints: [
              'Jackson writes the response after the controller method has returned, outside any transaction. Whatever the controller returns must already be complete.',
              'Change the return types to `List<ProjectSummary>` and `ResponseEntity<ProjectDetail>`; `ResponseEntity.of(optional)` still answers 404 for an empty Optional.',
              'Putting `@Transactional` on the controller method is not a fix: the transaction still ends when the method returns, before Jackson runs. Keep the transaction in the service.',
            ],
            references: ['jpa-dto-mapping', 'jpa-open-in-view', 'http-404'],
            verifiedBy: [
              'lists-projects',
              'project-detail',
              'hidden:not-found',
              'hidden:correctness',
            ],
            requires: ['map-inside-transaction'],
          },
          {
            id: 'fetch-what-the-dtos-need',
            title: 'Fetch what the DTOs need',
            description:
              'Measure `GET /api/projects` after the first two tasks: one statement for the projects, then one per owner and one per member list. Add queries that fetch the owner and the members with the projects, and use them in the service. The detail also needs the milestones.',
            file: repo,
            region: 'queries',
            acceptance: [
              `\`GET /api/projects\` runs at most ${LIST_BUDGET} SQL statements; \`GET /api/projects/{id}\` at most ${DETAIL_BUDGET}.`,
              'Projects without members or without milestones are still returned, once each, ordered by code.',
            ],
            concepts: ['join fetch', 'left join fetch', 'One bag per query'],
            hints: [
              'The summary reads `owner` and `members`; the detail also reads `milestones`. Fetch the owner and the members with the projects. For the detail, the milestones can load lazily inside the transaction: that is one statement for one project, not N+1.',
              'Write `@Query` methods with `join fetch p.owner` (every project has one) and `left join fetch p.members` (some have none), ordered by code for the list and `where p.id = :id` (returning `Optional<Project>`) for the detail. Call them from the service.',
              '`members` and `milestones` are both `List`s (bags): fetching both in one query fails with MultipleBagFetchException. List: 1 statement. Detail: 1 for the project with owner and members, 1 for its milestones.',
            ],
            references: [
              'jpa-fetch-join',
              'hibernate-multiple-bag-fetch',
              'n-plus-one',
              'project-sql-diagnostics',
            ],
            verifiedBy: [
              'list-query-budget',
              'detail-query-budget',
              'hidden:query-budget',
              'hidden:correctness',
            ],
            requires: ['map-inside-transaction', 'return-dtos'],
          },
        ],
        references: [
          sqlDiagnosticsTopic('spring-boot'),
          JPA_TOPICS.lazyInitialization,
          JPA_TOPICS.transactionalReadOnly,
          JPA_TOPICS.openInView,
          JPA_TOPICS.dtos,
          JPA_TOPICS.fetchJoin,
          JPA_TOPICS.multipleBags,
          JPA_TOPICS.fetchType,
          N_PLUS_ONE,
          HTTP_TOPICS.notFound,
          {
            id: 'project-views',
            title: 'ProjectViews: the DTO records and their mapping',
            source: 'project',
            section: 'Project code',
            summary:
              "Provided, read-only. Records `PersonRef`, `ProjectSummary`, `MilestoneView`, `ProjectDetail` are the API's JSON. `summary(project)` reads the owner and the members (sorted by name); `detail(project)` also reads the milestones (sorted by due date) and counts the open ones. Both read lazy associations: call them inside the transaction.",
            signatures: [
              'static ProjectSummary summary(Project p)',
              'static ProjectDetail detail(Project p)',
            ],
          } satisfies WebReferenceTopic,
        ],
      },
    }),
  ],
};

export const mutants: readonly Mutant[] = readMutants(dir, 'spring-boot');
