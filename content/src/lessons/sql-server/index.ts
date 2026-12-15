import type { LessonSource } from '@pracstack/content-model';
import { agentJobLessons } from './agent-jobs';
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
  {
    skillId: 'mssql-advanced-queries',
    version: 1,
    versions: 'SQL Server 2017 and later (written for SQL Server 2022); Azure SQL Database',
    summary:
      'Queries that need more than one pass over the data: correlated subqueries and `EXISTS`, common table expressions (including recursive ones), and window functions for ranking, comparing neighboring rows and running totals.',
    objectives: [
      'Write correlated subqueries and `EXISTS` tests, qualifying every column so it binds to the intended table.',
      'Use a CTE to name an intermediate result, knowing its scope and syntax rules.',
      'Walk a hierarchy with a recursive CTE and control its recursion limit.',
      'Number rows with `ROW_NUMBER`, `RANK` and `DENSE_RANK`, and filter the top N per group.',
      'Compare rows with `LAG` and `LEAD`, and compute running totals and moving averages with explicit window frames.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A window function computes a value from a set of rows related to the current row (its window) without collapsing them the way `GROUP BY` does. `OVER (PARTITION BY ... ORDER BY ...)` defines that window: the partition splits the rows into independent groups, and the order says how rows are numbered or accumulated inside each one. The examples start with a baking contest.',
      },
      {
        kind: 'code',
        caption: 'dbo.Entries: two categories, with ties in both.',
        code: text(`EntryId  Contestant  Category  Points
-------  ----------  --------  ------
1        Wren        pastry    92
2        Ola         pastry    88
3        Tamsin      pastry    88
4        Basil       bread     95
5        Juno        bread     81
6        Pim         bread     81
7        Quill       bread     70`),
      },
      {
        kind: 'paragraph',
        text: 'Window functions are evaluated in the `SELECT` phase, after `WHERE`, `GROUP BY` and `HAVING`. To filter on their result, compute them in a CTE or derived table and filter in the outer query. A CTE (`WITH name AS (...)`) is simply a named query that belongs to the single statement that follows it.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'The statement before `WITH` must end with a semicolon, because `WITH` also introduces table hints and other options. Terminating every statement with `;` avoids the error (and the `;WITH` workaround).',
      },
    ],
    concepts: [
      {
        term: 'Three ways to number rows',
        text: '`ROW_NUMBER` gives 1, 2, 3, ... with no ties; which tied row gets which number is not defined unless the `ORDER BY` is unique. `RANK` gives ties the same number and then skips (1, 2, 2, 4). `DENSE_RANK` gives ties the same number without gaps (1, 2, 2, 3).',
      },
      {
        term: 'Correlated subqueries and `EXISTS`',
        text: 'A subquery may refer to columns of the outer query; it is then evaluated per outer row (logically). `EXISTS` is true when the subquery returns any row, and never duplicates outer rows. A subquery used as a value must return at most one row, or SQL Server raises error 512 at run time.',
      },
      {
        term: 'Name binding in subqueries',
        text: 'An unqualified column in a subquery binds to the nearest table that has a column of that name, searching the subquery first and then the outer query. If the inner table lacks the column, it silently binds to the outer table. Qualify every column with an alias.',
      },
      {
        term: 'CTE scope',
        text: 'A CTE exists only for the one `SELECT`, `INSERT`, `UPDATE`, `DELETE` or `MERGE` that follows it. It is not stored: referencing it twice in that statement may evaluate it twice. To reuse a result across statements, put it in a `#temp` table.',
      },
      {
        term: 'Recursive CTE',
        text: 'An anchor query, `UNION ALL`, and a recursive member that joins back to the CTE itself. Each round adds the rows found from the previous round until a round adds nothing. SQL Server requires `UNION ALL` and stops with an error after 100 levels unless `OPTION (MAXRECURSION n)` on the outer statement changes the limit (0 means none).',
      },
      {
        term: '`LAG` and `LEAD`',
        text: '`LAG(expr, offset, default)` reads a value from an earlier row of the same partition, in window order; `LEAD` from a later row. With no such row, they return the default, or NULL. They are positional: the previous row, not the previous day or month.',
      },
      {
        term: 'Window frames',
        text: 'An aggregate with `OVER (ORDER BY ...)` sums a frame of rows. Without an explicit frame the default is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`, which includes every row tied with the current one. `ROWS` counts physical rows. In SQL Server, `RANGE` accepts only `UNBOUNDED` and `CURRENT ROW` as boundaries, so moving windows use `ROWS`.',
      },
    ],
    examples: [
      {
        title: 'Rankings and the top two per category',
        goal: 'Number the entries in each category, then keep everyone at the top two ranks.',
        code: sql(`SELECT Category, Contestant, Points,
       ROW_NUMBER() OVER (PARTITION BY Category ORDER BY Points DESC, Contestant) AS RowNum,
       RANK()       OVER (PARTITION BY Category ORDER BY Points DESC)             AS Rnk,
       DENSE_RANK() OVER (PARTITION BY Category ORDER BY Points DESC)             AS DenseRnk
FROM dbo.Entries
ORDER BY Category, Points DESC, Contestant;

-- Category  Contestant  Points  RowNum  Rnk  DenseRnk
-- bread     Basil       95      1       1    1
-- bread     Juno        81      2       2    2
-- bread     Pim         81      3       2    2
-- bread     Quill       70      4       4    3
-- pastry    Wren        92      1       1    1
-- pastry    Ola         88      2       2    2
-- pastry    Tamsin      88      3       2    2

WITH Ranked AS (
    SELECT Category, Contestant, Points,
           RANK() OVER (PARTITION BY Category ORDER BY Points DESC) AS Rnk
    FROM dbo.Entries
)
SELECT Category, Contestant, Points
FROM Ranked
WHERE Rnk <= 2;
-- bread: Basil, Juno, Pim     pastry: Wren, Ola, Tamsin`),
        steps: [
          '`PARTITION BY Category` restarts the numbering for each category.',
          'Adding `Contestant` to the `ROW_NUMBER` order makes it deterministic: Juno before Pim, Ola before Tamsin.',
          'Quill shows the difference: `RANK` skips to 4 after the tie at 2, `DENSE_RANK` continues with 3.',
          'The filter on `Rnk` must be outside the CTE. `RANK() <= 2` keeps both tied entries, so each category returns three rows; `ROW_NUMBER() <= 2` would return exactly two.',
          'Choose by the business rule: "two entries" is `ROW_NUMBER`, "everyone within the top two places" is `RANK`, "the two best scores" is `DENSE_RANK`.',
        ],
      },
      {
        title: 'Change from the previous row',
        goal: 'Show each site’s monthly visits with the change from its previous reported month and its next reported month.',
        code: sql(`-- dbo.SiteVisits: site A has no row for March
-- SiteId  VisitMonth  Visits
-- A       2025-01-01  200
-- A       2025-02-01  260
-- A       2025-04-01  230
-- B       2025-01-01   90
-- B       2025-02-01   75

SELECT SiteId, VisitMonth, Visits,
       Visits - LAG(Visits) OVER (PARTITION BY SiteId ORDER BY VisitMonth) AS Change,
       LEAD(VisitMonth)     OVER (PARTITION BY SiteId ORDER BY VisitMonth) AS NextMonth
FROM dbo.SiteVisits
ORDER BY SiteId, VisitMonth;

-- SiteId  VisitMonth  Visits  Change  NextMonth
-- A       2025-01-01  200     NULL    2025-02-01
-- A       2025-02-01  260     60      2025-04-01
-- A       2025-04-01  230     -30     NULL
-- B       2025-01-01  90      NULL    2025-02-01
-- B       2025-02-01  75      -15     NULL`),
        steps: [
          'The first row of each site has no earlier row, so `LAG` returns NULL and the change is NULL. `LAG(Visits, 1, 0)` would make it 0 instead.',
          'Because of the partition, site B’s January is not compared with site A’s April.',
          'April is compared with February: the missing month is simply not there. To compare calendar months, left join the data to a list of all months first.',
        ],
      },
      {
        title: 'Running totals: `RANGE` versus `ROWS`',
        goal: 'Accumulate deposits by date, and average the last three deposits.',
        code: sql(`-- dbo.Deposits
-- DepositId  DepositDate  Amount (INT)
-- 1          2025-03-01   40
-- 2          2025-03-02   10
-- 3          2025-03-02   25
-- 4          2025-03-04   5

SELECT DepositId, DepositDate, Amount,
       SUM(Amount) OVER (ORDER BY DepositDate) AS DefaultFrame,
       SUM(Amount) OVER (ORDER BY DepositDate, DepositId
                         ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS RowsFrame,
       AVG(CAST(Amount AS DECIMAL(9, 2))) OVER (ORDER BY DepositDate, DepositId
                         ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS Last3Avg
FROM dbo.Deposits
ORDER BY DepositId;

-- DepositId  DefaultFrame  RowsFrame  Last3Avg
-- 1          40            40         40.000000
-- 2          75            50         25.000000
-- 3          75            75         25.000000
-- 4          80            80         13.333333`),
        steps: [
          'Deposits 2 and 3 share a date. The default `RANGE` frame treats them as peers, so both rows show 75.',
          'With `ROWS` and a unique order (date, then id), the total grows one row at a time: 40, 50, 75, 80. `ROWS` is also cheaper, because the default `RANGE` frame uses an on-disk spool in row-mode plans.',
          '`2 PRECEDING AND CURRENT ROW` is a three-row window; the first rows simply have fewer rows in it.',
          '`AVG` of an `INT` column returns an `INT` (the last average would be 13); casting to `DECIMAL` keeps the fraction.',
        ],
      },
      {
        title: 'A recursive walk down a category tree',
        goal: 'List every category with its depth and full path.',
        code: sql(`-- dbo.Categories (CategoryId, ParentId, Name NVARCHAR(50))
-- 1 NULL Garden / 2 1 Tools / 3 2 Pruners / 4 1 Seeds / 5 4 Herbs

WITH Tree AS (
    SELECT CategoryId, 0 AS Depth, CAST(Name AS NVARCHAR(400)) AS Path
    FROM dbo.Categories
    WHERE ParentId IS NULL                                  -- anchor
    UNION ALL
    SELECT c.CategoryId, t.Depth + 1,
           CAST(t.Path + N' > ' + c.Name AS NVARCHAR(400))  -- recursive member
    FROM dbo.Categories AS c
    JOIN Tree AS t ON c.ParentId = t.CategoryId
)
SELECT Path, Depth
FROM Tree
ORDER BY Path
OPTION (MAXRECURSION 50);

-- Path                    Depth
-- Garden                  0
-- Garden > Seeds          1
-- Garden > Seeds > Herbs  2
-- Garden > Tools          1
-- Garden > Tools > Pruners 2`),
        steps: [
          'The anchor returns the root. Each round joins the categories whose parent was found in the previous round.',
          'Anchor and recursive member must produce exactly the same types. Without the `CAST`, the concatenation has a different length than `Name`, and SQL Server reports that the types do not match.',
          '`MAXRECURSION` is a query hint on the statement that uses the CTE, never inside the CTE.',
          'SQL Server does not detect cycles. If bad data makes a category its own ancestor, the query fails at the recursion limit; a depth limit in the recursive member (`WHERE t.Depth < 20`) or a path check prevents that.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Filtering a window function in `WHERE`',
        text: '`WHERE ROW_NUMBER() OVER (...) <= 3` and `WHERE rn <= 3` both fail, because `WHERE` runs before window functions are computed. Number the rows in a CTE and filter outside it.',
      },
      {
        title: 'Leaving columns unqualified in a subquery',
        text: 'If `dbo.Prizes` has no `BookId` column, the inner `BookId` binds to the outer `dbo.Books`, the test compares each book with itself, and every book is returned without any error. Qualified names turn that typo into a compile error.',
        wrong: fragment(
          'sql',
          'SELECT Title FROM dbo.Books WHERE BookId IN (SELECT BookId FROM dbo.Prizes);',
        ),
        right: fragment(
          'sql',
          'SELECT b.Title FROM dbo.Books b WHERE b.BookId IN (SELECT p.WinnerBookId FROM dbo.Prizes p);',
        ),
      },
      {
        title: 'Using one CTE in two statements',
        text: 'The second statement after a CTE fails with "Invalid object name", because the CTE belonged only to the first. Repeat the `WITH`, or materialize the result in a temp table.',
      },
      {
        title: 'Relying on the default frame for running totals',
        text: 'With duplicate order values, the default `RANGE` frame gives tied rows the same total. Write `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` and make the `ORDER BY` unique.',
      },
      {
        title: 'Writing `UNION` in a recursive CTE',
        text: 'A recursive CTE must combine its members with `UNION ALL`; `UNION` is rejected. If duplicates are possible, remove them in the outer query.',
      },
    ],
    api: [
      {
        name: 'ROW_NUMBER / RANK / DENSE_RANK',
        signature: 'RANK() OVER (PARTITION BY p ORDER BY o)',
        summary: 'Unique numbers / ties with gaps / ties without gaps.',
      },
      {
        name: 'LAG / LEAD',
        signature: 'LAG(expr [, offset [, default]]) OVER (...)',
        summary: 'Value from an earlier / later row of the partition.',
      },
      {
        name: 'Window frame',
        signature: 'ROWS BETWEEN n PRECEDING AND CURRENT ROW',
        summary: 'Which rows a window aggregate covers.',
      },
      {
        name: 'WITH (CTE)',
        signature: 'WITH name AS (query) statement;',
        summary: 'Named query for one statement; recursive with `UNION ALL`.',
      },
      {
        name: 'MAXRECURSION',
        signature: 'OPTION (MAXRECURSION n)',
        summary: 'Recursion limit for the statement (default 100, 0 = none).',
      },
      {
        name: 'EXISTS',
        signature: 'WHERE EXISTS (SELECT 1 FROM ... WHERE ...)',
        summary: 'True if the subquery returns any row.',
      },
    ],
    patterns: [
      {
        title: 'Latest row per entity',
        text: 'The most recent status, price or address per customer is a `ROW_NUMBER() OVER (PARTITION BY CustomerId ORDER BY ChangedAt DESC)` in a CTE, filtered on `= 1`. Add a unique tiebreaker to the order so reruns return the same row.',
      },
      {
        title: 'Generating series',
        text: 'Reports often need every day or month, including empty ones. SQL Server 2022 (compatibility level 160) has `GENERATE_SERIES(start, stop)`; on older versions, a permanent numbers or calendar table is faster than a recursive CTE.',
      },
    ],
    docs: [
      doc(
        'Microsoft Learn: WITH common_table_expression (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/t-sql/queries/with-common-table-expression-transact-sql',
      ),
      doc(
        'Microsoft Learn: OVER clause (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/t-sql/queries/select-over-clause-transact-sql',
      ),
      doc(
        'Microsoft Learn: Ranking functions (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/t-sql/functions/ranking-functions-transact-sql',
      ),
      doc(
        'Microsoft Learn: LAG (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/t-sql/functions/lag-transact-sql',
      ),
    ],
  },
  {
    skillId: 'mssql-programming',
    version: 1,
    versions: 'SQL Server 2017 and later (written for SQL Server 2022); Azure SQL Database',
    summary:
      'Writing T-SQL code rather than single queries: variables and control flow, stored procedures with `OUTPUT` parameters, functions the optimizer can inline, `TRY`/`CATCH` with `THROW`, temporary tables, and dynamic SQL that cannot be injected.',
    objectives: [
      'Declare and assign variables, knowing how `SET` and `SELECT` assignment behave with zero or several rows.',
      'Write `IF` and `WHILE` blocks with correct `BEGIN ... END` scoping.',
      'Create stored procedures with input and `OUTPUT` parameters and call them correctly.',
      'Handle errors with `TRY`/`CATCH`, inspect them with the `ERROR_*` functions, and re-raise them with `THROW`.',
      'Choose between temp tables and table variables, and between scalar, inline and multi-statement functions.',
      'Build dynamic SQL with `sp_executesql` parameters and validated identifiers.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'T-SQL adds procedural features to SQL: variables, branches, loops, error handling and reusable modules. They are best used to orchestrate set-based statements, not to replace them with row-by-row loops. The examples use a loyalty program: `dbo.Members (MemberId, Name, Tier)` and `dbo.PointsLedger (EntryId, MemberId, Points, EarnedOn)`.',
      },
      {
        kind: 'code',
        caption: 'Variables, a branch and a set-based statement.',
        code: sql(`DECLARE @Since DATE = DATEADD(MONTH, -12, CAST(SYSDATETIME() AS DATE));
DECLARE @Active INT;

SET @Active = (SELECT COUNT(DISTINCT MemberId)
               FROM dbo.PointsLedger
               WHERE EarnedOn >= @Since);

IF @Active = 0
BEGIN
    PRINT N'No activity in the last year.';
END
ELSE
BEGIN
    UPDATE dbo.Members
    SET Tier = N'Gold'
    WHERE MemberId IN (SELECT MemberId FROM dbo.PointsLedger
                       WHERE EarnedOn >= @Since
                       GROUP BY MemberId
                       HAVING SUM(Points) >= 1000);
END;`),
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'A declared variable starts as NULL, not 0 or an empty string. `@Total + 1` on an unassigned `@Total` is NULL, and there is no compile-time warning.',
      },
    ],
    concepts: [
      {
        term: '`SET` versus `SELECT` assignment',
        text: '`SET @v = (subquery)` assigns NULL when the subquery returns no row and fails (error 512) when it returns several. `SELECT @v = col FROM ...` assigns once per row: with several rows the variable keeps an arbitrary last value, and with no rows it keeps its old value. Prefer `SET` when exactly one value is expected.',
      },
      {
        term: 'Blocks',
        text: '`IF`, `ELSE` and `WHILE` control exactly one statement. To control several, wrap them in `BEGIN ... END`. Indentation means nothing to the parser.',
      },
      {
        term: 'Stored procedures',
        text: 'Parameters are declared after the name; `OUTPUT` parameters return values to the caller, who must also write `OUTPUT` at the call or the value is not copied back. `SET NOCOUNT ON` stops the "rows affected" messages that otherwise follow every statement. `RETURN n` returns an integer status, not data.',
      },
      {
        term: 'Functions',
        text: 'An inline table-valued function (`RETURNS TABLE AS RETURN (SELECT ...)`) is expanded into the calling query like a parameterized view. A multi-statement TVF fills a table variable and is opaque to the optimizer. A scalar function that reads data runs once per row unless SQL Server 2019+ can inline it, and blocks parallelism when it cannot.',
      },
      {
        term: '`TRY` / `CATCH`',
        text: 'Errors with severity 11 to 19 in the `TRY` block jump to `CATCH`, where `ERROR_NUMBER()`, `ERROR_MESSAGE()`, `ERROR_LINE()` and `ERROR_PROCEDURE()` describe them. A bare `THROW;` re-raises the original error unchanged. Not caught at the same level: compile errors, missing objects discovered at run time (deferred name resolution), messages of severity 10 or less, and client timeouts.',
      },
      {
        term: 'Temp tables and table variables',
        text: '`#temp` tables have statistics and indexes, take part in transactions, and are visible to procedures called by their creator. Table variables (`DECLARE @t TABLE`) have no column statistics, keep their rows after a rollback, and are visible only in their own batch or module. Use temp tables for large intermediate results.',
      },
      {
        term: 'Dynamic SQL',
        text: '`sys.sp_executesql @stmt, @params, @p1 = ...` runs an `NVARCHAR` statement with real parameters: values are never parsed as SQL and the plan is reused. Identifiers such as column names cannot be parameters; check them against an allowlist and wrap them in `QUOTENAME`.',
      },
    ],
    examples: [
      {
        title: 'A procedure with an `OUTPUT` parameter',
        goal: 'Record points for a member and return the new balance to the caller.',
        code: sql(`CREATE OR ALTER PROCEDURE dbo.AwardPoints
    @MemberId INT,
    @Points   INT,
    @Balance  INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    IF @Points <= 0
    BEGIN
        THROW 50001, N'Points must be positive.', 1;
    END;

    INSERT INTO dbo.PointsLedger (MemberId, Points, EarnedOn)
    VALUES (@MemberId, @Points, SYSDATETIME());

    SET @Balance = (SELECT SUM(Points) FROM dbo.PointsLedger WHERE MemberId = @MemberId);
END;
GO

-- Member 7 already has 150 points
DECLARE @b INT;
EXEC dbo.AwardPoints @MemberId = 7, @Points = 50, @Balance = @b OUTPUT;
SELECT @b AS Balance;   -- 200`),
        steps: [
          '`OUTPUT` appears twice: in the parameter list and at the call. Without it at the call, `@b` would silently stay NULL.',
          '`THROW` with arguments raises a custom error (number 50000 or higher), always with severity 16.',
          'Passing parameters by name (`@Points = 50`) keeps calls correct when parameters are added later.',
        ],
      },
      {
        title: 'Catching, inspecting and re-raising',
        goal: 'Log a failed call and still let the caller see the original error.',
        code: sql(`DECLARE @b INT;
BEGIN TRY
    EXEC dbo.AwardPoints @MemberId = 7, @Points = 0, @Balance = @b OUTPUT;
    PRINT N'not reached';
END TRY
BEGIN CATCH
    INSERT INTO dbo.ErrorLog (ErrorNumber, ErrorMessage, ProcName)
    VALUES (ERROR_NUMBER(), ERROR_MESSAGE(), ERROR_PROCEDURE());
    -- logs 50001, 'Points must be positive.' and the procedure name
    THROW;
END CATCH;`),
        steps: [
          'The error raised inside the procedure transfers control to the caller’s `CATCH` block; the `PRINT` never runs.',
          'The `ERROR_*` functions are available anywhere inside the `CATCH` block.',
          'The bare `THROW;` sends error 50001 to the client unchanged. Without it, the error would be swallowed and the caller would think the call succeeded.',
          'If a transaction were open and doomed (`XACT_STATE() = -1`), the `INSERT` would fail; in that case roll back first, then log.',
        ],
      },
      {
        title: 'An inline function instead of a scalar one',
        goal: 'Show every member’s total points and last activity, in a form the optimizer can plan as one query.',
        code: sql(`CREATE OR ALTER FUNCTION dbo.PointsOf (@MemberId INT)
RETURNS TABLE
AS
RETURN (
    SELECT SUM(Points) AS Total, MAX(EarnedOn) AS LastEarned
    FROM dbo.PointsLedger
    WHERE MemberId = @MemberId
);
GO

SELECT m.Name, p.Total, p.LastEarned
FROM dbo.Members AS m
CROSS APPLY dbo.PointsOf(m.MemberId) AS p;`),
        steps: [
          'The function body is a single `SELECT`, so SQL Server substitutes it into the outer query and can choose joins, aggregation strategies and parallelism for the whole thing.',
          'An aggregate without `GROUP BY` always returns one row, so `CROSS APPLY` keeps members without points (with NULL totals). A function that could return no rows would need `OUTER APPLY` for that.',
          'The same logic as a scalar function would run its query once per member, hidden from the plan, unless scalar UDF inlining applies.',
        ],
      },
      {
        title: 'Dynamic sorting without injection',
        goal: 'Let the caller choose a sort column and a tier filter.',
        code: sql(`DECLARE @SortColumn SYSNAME = N'Name', @Tier NVARCHAR(10) = N'Gold';

IF @SortColumn NOT IN (N'Name', N'MemberId')
BEGIN
    THROW 50002, N'Unsupported sort column.', 1;
END;

DECLARE @sql NVARCHAR(MAX) =
    N'SELECT MemberId, Name FROM dbo.Members WHERE Tier = @tier ORDER BY '
    + QUOTENAME(@SortColumn) + N';';

EXEC sys.sp_executesql @sql, N'@tier NVARCHAR(10)', @tier = @Tier;`),
        steps: [
          'The tier is a value, so it stays a parameter declared in the second argument; it is never part of the SQL text.',
          'The column name cannot be a parameter (`ORDER BY @col` sorts by a constant), so it is checked against known names and quoted.',
          'Both strings are `NVARCHAR`: `sp_executesql` rejects a `VARCHAR` statement.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Loop bodies without `BEGIN ... END`',
        text: 'Only the first statement after `WHILE` repeats; the indented statement below it runs once, after the loop. The same applies to `IF` and `ELSE`.',
        wrong: fragment('sql', 'WHILE @i < 5\n    SET @i += 1;\n    PRINT @i;      -- runs once'),
        right: fragment('sql', 'WHILE @i < 5\nBEGIN\n    SET @i += 1;\n    PRINT @i;\nEND;'),
      },
      {
        title: 'Calling without `OUTPUT`',
        text: '`EXEC dbo.AwardPoints 7, 50, @b;` runs without error, but `@b` is not updated. Write `@b OUTPUT` at the call.',
      },
      {
        title: 'Raising "errors" with severity 10',
        text: '`RAISERROR(..., 10, 1)` is an informational message: execution continues and `CATCH` is not entered. Use `THROW` (severity 16) or a severity of 11 or more.',
      },
      {
        title: 'Concatenating input into SQL text',
        text: "`N'... WHERE Name = ''' + @Name + N''''` lets input such as `x' OR 1=1 --` rewrite the query. Pass values as `sp_executesql` parameters; `QUOTENAME` is for identifiers, not values.",
      },
      {
        title: 'Using table variables for large row sets',
        text: 'Without column statistics, the optimizer underestimates large table variables (SQL Server 2019+ at least knows their row count at first compile), and picks plans meant for a few rows. Use a `#temp` table when the set can be large.',
      },
    ],
    api: [
      {
        name: 'DECLARE / SET',
        signature: 'DECLARE @v INT = 0; SET @v = ...;',
        summary: 'Declare and assign variables (NULL until assigned).',
      },
      {
        name: 'CREATE OR ALTER PROCEDURE',
        signature: 'CREATE OR ALTER PROCEDURE p @a INT, @b INT OUTPUT AS ...',
        summary: 'Reusable module; `OUTPUT` returns values.',
      },
      {
        name: 'Inline TVF',
        signature: 'RETURNS TABLE AS RETURN (SELECT ...)',
        summary: 'Expanded into the calling query like a view.',
      },
      {
        name: 'TRY / CATCH',
        signature: 'BEGIN TRY ... END TRY BEGIN CATCH ... END CATCH',
        summary: 'Moves control to `CATCH` on errors of severity 11 to 19.',
      },
      {
        name: 'THROW',
        signature: 'THROW; | THROW number, message, state;',
        summary: 'Re-raise the caught error, or raise a custom one (severity 16).',
      },
      {
        name: 'sp_executesql',
        signature: "EXEC sys.sp_executesql @sql, N'@p INT', @p = 1;",
        summary: 'Parameterized dynamic SQL; statement must be `NVARCHAR`.',
      },
      {
        name: 'QUOTENAME',
        signature: 'QUOTENAME(@identifier)',
        summary: 'Wraps an identifier in brackets, escaping any `]`.',
      },
    ],
    patterns: [
      {
        title: 'A standard procedure skeleton',
        text: 'Most production procedures start with `SET NOCOUNT ON; SET XACT_ABORT ON;`, validate parameters with `THROW`, do their work in one transaction inside `TRY`, and in `CATCH` roll back if `@@TRANCOUNT > 0` and re-raise with `THROW;`. The transactions skill builds on this.',
      },
      {
        title: 'Search screens',
        text: 'Search pages with optional filters and user-chosen sorting are the classic use of dynamic SQL: append only the conditions that were supplied, keep every value a parameter, and allowlist the sort column.',
      },
    ],
    docs: [
      doc(
        'Microsoft Learn: CREATE PROCEDURE (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/t-sql/statements/create-procedure-transact-sql',
      ),
      doc(
        'Microsoft Learn: TRY...CATCH (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/t-sql/language-elements/try-catch-transact-sql',
      ),
      doc(
        'Microsoft Learn: THROW (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/t-sql/language-elements/throw-transact-sql',
      ),
      doc(
        'Microsoft Learn: sp_executesql (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/relational-databases/system-stored-procedures/sp-executesql-transact-sql',
      ),
    ],
  },
  {
    skillId: 'mssql-transactions',
    version: 1,
    versions: 'SQL Server 2017 and later (written for SQL Server 2022); Azure SQL Database',
    summary:
      'Keeping data consistent when statements fail and sessions run at the same time: `XACT_ABORT`, `@@TRANCOUNT` and savepoints, isolation levels and row versioning, blocking and deadlocks, and race-free upserts.',
    objectives: [
      'Predict what an error inside a transaction undoes, with `XACT_ABORT` off and on.',
      'Explain `@@TRANCOUNT`, why inner commits do not persist anything, and how savepoints undo part of a transaction.',
      'Match each isolation level, including RCSI and `SNAPSHOT`, to the anomalies it prevents and the waits it causes.',
      'Tell blocking from a deadlock, and handle deadlock victims by retrying the whole transaction.',
      'Make check-then-insert and `MERGE` upserts safe under concurrency.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A transaction groups statements so they succeed or fail together, and isolates them from other sessions while they run. In SQL Server both halves need care: by default, many errors do not roll back the transaction, and the default isolation level allows other sessions’ changes to appear between your statements. This template is the safe starting point for any multi-statement change.',
      },
      {
        kind: 'code',
        caption: 'A transfer between two wallets.',
        code: sql(`SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;
    UPDATE dbo.Wallets SET Balance -= 25 WHERE WalletId = 1;
    UPDATE dbo.Wallets SET Balance += 25 WHERE WalletId = 2;
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;`),
      },
      {
        kind: 'paragraph',
        text: '`XACT_ABORT ON` makes run-time errors, and client cancellations such as command timeouts, roll back the whole transaction. The `CATCH` block checks `@@TRANCOUNT` before rolling back, because the transaction may already be gone, and `THROW;` makes sure the caller learns about the failure.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'A command timeout in the client stops the batch without running any `CATCH` block. With `XACT_ABORT OFF`, the transaction stays open, holding its locks, possibly on a pooled connection that is reused later.',
      },
    ],
    concepts: [
      {
        term: 'Statement-level errors',
        text: 'With `XACT_ABORT OFF` (the default), errors such as a constraint violation undo only the failing statement. Execution continues with the next statement, and a later `COMMIT` commits whatever succeeded. With `XACT_ABORT ON`, those errors abort the batch and roll back the transaction.',
      },
      {
        term: '`@@TRANCOUNT` and nesting',
        text: 'Each `BEGIN TRANSACTION` adds 1 to `@@TRANCOUNT`, but there is only one real transaction. `COMMIT` subtracts 1, and only the commit that brings it to 0 makes the work durable. `ROLLBACK` without a savepoint name undoes everything and sets the count to 0.',
      },
      {
        term: 'Savepoints and doomed transactions',
        text: '`SAVE TRANSACTION name` marks a point; `ROLLBACK TRANSACTION name` undoes the work after it and leaves the transaction open. After some errors the transaction becomes uncommittable: `XACT_STATE()` returns -1 and only a full rollback is allowed, so no logging or savepoint rollback is possible until then.',
      },
      {
        term: 'Isolation levels',
        text: '`READ UNCOMMITTED` (the `NOLOCK` hint) reads uncommitted data. `READ COMMITTED`, the default, uses shared locks released right after each read, so a repeated read can change. `REPEATABLE READ` holds those locks until commit but still lets new rows (phantoms) appear. `SERIALIZABLE` also locks key ranges.',
      },
      {
        term: 'Row versioning',
        text: 'With the database option `READ_COMMITTED_SNAPSHOT ON` (RCSI, the default in Azure SQL Database), `READ COMMITTED` readers get the last committed version as of the start of each statement instead of waiting for writers. `SNAPSHOT` isolation (after `ALLOW_SNAPSHOT_ISOLATION ON`) gives one consistent view for the whole transaction, and fails an update with error 3960 if another session changed the row since the snapshot began.',
      },
      {
        term: 'Blocking and deadlocks',
        text: 'Blocking is one session waiting for a lock another session holds; it ends when the holder finishes. A deadlock is a cycle of waits. SQL Server detects it, rolls back one transaction (error 1205, the deadlock victim) and lets the other continue.',
      },
    ],
    examples: [
      {
        title: 'The same failure with `XACT_ABORT` off and on',
        goal: 'See what a constraint violation in the middle of a transaction leaves behind.',
        code: sql(`-- dbo.Wallets has CHECK (Balance >= 0). Wallet 1 holds 30, wallet 2 holds 0.
BEGIN TRANSACTION;
UPDATE dbo.Wallets SET Balance += 50 WHERE WalletId = 2;   -- succeeds
UPDATE dbo.Wallets SET Balance -= 50 WHERE WalletId = 1;   -- violates the CHECK
COMMIT TRANSACTION;

-- XACT_ABORT OFF:  wallet 2 = 50, wallet 1 = 30   (money created)
-- XACT_ABORT ON:   wallet 2 = 0,  wallet 1 = 30   (nothing changed)`),
        steps: [
          'The second `UPDATE` fails with a CHECK violation (error 547).',
          'With `XACT_ABORT OFF`, only that statement is undone. The batch continues, and `COMMIT` saves the first update on its own.',
          'With `XACT_ABORT ON`, the error rolls back the transaction and stops the batch; `COMMIT` never runs.',
          'The template in the introduction does not depend on remembering this: it turns the option on and handles the error explicitly.',
        ],
      },
      {
        title: 'Undoing part of a transaction',
        goal: 'Replace a bad journal line without losing the header written before it.',
        code: sql(`BEGIN TRANSACTION;                                   -- @@TRANCOUNT = 1
INSERT INTO dbo.Journal (Note) VALUES (N'header');
SAVE TRANSACTION BeforeLines;
INSERT INTO dbo.Journal (Note) VALUES (N'line 1');
ROLLBACK TRANSACTION BeforeLines;                    -- undoes line 1; @@TRANCOUNT still 1
INSERT INTO dbo.Journal (Note) VALUES (N'line 1, corrected');
COMMIT TRANSACTION;                                  -- @@TRANCOUNT = 0

-- Journal: header, line 1, corrected`),
        steps: [
          'Rolling back to a savepoint keeps the transaction open and the count unchanged.',
          'A nested `BEGIN TRANSACTION` ... `ROLLBACK TRANSACTION` would instead have undone the header too, and closed the transaction.',
          'Procedures that may be called inside someone else’s transaction use this technique to undo only their own work, as long as the transaction is still committable.',
        ],
      },
      {
        title: 'Readers and writers with row versioning',
        goal: 'Compare what a second session sees under RCSI and under `SNAPSHOT`.',
        code: sql(`-- Wallet 3 holds 100. Database: READ_COMMITTED_SNAPSHOT ON, ALLOW_SNAPSHOT_ISOLATION ON.
-- Time  Session A                                  Session B
-- t1    BEGIN TRAN;
--       UPDATE dbo.Wallets SET Balance = 80
--       WHERE WalletId = 3;
-- t2                                               BEGIN TRAN;  (READ COMMITTED or SNAPSHOT)
--                                                  SELECT Balance ... WalletId = 3;  -> 100, no wait
-- t3    COMMIT;
-- t4                                               SELECT Balance ... WalletId = 3;
--                                                    READ COMMITTED (RCSI): 80
--                                                    SNAPSHOT:              100
-- t5                                               UPDATE ... WalletId = 3;
--                                                    READ COMMITTED (RCSI): succeeds
--                                                    SNAPSHOT:              error 3960, rolled back`),
        steps: [
          'At t2 neither level waits for A’s lock, and neither sees A’s uncommitted 80.',
          'RCSI is consistent per statement: the read at t4 starts after A committed and sees 80.',
          '`SNAPSHOT` is consistent per transaction: B keeps seeing the data as of its first read, so a multi-query report adds up.',
          'Writers still lock. Under `SNAPSHOT`, B’s update conflicts with A’s committed change and fails, which prevents a lost update; the application retries.',
        ],
      },
      {
        title: 'Retrying a deadlock victim',
        goal: 'Run a transfer that retries up to three times when chosen as a deadlock victim.',
        code: sql(`SET XACT_ABORT ON;
DECLARE @attempt INT = 1;
WHILE @attempt <= 3
BEGIN
    BEGIN TRY
        BEGIN TRANSACTION;
        UPDATE dbo.Wallets SET Balance -= 25 WHERE WalletId = 1;
        UPDATE dbo.Wallets SET Balance += 25 WHERE WalletId = 2;
        COMMIT TRANSACTION;
        BREAK;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() <> 1205 OR @attempt = 3
        BEGIN
            THROW;
        END;
        SET @attempt += 1;
        WAITFOR DELAY '00:00:00.200';
    END CATCH;
END;`),
        steps: [
          'The victim’s transaction is already rolled back when error 1205 arrives, so the whole unit of work is repeated, not just the last statement.',
          'Other errors, and the third failure, are re-raised rather than retried forever.',
          'Retrying treats the symptom. Fewer deadlocks come from touching tables in the same order everywhere (here always wallet rows in id order), short transactions and good indexes.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Assuming an error rolls back the transaction',
        text: 'With default settings, a failed statement is undone on its own and the rest can still be committed. Use `SET XACT_ABORT ON` and a `TRY`/`CATCH` that rolls back.',
      },
      {
        title: 'Expecting an inner `COMMIT` to save work',
        text: 'Inside an outer transaction, `COMMIT` only lowers `@@TRANCOUNT`. If the outer level rolls back, the "committed" inner work is undone too.',
      },
      {
        title: 'Rolling back the caller’s transaction from a procedure',
        text: 'A plain `ROLLBACK` inside a procedure undoes the caller’s earlier work as well, and the caller gets error 266 about a mismatched transaction count. Let the outermost level own the rollback, or use a savepoint.',
      },
      {
        title: 'Using `NOLOCK` to make reports faster',
        text: '`NOLOCK` reads uncommitted changes, and can skip rows or read them twice while pages move. If readers blocking writers is the problem, RCSI or `SNAPSHOT` gives committed data without the waits.',
      },
      {
        title: 'Check-then-insert without protection',
        text: '`IF NOT EXISTS (...) INSERT ...` lets two sessions both see "no row" and both insert, even inside a transaction and even with `MERGE`. Enforce the rule with a unique constraint, and serialize the check with `WITH (UPDLOCK, HOLDLOCK)` (or `HOLDLOCK` on the `MERGE` target).',
      },
    ],
    api: [
      {
        name: 'SET XACT_ABORT ON',
        summary: 'Run-time errors and cancellations roll back the whole transaction.',
      },
      {
        name: '@@TRANCOUNT',
        summary: 'Nesting count of `BEGIN TRANSACTION`; 0 means no open transaction.',
      },
      {
        name: 'XACT_STATE()',
        summary: '1 committable, -1 doomed (rollback only), 0 no transaction.',
      },
      {
        name: 'SAVE TRANSACTION',
        signature: 'SAVE TRANSACTION name; ROLLBACK TRANSACTION name;',
        summary: 'Partial rollback inside an open transaction.',
      },
      {
        name: 'SET TRANSACTION ISOLATION LEVEL',
        signature: 'SET TRANSACTION ISOLATION LEVEL SNAPSHOT;',
        summary: 'Isolation level for the session’s following transactions.',
      },
      {
        name: 'UPDLOCK, HOLDLOCK',
        signature: 'SELECT ... FROM t WITH (UPDLOCK, HOLDLOCK) WHERE ...',
        summary: 'Locks what was read (and the range) until commit.',
      },
    ],
    patterns: [
      {
        title: 'Idempotent upserts',
        text: 'Counters, carts and settings are upserted constantly. A unique key on the business key, `MERGE ... WITH (HOLDLOCK)` or `UPDATE` then `INSERT` under `UPDLOCK, HOLDLOCK`, and a source with exactly one row per key (MERGE fails if two source rows match one target row) keep them correct under load.',
      },
      {
        title: 'Retry policies in applications',
        text: 'Data access layers typically retry deadlocks (1205), snapshot update conflicts (3960) and transient cloud errors with a short backoff. That only works when each retry repeats a complete transaction.',
      },
    ],
    docs: [
      doc(
        'Microsoft Learn: SET XACT_ABORT (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/t-sql/statements/set-xact-abort-transact-sql',
      ),
      doc(
        'Microsoft Learn: SET TRANSACTION ISOLATION LEVEL (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/t-sql/statements/set-transaction-isolation-level-transact-sql',
      ),
      doc(
        'Microsoft Learn: Transaction locking and row versioning guide',
        'https://learn.microsoft.com/en-us/sql/relational-databases/sql-server-transaction-locking-and-row-versioning-guide',
      ),
      doc(
        'Microsoft Learn: SAVE TRANSACTION (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/t-sql/language-elements/save-transaction-transact-sql',
      ),
    ],
  },
  {
    skillId: 'mssql-performance',
    version: 1,
    versions: 'SQL Server 2017 and later (written for SQL Server 2022); Azure SQL Database',
    summary:
      'Making queries fast with indexes that match them: clustered and nonclustered structures, covering indexes, predicates the optimizer can seek on, matching data types, fresh statistics, and plans that fit every parameter value.',
    objectives: [
      'Describe what clustered and nonclustered indexes store, and how a key lookup happens.',
      'Design a covering index whose key order supports both the filter and the sort.',
      'Rewrite predicates so the indexed column stands alone (SARGable).',
      'Spot implicit conversions caused by data type precedence and fix them at the source.',
      'Diagnose stale statistics and parameter sniffing from estimated versus actual rows, and choose a fix.',
      'Weigh the write cost of every index against the reads it speeds up.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Most slow queries read far more rows than they return. An index is a sorted copy of some columns that lets SQL Server jump straight to the rows it needs (a seek) instead of reading everything (a scan). The examples use one table, created like this; `ShipmentId` is the clustered primary key.',
      },
      {
        kind: 'code',
        caption: 'dbo.Shipments.',
        code: sql(`CREATE TABLE dbo.Shipments (
    ShipmentId  INT IDENTITY(1,1) CONSTRAINT PK_Shipments PRIMARY KEY,  -- clustered by default
    CarrierCode CHAR(3)       NOT NULL,
    ShippedAt   DATETIME2(0)  NOT NULL,
    WeightKg    DECIMAL(9,2)  NOT NULL,
    TrackingNo  VARCHAR(30)   NOT NULL,   -- SQL_Latin1_General_CP1_CI_AS
    Status      VARCHAR(12)   NULL
);`),
      },
      {
        kind: 'paragraph',
        text: 'The clustered index is the table itself, stored in `ShipmentId` order. A nonclustered index on `CarrierCode` is a separate structure holding `CarrierCode`, sorted, plus the clustered key `ShipmentId` of each row. When a query needs a column the index does not hold, each matching row costs an extra trip into the clustered index: a key lookup.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Read actual execution plans, and compare estimated with actual row counts on each operator. A large difference is the most useful single clue to why a plan is bad.',
      },
    ],
    concepts: [
      {
        term: 'Clustered and nonclustered',
        text: 'A table has at most one clustered index (without one it is a heap) and up to 999 nonclustered indexes. A `PRIMARY KEY` creates a unique clustered index unless one already exists or you write `NONCLUSTERED`. Every nonclustered row carries the clustered key as its row locator, so a wide clustered key makes every index wider.',
      },
      {
        term: 'Key columns and included columns',
        text: 'Key columns are sorted, in the order listed, and a seek needs equality or a range on the leading key column(s). `INCLUDE` columns are stored only at the leaf level, unsorted: they make an index covering without making it longer to search.',
      },
      {
        term: 'The tipping point',
        text: 'Key lookups are random reads, one per row. Past a fairly small fraction of the table, a scan is cheaper, so the optimizer ignores a non-covering index for unselective filters. That is correct behavior, not a bug.',
      },
      {
        term: 'SARGable predicates',
        text: "A predicate is seekable when the indexed column is compared, untouched, with a value: `=`, `<`, `BETWEEN`, `LIKE 'abc%'`. A function or arithmetic on the column (`YEAR(col)`, `col * 1000`, `LEFT(col, 4)`) or a leading wildcard forces every row to be evaluated. Functions on parameters and constants are fine.",
      },
      {
        term: 'Data type precedence',
        text: "When two types meet, the one with lower precedence is converted. `INT` and `NVARCHAR` outrank `VARCHAR`, so comparing a `VARCHAR` column with a number or an `N'...'` value converts the column (`CONVERT_IMPLICIT` in the plan). With a SQL collation that prevents a seek; with a Windows collation SQL Server can still seek, less efficiently. Converting the value side is harmless.",
      },
      {
        term: 'Statistics',
        text: 'The optimizer estimates row counts from statistics: a histogram of at most 200 steps per statistics object, plus density. They are updated automatically after enough modifications, so right after a large load, or for ever-increasing values beyond the last histogram step, estimates can be far off. `UPDATE STATISTICS` after big loads fixes that.',
      },
      {
        term: 'Parameter sniffing',
        text: 'A procedure or parameterized query is compiled for the parameter values of its first execution, and that plan is reused. With skewed data, a plan built for a rare value can be terrible for a common one. The plan’s "Parameter Compiled Value" shows which value it was built for.',
      },
    ],
    examples: [
      {
        title: 'From lookups and a sort to a covering, ordered seek',
        goal: 'Return the ten latest shipments of one carrier efficiently.',
        code: sql(`SELECT TOP (10) ShipmentId, ShippedAt, WeightKg
FROM dbo.Shipments
WHERE CarrierCode = @Carrier
ORDER BY ShippedAt DESC;

-- Index A: seek, then a key lookup per matching row, then a Sort
CREATE INDEX IX_Shipments_Carrier ON dbo.Shipments (CarrierCode);

-- Index B: seek, rows already in ShippedAt order, no lookups; stops after 10 rows
CREATE INDEX IX_Shipments_Carrier_Shipped
    ON dbo.Shipments (CarrierCode, ShippedAt)
    INCLUDE (WeightKg);`),
        steps: [
          'With index A, all rows for the carrier are found, each fetches `ShippedAt` and `WeightKg` by key lookup, and everything is sorted before `TOP` can apply.',
          'Index B has `ShippedAt` as its second key, so within one carrier the rows are already in date order; reading them backwards gives `DESC` without a Sort.',
          '`WeightKg` is included so the index covers the query. `ShipmentId` needs no mention: as the clustered key it is in every nonclustered index.',
          '`INCLUDE (ShippedAt)` instead of a second key would cover the query but not deliver the order, because included columns are not sorted.',
        ],
      },
      {
        title: 'Making predicates SARGable',
        goal: 'Rewrite filters that hide the column inside an expression.',
        code: sql(`-- Not seekable                               -- Seekable, same rows
WHERE YEAR(ShippedAt) = 2025                 -- WHERE ShippedAt >= '20250101' AND ShippedAt < '20260101'
WHERE DATEDIFF(DAY, ShippedAt, @Now) <= 7    -- WHERE ShippedAt >= DATEADD(DAY, -7, CAST(@Now AS DATE))
WHERE LEFT(TrackingNo, 4) = 'ZX12'           -- WHERE TrackingNo LIKE 'ZX12%'
WHERE WeightKg * 1000 > 5000                 -- WHERE WeightKg > 5
WHERE ISNULL(Status, 'new') = 'new'          -- WHERE Status = 'new' OR Status IS NULL`),
        steps: [
          'In every rewrite the computation moves to the value side, where it runs once, and the column stands alone.',
          "The year becomes a half-open range, which includes every moment of 31 December, unlike `BETWEEN ... '20251231'`.",
          '`DATEDIFF(DAY, ...)` counts midnight boundaries, so the equivalent range starts at midnight seven days before today, not 7 × 24 hours ago.',
          "A prefix `LIKE` is a range seek; `LIKE '%12'` would still scan.",
        ],
      },
      {
        title: 'Matching the column’s type',
        goal: 'Find a shipment by tracking number without converting the column.',
        code: sql(`WHERE TrackingNo = 104233          -- INT wins: column converted on every row,
                                    -- scan, and an error on values like 'ZX12-0042'
WHERE TrackingNo = N'ZX12-0042'    -- NVARCHAR wins: column converted; with this
                                    -- SQL collation the index cannot be seeked
WHERE TrackingNo = 'ZX12-0042'     -- types match: index seek

-- From an application, declare the parameter as VARCHAR(30), e.g.
-- EXEC sys.sp_executesql N'... WHERE TrackingNo = @t', N'@t VARCHAR(30)', @t = 'ZX12-0042';`),
        steps: [
          'The literal’s type decides which side is converted, and the higher-precedence type wins.',
          'ORMs and drivers often send strings as `NVARCHAR` by default. For `VARCHAR` columns, configure the parameter type (in ADO.NET, an ANSI string), or store the data as `NVARCHAR` if it needs Unicode.',
          'The opposite mismatch, an `NVARCHAR` column compared with a `VARCHAR` value, converts the value and still seeks.',
        ],
      },
      {
        title: 'One plan, two very different parameter values',
        goal: 'Recognize parameter sniffing and pick a fix.',
        code: sql(`CREATE OR ALTER PROCEDURE dbo.ShipmentsByCarrier @Carrier CHAR(3)
AS
SELECT ShipmentId, ShippedAt, WeightKg, TrackingNo
FROM dbo.Shipments
WHERE CarrierCode = @Carrier;
GO
-- Carrier 'QXP' has 40 rows; carrier 'DHX' has 3 million.
EXEC dbo.ShipmentsByCarrier 'QXP';   -- compiles: seek + 40 key lookups (cached)
EXEC dbo.ShipmentsByCarrier 'DHX';   -- reuses it: 3 million key lookups

-- Possible fixes, inside the procedure:
--   ... WHERE CarrierCode = @Carrier OPTION (RECOMPILE);
--   ... OPTION (OPTIMIZE FOR (@Carrier UNKNOWN));
--   ... OPTION (OPTIMIZE FOR (@Carrier = 'DHX'));`),
        steps: [
          'The plan is right for 40 rows and terrible for 3 million; the estimate in the reused plan stays 40.',
          '`RECOMPILE` builds a plan for every call: best plans, but compilation CPU on each execution, so it suits infrequent queries.',
          '`OPTIMIZE FOR UNKNOWN` estimates from average density: one stable, middle-of-the-road plan. `OPTIMIZE FOR (@Carrier = ...)` pins the plan to a chosen value.',
          'SQL Server 2022 (compatibility level 160) adds parameter sensitive plan optimization, which can cache several plans for one equality predicate on skewed data. A covering index often removes the dilemma entirely.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Wrapping the indexed column in a function',
        text: "`WHERE CONVERT(CHAR(8), ShippedAt, 112) = '20250310'` must compute the expression for every row. Compare the bare column with a range instead.",
      },
      {
        title: 'Letting the client choose parameter types',
        text: 'An `NVARCHAR(4000)` parameter against a `VARCHAR` column can turn every lookup into a scan. Check plans for `CONVERT_IMPLICIT` warnings and match parameter types to column types.',
      },
      {
        title: 'Adding an index for every query',
        text: 'Each insert, delete and update of an indexed column must maintain every affected index. Remove unused indexes (`sys.dm_db_index_usage_stats` shows reads and writes) and those made redundant by a wider index with the same leading key.',
      },
      {
        title: 'Expecting an index on a low-selectivity column to be used',
        text: 'An index on `Status` with a handful of values helps only for the rare values, or when it covers the query. For common values the optimizer correctly prefers a scan.',
      },
      {
        title: 'Rebuilding indexes to fix bad estimates',
        text: 'Fragmentation does not change cardinality estimates. A rebuild appears to help only because it also refreshes that index’s statistics; update statistics directly, especially after large loads.',
      },
    ],
    api: [
      {
        name: 'CREATE INDEX',
        signature: 'CREATE INDEX ix ON t (key1, key2) INCLUDE (c1, c2) [WHERE filter]',
        summary: 'Nonclustered index; optional included columns and filter.',
      },
      {
        name: 'UPDATE STATISTICS',
        signature: 'UPDATE STATISTICS dbo.t [WITH FULLSCAN]',
        summary: 'Refreshes the histograms the optimizer estimates from.',
      },
      {
        name: 'OPTION (RECOMPILE)',
        summary: 'Compile a fresh plan for the actual values on every execution.',
      },
      {
        name: 'OPTIMIZE FOR',
        signature: 'OPTION (OPTIMIZE FOR (@p UNKNOWN | @p = value))',
        summary: 'Compile for average density or for a chosen value.',
      },
      {
        name: 'SET STATISTICS IO ON',
        summary: 'Reports logical reads per table: a quick way to compare two versions of a query.',
      },
      {
        name: 'sys.dm_db_index_usage_stats',
        summary: 'Seeks, scans, lookups and updates per index since the last restart.',
      },
    ],
    patterns: [
      {
        title: 'Index design from the query outward',
        text: 'For an important query, put equality-filtered columns first in the key, then the range or sort column, and include the remaining selected columns. Then check whether an existing index can be widened instead of adding a new one.',
      },
      {
        title: 'Statistics in load jobs',
        text: 'ETL jobs that load large batches end with `UPDATE STATISTICS` on the affected tables, so the first reports after the load get plans that know about the new data.',
      },
    ],
    docs: [
      doc(
        'Microsoft Learn: Index architecture and design guide',
        'https://learn.microsoft.com/en-us/sql/relational-databases/sql-server-index-design-guide',
      ),
      doc(
        'Microsoft Learn: Statistics',
        'https://learn.microsoft.com/en-us/sql/relational-databases/statistics/statistics',
      ),
      doc(
        'Microsoft Learn: Data type precedence (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/t-sql/data-types/data-type-precedence-transact-sql',
      ),
      doc(
        'Microsoft Learn: Parameter sensitive plan optimization',
        'https://learn.microsoft.com/en-us/sql/relational-databases/performance/parameter-sensitive-plan-optimization',
      ),
    ],
  },
  {
    skillId: 'mssql-data-modeling',
    version: 1,
    versions: 'SQL Server 2017 and later (written for SQL Server 2022); Azure SQL Database',
    summary:
      'Designing tables that keep data correct by construction: stable keys and how they are generated, foreign keys and cascades, `UNIQUE` and `CHECK` constraints and their NULL rules, normalization, and data types that store values exactly.',
    objectives: [
      'Choose between natural and surrogate keys, and between `IDENTITY`, `SEQUENCE` and GUIDs.',
      'Read generated keys correctly with `SCOPE_IDENTITY()` and the `OUTPUT` clause.',
      'Declare foreign keys with the right delete behavior, and index them.',
      'Use `UNIQUE`, filtered unique indexes and `CHECK` constraints, knowing how each treats NULL.',
      'Recognize violations of the first three normal forms and fix them by splitting tables.',
      'Pick exact, appropriately sized data types for money, text and time.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Every rule the database enforces is a rule no application bug can break. Keys identify rows, foreign keys keep references valid, and `CHECK` and `UNIQUE` constraints encode business rules. The lesson designs part of a library system.',
      },
      {
        kind: 'code',
        caption: 'Branches, members and loans.',
        code: sql(`CREATE TABLE dbo.Branches (
    BranchId   INT IDENTITY(1,1) CONSTRAINT PK_Branches PRIMARY KEY,
    BranchCode CHAR(4)      NOT NULL CONSTRAINT UQ_Branches_Code UNIQUE,
    Name       NVARCHAR(80) NOT NULL
);

CREATE TABLE dbo.Members (
    MemberId   INT IDENTITY(1,1) CONSTRAINT PK_Members PRIMARY KEY,
    CardNo     VARCHAR(16)   NOT NULL CONSTRAINT UQ_Members_CardNo UNIQUE,
    Email      NVARCHAR(320) NOT NULL,
    NationalId VARCHAR(20)   NULL
);

CREATE TABLE dbo.Loans (
    LoanId     BIGINT IDENTITY(1,1) CONSTRAINT PK_Loans PRIMARY KEY,
    MemberId   INT  NOT NULL CONSTRAINT FK_Loans_Members  REFERENCES dbo.Members (MemberId),
    BranchId   INT  NOT NULL CONSTRAINT FK_Loans_Branches REFERENCES dbo.Branches (BranchId),
    LoanedOn   DATE NOT NULL,
    DueOn      DATE NOT NULL,
    ReturnedOn DATE NULL,
    LateFee    DECIMAL(8,2) NOT NULL CONSTRAINT DF_Loans_LateFee DEFAULT (0),
    CONSTRAINT CK_Loans_Dates CHECK (DueOn >= LoanedOn
                                     AND (ReturnedOn IS NULL OR ReturnedOn >= LoanedOn))
);
CREATE INDEX IX_Loans_MemberId ON dbo.Loans (MemberId);
CREATE INDEX IX_Loans_BranchId ON dbo.Loans (BranchId);`),
      },
      {
        kind: 'paragraph',
        text: 'The surrogate keys (`MemberId`, `LoanId`) never change and are what other tables reference; the natural identifiers (`CardNo`, `BranchCode`) are still protected by `UNIQUE` constraints. The foreign keys have no cascade option, so a member with loans cannot be deleted by accident, and both foreign key columns are indexed explicitly, because SQL Server does not do that for you.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Name every constraint (`PK_...`, `FK_...`, `UQ_...`, `CK_...`, `DF_...`). System-generated names differ between environments, which makes migration scripts that drop or alter them fragile.',
      },
    ],
    concepts: [
      {
        term: 'Natural and surrogate keys',
        text: 'A natural key comes from the data (an email, a card number); a surrogate key is generated and meaningless. A primary key should be stable and narrow, so a surrogate key usually is the primary key, and a `UNIQUE` constraint keeps the natural key unique. Changing a natural key that other tables reference means updating them all.',
      },
      {
        term: 'Generated values',
        text: '`IDENTITY` belongs to one table and produces its value during the insert. A `SEQUENCE` is a separate object: `NEXT VALUE FOR` gives a number before inserting, and several tables can share it. Neither is gap-free: rolled-back inserts and cached values lost on a restart leave holes, and deleted values are not reused.',
      },
      {
        term: 'Reading the new key',
        text: "`SCOPE_IDENTITY()` returns the last identity value generated in the current scope, so a trigger’s insert into another table does not affect it; `@@IDENTITY` would return that trigger’s value, and `IDENT_CURRENT('table')` sees other sessions. For multi-row inserts, `OUTPUT inserted.Id, ...` returns every new key with its row.",
      },
      {
        term: 'GUID keys',
        text: '`UNIQUEIDENTIFIER` values from `NEWID()` are random, so as a clustered key every insert lands on a random page and splits full pages. Cluster on an increasing key (or use `NEWSEQUENTIALID()` as a column default) and keep the GUID unique in a nonclustered index if it is needed externally.',
      },
      {
        term: 'Foreign key actions',
        text: 'The default, `NO ACTION`, rejects a delete or key update that would leave orphans (error 547). `ON DELETE CASCADE` suits parts that cannot exist without their parent, such as order lines; `SET NULL` and `SET DEFAULT` also exist. SQL Server refuses a foreign key that would create multiple cascade paths or a cycle to the same table.',
      },
      {
        term: 'Constraints and NULL',
        text: 'A `CHECK` constraint rejects a row only when its condition is FALSE; NULL makes it UNKNOWN, which passes. A `UNIQUE` constraint in SQL Server treats NULLs as equal, allowing only one NULL; a filtered unique index (`WHERE col IS NOT NULL`) enforces "unique when present".',
      },
      {
        term: 'Normal forms',
        text: '1NF: one value per column, no lists. 2NF: with a composite key, no column depends on only part of the key. 3NF: no column depends on another non-key column. Each violation stores a fact more than once, so updates can leave copies that disagree.',
      },
    ],
    examples: [
      {
        title: 'Getting the keys of a multi-row insert',
        goal: 'Create loans from a batch of pending requests and keep each new `LoanId` with its request.',
        code: sql(`DECLARE @Created TABLE (LoanId BIGINT, RequestId INT);

INSERT INTO dbo.Loans (MemberId, BranchId, LoanedOn, DueOn, RequestId)
OUTPUT inserted.LoanId, inserted.RequestId INTO @Created (LoanId, RequestId)
SELECT r.MemberId, r.BranchId, r.RequestedOn, DATEADD(DAY, 21, r.RequestedOn), r.RequestId
FROM dbo.LoanRequests AS r
WHERE r.BatchId = @BatchId;

SELECT LoanId, RequestId FROM @Created;`),
        steps: [
          '`OUTPUT` returns one row per inserted row, including the generated `LoanId` and any other inserted column.',
          '`SCOPE_IDENTITY()` after this insert would return only one value, the last one generated.',
          'Computing the other keys by subtracting from that value is unsafe: concurrent inserts can interleave, so the values need not be consecutive.',
          '(This assumes `dbo.Loans` also stores the `RequestId` it was created from; `OUTPUT` can only return columns of the inserted rows, unless `MERGE` is used.)',
        ],
      },
      {
        title: 'Rules that involve NULL',
        goal: 'Make an optional national id unique when present, and limit an optional rating to 1 to 5.',
        code: sql(`-- Unique when present: a UNIQUE constraint would allow only one NULL
CREATE UNIQUE INDEX UX_Members_NationalId
    ON dbo.Members (NationalId)
    WHERE NationalId IS NOT NULL;

ALTER TABLE dbo.Loans ADD Rating TINYINT NULL
    CONSTRAINT CK_Loans_Rating CHECK (Rating BETWEEN 1 AND 5);

INSERT INTO dbo.Loans (MemberId, BranchId, LoanedOn, DueOn, Rating)
VALUES (1, 1, '20250301', '20250322', NULL);   -- accepted: CHECK is UNKNOWN
INSERT INTO dbo.Loans (MemberId, BranchId, LoanedOn, DueOn, Rating)
VALUES (1, 1, '20250301', '20250322', 6);      -- rejected: CHECK is FALSE`),
        steps: [
          'The filtered index only contains rows with a national id, so any number of members can have none, but no two can share one.',
          'The `CHECK` accepts the NULL rating because `NULL BETWEEN 1 AND 5` is UNKNOWN, not FALSE.',
          'If a value is required, the rule is `NOT NULL`, not a `CHECK`.',
        ],
      },
      {
        title: 'Normalizing a flat import table',
        goal: 'Find the normal-form problems in a spreadsheet-shaped table and split it.',
        code: text(`LoanItems (key: LoanId + Isbn)
LoanId  MemberId  MemberEmail       Isbn            Title           Authors
------  --------  ----------------  --------------  --------------  -------------------
501     12        ida@example.com   9780000000011   Salt and Stone  R. Moss, T. Okafor
501     12        ida@example.com   9780000000028   River Maps      L. Varga
502     19        ole@example.com   9780000000011   Salt and Stone  R. Moss, T. Okafor

Problems
  Authors      a list in one column                         -> 1NF  -> BookAuthors (Isbn, AuthorId)
  Title        depends on Isbn only, part of the key         -> 2NF  -> Books (Isbn, Title)
  MemberId     depends on LoanId only, part of the key       -> 2NF  -> Loans (LoanId, MemberId)
  MemberEmail  depends on MemberId, a non-key column         -> 3NF  -> Members (MemberId, Email)`),
        steps: [
          'Each problem shows up as repetition: the title, the author list and the email appear on several rows.',
          'Repetition invites update anomalies: change the email on one row and the member now has two.',
          'After the split, `LoanItems` keeps only `(LoanId, Isbn)` and facts that depend on both, such as a per-item due date.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using a changeable value as the primary key',
        text: 'An email or a name as the primary key must be copied into every referencing table and index, and changing it ripples through all of them. Use a surrogate primary key with a `UNIQUE` constraint on the natural key.',
      },
      {
        title: 'Storing money in `FLOAT`',
        text: '`FLOAT` and `REAL` are binary approximations: sums of cents drift and equality tests fail. Use `DECIMAL(p, s)` for amounts.',
      },
      {
        title: 'Forgetting the `N` prefix',
        text: "`INSERT ... VALUES ('Łódź')` into an `NVARCHAR` column can store `?` characters, because the literal is non-Unicode text in the database’s code page before it is converted. Write `N'Łódź'`.",
      },
      {
        title: 'Ending a `DATETIME` range with `.999`',
        text: "`DATETIME` is accurate to about 3 milliseconds, so `'2025-12-31 23:59:59.999'` rounds up to the next day. Use `DATETIME2` or `DATE` for new columns, and half-open ranges (`>= start AND < next day`) for any type.",
      },
      {
        title: 'Re-enabling a constraint without checking the data',
        text: '`ALTER TABLE ... CHECK CONSTRAINT FK_x` enables a foreign key or `CHECK` for new rows only, and leaves it marked as not trusted, so the optimizer cannot rely on it. `ALTER TABLE ... WITH CHECK CHECK CONSTRAINT FK_x` validates the existing rows and makes it trusted again.',
      },
      {
        title: 'Declaring everything as `NVARCHAR(MAX)`',
        text: '`MAX` columns cannot be index key columns (so no `UNIQUE` constraint on them), and they distort memory estimates. Declare realistic lengths such as `NVARCHAR(320)` for an email.',
      },
    ],
    api: [
      {
        name: 'IDENTITY',
        signature: 'Id INT IDENTITY(1,1)',
        summary: 'Per-table generated number, assigned during the insert.',
      },
      {
        name: 'SEQUENCE',
        signature: 'CREATE SEQUENCE dbo.s AS INT START WITH 1; NEXT VALUE FOR dbo.s',
        summary: 'Independent, shareable number generator.',
      },
      {
        name: 'SCOPE_IDENTITY()',
        summary: 'Last identity generated in the current scope (ignores triggers).',
      },
      {
        name: 'OUTPUT',
        signature: 'INSERT ... OUTPUT inserted.Id, inserted.Col INTO @t',
        summary: 'Returns the affected rows, including generated values.',
      },
      {
        name: 'FOREIGN KEY',
        signature: 'REFERENCES dbo.Parent (Id) [ON DELETE CASCADE | SET NULL]',
        summary: 'Valid references; `NO ACTION` by default; not indexed automatically.',
      },
      {
        name: 'CHECK / UNIQUE',
        signature: 'CHECK (cond), UNIQUE (col)',
        summary: 'Row rule (fails only on FALSE) / no duplicates (one NULL allowed).',
      },
    ],
    patterns: [
      {
        title: 'Schema migrations',
        text: 'Teams keep table definitions in versioned migration scripts (or SQL projects). Adding a constraint to a table that already has data is done in two steps: fix the existing rows, then add the constraint `WITH CHECK` so it is trusted.',
      },
      {
        title: 'History instead of deletes',
        text: 'Business records such as loans, invoices and payments are rarely deleted; they are closed or archived. Foreign keys without cascades protect that history, and cascades are reserved for parts that are meaningless alone.',
      },
    ],
    docs: [
      doc(
        'Microsoft Learn: Primary and foreign key constraints',
        'https://learn.microsoft.com/en-us/sql/relational-databases/tables/primary-and-foreign-key-constraints',
      ),
      doc(
        'Microsoft Learn: Unique constraints and check constraints',
        'https://learn.microsoft.com/en-us/sql/relational-databases/tables/unique-constraints-and-check-constraints',
      ),
      doc(
        'Microsoft Learn: Sequence numbers',
        'https://learn.microsoft.com/en-us/sql/relational-databases/sequence-numbers/sequence-numbers',
      ),
      doc(
        'Microsoft Learn: SCOPE_IDENTITY (Transact-SQL)',
        'https://learn.microsoft.com/en-us/sql/t-sql/functions/scope-identity-transact-sql',
      ),
    ],
  },
  {
    skillId: 'mssql-ssis',
    version: 1,
    versions:
      'SQL Server Integration Services 2022 (project deployment model); SSIS 2017 and later',
    summary:
      'Building SSIS packages that load data reliably: control flow and data flow, Lookups and error outputs, explicit data conversions, incremental and re-runnable loads, and deployment to the SSIS catalog with environments.',
    objectives: [
      'Separate work between the control flow (tasks in order) and the data flow (rows through transformations).',
      'Configure precedence constraints, Foreach loops and property expressions.',
      'Handle unmatched and bad rows with Lookup no-match outputs and error outputs instead of failing the package.',
      'Convert between Unicode and non-Unicode strings and other SSIS data types explicitly.',
      'Design incremental loads with a fixed watermark window that can be rerun safely, including slowly changing dimensions.',
      'Deploy to the SSIS catalog, supply settings through parameters and environments, and read execution messages.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'An SSIS package has two layers. The control flow is a workflow of tasks (Execute SQL, Data Flow, File System, Script) and containers (Sequence, For Loop, Foreach Loop), connected by precedence constraints that decide what runs next. A Data Flow Task contains a pipeline: sources read rows into memory buffers, transformations change them, and destinations write them. The running example loads daily sensor files into a warehouse.',
      },
      {
        kind: 'code',
        caption: 'Package LoadReadings.',
        code: text(`Control flow
  [Execute SQL Task]  Read load window from etl.LoadWindow
        | Success
  [Foreach Loop: Foreach File Enumerator, *.csv]  -> User::FilePath
  |   [Data Flow Task] Load one file
  |      Flat File Source (connection "SensorCsv")
  |        -> Data Conversion (SensorCode DT_WSTR -> DT_STR 1252)
  |        -> Derived Column  ReadingDate = (DT_DBDATE)ReadAt
  |        -> Lookup dw.DimSensor  (match -> fact path, no match -> reject table)
  |        -> OLE DB Destination dw.FactReading (fast load)
  |   [File System Task] Move file to archive
        | Success
  [Execute SQL Task]  Save new load window`),
      },
      {
        kind: 'paragraph',
        text: 'Row-by-row work (trimming, converting, looking up keys) belongs in the data flow; ordering and orchestration (truncate staging, then load, then archive) belong in the control flow. Projects are deployed to the SSIS catalog database, SSISDB, which runs packages, stores parameter values and environments, and logs every execution.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Push set-based work to the database. Sorting, grouping and filtering in the source query use indexes and the optimizer; doing the same in the pipeline holds rows in memory.',
      },
    ],
    concepts: [
      {
        term: 'Precedence constraints',
        text: 'A constraint fires on Success, Failure or Completion of the preceding task. Its evaluation operation can add an expression: "Expression and Constraint" requires both, "Expression or Constraint" either one. When a task has several incoming constraints, they are combined with logical AND (all must be true) or OR (any).',
      },
      {
        term: 'Expressions and property expressions',
        text: 'SSIS expressions use their own syntax: `+` concatenates strings, `==` compares, `? :` chooses, casts look like `(DT_WSTR, 20)`, and a backslash in a string literal starts an escape, so a path needs `\\\\`. A property expression sets a property at run time, such as a connection manager’s `ConnectionString` from the file path a Foreach Loop wrote into a variable.',
      },
      {
        term: 'Pipeline data types',
        text: '`NVARCHAR` columns arrive as `DT_WSTR` (Unicode) and `VARCHAR` as `DT_STR` (with a code page). SSIS never converts between them implicitly: a Data Conversion transformation (or a `CAST` in the source query) creates a new, converted column, which is the one to map to the destination.',
      },
      {
        term: 'Streaming and blocking transformations',
        text: 'Derived Column, Data Conversion, Conditional Split and Lookup process each buffer and pass it on. Merge Join and Union All are partially blocking. Sort and Aggregate are fully blocking: they must receive every row before emitting any, which costs memory and time on large inputs.',
      },
      {
        term: 'Lookup',
        text: 'A Lookup finds a matching row in reference data, typically to swap a business key for a surrogate key. Full cache loads the whole reference query into memory before the data flow starts and never refreshes it; partial and no cache query per key. By default an unmatched row fails the component; "Redirect rows to no match output" sends it down a separate path.',
      },
      {
        term: 'Error outputs',
        text: 'Sources, many transformations and destinations have an error output. Per column you choose Fail component, Ignore failure (the value becomes NULL and the row continues) or Redirect row, which sends the row with `ErrorCode` and `ErrorColumn` to its own path. A fast-load destination can only redirect a whole failed batch.',
      },
      {
        term: 'Parameters and environments',
        text: 'In the project deployment model, values that differ per server (connection strings, folders) are project or package parameters. In the catalog, an environment holds variables, a project references environments, and parameters are bound to their variables. Each execution states which environment reference it uses.',
      },
    ],
    examples: [
      {
        title: 'Looping over files',
        goal: 'Load every CSV file in an inbox folder, one file per iteration.',
        code: text(`Foreach Loop container
  Enumerator:          Foreach File Enumerator
  Folder:              @[$Project::InboxFolder]
  Files:               *.csv
  Retrieve file name:  Fully qualified
  Variable mappings:   User::FilePath <- index 0

Connection manager "SensorCsv" (Flat File)
  DelayValidation:     True
  Property expression: ConnectionString = @[User::FilePath]

File System Task (Move file)
  Destination expression: @[$Project::ArchiveFolder] + "\\\\" + REPLACE(@[User::FilePath], @[$Project::InboxFolder] + "\\\\", "")`),
        steps: [
          'The enumerator writes each file’s full path into `User::FilePath`.',
          'Without the property expression, the connection would keep reading the file it was designed with, once per iteration.',
          '`DelayValidation` stops the package failing validation when the design-time file does not exist on the server.',
          'Inside an SSIS string literal, `"\\\\"` is one backslash. Folders come from project parameters so each environment can supply its own.',
        ],
      },
      {
        title: 'Keeping good rows and parking bad ones',
        goal: 'Load valid readings, and send unknown sensors and unparseable values to a reject table instead of failing.',
        code: text(`Flat File Source
  -> Data Conversion  Value: DT_STR -> DT_NUMERIC(9,3)
       Error output (Value): Redirect row  ------------------------> Reject destination
  -> Lookup dw.DimSensor on SensorCode -> SensorKey
       No match output: Redirect rows to no match output ---------> Reject destination
  -> OLE DB Destination dw.FactReading
       Fast load, Maximum insert commit size 50000
       Error output: Redirect row
         -> OLE DB Destination dw.FactReading (table or view, row by row)
              Error output: Redirect row ---------------------------> Reject destination

Reject destination: etl.RejectedReading (raw columns, ErrorCode, ErrorColumn, reason, file)`),
        steps: [
          'A value such as `12,5x` fails the conversion and is redirected with its error code and column, while the rest of the buffer continues.',
          'A sensor that is not in the dimension yet goes to the no-match output rather than stopping the load. (Whether to reject it or add it is a business decision.)',
          'When a fast-load batch fails, for example on a constraint, all its rows are redirected. The second, row-by-row destination retries them individually, so only the truly bad row reaches the reject table.',
          'Ignore failure would have loaded a NULL value without telling anyone.',
        ],
      },
      {
        title: 'An incremental load that can be rerun',
        goal: 'Extract only changed source rows, without missing changes made during the run, and survive a rerun after failure.',
        code: sql(`-- Execute SQL Task 1: fix the window BEFORE reading (result -> User::FromTime, User::ToTime)
SELECT w.LoadedUpTo AS FromTime, SYSUTCDATETIME() AS ToTime
FROM etl.LoadWindow AS w
WHERE w.SourceTable = N'Reading';

-- Data flow source, parameters mapped from User::FromTime and User::ToTime
SELECT SensorCode, ReadAt, Value, ChangedAt
FROM src.Reading
WHERE ChangedAt > ? AND ChangedAt <= ?;
-- ...loaded into staging, then applied to the fact table with MERGE on (SensorKey, ReadAt)

-- Execute SQL Task 2, only on success: move the window forward
UPDATE etl.LoadWindow SET LoadedUpTo = ? WHERE SourceTable = N'Reading';   -- ? = User::ToTime`),
        steps: [
          'The upper bound is captured before the extract, so rows changed while the package runs fall into the next window instead of being skipped.',
          'The window is saved only after the load succeeds; a failed run is retried with the same window.',
          'Applying staging with `MERGE` (or deleting the slice first) makes a rerun produce the same result instead of duplicates.',
          'A timestamp records when a change was made, not when it was committed. If source transactions stay open for long, use change tracking or a rowversion bounded by `MIN_ACTIVE_ROWVERSION()`, or re-read an overlap.',
        ],
      },
      {
        title: 'Running a package with the right environment',
        goal: 'Start a catalog execution from T-SQL (for example in an Agent job step) with the production environment and basic logging.',
        code: sql(`DECLARE @ref BIGINT, @id BIGINT;

SELECT @ref = r.reference_id
FROM SSISDB.catalog.environment_references AS r
JOIN SSISDB.catalog.projects AS p ON p.project_id = r.project_id
WHERE p.name = N'SensorETL' AND r.environment_name = N'Production';

EXEC SSISDB.catalog.create_execution
     @folder_name  = N'Telemetry',
     @project_name = N'SensorETL',
     @package_name = N'LoadReadings.dtsx',
     @reference_id = @ref,
     @execution_id = @id OUTPUT;

EXEC SSISDB.catalog.set_execution_parameter_value @id,
     @object_type = 50, @parameter_name = N'LOGGING_LEVEL', @parameter_value = 1;

EXEC SSISDB.catalog.start_execution @id;`),
        steps: [
          'The same deployed project runs on every server; the environment supplies the values that differ.',
          'Without `@reference_id`, no environment is applied and parameters keep their stored project values, often the developer’s.',
          'Object type 50 addresses system parameters; logging level 1 is Basic. The execution’s messages then appear in the catalog reports and in `catalog.event_messages`.',
          'When an execution fails, read its earliest error: the later ones are generic follow-ups as the failure propagates.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Mapping the original column after a Data Conversion',
        text: 'Data Conversion adds a converted copy of the column; the original is still in the pipeline. Mapping the original to the destination keeps the Unicode error. Map the copy.',
      },
      {
        title: 'Sorting in the pipeline when the source can sort',
        text: 'A Sort transformation in front of a Merge Join blocks until it has read everything. Sort in the source query instead, then set `IsSorted` on the source output and `SortKeyPosition` on the key columns so SSIS knows.',
      },
      {
        title: 'A full-cache Lookup over a huge reference table',
        text: 'Full cache reads the entire reference query before the first row moves. For a few thousand input rows against tens of millions of reference rows, use partial or no cache, and select only the columns the Lookup needs.',
      },
      {
        title: 'Setting the watermark to `GETDATE()` at the end',
        text: 'Rows changed while the extract was running end up below the new watermark without having been read. Capture the upper bound before reading, as in the incremental example.',
      },
      {
        title: 'Saving secrets with the user key',
        text: 'The default protection level, `EncryptSensitiveWithUserKey`, ties sensitive values to the developer’s Windows profile, so nobody else can open them. Use `DontSaveSensitive`, mark passwords as sensitive parameters, and supply them from sensitive environment variables in the catalog.',
      },
    ],
    api: [
      {
        name: 'Precedence constraint',
        signature: 'Success | Failure | Completion [and/or expression]',
        summary: 'Decides whether the next task runs.',
      },
      {
        name: 'Foreach Loop container',
        summary: 'Repeats its tasks per file, row, item or other enumerated value.',
      },
      {
        name: 'Data Conversion / Derived Column',
        signature: '(DT_STR, 50, 1252)Name',
        summary: 'Convert a column to a new type / compute columns with expressions.',
      },
      {
        name: 'Lookup',
        summary:
          'Match rows to reference data; full, partial or no cache; match and no-match outputs.',
      },
      {
        name: 'Error output',
        summary:
          'Fail component, Ignore failure, or Redirect row with `ErrorCode` and `ErrorColumn`.',
      },
      {
        name: 'catalog.create_execution',
        signature:
          'EXEC SSISDB.catalog.create_execution ..., @reference_id = @ref, @execution_id = @id OUTPUT',
        summary: 'Prepares a catalog execution with an environment reference.',
      },
    ],
    patterns: [
      {
        title: 'Staging, then set-based apply',
        text: 'Many teams keep SSIS data flows thin: copy source rows into staging tables quickly (fast load, minimal transformation), then apply them to the warehouse with T-SQL `MERGE` or `INSERT ... SELECT` in one transaction. Reruns are easy and the heavy logic runs where indexes are.',
      },
      {
        title: 'Slowly changing dimensions',
        text: 'Type 1 attributes are overwritten in place. Type 2 attributes keep history: the current dimension row is closed (`ValidTo`, `IsCurrent = 0`) and a new row with a new surrogate key is inserted, so old facts keep pointing at the old version. Load the input with one row per business key, because a full-cache Lookup cannot see rows inserted by the same data flow.',
      },
    ],
    docs: [
      doc(
        'Microsoft Learn: Control flow (Integration Services)',
        'https://learn.microsoft.com/en-us/sql/integration-services/control-flow/control-flow',
      ),
      doc(
        'Microsoft Learn: Lookup transformation',
        'https://learn.microsoft.com/en-us/sql/integration-services/data-flow/transformations/lookup-transformation',
      ),
      doc(
        'Microsoft Learn: Error handling in data',
        'https://learn.microsoft.com/en-us/sql/integration-services/data-flow/error-handling-in-data',
      ),
      doc(
        'Microsoft Learn: SSIS catalog',
        'https://learn.microsoft.com/en-us/sql/integration-services/catalog/ssis-catalog',
      ),
    ],
  },
  {
    skillId: 'mssql-ssrs',
    version: 1,
    versions:
      'SQL Server Reporting Services 2022; also Power BI Report Server and Power BI paginated reports (RDL)',
    summary:
      'Building paginated reports with SQL Server Reporting Services: shared data sources and datasets, single, multi-value and cascading parameters, expressions and scopes, grouped tables and matrices, and how reports are cached, delivered and secured.',
    objectives: [
      'Organize reports around shared data sources and shared datasets.',
      'Pass single, multi-value and cascading parameters to queries and stored procedures correctly.',
      'Write report expressions with the Fields, Parameters, Globals and User collections, choosing the right aggregate scope.',
      'Lay out tables and matrices with row and column groups and correctly placed totals.',
      'Keep reports fast by filtering in the query and by using caching or snapshots.',
      'Set up subscriptions and role-based security, and decide when a paginated report is the right tool.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A Reporting Services report is an RDL file built in Report Builder or Visual Studio and published to a report server. It contains datasets (queries), parameters, and a layout of data regions: a table, matrix or list (all three are tablix regions), charts and text boxes. When a user runs it, the server executes the queries, processes the layout and renders pages to HTML, PDF, Excel and other formats.',
      },
      {
        kind: 'code',
        caption: 'Report "Stock levels": parameters and datasets.',
        code: text(`Shared data source  /Data Sources/Inventory   (stored credentials: svc_reports_ro)

Parameters (in this order)
  1. Country    single value   available values: dataset CountryList
  2. Warehouse  multi-value    available values: dataset WarehouseList (uses @Country)
  3. AsOf       date           default: =Today()

Datasets
  CountryList    SELECT CountryCode, CountryName FROM dbo.Country ORDER BY CountryName
  WarehouseList  SELECT WarehouseCode, WarehouseName FROM dbo.Warehouse
                 WHERE CountryCode = @Country ORDER BY WarehouseName
  Stock          (main query, next block)`),
      },
      {
        kind: 'code',
        caption: 'The main dataset.',
        code: sql(`SELECT w.WarehouseName, s.Category, s.Sku, s.OnHand, s.ReorderLevel
FROM dbo.StockLevel AS s
JOIN dbo.Warehouse AS w ON w.WarehouseCode = s.WarehouseCode
WHERE s.WarehouseCode IN (@Warehouse)
  AND s.SnapshotDate = @AsOf;`),
      },
      {
        kind: 'paragraph',
        text: 'Warehouse is a cascading parameter: its list depends on Country, so Country must come first in the parameter order. Because Warehouse is multi-value, the main query uses `IN (@Warehouse)`; for a text query against SQL Server, Reporting Services expands the selected values into a list before sending it.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Filter in the dataset query whenever you can. Dataset and data region filters run on the report server after every row has been fetched from the database.',
      },
    ],
    concepts: [
      {
        term: 'Shared and embedded items',
        text: 'A shared data source stores a connection and its credentials once on the server, for many reports. A shared dataset is a published query that many reports reuse, typically for parameter value lists. Embedded data sources and datasets live inside one report and must be edited report by report.',
      },
      {
        term: 'Report and query parameters',
        text: 'Report parameters are what the user sets; query parameters (`@Country`) are what the dataset sends to the database. Each dataset maps its query parameters to expressions, usually `=Parameters!Country.Value`. A parameter can only depend on parameters listed above it.',
      },
      {
        term: 'Expressions',
        text: 'Property values that start with `=` are Visual Basic expressions over collections: `Fields!Col.Value`, `Parameters!P.Value` and `.Label`, `Globals!ExecutionTime`, `Globals!PageNumber` (page header and footer only), `User!UserID`. `&` concatenates. `IIF` is a function, so both branches are evaluated before one is chosen.',
      },
      {
        term: 'Scope',
        text: 'An aggregate without a scope uses the current one: in a detail row that is the row itself, in a group header the group. Naming a scope, as in `Sum(Fields!OnHand.Value, "WarehouseGroup")`, aggregates over an enclosing group, a data region or a dataset. A dataset scope ignores filters set on data regions.',
      },
      {
        term: 'Groups and totals',
        text: 'Row groups repeat downward, column groups repeat across (a matrix creates one column per value). A total row placed inside a group repeats once per group instance and sums that group; a total row outside all groups appears once and sums the whole region.',
      },
      {
        term: 'Caching, snapshots and subscriptions',
        text: 'A cached report or a scheduled snapshot reuses one query result for many viewers. Subscriptions deliver reports by email or file share on a schedule; data-driven subscriptions (Enterprise edition) read recipients and parameter values from a query. Both run unattended, so their data sources need stored credentials.',
      },
      {
        term: 'Role-based security',
        text: 'Item-level roles are assigned on folders and inherited by their contents: Browser views reports and manages its own subscriptions, Publisher adds content, Content Manager manages everything in the folder, Report Builder can also author reports. Assign roles to groups, at folder level.',
      },
    ],
    examples: [
      {
        title: 'Expressions for titles, shares and highlighting',
        goal: 'Show the selections in the title, each SKU’s share of its warehouse, and flag stock below the reorder level.',
        code: text(`Title text box
  ="Stock on " & Format(Parameters!AsOf.Value, "yyyy-MM-dd")
     & " for " & Join(Parameters!Warehouse.Label, ", ")

Share column (detail row, inside row group WarehouseGroup)
  =Fields!OnHand.Value / Sum(Fields!OnHand.Value, "WarehouseGroup")

OnHand text box, Color property
  =IIF(Fields!OnHand.Value < Fields!ReorderLevel.Value, "Red", "Black")

Page footer
  ="Page " & Globals!PageNumber & " of " & Globals!TotalPages`),
        steps: [
          'A multi-value parameter’s `.Value` and `.Label` are arrays; `Join` turns the labels into readable text.',
          'Without the scope, `Sum(Fields!OnHand.Value)` in a detail row sums only that row, and every share would be 100%.',
          'Any property can be an expression, which is how conditional formatting works.',
          'Page numbers are only available in the page header and footer.',
        ],
      },
      {
        title: 'A matrix with subtotals and a grand total',
        goal: 'Show warehouses and categories down the side, months across, stock in the cells, with totals.',
        code: text(`Matrix
  Row group     WarehouseGroup  = Fields!WarehouseName.Value
    Child group CategoryGroup   = Fields!Category.Value
  Column group  MonthGroup      = Fields!SnapshotMonth.Value
  Data cell     =Sum(Fields!OnHand.Value)

  Total row after CategoryGroup (inside WarehouseGroup)   -> one subtotal per warehouse
  Total row after WarehouseGroup (outside all groups)     -> one grand total
  Total column after MonthGroup                           -> total across months per row`),
        steps: [
          'New months appear as new columns automatically, because the column group creates one per value.',
          'Each cell aggregates the rows at its row and column intersection.',
          'Where a total row sits decides its scope: the same `Sum` expression gives a per-warehouse subtotal inside the outer group and a grand total outside it.',
        ],
      },
      {
        title: 'Multi-value parameters and stored procedures',
        goal: 'Call a stored procedure with the selected warehouses.',
        code: sql(`-- Dataset type: stored procedure dbo.GetStock
-- Dataset parameter @Warehouses = =Join(Parameters!Warehouse.Value, ",")
-- Dataset parameter @AsOf       = =Parameters!AsOf.Value

CREATE OR ALTER PROCEDURE dbo.GetStock
    @Warehouses NVARCHAR(MAX),
    @AsOf       DATE
AS
SELECT w.WarehouseName, s.Category, s.Sku, s.OnHand
FROM dbo.StockLevel AS s
JOIN dbo.Warehouse AS w ON w.WarehouseCode = s.WarehouseCode
WHERE s.WarehouseCode IN (SELECT value FROM STRING_SPLIT(@Warehouses, N','))
  AND s.SnapshotDate = @AsOf;`),
        steps: [
          'The automatic expansion of `IN (@Warehouse)` applies to text queries only; a procedure parameter receives a single value.',
          '`Join` sends the selections as one delimited string, and `STRING_SPLIT` turns it back into rows inside the procedure.',
          'Choose a delimiter that cannot occur in the codes.',
        ],
      },
      {
        title: 'Showing each manager only their own rows',
        goal: 'Let every warehouse manager run the same report but see only their warehouses.',
        code: sql(`-- Dataset query; query parameter @UserName is mapped directly to =User!UserID
SELECT w.WarehouseName, s.Sku, s.OnHand
FROM dbo.StockLevel AS s
JOIN dbo.Warehouse AS w ON w.WarehouseCode = s.WarehouseCode
JOIN dbo.WarehouseAccess AS a ON a.WarehouseCode = s.WarehouseCode
WHERE a.UserName = @UserName
  AND s.SnapshotDate = @AsOf;`),
        steps: [
          '`User!UserID` is the identity of the person running the report, supplied by the server.',
          'Mapping it straight into the query parameter means the user cannot change it. A report parameter, even a hidden one, can be set by the caller, for example on the URL.',
          'Hiding rows with visibility expressions or tablix filters is not security: the data was still fetched for that user.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using `=` with a multi-value parameter',
        text: '`WHERE WarehouseCode = @Warehouse` works with one selection and fails with a syntax error as soon as two are chosen, because the parameter expands to a list. Use `IN (@Warehouse)`.',
      },
      {
        title: 'Ordering a dependent parameter first',
        text: 'If Warehouse is listed above Country, publishing fails with a forward-dependency error. Parameters are resolved top to bottom; move the one that others depend on up.',
      },
      {
        title: 'Filtering millions of rows in the report',
        text: 'A tablix or dataset filter on a year still fetches every year from the database. Put the condition in the query’s `WHERE` clause, ideally as a sargable date range, and select only the columns used.',
      },
      {
        title: 'Guarding a division with `IIF` alone',
        text: '`=IIF(Fields!Units.Value = 0, 0, Fields!Revenue.Value / Fields!Units.Value)` still divides when `Units` is 0, because both branches are evaluated. Guard the denominator itself: `Fields!Revenue.Value / IIF(Fields!Units.Value = 0, 1, Fields!Units.Value)` inside the outer `IIF`, or compute the ratio in SQL.',
      },
      {
        title: 'Subscriptions on a Windows-integrated data source',
        text: 'A subscription has no interactive user to impersonate, so the server refuses it when credentials are not stored. Give the shared data source stored credentials for a least-privileged read-only account.',
      },
    ],
    api: [
      {
        name: 'Fields / Parameters',
        signature: 'Fields!Col.Value, Parameters!P.Value, Parameters!P.Label',
        summary: 'Dataset columns; parameter values and display labels.',
      },
      {
        name: 'Globals / User',
        signature: 'Globals!ExecutionTime, Globals!PageNumber, User!UserID',
        summary: 'Built-in values; the identity running the report.',
      },
      {
        name: 'Aggregate with scope',
        signature: 'Sum(expr, "GroupOrRegionOrDataset")',
        summary: 'Aggregates over the named scope instead of the current one.',
      },
      {
        name: 'IIF / Switch',
        signature: 'IIF(cond, a, b), Switch(c1, v1, c2, v2)',
        summary: 'Conditional values (all arguments are evaluated).',
      },
      {
        name: 'Join',
        signature: 'Join(Parameters!P.Value, ",")',
        summary: 'Turns a multi-value parameter array into a string.',
      },
    ],
    patterns: [
      {
        title: 'Paginated versus interactive reports',
        text: 'Paginated reports fit documents: invoices, statements, operational lists that must print every row with repeating headers and exact page layout, often delivered by subscription. Exploration with slicers and cross-filtering visuals fits Power BI reports. Many organizations use both, and Power BI also hosts paginated (RDL) reports.',
      },
      {
        title: 'Heavy reports on a schedule',
        text: 'When data changes once a night and many people open the same report in the morning, a cache refresh plan or a snapshot scheduled after the load runs the expensive query once instead of once per viewer.',
      },
    ],
    docs: [
      doc(
        'Microsoft Learn: Report parameters (Report Builder and Report Designer)',
        'https://learn.microsoft.com/en-us/sql/reporting-services/report-design/report-parameters-report-builder-and-report-designer',
      ),
      doc(
        'Microsoft Learn: Expression scope for totals, aggregates, and built-in collections',
        'https://learn.microsoft.com/en-us/sql/reporting-services/report-design/expression-scope-for-totals-aggregates-and-built-in-collections',
      ),
      doc(
        'Microsoft Learn: Data-driven subscriptions',
        'https://learn.microsoft.com/en-us/sql/reporting-services/subscriptions/data-driven-subscriptions',
      ),
      doc(
        'Microsoft Learn: Role definitions - predefined roles',
        'https://learn.microsoft.com/en-us/sql/reporting-services/security/role-definitions-predefined-roles',
      ),
    ],
  },
  ...agentJobLessons,
];
