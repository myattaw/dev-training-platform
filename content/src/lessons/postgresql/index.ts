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
  {
    skillId: 'pg-functions-case',
    version: 1,
    versions: 'PostgreSQL 14 and later (examples checked against PostgreSQL 17)',
    summary:
      'Computing new values per row: text, number and date functions, conditional values with `CASE`, and NULL fallbacks with `coalesce`, which together turn raw columns into the labels, bands and totals reports need.',
    objectives: [
      'Transform text with `upper`, `lower`, `initcap`, `length`, `left` and concatenation, and predict what happens with NULL.',
      'Do arithmetic without falling into integer division, and round with `round(numeric, n)`.',
      'Pull parts out of dates with `EXTRACT`, format them with `to_char`, and add days to a date.',
      'Write searched and simple `CASE` expressions, ordering the branches correctly.',
      'Replace NULLs with `coalesce`, and count categories with `GROUP BY` on a `CASE` or with `FILTER`.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A function or expression in the select list is evaluated once for every row, and its result becomes a new column. Nothing in the table changes. The lesson uses a small `trips` table: `nights` is an integer, `cost` is `numeric(8,2)`, and one trip has no city yet.',
      },
      {
        kind: 'code',
        caption: 'The trips table.',
        code: text(` id | traveler | city   | depart_on  | nights |    cost | promo
----+----------+--------+------------+--------+---------+--------
  1 | Ayla     | Lisbon | 2024-04-12 |      3 |  420.00 | SPRING
  2 | Bruno    | Oslo   | 2024-11-02 |      5 |  985.50 | NULL
  3 | chen     | Kyoto  | 2025-03-28 |      7 | 1610.00 | NULL
  4 | Dara     | Lisbon | 2025-08-15 |      2 |  260.00 | SUMMER
  5 | Emil     | NULL   | 2025-12-01 |      4 |  515.00 | NULL`),
      },
      {
        kind: 'code',
        caption: 'Four computed columns: text, a rounded division, and date arithmetic.',
        code: sql(`SELECT initcap(traveler)       AS traveler,
       upper(left(city, 3))    AS city_code,
       round(cost / nights, 2) AS per_night,
       depart_on + nights      AS back_on
FROM trips
ORDER BY id;

--  traveler | city_code | per_night |  back_on
-- ----------+-----------+-----------+------------
--  Ayla     | LIS       |    140.00 | 2024-04-15
--  Bruno    | OSL       |    197.10 | 2024-11-07
--  Chen     | KYO       |    230.00 | 2025-04-04
--  Dara     | LIS       |    130.00 | 2025-08-17
--  Emil     | NULL      |    128.75 | 2025-12-05`),
      },
      {
        kind: 'paragraph',
        text: 'Two rules explain most results. First, almost every function returns NULL when an argument is NULL, which is why Emil has no city code. Second, the result type follows the argument types: `numeric / integer` is numeric, but `integer / integer` throws the fraction away.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Give every computed column an alias with `AS`. Without one, PostgreSQL names it after the function (`round`, `upper`, `case`), which is confusing in results and impossible to refer to from application code.',
      },
    ],
    concepts: [
      {
        term: 'Text functions',
        text: "`upper`, `lower` and `initcap` change case; `length` counts characters (`octet_length` counts bytes); `left(s, n)`, `right(s, n)` and `substr(s, from, count)` cut pieces out; `trim` removes surrounding spaces; `replace(s, 'a', 'b')` swaps substrings.",
      },
      {
        term: '`||` versus `concat`',
        text: '`||` joins text, and any NULL operand makes the whole result NULL. `concat(a, b, ...)` treats NULL arguments as empty text, and `concat_ws(sep, a, b, ...)` also skips them when inserting the separator.',
      },
      {
        term: 'Numbers',
        text: 'Dividing two integers truncates toward zero: `7 / 2` is `3`. If either side is numeric (`7 / 2.0`, `cost / nights`), the result keeps its fraction. `round(x, n)` with a digit count exists for `numeric`; for a `double precision` value, cast it first with `::numeric`.',
      },
      {
        term: 'Dates',
        text: "`EXTRACT(YEAR FROM d)` (also `MONTH`, `DAY`, `DOW`, `QUARTER`) returns the part as a number; `date_part('year', d)` is the function form. `date + integer` moves a date by days and `date - date` gives the days between. `to_char(d, 'YYYY-MM')` formats a date as text.",
      },
      {
        term: '`CASE`',
        text: 'A searched `CASE WHEN condition THEN result ... ELSE result END` returns the result of the first condition that is true. A simple `CASE expr WHEN value THEN ...` compares with `=`. Without `ELSE`, an unmatched row gets NULL. All results must share one type.',
      },
      {
        term: '`coalesce` and `nullif`',
        text: '`coalesce(a, b, c)` returns the first argument that is not NULL, so it supplies a fallback. `nullif(a, b)` does the opposite: it returns NULL when `a = b`, which is handy for turning a zero divisor into NULL instead of an error.',
      },
    ],
    examples: [
      {
        title: 'Labels that survive a NULL',
        goal: 'Build a "traveler to city" label for every trip, including the one without a city.',
        code: sql(`SELECT traveler || ' to ' || city                   AS plain,
       concat(traveler, ' to ', city)                AS with_concat,
       traveler || ' to ' || coalesce(city, 'TBD')   AS with_fallback
FROM trips
WHERE id IN (1, 5)
ORDER BY id;

--      plain      |  with_concat   | with_fallback
-- ----------------+----------------+----------------
--  Ayla to Lisbon | Ayla to Lisbon | Ayla to Lisbon
--  NULL           | Emil to        | Emil to TBD`),
        steps: [
          'For Ayla all three expressions agree, because every part has a value.',
          'For Emil, `city` is NULL, so the `||` chain collapses to NULL and the label disappears.',
          '`concat` treats the NULL as empty text: no NULL, but a dangling "to".',
          '`coalesce(city, ...)` decides what a missing city should look like, which is usually what a report wants.',
        ],
      },
      {
        title: 'Bands with `CASE`, counted per band',
        goal: 'Classify trips as long (5 nights or more), medium (3 or more) or short, and count each class.',
        code: sql(`SELECT CASE WHEN nights >= 5 THEN 'long'
            WHEN nights >= 3 THEN 'medium'
            ELSE 'short'
       END AS stay,
       count(*) AS trips
FROM trips
GROUP BY 1
ORDER BY trips DESC, stay;

--   stay  | trips
-- --------+-------
--  long   |     2
--  medium |     2
--  short  |     1`),
        steps: [
          'Each row walks down the `WHEN` list and stops at the first true condition: 7 and 5 nights are long, 4 and 3 are medium, 2 is short.',
          'The broadest test (`>= 3`) comes after the narrower one (`>= 5`). In the opposite order, every long trip would stop at "medium".',
          '`GROUP BY 1` groups by the first output column, the band. Repeating the whole `CASE` in `GROUP BY` or writing `GROUP BY stay` works too.',
          'A band with no rows does not appear: grouping only produces groups that have rows.',
        ],
      },
      {
        title: 'Date parts and side-by-side counts',
        goal: 'Per departure year, show the number of trips, how many used a promo code, and the cost of the long trips.',
        code: sql(`SELECT EXTRACT(YEAR FROM depart_on) AS yr,
       count(*) AS trips,
       count(*) FILTER (WHERE promo IS NOT NULL) AS promo_trips,
       sum(CASE WHEN nights >= 5 THEN cost ELSE 0 END) AS long_trip_cost
FROM trips
GROUP BY 1
ORDER BY 1;

--   yr  | trips | promo_trips | long_trip_cost
-- ------+-------+-------------+----------------
--  2024 |     2 |           1 |         985.50
--  2025 |     3 |           1 |        1610.00`),
        steps: [
          '`EXTRACT(YEAR FROM depart_on)` turns each date into 2024 or 2025, and the rows are grouped by that value.',
          '`count(*) FILTER (WHERE ...)` is the PostgreSQL way to count only some rows of each group.',
          '`sum(CASE ... ELSE 0 END)` is the portable way to do the same: each row contributes either its cost or 0. Each such column is one "pivoted" category.',
          "In 2024 only Bruno's trip is long (985.50); in 2025 only Chen's (1610.00).",
        ],
      },
    ],
    mistakes: [
      {
        title: 'Putting the broad `CASE` branch first',
        text: 'Branches are tested in order and the first true one wins, so a general condition placed first hides every later, more specific one. Order range checks from the most to the least restrictive.',
        wrong: fragment(
          'sql',
          "CASE WHEN nights >= 3 THEN 'medium' WHEN nights >= 5 THEN 'long' ELSE 'short' END   -- never 'long'",
        ),
        right: fragment(
          'sql',
          "CASE WHEN nights >= 5 THEN 'long' WHEN nights >= 3 THEN 'medium' ELSE 'short' END",
        ),
      },
      {
        title: 'Expecting a fraction from two integers',
        text: '`nights / 2` with `nights = 5` is `2`, not `2.5`, because both operands are integers. Make one side numeric: `nights / 2.0` or `nights::numeric / 2`.',
      },
      {
        title: 'Rounding a `double precision` value to n digits',
        text: '`round(random() * 100, 1)` fails with "function round(double precision, integer) does not exist". The two-argument form is defined for `numeric`, so cast first: `round((random() * 100)::numeric, 1)`.',
      },
      {
        title: 'Mixing types in `coalesce` or `CASE`',
        text: "`coalesce(nights, 'unknown')` fails, because PostgreSQL tries to read `'unknown'` as an integer. Every argument (or every `THEN`/`ELSE` result) must have a common type: `coalesce(nights::text, 'unknown')`.",
      },
      {
        title: 'Testing for NULL with a simple `CASE`',
        text: "`CASE city WHEN NULL THEN 'TBD' ... END` compares `city = NULL`, which is never true. Use a searched branch, `CASE WHEN city IS NULL THEN 'TBD' ...`, or simply `coalesce(city, 'TBD')`.",
      },
    ],
    api: [
      {
        name: 'upper / lower / initcap',
        signature: 'upper(text)',
        summary: 'Change the case of text.',
      },
      {
        name: 'length',
        signature: 'length(text)',
        summary: 'Number of characters; NULL for NULL.',
      },
      {
        name: '|| / concat / concat_ws',
        signature: "a || b, concat(a, b), concat_ws(', ', a, b)",
        summary: '`||` gives NULL if any part is NULL; the functions skip NULLs.',
      },
      {
        name: 'round',
        signature: 'round(numeric, digits)',
        summary: 'Rounds to the given number of decimal places.',
      },
      {
        name: 'EXTRACT',
        signature: 'EXTRACT(YEAR FROM date)',
        summary: 'A date or time field as a number.',
      },
      {
        name: 'to_char',
        signature: "to_char(date, 'YYYY-MM-DD')",
        summary: 'Formats a date or number as text.',
      },
      {
        name: 'CASE',
        signature: 'CASE WHEN cond THEN a [WHEN ...] [ELSE b] END',
        summary: 'First matching branch wins; no match and no `ELSE` gives NULL.',
      },
      {
        name: 'coalesce / nullif',
        signature: 'coalesce(a, b, ...), nullif(a, b)',
        summary: 'First non-NULL argument; NULL when two values are equal.',
      },
    ],
    patterns: [
      {
        title: 'Safe ratios',
        text: 'Averages per unit, conversion rates and similar ratios divide by a count that can be zero. `total / nullif(units, 0)` returns NULL instead of failing with "division by zero", and `coalesce(..., 0)` around it chooses what to display.',
      },
      {
        title: 'Status labels and report pivots',
        text: 'Applications store compact codes and dates; reports want words and columns. A `CASE` per category, combined with `GROUP BY` or `count(*) FILTER (...)`, turns one pass over the table into a summary with one column per category.',
      },
    ],
    docs: [
      doc(
        'PostgreSQL 17: String functions and operators',
        'https://www.postgresql.org/docs/17/functions-string.html',
      ),
      doc(
        'PostgreSQL 17: Mathematical functions and operators',
        'https://www.postgresql.org/docs/17/functions-math.html',
      ),
      doc(
        'PostgreSQL 17: Date/time functions and operators',
        'https://www.postgresql.org/docs/17/functions-datetime.html',
      ),
      doc(
        'PostgreSQL 17: Conditional expressions',
        'https://www.postgresql.org/docs/17/functions-conditional.html',
      ),
    ],
  },
  {
    skillId: 'pg-group-by',
    version: 1,
    versions: 'PostgreSQL 13 and later (examples checked against PostgreSQL 17)',
    summary:
      'Summarizing rows with aggregate functions: one result for the whole table, or one per group with `GROUP BY`, with `HAVING` to keep only the groups you want.',
    objectives: [
      'Compute totals, averages, minimums, maximums and counts over a whole table.',
      'Choose between `count(*)`, `count(column)` and `count(DISTINCT column)`.',
      'Group rows with `GROUP BY` and explain why every selected column must be grouped or aggregated.',
      'Filter rows with `WHERE` before grouping and groups with `HAVING` after it.',
      'Count per parent row after a join, including parents without any children.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'An aggregate function such as `count`, `sum`, `avg`, `min` or `max` turns many rows into one value. Without `GROUP BY` the whole table is one group, so the query returns exactly one row. With `GROUP BY`, PostgreSQL first sorts the rows into groups that share the same key, and returns one row per group. The examples use couriers and their deliveries; one delivery has no zone and one has no parcel count.',
      },
      {
        kind: 'code',
        caption: 'Dev has made no deliveries yet.',
        code: text(`couriers         deliveries
 id | name       id | courier_id | zone  | parcels |   fee
----+------     ----+------------+-------+---------+-------
  1 | Ana         1 |          1 | north |       4 | 12.00
  2 | Ben         2 |          1 | south |       2 |  8.00
  3 | Cleo        3 |          2 | north |       6 | 15.00
  4 | Dev         4 |          2 | north |    NULL |  7.00
                  5 |          3 | NULL  |       3 |  9.00
                  6 |          3 | south |       5 | 11.00`),
      },
      {
        kind: 'code',
        caption: 'Aggregates over the whole table: one row.',
        code: sql(`SELECT count(*)             AS deliveries,
       count(parcels)       AS with_parcels,
       count(DISTINCT zone) AS zones,
       sum(fee)             AS fees,
       avg(parcels)         AS avg_parcels
FROM deliveries;

--  deliveries | with_parcels | zones |  fees | avg_parcels
-- ------------+--------------+-------+-------+--------------------
--           6 |            5 |     2 | 62.00 | 4.0000000000000000`),
      },
      {
        kind: 'paragraph',
        text: 'Every aggregate except `count(*)` ignores NULLs. The average is 20 parcels over the 5 rows that have a count, not over all 6, and the missing zone is not counted as a third distinct zone.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'The clauses run in this logical order: `FROM` (and joins), `WHERE`, `GROUP BY`, `HAVING`, `SELECT`, `ORDER BY`, `LIMIT`. Most grouping errors make sense once you ask which clause runs first.',
      },
    ],
    concepts: [
      {
        term: 'The three counts',
        text: '`count(*)` counts rows. `count(column)` counts rows where that column is not NULL. `count(DISTINCT column)` counts different non-NULL values. They answer different questions, so pick the one that matches the question.',
      },
      {
        term: 'One value per group',
        text: 'A grouped result row stands for many input rows. A selected column must therefore be in `GROUP BY` (it is the same for the whole group) or inside an aggregate (which reduces it to one value). Otherwise PostgreSQL reports that the column "must appear in the GROUP BY clause or be used in an aggregate function".',
      },
      {
        term: 'NULL keys form a group',
        text: 'Although `NULL = NULL` is not true, `GROUP BY` puts all NULL keys into a single group, shown with a NULL key. Remove it with `WHERE zone IS NOT NULL` if it should not be reported.',
      },
      {
        term: '`WHERE` versus `HAVING`',
        text: '`WHERE` decides which rows enter the groups and cannot use aggregates. `HAVING` runs after grouping and decides which groups are returned, so it is where conditions such as `count(*) >= 2` belong.',
      },
      {
        term: 'Grouping a join',
        text: 'Aggregates work on whatever rows the `FROM` clause produces, including joined rows, so you can group deliveries by the courier name. To keep parents with no children, start from the parent and use `LEFT JOIN`, then count a column of the child table.',
      },
      {
        term: '`FILTER`',
        text: "`count(*) FILTER (WHERE zone = 'north')` applies a condition to one aggregate only, so one query can produce several conditional counts side by side. It is PostgreSQL (and SQL standard) syntax; `sum(CASE WHEN ... THEN 1 ELSE 0 END)` works in every database.",
      },
    ],
    examples: [
      {
        title: 'Totals per zone',
        goal: 'Show how many deliveries, parcels and fees each zone has.',
        code: sql(`SELECT zone, count(*) AS n, sum(parcels) AS parcels, sum(fee) AS fees
FROM deliveries
GROUP BY zone
ORDER BY zone;

--  zone  | n | parcels |  fees
-- -------+---+---------+-------
--  north | 3 |      10 | 34.00
--  south | 2 |       7 | 19.00
--  NULL  | 1 |       3 |  9.00`),
        steps: [
          'The six rows fall into three groups: north (1, 3, 4), south (2, 6) and the NULL zone (5).',
          'North has three deliveries, but `sum(parcels)` adds only 4 and 6: the NULL is skipped, not treated as 0.',
          'In ascending order PostgreSQL sorts NULL last, so the zone-less group comes at the end.',
        ],
      },
      {
        title: 'Filtering before and after grouping',
        goal: 'Considering only deliveries with a fee of at least 9, list the zones that have two or more of them.',
        code: sql(`SELECT zone, count(*) AS n
FROM deliveries
WHERE fee >= 9
GROUP BY zone
HAVING count(*) >= 2;

--  zone  | n
-- -------+---
--  north | 2`),
        steps: [
          '`WHERE fee >= 9` keeps rows 1, 3, 5 and 6 before any grouping happens.',
          'Those rows form north (1, 3), the NULL zone (5) and south (6).',
          '`HAVING count(*) >= 2` keeps only north. Without the `WHERE`, south would have had two rows and passed.',
          'Writing `HAVING n >= 2` fails in PostgreSQL: output aliases can be used in `ORDER BY` (and `GROUP BY`), but not in `HAVING`. Repeat the aggregate.',
        ],
      },
      {
        title: 'Counting children, including none',
        goal: 'List every courier with their number of deliveries and fees earned, including couriers with no deliveries.',
        code: sql(`SELECT c.name,
       count(d.id)              AS deliveries,
       coalesce(sum(d.fee), 0)  AS earned
FROM couriers c
LEFT JOIN deliveries d ON d.courier_id = c.id
GROUP BY c.id, c.name
ORDER BY c.name;

--  name | deliveries | earned
-- ------+------------+--------
--  Ana  |          2 |  20.00
--  Ben  |          2 |  22.00
--  Cleo |          2 |  20.00
--  Dev  |          0 |      0`),
        steps: [
          'The `LEFT JOIN` keeps Dev as one row whose delivery columns are all NULL.',
          '`count(d.id)` skips that NULL and reports 0; `count(*)` would count the row and report 1.',
          'The sum over only NULLs is NULL, so `coalesce` turns it into 0.',
          'Grouping by `c.id` as well as `c.name` keeps two couriers with the same name apart. Because `id` is the primary key, PostgreSQL would even accept `GROUP BY c.id` alone with `c.name` selected.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Selecting a column that is not grouped',
        text: 'Each output row is a whole group, so a column that varies inside the group has no single value. Add it to `GROUP BY` or wrap it in an aggregate.',
        wrong: fragment(
          'sql',
          'SELECT zone, courier_id, count(*) FROM deliveries GROUP BY zone;   -- error',
        ),
        right: fragment(
          'sql',
          'SELECT zone, count(*), count(DISTINCT courier_id) FROM deliveries GROUP BY zone;',
        ),
      },
      {
        title: 'Using an aggregate in `WHERE`',
        text: '`WHERE sum(fee) > 20` fails with "aggregate functions are not allowed in WHERE", because `WHERE` runs before any group exists. Group first and filter with `HAVING sum(fee) > 20`.',
      },
      {
        title: 'Counting rows after a `LEFT JOIN`',
        text: 'A parent without children still produces one joined row, so `count(*)` reports 1. Count a column from the child side, ideally its primary key.',
      },
      {
        title: 'Assuming NULLs count as zero',
        text: '`avg(parcels)` divides by the 5 known values, giving 4. If a missing value really means 0, say so: `avg(coalesce(parcels, 0))` gives 20 / 6, about 3.33.',
      },
      {
        title: 'Expecting `sum` of nothing to be 0',
        text: 'Over zero rows (or only NULLs), `sum`, `avg`, `min` and `max` return NULL; only the counts return 0. Wrap the aggregate in `coalesce(..., 0)` when a number is required.',
      },
    ],
    api: [
      { name: 'count(*)', summary: 'Number of rows in the group.' },
      {
        name: 'count(expr) / count(DISTINCT expr)',
        summary: 'Number of non-NULL values / of different non-NULL values.',
      },
      {
        name: 'sum / avg / min / max',
        signature: 'sum(expr)',
        summary: 'Ignore NULLs; return NULL when there is nothing to aggregate.',
      },
      {
        name: 'GROUP BY',
        signature: 'GROUP BY expr, ...',
        summary: 'One result row per distinct combination of the expressions.',
      },
      {
        name: 'HAVING',
        signature: 'HAVING aggregate_condition',
        summary: 'Keeps only the groups for which the condition is true.',
      },
      {
        name: 'FILTER',
        signature: 'agg(...) FILTER (WHERE cond)',
        summary: 'Aggregates only the rows of the group that match the condition.',
      },
    ],
    patterns: [
      {
        title: 'Dashboard counters',
        text: 'Overview pages show several numbers at once: open, overdue and closed items, for example. One query with a `count(*) FILTER (...)` per number reads the table once instead of running a separate query per counter.',
      },
      {
        title: 'Finding duplicates',
        text: '`SELECT email, count(*) FROM accounts GROUP BY email HAVING count(*) > 1` lists values that appear more than once, a common check before adding a unique constraint.',
      },
    ],
    docs: [
      doc(
        'PostgreSQL 17: Aggregate functions (tutorial)',
        'https://www.postgresql.org/docs/17/tutorial-agg.html',
      ),
      doc(
        'PostgreSQL 17: Aggregate functions',
        'https://www.postgresql.org/docs/17/functions-aggregate.html',
      ),
      doc(
        'PostgreSQL 17: Table expressions (GROUP BY and HAVING)',
        'https://www.postgresql.org/docs/17/queries-table-expressions.html',
      ),
    ],
  },
  {
    skillId: 'pg-joins-basics',
    version: 1,
    versions: 'PostgreSQL 13 and later (examples checked against PostgreSQL 17)',
    summary:
      'Combining rows from related tables: inner joins keep matching pairs, left joins also keep unmatched rows, and self joins compare a table with itself.',
    objectives: [
      'Write an inner join with an `ON` condition and table aliases, and predict how many rows it returns.',
      'Keep rows without a match with `LEFT JOIN`, and find them with an anti-join.',
      'Decide whether a condition on the right-hand table belongs in `ON` or in `WHERE`.',
      'Join a table to itself to compare rows, listing each pair once.',
      'Recognize how a one-to-many join repeats rows.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Related data usually lives in several tables connected by keys: each artist row stores the `id` of their studio in `studio_id`. A join combines the two tables into wider rows. The `ON` condition says which pairs of rows belong together; every pair for which it is true becomes one result row.',
      },
      {
        kind: 'code',
        caption: 'Luca has no studio; nobody works at Open Loft.',
        code: text(`studios                         artists
 id | name        | city         id | name  | studio_id | medium
----+-------------+--------     ----+-------+-----------+----------
  1 | Blue Door   | Porto          1 | Iris  |         1 | ceramics
  2 | Kiln House  | Ghent          2 | Jonas |         1 | print
  3 | Night Press | Porto          3 | Kemi  |         2 | ceramics
  4 | Open Loft   | Bergen         4 | Luca  |      NULL | painting
                                   5 | Maren |         3 | print`),
      },
      {
        kind: 'code',
        caption: 'An inner join: only artists with a matching studio.',
        code: sql(`SELECT a.name AS artist, s.name AS studio, s.city
FROM artists a
JOIN studios s ON s.id = a.studio_id
ORDER BY a.id;

--  artist |   studio    | city
-- --------+-------------+-------
--  Iris   | Blue Door   | Porto
--  Jonas  | Blue Door   | Porto
--  Kemi   | Kiln House  | Ghent
--  Maren  | Night Press | Porto
-- (4 rows)`),
      },
      {
        kind: 'paragraph',
        text: '`JOIN` on its own means `INNER JOIN`. Luca is missing because `NULL = s.id` is never true, and Open Loft is missing because no artist points at it. Blue Door appears twice because two artists match it: a join repeats a row once for every partner it has.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Before running a join, decide what one result row should mean ("one row per artist", "one row per studio"). Then check the row count against that expectation.',
      },
    ],
    concepts: [
      {
        term: 'Aliases and qualified names',
        text: '`artists a` gives the table a short alias. Both tables have a `name` column, so an unqualified `name` is an error ("column reference is ambiguous"); write `a.name` and `s.name`.',
      },
      {
        term: 'Inner join',
        text: 'Returns one row for every pair of rows that satisfies `ON`. Rows with no partner on the other side disappear from the result.',
      },
      {
        term: 'Left (outer) join',
        text: '`A LEFT JOIN B` returns every row of `A` at least once. When no row of `B` matches, the `B` columns are filled with NULL. `RIGHT JOIN` is the mirror image, and `FULL JOIN` keeps unmatched rows from both sides.',
      },
      {
        term: 'Anti-join',
        text: 'To find rows without a partner, left join and keep the rows where the right side is NULL. Test a column that can never be NULL in a real match, such as the right table’s primary key.',
      },
      {
        term: '`ON` versus `WHERE`',
        text: 'For an inner join, a filter can go in either place. For a left join it matters: in `ON` it only restricts which right-hand rows match, while in `WHERE` it runs after the join and also removes the NULL-filled rows the left join kept.',
      },
      {
        term: 'Self join',
        text: 'The same table can appear twice under two aliases, so a row can be compared with other rows of the same table. A condition such as `a.id < b.id` stops a row pairing with itself and lists each pair only once.',
      },
    ],
    examples: [
      {
        title: 'Keeping the unmatched side',
        goal: 'List every artist with their studio, then every studio with its artists.',
        code: sql(`SELECT a.name AS artist, s.name AS studio
FROM artists a
LEFT JOIN studios s ON s.id = a.studio_id
ORDER BY a.id;
--  Iris | Blue Door / Jonas | Blue Door / Kemi | Kiln House
--  Luca | NULL      / Maren | Night Press               (5 rows)

SELECT s.name AS studio, a.name AS artist
FROM studios s
LEFT JOIN artists a ON a.studio_id = s.id
ORDER BY s.id, a.id;
--  Blue Door | Iris / Blue Door | Jonas / Kiln House | Kemi
--  Night Press | Maren / Open Loft | NULL               (5 rows)`),
        steps: [
          'The table written before `LEFT JOIN` is the one whose rows are all kept.',
          'The first query keeps Luca, with NULL as his studio.',
          'The second starts from studios, so Open Loft is kept, with NULL as its artist, and Luca is gone.',
          'Both return 5 rows, for different reasons: four matches plus one unmatched row on the kept side.',
        ],
      },
      {
        title: 'Finding studios with no artists',
        goal: 'List the studios nobody works at.',
        code: sql(`SELECT s.name
FROM studios s
LEFT JOIN artists a ON a.studio_id = s.id
WHERE a.id IS NULL;

--    name
-- -----------
--  Open Loft`),
        steps: [
          'The left join produces the five rows of the previous query.',
          'Only Open Loft’s row has NULL in every artist column, so `a.id IS NULL` keeps just that row.',
          '`NOT EXISTS (SELECT 1 FROM artists a WHERE a.studio_id = s.id)` expresses the same question; the subqueries skill covers it.',
        ],
      },
      {
        title: 'A filter in `ON` keeps every studio',
        goal: 'Show every studio with its number of ceramicists, including studios that have none.',
        code: sql(`SELECT s.name, count(a.id) AS ceramicists
FROM studios s
LEFT JOIN artists a
       ON a.studio_id = s.id
      AND a.medium = 'ceramics'
GROUP BY s.id, s.name
ORDER BY s.id;
--  Blue Door 1 / Kiln House 1 / Night Press 0 / Open Loft 0

-- Same filter in WHERE:
--   ... LEFT JOIN artists a ON a.studio_id = s.id
--   WHERE a.medium = 'ceramics' ...
--  Blue Door 1 / Kiln House 1`),
        steps: [
          'In `ON`, the medium test only decides which artists match. Night Press (only a printer) and Open Loft (nobody) still get a NULL-filled row and a count of 0.',
          'In `WHERE`, the test runs after the join. The NULL-filled rows have a NULL medium, the comparison is not true, and the two studios vanish.',
          '`count(a.id)` counts matched artists only, which is why the kept studios show 0 rather than 1.',
        ],
      },
      {
        title: 'Pairs from the same table',
        goal: 'List every pair of studios in the same city, each pair once.',
        code: sql(`SELECT a.name AS first, b.name AS second, a.city
FROM studios a
JOIN studios b ON a.city = b.city AND a.id < b.id;

--   first    |   second    | city
-- -----------+-------------+-------
--  Blue Door | Night Press | Porto`),
        steps: [
          '`a` and `b` are two independent copies of `studios`.',
          'With only `a.city = b.city`, the result would have 6 rows: each studio paired with itself (4 rows) and the Porto pair in both orders (2 rows).',
          '`a.id < b.id` removes the self-pairs and keeps one of the two orders.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Joining on the wrong columns',
        text: '`ON s.id = a.id` pairs artist 1 with studio 1, artist 2 with studio 2 and so on. It runs without error and returns plausible-looking nonsense. Join the foreign key to the key it references: `s.id = a.studio_id`.',
      },
      {
        title: 'Filtering the right table in `WHERE` after a `LEFT JOIN`',
        text: 'A condition such as `WHERE a.medium = ...` throws away the unmatched rows the left join was written to keep, so the query behaves like an inner join. Move the condition into `ON`.',
      },
      {
        title: 'Forgetting the join condition',
        text: '`FROM studios, artists` with no condition returns every combination: 4 × 5 = 20 rows. (A `JOIN` without `ON` is a syntax error in PostgreSQL; the comma form is the dangerous one.) Always write explicit `JOIN ... ON`.',
      },
      {
        title: 'Testing a nullable column in an anti-join',
        text: '`WHERE a.medium IS NULL` would also keep a real artist whose medium happens to be NULL. Test the right table’s primary key, which is NULL only in the rows the left join invented.',
      },
    ],
    api: [
      {
        name: 'JOIN ... ON',
        signature: 'FROM a JOIN b ON b.key = a.fk',
        summary: 'Inner join: matching pairs only.',
      },
      {
        name: 'LEFT JOIN',
        signature: 'FROM a LEFT JOIN b ON ...',
        summary: 'Every row of `a`; NULLs where `b` has no match.',
      },
      {
        name: 'RIGHT JOIN / FULL JOIN',
        summary: 'Keep every row of the right table / of both tables.',
      },
      {
        name: 'USING',
        signature: 'JOIN b USING (col)',
        summary: 'Shorthand when both tables name the join column identically.',
      },
      {
        name: 'CROSS JOIN',
        signature: 'FROM a CROSS JOIN b',
        summary: 'Every combination of rows, on purpose.',
      },
    ],
    patterns: [
      {
        title: 'Turning ids into names',
        text: 'Tables store ids; screens show names. Most list pages join the main table to its lookup tables. Use `LEFT JOIN` when the reference is optional, or rows with a missing reference silently disappear from the list.',
      },
      {
        title: 'Data quality checks',
        text: 'Anti-joins find orphans and gaps: customers without addresses, products never ordered, or child rows whose parent was deleted. They make good scheduled checks.',
      },
    ],
    docs: [
      doc(
        'PostgreSQL 17: Joins between tables (tutorial)',
        'https://www.postgresql.org/docs/17/tutorial-join.html',
      ),
      doc(
        'PostgreSQL 17: Table expressions (joined tables)',
        'https://www.postgresql.org/docs/17/queries-table-expressions.html',
      ),
      doc('PostgreSQL 17: SELECT', 'https://www.postgresql.org/docs/17/sql-select.html'),
    ],
  },
  {
    skillId: 'pg-subqueries-basics',
    version: 1,
    versions: 'PostgreSQL 13 and later (examples checked against PostgreSQL 17)',
    summary:
      'Using one query inside another: a scalar subquery supplies a single value, `IN` tests membership in a list, and `EXISTS` asks whether related rows exist, while `NOT IN` hides a NULL trap.',
    objectives: [
      'Compare each row with a value computed by a scalar subquery.',
      'Filter with `IN (subquery)` and explain how it differs from a join.',
      'Write correlated `EXISTS` and `NOT EXISTS` subqueries that refer to the outer row.',
      'Explain why `NOT IN` returns nothing when the subquery yields a NULL, and avoid it.',
      'Use a correlated subquery to compare a row with its own group.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A subquery is a complete `SELECT` in parentheses, used where a value, a list or a table is expected. Some questions are easier to state that way: "meetings larger than average" needs the average first, and "rooms that have meetings" is a yes-or-no question about another table. The examples use meeting rooms and the meetings booked in them; a meeting with no room is online.',
      },
      {
        kind: 'code',
        caption: 'Dune has no meetings; the vendor call has no room.',
        code: text(`rooms                          meetings
 id | name  | floor | seats     id | room_id | topic       | attendees
----+-------+-------+-------   ----+---------+-------------+-----------
  1 | Atlas |     1 |     8      1 |       1 | Planning    |         6
  2 | Birch |     1 |     4      2 |       3 | All hands   |        11
  3 | Cedar |     2 |    12      3 |    NULL | Vendor call |         3
  4 | Dune  |     3 |     6      4 |       1 | Retro       |         5
                                 5 |       2 | Interview   |         2`),
      },
      {
        kind: 'code',
        caption: 'A scalar subquery: computed once, compared with every row.',
        code: sql(`SELECT topic, attendees
FROM meetings
WHERE attendees > (SELECT avg(attendees) FROM meetings)
ORDER BY attendees DESC;

--    topic   | attendees
-- -----------+-----------
--  All hands |        11
--  Planning  |         6`),
      },
      {
        kind: 'paragraph',
        text: 'The inner query returns one value, 27 / 5 = 5.4, and the outer query keeps the rows above it. An aggregate cannot be written directly in `WHERE` (`WHERE attendees > avg(attendees)` is an error), which is exactly the gap a subquery fills.',
      },
    ],
    concepts: [
      {
        term: 'Scalar subquery',
        text: 'Returns one column and at most one row, and can be used anywhere a single value can: in `WHERE`, in the select list, in a `CASE`. If it returns no row, its value is NULL; if it returns more than one, the query fails with "more than one row returned by a subquery used as an expression".',
      },
      {
        term: '`IN (subquery)`',
        text: 'The subquery returns a one-column list, and `x IN (...)` is true when `x` equals any value in it. Unlike a join, it never repeats an outer row, however many matches there are.',
      },
      {
        term: 'Correlated subquery',
        text: 'A subquery that refers to a column of the outer query, such as `m.room_id = r.id`, is logically evaluated once per outer row. That makes it possible to ask a question about each row: its count, its maximum, whether anything matches.',
      },
      {
        term: '`EXISTS` and `NOT EXISTS`',
        text: '`EXISTS (subquery)` is true as soon as the subquery returns any row; the selected columns are irrelevant, so `SELECT 1` is the convention. It is always true or false, never NULL, which makes `NOT EXISTS` safe.',
      },
      {
        term: 'The `NOT IN` trap',
        text: '`x NOT IN (a, b, NULL)` means `x <> a AND x <> b AND x <> NULL`. The last comparison is NULL, so the whole condition can never be true, and the query returns no rows at all.',
      },
      {
        term: 'Subqueries in `FROM`',
        text: 'A subquery in `FROM` (a derived table) acts as a temporary result you can join or filter, for example a per-group summary joined back to its detail rows. Since PostgreSQL 16 the alias is optional; older versions require one.',
      },
    ],
    examples: [
      {
        title: '`IN`, a join and `EXISTS` side by side',
        goal: 'List the rooms that have at least one meeting.',
        code: sql(`SELECT name FROM rooms
WHERE id IN (SELECT room_id FROM meetings)
ORDER BY id;
--  Atlas, Birch, Cedar                (3 rows)

SELECT r.name FROM rooms r
JOIN meetings m ON m.room_id = r.id
ORDER BY r.id;
--  Atlas, Atlas, Birch, Cedar         (4 rows)

SELECT r.name FROM rooms r
WHERE EXISTS (SELECT 1 FROM meetings m WHERE m.room_id = r.id)
ORDER BY r.id;
--  Atlas, Birch, Cedar                (3 rows)`),
        steps: [
          'The `IN` list is 1, 3, NULL, 1, 2. Rooms 1, 2 and 3 are in it; for Dune the test is NULL, so Dune is left out.',
          'The join returns one row per meeting, so Atlas, with two meetings, appears twice.',
          '`EXISTS` checks each room for any matching meeting and keeps it once.',
        ],
      },
      {
        title: 'Rooms with no meetings: `NOT IN` versus `NOT EXISTS`',
        goal: 'List the rooms nobody has booked.',
        code: sql(`SELECT name FROM rooms
WHERE id NOT IN (SELECT room_id FROM meetings);
-- (0 rows)

SELECT r.name FROM rooms r
WHERE NOT EXISTS (SELECT 1 FROM meetings m WHERE m.room_id = r.id);
--  Dune`),
        steps: [
          'The vendor call’s `room_id` is NULL, so the list contains a NULL.',
          'For Dune, `4 NOT IN (1, 3, NULL, 1, 2)` is NULL rather than true, and every other room is in the list anyway: no rows.',
          'The `NOT EXISTS` version asks, per room, whether a matching meeting exists. NULL room ids simply never match, and Dune is returned.',
          'If you must use `NOT IN`, exclude the NULLs inside: `SELECT room_id FROM meetings WHERE room_id IS NOT NULL`.',
        ],
      },
      {
        title: 'A value per row from a correlated subquery',
        goal: 'Show every room with its number of meetings, and the meetings that fill more than half their room.',
        code: sql(`SELECT r.name,
       (SELECT count(*) FROM meetings m WHERE m.room_id = r.id) AS meetings
FROM rooms r
ORDER BY r.id;
--  Atlas 2 / Birch 1 / Cedar 1 / Dune 0

SELECT m.topic
FROM meetings m
WHERE m.attendees > (SELECT r.seats / 2 FROM rooms r WHERE r.id = m.room_id)
ORDER BY m.id;
--  Planning / All hands / Retro`),
        steps: [
          'In the first query the count runs for each room. For Dune it counts zero rows and returns 0 (a count is never NULL).',
          'In the second, the subquery fetches the seats of each meeting’s own room: half of Atlas is 4, so Planning (6) and Retro (5) qualify; half of Cedar is 6, so All hands (11) qualifies.',
          'Interview has 2 attendees, which is not more than half of Birch’s 4 seats.',
          'The vendor call has no room, so its subquery finds no row and yields NULL; the comparison is not true and the row is dropped.',
          'The same shape compares a row with an aggregate of its own group, such as the largest meeting in each room.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using `=` with a subquery that returns several rows',
        text: '`WHERE room_id = (SELECT id FROM rooms WHERE floor = 1)` fails at run time, because two rooms are on floor 1. Use `IN` for a list, or make sure the subquery returns one row (an aggregate, or a filter on a unique key).',
      },
      {
        title: 'Writing `NOT IN` over a nullable column',
        text: 'One NULL in the subquery result makes `NOT IN` return no rows, and nothing warns you. Prefer `NOT EXISTS`, or filter out NULLs inside the subquery.',
      },
      {
        title: 'Leaving columns unqualified in a correlated subquery',
        text: 'An unqualified name is looked up in the subquery’s own tables first, then in the outer query. A typo or a missing column can therefore bind to the outer table silently and change the meaning. Qualify every column with its alias.',
      },
      {
        title: 'Joining when you only need to check existence',
        text: 'A join to a child table repeats the parent for every child. Adding `DISTINCT` to undo that hides the problem; `EXISTS` states the real question and returns each parent once.',
      },
    ],
    api: [
      {
        name: 'Scalar subquery',
        signature: '(SELECT one_value FROM ...)',
        summary: 'Used as a value; NULL when it returns no row.',
      },
      {
        name: 'IN / NOT IN',
        signature: 'x IN (SELECT col FROM ...)',
        summary: 'Membership in the subquery’s list; `NOT IN` breaks on NULLs.',
      },
      {
        name: 'EXISTS / NOT EXISTS',
        signature: 'EXISTS (SELECT 1 FROM ... WHERE ...)',
        summary: 'True if the subquery returns at least one row.',
      },
      {
        name: 'ANY / ALL',
        signature: 'x > ALL (SELECT col FROM ...)',
        summary: 'Compare with some or every value of a list.',
      },
    ],
    patterns: [
      {
        title: 'Permission and feature checks',
        text: 'Applications often ask "may this user see this document?" as `EXISTS (SELECT 1 FROM grants g WHERE g.user_id = $1 AND g.document_id = d.id)`. The check stops at the first match and never duplicates rows.',
      },
      {
        title: 'Comparisons with a benchmark',
        text: 'Scalar subqueries supply benchmarks for highlighting rows: prices above the category average, orders larger than the customer’s usual order, sessions longer than the median.',
      },
    ],
    docs: [
      doc(
        'PostgreSQL 17: Subquery expressions',
        'https://www.postgresql.org/docs/17/functions-subquery.html',
      ),
      doc(
        'PostgreSQL 17: Value expressions (scalar subqueries)',
        'https://www.postgresql.org/docs/17/sql-expressions.html',
      ),
      doc(
        'PostgreSQL 17: Table expressions (subqueries in FROM)',
        'https://www.postgresql.org/docs/17/queries-table-expressions.html',
      ),
    ],
  },
];
