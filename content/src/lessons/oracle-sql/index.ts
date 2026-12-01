import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, sql, text } from '../helpers';

const EXAM_RESULTS = text(`STUDENT  SUBJECT  SCORE
-------  -------  -----
Noor     math        91
Pavel    math        78
Ruth     physics     91
Sami     physics     85
Tara     math        66
Umar     physics     72`);

const SUBSCRIPTIONS = text(`ID  PLAN   FEE  CREDIT  COUPON
--  -----  ---  ------  ------
 1  basic   10  NULL    NULL
 2  plus    20  5       SPRING
 3  plus    20  0       NULL
 4  pro     35  NULL    VIP`);

export const oracleSqlLessons: readonly LessonSource[] = [
  {
    skillId: 'ora-row-limiting',
    version: 1,
    versions: 'Oracle Database 12c and later; written for Oracle Database 23ai',
    summary:
      'Selecting expressions from `DUAL`, and returning only the first rows of a result with `FETCH FIRST`, `OFFSET` and the older `ROWNUM` pseudocolumn, without falling into its ordering trap.',
    objectives: [
      'Evaluate expressions with `SELECT ... FROM dual`, and know when Oracle 23ai lets you omit the `FROM` clause.',
      'Return the top N rows with `ORDER BY ... FETCH FIRST n ROWS ONLY`, and include ties with `WITH TIES`.',
      'Page through a sorted result with `OFFSET ... ROWS FETCH NEXT ... ROWS ONLY`, or take a percentage of it.',
      'Explain when `ROWNUM` is assigned, and write a correct top-N query with it.',
      'Get the top rows per group with `ROW_NUMBER()`.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Oracle has no `LIMIT` or `TOP` clause like PostgreSQL or SQL Server. Since 12c it supports the SQL-standard row-limiting clause, written after `ORDER BY`: the rows are sorted first and then cut. Older code uses the `ROWNUM` pseudocolumn instead, which is numbered before sorting and is the source of a classic bug. The examples use this table.',
      },
      { kind: 'code', caption: 'The exam_results table.', code: EXAM_RESULTS },
      {
        kind: 'code',
        caption: 'The three best scores, with a tie-breaker.',
        code: sql(`SELECT student, score
FROM exam_results
ORDER BY score DESC, student
FETCH FIRST 3 ROWS ONLY;

-- STUDENT  SCORE
-- -------  -----
-- Noor        91
-- Ruth        91
-- Sami        85`),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'The words in the clause are interchangeable pairs: `FIRST` or `NEXT`, and `ROW` or `ROWS`. `FETCH NEXT 1 ROW ONLY` and `FETCH FIRST 1 ROWS ONLY` mean the same thing; pick whichever reads best.',
      },
    ],
    concepts: [
      {
        term: '`DUAL`',
        text: 'A built-in table with exactly one row and one column (`DUMMY`, holding `X`). Selecting an expression from it evaluates the expression once: `SELECT SYSDATE FROM dual`. Before 23ai every `SELECT` needed a `FROM` clause, which is why `DUAL` appears throughout older code; Oracle Database 23ai also accepts `SELECT SYSDATE;`.',
      },
      {
        term: 'The row-limiting clause',
        text: '`[OFFSET m ROWS] FETCH {FIRST | NEXT} n [PERCENT] {ROW | ROWS} {ONLY | WITH TIES}` comes after `ORDER BY` and is applied to the sorted result. `OFFSET` can also be used alone to skip rows.',
      },
      {
        term: '`ONLY` versus `WITH TIES`',
        text: '`ONLY` returns exactly n rows (or fewer if there are not enough). `WITH TIES` also returns every further row whose `ORDER BY` values equal those of the last row, so it may return more than n. It needs an `ORDER BY` to define what a tie is.',
      },
      {
        term: '`PERCENT`',
        text: '`FETCH FIRST 30 PERCENT ROWS ONLY` returns that share of the rows, rounded up: 30 percent of 6 rows is 1.8, so 2 rows.',
      },
      {
        term: '`ROWNUM`',
        text: 'A pseudocolumn numbered 1, 2, 3 as rows come out of the `FROM` and `WHERE` stage, before `ORDER BY` runs. A row gets the next number only if it passes the `WHERE` clause, so `ROWNUM <= n` works, while `ROWNUM = 2` or `ROWNUM > 1` can never be true: every candidate would be number 1, fail, and be discarded.',
      },
      {
        term: 'Top N per group',
        text: 'The row-limiting clause limits the whole result, never each group. For "best per subject" number the rows inside each group with `ROW_NUMBER() OVER (PARTITION BY ... ORDER BY ...)` in a subquery, then filter on that number outside it, because window functions cannot appear in `WHERE`.',
      },
    ],
    syntax: [
      {
        title: 'Row limiting after ORDER BY',
        code: fragment(
          'sql',
          `ORDER BY sort_keys
[OFFSET m ROWS]
FETCH FIRST n ROWS ONLY;          -- or WITH TIES, or n PERCENT ROWS ONLY`,
        ),
      },
    ],
    examples: [
      {
        title: 'Expressions from DUAL',
        goal: 'Evaluate a calculation and a function without reading any real table.',
        code: sql(`SELECT 7 * 6 AS answer, UPPER('dual') AS word FROM dual;

-- ANSWER  WORD
-- ------  ----
--     42  DUAL

-- Oracle Database 23ai and later: FROM is optional
SELECT 7 * 6 AS answer;`),
        steps: [
          '`DUAL` has one row, so the expressions are evaluated once and one row comes back.',
          'Selecting the same expressions from `exam_results` would return six identical rows, one per row of that table.',
          'On 23ai the `FROM dual` can be left out, but code that must also run on 19c should keep it.',
        ],
      },
      {
        title: 'Ties at the cut-off',
        goal: 'Return the top score, and everyone who shares it.',
        code: sql(`SELECT student, score
FROM exam_results
ORDER BY score DESC
FETCH FIRST 1 ROW WITH TIES;

-- STUDENT  SCORE
-- -------  -----
-- Noor        91
-- Ruth        91`),
        steps: [
          'Sorting puts both 91s at the top.',
          '`FETCH FIRST 1 ROW` would pick one of them, and which one is not defined because their sort values are equal.',
          '`WITH TIES` returns the first row and every row equal to it on the `ORDER BY` keys: 2 rows.',
          'Adding `student` as a second sort key would remove the tie, and `WITH TIES` would then return only Noor.',
        ],
      },
      {
        title: 'The ROWNUM ordering trap',
        goal: 'See why `ROWNUM` and `ORDER BY` in the same query select the wrong rows.',
        code: sql(`-- Wrong: numbers rows as they are read, then sorts the two it kept
SELECT student, score
FROM exam_results
WHERE ROWNUM <= 2
ORDER BY score DESC;
-- Any two students, for example Noor 91 and Pavel 78

-- Right (pre-12c style): sort in an inline view, then number
SELECT student, score
FROM (SELECT student, score FROM exam_results ORDER BY score DESC, student)
WHERE ROWNUM <= 2;
-- Noor 91, Ruth 91`),
        steps: [
          'In the first query, `ROWNUM <= 2` stops after the first two rows read from the table, in whatever order they are stored.',
          '`ORDER BY` then sorts only those two rows, so the result looks sorted but is not the top two.',
          'In the second query the inner query sorts all rows; `ROWNUM` is assigned as the sorted rows leave it.',
          'On 12c and later, `ORDER BY score DESC, student FETCH FIRST 2 ROWS ONLY` is clearer and does the same.',
        ],
      },
      {
        title: 'Pages and percentages',
        goal: 'Show page 2 of an alphabetical list, two names per page, and the top half by score.',
        code: sql(`SELECT student
FROM exam_results
ORDER BY student
OFFSET 2 ROWS FETCH NEXT 2 ROWS ONLY;
-- Ruth
-- Sami

SELECT student, score
FROM exam_results
ORDER BY score DESC, student
FETCH FIRST 50 PERCENT ROWS ONLY;
-- Noor 91, Ruth 91, Sami 85`),
        steps: [
          'Alphabetically the students are Noor, Pavel, Ruth, Sami, Tara, Umar.',
          'Page 2 of size 2 skips (2 - 1) × 2 = 2 rows and fetches the next 2: Ruth and Sami.',
          '50 percent of 6 rows is exactly 3 rows.',
          '`student` is a unique tie-breaker, so each page boundary is the same every time the query runs.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Combining `ROWNUM` and `ORDER BY` in one query block',
        text: '`ROWNUM` is assigned before sorting, so the query keeps arbitrary rows and then sorts them. Sort in an inline view first, or use `FETCH FIRST`.',
      },
      {
        title: 'Skipping rows with `ROWNUM > n` or `ROWNUM = n`',
        text: 'These conditions return no rows at all, because no row can receive number 2 without a row 1 having passed first. Use `OFFSET n ROWS`, or number the rows with `ROW_NUMBER()` in a subquery and filter outside it.',
        wrong: fragment('sql', 'SELECT student FROM exam_results WHERE ROWNUM = 3;   -- no rows'),
        right: fragment(
          'sql',
          'SELECT student FROM exam_results ORDER BY student OFFSET 2 ROWS FETCH NEXT 1 ROW ONLY;',
        ),
      },
      {
        title: 'Limiting without a deterministic order',
        text: 'Without `ORDER BY`, or with ties on the sort keys, `FETCH FIRST` may return different rows from one run to the next. Add a unique column as the last sort key, or use `WITH TIES` if all tied rows belong in the result.',
      },
      {
        title: 'Expecting `FETCH FIRST` to work per group',
        text: '`FETCH FIRST 1 ROW ONLY` returns one row for the whole query, not one per subject. Use `ROW_NUMBER()` partitioned by the group.',
      },
      {
        title: 'Porting `LIMIT` or `TOP` from another database',
        text: 'Queries written for PostgreSQL (`LIMIT 5`) or SQL Server (`TOP (5)`) must be rewritten with the row-limiting clause after `ORDER BY`.',
      },
    ],
    api: [
      {
        name: 'DUAL',
        signature: 'SELECT expr FROM dual',
        summary: 'One-row table for evaluating expressions.',
      },
      {
        name: 'FETCH FIRST',
        signature: 'FETCH FIRST n ROWS ONLY',
        summary: 'Keeps the first n rows of the sorted result.',
      },
      {
        name: 'WITH TIES',
        signature: 'FETCH FIRST n ROWS WITH TIES',
        summary: 'Also keeps rows equal to the last row on the `ORDER BY` keys.',
      },
      { name: 'OFFSET', signature: 'OFFSET m ROWS', summary: 'Skips m rows before fetching.' },
      {
        name: 'PERCENT',
        signature: 'FETCH FIRST p PERCENT ROWS ONLY',
        summary: 'Keeps p percent of the rows, rounded up.',
      },
      {
        name: 'ROWNUM',
        signature: 'WHERE ROWNUM <= n',
        summary: 'Pseudocolumn numbered before `ORDER BY`; legacy top-N.',
      },
      {
        name: 'ROW_NUMBER',
        signature: 'ROW_NUMBER() OVER (PARTITION BY g ORDER BY k)',
        summary: 'Numbers rows within each group, for top N per group.',
      },
    ],
    patterns: [
      {
        title: 'Best result per subject',
        text: 'Leaderboards and "latest record per customer" reports number rows per group and keep number 1. Adding a unique tie-breaker to the window’s `ORDER BY` guarantees exactly one row per group.',
        code: sql(`SELECT subject, student, score
FROM (
  SELECT subject, student, score,
         ROW_NUMBER() OVER (PARTITION BY subject ORDER BY score DESC, student) AS rn
  FROM exam_results
)
WHERE rn = 1;

-- SUBJECT  STUDENT  SCORE
-- -------  -------  -----
-- math     Noor        91
-- physics  Ruth        91`),
      },
      {
        title: 'Paging in an API',
        text: 'Web APIs typically bind the page size and the offset as variables: `OFFSET :skip ROWS FETCH NEXT :page_size ROWS ONLY`, with a unique key at the end of `ORDER BY`. For very deep pages, filter on the last key seen instead of skipping rows.',
      },
    ],
    docs: [
      doc(
        'Oracle 23ai SQL Reference: SELECT (row limiting clause)',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/SELECT.html',
      ),
      doc(
        'Oracle 23ai SQL Reference: ROWNUM pseudocolumn',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/ROWNUM-Pseudocolumn.html',
      ),
      doc(
        'Oracle 23ai SQL Reference: Selecting from the DUAL table',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/Selecting-from-the-DUAL-Table.html',
      ),
    ],
  },
  {
    skillId: 'ora-nulls',
    version: 1,
    versions: 'Oracle Database 12c and later; written for Oracle Database 23ai',
    summary:
      'How Oracle represents missing values, how NULL spreads through comparisons, arithmetic and aggregates, which function to use to replace it, and the Oracle rule that an empty string is NULL.',
    objectives: [
      'Test for missing values with `IS NULL` and `IS NOT NULL`, and predict what comparisons with NULL return.',
      'Replace NULL with `NVL`, `NVL2` or `COALESCE`, and choose between them.',
      'Explain how NULL affects arithmetic, concatenation and aggregate functions.',
      'Apply Oracle’s rule that a zero-length string is NULL, and write filters that respect it.',
      'Avoid the `NOT IN` trap when a list or subquery contains NULL.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'NULL marks a value that is missing or unknown. It is not zero, not a space and not false. Most operations involving NULL produce NULL, and a `WHERE` clause keeps a row only when its condition is true, so a NULL quietly removes rows. The examples use this table, where `credit` and `coupon` are optional.',
      },
      { kind: 'code', caption: 'The subscriptions table.', code: SUBSCRIPTIONS },
      {
        kind: 'paragraph',
        text: "Oracle adds one rule that other databases do not have: a character value of length zero is NULL. Inserting `''` into a `VARCHAR2` column stores NULL, and `''` in an expression behaves exactly like NULL. Code moved between Oracle and PostgreSQL or SQL Server often breaks right here.",
      },
      {
        kind: 'note',
        tone: 'warning',
        text: "Because `''` is NULL, the condition `coupon = ''` is never true in Oracle, and `coupon <> ''` is never true either. Test with `IS NULL` and `IS NOT NULL`.",
      },
    ],
    concepts: [
      {
        term: 'Comparisons with NULL',
        text: '`=`, `<>`, `<` and the other comparison operators return NULL (unknown) when either side is NULL, even `NULL = NULL`. `IS NULL` and `IS NOT NULL` are the only tests that always return true or false.',
      },
      {
        term: 'Arithmetic and concatenation',
        text: "Arithmetic with NULL gives NULL: `fee - credit` is NULL when `credit` is NULL. Concatenation is the exception in Oracle: `||` treats NULL as an empty string, so `'Plan: ' || NULL` is `Plan: `. (PostgreSQL returns NULL here, and so does SQL Server with `+`.)",
      },
      {
        term: '`NVL`',
        text: '`NVL(expr, replacement)` returns `replacement` when `expr` is NULL, otherwise `expr`. Exactly two arguments. Oracle evaluates both arguments, and generally converts the replacement to the data type of the first one.',
      },
      {
        term: '`NVL2`',
        text: '`NVL2(expr, if_not_null, if_null)` chooses between two values depending on whether `expr` is NULL. Note the order: the not-NULL case comes first.',
      },
      {
        term: '`COALESCE` and `NULLIF`',
        text: '`COALESCE(a, b, c, ...)` returns the first argument that is not NULL, takes any number of arguments, stops evaluating as soon as it finds one, and is standard SQL. `NULLIF(a, b)` does the reverse: it returns NULL when `a = b`, which is handy for turning a placeholder such as 0 into NULL.',
      },
      {
        term: 'Aggregates skip NULL',
        text: '`COUNT(column)`, `SUM`, `AVG`, `MIN` and `MAX` ignore NULLs; only `COUNT(*)` counts rows regardless of content. An average over a column with NULLs is the average of the known values, not of all rows.',
      },
      {
        term: '`NOT IN` with a NULL',
        text: '`x NOT IN (a, NULL)` expands to `x <> a AND x <> NULL`. The second comparison is unknown, so the whole condition can never be true and the query returns no rows. Use `NOT EXISTS`, or filter NULLs out of the subquery.',
      },
    ],
    examples: [
      {
        title: 'NULL in arithmetic',
        goal: 'Compute the amount due as fee minus credit, where a missing credit means no credit.',
        code: sql(`SELECT id,
       fee - credit           AS due_raw,
       fee - NVL(credit, 0)   AS due
FROM subscriptions
ORDER BY id;

-- ID  DUE_RAW  DUE
-- --  -------  ---
--  1  NULL      10
--  2  15        15
--  3  20        20
--  4  NULL      35`),
        steps: [
          'Rows 1 and 4 have no credit, so `fee - credit` is NULL for them: the amount is unknown, not 10 or 35.',
          '`NVL(credit, 0)` replaces the missing credit with 0 before the subtraction.',
          'Row 3 has a real credit of 0, which is a value; `NVL` leaves it alone.',
          '`COALESCE(credit, 0)` would give the same result here.',
        ],
      },
      {
        title: 'The empty string is NULL',
        goal: 'See what happens to an empty coupon code in Oracle.',
        code: sql(`INSERT INTO subscriptions (id, plan, fee, credit, coupon)
VALUES (5, 'basic', 10, NULL, '');

SELECT COUNT(*) FROM subscriptions WHERE coupon = '';
-- 0

SELECT COUNT(*) FROM subscriptions WHERE coupon IS NULL;
-- 3   (ids 1, 3 and 5)

SELECT LENGTH(''), 'Code: ' || '' || 'none' FROM dual;
-- NULL   Code: none`),
        steps: [
          'The insert stores NULL in `coupon`, not a zero-length string.',
          "`coupon = ''` compares with NULL, which is never true, so the count is 0, even for row 5.",
          '`IS NULL` finds rows 1, 3 and 5.',
          "`LENGTH('')` is `LENGTH(NULL)`, which is NULL rather than 0; the concatenation simply skips the NULL.",
          "A single space `' '` is a real one-character value and is not NULL.",
        ],
      },
      {
        title: 'Choosing a NULL function',
        goal: 'Produce display values for coupon and credit.',
        code: sql(`SELECT id,
       NVL(coupon, 'none')                       AS coupon_shown,
       NVL2(coupon, 'discounted', 'full price')  AS pricing,
       COALESCE(credit, 0)                       AS credit_shown,
       NULLIF(credit, 0)                         AS real_credit
FROM subscriptions
WHERE id <= 4
ORDER BY id;

-- ID  COUPON_SHOWN  PRICING     CREDIT_SHOWN  REAL_CREDIT
-- --  ------------  ----------  ------------  -----------
--  1  none          full price             0  NULL
--  2  SPRING        discounted             5  5
--  3  none          full price             0  NULL
--  4  VIP           discounted             0  NULL`),
        steps: [
          '`NVL` fills the gap in `coupon` with a fixed label.',
          '`NVL2` returns its second argument when `coupon` has a value and its third when it is NULL.',
          '`COALESCE(credit, 0)` gives 0 for both a missing credit (rows 1, 4) and a zero credit (row 3).',
          '`NULLIF(credit, 0)` goes the other way: row 3’s 0 becomes NULL, so only row 2 has a real credit.',
        ],
      },
      {
        title: 'Averages with missing values',
        goal: 'Compare counts and averages with and without NULLs.',
        code: sql(`SELECT COUNT(*), COUNT(credit), SUM(credit),
       AVG(credit), AVG(NVL(credit, 0))
FROM subscriptions
WHERE id <= 4;

-- COUNT(*)  COUNT(CREDIT)  SUM(CREDIT)  AVG(CREDIT)  AVG(NVL(CREDIT,0))
-- --------  -------------  -----------  -----------  ------------------
--        4              2            5          2.5                1.25`),
        steps: [
          '`COUNT(*)` counts all four rows; `COUNT(credit)` counts only the two non-NULL credits (5 and 0).',
          '`AVG(credit)` is 5 / 2 = 2.5, the average of the known credits.',
          '`AVG(NVL(credit, 0))` treats missing credits as 0: 5 / 4 = 1.25.',
          'Which one is right depends on the question: "average credit given" or "average credit per subscription".',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Testing for an empty string',
        text: "Habits from other databases lead to `WHERE coupon = ''` or `coupon <> ''`. In Oracle both compare with NULL and match nothing.",
        wrong: fragment('sql', "SELECT id FROM subscriptions WHERE coupon <> '';      -- no rows"),
        right: fragment(
          'sql',
          'SELECT id FROM subscriptions WHERE coupon IS NOT NULL; -- ids 2 and 4',
        ),
      },
      {
        title: 'Treating NULL and 0 as the same',
        text: '`NVL(credit, 0) = 0` matches both a missing credit and a real zero. If the question is "no credit recorded", use `credit IS NULL`; if it is "nothing credited", the `NVL` form is right. Decide which you mean.',
      },
      {
        title: 'Passing three arguments to `NVL`',
        text: '`NVL` takes exactly two. For a chain of fallbacks, use `COALESCE(credit, bonus, 0)`.',
      },
      {
        title: 'Mixing data types in the fallback',
        text: "`NVL(credit, 'none')` tries to turn `none` into a number and fails, and `COALESCE` rejects arguments of different type groups. Convert explicitly: `NVL(TO_CHAR(credit), 'none')`.",
      },
      {
        title: 'Using `NOT IN` with a nullable list',
        text: 'One NULL in the list or subquery makes `NOT IN` return no rows at all. Prefer `NOT EXISTS`, or add `WHERE col IS NOT NULL` inside the subquery.',
      },
    ],
    api: [
      {
        name: 'IS NULL',
        signature: 'expr IS [NOT] NULL',
        summary: 'Tests for a missing value; always true or false.',
      },
      {
        name: 'NVL',
        signature: 'NVL(expr, replacement)',
        summary: 'Replacement when `expr` is NULL; Oracle-specific, two arguments.',
      },
      {
        name: 'NVL2',
        signature: 'NVL2(expr, if_not_null, if_null)',
        summary: 'Chooses a value by whether `expr` is NULL.',
      },
      {
        name: 'COALESCE',
        signature: 'COALESCE(a, b, ...)',
        summary: 'First non-NULL argument; standard SQL, short-circuits.',
      },
      { name: 'NULLIF', signature: 'NULLIF(a, b)', summary: 'NULL when `a = b`, otherwise `a`.' },
      {
        name: 'LNNVL',
        signature: 'LNNVL(condition)',
        summary: 'True when the condition is false or unknown; occasionally used in `WHERE`.',
      },
    ],
    patterns: [
      {
        title: 'Optional values in reports',
        text: "Reports display missing data with a label (`NVL(phone, 'not given')`) but compute with the raw column, so that counts and averages are not distorted by made-up zeros.",
      },
      {
        title: 'Portable NULL handling',
        text: "Code that must run on several databases uses `COALESCE`, `IS NULL` and `NOT EXISTS`, and never relies on `''` being either NULL or a value. Validation in the application usually converts empty input to NULL before it reaches the database, which makes all databases behave alike.",
      },
    ],
    docs: [
      doc(
        'Oracle 23ai SQL Reference: Nulls',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/Nulls.html',
      ),
      doc(
        'Oracle 23ai SQL Reference: NVL',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/NVL.html',
      ),
      doc(
        'Oracle 23ai SQL Reference: COALESCE',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/COALESCE.html',
      ),
      doc(
        'Oracle 23ai SQL Reference: NVL2',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/NVL2.html',
      ),
    ],
  },
  {
    skillId: 'ora-dates',
    version: 1,
    versions: 'Oracle Database 19c and later (written for Oracle Database 23ai)',
    summary:
      'Working with Oracle `DATE` values, which always carry a time of day: literals, formatting with `TO_CHAR`, day and month arithmetic, and filters that do not lose rows to the hidden time.',
    objectives: [
      'Explain what an Oracle `DATE` stores and write unambiguous date and timestamp literals.',
      'Format dates with `TO_CHAR` format models and parse text with `TO_DATE` and an explicit format.',
      'Do day arithmetic with `+`, `-` and `TRUNC`, and calendar arithmetic with `ADD_MONTHS`, `MONTHS_BETWEEN` and `LAST_DAY`.',
      'Extract the year, month or day with `EXTRACT`, and group rows by a date part.',
      'Filter a whole day or year with a half-open range so rows with a time of day are not missed.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Oracle’s `DATE` type holds a date and a time, to the second, even when the time is midnight and no tool displays it. This one fact is behind most date surprises in Oracle SQL. The lesson uses a small `rentals` table; the car for rental 3 is still out.',
      },
      {
        kind: 'code',
        caption: 'The rentals table (times shown in full).',
        code: text(`ID  CUSTOMER  PICKED_UP            RETURNED_AT
--  --------  -------------------  -------------------
 1  Hollis    2024-01-31 09:15:00  2024-02-03 08:00:00
 2  Ines      2024-02-29 17:40:00  2024-03-01 10:30:00
 3  Joaquin   2024-03-05 00:00:00  NULL
 4  Kateryna  2024-03-05 13:20:00  2024-03-12 13:20:00`),
      },
      {
        kind: 'code',
        caption: 'Formatting a date and charging per started day.',
        code: sql(`SELECT customer,
       TO_CHAR(picked_up, 'YYYY-MM-DD HH24:MI') AS pickup,
       CEIL(returned_at - picked_up)          AS billed_days
FROM rentals
ORDER BY id;

-- CUSTOMER  PICKUP            BILLED_DAYS
-- --------  ----------------  -----------
-- Hollis    2024-01-31 09:15            3
-- Ines      2024-02-29 17:40            1
-- Joaquin   2024-03-05 00:00         NULL
-- Kateryna  2024-03-05 13:20            7`),
      },
      {
        kind: 'paragraph',
        text: 'Subtracting two dates gives a number of days, with the time difference as a fraction: Hollis kept the car for about 2.95 days and Ines for about 0.70, so `CEIL` bills 3 and 1. How a `DATE` is displayed without `TO_CHAR` depends on the session setting `NLS_DATE_FORMAT`, which is why reports should always format dates explicitly.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: "`DATE '2024-03-05'` means midnight at the start of that day. Comparing a column that has times with it (`= DATE '2024-03-05'`) matches only rows stamped exactly 00:00:00.",
      },
    ],
    concepts: [
      {
        term: 'Date and timestamp types',
        text: '`DATE` stores year to second. `TIMESTAMP` adds fractional seconds, and `TIMESTAMP WITH TIME ZONE` also stores the zone. `SYSDATE` returns the database server’s current date and time as a `DATE`; `SYSTIMESTAMP` returns a timestamp with time zone; `CURRENT_DATE` uses the session’s time zone.',
      },
      {
        term: 'Literals and conversion',
        text: "An ANSI literal, `DATE '2024-03-05'` or `TIMESTAMP '2024-03-05 13:20:00'`, always uses the ISO layout. A plain string such as `'05-MAR-24'` is converted using the session’s `NLS_DATE_FORMAT` and breaks when that setting differs. With `TO_DATE`, always pass the format: `TO_DATE('05.03.2024 13:20', 'DD.MM.YYYY HH24:MI')`.",
      },
      {
        term: 'Day arithmetic',
        text: "`date + n` and `date - n` move by n days, and fractions are times: `+ 1/24` is one hour. `date2 - date1` is a number of days. `TRUNC(d)` sets the time to midnight; `TRUNC(d, 'MM')` and `TRUNC(d, 'YYYY')` go back to the first day of the month or year. Interval literals work too: `d + INTERVAL '90' MINUTE`.",
      },
      {
        term: 'Calendar months',
        text: '`ADD_MONTHS(d, n)` moves by whole months and keeps the day number when it exists. If the input is the last day of its month, or the target month is too short, the result is the last day of the target month. `MONTHS_BETWEEN(later, earlier)` returns months with a fraction based on a 31-day month, and a whole number when both days are the same day of the month or both are month ends. `LAST_DAY(d)` returns the month’s last day.',
      },
      {
        term: 'Format models',
        text: '`YYYY` year, `MM` month number, `MON` and `MONTH` month name, `DD` day, `DY` weekday, `HH24` hour, `MI` minute, `SS` second, `Q` quarter, `IW` ISO week. `MONTH` is padded with spaces to the longest month name; the `FM` prefix (`FMMonth`) removes the padding.',
      },
      {
        term: '`EXTRACT`',
        text: "`EXTRACT(YEAR FROM d)`, `MONTH` and `DAY` return numbers from a `DATE`. `HOUR`, `MINUTE` and `SECOND` can be extracted only from a `TIMESTAMP` (or an interval); for a `DATE`, use `TO_CHAR(d, 'HH24')` or cast it to a timestamp first.",
      },
    ],
    examples: [
      {
        title: 'Selecting one whole day',
        goal: 'Find every rental picked up on 5 March 2024, whatever the time.',
        code: sql(`SELECT customer FROM rentals
WHERE picked_up = DATE '2024-03-05';
-- Joaquin                       (1 row)

SELECT customer FROM rentals
WHERE picked_up >= DATE '2024-03-05'
  AND picked_up <  DATE '2024-03-06';
-- Joaquin
-- Kateryna                      (2 rows)`),
        steps: [
          'The literal is midnight. Only Joaquin’s rental, stamped exactly 00:00:00, is equal to it.',
          'The half-open range covers every second of the day: from midnight inclusive to the next midnight exclusive.',
          "`TRUNC(picked_up) = DATE '2024-03-05'` returns the same two rows, but applying a function to the column prevents a normal index on `picked_up` from being used for a range scan.",
          "The same shape works for a month or a year: `>= DATE '2024-01-01' AND < DATE '2025-01-01'`.",
        ],
      },
      {
        title: 'Month arithmetic at the end of the month',
        goal: 'See how `ADD_MONTHS`, `LAST_DAY` and `MONTHS_BETWEEN` treat month ends.',
        code: sql(`SELECT ADD_MONTHS(DATE '2025-01-30', 1)  AS a,   -- 2025-02-28
       ADD_MONTHS(DATE '2025-04-30', 1)  AS b,   -- 2025-05-31
       ADD_MONTHS(DATE '2025-03-15', -2) AS c,   -- 2025-01-15
       LAST_DAY(DATE '2025-02-10')       AS d,   -- 2025-02-28
       MONTHS_BETWEEN(DATE '2025-06-15', DATE '2025-03-15')           AS e,  -- 3
       ROUND(MONTHS_BETWEEN(DATE '2025-06-20', DATE '2025-03-15'), 3) AS f   -- 3.161
FROM dual;`),
        steps: [
          '`a`: 30 February does not exist, so the result is the last day of February.',
          '`b`: 30 April is the last day of April, so the result is the last day of May (31), not 30 May.',
          '`c`: a negative count moves backwards, keeping the day number.',
          '`e`: both dates are the 15th, so the difference is exactly 3 months.',
          '`f`: three months plus 5 extra days, counted as 5/31 of a month.',
          'In Oracle Database 23ai the `FROM dual` can be omitted; it is still accepted, and required in older versions.',
        ],
      },
      {
        title: 'Completed years versus year numbers',
        goal: 'Compute the age in completed years on 1 June 2025 of someone born on 20 August 1990.',
        code: sql(`SELECT TRUNC(MONTHS_BETWEEN(DATE '2025-06-01', DATE '1990-08-20') / 12) AS full_years,
       EXTRACT(YEAR FROM DATE '2025-06-01')
         - EXTRACT(YEAR FROM DATE '1990-08-20')                          AS year_diff
FROM dual;

-- FULL_YEARS  YEAR_DIFF
-- ----------  ---------
--         34         35`),
        steps: [
          '`MONTHS_BETWEEN` gives about 417.39 months; divided by 12 that is about 34.78 years.',
          '`TRUNC` keeps the completed years, 34. `ROUND` would give 35, which is also wrong.',
          'Subtracting the year numbers ignores the day of the year: the birthday in August 2025 has not happened yet.',
        ],
      },
      {
        title: 'Counting per month',
        goal: 'Count rentals per pickup month, in calendar order.',
        code: sql(`SELECT TO_CHAR(picked_up, 'YYYY-MM') AS month, COUNT(*) AS rentals
FROM rentals
GROUP BY TO_CHAR(picked_up, 'YYYY-MM')
ORDER BY month;

-- MONTH    RENTALS
-- -------  -------
-- 2024-01        1
-- 2024-02        1
-- 2024-03        2`),
        steps: [
          'Each date becomes text such as `2024-03`, and rows with the same text form a group.',
          'Year first, then a two-digit month, makes the text sort in calendar order; `MON-YYYY` would not.',
          'Before Oracle Database 23ai the expression must be repeated in `GROUP BY`; 23ai also accepts the alias, `GROUP BY month`.',
          '`EXTRACT(MONTH FROM picked_up)` would merge March 2024 with March of every other year.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Writing `MM` for minutes',
        text: "`MM` is the month; minutes are `MI`. `TO_CHAR(d, 'HH24:MM')` prints the month number where the minutes should be, and nothing reports an error.",
      },
      {
        title: 'Ending a range with `BETWEEN` and a date',
        text: "`BETWEEN DATE '2024-03-01' AND DATE '2024-03-05'` stops at midnight at the start of 5 March, so Kateryna’s 13:20 pickup is outside. Use `>= start AND < day after end`.",
      },
      {
        title: 'Relying on implicit string conversion',
        text: "`WHERE picked_up > '05-03-2024'` works only if the session’s date format happens to match the string. Use an ANSI literal or `TO_DATE` with an explicit format.",
        wrong: fragment('sql', "WHERE picked_up > TO_DATE('05-03-2024')"),
        right: fragment('sql', "WHERE picked_up > TO_DATE('05-03-2024', 'DD-MM-YYYY')"),
      },
      {
        title: 'Extracting the hour from a `DATE`',
        text: "`EXTRACT(HOUR FROM picked_up)` fails with ORA-30076 (invalid extract field for extract source), because `DATE` only supports year, month and day there. Use `TO_NUMBER(TO_CHAR(picked_up, 'HH24'))` or `EXTRACT(HOUR FROM CAST(picked_up AS TIMESTAMP))`.",
      },
      {
        title: 'Forgetting the padding of `MONTH`',
        text: "`TO_CHAR(d, 'Month') || ' report'` gives `March     report`, because month names are padded to nine characters. Write `'FMMonth'` to drop the padding.",
      },
    ],
    api: [
      { name: 'SYSDATE', summary: 'Current date and time of the database server, as a `DATE`.' },
      {
        name: 'TO_CHAR',
        signature: "TO_CHAR(d, 'YYYY-MM-DD HH24:MI')",
        summary: 'Formats a date as text with a format model.',
      },
      {
        name: 'TO_DATE',
        signature: "TO_DATE('31.01.2024', 'DD.MM.YYYY')",
        summary: 'Parses text into a `DATE` using the given format.',
      },
      {
        name: 'TRUNC',
        signature: "TRUNC(d [, 'MM' | 'YYYY' | 'IW'])",
        summary: 'Midnight of the day, or the start of the month, year or ISO week.',
      },
      {
        name: 'ADD_MONTHS',
        signature: 'ADD_MONTHS(d, n)',
        summary: 'Moves by n calendar months, clamping to the month end.',
      },
      {
        name: 'MONTHS_BETWEEN',
        signature: 'MONTHS_BETWEEN(later, earlier)',
        summary: 'Months between two dates, with a fraction.',
      },
      { name: 'LAST_DAY', signature: 'LAST_DAY(d)', summary: 'Last day of the month of `d`.' },
      {
        name: 'EXTRACT',
        signature: 'EXTRACT(YEAR FROM d)',
        summary: 'Year, month or day as a number (time fields need a timestamp).',
      },
    ],
    patterns: [
      {
        title: 'Period filters from parameters',
        text: 'Reports usually receive a start date and an end date. Convert them once into a half-open range, `col >= :from_date AND col < :to_date + 1`, so the filter covers the last day completely and an index on the column can still be used.',
      },
      {
        title: 'Due dates and billing periods',
        text: 'Subscriptions and contracts move in calendar months, not in multiples of 30 days. `ADD_MONTHS` keeps renewal dates on the same day of the month and handles month ends; `MONTHS_BETWEEN` measures terms and ages.',
      },
    ],
    docs: [
      doc(
        'Oracle Database 23ai SQL Reference: Format models',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/Format-Models.html',
      ),
      doc(
        'Oracle Database 23ai SQL Reference: ADD_MONTHS',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/ADD_MONTHS.html',
      ),
      doc(
        'Oracle Database 23ai SQL Reference: MONTHS_BETWEEN',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/MONTHS_BETWEEN.html',
      ),
      doc(
        'Oracle Database 23ai SQL Reference: EXTRACT (datetime)',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/EXTRACT-datetime.html',
      ),
    ],
  },
  {
    skillId: 'ora-decode-case',
    version: 1,
    versions: 'Oracle Database 19c and later (written for Oracle Database 23ai)',
    summary:
      'Choosing a value per row with Oracle’s `DECODE` function and the standard `CASE` expression, including how each treats NULL and how both power conditional counts.',
    objectives: [
      'Map codes to labels with `DECODE` and with a simple `CASE`.',
      'Classify rows by ranges and combined conditions with a searched `CASE`.',
      'Predict how `DECODE`, simple `CASE` and searched `CASE` handle NULL.',
      'Keep result types consistent, and know what happens when no branch matches.',
      'Count or sum categories in one pass with `COUNT(CASE ...)` and `SUM(CASE ...)`.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Both constructs return one value per row, chosen by comparing the row’s data. `DECODE` is an Oracle function that compares one expression with a list of values. `CASE` is the SQL-standard expression that can also test any condition, and works in PL/SQL as well. The examples use a `flights` table with one-letter status codes; one status and one gate are unknown.',
      },
      {
        kind: 'code',
        caption: 'S = scheduled, D = delayed, C = cancelled.',
        code: text(`ID  CODE   STATUS  DELAY_MIN  GATE
--  -----  ------  ---------  ----
 1  PS101  S               0  A4
 2  PS205  D              45  B1
 3  PS330  C            NULL  NULL
 4  PS412  D             130  A4
 5  PS518  NULL           10  C2`),
      },
      {
        kind: 'code',
        caption: '`DECODE` for codes, a searched `CASE` for ranges.',
        code: sql(`SELECT code,
       DECODE(status, 'S', 'Scheduled', 'D', 'Delayed', 'C', 'Cancelled', 'Unknown') AS status_text,
       CASE
         WHEN delay_min IS NULL THEN 'n/a'
         WHEN delay_min >= 60   THEN 'major'
         WHEN delay_min >= 15   THEN 'minor'
         ELSE 'on time'
       END AS delay_band
FROM flights
ORDER BY id;

-- CODE   STATUS_TEXT  DELAY_BAND
-- -----  -----------  ----------
-- PS101  Scheduled    on time
-- PS205  Delayed      minor
-- PS330  Cancelled    n/a
-- PS412  Delayed      major
-- PS518  Unknown      on time`),
      },
      {
        kind: 'paragraph',
        text: '`DECODE(expr, search1, result1, search2, result2, ..., default)` compares `expr` with each search value in turn and returns the result paired with the first match; the optional last argument is the default. Flight PS518 has no status, matches nothing, and gets the default.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Use `DECODE` or a simple `CASE` for "this column equals one of these values". Use a searched `CASE` for anything else: ranges, `IS NULL`, `LIKE`, or conditions on several columns. Prefer `CASE` in code that must also run on other databases.',
      },
    ],
    concepts: [
      {
        term: '`DECODE` compares for equality only',
        text: 'Every search value is compared with the same expression, so `DECODE` cannot express "greater than 60". The evaluation stops at the first match. Without a default, an unmatched value returns NULL.',
      },
      {
        term: '`DECODE` treats NULLs as equal',
        text: "Unlike `=`, `DECODE` considers a NULL expression to match a NULL search value. `DECODE(gate, NULL, 'not assigned', gate)` therefore works as a NULL test.",
      },
      {
        term: 'Simple `CASE`',
        text: '`CASE expr WHEN v1 THEN r1 WHEN v2 THEN r2 ELSE r END` is the standard counterpart of `DECODE`, but it compares with `=`, so a `WHEN NULL` branch can never match.',
      },
      {
        term: 'Searched `CASE`',
        text: '`CASE WHEN condition THEN result ... ELSE result END` evaluates the conditions in order and returns the first true one’s result. Order matters: put the most specific condition first.',
      },
      {
        term: 'No match means NULL',
        text: 'A `CASE` without `ELSE` and a `DECODE` without a default return NULL when nothing matches. That is useful inside `COUNT`, which ignores NULLs, and harmful when a label is expected.',
      },
      {
        term: 'Result types',
        text: 'All `THEN` and `ELSE` results of a `CASE` must have compatible types, or Oracle raises ORA-00932 (inconsistent datatypes). `DECODE` instead takes its return type from the first result and converts the others to it, which can fail at run time.',
      },
    ],
    examples: [
      {
        title: 'Three ways to test for a missing gate',
        goal: 'Show "not assigned" for flights without a gate.',
        code: sql(`SELECT code,
       DECODE(gate, NULL, 'not assigned', gate)                AS by_decode,
       CASE gate WHEN NULL THEN 'not assigned' ELSE gate END   AS simple_case,
       CASE WHEN gate IS NULL THEN 'not assigned' ELSE gate END AS searched_case
FROM flights
WHERE id IN (1, 3)
ORDER BY id;

-- CODE   BY_DECODE     SIMPLE_CASE  SEARCHED_CASE
-- -----  ------------  -----------  -------------
-- PS101  A4            A4           A4
-- PS330  not assigned  NULL         not assigned`),
        steps: [
          'For PS101 the gate is A4: no branch matches NULL, so all three return the gate.',
          '`DECODE` treats the NULL gate of PS330 as equal to the NULL search value.',
          'The simple `CASE` evaluates `gate = NULL`, which is unknown, falls through to `ELSE gate`, and returns NULL.',
          "The searched `CASE` uses `IS NULL` and works. `NVL(gate, 'not assigned')` would be the shortest form here.",
        ],
      },
      {
        title: 'Several counts in one pass',
        goal: 'In one row, count all flights, late flights (15 minutes or more), cancelled flights and flights at gate A4.',
        code: sql(`SELECT COUNT(*)                                     AS flights,
       COUNT(CASE WHEN delay_min >= 15 THEN 1 END)  AS late,
       SUM(DECODE(status, 'C', 1, 0))               AS cancelled,
       SUM(CASE WHEN gate = 'A4' THEN 1 ELSE 0 END) AS at_a4
FROM flights;

-- FLIGHTS  LATE  CANCELLED  AT_A4
-- -------  ----  ---------  -----
--       5     2          1      2`),
        steps: [
          'For `late`, the `CASE` yields 1 for PS205 and PS412 and NULL for the others; `COUNT` counts only the non-NULL values.',
          'For `cancelled`, `DECODE` yields 1 or 0 per row, and `SUM` adds them up.',
          "For `at_a4`, PS101 and PS412 contribute 1. The NULL gate of PS330 makes `gate = 'A4'` unknown, so its row takes the `ELSE 0` branch.",
          'Add `GROUP BY` to get the same counts per group, for example per gate or per day.',
        ],
      },
      {
        title: 'A custom sort order',
        goal: 'List delayed flights first, then scheduled, then cancelled, then unknown.',
        code: sql(`SELECT code, status
FROM flights
ORDER BY CASE status WHEN 'D' THEN 1 WHEN 'S' THEN 2 WHEN 'C' THEN 3 ELSE 4 END,
         code;

-- CODE   STATUS
-- -----  ------
-- PS205  D
-- PS412  D
-- PS101  S
-- PS330  C
-- PS518  NULL`),
        steps: [
          'The `CASE` turns each status into a rank that sorts in the order the business wants.',
          'The NULL status matches no `WHEN` and takes the `ELSE` rank 4.',
          '`code` breaks the tie between the two delayed flights.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Trying to express a range with `DECODE`',
        text: '`DECODE` only tests equality, so `DECODE(delay_min, >= 60, ...)` is not valid syntax. Old code used tricks such as `DECODE(SIGN(delay_min - 60), ...)`; a searched `CASE` is clearer.',
      },
      {
        title: 'Writing `WHEN NULL` in a simple `CASE`',
        text: 'The simple form compares with `=`, and nothing equals NULL. Use `CASE WHEN col IS NULL THEN ...`, `DECODE(col, NULL, ...)`, or `NVL`.',
      },
      {
        title: 'Mixing numbers and text in the results',
        text: "`CASE WHEN delay_min IS NULL THEN 'n/a' ELSE delay_min END` fails with ORA-00932. Convert so every branch has the same type.",
        wrong: fragment('sql', "CASE WHEN delay_min IS NULL THEN 'n/a' ELSE delay_min END"),
        right: fragment(
          'sql',
          "CASE WHEN delay_min IS NULL THEN 'n/a' ELSE TO_CHAR(delay_min) END",
        ),
      },
      {
        title: 'Putting the wide condition first',
        text: "In `CASE WHEN delay_min >= 15 THEN 'minor' WHEN delay_min >= 60 THEN 'major' ...`, a 130-minute delay stops at the first branch. Order range conditions from the most to the least restrictive.",
      },
      {
        title: 'Expecting 0 from `SUM` when nothing matches',
        text: '`SUM(CASE WHEN ... THEN 1 END)` returns NULL, not 0, when no row matches, because all the summed values are NULL. Add `ELSE 0`, or use `COUNT(CASE WHEN ... THEN 1 END)`, which returns 0.',
      },
    ],
    api: [
      {
        name: 'DECODE',
        signature: 'DECODE(expr, search1, result1 [, search2, result2 ...] [, default])',
        summary: 'Oracle-only equality mapping; NULL matches NULL; SQL only, not PL/SQL.',
      },
      {
        name: 'Simple CASE',
        signature: 'CASE expr WHEN value THEN result ... [ELSE result] END',
        summary: 'Standard equality mapping using `=`.',
      },
      {
        name: 'Searched CASE',
        signature: 'CASE WHEN condition THEN result ... [ELSE result] END',
        summary: 'First true condition wins; any condition allowed.',
      },
      {
        name: 'NVL / NVL2',
        signature: 'NVL(expr, fallback), NVL2(expr, if_not_null, if_null)',
        summary: 'Short forms for the common NULL cases.',
      },
    ],
    patterns: [
      {
        title: 'Reading legacy code',
        text: 'Older Oracle applications are full of `DECODE`, often nested several levels deep. Rewrite it as a simple or searched `CASE` when you touch it, remembering to turn any `NULL` search value into an explicit `IS NULL` branch.',
      },
      {
        title: 'Cross-tab reports',
        text: 'A status board with one column per status is a `GROUP BY` on the row dimension with one `COUNT(CASE WHEN status = ... THEN 1 END)` per column. It reads the table once and is easy to extend with another column.',
      },
    ],
    docs: [
      doc(
        'Oracle Database 23ai SQL Reference: DECODE',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/DECODE.html',
      ),
      doc(
        'Oracle Database 23ai SQL Reference: CASE expressions',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/CASE-Expressions.html',
      ),
      doc(
        'Oracle Database 23ai SQL Reference: NVL',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/NVL.html',
      ),
    ],
  },
  {
    skillId: 'ora-connect-by',
    version: 1,
    versions: 'Oracle Database 19c and later (written for Oracle Database 23ai)',
    summary:
      'Querying trees stored as parent references with Oracle’s `START WITH ... CONNECT BY PRIOR`, the `LEVEL` pseudocolumn, paths, roots and leaves, in tree order.',
    objectives: [
      'Walk a hierarchy downward or upward with `START WITH` and `CONNECT BY PRIOR`.',
      'Use `LEVEL` for depth and indentation, and keep the tree order with `ORDER SIBLINGS BY`.',
      'Build paths with `SYS_CONNECT_BY_PATH`, and find roots and leaves with `CONNECT_BY_ROOT` and `CONNECT_BY_ISLEAF`.',
      'Explain the difference between filtering in `WHERE` and pruning in `CONNECT BY`.',
      'Generate a series of rows with `CONNECT BY LEVEL <= n`.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A hierarchy is often stored in one table, with each row pointing at its parent: managers and employees, categories and subcategories, folders and subfolders. Oracle’s hierarchical query clause walks such a table recursively. The lesson uses a `folders` table.',
      },
      {
        kind: 'code',
        caption: 'The folders table: root has no parent.',
        code: text(`ID  NAME      PARENT_ID          root
--  --------  ---------          ├─ docs
 1  root      NULL               │  ├─ invoices
 2  docs      1                  │  │  └─ 2025
 3  photos    1                  │  └─ letters
 4  invoices  2                  └─ photos
 5  letters   2                     └─ trips
 6  2025      4
 7  trips     3`),
      },
      {
        kind: 'code',
        caption: 'The whole tree, indented by depth.',
        code: sql(`SELECT LPAD(' ', 2 * (LEVEL - 1)) || name AS tree, LEVEL
FROM folders
START WITH parent_id IS NULL
CONNECT BY PRIOR id = parent_id
ORDER SIBLINGS BY name;

-- TREE           LEVEL
-- -------------  -----
-- root               1
--   docs             2
--     invoices       3
--       2025         4
--     letters        3
--   photos           2
--     trips          3`),
      },
      {
        kind: 'paragraph',
        text: '`START WITH` chooses the root rows. `CONNECT BY` says how a child relates to its parent, and `PRIOR` marks the parent side: `PRIOR id = parent_id` means "a child is a row whose `parent_id` equals the parent’s `id`". Oracle returns rows depth-first, each parent immediately followed by its subtree, and numbers the depth in `LEVEL`, starting at 1 for the roots.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Read `PRIOR` as "the row one level up". Whichever column has `PRIOR` in front of it belongs to the row you came from.',
      },
    ],
    concepts: [
      {
        term: 'Direction',
        text: '`CONNECT BY PRIOR id = parent_id` walks down, from parents to children. Moving `PRIOR` to the other side, `CONNECT BY PRIOR parent_id = id`, walks up: from a row to its parent, grandparent and so on.',
      },
      {
        term: 'Processing order',
        text: 'Oracle evaluates any join in `FROM` first, then `START WITH` and `CONNECT BY` to build the hierarchy, and only then the `WHERE` clause. A `WHERE` condition removes individual rows from the output; it does not stop the walk below them.',
      },
      {
        term: '`ORDER SIBLINGS BY`',
        text: 'Sorts the children of each parent while keeping every subtree under its parent. A plain `ORDER BY` sorts the entire result and destroys the tree order.',
      },
      {
        term: 'Hierarchical helpers',
        text: "`SYS_CONNECT_BY_PATH(col, '/')` concatenates a column from the root down to the current row. `CONNECT_BY_ROOT col` returns the column’s value in the root row of the current walk. `CONNECT_BY_ISLEAF` is 1 when the row has no children.",
      },
      {
        term: 'Cycles',
        text: 'If the data contains a loop (A is the parent of B and B of A), the query fails with ORA-01436 (CONNECT BY loop in user data). `CONNECT BY NOCYCLE` stops at the repeat, and `CONNECT_BY_ISCYCLE` flags the row where the loop was found.',
      },
      {
        term: 'Row generator',
        text: '`SELECT LEVEL FROM dual CONNECT BY LEVEL <= n` produces n rows numbered 1 to n, because the single row of `dual` keeps connecting to itself until the condition fails. It is a common way to generate numbers or dates.',
      },
    ],
    examples: [
      {
        title: 'Paths and leaves',
        goal: 'Show the full path of every folder and mark the folders without subfolders.',
        code: sql(`SELECT name,
       SYS_CONNECT_BY_PATH(name, '/') AS path,
       CONNECT_BY_ISLEAF              AS leaf
FROM folders
START WITH parent_id IS NULL
CONNECT BY PRIOR id = parent_id
ORDER SIBLINGS BY name;

-- NAME      PATH                       LEAF
-- --------  -------------------------  ----
-- root      /root                         0
-- docs      /root/docs                    0
-- invoices  /root/docs/invoices           0
-- 2025      /root/docs/invoices/2025      1
-- letters   /root/docs/letters            1
-- photos    /root/photos                  0
-- trips     /root/photos/trips            1`),
        steps: [
          'The path grows by one `/name` per level, starting from the root row.',
          'A leaf is a row that no other row names as its parent: 2025, letters and trips.',
          'Ordering by `path` instead would also list each parent just before its children, because a parent’s path is a prefix of its children’s paths.',
        ],
      },
      {
        title: 'Walking up to the root',
        goal: 'List the folder 2025 and every folder above it.',
        code: sql(`SELECT name, LEVEL AS steps_up
FROM folders
START WITH name = '2025'
CONNECT BY PRIOR parent_id = id;

-- NAME      STEPS_UP
-- --------  --------
-- 2025             1
-- invoices         2
-- docs             3
-- root             4`),
        steps: [
          'The walk starts at the row chosen by `START WITH`.',
          '`PRIOR parent_id = id` finds the row whose `id` is the previous row’s `parent_id`: its parent.',
          'The walk ends at root, whose `parent_id` is NULL and matches no `id`.',
        ],
      },
      {
        title: 'Which branch is each folder in?',
        goal: 'For every folder below the root, show the top-level folder it belongs to.',
        code: sql(`SELECT name, CONNECT_BY_ROOT name AS branch, LEVEL
FROM folders
START WITH parent_id = 1
CONNECT BY PRIOR id = parent_id
ORDER SIBLINGS BY name;

-- NAME      BRANCH  LEVEL
-- --------  ------  -----
-- docs      docs        1
-- invoices  docs        2
-- 2025      docs        3
-- letters   docs        2
-- photos    photos      1
-- trips     photos      2`),
        steps: [
          'Starting at the children of the root gives two walks, one from docs and one from photos.',
          '`CONNECT_BY_ROOT name` repeats the starting folder of each walk on every row of it.',
          '`LEVEL` counts from these new roots, so docs is level 1 here.',
          'Wrapping the query in a subquery and grouping by `branch` would count the folders in each branch: 4 and 2.',
        ],
      },
      {
        title: 'Filtering rows versus pruning branches',
        goal: 'Leave the docs folder out of the tree, once without and once with its contents.',
        code: sql(`SELECT name FROM folders
WHERE name <> 'docs'
START WITH parent_id IS NULL
CONNECT BY PRIOR id = parent_id
ORDER SIBLINGS BY name;
-- root, invoices, 2025, letters, photos, trips

SELECT name FROM folders
START WITH parent_id IS NULL
CONNECT BY PRIOR id = parent_id AND name <> 'docs'
ORDER SIBLINGS BY name;
-- root, photos, trips`),
        steps: [
          'In the first query the hierarchy is built completely, and `WHERE` then removes only the docs row; its descendants remain, now without their parent in the output.',
          'In the second, the extra condition is part of the parent-child link. The docs row cannot be connected, so nothing below it is reached either.',
          '`WHERE LEVEL = 3` is a typical use of `WHERE`: it picks one depth (invoices, letters, trips) without cutting the walk short.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Putting `PRIOR` on the wrong side',
        text: 'Starting at the root with `CONNECT BY PRIOR parent_id = id` walks upward, finds no parent of root, and returns a single row. Decide the direction first: down is `PRIOR id = parent_id`.',
      },
      {
        title: 'Leaving out `START WITH`',
        text: 'Without it every row is a root, and each row’s subtree is returned separately. For the seven folders that is 18 rows instead of 7, with misleading `LEVEL` values.',
      },
      {
        title: 'Sorting with `ORDER BY`',
        text: '`ORDER BY name` interleaves levels alphabetically, so the indentation no longer describes a tree. Use `ORDER SIBLINGS BY name`.',
      },
      {
        title: 'Expecting `WHERE` to remove a branch',
        text: 'A `WHERE` condition is applied after the hierarchy is built and removes only the matching rows. Put the condition in `CONNECT BY` (or in `START WITH`) to stop the walk.',
      },
      {
        title: 'Not planning for bad data',
        text: 'A single row that points at its own descendant makes the query fail with ORA-01436. Use `NOCYCLE` with `CONNECT_BY_ISCYCLE` to find such rows, and prevent them when the data is written.',
      },
    ],
    api: [
      {
        name: 'START WITH',
        signature: 'START WITH condition',
        summary: 'Chooses the root rows of the walk.',
      },
      {
        name: 'CONNECT BY PRIOR',
        signature: 'CONNECT BY [NOCYCLE] PRIOR id = parent_id',
        summary: 'Links each row to the row one level up.',
      },
      { name: 'LEVEL', summary: 'Depth of the row: 1 for roots.' },
      {
        name: 'ORDER SIBLINGS BY',
        signature: 'ORDER SIBLINGS BY col',
        summary: 'Sorts children of each parent, keeping tree order.',
      },
      {
        name: 'SYS_CONNECT_BY_PATH',
        signature: "SYS_CONNECT_BY_PATH(col, '/')",
        summary: 'Path of values from the root to the row.',
      },
      {
        name: 'CONNECT_BY_ROOT',
        signature: 'CONNECT_BY_ROOT col',
        summary: 'Value of the column in the root of the current walk.',
      },
      {
        name: 'CONNECT_BY_ISLEAF / CONNECT_BY_ISCYCLE',
        summary: '1 for rows without children / rows that close a loop (with `NOCYCLE`).',
      },
    ],
    patterns: [
      {
        title: 'Breadcrumbs and menus',
        text: 'Navigation trees and breadcrumb trails come straight from a hierarchical query: indentation from `LEVEL`, the trail from `SYS_CONNECT_BY_PATH` or an upward walk, and `ORDER SIBLINGS BY` for a stable menu order.',
      },
      {
        title: 'Calendars and number series',
        text: "`SELECT DATE '2025-03-01' + LEVEL - 1 AS day FROM dual CONNECT BY LEVEL <= 31` produces every day of March. Left joining real data to it makes days without data visible as rows with zero.",
      },
      {
        title: 'Portable alternative',
        text: 'The SQL-standard recursive `WITH` clause, which Oracle also supports, expresses the same walks and works on other databases. `CONNECT BY` stays common in Oracle code because it is shorter and offers the helpers above.',
      },
    ],
    docs: [
      doc(
        'Oracle Database 23ai SQL Reference: Hierarchical queries',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/Hierarchical-Queries.html',
      ),
      doc(
        'Oracle Database 23ai SQL Reference: Hierarchical query pseudocolumns',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/Hierarchical-Query-Pseudocolumns.html',
      ),
    ],
  },
];
