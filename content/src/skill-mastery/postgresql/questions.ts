import type { QuestionSource, SqlQuestionSource } from '@pracstack/content-model';
import { text } from '../helpers';
import { companyDb } from './company-db';

type SqlQuestion = Omit<SqlQuestionSource, 'format' | 'dialect' | 'database' | 'version'>;

/** A SQL question against the company database. */
const sql = (q: SqlQuestion): QuestionSource => ({
  version: 1,
  format: 'sql-query',
  dialect: 'postgresql',
  database: companyDb,
  ...q,
});

export const selectWhereQuestions: readonly QuestionSource[] = [
  sql({
    id: 'pg-select-name-salary',
    difficulty: 1,
    prompt: text('List the `name` and `salary` of every employee.'),
    ordered: false,
    answer: { referenceQuery: 'SELECT name, salary FROM employees' },
    hints: ['Name the columns you want after `SELECT`, then the table after `FROM`.'],
    explanation: text(
      '`SELECT name, salary FROM employees` returns those two columns for every row. Without `ORDER BY`, the row order is not guaranteed, so it is not graded here.',
    ),
  }),
  sql({
    id: 'pg-select-name-salary-v2',
    family: 'pg-select-name-salary',
    difficulty: 1,
    prompt: text(
      'List the `title`, `name` and `hired_on` of every employee, with the columns in exactly that order.',
    ),
    ordered: false,
    answer: { referenceQuery: 'SELECT title, name, hired_on FROM employees' },
    hints: ['The columns appear in the order you list them after `SELECT`.'],
    explanation: text(
      '`SELECT title, name, hired_on FROM employees` returns the three columns in the listed order, which does not have to match the order of the columns in the table.',
    ),
  }),
  sql({
    id: 'pg-where-title',
    difficulty: 2,
    prompt: text('List the `name` of every employee whose `title` is exactly `Engineer`.'),
    ordered: false,
    answer: { referenceQuery: "SELECT name FROM employees WHERE title = 'Engineer'" },
    hints: ["Filter rows with `WHERE`. Text values go in single quotes: `'Engineer'`."],
    explanation: text(
      "`WHERE title = 'Engineer'` keeps only rows whose title matches exactly. `Lead Engineer` does not match, because `=` compares the whole value.",
    ),
  }),
  sql({
    id: 'pg-where-title-v2',
    family: 'pg-where-title',
    difficulty: 2,
    prompt: text(
      'List the `name` and `salary` of every employee whose `title` is exactly `Account Manager`.',
    ),
    ordered: false,
    answer: {
      referenceQuery: "SELECT name, salary FROM employees WHERE title = 'Account Manager'",
    },
    hints: ['Compare the title with a text value in single quotes, spaces included.'],
    explanation: text(
      "`WHERE title = 'Account Manager'` keeps only rows whose whole title matches, spaces and capital letters included.",
    ),
  }),
  {
    id: 'pg-where-is-null',
    version: 1,
    difficulty: 3,
    format: 'multiple-choice',
    prompt: text(
      'Which condition finds employees who have no department (`department_id` is NULL)?',
    ),
    options: [
      { id: 'a', text: '`WHERE department_id IS NULL`' },
      { id: 'b', text: '`WHERE department_id = NULL`' },
      { id: 'c', text: '`WHERE department_id = 0`' },
      { id: 'd', text: "`WHERE department_id = ''`" },
    ],
    selection: 'single',
    answer: { correct: ['a'] },
    hints: ['Comparing anything with NULL using `=` gives NULL, not true.'],
    explanation: text(
      'NULL means "unknown", so `department_id = NULL` is never true. Use `IS NULL` (or `IS NOT NULL`) to test for missing values.',
    ),
  },
  {
    id: 'pg-where-is-null-v2',
    family: 'pg-where-is-null',
    version: 1,
    difficulty: 3,
    format: 'multiple-choice',
    prompt: text(
      'Which condition finds the employees who do belong to a department (`department_id` is not NULL)?',
    ),
    options: [
      { id: 'a', text: '`WHERE department_id <> NULL`' },
      { id: 'b', text: '`WHERE NOT (department_id = NULL)`' },
      { id: 'c', text: "`WHERE department_id <> ''`" },
      { id: 'd', text: '`WHERE department_id IS NOT NULL`' },
    ],
    selection: 'single',
    answer: { correct: ['d'] },
    hints: ['Any comparison with NULL using `=` or `<>` gives NULL, and so does `NOT NULL`.'],
    explanation: text(
      '`department_id <> NULL` and `NOT (department_id = NULL)` are NULL for every row, so they return nothing. `IS NOT NULL` is the test for a present value.',
    ),
  },
  sql({
    id: 'pg-where-and',
    difficulty: 4,
    prompt: text(
      'List the `name` of every employee who earns at least 90,000 and was hired before 1 January 2021.',
    ),
    ordered: false,
    answer: {
      referenceQuery:
        "SELECT name FROM employees WHERE salary >= 90000 AND hired_on < DATE '2021-01-01'",
    },
    hints: [
      'Combine two conditions with `AND`.',
      "Dates can be compared with a literal such as `'2021-01-01'`.",
    ],
    explanation: text(
      '`salary >= 90000 AND hired_on < \'2021-01-01\'` keeps rows where both conditions are true. "At least" includes 90,000 itself, so use `>=`.',
    ),
  }),
  sql({
    id: 'pg-where-and-v2',
    family: 'pg-where-and',
    difficulty: 4,
    prompt: text(
      'List the `name` of every employee who belongs to a department, earns less than 100,000 and was hired on or after 1 January 2020.',
    ),
    ordered: false,
    answer: {
      referenceQuery:
        "SELECT name FROM employees WHERE department_id IS NOT NULL AND salary < 100000 AND hired_on >= DATE '2020-01-01'",
    },
    hints: [
      'All three conditions must hold, so chain them with `AND`.',
      '"On or after" includes the date itself.',
    ],
    explanation: text(
      'Each `AND` narrows the result further: a row is kept only when it has a department, a salary below 100,000 and a hire date of 2020-01-01 or later.',
    ),
  }),
  sql({
    id: 'pg-where-null-pitfall',
    difficulty: 5,
    prompt: text(
      'List the `name` of every employee who is not in department `2`. Employees without a department count as "not in department 2".',
    ),
    ordered: false,
    answer: {
      referenceQuery: 'SELECT name FROM employees WHERE department_id IS DISTINCT FROM 2',
    },
    hints: [
      'What does `department_id <> 2` evaluate to when `department_id` is NULL?',
      'Either add `OR department_id IS NULL`, or use `IS DISTINCT FROM`.',
    ],
    explanation: text(
      '`department_id <> 2` is NULL (not true) when `department_id` is NULL, so those employees disappear. `department_id IS DISTINCT FROM 2` treats NULL as an ordinary value; `department_id <> 2 OR department_id IS NULL` also works.',
    ),
  }),
  sql({
    id: 'pg-where-null-pitfall-v2',
    family: 'pg-where-null-pitfall',
    difficulty: 5,
    prompt: text(
      'List the `name` of every employee outside department `1` who earns less than 100,000. Employees without a department count as outside department 1.',
    ),
    ordered: false,
    answer: {
      referenceQuery:
        'SELECT name FROM employees WHERE (department_id <> 1 OR department_id IS NULL) AND salary < 100000',
    },
    hints: [
      '`department_id <> 1` is not true when `department_id` is NULL.',
      '`AND` binds more tightly than `OR`. Where do the parentheses go?',
    ],
    explanation: text(
      'The NULL check is needed because `department_id <> 1` is NULL for employees without a department. Without parentheses, `AND` would apply the salary limit only to the `IS NULL` part. `department_id IS DISTINCT FROM 1 AND salary < 100000` also works.',
    ),
  }),
];

export const orderLimitQuestions: readonly QuestionSource[] = [
  sql({
    id: 'pg-order-by-name',
    difficulty: 1,
    prompt: text('List every employee `name` in alphabetical order.'),
    ordered: true,
    answer: { referenceQuery: 'SELECT name FROM employees ORDER BY name' },
    hints: ['`ORDER BY` sorts the result; ascending is the default.'],
    explanation: text('`ORDER BY name` sorts text alphabetically (A to Z).'),
  }),
  sql({
    id: 'pg-order-by-name-v2',
    family: 'pg-order-by-name',
    difficulty: 1,
    prompt: text(
      'List the `title` of every employee in alphabetical order (a title appears once per employee who has it).',
    ),
    ordered: true,
    answer: { referenceQuery: 'SELECT title FROM employees ORDER BY title' },
    hints: ['Sort by the column you select; ascending is the default.'],
    explanation: text(
      '`ORDER BY title` sorts the titles from A to Z. Equal titles end up next to each other.',
    ),
  }),
  sql({
    id: 'pg-order-by-desc',
    difficulty: 2,
    prompt: text('List the `name` and `salary` of every employee, highest salary first.'),
    ordered: true,
    answer: { referenceQuery: 'SELECT name, salary FROM employees ORDER BY salary DESC' },
    hints: ['Add `DESC` after the column to sort in descending order.'],
    explanation: text('`ORDER BY salary DESC` puts the largest values first.'),
  }),
  sql({
    id: 'pg-order-by-desc-v2',
    family: 'pg-order-by-desc',
    difficulty: 2,
    prompt: text(
      'List the `name` and `salary` of every employee who earns more than 70,000, highest salary first.',
    ),
    ordered: true,
    answer: {
      referenceQuery:
        'SELECT name, salary FROM employees WHERE salary > 70000 ORDER BY salary DESC',
    },
    hints: ['`WHERE` comes before `ORDER BY`; add `DESC` for the largest values first.'],
    explanation: text(
      '`WHERE salary > 70000` filters the rows, then `ORDER BY salary DESC` sorts what is left from the highest salary down.',
    ),
  }),
  {
    id: 'pg-order-nulls',
    version: 1,
    difficulty: 3,
    format: 'multiple-choice',
    prompt: text(
      'In PostgreSQL, where do NULL values appear when you sort with `ORDER BY department_id` (ascending)?',
    ),
    options: [
      { id: 'a', text: 'Last' },
      { id: 'b', text: 'First' },
      { id: 'c', text: 'They are left out of the result' },
      { id: 'd', text: 'The query fails' },
    ],
    selection: 'single',
    answer: { correct: ['a'] },
    hints: ['PostgreSQL treats NULL as larger than any other value when sorting.'],
    explanation: text(
      'PostgreSQL sorts NULL as if it were larger than every value: last for ascending order, first for descending. Use `NULLS FIRST` or `NULLS LAST` to choose explicitly.',
    ),
  },
  {
    id: 'pg-order-nulls-v2',
    family: 'pg-order-nulls',
    version: 1,
    difficulty: 3,
    format: 'multiple-choice',
    prompt: text(
      'In PostgreSQL, where do NULL values appear when you sort with `ORDER BY department_id DESC`?',
    ),
    options: [
      { id: 'a', text: 'Last' },
      { id: 'b', text: 'They are left out of the result' },
      { id: 'c', text: 'First' },
      { id: 'd', text: 'The query fails' },
    ],
    selection: 'single',
    answer: { correct: ['c'] },
    hints: [
      'PostgreSQL sorts NULL as if it were larger than any value. What comes first in descending order?',
    ],
    explanation: text(
      'NULL counts as the largest value, so descending order puts it first. Add `NULLS LAST` to move it to the end.',
    ),
  },
  sql({
    id: 'pg-order-two-keys',
    difficulty: 4,
    prompt: text(
      'List `department_id`, `name` and `salary` of every employee, sorted by `department_id` (ascending), and within each department by `salary` (highest first). Employees without a department come last.',
    ),
    ordered: true,
    answer: {
      referenceQuery:
        'SELECT department_id, name, salary FROM employees ORDER BY department_id ASC NULLS LAST, salary DESC',
    },
    hints: [
      '`ORDER BY` accepts several columns, separated by commas; each can have its own direction.',
    ],
    explanation: text(
      '`ORDER BY department_id, salary DESC` sorts by department first and uses salary only to order rows within the same department. Ascending order already puts NULL last in PostgreSQL; `NULLS LAST` makes it explicit.',
    ),
  }),
  sql({
    id: 'pg-order-two-keys-v2',
    family: 'pg-order-two-keys',
    difficulty: 4,
    prompt: text(
      'List `department_id`, `name` and `hired_on` of every employee, sorted by `department_id` (highest first), and within each department by `hired_on` (earliest first). Employees without a department come last.',
    ),
    ordered: true,
    answer: {
      referenceQuery:
        'SELECT department_id, name, hired_on FROM employees ORDER BY department_id DESC NULLS LAST, hired_on',
    },
    hints: [
      'Each `ORDER BY` column gets its own direction.',
      'Where does PostgreSQL put NULL in descending order by default?',
    ],
    explanation: text(
      '`ORDER BY department_id DESC NULLS LAST, hired_on` sorts by department first and by hire date within a department. Descending order would put NULL first, so `NULLS LAST` is required here.',
    ),
  }),
  sql({
    id: 'pg-limit-offset',
    difficulty: 5,
    prompt: text('Show the `name` of the employee with the second-highest salary.'),
    ordered: false,
    answer: { referenceQuery: 'SELECT name FROM employees ORDER BY salary DESC LIMIT 1 OFFSET 1' },
    hints: ['Sort by salary, then skip one row and take one.'],
    explanation: text(
      '`ORDER BY salary DESC LIMIT 1 OFFSET 1` skips the highest-paid employee and returns the next one. Without `ORDER BY`, `LIMIT` would return an arbitrary row.',
    ),
  }),
  sql({
    id: 'pg-limit-offset-v2',
    family: 'pg-limit-offset',
    difficulty: 5,
    prompt: text('Show the `name` and `hired_on` of the third most recently hired employee.'),
    ordered: false,
    answer: {
      referenceQuery:
        'SELECT name, hired_on FROM employees ORDER BY hired_on DESC LIMIT 1 OFFSET 2',
    },
    hints: ['Sort by hire date, newest first, then skip two rows and take one.'],
    explanation: text(
      '`ORDER BY hired_on DESC LIMIT 1 OFFSET 2` skips the two most recent hires and returns the next one.',
    ),
  }),
];

export const groupByQuestions: readonly QuestionSource[] = [
  sql({
    id: 'pg-count-all',
    difficulty: 1,
    prompt: text('How many employees are there? Return a single number.'),
    ordered: false,
    answer: { referenceQuery: 'SELECT count(*) FROM employees' },
    hints: ['`count(*)` counts rows.'],
    explanation: text(
      '`SELECT count(*) FROM employees` returns one row with the number of rows in the table.',
    ),
  }),
  sql({
    id: 'pg-count-all-v2',
    family: 'pg-count-all',
    difficulty: 1,
    prompt: text('How many employees earn more than 80,000? Return a single number.'),
    ordered: false,
    answer: { referenceQuery: 'SELECT count(*) FROM employees WHERE salary > 80000' },
    hints: ['Filter the rows with `WHERE`, then count what is left.'],
    explanation: text(
      '`WHERE` runs before the aggregate, so `count(*)` counts only the employees earning more than 80,000.',
    ),
  }),
  {
    id: 'pg-having-concept',
    version: 1,
    difficulty: 2,
    format: 'multiple-choice',
    prompt: text('Which clause filters groups after they have been aggregated with `GROUP BY`?'),
    options: [
      { id: 'a', text: '`HAVING`' },
      { id: 'b', text: '`WHERE`' },
      { id: 'c', text: '`ORDER BY`' },
      { id: 'd', text: '`LIMIT`' },
    ],
    selection: 'single',
    answer: { correct: ['a'] },
    hints: ['`WHERE` runs before grouping, on individual rows.'],
    explanation: text(
      '`WHERE` filters rows before they are grouped; `HAVING` filters the groups afterwards, so it can use aggregates such as `count(*) > 1`.',
    ),
  },
  {
    id: 'pg-having-concept-v2',
    family: 'pg-having-concept',
    version: 1,
    difficulty: 2,
    format: 'multiple-choice',
    prompt: text(
      'In `SELECT department_id, count(*) FROM employees WHERE salary > 50000 GROUP BY department_id HAVING count(*) > 2`, in which order are rows filtered?',
    ),
    options: [
      { id: 'a', text: '`HAVING` removes groups first, then `WHERE` removes rows' },
      {
        id: 'b',
        text: '`WHERE` removes rows, then groups are formed, then `HAVING` removes groups',
      },
      { id: 'c', text: 'Both filter the same rows at the same time' },
      { id: 'd', text: 'Groups are formed first, then `WHERE` and `HAVING` both filter groups' },
    ],
    selection: 'single',
    answer: { correct: ['b'] },
    hints: ['Which of the two clauses can see `count(*)`?'],
    explanation: text(
      '`WHERE` works on individual rows before grouping, so only employees earning more than 50,000 are counted. `HAVING` then keeps the groups whose count is above 2.',
    ),
  },
  sql({
    id: 'pg-count-per-department',
    difficulty: 3,
    prompt: text(
      'For each `department_id` (including employees without a department), return the `department_id` and the number of employees.',
    ),
    ordered: false,
    answer: {
      referenceQuery: 'SELECT department_id, count(*) FROM employees GROUP BY department_id',
    },
    hints: [
      '`GROUP BY department_id` makes one group per department, and `count(*)` counts each group.',
    ],
    explanation: text(
      '`GROUP BY department_id` puts rows with the same department into one group; NULL forms its own group. `count(*)` is then computed per group.',
    ),
  }),
  sql({
    id: 'pg-count-per-department-v2',
    family: 'pg-count-per-department',
    difficulty: 3,
    prompt: text(
      'For each `department_id` that has employees earning more than 70,000, return the `department_id` and how many of its employees earn more than 70,000.',
    ),
    ordered: false,
    answer: {
      referenceQuery:
        'SELECT department_id, count(*) FROM employees WHERE salary > 70000 GROUP BY department_id',
    },
    hints: [
      'Filter the rows with `WHERE` before grouping.',
      'Then group by department and count each group.',
    ],
    explanation: text(
      '`WHERE salary > 70000` removes the other employees first, so `count(*)` per `department_id` counts only the well-paid ones. A department where nobody earns that much has no rows left and does not appear.',
    ),
  }),
  sql({
    id: 'pg-avg-rounded',
    difficulty: 4,
    prompt: text(
      'For each department, return the `department_id` and the average salary rounded to 2 decimal places. Leave out employees without a department.',
    ),
    ordered: false,
    answer: {
      referenceQuery:
        'SELECT department_id, round(avg(salary), 2) FROM employees WHERE department_id IS NOT NULL GROUP BY department_id',
    },
    hints: [
      '`avg(salary)` computes the average; `round(value, 2)` rounds it.',
      'Filter out NULL departments with `WHERE` before grouping.',
    ],
    explanation: text(
      '`WHERE department_id IS NOT NULL` removes the employees without a department before grouping; `round(avg(salary), 2)` averages each group.',
    ),
  }),
  sql({
    id: 'pg-avg-rounded-v2',
    family: 'pg-avg-rounded',
    difficulty: 4,
    prompt: text(
      'For each `title`, return the title and the average salary rounded to a whole number.',
    ),
    ordered: false,
    answer: { referenceQuery: 'SELECT title, round(avg(salary)) FROM employees GROUP BY title' },
    hints: [
      'Group by the title and average each group.',
      '`round(value)` without a second argument rounds to a whole number.',
    ],
    explanation: text(
      '`GROUP BY title` makes one group per title, `avg(salary)` averages it, and `round(…)` with one argument rounds to 0 decimal places.',
    ),
  }),
  sql({
    id: 'pg-having-sum',
    difficulty: 5,
    prompt: text(
      'List each department that has more than one employee, with its total salary cost. Return columns named `department_id` and `total_salary`. Ignore employees without a department.',
    ),
    ordered: false,
    answer: {
      referenceQuery:
        'SELECT department_id, sum(salary) AS total_salary FROM employees WHERE department_id IS NOT NULL GROUP BY department_id HAVING count(*) > 1',
      checkColumnNames: true,
    },
    hints: [
      'Use `AS total_salary` to name a column.',
      'Filter the groups with `HAVING count(*) > 1`.',
    ],
    explanation: text(
      '`GROUP BY department_id` with `sum(salary) AS total_salary` totals each department, and `HAVING count(*) > 1` keeps only departments with more than one employee.',
    ),
  }),
  sql({
    id: 'pg-having-sum-v2',
    family: 'pg-having-sum',
    difficulty: 5,
    prompt: text(
      'List each department that has at least two employees and an average salary above 80,000. Return columns named `department_id` and `avg_salary` (rounded to 2 decimal places). Ignore employees without a department.',
    ),
    ordered: false,
    answer: {
      referenceQuery:
        'SELECT department_id, round(avg(salary), 2) AS avg_salary FROM employees WHERE department_id IS NOT NULL GROUP BY department_id HAVING count(*) >= 2 AND avg(salary) > 80000',
      checkColumnNames: true,
    },
    hints: [
      'Both conditions are about groups, so both go in `HAVING`.',
      'Combine them with `AND`, and name the column with `AS avg_salary`.',
    ],
    explanation: text(
      '`HAVING count(*) >= 2 AND avg(salary) > 80000` keeps only the groups that pass both tests. The aggregates cannot go in `WHERE`, which runs before the groups exist.',
    ),
  }),
];

export const joinQuestions: readonly QuestionSource[] = [
  {
    id: 'pg-inner-join-concept',
    version: 1,
    difficulty: 1,
    format: 'multiple-choice',
    prompt: text(
      'What does `employees JOIN departments ON departments.id = employees.department_id` return?',
    ),
    options: [
      { id: 'a', text: 'Only employees that have a matching department' },
      { id: 'b', text: 'Every employee, with NULL department columns when there is no match' },
      { id: 'c', text: 'Every combination of employee and department' },
      { id: 'd', text: 'Only departments that have no employees' },
    ],
    selection: 'single',
    answer: { correct: ['a'] },
    hints: ['`JOIN` on its own means `INNER JOIN`.'],
    explanation: text(
      '`JOIN` is an inner join: rows appear only when the `ON` condition matches. Employees without a department (NULL) are left out; a `LEFT JOIN` would keep them.',
    ),
  },
  {
    id: 'pg-inner-join-concept-v2',
    family: 'pg-inner-join-concept',
    version: 1,
    difficulty: 1,
    format: 'multiple-choice',
    prompt: text(
      'Department `Research` has no employees. Does it appear in the result of `departments d JOIN employees e ON e.department_id = d.id`?',
    ),
    options: [
      { id: 'a', text: 'Yes, once, with NULL employee columns' },
      { id: 'b', text: 'Yes, once for every employee' },
      { id: 'c', text: 'No, the query fails because the department has no match' },
      { id: 'd', text: 'No, an inner join keeps only rows that have a match' },
    ],
    selection: 'single',
    answer: { correct: ['d'] },
    hints: ['`JOIN` on its own means `INNER JOIN`, whichever table is written first.'],
    explanation: text(
      'An inner join returns only matching pairs, so a department without employees disappears. To keep it with NULL employee columns, use `departments d LEFT JOIN employees e`.',
    ),
  },
  sql({
    id: 'pg-join-names',
    difficulty: 2,
    prompt: text(
      'List each employee name together with the name of their department (two columns: employee name, department name). Leave out employees without a department.',
    ),
    ordered: false,
    answer: {
      referenceQuery:
        'SELECT e.name, d.name FROM employees e JOIN departments d ON d.id = e.department_id',
    },
    hints: [
      'Join `employees` to `departments` on `departments.id = employees.department_id`.',
      'Table aliases (`employees e`) keep the query short.',
    ],
    explanation: text(
      'An inner join matches each employee to the department with the same id. Employees whose `department_id` is NULL have no match, so they are left out automatically.',
    ),
  }),
  sql({
    id: 'pg-join-names-v2',
    family: 'pg-join-names',
    difficulty: 2,
    prompt: text(
      'For every employee hired on or after 1 January 2020, list the employee name together with the name of their department (two columns: employee name, department name). Leave out employees without a department.',
    ),
    ordered: false,
    answer: {
      referenceQuery:
        "SELECT e.name, d.name FROM employees e JOIN departments d ON d.id = e.department_id WHERE e.hired_on >= DATE '2020-01-01'",
    },
    hints: [
      'Join `employees` to `departments` on the department id.',
      'Filter the hire date with `WHERE` after the join.',
    ],
    explanation: text(
      "The inner join pairs each employee with their department and drops those without one; `WHERE e.hired_on >= DATE '2020-01-01'` then keeps the recent hires.",
    ),
  }),
  sql({
    id: 'pg-join-where-location',
    difficulty: 3,
    prompt: text(
      'List the `name` of every employee who works in a department located in `Berlin`.',
    ),
    ordered: false,
    answer: {
      referenceQuery:
        "SELECT e.name FROM employees e JOIN departments d ON d.id = e.department_id WHERE d.location = 'Berlin'",
    },
    hints: ['The location is in `departments`; join first, then filter with `WHERE`.'],
    explanation: text(
      "Joining makes the department's columns available on each employee row, so `WHERE d.location = 'Berlin'` can filter on them.",
    ),
  }),
  sql({
    id: 'pg-join-where-location-v2',
    family: 'pg-join-where-location',
    difficulty: 3,
    prompt: text(
      'List the `name` and `title` of every employee who works in a department located anywhere except `Berlin`. Leave out employees without a department.',
    ),
    ordered: false,
    answer: {
      referenceQuery:
        "SELECT e.name, e.title FROM employees e JOIN departments d ON d.id = e.department_id WHERE d.location <> 'Berlin'",
    },
    hints: ['Join to `departments` to see the location, then filter on it.'],
    explanation: text(
      "After the join each employee row carries its department's location, so `WHERE d.location <> 'Berlin'` can exclude Berlin. The inner join already drops employees without a department.",
    ),
  }),
  sql({
    id: 'pg-left-join-count',
    difficulty: 4,
    prompt: text(
      'List every department `name` with its number of employees. Include departments that have no employees (with a count of 0).',
    ),
    ordered: false,
    answer: {
      referenceQuery:
        'SELECT d.name, count(e.id) FROM departments d LEFT JOIN employees e ON e.department_id = d.id GROUP BY d.id, d.name',
    },
    hints: [
      'An inner join would drop departments without employees. Which join keeps every department?',
      '`count(e.id)` counts only matched employees; `count(*)` would count 1 for an empty department.',
    ],
    explanation: text(
      '`LEFT JOIN` keeps every department, with NULL employee columns when there is no match. `count(e.id)` ignores those NULLs, so empty departments get 0.',
    ),
  }),
  sql({
    id: 'pg-left-join-count-v2',
    family: 'pg-left-join-count',
    difficulty: 4,
    prompt: text(
      'List every department `name` with the total salary of its employees. Departments without employees must appear with a total of 0.',
    ),
    ordered: false,
    answer: {
      referenceQuery:
        'SELECT d.name, coalesce(sum(e.salary), 0) FROM departments d LEFT JOIN employees e ON e.department_id = d.id GROUP BY d.id, d.name',
    },
    hints: [
      'A `LEFT JOIN` from `departments` keeps the departments without employees.',
      'What does `sum` return when every value in the group is NULL?',
    ],
    explanation: text(
      '`LEFT JOIN` keeps every department, but `sum(e.salary)` over only NULLs is NULL, not 0. `coalesce(sum(e.salary), 0)` turns that into 0.',
    ),
  }),
  sql({
    id: 'pg-above-department-average',
    difficulty: 5,
    prompt: text(
      'List the `name` of every employee who earns more than the average salary of their own department. Employees without a department are not included.',
    ),
    ordered: false,
    answer: {
      referenceQuery: `SELECT e.name
FROM employees e
JOIN (
  SELECT department_id, avg(salary) AS avg_salary
  FROM employees
  GROUP BY department_id
) a ON a.department_id = e.department_id
WHERE e.salary > a.avg_salary`,
    },
    hints: [
      'First compute the average salary per department, for example in a subquery or a `WITH` clause.',
      'Then join each employee to their department average and compare.',
    ],
    explanation: text(
      'A subquery (or CTE) computes each department average; joining it back to `employees` on `department_id` lets each row compare its salary with its own department average. A correlated subquery in the `WHERE` clause works too.',
    ),
  }),
  sql({
    id: 'pg-above-department-average-v2',
    family: 'pg-above-department-average',
    difficulty: 5,
    prompt: text(
      'List the `name` of every department whose average salary is above the company-wide average salary (computed over all employees, including those without a department).',
    ),
    ordered: false,
    answer: {
      referenceQuery: `SELECT d.name
FROM departments d
JOIN employees e ON e.department_id = d.id
GROUP BY d.id, d.name
HAVING avg(e.salary) > (SELECT avg(salary) FROM employees)`,
    },
    hints: [
      'Join departments to their employees and group by department to get each average.',
      'Compare each group with the company average from a subquery, in `HAVING`.',
    ],
    explanation: text(
      'Grouping the joined rows by department gives each department average; `HAVING avg(e.salary) > (SELECT avg(salary) FROM employees)` compares it with one company-wide value. The subquery reads the whole table, so employees without a department count toward it.',
    ),
  }),
];
