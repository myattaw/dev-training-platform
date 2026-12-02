import type { QuestionSource } from '@pracstack/content-model';
import {
  plsqlBlankFamily,
  plsqlCodeChoiceFamily,
  plsqlConceptFamily,
  plsqlOutputFamily,
} from './builders';

// ---------------------------------------------------------------- Blocks and variables

export const blockQuestions: readonly QuestionSource[] = [
  ...plsqlOutputFamily(
    'plsql-block-assign',
    1,
    ['`:=` assigns; `||` joins text.'],
    [
      {
        key: 'multiply',
        code: `DECLARE
  v_count NUMBER := 2;
BEGIN
  v_count := v_count * 3;
  DBMS_OUTPUT.PUT_LINE('Count: ' || v_count);
END;
/`,
        output: 'Count: 6',
        why: 'A block declares variables in `DECLARE`, runs statements between `BEGIN` and `END`, and `:=` assigns. `||` converts the number to text and joins it.',
      },
      {
        key: 'label-total',
        code: `DECLARE
  v_total NUMBER := 10;
  v_label VARCHAR2(20) := 'Total';
BEGIN
  v_total := v_total + 5;
  v_label := v_label || ': ';
  DBMS_OUTPUT.PUT_LINE(v_label || v_total);
END;
/`,
        output: 'Total: 15',
        why: 'Each `:=` replaces the old value: `v_total` becomes 15 and `v_label` becomes "Total: " (with the trailing space). Joining them with `||` prints Total: 15.',
      },
    ],
  ),
  ...plsqlBlankFamily(
    'plsql-block-put-line',
    1,
    'DBMS_OUTPUT has a procedure that prints a line.',
    [
      {
        key: 'hello',
        prompt: 'Complete the block so it prints `Hello`.',
        template: `BEGIN
  DBMS_OUTPUT.{{blank:print}}('Hello');
END;
/`,
        blanks: { print: ['PUT_LINE'] },
        why: '`DBMS_OUTPUT.PUT_LINE` writes a line to the output buffer, which tools show when server output is on (`SET SERVEROUTPUT ON` in SQL*Plus and SQL Developer).',
      },
      {
        key: 'package',
        prompt:
          'Complete the block so it prints `Done`: name the built-in package that writes server output.',
        template: `BEGIN
  {{blank:pkg}}.PUT_LINE('Done');
END;
/`,
        blanks: { pkg: ['DBMS_OUTPUT'] },
        why: '`PUT_LINE` belongs to the `DBMS_OUTPUT` package, so the call is written `DBMS_OUTPUT.PUT_LINE(...)`. The text goes to a buffer that the client prints when server output is on.',
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-block-null-concat',
    2,
    ['A variable without a default value starts as NULL.'],
    [
      {
        key: 'empty-name',
        code: `DECLARE
  v_name VARCHAR2(20);
BEGIN
  DBMS_OUTPUT.PUT_LINE('Hi ' || v_name || '!');
END;
/`,
        output: 'Hi !',
        why: 'An unassigned variable is NULL, and in Oracle `||` treats NULL as an empty string, so nothing is inserted (no error, and no "null" text).',
      },
      {
        key: 'null-arithmetic',
        code: `DECLARE
  v_bonus NUMBER;
BEGIN
  DBMS_OUTPUT.PUT_LINE('[' || (1000 + v_bonus) || ']');
END;
/`,
        output: '[]',
        why: '`v_bonus` was never assigned, so it is NULL, and arithmetic with NULL gives NULL: `1000 + NULL` is NULL, not 1000. Joining that NULL with `||` adds nothing, so only the brackets print. Use `NVL(v_bonus, 0)` to treat a missing value as zero.',
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-select-into',
    2,
    ['`SELECT … INTO` puts one row into variables.'],
    [
      {
        key: 'name',
        tables: true,
        code: `DECLARE
  v_name employees.name%TYPE;
BEGIN
  SELECT name INTO v_name FROM employees WHERE id = 3;
  DBMS_OUTPUT.PUT_LINE(v_name);
END;
/`,
        output: 'Grace',
        why: '`SELECT … INTO` reads exactly one row into the variables. Employee 3 is Grace.',
      },
      {
        key: 'salary',
        tables: true,
        code: `DECLARE
  v_salary employees.salary%TYPE;
BEGIN
  SELECT salary INTO v_salary FROM employees WHERE name = 'Linus';
  DBMS_OUTPUT.PUT_LINE(v_salary * 2);
END;
/`,
        output: '8000',
        why: "`SELECT … INTO` reads Linus's salary (4000) into the variable; doubled it is 8000.",
      },
    ],
  ),
  ...plsqlBlankFamily(
    'plsql-percent-type',
    3,
    'Anchor the variable to the column, so it follows the column definition.',
    [
      {
        key: 'salary',
        tables: true,
        prompt:
          'Declare `v_salary` with the same data type as the `salary` column of `employees`, whatever that type is.',
        template: `DECLARE
  v_salary employees.salary{{blank:anchor}};
BEGIN
  SELECT salary INTO v_salary FROM employees WHERE id = 1;
  DBMS_OUTPUT.PUT_LINE(v_salary);
END;
/`,
        blanks: { anchor: ['%TYPE'] },
        why: "`%TYPE` gives the variable the column's data type. If the column changes (say, `NUMBER(8,2)` to `NUMBER(10,2)`), the code still matches after it is recompiled.",
      },
      {
        key: 'variable',
        tables: true,
        prompt: 'Declare `v_bonus` with the same data type as `v_salary`, so the two always match.',
        template: `DECLARE
  v_salary employees.salary%TYPE;
  v_bonus  {{blank:source}}%TYPE;
BEGIN
  SELECT salary INTO v_salary FROM employees WHERE id = 3;
  v_bonus := v_salary / 10;
  DBMS_OUTPUT.PUT_LINE(v_bonus);
END;
/`,
        blanks: { source: ['v_salary', 'employees.salary'] },
        why: '`%TYPE` can anchor to a variable declared earlier, not only to a column: `v_bonus v_salary%TYPE` copies the type of `v_salary`, which itself follows `employees.salary`. Anchoring to the column directly works too.',
      },
    ],
  ),
  ...plsqlConceptFamily(
    'plsql-percent-type-why',
    3,
    'Think about what happens when the table changes.',
    [
      {
        key: 'benefit',
        question:
          'Why declare `v_salary employees.salary%TYPE` rather than `v_salary NUMBER(8, 2)`?',
        correct:
          'The variable follows the column: if the column type changes, the code does not need editing',
        wrong: [
          'It makes the variable faster to read',
          'It reads the salary from the table automatically',
          '`NUMBER(8, 2)` is not allowed in PL/SQL',
        ],
        why: '`%TYPE` copies the data type (not the value). Hard-coded types drift from the table: widen the column and `NUMBER(8, 2)` overflows on large values (ORA-06502).',
      },
      {
        key: 'widened-column',
        question:
          'A procedure declares `v_name employees.name%TYPE`. A DBA then widens `employees.name` from `VARCHAR2(30)` to `VARCHAR2(100)`. What happens to the procedure?',
        correct:
          'It is invalidated and recompiled (automatically on its next call), after which `v_name` holds up to 100 characters',
        wrong: [
          '`v_name` keeps holding at most 30 characters until someone edits the code',
          'It can never be compiled again until the declaration is rewritten',
          '`v_name` now starts with the name of the first employee',
        ],
        why: 'A `%TYPE` declaration depends on the column. Changing the column invalidates the procedure, and Oracle recompiles it on its next use, picking up the new type with no code change. A hard-coded `VARCHAR2(30)` would fail with ORA-06502 on longer names.',
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-nested-scope',
    4,
    ['An inner block can declare a variable with the same name; it hides the outer one inside.'],
    [
      {
        key: 'shadow',
        code: `DECLARE
  x NUMBER := 1;
BEGIN
  DECLARE
    x NUMBER := 2;
  BEGIN
    DBMS_OUTPUT.PUT_LINE(x);
  END;
  DBMS_OUTPUT.PUT_LINE(x);
END;
/`,
        output: '2\n1',
        why: 'The inner block declares its own `x`, which hides the outer one only inside that block. After it ends, `x` is the outer variable again.',
      },
      {
        key: 'block-label',
        code: `BEGIN
  <<outer>>
  DECLARE
    x NUMBER := 10;
  BEGIN
    DECLARE
      x NUMBER := 20;
    BEGIN
      outer.x := outer.x + x;
      DBMS_OUTPUT.PUT_LINE(x);
    END;
    DBMS_OUTPUT.PUT_LINE(x);
  END outer;
END;
/`,
        output: '20\n30',
        why: 'Inside the inner block, plain `x` is the inner variable (20), but the label lets `outer.x` reach the hidden outer one: it becomes 10 + 20 = 30. The inner `x` is unchanged, and after the inner block `x` means the outer variable, now 30.',
      },
    ],
  ),
  ...plsqlCodeChoiceFamily('plsql-select-into-rows', 4, '`SELECT … INTO` needs exactly one row.', [
    {
      key: 'too-many',
      tables: true,
      question: 'What happens when this block runs?',
      code: `DECLARE
  v_name employees.name%TYPE;
BEGIN
  SELECT name INTO v_name FROM employees WHERE dept_id = 10;
  DBMS_OUTPUT.PUT_LINE(v_name);
END;
/`,
      fails: 'ORA-01422',
      correct: 'It fails with TOO_MANY_ROWS (ORA-01422): two employees are in department 10',
      wrong: [
        'It prints Ada, the first matching row',
        'It prints both names on one line',
        'It prints nothing, because the variable can hold only one name',
      ],
      why: '`SELECT … INTO` must return exactly one row: more raises `TOO_MANY_ROWS` (ORA-01422), none raises `NO_DATA_FOUND` (ORA-01403). For several rows, use a cursor loop or `BULK COLLECT`.',
    },
    {
      key: 'no-data',
      tables: true,
      question: 'What happens when this block runs?',
      code: `DECLARE
  v_name employees.name%TYPE;
BEGIN
  SELECT name INTO v_name FROM employees WHERE id = 99;
  DBMS_OUTPUT.PUT_LINE(NVL(v_name, 'nobody'));
END;
/`,
      fails: 'ORA-01403',
      correct: 'It fails with NO_DATA_FOUND (ORA-01403): no employee has id 99',
      wrong: ['It prints nobody', 'It prints an empty line', 'It prints nothing and succeeds'],
      why: '`SELECT … INTO` raises `NO_DATA_FOUND` when no row matches, before `PUT_LINE` runs; the `NVL` never gets a chance. Handle it in an `EXCEPTION` section, or use an aggregate, which always returns one row.',
    },
  ]),
  ...plsqlOutputFamily(
    'plsql-aggregate-into',
    5,
    ['An aggregate without GROUP BY always returns exactly one row.'],
    [
      {
        key: 'sum-none',
        tables: true,
        code: `DECLARE
  v_total NUMBER;
BEGIN
  SELECT SUM(salary) INTO v_total FROM employees WHERE dept_id = 99;
  DBMS_OUTPUT.PUT_LINE(NVL(v_total, 0));
END;
/`,
        output: '0',
        why: 'No employee is in department 99, but `SUM` without `GROUP BY` still returns one row, holding NULL. So there is no `NO_DATA_FOUND`, and `NVL` turns the NULL into 0. (`COUNT(*)` would return 0 directly.)',
      },
      {
        key: 'count-none',
        tables: true,
        code: `DECLARE
  v_count NUMBER;
BEGIN
  SELECT COUNT(*) INTO v_count FROM employees WHERE dept_id = 99;
  DBMS_OUTPUT.PUT_LINE('Employees: ' || v_count);
END;
/`,
        output: 'Employees: 0',
        why: '`COUNT(*)` without `GROUP BY` returns exactly one row even when nothing matches, with the value 0, so `SELECT … INTO` succeeds.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- Conditions and loops

export const controlQuestions: readonly QuestionSource[] = [
  ...plsqlOutputFamily(
    'plsql-for-loop',
    1,
    ['`FOR i IN a..b` counts from a to b, one step at a time.'],
    [
      {
        key: 'up',
        code: `BEGIN
  FOR i IN 1..3 LOOP
    DBMS_OUTPUT.PUT_LINE(i);
  END LOOP;
END;
/`,
        output: '1\n2\n3',
        why: 'A numeric `FOR` loop declares its counter itself and runs once for each value from the lower to the upper bound.',
      },
      {
        key: 'times-ten',
        code: `BEGIN
  FOR i IN 2..4 LOOP
    DBMS_OUTPUT.PUT_LINE(i * 10);
  END LOOP;
END;
/`,
        output: '20\n30\n40',
        why: 'The counter takes the values 2, 3 and 4 (both bounds included), and each iteration prints it times ten.',
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-for-reverse',
    2,
    ['`REVERSE` changes the direction, not the bounds.'],
    [
      {
        key: 'down',
        code: `BEGIN
  FOR i IN REVERSE 1..3 LOOP
    DBMS_OUTPUT.PUT_LINE(i);
  END LOOP;
END;
/`,
        output: '3\n2\n1',
        why: 'With `REVERSE` the loop runs from the upper bound down to the lower one. The bounds are still written low..high: `REVERSE 3..1` would not run at all.',
      },
      {
        key: 'build-text',
        code: `DECLARE
  v_digits VARCHAR2(10);
BEGIN
  FOR i IN REVERSE 1..4 LOOP
    v_digits := v_digits || i;
  END LOOP;
  DBMS_OUTPUT.PUT_LINE(v_digits);
END;
/`,
        output: '4321',
        why: '`REVERSE 1..4` counts 4, 3, 2, 1, and each value is appended to the text (which starts as NULL, treated as empty by `||`).',
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-if-elsif',
    2,
    ['Conditions are tested top to bottom; the first true one wins.'],
    [
      {
        key: 'medium',
        code: `DECLARE
  v_salary NUMBER := 4500;
BEGIN
  IF v_salary > 5000 THEN
    DBMS_OUTPUT.PUT_LINE('High');
  ELSIF v_salary > 4000 THEN
    DBMS_OUTPUT.PUT_LINE('Medium');
  ELSE
    DBMS_OUTPUT.PUT_LINE('Low');
  END IF;
END;
/`,
        output: 'Medium',
        why: '4500 is not above 5000, but it is above 4000, so the `ELSIF` branch runs. Note the spelling: `ELSIF`, not `ELSEIF` or `ELSE IF`.',
      },
      {
        key: 'order-matters',
        code: `DECLARE
  v_salary NUMBER := 6000;
BEGIN
  IF v_salary > 3000 THEN
    DBMS_OUTPUT.PUT_LINE('Above 3000');
  ELSIF v_salary > 5000 THEN
    DBMS_OUTPUT.PUT_LINE('Above 5000');
  ELSE
    DBMS_OUTPUT.PUT_LINE('Other');
  END IF;
END;
/`,
        output: 'Above 3000',
        why: '6000 is above 3000, so the first branch runs and the rest are skipped, even though `> 5000` is also true. Put the most specific condition first.',
      },
    ],
  ),
  ...plsqlBlankFamily(
    'plsql-basic-loop-exit',
    2,
    'A basic LOOP runs until a statement leaves it.',
    [
      {
        key: 'exit-when',
        prompt: 'Complete the loop so it stops after printing 1, 2 and 3.',
        template: `DECLARE
  i NUMBER := 1;
BEGIN
  LOOP
    {{blank:leave}} WHEN i > 3;
    DBMS_OUTPUT.PUT_LINE(i);
    i := i + 1;
  END LOOP;
END;
/`,
        blanks: { leave: ['EXIT'] },
        why: '`EXIT WHEN condition` leaves the innermost loop when the condition is true. Without it, a basic `LOOP` never ends.',
      },
      {
        key: 'when-keyword',
        prompt: 'Complete the loop so it stops as soon as the total reaches at least 10.',
        template: `DECLARE
  v_total NUMBER := 0;
BEGIN
  LOOP
    v_total := v_total + 4;
    EXIT {{blank:cond}} v_total >= 10;
  END LOOP;
  DBMS_OUTPUT.PUT_LINE(v_total);
END;
/`,
        blanks: { cond: ['WHEN'] },
        why: '`EXIT WHEN` takes a condition and leaves the loop once it is true; here after 4, 8, 12, so 12 is printed. It is shorthand for `IF condition THEN EXIT; END IF;`.',
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-while-loop',
    3,
    ['The condition is checked before each iteration.'],
    [
      {
        key: 'triple',
        code: `DECLARE
  i NUMBER := 1;
BEGIN
  WHILE i < 20 LOOP
    i := i * 3;
  END LOOP;
  DBMS_OUTPUT.PUT_LINE(i);
END;
/`,
        output: '27',
        why: 'i goes 1, 3, 9, 27. When i is 9 the condition `9 < 20` is still true, so it runs once more to 27; then `27 < 20` is false and the loop ends.',
      },
      {
        key: 'halve',
        code: `DECLARE
  v NUMBER := 100;
BEGIN
  WHILE v > 10 LOOP
    v := v / 2;
  END LOOP;
  DBMS_OUTPUT.PUT_LINE(v);
END;
/`,
        output: '6.25',
        why: 'v goes 100, 50, 25, 12.5, 6.25. At 12.5 the condition `> 10` is still true, so it halves once more; at 6.25 the check fails and the loop ends. `NUMBER` keeps the decimals.',
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-case-expression',
    3,
    ['A searched CASE returns the value of the first true WHEN.'],
    [
      {
        key: 'grade',
        code: `DECLARE
  v_score NUMBER := 85;
  v_grade CHAR(1);
BEGIN
  v_grade := CASE
               WHEN v_score >= 90 THEN 'A'
               WHEN v_score >= 80 THEN 'B'
               ELSE 'C'
             END;
  DBMS_OUTPUT.PUT_LINE(v_grade);
END;
/`,
        output: 'B',
        why: '85 fails `>= 90` and passes `>= 80`, so the expression is B. A `CASE` expression returns a value; the `CASE` statement (ending `END CASE;`) runs statements instead.',
      },
      {
        key: 'no-match',
        code: `DECLARE
  v_temp  NUMBER := -5;
  v_label VARCHAR2(10);
BEGIN
  v_label := CASE
               WHEN v_temp > 25 THEN 'hot'
               WHEN v_temp > 10 THEN 'mild'
             END;
  DBMS_OUTPUT.PUT_LINE(NVL(v_label, 'none'));
END;
/`,
        output: 'none',
        why: 'No `WHEN` is true and there is no `ELSE`, so the CASE expression returns NULL (no error), and `NVL` prints none. A CASE statement without a match would raise CASE_NOT_FOUND instead.',
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-null-condition',
    4,
    ['A comparison with NULL is neither true nor false.'],
    [
      {
        key: 'unknown',
        code: `DECLARE
  v NUMBER;
BEGIN
  IF v > 0 THEN
    DBMS_OUTPUT.PUT_LINE('positive');
  ELSIF NOT (v > 0) THEN
    DBMS_OUTPUT.PUT_LINE('not positive');
  ELSE
    DBMS_OUTPUT.PUT_LINE('unknown');
  END IF;
END;
/`,
        output: 'unknown',
        why: '`v` is NULL, so `v > 0` is NULL (unknown), and so is `NOT (v > 0)`. `IF` only takes a branch whose condition is TRUE, so control falls through to `ELSE`. Test `v IS NULL` explicitly.',
      },
      {
        key: 'not-equal',
        code: `DECLARE
  v_status VARCHAR2(10);
BEGIN
  IF v_status <> 'CLOSED' THEN
    DBMS_OUTPUT.PUT_LINE('open');
  ELSE
    DBMS_OUTPUT.PUT_LINE('closed');
  END IF;
END;
/`,
        output: 'closed',
        why: "`v_status` is NULL, so `v_status <> 'CLOSED'` is unknown, not true, and the `ELSE` branch runs: the code reports closed for a status that was never set. Write `v_status IS NULL OR v_status <> 'CLOSED'` if NULL should count as open.",
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-continue',
    4,
    ['`CONTINUE WHEN` skips the rest of this iteration.'],
    [
      {
        key: 'odd-sum',
        code: `DECLARE
  v_sum NUMBER := 0;
BEGIN
  FOR i IN 1..6 LOOP
    CONTINUE WHEN MOD(i, 2) = 0;
    v_sum := v_sum + i;
  END LOOP;
  DBMS_OUTPUT.PUT_LINE(v_sum);
END;
/`,
        output: '9',
        why: 'Even numbers skip the addition, so only 1 + 3 + 5 = 9 is added. `CONTINUE` moves on to the next iteration; `EXIT` would leave the loop.',
      },
      {
        key: 'skip-threes',
        code: `DECLARE
  v_digits VARCHAR2(10);
BEGIN
  FOR i IN 1..6 LOOP
    CONTINUE WHEN MOD(i, 3) = 0;
    v_digits := v_digits || i;
  END LOOP;
  DBMS_OUTPUT.PUT_LINE(v_digits);
END;
/`,
        output: '1245',
        why: 'For 3 and 6, `MOD(i, 3) = 0` is true, so the rest of that iteration is skipped and the digit is not appended. The loop still goes on to 6; only `EXIT` would stop it.',
      },
    ],
  ),
  ...plsqlCodeChoiceFamily(
    'plsql-for-counter-readonly',
    5,
    'Who owns the counter of a numeric FOR loop?',
    [
      {
        key: 'assign',
        question: 'What happens when this block runs?',
        code: `BEGIN
  FOR i IN 1..10 LOOP
    IF i = 3 THEN
      i := 10;
    END IF;
    DBMS_OUTPUT.PUT_LINE(i);
  END LOOP;
END;
/`,
        fails: 'ORA-06550',
        correct: 'It does not compile: the counter of a FOR loop cannot be assigned (PLS-00363)',
        wrong: [
          'It prints 1, 2 and 10, then stops',
          'It prints 1 to 10, ignoring the assignment',
          'It loops forever',
        ],
        why: 'The loop declares `i` itself and it is read-only inside the loop, so the block fails to compile (PLS-00363, reported as ORA-06550 for an anonymous block). To stop early, use `EXIT WHEN`.',
      },
      {
        key: 'after-loop',
        question: 'What happens when this block runs?',
        code: `BEGIN
  FOR i IN 1..3 LOOP
    NULL;
  END LOOP;
  DBMS_OUTPUT.PUT_LINE(i);
END;
/`,
        fails: 'ORA-06550',
        correct:
          'It does not compile: `i` exists only inside the loop, so it is not declared after it (PLS-00201)',
        wrong: ['It prints 3', 'It prints 4', 'It prints an empty line, because `i` is NULL'],
        why: 'The FOR loop declares its counter implicitly, and the counter goes out of scope at `END LOOP`. Using it afterwards is an undeclared identifier (PLS-00201, reported as ORA-06550). To keep the last value, copy it into a variable declared in the block.',
      },
    ],
  ),
];
