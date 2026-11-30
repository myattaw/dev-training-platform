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
];
