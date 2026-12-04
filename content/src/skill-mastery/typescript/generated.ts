import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs, type Rng } from '../generated';

/**
 * Generated versions of the TypeScript output questions (see ../generated.ts).
 * Each `render` works out its answer with the same JavaScript semantics the
 * program uses; the build then compiles and runs every program and fails if
 * it prints anything else.
 */

/** JavaScript's own formatting of a number in `console.log` (no `-0` here: avoided below). */
const show = (n: number): string => String(n);
const quote = (s: string): string => `'${s}'`;
const list = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

// ---------------------------------------------------------------- typeof at runtime

interface TypeofValue {
  readonly code: string;
  readonly type: string;
  readonly note?: string;
}

const TYPEOF_VALUES: readonly TypeofValue[] = [
  { code: '42', type: 'number' },
  { code: '3.5', type: 'number' },
  { code: 'NaN', type: 'number', note: '`NaN` ("not a number") is still a `number`' },
  { code: "'hi'", type: 'string' },
  { code: "''", type: 'string', note: 'the empty string is still a `string`' },
  { code: 'true', type: 'boolean' },
  { code: 'false', type: 'boolean' },
  { code: 'undefined', type: 'undefined' },
  { code: 'null', type: 'object', note: '`typeof null` is `"object"`, a historic quirk' },
  { code: '[1, 2]', type: 'object', note: 'arrays are objects' },
  { code: '{ id: 1 }', type: 'object' },
  { code: '() => 1', type: 'function', note: 'functions report `"function"`' },
  { code: '10n', type: 'bigint', note: '`10n` is a `bigint`' },
  { code: 'Symbol()', type: 'symbol', note: '`Symbol()` is a `symbol`' },
];

const typeofQuestion = (count: number) => (values: readonly TypeofValue[]) => {
  const notes = values.filter((v) => v.note).map((v) => v.note!);
  const plain = values.filter((v) => !v.note).map((v) => `\`${v.code}\` gives \`${v.type}\``);
  return {
    code: `const values: unknown[] = [${values.map((v) => v.code).join(', ')}];
console.log(values.map((v) => typeof v).join(' '));`,
    output: values.map((v) => v.type).join(' '),
    why: `\`typeof\` names the runtime type of each of the ${count} values. ${[...notes, ...plain]
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join('. ')}.`,
  };
};

const withQuirk = (values: readonly TypeofValue[]) =>
  values.some((v) => v.note) ? values : undefined;

// ---------------------------------------------------------------- converting text to numbers

interface TextNumber {
  readonly text: string;
  readonly note: string;
}

const PARSE_INPUTS: readonly TextNumber[] = [
  { text: '12px', note: '`Number` rejects the trailing `px`; `parseInt` stops there' },
  { text: '3.5kg', note: '`Number` rejects `kg`; `parseInt` reads the whole digits before `.`' },
  { text: '42', note: 'a plain number string converts the same both ways' },
  { text: '  7  ', note: 'both ignore surrounding spaces' },
  { text: '0x1A', note: '`Number` reads hexadecimal; `parseInt(…, 10)` stops at the `x`' },
  { text: '1e3', note: '`Number` reads exponent notation; `parseInt` stops at the `e`' },
  { text: 'abc', note: 'there are no digits at all, so both give `NaN`' },
  { text: '08', note: 'a leading zero is fine in base 10' },
  { text: '-15.9', note: '`parseInt` drops the fraction instead of rounding' },
];

const EMPTYISH: readonly TextNumber[] = [
  { text: '', note: 'the empty string converts to `0`' },
  { text: ' ', note: 'a string of only spaces converts to `0`' },
  { text: '0', note: '`"0"` converts to `0`' },
  { text: 'true', note: '`"true"` is text, not a boolean, so `Number` gives `NaN`' },
  { text: '12,5', note: 'a comma is not a decimal point, so `Number` gives `NaN`' },
];

// ---------------------------------------------------------------- floating point

const TENTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

// ---------------------------------------------------------------- narrowing

const NARROW_ARGS: readonly { code: string; value: string | number | null }[] = [
  { code: '0', value: 0 },
  { code: '7', value: 7 },
  { code: '-3', value: -3 },
  { code: "''", value: '' },
  { code: "'a'", value: 'a' },
  { code: "'0'", value: '0' },
  { code: 'null', value: null },
  { code: 'NaN', value: Number.NaN },
];

const WORDS = ['abc', 'hello', 'ts', 'node', 'signal', 'array', 'x'] as const;

export const primitiveGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'ts-primitives-typeof-values',
    difficulty: 3,
    language: 'typescript',
    hints: ['At runtime, `typeof` returns a string naming the JavaScript type.'],
    count: 6,
    exclude: ['number string boolean undefined', 'object object function bigint'],
    params: (r) => withQuirk(r.sample(TYPEOF_VALUES, 4)),
    render: typeofQuestion(4),
  }),
  ...generatedOutputs({
    family: 'ts-runtime-typeof',
    difficulty: 3,
    language: 'typescript',
    hints: ['`typeof` at runtime returns one of a few strings, and has some historic quirks.'],
    count: 5,
    exclude: ['object object', 'function bigint symbol', 'number undefined string'],
    params: (r) => withQuirk(r.sample(TYPEOF_VALUES, 3)),
    render: typeofQuestion(3),
  }),
  ...generatedOutputs({
    family: 'ts-number-quirks',
    difficulty: 4,
    language: 'typescript',
    hints: [
      '`number` is a 64-bit floating-point value, and conversions from text have rules of their own.',
    ],
    count: 6,
    exclude: ['NaN 12 0'],
    params: (r) => ({ a: r.pick(PARSE_INPUTS), b: r.pick(EMPTYISH) }),
    render: ({ a, b }) => ({
      code: `console.log(Number(${quote(a.text)}), parseInt(${quote(a.text)}, 10), Number(${quote(b.text)}));`,
      output: [Number(a.text), Number.parseInt(a.text, 10), Number(b.text)].map(show).join(' '),
      why: `\`Number\` converts the whole string or gives \`NaN\`, while \`parseInt\` reads digits until the first character that does not fit: for ${quote(a.text)}, ${a.note}. And ${b.note}.`,
    }),
  }),
  ...generatedOutputs({
    family: 'ts-primitives-floating-point',
    difficulty: 5,
    language: 'typescript',
    hints: ['`number` is a 64-bit floating-point value.'],
    count: 6,
    exclude: ['false true', 'true false'],
    params: (r) => {
      const [a, b] = r.sample(TENTHS, 2) as [number, number];
      return { a, b };
    },
    render: ({ a, b }) => {
      const x = a / 10;
      const y = b / 10;
      const exact = (a + b) / 10;
      const sum = x + y;
      const equal = sum === exact;
      return {
        // The lesson is the surprise: keep only sums that differ from the literal.
        interesting: !equal,
        code: `const sum = ${show(x)} + ${show(y)};
console.log(sum, sum === ${show(exact)});`,
        output: `${show(sum)} ${String(equal)}`,
        why: equal
          ? `In binary floating point \`${show(x)} + ${show(y)}\` happens to round to exactly the same value as the literal \`${show(exact)}\`, so it prints \`${show(sum)}\` and the comparison is \`true\`. Other pairs, such as \`0.1 + 0.2\`, are not that lucky.`
          : `\`${show(x)}\` and \`${show(y)}\` have no exact binary representation, so their sum is \`${show(sum)}\`, not the literal \`${show(exact)}\`, and \`===\` is \`false\`. Compare with a tolerance, or round first.`,
      };
    },
  }),
];

export const narrowingGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'ts-narrowing-truthiness',
    difficulty: 3,
    language: 'typescript',
    hints: ['`0`, `NaN`, `""` and `null` are all falsy, but `"0"` is a non-empty string.'],
    count: 6,
    exclude: ['empty,text,empty,number'],
    params: (r) => {
      const args = r.sample(NARROW_ARGS, 4);
      // At least one falsy number and one truthy string keep the trap in every version.
      const falsyNumber = args.some((a) => typeof a.value === 'number' && !a.value);
      const truthyString = args.some((a) => typeof a.value === 'string' && a.value);
      if (!falsyNumber || !truthyString) return undefined;
      return {
        args,
        name: r.pick(['describe', 'classify', 'kindOf', 'label']),
        empty: r.pick(['empty', 'none', 'blank']),
      };
    },
    render: ({ args, name, empty }) => {
      const result = (v: string | number | null): string =>
        !v ? empty : typeof v === 'number' ? 'number' : 'text';
      const reasons = args.map((a) =>
        !a.value
          ? `\`${a.code}\` is falsy, so \`${empty}\``
          : `\`${a.code}\` is truthy and a ${typeof a.value === 'number' ? 'number' : 'string'}`,
      );
      return {
        code: `function ${name}(value: string | number | null): string {
  if (!value) return '${empty}';
  return typeof value === 'number' ? 'number' : 'text';
}
console.log([${args.map((a) => `${name}(${a.code})`).join(', ')}].join(','));`,
        output: args.map((a) => result(a.value)).join(','),
        why: `The truthiness check runs first: ${list(reasons)}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'ts-typeof-branches',
    difficulty: 2,
    language: 'typescript',
    hints: ['Inside each branch, `typeof` has narrowed `x` to a single type.'],
    count: 6,
    exclude: ['3 8', 'yes 2.0'],
    params: (r) => ({
      word: r.pick(WORDS),
      n: r.int(2, 12),
      k: r.int(2, 5),
      op: r.pick(['*', '+'] as const),
    }),
    render: ({ word, n, k, op }) => {
      const number = op === '*' ? n * k : n + k;
      return {
        code: `function measure(x: string | number) {
  return typeof x === 'string' ? x.length : x ${op} ${k};
}
console.log(measure('${word}'), measure(${n}));`,
        output: `${word.length} ${number}`,
        why: `For the string the first branch returns its length, ${word.length}; for the number the second branch computes ${n} ${op === '*' ? '×' : '+'} ${k} = ${number}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'ts-other-narrowing',
    difficulty: 4,
    language: 'typescript',
    hints: ['`Array.isArray` and truthiness checks narrow a union, each with its own rules.'],
    count: 6,
    exclude: ['6 5', 'woof', 'none n=3'],
    params: (r) => {
      const items = Array.from({ length: r.int(2, 4) }, () => r.int(1, 9));
      return { items, single: r.int(0, 20), zero: r.chance(0.5) };
    },
    render: ({ items, single, zero }) => {
      const sum = items.reduce((a, b) => a + b, 0);
      const second = zero ? 0 : single;
      const label = (n: number) => (n ? `n=${n}` : 'none');
      return {
        code: `function total(x: number | number[]) {
  return Array.isArray(x) ? x.reduce((a, b) => a + b, 0) : x;
}
function label(n: number) {
  return n ? \`n=\${n}\` : 'none';
}
console.log(total([${items.join(', ')}]), total(${single}), label(${second}));`,
        output: `${sum} ${single} ${label(second)}`,
        why: `\`Array.isArray\` sends the array to \`reduce\` (${items.join(' + ')} = ${sum}) and returns the plain number ${single} as it is. ${
          second === 0
            ? '`label(0)` returns `none`: `0` is falsy, so the truthiness check treats it like a missing value.'
            : `\`label(${second})\` returns \`n=${second}\`: a non-zero number is truthy.`
        }`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'ts-narrowing-pad',
    difficulty: 5,
    language: 'typescript',
    hints: [
      'After `typeof value === "number"`, only number methods apply; afterwards, `value` is a string.',
      '`toFixed` rounds to a number of decimals; `padStart` fills on the left up to a length.',
    ],
    count: 6,
    exclude: ['3.0 **ab 2.3', '1.00 hel no'],
    params: (r) => ({
      digits: r.int(0, 2),
      width: r.int(3, 6),
      fill: r.pick(['*', '-', '0', '.']),
      a: r.pick([3, 7, 12, 2.25, 1.5, 9.99, 0.125]),
      s: r.pick(['ab', 'xyz', 'node', 'q']),
      b: r.pick([4.5, 2.675, 10, 0.5, 6.25]),
    }),
    render: ({ digits, width, fill, a, s, b }) => {
      const pad = (v: string | number) =>
        typeof v === 'number' ? v.toFixed(digits) : v.padStart(width, fill);
      const padded = pad(s);
      // A value like 2.675 is stored just below the halfway point, so toFixed rounds it down.
      const roundsDown = [a, b].find((v) => {
        const scaled = v * 10 ** digits;
        return Math.abs(scaled - Math.trunc(scaled) - 0.5) < 1e-9 && Number(v.toFixed(digits)) < v;
      });
      return {
        code: `function pad(value: string | number): string {
  if (typeof value === 'number') {
    return value.toFixed(${digits});
  }
  return value.padStart(${width}, '${fill}');
}
console.log(pad(${a}), pad('${s}'), pad(${b}));`,
        output: `${pad(a)} ${padded} ${pad(b)}`,
        why: `Numbers take the first branch: \`toFixed(${digits})\` gives \`${pad(a)}\` and \`${pad(b)}\`${
          roundsDown === undefined
            ? ''
            : ` (\`${roundsDown}\` is stored as slightly less than that in binary, so it rounds down)`
        }. The string is narrowed to \`string\` after the \`if\`: ${
          s.length >= width
            ? `\`'${s}'\` already has ${s.length} characters, so \`padStart(${width})\` leaves it as it is`
            : `\`padStart(${width}, '${fill}')\` adds ${width - s.length} × \`${fill}\` in front, giving \`${padded}\``
        }.`,
      };
    },
  }),
];

/** Ids of a second (third, …) template of a family start with a letter, so they never clash. */
const tagged =
  (letter: string) =>
  (questions: readonly QuestionSource[]): QuestionSource[] =>
    questions.map((q) => ({ ...q, id: q.id.replace('-gen-', `-gen-${letter}`) }));

const times = (n: number): string => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
const json = (value: unknown): string => JSON.stringify(value);
const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- union and literal types

interface UnionTheme {
  readonly type: string;
  readonly list: string;
  readonly item: string;
  readonly members: readonly string[];
}

const UNION_THEMES: readonly UnionTheme[] = [
  { type: 'Shape', list: 'shapes', item: 'shape', members: ['circle', 'square', 'triangle'] },
  { type: 'Level', list: 'logs', item: 'level', members: ['info', 'warn', 'error'] },
  { type: 'Status', list: 'tickets', item: 'status', members: ['open', 'closed', 'pending'] },
  { type: 'Size', list: 'orders', item: 'size', members: ['small', 'medium', 'large'] },
  { type: 'Dir', list: 'moves', item: 'move', members: ['up', 'down', 'left', 'right'] },
  { type: 'Coin', list: 'flips', item: 'flip', members: ['heads', 'tails'] },
];

const unionType = (theme: UnionTheme, members: readonly string[]): string =>
  `type ${theme.type} = ${members.map(quote).join(' | ')};`;

const countsOf = (items: readonly string[], keys: readonly string[]): Record<string, number> => {
  const counts: Record<string, number> = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const item of items) counts[item] = (counts[item] ?? 0) + 1;
  return counts;
};

const countWords = (counts: Record<string, number>): string =>
  list(
    Object.entries(counts).map(([k, n]) =>
      n === 0 ? `"${k}" never (it stays 0)` : `"${k}" ${times(n)}`,
    ),
  );

/** Members of a union, a list of them, and the order the initial object writes the keys in. */
const unionCounts = (r: Rng, shuffled: boolean) => {
  const theme = r.pick(UNION_THEMES);
  const members = r.sample(theme.members, Math.min(theme.members.length, r.int(2, 3)));
  const items = Array.from({ length: r.int(3, 6) }, () => r.pick(members));
  const init = shuffled ? r.sample(members, members.length) : members;
  if (shuffled && init.join() === members.join()) return undefined;
  return { theme, members, items, init };
};

const RECORD_COUNTS_EXCLUDE = ['{"circle":2,"square":1}', '{"error":0,"info":1,"warn":3}'];

export const unionGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'ts-unions-record-counts',
    difficulty: 4,
    language: 'typescript',
    hints: ['`reduce` starts from the initial object and adds one per element.'],
    count: 7,
    exclude: RECORD_COUNTS_EXCLUDE,
    params: (r) => unionCounts(r, r.chance(0.5)),
    render: ({ theme, members, items, init }) => {
      const counts = countsOf(items, init);
      const initCode = `{ ${init.map((k) => `${k}: 0`).join(', ')} }`;
      return {
        code: `${unionType(theme, members)}

const ${theme.list}: ${theme.type}[] = [${items.map(quote).join(', ')}];
const counts = ${theme.list}.reduce<Record<${theme.type}, number>>(
  (acc, ${theme.item}) => ({ ...acc, [${theme.item}]: acc[${theme.item}] + 1 }),
  ${initCode},
);
console.log(JSON.stringify(counts));`,
        output: json(counts),
        why: `Each element adds one to its own key: ${countWords(counts)}. Spreading \`acc\` copies the keys in their existing order, so \`JSON.stringify\` follows the order of the initial object (${init.join(', ')})${
          init.filter((k) => items.includes(k)).join() === [...new Set(items)].join()
            ? ''
            : ', not the order in which the values first appear in the array'
        }.`,
      };
    },
  }),
  ...tagged('l')(
    generatedOutputs({
      family: 'ts-unions-record-counts',
      difficulty: 4,
      language: 'typescript',
      hints: [
        '`Record<Union, number>` needs a key for every member of the union, even unused ones.',
      ],
      count: 7,
      exclude: RECORD_COUNTS_EXCLUDE,
      params: (r) => unionCounts(r, true),
      render: ({ theme, members, items, init }) => {
        const counts = countsOf(items, init);
        const zero = Object.values(counts).includes(0);
        return {
          // A key that never appears, or keys printed in a surprising order: that is the lesson.
          interesting: zero || init.join() !== [...new Set(items)].join(),
          code: `${unionType(theme, members)}

const ${theme.list}: ${theme.type}[] = [${items.map(quote).join(', ')}];
const counts: Record<${theme.type}, number> = { ${init.map((k) => `${k}: 0`).join(', ')} };
for (const ${theme.item} of ${theme.list}) counts[${theme.item}]++;
console.log(JSON.stringify(counts));`,
          output: json(counts),
          why: `Counting each element: ${countWords(counts)}. Every key is written in the object literal, so \`JSON.stringify\` prints all of them in the order they were written: ${init.join(', ')}.`,
        };
      },
    }),
  ),
  ...generatedOutputs({
    family: 'ts-literal-union-values',
    difficulty: 4,
    language: 'typescript',
    hints: [
      'At run time a literal union type is gone: the array holds ordinary strings.',
      '`indexOf` returns -1 when the value is not in the array.',
    ],
    count: 7,
    exclude: ['3', 'red'],
    params: (r) => {
      const theme = r.pick(UNION_THEMES.filter((t) => t.members.length >= 3));
      const items = Array.from({ length: r.int(4, 6) }, () => r.pick(theme.members));
      const [counted, searched] = r.sample(theme.members, 2) as [string, string];
      return { theme, items, counted, searched };
    },
    render: ({ theme, items, counted, searched }) => {
      const count = items.filter((m) => m === counted).length;
      const index = items.indexOf(searched);
      return {
        code: `${unionType(theme, theme.members)}

const ${theme.list}: ${theme.type}[] = [${items.map(quote).join(', ')}];
console.log(${theme.list}.filter((${theme.item}) => ${theme.item} === '${counted}').length, ${theme.list}.indexOf('${searched}'));`,
        output: `${count} ${index}`,
        why: `The union only restricts which strings are allowed; at run time these are plain strings. ${
          count === 0
            ? `No element is '${counted}', so the filter keeps nothing and \`length\` is 0.`
            : `The filter keeps the ${count === 1 ? 'one' : count} '${counted}' ${count === 1 ? 'entry' : 'entries'}, so \`length\` is ${count}.`
        } ${
          index === -1
            ? `'${searched}' is a valid \`${theme.type}\` but is not in the array, so \`indexOf\` returns -1.`
            : `The first '${searched}' is at index ${index} (indexes start at 0).`
        }`,
      };
    },
  }),
  ...tagged('m')(
    generatedOutputs({
      family: 'ts-literal-union-values',
      difficulty: 4,
      language: 'typescript',
      hints: [
        '`Record<Union, Union>` maps every member to a member: follow the mapping step by step.',
      ],
      count: 7,
      exclude: ['3', 'red'],
      params: (r) => {
        const theme = r.pick([
          { type: 'Light', members: ['red', 'green', 'yellow'], name: 'light' },
          { type: 'Phase', members: ['todo', 'doing', 'done'], name: 'phase' },
          { type: 'Hand', members: ['rock', 'paper', 'scissors'], name: 'hand' },
          { type: 'Season', members: ['spring', 'summer', 'autumn', 'winter'], name: 'season' },
        ] as const);
        const next = Object.fromEntries(theme.members.map((m) => [m, r.pick(theme.members)]));
        // No member maps to itself, so every step moves.
        if (theme.members.some((m) => next[m] === m)) return undefined;
        return { theme, next, start: r.pick(theme.members), steps: r.int(2, 5) };
      },
      render: ({ theme, next, start, steps }) => {
        const path: string[] = [];
        let current: string = start;
        for (let i = 0; i < steps; i++) {
          current = next[current]!;
          path.push(current);
        }
        return {
          code: `type ${theme.type} = ${theme.members.map(quote).join(' | ')};

const next: Record<${theme.type}, ${theme.type}> = { ${theme.members.map((m) => `${m}: '${next[m]}'`).join(', ')} };
let ${theme.name}: ${theme.type} = '${start}';
const seen: ${theme.type}[] = [];
for (let i = 0; i < ${steps}; i++) {
  ${theme.name} = next[${theme.name}];
  seen.push(${theme.name});
}
console.log(seen.join(' > '));`,
          output: path.join(' > '),
          why: `Starting from '${start}', each step looks up the current value in \`next\`: ${[start, ...path].map((p) => `'${p}'`).join(' → ')}. The loop runs ${times(steps)}, so \`seen\` has ${steps} entries (the start is not pushed).`,
        };
      },
    }),
  ),
];

// ---------------------------------------------------------------- discriminated unions

type UiEvent =
  | { type: 'click'; x: number; y: number }
  | { type: 'key'; key: string }
  | { type: 'scroll'; dy: number };

const uiEventCode = (e: UiEvent): string =>
  e.type === 'click'
    ? `{ type: 'click', x: ${e.x}, y: ${e.y} }`
    : e.type === 'key'
      ? `{ type: 'key', key: '${e.key}' }`
      : `{ type: 'scroll', dy: ${e.dy} }`;

const describeUiEvent = (e: UiEvent): string =>
  e.type === 'click'
    ? `click@${e.x},${e.y}`
    : e.type === 'key'
      ? `key:${e.key}`
      : `scroll:${e.dy < 0 ? 'up' : 'down'}`;

type Area =
  | { kind: 'rect'; w: number; h: number }
  | { kind: 'circle'; r: number }
  | { kind: 'square'; size: number }
  | { kind: 'triangle'; base: number; height: number };

const areaOf = (a: Area): number =>
  a.kind === 'rect'
    ? a.w * a.h
    : a.kind === 'circle'
      ? Math.round(Math.PI * a.r ** 2)
      : a.kind === 'square'
        ? a.size ** 2
        : (a.base * a.height) / 2;

const areaCode = (a: Area): string =>
  a.kind === 'rect'
    ? `{ kind: 'rect', w: ${a.w}, h: ${a.h} }`
    : a.kind === 'circle'
      ? `{ kind: 'circle', r: ${a.r} }`
      : a.kind === 'square'
        ? `{ kind: 'square', size: ${a.size} }`
        : `{ kind: 'triangle', base: ${a.base}, height: ${a.height} }`;

const areaWhy = (a: Area): string =>
  a.kind === 'rect'
    ? `the ${a.w} × ${a.h} rectangle gives ${a.w * a.h}`
    : a.kind === 'circle'
      ? `the circle of radius ${a.r} gives \`Math.round(${(Math.PI * a.r ** 2).toFixed(2)})\` = ${areaOf(a)}`
      : a.kind === 'square'
        ? `the square gives ${a.size}² = ${a.size ** 2}`
        : `the triangle gives ${a.base} × ${a.height} / 2 = ${areaOf(a)}`;

type Step = { type: 'add'; n: number } | { type: 'double' } | { type: 'reset' };

export const discriminatedGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'ts-discriminated-describe-events',
    difficulty: 4,
    language: 'typescript',
    hints: ['Inside each `case`, the tag narrows the event to one member of the union.'],
    count: 7,
    exclude: ['key:A | click@1,2', '13 + 12 + 3 = 28'],
    params: (r) => {
      const one = (): UiEvent => {
        const type = r.pick(['click', 'key', 'scroll'] as const);
        return type === 'click'
          ? { type, x: r.int(0, 20), y: r.int(0, 20) }
          : type === 'key'
            ? { type, key: r.pick(['A', 'z', 'Enter', 'Escape', 'Tab']) }
            : { type, dy: r.pick([-120, -40, -3, 3, 40, 120]) };
      };
      const events = Array.from({ length: r.int(2, 4) }, one);
      // Two different kinds at least, so the switch picks more than one branch.
      if (new Set(events.map((e) => e.type)).size < 2) return undefined;
      return { events, sep: r.pick([' | ', ', ', ' / ']) };
    },
    render: ({ events, sep }) => ({
      code: `type UiEvent =
  | { type: 'click'; x: number; y: number }
  | { type: 'key'; key: string }
  | { type: 'scroll'; dy: number };

function describe(e: UiEvent): string {
  switch (e.type) {
    case 'click':
      return \`click@\${e.x},\${e.y}\`;
    case 'key':
      return \`key:\${e.key}\`;
    case 'scroll':
      return \`scroll:\${e.dy < 0 ? 'up' : 'down'}\`;
  }
}

const events: UiEvent[] = [
${events.map((e) => `  ${uiEventCode(e)},`).join('\n')}
];
console.log(events.map(describe).join('${sep}'));`,
      output: events.map(describeUiEvent).join(sep),
      why: `Each event takes the \`case\` of its \`type\`, where only that member's properties exist, giving ${list(
        events.map((e) => `\`${describeUiEvent(e)}\``),
      )}.${
        events.some((e) => e.type === 'scroll')
          ? ' A scroll prints `up` for a negative `dy` and `down` otherwise.'
          : ''
      } The results are joined with \`'${sep}'\`.`,
    }),
  }),
  ...tagged('a')(
    generatedOutputs({
      family: 'ts-discriminated-describe-events',
      difficulty: 4,
      language: 'typescript',
      hints: ['The `kind` tag decides which formula applies to each shape.'],
      count: 7,
      exclude: ['key:A | click@1,2', '13 + 12 + 3 = 28'],
      params: (r) => {
        const areas = Array.from({ length: 3 }, (): Area =>
          r.chance(0.5)
            ? { kind: 'circle', r: r.int(1, 5) }
            : { kind: 'rect', w: r.int(2, 9), h: r.int(2, 9) },
        );
        if (!areas.some((a) => a.kind === 'circle') || !areas.some((a) => a.kind === 'rect'))
          return undefined;
        return { areas };
      },
      render: ({ areas }) => {
        const sizes = areas.map(areaOf);
        return {
          code: `type Area =
  | { kind: 'rect'; w: number; h: number }
  | { kind: 'circle'; r: number };

function size(a: Area): number {
  switch (a.kind) {
    case 'rect':
      return a.w * a.h;
    case 'circle':
      return Math.round(Math.PI * a.r ** 2);
  }
}

const areas: Area[] = [
${areas.map((a) => `  ${areaCode(a)},`).join('\n')}
];
const sizes = areas.map(size);
console.log(sizes.join(' + '), '=', sizes.reduce((t, n) => t + n, 0));`,
          output: `${sizes.join(' + ')} = ${sizes.reduce((t, n) => t + n, 0)}`,
          why: `In order, ${list(areas.map(areaWhy))}. The total is ${sizes.reduce((t, n) => t + n, 0)}, and \`console.log\` separates its three arguments with spaces.`,
        };
      },
    }),
  ),
  ...generatedOutputs({
    family: 'ts-discriminated-results',
    difficulty: 3,
    language: 'typescript',
    hints: ['Check the `kind` of each shape before picking its formula.'],
    count: 7,
    exclude: ['6,16', '2'],
    params: (r) => {
      const shapes = Array.from({ length: r.int(2, 4) }, (): Area =>
        r.pick([
          { kind: 'rect', w: r.int(2, 9), h: r.int(2, 9) },
          { kind: 'square', size: r.int(2, 9) },
          { kind: 'triangle', base: r.int(2, 9), height: r.int(2, 9) },
        ] as const),
      );
      if (new Set(shapes.map((s) => s.kind)).size < 2) return undefined;
      return { shapes };
    },
    render: ({ shapes }) => ({
      code: `type Shape =
  | { kind: 'rect'; w: number; h: number }
  | { kind: 'square'; size: number }
  | { kind: 'triangle'; base: number; height: number };

function area(s: Shape): number {
  if (s.kind === 'rect') return s.w * s.h;
  if (s.kind === 'square') return s.size ** 2;
  return (s.base * s.height) / 2;
}

const shapes: Shape[] = [
${shapes.map((s) => `  ${areaCode(s)},`).join('\n')}
];
console.log(shapes.map(area).join(','));`,
      output: shapes.map(areaOf).join(','),
      why: `After the two checks, only the triangle is left for the last line. In order, ${list(shapes.map(areaWhy))}.${
        shapes.some((s) => s.kind === 'triangle' && (s.base * s.height) % 2 === 1)
          ? ' Division keeps the fraction: JavaScript has no integer division.'
          : ''
      }`,
    }),
  }),
  ...tagged('s')(
    generatedOutputs({
      family: 'ts-discriminated-results',
      difficulty: 3,
      language: 'typescript',
      hints: ['Apply the events in order; the tag says what each one does.'],
      count: 7,
      exclude: ['6,16', '2'],
      params: (r) => {
        const steps = Array.from({ length: r.int(3, 5) }, (): Step =>
          r.pick([
            { type: 'add', n: r.int(1, 9) },
            { type: 'add', n: r.int(1, 9) },
            { type: 'double' },
            { type: 'reset' },
          ] as const),
        );
        // A reset that is not the last step, and something after it: that is the trap.
        const reset = steps.findIndex((s) => s.type === 'reset');
        if (reset === -1 || reset === steps.length - 1) return undefined;
        if (!steps.some((s) => s.type === 'double')) return undefined;
        return { start: r.int(2, 20), steps };
      },
      render: ({ start, steps }) => {
        let total = start;
        const trace = [String(start)];
        for (const s of steps) {
          total = s.type === 'add' ? total + s.n : s.type === 'double' ? total * 2 : 0;
          trace.push(
            s.type === 'add'
              ? `+ ${s.n} = ${total}`
              : s.type === 'double'
                ? `doubled = ${total}`
                : 'reset to 0',
          );
        }
        const stepCode = (s: Step) =>
          s.type === 'add' ? `{ type: 'add', n: ${s.n} }` : `{ type: '${s.type}' }`;
        return {
          code: `type Step = { type: 'add'; n: number } | { type: 'double' } | { type: 'reset' };

let total = ${start};
const steps: Step[] = [
${steps.map((s) => `  ${stepCode(s)},`).join('\n')}
];
for (const s of steps) {
  if (s.type === 'add') total += s.n;
  else if (s.type === 'double') total *= 2;
  else total = 0;
}
console.log(total);`,
          output: String(total),
          why: `Starting at ${start}: ${trace.slice(1).join(', ')}. Only the \`add\` member has \`n\`, so \`s.n\` is available just inside that branch.`,
        };
      },
    }),
  ),
];

// ---------------------------------------------------------------- index signatures

const WORD_SETS = [
  ['red', 'blue', 'green'],
  ['ts', 'js', 'css'],
  ['cat', 'dog', 'owl'],
  ['x', 'y', 'z'],
  ['tea', 'milk'],
] as const;

const PEOPLE = ['ada', 'alan', 'grace', 'linus', 'ken', 'barbara'] as const;

export const objectTypeGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'ts-index-signatures',
    difficulty: 4,
    language: 'typescript',
    hints: ['A missing key reads as `undefined`, so `?? 0` gives it a starting count.'],
    count: 7,
    exclude: ['{"a":2,"b":1}', '2 undefined'],
    params: (r) => {
      const set = r.pick(WORD_SETS);
      const words = Array.from({ length: r.int(4, 6) }, () => r.pick(set));
      return { words, split: r.chance(0.5) };
    },
    render: ({ words, split }) => {
      const counts = countsOf(words, []);
      return {
        code: `const counts: { [word: string]: number } = {};
${split ? `const words = '${words.join(' ')}'.split(' ');` : `const words = [${words.map(quote).join(', ')}];`}
for (const w of words) counts[w] = (counts[w] ?? 0) + 1;
console.log(JSON.stringify(counts));`,
        output: json(counts),
        why: `The first time a word is seen, \`counts[w]\` is \`undefined\` and \`?? 0\` starts it at 0; later it adds to the stored count: ${countWords(counts)}. Keys are printed in the order they were first added.`,
      };
    },
  }),
  ...tagged('r')(
    generatedOutputs({
      family: 'ts-index-signatures',
      difficulty: 4,
      language: 'typescript',
      hints: [
        '`Record<string, number>` allows any key, but a key that was never set still reads as `undefined`.',
      ],
      count: 7,
      exclude: ['{"a":2,"b":1}', '2 undefined'],
      params: (r) => {
        const names = r.sample(PEOPLE, 5);
        const initial = names.slice(0, r.int(1, 2));
        // Different keys per write; one of them overwrites an initial key.
        const writes = r.sample(names.slice(0, 4), r.int(1, 3)).map((name) => ({
          name,
          age: r.int(20, 60),
          dot: r.chance(0.5),
        }));
        const overwritten = writes.find((w) => initial.includes(w.name));
        if (!overwritten) return undefined;
        return {
          names,
          initial,
          ages: initial.map(() => r.int(20, 60)),
          writes,
          shown: overwritten.name,
        };
      },
      render: ({ names, initial, ages, writes, shown }) => {
        const obj: Record<string, number> = Object.fromEntries(
          initial.map((n, i) => [n, ages[i]!]),
        );
        const notes: string[] = [];
        for (const w of writes) {
          notes.push(
            w.name in obj
              ? `\`${w.name}\` already exists, so it is overwritten`
              : `\`${w.name}\` is a new key`,
          );
          obj[w.name] = w.age;
        }
        const missing = names[4]!;
        const keys = Object.keys(obj);
        return {
          interesting: obj[shown] !== ages[initial.indexOf(shown)],
          code: `const ages: Record<string, number> = { ${initial.map((n, i) => `${n}: ${ages[i]}`).join(', ')} };
${writes.map((w) => (w.dot ? `ages.${w.name} = ${w.age};` : `ages['${w.name}'] = ${w.age};`)).join('\n')}
console.log(Object.keys(ages).length, ages.${shown}, ages['${missing}']);`,
          output: `${keys.length} ${obj[shown]} undefined`,
          why: `${capitalize(list(notes))}, leaving ${keys.length === 1 ? '1 key' : `${keys.length} keys`} (${keys.join(', ')}). \`ages.${shown}\` now holds ${obj[shown]}. \`'${missing}'\` was never set, so reading it gives \`undefined\` at run time, even though the type says \`number\`.`,
        };
      },
    }),
  ),
  ...tagged('d')(
    generatedOutputs({
      family: 'ts-index-signatures',
      difficulty: 5,
      language: 'typescript',
      hints: [
        '`delete` removes a key; `in` checks whether a key exists, whatever its value.',
        'A stored `0` is a value: `??` keeps it.',
      ],
      count: 7,
      exclude: ['{"a":2,"b":1}', '2 undefined'],
      params: (r) => {
        const items = r.sample(['apples', 'pears', 'plums', 'kiwis', 'limes'], 4);
        const [a, b, c, added] = items as [string, string, string, string];
        const stock = { [a]: r.int(1, 9), [b]: 0, [c]: r.int(1, 9) };
        const removed = r.pick([a, c]);
        // Ask about the zero, the deleted key, or the added one.
        const asked = r.sample([b, removed, added, a === removed ? c : a], 2) as [string, string];
        return { stock, removed, added, addedValue: r.int(0, 5), asked };
      },
      render: ({ stock, removed, added, addedValue, asked }) => {
        const obj: Record<string, number> = { ...stock };
        delete obj[removed];
        obj[added] = addedValue;
        const [inKey, readKey] = asked;
        const has = inKey in obj;
        const read: number | 'none' = (obj[readKey] as number | undefined) ?? 'none';
        const state = (k: string) =>
          k === removed
            ? `\`${k}\` was deleted`
            : obj[k] === 0
              ? `\`${k}\` holds 0`
              : `\`${k}\` holds ${obj[k]}`;
        return {
          interesting: Object.values(obj).includes(0),
          code: `const stock: { [item: string]: number } = { ${Object.entries(stock)
            .map(([k, v]) => `${k}: ${v}`)
            .join(', ')} };
delete stock.${removed};
stock.${added} = ${addedValue};
console.log(Object.keys(stock).join(','), '${inKey}' in stock, stock.${readKey} ?? 'none');`,
          output: `${Object.keys(obj).join(',')} ${has} ${read}`,
          why: `\`delete\` removes \`${removed}\`, and the new key \`${added}\` goes to the end: ${Object.keys(obj).join(', ')}. ${capitalize(state(inKey))}, so \`'${inKey}' in stock\` is \`${has}\`. ${capitalize(state(readKey))}, so \`?? 'none'\` gives ${read === 'none' ? "`'none'`: the key is missing and reads as `undefined`" : `\`${read}\`${read === 0 ? ': `??` only replaces `null` and `undefined`, not 0' : ''}`}.`,
        };
      },
    }),
  ),
  ...tagged('o')(
    generatedOutputs({
      family: 'ts-index-signatures',
      difficulty: 5,
      language: 'typescript',
      hints: [
        'Keys that look like non-negative integers are listed first, in ascending order; the others keep insertion order.',
      ],
      count: 7,
      exclude: ['{"a":2,"b":1}', '2 undefined'],
      params: (r) => {
        const keys = r.sample(['10', '2', '7', '30', 'b', 'a', 'x', 'id'], r.int(4, 5));
        const numeric = keys.filter((k) => /^\d+$/.test(k));
        if (numeric.length < 2 || numeric.length === keys.length) return undefined;
        return { keys, values: keys.map(() => r.pick(['on', 'off', 'new', 'old', 'yes'])) };
      },
      render: ({ keys, values }) => {
        const obj: Record<string, string> = {};
        keys.forEach((k, i) => (obj[k] = values[i]!));
        const order = Object.keys(obj);
        const numeric = order.filter((k) => /^\d+$/.test(k));
        const named = order.filter((k) => !/^\d+$/.test(k));
        return {
          // The lesson is the reordering.
          interesting: order.join() !== keys.join(),
          code: `const labels: { [id: string]: string } = {};
${keys.map((k, i) => `labels['${k}'] = '${values[i]}';`).join('\n')}
console.log(Object.keys(labels).join(','));`,
          output: order.join(','),
          why: `The keys are not listed in insertion order: keys that are integer-like strings (${numeric.join(', ')}) come first, in ascending numeric order, and the other keys (${named.join(', ')}) follow in the order they were added. The index signature changes nothing at run time: it is an ordinary object.`,
        };
      },
    }),
  ),
];

// ---------------------------------------------------------------- function types

const FIRST_NAMES = ['Ada', 'Alan', 'Grace', 'Linus', 'Ken', 'Barbara', 'Margaret'] as const;

type GreetArg = 'missing' | 'value' | 'undefined' | 'null';

export const functionTypeGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'ts-optional-default-parameters',
    difficulty: 3,
    language: 'typescript',
    hints: ['A default value applies when the argument is missing or `undefined`, and only then.'],
    count: 7,
    exclude: ['Hello, Ada | Hi, Alan', '3 3 kg', 'Hello, Ada'],
    params: (r) => {
      const args = Array.from({ length: 3 }, () =>
        r.pick(['missing', 'value', 'undefined', 'null'] as const),
      );
      if (!args.includes('undefined') && !args.includes('null')) return undefined;
      return {
        args,
        names: r.sample(FIRST_NAMES, 3),
        fallback: r.pick(['Hello', 'Welcome', 'Hi']),
        given: r.pick(['Hey', 'Good morning', 'Howdy']),
      };
    },
    render: ({ args, names, fallback, given }) => {
      const greeting = (a: GreetArg) => (a === 'value' ? given : a === 'null' ? 'null' : fallback);
      const call = (a: GreetArg, name: string) =>
        a === 'missing'
          ? `greet('${name}')`
          : `greet('${name}', ${a === 'value' ? `'${given}'` : a})`;
      const results = args.map((a, i) => `${greeting(a)}, ${names[i]}`);
      const notes = [...new Set(args)].map((a) =>
        a === 'missing'
          ? `a missing argument uses the default '${fallback}'`
          : a === 'undefined'
            ? 'passing `undefined` explicitly also uses the default'
            : a === 'null'
              ? '`null` is a value, not a missing argument, so it is printed as `null`'
              : `'${given}' replaces the default`,
      );
      return {
        code: `function greet(name: string, greeting: string | null = '${fallback}') {
  return \`\${greeting}, \${name}\`;
}
console.log([${args.map((a, i) => call(a, names[i]!)).join(', ')}].join(' | '));`,
        output: results.join(' | '),
        why: `${capitalize(list(notes))}.`,
      };
    },
  }),
  ...tagged('u')(
    generatedOutputs({
      family: 'ts-optional-default-parameters',
      difficulty: 3,
      language: 'typescript',
      hints: [
        'An optional parameter is `undefined` when the caller leaves it out.',
        'An empty string is a value, but it is falsy.',
      ],
      count: 7,
      exclude: ['Hello, Ada | Hi, Alan', '3 3 kg', 'Hello, Ada'],
      params: (r) => {
        const units = r.sample(['kg', 'cm', 'min', '', '', 'px'], 3);
        if (!units.includes('')) return undefined;
        return {
          strict: r.chance(0.5),
          numbers: Array.from({ length: 4 }, () => r.int(1, 99)),
          units,
          // Which call leaves the unit out.
          missingAt: r.int(0, 3),
        };
      },
      render: ({ strict, numbers, units, missingAt }) => {
        const args: (string | undefined)[] = [...units];
        args.splice(missingAt, 0, undefined);
        const label = (n: number, unit?: string) =>
          (strict ? unit === undefined : !unit) ? String(n) : `${n} ${unit}`;
        const results = args.map((u, i) => label(numbers[i]!, u));
        const call = (u: string | undefined, i: number) =>
          u === undefined ? `label(${numbers[i]})` : `label(${numbers[i]}, '${u}')`;
        return {
          code: `function label(n: number, unit?: string) {
  return ${strict ? 'unit === undefined ? String(n) : `${n} ${unit}`' : 'unit ? `${n} ${unit}` : String(n)'};
}
console.log(JSON.stringify([${args.map(call).join(', ')}]));`,
          output: json(results),
          why: strict
            ? `Only a missing unit is \`undefined\`, so only \`${call(undefined, missingAt)}\` returns just the number. \`''\` is not \`undefined\`, so it takes the other branch and gives \`"${numbers[args.indexOf('')]} "\`, with a trailing space that \`JSON.stringify\` makes visible.`
            : `The check is truthiness: a missing unit (\`undefined\`) and \`''\` are both falsy, so both return just the number. The other units are appended after a space.`,
        };
      },
    }),
  ),
  ...generatedOutputs({
    family: 'ts-rest-and-overloads',
    difficulty: 4,
    language: 'typescript',
    hints: [
      'Rest parameters collect the remaining arguments into an array; spreading an array passes its elements one by one.',
    ],
    count: 7,
    exclude: ['0 6', '5'],
    params: (r) => ({
      extra: Array.from({ length: r.int(2, 3) }, () => r.int(1, 9)),
      direct: Array.from({ length: r.int(0, 2) }, () => r.int(1, 9)),
      twice: r.chance(0.5),
      labels: r.sample(['a', 'b', 'c', 'x', 'y', 'z'], 3),
    }),
    render: ({ extra, direct, twice, labels }) => {
      const tally = (label: string, ...values: number[]) =>
        `${label}:${values.length}:${values.reduce((a, b) => a + b, 0)}`;
      const second = [...direct, ...extra];
      const third = twice ? [...extra, ...extra] : [extra.length];
      const [a, b, c] = labels as [string, string, string];
      const secondCode = [`'${b}'`, ...direct.map(String), '...extra'].join(', ');
      const thirdCode = twice ? `'${c}', ...extra, ...extra` : `'${c}', extra.length`;
      return {
        code: `function tally(label: string, ...values: number[]) {
  return \`\${label}:\${values.length}:\${values.reduce((a, b) => a + b, 0)}\`;
}
const extra = [${extra.join(', ')}];
console.log(tally('${a}'), tally(${secondCode}), tally(${thirdCode}));`,
        output: [tally(a), tally(b, ...second), tally(c, ...third)].join(' '),
        why: `The first argument is the label; the rest go into \`values\`. \`tally('${a}')\` has no other arguments, so \`values\` is empty: length 0, sum 0. In the second call \`values\` is [${second.join(', ')}]: the spread passes each element of \`extra\` separately. ${
          twice
            ? `The third spreads \`extra\` twice, so \`values\` is [${third.join(', ')}] with sum ${third.reduce((x, y) => x + y, 0)}.`
            : `The third passes one number, \`extra.length\` = ${extra.length}.`
        }`,
      };
    },
  }),
  ...tagged('o')(
    generatedOutputs({
      family: 'ts-rest-and-overloads',
      difficulty: 4,
      language: 'typescript',
      hints: [
        'Overloads only describe the calls; one implementation runs for all of them.',
        'An array counts its elements, not the elements of nested arrays.',
      ],
      count: 7,
      exclude: ['0 6', '5'],
      params: (r) => ({
        text: r.pick(['abc', 'hello', 'a b', 'ts', 'node js', '']),
        array: r.pick([
          '[1, 2]',
          '[1, [2, 3]]',
          "['a', 'b', 'c']",
          '[[1, 2, 3]]',
          '[]',
          '[0, [], 0]',
        ]),
        num: r.pick([7, 42, -5, 3.5, 100, -0.25, 1000]),
      }),
      render: ({ text, array, num }) => {
        const arr = JSON.parse(array.replace(/'/g, '"')) as unknown[];
        const sizes = [text.length, arr.length, String(num).length];
        const notes = [
          `\`'${text}'\` has ${text.length} character${text.length === 1 ? '' : 's'}${text.includes(' ') ? ' (the space counts)' : ''}`,
          `\`${array}\` has ${arr.length} element${arr.length === 1 ? '' : 's'}${arr.some(Array.isArray) ? ' (a nested array is one element)' : ''}`,
          `\`String(${num})\` is \`'${String(num)}'\`, ${String(num).length} characters${/[-.]/.test(String(num)) ? ` (the ${String(num).includes('-') && String(num).includes('.') ? 'minus sign and the point count' : String(num).includes('-') ? 'minus sign counts' : 'point counts'})` : ''}`,
        ];
        return {
          interesting: arr.some(Array.isArray) || /[-.]/.test(String(num)) || text.includes(' '),
          code: `function size(x: string): number;
function size(x: unknown[]): number;
function size(x: number): number;
function size(x: string | unknown[] | number) {
  return typeof x === 'number' ? String(x).length : x.length;
}
console.log(size('${text}'), size(${array}), size(${num}));`,
          output: sizes.join(' '),
          why: `The single implementation handles every overload: ${list(notes)}.`,
        };
      },
    }),
  ),
];

// ---------------------------------------------------------------- generics

const GROUP_WORDS = [
  'apple',
  'avocado',
  'banana',
  'blueberry',
  'cherry',
  'kiwi',
  'lime',
  'lemon',
  'fig',
  'grape',
  'pear',
  'plum',
] as const;

const GROUP_KEYS = [
  { code: "(s) => s[0] ?? ''", fn: (s: string) => s[0] ?? '', what: 'first letter' },
  {
    code: "(s) => s[s.length - 1] ?? ''",
    fn: (s: string) => s[s.length - 1] ?? '',
    what: 'last letter',
  },
  { code: '(s) => String(s.length)', fn: (s: string) => String(s.length), what: 'length' },
] as const;

const MAPPERS = [
  { code: (k: number) => `(n) => n * ${k}`, fn: (n: number, k: number) => n * k },
  { code: (k: number) => `(n) => n + ${k}`, fn: (n: number, k: number) => n + k },
  { code: (k: number) => `(n) => n % ${k}`, fn: (n: number, k: number) => n % k },
  { code: (k: number) => `(n) => n > ${k}`, fn: (n: number, k: number) => n > k },
  { code: (k: number) => `(n) => \`#\${n * ${k}}\``, fn: (n: number, k: number) => `#${n * k}` },
] as const;

const PREDICATES = [
  { code: '(n) => n % 2 === 0', test: (n: number) => n % 2 === 0, names: ['even', 'odd'] },
  { code: '(n) => n > 5', test: (n: number) => n > 5, names: ['big', 'small'] },
  { code: '(n) => n % 3 === 0', test: (n: number) => n % 3 === 0, names: ['threes', 'others'] },
] as const;

export const genericGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'ts-generic-functions-run',
    difficulty: 4,
    language: 'typescript',
    hints: ['`T` is inferred as `string`; the key function decides each group.'],
    count: 7,
    exclude: ['a,b 2', '{"a":10,"b":20}'],
    params: (r) => {
      const words = r.sample(GROUP_WORDS, r.int(3, 5));
      const key = r.pick(GROUP_KEYS);
      const groups = [...new Set(words.map(key.fn))];
      if (groups.length < 2 || groups.length === words.length) return undefined;
      return { words, key, asked: r.chance(0.8) ? r.pick(groups) : r.pick(['z', 'q', '9']) };
    },
    render: ({ words, key, asked }) => {
      const g: Record<string, string[]> = {};
      for (const w of words) (g[key.fn(w)] ??= []).push(w);
      const keys = Object.keys(g);
      const numericReorder =
        key.what === 'length' && keys.join() !== [...new Set(words.map(key.fn))].join();
      const count = g[asked]?.length;
      return {
        code: `function groupBy<T>(items: T[], key: (item: T) => string): Record<string, T[]> {
  const out: Record<string, T[]> = {};
  for (const item of items) (out[key(item)] ??= []).push(item);
  return out;
}
const g = groupBy([${words.map(quote).join(', ')}], ${key.code});
console.log(Object.keys(g).join(','), g['${asked}']?.length);`,
        output: `${keys.join(',')} ${count}`,
        why: `Grouping by ${key.what}: ${keys.map((k) => `'${k}' gets ${g[k]!.join(', ')}`).join('; ')}.${
          numericReorder
            ? ' The keys are integer-like strings, so `Object.keys` lists them in ascending numeric order, not in the order they were added.'
            : ''
        } ${
          count === undefined
            ? `There is no group '${asked}', so \`g['${asked}']\` is \`undefined\` and \`?.length\` gives \`undefined\` instead of throwing.`
            : `Group '${asked}' has ${count} item${count === 1 ? '' : 's'}.`
        }`,
      };
    },
  }),
  ...tagged('m')(
    generatedOutputs({
      family: 'ts-generic-functions-run',
      difficulty: 4,
      language: 'typescript',
      hints: ['`U` is inferred from what the callback returns.'],
      count: 7,
      exclude: ['a,b 2', '{"a":10,"b":20}'],
      params: (r) => {
        const keys = r.sample(['a', 'b', 'c', 'x', 'y'], r.int(2, 3));
        return {
          keys,
          values: r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], keys.length),
          mapper: r.pick(MAPPERS),
          k: r.int(2, 6),
        };
      },
      render: ({ keys, values, mapper, k }) => {
        const input = Object.fromEntries(keys.map((key, i) => [key, values[i]!]));
        const out = Object.fromEntries(keys.map((key, i) => [key, mapper.fn(values[i]!, k)]));
        const sample = out[keys[0]!];
        const type = typeof sample;
        return {
          code: `function mapValues<T, U>(obj: Record<string, T>, fn: (v: T) => U): Record<string, U> {
  const out: Record<string, U> = {};
  for (const [k, v] of Object.entries(obj)) out[k] = fn(v);
  return out;
}
console.log(JSON.stringify(mapValues({ ${keys.map((key, i) => `${key}: ${values[i]}`).join(', ')} }, ${mapper.code(k)})));`,
          output: json(out),
          why: `Each value goes through \`${mapper.code(k)}\`: ${keys.map((key) => `${input[key]} → ${json(out[key])}`).join(', ')}. The keys stay the same, and \`U\` is inferred as \`${type}\`${type === 'number' ? '' : type === 'string' ? ', so `JSON.stringify` quotes the values' : ', so the values print as `true`/`false` without quotes'}.`,
        };
      },
    }),
  ),
  ...tagged('c')(
    generatedOutputs({
      family: 'ts-generic-functions-run',
      difficulty: 4,
      language: 'typescript',
      hints: ['`slice` stops at the end of the array, so the last chunk can be shorter.'],
      count: 7,
      exclude: ['a,b 2', '{"a":10,"b":20}'],
      params: (r) => {
        const length = r.int(4, 8);
        const size = r.int(2, 4);
        const letters = r.chance(0.5);
        const items = letters
          ? 'abcdefgh'.slice(0, length).split('')
          : r.sample(
              Array.from({ length: 20 }, (_, i) => i + 1),
              length,
            );
        if (length <= size) return undefined;
        return { items, size };
      },
      render: ({ items, size }) => {
        const chunks: unknown[][] = [];
        for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
        const last = chunks[chunks.length - 1]!;
        return {
          interesting: last.length !== size,
          code: `function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
console.log(JSON.stringify(chunk([${items.map((x) => (typeof x === 'string' ? quote(x) : String(x))).join(', ')}], ${size})));`,
          output: json(chunks),
          why: `\`i\` steps by ${size} through ${items.length} items, giving ${chunks.length} chunks. The last \`slice\` starts at ${(chunks.length - 1) * size} and stops at the end, so it holds only ${last.length} item${last.length === 1 ? '' : 's'}.`,
        };
      },
    }),
  ),
  ...tagged('p')(
    generatedOutputs({
      family: 'ts-generic-functions-run',
      difficulty: 4,
      language: 'typescript',
      hints: ['The tuple return type `[T[], T[]]` lets the caller destructure both arrays.'],
      count: 7,
      exclude: ['a,b 2', '{"a":10,"b":20}'],
      params: (r) => {
        const items = Array.from({ length: r.int(4, 6) }, () => r.int(1, 12));
        const p = r.pick(PREDICATES);
        if (items.every(p.test) || !items.some(p.test)) return undefined;
        return { items, p };
      },
      render: ({ items, p }) => {
        const yes = items.filter(p.test);
        const no = items.filter((n) => !p.test(n));
        const [a, b] = p.names;
        return {
          code: `function partition<T>(items: T[], keep: (item: T) => boolean): [T[], T[]] {
  const yes: T[] = [];
  const no: T[] = [];
  for (const item of items) (keep(item) ? yes : no).push(item);
  return [yes, no];
}
const [${a}, ${b}] = partition([${items.join(', ')}], ${p.code});
console.log(${a}.join(','), '|', ${b}.join(','));`,
          output: `${yes.join(',')} | ${no.join(',')}`,
          why: `Each item goes to the first array when \`${p.code}\` returns \`true\`, otherwise to the second, keeping the original order: [${yes.join(', ')}] and [${no.join(', ')}].`,
        };
      },
    }),
  ),
];
