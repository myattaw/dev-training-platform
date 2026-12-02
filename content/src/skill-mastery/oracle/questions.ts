import type { QuestionSource, SqlQuestionSource } from '@pracstack/content-model';
import { sql as sqlCode, text } from '../helpers';
import { oracleCompanyDb } from './company-db';

type SqlQuestion = Omit<SqlQuestionSource, 'format' | 'dialect' | 'database' | 'version'>;

/** A SQL-writing question against the Oracle company database. */
const sql = (q: SqlQuestion): QuestionSource => ({
  version: 1,
  format: 'sql-query',
  dialect: 'oracle',
  database: oracleCompanyDb,
  ...q,
});

/* ---------------------------------------------------------------- row limiting */

export const rowLimitingQuestions: readonly QuestionSource[] = [
  {
    id: 'ora-dual-count',
    version: 1,
    difficulty: 1,
    format: 'predict-output',
    prompt: text('`DUAL` is a built-in Oracle table. What does this query return?'),
    code: sqlCode('SELECT COUNT(*) FROM dual;'),
    answer: { output: '1' },
    hints: [
      '`DUAL` exists so you can select expressions from a table. How many rows does it have?',
    ],
    explanation: text(
      '`DUAL` has exactly one row and one column. Selecting from it evaluates an expression once, e.g. `SELECT SYSDATE FROM dual`.',
    ),
  },
  {
    id: 'ora-dual-count-v2',
    family: 'ora-dual-count',
    version: 1,
    difficulty: 1,
    format: 'predict-output',
    prompt: text('What does this query return?'),
    code: sqlCode('SELECT COUNT(*) FROM dual WHERE 1 = 0;'),
    answer: { output: '0' },
    hints: ['`DUAL` has one row. Does it pass the `WHERE` condition?'],
    explanation: text(
      '`1 = 0` is false for the single row of `DUAL`, so no row is counted. `COUNT(*)` still returns one row, with the value 0.',
    ),
  },
  sql({
    id: 'ora-fetch-first-top3',
    difficulty: 2,
    prompt: text(
      'List the `name` and `salary` of the three highest-paid employees, highest salary first.',
    ),
    ordered: true,
    answer: {
      referenceQuery:
        'SELECT name, salary FROM employees ORDER BY salary DESC FETCH FIRST 3 ROWS ONLY',
    },
    hints: [
      'Sort with `ORDER BY salary DESC`.',
      'Oracle limits rows with `FETCH FIRST n ROWS ONLY` after `ORDER BY`.',
    ],
    explanation: text(
      '`ORDER BY salary DESC FETCH FIRST 3 ROWS ONLY` sorts first and then keeps three rows. The row-limiting clause always applies after `ORDER BY`.',
    ),
  }),
  sql({
    id: 'ora-fetch-first-top3-v2',
    family: 'ora-fetch-first-top3',
    difficulty: 2,
    prompt: text(
      'List the `name` and `salary` of the three highest-paid employees who have no commission (commission is NULL), highest salary first.',
    ),
    ordered: true,
    answer: {
      referenceQuery:
        'SELECT name, salary FROM employees WHERE commission IS NULL ORDER BY salary DESC FETCH FIRST 3 ROWS ONLY',
    },
    hints: [
      'Filter with `WHERE` first, then sort with `ORDER BY salary DESC`.',
      'Keep three rows with `FETCH FIRST 3 ROWS ONLY` after `ORDER BY`.',
    ],
    explanation: text(
      '`WHERE` removes the employees with a commission, `ORDER BY salary DESC` sorts the rest, and `FETCH FIRST 3 ROWS ONLY` keeps the top three of that sorted result.',
    ),
  }),
  {
    id: 'ora-rownum-order-pitfall',
    version: 1,
    difficulty: 3,
    format: 'multiple-choice',
    prompt: text(
      'What does `SELECT name FROM employees WHERE ROWNUM <= 3 ORDER BY salary DESC` return?',
    ),
    options: [
      { id: 'a', text: 'The three highest-paid employees, highest first' },
      { id: 'b', text: 'Some three employees (whichever came first), then sorted by salary' },
      { id: 'c', text: 'An error: ROWNUM cannot be combined with ORDER BY' },
      { id: 'd', text: 'Every employee, sorted by salary' },
    ],
    selection: 'single',
    answer: { correct: ['b'] },
    hints: ['`ROWNUM` is assigned while rows are fetched. When does sorting happen?'],
    explanation: text(
      '`ROWNUM` is numbered before `ORDER BY` runs, so the query picks any three rows and only then sorts them. To get the top three, sort in a subquery first, or use `FETCH FIRST 3 ROWS ONLY`.',
    ),
  },
  {
    id: 'ora-rownum-order-pitfall-v2',
    family: 'ora-rownum-order-pitfall',
    version: 1,
    difficulty: 3,
    format: 'multiple-choice',
    prompt: text(
      'Which query returns the three highest-paid employees, using `ROWNUM` instead of `FETCH FIRST`?',
    ),
    options: [
      {
        id: 'a',
        text: '`SELECT name FROM (SELECT name, salary FROM employees WHERE ROWNUM <= 3) ORDER BY salary DESC`',
      },
      {
        id: 'b',
        text: '`SELECT name FROM employees WHERE ROWNUM <= 3 ORDER BY salary DESC`',
      },
      {
        id: 'c',
        text: '`SELECT name FROM (SELECT name FROM employees ORDER BY salary DESC) WHERE ROWNUM <= 3`',
      },
      {
        id: 'd',
        text: '`SELECT name FROM employees ORDER BY salary DESC WHERE ROWNUM <= 3`',
      },
    ],
    selection: 'single',
    answer: { correct: ['c'] },
    hints: ['The rows must already be sorted when `ROWNUM` numbers them.'],
    explanation: text(
      'Only the inline view sorts before `ROWNUM` is assigned, so the outer query numbers the rows in salary order and keeps the first three. Filtering on `ROWNUM` before sorting picks arbitrary rows, and `WHERE` cannot follow `ORDER BY`.',
    ),
  },
  {
    id: 'ora-fetch-keyword',
    version: 1,
    difficulty: 3,
    format: 'fill-in-blank',
    prompt: text('Complete the query so it returns the five most recently hired employees.'),
    template: sqlCode(
      'SELECT name, hired_on\nFROM employees\nORDER BY hired_on DESC\nFETCH {{blank:kw}} 5 ROWS ONLY;',
    ),
    answer: { blanks: { kw: { accepted: ['FIRST', 'NEXT'] } } },
    hints: ['The row-limiting clause reads like English: fetch the … five rows only.'],
    explanation: text(
      '`FETCH FIRST 5 ROWS ONLY` (or the equivalent `FETCH NEXT 5 ROWS ONLY`) keeps the first five rows of the sorted result.',
    ),
  },
  {
    id: 'ora-fetch-keyword-v2',
    family: 'ora-fetch-keyword',
    version: 1,
    difficulty: 3,
    format: 'fill-in-blank',
    prompt: text('Complete the query so it returns the best-paid 10 percent of employees.'),
    template: sqlCode(
      'SELECT name, salary\nFROM employees\nORDER BY salary DESC\nFETCH FIRST 10 {{blank:kw}} ROWS ONLY;',
    ),
    answer: { blanks: { kw: { accepted: ['PERCENT'], caseSensitive: false } } },
    hints: ['Without the missing word, 10 would be a number of rows.'],
    explanation: text(
      '`FETCH FIRST 10 PERCENT ROWS ONLY` keeps a share of the sorted rows instead of a fixed count; Oracle rounds the number of rows up.',
    ),
  },
  sql({
    id: 'ora-offset-page',
    difficulty: 4,
    prompt: text(
      'Show the second "page" of employees by hire date: the `name` and `hired_on` of the 4th, 5th and 6th earliest-hired employees, earliest first.',
    ),
    ordered: true,
    answer: {
      referenceQuery:
        'SELECT name, hired_on FROM employees ORDER BY hired_on OFFSET 3 ROWS FETCH NEXT 3 ROWS ONLY',
    },
    hints: [
      'Skip rows with `OFFSET n ROWS` before the `FETCH` clause.',
      'Page 2 of size 3 skips the first 3 rows.',
    ],
    explanation: text(
      '`OFFSET 3 ROWS FETCH NEXT 3 ROWS ONLY` skips the first page and keeps the next three rows, in `ORDER BY` order.',
    ),
  }),
  sql({
    id: 'ora-offset-page-v2',
    family: 'ora-offset-page',
    difficulty: 4,
    prompt: text(
      'Employees are listed by salary, highest first, two per page. Show page 3: the `name` and `salary` of the 5th and 6th highest-paid employees, highest first.',
    ),
    ordered: true,
    answer: {
      referenceQuery:
        'SELECT name, salary FROM employees ORDER BY salary DESC OFFSET 4 ROWS FETCH NEXT 2 ROWS ONLY',
    },
    hints: [
      'Pages 1 and 2 hold four rows together. How many rows do you skip?',
      'Skip with `OFFSET n ROWS`, then keep the page with `FETCH NEXT 2 ROWS ONLY`.',
    ],
    explanation: text(
      'Page 3 of size 2 starts after 2 × 2 = 4 rows, so `OFFSET 4 ROWS FETCH NEXT 2 ROWS ONLY` returns it, in `ORDER BY` order.',
    ),
  }),
  sql({
    id: 'ora-top-per-department',
    difficulty: 5,
    prompt: text(
      'For every department that has employees, show the best-paid employee: `department_id`, `name` and `salary`. Order by `department_id`. Leave out employees without a department.',
    ),
    ordered: true,
    answer: {
      referenceQuery: `SELECT department_id, name, salary
FROM (
  SELECT department_id, name, salary,
         ROW_NUMBER() OVER (PARTITION BY department_id ORDER BY salary DESC) AS rn
  FROM employees
  WHERE department_id IS NOT NULL
)
WHERE rn = 1
ORDER BY department_id`,
    },
    hints: [
      '`FETCH FIRST` limits the whole result, not each group.',
      'Number the rows within each department with `ROW_NUMBER() OVER (PARTITION BY … ORDER BY …)`, then keep number 1.',
    ],
    explanation: text(
      'A window function numbers rows per department, highest salary first. Filtering on that number must happen in an outer query, because window functions cannot appear in `WHERE`.',
    ),
  }),
  sql({
    id: 'ora-top-per-department-v2',
    family: 'ora-top-per-department',
    difficulty: 5,
    prompt: text(
      "For every department that has employees, show the department's name as `department` and the `employee` name and `salary` of its lowest-paid employee. Order by `department`.",
    ),
    ordered: true,
    answer: {
      referenceQuery: `SELECT department, employee, salary
FROM (
  SELECT d.name AS department, e.name AS employee, e.salary,
         ROW_NUMBER() OVER (PARTITION BY e.department_id ORDER BY e.salary) AS rn
  FROM employees e
  JOIN departments d ON d.id = e.department_id
)
WHERE rn = 1
ORDER BY department`,
      checkColumnNames: true,
    },
    hints: [
      'Join `departments` for the name; an inner join also drops employees without a department.',
      'Number the rows per department with `ROW_NUMBER() OVER (PARTITION BY … ORDER BY salary)` and keep number 1 in an outer query.',
    ],
    explanation: text(
      'Ascending salary order inside each partition puts the lowest-paid employee first. The outer query keeps row number 1 per department, because a window function cannot be filtered in the same `WHERE`.',
    ),
  }),
];

/* ---------------------------------------------------------------- NULLs */

export const nullQuestions: readonly QuestionSource[] = [
  {
    id: 'ora-empty-string-null',
    version: 1,
    difficulty: 1,
    format: 'multiple-choice',
    prompt: text(
      "In Oracle, what is stored when you insert `''` (an empty string) into a VARCHAR2 column?",
    ),
    options: [
      { id: 'a', text: 'An empty string' },
      { id: 'b', text: 'NULL' },
      { id: 'c', text: 'A single space' },
      { id: 'd', text: 'Nothing: the insert fails' },
    ],
    selection: 'single',
    answer: { correct: ['b'] },
    hints: ['Oracle differs from most databases here.'],
    explanation: text(
      "Oracle treats `''` as NULL. So `WHERE code = ''` never matches anything; use `WHERE code IS NULL` instead.",
    ),
  },
  {
    id: 'ora-empty-string-null-v2',
    family: 'ora-empty-string-null',
    version: 1,
    difficulty: 1,
    format: 'multiple-choice',
    prompt: text(
      "Some rows had their VARCHAR2 column `nickname` set to `''`. In Oracle, which condition finds those rows?",
    ),
    options: [
      { id: 'a', text: "`WHERE nickname = ''`" },
      { id: 'b', text: '`WHERE LENGTH(nickname) = 0`' },
      { id: 'c', text: "`WHERE nickname = ' '`" },
      { id: 'd', text: '`WHERE nickname IS NULL`' },
    ],
    selection: 'single',
    answer: { correct: ['d'] },
    hints: ["What does Oracle actually store for `''`?"],
    explanation: text(
      "Oracle stores `''` as NULL, so only `IS NULL` finds those rows. `nickname = ''` compares with NULL and is never true, and `LENGTH` of NULL is NULL, not 0.",
    ),
  },
  {
    id: 'ora-nvl2-output',
    version: 1,
    difficulty: 2,
    format: 'predict-output',
    prompt: text('What does this query return?'),
    code: sqlCode("SELECT NVL2(NULL, 'yes', 'no') FROM dual;"),
    answer: { output: 'no' },
    hints: ['`NVL2(x, a, b)` returns `a` when `x` is not NULL, otherwise `b`.'],
    explanation: text(
      '`NVL2` picks its second argument for non-NULL values and its third for NULL. The first argument is NULL, so the result is `no`.',
    ),
  },
  {
    id: 'ora-nvl2-output-v2',
    family: 'ora-nvl2-output',
    version: 1,
    difficulty: 2,
    format: 'predict-output',
    prompt: text('What does this query return?'),
    code: sqlCode("SELECT NVL2(0, 'yes', 'no') FROM dual;"),
    answer: { output: 'yes' },
    hints: ['`NVL2` only asks whether its first argument is NULL. Is 0 NULL?'],
    explanation: text(
      '0 is a value, not NULL, so `NVL2` returns its second argument: `yes`. `NVL2` never looks at whether the value is zero or empty.',
    ),
  },
  sql({
    id: 'ora-nvl-total-pay',
    difficulty: 2,
    prompt: text(
      "List every employee's `name` and total pay in a column named `total_pay`: salary plus commission, where a missing commission counts as 0.",
    ),
    ordered: false,
    answer: {
      referenceQuery: 'SELECT name, salary + NVL(commission, 0) AS total_pay FROM employees',
      checkColumnNames: true,
    },
    hints: [
      'What is `salary + NULL`?',
      '`NVL(value, replacement)` returns the replacement when the value is NULL.',
    ],
    explanation: text(
      'Arithmetic with NULL gives NULL, so `salary + commission` is NULL for employees without a commission. `NVL(commission, 0)` turns NULL into 0 first.',
    ),
  }),
  sql({
    id: 'ora-nvl-total-pay-v2',
    family: 'ora-nvl-total-pay',
    difficulty: 2,
    prompt: text(
      "Commission is paid twice a year. List every employee's `name` and their `yearly_pay`: salary plus two commission payments, where a missing commission counts as 0.",
    ),
    ordered: false,
    answer: {
      referenceQuery: 'SELECT name, salary + 2 * NVL(commission, 0) AS yearly_pay FROM employees',
      checkColumnNames: true,
    },
    hints: [
      'What is `2 * NULL`, and what happens when you add it to the salary?',
      'Replace the missing commission before doing arithmetic with it.',
    ],
    explanation: text(
      'Without `NVL`, `2 * commission` is NULL for employees without a commission, and so is the whole sum. `NVL(commission, 0)` turns the missing value into 0 before the multiplication.',
    ),
  }),
  sql({
    id: 'ora-no-commission',
    difficulty: 3,
    prompt: text(
      'List the `name` of every employee who has no commission at all (commission is NULL). An employee with a commission of 0 does have one.',
    ),
    ordered: false,
    answer: { referenceQuery: 'SELECT name FROM employees WHERE commission IS NULL' },
    hints: [
      'NULL is not equal to anything, not even NULL.',
      'Is `NVL(commission, 0) = 0` the same test?',
    ],
    explanation: text(
      '`commission IS NULL` matches exactly the missing values. `NVL(commission, 0) = 0` would also match a real commission of 0, which the task excludes.',
    ),
  }),
  sql({
    id: 'ora-no-commission-v2',
    family: 'ora-no-commission',
    difficulty: 3,
    prompt: text(
      'List the `name` of every employee whose commission is not 15000. Employees without a commission count too.',
    ),
    ordered: false,
    answer: {
      referenceQuery: 'SELECT name FROM employees WHERE commission <> 15000 OR commission IS NULL',
    },
    hints: [
      'What does `commission <> 15000` evaluate to when commission is NULL?',
      'Add the missing values explicitly with `IS NULL`.',
    ],
    explanation: text(
      '`commission <> 15000` is NULL, not true, for a missing commission, so those employees would disappear. `OR commission IS NULL` brings them back.',
    ),
  }),
  {
    id: 'ora-coalesce-args',
    version: 1,
    difficulty: 4,
    format: 'multiple-choice',
    prompt: text(
      'Which expression returns `commission` if it is not NULL, otherwise `bonus` if that is not NULL, otherwise 0?',
    ),
    options: [
      { id: 'a', text: '`COALESCE(commission, bonus, 0)`' },
      { id: 'b', text: '`NVL(commission, bonus, 0)`' },
      { id: 'c', text: '`NULLIF(commission, bonus)`' },
      { id: 'd', text: '`NVL2(commission, bonus, 0)`' },
    ],
    selection: 'single',
    answer: { correct: ['a'] },
    hints: ['One of these functions takes exactly two arguments; another takes any number.'],
    explanation: text(
      '`COALESCE` returns its first non-NULL argument and accepts any number of them. `NVL` takes exactly two, `NULLIF` returns NULL when its arguments are equal, and `NVL2` would return `bonus` when commission is NOT NULL.',
    ),
  },
  {
    id: 'ora-coalesce-args-v2',
    family: 'ora-coalesce-args',
    version: 1,
    difficulty: 4,
    format: 'multiple-choice',
    prompt: text('Which expression always returns the same value as `NVL(commission, 0)`?'),
    options: [
      { id: 'a', text: '`NULLIF(commission, 0)`' },
      { id: 'b', text: '`COALESCE(commission, 0)`' },
      { id: 'c', text: '`NVL2(commission, 0, commission)`' },
      { id: 'd', text: '`DECODE(commission, 0, NULL, commission)`' },
    ],
    selection: 'single',
    answer: { correct: ['b'] },
    hints: ['Which function returns its first non-NULL argument?'],
    explanation: text(
      '`COALESCE(commission, 0)` returns the commission unless it is NULL, then 0: exactly what `NVL` does with two arguments. `NULLIF` turns 0 into NULL, `NVL2` here returns 0 for every real commission and NULL otherwise, and the `DECODE` also turns 0 into NULL.',
    ),
  },
  sql({
    id: 'ora-unassigned-department',
    difficulty: 5,
    prompt: text(
      "List every employee's `name` and their department's name in a column named `department`. For employees without a department, show `Unassigned`.",
    ),
    ordered: false,
    answer: {
      referenceQuery: `SELECT e.name, NVL(d.name, 'Unassigned') AS department
FROM employees e
LEFT JOIN departments d ON d.id = e.department_id`,
      checkColumnNames: true,
    },
    hints: [
      'An inner join drops employees without a department. Which join keeps them?',
      'Replace the missing department name with `NVL`.',
    ],
    explanation: text(
      "`LEFT JOIN` keeps every employee; the department columns are NULL when there is no match, and `NVL(d.name, 'Unassigned')` fills them in.",
    ),
  }),
  sql({
    id: 'ora-unassigned-department-v2',
    family: 'ora-unassigned-department',
    difficulty: 5,
    prompt: text(
      "List every employee's `name` and their manager's name in a column named `manager`. For the employee without a manager, show `None`.",
    ),
    ordered: false,
    answer: {
      referenceQuery: `SELECT e.name, NVL(m.name, 'None') AS manager
FROM employees e
LEFT JOIN employees m ON m.id = e.manager_id`,
      checkColumnNames: true,
    },
    hints: [
      'Join `employees` to itself: one copy for the employee, one for the manager.',
      'An inner join drops the top manager. Which join keeps them, and how do you replace the NULL name?',
    ],
    explanation: text(
      "A `LEFT JOIN` of `employees` to itself keeps every employee; the manager columns are NULL for the top manager, and `NVL(m.name, 'None')` fills them in.",
    ),
  }),
];

/* ---------------------------------------------------------------- dates */

export const dateQuestions: readonly QuestionSource[] = [
  {
    id: 'ora-to-char-year',
    version: 1,
    difficulty: 1,
    format: 'predict-output',
    prompt: text('What does this query return?'),
    code: sqlCode("SELECT TO_CHAR(DATE '2024-03-05', 'YYYY') FROM dual;"),
    answer: { output: '2024' },
    hints: ["`TO_CHAR` formats a date using a format model; `'YYYY'` is the four-digit year."],
    explanation: text(
      "`DATE '2024-03-05'` is a date literal, and `TO_CHAR(…, 'YYYY')` turns it into the text `2024`.",
    ),
  },
  {
    id: 'ora-to-char-year-v2',
    family: 'ora-to-char-year',
    version: 1,
    difficulty: 1,
    format: 'predict-output',
    prompt: text('What does this query return?'),
    code: sqlCode("SELECT TO_CHAR(DATE '2024-03-05', 'MM') FROM dual;"),
    answer: { output: '03' },
    hints: ["`'MM'` is the month number, and `TO_CHAR` returns text."],
    explanation: text(
      "`TO_CHAR(…, 'MM')` formats the month as two digits, so March becomes the text `03`, with a leading zero.",
    ),
  },
  sql({
    id: 'ora-hire-year',
    difficulty: 2,
    prompt: text(
      "List every employee's `name` and the year they were hired, in a column named `hire_year`.",
    ),
    ordered: false,
    answer: {
      referenceQuery: 'SELECT name, EXTRACT(YEAR FROM hired_on) AS hire_year FROM employees',
      checkColumnNames: true,
    },
    hints: ['`EXTRACT(YEAR FROM some_date)` returns the year as a number.'],
    explanation: text(
      "`EXTRACT(YEAR FROM hired_on)` gives the year; `TO_CHAR(hired_on, 'YYYY')` works too (as text).",
    ),
  }),
  sql({
    id: 'ora-hire-year-v2',
    family: 'ora-hire-year',
    difficulty: 2,
    prompt: text(
      "List every employee's `name` and the day of the month they were hired on, in a column named `hire_day`.",
    ),
    ordered: false,
    answer: {
      referenceQuery: 'SELECT name, EXTRACT(DAY FROM hired_on) AS hire_day FROM employees',
      checkColumnNames: true,
    },
    hints: ['`EXTRACT` can return other parts of a date than the year.'],
    explanation: text(
      "`EXTRACT(DAY FROM hired_on)` returns the day of the month as a number; `TO_CHAR(hired_on, 'DD')` gives it as text.",
    ),
  }),
  {
    id: 'ora-add-months-end',
    version: 1,
    difficulty: 3,
    format: 'multiple-choice',
    prompt: text("What does `ADD_MONTHS(DATE '2024-01-31', 1)` return?"),
    options: [
      { id: 'a', text: '29 February 2024' },
      { id: 'b', text: '2 March 2024' },
      { id: 'c', text: '28 February 2024' },
      { id: 'd', text: 'An error, because 31 February does not exist' },
    ],
    selection: 'single',
    answer: { correct: ['a'] },
    hints: ['ADD_MONTHS treats the last day of a month specially. Is 2024 a leap year?'],
    explanation: text(
      'When the input is the last day of its month, `ADD_MONTHS` returns the last day of the target month: 29 February in the leap year 2024.',
    ),
  },
  {
    id: 'ora-add-months-end-v2',
    family: 'ora-add-months-end',
    version: 1,
    difficulty: 3,
    format: 'multiple-choice',
    prompt: text("What does `ADD_MONTHS(DATE '2023-02-28', 1)` return?"),
    options: [
      { id: 'a', text: '28 March 2023' },
      { id: 'b', text: '31 March 2023' },
      { id: 'c', text: '30 March 2023' },
      { id: 'd', text: '1 March 2023' },
    ],
    selection: 'single',
    answer: { correct: ['b'] },
    hints: ['Is 28 February 2023 the last day of its month?'],
    explanation: text(
      '2023 is not a leap year, so 28 February is the last day of the month. For a month-end input, `ADD_MONTHS` returns the last day of the target month: 31 March 2023.',
    ),
  },
  sql({
    id: 'ora-first-quarter-hires',
    difficulty: 3,
    prompt: text(
      'List the `name` of every employee hired in the first quarter (January to March) of any year.',
    ),
    ordered: false,
    answer: {
      referenceQuery: 'SELECT name FROM employees WHERE EXTRACT(MONTH FROM hired_on) <= 3',
    },
    hints: [
      'Extract the month from the hire date and compare it.',
      "`TO_CHAR(hired_on, 'Q')` gives the quarter.",
    ],
    explanation: text(
      "`EXTRACT(MONTH FROM hired_on) <= 3` keeps January to March of every year; `TO_CHAR(hired_on, 'Q') = '1'` is equivalent.",
    ),
  }),
  sql({
    id: 'ora-first-quarter-hires-v2',
    family: 'ora-first-quarter-hires',
    difficulty: 3,
    prompt: text(
      'List the `name` of every employee hired in the second half (July to December) of any year.',
    ),
    ordered: false,
    answer: {
      referenceQuery: 'SELECT name FROM employees WHERE EXTRACT(MONTH FROM hired_on) >= 7',
    },
    hints: ['The year does not matter, only the month.', 'July is month 7.'],
    explanation: text(
      "`EXTRACT(MONTH FROM hired_on) >= 7` keeps July to December of every year; `TO_CHAR(hired_on, 'Q') IN ('3', '4')` is equivalent.",
    ),
  }),
  {
    id: 'ora-date-format-model',
    version: 1,
    difficulty: 4,
    format: 'fill-in-blank',
    prompt: text(
      'Complete the format model so hire dates are shown as day/month/year, like `05/03/2024`.',
    ),
    template: sqlCode("SELECT name, TO_CHAR(hired_on, '{{blank:fmt}}') AS hired\nFROM employees;"),
    answer: { blanks: { fmt: { accepted: ['DD/MM/YYYY'], caseSensitive: false } } },
    hints: ['Day of month is `DD`, month number is `MM`, four-digit year is `YYYY`.'],
    explanation: text(
      "`'DD/MM/YYYY'` prints the two-digit day, the two-digit month and the year, separated by slashes. Note `MM` is the month; `MI` would be minutes.",
    ),
  },
  {
    id: 'ora-date-format-model-v2',
    family: 'ora-date-format-model',
    version: 1,
    difficulty: 4,
    format: 'fill-in-blank',
    prompt: text(
      'Complete the format model so the current time is shown as hours and minutes on a 24-hour clock, like `14:05`.',
    ),
    template: sqlCode("SELECT TO_CHAR(SYSDATE, '{{blank:fmt}}') AS now_time\nFROM dual;"),
    answer: { blanks: { fmt: { accepted: ['HH24:MI'], caseSensitive: false } } },
    hints: ['Plain `HH` is a 12-hour clock, and minutes are not `MM`.'],
    explanation: text(
      "`'HH24:MI'` prints the hour from 00 to 23 and the minutes. `HH` alone is the 12-hour clock, and `MM` would be the month.",
    ),
  },
  sql({
    id: 'ora-years-of-service',
    difficulty: 5,
    prompt: text(
      "List every employee's `name` and how many complete years they had worked on 1 January 2025, in a column named `years`.",
    ),
    ordered: false,
    answer: {
      referenceQuery:
        "SELECT name, TRUNC(MONTHS_BETWEEN(DATE '2025-01-01', hired_on) / 12) AS years FROM employees",
      checkColumnNames: true,
    },
    hints: [
      '`MONTHS_BETWEEN(later, earlier)` returns the number of months, possibly with a fraction.',
      'Complete years means rounding down: `TRUNC`.',
    ],
    explanation: text(
      '`MONTHS_BETWEEN` divided by 12 gives years with a fraction; `TRUNC` keeps only the complete years. Subtracting the years alone would count partial years as full ones.',
    ),
  }),
  sql({
    id: 'ora-years-of-service-v2',
    family: 'ora-years-of-service',
    difficulty: 5,
    prompt: text(
      'List the `name` of every employee who had worked at least five complete years on 1 January 2025.',
    ),
    ordered: false,
    answer: {
      referenceQuery:
        "SELECT name FROM employees WHERE MONTHS_BETWEEN(DATE '2025-01-01', hired_on) >= 60",
    },
    hints: [
      'Five complete years are 60 months.',
      'Comparing only the years would count someone hired in mid-2020 as five years in.',
    ],
    explanation: text(
      "`MONTHS_BETWEEN(DATE '2025-01-01', hired_on) >= 60` checks complete months, so a hire in June 2020 (about 4.6 years) is left out. `2025 - EXTRACT(YEAR FROM hired_on) >= 5` would wrongly include it.",
    ),
  }),
];

/* ---------------------------------------------------------------- DECODE and CASE */

export const conditionalQuestions: readonly QuestionSource[] = [
  {
    id: 'ora-decode-output',
    version: 1,
    difficulty: 1,
    format: 'predict-output',
    prompt: text('What does this query return?'),
    code: sqlCode("SELECT DECODE(2, 1, 'one', 2, 'two', 'many') FROM dual;"),
    answer: { output: 'two' },
    hints: [
      '`DECODE(value, search1, result1, search2, result2, default)` compares the value with each search in turn.',
    ],
    explanation: text('The value 2 matches the second search, so the result is `two`.'),
  },
  {
    id: 'ora-decode-output-v2',
    family: 'ora-decode-output',
    version: 1,
    difficulty: 1,
    format: 'predict-output',
    prompt: text('What does this query return?'),
    code: sqlCode("SELECT DECODE(3, 1, 'one', 2, 'two', 'many') FROM dual;"),
    answer: { output: 'many' },
    hints: ['If no search value matches, DECODE returns its last argument, the default.'],
    explanation: text(
      'The value 3 matches neither 1 nor 2, so DECODE falls back to the default, `many`.',
    ),
  },
  sql({
    id: 'ora-case-band',
    difficulty: 2,
    prompt: text(
      "List every employee's `name` and a column named `band` that says `high` when the salary is at least 100000 and `standard` otherwise.",
    ),
    ordered: false,
    answer: {
      referenceQuery:
        "SELECT name, CASE WHEN salary >= 100000 THEN 'high' ELSE 'standard' END AS band FROM employees",
      checkColumnNames: true,
    },
    hints: ['A searched `CASE WHEN condition THEN … ELSE … END` handles ranges.'],
    explanation: text(
      '`CASE WHEN salary >= 100000 THEN … ELSE … END` checks a condition; `DECODE` only compares for equality, so it does not fit ranges.',
    ),
  }),
  sql({
    id: 'ora-case-band-v2',
    family: 'ora-case-band',
    difficulty: 2,
    prompt: text(
      "List every employee's `name` and a column named `pay_grade` that says `junior` when the salary is below 70000 and `senior` otherwise.",
    ),
    ordered: false,
    answer: {
      referenceQuery:
        "SELECT name, CASE WHEN salary < 70000 THEN 'junior' ELSE 'senior' END AS pay_grade FROM employees",
      checkColumnNames: true,
    },
    hints: ['A range test needs a searched `CASE WHEN … THEN … ELSE … END`.'],
    explanation: text(
      "`CASE WHEN salary < 70000 THEN 'junior' ELSE 'senior' END` tests a condition per row. A salary of exactly 70000 is not below 70000, so it is `senior`.",
    ),
  }),
  {
    id: 'ora-decode-null',
    version: 1,
    difficulty: 3,
    format: 'multiple-choice',
    prompt: text(
      "What does `DECODE(commission, NULL, 'none', 'some')` return when commission is NULL?",
    ),
    options: [
      { id: 'a', text: "`'none'`" },
      { id: 'b', text: "`'some'`" },
      { id: 'c', text: 'NULL' },
      { id: 'd', text: 'An error' },
    ],
    selection: 'single',
    answer: { correct: ['a'] },
    hints: ['DECODE compares NULL with NULL differently from `=`.'],
    explanation: text(
      "`DECODE` treats two NULLs as equal, so it returns `'none'`. A `CASE commission WHEN NULL THEN …` would not match, because it compares with `=`; there you need `CASE WHEN commission IS NULL THEN …`.",
    ),
  },
  {
    id: 'ora-decode-null-v2',
    family: 'ora-decode-null',
    version: 1,
    difficulty: 3,
    format: 'multiple-choice',
    prompt: text(
      "What does `DECODE(commission, 0, 'zero', 'other')` return when commission is NULL?",
    ),
    options: [
      { id: 'a', text: "`'zero'`" },
      { id: 'b', text: 'NULL' },
      { id: 'c', text: "`'other'`" },
      { id: 'd', text: 'An error' },
    ],
    selection: 'single',
    answer: { correct: ['c'] },
    hints: ['DECODE treats NULL as equal to NULL. Is NULL equal to 0?'],
    explanation: text(
      "NULL matches only a NULL search value in DECODE, not 0, so the default `'other'` is returned. A missing commission is not the same as a commission of 0.",
    ),
  },
  sql({
    id: 'ora-city-code',
    difficulty: 3,
    prompt: text(
      "List every department's `name` and a column named `city_code`: `BER` for Berlin, `LON` for London and `OTHER` for any other location.",
    ),
    ordered: false,
    answer: {
      referenceQuery:
        "SELECT name, DECODE(location, 'Berlin', 'BER', 'London', 'LON', 'OTHER') AS city_code FROM departments",
      checkColumnNames: true,
    },
    hints: ['Equality on one column maps well to `DECODE` (or a simple `CASE location WHEN …`).'],
    explanation: text(
      "`DECODE(location, 'Berlin', 'BER', 'London', 'LON', 'OTHER')` maps each value and falls back to the default for anything else.",
    ),
  }),
  sql({
    id: 'ora-city-code-v2',
    family: 'ora-city-code',
    difficulty: 3,
    prompt: text(
      "List every department's `name` and a column named `country`: `DE` for Berlin, `CA` for Toronto and `XX` for any other location.",
    ),
    ordered: false,
    answer: {
      referenceQuery:
        "SELECT name, DECODE(location, 'Berlin', 'DE', 'Toronto', 'CA', 'XX') AS country FROM departments",
      checkColumnNames: true,
    },
    hints: [
      'Mapping values of one column is what `DECODE` (or a simple `CASE location WHEN …`) does.',
    ],
    explanation: text(
      "`DECODE(location, 'Berlin', 'DE', 'Toronto', 'CA', 'XX')` compares the location with each search value in turn and returns the default `XX` when none matches.",
    ),
  }),
  {
    id: 'ora-decode-keyword',
    version: 1,
    difficulty: 4,
    format: 'fill-in-blank',
    prompt: text(
      "Complete the query: show `none` for employees without a department and `assigned` for the rest, using Oracle's compact comparison function.",
    ),
    template: sqlCode(
      "SELECT name, {{blank:fn}}(department_id, NULL, 'none', 'assigned') AS status\nFROM employees;",
    ),
    answer: { blanks: { fn: { accepted: ['DECODE'], caseSensitive: false } } },
    hints: ['Its arguments alternate: value, search, result, …, default.'],
    explanation: text(
      '`DECODE(department_id, NULL, …)` works because DECODE treats NULLs as equal. With `=` or a simple CASE, NULL would never match.',
    ),
  },
  {
    id: 'ora-decode-keyword-v2',
    family: 'ora-decode-keyword',
    version: 1,
    difficulty: 4,
    format: 'fill-in-blank',
    prompt: text(
      'Complete the DECODE so employees without a commission get `no commission` and everyone else gets `commission`.',
    ),
    template: sqlCode(
      "SELECT name, DECODE(commission, {{blank:search}}, 'no commission', 'commission') AS pay_type\nFROM employees;",
    ),
    answer: { blanks: { search: { accepted: ['NULL'], caseSensitive: false } } },
    hints: ['The search value is what a missing commission looks like.'],
    explanation: text(
      'DECODE treats two NULLs as equal, so a NULL search value matches a missing commission. A commission of 0 is a value and gets `commission`.',
    ),
  },
  sql({
    id: 'ora-conditional-count',
    difficulty: 5,
    prompt: text(
      'For each department that has employees, show `department_id`, the number of employees as `headcount`, and the number of them earning at least 100000 as `high_earners`. Order by `department_id`. Leave out employees without a department.',
    ),
    ordered: true,
    answer: {
      referenceQuery: `SELECT department_id,
       COUNT(*) AS headcount,
       COUNT(CASE WHEN salary >= 100000 THEN 1 END) AS high_earners
FROM employees
WHERE department_id IS NOT NULL
GROUP BY department_id
ORDER BY department_id`,
      checkColumnNames: true,
    },
    hints: [
      'Group by department and count all rows for the headcount.',
      '`COUNT(expression)` skips NULLs, so `COUNT(CASE WHEN … THEN 1 END)` counts only matching rows.',
    ],
    explanation: text(
      'A CASE without ELSE yields NULL for non-matching rows, and COUNT ignores NULLs. `SUM(CASE WHEN … THEN 1 ELSE 0 END)` or `SUM(DECODE(…))` work too, but return NULL-safe sums only with the ELSE branch.',
    ),
  }),
  sql({
    id: 'ora-conditional-count-v2',
    family: 'ora-conditional-count',
    difficulty: 5,
    prompt: text(
      'For each department that has employees, show `department_id`, the number of employees as `headcount`, and the number of them hired before 2020 as `early_hires`. Order by `department_id`. Leave out employees without a department.',
    ),
    ordered: true,
    answer: {
      referenceQuery: `SELECT department_id,
       COUNT(*) AS headcount,
       COUNT(CASE WHEN hired_on < DATE '2020-01-01' THEN 1 END) AS early_hires
FROM employees
WHERE department_id IS NOT NULL
GROUP BY department_id
ORDER BY department_id`,
      checkColumnNames: true,
    },
    hints: [
      'A `WHERE` on the hire date would also shrink the headcount. Count conditionally instead.',
      'A `CASE` without `ELSE` is NULL for rows that do not match, and `COUNT(expression)` skips NULLs.',
    ],
    explanation: text(
      "`COUNT(CASE WHEN hired_on < DATE '2020-01-01' THEN 1 END)` counts only the early hires, while `COUNT(*)` counts the whole department in the same group. A department without early hires shows 0.",
    ),
  }),
];

/* ---------------------------------------------------------------- hierarchical queries */

export const hierarchyQuestions: readonly QuestionSource[] = [
  {
    id: 'ora-prior-meaning',
    version: 1,
    difficulty: 1,
    format: 'multiple-choice',
    prompt: text('In `CONNECT BY PRIOR id = manager_id`, what does `PRIOR id` refer to?'),
    options: [
      { id: 'a', text: 'The `id` of the parent row: the row found at the previous level' },
      { id: 'b', text: 'The `id` of the previous row in the result, in output order' },
      { id: 'c', text: 'The smallest `id` in the table' },
      { id: 'd', text: 'The `id` the row had before the last update' },
    ],
    selection: 'single',
    answer: { correct: ['a'] },
    hints: ['A hierarchical query walks from parents to children.'],
    explanation: text(
      "`PRIOR` marks the parent side of the relationship. `PRIOR id = manager_id` means: children are the rows whose `manager_id` equals the parent's `id`.",
    ),
  },
  {
    id: 'ora-prior-meaning-v2',
    family: 'ora-prior-meaning',
    version: 1,
    difficulty: 1,
    format: 'multiple-choice',
    prompt: text(
      "What does `START WITH name = 'Alan Turing' CONNECT BY PRIOR manager_id = id` return?",
    ),
    options: [
      { id: 'a', text: 'Alan Turing and everyone who reports to him, directly or indirectly' },
      { id: 'b', text: 'Only Alan Turing' },
      { id: 'c', text: 'Alan Turing, his manager, their manager, and so on up to the top' },
      { id: 'd', text: 'Every employee, because PRIOR is on the wrong side' },
    ],
    selection: 'single',
    answer: { correct: ['c'] },
    hints: [
      '`PRIOR` marks the row found at the previous level. Which of its columns is used here?',
    ],
    explanation: text(
      "`PRIOR manager_id = id` means: the next row is the one whose `id` equals the previous row's `manager_id`, i.e. its manager. The walk goes up from Alan Turing to the top of the hierarchy.",
    ),
  },
  {
    id: 'ora-connect-by-level-output',
    version: 1,
    difficulty: 2,
    format: 'predict-output',
    prompt: text('What does this query return?'),
    code: sqlCode('SELECT MAX(LEVEL) FROM dual CONNECT BY LEVEL <= 4;'),
    answer: { output: '4' },
    hints: ['`CONNECT BY LEVEL <= n` on DUAL generates n rows, numbered by LEVEL.'],
    explanation: text(
      'A common Oracle idiom: `CONNECT BY LEVEL <= 4` on the one-row DUAL table produces rows with LEVEL 1 to 4, so the maximum is 4.',
    ),
  },
  {
    id: 'ora-connect-by-level-output-v2',
    family: 'ora-connect-by-level-output',
    version: 1,
    difficulty: 2,
    format: 'predict-output',
    prompt: text('What does this query return?'),
    code: sqlCode('SELECT SUM(LEVEL) FROM dual CONNECT BY LEVEL <= 5;'),
    answer: { output: '15' },
    hints: ['Which LEVEL values do the generated rows have?'],
    explanation: text(
      '`CONNECT BY LEVEL <= 5` on DUAL produces five rows with LEVEL 1 to 5, and 1 + 2 + 3 + 4 + 5 = 15.',
    ),
  },
  sql({
    id: 'ora-hierarchy-levels',
    difficulty: 2,
    prompt: text(
      "Starting from the employee who has no manager, list every employee's `name` and their level in the management hierarchy as `lvl` (the top is level 1).",
    ),
    ordered: false,
    answer: {
      referenceQuery: `SELECT name, LEVEL AS lvl
FROM employees
START WITH manager_id IS NULL
CONNECT BY PRIOR id = manager_id`,
      checkColumnNames: true,
    },
    hints: [
      '`START WITH` picks the root rows.',
      "`CONNECT BY PRIOR id = manager_id` finds each row's direct reports; `LEVEL` is the depth.",
    ],
    explanation: text(
      'The query starts at the employee without a manager and repeatedly adds their reports. `LEVEL` is 1 for the root, 2 for direct reports, and so on.',
    ),
  }),
  sql({
    id: 'ora-hierarchy-levels-v2',
    family: 'ora-hierarchy-levels',
    difficulty: 2,
    prompt: text(
      "Starting from the employee who has no manager, list every employee's `name` and how many managers are above them as `managers_above` (0 for the top).",
    ),
    ordered: false,
    answer: {
      referenceQuery: `SELECT name, LEVEL - 1 AS managers_above
FROM employees
START WITH manager_id IS NULL
CONNECT BY PRIOR id = manager_id`,
      checkColumnNames: true,
    },
    hints: [
      'Walk down from the root with `START WITH` and `CONNECT BY PRIOR id = manager_id`.',
      '`LEVEL` is 1 at the top. How does it relate to the number of managers above?',
    ],
    explanation: text(
      'The root has `LEVEL` 1 and nobody above it, a direct report has `LEVEL` 2 and one manager above, and so on. `LEVEL - 1` is the number of managers above each employee.',
    ),
  }),
  sql({
    id: 'ora-level-three',
    difficulty: 3,
    prompt: text(
      'List the `name` of every employee exactly three levels down from the top of the hierarchy (the top is level 1, so these are level 3).',
    ),
    ordered: false,
    answer: {
      referenceQuery: `SELECT name
FROM employees
WHERE LEVEL = 3
START WITH manager_id IS NULL
CONNECT BY PRIOR id = manager_id`,
    },
    hints: ['Build the hierarchy as before, then filter on `LEVEL`.'],
    explanation: text(
      'A `WHERE` clause in a hierarchical query filters rows after the hierarchy is built, so `WHERE LEVEL = 3` keeps the third level without cutting the tree short.',
    ),
  }),
  sql({
    id: 'ora-level-three-v2',
    family: 'ora-level-three',
    difficulty: 3,
    prompt: text(
      'List the `name` and level (as `lvl`) of every employee at least three levels down from the top of the hierarchy (the top is level 1, so level 3 or deeper).',
    ),
    ordered: false,
    answer: {
      referenceQuery: `SELECT name, LEVEL AS lvl
FROM employees
WHERE LEVEL >= 3
START WITH manager_id IS NULL
CONNECT BY PRIOR id = manager_id`,
      checkColumnNames: true,
    },
    hints: [
      'Build the whole hierarchy from the top, then filter on `LEVEL`.',
      'Some branches may be deeper than three levels.',
    ],
    explanation: text(
      'The `WHERE` clause filters after the hierarchy is built, so `WHERE LEVEL >= 3` keeps every row on level 3 and below without cutting the deeper branches off.',
    ),
  }),
  {
    id: 'ora-prior-keyword',
    version: 1,
    difficulty: 4,
    format: 'fill-in-blank',
    prompt: text('Complete the query so it walks from each manager down to their reports.'),
    template: sqlCode(
      'SELECT name, LEVEL\nFROM employees\nSTART WITH manager_id IS NULL\nCONNECT BY {{blank:kw}} id = manager_id;',
    ),
    answer: { blanks: { kw: { accepted: ['PRIOR'], caseSensitive: false } } },
    hints: ['One keyword marks which side of the condition belongs to the parent row.'],
    explanation: text(
      "`PRIOR id = manager_id` makes the parent's `id` match the child's `manager_id`. Writing `id = PRIOR manager_id` would walk upward instead.",
    ),
  },
  {
    id: 'ora-prior-keyword-v2',
    family: 'ora-prior-keyword',
    version: 1,
    difficulty: 4,
    format: 'fill-in-blank',
    prompt: text(
      'Complete the query so it walks up from Alan Turing to the top of the hierarchy: Alan Turing, his manager, their manager, and so on.',
    ),
    template: sqlCode(
      "SELECT name, LEVEL\nFROM employees\nSTART WITH name = 'Alan Turing'\nCONNECT BY PRIOR {{blank:col}} = id;",
    ),
    answer: { blanks: { col: { accepted: ['manager_id'], caseSensitive: false } } },
    hints: ["The next row up is the one whose `id` is the current row's …"],
    explanation: text(
      "`PRIOR manager_id = id` makes the previous row's `manager_id` match the next row's `id`, so each step goes to the manager. `PRIOR id = manager_id` would walk down instead.",
    ),
  },
  sql({
    id: 'ora-management-chain',
    difficulty: 5,
    prompt: text(
      "List every employee's `name` and their management chain from the top as `chain`, written like `/Top Name/Manager Name/Employee Name`. Order the result by `chain`.",
    ),
    ordered: true,
    answer: {
      referenceQuery: `SELECT name, SYS_CONNECT_BY_PATH(name, '/') AS chain
FROM employees
START WITH manager_id IS NULL
CONNECT BY PRIOR id = manager_id
ORDER BY chain`,
      checkColumnNames: true,
    },
    hints: [
      'Build the hierarchy with `START WITH` and `CONNECT BY PRIOR`.',
      "`SYS_CONNECT_BY_PATH(column, '/')` joins the values from the root to the current row.",
    ],
    explanation: text(
      "`SYS_CONNECT_BY_PATH(name, '/')` concatenates every name on the path from the root, each preceded by `/`. Sorting by the path lists each manager just before their reports.",
    ),
  }),
  sql({
    id: 'ora-management-chain-v2',
    family: 'ora-management-chain',
    difficulty: 5,
    prompt: text(
      'List every employee below the top manager with their `name` and the job titles on their path from the top as `title_path`, written like `/CEO/Engineering Manager/Engineer`. Order the result by `name`.',
    ),
    ordered: true,
    answer: {
      referenceQuery: `SELECT name, SYS_CONNECT_BY_PATH(title, '/') AS title_path
FROM employees
WHERE LEVEL > 1
START WITH manager_id IS NULL
CONNECT BY PRIOR id = manager_id
ORDER BY name`,
      checkColumnNames: true,
    },
    hints: [
      '`SYS_CONNECT_BY_PATH` works on any column, not only on names.',
      'The top manager is the only row on level 1.',
    ],
    explanation: text(
      "`SYS_CONNECT_BY_PATH(title, '/')` joins the titles from the root down to each row. `WHERE LEVEL > 1` removes the top manager after the hierarchy is built, so the paths below are unaffected.",
    ),
  }),
];
