import type { QuestionSource } from '@pracstack/content-model';
import { list, oraNum, plsqlGenerated } from './generated-support';

/**
 * Generated versions of the "Procedures and functions" and "Packages" output
 * questions. Each `render` follows the calls (parameter modes, defaults,
 * package state) step by step; the Oracle check runs every version.
 */

interface LocalFunction {
  readonly body: string;
  readonly f: (n: number) => number;
}

const LOCAL_FUNCTIONS: readonly LocalFunction[] = [
  { body: 'n * n', f: (n) => n * n },
  { body: 'n * n * n', f: (n) => n * n * n },
  { body: '2 * n + 1', f: (n) => 2 * n + 1 },
  { body: 'n * (n + 1) / 2', f: (n) => (n * (n + 1)) / 2 },
  { body: 'MOD(n, 3)', f: (n) => n % 3 },
];

// ---------------------------------------------------------------- Procedures and functions

export const subprogramGenerated: readonly QuestionSource[] = [
  ...plsqlGenerated({
    family: 'plsql-local-function',
    difficulty: 4,
    hints: ['A block can declare its own functions after its variables.'],
    count: 6,
    exclude: ['14', '120'],
    params: (r) => {
      const low = r.int(1, 3);
      return { fn: r.pick(LOCAL_FUNCTIONS), low, high: low + r.int(1, 3) };
    },
    render: ({ fn, low, high }) => {
      const terms: number[] = [];
      for (let i = low; i <= high; i++) terms.push(fn.f(i));
      const total = terms.reduce((a, b) => a + b, 0);
      return {
        code: `DECLARE
  v_total NUMBER := 0;
  FUNCTION f(n NUMBER) RETURN NUMBER IS
  BEGIN
    RETURN ${fn.body};
  END;
BEGIN
  FOR i IN ${low}..${high} LOOP
    v_total := v_total + f(i);
  END LOOP;
  DBMS_OUTPUT.PUT_LINE(v_total);
END;
/`,
        output: String(total),
        why: `The local function \`f\` returns \`${fn.body}\`. The loop adds f(${low}) to f(${high}): ${terms.join(' + ')} = ${total}.`,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-out-parameter',
    difficulty: 3,
    hints: [
      'Parameters with a DEFAULT can be left out; named notation (`=>`) picks which one you pass.',
    ],
    count: 6,
    exclude: ['Grace', 'Hello, Ada\nHi, Linus'],
    params: (r) => {
      const people = r.sample(['Ada', 'Linus', 'Grace', 'Alan', 'Barbara', 'Ken'], 3);
      const greetings = r.sample(['Hi', 'Welcome', 'Hey', 'Good morning'], 2);
      // Each call: which optional parameters are passed, and how.
      const calls = people.map((name, i) => ({
        name,
        greeting: r.chance(0.5) ? greetings[i % 2] : undefined,
        mark: r.chance(0.4) ? r.pick(['?', '.', '!!']) : undefined,
        named: r.chance(0.6),
      }));
      return { greetDefault: r.pick(['Hello', 'Hi there']), calls };
    },
    render: ({ greetDefault, calls }) => {
      const code = calls.map((c) => {
        if (!c.named) {
          // Positional: an argument can only be left out at the end.
          const args = [`'${c.name}'`];
          if (c.greeting || c.mark) args.push(`'${c.greeting ?? greetDefault}'`);
          if (c.mark) args.push(`'${c.mark}'`);
          return `  greet(${args.join(', ')});`;
        }
        const args = [`p_name => '${c.name}'`];
        if (c.mark) args.push(`p_mark => '${c.mark}'`);
        if (c.greeting) args.push(`p_greeting => '${c.greeting}'`);
        return `  greet(${args.join(', ')});`;
      });
      const lines = calls.map((c) => `${c.greeting ?? greetDefault}, ${c.name}${c.mark ?? '!'}`);
      const skipped = calls.filter((c) => c.named && c.mark && !c.greeting);
      return {
        code: `CREATE OR REPLACE PROCEDURE greet(
  p_name     VARCHAR2,
  p_greeting VARCHAR2 DEFAULT '${greetDefault}',
  p_mark     VARCHAR2 DEFAULT '!'
) IS
BEGIN
  DBMS_OUTPUT.PUT_LINE(p_greeting || ', ' || p_name || p_mark);
END;
/
BEGIN
${code.join('\n')}
END;
/`,
        output: lines.join('\n'),
        why: `A parameter left out takes its \`DEFAULT\` ('${greetDefault}' and '!'). Named notation (\`=>\`) matches arguments by name, in any order${
          skipped.length
            ? `, so a call can pass \`p_mark\` and still skip \`p_greeting\` (as for ${list(skipped.map((c) => c.name))})`
            : ''
        }; positional arguments fill the parameters from the left. The calls print ${list(lines)}.`,
        interesting: calls.some((c) => !c.greeting || !c.mark),
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-out-on-exception',
    difficulty: 5,
    hints: ['When is an OUT parameter copied back to the caller?'],
    count: 5,
    exclude: ['5', '11'],
    params: (r) => ({
      inOut: r.chance(0.6),
      start: r.int(2, 9),
      k: r.int(2, 5),
      fix: r.int(1, 9),
      handledInside: r.chance(0.5),
    }),
    render: ({ inOut, start, k, fix, handledInside }) => {
      const mode = inOut ? 'IN OUT' : 'OUT';
      const assigned = inOut ? start * k : k * 10;
      const assign = inOut ? `p_value := p_value * ${k};` : `p_value := ${k * 10};`;
      const result = handledInside ? assigned + fix : start;
      const handler = handledInside
        ? `
EXCEPTION
  WHEN NO_DATA_FOUND THEN
    p_value := p_value + ${fix};`
        : '';
      return {
        code: `CREATE OR REPLACE PROCEDURE adjust(p_value ${mode} NUMBER) IS
BEGIN
  ${assign}
  RAISE NO_DATA_FOUND;${handler}
END;
/
DECLARE
  v NUMBER := ${start};
BEGIN
  BEGIN
    adjust(v);
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      DBMS_OUTPUT.PUT_LINE('caller caught it');
  END;
  DBMS_OUTPUT.PUT_LINE(v);
END;
/`,
        output: handledInside ? String(result) : `caller caught it\n${start}`,
        why: handledInside
          ? `Inside the procedure \`p_value\` becomes ${assigned}${inOut ? ` (${start} × ${k})` : ''}. The procedure handles its own \`NO_DATA_FOUND\` and adds ${fix}, so it ends normally and the ${mode} parameter is copied back: ${result}. The caller's handler never runs.`
          : `\`p_value\` becomes ${assigned} inside the procedure, but the exception escapes it. An ${mode} parameter is passed by value and copied back only when the procedure ends normally, so \`v\` keeps ${start}.`,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-function-call',
    difficulty: 1,
    hints: ['A function RETURNs a value; call it like an expression.'],
    count: 5,
    exclude: ['42', 'Signed: GH'],
    params: (r) => ({
      price: r.int(2, 12) * 20,
      first: r.pick([10, 20, 25, 50]),
      second: r.pick([10, 20, 50]),
    }),
    render: ({ price, first, second }) => {
      const once = price - (price * first) / 100;
      const twice = once - (once * second) / 100;
      return {
        code: `CREATE OR REPLACE FUNCTION discounted(p_price NUMBER, p_percent NUMBER) RETURN NUMBER IS
BEGIN
  RETURN p_price - p_price * p_percent / 100;
END;
/
BEGIN
  DBMS_OUTPUT.PUT_LINE(discounted(${price}, ${first}));
  DBMS_OUTPUT.PUT_LINE(discounted(discounted(${price}, ${first}), ${second}));
END;
/`,
        output: `${oraNum(once)}\n${oraNum(twice)}`,
        why: `${first}% off ${price} is ${oraNum(once)}. In the second line the inner call runs first, and its result is the price for the outer call: ${second}% off ${oraNum(once)} is ${oraNum(twice)}, not ${first + second}% off ${price}.`,
      };
    },
  }),
];

// ---------------------------------------------------------------- Packages

export const packageGenerated: readonly QuestionSource[] = [
  ...plsqlGenerated({
    family: 'plsql-package-state',
    difficulty: 3,
    hints: ['Package variables keep their values for the whole session.'],
    count: 6,
    exclude: ['3', '12'],
    params: (r) => ({
      first: Array.from({ length: r.int(1, 3) }, () => r.int(1, 9)),
      reset: r.chance(0.4) ? r.int(0, 20) : undefined,
      second: Array.from({ length: r.int(1, 2) }, () => r.int(1, 9)),
    }),
    render: ({ first, reset, second }) => {
      const afterFirst = first.reduce((a, b) => a + b, 0);
      const start = reset ?? afterFirst;
      const total = second.reduce((a, b) => a + b, start);
      return {
        code: `CREATE OR REPLACE PACKAGE cart AS
  g_items NUMBER := 0;
  PROCEDURE add(p_qty NUMBER);
END cart;
/
CREATE OR REPLACE PACKAGE BODY cart AS
  PROCEDURE add(p_qty NUMBER) IS
  BEGIN
    g_items := g_items + p_qty;
  END add;
END cart;
/
BEGIN
${first.map((q) => `  cart.add(${q});`).join('\n')}${reset === undefined ? '' : `\n  cart.g_items := ${reset};`}
END;
/
BEGIN
${second.map((q) => `  cart.add(${q});`).join('\n')}
  DBMS_OUTPUT.PUT_LINE(cart.g_items);
END;
/`,
        output: String(total),
        why: `\`g_items\` is declared in the package specification, so it lives for the whole session, across both blocks. The first block brings it to ${afterFirst}${
          reset === undefined
            ? ''
            : `, then assigns ${reset} directly (a public package variable can be set from outside)`
        }; the second block adds ${list(second.map(String))}: ${total}.`,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-package-constant',
    difficulty: 2,
    hints: ['A package of only declarations needs no body.'],
    count: 6,
    exclude: ['9000', '250 EUR'],
    params: (r) => ({
      price: r.int(2, 30) * 10,
      vatPercent: r.pick([5, 8, 10, 15, 20, 25]),
      currency: r.pick(['EUR', 'USD', 'GBP', 'CHF']),
    }),
    render: ({ price, vatPercent, currency }) => {
      const vat = vatPercent / 100;
      const total = (price * (100 + vatPercent)) / 100;
      return {
        code: `CREATE OR REPLACE PACKAGE rates AS
  vat      CONSTANT NUMBER := ${oraNum(vat).replace(/^\./, '0.')};
  currency CONSTANT VARCHAR2(3) := '${currency}';
END rates;
/
BEGIN
  DBMS_OUTPUT.PUT_LINE(${price} * (1 + rates.vat) || ' ' || rates.currency);
END;
/`,
        output: `${oraNum(total)} ${currency}`,
        why: `The package has only a specification with two constants, so it needs no body. ${price} × ${oraNum(1 + vat)} = ${oraNum(total)}, joined with the currency.`,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-package-init',
    difficulty: 3,
    hints: ['The BEGIN section of a package body runs once per session.'],
    count: 5,
    exclude: ['initialized\n.2\n.2', '12'],
    params: (r) => ({
      rate: r.pick([0.05, 0.1, 0.25, 0.5, 0.75, 1.5, 2]),
      amount: r.int(1, 9) * 20,
      blocks: r.int(2, 3),
    }),
    render: ({ rate, amount, blocks }) => {
      const value = rate * amount;
      const perBlock = [oraNum(rate), oraNum(value)];
      const lines = ['initialized', ...Array.from({ length: blocks }, () => perBlock).flat()];
      const block = `BEGIN
  DBMS_OUTPUT.PUT_LINE(settings.g_rate);
  DBMS_OUTPUT.PUT_LINE(settings.g_rate * ${amount});
END;
/`;
      return {
        code: `CREATE OR REPLACE PACKAGE settings AS
  g_rate NUMBER;
END settings;
/
CREATE OR REPLACE PACKAGE BODY settings AS
BEGIN
  g_rate := ${rate};
  DBMS_OUTPUT.PUT_LINE('initialized');
END settings;
/
${Array.from({ length: blocks }, () => block).join('\n')}`,
        output: lines.join('\n'),
        why: `The first reference to the package runs its initialization section, once per session: initialized prints a single time, even though ${blocks} blocks use the package. Each block prints the rate and ${rate} × ${amount} = ${oraNum(value)}.${
          rate < 1 ? ` Oracle prints ${rate} as ${oraNum(rate)}, without the leading zero.` : ''
        }`,
      };
    },
  }),
  ...plsqlGenerated({
    family: 'plsql-overload-count',
    difficulty: 4,
    hints: ['Overloads can also differ in how many parameters they take.'],
    count: 5,
    exclude: ['9\n10', 'Ada, Alan & Grace\nAda & Linus'],
    params: (r) =>
      Array.from({ length: 3 }, () => (r.chance(0.5) ? [r.int(2, 9)] : [r.int(2, 9), r.int(2, 9)])),
    render: (calls) => {
      const results = calls.map((c) => (c.length === 1 ? c[0]! * c[0]! : c[0]! * c[1]!));
      return {
        code: `CREATE OR REPLACE PACKAGE geometry AS
  FUNCTION area(p_side NUMBER) RETURN NUMBER;
  FUNCTION area(p_width NUMBER, p_height NUMBER) RETURN NUMBER;
END geometry;
/
CREATE OR REPLACE PACKAGE BODY geometry AS
  FUNCTION area(p_side NUMBER) RETURN NUMBER IS
  BEGIN
    RETURN p_side * p_side;
  END area;
  FUNCTION area(p_width NUMBER, p_height NUMBER) RETURN NUMBER IS
  BEGIN
    RETURN p_width * p_height;
  END area;
END geometry;
/
BEGIN
${calls.map((c) => `  DBMS_OUTPUT.PUT_LINE(geometry.area(${c.join(', ')}));`).join('\n')}
END;
/`,
        output: results.map(String).join('\n'),
        why: `Oracle picks the overload by the number of arguments: ${calls
          .map((c, i) =>
            c.length === 1
              ? `\`area(${c[0]})\` is the square, ${c[0]} × ${c[0]} = ${results[i]}`
              : `\`area(${c.join(', ')})\` the rectangle, ${c[0]} × ${c[1]} = ${results[i]}`,
          )
          .join('; ')}.`,
        interesting: calls.some((c) => c.length === 1) && calls.some((c) => c.length === 2),
      };
    },
  }),
];
