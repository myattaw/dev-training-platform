import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, sql, text } from '../helpers';

const BOOKS = text(` id | title            | genre   | price | published
----+------------------+---------+-------+------------
  1 | Night Harbor     | mystery | 12.50 | 2019-03-14
  2 | The Salt Road    | history | 18.00 | 2021-09-02
  3 | Paper Moons      | NULL    |  9.99 | 2015-06-20
  4 | Quiet Engines    | sci-fi  | 15.00 | 2023-01-11
  5 | The Last Mystery | mystery |  7.25 | 2012-11-30
  6 | Under the Ice    | sci-fi  | 21.00 | 2020-05-05`);

const RUNNERS = text(` id | name  | club  | finish_secs
----+-------+-------+-------------
  1 | Mira  | North |        1520
  2 | Tomas | South |        1475
  3 | Ines  | North |        1490
  4 | Kofi  | South |        NULL
  5 | Lena  | NULL  |        1610
  6 | Arjun | North |        1555`);

export const postgresqlLessons: readonly LessonSource[] = [
  {
    skillId: 'pg-select-where',
    version: 1,
    versions: 'PostgreSQL 13 and later (examples checked against PostgreSQL 17)',
    summary:
      'Reading rows from one table: `SELECT` chooses the columns, `WHERE` keeps the rows whose condition is true, and NULL needs its own operators.',
    objectives: [
      'Select columns and computed expressions from a table, with readable aliases.',
      'Filter rows with comparison operators, `IN`, `BETWEEN`, `LIKE` and `ILIKE`.',
      'Combine conditions with `AND`, `OR` and `NOT`, using parentheses to control grouping.',
      'Test for missing values with `IS NULL`, and explain why `= NULL` never matches.',
      'Keep rows with NULL in "not equal" filters using `IS DISTINCT FROM`.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A query names the columns it wants after `SELECT`, the table after `FROM`, and an optional condition after `WHERE`. PostgreSQL evaluates the condition for every row and keeps only the rows where it is true. The lesson uses this small `books` table; `genre` is missing (NULL) for one book.',
      },
      { kind: 'code', caption: 'The books table.', code: BOOKS },
      {
        kind: 'code',
        caption: 'Columns, a computed column with an alias, and a date filter.',
        code: sql(`SELECT title, price, price * 0.9 AS member_price
FROM books
WHERE published >= DATE '2020-01-01';

--      title     | price | member_price
-- ---------------+-------+--------------
--  The Salt Road | 18.00 |       16.200
--  Quiet Engines | 15.00 |       13.500
--  Under the Ice | 21.00 |       18.900
-- (3 rows)`),
      },
      {
        kind: 'paragraph',
        text: 'Text and date values go in single quotes. Double quotes are for identifiers (column and table names), so `"mystery"` means a column called mystery, not a string. Without `ORDER BY` the rows come back in no guaranteed order; the next skill covers sorting.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'A `WHERE` condition keeps a row only when it is TRUE. FALSE and NULL (unknown) both remove the row. Almost every surprising filter result involves a NULL somewhere.',
      },
    ],
    concepts: [
      {
        term: 'Comparison operators',
        text: "`=`, `<>` (or `!=`), `<`, `<=`, `>` and `>=` work on numbers, text and dates. `=` compares whole values, so `genre = 'sci'` does not match `sci-fi`. Dates compare chronologically: an earlier date is smaller.",
      },
      {
        term: '`IN` and `BETWEEN`',
        text: "`genre IN ('history', 'sci-fi')` is shorthand for two equality tests joined by `OR`. `price BETWEEN 10 AND 15` means `price >= 10 AND price <= 15`: both ends are included, and the smaller value must come first.",
      },
      {
        term: '`LIKE` and `ILIKE`',
        text: 'In a pattern, `%` matches any run of characters (including none) and `_` exactly one. `LIKE` is case-sensitive in PostgreSQL; `ILIKE` is the PostgreSQL extension that ignores case.',
      },
      {
        term: 'Operator precedence',
        text: '`NOT` binds tighter than `AND`, which binds tighter than `OR`. `a OR b AND c` therefore means `a OR (b AND c)`. Add parentheses whenever a condition mixes `AND` and `OR`.',
      },
      {
        term: 'NULL and three-valued logic',
        text: 'NULL means "unknown". Any comparison with NULL, even `NULL = NULL`, is NULL rather than true or false. `AND` and `OR` still give a definite answer when the known side decides it.',
        code: text(` a     | b    | a AND b | a OR b
-------+------+---------+--------
 TRUE  | NULL | NULL    | TRUE
 FALSE | NULL | FALSE   | NULL
 NULL  | NULL | NULL    | NULL

 NOT NULL  ->  NULL`),
      },
      {
        term: '`IS NULL` and `IS DISTINCT FROM`',
        text: '`x IS NULL` and `x IS NOT NULL` are always true or false. `x IS DISTINCT FROM y` works like `<>` but treats NULL as a comparable value, so a NULL is distinct from any non-NULL value; `IS NOT DISTINCT FROM` is the NULL-safe `=`.',
      },
    ],
    examples: [
      {
        title: 'Exact match versus pattern',
        goal: 'Filter by an exact value, a range and a text pattern.',
        code: sql(`SELECT title, price FROM books WHERE genre = 'mystery';
--  Night Harbor     | 12.50
--  The Last Mystery |  7.25        (2 rows)

SELECT title, price FROM books WHERE price BETWEEN 10 AND 15;
--  Night Harbor  | 12.50
--  Quiet Engines | 15.00           (2 rows)

SELECT title FROM books WHERE title LIKE '%moon%';
--                                  (0 rows)

SELECT title FROM books WHERE title ILIKE '%moon%';
--  Paper Moons                     (1 row)`),
        steps: [
          'The equality test keeps only rows whose genre is exactly `mystery`.',
          '`BETWEEN 10 AND 15` includes 15.00, so Quiet Engines is in; 9.99 and 18.00 are outside the range.',
          '`LIKE` compares case-sensitively: the title contains `Moon` with a capital M, so the lowercase pattern finds nothing.',
          '`ILIKE` ignores case and finds Paper Moons.',
        ],
      },
      {
        title: 'Parentheses change the answer',
        goal: 'Find mystery or sci-fi books that cost less than 10.',
        code: sql(`-- Without parentheses: AND is applied first
SELECT title, price FROM books
WHERE genre = 'mystery' OR genre = 'sci-fi' AND price < 10;
--  Night Harbor     | 12.50
--  The Last Mystery |  7.25        (2 rows)

-- With parentheses: the intended question
SELECT title, price FROM books
WHERE (genre = 'mystery' OR genre = 'sci-fi') AND price < 10;
--  The Last Mystery |  7.25        (1 row)`),
        steps: [
          "The first query is read as `genre = 'mystery' OR (genre = 'sci-fi' AND price < 10)`.",
          'Every mystery book passes, whatever it costs, so Night Harbor at 12.50 appears.',
          "The parentheses apply the price limit to both genres. `genre IN ('mystery', 'sci-fi') AND price < 10` says the same thing more briefly.",
          'Paper Moons costs 9.99 but its genre is NULL, so neither equality test is true and it is never returned.',
        ],
      },
      {
        title: 'Rows that "not equal" loses',
        goal: 'List every book that is not a mystery, including the one without a genre.',
        code: sql(`SELECT title FROM books WHERE genre <> 'mystery';
--  The Salt Road
--  Quiet Engines
--  Under the Ice                   (3 rows)

SELECT title FROM books WHERE genre IS DISTINCT FROM 'mystery';
--  The Salt Road
--  Paper Moons
--  Quiet Engines
--  Under the Ice                   (4 rows)`),
        steps: [
          "For Paper Moons, `NULL <> 'mystery'` is NULL, not true, so the first query drops it.",
          '`IS DISTINCT FROM` treats NULL as a value that differs from `mystery`, so the book is kept.',
          "`genre <> 'mystery' OR genre IS NULL` gives the same 4 rows and works in every SQL database.",
          "`NOT IN` has the same blind spot: `genre NOT IN ('mystery', 'history')` returns only the two sci-fi books.",
        ],
      },
    ],
    mistakes: [
      {
        title: 'Comparing with `= NULL`',
        text: 'The comparison is NULL for every row, so the query returns nothing, and no error warns you.',
        wrong: fragment('sql', 'SELECT title FROM books WHERE genre = NULL;     -- 0 rows'),
        right: fragment('sql', 'SELECT title FROM books WHERE genre IS NULL;    -- Paper Moons'),
      },
      {
        title: 'Writing strings in double quotes',
        text: 'PostgreSQL reads `"sci-fi"` as an identifier and fails with "column does not exist". String literals always use single quotes; double an apostrophe inside one, as in `\'Kid\'\'s Corner\'`.',
      },
      {
        title: 'Mixing `AND` and `OR` without parentheses',
        text: 'Because `AND` is evaluated first, an `OR` condition can let through rows that should have been filtered. Parenthesize every mix of the two, even when the default happens to be right.',
      },
      {
        title: 'Assuming `LIKE` ignores case',
        text: "`LIKE` is case-sensitive in PostgreSQL (SQL Server and MySQL usually ignore case, because of their default collations). Use `ILIKE`, or compare `lower(title) LIKE '%harbor%'`.",
      },
      {
        title: 'Using a column alias in `WHERE`',
        text: '`WHERE` is evaluated before the select list, so an alias such as `member_price` does not exist there yet. Repeat the expression (`WHERE price * 0.9 < 10`) or compute it in a subquery.',
      },
    ],
    api: [
      {
        name: 'SELECT ... FROM',
        signature: 'SELECT col, expr AS alias FROM table',
        summary: 'Chooses the columns or expressions to return.',
      },
      {
        name: 'WHERE',
        signature: 'WHERE condition',
        summary: 'Keeps rows for which the condition is true.',
      },
      {
        name: 'IN',
        signature: 'x IN (a, b, c)',
        summary: 'True when `x` equals any value in the list.',
      },
      { name: 'BETWEEN', signature: 'x BETWEEN low AND high', summary: 'Inclusive range test.' },
      {
        name: 'LIKE / ILIKE',
        signature: "x LIKE 'pat%'",
        summary: 'Pattern match; `%` any run, `_` one character; `ILIKE` ignores case.',
      },
      {
        name: 'IS NULL',
        signature: 'x IS [NOT] NULL',
        summary: 'Tests for a missing value; never NULL itself.',
      },
      {
        name: 'IS DISTINCT FROM',
        signature: 'x IS [NOT] DISTINCT FROM y',
        summary: 'NULL-safe inequality (or equality).',
      },
    ],
    patterns: [
      {
        title: 'Optional search filters',
        text: 'Search screens often pass a filter that may be empty. A condition such as `(:genre IS NULL OR genre = :genre)` keeps every row when no genre was chosen and filters when one was. Always send values as query parameters rather than gluing them into the SQL text.',
      },
      {
        title: 'Soft deletes and status flags',
        text: 'Applications commonly mark rows as archived instead of deleting them, with a nullable `archived_at` timestamp. Active rows are then `WHERE archived_at IS NULL`, which is a clear, NULL-correct way to express "not archived".',
      },
    ],
    docs: [
      doc('PostgreSQL 17: SELECT', 'https://www.postgresql.org/docs/17/sql-select.html'),
      doc(
        'PostgreSQL 17: Comparison operators',
        'https://www.postgresql.org/docs/17/functions-comparison.html',
      ),
      doc(
        'PostgreSQL 17: Pattern matching',
        'https://www.postgresql.org/docs/17/functions-matching.html',
      ),
      doc(
        'PostgreSQL 17: Logical operators',
        'https://www.postgresql.org/docs/17/functions-logical.html',
      ),
    ],
  },
  {
    skillId: 'pg-order-limit',
    version: 1,
    versions: 'PostgreSQL 13 and later (examples checked against PostgreSQL 17)',
    summary:
      'Sorting query results with `ORDER BY`, keeping the first rows with `LIMIT`, and paging with `OFFSET`, including where NULLs land and how to make the order stable.',
    objectives: [
      'Sort by one or more columns or expressions, each ascending or descending.',
      'Predict where NULLs appear and move them with `NULLS FIRST` or `NULLS LAST`.',
      'Take the top rows with `LIMIT`, and the rows after them with `OFFSET`.',
      'Keep one row per group with `DISTINCT ON`.',
      'Explain why `LIMIT` without `ORDER BY` returns arbitrary rows and why paging needs a unique sort key.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A table has no built-in order. Unless a query ends with `ORDER BY`, PostgreSQL returns rows in whatever order is cheapest at that moment, which can change after an update, a vacuum or a new index. `ORDER BY` makes the order part of the result, and `LIMIT` and `OFFSET` then cut a slice out of that order.',
      },
      {
        kind: 'code',
        caption: 'The runners table: Kofi did not finish, Lena has no club.',
        code: RUNNERS,
      },
      {
        kind: 'paragraph',
        text: 'Logically, PostgreSQL filters with `WHERE`, computes the select list, sorts, and only then applies `OFFSET` and `LIMIT`. That is why `ORDER BY` can use aliases from the select list, and why `LIMIT` always applies to the sorted result.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Whenever you write `LIMIT`, write `ORDER BY` in front of it. "The first five rows" means nothing until you say first by what.',
      },
    ],
    concepts: [
      {
        term: 'Sort direction',
        text: '`ASC` (the default) sorts smallest first: lower numbers, earlier dates, and text in the collation’s alphabetical order. `DESC` reverses it. The direction belongs to each key separately: in `ORDER BY a, b DESC`, only `b` is descending.',
      },
      {
        term: 'Several sort keys',
        text: 'Rows are sorted by the first key; the second key is used only to order rows that tie on the first, and so on.',
      },
      {
        term: 'Where NULLs go',
        text: 'PostgreSQL sorts NULL as larger than every value: last in ascending order and first in descending order. `NULLS FIRST` and `NULLS LAST` override this per key. (Oracle behaves the same way; SQL Server and MySQL put NULLs first in ascending order.)',
      },
      {
        term: 'What `ORDER BY` can refer to',
        text: 'Columns, any expression such as `abs(finish_secs - 1500)` or `lower(name)`, an alias from the select list, or a position number (`ORDER BY 2` is the second output column). Positions break silently when someone edits the select list, so prefer names.',
      },
      {
        term: '`LIMIT` and `OFFSET`',
        text: '`LIMIT n` keeps the first n rows; `OFFSET m` skips m rows first. Page p of size n is `LIMIT n OFFSET (p - 1) * n`. The SQL-standard spelling `OFFSET m ROWS FETCH FIRST n ROWS ONLY` also works, and `FETCH FIRST n ROWS WITH TIES` additionally returns rows that tie with the last one.',
      },
      {
        term: '`DISTINCT ON`',
        text: '`SELECT DISTINCT ON (key) ...` keeps only the first row for each distinct key, where "first" is decided by `ORDER BY`. The `ORDER BY` must start with the same expressions as `DISTINCT ON`; the keys after that choose which row wins. It is a PostgreSQL extension.',
      },
    ],
    examples: [
      {
        title: 'The fastest three',
        goal: 'Return the three best finishing times.',
        code: sql(`SELECT name, finish_secs
FROM runners
ORDER BY finish_secs
LIMIT 3;

--  name  | finish_secs
-- -------+-------------
--  Tomas |        1475
--  Ines  |        1490
--  Mira  |        1520
-- (3 rows)`),
        steps: [
          'Ascending is the default, so the smallest time comes first.',
          'Kofi’s NULL sorts after every number in ascending order, so it cannot sneak into the top three.',
          '`LIMIT 3` is applied after sorting and keeps the first three sorted rows.',
        ],
      },
      {
        title: 'Descending order puts NULL on top',
        goal: 'Return the two slowest finishers, ignoring the runner without a time.',
        code: sql(`SELECT name, finish_secs FROM runners
ORDER BY finish_secs DESC
LIMIT 2;
--  Kofi  |     NULL
--  Lena  |     1610

SELECT name, finish_secs FROM runners
ORDER BY finish_secs DESC NULLS LAST
LIMIT 2;
--  Lena  |     1610
--  Arjun |     1555`),
        steps: [
          'NULL counts as the largest value, so in descending order it comes first and takes one of the two places.',
          '`NULLS LAST` moves it to the end for this key only.',
          'Adding `WHERE finish_secs IS NOT NULL` would also work, and states the intent even more directly.',
        ],
      },
      {
        title: 'Sorting within groups',
        goal: 'List runners by club, fastest first within each club.',
        code: sql(`SELECT club, name, finish_secs
FROM runners
ORDER BY club, finish_secs;

--  club  | name  | finish_secs
-- -------+-------+-------------
--  North | Ines  |        1490
--  North | Mira  |        1520
--  North | Arjun |        1555
--  South | Tomas |        1475
--  South | Kofi  |        NULL
--  NULL  | Lena  |        1610
-- (6 rows)`),
        steps: [
          '`club` is the first key, so all North runners come before all South runners.',
          'Within a club, `finish_secs` decides. Tomas is faster than every North runner, but that does not matter: the first key wins.',
          'Kofi’s NULL time is last among South runners, and Lena’s NULL club places her after both clubs.',
        ],
      },
      {
        title: 'One row per group with DISTINCT ON',
        goal: 'Show the fastest runner of each club.',
        code: sql(`SELECT DISTINCT ON (club) club, name, finish_secs
FROM runners
ORDER BY club, finish_secs;

--  club  | name  | finish_secs
-- -------+-------+-------------
--  North | Ines  |        1490
--  South | Tomas |        1475
--  NULL  | Lena  |        1610
-- (3 rows)`),
        steps: [
          'The rows are sorted exactly as in the previous example.',
          '`DISTINCT ON (club)` keeps the first row of each club and discards the others.',
          'NULL clubs count as one group, so Lena forms her own.',
          'To pick the slowest runner instead, change only the second key: `ORDER BY club, finish_secs DESC NULLS LAST`.',
        ],
      },
    ],
    mistakes: [
      {
        title: '`LIMIT` without `ORDER BY`',
        text: 'The query runs and returns the right number of rows, which makes the bug easy to miss: which rows you get is up to the planner and can change between runs.',
        wrong: fragment('sql', 'SELECT name FROM runners LIMIT 3;'),
        right: fragment(
          'sql',
          'SELECT name FROM runners ORDER BY finish_secs NULLS LAST, id LIMIT 3;',
        ),
      },
      {
        title: 'Paging on a key that has ties',
        text: 'Each page is a separate query. If several rows share the sort value, their relative order can differ between queries, so a row may appear on two pages or on none. Add a unique column as the last key, for example `ORDER BY name, id`.',
      },
      {
        title: 'Forgetting that `DESC` applies to one key',
        text: '`ORDER BY club, finish_secs DESC` sorts clubs ascending and only times descending. To reverse both, write `DESC` after each.',
      },
      {
        title: 'Expecting NULLs at the bottom in descending order',
        text: 'In PostgreSQL, NULLs come first with `DESC`. Leaderboards sorted by a score that can be missing need `DESC NULLS LAST`.',
      },
      {
        title: 'Using deep `OFFSET` for large tables',
        text: '`OFFSET 100000` still reads and throws away the first 100,000 rows, so late pages get slower and slower. For long lists, use keyset paging (see the patterns below).',
      },
    ],
    api: [
      {
        name: 'ORDER BY',
        signature: 'ORDER BY expr [ASC | DESC] [NULLS FIRST | NULLS LAST], ...',
        summary: 'Sorts the result by one or more keys.',
      },
      {
        name: 'LIMIT',
        signature: 'LIMIT n',
        summary: 'Keeps at most n rows of the sorted result.',
      },
      {
        name: 'OFFSET',
        signature: 'OFFSET m',
        summary: 'Skips the first m rows before `LIMIT` applies.',
      },
      {
        name: 'FETCH FIRST',
        signature: 'FETCH FIRST n ROWS { ONLY | WITH TIES }',
        summary: 'Standard SQL form of `LIMIT`; `WITH TIES` keeps rows equal to the last one.',
      },
      {
        name: 'DISTINCT ON',
        signature: 'SELECT DISTINCT ON (key) ... ORDER BY key, ...',
        summary: 'Keeps the first row of each key, in `ORDER BY` order.',
      },
    ],
    patterns: [
      {
        title: 'Keyset (seek) paging',
        text: 'Instead of an offset, the client sends the sort values of the last row it showed, and the next page starts after them. PostgreSQL compares row values directly, so the condition stays short, and an index on `(name, id)` makes every page equally fast.',
        code: sql(`-- The previous page ended with Lena (id 5)
SELECT id, name FROM runners
WHERE (name, id) > ('Lena', 5)
ORDER BY name, id
LIMIT 2;
--  1 | Mira
--  2 | Tomas`),
      },
      {
        title: 'Latest row per entity',
        text: '`DISTINCT ON (account_id) ... ORDER BY account_id, created_at DESC` is the idiomatic PostgreSQL way to fetch the most recent event, price or status for each entity in a single query.',
      },
    ],
    docs: [
      doc(
        'PostgreSQL 17: Sorting rows (ORDER BY)',
        'https://www.postgresql.org/docs/17/queries-order.html',
      ),
      doc(
        'PostgreSQL 17: LIMIT and OFFSET',
        'https://www.postgresql.org/docs/17/queries-limit.html',
      ),
      doc(
        'PostgreSQL 17: SELECT (DISTINCT ON)',
        'https://www.postgresql.org/docs/17/sql-select.html',
      ),
    ],
  },
];
