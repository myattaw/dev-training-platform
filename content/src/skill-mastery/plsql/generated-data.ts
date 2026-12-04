import type { QuestionSource } from '@pracstack/content-model';
import {
  CONDITIONS,
  EMPLOYEES,
  type Employee,
  list,
  names,
  oraNum,
  plsqlGenerated,
} from './generated-support';

/**
 * Generated versions of the "Cursors and %ROWTYPE" and "Exceptions" output
 * questions. Queries are evaluated on the practice rows in JavaScript; the
 * Oracle check runs every version and fails on any difference.
 */

interface Ordering {
  readonly sql: string;
  readonly words: string;
  readonly compare: (a: Employee, b: Employee) => number;
}

const ORDERINGS: readonly Ordering[] = [
  { sql: 'salary DESC', words: 'highest salary first', compare: (a, b) => b.salary - a.salary },
  { sql: 'salary', words: 'lowest salary first', compare: (a, b) => a.salary - b.salary },
  { sql: 'name', words: 'by name', compare: (a, b) => (a.name < b.name ? -1 : 1) },
  { sql: 'id DESC', words: 'highest id first', compare: (a, b) => b.id - a.id },
];

const query = (cond: (typeof CONDITIONS)[number], order: Ordering) =>
  EMPLOYEES.filter(cond.test).sort(order.compare);

// ---------------------------------------------------------------- Cursors

export const cursorGenerated: readonly QuestionSource[] = [
  ...plsqlGenerated({
    family: 'plsql-cursor-for-loop',
    difficulty: 1,
    tables: true,
    hints: ['A cursor FOR loop opens, fetches and closes for you.'],
    count: 6,
    exclude: ['Ada\nLinus', 'Ada 5000\nGrace 4500'],
    params: (r) => {
      const cond = r.pick(CONDITIONS);
      const order = r.pick(ORDERINGS);
      const rows = query(cond, order);
      return rows.length >= 2 ? { cond, order, rows } : undefined;
    },
    render: ({ cond, order, rows }) => ({
      code: `BEGIN
  FOR r IN (SELECT name, salary FROM employees
            WHERE ${cond.sql} ORDER BY ${order.sql}) LOOP
    DBMS_OUTPUT.PUT_LINE(r.name || ' ' || r.salary);
  END LOOP;
END;
/`,
      output: rows.map((e) => `${e.name} ${e.salary}`).join('\n'),
      why: `\`${cond.sql}\` matches ${names(rows)}, and \`ORDER BY ${order.sql}\` lists them ${order.words}. The loop runs once per row, with \`r\` holding the current row; opening, fetching and closing the cursor happen automatically.`,
    }),
  }),
  ...plsqlGenerated({
    family: 'plsql-sql-rowcount',
    difficulty: 2,
    tables: true,
    hints: ['`SQL%ROWCOUNT` is the number of rows the last SQL statement affected.'],
    count: 5,
    exclude: ['2 rows updated', '2 rows deleted'],
    params: (r) => ({ cond: r.pick(CONDITIONS), remove: r.chance(0.5), raise: r.int(1, 9) * 50 }),
    render: ({ cond, remove, raise }) => {
      const rows = EMPLOYEES.filter(cond.test);
      const n = rows.length;
      return {
        code: remove
          ? `BEGIN
  DELETE FROM employees WHERE ${cond.sql};
  DBMS_OUTPUT.PUT_LINE(SQL%ROWCOUNT || ' rows deleted');
END;
/`
          : `BEGIN
  UPDATE employees SET salary = salary + ${raise} WHERE ${cond.sql};
  DBMS_OUTPUT.PUT_LINE(SQL%ROWCOUNT || ' rows updated');
END;
/`,
        output: `${n} rows ${remove ? 'deleted' : 'updated'}`,
        why:
          n === 0
            ? `No employee matches \`${cond.sql}\`, so the ${remove ? '`DELETE`' : '`UPDATE`'} changes nothing. That is not an error: \`SQL%ROWCOUNT\` is simply 0.`
            : `\`${cond.sql}\` matches ${names(rows)}, so the ${remove ? '`DELETE`' : '`UPDATE`'} changes ${n} row${n === 1 ? '' : 's'}. \`SQL%ROWCOUNT\` reads the implicit cursor of the most recent SQL statement.`,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-exit-placement',
    difficulty: 4,
    tables: true,
    hints: ['After a failed FETCH the variable still holds the previous row.'],
    count: 5,
    exclude: ['Ada\nLinus\nLinus', '9000'],
    params: (r) => {
      const cond = r.pick(CONDITIONS);
      const order = r.pick(ORDERINGS);
      const rows = query(cond, order);
      return rows.length >= 1 ? { cond, order, rows, total: r.chance(0.4) } : undefined;
    },
    render: ({ cond, order, rows, total }) => {
      const last = rows[rows.length - 1]!;
      if (total) {
        const sum = rows.reduce((a, e) => a + e.salary, 0);
        return {
          code: `DECLARE
  CURSOR c IS SELECT salary FROM employees WHERE ${cond.sql} ORDER BY ${order.sql};
  v_salary employees.salary%TYPE;
  v_total  NUMBER := 0;
BEGIN
  OPEN c;
  LOOP
    FETCH c INTO v_salary;
    v_total := v_total + v_salary;
    EXIT WHEN c%NOTFOUND;
  END LOOP;
  CLOSE c;
  DBMS_OUTPUT.PUT_LINE(v_total);
END;
/`,
          output: String(sum + last.salary),
          why: `\`${cond.sql}\` matches ${names(rows)}: ${sum} in total. Ordered ${order.words}, the last row fetched is ${last.name}'s. The extra \`FETCH\` finds no row but leaves \`v_salary\` at ${last.salary}, and it is added again before the \`EXIT\` check: ${sum} + ${last.salary} = ${sum + last.salary}. Put \`EXIT WHEN c%NOTFOUND\` right after the \`FETCH\`.`,
        };
      }
      return {
        code: `DECLARE
  CURSOR c IS SELECT name FROM employees WHERE ${cond.sql} ORDER BY ${order.sql};
  v_name employees.name%TYPE;
BEGIN
  OPEN c;
  LOOP
    FETCH c INTO v_name;
    DBMS_OUTPUT.PUT_LINE(v_name);
    EXIT WHEN c%NOTFOUND;
  END LOOP;
  CLOSE c;
END;
/`,
        output: [...rows.map((e) => e.name), last.name].join('\n'),
        why: `The cursor returns ${list(rows.map((e) => e.name))} (${order.words}). The next \`FETCH\` finds no row and leaves \`v_name\` unchanged, so ${last.name} is printed again before the \`EXIT\` check. Put \`EXIT WHEN c%NOTFOUND\` right after the \`FETCH\`.`,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-cursor-rowcount',
    difficulty: 4,
    tables: true,
    hints: ['`%ROWCOUNT` counts the rows fetched so far.'],
    count: 5,
    exclude: ['4', '1 Ada\n2 Grace\n3 Linus'],
    params: (r) => {
      const cond = r.pick(CONDITIONS);
      const order = r.pick(ORDERINGS);
      const rows = query(cond, order);
      return rows.length >= 2 ? { cond, order, rows, stop: r.int(2, 3) } : undefined;
    },
    render: ({ cond, order, rows, stop }) => {
      const printed = rows.slice(0, stop);
      const early = stop < rows.length;
      return {
        code: `DECLARE
  CURSOR c IS SELECT name FROM employees WHERE ${cond.sql} ORDER BY ${order.sql};
BEGIN
  FOR r IN c LOOP
    DBMS_OUTPUT.PUT_LINE(c%ROWCOUNT || ' ' || r.name);
    EXIT WHEN c%ROWCOUNT = ${stop};
  END LOOP;
END;
/`,
        output: printed.map((e, i) => `${i + 1} ${e.name}`).join('\n'),
        why: `The cursor returns ${list(rows.map((e) => e.name))} (${order.words}). Inside the loop \`c%ROWCOUNT\` is the number of rows fetched so far, 1 for the first row. ${
          early
            ? `After row ${stop}, \`EXIT WHEN c%ROWCOUNT = ${stop}\` leaves the loop.`
            : `The cursor runs out after ${rows.length} rows, so \`c%ROWCOUNT\` never reaches ${stop}: the \`EXIT\` never fires and the loop simply ends.`
        }`,
        interesting: stop !== rows.length,
      };
    },
  }),
];

// ---------------------------------------------------------------- Exceptions

/** A statement that fails inside a block, with its exception name and SQLCODE. */
const FAILURES = [
  {
    code: 'v := 1 / 0;',
    name: 'ZERO_DIVIDE',
    sqlcode: -1476,
    what: '`1 / 0` raises `ZERO_DIVIDE`',
  },
  {
    code: 'SELECT 1 INTO v FROM dual WHERE 1 = 0;',
    name: 'NO_DATA_FOUND',
    sqlcode: 100,
    what: 'the `SELECT … INTO` finds no row and raises `NO_DATA_FOUND`',
  },
  {
    code: "v_code := 'ABCD';",
    name: 'VALUE_ERROR',
    sqlcode: -6502,
    what: "`'ABCD'` does not fit in `VARCHAR2(3)`, which raises `VALUE_ERROR`",
  },
] as const;

export const exceptionGenerated: readonly QuestionSource[] = [
  ...plsqlGenerated({
    family: 'plsql-zero-divide',
    difficulty: 2,
    hints: ['Dividing by zero raises a predefined exception.'],
    count: 6,
    exclude: ['Cannot divide by zero', '3\n6\nstopped at zero'],
    params: (r) => {
      const high = r.int(2, 5);
      const k = r.pick([12, 24, 30, 60, 120]);
      const zero = r.chance(0.8) ? r.int(0, high - 1) : r.int(-3, -1);
      // Every quotient must end after a few decimals (no 12 / 7).
      for (let i = high; i >= 0 && i !== zero; i--)
        if ((k * 1000) % (i - zero) !== 0) return undefined;
      return { k, high, zero };
    },
    render: ({ k, high, zero }) => {
      const lines: string[] = [];
      let failed = false;
      for (let i = high; i >= 0; i--) {
        if (i - zero === 0) {
          failed = true;
          break;
        }
        lines.push(oraNum(k / (i - zero)));
      }
      const divisor = zero === 0 ? 'i' : `(i - ${zero})`;
      const shownDivisor = zero < 0 ? `(i + ${-zero})` : divisor;
      return {
        code: `BEGIN
  FOR i IN REVERSE 0..${high} LOOP
    DBMS_OUTPUT.PUT_LINE(${k} / ${shownDivisor});
  END LOOP;
  DBMS_OUTPUT.PUT_LINE('loop finished');
EXCEPTION
  WHEN ZERO_DIVIDE THEN
    DBMS_OUTPUT.PUT_LINE('stopped at zero');
END;
/`,
        output: [...lines, failed ? 'stopped at zero' : 'loop finished'].join('\n'),
        why: failed
          ? `The loop counts ${high} down to 0. ${
              lines.length === 0
                ? 'The very first division'
                : `${lines.length === 1 ? 'The first division prints' : `The first ${lines.length} divisions print`} ${list(lines)}; then the division`
            } at i = ${zero} divides by zero and raises \`ZERO_DIVIDE\`. Control leaves the loop for the handler, so loop finished never prints; the lines printed before the error stay.`
          : `The loop counts ${high} down to 0, and ${shownDivisor} is never 0 (it ends at ${-zero}), so no exception is raised: all ${lines.length} divisions print, then loop finished.`,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-no-data-found',
    difficulty: 1,
    tables: true,
    hints: ['A handler in the EXCEPTION section catches the named error.'],
    count: 6,
    exclude: ['Not found', 'Looking up Bob\nNo such employee'],
    params: (r) => {
      const cond = r.pick([
        ...[1, 2, 3, 4, 5, 7, 9].map((id) => ({
          sql: `id = ${id}`,
          test: (e: Employee) => e.id === id,
        })),
        ...CONDITIONS,
      ]);
      return { cond, column: r.pick(['name', 'salary'] as const) };
    },
    render: ({ cond, column }) => {
      const rows = EMPLOYEES.filter(cond.test);
      const value = rows.length === 1 ? String(rows[0]![column]) : '';
      const output =
        rows.length === 1
          ? `Found ${value}`
          : rows.length === 0
            ? 'No such employee'
            : 'Several employees';
      return {
        code: `DECLARE
  v_value VARCHAR2(30);
BEGIN
  SELECT ${column} INTO v_value FROM employees WHERE ${cond.sql};
  DBMS_OUTPUT.PUT_LINE('Found ' || v_value);
EXCEPTION
  WHEN TOO_MANY_ROWS THEN
    DBMS_OUTPUT.PUT_LINE('Several employees');
  WHEN NO_DATA_FOUND THEN
    DBMS_OUTPUT.PUT_LINE('No such employee');
END;
/`,
        output,
        why:
          rows.length === 1
            ? `Exactly one row matches \`${cond.sql}\` (${rows[0]!.name}), so \`SELECT … INTO\` succeeds and no handler runs.`
            : rows.length === 0
              ? `No employee matches \`${cond.sql}\`, so \`SELECT … INTO\` raises \`NO_DATA_FOUND\`. Control jumps to that handler; the line after the \`SELECT\` never runs.`
              : `\`${cond.sql}\` matches ${rows.length} employees (${list(rows.map((e) => e.name))}), so \`SELECT … INTO\` raises \`TOO_MANY_ROWS\`: it needs exactly one row.`,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-raise-application-error',
    difficulty: 3,
    hints: ['`RAISE_APPLICATION_ERROR` raises an error with your own number (-20000 to -20999).'],
    count: 6,
    exclude: ['-20001', 'ORA-20002: Department is closed'],
    params: (r) => ({
      code: -r.int(20000, 20999),
      message: r.pick([
        'Salary too high',
        'Stock is empty',
        'Order already shipped',
        'Invalid discount',
        'Account is locked',
        'Budget exceeded',
      ]),
      show: r.pick(['sqlcode', 'sqlerrm', 'both'] as const),
    }),
    render: ({ code, message, show }) => {
      const errm = `ORA-${-code}: ${message}`;
      const lines =
        show === 'sqlcode' ? [String(code)] : show === 'sqlerrm' ? [errm] : [String(code), errm];
      const calls =
        show === 'sqlcode'
          ? ['SQLCODE']
          : show === 'sqlerrm'
            ? ['SQLERRM']
            : ['SQLCODE', 'SQLERRM'];
      return {
        code: `BEGIN
  RAISE_APPLICATION_ERROR(${code}, '${message}');
  DBMS_OUTPUT.PUT_LINE('not reached');
EXCEPTION
  WHEN OTHERS THEN
${calls.map((c) => `    DBMS_OUTPUT.PUT_LINE(${c});`).join('\n')}
END;
/`,
        output: lines.join('\n'),
        why: `\`RAISE_APPLICATION_ERROR\` raises a real error with your number and message, so the next line never runs and \`WHEN OTHERS\` catches it. ${
          show === 'sqlerrm'
            ? `\`SQLERRM\` is the message, prefixed with the code as ORA-${-code}`
            : show === 'sqlcode'
              ? `\`SQLCODE\` is the error number, ${code}`
              : `\`SQLCODE\` is the error number, ${code}, and \`SQLERRM\` the message prefixed with the code as ORA-${-code}`
        }.`,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-exception-propagation',
    difficulty: 4,
    hints: [
      'An unhandled exception leaves the block and looks for a handler in the enclosing one.',
    ],
    count: 6,
    exclude: ['outer handler', 'handled inside\ncontinues'],
    params: (r) => ({
      failure: r.pick(FAILURES),
      inner: r.pick(['none', 'match', 'other', 'others'] as const),
      before: r.int(0, 2),
    }),
    render: ({ failure, inner, before }) => {
      const otherName = failure.name === 'NO_DATA_FOUND' ? 'ZERO_DIVIDE' : 'NO_DATA_FOUND';
      const handlerName =
        inner === 'match' ? failure.name : inner === 'other' ? otherName : 'OTHERS';
      const caught = inner === 'match' || inner === 'others';
      const steps = Array.from({ length: before }, (_, i) => `step ${i + 1}`);
      const output = [
        ...steps,
        ...(caught
          ? [`inner: ${failure.sqlcode}`, 'after inner block']
          : [`outer: ${failure.sqlcode}`]),
      ];
      const innerHandler =
        inner === 'none'
          ? ''
          : `
  EXCEPTION
    WHEN ${handlerName} THEN
      DBMS_OUTPUT.PUT_LINE('inner: ' || SQLCODE);`;
      return {
        code: `DECLARE
  v      NUMBER;
  v_code VARCHAR2(3);
BEGIN
  BEGIN
${steps.map((s) => `    DBMS_OUTPUT.PUT_LINE('${s}');`).join('\n')}${before ? '\n' : ''}    ${failure.code}
    DBMS_OUTPUT.PUT_LINE('inner done');${innerHandler}
  END;
  DBMS_OUTPUT.PUT_LINE('after inner block');
EXCEPTION
  WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE('outer: ' || SQLCODE);
END;
/`,
        output: output.join('\n'),
        why: `${before ? `${list(steps)} print${before === 1 ? 's' : ''} first; then ` : ''}${failure.what} (SQLCODE ${failure.sqlcode}), so inner done never prints. ${
          caught
            ? `The inner \`WHEN ${handlerName}\` handler catches it, the inner block ends normally, and the outer block carries on with after inner block.`
            : `${inner === 'none' ? 'The inner block has no handler' : `The inner block only handles \`${otherName}\``}, so the exception propagates to the outer block, skipping after inner block, and \`WHEN OTHERS\` there prints it.`
        }`,
      };
    },
  }),
];
