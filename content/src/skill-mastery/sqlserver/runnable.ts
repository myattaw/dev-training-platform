import type { QuestionDifficulty, QuestionSource } from '@pracstack/content-model';
import { text } from '../helpers';
import { sqlServerShopDb } from './shop-db';

/*
 * Runnable T-SQL: the learner writes a query that runs on SQL Server against
 * the shop database (`customers`, `orders`). Every reference query is executed
 * on the sample data and both hidden datasets by
 * content/src/checks/sqlserver-questions.spec.ts, which fails on any error or
 * warning. On a server without a SQL Server engine these questions are not
 * served; the hand-reviewed questions of each skill still are.
 */

interface RunnableTask {
  readonly id: string;
  /** Set on a variant of another question: that question's id. */
  readonly family?: string;
  readonly difficulty: QuestionDifficulty;
  readonly task: string;
  readonly query: string;
  readonly ordered: boolean;
  /** The task names the result columns, so their names are graded. */
  readonly namesColumns?: boolean;
  readonly hints: readonly string[];
  readonly why: string;
}

const runnable = (t: RunnableTask): QuestionSource => ({
  version: 1,
  id: t.id,
  ...(t.family ? { family: t.family } : {}),
  difficulty: t.difficulty,
  format: 'sql-query',
  dialect: 'sqlserver',
  database: sqlServerShopDb,
  prompt: text(t.task),
  ordered: t.ordered,
  answer: {
    referenceQuery: t.query,
    ...(t.namesColumns ? { checkColumnNames: true } : {}),
  },
  hints: [...t.hints],
  explanation: text(t.why, `One answer: \`${t.query}\``),
});

// ---------------------------------------------------------------- Filtering, sorting and NULLs

export const runnableQueryingTasks: readonly QuestionSource[] = [
  runnable({
    id: 'mssql-run-shipped-by-total',
    difficulty: 1,
    task: 'Return the `order_id` and `total` of every order whose `status` is `Shipped`, largest total first.',
    query: "SELECT order_id, total FROM orders WHERE status = 'Shipped' ORDER BY total DESC;",
    ordered: true,
    hints: ['Filter with `WHERE`, then sort with `ORDER BY ... DESC`.'],
    why: 'Filtering happens before sorting; `DESC` puts the largest value first.',
  }),
  runnable({
    id: 'mssql-run-shipped-by-total-pending-recent',
    family: 'mssql-run-shipped-by-total',
    difficulty: 1,
    task: 'Return the `order_id` and `order_date` of every order whose `status` is `Pending`, most recent date first.',
    query:
      "SELECT order_id, order_date FROM orders WHERE status = 'Pending' ORDER BY order_date DESC;",
    ordered: true,
    hints: ['Keep only the pending orders in `WHERE`, then sort the dates in descending order.'],
    why: '`WHERE` removes the other statuses first; `ORDER BY order_date DESC` puts the latest date at the top.',
  }),
  runnable({
    id: 'mssql-run-top-three',
    difficulty: 2,
    task: 'Return the three most expensive orders that were not cancelled (`status` is not `Cancelled`): `order_id` and `total`, largest first.',
    query:
      "SELECT TOP (3) order_id, total FROM orders WHERE status <> 'Cancelled' ORDER BY total DESC;",
    ordered: true,
    hints: [
      '`TOP (n)` limits the rows; which rows count as the "top" ones is decided by `ORDER BY`.',
    ],
    why: '`TOP` without `ORDER BY` returns an arbitrary set of rows. With `ORDER BY total DESC`, `TOP (3)` returns the three largest totals.',
  }),
  runnable({
    id: 'mssql-run-top-three-two-smallest-shipped',
    family: 'mssql-run-top-three',
    difficulty: 2,
    task: 'Return the two cheapest `Shipped` orders: `order_id` and `total`, smallest first.',
    query: "SELECT TOP (2) order_id, total FROM orders WHERE status = 'Shipped' ORDER BY total;",
    ordered: true,
    hints: [
      '`TOP (n)` keeps the first n rows of the sorted result, so the sort direction decides which rows they are.',
    ],
    why: '`ORDER BY total` sorts ascending by default, so `TOP (2)` keeps the two smallest shipped totals. Without `ORDER BY`, `TOP` picks arbitrary rows.',
  }),
  runnable({
    id: 'mssql-run-page-two',
    difficulty: 2,
    task: 'A screen lists orders five per page, oldest `order_date` first. Return page 2: `order_id` and `order_date`.',
    query:
      'SELECT order_id, order_date FROM orders ORDER BY order_date OFFSET 5 ROWS FETCH NEXT 5 ROWS ONLY;',
    ordered: true,
    hints: [
      'Skip the first page with `OFFSET`, then take one page with `FETCH NEXT`.',
      '`OFFSET`/`FETCH` is part of the `ORDER BY` clause.',
    ],
    why: 'Page 2 skips the 5 rows of page 1 (`OFFSET 5 ROWS`) and takes the next 5 (`FETCH NEXT 5 ROWS ONLY`). A unique sort key keeps page boundaries stable.',
  }),
  runnable({
    id: 'mssql-run-page-two-third-page-by-total',
    family: 'mssql-run-page-two',
    difficulty: 2,
    task: 'A report lists orders three per page, largest `total` first. Return page 3: `order_id` and `total`.',
    query:
      'SELECT order_id, total FROM orders ORDER BY total DESC OFFSET 6 ROWS FETCH NEXT 3 ROWS ONLY;',
    ordered: true,
    hints: [
      'How many rows do pages 1 and 2 hold together? Skip that many.',
      '`OFFSET ... ROWS FETCH NEXT ... ROWS ONLY` follows the `ORDER BY`.',
    ],
    why: 'Page 3 starts after the 2 × 3 = 6 rows of the first two pages, so `OFFSET 6 ROWS`, then `FETCH NEXT 3 ROWS ONLY` takes one page.',
  }),
  runnable({
    id: 'mssql-run-missing-email',
    difficulty: 2,
    task: 'Return the `name` of every customer who has no email address (`email` is NULL).',
    query: 'SELECT name FROM customers WHERE email IS NULL;',
    ordered: false,
    hints: ['`email = NULL` is never true. Which operator tests for NULL?'],
    why: 'Comparing anything with NULL gives UNKNOWN, so `= NULL` matches no rows. `IS NULL` is the test for a missing value.',
  }),
  runnable({
    id: 'mssql-run-missing-email-no-referrer-with-email',
    family: 'mssql-run-missing-email',
    difficulty: 2,
    task: 'Return the `name` of every customer who was not referred by anyone (`referred_by` is NULL) but does have an email address.',
    query: 'SELECT name FROM customers WHERE referred_by IS NULL AND email IS NOT NULL;',
    ordered: false,
    hints: [
      'Neither `= NULL` nor `<> NULL` is ever true. Which operators test for a missing value and for a present one?',
    ],
    why: 'A comparison with NULL is UNKNOWN, so `referred_by = NULL` and `email <> NULL` match nothing. `IS NULL` and `IS NOT NULL` test for the missing and the present value.',
  }),
  runnable({
    id: 'mssql-run-charged-amount',
    difficulty: 3,
    task: 'For every order return `order_id` and the amount charged in a column named `charged`: `total` minus `discount`, where a missing discount counts as 0.',
    query: 'SELECT order_id, total - ISNULL(discount, 0) AS charged FROM orders;',
    ordered: false,
    namesColumns: true,
    hints: [
      'What is `total - NULL`?',
      '`ISNULL(value, replacement)` or `COALESCE(value, replacement)` replaces NULL.',
    ],
    why: 'Arithmetic with NULL gives NULL, so `total - discount` is NULL for orders without a discount. `ISNULL(discount, 0)` (or `COALESCE`) turns NULL into 0 first.',
  }),
  runnable({
    id: 'mssql-run-charged-amount-below-100',
    family: 'mssql-run-charged-amount',
    difficulty: 3,
    task: 'Return the `order_id` of every order whose charged amount is below 100. The charged amount is `total` minus `discount`, where a missing discount counts as 0.',
    query: 'SELECT order_id FROM orders WHERE total - ISNULL(discount, 0) < 100;',
    ordered: false,
    hints: [
      'For an order without a discount, is `total - discount < 100` true, false or unknown?',
      'Replace the missing discount before subtracting.',
    ],
    why: '`total - discount` is NULL when `discount` is NULL, and `NULL < 100` is UNKNOWN, so `WHERE` silently drops every order without a discount. `ISNULL(discount, 0)` (or `COALESCE`) keeps them.',
  }),
  runnable({
    id: 'mssql-run-size-label',
    difficulty: 3,
    task: 'Label every order by size in a column named `size`: `Large` when `total` is at least 150, `Medium` when it is at least 75, otherwise `Small`. Return `order_id` and `size`.',
    query:
      "SELECT order_id, CASE WHEN total >= 150 THEN 'Large' WHEN total >= 75 THEN 'Medium' ELSE 'Small' END AS size FROM orders;",
    ordered: false,
    namesColumns: true,
    hints: [
      'A searched `CASE` checks its `WHEN` conditions in order and stops at the first true one.',
      'Check the boundaries: is a total of exactly 150 `Large`?',
    ],
    why: '`CASE` returns the result of the first true `WHEN`, so test the largest threshold first. "At least" means `>=`, so 150 is `Large` and 75 is `Medium`.',
  }),
  runnable({
    id: 'mssql-run-size-label-under-bands',
    family: 'mssql-run-size-label',
    difficulty: 3,
    task: 'Put every order in a band, in a column named `band`: `Under 50` when `total` is below 50, `Under 100` when it is below 100, otherwise `100 or more`. Return `order_id` and `band`.',
    query:
      "SELECT order_id, CASE WHEN total < 50 THEN 'Under 50' WHEN total < 100 THEN 'Under 100' ELSE '100 or more' END AS band FROM orders;",
    ordered: false,
    namesColumns: true,
    hints: [
      'A total of 20 is below 50 and also below 100. Which `WHEN` must come first?',
      'Is a total of exactly 100 below 100?',
    ],
    why: '`CASE` stops at the first true `WHEN`, so with "below" thresholds the smallest one is tested first; otherwise every small order would land in `Under 100`. A total of exactly 100 is not below 100, so it falls to `ELSE`.',
  }),
];

// ---------------------------------------------------------------- Joins and aggregation

export const runnableJoinTasks: readonly QuestionSource[] = [
  runnable({
    id: 'mssql-run-shipped-with-customer',
    difficulty: 2,
    task: "Return the `order_id` of every `Shipped` order together with the customer's `name`.",
    query:
      "SELECT o.order_id, c.name FROM orders AS o JOIN customers AS c ON c.customer_id = o.customer_id WHERE o.status = 'Shipped';",
    ordered: false,
    hints: ['Join `orders` to `customers` on `customer_id`.'],
    why: 'An inner join pairs each order with its customer; `WHERE` then keeps the shipped orders.',
  }),
  runnable({
    id: 'mssql-run-shipped-with-customer-pending-city',
    family: 'mssql-run-shipped-with-customer',
    difficulty: 2,
    task: 'Return the `order_id` of every `Pending` order together with the `city` of the customer who placed it.',
    query:
      "SELECT o.order_id, c.city FROM orders AS o JOIN customers AS c ON c.customer_id = o.customer_id WHERE o.status = 'Pending';",
    ordered: false,
    hints: ['The city is stored on the customer, so match each order to its customer first.'],
    why: 'The inner join on `customer_id` gives every order its customer row, which carries the city; `WHERE` keeps the pending orders.',
  }),
  runnable({
    id: 'mssql-run-order-count',
    difficulty: 3,
    task: 'For every customer, including customers without orders, return `name` and their number of orders as `order_count`, ordered by `name`.',
    query:
      'SELECT c.name, COUNT(o.order_id) AS order_count FROM customers AS c LEFT JOIN orders AS o ON o.customer_id = c.customer_id GROUP BY c.customer_id, c.name ORDER BY c.name;',
    ordered: true,
    namesColumns: true,
    hints: [
      'An inner join drops customers without orders. Which join keeps them?',
      '`COUNT(*)` counts the NULL-extended row of a customer without orders; `COUNT(column)` does not.',
    ],
    why: 'The `LEFT JOIN` keeps every customer. A customer without orders gets one row with NULL order columns, so `COUNT(o.order_id)` gives 0 where `COUNT(*)` would wrongly give 1.',
  }),
  runnable({
    id: 'mssql-run-order-count-total-spent',
    family: 'mssql-run-order-count',
    difficulty: 3,
    task: 'For every customer, including customers without orders, return `name` and the sum of their order totals as `total_spent` (0 for a customer without orders), ordered by `name`.',
    query:
      'SELECT c.name, ISNULL(SUM(o.total), 0) AS total_spent FROM customers AS c LEFT JOIN orders AS o ON o.customer_id = c.customer_id GROUP BY c.customer_id, c.name ORDER BY c.name;',
    ordered: true,
    namesColumns: true,
    hints: [
      'Keep the customers without orders with an outer join.',
      'What does `SUM` return for a group whose only value is NULL?',
    ],
    why: 'The `LEFT JOIN` keeps every customer, but a customer without orders has only a NULL total, and `SUM` over nothing but NULLs is NULL. `ISNULL(SUM(o.total), 0)` (or `COALESCE`) turns that into 0.',
  }),
  runnable({
    id: 'mssql-run-busy-cities',
    difficulty: 3,
    task: 'Return each `city` whose customers placed at least 2 orders that were not cancelled, with that number of orders as `orders`.',
    query:
      "SELECT c.city, COUNT(*) AS orders FROM customers AS c JOIN orders AS o ON o.customer_id = c.customer_id WHERE o.status <> 'Cancelled' GROUP BY c.city HAVING COUNT(*) >= 2;",
    ordered: false,
    namesColumns: true,
    hints: ['`WHERE` filters rows before grouping; `HAVING` filters groups after it.'],
    why: 'Cancelled orders are removed row by row in `WHERE`; the "at least 2" condition is about each group, so it belongs in `HAVING`.',
  }),
  runnable({
    id: 'mssql-run-busy-cities-repeat-shipped',
    family: 'mssql-run-busy-cities',
    difficulty: 3,
    task: 'Return the `name` of every customer with at least 2 `Shipped` orders, with that number of shipped orders as `shipped_orders`.',
    query:
      "SELECT c.name, COUNT(*) AS shipped_orders FROM customers AS c JOIN orders AS o ON o.customer_id = c.customer_id WHERE o.status = 'Shipped' GROUP BY c.customer_id, c.name HAVING COUNT(*) >= 2;",
    ordered: false,
    namesColumns: true,
    hints: [
      'One condition is about single orders, the other about the count per customer. Which clause takes each?',
    ],
    why: 'The status test applies to each order row, so it goes in `WHERE` before grouping. "At least 2" is about each customer group, so it goes in `HAVING`, which runs after `GROUP BY`.',
  }),
  runnable({
    id: 'mssql-run-pending-per-customer',
    difficulty: 4,
    task: 'For every customer return `name` and their number of `Pending` orders as `pending_orders`; customers without pending orders show 0.',
    query:
      "SELECT c.name, COUNT(o.order_id) AS pending_orders FROM customers AS c LEFT JOIN orders AS o ON o.customer_id = c.customer_id AND o.status = 'Pending' GROUP BY c.customer_id, c.name;",
    ordered: false,
    namesColumns: true,
    hints: [
      "A `WHERE o.status = 'Pending'` after a `LEFT JOIN` removes the customers whose order columns are NULL.",
      'Put the status condition in the `ON` clause instead.',
    ],
    why: 'In the `ON` clause the status condition only decides which orders match, so every customer is kept (with NULLs when nothing matches). In `WHERE`, it would turn the outer join back into an inner join and drop customers with 0 pending orders.',
  }),
  runnable({
    id: 'mssql-run-pending-per-customer-cancelled-list',
    family: 'mssql-run-pending-per-customer',
    difficulty: 4,
    task: 'For every customer return `name` and the `order_id` of each of their `Cancelled` orders. A customer without cancelled orders appears once, with NULL as `order_id`.',
    query:
      "SELECT c.name, o.order_id FROM customers AS c LEFT JOIN orders AS o ON o.customer_id = c.customer_id AND o.status = 'Cancelled';",
    ordered: false,
    hints: [
      'Filtering the order status in `WHERE` after a `LEFT JOIN` also removes the rows whose order columns are NULL.',
      'Which clause decides only which orders match, without removing customers?',
    ],
    why: 'With the status test in the `ON` clause, only cancelled orders match, and every other customer is still kept once with NULL order columns. The same test in `WHERE` would drop those NULL rows and behave like an inner join.',
  }),
  runnable({
    id: 'mssql-run-referrer',
    difficulty: 4,
    task: 'For every customer who was referred by another customer, return the customer as `customer` and the referring customer as `referrer` (their names).',
    query:
      'SELECT c.name AS customer, r.name AS referrer FROM customers AS c JOIN customers AS r ON r.customer_id = c.referred_by;',
    ordered: false,
    namesColumns: true,
    hints: ['Join `customers` to itself, with a different alias for each role.'],
    why: 'A self join uses the same table twice: `c` is the referred customer and `r` the referrer, matched on `r.customer_id = c.referred_by`. Customers without a referrer drop out of the inner join.',
  }),
  runnable({
    id: 'mssql-run-referrer-city-or-null',
    family: 'mssql-run-referrer',
    difficulty: 4,
    task: 'For every customer return `name` and the city of the customer who referred them as `referrer_city`. Customers nobody referred show NULL.',
    query:
      'SELECT c.name, r.city AS referrer_city FROM customers AS c LEFT JOIN customers AS r ON r.customer_id = c.referred_by;',
    ordered: false,
    namesColumns: true,
    hints: [
      'Use `customers` twice, once for the customer and once for the referrer.',
      'Which join keeps customers that have no referrer?',
    ],
    why: 'A self join with two aliases gives each customer its referrer row (`r.customer_id = c.referred_by`). It must be a `LEFT JOIN`: an inner join would drop the customers whose `referred_by` is NULL.',
  }),
  runnable({
    id: 'mssql-run-city-names',
    difficulty: 4,
    task: "For every `city`, return the city and its customers' names in one text column named `customers`, alphabetical and separated by a comma and a space (for example `Ben Carter, Chen Wei`).",
    query:
      "SELECT city, STRING_AGG(name, ', ') WITHIN GROUP (ORDER BY name) AS customers FROM customers GROUP BY city;",
    ordered: false,
    namesColumns: true,
    hints: [
      '`STRING_AGG(expression, separator)` concatenates the values of a group.',
      '`WITHIN GROUP (ORDER BY ...)` sets the order inside the list.',
    ],
    why: '`STRING_AGG` joins the names of each group with the separator. Without `WITHIN GROUP (ORDER BY name)` the order inside each list is not guaranteed.',
  }),
  runnable({
    id: 'mssql-run-city-names-order-ids',
    family: 'mssql-run-city-names',
    difficulty: 4,
    task: 'For every customer with orders, return `name` and the ids of their orders in one text column named `order_ids`, from the earliest `order_date` to the latest, separated by a semicolon without spaces (for example `7;12;30`).',
    query:
      "SELECT c.name, STRING_AGG(CAST(o.order_id AS varchar(10)), ';') WITHIN GROUP (ORDER BY o.order_date) AS order_ids FROM customers AS c JOIN orders AS o ON o.customer_id = c.customer_id GROUP BY c.customer_id, c.name;",
    ordered: false,
    namesColumns: true,
    hints: [
      'An aggregate can concatenate the values of a group into one string with a separator.',
      'The order inside the list is set inside the aggregate, not by the query-level `ORDER BY`.',
    ],
    why: "`STRING_AGG(value, ';')` concatenates the order ids of each customer. `WITHIN GROUP (ORDER BY o.order_date)` fixes the order inside each list, which is otherwise not guaranteed.",
  }),
  runnable({
    id: 'mssql-run-latest-order-total',
    difficulty: 5,
    task: 'For every customer, return `name` and the `total` of their most recent order (latest `order_date`); customers without orders show NULL.',
    query:
      'SELECT c.name, o.total FROM customers AS c OUTER APPLY (SELECT TOP (1) total FROM orders WHERE orders.customer_id = c.customer_id ORDER BY order_date DESC) AS o;',
    ordered: false,
    hints: [
      '`APPLY` runs a table expression once per outer row, and it may use `TOP` and `ORDER BY`.',
      '`CROSS APPLY` drops customers for which it returns nothing; `OUTER APPLY` keeps them.',
    ],
    why: '`OUTER APPLY` runs the `TOP (1) ... ORDER BY order_date DESC` subquery for each customer and keeps customers without orders with NULL. A window function (`ROW_NUMBER`) with a `LEFT JOIN` works too.',
  }),
  runnable({
    id: 'mssql-run-latest-order-total-two-recent',
    family: 'mssql-run-latest-order-total',
    difficulty: 5,
    task: 'For every customer with orders, return `name` with the `order_id` and `total` of their two most recent orders (latest `order_date`); a customer with one order has one row. Customers without orders do not appear.',
    query:
      'SELECT c.name, o.order_id, o.total FROM customers AS c CROSS APPLY (SELECT TOP (2) order_id, total FROM orders WHERE orders.customer_id = c.customer_id ORDER BY order_date DESC) AS o;',
    ordered: false,
    hints: [
      'A table expression evaluated once per customer can use `TOP` and `ORDER BY`.',
      'Which kind of `APPLY` leaves out customers for which it returns no rows?',
    ],
    why: '`CROSS APPLY` runs the `TOP (2) ... ORDER BY order_date DESC` subquery for each customer and drops customers for which it returns nothing. `ROW_NUMBER()` partitioned by customer with `rn <= 2` works too.',
  }),
];

// ---------------------------------------------------------------- Subqueries, CTEs and window functions

export const runnableAdvancedTasks: readonly QuestionSource[] = [
  runnable({
    id: 'mssql-run-never-ordered',
    difficulty: 3,
    task: 'Return the `name` of every customer who has never placed an order.',
    query:
      'SELECT c.name FROM customers AS c WHERE NOT EXISTS (SELECT 1 FROM orders AS o WHERE o.customer_id = c.customer_id);',
    ordered: false,
    hints: ['A correlated `NOT EXISTS` checks, for each customer, that no matching order exists.'],
    why: '`NOT EXISTS` is true when the subquery finds no row for that customer. It is also safe with NULLs, unlike `NOT IN` over a column that can contain NULL.',
  }),
  runnable({
    id: 'mssql-run-never-ordered-never-referred',
    family: 'mssql-run-never-ordered',
    difficulty: 3,
    task: 'Return the `name` of every customer who has never referred another customer (no customer has their `customer_id` in `referred_by`).',
    query:
      'SELECT c.name FROM customers AS c WHERE NOT EXISTS (SELECT 1 FROM customers AS r WHERE r.referred_by = c.customer_id);',
    ordered: false,
    hints: [
      '`referred_by` contains NULLs. What does `customer_id NOT IN (SELECT referred_by FROM customers)` return then?',
      'A correlated `NOT EXISTS` on the same table, with a second alias, avoids the problem.',
    ],
    why: '`x NOT IN (list)` is never true when the list contains a NULL, so `NOT IN (SELECT referred_by ...)` returns no rows at all. `NOT EXISTS` only asks whether a referred customer exists, so NULLs do not matter.',
  }),
  runnable({
    id: 'mssql-run-biggest-order-each',
    difficulty: 4,
    task: 'For every customer with orders, return their most expensive order: `name`, `order_id` and `total`, ordered by `name`.',
    query:
      'WITH ranked AS (SELECT c.name, o.order_id, o.total, ROW_NUMBER() OVER (PARTITION BY o.customer_id ORDER BY o.total DESC) AS rn FROM orders AS o JOIN customers AS c ON c.customer_id = o.customer_id) SELECT name, order_id, total FROM ranked WHERE rn = 1 ORDER BY name;',
    ordered: true,
    hints: [
      "Number each customer's orders by total with `ROW_NUMBER() OVER (PARTITION BY ... ORDER BY ...)`.",
      'A window function cannot be used in `WHERE`; filter in an outer query or a CTE.',
    ],
    why: "`ROW_NUMBER` restarts at 1 for every customer (`PARTITION BY`), so `rn = 1` is each customer's largest order. Window functions are computed after `WHERE`, which is why the filter goes in the outer query.",
  }),
  runnable({
    id: 'mssql-run-biggest-order-each-second-largest',
    family: 'mssql-run-biggest-order-each',
    difficulty: 4,
    task: 'For every customer with at least two orders, return their second most expensive order: `name`, `order_id` and `total`, ordered by `name`.',
    query:
      'WITH ranked AS (SELECT c.name, o.order_id, o.total, ROW_NUMBER() OVER (PARTITION BY o.customer_id ORDER BY o.total DESC) AS rn FROM orders AS o JOIN customers AS c ON c.customer_id = o.customer_id) SELECT name, order_id, total FROM ranked WHERE rn = 2 ORDER BY name;',
    ordered: true,
    hints: [
      "Number each customer's orders from the largest total down, restarting for every customer.",
      'Compute the number in a CTE or derived table, then filter on it outside.',
    ],
    why: "`ROW_NUMBER() OVER (PARTITION BY o.customer_id ORDER BY o.total DESC)` gives each customer's second largest order the number 2; customers with one order have no row 2, so they drop out. The filter is in the outer query because window functions are computed after `WHERE`.",
  }),
  runnable({
    id: 'mssql-run-running-total',
    difficulty: 4,
    task: 'Return every order in `order_date` order with `order_id`, `order_date`, `total` and `running_total`: the sum of the totals of all orders up to and including this one.',
    query:
      'SELECT order_id, order_date, total, SUM(total) OVER (ORDER BY order_date ROWS UNBOUNDED PRECEDING) AS running_total FROM orders ORDER BY order_date;',
    ordered: true,
    namesColumns: true,
    hints: [
      '`SUM(...) OVER (ORDER BY ...)` turns an aggregate into a running one.',
      'Say which rows the frame covers: `ROWS UNBOUNDED PRECEDING`.',
    ],
    why: 'An ordered window sums from the first row to the current one. `ROWS UNBOUNDED PRECEDING` makes the frame explicit; the default with `ORDER BY` is `RANGE`, which adds rows with the same date together and is slower.',
  }),
  runnable({
    id: 'mssql-run-running-total-per-customer',
    family: 'mssql-run-running-total',
    difficulty: 4,
    task: "Return every order with `customer_id`, `order_id`, `total` and `customer_running_total`: the sum of that customer's order totals up to and including this order (by `order_date`). Order by `customer_id`, then `order_date`.",
    query:
      'SELECT customer_id, order_id, total, SUM(total) OVER (PARTITION BY customer_id ORDER BY order_date ROWS UNBOUNDED PRECEDING) AS customer_running_total FROM orders ORDER BY customer_id, order_date;',
    ordered: true,
    namesColumns: true,
    hints: [
      'An ordered `SUM(...) OVER (...)` gives a running total; something in the window must restart it for each customer.',
      'Add `PARTITION BY` before the `ORDER BY` of the window.',
    ],
    why: "`PARTITION BY customer_id` restarts the sum for every customer, and `ORDER BY order_date ROWS UNBOUNDED PRECEDING` adds the customer's orders from the first one to the current one.",
  }),
  runnable({
    id: 'mssql-run-change-from-previous',
    difficulty: 4,
    task: "For every order return `order_id`, `total` and `change`: the difference from the same customer's previous order (by `order_date`), or NULL for a customer's first order. Order by `order_id`.",
    query:
      'SELECT order_id, total, total - LAG(total) OVER (PARTITION BY customer_id ORDER BY order_date) AS change FROM orders ORDER BY order_id;',
    ordered: true,
    namesColumns: true,
    hints: [
      '`LAG(column)` reads a value from the previous row of the window.',
      'Partition by customer so one customer never compares with another.',
    ],
    why: "`LAG(total) OVER (PARTITION BY customer_id ORDER BY order_date)` is the customer's previous order total, NULL for their first order, so the difference is NULL there too.",
  }),
  runnable({
    id: 'mssql-run-change-from-previous-days-to-next',
    family: 'mssql-run-change-from-previous',
    difficulty: 4,
    task: "For every order return `order_id`, `order_date` and `days_to_next`: the number of days until the same customer's next order (by `order_date`), or NULL for a customer's last order. Order by `order_id`.",
    query:
      'SELECT order_id, order_date, DATEDIFF(day, order_date, LEAD(order_date) OVER (PARTITION BY customer_id ORDER BY order_date)) AS days_to_next FROM orders ORDER BY order_id;',
    ordered: true,
    namesColumns: true,
    hints: [
      '`LAG` looks at the previous row of a window. Which function looks at the next one?',
      '`DATEDIFF(day, start, end)` counts the days between two dates.',
    ],
    why: "`LEAD(order_date) OVER (PARTITION BY customer_id ORDER BY order_date)` is the date of the customer's next order, NULL for their last one, and `DATEDIFF` with a NULL date is NULL as well.",
  }),
  runnable({
    id: 'mssql-run-referral-levels',
    difficulty: 5,
    task: "Customers referred by nobody are at level 0, the customers they referred at level 1, and so on. Return every customer's `name` and `level`, ordered by `level`, then `name`.",
    query:
      'WITH chain AS (SELECT customer_id, name, 0 AS level FROM customers WHERE referred_by IS NULL UNION ALL SELECT c.customer_id, c.name, chain.level + 1 FROM customers AS c JOIN chain ON c.referred_by = chain.customer_id) SELECT name, level FROM chain ORDER BY level, name;',
    ordered: true,
    namesColumns: true,
    hints: [
      'A recursive CTE has an anchor (the starting rows) and a recursive member joined to the CTE itself, combined with `UNION ALL`.',
      'Start from `referred_by IS NULL` and add 1 to the level at each step.',
    ],
    why: 'The anchor selects the level-0 customers; each recursion finds the customers referred by the previous level. It stops when a step finds no new rows. T-SQL needs `UNION ALL` here and has no `RECURSIVE` keyword.',
  }),
  runnable({
    id: 'mssql-run-referral-levels-below-customer-1',
    family: 'mssql-run-referral-levels',
    difficulty: 5,
    task: 'Return every customer referred directly or indirectly by the customer with `customer_id` 1 (not that customer itself), with `name` and `depth`: 1 for the customers customer 1 referred, 2 for the customers those referred, and so on. Order by `depth`, then `name`.',
    query:
      'WITH chain AS (SELECT customer_id, name, 1 AS depth FROM customers WHERE referred_by = 1 UNION ALL SELECT c.customer_id, c.name, chain.depth + 1 FROM customers AS c JOIN chain ON c.referred_by = chain.customer_id) SELECT name, depth FROM chain ORDER BY depth, name;',
    ordered: true,
    namesColumns: true,
    hints: [
      'The anchor member is the starting set: here, the customers whose `referred_by` is 1.',
      'The recursive member joins `customers` to the CTE and adds 1 to the depth.',
    ],
    why: 'The anchor starts at depth 1 with the direct referrals of customer 1; each recursive step finds the customers referred by the previous step. Customer 1 is not in the result because the anchor never selects it.',
  }),
  runnable({
    id: 'mssql-run-monthly-revenue',
    difficulty: 5,
    task: "Monthly revenue: for every month with orders that were not cancelled, return the first day of the month as `month_start` (a date) and the sum of those orders' totals as `revenue`, ordered by month.",
    query:
      "SELECT DATEFROMPARTS(YEAR(order_date), MONTH(order_date), 1) AS month_start, SUM(total) AS revenue FROM orders WHERE status <> 'Cancelled' GROUP BY DATEFROMPARTS(YEAR(order_date), MONTH(order_date), 1) ORDER BY month_start;",
    ordered: true,
    namesColumns: true,
    hints: [
      'Group by the month itself, not by `MONTH(order_date)` alone: January 2025 and January 2026 are different months.',
      '`DATEFROMPARTS(year, month, 1)` or `DATETRUNC(month, order_date)` gives the first day of the month.',
    ],
    why: 'Grouping by `MONTH(order_date)` alone merges the same month of different years. `DATEFROMPARTS(YEAR(...), MONTH(...), 1)` (or `DATETRUNC(month, ...)` on SQL Server 2022) keeps the year and is a real date that sorts correctly.',
  }),
  runnable({
    id: 'mssql-run-monthly-revenue-quarterly-count',
    family: 'mssql-run-monthly-revenue',
    difficulty: 5,
    task: 'Orders per quarter: for every calendar quarter with orders (any status), return the first day of the quarter as `quarter_start` (a date) and the number of orders as `orders`, ordered by quarter.',
    query:
      'SELECT DATEFROMPARTS(YEAR(order_date), (DATEPART(quarter, order_date) - 1) * 3 + 1, 1) AS quarter_start, COUNT(*) AS orders FROM orders GROUP BY DATEFROMPARTS(YEAR(order_date), (DATEPART(quarter, order_date) - 1) * 3 + 1, 1) ORDER BY quarter_start;',
    ordered: true,
    namesColumns: true,
    hints: [
      '`DATEPART(quarter, ...)` alone cannot tell the first quarter of 2025 from the first quarter of 2026.',
      'Quarter q starts in month (q - 1) * 3 + 1; `DATETRUNC(quarter, order_date)` gives that date directly on SQL Server 2022.',
    ],
    why: 'Grouping by the quarter number alone merges the same quarter of different years. Building the quarter start with `DATEFROMPARTS` (or `DATETRUNC(quarter, ...)`) keeps the year and gives a real date that sorts correctly.',
  }),
  runnable({
    id: 'mssql-run-city-rank',
    difficulty: 5,
    task: "Rank cities by the total of their customers' `Shipped` orders: return `city`, `shipped_total` and `city_rank` (1 for the highest total), ordered by `city_rank`.",
    query:
      "SELECT c.city, SUM(o.total) AS shipped_total, RANK() OVER (ORDER BY SUM(o.total) DESC) AS city_rank FROM customers AS c JOIN orders AS o ON o.customer_id = c.customer_id WHERE o.status = 'Shipped' GROUP BY c.city ORDER BY city_rank;",
    ordered: true,
    namesColumns: true,
    hints: [
      'Window functions run after `GROUP BY`, so they can rank an aggregate.',
      '`RANK() OVER (ORDER BY SUM(o.total) DESC)`',
    ],
    why: 'Grouping gives one row per city with `SUM(o.total)`; the window function then ranks those grouped rows. This is why `RANK() OVER (ORDER BY SUM(...))` is allowed in the same `SELECT`.',
  }),
  runnable({
    id: 'mssql-run-city-rank-dense-order-count',
    family: 'mssql-run-city-rank',
    difficulty: 5,
    task: 'Rank the customers who have orders by their number of orders (any status): return `name`, `order_count` and `order_rank`, where 1 is the highest count, customers with the same count share a rank and the next count gets the next number without gaps. Order by `order_rank`, then `name`.',
    query:
      'SELECT c.name, COUNT(*) AS order_count, DENSE_RANK() OVER (ORDER BY COUNT(*) DESC) AS order_rank FROM customers AS c JOIN orders AS o ON o.customer_id = c.customer_id GROUP BY c.customer_id, c.name ORDER BY order_rank, c.name;',
    ordered: true,
    namesColumns: true,
    hints: [
      'A ranking window function can order by an aggregate, because it runs after `GROUP BY`.',
      '`RANK` leaves gaps after ties (1, 1, 3); which function does not?',
    ],
    why: '`GROUP BY` gives one row per customer with `COUNT(*)`, and `DENSE_RANK() OVER (ORDER BY COUNT(*) DESC)` ranks those rows. Tied counts share a rank and, unlike `RANK`, the next count gets the next number.',
  }),
];
