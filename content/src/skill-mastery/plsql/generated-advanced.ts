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
 * Generated versions of the "BULK COLLECT and FORALL" and "Triggers" output
 * questions. Collections and DML are simulated on the practice rows; the
 * Oracle check runs every version and fails on any difference.
 */

const SALARY_CONDITIONS = CONDITIONS.filter((c) => c.sql.startsWith('salary'));

// ---------------------------------------------------------------- BULK COLLECT and FORALL

export const bulkGenerated: readonly QuestionSource[] = [
  ...plsqlGenerated({
    family: 'plsql-collection-methods',
    difficulty: 4,
    hints: ['DELETE removes elements but keeps the other indexes; COUNT counts what is left.'],
    count: 6,
    exclude: ['3 1 3', '3 4 50'],
    params: (r) => {
      const size = r.int(4, 6);
      const from = r.int(1, size - 1);
      const to = r.chance(0.5) ? from : Math.min(size - 1, from + r.int(1, 2));
      const probe = r.int(1, Math.max(1, from - 1));
      return { size, from, to, probe, step: r.pick([5, 10, 100]) };
    },
    render: ({ size, from, to, probe, step }) => {
      const values = Array.from({ length: size }, (_, i) => (i + 1) * step);
      const left = values.map((_, i) => i + 1).filter((i) => i < from || i > to);
      const first = left[0]!;
      const last = left[left.length - 1]!;
      const next = left.find((i) => i > probe)!;
      const del = from === to ? `v.DELETE(${from});` : `v.DELETE(${from}, ${to});`;
      return {
        code: `DECLARE
  TYPE num_list IS TABLE OF NUMBER;
  v num_list := num_list(${values.join(', ')});
BEGIN
  ${del}
  DBMS_OUTPUT.PUT_LINE(v.COUNT || ' ' || v.FIRST || ' ' || v.NEXT(${probe}) || ' ' || v(v.LAST));
END;
/`,
        output: `${left.length} ${first} ${next} ${values[last - 1]}`,
        why: `${
          from === to
            ? `\`DELETE(${from})\` removes element ${from}`
            : `\`DELETE(${from}, ${to})\` removes elements ${from} ${to === from + 1 ? 'and' : 'to'} ${to}`
        }, leaving ${left.length === 1 ? 'index' : 'indexes'} ${list(left.map(String))}: \`COUNT\` is ${left.length}. The other indexes do not move, so \`FIRST\` is ${first}, ${
          probe >= from
            ? `\`NEXT(${probe})\` works even though element ${probe} is deleted and returns the next index that exists, ${next}`
            : next !== probe + 1
              ? `\`NEXT(${probe})\` skips the gap to ${next}`
              : `\`NEXT(${probe})\` is ${next}`
        }, and \`v(v.LAST)\` is element ${last}, ${values[last - 1]}.`,
        interesting: next !== probe + 1 || first !== 1,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-collection-extend',
    difficulty: 2,
    hints: ['EXTEND adds NULL elements at the end; TRIM removes elements from the end.'],
    count: 5,
    exclude: ['3 7', '2 4500'],
    params: (r) => ({
      initial: Array.from({ length: r.int(0, 2) }, () => r.int(1, 9)),
      extend: r.int(1, 3),
      set: r.int(1, 9),
      trim: r.chance(0.5) ? 1 : 0,
      extendAgain: r.int(1, 2),
    }),
    render: ({ initial, extend, set, trim, extendAgain }) => {
      const v: (number | null)[] = [...initial];
      const steps: string[] = [];
      for (let i = 0; i < extend; i++) v.push(null);
      steps.push(
        `\`EXTEND(${extend})\` adds ${extend} NULL element${extend === 1 ? '' : 's'} (${v.length} in all)`,
      );
      v[v.length - 1] = set;
      steps.push(`\`v(v.LAST)\` sets element ${v.length} to ${set}`);
      for (let i = 0; i < extendAgain; i++) v.push(null);
      steps.push(
        `\`EXTEND(${extendAgain})\` adds ${extendAgain} more NULL${extendAgain === 1 ? '' : 's'}`,
      );
      if (trim) {
        v.pop();
        steps.push('`TRIM` removes the last element');
      }
      const shown = v.map((x) => `[${x === null ? 'null' : x}]`).join('');
      return {
        code: `DECLARE
  TYPE num_list IS TABLE OF NUMBER;
  v num_list := num_list(${initial.join(', ')});
  s VARCHAR2(100);
BEGIN
  v.EXTEND(${extend});
  v(v.LAST) := ${set};
  v.EXTEND(${extendAgain});${trim ? '\n  v.TRIM;' : ''}
  FOR i IN 1..v.COUNT LOOP
    s := s || '[' || NVL(TO_CHAR(v(i)), 'null') || ']';
  END LOOP;
  DBMS_OUTPUT.PUT_LINE(v.COUNT || ' ' || s);
END;
/`,
        output: `${v.length} ${shown}`,
        why: `The list starts with ${initial.length === 0 ? 'no elements' : `${initial.length} element${initial.length === 1 ? '' : 's'}`}. ${steps.join('; ')}. That leaves ${v.length}: ${shown}.`,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-forall',
    difficulty: 3,
    tables: true,
    hints: ['FORALL runs the DML once per element; SQL%ROWCOUNT adds up the rows of all of them.'],
    count: 5,
    exclude: ['2', '3'],
    params: (r) => {
      const ids = Array.from({ length: r.int(2, 4) }, () => r.int(1, 6));
      return { ids, remove: r.chance(0.5), raise: r.int(1, 5) * 100 };
    },
    render: ({ ids, remove, raise }) => {
      const present = new Set(EMPLOYEES.map((e) => e.id));
      const per = ids.map((id) => {
        const hit: number = present.has(id) ? 1 : 0;
        if (remove) present.delete(id);
        return hit;
      });
      const total = per.reduce((a, b) => a + b, 0);
      const dml = remove
        ? 'DELETE FROM employees WHERE id = v_ids(i);'
        : `UPDATE employees SET salary = salary + ${raise} WHERE id = v_ids(i);`;
      const repeats = ids.some((id, i) => ids.indexOf(id) !== i);
      return {
        code: `DECLARE
  TYPE id_list IS TABLE OF NUMBER;
  v_ids id_list := id_list(${ids.join(', ')});
BEGIN
  FORALL i IN 1..v_ids.COUNT
    ${dml}
  DBMS_OUTPUT.PUT_LINE(SQL%ROWCOUNT || ' rows, ' || v_ids.COUNT || ' values');
END;
/`,
        output: `${total} rows, ${ids.length} values`,
        why: `\`FORALL\` runs the ${remove ? '`DELETE`' : '`UPDATE`'} once per id (${ids.join(', ')}), and \`SQL%ROWCOUNT\` is the total of all those runs: ${per.join(' + ')} = ${total}. Employees have ids 1 to 4${
          ids.some((id) => id > 4) ? ', so an id above 4 matches nothing' : ''
        }${
          repeats
            ? remove
              ? ', and a repeated id finds its row already deleted'
              : ', and a repeated id updates its row again'
            : ''
        }.`,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-bulk-rowcount',
    difficulty: 4,
    tables: true,
    hints: ['`SQL%BULK_ROWCOUNT(i)` is the row count of the i-th statement of a FORALL.'],
    count: 5,
    exclude: ['2 1', '0 2'],
    params: (r) => ({
      depts: r.sample([10, 20, 30, 40], r.int(2, 3)),
      remove: r.chance(0.5),
    }),
    render: ({ depts, remove }) => {
      const per = depts.map((d) => EMPLOYEES.filter((e) => e.dept === d).length);
      const total = per.reduce((a, b) => a + b, 0);
      const dml = remove
        ? 'DELETE FROM employees WHERE dept_id = v_depts(i);'
        : 'UPDATE employees SET salary = salary + 1 WHERE dept_id = v_depts(i);';
      return {
        code: `DECLARE
  TYPE id_list IS TABLE OF NUMBER;
  v_depts id_list := id_list(${depts.join(', ')});
BEGIN
  FORALL i IN 1..v_depts.COUNT
    ${dml}
  FOR i IN 1..v_depts.COUNT LOOP
    DBMS_OUTPUT.PUT_LINE(v_depts(i) || ': ' || SQL%BULK_ROWCOUNT(i));
  END LOOP;
  DBMS_OUTPUT.PUT_LINE('total ' || SQL%ROWCOUNT);
END;
/`,
        output: [...depts.map((d, i) => `${d}: ${per[i]}`), `total ${total}`].join('\n'),
        why: `Department 10 has 2 employees, 20 and 30 one each, and 40 none. \`SQL%BULK_ROWCOUNT(i)\` reports each run of the \`FORALL\` separately (${depts
          .map((d, i) => `${d}: ${per[i]}`)
          .join(
            ', ',
          )}), while \`SQL%ROWCOUNT\` is their sum, ${total}. \`PUT_LINE\` is not SQL, so the loop does not reset them.`,
      };
    },
  }),
];

// ---------------------------------------------------------------- Triggers

const AUDIT_TABLE = 'CREATE TABLE audit_log (message VARCHAR2(100));';

/** INITCAP: first letter of each word upper case, the rest lower case. */
const initcap = (s: string) =>
  s
    .toLowerCase()
    .replace(/(^|[^a-z0-9])([a-z])/g, (_, sep: string, c: string) => sep + c.toUpperCase());

interface NameFunction {
  readonly sql: (x: string) => string;
  readonly apply: (s: string) => string;
  readonly words: string;
}

const NAME_FUNCTIONS: readonly NameFunction[] = [
  {
    sql: (x) => `UPPER(${x})`,
    apply: (s) => s.toUpperCase(),
    words: '`UPPER` capitalizes every letter',
  },
  {
    sql: (x) => `INITCAP(${x})`,
    apply: initcap,
    words: '`INITCAP` capitalizes the first letter of each word and lowercases the rest',
  },
  {
    sql: (x) => `TRIM(${x})`,
    apply: (s) => s.trim(),
    words: '`TRIM` removes the spaces at both ends',
  },
  {
    sql: (x) => `LTRIM(${x})`,
    apply: (s) => s.replace(/^ +/, ''),
    words: '`LTRIM` removes only the leading spaces',
  },
  {
    sql: (x) => `RTRIM(${x})`,
    apply: (s) => s.replace(/ +$/, ''),
    words: '`RTRIM` removes only the trailing spaces',
  },
  {
    sql: (x) => `INITCAP(TRIM(${x}))`,
    apply: (s) => initcap(s.trim()),
    words:
      '`TRIM` removes the spaces at both ends, then `INITCAP` capitalizes the first letter of each word',
  },
];

export const triggerGenerated: readonly QuestionSource[] = [
  ...plsqlGenerated({
    family: 'plsql-trigger-level',
    difficulty: 5,
    tables: true,
    hints: [
      'A row trigger fires once per row changed; a statement trigger once per statement, even for zero rows.',
    ],
    count: 6,
    exclude: ['2', '1'],
    params: (r) => {
      const conds = r.sample(SALARY_CONDITIONS, r.int(1, 2));
      return { conds };
    },
    render: ({ conds }) => {
      // Statements run one after the other: each raise can change what the next one matches.
      const salaries = new Map(EMPLOYEES.map((e) => [e.id, e.salary]));
      const per = conds.map((c) => {
        const hit = EMPLOYEES.filter((e) => c.test({ ...e, salary: salaries.get(e.id)! }));
        hit.forEach((e) => salaries.set(e.id, salaries.get(e.id)! + 1));
        return hit.length;
      });
      const rows = per.reduce((a, b) => a + b, 0);
      return {
        code: `${AUDIT_TABLE}

CREATE OR REPLACE TRIGGER salary_row_audit
AFTER UPDATE OF salary ON employees
FOR EACH ROW
BEGIN
  INSERT INTO audit_log VALUES ('row');
END;
/
CREATE OR REPLACE TRIGGER salary_statement_audit
AFTER UPDATE OF salary ON employees
BEGIN
  INSERT INTO audit_log VALUES ('statement');
END;
/
DECLARE
  v_rows       NUMBER;
  v_statements NUMBER;
BEGIN
${conds.map((c) => `  UPDATE employees SET salary = salary + 1 WHERE ${c.sql};`).join('\n')}
  SELECT COUNT(CASE WHEN message = 'row' THEN 1 END),
         COUNT(CASE WHEN message = 'statement' THEN 1 END)
    INTO v_rows, v_statements FROM audit_log;
  DBMS_OUTPUT.PUT_LINE('row: ' || v_rows || ', statement: ' || v_statements);
END;
/`,
        output: `row: ${rows}, statement: ${conds.length}`,
        why: `${conds
          .map((c, i) => `\`WHERE ${c.sql}\` changes ${per[i]} row${per[i] === 1 ? '' : 's'}`)
          .join(
            ', and ',
          )}. The row trigger fires once per changed row (${rows}); the statement trigger once per \`UPDATE\` (${conds.length})${
          per.includes(0) ? ', even for an `UPDATE` that changes no row' : ''
        }.`,
        interesting: rows !== conds.length,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-trigger-when',
    difficulty: 4,
    tables: true,
    hints: ['A WHEN clause decides per row whether the trigger body runs.'],
    count: 6,
    exclude: ['1', '2'],
    params: (r) => ({
      threshold: r.pick([3500, 4000, 4500, 4800, 5000]),
      raise: r.int(0, 6) * 100,
      cond: r.chance(0.5) ? r.pick(CONDITIONS) : undefined,
    }),
    render: ({ threshold, raise, cond }) => {
      const changed = EMPLOYEES.filter((e) => !cond || cond.test(e));
      const logged = changed
        .filter((e) => e.salary + raise > threshold)
        .map((e) => e.name)
        .sort();
      const where = cond ? ` WHERE ${cond.sql}` : '';
      return {
        code: `${AUDIT_TABLE}

CREATE OR REPLACE TRIGGER audit_high_salaries
AFTER UPDATE OF salary ON employees
FOR EACH ROW
WHEN (NEW.salary > ${threshold})
BEGIN
  INSERT INTO audit_log VALUES (:NEW.name);
END;
/
DECLARE
  v_count NUMBER;
  v_names VARCHAR2(100);
BEGIN
  UPDATE employees SET salary = salary + ${raise}${where};
  SELECT COUNT(*), LISTAGG(message, ',') WITHIN GROUP (ORDER BY message)
    INTO v_count, v_names FROM audit_log;
  DBMS_OUTPUT.PUT_LINE(v_count || ': ' || NVL(v_names, '-'));
END;
/`,
        output: `${logged.length}: ${logged.length ? logged.join(',') : '-'}`,
        why: `The \`UPDATE\` changes ${cond ? `the rows matching \`${cond.sql}\`: ` : 'every row: '}${names(changed)}, ${raise === 0 ? 'with the same salary' : `each now earning ${raise} more`}. The trigger body runs only for rows whose new salary is above ${threshold}: ${
          logged.length ? list(logged) : 'none'
        }. ${raise === 0 ? 'Adding 0 still counts as an update, so the trigger is checked for every changed row. ' : ''}\`WHEN\` uses \`NEW\` without the colon.`,
        interesting: changed.length > 0 && logged.length < changed.length,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-trigger-before',
    difficulty: 4,
    tables: true,
    hints: ['A BEFORE row trigger can change :NEW before the row is written.'],
    count: 5,
    exclude: ['5000', '9850'],
    params: (r) => ({
      capPercent: r.pick([5, 10, 20]),
      raise: r.int(1, 12) * 50,
      cond: r.pick(CONDITIONS),
    }),
    render: ({ capPercent, raise, cond }) => {
      const rows = EMPLOYEES.filter(cond.test).sort((a, b) => a.id - b.id);
      const after = (e: Employee) =>
        Math.min(e.salary + raise, (e.salary * (100 + capPercent)) / 100);
      const capped = rows.filter((e) => e.salary + raise > after(e));
      const factor = oraNum(1 + capPercent / 100);
      return {
        code: `CREATE OR REPLACE TRIGGER cap_raise
BEFORE UPDATE OF salary ON employees
FOR EACH ROW
BEGIN
  IF :NEW.salary > :OLD.salary * ${factor} THEN
    :NEW.salary := :OLD.salary * ${factor};
  END IF;
END;
/
BEGIN
  UPDATE employees SET salary = salary + ${raise} WHERE ${cond.sql};
  FOR r IN (SELECT name, salary FROM employees WHERE id IN (${rows.map((e) => e.id).join(', ')}) ORDER BY id) LOOP
    DBMS_OUTPUT.PUT_LINE(r.name || ' ' || r.salary);
  END LOOP;
END;
/`,
        output: rows.map((e) => `${e.name} ${oraNum(after(e))}`).join('\n'),
        why: `The \`UPDATE\` asks for ${raise} more for ${names(rows)}. The trigger caps each new salary at the old one × ${factor} (a ${capPercent}% raise)${
          capped.length
            ? `, so ${list(capped.map((e) => `${e.name} gets ${oraNum(after(e))} instead of ${e.salary + raise}`))}`
            : ''
        }${
          capped.length < rows.length
            ? `; ${list(rows.filter((e) => !capped.includes(e)).map((e) => `${e.name}'s ${e.salary + raise}`))} stay${rows.length - capped.length === 1 ? 's' : ''} within the cap`
            : ''
        }.`,
        // With several rows, mix capped and uncapped ones.
        interesting: capped.length > 0 && (rows.length === 1 || capped.length < rows.length),
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-trigger-normalize',
    difficulty: 2,
    tables: true,
    hints: ['A BEFORE trigger can change :NEW.'],
    count: 5,
    exclude: ['BARBARA', '[Edsger] 6'],
    params: (r) => {
      const word = r.pick(['barbara', 'eDSGER', 'mary ann', 'KEN', 'grace hopper', 'jean-luc']);
      const pad = r.pick(['', ' ', '  ']);
      const tail = r.pick(['', ' ', '   ']);
      return { input: `${pad}${word}${tail}`, fn: r.pick(NAME_FUNCTIONS) };
    },
    render: ({ input, fn }) => {
      const stored = fn.apply(input);
      return {
        code: `CREATE OR REPLACE TRIGGER employees_name_fix
BEFORE INSERT ON employees
FOR EACH ROW
BEGIN
  :NEW.name := ${fn.sql(':NEW.name')};
END;
/
DECLARE
  v_name employees.name%TYPE;
BEGIN
  INSERT INTO employees VALUES (5, '${input}', 20, 4200);
  SELECT name INTO v_name FROM employees WHERE id = 5;
  DBMS_OUTPUT.PUT_LINE('[' || v_name || '] ' || LENGTH(v_name));
END;
/`,
        output: `[${stored}] ${stored.length}`,
        why: `The \`BEFORE INSERT\` trigger rewrites \`:NEW.name\` before the row is written: ${fn.words}, so '${input}' is stored as '${stored}' (${stored.length} characters).`,
        interesting: stored !== input,
      };
    },
  }),
];
