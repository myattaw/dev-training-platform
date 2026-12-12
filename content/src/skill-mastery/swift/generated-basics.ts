import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs, type Rng } from '../generated';
import { controlFlowFamilies } from './flow-functions';
import { basicsFamilies, stringsFamilies } from './fundamentals';
import {
  dbl,
  idiv,
  ints,
  irem,
  list,
  strLiteral,
  strs,
  sw,
  tagged,
  written,
} from './generated-helpers';
import { collectionsFamilies, optionalsFamilies } from './optionals-collections';

/**
 * Generated versions of the Swift fundamentals, strings, optionals and
 * collections output questions (see ../generated.ts). Each `render` computes
 * the output with Swift's rules (integer division truncates toward zero, `%`
 * keeps the dividend's sign, `&+` wraps around, `Int("…")` parsing); the
 * build runs every program on the real Swift toolchain and fails on any
 * difference.
 */

// ---------------------------------------------------------------- integer division

const DIVISION_NAMES = [
  ['delta', 'step'],
  ['offset', 'size'],
  ['balance', 'parts'],
  ['change', 'days'],
] as const;

const AVERAGE_NAMES = [
  ['total', 'count'],
  ['distance', 'laps'],
  ['points', 'games'],
  ['minutes', 'tasks'],
] as const;

// ---------------------------------------------------------------- overflow

interface FixedInt {
  readonly name: string;
  readonly bits: number;
  readonly signed: boolean;
}

const FIXED: readonly FixedInt[] = [
  { name: 'UInt8', bits: 8, signed: false },
  { name: 'Int8', bits: 8, signed: true },
  { name: 'UInt16', bits: 16, signed: false },
];

const range = (t: FixedInt): [number, number] =>
  t.signed ? [-(2 ** (t.bits - 1)), 2 ** (t.bits - 1) - 1] : [0, 2 ** t.bits - 1];

const wrap = (n: number, t: FixedInt): number => {
  const m = 2 ** t.bits;
  const x = ((n % m) + m) % m;
  return t.signed && x >= m / 2 ? x - m : x;
};

type WrapOp = '&+' | '&-' | '&*';

const apply = (a: number, op: WrapOp, k: number): number =>
  op === '&+' ? a + k : op === '&-' ? a - k : a * k;

// ---------------------------------------------------------------- strings

const ITEMS = ['apple', 'ticket', 'book', 'cookie', 'lemon', 'stamp'] as const;
const GREETINGS = ['Hello', 'Hi', 'Hey', 'Welcome', 'Good morning'] as const;
const AUDIENCES = ['Swift', 'world', 'team', 'Ana', 'iOS', 'everyone'] as const;
const DRAFTS = ['draft', 'note', 'plan', 'memo', 'todo', 'idea'] as const;
const WORDS = ['level', 'swift', 'noon', 'radar', 'code', 'stats', 'array', 'refer'] as const;

type StringOp = 'suffix' | 'upper' | 'bang' | 'dropLast' | 'double';

const STRING_OPS: Record<
  StringOp,
  { code: (v: string) => string; run: (s: string) => string; says: string }
> = {
  suffix: { code: (v) => `${v} += " v2"`, run: (s) => `${s} v2`, says: 'gets " v2" appended' },
  upper: {
    code: (v) => `${v} = ${v}.uppercased()`,
    run: (s) => s.toUpperCase(),
    says: 'is uppercased',
  },
  bang: { code: (v) => `${v}.append("!")`, run: (s) => `${s}!`, says: 'gets "!" appended' },
  dropLast: {
    code: (v) => `${v}.removeLast()`,
    run: (s) => s.slice(0, -1),
    says: 'loses its last character',
  },
  double: {
    code: (v) => `${v} = ${v} + ${v}`,
    run: (s) => s + s,
    says: 'is doubled',
  },
};

// ---------------------------------------------------------------- optionals

interface ParseInput {
  readonly text: string;
  readonly value: number | undefined;
  readonly note: string;
  /** A case that surprises: a string that looks numeric but fails, or an unusual one that parses. */
  readonly trap: boolean;
}

const PARSE_INPUTS: readonly ParseInput[] = [
  { text: '12', value: 12, note: '"12" parses', trap: false },
  { text: '-5', value: -5, note: '"-5" parses (a leading sign is allowed)', trap: false },
  { text: '40', value: 40, note: '"40" parses', trap: false },
  { text: '007', value: 7, note: '"007" parses as 7 (leading zeros are fine)', trap: true },
  { text: '+4', value: 4, note: '"+4" parses as 4 (a leading `+` is allowed)', trap: true },
  { text: 'abc', value: undefined, note: '"abc" has no digits, so it is `nil`', trap: false },
  {
    text: '3.5',
    value: undefined,
    note: '"3.5" is `nil` because `Int(_:)` does not accept a decimal point',
    trap: true,
  },
  {
    text: ' 7',
    value: undefined,
    note: '" 7" is `nil` because `Int(_:)` does not trim spaces',
    trap: true,
  },
  {
    text: '1_000',
    value: undefined,
    note: '"1_000" is `nil`: underscores work in number literals in code, not in strings',
    trap: true,
  },
  { text: '', value: undefined, note: 'the empty string is `nil`', trap: false },
  {
    text: '0x1F',
    value: undefined,
    note: '"0x1F" is `nil` because `Int(_:)` reads decimal digits only',
    trap: true,
  },
];

const PEOPLE = ['Ana', 'Bo', 'Cy', 'Dee', 'Eli', 'Fay'] as const;
const CITIES = ['Oslo', 'Rome', 'Lima', 'Kyoto', 'Paris', 'Cairo', 'Quito'] as const;
const TAGS = ['swift', 'ios', 'ui', 'async', 'macos', 'tests'] as const;

/** An optional Int argument: a value or `nil`. */
type MaybeInt = number | null;
const showMaybe = (v: MaybeInt): string => (v === null ? 'nil' : String(v));

// ---------------------------------------------------------------- collections

const LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const LANGUAGES = ['swift', 'go', 'java', 'kotlin', 'rust', 'python', 'ruby', 'dart'] as const;

type SetOp = 'union' | 'intersection' | 'subtracting' | 'symmetricDifference';
const SET_OPS: readonly SetOp[] = ['union', 'intersection', 'subtracting', 'symmetricDifference'];

const setOp = (op: SetOp, a: readonly string[], b: readonly string[]): string[] => {
  const inB = (x: string) => b.includes(x);
  const inA = (x: string) => a.includes(x);
  const out =
    op === 'union'
      ? [...a, ...b.filter((x) => !inA(x))]
      : op === 'intersection'
        ? a.filter(inB)
        : op === 'subtracting'
          ? a.filter((x) => !inB(x))
          : [...a.filter((x) => !inB(x)), ...b.filter((x) => !inA(x))];
  return out.sort();
};

const SET_MEANING: Record<SetOp, string> = {
  union: 'every element of either set',
  intersection: 'only the elements in both sets',
  subtracting: 'the elements of the first set that are not in the second',
  symmetricDifference: 'the elements in exactly one of the two sets',
};

// ---------------------------------------------------------------- control flow

const gradeOf = (score: number, a: number, b: number): string =>
  score >= a && score <= 100
    ? 'A'
    : score >= b && score < a
      ? 'B'
      : score >= 0 && score < b
        ? 'C'
        : 'invalid';

const strideValues = (from: number, to: number, by: number, through: boolean): number[] => {
  const out: number[] = [];
  for (let i = from; by > 0 ? (through ? i <= to : i < to) : through ? i >= to : i > to; i += by)
    out.push(i);
  return out;
};

const randomGrid = (r: Rng): number[][] => {
  const grid = [0, 1, 2].map(() => [0, 1, 2].map(() => r.int(1, 9)));
  const row = r.int(0, 2);
  const col = r.int(0, 2);
  grid[row]![col] = -r.int(1, 5);
  return grid;
};

export const basicsGenerated: readonly QuestionSource[] = [
  // Integer division and remainder with negative operands.
  ...generatedOutputs({
    family: 'swift-integer-division',
    difficulty: 2,
    language: 'swift',
    hints: ['Integer `/` truncates toward zero; `%` keeps the sign of the left operand.'],
    count: 8,
    exclude: written(basicsFamilies, 'swift-integer-division'),
    params: (r) => {
      const b = r.int(2, 9) * (r.chance(0.25) ? -1 : 1);
      const a = r.int(7, 60) * (r.chance(0.7) ? -1 : 1);
      if (a % b === 0 || (a > 0 && b > 0)) return undefined;
      return { a, b, names: r.pick(DIVISION_NAMES) };
    },
    render: ({ a, b, names: [x, y] }) => {
      const q = idiv(a, b);
      const rem = irem(a, b);
      const floor = Math.floor(a / b);
      const bb = b < 0 ? `(${b})` : String(b);
      return {
        code: sw`let ${x} = ${a}
let ${y} = ${b}
print(${x} / ${y})
print(${x} % ${y})`,
        output: `${q}\n${rem}`,
        why: `Both values are \`Int\`, so \`/\` is integer division: ${a} / ${bb} is ${Number.isInteger((a / b) * 100) ? '' : 'about '}${(a / b).toFixed(2)}, truncated toward zero to ${q}${floor !== q ? ` (not rounded down to ${floor})` : ''}. The remainder has the sign of the left operand: ${a} - (${q} × ${bb}) = ${rem}.`,
      };
    },
  }),
  // Int division next to Double division.
  ...tagged(
    'd',
    generatedOutputs({
      family: 'swift-integer-division',
      difficulty: 2,
      language: 'swift',
      hints: [
        'Dividing two `Int` values drops the fraction; convert to `Double` first to keep it.',
      ],
      count: 7,
      exclude: written(basicsFamilies, 'swift-integer-division'),
      params: (r) => {
        const b = r.pick([2, 4, 5, 8, 10]);
        const a = r.int(3, 99);
        if (a % b === 0) return undefined;
        return { a, b, names: r.pick(AVERAGE_NAMES), late: r.chance(0.5) };
      },
      render: ({ a, b, names: [x, y], late }) => {
        const q = idiv(a, b);
        const exact = a / b;
        const lateValue = dbl(q);
        return {
          code: late
            ? sw`let ${x} = ${a}
let ${y} = ${b}
print(${x} / ${y})
print(Double(${x} / ${y}))`
            : sw`let ${x} = ${a}
let ${y} = ${b}
print(${x} / ${y})
print(Double(${x}) / Double(${y}))`,
          output: late ? `${q}\n${lateValue}` : `${q}\n${dbl(exact)}`,
          why: late
            ? `\`${x} / ${y}\` divides two \`Int\` values, so it is ${q}: the fraction is already gone. \`Double(${x} / ${y})\` converts that ${q} afterwards and prints ${lateValue}. Convert each operand before dividing to get ${dbl(exact)}.`
            : `\`${x} / ${y}\` divides two \`Int\` values and drops the fraction: ${q}. Converting both operands to \`Double\` first keeps it: ${dbl(exact)}.`,
        };
      },
    }),
  ),
  // Taking a number apart with % and /=.
  ...tagged(
    'g',
    generatedOutputs({
      family: 'swift-integer-division',
      difficulty: 2,
      language: 'swift',
      hints: ['`n % base` is the last digit, and `n /= base` drops it.'],
      count: 7,
      exclude: written(basicsFamilies, 'swift-integer-division'),
      params: (r) => {
        const base = r.pick([10, 10, 2, 8]);
        const n = base === 10 ? r.int(100, 99999) : r.int(5, 120);
        return { base, n };
      },
      render: ({ base, n }) => {
        const digits: number[] = [];
        for (let m = n; m > 0; m = Math.trunc(m / base)) digits.push(m % base);
        const sum = digits.reduce((s, d) => s + d, 0);
        return {
          code: sw`var n = ${n}
var digits: [Int] = []
while n > 0 {
    digits.append(n % ${base})
    n /= ${base}
}
print(digits, digits.reduce(0, +))`,
          output: `${ints(digits)} ${sum}`,
          why: `Each pass appends \`n % ${base}\`, the lowest ${base === 10 ? 'decimal digit' : `base-${base} digit`}, then integer division \`n /= ${base}\` drops it, so the digits of ${n}${base === 10 ? '' : ` in base ${base}`} come out lowest first: ${ints(digits)}. Their sum is ${sum}.`,
        };
      },
    }),
  ),
  // Wrapping arithmetic with &+, &- and &*.
  ...generatedOutputs({
    family: 'swift-overflow-operators',
    difficulty: 3,
    language: 'swift',
    hints: ['The operators with a leading `&` wrap around instead of trapping.'],
    count: 8,
    exclude: written(basicsFamilies, 'swift-overflow-operators'),
    params: (r) => {
      const type = r.pick(FIXED);
      const [min, max] = range(type);
      const nearTop = r.chance(0.5);
      const start = nearTop ? max - r.int(0, 12) : min + r.int(0, 12);
      const ops = r.sample(['&+', '&-', '&*'] as const, 2);
      const ks = ops.map((op) => (op === '&*' ? r.int(2, 4) : r.int(1, 20)));
      const results = ops.map((op, i) => apply(start, op, ks[i]!));
      if (!results.some((v) => v < min || v > max)) return undefined;
      return { type, start, ops, ks, name: r.pick(['level', 'volume', 'tick', 'counter', 'byte']) };
    },
    render: ({ type, start, ops, ks, name }) => {
      const [min, max] = range(type);
      const lines = ops.map((op, i) => {
        const raw = apply(start, op, ks[i]!);
        const wrapped = wrap(raw, type);
        return { op, k: ks[i]!, raw, wrapped, overflows: raw < min || raw > max };
      });
      const m = 2 ** type.bits;
      return {
        code: sw`let ${name}: ${type.name} = ${start}
${lines.map((l) => `print(${name} ${l.op} ${l.k})`).join('\n')}`,
        output: lines.map((l) => l.wrapped).join('\n'),
        why: `\`${type.name}\` holds ${min}...${max}. ${lines
          .map((l) =>
            l.overflows
              ? `\`${name} ${l.op} ${l.k}\` would be ${l.raw}, outside that range, so it wraps around (modulo ${m}) to ${l.wrapped}`
              : `\`${name} ${l.op} ${l.k}\` is ${l.raw}, which fits, so nothing wraps`,
          )
          .join('. ')}. Without the \`&\` the overflowing operation would crash the program.`,
      };
    },
  }),
];

export const stringsGenerated: readonly QuestionSource[] = [
  // Interpolating expressions, with an integer division inside.
  ...generatedOutputs({
    family: 'swift-string-interpolation',
    difficulty: 1,
    language: 'swift',
    hints: ['Anything inside `\\(...)` in a string literal is evaluated and inserted.'],
    count: 7,
    exclude: written(stringsFamilies, 'swift-string-interpolation'),
    params: (r) => ({ item: r.pick(ITEMS), count: r.int(1, 5), price: r.int(2, 9) }),
    render: ({ item, count, price }) => {
      const total = count * price;
      const half = Math.trunc(total / 2);
      return {
        code: sw`let item = "${item}"
let count = ${count}
let price = ${price}
print("\(count) \(item)\(count == 1 ? "" : "s") for \(count * price) dollars")
print("half price: \(count * price / 2)")`,
        output: `${count} ${item}${count === 1 ? '' : 's'} for ${total} dollars\nhalf price: ${half}`,
        why: `Each \`\\(...)\` is evaluated and inserted: the count ${count}, the item with ${count === 1 ? 'no "s" because the count is 1' : 'an "s" because the count is not 1'}, and ${count} × ${price} = ${total}. The second line divides two \`Int\` values, so ${total} / 2 is ${half}${total % 2 ? ', with the fraction dropped' : ''}.`,
      };
    },
  }),
  // Concatenation and Character count.
  ...tagged(
    'c',
    generatedOutputs({
      family: 'swift-string-interpolation',
      difficulty: 1,
      language: 'swift',
      hints: ['`+` and `+=` join strings; `count` counts every character, spaces included.'],
      count: 7,
      exclude: written(stringsFamilies, 'swift-string-interpolation'),
      params: (r) => ({
        greeting: r.pick(GREETINGS),
        audience: r.pick(AUDIENCES),
        mark: r.pick(['!', '?', '.']),
      }),
      render: ({ greeting, audience, mark }) => {
        const joined = `${greeting}, ${audience}`;
        return {
          code: sw`var greeting = "${greeting}"
greeting += ", " + "${audience}"
let line = greeting + "${mark}"
print(line, greeting.count)`,
          output: `${joined}${mark} ${joined.length}`,
          why: `\`+=\` changes \`greeting\` to "${joined}". \`line\` adds "${mark}" to a copy, so \`greeting\` itself stays "${joined}": ${joined.length} characters, counting the comma and the space${greeting.includes(' ') ? 's' : ''}.`,
        };
      },
    }),
  ),
  // String(repeating:count:) and reversed().
  ...tagged(
    'r',
    generatedOutputs({
      family: 'swift-string-interpolation',
      difficulty: 1,
      language: 'swift',
      hints: [
        '`reversed()` returns a sequence of characters; `String(...)` turns it back into a string.',
      ],
      count: 7,
      exclude: written(stringsFamilies, 'swift-string-interpolation'),
      params: (r) => ({ word: r.pick(WORDS), n: r.int(1, 4), mark: r.pick(['=', '-', '*']) }),
      render: ({ word, n, mark }) => {
        const line = mark.repeat(n);
        const reversed = [...word].reverse().join('');
        const same = reversed === word;
        return {
          code: sw`let word = "${word}"
let line = String(repeating: "${mark}", count: ${n})
print("\(line) \(word.count) \(line)")
let back = String(word.reversed())
print(back == word ? "palindrome" : back)`,
          output: `${line} ${word.length} ${line}\n${same ? 'palindrome' : reversed}`,
          why: `\`String(repeating:count:)\` builds \`${line}\`, and "${word}" has ${word.length} characters. Reversed it reads "${reversed}", which ${same ? 'equals the original, so it prints "palindrome"' : 'differs from the original, so the reversed text is printed'}.`,
        };
      },
    }),
  ),
  // Copies of a String change independently.
  ...generatedOutputs({
    family: 'swift-string-value-semantics',
    difficulty: 2,
    language: 'swift',
    hints: ['`String` is a value type: assigning it copies the value.'],
    count: 8,
    exclude: written(stringsFamilies, 'swift-string-value-semantics'),
    params: (r) => ({
      start: r.pick(DRAFTS),
      copyOps: r.sample(['suffix', 'upper', 'bang', 'dropLast'] as const, r.int(1, 2)),
      originalOp: r.chance(0.4) ? r.pick(['bang', 'double', 'dropLast'] as const) : undefined,
    }),
    render: ({ start, copyOps, originalOp }) => {
      const copy = copyOps.reduce<string>((s, op) => STRING_OPS[op].run(s), start);
      const original = originalOp ? STRING_OPS[originalOp].run(start) : start;
      const steps = copyOps.map((op) => STRING_OPS[op].says);
      return {
        code: sw`var original = "${start}"
var copy = original
${copyOps.map((op) => STRING_OPS[op].code('copy')).join('\n')}${originalOp ? `\n${STRING_OPS[originalOp].code('original')}` : ''}
print(original)
print(copy)`,
        output: `${original}\n${copy}`,
        why: `\`var copy = original\` copies the string value, so the two change independently: \`copy\` ${list(steps)}, giving "${copy}"${originalOp ? `, and separately \`original\` ${STRING_OPS[originalOp].says}, giving "${original}"` : `, while \`original\` stays "${original}"`}.`,
      };
    },
  }),
  // A String parameter is a copy.
  ...tagged(
    'f',
    generatedOutputs({
      family: 'swift-string-value-semantics',
      difficulty: 2,
      language: 'swift',
      hints: ['A function receives its own copy of a `String` argument.'],
      count: 7,
      exclude: written(stringsFamilies, 'swift-string-value-semantics'),
      params: (r) => ({
        start: r.pick(DRAFTS),
        ops: r.sample(['upper', 'bang', 'dropLast', 'double'] as const, 2),
      }),
      render: ({ start, ops }) => {
        const result = ops.reduce<string>((s, op) => STRING_OPS[op].run(s), start);
        return {
          code: sw`func edit(_ text: String) -> String {
    var t = text
${ops.map((op) => `    ${STRING_OPS[op].code('t')}`).join('\n')}
    return t
}
let input = "${start}"
let output = edit(input)
print(input, output, output.count)`,
          output: `${start} ${result} ${result.length}`,
          why: `Inside \`edit\`, \`var t = text\` makes a copy, which ${list(ops.map((op) => STRING_OPS[op].says))}, giving "${result}" (${result.length} characters). \`input\` is a separate value and is still "${start}".`,
        };
      },
    }),
  ),
];

export const optionalsGenerated: readonly QuestionSource[] = [
  // if let with Int(...) parsing.
  ...generatedOutputs({
    family: 'swift-optional-binding',
    difficulty: 1,
    language: 'swift',
    hints: ['`Int(_:)` returns `nil` unless the whole string is a valid integer.'],
    count: 8,
    exclude: written(optionalsFamilies, 'swift-optional-binding'),
    params: (r) => {
      const inputs = r.sample(PARSE_INPUTS, r.int(3, 4));
      if (!inputs.some((i) => i.trap)) return undefined;
      return { inputs, k: r.int(2, 5) };
    },
    render: ({ inputs, k }) => ({
      code: sw`let inputs = ${strLiteral(inputs.map((i) => i.text))}
for input in inputs {
    if let number = Int(input) {
        print("number \(number * ${k})")
    } else {
        print("not a number")
    }
}`,
      output: inputs
        .map((i) => (i.value === undefined ? 'not a number' : `number ${i.value * k}`))
        .join('\n'),
      why: `\`if let\` runs its body only when \`Int(input)\` is not \`nil\`: ${list(inputs.map((i) => i.note))}.`,
    }),
  }),
  // if let with several conditions, then else if.
  ...tagged(
    'm',
    generatedOutputs({
      family: 'swift-optional-binding',
      difficulty: 1,
      language: 'swift',
      hints: ['Every condition in an `if` list must hold; otherwise the next branch is tried.'],
      count: 8,
      exclude: written(optionalsFamilies, 'swift-optional-binding'),
      params: (r) => {
        const limit = r.int(10, 30);
        const arg = (): MaybeInt => (r.chance(0.25) ? null : r.int(2, 8));
        const calls = [0, 1, 2].map(() => [arg(), arg()] as const);
        // At least one call with both values but a small area: the trap.
        const trap = calls.some(([w, h]) => w !== null && h !== null && w * h <= limit);
        const kinds = calls.map(([w, h]) =>
          w !== null && h !== null && w * h > limit ? `L${w * h}` : w !== null ? `W${w}` : 'U',
        );
        if (!trap || new Set(kinds).size < 2) return undefined;
        return { limit, calls };
      },
      render: ({ limit, calls }) => {
        const describe = (w: MaybeInt, h: MaybeInt): [string, string] => {
          if (w !== null && h !== null && w * h > limit)
            return [`large ${w * h}`, `both are set and ${w} × ${h} = ${w * h} > ${limit}`];
          if (w !== null)
            return [
              `width ${w}`,
              h === null
                ? 'the height is `nil`, so the `else if` binds the width'
                : `${w} × ${h} = ${w * h} is not over ${limit}, so the first condition list fails and the \`else if\` runs`,
            ];
          return ['unknown', 'the width is `nil`, so neither branch runs'];
        };
        const results = calls.map(([w, h]) => describe(w, h));
        return {
          code: sw`func describe(_ width: Int?, _ height: Int?) -> String {
    if let width, let height, width * height > ${limit} {
        return "large \(width * height)"
    } else if let width {
        return "width \(width)"
    }
    return "unknown"
}
${calls.map(([w, h]) => `print(describe(${showMaybe(w)}, ${showMaybe(h)}))`).join('\n')}`,
          output: results.map(([o]) => o).join('\n'),
          why: `${results
            .map(([o, reason], i) => `Call ${i + 1}: ${reason}, giving "${o}"`)
            .join('. ')}.`,
        };
      },
    }),
  ),
  // Optional chaining through an optional property, with ??.
  ...generatedOutputs({
    family: 'swift-optional-chaining',
    difficulty: 3,
    language: 'swift',
    hints: ['Optional chaining stops at the first `nil` and the whole expression becomes `nil`.'],
    count: 7,
    exclude: written(optionalsFamilies, 'swift-optional-chaining'),
    params: (r) => {
      const names = r.sample(PEOPLE, 3);
      const cities = r.sample(CITIES, 3).map((c): string | null => (r.chance(0.4) ? null : c));
      if (!cities.some((c) => c === null) || cities.every((c) => c === null)) return undefined;
      return { names, cities, fallback: r.pick([0, -1]) };
    },
    render: ({ names, cities, fallback }) => {
      const present = cities.filter((c): c is string => c !== null);
      return {
        code: sw`struct Address { var city: String }
struct User { var name: String; var address: Address? }
let users = [
${names
  .map(
    (n, i) =>
      `    User(name: "${n}", address: ${cities[i] === null ? 'nil' : `Address(city: "${cities[i]}")`}),`,
  )
  .join('\n')}
]
for user in users {
    print(user.name, user.address?.city.count ?? ${fallback})
}
print(users.compactMap { $0.address?.city }.joined(separator: "+"))`,
        output: [
          ...names.map((n, i) => `${n} ${cities[i] === null ? fallback : cities[i]!.length}`),
          present.join('+'),
        ].join('\n'),
        why: `\`user.address?.city.count\` is the city's letter count when there is an address, and \`nil\` when there is none, so \`??\` substitutes ${fallback} for ${list(names.filter((_, i) => cities[i] === null))}. \`compactMap\` drops the \`nil\` results and keeps ${list(present)}.`,
      };
    },
  }),
  // Chaining on an optional array; printing an Optional.
  ...tagged(
    'c',
    generatedOutputs({
      family: 'swift-optional-chaining',
      difficulty: 3,
      language: 'swift',
      hints: ['Printing an Optional without unwrapping it shows `Optional(...)` or `nil`.'],
      count: 7,
      exclude: written(optionalsFamilies, 'swift-optional-chaining'),
      params: (r) => {
        const kind = r.pick(['values', 'values', 'values', 'empty', 'nil'] as const);
        return {
          kind,
          tags: kind === 'values' ? r.sample(TAGS, r.int(1, 3)) : [],
          fallback: r.pick(['none', '-', 'n/a']),
        };
      },
      render: ({ kind, tags, fallback }) => {
        const value = kind === 'nil' ? 'nil' : strLiteral(tags);
        const first = tags[0]?.length ?? 0;
        const count = kind === 'nil' ? 'nil' : `Optional(${tags.length})`;
        const last = tags[tags.length - 1]?.toUpperCase() ?? fallback;
        return {
          code: sw`let tags: [String]? = ${value}
print(tags?.first?.count ?? 0)
print(tags?.count as Any)
print(tags?.last?.uppercased() ?? "${fallback}")`,
          output: `${first}\n${count}\n${last}`,
          why:
            kind === 'nil'
              ? `\`tags\` is \`nil\`, so every chain stops at once: \`?? 0\` gives 0, \`tags?.count\` is \`nil\` and prints as \`nil\`, and the last line falls back to "${fallback}".`
              : kind === 'empty'
                ? `\`tags\` holds an empty array: \`first\` and \`last\` are \`nil\`, so the defaults 0 and "${fallback}" are used, while \`tags?.count\` is the Optional \`Optional(0)\`, printed as such because it is not unwrapped.`
                : `\`tags\` holds ${tags.length} element${tags.length === 1 ? '' : 's'}: the first, "${tags[0]}", has ${first} characters; \`tags?.count\` is still an Optional, so it prints \`${count}\`; the last element uppercased is "${last}".`,
        };
      },
    }),
  ),
  // map versus flatMap on an Optional.
  ...generatedOutputs({
    family: 'swift-optional-map',
    difficulty: 4,
    language: 'swift',
    hints: [
      '`map` wraps the closure’s result in an Optional; `flatMap` does not add another level.',
    ],
    count: 7,
    exclude: written(optionalsFamilies, 'swift-optional-map'),
    params: (r) => {
      const raw = r.chance(0.6) ? String(r.int(2, 60)) : r.pick(['x', 'nil', '4.0', 'ten']);
      return { raw, k: r.int(2, 5), fallback: r.pick([-1, 0, -99]) };
    },
    render: ({ raw, k, fallback }) => {
      const isNil = raw === 'nil';
      const parsed = !isNil && /^\d+$/.test(raw) ? Number(raw) : undefined;
      const result = parsed === undefined ? fallback : parsed * k;
      const nested = isNil
        ? 'nil'
        : parsed === undefined
          ? 'Optional(nil)'
          : `Optional(Optional(${parsed}))`;
      return {
        code: sw`let raw: String? = ${isNil ? 'nil' : `"${raw}"`}
let scaled = raw.flatMap { Int($0) }.map { $0 * ${k} }
let nested = raw.map { Int($0) }
print(scaled ?? ${fallback})
print(nested as Any)`,
        output: `${result}\n${nested}`,
        why: isNil
          ? `\`raw\` is \`nil\`, so neither closure runs: \`scaled\` falls back to ${fallback}, and \`nested\` is a plain \`nil\`.`
          : parsed === undefined
            ? `\`Int("${raw}")\` is \`nil\`. \`flatMap\` passes that \`nil\` through, so \`scaled\` falls back to ${fallback}. \`map\` wraps the closure's \`nil\` result in another Optional: \`nested\` is an \`Int??\` holding \`nil\`, printed as \`Optional(nil)\`, not \`nil\`.`
            : `\`flatMap\` unwraps \`Int("${raw}")\`, and \`map\` multiplies: ${parsed} × ${k} = ${result}. \`raw.map { Int($0) }\` wraps the \`Int?\` result in another Optional, so \`nested\` is an \`Int??\` printed as \`${nested}\`.`,
      };
    },
  }),
];

type ArrayOp = 'append' | 'insert' | 'remove';

export const collectionsGenerated: readonly QuestionSource[] = [
  // append / insert / remove(at:).
  ...generatedOutputs({
    family: 'swift-array-basics',
    difficulty: 1,
    language: 'swift',
    hints: [
      '`append` adds at the end, `insert(_:at:)` shifts later elements, `remove(at:)` returns the removed element.',
    ],
    count: 8,
    exclude: written(collectionsFamilies, 'swift-array-basics'),
    params: (r) => {
      const pool = r.sample(LETTERS, 5);
      const start = pool.slice(0, r.int(2, 3));
      const extra = pool.slice(start.length);
      const order = r.sample(['append', 'insert', 'remove'] as const, 3);
      const steps: { op: ArrayOp; value?: string; index?: number }[] = [];
      let size = start.length;
      for (const op of order) {
        if (op === 'append') {
          steps.push({ op, value: extra.pop()! });
          size++;
        } else if (op === 'insert') {
          steps.push({ op, value: extra.pop()!, index: r.int(0, size) });
          size++;
        } else {
          steps.push({ op, index: r.int(0, size - 1) });
          size--;
        }
      }
      return { start, steps };
    },
    render: ({ start, steps }) => {
      const queue: string[] = [...start];
      let removed = '';
      const says: string[] = [];
      const lines = steps.map((s) => {
        if (s.op === 'append') {
          queue.push(s.value!);
          says.push(`\`append\` adds "${s.value}" at the end: ${strs(queue)}`);
          return `queue.append("${s.value}")`;
        }
        if (s.op === 'insert') {
          queue.splice(s.index!, 0, s.value!);
          says.push(`\`insert\` puts "${s.value}" at index ${s.index}: ${strs(queue)}`);
          return `queue.insert("${s.value}", at: ${s.index})`;
        }
        removed = queue.splice(s.index!, 1)[0]!;
        says.push(`\`remove(at: ${s.index})\` takes out "${removed}": ${strs(queue)}`);
        return `let removed = queue.remove(at: ${s.index})`;
      });
      return {
        code: sw`var queue = ${strLiteral(start)}
${lines.join('\n')}
print(queue, removed)`,
        output: `${strs(queue)} ${removed}`,
        why: `${says.map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('. ')}. \`print\` shows the array with quotes and the single string \`removed\` without them.`,
      };
    },
  }),
  // Ranges, prefix and dropFirst.
  ...tagged(
    's',
    generatedOutputs({
      family: 'swift-array-basics',
      difficulty: 1,
      language: 'swift',
      hints: ['`a...b` includes index `b`; `prefix(k)` takes k elements; `dropFirst(k)` skips k.'],
      count: 7,
      exclude: written(collectionsFamilies, 'swift-array-basics'),
      params: (r) => {
        const n = r.int(5, 7);
        const step = r.pick([5, 10, 3]);
        const numbers = Array.from({ length: n }, (_, i) => (i + 1) * step);
        const lo = r.int(0, n - 3);
        const hi = r.int(lo + 1, n - 1);
        return { numbers, lo, hi, closed: r.chance(0.5), k: r.int(1, 3), m: r.int(2, n - 1) };
      },
      render: ({ numbers, lo, hi, closed, k, m }) => {
        const slice = numbers.slice(lo, closed ? hi + 1 : hi);
        return {
          code: sw`let numbers = ${ints(numbers)}
let part = numbers[${lo}${closed ? '...' : '..<'}${hi}]
print(part, part.count)
print(numbers.prefix(${k}), numbers.dropFirst(${m}))`,
          output: `${ints(slice)} ${slice.length}\n${ints(numbers.slice(0, k))} ${ints(numbers.slice(m))}`,
          why: `\`${lo}${closed ? '...' : '..<'}${hi}\` ${closed ? `includes index ${hi}` : `stops before index ${hi}`}, so the slice holds indices ${lo} to ${closed ? hi : hi - 1}: ${slice.length} element${slice.length === 1 ? '' : 's'}. \`prefix(${k})\` keeps the first ${k}; \`dropFirst(${m})\` skips the first ${m} and keeps the rest.`,
        };
      },
    }),
  ),
  // Array copies are independent.
  ...generatedOutputs({
    family: 'swift-collection-value-semantics',
    difficulty: 2,
    language: 'swift',
    hints: ['Arrays are value types: assignment copies them.'],
    count: 7,
    exclude: written(collectionsFamilies, 'swift-collection-value-semantics'),
    params: (r) => ({
      values: Array.from({ length: r.int(3, 4) }, () => r.int(1, 9)),
      appended: r.int(10, 20),
      index: r.int(0, 2),
      replacement: r.int(50, 99),
      dropFirst: r.chance(0.5),
    }),
    render: ({ values, appended, index, replacement, dropFirst }) => {
      const original = [...values];
      original[index] = replacement;
      const copy = [...values, appended];
      if (dropFirst) copy.shift();
      return {
        code: sw`var original = ${ints(values)}
var copy = original
copy.append(${appended})${dropFirst ? '\ncopy.removeFirst()' : ''}
original[${index}] = ${replacement}
print(original)
print(copy)`,
        output: `${ints(original)}\n${ints(copy)}`,
        why: `\`var copy = original\` copies the array, so the two change independently: only \`original\` gets ${replacement} at index ${index}, and only \`copy\` gets ${appended} appended${dropFirst ? ' and loses its first element' : ''}.`,
      };
    },
  }),
  // An array of structs versus an array of class instances.
  ...tagged(
    'b',
    generatedOutputs({
      family: 'swift-collection-value-semantics',
      difficulty: 2,
      language: 'swift',
      hints: ['Copying an array copies its elements: values for structs, references for classes.'],
      count: 7,
      exclude: written(collectionsFamilies, 'swift-collection-value-semantics'),
      params: (r) => ({
        isClass: r.chance(0.5),
        a: r.int(1, 9),
        b: r.int(1, 9),
        index: r.int(0, 1),
        value: r.int(10, 99),
        append: r.chance(0.6),
      }),
      render: ({ isClass, a, b, index, value, append }) => {
        const first = [a, b];
        if (isClass) first[index] = value;
        const secondCount = append ? 3 : 2;
        return {
          code: sw`${isClass ? 'final class' : 'struct'} Box { var value: Int; init(_ v: Int) { value = v } }
let first = [Box(${a}), Box(${b})]
var second = first
second[${index}].value = ${value}${append ? '\nsecond.append(Box(0))' : ''}
print(first[0].value, first[1].value, first.count, second.count)`,
          output: `${first[0]} ${first[1]} 2 ${secondCount}`,
          why: isClass
            ? `\`Box\` is a class, so both arrays hold references to the same two objects: setting \`second[${index}].value\` changes the object \`first\` sees too. The arrays themselves are still separate values${append ? ', so appending to `second` leaves `first` with 2 elements' : ''}.`
            : `\`Box\` is a struct, so \`var second = first\` copies the elements too: setting \`second[${index}].value\` changes only \`second\`, and \`first\` still holds ${a} and ${b}${append ? '. Appending to `second` does not change `first.count` either' : ''}.`,
        };
      },
    }),
  ),
  // Set algebra.
  ...generatedOutputs({
    family: 'swift-set-operations',
    difficulty: 3,
    language: 'swift',
    hints: [
      'Sets keep unique elements; sort them before printing, since their order is not defined.',
    ],
    count: 8,
    exclude: written(collectionsFamilies, 'swift-set-operations'),
    params: (r) => {
      const pool = r.sample(LANGUAGES, 6);
      const shared = r.int(1, 2);
      const a = pool.slice(0, r.int(2, 4));
      const b = [...a.slice(0, shared), ...pool.slice(4, 4 + r.int(1, 2))];
      return {
        a,
        b,
        ops: r.sample(SET_OPS, 2),
        names: r.pick([
          ['backend', 'mobile'],
          ['team', 'hiring'],
          ['known', 'wanted'],
        ] as const),
      };
    },
    render: ({ a, b, ops, names: [x, y] }) => {
      const results = ops.map((op) => setOp(op, a, b));
      return {
        code: sw`let ${x}: Set = ${strLiteral(a)}
let ${y}: Set = ${strLiteral(b)}
${ops.map((op) => `print(${x}.${op}(${y}).sorted())`).join('\n')}`,
        output: results.map(strs).join('\n'),
        why: `${ops
          .map((op, i) => `\`${op}\` keeps ${SET_MEANING[op]}: ${strs(results[i]!)}`)
          .join('. ')}. \`sorted()\` turns each set into an array in alphabetical order.`,
      };
    },
  }),
  // insert(_:) reports whether the element was new.
  ...tagged(
    'd',
    generatedOutputs({
      family: 'swift-set-operations',
      difficulty: 3,
      language: 'swift',
      hints: [
        '`insert` returns a tuple whose `inserted` is `false` when the element was already there.',
      ],
      count: 7,
      exclude: written(collectionsFamilies, 'swift-set-operations'),
      params: (r) => {
        const ids = Array.from({ length: r.int(5, 7) }, () => r.int(1, 5));
        return new Set(ids).size === ids.length ? undefined : { ids };
      },
      render: ({ ids }) => {
        const seen = new Set<number>();
        const dups: number[] = [];
        for (const id of ids) {
          if (seen.has(id)) dups.push(id);
          seen.add(id);
        }
        return {
          code: sw`var seen: Set<Int> = []
let ids = ${ints(ids)}
var duplicates: [Int] = []
for id in ids {
    if !seen.insert(id).inserted {
        duplicates.append(id)
    }
}
print(seen.count, duplicates)`,
          output: `${seen.size} ${ints(dups)}`,
          why: `The set ends with ${seen.size} distinct ids. Every time an id comes back, \`insert\` reports \`inserted == false\`, so it is appended to \`duplicates\` once per repeat, in the order the repeats appear: ${ints(dups)}.`,
        };
      },
    }),
  ),
];

export const controlFlowGenerated: readonly QuestionSource[] = [
  // switch over ranges, at the boundaries.
  ...generatedOutputs({
    family: 'swift-switch-basics',
    difficulty: 1,
    language: 'swift',
    hints: [
      'A `switch` runs the first case whose pattern matches; `..<` excludes its upper bound.',
    ],
    count: 7,
    exclude: written(controlFlowFamilies, 'swift-switch-basics'),
    params: (r) => {
      const a = r.int(85, 95);
      const b = r.int(65, 80);
      const scores = r.sample([a, a - 1, b, b - 1, 100, 101, -1, r.int(b + 1, a - 2)], r.int(3, 4));
      return { a, b, scores };
    },
    render: ({ a, b, scores }) => {
      const grades = scores.map((s) => gradeOf(s, a, b));
      const reason = (s: number, g: string) =>
        g === 'A'
          ? `${s} is in ${a}...100`
          : g === 'B'
            ? `${s} is in ${b}..<${a}`
            : g === 'C'
              ? `${s} is in 0..<${b}`
              : `${s} matches no range, so \`default\` runs`;
      return {
        code: sw`func grade(_ score: Int) -> String {
    switch score {
    case ${a}...100: return "A"
    case ${b}..<${a}: return "B"
    case 0..<${b}: return "C"
    default: return "invalid"
    }
}
print(${scores.map((s) => `grade(${s})`).join(', ')})`,
        output: grades.join(' '),
        why: `${list(scores.map((s, i) => reason(s, grades[i]!)))}.`,
      };
    },
  }),
  // stride(from:to:by:) versus stride(from:through:by:).
  ...generatedOutputs({
    family: 'swift-ranges-stride',
    difficulty: 2,
    language: 'swift',
    hints: [
      '`stride(from:to:by:)` stops before the end; `stride(from:through:by:)` may include it.',
    ],
    count: 8,
    exclude: written(controlFlowFamilies, 'swift-ranges-stride'),
    params: (r) => {
      const step = r.int(2, 5);
      const upTo = r.int(8, 16);
      const down = r.int(9, 20);
      const downStep = r.int(2, 5);
      return {
        step,
        upTo,
        upThrough: r.chance(0.5),
        down,
        downStep,
        downEnd: r.int(0, 2),
        downThrough: r.chance(0.5),
      };
    },
    render: ({ step, upTo, upThrough, down, downStep, downEnd, downThrough }) => {
      const up = strideValues(0, upTo, step, upThrough);
      const dn = strideValues(down, downEnd, -downStep, downThrough);
      const hitsUp = upTo % step === 0;
      const hitsDown = (down - downEnd) % downStep === 0;
      const kw = (t: boolean) => (t ? 'through' : 'to');
      const endNote = (through: boolean, hits: boolean, end: number) =>
        hits
          ? through
            ? `lands exactly on ${end} and \`through\` includes it`
            : `would land on ${end}, but \`to\` excludes it`
          : `never lands on ${end}, so \`${kw(through)}\` makes no difference here`;
      return {
        code: sw`var up: [Int] = []
for i in stride(from: 0, ${kw(upThrough)}: ${upTo}, by: ${step}) { up.append(i) }
var down: [Int] = []
for i in stride(from: ${down}, ${kw(downThrough)}: ${downEnd}, by: -${downStep}) { down.append(i) }
print(up, down)`,
        output: `${ints(up)} ${ints(dn)}`,
        why: `Counting up by ${step} from 0 ${endNote(upThrough, hitsUp, upTo)}: ${ints(up)}. Counting down by ${downStep} from ${down} ${endNote(downThrough, hitsDown, downEnd)}: ${ints(dn)}.`,
        interesting: hitsUp || hitsDown,
      };
    },
  }),
  // Labeled continue and break.
  ...generatedOutputs({
    family: 'swift-loop-control',
    difficulty: 3,
    language: 'swift',
    hints: ['`continue rows` jumps to the next row; `break rows` leaves both loops.'],
    count: 7,
    exclude: written(controlFlowFamilies, 'swift-loop-control'),
    params: (r) => ({ grid: randomGrid(r), limit: r.int(5, 8) }),
    render: ({ grid, limit }) => {
      const visited: number[] = [];
      let skippedRow = -1;
      let stoppedAt: number | undefined;
      outer: for (const [ri, row] of grid.entries()) {
        for (const v of row) {
          if (v < 0) {
            skippedRow = ri;
            continue outer;
          }
          if (v > limit) {
            stoppedAt = v;
            break outer;
          }
          visited.push(v);
        }
      }
      const negRow = grid.findIndex((row) => row.some((v) => v < 0));
      const interesting = skippedRow >= 0 && stoppedAt !== undefined;
      return {
        interesting,
        code: sw`let grid = [${grid.map(ints).join(', ')}]
var visited: [Int] = []
rows: for row in grid {
    for value in row {
        if value < 0 { continue rows }
        if value > ${limit} { break rows }
        visited.append(value)
    }
}
print(visited)`,
        output: ints(visited),
        why: `The negative value in row ${negRow + 1} triggers \`continue rows\`, which skips the rest of that row and moves to the next one. The first value over ${limit}, ${stoppedAt}, triggers \`break rows\`, which ends both loops. Everything visited before that: ${ints(visited)}.`,
      };
    },
  }),
  // for-where, while and repeat-while.
  ...tagged(
    'w',
    generatedOutputs({
      family: 'swift-loop-control',
      difficulty: 3,
      language: 'swift',
      hints: ['`repeat`-`while` runs its body once before checking the condition.'],
      count: 7,
      exclude: written(controlFlowFamilies, 'swift-loop-control'),
      params: (r) => ({ n: r.int(8, 20), k: r.int(2, 5), start: r.int(2, 9), step: r.int(2, 3) }),
      render: ({ n, k, start, step }) => {
        const multiples = Array.from({ length: n }, (_, i) => i + 1).filter((x) => x % k === 0);
        const total = multiples.reduce((a, b) => a + b, 0);
        let c = start;
        while (c > 0) c -= step;
        const afterWhile = c;
        c -= 1;
        return {
          code: sw`var total = 0
for n in 1...${n} where n.isMultiple(of: ${k}) {
    total += n
}
var countdown = ${start}
while countdown > 0 { countdown -= ${step} }
repeat { countdown -= 1 } while countdown > 0
print(total, countdown)`,
          output: `${total} ${c}`,
          why: `The \`where\` clause keeps the multiples of ${k} up to ${n}: ${multiples.join(' + ')} = ${total}. The \`while\` loop subtracts ${step} until \`countdown\` is no longer positive: ${afterWhile}. \`repeat\` still runs its body once before checking, so it ends at ${c}.`,
        };
      },
    }),
  ),
  // for case let x? and if case with a range.
  ...generatedOutputs({
    family: 'swift-pattern-matching',
    difficulty: 4,
    language: 'swift',
    hints: ['`for case let value?` visits only the non-nil elements.'],
    count: 7,
    exclude: written(controlFlowFamilies, 'swift-pattern-matching'),
    params: (r) => {
      const answers = Array.from({ length: r.int(4, 6) }, () =>
        r.chance(0.35) ? null : r.int(1, 9),
      );
      if (!answers.includes(null) || answers.filter((a) => a !== null).length < 2) return undefined;
      const lo = r.int(1, 6);
      return { answers, lo, hi: lo + r.int(4, 10) };
    },
    render: ({ answers, lo, hi }) => {
      const values = answers.filter((a): a is number => a !== null);
      const sum = values.reduce((a, b) => a + b, 0);
      const inside = sum >= lo && sum <= hi;
      return {
        code: sw`let answers: [Int?] = [${answers.map(showMaybe).join(', ')}]
var sum = 0
for case let value? in answers {
    sum += value
}
print(sum)
if case ${lo}...${hi} = sum {
    print("in range")
} else {
    print("out of range")
}`,
        output: `${sum}\n${inside ? 'in range' : 'out of range'}`,
        why: `\`for case let value?\` skips the \`nil\` elements and unwraps the rest: ${values.join(' + ')} = ${sum}. \`if case ${lo}...${hi} = sum\` matches when the range contains ${sum}, which it ${inside ? 'does' : 'does not'}.`,
      };
    },
  }),
];
