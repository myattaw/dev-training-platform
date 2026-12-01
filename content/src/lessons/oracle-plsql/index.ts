import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, sql, text } from '../helpers';

const ITEMS = text(`ITEM_ID  LABEL        QTY  UNIT_PRICE
-------  -----------  ---  ----------
    101  Desk lamp     14        23.5
    102  Cable tray     0           8
    103  Monitor arm    6          61`);

export const plsqlLessons: readonly LessonSource[] = [
  {
    skillId: 'plsql-blocks',
    version: 1,
    versions: 'Oracle Database 19c and later; written for Oracle Database 23ai',
    summary:
      'The PL/SQL block (declarations, executable statements and error handlers), its variables and constants, printing with `DBMS_OUTPUT`, and reading one row into variables with `SELECT INTO`.',
    objectives: [
      'Write an anonymous block with `DECLARE`, `BEGIN`, `EXCEPTION` and `END`, and run it.',
      'Declare variables and constants, assign with `:=`, and predict what an unassigned variable holds.',
      'Anchor variable types to table columns with `%TYPE` and to whole rows with `%ROWTYPE`.',
      'Read a single row with `SELECT INTO`, and handle `NO_DATA_FOUND` and `TOO_MANY_ROWS`.',
      'Explain how nested blocks scope their variables.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'PL/SQL is Oracle’s procedural language. Its unit of code is the block: an optional declaration section, the statements to run, an optional exception section, and `END;`. A block without a name is an anonymous block; procedures, functions and triggers are named blocks with the same structure.',
      },
      {
        kind: 'code',
        caption:
          'The parts of a block. In SQL*Plus and SQL Developer, a line with a single `/` runs it.',
        code: sql(`DECLARE
  -- declarations: variables, constants, cursors, types
  v_greeting VARCHAR2(30) := 'Stock check';
BEGIN
  -- executable statements (at least one)
  DBMS_OUTPUT.PUT_LINE(v_greeting);
EXCEPTION
  -- handlers for errors raised in BEGIN
  WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE('Something went wrong');
    RAISE;
END;
/`),
      },
      {
        kind: 'paragraph',
        text: '`DBMS_OUTPUT.PUT_LINE` writes a line to a buffer on the server. The client shows the buffer only after the block ends, and only if output is enabled: `SET SERVEROUTPUT ON` in SQL*Plus, SQLcl and SQL Developer. The examples below read this `items` table.',
      },
      { kind: 'code', caption: 'The items table.', code: ITEMS },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Assignment is `:=`. A single `=` is comparison, as in SQL. The common convention of prefixes (`v_` for variables, `c_` for constants, `p_` for parameters) keeps PL/SQL names from colliding with column names in embedded SQL.',
      },
    ],
    concepts: [
      {
        term: 'Variables and their initial value',
        text: 'A variable is declared as `name type [:= value]` (or `DEFAULT value`). Without a value it starts as NULL, and arithmetic with NULL stays NULL. A variable declared `NOT NULL` must be given a value in its declaration.',
      },
      {
        term: 'Constants',
        text: '`c_rate CONSTANT NUMBER := 0.2;` must be initialized and cannot be assigned again; the compiler rejects any attempt.',
      },
      {
        term: '`%TYPE` and `%ROWTYPE`',
        text: '`v_qty items.qty%TYPE` gives the variable the data type of the column, and `r_item items%ROWTYPE` a record with one field per column (`r_item.label`). If the column is widened later, the code follows after recompilation instead of overflowing.',
      },
      {
        term: 'Sizes are enforced',
        text: 'Assigning a string longer than a `VARCHAR2(n)` variable, or a number with too many digits before the decimal point for a `NUMBER(p, s)`, raises `VALUE_ERROR` (ORA-06502) at run time. Extra digits after the point are rounded: `NUMBER(4, 1)` turns 12.36 into 12.4.',
      },
      {
        term: '`SELECT INTO`',
        text: 'Inside PL/SQL, a query must say where its result goes: `SELECT label, qty INTO v_label, v_qty FROM ...`. It must return exactly one row: zero rows raises `NO_DATA_FOUND` (ORA-01403) and more than one raises `TOO_MANY_ROWS` (ORA-01422).',
      },
      {
        term: 'Aggregates always return one row',
        text: 'An aggregate query without `GROUP BY` returns one row even when no rows match, so `SELECT INTO` never raises `NO_DATA_FOUND` for it. `COUNT(*)` gives 0; `SUM`, `MAX` and the others give NULL.',
        code: sql(`SELECT COUNT(*), MAX(unit_price)
INTO v_count, v_max
FROM items
WHERE qty > 100;      -- v_count = 0, v_max = NULL, no exception`),
      },
      {
        term: 'Nested blocks and scope',
        text: 'A block can contain blocks. An inner declaration with the same name hides the outer variable inside the inner block only. Label the outer block (`<<outer_blk>>`) to reach the hidden variable as `outer_blk.name`.',
      },
      {
        term: 'Empty strings',
        text: "Oracle’s SQL rule holds in PL/SQL too: `''` is NULL. A `VARCHAR2` variable assigned `''` is NULL, and a test such as `v_code = ''` is never true.",
      },
    ],
    examples: [
      {
        title: 'Variables, a constant and output',
        goal: 'Compute a price including 20 percent tax and print it.',
        code: sql(`DECLARE
  c_tax_rate CONSTANT NUMBER := 0.2;
  v_net      NUMBER(8, 2) := 49.90;
  v_gross    NUMBER(8, 2);
BEGIN
  v_gross := v_net * (1 + c_tax_rate);
  DBMS_OUTPUT.PUT_LINE('Gross: ' || v_gross);
END;
/
-- Gross: 59.88`),
        steps: [
          'The constant and `v_net` are initialized in their declarations; `v_gross` starts as NULL.',
          '49.90 × 1.2 = 59.88, which fits `NUMBER(8, 2)` exactly.',
          '`||` converts the number to text implicitly and joins it to the label.',
        ],
      },
      {
        title: 'Reading one row with %TYPE variables',
        goal: 'Print the label and stock of one item.',
        code: sql(`DECLARE
  v_label items.label%TYPE;
  v_qty   items.qty%TYPE;
BEGIN
  SELECT label, qty
  INTO v_label, v_qty
  FROM items
  WHERE item_id = 103;

  DBMS_OUTPUT.PUT_LINE(v_label || ': ' || v_qty || ' in stock');
END;
/
-- Monitor arm: 6 in stock`),
        steps: [
          'The variables take the column types, so they always fit the values read.',
          'The `INTO` list matches the select list by position: first column into the first variable.',
          'The primary key guarantees at most one row, and item 103 exists, so exactly one row is read.',
        ],
      },
      {
        title: 'When no row, or too many, match',
        goal: 'Handle a lookup that may find nothing or several rows.',
        code: sql(`DECLARE
  v_label items.label%TYPE;
BEGIN
  SELECT label INTO v_label FROM items WHERE qty > 5;
  DBMS_OUTPUT.PUT_LINE('Found ' || v_label);
EXCEPTION
  WHEN NO_DATA_FOUND THEN
    DBMS_OUTPUT.PUT_LINE('No item matches');
  WHEN TOO_MANY_ROWS THEN
    DBMS_OUTPUT.PUT_LINE('More than one item matches');
END;
/
-- More than one item matches`),
        steps: [
          'Two items have more than 5 in stock (101 and 103), so `SELECT INTO` raises `TOO_MANY_ROWS`.',
          'The rest of the `BEGIN` section is skipped, and control jumps to the matching handler.',
          'With `qty > 50` the query would find no rows and the `NO_DATA_FOUND` handler would run instead.',
          'Without the handlers, the error would end the block and be reported to the caller as ORA-01422.',
        ],
      },
      {
        title: 'A hidden variable in a nested block',
        goal: 'See which variable a name refers to inside and after an inner block.',
        code: sql(`<<outer_blk>>
DECLARE
  v_level VARCHAR2(10) := 'outer';
BEGIN
  DECLARE
    v_level VARCHAR2(10) := 'inner';
  BEGIN
    DBMS_OUTPUT.PUT_LINE(v_level || ' / ' || outer_blk.v_level);
  END;
  DBMS_OUTPUT.PUT_LINE(v_level);
END;
/
-- inner / outer
-- outer`),
        steps: [
          'Inside the inner block, `v_level` means the inner variable, which hides the outer one.',
          'The label makes the outer variable reachable as `outer_blk.v_level`.',
          'When the inner block ends, its variable disappears and `v_level` refers to the outer one again.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Adding to an unassigned variable',
        text: 'A declared variable without a value is NULL, and `NULL + 10` is NULL. The total never changes and no error is raised; `||` then prints nothing where the number should be.',
        wrong: fragment(
          'sql',
          `DECLARE
  v_total NUMBER;
BEGIN
  v_total := v_total + 10;
  DBMS_OUTPUT.PUT_LINE('Total: ' || v_total);   -- prints "Total: "
END;`,
        ),
        right: fragment('sql', 'v_total NUMBER := 0;'),
      },
      {
        title: 'Expecting `SELECT INTO` to take the first row',
        text: '`SELECT INTO` does not pick one of several rows. Narrow the query to a unique key, aggregate, or loop over a cursor when several rows are expected.',
      },
      {
        title: 'Seeing no output',
        text: '`DBMS_OUTPUT` writes to a buffer that the client displays only when server output is on. Run `SET SERVEROUTPUT ON` once per session (or enable the DBMS Output panel in your tool) before running the block.',
      },
      {
        title: 'Hard-coding sizes that are too small',
        text: 'A `VARCHAR2(10)` variable that receives a longer label fails with ORA-06502. PL/SQL never truncates silently. Declare variables with `%TYPE` so they match the column.',
      },
      {
        title: 'Writing `=` for assignment',
        text: '`v_total = 10;` is not a statement; the block fails to compile. Use `:=` for assignment and keep `=` for comparisons.',
      },
    ],
    api: [
      {
        name: 'Anonymous block',
        signature: '[DECLARE ...] BEGIN ... [EXCEPTION ...] END;',
        summary: 'The basic PL/SQL unit; `/` runs it in SQL*Plus-style tools.',
      },
      { name: ':=', signature: 'v_name := expression;', summary: 'Assignment.' },
      {
        name: 'CONSTANT',
        signature: 'c_name CONSTANT type := value;',
        summary: 'A value that cannot change after declaration.',
      },
      {
        name: '%TYPE',
        signature: 'v_name table.column%TYPE;',
        summary: 'Uses the data type of a column or another variable.',
      },
      {
        name: '%ROWTYPE',
        signature: 'r_name table%ROWTYPE;',
        summary: 'A record with one field per column.',
      },
      {
        name: 'SELECT INTO',
        signature: 'SELECT a, b INTO v_a, v_b FROM ... ;',
        summary: 'Reads exactly one row into variables.',
      },
      {
        name: 'DBMS_OUTPUT.PUT_LINE',
        signature: 'DBMS_OUTPUT.PUT_LINE(text);',
        summary: 'Writes a line to the output buffer.',
      },
    ],
    patterns: [
      {
        title: 'Lookups with a fallback',
        text: 'Code that reads an optional setting wraps the `SELECT INTO` in its own inner block with a `NO_DATA_FOUND` handler that assigns a default. The outer block carries on either way, and other errors still propagate.',
        code: sql(`BEGIN
  SELECT unit_price INTO v_price FROM items WHERE item_id = p_item_id;
EXCEPTION
  WHEN NO_DATA_FOUND THEN
    v_price := 0;
END;`),
      },
      {
        title: 'Scripts for data fixes',
        text: 'Teams run one-off corrections as anonymous blocks in migration scripts: declare the values at the top, read what is needed with `SELECT INTO`, change data, and print a short summary with `DBMS_OUTPUT` for the deployment log.',
      },
    ],
    docs: [
      doc(
        'Oracle 23ai PL/SQL Language Reference: Overview of PL/SQL',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/overview.html',
      ),
      doc(
        'Oracle 23ai PL/SQL Language Reference: Language fundamentals',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/plsql-language-fundamentals.html',
      ),
      doc(
        'Oracle 23ai PL/SQL Language Reference: SELECT INTO statement',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/SELECT-INTO-statement.html',
      ),
    ],
  },
  {
    skillId: 'plsql-control',
    version: 1,
    versions: 'Oracle Database 19c and later; written for Oracle Database 23ai',
    summary:
      'Choosing what runs with `IF` and `CASE`, repeating work with basic, `WHILE` and `FOR` loops, leaving loops with `EXIT` and `CONTINUE`, and how NULL behaves in every condition.',
    objectives: [
      'Write `IF`/`ELSIF`/`ELSE` chains and predict which branch runs.',
      'Choose between a `CASE` expression and a `CASE` statement, and know what each does when nothing matches.',
      'Write basic, `WHILE` and numeric `FOR` loops, including `REVERSE` ranges.',
      'Control loops with `EXIT WHEN`, `CONTINUE WHEN` and labels.',
      'Predict how a NULL value steers a condition, and test for it explicitly.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Control statements decide which statements run and how often. PL/SQL has two families: conditional statements (`IF` and `CASE`) and loops (the basic `LOOP`, `WHILE` and `FOR`). Every construct ends with its own keyword pair, such as `END IF;`, `END CASE;` and `END LOOP;`, which makes nesting easy to read.',
      },
      {
        kind: 'paragraph',
        text: 'A condition in PL/SQL is a `BOOLEAN` expression with three possible values: `TRUE`, `FALSE` and NULL. Every construct here acts only on `TRUE`. A NULL condition is treated like `FALSE` by `IF`, `WHILE` and `EXIT WHEN`, and that is the source of most surprises.',
      },
      {
        kind: 'code',
        caption: 'A NULL condition never takes the TRUE branch.',
        code: sql(`DECLARE
  v_discount NUMBER;            -- NULL
BEGIN
  IF v_discount > 0 THEN
    DBMS_OUTPUT.PUT_LINE('discounted');
  ELSIF v_discount <= 0 THEN
    DBMS_OUTPUT.PUT_LINE('full price');
  ELSE
    DBMS_OUTPUT.PUT_LINE('discount unknown');
  END IF;
END;
/
-- discount unknown`),
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'The keyword is `ELSIF`: one word, no second E. `ELSEIF` does not compile, and `ELSE IF` opens a new, nested `IF` that then needs its own `END IF;`.',
      },
    ],
    concepts: [
      {
        term: '`IF` chains',
        text: 'Conditions are tested from the top, and only the first `TRUE` branch runs. Order the branches from most specific to least specific; an `ELSE` catches everything else, including NULL conditions.',
      },
      {
        term: '`CASE` expression versus `CASE` statement',
        text: 'A `CASE` expression computes a value (`v := CASE ... END;`) and returns NULL if no `WHEN` matches and there is no `ELSE`. A `CASE` statement runs statements, ends with `END CASE;`, and raises `CASE_NOT_FOUND` (ORA-06592) if nothing matches and there is no `ELSE`.',
      },
      {
        term: 'Simple versus searched `CASE`',
        text: "A simple `CASE v WHEN 'A' THEN ...` compares one value with `=`, so `WHEN NULL` never matches. A searched `CASE WHEN condition THEN ...` takes any condition, including `v IS NULL`.",
      },
      {
        term: 'Basic `LOOP` and `WHILE`',
        text: 'A basic `LOOP` repeats until an `EXIT` or `EXIT WHEN` leaves it, so it always runs at least once if the exit test is at the end. `WHILE condition LOOP` checks before every pass and may run zero times.',
      },
      {
        term: 'Numeric `FOR` loops',
        text: '`FOR i IN low..high LOOP` declares `i` itself; it exists only inside the loop and cannot be assigned. The bounds are evaluated once, before the first pass. If `low` is greater than `high` the loop does not run. `REVERSE` counts down, but the range is still written low..high.',
      },
      {
        term: '`EXIT`, `CONTINUE` and labels',
        text: '`EXIT WHEN c` leaves the innermost loop; `CONTINUE WHEN c` skips to its next pass. With a label such as `<<outer>>` before a loop, `EXIT outer` or `CONTINUE outer` acts on that loop, even from inside a nested one.',
      },
      {
        term: 'Stepped ranges',
        text: 'Oracle Database 21c and later accept a step in a `FOR` loop: `FOR i IN 1..10 BY 3 LOOP` runs with 1, 4, 7 and 10. In older versions, compute the step from the counter.',
      },
    ],
    examples: [
      {
        title: 'An IF/ELSIF chain',
        goal: 'Pick a shipping band from a parcel’s weight.',
        code: sql(`DECLARE
  v_weight_kg NUMBER := 12.5;
  v_band      VARCHAR2(10);
BEGIN
  IF v_weight_kg <= 2 THEN
    v_band := 'small';
  ELSIF v_weight_kg <= 10 THEN
    v_band := 'medium';
  ELSIF v_weight_kg <= 30 THEN
    v_band := 'large';
  ELSE
    v_band := 'freight';
  END IF;
  DBMS_OUTPUT.PUT_LINE('Band: ' || v_band);
END;
/
-- Band: large`),
        steps: [
          '12.5 is not at most 2, and not at most 10, so the first two branches are skipped.',
          '12.5 is at most 30, so the third branch runs and the rest is ignored.',
          'Because each test only checks an upper limit, the order of the branches is what makes the bands correct.',
        ],
      },
      {
        title: 'CASE as a value and as a statement',
        goal: 'Classify a day, then print the opening time for that kind of day.',
        code: sql(`DECLARE
  v_day  VARCHAR2(3) := 'SUN';
  v_kind VARCHAR2(10);
BEGIN
  v_kind := CASE v_day
              WHEN 'SAT' THEN 'weekend'
              WHEN 'SUN' THEN 'weekend'
              ELSE 'weekday'
            END;
  DBMS_OUTPUT.PUT_LINE(v_kind);

  CASE
    WHEN v_kind = 'weekend' THEN DBMS_OUTPUT.PUT_LINE('Opens at 10');
    WHEN v_kind = 'weekday' THEN DBMS_OUTPUT.PUT_LINE('Opens at 8');
  END CASE;
END;
/
-- weekend
-- Opens at 10`),
        steps: [
          'The simple `CASE` expression compares `v_day` with each `WHEN` value and returns `weekend`.',
          'The searched `CASE` statement runs the statements of its first true `WHEN`.',
          'The statement has no `ELSE`. If `v_kind` were NULL, neither `WHEN` would be true and it would raise `CASE_NOT_FOUND`; the expression would just return NULL.',
        ],
      },
      {
        title: 'Three kinds of loop',
        goal: 'Compare when `WHILE`, a basic loop and a reverse `FOR` loop test their conditions.',
        code: sql(`DECLARE
  v_size NUMBER := 5;
  v_left NUMBER := 3;
BEGIN
  WHILE v_size < 100 LOOP
    v_size := v_size * 2;
  END LOOP;
  DBMS_OUTPUT.PUT_LINE('Size: ' || v_size);

  LOOP
    DBMS_OUTPUT.PUT_LINE('Retries left: ' || v_left);
    v_left := v_left - 1;
    EXIT WHEN v_left = 0;
  END LOOP;

  FOR i IN REVERSE 1..3 LOOP
    DBMS_OUTPUT.PUT_LINE('Countdown ' || i);
  END LOOP;
END;
/
-- Size: 160
-- Retries left: 3
-- Retries left: 2
-- Retries left: 1
-- Countdown 3
-- Countdown 2
-- Countdown 1`),
        steps: [
          '`v_size` goes 5, 10, 20, 40, 80. At 80 the test `80 < 100` is still true, so it doubles once more to 160, and then the test fails.',
          'The basic loop prints first and tests at the end, so it prints 3, 2 and 1 and stops when `v_left` reaches 0.',
          '`REVERSE 1..3` runs the counter from 3 down to 1. The counter `i` needs no declaration.',
        ],
      },
      {
        title: 'Nested loops with a label',
        goal: 'Count pairs, skipping some and stopping both loops early.',
        code: sql(`DECLARE
  v_pairs NUMBER := 0;
BEGIN
  <<rows_loop>>
  FOR r IN 1..4 LOOP
    FOR c IN 1..4 LOOP
      CONTINUE WHEN c = r;
      EXIT rows_loop WHEN r + c > 5;
      v_pairs := v_pairs + 1;
    END LOOP;
  END LOOP rows_loop;
  DBMS_OUTPUT.PUT_LINE('Pairs: ' || v_pairs);
END;
/
-- Pairs: 5`),
        steps: [
          'For r = 1: c = 1 is skipped, and c = 2, 3, 4 give sums 3, 4 and 5, all counted (3 pairs).',
          'For r = 2: c = 1 (sum 3) is counted, c = 2 is skipped, c = 3 (sum 5) is counted: 5 pairs so far.',
          'At r = 2, c = 4 the sum is 6, and `EXIT rows_loop` leaves both loops at once; r = 3 and 4 never run.',
          'A plain `EXIT` would only have left the inner loop, and the outer loop would have continued with r = 3.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Writing a descending range as high..low',
        text: '`FOR i IN 3..1 LOOP` runs zero times, without an error. Write `FOR i IN REVERSE 1..3 LOOP`.',
      },
      {
        title: 'Changing the FOR counter to stop early',
        text: 'The counter is read-only, so assigning to it is a compile error (PLS-00363). Leave the loop with `EXIT WHEN` instead.',
        wrong: fragment(
          'sql',
          `FOR i IN 1..100 LOOP
  IF i * i > 50 THEN i := 100; END IF;
END LOOP;`,
        ),
        right: fragment(
          'sql',
          `FOR i IN 1..100 LOOP
  EXIT WHEN i * i > 50;
END LOOP;`,
        ),
      },
      {
        title: 'A CASE statement with no ELSE',
        text: 'If no `WHEN` matches, a `CASE` statement raises `CASE_NOT_FOUND`. When doing nothing is correct, say so with `ELSE NULL;`.',
      },
      {
        title: 'Assuming `NOT` rescues a NULL condition',
        text: '`NOT (v > 0)` is still NULL when `v` is NULL, so it does not select the "other" branch. Handle NULL explicitly with `IS NULL`, or turn it into a value first with `NVL`.',
      },
      {
        title: 'A loop that never ends',
        text: 'A basic `LOOP` whose `EXIT WHEN` test never becomes TRUE (a NULL test counts as not true), or a `WHILE` loop whose variable is never updated, runs forever. Check that every path through the body moves toward the exit condition.',
      },
    ],
    api: [
      {
        name: 'IF',
        signature: 'IF c THEN ... ELSIF c THEN ... ELSE ... END IF;',
        summary: 'Runs the first branch whose condition is TRUE.',
      },
      {
        name: 'CASE expression',
        signature: 'CASE WHEN c THEN value ... [ELSE value] END',
        summary: 'Returns a value; NULL when nothing matches.',
      },
      {
        name: 'CASE statement',
        signature: 'CASE WHEN c THEN statements ... [ELSE ...] END CASE;',
        summary: 'Runs statements; raises `CASE_NOT_FOUND` when nothing matches.',
      },
      {
        name: 'LOOP',
        signature: 'LOOP ... EXIT WHEN c; ... END LOOP;',
        summary: 'Repeats until an `EXIT`.',
      },
      {
        name: 'WHILE',
        signature: 'WHILE c LOOP ... END LOOP;',
        summary: 'Tests before each pass; may run zero times.',
      },
      {
        name: 'FOR',
        signature: 'FOR i IN [REVERSE] low..high LOOP ... END LOOP;',
        summary: 'Counts through a range with a read-only counter.',
      },
      {
        name: 'EXIT / CONTINUE',
        signature: 'EXIT [label] [WHEN c]; CONTINUE [label] [WHEN c];',
        summary: 'Leave a loop, or skip to its next pass.',
      },
    ],
    patterns: [
      {
        title: 'Validation with early exits',
        text: 'Procedures commonly check their inputs at the top with a short `IF` chain that raises an error for each invalid case, so the main logic below can assume valid values and stays flat.',
      },
      {
        title: 'Batch work in a loop',
        text: 'Maintenance jobs process large deletes or updates in chunks: a basic loop deletes up to a fixed number of rows, leaves with `EXIT WHEN SQL%ROWCOUNT = 0` straight after the delete once nothing is left, and otherwise commits and goes round again. This keeps each transaction small.',
      },
    ],
    docs: [
      doc(
        'Oracle 23ai PL/SQL Language Reference: Control statements',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/plsql-control-statements.html',
      ),
      doc(
        'Oracle 23ai PL/SQL Language Reference: FOR LOOP statement',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/FOR-LOOP-statement.html',
      ),
      doc(
        'Oracle 23ai PL/SQL Language Reference: CASE statement',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/CASE-statement.html',
      ),
    ],
  },
  {
    skillId: 'plsql-cursors',
    version: 1,
    versions: 'Oracle Database 19c and later; written for Oracle Database 23ai',
    summary:
      'Processing query results row by row with cursor FOR loops and explicit cursors, reading cursor attributes, and checking what the last SQL statement did with `SQL%ROWCOUNT`.',
    objectives: [
      'Loop over a query with a cursor FOR loop, using an inline query or a named cursor.',
      'Open, fetch from and close an explicit cursor, and stop the loop at the right moment.',
      'Use `%FOUND`, `%NOTFOUND`, `%ROWCOUNT` and `%ISOPEN` on explicit cursors and on the implicit `SQL` cursor.',
      'Declare cursors with parameters and records with `%ROWTYPE`.',
      'Update the row just fetched with `FOR UPDATE` and `WHERE CURRENT OF`, and know when one SQL statement is the better choice.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Every SQL statement that PL/SQL runs uses a cursor: a handle on the work area where the database keeps the statement and its result. For `SELECT INTO`, `INSERT`, `UPDATE`, `DELETE` and `MERGE`, PL/SQL manages an implicit cursor named `SQL`. For queries that return several rows, you either let a cursor FOR loop handle everything, or declare an explicit cursor and drive it yourself.',
      },
      {
        kind: 'code',
        caption: 'Two ways to walk through rows of the items table (shown below).',
        code: sql(`DECLARE
  CURSOR c_low IS
    SELECT item_id, label, qty FROM items WHERE qty < 10 ORDER BY item_id;
  r_low c_low%ROWTYPE;
BEGIN
  -- 1. Cursor FOR loop over an inline query: open, fetch and close are automatic
  FOR r IN (SELECT label FROM items ORDER BY label) LOOP
    DBMS_OUTPUT.PUT_LINE(r.label);
  END LOOP;

  -- 2. Explicit cursor: you open, fetch, test and close
  OPEN c_low;
  LOOP
    FETCH c_low INTO r_low;
    EXIT WHEN c_low%NOTFOUND;
    DBMS_OUTPUT.PUT_LINE(r_low.label || ' is low');
  END LOOP;
  CLOSE c_low;
END;
/
-- Cable tray
-- Desk lamp
-- Monitor arm
-- Cable tray is low
-- Monitor arm is low`),
      },
      { kind: 'code', caption: 'The items table used in this lesson.', code: ITEMS },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Prefer the cursor FOR loop: it cannot forget to close the cursor, and it closes it even when an exception leaves the loop. Before writing any loop, ask whether a single `UPDATE`, `INSERT ... SELECT` or `MERGE` could do the whole job: one set-based statement is shorter and much faster than changing rows one at a time.',
      },
    ],
    concepts: [
      {
        term: 'The implicit cursor `SQL`',
        text: 'After each DML statement or `SELECT INTO`, `SQL%ROWCOUNT` holds the number of rows it affected or returned, and `SQL%FOUND` / `SQL%NOTFOUND` tell whether that number was above zero. The attributes always describe the most recent SQL statement run by the session, so copy `SQL%ROWCOUNT` into a variable immediately if you need it later.',
      },
      {
        term: 'No rows is not an error for DML',
        text: 'An `UPDATE` or `DELETE` whose `WHERE` clause matches nothing completes normally with `SQL%ROWCOUNT = 0`. Only `SELECT INTO` raises `NO_DATA_FOUND`. When "nothing changed" means a problem, test `SQL%NOTFOUND` yourself.',
      },
      {
        term: 'Cursor FOR loops',
        text: '`FOR r IN (query) LOOP` or `FOR r IN cursor_name LOOP` declares the record `r` for you (it exists only inside the loop), opens the cursor, fetches one row per iteration and closes the cursor when the loop ends, by `EXIT`, normally or through an exception.',
      },
      {
        term: 'Explicit cursor attributes',
        text: '`c%ISOPEN` is TRUE between `OPEN` and `CLOSE`. `c%FOUND` and `c%NOTFOUND` report whether the last `FETCH` returned a row (both are NULL before the first fetch). `c%ROWCOUNT` counts the rows fetched so far. Reading `%FOUND`, `%NOTFOUND` or `%ROWCOUNT` of a cursor that is not open, or fetching from it, raises `INVALID_CURSOR`.',
      },
      {
        term: 'A failed FETCH changes nothing',
        text: 'When no row is left, `FETCH` sets `%NOTFOUND` and leaves the `INTO` variables as they were. Code placed between the `FETCH` and the `EXIT WHEN` would therefore see the previous row a second time.',
      },
      {
        term: 'Parameters and `%ROWTYPE`',
        text: 'A cursor can take parameters (`CURSOR c(p_min NUMBER) IS ...`) and be opened with different values each time. `cursor_name%ROWTYPE` declares a record shaped like the cursor’s select list, which is handy when the query does not select whole table rows.',
      },
      {
        term: '`FOR UPDATE` and `WHERE CURRENT OF`',
        text: 'Adding `FOR UPDATE` to the cursor query locks its rows when the cursor is opened, so no other session can change them before you do. Inside the loop, `UPDATE ... WHERE CURRENT OF c` changes exactly the row just fetched. The locks last until `COMMIT` or `ROLLBACK`.',
      },
    ],
    syntax: [
      {
        title: 'Explicit cursor lifecycle',
        code: fragment(
          'sql',
          `CURSOR c_name [(p_param type, ...)] IS select_statement [FOR UPDATE [OF column]];

OPEN c_name [(argument, ...)];
LOOP
  FETCH c_name INTO variable_list | record;
  EXIT WHEN c_name%NOTFOUND;     -- right after the FETCH
  -- process the row
END LOOP;
CLOSE c_name;`,
        ),
      },
    ],
    examples: [
      {
        title: 'A cursor with a parameter, opened twice',
        goal: 'List well-stocked items for two different thresholds, numbering the rows as they are fetched.',
        code: sql(`DECLARE
  CURSOR c_stocked(p_min_qty NUMBER) IS
    SELECT label, qty FROM items WHERE qty >= p_min_qty ORDER BY qty DESC;
BEGIN
  FOR r IN c_stocked(5) LOOP
    DBMS_OUTPUT.PUT_LINE(c_stocked%ROWCOUNT || '. ' || r.label || ' (' || r.qty || ')');
  END LOOP;
  FOR r IN c_stocked(20) LOOP
    DBMS_OUTPUT.PUT_LINE('never printed');
  END LOOP;
  DBMS_OUTPUT.PUT_LINE('done');
END;
/
-- 1. Desk lamp (14)
-- 2. Monitor arm (6)
-- done`),
        steps: [
          'With 5 as the argument, the query returns Desk lamp (14) and Monitor arm (6), highest quantity first.',
          'Inside the loop the cursor is open, so `c_stocked%ROWCOUNT` is 1 for the first row and 2 for the second.',
          'The second loop opens the same cursor again with 20. No item has that many, so the body never runs and no error is raised.',
        ],
      },
      {
        title: 'Checking what DML did',
        goal: 'Count the rows an `UPDATE` changed, and detect an `UPDATE` that matched nothing.',
        code: sql(`DECLARE
  v_repriced PLS_INTEGER;
BEGIN
  UPDATE items SET unit_price = unit_price + 1 WHERE qty > 0;
  v_repriced := SQL%ROWCOUNT;

  UPDATE items SET qty = qty + 10 WHERE item_id = 999;
  IF SQL%NOTFOUND THEN
    DBMS_OUTPUT.PUT_LINE('No item 999');
  END IF;

  DBMS_OUTPUT.PUT_LINE(v_repriced || ' repriced');
END;
/
-- No item 999
-- 2 repriced`),
        steps: [
          'Items 101 and 103 have stock, so the first `UPDATE` changes 2 rows. The count is saved at once, because the next statement replaces it.',
          'No item has id 999. The second `UPDATE` succeeds with 0 rows, so `SQL%NOTFOUND` is TRUE and the message is printed.',
          'At the end, `SQL%ROWCOUNT` would be 0 (it describes the second `UPDATE`); the saved variable still holds 2.',
        ],
      },
      {
        title: 'An explicit cursor that always gets closed',
        goal: 'Total the stock with an explicit cursor, and close it even if processing fails.',
        code: sql(`DECLARE
  CURSOR c_items IS SELECT item_id, label, qty FROM items ORDER BY item_id;
  r       c_items%ROWTYPE;
  v_units NUMBER := 0;
BEGIN
  OPEN c_items;
  LOOP
    FETCH c_items INTO r;
    EXIT WHEN c_items%NOTFOUND;
    v_units := v_units + r.qty;
  END LOOP;
  DBMS_OUTPUT.PUT_LINE(c_items%ROWCOUNT || ' rows, ' || v_units || ' units');
  CLOSE c_items;
EXCEPTION
  WHEN OTHERS THEN
    IF c_items%ISOPEN THEN
      CLOSE c_items;
    END IF;
    RAISE;
END;
/
-- 3 rows, 20 units`),
        steps: [
          'The record `r` takes the shape of the cursor’s select list through `c_items%ROWTYPE`.',
          'The loop exits on the fourth `FETCH`, which finds no row. `%ROWCOUNT` counts only rows actually fetched: 3. The quantities add up to 14 + 0 + 6 = 20.',
          '`%ROWCOUNT` is read before `CLOSE`; afterwards it would raise `INVALID_CURSOR`.',
          'If anything fails while the cursor is open, the handler closes it (`%ISOPEN` is safe to read at any time) and re-raises the error for the caller.',
        ],
      },
      {
        title: 'Locking and updating the fetched row',
        goal: 'Restock every item that has fewer than 5 units, making sure nobody changes those rows meanwhile.',
        code: sql(`DECLARE
  CURSOR c_restock IS
    SELECT item_id, qty FROM items WHERE qty < 5 FOR UPDATE OF qty;
BEGIN
  FOR r IN c_restock LOOP
    UPDATE items SET qty = r.qty + 25 WHERE CURRENT OF c_restock;
  END LOOP;
  COMMIT;
END;
/
-- item 102 now has 25 units; the COMMIT releases the lock`),
        steps: [
          'Opening the cursor locks the matching row (item 102) because of `FOR UPDATE`.',
          '`WHERE CURRENT OF c_restock` updates the row the loop is on, without repeating its key.',
          'The `COMMIT` comes after the loop. Committing inside a `FOR UPDATE` loop releases the locks and makes the next fetch fail.',
          'Without per-row logic, `UPDATE items SET qty = qty + 25 WHERE qty < 5` does the same in one statement and should be preferred.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Testing `%NOTFOUND` too late',
        text: 'If the row is processed before the exit test, the last iteration works with the values left over from the previous row, so the last row is handled twice.',
        wrong: fragment(
          'sql',
          `LOOP
  FETCH c_items INTO r;
  v_units := v_units + r.qty;     -- runs once more after the last row
  EXIT WHEN c_items%NOTFOUND;
END LOOP;`,
        ),
        right: fragment(
          'sql',
          `LOOP
  FETCH c_items INTO r;
  EXIT WHEN c_items%NOTFOUND;
  v_units := v_units + r.qty;
END LOOP;`,
        ),
      },
      {
        title: 'Reading `SQL%ROWCOUNT` after another statement',
        text: 'Any later `SELECT INTO` or DML, including statements inside a procedure you call, replaces the implicit cursor’s attributes. Save the count in a variable right after the statement you care about.',
      },
      {
        title: 'Using a cursor after `CLOSE`',
        text: 'Fetching from a closed cursor, closing it twice, or reading its `%ROWCOUNT` after `CLOSE` raises `INVALID_CURSOR`. Opening a cursor that is already open raises `CURSOR_ALREADY_OPEN`. A cursor FOR loop avoids all of these.',
      },
      {
        title: 'Updating row by row what one statement could do',
        text: 'A loop that fetches each row and runs a separate `UPDATE` for it switches between PL/SQL and SQL for every row. If the change can be written as a `WHERE` clause, one `UPDATE` is simpler and far faster. Committing inside such a loop is worse still: a failure halfway leaves half the rows changed.',
      },
    ],
    api: [
      {
        name: 'CURSOR',
        signature: 'CURSOR c(p NUMBER) IS SELECT ...;',
        summary: 'Declares a named query, optionally with parameters.',
      },
      {
        name: 'OPEN / FETCH / CLOSE',
        signature: 'OPEN c(10); FETCH c INTO r; CLOSE c;',
        summary: 'Runs the query, reads the next row, releases the cursor.',
      },
      {
        name: 'Cursor FOR loop',
        signature: 'FOR r IN c | (SELECT ...) LOOP ... END LOOP;',
        summary: 'Opens, fetches every row into `r` and closes automatically.',
      },
      {
        name: '%FOUND / %NOTFOUND',
        signature: 'c%NOTFOUND, SQL%FOUND',
        summary: 'Whether the last fetch, or the last SQL statement, produced a row.',
      },
      {
        name: '%ROWCOUNT',
        signature: 'c%ROWCOUNT, SQL%ROWCOUNT',
        summary: 'Rows fetched so far, or rows affected by the last SQL statement.',
      },
      {
        name: '%ISOPEN',
        signature: 'c%ISOPEN',
        summary: 'Whether an explicit cursor is open; `SQL%ISOPEN` is always FALSE.',
      },
      {
        name: 'FOR UPDATE / WHERE CURRENT OF',
        signature: '... FOR UPDATE; UPDATE t SET ... WHERE CURRENT OF c;',
        summary: 'Lock the cursor’s rows, then change the row just fetched.',
      },
    ],
    patterns: [
      {
        title: 'Returning result sets to applications',
        text: 'Java, .NET and Python clients usually receive multi-row results from PL/SQL as a cursor variable: a procedure with an `OUT SYS_REFCURSOR` parameter opens the query and the client fetches the rows. The procedure must not close it; the client does.',
        code: sql(`CREATE OR REPLACE PROCEDURE low_stock(p_limit NUMBER, p_rows OUT SYS_REFCURSOR) IS
BEGIN
  OPEN p_rows FOR
    SELECT item_id, label, qty FROM items WHERE qty < p_limit ORDER BY qty;
END low_stock;`),
      },
      {
        title: 'Cursor FOR loops are already batched',
        text: 'With the default optimization level, the compiler makes cursor FOR loops fetch 100 rows at a time behind the scenes. For heavy row-by-row work that also writes data, the next step is `BULK COLLECT` and `FORALL`.',
      },
    ],
    docs: [
      doc(
        'Oracle 23ai PL/SQL Language Reference: Static SQL (cursors)',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/static-sql.html',
      ),
      doc(
        'Oracle 23ai PL/SQL Language Reference: Cursor FOR LOOP statement',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/cursor-FOR-LOOP-statement.html',
      ),
      doc(
        'Oracle 23ai PL/SQL Language Reference: Named cursor attribute',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/named-cursor-attribute.html',
      ),
    ],
  },
  {
    skillId: 'plsql-exceptions',
    version: 1,
    versions: 'Oracle Database 19c and later; written for Oracle Database 23ai',
    summary:
      'How PL/SQL reports and handles errors: exception handlers, predefined exceptions, your own exceptions, `RAISE_APPLICATION_ERROR`, naming Oracle errors with `EXCEPTION_INIT`, and how an unhandled error travels outward.',
    objectives: [
      'Write an `EXCEPTION` section with named handlers and a final `WHEN OTHERS`, and predict which handler runs.',
      'Recognize the common predefined exceptions and the situations that raise them.',
      'Declare and raise your own exceptions, and report business errors with `RAISE_APPLICATION_ERROR`.',
      'Give an Oracle error number a name with `PRAGMA EXCEPTION_INIT`.',
      'Trace how an exception propagates through nested blocks, and log and re-raise instead of hiding errors.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'When a statement fails, PL/SQL raises an exception. The rest of the executable section is skipped and control moves to the `EXCEPTION` section of the same block. If a handler there matches, it runs and the block ends normally, so the enclosing block carries on with its next statement. If no handler matches, the exception leaves the block and the search repeats in the enclosing block, up to the caller, which finally sees an `ORA-` error.',
      },
      {
        kind: 'code',
        caption:
          'Handlers are tested in order; `OR` combines names, and `WHEN OTHERS` must be last.',
        code: fragment(
          'sql',
          `BEGIN
  -- statements
EXCEPTION
  WHEN NO_DATA_FOUND THEN
    -- one exception
  WHEN TOO_MANY_ROWS OR VALUE_ERROR THEN
    -- either of two
  WHEN OTHERS THEN
    -- everything else: log, then RAISE;
END;`,
        ),
      },
      {
        kind: 'list',
        items: [
          '`NO_DATA_FOUND` (ORA-01403): `SELECT INTO` found no row, or a deleted collection element was read.',
          '`TOO_MANY_ROWS` (ORA-01422): `SELECT INTO` found more than one row.',
          '`ZERO_DIVIDE` (ORA-01476): division by zero.',
          '`VALUE_ERROR` (ORA-06502): a value does not fit its variable, or a conversion failed in PL/SQL.',
          '`INVALID_NUMBER` (ORA-01722): text could not be converted to a number inside a SQL statement.',
          '`DUP_VAL_ON_INDEX` (ORA-00001): an insert or update broke a unique constraint.',
          '`INVALID_CURSOR` (ORA-01001) and `CASE_NOT_FOUND` (ORA-06592): misuse of a cursor, and a `CASE` statement with no matching branch.',
        ],
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'There is no "resume next". A handler cannot jump back to the statement after the one that failed. To carry on after a failure, wrap the risky statements in their own inner block with its own handler.',
      },
    ],
    concepts: [
      {
        term: 'Propagation',
        text: 'An exception that no handler in the current block matches propagates to the enclosing block, skipping everything between. An exception raised inside a handler also leaves the block; the other handlers of the same block never see it.',
      },
      {
        term: 'Errors in the declaration section',
        text: 'A block’s handlers cover only its executable section. If a variable’s initial value fails (for example a number too large for its declared precision), the exception goes straight to the enclosing block.',
      },
      {
        term: 'User-defined exceptions',
        text: 'Declare one with `e_name EXCEPTION;` and raise it with `RAISE e_name;`. It follows the usual scope rules, and it is handled by name like a predefined one. If nobody handles it, the caller sees ORA-06510 (unhandled user-defined exception) and `SQLCODE` inside a `WHEN OTHERS` handler returns 1.',
      },
      {
        term: '`RAISE_APPLICATION_ERROR`',
        text: '`RAISE_APPLICATION_ERROR(-20000 to -20999, message)` raises a real Oracle error with your number and text. Client programs receive it like any `ORA-` error, which makes it the standard way to report business rule violations from stored code.',
      },
      {
        term: '`PRAGMA EXCEPTION_INIT`',
        text: 'Many Oracle errors have no predefined name. Declare an exception and bind it to the error number with `PRAGMA EXCEPTION_INIT(e_name, -2291)` in the same declaration section; then `WHEN e_name` catches exactly that error. It works for your own application error numbers too.',
      },
      {
        term: '`SQLCODE`, `SQLERRM` and the backtrace',
        text: 'In a handler, `SQLCODE` returns the error number (negative, except +100 for `NO_DATA_FOUND`) and `SQLERRM` the message with its `ORA-` prefix. Neither can be used directly inside a SQL statement: copy them into variables first. `DBMS_UTILITY.FORMAT_ERROR_BACKTRACE` returns the line where the error was originally raised, which is what logs need.',
      },
      {
        term: 'Re-raising',
        text: '`RAISE;` with no name, allowed only inside a handler, raises the current exception again unchanged. Log first, then re-raise: the caller still learns that the operation failed.',
      },
    ],
    examples: [
      {
        title: 'Reporting a business rule with an application error',
        goal: 'Reject a reservation that asks for more units than are in stock, with a message the client can show.',
        code: sql(`CREATE OR REPLACE PROCEDURE reserve_stock(p_item_id NUMBER, p_qty NUMBER) IS
  v_qty items.qty%TYPE;
BEGIN
  SELECT qty INTO v_qty FROM items WHERE item_id = p_item_id;
  IF p_qty > v_qty THEN
    RAISE_APPLICATION_ERROR(-20010, 'Only ' || v_qty || ' left of item ' || p_item_id);
  END IF;
  UPDATE items SET qty = qty - p_qty WHERE item_id = p_item_id;
EXCEPTION
  WHEN NO_DATA_FOUND THEN
    RAISE_APPLICATION_ERROR(-20011, 'No item ' || p_item_id);
END reserve_stock;
/
BEGIN
  reserve_stock(103, 8);
EXCEPTION
  WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE(SQLCODE);
    DBMS_OUTPUT.PUT_LINE(SQLERRM);
END;
/
-- -20010
-- ORA-20010: Only 6 left of item 103`),
        steps: [
          'Item 103 exists, so the lookup succeeds and `v_qty` is 6. Asking for 8 breaks the rule and `RAISE_APPLICATION_ERROR` raises error -20010.',
          'The procedure’s only handler is for `NO_DATA_FOUND`, so -20010 propagates to the calling block, and the `UPDATE` never runs.',
          'The caller’s `WHEN OTHERS` prints the number and the message. A Java or .NET client would get the same error code and text.',
          'For an unknown item the lookup raises `NO_DATA_FOUND`, which the procedure turns into its own clearer error, -20011.',
        ],
      },
      {
        title: 'Following an exception outward',
        goal: 'Predict which lines run when the innermost block raises an exception it does not handle.',
        code: sql(`DECLARE
  v_label items.label%TYPE;
BEGIN
  DBMS_OUTPUT.PUT_LINE('start');
  BEGIN
    BEGIN
      SELECT label INTO v_label FROM items WHERE qty > 100;
      DBMS_OUTPUT.PUT_LINE('found ' || v_label);
    EXCEPTION
      WHEN TOO_MANY_ROWS THEN
        DBMS_OUTPUT.PUT_LINE('inner: several rows');
    END;
    DBMS_OUTPUT.PUT_LINE('middle continues');
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      DBMS_OUTPUT.PUT_LINE('middle: no rows');
  END;
  DBMS_OUTPUT.PUT_LINE('outer continues');
END;
/
-- start
-- middle: no rows
-- outer continues`),
        steps: [
          'No item has more than 100 units, so the `SELECT INTO` raises `NO_DATA_FOUND`; `found ...` is skipped.',
          'The innermost block handles only `TOO_MANY_ROWS`, so the exception leaves it. `middle continues` is skipped as well, because it belongs to the middle block’s executable section.',
          'The middle block’s handler matches. After it runs, the middle block is finished normally, and the outer block continues with its next line.',
        ],
      },
      {
        title: 'Naming a constraint error',
        goal: 'Turn a foreign key violation into a clear message, without catching every other error too.',
        code: sql(`-- stock_moves.item_id references items.item_id
DECLARE
  e_unknown_item EXCEPTION;
  PRAGMA EXCEPTION_INIT(e_unknown_item, -2291);
BEGIN
  INSERT INTO stock_moves (item_id, qty) VALUES (555, 3);
EXCEPTION
  WHEN e_unknown_item THEN
    DBMS_OUTPUT.PUT_LINE('Item 555 does not exist');
END;
/
-- Item 555 does not exist`),
        steps: [
          'Item 555 is not in `items`, so the insert fails with ORA-02291 (parent key not found), which has no predefined name.',
          '`EXCEPTION_INIT` binds the error number -2291 to `e_unknown_item`, so the named handler catches it.',
          'Any other error, such as a check constraint violation, still propagates: the handler is as narrow as the problem it knows how to handle.',
        ],
      },
      {
        title: 'Handling an error per iteration',
        goal: 'Skip the item that fails a check and keep processing the others.',
        code: sql(`DECLARE
  e_out_of_stock EXCEPTION;
BEGIN
  FOR r IN (SELECT item_id, qty FROM items ORDER BY item_id) LOOP
    BEGIN
      IF r.qty = 0 THEN
        RAISE e_out_of_stock;
      END IF;
      DBMS_OUTPUT.PUT_LINE(r.item_id || ': ok');
    EXCEPTION
      WHEN e_out_of_stock THEN
        DBMS_OUTPUT.PUT_LINE(r.item_id || ': out of stock, skipped');
    END;
  END LOOP;
END;
/
-- 101: ok
-- 102: out of stock, skipped
-- 103: ok`),
        steps: [
          'The inner block inside the loop body has its own handler, so an exception ends only the current iteration’s block.',
          'Item 102 has no stock: `RAISE` jumps to the handler, which prints a message, and the loop goes on with item 103.',
          'Without the inner block, the first `RAISE` would leave the loop and the outer block entirely.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Swallowing every error',
        text: '`WHEN OTHERS THEN NULL;` turns any failure, including ones you never expected, into apparent success. Data is left half-changed and nobody is told. Handle the errors you expect by name, and in `WHEN OTHERS` record what happened and re-raise.',
        wrong: fragment(
          'sql',
          `EXCEPTION
  WHEN OTHERS THEN
    NULL;`,
        ),
        right: fragment(
          'sql',
          `EXCEPTION
  WHEN OTHERS THEN
    log_error(SQLCODE, SQLERRM, DBMS_UTILITY.FORMAT_ERROR_BACKTRACE);
    RAISE;`,
        ),
      },
      {
        title: 'Putting `WHEN OTHERS` before named handlers',
        text: 'Because `WHEN OTHERS` matches everything, Oracle requires it to be the last handler; a block with handlers after it does not compile.',
      },
      {
        title: 'Expecting a block to handle its own declaration errors',
        text: 'A failing initial value in `DECLARE` is raised before the block’s `BEGIN`, so its own handlers never see it. Assign risky values in the executable section, or handle the error in the enclosing block.',
      },
      {
        title: 'Using `SQLERRM` directly in an INSERT',
        text: '`SQLCODE` and `SQLERRM` are PL/SQL functions that SQL statements cannot call. Assign them to local variables, then insert the variables.',
        wrong: fragment('sql', `INSERT INTO error_log (code, message) VALUES (SQLCODE, SQLERRM);`),
        right: fragment(
          'sql',
          `v_code := SQLCODE;
v_message := SQLERRM;
INSERT INTO error_log (code, message) VALUES (v_code, v_message);`,
        ),
      },
      {
        title: 'Choosing an application error number outside the range',
        text: '`RAISE_APPLICATION_ERROR` accepts only -20000 to -20999. Any other number makes the call itself fail with a different error. Keep a list of your application’s numbers, for example as constants in a package.',
      },
    ],
    api: [
      {
        name: 'EXCEPTION section',
        signature: 'EXCEPTION WHEN name [OR name] THEN ... WHEN OTHERS THEN ...',
        summary: 'Handlers for errors raised in the block’s executable section.',
      },
      {
        name: 'RAISE',
        signature: 'RAISE e_name; | RAISE;',
        summary: 'Raises a named exception, or re-raises the current one inside a handler.',
      },
      {
        name: 'RAISE_APPLICATION_ERROR',
        signature: 'RAISE_APPLICATION_ERROR(-20000..-20999, message [, keep_stack])',
        summary: 'Raises an Oracle error with your own number and message.',
      },
      {
        name: 'PRAGMA EXCEPTION_INIT',
        signature: 'PRAGMA EXCEPTION_INIT(e_name, -error_number);',
        summary: 'Associates an exception name with an Oracle error number.',
      },
      {
        name: 'SQLCODE / SQLERRM',
        signature: 'v_code := SQLCODE; v_text := SQLERRM;',
        summary: 'Number and message of the exception being handled.',
      },
      {
        name: 'DBMS_UTILITY.FORMAT_ERROR_BACKTRACE',
        signature: 'DBMS_UTILITY.FORMAT_ERROR_BACKTRACE',
        summary: 'The call stack down to the line where the error was raised.',
      },
    ],
    patterns: [
      {
        title: 'Central error logging',
        text: 'Teams write one logging procedure, often declared with `PRAGMA AUTONOMOUS_TRANSACTION` and its own `COMMIT`, so the log row survives when the failed transaction is rolled back. Every `WHEN OTHERS` handler calls it with `SQLCODE`, `SQLERRM` and the backtrace, then re-raises.',
      },
      {
        title: 'An error catalog in a package',
        text: 'A package specification holds the application’s error numbers as constants and named exceptions bound with `EXCEPTION_INIT`. Code raises `RAISE_APPLICATION_ERROR(errors.c_out_of_stock, ...)` and callers catch `errors.e_out_of_stock` by name, instead of repeating magic numbers.',
      },
    ],
    docs: [
      doc(
        'Oracle 23ai PL/SQL Language Reference: PL/SQL error handling',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/plsql-error-handling.html',
      ),
      doc(
        'Oracle 23ai PL/SQL Language Reference: RAISE statement',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/RAISE-statement.html',
      ),
      doc(
        'Oracle 23ai PL/SQL Language Reference: EXCEPTION_INIT pragma',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/EXCEPTION_INIT-pragma.html',
      ),
    ],
  },
  {
    skillId: 'plsql-subprograms',
    version: 1,
    versions: 'Oracle Database 19c and later; written for Oracle Database 23ai',
    summary:
      'Stored procedures and functions: creating and calling them, `IN`, `OUT` and `IN OUT` parameters, defaults and named notation, and the rules for functions called from SQL.',
    objectives: [
      'Create procedures and functions with `CREATE OR REPLACE`, and decide which one an operation should be.',
      'Choose between `IN`, `OUT` and `IN OUT`, and predict the value a caller sees afterwards.',
      'Call subprograms with positional and named notation, and give parameters default values.',
      'Call a function from SQL, and know the restrictions that apply there.',
      'Find and fix compilation errors, including the common ones in parameter lists and `RETURN` statements.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A subprogram is a named PL/SQL block with parameters. A procedure performs an action and is called as a statement on its own. A function computes a value, declares its type with `RETURN type`, and is called inside an expression, including in SQL queries. `CREATE OR REPLACE` stores either one in the database, where any session with the privilege can run it.',
      },
      {
        kind: 'code',
        caption: 'A procedure and a function. `IS` and `AS` are interchangeable.',
        code: sql(`CREATE OR REPLACE PROCEDURE set_price(p_item_id IN NUMBER, p_price IN NUMBER) IS
BEGIN
  UPDATE items SET unit_price = p_price WHERE item_id = p_item_id;
END set_price;
/
CREATE OR REPLACE FUNCTION label_of(p_item_id IN NUMBER) RETURN VARCHAR2 IS
  v_label items.label%TYPE;
BEGIN
  SELECT label INTO v_label FROM items WHERE item_id = p_item_id;
  RETURN v_label;
END label_of;
/
BEGIN
  set_price(102, 9);                           -- a statement
  DBMS_OUTPUT.PUT_LINE(label_of(102));         -- an expression
END;
/
-- Cable tray`),
      },
      {
        kind: 'paragraph',
        text: 'Parameter and return types are written without a size: `VARCHAR2`, not `VARCHAR2(30)`; `%TYPE` is allowed. The size comes from the actual argument at run time.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'A subprogram with errors is still stored, but marked invalid, and every call fails until it is fixed. In SQL*Plus or SQLcl, `SHOW ERRORS` lists the problems right after the `CREATE`; the `USER_ERRORS` view holds them too.',
      },
    ],
    concepts: [
      {
        term: '`IN` parameters',
        text: 'The default mode. The subprogram can read the value but not assign to it; an assignment is a compile error. The caller may pass any expression.',
      },
      {
        term: '`OUT` parameters',
        text: 'Pass a result back. Inside the subprogram the parameter starts as NULL, whatever the caller’s variable held, and its final value is copied back only if the subprogram ends normally. The caller must pass a variable, not a literal.',
      },
      {
        term: '`IN OUT` parameters',
        text: 'Receive the caller’s value and pass a changed value back. Use it when the subprogram updates something the caller already has, such as a running total.',
      },
      {
        term: 'Defaults and named notation',
        text: "`p_level VARCHAR2 DEFAULT 'INFO'` makes an argument optional. Named notation (`p_level => 'WARN'`) states which parameter gets which value, allows any order, and lets you skip optional parameters in the middle. Positional arguments may come first, followed by named ones.",
      },
      {
        term: 'Every path must return',
        text: 'A function must execute a `RETURN value` statement on every path. If execution reaches the final `END`, the call fails at run time with ORA-06503 (function returned without value); the compiler does not catch it.',
      },
      {
        term: 'Functions in SQL',
        text: 'A stored function with SQL-compatible parameter and return types can be used in `SELECT`, `WHERE` and `ORDER BY`. A function called from a query must not change data: DML inside it fails with ORA-14551. It should also be deterministic in practice, because the query may call it any number of times.',
      },
      {
        term: 'Local subprograms',
        text: 'A block, procedure or package body can declare its own procedures and functions at the end of its declaration section, after the variables. They are visible only inside that unit, which keeps helpers out of the schema.',
      },
    ],
    syntax: [
      {
        title: 'Headers',
        code: fragment(
          'sql',
          `CREATE [OR REPLACE] PROCEDURE name (
  p_a [IN] type [DEFAULT value],
  p_b OUT type,
  p_c IN OUT [NOCOPY] type
) IS
  -- local declarations
BEGIN
  ...
END name;

CREATE [OR REPLACE] FUNCTION name (p_a type, ...) RETURN type IS
BEGIN
  ...
  RETURN expression;
END name;`,
        ),
      },
    ],
    examples: [
      {
        title: 'A function used in a query',
        goal: 'Compute the stock value of each item in SQL, with one definition of the calculation.',
        code: sql(`CREATE OR REPLACE FUNCTION stock_value(p_qty NUMBER, p_price NUMBER)
  RETURN NUMBER
IS
BEGIN
  RETURN NVL(p_qty, 0) * NVL(p_price, 0);
END stock_value;
/
SELECT label, stock_value(qty, unit_price) AS value
FROM items
ORDER BY item_id;

-- LABEL         VALUE
-- Desk lamp       329
-- Cable tray        0
-- Monitor arm     366`),
        steps: [
          'The function only reads its parameters and returns a number, so SQL can call it once per row.',
          '14 × 23.5 = 329 and 6 × 61 = 366; the cable tray has no stock, so its value is 0.',
          '`NVL` makes the function return 0 instead of NULL when a column is NULL. Deciding what NULL means is part of a function’s contract.',
        ],
      },
      {
        title: 'IN, OUT and IN OUT together',
        goal: 'Ship what is available for an order and add the rest to a running backlog.',
        code: sql(`CREATE OR REPLACE PROCEDURE split_order(
  p_wanted    IN     NUMBER,
  p_available IN     NUMBER,
  p_shipped   OUT    NUMBER,
  p_backlog   IN OUT NUMBER
) IS
BEGIN
  p_shipped := LEAST(p_wanted, p_available);
  p_backlog := p_backlog + (p_wanted - p_shipped);
END split_order;
/
DECLARE
  v_shipped NUMBER;
  v_backlog NUMBER := 3;
BEGIN
  split_order(10, 6, v_shipped, v_backlog);
  DBMS_OUTPUT.PUT_LINE('shipped ' || v_shipped || ', backlog ' || v_backlog);
END;
/
-- shipped 6, backlog 7`),
        steps: [
          'The two `IN` arguments are literals; the `OUT` and `IN OUT` arguments must be variables, because values are copied back into them.',
          '`p_shipped` starts as NULL and is set to `LEAST(10, 6)` = 6.',
          '`p_backlog` arrives as 3 and grows by the 4 units that could not ship, so the caller’s variable becomes 7.',
        ],
      },
      {
        title: 'Defaults and named notation',
        goal: 'Write a logging procedure whose common calls stay short.',
        code: sql(`CREATE OR REPLACE PROCEDURE log_event(
  p_text   VARCHAR2,
  p_level  VARCHAR2 DEFAULT 'INFO',
  p_source VARCHAR2 DEFAULT 'app'
) IS
BEGIN
  DBMS_OUTPUT.PUT_LINE('[' || p_level || '] ' || p_source || ': ' || p_text);
END log_event;
/
BEGIN
  log_event('started');
  log_event('low stock', p_source => 'stock');
  log_event(p_level => 'WARN', p_text => 'retrying');
END;
/
-- [INFO] app: started
-- [INFO] stock: low stock
-- [WARN] app: retrying`),
        steps: [
          'The first call passes only the required text; both defaults apply.',
          'The second call mixes notations: the text by position, then `p_source` by name, which skips `p_level` and keeps its default.',
          'The third call names every argument it passes, in any order. Named calls also keep working if someone later adds another optional parameter.',
        ],
      },
      {
        title: 'A local function',
        goal: 'Reuse a small calculation inside one block without creating a schema object.',
        code: sql(`DECLARE
  v_total NUMBER := 0;

  FUNCTION with_tax(p_amount NUMBER, p_rate NUMBER DEFAULT 0.25) RETURN NUMBER IS
  BEGIN
    RETURN ROUND(p_amount * (1 + p_rate), 2);
  END with_tax;
BEGIN
  FOR r IN (SELECT qty, unit_price FROM items WHERE qty > 0) LOOP
    v_total := v_total + with_tax(r.qty * r.unit_price);
  END LOOP;
  DBMS_OUTPUT.PUT_LINE(v_total);
END;
/
-- 868.75`),
        steps: [
          'The function is declared after the variable, at the end of the declaration section, and exists only in this block.',
          'Two items have stock: 329 × 1.25 = 411.25 and 366 × 1.25 = 457.5.',
          'Their sum, 868.75, is printed. Move such a function into a package once other code needs it too.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Assigning to an `IN` parameter',
        text: 'A parameter without a mode is `IN`, which is read-only. Assigning to it makes the subprogram fail to compile (PLS-00363). Copy the value into a local variable, or declare the parameter `IN OUT` if the caller should see the change.',
        wrong: fragment(
          'sql',
          `PROCEDURE clamp_qty(p_qty NUMBER) IS
BEGIN
  IF p_qty < 0 THEN p_qty := 0; END IF;
END;`,
        ),
        right: fragment(
          'sql',
          `PROCEDURE clamp_qty(p_qty IN OUT NUMBER) IS
BEGIN
  IF p_qty < 0 THEN p_qty := 0; END IF;
END;`,
        ),
      },
      {
        title: 'Giving parameters a size',
        text: '`p_label VARCHAR2(30)` in a parameter list, or `RETURN VARCHAR2(30)`, is a syntax error. Write the type without a size, or anchor it with `%TYPE`.',
      },
      {
        title: 'A path without `RETURN`',
        text: 'An `IF` that returns only in some branches compiles, but a call that takes the other path fails with ORA-06503. End the function with a `RETURN` that covers the remaining cases, or add an `ELSE` branch.',
      },
      {
        title: 'Changing data in a function used by a query',
        text: 'A function that runs `INSERT`, `UPDATE` or `DELETE` cannot be called from a `SELECT` (ORA-14551). Keep functions that SQL calls free of side effects, and put actions in procedures.',
      },
      {
        title: 'Relying on an `OUT` value after a failure',
        text: 'When the subprogram ends with an unhandled exception, `OUT` and `IN OUT` values are not copied back, so the caller’s variables keep their earlier values. Do not read them as results in the caller’s handler.',
      },
    ],
    api: [
      {
        name: 'CREATE OR REPLACE PROCEDURE',
        signature: 'CREATE OR REPLACE PROCEDURE p(args) IS ... END p;',
        summary: 'Stores a procedure, keeping its grants when it is replaced.',
      },
      {
        name: 'CREATE OR REPLACE FUNCTION',
        signature: 'CREATE OR REPLACE FUNCTION f(args) RETURN type IS ... END f;',
        summary: 'Stores a function that returns one value.',
      },
      {
        name: 'Parameter modes',
        signature: 'IN | OUT | IN OUT [NOCOPY]',
        summary:
          'Read-only input, result, or both; `NOCOPY` asks to pass large values by reference.',
      },
      {
        name: 'Named notation',
        signature: 'proc(p_name => value)',
        summary: 'Passes an argument to a parameter by name.',
      },
      {
        name: 'SHOW ERRORS / USER_ERRORS',
        signature: 'SHOW ERRORS PROCEDURE p',
        summary: 'Lists compilation errors of a stored unit.',
      },
      {
        name: 'DROP',
        signature: 'DROP PROCEDURE p; DROP FUNCTION f;',
        summary: 'Removes a stored subprogram.',
      },
    ],
    patterns: [
      {
        title: 'Procedures as the API of the database',
        text: 'Many systems let applications change data only through procedures such as `place_order` or `cancel_order`. The application user gets `EXECUTE` on them but no direct table privileges, and every business rule is enforced in one place, whichever client calls it.',
      },
      {
        title: 'Functions for derived values in reports',
        text: 'Calculations used by many queries (prices with tax, working days between dates) live in functions, often marked `DETERMINISTIC` when the result depends only on the arguments. For very hot queries, check whether plain SQL expressions or a virtual column are faster, since each call switches from SQL to PL/SQL.',
      },
    ],
    docs: [
      doc(
        'Oracle 23ai PL/SQL Language Reference: PL/SQL subprograms',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/plsql-subprograms.html',
      ),
      doc(
        'Oracle 23ai PL/SQL Language Reference: CREATE PROCEDURE statement',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/CREATE-PROCEDURE-statement.html',
      ),
      doc(
        'Oracle 23ai PL/SQL Language Reference: CREATE FUNCTION statement',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/CREATE-FUNCTION-statement.html',
      ),
    ],
  },
  {
    skillId: 'plsql-packages',
    version: 1,
    versions: 'Oracle Database 19c and later; written for Oracle Database 23ai',
    summary:
      'Grouping related procedures, functions, types and constants into a package: a public specification, a private body, session-wide package state, initialization, and overloading.',
    objectives: [
      'Write a package specification and a body that implements it, and call its members as `package.member`.',
      'Decide what belongs in the specification (public) and what stays in the body (private).',
      'Predict the lifetime of package variables and when the initialization section runs.',
      'Overload subprograms by the number or types of their parameters.',
      'Explain why changing only a package body does not invalidate its callers, and what ORA-04068 means.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A package has two parts, created by two statements. The specification (`CREATE PACKAGE`) is the public interface: headers of procedures and functions, constants, types, exceptions and variables other code may use. The body (`CREATE PACKAGE BODY`) implements every subprogram declared in the specification and may add private ones, plus private variables that outside code cannot touch.',
      },
      {
        kind: 'code',
        caption:
          'A specification and its body. Everything in the specification is reachable as `stock_api.name`.',
        code: sql(`CREATE OR REPLACE PACKAGE stock_api AS
  c_reorder_level CONSTANT PLS_INTEGER := 5;
  PROCEDURE receive(p_item_id NUMBER, p_qty NUMBER);
  FUNCTION needs_reorder(p_item_id NUMBER) RETURN VARCHAR2;
  FUNCTION moves_in_session RETURN PLS_INTEGER;
END stock_api;
/
CREATE OR REPLACE PACKAGE BODY stock_api AS
  g_moves PLS_INTEGER := 0;                 -- private state

  PROCEDURE count_move IS                   -- private helper
  BEGIN
    g_moves := g_moves + 1;
  END count_move;

  PROCEDURE receive(p_item_id NUMBER, p_qty NUMBER) IS
  BEGIN
    UPDATE items SET qty = qty + p_qty WHERE item_id = p_item_id;
    count_move;
  END receive;

  FUNCTION needs_reorder(p_item_id NUMBER) RETURN VARCHAR2 IS
    v_qty items.qty%TYPE;
  BEGIN
    SELECT qty INTO v_qty FROM items WHERE item_id = p_item_id;
    RETURN CASE WHEN v_qty < c_reorder_level THEN 'yes' ELSE 'no' END;
  END needs_reorder;

  FUNCTION moves_in_session RETURN PLS_INTEGER IS
  BEGIN
    RETURN g_moves;
  END moves_in_session;
END stock_api;
/`),
      },
      { kind: 'code', caption: 'The items table used in this lesson.', code: ITEMS },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Keep the specification small and stable. Callers compile against it, so every extra public name is a promise you have to keep.',
      },
    ],
    concepts: [
      {
        term: 'Public and private',
        text: 'Names declared in the specification are public. Names declared only in the body (`count_move` and `g_moves` above) are private: code inside the body can use them, and a call from outside fails to compile because the component is not declared in the specification.',
      },
      {
        term: 'The body must match the specification',
        text: 'Each subprogram in the specification needs an implementation in the body with the same name and parameter list. If one is missing or differs, the body compiles with errors and the package cannot be used.',
      },
      {
        term: 'Declare before use',
        text: 'Inside the body, a private subprogram must be defined before the code that calls it, or forward-declared by writing just its header (`PROCEDURE count_move;`) near the top. Public subprograms are already declared by the specification.',
      },
      {
        term: 'Package state',
        text: 'Variables declared at package level (in the specification or the body) live for the whole database session. Each session has its own copy: two users never see each other’s values, and a value set in one call is still there in the next call from the same session.',
      },
      {
        term: 'Initialization section',
        text: 'A body can end with `BEGIN ... END` of its own. That code runs once per session, the first time anything in the package is used, and is the place to load settings into package variables.',
      },
      {
        term: 'Overloading',
        text: 'Several subprograms in a package may share a name when their parameter lists differ in number or in data type family. Oracle chooses the version that matches the arguments of each call. Versions that differ only in their return type cannot be told apart.',
      },
      {
        term: 'Dependencies',
        text: 'Code that calls a package depends on its specification only. Replacing the body (a bug fix, a faster query) leaves callers valid. Changing the specification invalidates them until they are recompiled. Sessions holding state from the old body get ORA-04068 (existing state of packages has been discarded) on their next call, and the call after that works.',
      },
    ],
    examples: [
      {
        title: 'Using the package',
        goal: 'Call the public members of `stock_api` and see its private counter change.',
        code: sql(`BEGIN
  DBMS_OUTPUT.PUT_LINE('102 reorder? ' || stock_api.needs_reorder(102));
  stock_api.receive(102, 12);
  stock_api.receive(103, 2);
  DBMS_OUTPUT.PUT_LINE('102 reorder? ' || stock_api.needs_reorder(102));
  DBMS_OUTPUT.PUT_LINE('moves: ' || stock_api.moves_in_session);
  DBMS_OUTPUT.PUT_LINE('limit: ' || stock_api.c_reorder_level);
END;
/
-- 102 reorder? yes
-- 102 reorder? no
-- moves: 2
-- limit: 5`),
        steps: [
          'Item 102 has 0 units, below the public constant 5, so the first check says yes.',
          'Each `receive` updates the row and calls the private `count_move`; after two calls the private counter is 2.',
          'Item 102 now has 12 units, so the second check says no.',
          'The constant is public and read directly. The counter is private and can only be read through `moves_in_session`.',
        ],
      },
      {
        title: 'State and initialization across calls',
        goal: 'Load a setting once per session and use it in every later call.',
        code: sql(`CREATE OR REPLACE PACKAGE price_rules AS
  FUNCTION discounted(p_price NUMBER) RETURN NUMBER;
END price_rules;
/
CREATE OR REPLACE PACKAGE BODY price_rules AS
  g_discount NUMBER;

  FUNCTION discounted(p_price NUMBER) RETURN NUMBER IS
  BEGIN
    RETURN p_price * (1 - g_discount);
  END discounted;
BEGIN
  g_discount := 0.1;          -- in real code: read from a settings table
  DBMS_OUTPUT.PUT_LINE('price_rules ready');
END price_rules;
/
BEGIN
  DBMS_OUTPUT.PUT_LINE(price_rules.discounted(61));
END;
/
BEGIN
  DBMS_OUTPUT.PUT_LINE(price_rules.discounted(8));
END;
/
-- price_rules ready
-- 54.9
-- 7.2`),
        steps: [
          'The first call is the session’s first use of the package, so the initialization section runs before `discounted`: it sets the discount and prints its message.',
          '61 × 0.9 = 54.9.',
          'The second block runs in the same session. The package is already initialized and `g_discount` still holds 0.1, so only 8 × 0.9 = 7.2 is printed.',
          'Another session would run the initialization again, for its own copy of the state.',
        ],
      },
      {
        title: 'Overloading by number and type of parameters',
        goal: 'Offer one name, `quote.price`, for three ways of asking for a price.',
        code: sql(`CREATE OR REPLACE PACKAGE quote AS
  FUNCTION price(p_item_id NUMBER) RETURN NUMBER;
  FUNCTION price(p_item_id NUMBER, p_qty NUMBER) RETURN NUMBER;
  FUNCTION price(p_label VARCHAR2) RETURN NUMBER;
END quote;
/
CREATE OR REPLACE PACKAGE BODY quote AS
  FUNCTION price(p_item_id NUMBER) RETURN NUMBER IS
    v_price items.unit_price%TYPE;
  BEGIN
    SELECT unit_price INTO v_price FROM items WHERE item_id = p_item_id;
    RETURN v_price;
  END price;

  FUNCTION price(p_item_id NUMBER, p_qty NUMBER) RETURN NUMBER IS
  BEGIN
    RETURN price(p_item_id) * p_qty;
  END price;

  FUNCTION price(p_label VARCHAR2) RETURN NUMBER IS
    v_price items.unit_price%TYPE;
  BEGIN
    SELECT unit_price INTO v_price FROM items WHERE label = p_label;
    RETURN v_price;
  END price;
END quote;
/
BEGIN
  DBMS_OUTPUT.PUT_LINE(quote.price(101));
  DBMS_OUTPUT.PUT_LINE(quote.price(101, 4));
  DBMS_OUTPUT.PUT_LINE(quote.price('Monitor arm'));
END;
/
-- 23.5
-- 94
-- 61`),
        steps: [
          'One numeric argument selects the first version: the unit price of item 101.',
          'Two arguments select the second version, which reuses the first: 23.5 × 4 = 94.',
          'A text argument selects the third version, which looks the item up by label.',
          'Inside the body, the two-argument version calls `price(p_item_id)` without the package prefix; overload resolution works the same there.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Calling a private routine from outside',
        text: 'A procedure defined only in the body is invisible to other code; `stock_api.count_move` from another block does not compile. If outside code really needs it, add its header to the specification. Usually it should stay private.',
      },
      {
        title: 'A specification promise the body does not keep',
        text: 'Declaring a subprogram in the specification and forgetting it in the body, or implementing it with a different parameter list, leaves the body with compilation errors, and then nothing in the package can be called.',
      },
      {
        title: 'Calling a private helper defined further down',
        text: 'PL/SQL resolves names top to bottom. A public procedure that calls a private one defined after it fails to compile. Move the helper up, or add a forward declaration.',
        right: fragment(
          'sql',
          `CREATE OR REPLACE PACKAGE BODY report AS
  PROCEDURE print_title(p_text VARCHAR2);    -- forward declaration

  PROCEDURE run IS
  BEGIN
    print_title('Stock report');
  END run;

  PROCEDURE print_title(p_text VARCHAR2) IS
  BEGIN
    DBMS_OUTPUT.PUT_LINE(UPPER(p_text));
  END print_title;
END report;`,
        ),
      },
      {
        title: 'Treating package variables as shared memory',
        text: 'A package variable is per session. A counter incremented by one user is still 0 for everyone else, and a connection pool may hand each request a different session. Data shared between sessions belongs in a table.',
      },
      {
        title: 'Changing the specification for an internal fix',
        text: 'Recompiling a changed specification invalidates every caller and makes stateful sessions hit ORA-04068. Put implementation changes in the body, and keep package-level variables to a minimum so that redeployments do not discard state.',
      },
    ],
    api: [
      {
        name: 'CREATE PACKAGE',
        signature: 'CREATE OR REPLACE PACKAGE p AS ... END p;',
        summary: 'Creates the specification: the public declarations.',
      },
      {
        name: 'CREATE PACKAGE BODY',
        signature: 'CREATE OR REPLACE PACKAGE BODY p AS ... [BEGIN ...] END p;',
        summary: 'Creates the implementation, private members and initialization code.',
      },
      {
        name: 'Qualified reference',
        signature: 'p.proc(args); p.c_constant',
        summary: 'Uses a public member from outside the package.',
      },
      {
        name: 'Forward declaration',
        signature: 'PROCEDURE helper(p NUMBER);',
        summary: 'Declares a private subprogram before its definition.',
      },
      {
        name: 'DROP PACKAGE',
        signature: 'DROP PACKAGE p; DROP PACKAGE BODY p;',
        summary: 'Removes both parts, or only the body.',
      },
    ],
    patterns: [
      {
        title: 'One package per business area',
        text: 'Applications group their stored code by domain: an `orders_api` package with `place`, `cancel` and `ship`, a `pricing` package, an `errors` package with shared exceptions and error numbers. Grants are given on the package as a whole, and private helpers never become part of the schema’s public surface.',
      },
      {
        title: 'Spec-only packages for shared declarations',
        text: 'A specification without a body is a common home for constants, record and collection types, and named exceptions that several packages use. Because there is no body, there is nothing to implement and nothing that can become invalid.',
        code: sql(`CREATE OR REPLACE PACKAGE app_const AS
  c_max_order_lines CONSTANT PLS_INTEGER := 200;
  TYPE id_list IS TABLE OF NUMBER;
  e_out_of_stock EXCEPTION;
  PRAGMA EXCEPTION_INIT(e_out_of_stock, -20010);
END app_const;`),
      },
    ],
    docs: [
      doc(
        'Oracle 23ai PL/SQL Language Reference: PL/SQL packages',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/plsql-packages.html',
      ),
      doc(
        'Oracle 23ai PL/SQL Language Reference: CREATE PACKAGE statement',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/CREATE-PACKAGE-statement.html',
      ),
      doc(
        'Oracle 23ai PL/SQL Language Reference: CREATE PACKAGE BODY statement',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/CREATE-PACKAGE-BODY-statement.html',
      ),
    ],
  },
  {
    skillId: 'plsql-bulk',
    version: 1,
    versions: 'Oracle Database 19c and later; written for Oracle Database 23ai',
    summary:
      'Working with many rows at a time: collections, `BULK COLLECT` to fetch rows in batches, and `FORALL` to send a batch of DML in one step, including per-row counts and error handling.',
    objectives: [
      'Declare nested tables and associative arrays, and use `COUNT`, `EXTEND`, `DELETE`, `FIRST` and `NEXT`.',
      'Fetch rows into collections with `BULK COLLECT`, and in bounded batches with `LIMIT`.',
      'Run one DML statement for a whole collection with `FORALL`, and read `SQL%ROWCOUNT` and `SQL%BULK_ROWCOUNT`.',
      'Keep a batch going past failing rows with `SAVE EXCEPTIONS`, and report them from `SQL%BULK_EXCEPTIONS`.',
      'Avoid the classic collection errors: reading past the end, gaps, and unbounded memory use.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'PL/SQL and SQL run in separate engines. Every SQL statement that a loop runs means a context switch from one to the other and back, so a loop that fetches or updates 100,000 rows one at a time pays that cost 100,000 times. Bulk binding moves whole collections across in one switch: `BULK COLLECT` brings many rows into PL/SQL, and `FORALL` sends many sets of values to one DML statement.',
      },
      {
        kind: 'code',
        caption: 'The shape of a bulk job: fetch a batch, change it, write it back, repeat.',
        code: sql(`DECLARE
  CURSOR c_items IS SELECT item_id, unit_price FROM items;
  TYPE id_tab    IS TABLE OF items.item_id%TYPE;
  TYPE price_tab IS TABLE OF items.unit_price%TYPE;
  v_ids    id_tab;
  v_prices price_tab;
BEGIN
  OPEN c_items;
  LOOP
    FETCH c_items BULK COLLECT INTO v_ids, v_prices LIMIT 500;
    EXIT WHEN v_ids.COUNT = 0;

    FOR i IN 1..v_ids.COUNT LOOP          -- PL/SQL work, no SQL
      v_prices(i) := ROUND(v_prices(i) * 1.03, 2);
    END LOOP;

    FORALL i IN 1..v_ids.COUNT             -- one trip to SQL per batch
      UPDATE items SET unit_price = v_prices(i) WHERE item_id = v_ids(i);
  END LOOP;
  CLOSE c_items;
  COMMIT;
END;
/`),
      },
      {
        kind: 'paragraph',
        text: 'This lesson uses the same `items` table as the earlier ones: 101 Desk lamp (14 units, 23.5), 102 Cable tray (0 units, 8) and 103 Monitor arm (6 units, 61).',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Bulk binding is for work that really needs PL/SQL between the read and the write. If the change can be written as one `UPDATE`, `MERGE` or `INSERT ... SELECT`, that single statement is faster still.',
      },
    ],
    concepts: [
      {
        term: 'Nested tables',
        text: '`TYPE t IS TABLE OF type;` declares a list numbered from 1. A variable of that type is NULL until initialized with the constructor (`t()` or `t(1, 2, 3)`); using it before that raises `COLLECTION_IS_NULL`. `EXTEND` adds empty elements, and reading or assigning an index past `COUNT` raises `SUBSCRIPT_BEYOND_COUNT`.',
      },
      {
        term: 'Associative arrays',
        text: '`TYPE t IS TABLE OF type INDEX BY PLS_INTEGER` (or `INDEX BY VARCHAR2(n)`) is a key-value map that needs no constructor: assigning to a new key adds it. Reading a key that does not exist raises `NO_DATA_FOUND`; test with `.EXISTS(key)` first.',
      },
      {
        term: 'Gaps, `FIRST` and `NEXT`',
        text: '`DELETE(i)` removes one element and leaves a gap; `COUNT` drops, but the other indexes stay where they were. Loop over a collection that may have gaps with `i := v.FIRST; WHILE i IS NOT NULL LOOP ... i := v.NEXT(i); END LOOP;` rather than `1..COUNT`.',
      },
      {
        term: '`BULK COLLECT`',
        text: '`SELECT ... BULK COLLECT INTO coll` and `FETCH c BULK COLLECT INTO coll [LIMIT n]` fill collections from 1 upward, replacing what they held. When no row matches, the result is an empty collection, never `NO_DATA_FOUND`, so test `coll.COUNT`.',
      },
      {
        term: '`LIMIT` keeps memory bounded',
        text: 'Collections live in the session’s private memory. Without `LIMIT`, a query over millions of rows loads all of them at once. With `LIMIT n` each fetch returns at most n rows (a few hundred to a thousand is typical), and the loop ends when a fetch returns none.',
      },
      {
        term: '`FORALL`',
        text: '`FORALL i IN lower..upper` is not a loop: it is followed by exactly one `INSERT`, `UPDATE`, `DELETE` or `MERGE`, which SQL runs once for each index with the collection elements as bind values. Afterwards `SQL%ROWCOUNT` is the total and `SQL%BULK_ROWCOUNT(i)` the count for index i. For sparse collections use `FORALL i IN INDICES OF coll`.',
      },
      {
        term: '`SAVE EXCEPTIONS`',
        text: 'Normally the first failing element stops a `FORALL`; earlier elements stay applied, later ones never run. With `SAVE EXCEPTIONS` every element is attempted, then ORA-24381 is raised once. In its handler, `SQL%BULK_EXCEPTIONS(j).ERROR_INDEX` says which element failed and `.ERROR_CODE` gives the Oracle error number, without its minus sign.',
      },
    ],
    examples: [
      {
        title: 'Fetching whole rows into a collection of records',
        goal: 'Load every item in one fetch and walk through the result.',
        code: sql(`DECLARE
  TYPE item_tab IS TABLE OF items%ROWTYPE;
  v_items item_tab;
BEGIN
  SELECT * BULK COLLECT INTO v_items FROM items ORDER BY label;
  DBMS_OUTPUT.PUT_LINE(v_items.COUNT || ' rows');
  FOR i IN 1..v_items.COUNT LOOP
    DBMS_OUTPUT.PUT_LINE(i || ': ' || v_items(i).label);
  END LOOP;
END;
/
-- 3 rows
-- 1: Cable tray
-- 2: Desk lamp
-- 3: Monitor arm`),
        steps: [
          'The collection type has one record per row, with a field per column, so `SELECT *` fits it.',
          '`BULK COLLECT` initializes the collection itself; no constructor or `EXTEND` is needed.',
          'The rows arrive in the query’s order, indexed from 1 without gaps, so `1..COUNT` is safe here.',
          'This is fine for a small table. For a large one, use an explicit cursor with `LIMIT`.',
        ],
      },
      {
        title: 'Batches with LIMIT',
        goal: 'Read the table two rows at a time and stop at the right moment.',
        code: sql(`DECLARE
  CURSOR c_items IS SELECT item_id FROM items ORDER BY item_id;
  TYPE id_tab IS TABLE OF items.item_id%TYPE;
  v_ids id_tab;
BEGIN
  OPEN c_items;
  LOOP
    FETCH c_items BULK COLLECT INTO v_ids LIMIT 2;
    EXIT WHEN v_ids.COUNT = 0;
    DBMS_OUTPUT.PUT_LINE('batch of ' || v_ids.COUNT || ', first ' || v_ids(1));
  END LOOP;
  CLOSE c_items;
END;
/
-- batch of 2, first 101
-- batch of 1, first 103
-- (the third fetch returns 0 rows and ends the loop)`),
        steps: [
          'The first fetch returns items 101 and 102.',
          'The second fetch returns the one remaining row. The cursor is now exhausted, so `%NOTFOUND` is already TRUE, yet this batch still has to be processed.',
          'Testing `COUNT = 0` instead of `%NOTFOUND` handles that last partial batch correctly; the third fetch returns nothing and ends the loop.',
        ],
      },
      {
        title: 'FORALL with per-element row counts',
        goal: 'Double the price of several items in one statement and find out which ids matched nothing.',
        code: sql(`DECLARE
  TYPE id_tab IS TABLE OF NUMBER;
  v_ids   id_tab := id_tab(101, 999, 103);
  v_total PLS_INTEGER;
BEGIN
  FORALL i IN 1..v_ids.COUNT
    UPDATE items SET unit_price = unit_price * 2 WHERE item_id = v_ids(i);
  v_total := SQL%ROWCOUNT;

  DBMS_OUTPUT.PUT_LINE('total: ' || v_total);
  FOR i IN 1..v_ids.COUNT LOOP
    DBMS_OUTPUT.PUT_LINE(v_ids(i) || ': ' || SQL%BULK_ROWCOUNT(i));
  END LOOP;
END;
/
-- total: 2
-- 101: 1
-- 999: 0
-- 103: 1`),
        steps: [
          'The `UPDATE` is sent once with three sets of bind values.',
          '`SQL%ROWCOUNT` adds up all three executions: 1 + 0 + 1 = 2.',
          '`SQL%BULK_ROWCOUNT(i)` is the count of the i-th execution, which reveals that id 999 does not exist.',
        ],
      },
      {
        title: 'Collecting failures with SAVE EXCEPTIONS',
        goal: 'Take stock out of three items, where one would go negative, and report the failure without losing the other changes.',
        code: sql(`-- items has CHECK (qty >= 0)
DECLARE
  TYPE num_tab IS TABLE OF NUMBER;
  v_ids  num_tab := num_tab(101, 102, 103);
  v_take num_tab := num_tab(4, 1, 2);
  e_batch_errors EXCEPTION;
  PRAGMA EXCEPTION_INIT(e_batch_errors, -24381);
BEGIN
  FORALL i IN 1..v_ids.COUNT SAVE EXCEPTIONS
    UPDATE items SET qty = qty - v_take(i) WHERE item_id = v_ids(i);
EXCEPTION
  WHEN e_batch_errors THEN
    FOR j IN 1..SQL%BULK_EXCEPTIONS.COUNT LOOP
      DBMS_OUTPUT.PUT_LINE('element ' || SQL%BULK_EXCEPTIONS(j).ERROR_INDEX
        || ' failed: ORA-' || LPAD(SQL%BULK_EXCEPTIONS(j).ERROR_CODE, 5, '0'));
    END LOOP;
END;
/
-- element 2 failed: ORA-02290`),
        steps: [
          'Item 101 goes from 14 to 10 and item 103 from 6 to 4.',
          'Item 102 has 0 units; 0 - 1 breaks the check constraint (ORA-02290). Because of `SAVE EXCEPTIONS`, the batch continues with element 3 instead of stopping.',
          'After the last element, ORA-24381 is raised once. The handler, bound to it with `EXCEPTION_INIT`, lists each failure: index 2, error code 2290 (stored without the minus sign).',
          'The two successful updates are still part of the transaction; commit or roll back as your process requires.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'BULK COLLECT without LIMIT on a big table',
        text: 'Fetching every row of a large table into one collection can use gigabytes of session memory and slow or break the whole instance. Use an explicit cursor and fetch with `LIMIT`.',
      },
      {
        title: 'Exiting on %NOTFOUND right after the fetch',
        text: 'With `LIMIT`, the fetch that returns the last few rows already sets `%NOTFOUND`. Exiting immediately skips that final partial batch.',
        wrong: fragment(
          'sql',
          `FETCH c BULK COLLECT INTO v_ids LIMIT 500;
EXIT WHEN c%NOTFOUND;          -- loses the last batch`,
        ),
        right: fragment(
          'sql',
          `FETCH c BULK COLLECT INTO v_ids LIMIT 500;
EXIT WHEN v_ids.COUNT = 0;`,
        ),
      },
      {
        title: 'Treating FORALL as a loop',
        text: '`FORALL` takes exactly one DML statement: no `IF`, no `DBMS_OUTPUT`, no second statement. Prepare the collections in an ordinary loop first, then run `FORALL`, and use a second `FORALL` for a second statement.',
      },
      {
        title: 'Writing to a nested table without EXTEND',
        text: 'Assigning `v(1) := 10` to an empty nested table raises `SUBSCRIPT_BEYOND_COUNT`, and using one that was never initialized raises `COLLECTION_IS_NULL`. Initialize with the constructor and call `EXTEND` before assigning past the end, or use an associative array, which grows on assignment.',
      },
      {
        title: 'Running 1..COUNT over a collection with gaps',
        text: 'After `DELETE(i)`, the indexes no longer run from 1 to `COUNT`. Reading a deleted element raises `NO_DATA_FOUND`, and `FORALL i IN 1..v.COUNT` fails. Iterate with `FIRST` and `NEXT`, and use `FORALL i IN INDICES OF v`.',
      },
    ],
    api: [
      {
        name: 'Collection types',
        signature: 'TYPE t IS TABLE OF type [INDEX BY PLS_INTEGER | VARCHAR2(n)];',
        summary: 'A nested table, or with `INDEX BY` an associative array.',
      },
      {
        name: 'Collection methods',
        signature: 'v.COUNT v.FIRST v.LAST v.NEXT(i) v.EXISTS(i) v.EXTEND(n) v.DELETE(i)',
        summary: 'Size, navigation, existence checks, growing and removing elements.',
      },
      {
        name: 'BULK COLLECT',
        signature: 'SELECT ... BULK COLLECT INTO v ...; FETCH c BULK COLLECT INTO v LIMIT n;',
        summary: 'Fetches many rows into collections in one step.',
      },
      {
        name: 'FORALL',
        signature: 'FORALL i IN lo..hi | INDICES OF v [SAVE EXCEPTIONS] dml_statement;',
        summary: 'Runs one DML statement for every element, in one trip to SQL.',
      },
      {
        name: 'SQL%BULK_ROWCOUNT',
        signature: 'SQL%BULK_ROWCOUNT(i)',
        summary: 'Rows affected by the i-th execution of the last `FORALL`.',
      },
      {
        name: 'SQL%BULK_EXCEPTIONS',
        signature: 'SQL%BULK_EXCEPTIONS(j).ERROR_INDEX / .ERROR_CODE',
        summary: 'Failures collected by `SAVE EXCEPTIONS`.',
      },
      {
        name: 'RETURNING BULK COLLECT',
        signature: 'FORALL ... UPDATE ... RETURNING col BULK COLLECT INTO v;',
        summary: 'Collects values from the rows a bulk DML statement changed.',
      },
    ],
    patterns: [
      {
        title: 'Nightly batch jobs',
        text: 'Data loads and recalculations follow the fetch-process-write loop: `FETCH ... LIMIT` a batch, transform it in PL/SQL, `FORALL` the result into the target table, and commit at a checkpoint when the job is designed to restart. `SAVE EXCEPTIONS` sends bad rows to an error table instead of failing the whole run.',
      },
      {
        title: 'Passing lists between layers',
        text: 'Collections are also how procedures accept and return lists, for example a nested table of ids from an application. Declared at schema level (`CREATE TYPE id_list AS TABLE OF NUMBER`), such a type can be queried with `TABLE(v)` and joined like a table.',
      },
    ],
    docs: [
      doc(
        'Oracle 23ai PL/SQL Language Reference: PL/SQL collections and records',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/plsql-collections-and-records.html',
      ),
      doc(
        'Oracle 23ai PL/SQL Language Reference: PL/SQL optimization and tuning (bulk SQL)',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/plsql-optimization-and-tuning.html',
      ),
      doc(
        'Oracle 23ai PL/SQL Language Reference: FORALL statement',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/FORALL-statement.html',
      ),
    ],
  },
  {
    skillId: 'plsql-triggers',
    version: 1,
    versions: 'Oracle Database 19c and later; written for Oracle Database 23ai',
    summary:
      'DML triggers: code the database runs automatically before or after inserts, updates and deletes, once per statement or once per row, with access to the old and new row values.',
    objectives: [
      'Create `BEFORE` and `AFTER` triggers at statement and row level, and predict how often each fires.',
      'Read `:OLD` and `:NEW` in row triggers, and change `:NEW` in a `BEFORE` row trigger.',
      'Restrict a trigger with `UPDATE OF column`, a `WHEN` condition and the `INSERTING`, `UPDATING` and `DELETING` predicates.',
      'Reject a change from a trigger with `RAISE_APPLICATION_ERROR`.',
      'Recognize the mutating-table error and other trigger restrictions, and know when a constraint or default is the better tool.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A DML trigger is a named block attached to a table that fires when an `INSERT`, `UPDATE` or `DELETE` runs against it, however the statement was issued. Its header says when (`BEFORE` or `AFTER`), on which events, and at which level: once per statement (the default), or once for each affected row (`FOR EACH ROW`).',
      },
      {
        kind: 'code',
        caption: 'The parts of a row-level trigger.',
        code: fragment(
          'sql',
          `CREATE OR REPLACE TRIGGER trigger_name
{BEFORE | AFTER} {INSERT | UPDATE [OF col, ...] | DELETE} [OR ...] ON table_name
[FOR EACH ROW]
[WHEN (NEW.col > OLD.col)]       -- row triggers only; no colons here
[DECLARE
  -- local variables]
BEGIN
  -- :NEW.col and :OLD.col in row triggers
END;`,
        ),
      },
      {
        kind: 'list',
        items: [
          '`:OLD` is the row before the change and `:NEW` the row after it. In an `INSERT` trigger the `:OLD` fields are NULL; in a `DELETE` trigger the `:NEW` fields are.',
          'Only a `BEFORE` row trigger may assign to `:NEW`; the assignment changes what is written. In an `AFTER` row trigger the row is already written, and assigning to `:NEW` is a compile error.',
          'Statement-level triggers have no current row, so `:NEW` and `:OLD` cannot be used there at all.',
        ],
      },
      { kind: 'code', caption: 'The items table used in this lesson.', code: ITEMS },
    ],
    concepts: [
      {
        term: 'Firing order',
        text: 'For one statement Oracle fires: all `BEFORE` statement triggers; then, for each affected row, the `BEFORE` row triggers, the change to that row, and the `AFTER` row triggers; and finally the `AFTER` statement triggers. Which row is processed first is not defined.',
      },
      {
        term: 'Statement triggers fire even for zero rows',
        text: 'A statement-level trigger fires once per statement, whether it changes many rows or none. A row-level trigger fires once per affected row, so an `UPDATE` that matches nothing does not fire it at all.',
      },
      {
        term: 'Narrowing when a trigger runs',
        text: "`UPDATE OF qty` fires only when the statement’s `SET` list includes that column. A `WHEN (condition)` clause, written with `NEW` and `OLD` without colons, skips the body for rows that do not match. In a trigger on several events, `INSERTING`, `UPDATING` (or `UPDATING('qty')`) and `DELETING` tell the body which one it is handling.",
      },
      {
        term: 'Constraints come after BEFORE row triggers',
        text: 'Column defaults are applied before, and constraint checks after, the `BEFORE` row triggers run. A trigger can therefore fill in a missing value that a `NOT NULL` constraint would otherwise reject.',
      },
      {
        term: 'Rejecting a change',
        text: 'An exception raised in a trigger fails the triggering statement, and Oracle rolls back everything that statement did, including the work of its other triggers. `RAISE_APPLICATION_ERROR` gives the caller a clear message.',
      },
      {
        term: 'Mutating tables',
        text: 'While a statement is changing a table, its row-level triggers may not query or modify that same table: the result would depend on which rows were already done. Doing so fails with ORA-04091. Use a statement-level `AFTER` trigger or a compound trigger for checks across rows, or move the logic into the procedure that makes the change.',
      },
      {
        term: 'Transactions',
        text: 'A trigger runs inside the transaction of the statement that fired it, so it cannot `COMMIT` or `ROLLBACK` (ORA-04092). Its changes are committed or rolled back together with the statement.',
      },
    ],
    examples: [
      {
        title: 'Cleaning data before it is written',
        goal: 'Trim labels on insert and update, and default the quantity of new items to 0.',
        code: sql(`CREATE OR REPLACE TRIGGER items_clean
BEFORE INSERT OR UPDATE OF label ON items
FOR EACH ROW
BEGIN
  :NEW.label := TRIM(:NEW.label);
  IF INSERTING AND :NEW.qty IS NULL THEN
    :NEW.qty := 0;
  END IF;
END;
/
INSERT INTO items (item_id, label, unit_price) VALUES (104, '  Footrest ', 19);

SELECT '[' || label || ']' AS label, qty FROM items WHERE item_id = 104;
-- LABEL       QTY
-- [Footrest]    0`),
        steps: [
          'The trigger is `BEFORE` and row-level, so it may change `:NEW` before the row is stored.',
          'The spaces around the label are removed by `TRIM`.',
          'The insert gives no quantity. Because the trigger fired for an insert, `INSERTING` is TRUE and the quantity becomes 0, before any `NOT NULL` check would run.',
          'On an `UPDATE` that sets only `unit_price`, this trigger does not fire at all, because of `UPDATE OF label`.',
        ],
      },
      {
        title: 'Auditing decreases in stock',
        goal: 'Record every reduction of `qty`, with the old and new values, and nothing else.',
        code: sql(`CREATE TABLE stock_audit (
  item_id NUMBER,
  old_qty NUMBER,
  new_qty NUMBER,
  changed TIMESTAMP DEFAULT SYSTIMESTAMP
);

CREATE OR REPLACE TRIGGER items_qty_audit
AFTER UPDATE OF qty ON items
FOR EACH ROW
WHEN (NEW.qty < OLD.qty)
BEGIN
  INSERT INTO stock_audit (item_id, old_qty, new_qty)
  VALUES (:OLD.item_id, :OLD.qty, :NEW.qty);
END;
/
UPDATE items SET qty = qty - 1 WHERE qty > 0;          -- 101 and 103 decrease
UPDATE items SET qty = qty + 30 WHERE item_id = 102;   -- an increase

SELECT item_id, old_qty, new_qty FROM stock_audit ORDER BY item_id;
-- ITEM_ID  OLD_QTY  NEW_QTY
--     101       14       13
--     103        6        5`),
        steps: [
          'The first `UPDATE` changes two rows, so the row-level trigger fires twice and both pass the `WHEN` condition.',
          'The second `UPDATE` changes item 102 from 0 to 30. The trigger fires, but `NEW.qty < OLD.qty` is false, so the body is skipped.',
          'An `AFTER` trigger is the right timing for auditing: it sees the final values and runs only if the row change succeeded.',
          'Inserting into a different table is allowed; querying `items` itself from this trigger would hit the mutating-table error.',
        ],
      },
      {
        title: 'Watching the firing order',
        goal: 'See how statement and row triggers interleave for one `UPDATE`.',
        code: sql(`CREATE OR REPLACE TRIGGER items_bs BEFORE UPDATE ON items
BEGIN DBMS_OUTPUT.PUT_LINE('before statement'); END;
/
CREATE OR REPLACE TRIGGER items_br BEFORE UPDATE ON items FOR EACH ROW
BEGIN DBMS_OUTPUT.PUT_LINE('before row'); END;
/
CREATE OR REPLACE TRIGGER items_ar AFTER UPDATE ON items FOR EACH ROW
BEGIN DBMS_OUTPUT.PUT_LINE('after row'); END;
/
CREATE OR REPLACE TRIGGER items_as AFTER UPDATE ON items
BEGIN DBMS_OUTPUT.PUT_LINE('after statement'); END;
/
UPDATE items SET unit_price = unit_price WHERE qty > 0;
-- before statement
-- before row
-- after row
-- before row
-- after row
-- after statement

UPDATE items SET unit_price = unit_price WHERE item_id = 999;
-- before statement
-- after statement`),
        steps: [
          'Two rows have stock. Each one goes through its `BEFORE` row trigger, the change, and its `AFTER` row trigger before the next row starts.',
          'The statement triggers bracket the whole statement and fire exactly once each.',
          'The second `UPDATE` matches no row: the row triggers never fire, but both statement triggers still do.',
        ],
      },
      {
        title: 'Refusing a delete',
        goal: 'Prevent deleting items that still have stock.',
        code: sql(`CREATE OR REPLACE TRIGGER items_keep_stocked
BEFORE DELETE ON items
FOR EACH ROW
WHEN (OLD.qty > 0)
BEGIN
  RAISE_APPLICATION_ERROR(-20030, 'Item ' || :OLD.item_id || ' still has stock');
END;
/
DELETE FROM items WHERE item_id IN (101, 102);
-- fails with ORA-20030: Item 101 still has stock
-- (followed by lines naming the trigger); item 102 is not deleted either`),
        steps: [
          'Item 102 has no stock, so the `WHEN` condition skips the body for it.',
          'Item 101 has stock, so its row raises the application error.',
          'The error fails the whole `DELETE`, and Oracle undoes every row change that statement made, including the deletion of item 102 if it had already happened.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Changing :NEW in an AFTER trigger',
        text: 'By the time an `AFTER` row trigger runs, the row has been written; an assignment to `:NEW` does not compile. Use a `BEFORE` row trigger to adjust values.',
      },
      {
        title: 'Using :NEW in a statement-level trigger',
        text: 'Without `FOR EACH ROW` there is no current row, so `:NEW.qty` is reported as a bad bind variable. The trigger is stored invalid, and DML on the table then fails until it is fixed. Add `FOR EACH ROW`, or rewrite the logic for the whole statement.',
      },
      {
        title: 'Querying the table the trigger is on',
        text: 'A row trigger on `items` that runs `SELECT SUM(qty) FROM items` works for a single-row insert in some cases and fails with ORA-04091 for multi-row statements. Check aggregates in an `AFTER` statement trigger or a compound trigger, or enforce them in the procedure that makes the change.',
      },
      {
        title: 'Colons in the WHEN clause',
        text: 'In the `WHEN` condition the correlation names are written `NEW` and `OLD`, without colons; only the trigger body uses `:NEW` and `:OLD`.',
        wrong: fragment('sql', `WHEN (:NEW.qty < :OLD.qty)`),
        right: fragment('sql', `WHEN (NEW.qty < OLD.qty)`),
      },
      {
        title: 'Using triggers where declarative features fit',
        text: 'Triggers that fill in ids, default values or simple checks hide logic and slow down every statement. Identity columns, `DEFAULT`, `CHECK` and foreign key constraints do these jobs better. Keep triggers for auditing and rules that constraints cannot express.',
      },
    ],
    api: [
      {
        name: 'CREATE TRIGGER',
        signature: 'CREATE OR REPLACE TRIGGER t {BEFORE|AFTER} event ON table [FOR EACH ROW] ...',
        summary: 'Creates a DML trigger.',
      },
      {
        name: ':OLD / :NEW',
        signature: ':OLD.col, :NEW.col',
        summary: 'Row values before and after the change, in row-level triggers.',
      },
      {
        name: 'WHEN',
        signature: 'WHEN (NEW.col <> OLD.col)',
        summary: 'Per-row condition that decides whether the body runs.',
      },
      {
        name: 'Conditional predicates',
        signature: "INSERTING, UPDATING, UPDATING('col'), DELETING",
        summary: 'Which event fired a trigger defined for several events.',
      },
      {
        name: 'ALTER TRIGGER',
        signature: 'ALTER TRIGGER t DISABLE | ENABLE;',
        summary: 'Turns a trigger off and on, for example during bulk loads.',
      },
      {
        name: 'Compound trigger',
        signature: 'CREATE TRIGGER t FOR UPDATE ON table COMPOUND TRIGGER ... END t;',
        summary: 'One trigger with sections for each timing point and shared state.',
      },
    ],
    patterns: [
      {
        title: 'Audit trails',
        text: 'The most common real use: an `AFTER INSERT OR UPDATE OR DELETE ... FOR EACH ROW` trigger writes who changed what (`USER` or an application context value, the timestamp, old and new values) into a history table that the application never has to remember to fill.',
      },
      {
        title: 'Maintaining audit columns',
        text: 'A `BEFORE INSERT OR UPDATE` row trigger sets `updated_at := SYSTIMESTAMP` and `updated_by` on every change, so the columns are correct even for changes made by scripts or other applications.',
      },
    ],
    docs: [
      doc(
        'Oracle 23ai PL/SQL Language Reference: PL/SQL triggers',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/plsql-triggers.html',
      ),
      doc(
        'Oracle 23ai PL/SQL Language Reference: CREATE TRIGGER statement',
        'https://docs.oracle.com/en/database/oracle/oracle-database/23/lnpls/CREATE-TRIGGER-statement.html',
      ),
    ],
  },
];
