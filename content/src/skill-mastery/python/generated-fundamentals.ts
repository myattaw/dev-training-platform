import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs } from '../generated';

/**
 * Generated versions of the Python fundamentals output questions (types and
 * operators, conditionals and truthiness, strings); see ../generated.ts.
 * Each `render` works out the answer with a faithful model of CPython's rules
 * (floor division and modulo round toward negative infinity, slice bounds are
 * clamped, `and`/`or` return an operand, ...). The build runs every program
 * with the real CPython runner and fails if it prints anything else.
 */

// ---------------------------------------------------------------- Python value formatting

/** `repr` of a Python float in a safe range (no exponent notation): `2.0`, `3.5`, `-0.25`. */
const pyFloat = (n: number): string => (Number.isInteger(n) ? n.toFixed(1) : String(n));
/** `repr` of a Python string of plain text (no quotes or backslashes inside). */
const pyStr = (s: string): string => `'${s}'`;
const pyList = (items: readonly string[]): string => `[${items.join(', ')}]`;
const pyBool = (b: boolean): string => (b ? 'True' : 'False');
/** Python's `//` on ints: rounds toward negative infinity. */
const floorDiv = (a: number, b: number): number => Math.floor(a / b);
/** Python's `%` on ints: the result has the sign of the divisor. */
const pyMod = (a: number, b: number): number => a - b * floorDiv(a, b);
const list = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** One sentence per item. */
const sentences = (items: readonly string[]): string => items.map((s) => `${cap(s)}.`).join(' ');

/** CPython's slice semantics (bounds clamped, negative indexes counted from the end). */
function sliceIndexes(n: number, start?: number, stop?: number, step = 1): number[] {
  const out: number[] = [];
  if (step > 0) {
    const lo = start === undefined ? 0 : start < 0 ? Math.max(start + n, 0) : Math.min(start, n);
    const hi = stop === undefined ? n : stop < 0 ? Math.max(stop + n, 0) : Math.min(stop, n);
    for (let i = lo; i < hi; i += step) out.push(i);
  } else {
    const lo =
      start === undefined ? n - 1 : start < 0 ? Math.max(start + n, -1) : Math.min(start, n - 1);
    const hi = stop === undefined ? -1 : stop < 0 ? Math.max(stop + n, -1) : Math.min(stop, n - 1);
    for (let i = lo; i > hi; i += step) out.push(i);
  }
  return out;
}

/** `start:stop:step` as written in Python. */
const sliceText = (start?: number, stop?: number, step?: number): string =>
  `${start ?? ''}:${stop ?? ''}${step === undefined ? '' : `:${step}`}`;

// ---------------------------------------------------------------- types and operators

const DIVISION_PAIRS = [
  [-7, 2],
  [-17, 5],
  [17, -5],
  [-23, 4],
  [23, -4],
  [-9, 4],
  [-13, 3],
  [13, -3],
  [-29, 6],
  [-10, 3],
  [-1, 5],
  [25, -7],
] as const;

const SECONDS = [3725, 7384, 4509, 9061, 3600 + 65, 5432, 10_805, 7999, 3909] as const;

const TRUE_DIVISORS = [2, 4, 5, 8] as const;

const MIXED_OPERANDS = [
  { code: 'True', value: 1, type: 'bool' },
  { code: 'False', value: 0, type: 'bool' },
  { code: '3', value: 3, type: 'int' },
  { code: '4', value: 4, type: 'int' },
  { code: '7', value: 7, type: 'int' },
  { code: '1.5', value: 1.5, type: 'float' },
  { code: '2.0', value: 2, type: 'float' },
  { code: '0.5', value: 0.5, type: 'float' },
] as const;
type Operand = (typeof MIXED_OPERANDS)[number];

const showTyped = (value: number, type: string): string =>
  type === 'float' ? pyFloat(value) : type === 'bool' ? pyBool(value !== 0) : String(value);

/** Result type of `+`, `*` or `//` on two of the operands above. */
const resultType = (a: Operand, b: Operand): string =>
  a.type === 'float' || b.type === 'float' ? 'float' : 'int';

const BOOL_KEYS = [
  { code: '1', group: 'one' },
  { code: 'True', group: 'one' },
  { code: '1.0', group: 'one' },
  { code: '0', group: 'zero' },
  { code: 'False', group: 'zero' },
  { code: '0.0', group: 'zero' },
] as const;

const KEY_VALUES = ['"a"', '"b"', '"c"', '"d"', '"e"'] as const;

export const typesOperatorsGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- floor division and modulo
  ...generatedOutputs({
    family: 'py-division-operators',
    difficulty: 3,
    language: 'python',
    hints: [
      '`//` rounds down, toward negative infinity; `int()` truncates toward zero.',
      'The result of `%` has the sign of the divisor.',
    ],
    count: 8,
    exclude: ['3.5\n2.0', '2 15', '3.0\nint'],
    params: (r) => {
      const [a, b] = r.pick(DIVISION_PAIRS);
      return { a, b, name: r.pick(['a', 'x', 'n', 'total']) };
    },
    render: ({ a, b, name }) => {
      const q = floorDiv(a, b);
      const m = pyMod(a, b);
      const t = Math.trunc(a / b);
      return {
        code: `${name} = ${a}
print(${name} // ${b}, int(${name} / ${b}), ${name} % ${b})`,
        output: `${q} ${t} ${m}`,
        why: `${a} / ${b} is ${pyFloat(a / b)}. \`//\` rounds down toward negative infinity, giving ${q}, while \`int()\` truncates toward zero, giving ${t}. \`%\` is defined so that \`(${name} // ${b}) * ${b} + ${name} % ${b} == ${name}\`: ${q} × ${b} + ${m} = ${a}, so the remainder is ${m} and has the sign of the divisor.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-division-operators',
    difficulty: 2,
    language: 'python',
    hints: ['`//` and `%` have the same precedence as `*` and are evaluated left to right.'],
    count: 6,
    exclude: ['3.5\n2.0', '2 15', '3.0\nint'],
    params: (r) => ({ total: r.pick(SECONDS), name: r.pick(['total', 'elapsed', 'duration']) }),
    render: ({ total, name }) => {
      const h = Math.floor(total / 3600);
      const rest = total % 3600;
      const m = Math.floor(rest / 60);
      const s = total % 60;
      const pad = (n: number) => String(n).padStart(2, '0');
      return {
        code: `${name} = ${total}
hours = ${name} // 3600
minutes = ${name} % 3600 // 60
seconds = ${name} % 60
print(f"{hours}:{minutes:02d}:{seconds:02d}")`,
        output: `${h}:${pad(m)}:${pad(s)}`,
        why: `${total} // 3600 is ${h} whole hour${h === 1 ? '' : 's'}. \`%\` and \`//\` share one precedence level and group left to right, so \`${name} % 3600 // 60\` is \`(${total} % 3600) // 60\` = ${rest} // 60 = ${m}. ${total} % 60 = ${s} seconds, and \`:02d\` pads to two digits.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-t') })),
  ...generatedOutputs({
    family: 'py-division-operators',
    difficulty: 2,
    language: 'python',
    hints: ['`/` always returns a `float`; `//` returns a `float` when an operand is a `float`.'],
    count: 6,
    exclude: ['3.5\n2.0', '2 15', '3.0\nint'],
    params: (r) => ({
      a: r.int(3, 30),
      b: r.pick(TRUE_DIVISORS),
      x: r.int(3, 19) + 0.5,
      d: r.int(2, 4),
    }),
    render: ({ a, b, x, d }) => {
      const quotient = a / b;
      const floor = Math.floor(x / d);
      return {
        code: `print(${a} / ${b})
print(${a} // ${b}, ${pyFloat(x)} // ${d})`,
        output: `${pyFloat(quotient)}\n${floorDiv(a, b)} ${pyFloat(floor)}`,
        why: `\`/\` is true division and always gives a \`float\`: ${pyFloat(quotient)}${
          Number.isInteger(quotient) ? ', even though the division is exact' : ''
        }. \`${a} // ${b}\` has two \`int\` operands, so it is the \`int\` ${floorDiv(a, b)}, but \`${pyFloat(x)} // ${d}\` floors ${pyFloat(x / d)} and stays a \`float\`: ${pyFloat(floor)}.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-f') })),

  // ---------------------------------------------------------------- mixed numeric types
  ...generatedOutputs({
    family: 'py-dynamic-typing',
    difficulty: 3,
    language: 'python',
    hints: [
      '`bool` is a subclass of `int`; mixing in a `float` makes the result a `float`.',
      'The type belongs to the object a name refers to, not to the name.',
    ],
    count: 7,
    exclude: ['int\nstr', '7.5 float', 'bool 2'],
    params: (r) => {
      const [a, b] = r.sample(MIXED_OPERANDS, 2) as [Operand, Operand];
      const [c, d] = r.sample(MIXED_OPERANDS, 2) as [Operand, Operand];
      const op1 = r.pick(['+', '*'] as const);
      // A bool operand keeps the bool trap in every version.
      if (![a, b, c, d].some((o) => o.type === 'bool')) return undefined;
      // Floor division by zero would raise.
      if (d.value === 0) return undefined;
      return { a, b, c, d, op1 };
    },
    render: ({ a, b, c, d, op1 }) => {
      const v1 = op1 === '+' ? a.value + b.value : a.value * b.value;
      const t1 = resultType(a, b);
      const v2 = Math.floor(c.value / d.value);
      const t2 = resultType(c, d);
      const reason = (x: Operand, y: Operand, t: string) =>
        t === 'float'
          ? 'a `float` operand makes the result a `float`'
          : x.type === 'bool' && y.type === 'bool'
            ? 'arithmetic on two `bool`s gives an `int` (`True` is `1`, `False` is `0`)'
            : x.type === 'bool' || y.type === 'bool'
              ? 'a `bool` acts as the `int` 1 or 0, and the result is an `int`'
              : 'two `int`s give an `int`';
      return {
        code: `x = ${a.code} ${op1} ${b.code}
y = ${c.code} // ${d.code}
print(x, type(x).__name__)
print(y, type(y).__name__)`,
        output: `${showTyped(v1, t1)} ${t1}\n${showTyped(v2, t2)} ${t2}`,
        why: `\`${a.code} ${op1} ${b.code}\` is ${showTyped(v1, t1)}: ${reason(a, b, t1)}. \`${c.code} // ${d.code}\` is ${showTyped(v2, t2)}: ${reason(c, d, t2)}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- precedence
  ...generatedOutputs({
    family: 'py-operator-precedence',
    difficulty: 3,
    language: 'python',
    hints: [
      '`**` binds more tightly than a unary minus on its left, and groups right to left.',
      '`**` comes before `*`, which comes before `+`.',
    ],
    count: 6,
    exclude: ['-4\n4', '512\n19', 'True\nFalse'],
    params: (r) => ({
      n: r.int(2, 5),
      e: r.pick([2, 3] as const),
      base: r.pick([2, 3] as const),
      mid: r.pick([2, 3] as const),
      p: r.int(1, 9),
      q: r.int(2, 5),
      s: r.int(2, 4),
    }),
    render: ({ n, e, base, mid, p, q, s }) => {
      const neg = -(n ** e);
      const tower = base ** (mid ** 2);
      const wrongTower = (base ** mid) ** 2;
      const sum = p + q * s ** 2;
      return {
        interesting: tower !== wrongTower,
        code: `print(-${n} ** ${e})
print(${base} ** ${mid} ** 2)
print(${p} + ${q} * ${s} ** 2)`,
        output: `${neg}\n${tower}\n${sum}`,
        why: `\`-${n} ** ${e}\` is \`-(${n} ** ${e})\` = ${neg}, because \`**\` binds more tightly than the unary minus${
          e === 2 ? ` (squaring \`(-${n})\` would give ${n ** 2})` : ''
        }. \`**\` groups right to left: \`${base} ** (${mid} ** 2)\` is \`${base} ** ${mid ** 2}\` = ${tower}, not ${wrongTower}. In the last line the power comes first (${s ** 2}), then \`* ${q}\` (${q * s ** 2}), then \`+ ${p}\`: ${sum}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-operator-precedence',
    difficulty: 4,
    language: 'python',
    hints: [
      '`a < b < c` means `a < b and b < c`.',
      'Parentheses turn the first comparison into a `bool`, which is then compared as `0` or `1`.',
    ],
    count: 6,
    exclude: ['-4\n4', '512\n19', 'True\nFalse'],
    params: (r) => {
      const [a, b, c] = [r.int(0, 6), r.int(0, 6), r.int(0, 3)];
      const op = r.pick(['<', '>'] as const);
      const x = r.int(1, 3);
      const y = r.chance(0.6) ? x : r.int(1, 3);
      const z = r.pick([0, 1, x] as const);
      return { a, b, c, op, x, y, z };
    },
    render: ({ a, b, c, op, x, y, z }) => {
      const cmp = (l: number, rr: number) => (op === '<' ? l < rr : l > rr);
      const chained = cmp(a, b) && cmp(b, c);
      const first = cmp(a, b);
      const grouped = cmp(first ? 1 : 0, c);
      const eqChained = x === y && y === z;
      const eqFirst = x === y;
      const eqGrouped = (eqFirst ? 1 : 0) === z;
      return {
        interesting: chained !== grouped || eqChained !== eqGrouped,
        code: `print(${a} ${op} ${b} ${op} ${c}, (${a} ${op} ${b}) ${op} ${c})
print(${x} == ${y} == ${z}, (${x} == ${y}) == ${z})`,
        output: `${pyBool(chained)} ${pyBool(grouped)}\n${pyBool(eqChained)} ${pyBool(eqGrouped)}`,
        why: `A chained comparison tests each neighbor pair: \`${a} ${op} ${b} ${op} ${c}\` is \`${a} ${op} ${b} and ${b} ${op} ${c}\`, which is ${pyBool(chained)}. With parentheses, \`(${a} ${op} ${b})\` is ${pyBool(first)}, which compares as ${first ? 1 : 0}, and \`${first ? 1 : 0} ${op} ${c}\` is ${pyBool(grouped)}. Likewise \`${x} == ${y} == ${z}\` is ${pyBool(eqChained)}, while \`(${x} == ${y}) == ${z}\` compares ${pyBool(eqFirst)} (${eqFirst ? 1 : 0}) with ${z}: ${pyBool(eqGrouped)}.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-c') })),

  // ---------------------------------------------------------------- unpacking
  ...generatedOutputs({
    family: 'py-unpacking-assignment',
    difficulty: 3,
    language: 'python',
    hints: [
      'The right side of a tuple assignment is evaluated completely before any name changes.',
    ],
    count: 6,
    exclude: ['2 3', '10 [20, 30] 40', '5 0'],
    params: (r) => ({ x: r.int(1, 9), y: r.int(2, 9), op: r.pick(['+', '*', '-'] as const) }),
    render: ({ x, y, op }) => {
      const f = (l: number, rr: number) => (op === '+' ? l + rr : op === '*' ? l * rr : l - rr);
      const a = y;
      const b = f(x, y);
      const d = f(y, y);
      return {
        interesting: b !== d,
        code: `a, b = ${x}, ${y}
a, b = b, a ${op} b
c, d = ${x}, ${y}
c = d
d = c ${op} d
print(a, b, c, d)`,
        output: `${a} ${b} ${y} ${d}`,
        why: `In the tuple assignment, \`(b, a ${op} b)\` is built from the old values first: \`(${y}, ${x} ${op} ${y})\` = \`(${a}, ${b})\`. The two separate statements run one at a time: \`c = d\` makes \`c\` ${y} before \`d = c ${op} d\` reads it, so \`d\` becomes ${y} ${op} ${y} = ${d}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-unpacking-assignment',
    difficulty: 3,
    language: 'python',
    hints: ['The starred target takes whatever the other targets leave, always as a list.'],
    count: 7,
    exclude: ['2 3', '10 [20, 30] 40', '5 0'],
    params: (r) => {
      const fromText = r.chance(0.35);
      const length = r.int(2, 6);
      const items = fromText
        ? r.pick(['data', 'stack', 'py', 'queue', 'abc', 'node']).split('')
        : Array.from({ length }, () => String(r.int(1, 99)));
      const pattern = r.pick(['first-star', 'star-last', 'mid', 'two-front'] as const);
      return { fromText, items, pattern };
    },
    render: ({ fromText, items, pattern }) => {
      const show = (v: string) => (fromText ? pyStr(v) : v);
      const showPlain = (v: string) => v;
      const n = items.length;
      const targets =
        pattern === 'first-star'
          ? { code: 'first, *rest', parts: [items[0]!, items.slice(1)], names: ['first', 'rest'] }
          : pattern === 'star-last'
            ? {
                code: '*init, last',
                parts: [items.slice(0, -1), items[n - 1]!],
                names: ['init', 'last'],
              }
            : pattern === 'mid'
              ? {
                  code: 'first, *middle, last',
                  parts: [items[0]!, items.slice(1, -1), items[n - 1]!],
                  names: ['first', 'middle', 'last'],
                }
              : {
                  code: 'a, b, *rest',
                  parts: [items[0]!, items[1]!, items.slice(2)],
                  names: ['a', 'b', 'rest'],
                };
      const out = targets.parts
        .map((p) => (Array.isArray(p) ? pyList(p.map(show)) : showPlain(p)))
        .join(' ');
      const source = fromText
        ? `"${items.join('')}"`
        : `(${items.join(', ')}${n === 1 ? ',' : ''})`;
      const starIndex = targets.parts.findIndex((p) => Array.isArray(p));
      const starred = targets.parts[starIndex] as string[];
      const plain = targets.names.filter((_, i) => i !== starIndex).map((nm) => `\`${nm}\``);
      return {
        code: `${targets.code} = ${source}
print(${targets.names.join(', ')})`,
        output: out,
        why: `${cap(list(plain))} take${plain.length === 1 ? 's' : ''} one item each from ${plain.length === 1 ? 'its' : 'their'} end, and \`${targets.names[starIndex]}\` collects the remaining ${starred.length} item${starred.length === 1 ? '' : 's'} into a list${
          starred.length === 0 ? ' (an empty list when nothing is left)' : ''
        }. It is a list even though the source is a ${fromText ? 'string, so it holds one-character strings' : 'tuple'}.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-s') })),
  ...generatedOutputs({
    family: 'py-unpacking-assignment',
    difficulty: 3,
    language: 'python',
    hints: [
      'Chained assignment binds every name to the same object.',
      '`+=` rebinds an `int` name but extends a list in place.',
    ],
    count: 6,
    exclude: ['2 3', '10 [20, 30] 40', '5 0'],
    params: (r) => ({ n: r.int(0, 9), k: r.int(1, 9), m: r.int(1, 9) }),
    render: ({ n, k, m }) => ({
      code: `a = b = ${n}
a += ${k}
p = q = [${n}]
p += [${m}]
print(a, b, p, q)`,
      output: `${n + k} ${n} [${n}, ${m}] [${n}, ${m}]`,
      why: `Both chained assignments bind two names to one object. \`int\` is immutable, so \`a += ${k}\` rebinds \`a\` to a new object (${n + k}) and \`b\` stays ${n}. A list is mutable: \`p += [${m}]\` extends the shared list in place, so \`q\` shows the change too.`,
    }),
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-c') })),

  // ---------------------------------------------------------------- bool is an int
  ...generatedOutputs({
    family: 'py-bool-int-equality',
    difficulty: 4,
    language: 'python',
    hints: [
      '`1 == True == 1.0` and they hash the same, so they are one dict key.',
      'The first key inserted stays; later assignments only replace the value.',
    ],
    count: 7,
    exclude: ["{1: 'float'}", '3', '3 3'],
    params: (r) => {
      const keys = r.sample(BOOL_KEYS, r.int(3, 4));
      const groups = new Set(keys.map((k) => k.group));
      // At least one collision keeps the trap.
      if (groups.size === keys.length) return undefined;
      return { keys, values: r.sample(KEY_VALUES, keys.length) };
    },
    render: ({ keys, values }) => {
      const result = new Map<string, { key: string; value: string }>();
      keys.forEach((k, i) => {
        const prev = result.get(k.group);
        result.set(k.group, { key: prev?.key ?? k.code, value: values[i]! });
      });
      const shown = [...result.values()].map((e) => `${e.key}: '${e.value.slice(1, -1)}'`);
      const notes = [...result.entries()].map(([g, e]) => {
        const members = keys.filter((k) => k.group === g).map((k) => `\`${k.code}\``);
        return members.length === 1
          ? `${members[0]} has no equal key, so it keeps its value, ${e.value}.`
          : `${list(members)} are equal and hash the same, so they are one key: it stays \`${e.key}\` (the first inserted) and gets the last value, ${e.value}.`;
      });
      return {
        code: `d = {${keys.map((k, i) => `${k.code}: ${values[i]}`).join(', ')}}
print(d)`,
        output: `{${shown.join(', ')}}`,
        why: notes.join(' '),
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-bool-int-equality',
    difficulty: 3,
    language: 'python',
    hints: ['`True` counts as `1` in arithmetic, and `True == 1`.'],
    count: 6,
    exclude: ["{1: 'float'}", '3', '3 3'],
    params: (r) => {
      const n = r.pick([4, 5, 8] as const);
      const scores = Array.from({ length: n }, () => r.int(30, 99));
      return { scores, t: r.pick([50, 60, 70] as const) };
    },
    render: ({ scores, t }) => {
      const passed = scores.map((s) => s >= t);
      const count = passed.filter(Boolean).length;
      return {
        interesting: count > 0,
        code: `scores = [${scores.join(', ')}]
passed = [s >= ${t} for s in scores]
print(sum(passed), passed.count(1), sum(passed) / len(passed))`,
        output: `${count} ${count} ${pyFloat(count / scores.length)}`,
        why: `\`passed\` holds ${count} \`True\` value${count === 1 ? '' : 's'} (scores of at least ${t}). \`bool\` is a subclass of \`int\`, so \`sum\` adds each \`True\` as 1, and \`count(1)\` finds them because \`True == 1\`. \`/\` gives a \`float\`: ${count} / ${scores.length} = ${pyFloat(count / scores.length)}.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-s') })),
];

// ---------------------------------------------------------------- conditionals and truthiness

interface PyValue {
  readonly code: string;
  /** What `print` shows. */
  readonly printed: string;
  readonly truthy: boolean;
  readonly note: string;
}

const TRUTH_VALUES: readonly (PyValue & { readonly trap?: boolean })[] = [
  { code: '0', printed: '0', truthy: false, note: '`0` is zero' },
  { code: '0.0', printed: '0.0', truthy: false, note: '`0.0` is zero' },
  { code: '-1', printed: '-1', truthy: true, note: '`-1` is non-zero', trap: true },
  { code: '""', printed: '', truthy: false, note: '`""` is empty' },
  { code: '" "', printed: ' ', truthy: true, note: '`" "` contains a space', trap: true },
  { code: '"0"', printed: '0', truthy: true, note: '`"0"` is a non-empty string', trap: true },
  {
    code: '"False"',
    printed: 'False',
    truthy: true,
    note: '`"False"` is a non-empty string',
    trap: true,
  },
  { code: '[]', printed: '[]', truthy: false, note: '`[]` is empty' },
  { code: '[0]', printed: '[0]', truthy: true, note: '`[0]` has one element', trap: true },
  { code: '[[]]', printed: '[[]]', truthy: true, note: '`[[]]` has one element', trap: true },
  { code: '()', printed: '()', truthy: false, note: '`()` is empty' },
  { code: '(0,)', printed: '(0,)', truthy: true, note: '`(0,)` has one element', trap: true },
  { code: '{}', printed: '{}', truthy: false, note: '`{}` is an empty dict' },
  { code: 'None', printed: 'None', truthy: false, note: '`None` is always falsy' },
];

const LABELS = [
  ['truthy', 'falsy'],
  ['yes', 'no'],
  ['on', 'off'],
  ['kept', 'skipped'],
] as const;

/** Operands for `and`/`or` chains (none prints as an empty line). */
const CHAIN_VALUES: readonly PyValue[] = [
  { code: '0', printed: '0', truthy: false, note: '' },
  { code: 'None', printed: 'None', truthy: false, note: '' },
  { code: '[]', printed: '[]', truthy: false, note: '' },
  { code: '0.0', printed: '0.0', truthy: false, note: '' },
  { code: '{}', printed: '{}', truthy: false, note: '' },
  { code: '3', printed: '3', truthy: true, note: '' },
  { code: '-1', printed: '-1', truthy: true, note: '' },
  { code: '"ok"', printed: 'ok', truthy: true, note: '' },
  { code: '"0"', printed: '0', truthy: true, note: '' },
  { code: '[0]', printed: '[0]', truthy: true, note: '' },
];

const DEFAULT_ARGS = [
  { code: '0', printed: '0', isNone: false, truthy: false },
  { code: '0.0', printed: '0.0', isNone: false, truthy: false },
  { code: 'None', printed: 'None', isNone: true, truthy: false },
  { code: '5', printed: '5', isNone: false, truthy: true },
  { code: '12', printed: '12', isNone: false, truthy: true },
  { code: '[]', printed: '[]', isNone: false, truthy: false },
] as const;

const POINT_COORDS = [0, 0, 0, 1, 2, 3, 4, 5, 7, -2, -6] as const;

const CLASSIFY_INPUTS = [
  { code: '-4', kind: 'neg' },
  { code: '-11', kind: 'neg' },
  { code: '0', kind: 'zero' },
  { code: '7', kind: 'pos' },
  { code: '15', kind: 'pos' },
  { code: '2.5', kind: 'float' },
  { code: '-1.5', kind: 'float' },
  { code: '0.0', kind: 'zerofloat' },
  { code: '"3"', kind: 'str' },
  { code: 'True', kind: 'true' },
  { code: 'False', kind: 'false' },
  { code: 'None', kind: 'none' },
] as const;

const STATUSES = ['paid', 'new', 'refunded'] as const;

export const conditionalsGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- truthiness
  ...generatedOutputs({
    family: 'py-truthiness',
    difficulty: 2,
    language: 'python',
    hints: [
      'Empty containers, zero and `None` are falsy; everything else is truthy.',
      'A container is judged by its length, not by its contents.',
    ],
    count: 8,
    exclude: ['falsy\ntruthy\nfalsy\nfalsy', 'True\nTrue\nTrue\nFalse', 'no\nno\nyes\nyes'],
    params: (r) => {
      const values = r.sample(TRUTH_VALUES, 4);
      if (!values.some((v) => v.trap) || values.every((v) => v.truthy)) return undefined;
      return { values, labels: r.pick(LABELS), name: r.pick(['value', 'item', 'x']) };
    },
    render: ({ values, labels, name }) => {
      const [yes, no] = labels;
      const truthy = values.filter((v) => v.truthy).map((v) => v.note);
      const falsy = values.filter((v) => !v.truthy).map((v) => v.note);
      return {
        code: `for ${name} in [${values.map((v) => v.code).join(', ')}]:
    if ${name}:
        print("${yes}")
    else:
        print("${no}")`,
        output: values.map((v) => (v.truthy ? yes : no)).join('\n'),
        why: `${[
          falsy.length ? `Falsy: ${list(falsy)}.` : '',
          truthy.length ? `Truthy: ${list(truthy)}.` : '',
        ]
          .filter(Boolean)
          .join(' ')} A string or container is falsy only when it is empty, whatever its contents.`,
      };
    },
  }),

  // ---------------------------------------------------------------- and / or values
  ...generatedOutputs({
    family: 'py-and-or-values',
    difficulty: 3,
    language: 'python',
    hints: [
      '`or` returns the first truthy operand, or the last one when all are falsy.',
      '`and` returns the first falsy operand, or the last one when all are truthy.',
    ],
    count: 8,
    exclude: ['fallback\n0', '4\n0\nok', 'Ace'],
    params: (r) => ({ ors: r.sample(CHAIN_VALUES, 3), ands: r.sample(CHAIN_VALUES, 3) }),
    render: ({ ors, ands }) => {
      const orResult = ors.find((v) => v.truthy) ?? ors[ors.length - 1]!;
      const andResult = ands.find((v) => !v.truthy) ?? ands[ands.length - 1]!;
      const orAll = !ors.some((v) => v.truthy);
      const andAll = ands.every((v) => v.truthy);
      return {
        code: `print(${ors.map((v) => v.code).join(' or ')})
print(${ands.map((v) => v.code).join(' and ')})`,
        output: `${orResult.printed}\n${andResult.printed}`,
        why: `\`or\` ${
          orAll
            ? `finds no truthy operand, so it returns the last one, \`${orResult.code}\``
            : `returns the first truthy operand, \`${orResult.code}\``
        }. \`and\` ${
          andAll
            ? `finds no falsy operand, so it returns the last one, \`${andResult.code}\``
            : `stops at the first falsy operand, \`${andResult.code}\`, and returns it`
        }. Neither converts the result to \`True\` or \`False\`.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-and-or-values',
    difficulty: 3,
    language: 'python',
    hints: ['`x or default` replaces every falsy value, not only `None`.'],
    count: 6,
    exclude: ['fallback\n0', '4\n0\nok', 'Ace'],
    params: (r) => {
      const args = r.sample(DEFAULT_ARGS, 3);
      if (!args.some((a) => !a.truthy && !a.isNone)) return undefined;
      return { args, fallback: r.pick(['none', 'n/a', 'missing', '-']) };
    },
    render: ({ args, fallback }) => {
      const viaOr = (a: (typeof args)[number]) => (a.truthy ? a.printed : fallback);
      const viaIs = (a: (typeof args)[number]) => (a.isNone ? fallback : a.printed);
      const bitten = args.filter((a) => !a.truthy && !a.isNone).map((a) => `\`${a.code}\``);
      return {
        code: `def label_or(n):
    return n or "${fallback}"

def label_is(n):
    return "${fallback}" if n is None else n

for n in [${args.map((a) => a.code).join(', ')}]:
    print(label_or(n), label_is(n))`,
        output: args.map((a) => `${viaOr(a)} ${viaIs(a)}`).join('\n'),
        why: `\`n or "${fallback}"\` replaces every falsy value, so ${list(bitten)} ${bitten.length === 1 ? 'is' : 'are'} replaced by \`${fallback}\` even though ${bitten.length === 1 ? 'it is a real value' : 'they are real values'}. \`is None\` replaces only \`None\`.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-d') })),

  // ---------------------------------------------------------------- short-circuiting
  ...generatedOutputs({
    family: 'py-short-circuit',
    difficulty: 3,
    language: 'python',
    hints: [
      '`and` and `or` stop evaluating as soon as the result is known.',
      '`and` binds more tightly than `or`.',
    ],
    count: 8,
    exclude: ['check 0\n0\ncheck 2\n2', 'True False\nFalse False', 'test 5\ntest 20\nTrue'],
    params: (r) => {
      const [a, b] = r.sample([0, 1, 2, 3], 2) as [number, number];
      const [c, d, e] = r.sample([0, 1, 2, 3], 3) as [number, number, number];
      return { a, b, c, d, e, chain: r.chance(0.5) };
    },
    render: ({ a, b, c, d, e, chain }) => {
      const lines: string[] = [];
      const check = (x: number) => {
        lines.push(`check ${x}`);
        return x;
      };
      const first = check(a) === 0 ? a : check(b);
      lines.push(String(first));
      const firstWhy =
        a === 0
          ? `\`check(${a})\` returns 0, falsy, so \`and\` skips \`check(${b})\` and the result is 0`
          : `\`check(${a})\` is truthy, so \`and\` calls \`check(${b})\` and returns ${b}`;
      let second: number;
      let secondWhy: string;
      let code2: string;
      if (chain) {
        // c or (d and e)
        code2 = `check(${c}) or check(${d}) and check(${e})`;
        if (check(c) !== 0) {
          second = c;
          secondWhy = `it is \`check(${c}) or (check(${d}) and check(${e}))\`; \`check(${c})\` is truthy, so the whole \`and\` part is skipped`;
        } else {
          const dv = check(d);
          second = dv === 0 ? dv : check(e);
          secondWhy = `it is \`check(${c}) or (check(${d}) and check(${e}))\`; \`check(${c})\` is falsy, so \`or\` evaluates the \`and\` part, which ${
            dv === 0 ? `stops at the falsy ${d}` : `goes on to \`check(${e})\` and returns ${e}`
          }`;
        }
      } else {
        code2 = `check(${c}) or check(${d})`;
        second = check(c) !== 0 ? c : check(d);
        secondWhy =
          c !== 0
            ? `\`check(${c})\` is truthy, so \`or\` skips \`check(${d})\``
            : `\`check(${c})\` is falsy, so \`or\` calls \`check(${d})\` and returns ${d}`;
      }
      lines.push(String(second));
      return {
        interesting: a === 0 || (chain ? true : c !== 0),
        code: `def check(x):
    print("check", x)
    return x

result = check(${a}) and check(${b})
print(result)
result = ${code2}
print(result)`,
        output: lines.join('\n'),
        why: `${cap(firstWhy)}. In the second expression ${secondWhy}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-short-circuit',
    difficulty: 3,
    language: 'python',
    hints: ['`any` and `all` stop at the first element that decides the result.'],
    count: 6,
    exclude: ['check 0\n0\ncheck 2\n2', 'True False\nFalse False', 'test 5\ntest 20\nTrue'],
    params: (r) => ({
      fn: r.pick(['any', 'all'] as const),
      t: r.pick([5, 10, 20] as const),
      xs: r.sample([2, 4, 7, 9, 12, 15, 18, 25, 30, 40], r.int(3, 5)),
    }),
    render: ({ fn, t, xs }) => {
      const lines: string[] = [];
      let result = fn === 'all';
      let stop: number | undefined;
      for (const x of xs) {
        lines.push(`test ${x}`);
        const ok = x > t;
        if (fn === 'any' && ok) {
          result = true;
          stop = x;
          break;
        }
        if (fn === 'all' && !ok) {
          result = false;
          stop = x;
          break;
        }
      }
      lines.push(pyBool(result));
      const tested = lines.length - 1;
      return {
        interesting: tested < xs.length,
        code: `def is_big(n):
    print("test", n)
    return n > ${t}

print(${fn}(is_big(n) for n in [${xs.join(', ')}]))`,
        output: lines.join('\n'),
        why: `The generator produces one test at a time. ${
          fn === 'any'
            ? `\`any\` returns \`True\` at ${stop}, the first value above ${t}`
            : `\`all\` returns \`False\` at ${stop}, the first value not above ${t}`
        }, so only ${tested} of the ${xs.length} values ${tested === 1 ? 'is' : 'are'} tested.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-a') })),

  // ---------------------------------------------------------------- match
  ...generatedOutputs({
    family: 'py-match-statement',
    difficulty: 3,
    language: 'python',
    hints: ['Cases are tried top to bottom; literals must be equal and names capture anything.'],
    count: 7,
    exclude: [
      'y-axis at 5\nx-axis at 3\nelsewhere',
      'click at 10\nsubmit\nignored scroll',
      'negative zero positive not an int',
    ],
    params: (r) => {
      const diagonal = r.chance(0.5);
      const points = Array.from({ length: 3 }, () => {
        const x = r.pick(POINT_COORDS);
        return [x, diagonal && r.chance(0.3) ? x : r.pick(POINT_COORDS)] as const;
      });
      if (new Set(points.map((p) => p.join())).size < 3) return undefined;
      return { points, diagonal };
    },
    render: ({ points, diagonal }) => {
      const where = ([x, y]: readonly [number, number]): [string, string] => {
        if (x === 0 && y === 0) return ['origin', 'matches the literal `(0, 0)`'];
        if (x === 0) return [`y-axis at ${y}`, `matches \`(0, y)\` with \`y = ${y}\``];
        if (y === 0) return [`x-axis at ${x}`, `matches \`(x, 0)\` with \`x = ${x}\``];
        if (diagonal && x === y) return ['diagonal', 'passes the guard `x == y`'];
        return ['elsewhere', 'falls through to `_`'];
      };
      const results = points.map(where);
      return {
        interesting:
          new Set(results.map((r) => r[0].split(' ')[0])).size >= 2 &&
          (!diagonal || points.some(([x, y]) => x === y && x !== 0)),
        code: `def where(point):
    match point:
        case (0, 0):
            return "origin"
        case (0, y):
            return f"y-axis at {y}"
        case (x, 0):
            return f"x-axis at {x}"${
              diagonal
                ? `
        case (x, y) if x == y:
            return "diagonal"`
                : ''
            }
        case _:
            return "elsewhere"

${points.map(([x, y]) => `print(where((${x}, ${y})))`).join('\n')}`,
        output: results.map((r) => r[0]).join('\n'),
        why: `The first case that matches wins. ${sentences(
          points.map(([x, y], i) => `\`(${x}, ${y})\` ${results[i]![1]}`),
        )}`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-match-statement',
    difficulty: 4,
    language: 'python',
    hints: [
      '`int()` matches instances of `int`, and `bool` is a subclass of `int`.',
      'A literal pattern compares with `==`.',
    ],
    count: 6,
    exclude: [
      'y-axis at 5\nx-axis at 3\nelsewhere',
      'click at 10\nsubmit\nignored scroll',
      'negative zero positive not an int',
    ],
    params: (r) => {
      const inputs = r.sample(CLASSIFY_INPUTS, 4);
      if (!inputs.some((i) => ['true', 'false', 'zerofloat', 'float', 'str'].includes(i.kind)))
        return undefined;
      return { inputs };
    },
    render: ({ inputs }) => {
      const classify = (kind: string): [string, string] => {
        switch (kind) {
          case 'neg':
            return ['negative', 'is an `int` and passes the guard'];
          case 'zero':
            return ['zero', 'fails the guard, then equals the literal `0`'];
          case 'pos':
            return ['positive', 'is an `int` that is neither negative nor 0'];
          case 'true':
            return ['positive', 'is a `bool`, a subclass of `int`, and `True == 1`'];
          case 'false':
            return ['zero', 'is a `bool` (an `int`) and `False == 0` matches the literal'];
          case 'zerofloat':
            return ['zero', 'is not an `int`, but `0.0 == 0` matches the literal `0`'];
          default:
            return ['not an int', 'is not an `int` and not equal to 0'];
        }
      };
      const results = inputs.map((i) => classify(i.kind));
      return {
        code: `def classify(n):
    match n:
        case int() if n < 0:
            return "negative"
        case 0:
            return "zero"
        case int():
            return "positive"
        case _:
            return "not an int"

for n in [${inputs.map((i) => i.code).join(', ')}]:
    print(classify(n))`,
        output: results.map((r) => r[0]).join('\n'),
        why: sentences(
          inputs.map((i, k) => `\`${i.code}\` ${results[k]![1]}: \`${results[k]![0]}\``),
        ),
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-g') })),
  ...generatedOutputs({
    family: 'py-match-class-patterns',
    difficulty: 4,
    language: 'python',
    hints: [
      'A dataclass sets `__match_args__`, so positional sub-patterns follow the field order.',
      'A guard is checked only after the pattern matches.',
    ],
    count: 6,
    exclude: ['review ship hold (new)', 'paid captured new\nbare name matched refunded paid'],
    params: (r) => {
      const orders = Array.from(
        { length: 3 },
        () => [r.pick(STATUSES), r.pick([20, 75, 150, 250, 50, 100, 200])] as const,
      );
      if (new Set(orders.map((o) => o.join())).size < 3) return undefined;
      return { limit: r.pick([50, 100, 200] as const), orders };
    },
    render: ({ limit, orders }) => {
      const route = ([s, t]: readonly [string, number]): [string, string] =>
        s === 'paid' && t > limit
          ? ['review', `is paid and ${t} > ${limit}`]
          : s === 'paid'
            ? ['ship', `is paid but ${t} is not above ${limit}, so the guard fails`]
            : [`hold (${s})`, `is not paid, so the last case captures \`${s}\``];
      const results = orders.map(route);
      return {
        interesting: new Set(results.map((r) => r[0])).size >= 2,
        code: `from dataclasses import dataclass

@dataclass
class Order:
    status: str
    total: int

def route(order):
    match order:
        case Order("paid", total) if total > ${limit}:
            return "review"
        case Order(status="paid"):
            return "ship"
        case Order(status=s):
            return f"hold ({s})"

${orders.map(([s, t]) => `print(route(Order("${s}", ${t})))`).join('\n')}`,
        output: results.map((r) => r[0]).join('\n'),
        why: `\`Order("paid", total)\` compares \`status\` with \`"paid"\` and captures \`total\` (the dataclass's \`__match_args__\` order). ${sentences(
          orders.map(([s, t], i) => `\`Order("${s}", ${t})\` ${results[i]![1]}`),
        )}`,
      };
    },
  }),
];

// ---------------------------------------------------------------- strings

const SLICE_WORDS = [
  'pracstack',
  'generator',
  'abcdefgh',
  'keyboard',
  'python314',
  'notebook',
  'database',
  'triangle',
  'sandwich',
] as const;

const FILENAMES = [
  'report.final.pdf',
  'photo_2026.jpeg',
  'notes.txt',
  'backup.tar.gz',
  'data-v2.csv',
  'index.html',
] as const;

const SORT_WORDS = [
  'banana',
  'apple',
  'Cherry',
  'Apple',
  'date',
  'Date',
  'Elder',
  'fig',
  'Grape',
  'kiwi',
  'Lemon',
  'mango',
  'zucchini',
  'Zebra',
] as const;

const SPLIT_WORDS = ['red', 'green', 'blue', 'one', 'two', 'three', 'cat', 'dog', 'sun'] as const;

const ITEM_NAMES = ['pen', 'notebook', 'ink', 'stapler', 'folder', 'eraser', 'tape'] as const;

/** Path segments whose backslash forms a valid escape in a normal string. */
const ESCAPE_SEGMENTS = [
  { name: 'temp', escape: '\\t', becomes: 'a tab' },
  { name: 'new', escape: '\\n', becomes: 'a newline' },
  { name: 'reports', escape: '\\r', becomes: 'a carriage return' },
  { name: 'backup', escape: '\\b', becomes: 'a backspace' },
  { name: 'files', escape: '\\f', becomes: 'a form feed' },
  { name: 'archive', escape: '\\a', becomes: 'a bell character' },
  { name: 'videos', escape: '\\v', becomes: 'a vertical tab' },
] as const;
/** Segments written with an escaped backslash (`\\`) in the normal string. */
const PLAIN_SEGMENTS = ['Users', 'data', 'projects', 'Program', 'logs', 'home', 'docs'] as const;

/** Python's `str.split(sep, maxsplit)`. */
function pySplit(s: string, sep: string, maxsplit = -1): string[] {
  const parts = s.split(sep);
  if (maxsplit < 0 || parts.length <= maxsplit + 1) return parts;
  return [...parts.slice(0, maxsplit), parts.slice(maxsplit).join(sep)];
}

/** Groups the integer part of a fixed-point string with commas. */
function grouped(fixed: string): string {
  const [int, frac] = fixed.split('.') as [string, string | undefined];
  const withCommas = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return frac === undefined ? withCommas : `${withCommas}.${frac}`;
}

/** Python's format-spec alignment (`<`, `>`, `^`) with spaces. */
function align(s: string, how: '<' | '>' | '^', width: number): string {
  const pad = Math.max(0, width - s.length);
  if (how === '<') return s + ' '.repeat(pad);
  if (how === '>') return ' '.repeat(pad) + s;
  const left = Math.floor(pad / 2);
  return ' '.repeat(left) + s + ' '.repeat(pad - left);
}

const byCodePoint = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export const stringsGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- slicing
  ...generatedOutputs({
    family: 'py-string-slicing',
    difficulty: 3,
    language: 'python',
    hints: [
      'A slice runs from `start` up to, but not including, `stop`.',
      'With a negative step the slice walks backward, and the defaults flip to the end and start.',
    ],
    count: 8,
    exclude: ['prac stack', 'pdf report.final', 'aceg gfedcba bd', 'i||'],
    params: (r) => {
      const word = r.pick(SLICE_WORDS);
      const n = word.length;
      const s1 = { start: r.int(1, 3), stop: r.int(n - 3, n - 1), step: r.pick([2, 3]) };
      const s2 = { start: r.chance(0.5) ? undefined : r.int(-4, -2), stop: undefined, step: -1 };
      const s3 = {
        start: r.int(-n + 1, -3),
        stop: r.chance(0.5) ? -1 : undefined,
        step: undefined,
      };
      const s4 = {
        start: r.chance(0.5) ? r.int(n - 2, n - 1) : -1,
        stop: r.int(0, 2),
        step: r.pick([-2, -3]),
      };
      return { word, slices: [s1, r.pick([s2, s4]), s3] };
    },
    render: ({ word, slices }) => {
      const parts = slices.map(({ start, stop, step }) => {
        const idx = sliceIndexes(word.length, start, stop, step);
        return {
          text: sliceText(start, stop, step),
          idx,
          value: idx.map((i) => word[i]).join(''),
        };
      });
      return {
        interesting: parts.every((p) => p.value.length >= 1),
        code: `s = "${word}"
print(${parts.map((p) => `s[${p.text}]`).join(', ')})`,
        output: parts.map((p) => p.value).join(' '),
        why: `\`s\` has ${word.length} characters (indexes 0 to ${word.length - 1}; \`-1\` is the last). ${parts
          .map((p) => `\`s[${p.text}]\` takes indexes ${p.idx.join(', ')}: \`${p.value}\``)
          .join('. ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-string-slicing',
    difficulty: 2,
    language: 'python',
    hints: [
      'Negative indexes count from the end.',
      'Slice bounds past the end are clamped; they never raise `IndexError`.',
    ],
    count: 6,
    exclude: ['prac stack', 'pdf report.final', 'aceg gfedcba bd', 'i||'],
    params: (r) => ({ name: r.pick(FILENAMES), k: r.int(2, 5), far: r.int(20, 99) }),
    render: ({ name, k, far }) => {
      const n = name.length;
      const tail = name.slice(-k);
      const head = name.slice(0, -k);
      const past = sliceIndexes(n, n - 2, far)
        .map((i) => name[i])
        .join('');
      const beyond = sliceIndexes(n, far)
        .map((i) => name[i])
        .join('');
      return {
        code: `name = "${name}"
print(name[-${k}:], name[:-${k}])
print(name[${n - 2}:${far}] + "|" + name[${far}:] + "|")`,
        output: `${tail} ${head}\n${past}||`,
        why: `\`name[-${k}:]\` takes the last ${k} characters (\`${tail}\`) and \`name[:-${k}]\` everything before them (\`${head}\`). \`name\` has ${n} characters, so \`name[${n - 2}:${far}]\` is clamped to the last two (\`${past}\`) and \`name[${far}:]\` is ${beyond === '' ? 'an empty string' : beyond}: slices clamp out-of-range bounds instead of raising.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-n') })),

  // ---------------------------------------------------------------- split
  ...generatedOutputs({
    family: 'py-split-variants',
    difficulty: 3,
    language: 'python',
    hints: [
      '`split()` with no argument splits on runs of whitespace and drops the ends.',
      '`split(" ")` splits at every single space.',
    ],
    count: 6,
    exclude: [
      "['one', 'two', 'three']\n['', '', 'one', '']",
      "['a', 'b', '', 'c', ''] 5",
      'ERROR\ndb: connection lost: retrying',
    ],
    params: (r) => {
      const words = r.sample(SPLIT_WORDS, r.int(2, 3));
      const gaps = words.slice(1).map(() => ' '.repeat(r.int(1, 3)));
      const lead = ' '.repeat(r.int(0, 2));
      const trail = ' '.repeat(r.int(0, 2));
      let text = lead + words[0]!;
      words.slice(1).forEach((w, i) => (text += gaps[i]! + w));
      text += trail;
      return { text, words };
    },
    render: ({ text, words }) => {
      const single = text.split(' ');
      const empties = single.filter((p) => p === '').length;
      return {
        interesting: empties > 0,
        code: `text = "${text}"
print(text.split())
print(text.split(" "))`,
        output: `${pyList(words.map(pyStr))}\n${pyList(single.map(pyStr))}`,
        why: `\`split()\` treats each run of spaces as one separator and ignores leading and trailing spaces, giving the ${words.length} words. \`split(" ")\` splits at every single space, so neighboring spaces and spaces at the ends produce ${empties} empty string${empties === 1 ? '' : 's'}: ${single.length} parts in all.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-split-variants',
    difficulty: 3,
    language: 'python',
    hints: [
      'An explicit separator keeps empty fields.',
      '`maxsplit` limits the number of splits; the rest stays in the last part.',
    ],
    count: 6,
    exclude: [
      "['a', 'b', '', 'c', ''] 5",
      "['one', 'two', 'three']\n['', '', 'one', '']",
      'ERROR\ndb: connection lost: retrying',
    ],
    params: (r) => {
      const fields = Array.from({ length: r.int(4, 6) }, () =>
        r.chance(0.3) ? '' : r.pick(['a', 'b', 'c', 'x', 'y', '7', '42']),
      );
      return { fields, max: r.int(1, 3), sep: r.pick([',', ';', '|']) };
    },
    render: ({ fields, max, sep }) => {
      const row = fields.join(sep);
      const all = pySplit(row, sep);
      const limited = pySplit(row, sep, max);
      return {
        interesting: all.includes('') && limited.length < all.length,
        code: `row = "${row}"
print(row.split("${sep}"), len(row.split("${sep}")))
print(row.split("${sep}", ${max}))`,
        output: `${pyList(all.map(pyStr))} ${all.length}\n${pyList(limited.map(pyStr))}`,
        why: `With an explicit separator, every \`${sep}\` splits, and an empty field between two separators (or at an end) becomes \`''\`: ${all.length} parts. With \`maxsplit=${max}\`, only the first ${max === 1 ? 'separator splits' : `${max} separators split`} and the rest of the row stays together in the last part.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-m') })),

  // ---------------------------------------------------------------- f-strings
  ...generatedOutputs({
    family: 'py-fstring-formatting',
    difficulty: 3,
    language: 'python',
    hints: [
      '`<`, `>` and `^` align within a width; a value longer than the width is never cut.',
      '`0Nd` pads an integer with zeros to width N.',
    ],
    count: 7,
    exclude: [
      '1234567.89\n1,234,567.89\n25.6%',
      'pen     |   3|003\nnotebook|  12|012',
      "'Ada' has count=3",
    ],
    params: (r) => {
      const names = r.sample(ITEM_NAMES, 2);
      return {
        rows: names.map((n) => [n, r.int(1, 250)] as const),
        how: r.pick(['<', '^', '>'] as const),
        w1: r.int(5, 8),
        w2: r.int(3, 5),
        z: r.int(3, 4),
      };
    },
    render: ({ rows, how, w1, w2, z }) => {
      const line = ([n, q]: readonly [string, number]) =>
        `${align(n, how, w1)}|${align(String(q), '>', w2)}|${String(q).padStart(z, '0')}`;
      const long = rows.find(([n]) => n.length > w1);
      return {
        code: `for name, qty in [${rows.map(([n, q]) => `("${n}", ${q})`).join(', ')}]:
    print(f"{name:${how}${w1}}|{qty:>${w2}}|{qty:0${z}d}")`,
        output: rows.map(line).join('\n'),
        why: `\`${how}${w1}\` ${
          how === '<' ? 'left-aligns' : how === '>' ? 'right-aligns' : 'centers'
        } the name in ${w1} characters${
          long ? ` (\`${long[0]}\` is longer, so it is printed whole and the columns shift)` : ''
        }, \`>${w2}\` right-aligns the quantity in ${w2}, and \`0${z}d\` pads it with zeros to ${z} digits.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-fstring-formatting',
    difficulty: 3,
    language: 'python',
    hints: ['`.Nf` rounds to N decimals, `,` groups thousands, and `%` multiplies by 100.'],
    count: 6,
    exclude: [
      '1234567.89\n1,234,567.89\n25.6%',
      'pen     |   3|003\nnotebook|  12|012',
      "'Ada' has count=3",
    ],
    params: (r) => {
      const whole = r.int(1000, 9_999_999);
      const thousandths = r.int(1, 999);
      // A last digit of 5 could be an exact tie; avoid it so rounding is unambiguous.
      if (thousandths % 10 === 5 || thousandths % 10 === 0) return undefined;
      const ratio = r.int(1, 999);
      if (ratio % 10 === 0) return undefined;
      return { whole, thousandths, ratio, name: r.pick(['price', 'total', 'amount']) };
    },
    render: ({ whole, thousandths, ratio, name }) => {
      const x = whole + thousandths / 1000;
      const xText = `${whole}.${String(thousandths).padStart(3, '0')}`;
      const two = x.toFixed(2);
      const rText = `0.${String(ratio).padStart(3, '0')}`;
      const pct = `${(Number(rText) * 100).toFixed(1)}%`;
      return {
        code: `${name} = ${xText}
print(f"{${name}:.2f}")
print(f"{${name}:,.2f}")
print(f"{${rText}:.1%}")`,
        output: `${two}\n${grouped(two)}\n${pct}`,
        why: `\`.2f\` rounds ${xText} to two decimals: ${two}. Adding \`,\` groups the thousands with commas (not locale-dependent): ${grouped(two)}. \`.1%\` multiplies ${rText} by 100 and shows one decimal with a percent sign: ${pct}.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-n') })),

  // ---------------------------------------------------------------- case and ordering
  ...generatedOutputs({
    family: 'py-unicode-case-order',
    difficulty: 3,
    language: 'python',
    hints: [
      'Strings compare by code point, and every uppercase ASCII letter comes before every lowercase one.',
      '`sorted` is stable: items with equal keys keep their order.',
    ],
    count: 7,
    exclude: [
      "['Apple', 'Cherry', 'apple', 'banana']\n['apple', 'Apple', 'banana', 'Cherry']",
      'STRASSE\nFalse True',
      '4 5\nTrue',
    ],
    params: (r) => {
      const words = r.sample(SORT_WORDS, 4);
      if (!words.some((w) => w[0] === w[0]!.toUpperCase())) return undefined;
      if (!words.some((w) => w[0] === w[0]!.toLowerCase())) return undefined;
      return { words };
    },
    render: ({ words }) => {
      const plain = [...words].sort(byCodePoint);
      const folded = [...words].sort((a, b) => byCodePoint(a.toLowerCase(), b.toLowerCase()));
      const ties = words.filter(
        (w, i) => words.findIndex((v) => v.toLowerCase() === w.toLowerCase()) !== i,
      );
      return {
        interesting: plain.join() !== folded.join(),
        code: `words = [${words.map(pyStr).join(', ')}]
print(sorted(words))
print(sorted(words, key=str.lower))`,
        output: `${pyList(plain.map(pyStr))}\n${pyList(folded.map(pyStr))}`,
        why: `By default strings compare by code point, and all uppercase letters come before all lowercase ones, so the capitalized words sort first. \`key=str.lower\` compares lowercase copies, which gives alphabetical order${
          ties.length
            ? `; words that are equal ignoring case keep their original order, because \`sorted\` is stable`
            : ''
        }.`,
      };
    },
  }),

  // ---------------------------------------------------------------- escapes and raw strings
  ...generatedOutputs({
    family: 'py-escapes-raw-strings',
    difficulty: 4,
    language: 'python',
    hints: [
      'In a normal string, `\\t`, `\\n`, `\\r`, `\\b`, `\\f`, `\\a` and `\\v` are single control characters.',
      'A raw string keeps every backslash.',
    ],
    count: 7,
    exclude: ['9 11\n0 2', "['12', '345']\n[] ['ord', 'ord']"],
    params: (r) => {
      const escapes = r.sample(ESCAPE_SEGMENTS, r.int(1, 2));
      const plains = r.sample(PLAIN_SEGMENTS, r.int(1, 2));
      const order = r.sample([...escapes.map((e) => ({ e })), ...plains.map((p) => ({ p }))], 4);
      return { order, drive: r.pick(['C', 'D']) };
    },
    render: ({ order, drive }) => {
      const segs = order.map((o) =>
        'e' in o
          ? { normal: `\\${o.e.name}`, raw: `\\${o.e.name}`, escape: o.e }
          : { normal: `\\\\${o.p}`, raw: `\\${o.p}`, escape: undefined },
      );
      const normalCode = `"${drive}:${segs.map((s) => s.normal).join('')}"`;
      const rawCode = `r"${drive}:${segs.map((s) => s.raw).join('')}"`;
      const rawLength = 2 + segs.reduce((n, s) => n + s.raw.length, 0);
      const escaped = segs.filter((s) => s.escape);
      const pathLength = rawLength - escaped.length;
      const pathSlashes = segs.length - escaped.length;
      return {
        code: `path = ${normalCode}
raw = ${rawCode}
print(len(path), len(raw))
print(path.count("\\\\"), raw.count("\\\\"))`,
        output: `${pathLength} ${rawLength}\n${pathSlashes} ${segs.length}`,
        why: `In \`path\`, ${list(
          escaped.map((s) => `\`${s.escape!.escape}\` became ${s.escape!.becomes}`),
        )}${escaped.length === 1 ? ', a single character' : ', one character each'}, while each \`\\\\\` is one real backslash. So \`path\` has ${pathLength} characters and ${pathSlashes} backslash${pathSlashes === 1 ? '' : 'es'}. The raw string keeps all ${segs.length} backslashes as characters: ${rawLength} characters.`,
      };
    },
  }),
];
