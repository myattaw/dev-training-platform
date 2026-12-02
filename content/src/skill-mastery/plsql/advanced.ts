import type { QuestionSource } from '@pracstack/content-model';
import { plsqlBlankFamily, plsqlConceptFamily, plsqlOutputFamily } from './builders';

// ---------------------------------------------------------------- Bulk processing

export const bulkQuestions: readonly QuestionSource[] = [
  ...plsqlConceptFamily(
    'plsql-bulk-why',
    1,
    'Count the trips between the PL/SQL engine and the SQL engine.',
    [
      {
        key: 'context-switch',
        question: 'Why use BULK COLLECT and FORALL instead of row-by-row loops?',
        correct:
          'They move many rows between PL/SQL and SQL in one step, instead of one switch per row',
        wrong: [
          'They let PL/SQL skip the table locks',
          'They are the only way to read more than one row',
          'They make the statements run in parallel on several servers',
        ],
        why: 'Every SQL statement run from PL/SQL is a context switch between the two engines. `BULK COLLECT` fetches a whole batch into a collection, and `FORALL` sends a batch of DML at once, which is much faster for large row counts.',
      },
      {
        key: 'forall-dml',
        question:
          'A FOR loop runs one UPDATE for each of the 10,000 ids in a collection. What does rewriting it as FORALL mainly save?',
        correct:
          'The engine round trips: the UPDATE goes to the SQL engine once with all 10,000 ids, not 10,000 times',
        wrong: [
          'The redo written for the changed rows',
          'The COMMIT after the updates',
          'The row locks the UPDATE takes',
        ],
        why: 'The rows still change, are still locked and still generate redo. What `FORALL` removes is the switch from PL/SQL to SQL for every element: the statement and the whole collection of bind values are sent together.',
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-bulk-collect',
    2,
    ['BULK COLLECT fills a collection with all the rows at once.'],
    [
      {
        key: 'names',
        tables: true,
        code: `DECLARE
  TYPE name_list IS TABLE OF employees.name%TYPE;
  v_names name_list;
BEGIN
  SELECT name BULK COLLECT INTO v_names FROM employees ORDER BY id;
  DBMS_OUTPUT.PUT_LINE(v_names.COUNT || ' ' || v_names(1));
END;
/`,
        output: '4 Ada',
        why: 'All four names are fetched into the nested table in one step. `.COUNT` is the number of elements, and elements are numbered from 1.',
      },
      {
        key: 'last-salary',
        tables: true,
        code: `DECLARE
  TYPE salary_list IS TABLE OF employees.salary%TYPE;
  v_salaries salary_list;
BEGIN
  SELECT salary BULK COLLECT INTO v_salaries
    FROM employees WHERE dept_id = 10 ORDER BY salary;
  DBMS_OUTPUT.PUT_LINE(v_salaries.COUNT || ' ' || v_salaries(v_salaries.LAST));
END;
/`,
        output: '2 5000',
        why: 'Department 10 has two employees, fetched in salary order (4000, then 5000). `.LAST` is the highest index, 2, so the last element is 5000.',
      },
    ],
  ),
  ...plsqlBlankFamily(
    'plsql-bulk-collect-blank',
    3,
    'Two words turn SELECT … INTO into a multi-row fetch.',
    [
      {
        key: 'salaries',
        tables: true,
        prompt: 'Complete the query so it fetches every salary into the collection.',
        template: `DECLARE
  TYPE salary_list IS TABLE OF employees.salary%TYPE;
  v_salaries salary_list;
BEGIN
  SELECT salary {{blank:bulk}} INTO v_salaries FROM employees;
  DBMS_OUTPUT.PUT_LINE(v_salaries.COUNT);
END;
/`,
        blanks: { bulk: ['BULK COLLECT'] },
        why: '`SELECT … BULK COLLECT INTO collection` fetches all rows. Without it, `SELECT … INTO` expects exactly one row.',
      },
      {
        key: 'returning',
        tables: true,
        prompt:
          'Complete the UPDATE so it hands back the names of all the rows it changed, in one collection.',
        template: `DECLARE
  TYPE name_list IS TABLE OF employees.name%TYPE;
  v_names name_list;
BEGIN
  UPDATE employees SET salary = salary + 200 WHERE dept_id = 10
    {{blank:ret}} name {{blank:bulk}} INTO v_names;
  DBMS_OUTPUT.PUT_LINE(v_names.COUNT || ' raised');
END;
/`,
        blanks: { ret: ['RETURNING', 'RETURN'], bulk: ['BULK COLLECT'] },
        why: '`RETURNING … INTO` reads values from the rows a DML statement changed. With one row, a plain `INTO` is enough; when the statement changes several rows, `RETURNING … BULK COLLECT INTO` fills a collection.',
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-forall',
    3,
    ['FORALL sends one DML statement for a whole collection of values.'],
    [
      {
        key: 'raise',
        tables: true,
        code: `DECLARE
  TYPE id_list IS TABLE OF NUMBER;
  v_ids id_list := id_list(1, 3);
BEGIN
  FORALL i IN 1..v_ids.COUNT
    UPDATE employees SET salary = salary + 100 WHERE id = v_ids(i);
  DBMS_OUTPUT.PUT_LINE(SQL%ROWCOUNT);
END;
/`,
        output: '2',
        why: '`FORALL` runs the `UPDATE` for each element in one round trip, and `SQL%ROWCOUNT` is the total over all of them: one row for id 1 and one for id 3.',
      },
      {
        key: 'delete',
        tables: true,
        code: `DECLARE
  TYPE dept_list IS TABLE OF NUMBER;
  v_depts dept_list := dept_list(10, 30, 40);
BEGIN
  FORALL i IN 1..v_depts.COUNT
    DELETE FROM employees WHERE dept_id = v_depts(i);
  DBMS_OUTPUT.PUT_LINE(SQL%ROWCOUNT);
END;
/`,
        output: '3',
        why: '`FORALL` runs the `DELETE` once per element in a single round trip. Department 10 has two employees, 30 has one and 40 none, and `SQL%ROWCOUNT` adds them up: 3. An element that matches nothing is not an error.',
      },
    ],
  ),
  ...plsqlBlankFamily(
    'plsql-bulk-limit',
    4,
    'Fetch in batches so a huge table does not fill memory.',
    [
      {
        key: 'batch',
        tables: true,
        prompt: 'Complete the fetch so it reads at most 100 rows at a time.',
        template: `DECLARE
  CURSOR c IS SELECT name FROM employees;
  TYPE name_list IS TABLE OF employees.name%TYPE;
  v_names name_list;
BEGIN
  OPEN c;
  LOOP
    FETCH c BULK COLLECT INTO v_names {{blank:limit}} 100;
    EXIT WHEN v_names.COUNT = 0;
    DBMS_OUTPUT.PUT_LINE(v_names.COUNT || ' fetched');
  END LOOP;
  CLOSE c;
END;
/`,
        blanks: { limit: ['LIMIT'] },
        why: '`FETCH … BULK COLLECT INTO … LIMIT n` reads at most n rows per fetch, keeping memory bounded. Exit on `.COUNT = 0` (not `%NOTFOUND`, which is already TRUE after a last, partial batch).',
      },
      {
        key: 'exit-test',
        tables: true,
        prompt:
          'Complete the exit test so the loop also processes the last, partial batch (4 rows in batches of 3: one batch of 3, then one of 1).',
        template: `DECLARE
  CURSOR c IS SELECT salary FROM employees;
  TYPE salary_list IS TABLE OF employees.salary%TYPE;
  v_salaries salary_list;
BEGIN
  OPEN c;
  LOOP
    FETCH c BULK COLLECT INTO v_salaries LIMIT 3;
    EXIT WHEN v_salaries.{{blank:count}} = 0;
    DBMS_OUTPUT.PUT_LINE(v_salaries.COUNT || ' in this batch');
  END LOOP;
  CLOSE c;
END;
/`,
        blanks: { count: ['COUNT'] },
        why: 'Each fetch replaces the collection with up to 3 rows. The second fetch returns 1 row but already sets `c%NOTFOUND`, so `EXIT WHEN c%NOTFOUND` would skip it; stopping when `.COUNT = 0` processes every row.',
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-collection-methods',
    4,
    ['DELETE(n) removes one element; COUNT counts what is left.'],
    [
      {
        key: 'delete',
        code: `DECLARE
  TYPE num_list IS TABLE OF NUMBER;
  v num_list := num_list(10, 20, 30, 40);
BEGIN
  v.DELETE(2);
  DBMS_OUTPUT.PUT_LINE(v.COUNT || ' ' || v.FIRST || ' ' || v.NEXT(1));
END;
/`,
        output: '3 1 3',
        why: 'Deleting element 2 leaves a gap: 3 elements remain, the first index is 1, and the index after 1 is now 3. Loop with `FIRST`/`NEXT` (not `1..COUNT`) over a collection that may have gaps.',
      },
      {
        key: 'delete-range',
        code: `DECLARE
  TYPE num_list IS TABLE OF NUMBER;
  v num_list := num_list(10, 20, 30, 40, 50);
BEGIN
  v.DELETE(2, 3);
  DBMS_OUTPUT.PUT_LINE(v.COUNT || ' ' || v.NEXT(1) || ' ' || v(v.LAST));
END;
/`,
        output: '3 4 50',
        why: '`DELETE(2, 3)` removes elements 2 through 3. Three remain (indexes 1, 4 and 5), so the index after 1 is 4, and `LAST` is still 5, holding 50. The indexes of the others do not shift.',
      },
    ],
  ),
  ...plsqlConceptFamily('plsql-bulk-limit-why', 5, 'Think about a table with 50 million rows.', [
    {
      key: 'memory',
      question:
        'What is the risk of `SELECT … BULK COLLECT INTO` without LIMIT on a very large table?',
      correct: 'Every row is loaded into session memory at once, which can exhaust the PGA',
      wrong: [
        'It silently stops after 10,000 rows',
        'It locks the table until the collection is freed',
        'It raises TOO_MANY_ROWS',
      ],
      why: 'Collections live in session (PGA) memory. Fetch in batches with an explicit cursor and `LIMIT` (often 100 to 1,000 rows), process each batch, and repeat.',
    },
    {
      key: 'batch-size',
      question:
        'A job loops over a 50-million-row table with `FETCH c BULK COLLECT INTO v_rows LIMIT 1000`. How many rows does `v_rows` hold in memory at any time?',
      correct: 'At most 1,000: each fetch replaces the previous batch in the collection',
      wrong: [
        'All 50 million by the end, because each fetch appends to the collection',
        'None: the rows stay in the buffer cache until they are read',
        'One more batch of 1,000 per fetch, until the cursor is closed',
      ],
      why: '`BULK COLLECT INTO` overwrites the collection on every fetch (starting again at index 1), so memory stays at one batch however big the table is. That is why `LIMIT` keeps the PGA bounded.',
    },
  ]),
];

// ---------------------------------------------------------------- Triggers

export const triggerQuestions: readonly QuestionSource[] = [
  ...plsqlConceptFamily(
    'plsql-trigger-new-old',
    1,
    'One holds the row before the change, the other after it.',
    [
      {
        key: 'new',
        question: 'In a row-level UPDATE trigger, what does `:NEW.salary` hold?',
        correct: 'The salary the row will have after the update',
        wrong: [
          'The salary before the update',
          'The salary of the most recently inserted row',
          'The difference between the new and the old salary',
        ],
        why: '`:OLD` is the row before the change and `:NEW` the row after it. In an `INSERT` trigger `:OLD` values are NULL; in a `DELETE` trigger `:NEW` values are.',
      },
      {
        key: 'delete-old',
        question: 'In a row-level DELETE trigger, what does `:OLD.name` hold?',
        correct: 'The name of the row being deleted',
        wrong: [
          'NULL, because the row is being removed',
          'The name of the row that will take its place',
          'The name the row had when it was first inserted',
        ],
        why: 'A deleted row has only a "before" image: `:OLD` holds its values, while every `:NEW` value is NULL. This is how delete triggers log or archive what was removed.',
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-trigger-insert',
    2,
    ['A row trigger runs for every row the statement touches.'],
    [
      {
        key: 'audit',
        tables: true,
        code: `CREATE TABLE audit_log (message VARCHAR2(100));

CREATE OR REPLACE TRIGGER employees_audit
AFTER INSERT ON employees
FOR EACH ROW
BEGIN
  INSERT INTO audit_log VALUES ('Hired ' || :NEW.name);
END;
/
DECLARE
  v_message audit_log.message%TYPE;
BEGIN
  INSERT INTO employees VALUES (5, 'Barbara', 20, 4200);
  SELECT message INTO v_message FROM audit_log;
  DBMS_OUTPUT.PUT_LINE(v_message);
END;
/`,
        output: 'Hired Barbara',
        why: 'The trigger fires after each inserted row, and `:NEW.name` is the name being inserted, so the audit table gets one message.',
      },
      {
        key: 'insert-select',
        tables: true,
        code: `CREATE TABLE audit_log (message VARCHAR2(100));

CREATE OR REPLACE TRIGGER employees_copy_log
AFTER INSERT ON employees
FOR EACH ROW
BEGIN
  INSERT INTO audit_log VALUES (:NEW.name || ' in ' || :NEW.dept_id);
END;
/
DECLARE
  v_count NUMBER;
  v_last  audit_log.message%TYPE;
BEGIN
  INSERT INTO employees
    SELECT id + 10, name || 'II', dept_id, salary FROM employees WHERE dept_id = 10;
  SELECT COUNT(*), MAX(message) INTO v_count, v_last FROM audit_log;
  DBMS_OUTPUT.PUT_LINE(v_count || ' ' || v_last);
END;
/`,
        output: '2 LinusII in 10',
        why: 'One `INSERT … SELECT` statement inserts two rows (the copies of Ada and Linus), and the row trigger fires for each, so there are two messages. `MAX` picks the alphabetically last one.',
      },
    ],
  ),
  ...plsqlBlankFamily(
    'plsql-trigger-each-row',
    3,
    'Without this clause a trigger fires once per statement.',
    [
      {
        key: 'row-level',
        tables: true,
        prompt: 'Make the trigger fire once for every updated row, so it can use `:NEW`.',
        template: `CREATE OR REPLACE TRIGGER salary_floor
BEFORE UPDATE OF salary ON employees
{{blank:each}}
BEGIN
  IF :NEW.salary < 1000 THEN
    :NEW.salary := 1000;
  END IF;
END;
/`,
        blanks: { each: ['FOR EACH ROW'] },
        why: '`FOR EACH ROW` makes it a row-level trigger: it runs per row and can read and (in a BEFORE trigger) change `:NEW`. A statement-level trigger cannot use `:NEW` or `:OLD`.',
      },
      {
        key: 'deleted-names',
        tables: true,
        prompt:
          'Make the trigger run once for every deleted row, and log the name of the row being deleted.',
        template: `CREATE TABLE audit_log (message VARCHAR2(100));

CREATE OR REPLACE TRIGGER log_leavers
AFTER DELETE ON employees
{{blank:each}}
BEGIN
  INSERT INTO audit_log VALUES ('left: ' || :{{blank:old}}.name);
END;
/
BEGIN
  DELETE FROM employees WHERE dept_id = 10;
END;
/`,
        blanks: { each: ['FOR EACH ROW'], old: ['OLD'] },
        why: 'Only a row-level trigger (`FOR EACH ROW`) has a current row. In a DELETE trigger the values of the removed row are in `:OLD`; `:NEW` is all NULL.',
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-trigger-before',
    4,
    ['A BEFORE row trigger can change :NEW before the row is written.'],
    [
      {
        key: 'no-pay-cut',
        tables: true,
        code: `CREATE OR REPLACE TRIGGER no_pay_cut
BEFORE UPDATE OF salary ON employees
FOR EACH ROW
BEGIN
  IF :NEW.salary < :OLD.salary THEN
    :NEW.salary := :OLD.salary;
  END IF;
END;
/
DECLARE
  v_salary employees.salary%TYPE;
BEGIN
  UPDATE employees SET salary = 100 WHERE id = 1;
  SELECT salary INTO v_salary FROM employees WHERE id = 1;
  DBMS_OUTPUT.PUT_LINE(v_salary);
END;
/`,
        output: '5000',
        why: "The update tries to lower Ada's salary to 100; the trigger sets `:NEW.salary` back to the old 5000 before the row is written. (Only BEFORE row triggers can change `:NEW`.)",
      },
      {
        key: 'cap-raise',
        tables: true,
        code: `CREATE OR REPLACE TRIGGER cap_raise
BEFORE UPDATE OF salary ON employees
FOR EACH ROW
BEGIN
  IF :NEW.salary > :OLD.salary * 1.1 THEN
    :NEW.salary := :OLD.salary * 1.1;
  END IF;
END;
/
DECLARE
  v_total NUMBER;
BEGIN
  UPDATE employees SET salary = salary + 450 WHERE dept_id = 10;
  SELECT SUM(salary) INTO v_total FROM employees WHERE dept_id = 10;
  DBMS_OUTPUT.PUT_LINE(v_total);
END;
/`,
        output: '9850',
        why: "Ada's 5000 + 450 = 5450 is within 10%, so it stays. Linus's 4000 + 450 = 4450 is over 4400, so the trigger lowers `:NEW.salary` to 4400 before the row is written. 5450 + 4400 = 9850.",
      },
    ],
  ),
  ...plsqlOutputFamily(
    'plsql-trigger-level',
    5,
    ['Count how often each kind of trigger fires for one UPDATE.'],
    [
      {
        key: 'row',
        tables: true,
        code: `CREATE TABLE audit_log (message VARCHAR2(100));

CREATE OR REPLACE TRIGGER salary_audit
AFTER UPDATE OF salary ON employees
FOR EACH ROW
BEGIN
  INSERT INTO audit_log VALUES (:OLD.name);
END;
/
DECLARE
  v_count NUMBER;
BEGIN
  UPDATE employees SET salary = salary + 1 WHERE dept_id = 10;
  SELECT COUNT(*) INTO v_count FROM audit_log;
  DBMS_OUTPUT.PUT_LINE(v_count);
END;
/`,
        output: '2',
        why: 'A row-level trigger (`FOR EACH ROW`) fires once per updated row: two employees are in department 10.',
      },
      {
        key: 'statement',
        tables: true,
        code: `CREATE TABLE audit_log (message VARCHAR2(100));

CREATE OR REPLACE TRIGGER salary_audit
AFTER UPDATE OF salary ON employees
BEGIN
  INSERT INTO audit_log VALUES ('salaries changed');
END;
/
DECLARE
  v_count NUMBER;
BEGIN
  UPDATE employees SET salary = salary + 1 WHERE dept_id = 10;
  SELECT COUNT(*) INTO v_count FROM audit_log;
  DBMS_OUTPUT.PUT_LINE(v_count);
END;
/`,
        output: '1',
        why: 'Without `FOR EACH ROW` the trigger is statement-level: it fires once for the `UPDATE`, however many rows it changes (even none).',
      },
    ],
  ),
  ...plsqlConceptFamily(
    'plsql-trigger-mutating',
    5,
    'A row trigger looks at the table while the statement is still changing it.',
    [
      {
        key: 'ora-04091',
        question:
          'A row-level trigger on `employees` runs `SELECT AVG(salary) FROM employees` during an UPDATE of several rows. What happens?',
        correct: 'ORA-04091: the table is mutating, so the trigger cannot read it',
        wrong: [
          'It reads the average before the UPDATE started',
          'It reads the average after the UPDATE finished',
          'It works, but only in BEFORE triggers',
        ],
        why: 'While a statement is changing a table, its row-level triggers may not query that table, because its contents are half-changed. Use a compound trigger, or move the logic out of the trigger.',
      },
      {
        key: 'statement-level',
        question:
          'An AFTER UPDATE trigger on `employees` without FOR EACH ROW runs `SELECT AVG(salary) FROM employees` during an UPDATE of several rows. What happens?',
        correct: 'It works and reads the average after the whole UPDATE',
        wrong: [
          'ORA-04091: the table is mutating, so the trigger cannot read it',
          'It reads the average before the UPDATE started',
          'It runs once per updated row, each time with a different average',
        ],
        why: 'The mutating-table rule applies to row-level triggers. An AFTER statement-level trigger runs once, when the statement has finished changing the table, so it may query it. This is the classic way to check rules across rows.',
      },
    ],
  ),
];
