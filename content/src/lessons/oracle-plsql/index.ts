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
];
