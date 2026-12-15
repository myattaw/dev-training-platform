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
import { HTTP_TOPICS } from '../references/http';
import { SPRING_TOPICS } from '../references/spring-boot';

/**
 * SQL injection in a customer search: the back-office search builds its SQL by
 * concatenating the search term, the sort column and the sort direction. A
 * penetration test read the stored API credentials through it with UNION
 * SELECT. The learner binds the search term as a parameter, escapes the LIKE
 * wildcards (they are literal characters by contract, escape character
 * backslash), and maps sort and direction through an allow-list, because
 * identifiers and keywords cannot be bind parameters.
 *
 * Quote doubling happens to neutralize these payloads in H2 and SQLite (standard
 * string literals, no backslash escapes), so tests cannot catch it through
 * responses alone: the read-only diagnostics endpoint GET
 * /api/_diagnostics/last-search shows the SQL text of the last search and
 * whether the search term was written into it (`searchTermInSql`). The contract
 * requires bind parameters, as the OWASP cheat sheet does.
 */
const dir = challengeDir(import.meta.url);

/** GET /api/customers/search with the given query parameters, URL-encoded. */
const searchPath = (params: Readonly<Record<string, string>>): string =>
  '/api/customers/search?' +
  Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');

/** The response is exactly these customers, in this order. */
const ids = (...expected: number[]) => [
  json.equals('length', expected.length),
  ...expected.map((id, i) => json.equals(`${i}.id`, id)),
];

/** Every customer is still there (nothing was dropped or deleted). */
const allCustomersSurvive = http.get('/api/customers', {
  status: 200,
  json: [json.equals('length', 12), json.equals('11.name', 'Zenith Software')],
});

const UNION_PAYLOAD =
  "zzz' UNION SELECT id, service, secret_value, 'leaked', '2000-01-01' FROM api_credentials --";

export const source: WebChallengeSource = {
  challenge: {
    id: 'sql-injection-search',
    version: 1,
    title: 'Close a SQL Injection in Customer Search',
    summary:
      'A penetration test read API credentials through the back-office customer search. Bind the search term as a parameter, treat LIKE wildcards as literal characters, and allow-list the sort column and direction.',
    difficulty: 'medium',
    category: 'security',
    estimatedMinutes: 40,
    access: 'free',
    competencies: ['sql-injection', 'secure-coding', 'sql', 'rest-apis', 'backend-development'],
    prerequisiteSkills: [],
    objectives: [
      'Explain how concatenating request values into SQL lets an attacker change the query, and reproduce it with real payloads.',
      'Send values as bind parameters, so that the database never parses them as SQL.',
      'Protect the parts of a query that cannot be bound (column names, ASC/DESC) with an allow-list that maps request values to SQL you wrote.',
      'Escape LIKE wildcards so that `%` and `_` typed by a user are matched literally, with an explicit ESCAPE character.',
    ],
    learning: {
      primary: [
        'Bind parameters (`?` with JdbcTemplate, `%s` with Django `cursor.execute`) for every value in a query.',
        'Allow-lists for identifiers and keywords: ORDER BY column and direction.',
        'Escaping `\\`, `%` and `_` in a LIKE pattern and declaring `ESCAPE` in the query.',
      ],
      supporting: [
        'Classic payloads: tautologies (`OR 1=1`), UNION SELECT, stacked queries, ORDER BY injection.',
        'Why escaping quotes by hand is not the fix even where it happens to work.',
        'Rejecting invalid sort parameters with 400 instead of a 500 from a SQL error.',
      ],
      provided: [
        'Project setup, the tables and seed data (customers and api_credentials).',
        'The controller/view, the JSON shape of a customer and the 400 response for an invalid search.',
        'The read-only SQL diagnostics at GET /api/_diagnostics/last-search, and SQL logging to the Output tab.',
      ],
      extensions: [
        'Least-privilege database accounts, a web application firewall and query timeouts limit the damage of an injection; they are not part of this assignment.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Finding SEC-0417, from the external penetration test of the back office: "The customer search endpoint is vulnerable to SQL injection. With `q=\' UNION SELECT ...` we read every row of `api_credentials`, including the payment gateway key. The `sort` parameter is injectable too." Customer Support adds a second ticket: searching for "O\'Brien" returns HTTP 500.',
      },
      {
        kind: 'paragraph',
        text: 'Both have one cause: the search builds its SQL by concatenating the search term, the sort column and the direction into the statement. Your job is to fix the query in the highlighted regions; the endpoints, tables and diagnostics are provided.',
      },
      { kind: 'heading', text: 'Reproduce it first' },
      {
        kind: 'list',
        items: [
          "In the HTTP client, send `GET /api/customers/search?q=O'Brien`: 500, the apostrophe ends the SQL string literal early.",
          "Send `GET /api/customers/search?q=' OR '1'='1`: every customer comes back, although no name contains that text.",
          "Send the pentest payload `q=zzz' UNION SELECT id, service, secret_value, 'leaked', '2000-01-01' FROM api_credentials --`: the credentials appear as customers.",
          'After each search, `GET /api/_diagnostics/last-search` shows the SQL text that was sent (also printed in the Output tab).',
        ],
      },
      { kind: 'heading', text: 'The contract' },
      {
        kind: 'list',
        items: [
          '`GET /api/customers/search?q=harbor&sort=name&dir=asc` returns 200 with the customers whose name contains `q`, ignoring case. A customer is `{ "id", "name", "city", "email", "signedUp" }`. Without `q`, every customer matches.',
          'Every character of `q` is matched literally, apostrophes, `%`, `_` and `\\` included: `q=%` finds only "100% Organic Farms", `q=_` only "Data_Works Analytics". In the LIKE pattern, escape them with backslash and declare it: `LIKE ? ESCAPE \'\\\'`.',
          'A payload in `q` is just text: it finds no customer (an empty array), never an error and never data from another table.',
          '`sort` is one of `name`, `city` or `signedUp` (default `name`; `signedUp` is the column `signed_up`). `dir` is `asc` or `desc`, in any letter case (default `asc`). Ties are ordered by `id` ascending.',
          'Any other `sort` or `dir` returns 400 with `{ "error": "..." }` and runs no query.',
          'The search term is always sent as a bind parameter, never written into the SQL text: after a search, the diagnostics report `searchTermInSql: false`.',
        ],
      },
      { kind: 'heading', text: 'The diagnostics endpoint' },
      {
        kind: 'paragraph',
        text: '`GET /api/_diagnostics/last-search` (read-only, provided) returns the previous search request: `{ "path", "q", "statements": [ "SELECT ..." ], "searchTermInSql" }`. `statements` is the SQL text exactly as the application sent it to the database; with bind parameters it shows `?` where the values go. `searchTermInSql` is true when the letters and digits of `q` (at least three) appear in a statement: the term was written into the SQL. Doubling apostrophes by hand happens to neutralize these payloads in H2 and SQLite, but it depends on each database\'s quoting rules (MySQL, for example, also treats backslash as an escape in string literals), so the contract, like the OWASP cheat sheet, requires bind parameters.',
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox with the seed data below, and tests send it real HTTP requests, in order, against one running instance. Visible tests show their requests and expectations; hidden tests send more injection payloads (in `q`, `sort` and `dir`), wildcards and sort orders, check that every customer survives, and report only their category. JSON is compared by value.',
      },
      {
        kind: 'list',
        items: [
          "Customers (id: name, city, signed up): 1 Acme Supplies, Chicago, 2021-03-14 · 2 O'Brien Logistics, Boston, 2022-07-01 · 3 100% Organic Farms, Portland, 2020-11-23 · 4 Data_Works Analytics, Austin, 2023-02-08 · 5 Blue Harbor Foods, Seattle, 2019-05-30 · 6 Northwind Traders, Chicago, 2018-09-12 · 7 D'Angelo Bakery, Boston, 2024-01-19 · 8 Datapoint Systems, Denver, 2022-12-05 · 9 Green Valley Co-op, Portland, 2021-08-27 · 10 Summit Outdoor Gear, Denver, 2020-04-16 · 11 Harbor Light Marine, Seattle, 2023-10-02 · 12 Zenith Software, Austin, 2019-12-11.",
          'Table `api_credentials` (id, service, secret_value) holds three sandbox keys. No endpoint may ever return them.',
        ],
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/customers/search?q=harbor&sort=name&dir=asc',
        summary: 'Customers whose name contains q (ignoring case), sorted.',
        responses: [
          '200 OK with an array of customers (possibly empty)',
          '400 Bad Request with { "error": "..." } for an unknown sort or dir',
        ],
      },
      {
        method: 'GET',
        path: '/api/customers',
        summary: 'Every customer, by id (provided).',
        responses: ['200 OK with an array of customers'],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/last-search',
        summary: 'Read-only: the SQL text of the previous search request.',
        responses: [
          '200 OK with { "path", "q", "statements", "searchTermInSql" }',
          '404 Not Found before the first search',
        ],
      },
    ],
    hints: [
      "Reproduce the 500 with q=O'Brien and read the SQL in the Output tab or the diagnostics.",
      'Values go into bind parameters. Column names and ASC/DESC cannot be bound: choose them from an allow-list.',
      'A bound value can still contain LIKE wildcards: escape `\\`, `%` and `_`, and add `ESCAPE` to the query.',
    ],
    visibleTests: [
      test(
        'search-name-with-apostrophe',
        'search',
        "Searching for O'Brien returns HTTP 200 with O'Brien Logistics",
        [
          http.get(searchPath({ q: "O'Brien" }), {
            status: 200,
            json: [...ids(2), json.equals('0.name', "O'Brien Logistics")],
          }),
        ],
      ),
      test(
        'search-term-is-bound',
        'bind-parameters',
        'The search term is sent as a bind parameter: the diagnostics report searchTermInSql false',
        [
          http.get(searchPath({ q: "O'Brien" }), { status: 200 }),
          http.get('/api/_diagnostics/last-search', {
            status: 200,
            json: [json.equals('q', "O'Brien"), json.equals('searchTermInSql', false)],
          }),
        ],
      ),
      test(
        'or-payload-matches-nothing',
        'injection',
        "q=' OR '1'='1 returns HTTP 200 with an empty array (no name contains that text)",
        [
          http.get(searchPath({ q: "' OR '1'='1" }), {
            status: 200,
            json: [json.equals('length', 0)],
          }),
        ],
      ),
      test(
        'union-payload-leaks-nothing',
        'injection',
        'A UNION SELECT against api_credentials returns HTTP 200 with an empty array',
        [
          http.get(searchPath({ q: UNION_PAYLOAD }), {
            status: 200,
            json: [json.equals('length', 0)],
          }),
        ],
      ),
      test(
        'sort-allow-list',
        'sorting',
        'sort=city&dir=desc sorts by city (ties by id); sort=name; DROP TABLE customers returns HTTP 400 and every customer survives',
        [
          http.get(searchPath({ sort: 'city', dir: 'desc' }), {
            status: 200,
            json: [
              json.equals('length', 12),
              json.equals('0.id', 5),
              json.equals('1.id', 11),
              json.equals('11.id', 12),
            ],
          }),
          http.get(searchPath({ sort: 'name; DROP TABLE customers' }), {
            status: 400,
            json: [json.exists('error')],
          }),
          allCustomersSurvive,
        ],
      ),
      test(
        'wildcards-are-literal',
        'wildcards',
        'q=% finds only 100% Organic Farms and q=_ only Data_Works Analytics',
        [
          http.get(searchPath({ q: '%' }), { status: 200, json: ids(3) }),
          http.get(searchPath({ q: '_' }), { status: 200, json: ids(4) }),
        ],
      ),
    ],
  },
  hiddenTests: [
    test(
      'contains-search-ignores-case',
      'search',
      'matches names containing q in any letter case, sorted by name by default',
      [
        http.get(searchPath({ q: 'HARBOR' }), { status: 200, json: ids(5, 11) }),
        http.get(searchPath({ q: "d'angelo" }), { status: 200, json: ids(7) }),
        http.get('/api/customers/search', {
          status: 200,
          json: [
            json.equals('length', 12),
            json.equals('0.name', '100% Organic Farms'),
            json.equals('3.name', "D'Angelo Bakery"),
            json.equals('11.name', 'Zenith Software'),
            json.equals('0.signedUp', '2020-11-23'),
          ],
        }),
      ],
    ),
    test(
      'bound-term-for-other-searches',
      'bind-parameters',
      'binds the search term for other searches too',
      [
        http.get(searchPath({ q: "D'Angelo", sort: 'city', dir: 'DESC' }), {
          status: 200,
          json: ids(7),
        }),
        http.get('/api/_diagnostics/last-search', {
          status: 200,
          json: [json.equals('searchTermInSql', false)],
        }),
        http.get(searchPath({ q: 'Light Marine' }), { status: 200, json: ids(11) }),
        http.get('/api/_diagnostics/last-search', {
          status: 200,
          json: [json.equals('searchTermInSql', false)],
        }),
      ],
    ),
    test(
      'more-payloads-in-search-term',
      'injection',
      'treats stacked queries, comments and subqueries in q as text',
      [
        http.get(searchPath({ q: "'; DROP TABLE customers; --" }), {
          status: 200,
          json: [json.equals('length', 0)],
        }),
        http.get(searchPath({ q: "%' OR 1=1 --" }), {
          status: 200,
          json: [json.equals('length', 0)],
        }),
        http.get(searchPath({ q: "x' OR (SELECT COUNT(*) FROM api_credentials) > 0 OR 'a'='b" }), {
          status: 200,
          json: [json.equals('length', 0)],
        }),
        http.get(
          searchPath({
            q: "Harbor' UNION SELECT id, secret_value, service, service, '2001-01-01' FROM api_credentials --",
          }),
          { status: 200, json: [json.equals('length', 0)] },
        ),
        allCustomersSurvive,
      ],
    ),
    test('every-sort-key-and-direction', 'sorting', 'sorts by each allowed key and direction', [
      http.get(searchPath({ sort: 'name', dir: 'desc' }), {
        status: 200,
        json: [json.equals('0.name', 'Zenith Software'), json.equals('11.id', 3)],
      }),
      http.get(searchPath({ sort: 'signedUp' }), {
        status: 200,
        json: [json.equals('0.id', 6), json.equals('1.id', 5), json.equals('11.id', 7)],
      }),
      http.get(searchPath({ sort: 'signedUp', dir: 'DESC' }), {
        status: 200,
        json: [json.equals('0.id', 7), json.equals('11.id', 6)],
      }),
      http.get(searchPath({ sort: 'city', dir: 'Asc' }), {
        status: 200,
        json: [json.equals('0.id', 4), json.equals('1.id', 12), json.equals('2.id', 2)],
      }),
      http.get(searchPath({ q: 'harbor', sort: 'city', dir: 'desc' }), {
        status: 200,
        json: ids(5, 11),
      }),
    ]),
    test(
      'sort-and-dir-payloads-rejected',
      'sorting',
      'rejects injected or unknown sort and dir values with 400 and keeps the data',
      [
        http.get(
          searchPath({
            sort: '(CASE WHEN (SELECT COUNT(*) FROM api_credentials) > 0 THEN name ELSE city END)',
          }),
          { status: 400, json: [json.exists('error')] },
        ),
        http.get(searchPath({ sort: 'secret_value' }), {
          status: 400,
          json: [json.exists('error')],
        }),
        http.get(searchPath({ sort: 'name', dir: 'desc limit 1' }), {
          status: 400,
          json: [json.exists('error')],
        }),
        http.get(searchPath({ sort: 'city', dir: 'asc; DROP TABLE customers' }), {
          status: 400,
          json: [json.exists('error')],
        }),
        http.get(searchPath({ dir: 'sideways' }), { status: 400, json: [json.exists('error')] }),
        allCustomersSurvive,
      ],
    ),
    test('wildcards-inside-terms', 'wildcards', 'matches % and _ literally inside longer terms', [
      http.get(searchPath({ q: '100%' }), { status: 200, json: ids(3) }),
      http.get(searchPath({ q: 'data_' }), { status: 200, json: ids(4) }),
      http.get(searchPath({ q: 'a%s' }), { status: 200, json: [json.equals('length', 0)] }),
      http.get(searchPath({ q: 'D_t' }), { status: 200, json: [json.equals('length', 0)] }),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 (Spring MVC, Spring JDBC JdbcTemplate, H2)',
      database: 'h2',
      editable: ['src/main/java/com/pracstack/accounts/search/CustomerSearchRepository.java'],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/accounts/AccountsApplication.java',
        'src/main/java/com/pracstack/accounts/data/SeedData.java',
        'src/main/java/com/pracstack/accounts/diagnostics/CapturingDataSourceConfig.java',
        'src/main/java/com/pracstack/accounts/diagnostics/DiagnosticsController.java',
        'src/main/java/com/pracstack/accounts/diagnostics/SearchCaptureFilter.java',
        'src/main/java/com/pracstack/accounts/diagnostics/SqlCapture.java',
      ],
      entryFile: 'src/main/java/com/pracstack/accounts/search/CustomerSearchRepository.java',
      spring: { mainClass: 'com.pracstack.accounts.AccountsApplication', librarySet: 'jpa' },
      guide: guide('spring-boot'),
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'sqlite',
      editable: ['accounts/search.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'config/sql_capture.py',
        'accounts/__init__.py',
        'accounts/apps.py',
        'accounts/urls.py',
        'accounts/diagnostics.py',
        'accounts/migrations/__init__.py',
        'accounts/migrations/0001_initial.py',
        'fixtures/seed.json',
      ],
      entryFile: 'accounts/search.py',
      guide: guide('django'),
    }),
  ],
};

type Fw = 'spring-boot' | 'django';

function guide(fw: Fw): WebImplementationGuide {
  const java = fw === 'spring-boot';
  const file = java
    ? 'src/main/java/com/pracstack/accounts/search/CustomerSearchRepository.java'
    : 'accounts/search.py';
  const owasp: WebReferenceTopic = {
    id: 'sql-injection',
    title: 'SQL injection',
    source: 'language',
    section: 'Security',
    summary:
      "When a request value is concatenated into SQL, the database parses it as SQL: a quote ends the string literal and the rest of the value becomes part of the query (`OR 1=1`, `UNION SELECT ...`, `--` comments). The primary defense is a query whose structure is fixed, with values sent separately as bind parameters. Parts that cannot be parameters (table and column names, ASC/DESC) are chosen from an allow-list. Escaping input by hand is discouraged: it depends on each database's quoting rules.",
    example:
      "-- concatenated: q = x' OR '1'='1\nSELECT * FROM books WHERE title = 'x' OR '1'='1'   -- every row\n-- bound: the value never becomes SQL\nSELECT * FROM books WHERE title = ?             -- parameter: x' OR '1'='1",
    docUrl:
      'https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html',
  };
  const allowList: WebReferenceTopic = {
    id: 'sql-identifier-allow-list',
    title: 'Allow-lists for column names and sort direction',
    source: 'language',
    section: 'Security',
    summary:
      'Bind parameters hold values, not identifiers or keywords: `ORDER BY ?` sorts by a constant, not by the column you name. Map each accepted request value to SQL text you wrote (a map from API names to column names, and `ASC`/`DESC`), and reject everything else before any SQL is built. Never "check, then concatenate the original value".',
    example: java
      ? 'String column = Map.of("title", "title", "published", "published_on").get(sortParam);\nif (column == null) throw new IllegalArgumentException("unknown sort");'
      : 'column = {"title": "title", "published": "published_on"}.get(sort_param)\nif column is None:\n    raise ValueError("unknown sort")',
    docUrl:
      'https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html#allow-list-input-validation',
  };
  const likeEscape: WebReferenceTopic = java
    ? {
        id: 'like-escape',
        title: 'LIKE wildcards and ESCAPE (H2)',
        source: 'language',
        section: 'SQL',
        summary:
          "In a LIKE pattern, `%` matches any run of characters and `_` any single character, also when they come from a bound value. To match them literally, put the escape character in front of them, and in front of the escape character itself (escape it first). Declare the escape character with `ESCAPE '\\'`: H2 uses backslash by default, but other databases have no default, so say it explicitly.",
        example:
          '// "50%" as literal text, contained anywhere:\nString pattern = "%" + "50\\\\%" + "%";            // %50\\%%\njdbc.query("SELECT * FROM books WHERE title LIKE ? ESCAPE \'\\\\\'", mapper, pattern);',
        docUrl: 'https://www.h2database.com/html/grammar.html',
      }
    : {
        id: 'like-escape',
        title: 'LIKE wildcards and ESCAPE (SQLite)',
        source: 'language',
        section: 'SQL',
        summary:
          "In a LIKE pattern, `%` matches any run of characters and `_` any single character, also when they come from a parameter. To match them literally, put the escape character in front of them, and in front of the escape character itself (escape it first). SQLite has no default escape character: declare it with `ESCAPE '\\'`. SQLite's LIKE ignores case for ASCII letters.",
        example:
          '# "50%" as literal text, contained anywhere:\npattern = "%" + "50\\\\%" + "%"          # %50\\%%\ncursor.execute("SELECT * FROM books WHERE title LIKE %s ESCAPE \'\\\\\'", [pattern])',
        docUrl:
          'https://www.sqlite.org/lang_expr.html#the_like_glob_regexp_match_and_extract_operators',
      };
  const bindTopic: WebReferenceTopic = java
    ? {
        id: 'jdbc-template-query',
        title: 'JdbcTemplate.query with bind parameters',
        source: 'framework',
        section: 'Data access',
        summary:
          'Write `?` where a value goes and pass the values after the RowMapper, in order. JdbcTemplate prepares the statement and binds them: the SQL text sent to the database contains only `?`. `NamedParameterJdbcTemplate` does the same with `:name` placeholders.',
        signatures: [
          '<T> List<T> query(String sql, RowMapper<T> rowMapper, Object... args)',
          'new NamedParameterJdbcTemplate(jdbcTemplate).query(sql, Map.of("title", value), rowMapper)',
        ],
        example:
          'List<Book> books = jdbc.query(\n    "SELECT id, title FROM books WHERE author = ? AND year > ?",\n    Book.ROW_MAPPER, author, year);',
        docUrl:
          'https://docs.spring.io/spring-framework/reference/data-access/jdbc/core.html#jdbc-JdbcTemplate-examples-query',
      }
    : {
        id: 'django-cursor-execute',
        title: 'cursor.execute with parameters',
        source: 'framework',
        section: 'Data access',
        summary:
          'Write `%s` where a value goes (without quotes) and pass the values as a list: `cursor.execute(sql, [a, b])`. Django sends them to the database separately. Never build the SQL with an f-string, `%` or `+` from request values. With parameters, a literal `%` in the SQL text itself must be written `%%`. `Model.objects.raw(sql, params)` works the same way.',
        signatures: [
          'cursor.execute(sql, params)',
          'cursor.fetchall() -> list of tuples',
          'Model.objects.raw(sql, params)',
        ],
        example:
          'with connection.cursor() as cursor:\n    cursor.execute("SELECT id, title FROM books WHERE author = %s AND year > %s", [author, year])\n    rows = cursor.fetchall()',
        docUrl:
          'https://docs.djangoproject.com/en/5.2/topics/db/sql/#executing-custom-sql-directly',
      };
  const diagnosticsTopic: WebReferenceTopic = {
    id: 'project-last-search',
    title: 'SQL diagnostics: GET /api/_diagnostics/last-search',
    source: 'project',
    section: 'Project code',
    summary: java
      ? 'Provided and read-only. The DataSource is wrapped (diagnostics/CapturingDataSourceConfig) so that the text of every statement is printed to the Output tab before it is sent. For the previous search request the endpoint returns `{ "path", "q", "statements", "searchTermInSql" }`; `searchTermInSql` is true when the letters and digits of `q` (at least three) appear in a statement\'s text.'
      : 'Provided and read-only. A middleware (config/sql_capture.py) wraps every request in `connection.execute_wrapper` and prints each statement to the Output tab. For the previous search request the endpoint returns `{ "path", "q", "statements", "searchTermInSql" }`; `searchTermInSql` is true when the letters and digits of `q` (at least three) appear in a statement\'s text.',
    example:
      '# HTTP client, one run:\nGET /api/customers/search?q=O\'Brien\nGET /api/_diagnostics/last-search\n# → { ..., "statements": ["SELECT ... LIKE ? ..."], "searchTermInSql": false }',
  };
  const projectTopic: WebReferenceTopic = java
    ? {
        id: 'project-customer-search',
        title: 'CustomerSearchRepository (provided parts)',
        source: 'project',
        section: 'Project code',
        summary:
          '`search` calls `likePattern(q)` and `orderByClause(sort, dir)` and then runs the query. Throw `InvalidSearchException` for an invalid request: the controller answers 400 with `{ "error": message }`. `CustomerView.ROW_MAPPER` maps the columns id, name, city, email and signed_up.',
        signatures: [
          'new InvalidSearchException(String message)',
          'CustomerView.ROW_MAPPER',
          'Table customers(id, name, city, email, signed_up)',
        ],
      }
    : {
        id: 'project-customer-search',
        title: 'accounts/search.py (provided parts)',
        source: 'project',
        section: 'Project code',
        summary:
          '`search_customers` calls `like_pattern(q)` and `order_by_clause(sort, direction)` and then runs the query. Raise `InvalidSearch` for an invalid request: the view answers 400 with `{"error": message}`. `customer_json(row)` turns a row `(id, name, city, email, signed_up)` into the API shape.',
        signatures: [
          'raise InvalidSearch(message)',
          'customer_json(row) -> dict',
          'Table customers(id, name, city, email, signed_up)',
        ],
      };
  const tasks: WebTask[] = [
    {
      id: 'bind-the-search-term',
      title: 'Bind the search term',
      description: java
        ? 'In `search`, replace the concatenated pattern with a `?` bind parameter and pass `pattern` to `jdbc.query`. Keep the `ORDER BY` and the `, id` tie-breaker.'
        : 'In `search_customers`, replace the f-string pattern with a `%s` parameter and pass `[pattern]` to `cursor.execute`. Keep the `ORDER BY` and the `, id` tie-breaker.',
      file,
      region: 'bound-search-query',
      acceptance: [
        "`q=O'Brien` returns O'Brien Logistics instead of 500.",
        'Payloads in `q` (`OR 1=1`, UNION SELECT, stacked queries) return an empty array and leak nothing.',
        'The diagnostics report `searchTermInSql: false`.',
      ],
      concepts: ['SQL injection', 'Bind parameters', 'Prepared statements'],
      hints: [
        "The database cannot tell your SQL from the user's text once they are concatenated into one string. Send the text separately so it can only ever be a value.",
        java
          ? "`jdbc.query(sql, CustomerView.ROW_MAPPER, args...)` binds each argument to a `?` in order. A placeholder is never quoted: `LIKE ?`, not `LIKE '?'`."
          : "`cursor.execute(sql, [value])` binds each value to a `%s` in order. A placeholder is never quoted: `LIKE %s`, not `LIKE '%s'`, and the SQL is no longer an f-string for the value.",
        java
          ? 'Doubling apostrophes (`replace("\'", "\'\'")`) is not the fix even though these payloads then fail: the diagnostics still see the term in the SQL. Use `" WHERE LOWER(name) LIKE ? ESCAPE \'\\\\\'"` and `jdbc.query(sql, CustomerView.ROW_MAPPER, pattern)`.'
          : 'Doubling apostrophes (`replace("\'", "\'\'")`) is not the fix even though these payloads then fail: the diagnostics still see the term in the SQL. Use `" WHERE LOWER(name) LIKE %s ESCAPE \'\\\\\'"` and `cursor.execute(sql, [pattern])`.',
      ],
      references: java
        ? ['sql-injection', 'jdbc-template-query', 'project-last-search', 'project-customer-search']
        : [
            'sql-injection',
            'django-cursor-execute',
            'project-last-search',
            'project-customer-search',
          ],
      verifiedBy: [
        'search-name-with-apostrophe',
        'search-term-is-bound',
        'or-payload-matches-nothing',
        'union-payload-leaks-nothing',
        'hidden:search',
        'hidden:bind-parameters',
        'hidden:injection',
      ],
    },
    {
      id: 'escape-the-wildcards',
      title: 'Match % and _ literally',
      description: java
        ? "In `likePattern`, escape the escape character `\\`, then `%` and `_`, before wrapping the lowercased term in `%...%`. The query declares `ESCAPE '\\'`."
        : "In `like_pattern`, escape the escape character `\\`, then `%` and `_`, before wrapping the lowercased term in `%...%`. The query declares `ESCAPE '\\'`.",
      file,
      region: 'escape-like-wildcards',
      acceptance: [
        '`q=%` finds only "100% Organic Farms"; `q=_` only "Data_Works Analytics".',
        '`q=data_` does not find "Datapoint Systems".',
      ],
      concepts: ['LIKE patterns', 'Escaping wildcards'],
      hints: [
        'Binding stops injection, but the bound value is still a LIKE pattern: a user typing `%` asks for "anything". The contract says every character is literal.',
        'Put a backslash in front of each `%` and `_`. Escape existing backslashes first, or the backslashes you add would be doubled too.',
        java
          ? '`q.toLowerCase(Locale.ROOT).replace("\\\\", "\\\\\\\\").replace("%", "\\\\%").replace("_", "\\\\_")`, then wrap it in `"%" + ... + "%"`.'
          : '`q.lower().replace("\\\\", "\\\\\\\\").replace("%", "\\\\%").replace("_", "\\\\_")`, then wrap it in `f"%{...}%"`.',
      ],
      references: java
        ? ['like-escape', 'java-strings', 'project-customer-search']
        : ['like-escape', 'python-strings', 'project-customer-search'],
      verifiedBy: ['wildcards-are-literal', 'hidden:wildcards'],
      requires: ['bind-the-search-term'],
    },
    {
      id: 'allow-list-the-sort',
      title: 'Allow-list the sort column and direction',
      description: java
        ? 'In `orderByClause`, map `sort` (`name`, `city`, `signedUp`) to its column and `dir` (`asc`/`desc`, any case) to `ASC`/`DESC`; throw `InvalidSearchException` for anything else. Return only SQL text you wrote.'
        : 'In `order_by_clause`, map `sort` (`name`, `city`, `signedUp`) to its column and `direction` (`asc`/`desc`, any case) to `ASC`/`DESC`; raise `InvalidSearch` for anything else. Return only SQL text you wrote.',
      file,
      region: 'sort-allow-list',
      acceptance: [
        'Each allowed key and direction sorts correctly; ties by id ascending.',
        'An injected or unknown `sort` or `dir` returns 400 with `{ "error": "..." }` and the data survives.',
      ],
      concepts: ['Allow-lists', 'Dynamic ORDER BY', 'Input validation'],
      hints: [
        'A bind parameter holds a value, so `ORDER BY ?` would sort by a constant. Column names and ASC/DESC have to be SQL text, so that text must come from you, not from the request.',
        java
          ? 'A `Map<String, String>` from API names to columns (`signedUp` → `signed_up`); a `switch` on `dir.toLowerCase(Locale.ROOT)`. Validating `dir` and then concatenating the original value still lets `desc limit 1` through if the check is loose; return your own `"ASC"`/`"DESC"`.'
          : 'A dict from API names to columns (`signedUp` → `signed_up`) and one from `asc`/`desc` to `ASC`/`DESC`. Return values from the dicts, never the request strings.',
        java
          ? '`String column = Map.of("name", "name", "city", "city", "signedUp", "signed_up").get(sort); if (column == null) throw new InvalidSearchException(...);` then `switch` to `"ASC"`/`"DESC"` with `default -> throw ...`.'
          : '`columns = {"name": "name", "city": "city", "signedUp": "signed_up"}`; `if sort not in columns: raise InvalidSearch(...)`; the same for `direction.lower()`; `return f"{columns[sort]} {directions[direction.lower()]}"`.',
      ],
      references: java
        ? [
            'sql-identifier-allow-list',
            'java-switch-patterns',
            'project-customer-search',
            'http-400',
          ]
        : ['sql-identifier-allow-list', 'project-customer-search', 'http-400'],
      verifiedBy: ['sort-allow-list', 'hidden:sorting'],
    },
  ];
  return {
    modes: ['guided', 'interview'],
    tasks,
    references: [
      owasp,
      bindTopic,
      allowList,
      likeEscape,
      diagnosticsTopic,
      projectTopic,
      ...(java
        ? [SPRING_TOPICS.strings, SPRING_TOPICS.switchPatterns]
        : [DJANGO_TOPICS.pythonStrings]),
      HTTP_TOPICS.badRequest,
    ],
  };
}

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
