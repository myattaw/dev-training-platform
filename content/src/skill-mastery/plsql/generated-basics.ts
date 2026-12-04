import type { QuestionSource } from '@pracstack/content-model';
import {
  CONDITIONS,
  EMPLOYEES,
  list,
  names,
  oraNum,
  oraRound,
  oraTrunc,
  plsqlGenerated,
} from './generated-support';

/**
 * Generated versions of the "Blocks and variables" and "Conditions and loops"
 * output questions. Each `render` follows the PL/SQL semantics step by step;
 * the Oracle check runs every version and fails on any difference.
 */

const FULL_NAMES = [
  ['Ada', 'Lovelace'],
  ['Grace', 'Hopper'],
  ['Alan', 'Turing'],
  ['Linus', 'Torvalds'],
  ['Barbara', 'Liskov'],
  ['Edsger', 'Dijkstra'],
] as const;

// ---------------------------------------------------------------- Blocks and variables

export const blockGenerated: readonly QuestionSource[] = [
  ...plsqlGenerated({
    family: 'plsql-block-assign',
    difficulty: 1,
    hints: ['`:=` assigns; `||` joins text.'],
    count: 6,
    exclude: ['Count: 6', 'Total: 15'],
    params: (r) => ({
      label: r.pick(['Total', 'Score', 'Points', 'Stock', 'Level', 'Seats']),
      start: r.int(2, 9),
      times: r.int(2, 5),
      plus: r.int(1, 12),
      addFirst: r.chance(0.5),
    }),
    render: ({ label, start, times, plus, addFirst }) => {
      const middle = addFirst ? start + plus : start * times;
      const result = addFirst ? middle * times : middle + plus;
      const steps = addFirst
        ? [`v_value := v_value + ${plus};`, `v_value := v_value * ${times};`]
        : [`v_value := v_value * ${times};`, `v_value := v_value + ${plus};`];
      return {
        code: `DECLARE
  v_value NUMBER := ${start};
  v_label VARCHAR2(20) := '${label}';
BEGIN
  ${steps.join('\n  ')}
  v_label := v_label || ': ';
  DBMS_OUTPUT.PUT_LINE(v_label || v_value);
END;
/`,
        output: `${label}: ${result}`,
        why: `Each \`:=\` replaces the old value: \`v_value\` goes from ${start} to ${
          addFirst ? `${start} + ${plus} = ${middle}` : `${start} × ${times} = ${middle}`
        }, then ${
          addFirst ? `${middle} × ${times} = ${result}` : `${middle} + ${plus} = ${result}`
        }. \`v_label\` becomes "${label}: " (with the trailing space), and \`||\` converts the number to text and joins them.`,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-block-null-concat',
    difficulty: 2,
    hints: ['A variable without a default value starts as NULL.'],
    count: 6,
    exclude: ['Hi !', '[]'],
    params: (r) => ({
      who: r.pick(FULL_NAMES),
      sep: r.pick(['-', '/', '.', '_']),
      base: r.int(2, 9) * 100,
      fallback: r.pick([0, 10, 25, 50, 100]),
      times: r.chance(0.3),
    }),
    render: ({ who, sep, base, fallback, times }) => {
      const op = times ? '*' : '+';
      const fb = times ? Math.max(1, fallback / 10) : fallback;
      const withNvl = times ? base * fb : base + fb;
      return {
        code: `DECLARE
  v_first  VARCHAR2(20) := '${who[0]}';
  v_middle VARCHAR2(20);
  v_last   VARCHAR2(20) := '${who[1]}';
  v_base   NUMBER := ${base};
  v_bonus  NUMBER;
BEGIN
  DBMS_OUTPUT.PUT_LINE(v_first || '${sep}' || v_middle || '${sep}' || v_last);
  DBMS_OUTPUT.PUT_LINE('[' || (v_base ${op} v_bonus) || '] [' || (v_base ${op} NVL(v_bonus, ${fb})) || ']');
END;
/`,
        output: `${who[0]}${sep}${sep}${who[1]}\n[] [${withNvl}]`,
        why: `\`v_middle\` and \`v_bonus\` were never assigned, so both are NULL. In Oracle \`||\` treats NULL as an empty string, so the two separators end up side by side. Arithmetic is different: \`${base} ${op} NULL\` is NULL, which \`||\` then adds as nothing, so the first brackets stay empty. \`NVL(v_bonus, ${fb})\` replaces the NULL, giving ${base} ${op === '*' ? '×' : '+'} ${fb} = ${withNvl}.`,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-aggregate-into',
    difficulty: 5,
    tables: true,
    hints: ['An aggregate without GROUP BY always returns exactly one row.'],
    count: 6,
    exclude: ['0', 'Employees: 0'],
    params: (r) => {
      const cond = r.pick(CONDITIONS);
      const rows = EMPLOYEES.filter(cond.test);
      // Half the versions match nothing: that is where the trap is.
      if ((rows.length === 0) !== r.chance(0.5)) return undefined;
      const agg = r.pick(['COUNT(*)', 'SUM', 'MAX', 'MIN', 'AVG'] as const);
      // AVG must end after a few decimals (Oracle would print 38 digits of 3833.33…).
      const sum = rows.reduce((a, e) => a + e.salary, 0);
      if (agg === 'AVG' && rows.length > 0 && (sum * 100) % rows.length !== 0) return undefined;
      return { cond, rows, agg };
    },
    render: ({ cond, rows, agg }) => {
      const salaries = rows.map((e) => e.salary);
      const value =
        agg === 'COUNT(*)'
          ? rows.length
          : rows.length === 0
            ? null
            : agg === 'SUM'
              ? salaries.reduce((a, b) => a + b, 0)
              : agg === 'MAX'
                ? Math.max(...salaries)
                : agg === 'MIN'
                  ? Math.min(...salaries)
                  : salaries.reduce((a, b) => a + b, 0) / rows.length;
      const expr = agg === 'COUNT(*)' ? agg : `${agg}(salary)`;
      const shown = value === null ? 'NULL' : oraNum(value);
      const matched =
        rows.length === 0
          ? `No employee matches \`${cond.sql}\`, but an aggregate without \`GROUP BY\` still returns exactly one row, so there is no \`NO_DATA_FOUND\`.`
          : `\`${cond.sql}\` matches ${names(rows)}.`;
      const result =
        value === null
          ? ` \`${expr}\` of no rows is NULL (only \`COUNT\` gives 0), and \`NVL(TO_CHAR(...), 'NULL')\` shows it as NULL.`
          : rows.length === 0
            ? ' `COUNT(*)` of no rows is 0, not NULL.'
            : ` \`${expr}\` gives ${shown}.`;
      return {
        code: `DECLARE
  v_result NUMBER;
BEGIN
  SELECT ${expr} INTO v_result FROM employees WHERE ${cond.sql};
  DBMS_OUTPUT.PUT_LINE('Result: ' || NVL(TO_CHAR(v_result), 'NULL'));
END;
/`,
        output: `Result: ${shown}`,
        why: matched + result,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-number-precision',
    difficulty: 4,
    hints: ['`NUMBER(p, s)` keeps s digits after the decimal point.'],
    count: 6,
    exclude: ['123.46', '13\n2.3'],
    params: (r) => {
      const scale = r.int(0, 2);
      const thousandths = (r.chance(0.3) ? 0 : r.int(1, 99)) * 1000 + r.int(1, 999);
      const value = ((r.chance(0.25) ? -1 : 1) * thousandths) / 1000;
      return { scale, value };
    },
    render: ({ scale, value }) => {
      const stored = oraRound(value, scale);
      const cut = oraTrunc(value, scale);
      const literal = String(value);
      return {
        code: `DECLARE
  v_stored NUMBER(7, ${scale}) := ${literal};
BEGIN
  DBMS_OUTPUT.PUT_LINE(v_stored);
  DBMS_OUTPUT.PUT_LINE(TRUNC(${literal}, ${scale}));
END;
/`,
        output: `${oraNum(stored)}\n${oraNum(cut)}`,
        why: `\`NUMBER(7, ${scale})\` keeps ${scale === 0 ? 'no decimals' : `${scale} decimal${scale === 1 ? '' : 's'}`}, and assigning ${literal} rounds it (halves away from zero) to ${oraNum(stored)}. \`TRUNC\` cuts the extra digits instead, giving ${oraNum(cut)}.${
          Math.abs(stored) < 1 || Math.abs(cut) < 1
            ? ' Oracle prints numbers between -1 and 1 without the leading zero.'
            : ''
        }`,
        interesting: stored !== cut,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-empty-string',
    difficulty: 5,
    hints: ["Oracle's rule for zero-length strings."],
    count: 5,
    exclude: ['empty string is NULL', 'not equal'],
    params: (r) => {
      const values = ['', '', 'ab', 'x', ' ', 'Ora'] as const;
      const a = r.pick(values);
      const b = r.pick(values);
      return a === '' || b === '' ? { a, b } : undefined;
    },
    render: ({ a, b }) => {
      const nul = (s: string) => s === '';
      const len = (s: string) => (nul(s) ? 'NULL' : String(s.length));
      const verdict = nul(a) || nul(b) ? 'unknown' : a === b ? 'equal' : 'different';
      const describe = (name: string, s: string) =>
        nul(s)
          ? `\`${name}\` is '', which Oracle stores as NULL`
          : s === ' '
            ? `\`${name}\` is a single space, which is not NULL (length 1)`
            : `\`${name}\` is '${s}'`;
      return {
        code: `DECLARE
  v_a VARCHAR2(10) := '${a}';
  v_b VARCHAR2(10) := '${b}';
BEGIN
  DBMS_OUTPUT.PUT_LINE('[' || v_a || v_b || ']');
  DBMS_OUTPUT.PUT_LINE(NVL(TO_CHAR(LENGTH(v_a)), 'NULL') || ' ' || NVL(TO_CHAR(LENGTH(v_b)), 'NULL'));
  IF v_a = v_b THEN
    DBMS_OUTPUT.PUT_LINE('equal');
  ELSIF v_a <> v_b THEN
    DBMS_OUTPUT.PUT_LINE('different');
  ELSE
    DBMS_OUTPUT.PUT_LINE('unknown');
  END IF;
END;
/`,
        output: `[${a}${b}]\n${len(a)} ${len(b)}\n${verdict}`,
        why: `${describe('v_a', a)}; ${describe('v_b', b)}. \`||\` skips NULLs, \`LENGTH\` of NULL is NULL (not 0), and ${
          verdict === 'unknown'
            ? 'any comparison with NULL is unknown, so neither `=` nor `<>` is true and the `ELSE` branch runs'
            : `the comparison is ${verdict === 'equal' ? 'true' : 'false'}`
        }.`,
      };
    },
  }),
];

// ---------------------------------------------------------------- Conditions and loops

export const controlGenerated: readonly QuestionSource[] = [
  ...plsqlGenerated({
    family: 'plsql-while-loop',
    difficulty: 3,
    hints: ['The condition is checked before each iteration.'],
    count: 6,
    exclude: ['27', '6.25'],
    params: (r) =>
      r.chance(0.6)
        ? { grow: true, start: r.int(1, 5), factor: r.int(2, 4), limit: r.int(10, 90) }
        : {
            grow: false,
            start: r.pick([36, 50, 80, 100, 120, 200]),
            factor: 2,
            limit: r.int(4, 20),
          },
    render: ({ grow, start, factor, limit }) => {
      const values = [start];
      let v = start;
      while (grow ? v < limit : v > limit) {
        v = grow ? v * factor : v / factor;
        values.push(v);
      }
      const steps = values.length - 1;
      const op = grow ? `v * ${factor}` : `v / ${factor}`;
      const cond = grow ? `v < ${limit}` : `v > ${limit}`;
      const last = values[values.length - 2];
      return {
        code: `DECLARE
  v NUMBER := ${start};
  n NUMBER := 0;
BEGIN
  WHILE ${cond} LOOP
    v := ${op};
    n := n + 1;
  END LOOP;
  DBMS_OUTPUT.PUT_LINE(v || ' after ' || n || ' steps');
END;
/`,
        output: `${oraNum(v)} after ${steps} steps`,
        why:
          steps === 0
            ? `The condition \`${cond}\` is false for the start value ${start}, so the body never runs: v stays ${start} and n stays 0.`
            : `v goes ${values.map(oraNum).join(', ')}. At ${oraNum(last!)} the condition \`${cond}\` is still true, so the body runs once more; at ${oraNum(v)} it is false and the loop ends after ${steps} steps.${
                Number.isInteger(v) ? '' : ' `NUMBER` keeps the decimals.'
              }`,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-continue',
    difficulty: 4,
    hints: ['`CONTINUE WHEN` skips the rest of this iteration.'],
    count: 6,
    exclude: ['9', '1245'],
    params: (r) => ({ n: r.int(5, 9), k: r.int(2, 4), digits: r.chance(0.5) }),
    render: ({ n, k, digits }) => {
      const kept = Array.from({ length: n }, (_, i) => i + 1).filter((i) => i % k !== 0);
      const skipped = Array.from({ length: n }, (_, i) => i + 1).filter((i) => i % k === 0);
      const result = digits ? kept.join('') : String(kept.reduce((a, b) => a + b, 0));
      return {
        code: digits
          ? `DECLARE
  v_digits VARCHAR2(20);
BEGIN
  FOR i IN 1..${n} LOOP
    CONTINUE WHEN MOD(i, ${k}) = 0;
    v_digits := v_digits || i;
  END LOOP;
  DBMS_OUTPUT.PUT_LINE(v_digits);
END;
/`
          : `DECLARE
  v_sum NUMBER := 0;
BEGIN
  FOR i IN 1..${n} LOOP
    CONTINUE WHEN MOD(i, ${k}) = 0;
    v_sum := v_sum + i;
  END LOOP;
  DBMS_OUTPUT.PUT_LINE(v_sum);
END;
/`,
        output: result,
        why: `For ${list(skipped.map(String))}, \`MOD(i, ${k}) = 0\` is true, so the rest of that iteration is skipped. The loop still runs to ${n}; only ${
          digits
            ? `${list(kept.map(String))} are appended`
            : `${kept.join(' + ')} = ${result} is added`
        }. \`EXIT\` would leave the loop instead.`,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-if-elsif',
    difficulty: 2,
    hints: ['Conditions are tested top to bottom; the first true one wins.'],
    count: 6,
    exclude: ['Medium', 'Above 3000'],
    params: (r) => {
      const [low, high] = r
        .sample([3000, 3500, 4000, 4500, 5000, 5500, 6000], 2)
        .sort((a, b) => a - b);
      return { low: low!, high: high!, ascending: r.chance(0.5), value: r.int(5, 13) * 500 - 250 };
    },
    render: ({ low, high, ascending, value }) => {
      const [first, second] = ascending ? [low, high] : [high, low];
      const label =
        value > first ? `Above ${first}` : value > second ? `Above ${second}` : `At most ${second}`;
      const why =
        value > first
          ? `${value} is above ${first}, so the first branch runs and the rest are skipped${
              ascending && value > second
                ? `, even though \`> ${second}\` is also true. Put the most specific condition first`
                : ''
            }.`
          : value > second
            ? `${value} is not above ${first}, but it is above ${second}, so the \`ELSIF\` branch runs.`
            : `${value} is above neither ${first} nor ${second}, so the \`ELSE\` branch runs.`;
      return {
        code: `DECLARE
  v_salary NUMBER := ${value};
BEGIN
  IF v_salary > ${first} THEN
    DBMS_OUTPUT.PUT_LINE('Above ${first}');
  ELSIF v_salary > ${second} THEN
    DBMS_OUTPUT.PUT_LINE('Above ${second}');
  ELSE
    DBMS_OUTPUT.PUT_LINE('At most ${second}');
  END IF;
END;
/`,
        output: label,
        why,
        // Every version must either test the order trap or reach a later branch.
        interesting: ascending ? value > high : value <= high,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-loop-label',
    difficulty: 5,
    hints: ['`EXIT label` leaves the labeled loop, not just the innermost one.'],
    count: 5,
    exclude: ['4', '1'],
    params: (r) => ({
      rows: r.int(2, 4),
      cols: r.int(2, 4),
      kind: r.pick(['product', 'sum'] as const),
      target: r.int(3, 8),
      labeled: r.chance(0.6),
    }),
    render: ({ rows, cols, kind, target, labeled }) => {
      let count = 0;
      let exits = 0;
      let stop: [number, number] | undefined;
      outer: for (let i = 1; i <= rows; i++) {
        for (let j = 1; j <= cols; j++) {
          if ((kind === 'product' ? i * j : i + j) === target) {
            exits++;
            stop ??= [i, j];
            if (labeled) break outer;
            break;
          }
          count++;
        }
      }
      const cond = kind === 'product' ? `i * j = ${target}` : `i + j = ${target}`;
      const exit = labeled ? `EXIT outer WHEN ${cond};` : `EXIT WHEN ${cond};`;
      const total = rows * cols;
      return {
        code: `DECLARE
  v_count NUMBER := 0;
BEGIN
  <<outer>>
  FOR i IN 1..${rows} LOOP
    FOR j IN 1..${cols} LOOP
      ${exit}
      v_count := v_count + 1;
    END LOOP;
  END LOOP;
  DBMS_OUTPUT.PUT_LINE(v_count);
END;
/`,
        output: String(count),
        why: labeled
          ? `The additions run in order until i = ${stop?.[0]}, j = ${stop?.[1]}, where \`${cond}\` is true for the first time: \`EXIT outer\` leaves both loops, after ${count} of the ${total} possible additions.`
          : `A plain \`EXIT\` only leaves the inner loop, even though the outer one is labeled. \`${cond}\` ends the inner loop ${exits} time${exits === 1 ? '' : 's'} (first at i = ${stop?.[0]}, j = ${stop?.[1]}), and the outer loop goes on each time: ${count} of the ${total} additions run.`,
        interesting: stop !== undefined && (labeled ? count < total - 1 : count > 0),
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-for-reverse',
    difficulty: 2,
    hints: ['`REVERSE` changes the direction, not the bounds.'],
    count: 5,
    exclude: ['3\n2\n1', '4321'],
    params: (r) => {
      const low = r.int(1, 5);
      const high = low + r.int(2, 4);
      return { low, high, swapped: r.chance(0.2), sep: r.pick([',', '-', ';', '']) };
    },
    render: ({ low, high, swapped, sep }) => {
      const [a, b] = swapped ? [high, low] : [low, high];
      const values: number[] = [];
      for (let i = b; i >= a; i--) values.push(i);
      const text = values.map((v) => `${v}${sep}`).join('');
      return {
        code: `DECLARE
  v_text VARCHAR2(40);
BEGIN
  FOR i IN REVERSE ${a}..${b} LOOP
    v_text := v_text || i${sep === '' ? '' : ` || '${sep}'`};
  END LOOP;
  DBMS_OUTPUT.PUT_LINE('[' || v_text || ']');
END;
/`,
        output: `[${text}]`,
        why: swapped
          ? `The bounds are written high..low (${a}..${b}). \`REVERSE\` only changes the direction, so the range is still empty and the loop does not run at all: \`v_text\` stays NULL and only the brackets print. Write \`REVERSE ${b}..${a}\` to count down.`
          : `With \`REVERSE\` the loop runs from the upper bound down to the lower one: ${values.join(', ')}. The bounds are still written low..high. \`v_text\` starts as NULL, which \`||\` treats as empty.`,
      };
    },
  }),
];
