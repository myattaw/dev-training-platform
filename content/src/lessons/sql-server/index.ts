import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, sql, text } from '../helpers';

const TICKETS = text(`TicketId  Title         Priority  Assignee  Estimate
--------  ------------  --------  --------  --------
1         Login fails   High      Rosa      5
2         Footer typo   Low       NULL      1
3         Slow search   High      Malik     8
4         CSV export    Medium    Rosa      5
5         Dark mode     Low       Malik     3
6         Broken link   Medium    NULL      NULL`);

const PROJECTS = text(`dbo.Projects            dbo.Tasks                          dbo.Reviews
ProjectId  Name         TaskId  ProjectId  State  Hours    ReviewId  ProjectId  Score
---------  --------     ------  ---------  -----  -----    --------  ---------  -----
1          Apollo       10      1          Done   4        20        1          4
2          Borealis     11      1          Open   6        21        1          5
3          Cygnus       12      2          Done   3`);

export const sqlServerLessons: readonly LessonSource[] = [
  {
    skillId: 'mssql-querying',
    version: 1,
    versions: 'SQL Server 2017 and later (written for SQL Server 2022); Azure SQL Database',
    summary:
      'Reading rows with T-SQL: filtering with `WHERE`, sorting, taking the first rows with `TOP` or a page with `OFFSET`/`FETCH`, and handling NULL in comparisons, `ISNULL`, `COALESCE`, concatenation and `CASE`.',
    objectives: [
      'Filter and sort rows, and know the logical order in which a `SELECT` is processed.',
      'Return the first rows with `TOP (n)` and `WITH TIES`, and pages with `OFFSET`/`FETCH`.',
      'Predict how NULL behaves in comparisons and in `NOT IN`, and test for it with `IS NULL`.',
      'Choose between `ISNULL` and `COALESCE` knowing their type, nullability and evaluation differences.',
      'Build strings safely with `CONCAT` and `CONCAT_WS`, and write `CASE` expressions whose branches are tested in the right order.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A T-SQL query is written in the order `SELECT`, `FROM`, `WHERE`, `ORDER BY`, but processed logically as `FROM`, `WHERE`, `GROUP BY`, `HAVING`, `SELECT`, `ORDER BY`, and finally `TOP` or `OFFSET`/`FETCH`. That order explains a lot: `WHERE` cannot see column aliases, `ORDER BY` can, and `TOP` picks rows only after they are sorted. The examples use this table.',
      },
      { kind: 'code', caption: 'The dbo.Tickets table.', code: TICKETS },
      {
        kind: 'code',
        caption: 'Filter, sort, take the first rows.',
        code: sql(`SELECT TOP (3) TicketId, Title, Estimate
FROM dbo.Tickets
WHERE Priority <> 'Low'
ORDER BY Estimate DESC, TicketId;

-- TicketId  Title        Estimate
-- --------  -----------  --------
-- 3         Slow search  8
-- 1         Login fails  5
-- 4         CSV export   5`),
      },
      {
        kind: 'paragraph',
        text: 'In SQL Server, NULL sorts as the lowest value: first in ascending order and last in descending order. There is no `NULLS FIRST` or `NULLS LAST`; sort on an expression such as `CASE WHEN Estimate IS NULL THEN 1 ELSE 0 END` first when you need to move them.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'With `ANSI_NULLS ON` (the default, and the only supported setting in the future), any comparison with NULL is UNKNOWN, and `WHERE` keeps only rows where the condition is TRUE. Use `IS NULL` and `IS NOT NULL`.',
      },
    ],
    concepts: [
      {
        term: '`TOP (n)` and `WITH TIES`',
        text: '`TOP (n)` keeps the first n rows of the result; `TOP (n) PERCENT` a share of them. Without `ORDER BY` those rows are arbitrary, even on a table with a clustered index. `WITH TIES` adds every row whose `ORDER BY` values equal the last row’s, and it is rejected without an `ORDER BY`.',
      },
      {
        term: '`OFFSET` and `FETCH`',
        text: '`OFFSET m ROWS FETCH NEXT n ROWS ONLY` is part of the `ORDER BY` clause, so a query without `ORDER BY` does not even parse. It cannot be combined with `TOP` in the same query. Page p of size n skips `(p - 1) * n` rows.',
      },
      {
        term: 'Three-valued logic',
        text: 'Comparisons return TRUE, FALSE or UNKNOWN. `NOT UNKNOWN` is still UNKNOWN, `UNKNOWN AND FALSE` is FALSE and `UNKNOWN OR TRUE` is TRUE. `x NOT IN (1, NULL)` means `x <> 1 AND x <> NULL`, which can never be TRUE, so it returns no rows.',
      },
      {
        term: '`ISNULL` versus `COALESCE`',
        text: '`ISNULL(a, b)` takes exactly two arguments, returns the data type of `a` (so a longer replacement is cut to fit), and evaluates `a` once. `COALESCE(a, b, ...)` is standard SQL, takes any number of arguments, returns the type with the highest precedence among them, and is expanded into a `CASE` expression, so a subquery argument can be evaluated twice.',
        code: sql(`DECLARE @Code VARCHAR(3) = NULL;

SELECT ISNULL(@Code, 'Pending')   AS A,   -- 'Pen' (VARCHAR(3))
       COALESCE(@Code, 'Pending') AS B;   -- 'Pending'`),
      },
      {
        term: 'Nullability of the result',
        text: '`ISNULL(col, 0)` produces a column that SQL Server treats as `NOT NULL`; `COALESCE(col, 0)` produces a nullable one. This matters for `SELECT ... INTO`, computed columns and indexed views.',
      },
      {
        term: 'Concatenation',
        text: "With `+`, one NULL makes the whole string NULL. `+` also follows data type precedence: `'Ticket ' + TicketId` tries to convert the text to `INT` and fails. `CONCAT` converts every argument to a string and treats NULL as empty; `CONCAT_WS(separator, ...)` also skips NULL arguments, separators included.",
      },
      {
        term: '`CASE` expressions',
        text: 'A searched `CASE` returns the result of the first `WHEN` that is TRUE, so order branches from the most restrictive. A simple `CASE x WHEN NULL` never matches, because it compares with `=`. All branches share one result type, the one with the highest precedence, and a value that cannot be converted fails only when a row reaches that branch.',
      },
    ],
    examples: [
      {
        title: 'Top rows and ties',
        goal: 'Return the two largest estimates, including any ticket tied with the second.',
        code: sql(`SELECT TOP (2) WITH TIES Title, Estimate
FROM dbo.Tickets
ORDER BY Estimate DESC;

-- Title        Estimate
-- -----------  --------
-- Slow search  8
-- Login fails  5
-- CSV export   5`),
        steps: [
          'Sorted descending, the estimates are 8, 5, 5, 3, 1 and NULL (NULL is lowest, so it comes last).',
          '`TOP (2)` alone would take 8 and one of the two 5s, and which one is not defined.',
          '`WITH TIES` adds the other row that equals the last row taken, so 3 rows come back.',
          'Without `WITH TIES`, add `TicketId` as a second sort key to make the choice deterministic.',
        ],
      },
      {
        title: 'One page of results',
        goal: 'Return page 2 of the tickets, two per page.',
        code: sql(`DECLARE @PageNumber INT = 2, @PageSize INT = 2;

SELECT TicketId, Title
FROM dbo.Tickets
ORDER BY TicketId
OFFSET (@PageNumber - 1) * @PageSize ROWS
FETCH NEXT @PageSize ROWS ONLY;

-- TicketId  Title
-- --------  -----------
-- 3         Slow search
-- 4         CSV export`),
        steps: [
          'Page 2 skips the rows of page 1: (2 - 1) × 2 = 2 rows.',
          '`FETCH NEXT 2 ROWS ONLY` then returns tickets 3 and 4.',
          '`TicketId` is unique, so every row has exactly one position and page boundaries never shift between requests.',
        ],
      },
      {
        title: 'Filters that lose NULL rows',
        goal: 'List every ticket not assigned to Rosa, including unassigned ones.',
        code: sql(`SELECT TicketId FROM dbo.Tickets WHERE Assignee <> 'Rosa';
-- 3, 5                (2 rows)

SELECT TicketId, ISNULL(Assignee, 'Unassigned') AS Owner
FROM dbo.Tickets
WHERE Assignee <> 'Rosa' OR Assignee IS NULL;
-- 2 Unassigned
-- 3 Malik
-- 5 Malik
-- 6 Unassigned        (4 rows)`),
        steps: [
          "For tickets 2 and 6, `NULL <> 'Rosa'` is UNKNOWN, so the first query drops them.",
          'The explicit `OR Assignee IS NULL` brings them back.',
          '`ISNULL` only changes what is displayed; the filter still has to deal with the real NULL.',
        ],
      },
      {
        title: 'Labels with CASE and CONCAT',
        goal: 'Size each ticket and build a label that includes the assignee.',
        code: sql(`SELECT TicketId,
       CASE
         WHEN Estimate IS NULL THEN 'Unestimated'
         WHEN Estimate >= 5    THEN 'Large'
         WHEN Estimate >= 3    THEN 'Medium'
         ELSE 'Small'
       END                                  AS Size,
       Title + ' (' + Assignee + ')'        AS PlusLabel,
       CONCAT(Title, ' (', Assignee, ')')   AS ConcatLabel,
       CONCAT_WS(' / ', Title, Assignee)    AS WsLabel
FROM dbo.Tickets
WHERE TicketId IN (1, 2);

-- TicketId  Size   PlusLabel           ConcatLabel         WsLabel
-- 1         Large  Login fails (Rosa)  Login fails (Rosa)  Login fails / Rosa
-- 2         Small  NULL                Footer typo ()      Footer typo`),
        steps: [
          'Ticket 1 (estimate 5) passes `>= 5` first, so it is Large; the `>= 3` branch is never reached.',
          'Ticket 2 has no assignee, so the `+` label becomes NULL.',
          '`CONCAT` treats the NULL as an empty string but keeps the literal parentheses around it.',
          '`CONCAT_WS` drops the NULL argument and its separator, giving a clean label.',
        ],
      },
    ],
    mistakes: [
      {
        title: '`TOP` without `ORDER BY`',
        text: 'The query returns the right number of rows, but which rows depends on the plan, parallelism and data changes. A clustered index does not guarantee an order. Always pair `TOP` with `ORDER BY`.',
      },
      {
        title: 'Paging on a non-unique sort key',
        text: 'Rows that tie on the sort key can come back in a different order on each request, so a row may appear on two pages or on none. End the `ORDER BY` with a unique column such as the primary key.',
      },
      {
        title: 'Off-by-one page offsets',
        text: 'The first page skips 0 rows, not 1, and page p skips `(p - 1) * size` rows. `OFFSET @PageNumber * @PageSize` skips the page you wanted.',
      },
      {
        title: 'Joining text and numbers with `+`',
        text: '`INT` has higher precedence than `VARCHAR`, so SQL Server tries to turn the text into a number and the query fails with a conversion error.',
        wrong: fragment('sql', "SELECT 'Ticket ' + TicketId FROM dbo.Tickets;"),
        right: fragment('sql', "SELECT CONCAT('Ticket ', TicketId) FROM dbo.Tickets;"),
      },
      {
        title: 'Treating `ISNULL` and `COALESCE` as interchangeable',
        text: '`ISNULL` silently truncates a replacement that is longer than the first argument’s type, while `COALESCE` keeps it. Check the types when the first argument is a short string column or variable.',
      },
    ],
    api: [
      {
        name: 'TOP',
        signature: 'SELECT TOP (n) [PERCENT] [WITH TIES] ...',
        summary: 'Keeps the first rows of the sorted result.',
      },
      {
        name: 'OFFSET / FETCH',
        signature: 'ORDER BY ... OFFSET m ROWS FETCH NEXT n ROWS ONLY',
        summary: 'Returns one page; requires `ORDER BY`, cannot be combined with `TOP`.',
      },
      { name: 'IS NULL', signature: 'x IS [NOT] NULL', summary: 'Tests for a missing value.' },
      {
        name: 'ISNULL',
        signature: 'ISNULL(check, replacement)',
        summary: 'T-SQL specific; result has the type of `check`.',
      },
      {
        name: 'COALESCE',
        signature: 'COALESCE(a, b, ...)',
        summary: 'ANSI; first non-NULL argument, highest-precedence type.',
      },
      {
        name: 'CONCAT',
        signature: 'CONCAT(a, b, ...)',
        summary: 'Joins values as strings; NULL becomes empty.',
      },
      {
        name: 'CONCAT_WS',
        signature: 'CONCAT_WS(sep, a, b, ...)',
        summary: 'Joins with a separator, skipping NULL arguments.',
      },
      {
        name: 'CASE',
        signature: 'CASE WHEN c THEN r ... ELSE r END',
        summary: 'First TRUE branch wins; one result type.',
      },
    ],
    patterns: [
      {
        title: 'Keyset paging for deep pages',
        text: 'With `OFFSET`, SQL Server reads and discards every skipped row, so late pages get slow. Keyset paging passes the last row’s sort values and continues after them. T-SQL has no row-value comparison like `(a, b) < (x, y)`, so the condition is spelled out.',
        code: sql(`DECLARE @LastEstimate INT = 5, @LastId INT = 1;

SELECT TOP (2) TicketId, Estimate
FROM dbo.Tickets
WHERE Estimate < @LastEstimate
   OR (Estimate = @LastEstimate AND TicketId > @LastId)
ORDER BY Estimate DESC, TicketId;
-- 4  5
-- 5  3`),
      },
      {
        title: 'Optional filters in stored procedures',
        text: 'Search procedures often accept NULL to mean "any": `WHERE (@Priority IS NULL OR Priority = @Priority)`. Adding `OPTION (RECOMPILE)` to such catch-all queries lets SQL Server build a plan for the parameters actually supplied.',
      },
    ],
    docs: [
      doc(
        'Microsoft Learn: TOP (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/t-sql/queries/top-transact-sql',
      ),
      doc(
        'Microsoft Learn: ORDER BY clause (OFFSET and FETCH)',
        'https://learn.microsoft.com/en-us/sql/t-sql/queries/select-order-by-clause-transact-sql',
      ),
      doc(
        'Microsoft Learn: COALESCE (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/t-sql/language-elements/coalesce-transact-sql',
      ),
      doc(
        'Microsoft Learn: CONCAT_WS (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/t-sql/functions/concat-ws-transact-sql',
      ),
    ],
  },
  {
    skillId: 'mssql-joins-aggregation',
    version: 1,
    versions: 'SQL Server 2017 and later (written for SQL Server 2022); Azure SQL Database',
    summary:
      'Combining tables with inner, outer, full, self and `APPLY` joins, and summarizing rows with `GROUP BY`, `HAVING`, the `COUNT` variants and `STRING_AGG`, without the row multiplication that silently inflates totals.',
    objectives: [
      'Choose between inner, left, right, full and self joins, and predict the number of rows each returns.',
      'Place a condition in `ON` or in `WHERE` deliberately, knowing how each affects an outer join.',
      'Aggregate with `GROUP BY`, filter groups with `HAVING`, and pick the right `COUNT` variant.',
      'Recognize join fan-out and aggregate child tables separately.',
      'Use `CROSS APPLY` and `OUTER APPLY` for per-row subqueries, and `STRING_AGG` for lists.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A join pairs rows from two tables that satisfy the `ON` condition. An inner join keeps only pairs that match; outer joins also keep unmatched rows from one side (`LEFT`, `RIGHT`) or both (`FULL`), filling the other side’s columns with NULL. Aggregation then collapses rows into groups. The examples use three small tables: projects, their tasks and their reviews.',
      },
      { kind: 'code', caption: 'Cygnus has no tasks; only Apollo has reviews.', code: PROJECTS },
      {
        kind: 'code',
        caption: 'Inner versus left join.',
        code: sql(`SELECT p.Name, t.TaskId
FROM dbo.Projects p
JOIN dbo.Tasks t ON t.ProjectId = p.ProjectId;
-- Apollo 10, Apollo 11, Borealis 12                 (3 rows)

SELECT p.Name, t.TaskId
FROM dbo.Projects p
LEFT JOIN dbo.Tasks t ON t.ProjectId = p.ProjectId;
-- Apollo 10, Apollo 11, Borealis 12, Cygnus NULL    (4 rows)`),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Before writing a join, say what one output row means ("one row per task", "one row per project"). Most join bugs are queries that silently return a different grain than intended.',
      },
    ],
    concepts: [
      {
        term: '`ON` versus `WHERE` in outer joins',
        text: 'In a `LEFT JOIN`, a condition in `ON` only decides which right-hand rows match; every left row is kept. The same condition in `WHERE` runs after the join, sees NULL in the unmatched rows, and removes them, which turns the outer join into an inner join.',
      },
      {
        term: '`COUNT` variants',
        text: '`COUNT(*)` counts rows, `COUNT(column)` counts non-NULL values, and `COUNT(DISTINCT column)` counts distinct non-NULL values. After a `LEFT JOIN`, count a column from the right table, so an unmatched row counts as 0 rather than 1.',
      },
      {
        term: '`GROUP BY` and `HAVING`',
        text: 'Every column in the select list must either be in `GROUP BY` or be inside an aggregate; SQL Server rejects anything else. `WHERE` filters rows before grouping and cannot use aggregates; `HAVING` filters groups after it. Aliases from the select list cannot be used in `GROUP BY` (repeat the expression), but can be used in `ORDER BY`.',
      },
      {
        term: 'Fan-out',
        text: 'Joining a parent to a child table repeats the parent once per child. Joining it to two independent child tables produces every combination: 2 tasks and 2 reviews give 4 rows, and every sum over either child is doubled.',
      },
      {
        term: 'Self joins',
        text: 'A table joined to itself with two aliases, typically for hierarchies: `FROM dbo.Staff s LEFT JOIN dbo.Staff m ON m.StaffId = s.ManagerId` pairs each person with their manager, and the `LEFT` keeps the person at the top, whose manager is NULL.',
      },
      {
        term: '`FULL JOIN`',
        text: 'Keeps unmatched rows from both sides, which makes it the tool for reconciling two lists. Filter with `WHERE a.Key IS NULL OR b.Key IS NULL` to see only the rows missing from one side.',
      },
      {
        term: '`APPLY`',
        text: 'The right side of `APPLY` is a table expression evaluated once per left row, and unlike a joined derived table it can reference the left row’s columns. `CROSS APPLY` drops left rows for which it returns nothing (like an inner join); `OUTER APPLY` keeps them with NULLs (like a left join).',
      },
      {
        term: '`STRING_AGG`',
        text: '`STRING_AGG(expr, separator) WITHIN GROUP (ORDER BY ...)` joins a group’s values into one string. NULL values are skipped. Without `WITHIN GROUP` the order is not guaranteed, and for non-`MAX` inputs the result is limited to 8000 bytes; cast the input to `NVARCHAR(MAX)` for longer lists.',
      },
    ],
    examples: [
      {
        title: 'Counting matches in a left join',
        goal: 'Show every project with its number of open tasks.',
        code: sql(`SELECT p.Name, COUNT(t.TaskId) AS OpenTasks
FROM dbo.Projects p
LEFT JOIN dbo.Tasks t
  ON t.ProjectId = p.ProjectId
 AND t.State = 'Open'
GROUP BY p.Name
ORDER BY p.Name;

-- Name      OpenTasks
-- --------  ---------
-- Apollo    1
-- Borealis  0
-- Cygnus    0`),
        steps: [
          'The state test is in `ON`, so it only limits which tasks match. Borealis (only a done task) and Cygnus (no tasks) each keep one row with NULL task columns.',
          '`COUNT(t.TaskId)` skips those NULLs and reports 0. `COUNT(*)` would count the NULL rows and wrongly report 1.',
          "With `WHERE t.State = 'Open'` instead, the NULL rows would fail the test and the result would be Apollo alone.",
        ],
      },
      {
        title: 'Groups, a group filter and a list',
        goal: 'Summarize the tasks of each project with more than 3 hours of work.',
        code: sql(`SELECT p.Name,
       COUNT(*)     AS Tasks,
       SUM(t.Hours) AS Hours,
       STRING_AGG(t.State, ', ') WITHIN GROUP (ORDER BY t.TaskId) AS States
FROM dbo.Projects p
JOIN dbo.Tasks t ON t.ProjectId = p.ProjectId
GROUP BY p.Name
HAVING SUM(t.Hours) > 3;

-- Name    Tasks  Hours  States
-- ------  -----  -----  ----------
-- Apollo  2      10     Done, Open`),
        steps: [
          'The inner join leaves three task rows, grouped into Apollo (2 rows) and Borealis (1 row).',
          'The condition is about a group total, so it belongs in `HAVING`. Borealis has exactly 3 hours and is filtered out.',
          '`STRING_AGG` lists Apollo’s states in task order because of `WITHIN GROUP (ORDER BY t.TaskId)`.',
        ],
      },
      {
        title: 'Fan-out from two child tables',
        goal: 'See why joining tasks and reviews together inflates the totals, and fix it.',
        code: sql(`-- Wrong: every task is paired with every review
SELECT p.Name, SUM(t.Hours) AS Hours, COUNT(r.ReviewId) AS Reviews
FROM dbo.Projects p
JOIN dbo.Tasks t   ON t.ProjectId = p.ProjectId
JOIN dbo.Reviews r ON r.ProjectId = p.ProjectId
GROUP BY p.Name;
-- Apollo  20  4

-- Right: aggregate each child on its own
SELECT p.Name, t.Hours, r.Reviews
FROM dbo.Projects p
OUTER APPLY (SELECT SUM(Hours) AS Hours FROM dbo.Tasks
             WHERE ProjectId = p.ProjectId) t
OUTER APPLY (SELECT COUNT(*) AS Reviews FROM dbo.Reviews
             WHERE ProjectId = p.ProjectId) r;
-- Apollo    10    2
-- Borealis  3     0
-- Cygnus    NULL  0`),
        steps: [
          'Apollo has 2 tasks and 2 reviews, so the double join produces 2 × 2 = 4 rows for it.',
          'Each task’s hours appear twice: (4 + 6) × 2 = 20, and the 2 reviews are counted 4 times.',
          'The inner joins also drop Borealis and Cygnus, which have no reviews.',
          'Aggregating each child separately keeps one value per project. `SUM` over no rows is NULL and `COUNT(*)` is 0.',
        ],
      },
      {
        title: 'The latest task per project',
        goal: 'Return each project with its most recent task, keeping projects without tasks.',
        code: sql(`SELECT p.Name, last.TaskId, last.State
FROM dbo.Projects p
OUTER APPLY (
  SELECT TOP (1) t.TaskId, t.State
  FROM dbo.Tasks t
  WHERE t.ProjectId = p.ProjectId
  ORDER BY t.TaskId DESC
) AS last;

-- Apollo    11    Open
-- Borealis  12    Done
-- Cygnus    NULL  NULL`),
        steps: [
          'The subquery refers to `p.ProjectId`, which a joined derived table could not do; `APPLY` runs it once per project.',
          '`TOP (1) ... ORDER BY t.TaskId DESC` picks the highest task id per project.',
          '`OUTER APPLY` keeps Cygnus with NULLs; `CROSS APPLY` would drop it.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Filtering the right table in `WHERE` after a `LEFT JOIN`',
        text: 'Unmatched rows have NULL in the right table’s columns, so a `WHERE` test on them is UNKNOWN and the rows disappear. Move the condition into `ON`, or test explicitly for NULL.',
        wrong: fragment(
          'sql',
          `FROM dbo.Projects p
LEFT JOIN dbo.Tasks t ON t.ProjectId = p.ProjectId
WHERE t.State = 'Open'`,
        ),
        right: fragment(
          'sql',
          `FROM dbo.Projects p
LEFT JOIN dbo.Tasks t ON t.ProjectId = p.ProjectId AND t.State = 'Open'`,
        ),
      },
      {
        title: '`COUNT(*)` after a `LEFT JOIN`',
        text: 'A parent without children still produces one row, so `COUNT(*)` reports 1. Count a non-nullable column of the child table instead.',
      },
      {
        title: 'Summing across a fan-out',
        text: 'Totals from a parent or child table are multiplied by the number of matching rows in any other joined table. `SUM(DISTINCT ...)` is not a fix, because two different rows can have the same amount. Aggregate in a derived table or `APPLY` first, or test for related rows with `EXISTS`.',
      },
      {
        title: 'Selecting a column that is not grouped',
        text: 'A group can contain many values of a column, so SQL Server raises an error rather than picking one. Add the column to `GROUP BY`, or aggregate it, for example with `MAX`.',
      },
      {
        title: 'Using an aggregate in `WHERE`',
        text: '`WHERE COUNT(*) > 1` is an error because `WHERE` runs before groups exist. Group conditions go in `HAVING`.',
      },
    ],
    api: [
      { name: 'JOIN', signature: 'a [INNER] JOIN b ON ...', summary: 'Only matching pairs.' },
      {
        name: 'LEFT / RIGHT JOIN',
        signature: 'a LEFT [OUTER] JOIN b ON ...',
        summary: 'All rows of one side, NULLs where nothing matches.',
      },
      {
        name: 'FULL JOIN',
        signature: 'a FULL [OUTER] JOIN b ON ...',
        summary: 'All rows of both sides.',
      },
      {
        name: 'CROSS / OUTER APPLY',
        signature: 'a CROSS APPLY (subquery using a)',
        summary: 'Per-row table expression; `OUTER` keeps rows with no result.',
      },
      {
        name: 'GROUP BY / HAVING',
        signature: 'GROUP BY cols HAVING aggregate_condition',
        summary: 'Groups rows; filters groups.',
      },
      {
        name: 'COUNT',
        signature: 'COUNT(*) | COUNT(col) | COUNT(DISTINCT col)',
        summary: 'Rows, non-NULL values, distinct non-NULL values.',
      },
      {
        name: 'STRING_AGG',
        signature: 'STRING_AGG(expr, sep) WITHIN GROUP (ORDER BY ...)',
        summary: 'Joins a group’s values; skips NULL.',
      },
    ],
    patterns: [
      {
        title: 'Finding rows without a partner',
        text: 'Two common forms find parents without children: `LEFT JOIN ... WHERE child.Id IS NULL`, and `WHERE NOT EXISTS (SELECT 1 FROM child WHERE ...)`. `NOT EXISTS` states the intent directly and, unlike `NOT IN`, is not broken by NULLs.',
      },
      {
        title: 'Reports with one row per entity',
        text: 'Dashboards that show several totals per customer or project compute each total in its own `APPLY` or derived table keyed by the entity, then join those one-row results. Each total is right by construction, and adding another metric cannot multiply the others.',
      },
    ],
    docs: [
      doc(
        'Microsoft Learn: Joins (SQL Server)',
        'https://learn.microsoft.com/en-us/sql/relational-databases/performance/joins',
      ),
      doc(
        'Microsoft Learn: FROM clause plus JOIN, APPLY, PIVOT',
        'https://learn.microsoft.com/en-us/sql/t-sql/queries/from-transact-sql',
      ),
      doc(
        'Microsoft Learn: GROUP BY (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/t-sql/queries/select-group-by-transact-sql',
      ),
      doc(
        'Microsoft Learn: STRING_AGG (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/t-sql/functions/string-agg-transact-sql',
      ),
    ],
  },
];
