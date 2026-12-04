import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs } from '../generated';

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
