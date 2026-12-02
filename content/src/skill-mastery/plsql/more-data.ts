import type { QuestionSource } from '@pracstack/content-model';
import { plsqlCodeChoiceFamily, plsqlConceptFamily, plsqlOutputFamily } from './builders';

/** More cursor and exception questions, so every tier has enough new questions. */

export const moreCursorQuestions: readonly QuestionSource[] = [
  ...plsqlConceptFamily(
    'plsql-cursor-for-loop-what',
    1,
    'Count the steps an explicit cursor needs.',
    [
      {
        key: 'automatic',
        question: 'What does a cursor FOR loop do for you?',
        correct: 'It opens the cursor, fetches each row into a record, and closes it at the end',
        wrong: [
          'It fetches all the rows into a collection first',
          'It locks every row it reads',
          'It commits after each row',
        ],
        why: 'A cursor FOR loop replaces OPEN, FETCH, EXIT WHEN %NOTFOUND and CLOSE, and also closes the cursor when an exception leaves the loop.',
      },
      {
        key: 'closes-when',
        question: 'When does a cursor FOR loop close its cursor?',
        correct:
          'When the loop ends, whether it read every row or was left early by EXIT or an exception',
        wrong: [
          'Only after it has read every row; leaving early keeps the cursor open',
          'Never: you still need a CLOSE statement after END LOOP',
          'At the end of the session',
        ],
        why: 'The loop owns its cursor: it closes it however the loop ends, so there is no leaked open cursor even after `EXIT` or an error. With an explicit cursor, you must `CLOSE` it yourself on every path.',
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-cursor-parameter',
    4,
    ['A cursor can take parameters, like a function.'],
    [
      {
        key: 'dept',
        tables: true,
        code: `DECLARE
  CURSOR c_dept(p_dept NUMBER) IS
    SELECT name FROM employees WHERE dept_id = p_dept ORDER BY name;
BEGIN
  FOR r IN c_dept(10) LOOP
    DBMS_OUTPUT.PUT_LINE(r.name);
  END LOOP;
  FOR r IN c_dept(30) LOOP
    DBMS_OUTPUT.PUT_LINE(r.name);
  END LOOP;
END;
/`,
        output: 'Ada\nLinus\nAlan',
        why: 'The same cursor runs with a different parameter each time: department 10 (Ada, Linus), then 30 (Alan).',
      },
      {
        key: 'min-salary',
        tables: true,
        code: `DECLARE
  CURSOR c_paid(p_min NUMBER) IS
    SELECT name FROM employees WHERE salary >= p_min ORDER BY salary;
BEGIN
  FOR r IN c_paid(4500) LOOP
    DBMS_OUTPUT.PUT_LINE(r.name);
  END LOOP;
  FOR r IN c_paid(5000) LOOP
    DBMS_OUTPUT.PUT_LINE(r.name);
  END LOOP;
END;
/`,
        output: 'Grace\nAda\nAda',
        why: 'With 4500 the cursor returns Grace (4500) and Ada (5000), lowest salary first; reopened with 5000 it returns only Ada.',
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-cursor-rowcount',
    4,
    ['`%ROWCOUNT` counts the rows fetched so far.'],
    [
      {
        key: 'all',
        tables: true,
        code: `DECLARE
  CURSOR c IS SELECT name FROM employees;
  v_name employees.name%TYPE;
BEGIN
  OPEN c;
  LOOP
    FETCH c INTO v_name;
    EXIT WHEN c%NOTFOUND;
  END LOOP;
  DBMS_OUTPUT.PUT_LINE(c%ROWCOUNT);
  CLOSE c;
END;
/`,
        output: '4',
        why: '`c%ROWCOUNT` is the number of rows fetched so far: all four employees. The final, empty `FETCH` does not count. Read it before `CLOSE`: afterwards it raises INVALID_CURSOR.',
      },
      {
        key: 'numbered',
        tables: true,
        code: `DECLARE
  CURSOR c IS SELECT name FROM employees WHERE dept_id IN (10, 20) ORDER BY name;
BEGIN
  FOR r IN c LOOP
    DBMS_OUTPUT.PUT_LINE(c%ROWCOUNT || ' ' || r.name);
  END LOOP;
END;
/`,
        output: '1 Ada\n2 Grace\n3 Linus',
        why: 'Inside a cursor FOR loop over a named cursor, `c%ROWCOUNT` grows by one with each row: it is 1 for the first row fetched, 2 for the second, and so on.',
      },
    ],
  ),
  ...plsqlCodeChoiceFamily('plsql-invalid-cursor', 4, 'What state is the cursor in?', [
    {
      key: 'fetch-after-close',
      tables: true,
      question: 'What happens when this block runs?',
      code: `DECLARE
  CURSOR c IS SELECT name FROM employees;
  v_name employees.name%TYPE;
BEGIN
  OPEN c;
  FETCH c INTO v_name;
  CLOSE c;
  FETCH c INTO v_name;
  DBMS_OUTPUT.PUT_LINE(v_name);
END;
/`,
      fails: 'ORA-01001',
      correct: 'It fails with INVALID_CURSOR (ORA-01001): the cursor is closed',
      wrong: [
        'It prints the second employee',
        'It prints the first employee again',
        'It reopens the cursor automatically',
      ],
      why: 'Fetching from (or closing) a cursor that is not open raises `INVALID_CURSOR`. A cursor FOR loop avoids this whole class of mistakes.',
    },
    {
      key: 'close-unopened',
      tables: true,
      question: 'What happens when this block runs?',
      code: `DECLARE
  CURSOR c IS SELECT name FROM employees;
BEGIN
  CLOSE c;
  DBMS_OUTPUT.PUT_LINE('closed');
END;
/`,
      fails: 'ORA-01001',
      correct: 'It fails with INVALID_CURSOR (ORA-01001): the cursor was never opened',
      wrong: [
        'It prints closed: closing an unopened cursor does nothing',
        'It does not compile',
        'It opens the cursor, closes it, then prints closed',
      ],
      why: 'Declaring a cursor does not open it, and `CLOSE` on a cursor that is not open raises `INVALID_CURSOR`. Check `c%ISOPEN` first when a cursor may or may not be open.',
    },
  ]),
  ...plsqlOutputFamily(
    'plsql-where-current-of',
    5,
    ['`FOR UPDATE` locks the rows; `WHERE CURRENT OF` changes the row just fetched.'],
    [
      {
        key: 'raise-dept',
        tables: true,
        code: `DECLARE
  CURSOR c IS SELECT salary FROM employees WHERE dept_id = 10 FOR UPDATE;
  v_total NUMBER;
BEGIN
  FOR r IN c LOOP
    UPDATE employees SET salary = salary + 1000 WHERE CURRENT OF c;
  END LOOP;
  SELECT SUM(salary) INTO v_total FROM employees WHERE dept_id = 10;
  DBMS_OUTPUT.PUT_LINE(v_total);
END;
/`,
        output: '11000',
        why: 'Each of the two rows in department 10 gets 1000 more: 6000 + 5000 = 11000. `FOR UPDATE` locks them when the cursor opens, so no one changes them in between.',
      },
      {
        key: 'delete-low',
        tables: true,
        code: `DECLARE
  CURSOR c IS SELECT salary FROM employees FOR UPDATE;
  v_left NUMBER;
BEGIN
  FOR r IN c LOOP
    IF r.salary < 4500 THEN
      DELETE FROM employees WHERE CURRENT OF c;
    END IF;
  END LOOP;
  SELECT COUNT(*) INTO v_left FROM employees;
  DBMS_OUTPUT.PUT_LINE(v_left);
END;
/`,
        output: '2',
        why: '`WHERE CURRENT OF c` works for `DELETE` too: it removes the row the loop just fetched. Linus (4000) and Alan (3000) are deleted, leaving Ada and Grace.',
      },
    ],
  ),
];

export const moreExceptionQuestions: readonly QuestionSource[] = [
  ...plsqlConceptFamily('plsql-exception-section', 1, 'A block has up to three sections.', [
    {
      key: 'where',
      question: 'Where do exception handlers go in a PL/SQL block?',
      correct: 'In the EXCEPTION section, after the statements and before END',
      wrong: [
        'In the DECLARE section',
        'Around each statement, in TRY and CATCH',
        'In a separate block after END',
      ],
      why: 'A block is `DECLARE … BEGIN … EXCEPTION … END;`. When a statement raises an error, control jumps to the `EXCEPTION` section of the current block.',
    },
    {
      key: 'optional',
      question: 'Which sections of a PL/SQL block can be left out?',
      correct: 'DECLARE and EXCEPTION: only BEGIN … END is required',
      wrong: [
        'None: every block needs DECLARE, BEGIN and EXCEPTION',
        'Only EXCEPTION: every block needs a DECLARE section',
        'Only DECLARE: every block needs an EXCEPTION section',
      ],
      why: 'The smallest block is `BEGIN NULL; END;`. Add `DECLARE` when you need local variables and `EXCEPTION` when the block should handle errors itself; without handlers, errors propagate to the caller.',
    },
  ]),
  ...plsqlOutputFamily(
    'plsql-reraise',
    4,
    ['RAISE on its own re-raises the current exception.'],
    [
      {
        key: 'log-and-raise',
        code: `DECLARE
  v NUMBER;
BEGIN
  BEGIN
    v := 1 / 0;
  EXCEPTION
    WHEN ZERO_DIVIDE THEN
      DBMS_OUTPUT.PUT_LINE('logged');
      RAISE;
  END;
EXCEPTION
  WHEN ZERO_DIVIDE THEN
    DBMS_OUTPUT.PUT_LINE('outer');
END;
/`,
        output: 'logged\nouter',
        why: 'The inner handler logs, then `RAISE;` passes the same exception on to the enclosing block. This is the right pattern for "log and fail", unlike swallowing the error.',
      },
      {
        key: 'same-error',
        code: `DECLARE
  v NUMBER := 0;
BEGIN
  BEGIN
    v := 10 / v;
  EXCEPTION
    WHEN OTHERS THEN
      DBMS_OUTPUT.PUT_LINE('step failed');
      RAISE;
  END;
  DBMS_OUTPUT.PUT_LINE('next step');
EXCEPTION
  WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE(SQLERRM);
END;
/`,
        output: 'step failed\nORA-01476: divisor is equal to zero',
        why: 'The inner handler prints its line, then `RAISE;` sends the original error on unchanged, so next step is skipped and the outer handler sees the same ORA-01476 in `SQLERRM`.',
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-sqlcode-no-data',
    4,
    ['Not every error code is negative.'],
    [
      {
        key: 'plus-100',
        tables: true,
        code: `DECLARE
  v_name employees.name%TYPE;
BEGIN
  SELECT name INTO v_name FROM employees WHERE id = 99;
EXCEPTION
  WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE(SQLCODE);
END;
/`,
        output: '100',
        why: '`NO_DATA_FOUND` is the one predefined exception with a positive `SQLCODE`: +100 (the ANSI "no data" code), even though its message is ORA-01403.',
      },
      {
        key: 'user-defined',
        code: `DECLARE
  e_rejected EXCEPTION;
BEGIN
  RAISE e_rejected;
EXCEPTION
  WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE(SQLCODE);
END;
/`,
        output: '1',
        why: 'An exception you declare yourself has no Oracle error number, so inside its handler `SQLCODE` returns +1 (and `SQLERRM` says User-Defined Exception). Bind a number with `PRAGMA EXCEPTION_INIT`, or use `RAISE_APPLICATION_ERROR`, if callers need a real code.',
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-declare-exception',
    5,
    ['Where is an error in the DECLARE section handled?'],
    [
      {
        key: 'initializer',
        code: `BEGIN
  DECLARE
    v NUMBER(2) := 100;
  BEGIN
    NULL;
  EXCEPTION
    WHEN VALUE_ERROR THEN
      DBMS_OUTPUT.PUT_LINE('inner');
  END;
EXCEPTION
  WHEN VALUE_ERROR THEN
    DBMS_OUTPUT.PUT_LINE('outer');
END;
/`,
        output: 'outer',
        why: "100 does not fit in `NUMBER(2)`, but the error happens while declaring, before the inner block's `BEGIN`. A block's handlers only cover its executable section, so the enclosing block handles it.",
      },
      {
        key: 'string-default',
        code: `DECLARE
  v_step VARCHAR2(20) := 'start';
BEGIN
  DECLARE
    v_code VARCHAR2(2) := 'ABC';
  BEGIN
    v_step := 'inner body';
  EXCEPTION
    WHEN OTHERS THEN
      DBMS_OUTPUT.PUT_LINE('inner handler');
  END;
  DBMS_OUTPUT.PUT_LINE(v_step);
EXCEPTION
  WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE('outer handler: ' || v_step);
END;
/`,
        output: 'outer handler: start',
        why: "'ABC' does not fit in `VARCHAR2(2)`, so the inner block fails while declaring, before its body runs (`v_step` is never changed). Even `WHEN OTHERS` in the inner block does not cover its declarations, so the error goes to the outer handler.",
      },
    ],
  ),
  ...plsqlCodeChoiceFamily('plsql-others-last', 5, 'Where must the catch-all handler be?', [
    {
      key: 'order',
      tables: true,
      question: 'What happens when this block runs?',
      code: `DECLARE
  v_name employees.name%TYPE;
BEGIN
  SELECT name INTO v_name FROM employees WHERE id = 99;
EXCEPTION
  WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE('something failed');
  WHEN NO_DATA_FOUND THEN
    DBMS_OUTPUT.PUT_LINE('not found');
END;
/`,
      fails: 'ORA-06550',
      correct: 'It does not compile: WHEN OTHERS must be the last handler (PLS-00370)',
      wrong: ['It prints something failed', 'It prints not found', 'It prints both lines'],
      why: '`WHEN OTHERS` catches everything, so Oracle requires it to come last; with it first, the block does not compile.',
    },
    {
      key: 'catch-rest',
      tables: true,
      question: 'What happens when this block runs?',
      code: `DECLARE
  v_name employees.name%TYPE;
BEGIN
  SELECT name INTO v_name FROM employees WHERE dept_id = 10;
EXCEPTION
  WHEN NO_DATA_FOUND THEN
    DBMS_OUTPUT.PUT_LINE('not found');
  WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE('something failed');
END;
/`,
      correct:
        'It prints something failed: TOO_MANY_ROWS has no handler of its own, so WHEN OTHERS catches it',
      wrong: [
        'It prints not found',
        'It does not compile: WHEN OTHERS must be the first handler',
        'It fails with ORA-01422, because no handler names TOO_MANY_ROWS',
      ],
      why: 'With `WHEN OTHERS` last, the block compiles. Department 10 has two employees, so the query raises `TOO_MANY_ROWS`; `NO_DATA_FOUND` does not match, and `WHEN OTHERS` catches whatever no named handler does.',
    },
  ]),
];
