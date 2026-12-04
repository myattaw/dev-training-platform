import type { QuestionSource } from '@pracstack/content-model';
import { type GeneratedOutputs, generatedOutputs, type Rng } from '../generated';

/**
 * Generated versions of the Java output questions for fundamentals, strings and
 * arrays, collections, generics and exceptions (see ../generated.ts).
 *
 * Each `render` works out its answer with Java's own rules: `int` arithmetic
 * wraps (`Math.imul`, `| 0`), division truncates toward zero (`Math.trunc`),
 * `%` takes the sign of the dividend (as in JavaScript), and the few `double`
 * values printed stay in the range where Java's `Double.toString` matches
 * JavaScript's shortest form (plus `.0` for whole numbers). The build then
 * compiles and runs every program on the real JDK and fails on any difference.
 */

// ---------------------------------------------------------------- helpers

/** Inline code. */
const c = (s: string | number | boolean): string => `\`${s}\``;

const list = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

const indent = (text: string, spaces: number): string =>
  text
    .split('\n')
    .map((line) => (line.trim() === '' ? '' : ' '.repeat(spaces) + line))
    .join('\n');

/**
 * A complete Java program: `body` is the code of `main` (relative indentation),
 * `members` are static members of `Main`, `classes` follow `Main`.
 */
const program = (
  body: string,
  opts: {
    readonly imports?: readonly string[];
    readonly members?: string;
    readonly classes?: string;
  } = {},
): string => {
  const imports = opts.imports?.length
    ? `${[...opts.imports]
        .sort()
        .map((i) => `import ${i};`)
        .join('\n')}\n\n`
    : '';
  const members = opts.members ? `${indent(opts.members, 4)}\n\n` : '';
  const classes = opts.classes ? `\n\n${opts.classes}` : '';
  return `${imports}public class Main {
${members}    public static void main(String[] args) {
${indent(body, 8)}
    }
}${classes}`;
};

/** Java's `Double.toString` for values from 0.001 to 10^7 (shortest digits, `.0` for whole numbers). */
const jDouble = (x: number): string => {
  const abs = Math.abs(x);
  if (abs !== 0 && (abs < 1e-3 || abs >= 1e7)) throw new Error(`jDouble: ${x} out of range`);
  return Number.isInteger(x) ? `${x}.0` : String(x);
};

/** `int` division: truncates toward zero. */
const idiv = (a: number, b: number): number => Math.trunc(a / b);

/** A Java `List`/`Arrays.toString` rendering. */
const jList = (items: readonly (string | number)[]): string => `[${items.join(', ')}]`;

/** Distinct whole numbers from `min` to `max`. */
const distinctInts = (r: Rng, count: number, min: number, max: number): number[] =>
  r.sample(
    Array.from({ length: max - min + 1 }, (_, i) => min + i),
    count,
  );

/** Outputs already used per family, so templates sharing a family never repeat an answer. */
const familyOutputs = new Map<string, string[]>();

/**
 * Versions of one template. Several templates can join one family: the tag keeps their ids
 * apart (`<family>-gen-<tag>-<n>`), and outputs used by earlier templates are excluded.
 */
function gen<P>(tag: string, spec: GeneratedOutputs<P>): QuestionSource[] {
  const used = familyOutputs.get(spec.family) ?? [];
  const questions = generatedOutputs({ ...spec, exclude: [...(spec.exclude ?? []), ...used] });
  familyOutputs.set(spec.family, [
    ...used,
    ...questions.map((q) => (q.format === 'predict-output' ? q.answer.output : '')),
  ]);
  return questions.map((q) => ({ ...q, id: q.id.replace('-gen-', `-gen-${tag}-`) }));
}

// ================================================================ primitive types and operators

const INT_DIVISION_EXCLUDE = ['3.0', '0\n75', '-3\n-1\n1', '2\n2.5\n2.0'];

const AVERAGE_NAMES = [
  ['totalMinutes', 'sessions'],
  ['totalPoints', 'games'],
  ['distanceKm', 'days'],
  ['pages', 'chapters'],
  ['totalCents', 'items'],
] as const;

const PERCENT_NAMES = [
  ['done', 'total'],
  ['passed', 'tests'],
  ['sold', 'stock'],
  ['answered', 'questions'],
] as const;

/** One operand of a `+` chain: a number, a char or a string literal. */
type Operand =
  | { readonly kind: 'int'; readonly value: number }
  | { readonly kind: 'char'; readonly value: string }
  | { readonly kind: 'string'; readonly value: string };

const operandCode = (o: Operand): string =>
  o.kind === 'int' ? String(o.value) : o.kind === 'char' ? `'${o.value}'` : `"${o.value}"`;

type IncTerm = 'x++' | '++x' | 'x--' | '--x' | 'x';

const SELF_ASSIGN = [
  {
    code: 'count = count++;',
    apply: (n: number) => n,
    note: '`count = count++` assigns the old value back, so the increment is lost',
    lost: true,
  },
  {
    code: 'count = ++count;',
    apply: (n: number) => n + 1,
    note: '`count = ++count` increments first and assigns the new value',
    lost: false,
  },
  {
    code: 'count += count++;',
    apply: (n: number) => n + n,
    note: '`count += count++` adds the old value to the old value (the increment is overwritten), doubling it',
    lost: true,
  },
  {
    code: 'count++;',
    apply: (n: number) => n + 1,
    note: 'a plain `count++` adds one',
    lost: false,
  },
  {
    code: 'count = count++ + count;',
    apply: (n: number) => n + (n + 1),
    note: '`count = count++ + count` adds the old value and the incremented value',
    lost: false,
  },
] as const;

export const typesOperatorsGenerated: readonly QuestionSource[] = [
  ...gen('avg', {
    family: 'java-integer-division',
    difficulty: 1,
    language: 'java',
    hints: ['Dividing two `int` values gives an `int`, whatever the variable it is assigned to.'],
    count: 7,
    exclude: INT_DIVISION_EXCLUDE,
    params: (r) => {
      const divisor = r.pick([2, 4, 5, 8]);
      const total = r.int(5, 60);
      if (total % divisor === 0) return undefined;
      return { names: r.pick(AVERAGE_NAMES), total, divisor };
    },
    render: ({ names: [a, b], total, divisor }) => {
      const truncated = idiv(total, divisor);
      const exact = total / divisor;
      return {
        code: program(`int ${a} = ${total};
int ${b} = ${divisor};
double average = ${a} / ${b};
System.out.println(average);
System.out.println((double) ${a} / ${b});`),
        output: `${jDouble(truncated)}\n${jDouble(exact)}`,
        why: `${c(`${a} / ${b}`)} divides two \`int\` values, so ${total} / ${divisor} is truncated to ${c(truncated)} before it is widened to \`double\` for the assignment, and prints ${c(jDouble(truncated))}. In the second line the cast applies to ${c(a)} first, so the division is done in \`double\`: ${c(jDouble(exact))}.`,
      };
    },
  }),
  ...gen('pct', {
    family: 'java-integer-division',
    difficulty: 1,
    language: 'java',
    hints: ['Integer division truncates, so the order of `*` and `/` matters.'],
    count: 6,
    exclude: INT_DIVISION_EXCLUDE,
    params: (r) => {
      const total = r.pick([3, 6, 7, 8, 9, 12, 15, 40]);
      return { names: r.pick(PERCENT_NAMES), part: r.int(1, total - 1), total };
    },
    render: ({ names: [a, b], part, total }) => {
      const percent = idiv(part * 100, total);
      return {
        code: program(`int ${a} = ${part};
int ${b} = ${total};
System.out.println(${a} / ${b} * 100);
System.out.println(${a} * 100 / ${b});`),
        output: `0\n${percent}`,
        why: `${c(`${a} / ${b}`)} is evaluated first and is integer division: ${part} / ${total} truncates to \`0\`, and \`0 * 100\` is \`0\`. Multiplying first keeps the information: ${part} * 100 = ${part * 100}, and ${part * 100} / ${total} truncates to ${c(percent)}.`,
      };
    },
  }),
  ...gen('neg', {
    family: 'java-integer-division',
    difficulty: 1,
    language: 'java',
    hints: [
      'Integer division truncates toward zero; the remainder takes the sign of the dividend.',
    ],
    count: 7,
    exclude: INT_DIVISION_EXCLUDE,
    params: (r) => {
      const a = r.int(5, 29);
      const b = r.int(2, 6);
      const m = r.int(2, 7);
      if (a % b === 0 || a % m === 0) return undefined;
      return { a, b, m };
    },
    render: ({ a, b, m }) => {
      const q = idiv(-a, b);
      const r1 = -a % m;
      const r2 = a % -m;
      return {
        code: program(`System.out.println(-${a} / ${b});
System.out.println(-${a} % ${m});
System.out.println(${a} % -${m});`),
        output: `${q}\n${r1}\n${r2}`,
        why: `Integer division truncates toward zero, not down: the exact quotient of -${a} / ${b} lies between ${q - 1} and ${q}, and Java keeps ${c(q)}, not ${c(q - 1)}. The remainder takes the sign of the dividend (the left operand): -${a} % ${m} is ${c(r1)}, and ${a} % -${m} is ${c(r2)}.`,
      };
    },
  }),
  ...gen('mul', {
    family: 'java-int-overflow-output',
    difficulty: 2,
    language: 'java',
    hints: [
      'The type of an expression depends on its operands, not on the variable it is assigned to.',
    ],
    count: 6,
    exclude: ['-2147483648', '500654080'],
    params: (r) => {
      const a = r.int(30, 90) * 1000;
      const b = r.int(30, 90) * 1000;
      if (a * b <= 2147483647) return undefined;
      const names = r.pick([
        ['rowsPerFile', 'files'],
        ['unitsPerPallet', 'pallets'],
        ['requestsPerHour', 'hours'],
        ['bytesPerRecord', 'records'],
      ] as const);
      return { a, b, names };
    },
    render: ({ a, b, names: [x, y] }) => {
      const wrapped = Math.imul(a, b);
      const exact = a * b;
      return {
        code: program(`int ${x} = ${a};
int ${y} = ${b};
long wrong = ${x} * ${y};
long right = (long) ${x} * ${y};
System.out.println(wrong);
System.out.println(right);`),
        output: `${wrapped}\n${exact}`,
        why: `Both operands of ${c(`${x} * ${y}`)} are \`int\`, so the product is computed in 32-bit arithmetic: ${exact} does not fit in an \`int\` (the maximum is 2147483647) and wraps to ${c(wrapped)}, which is then widened to \`long\`. Casting one operand to \`long\` first makes the multiplication itself \`long\`, which gives ${c(exact)}.`,
      };
    },
  }),
  ...gen('wrap', {
    family: 'java-int-overflow-output',
    difficulty: 2,
    language: 'java',
    hints: ['`int` arithmetic wraps around silently; it never throws and never widens on its own.'],
    count: 6,
    exclude: ['-2147483648', '500654080'],
    params: (r) => {
      const up = r.chance(0.5);
      const gap = r.int(0, 20);
      const step = gap + r.int(1, 40);
      return { up, gap, step, name: r.pick(['visits', 'counter', 'balance', 'ticks']) };
    },
    render: ({ up, gap, step, name }) => {
      const start = up ? 2147483647 - gap : -2147483648 + gap;
      const result = up ? (start + step) | 0 : (start - step) | 0;
      const startCode = up
        ? gap === 0
          ? 'Integer.MAX_VALUE'
          : `Integer.MAX_VALUE - ${gap}`
        : gap === 0
          ? 'Integer.MIN_VALUE'
          : `Integer.MIN_VALUE + ${gap}`;
      return {
        code: program(`int ${name} = ${startCode};
${name} ${up ? '+=' : '-='} ${step};
System.out.println(${name});`),
        output: String(result),
        why: up
          ? `${c(name)} starts at ${start}, ${gap === 0 ? 'the largest `int`' : `${gap} below the largest \`int\``}. Adding ${step} goes ${step - gap} past 2147483647, so the value wraps around to the negative end: 2147483647 + ${step - gap} wraps to ${c(result)}. No exception is thrown (\`Math.addExact\` would throw).`
          : `${c(name)} starts at ${start}, ${gap === 0 ? 'the smallest `int`' : `${gap} above the smallest \`int\``}. Subtracting ${step} goes ${step - gap} below -2147483648, so the value wraps around to the positive end: ${c(result)}. No exception is thrown (\`Math.subtractExact\` would throw).`,
      };
    },
  }),
  ...gen('cast', {
    family: 'java-narrowing-casts-output',
    difficulty: 3,
    language: 'java',
    hints: [
      'A cast from floating point to an integer type truncates toward zero; a cast between integer types keeps only the low-order bits.',
    ],
    count: 7,
    exclude: ['19 -3', '-56', '2147483647\n10000000000', '3 -2'],
    params: (r) => ({
      price: [r.int(1, 99), r.int(1, 99)] as const,
      refund: [r.int(0, 9), r.int(1, 99)] as const,
      status: r.int(129, 700),
      half: r.int(1, 6) * (r.chance(0.5) ? 1 : -1),
    }),
    render: ({ price, refund, status, half }) => {
      const pad = (n: number) => String(n).padStart(2, '0');
      const priceCode = `${price[0]}.${pad(price[1])}`;
      const refundCode = `-${refund[0]}.${pad(refund[1])}`;
      const byte = (status << 24) >> 24;
      const halfValue = half > 0 ? half + 0.5 : half - 0.5;
      const rounded = Math.floor(halfValue + 0.5);
      const refundInt = refund[0] === 0 ? 0 : -refund[0];
      return {
        code: program(`double price = ${priceCode};
double refund = ${refundCode};
int status = ${status};
System.out.println((int) price + " " + (int) refund);
System.out.println((byte) status);
System.out.println(Math.round(${halfValue}));`),
        output: `${price[0]} ${refundInt}\n${byte}\n${rounded}`,
        why: `Casting a \`double\` to \`int\` truncates toward zero: ${c(priceCode)} becomes ${c(price[0])} and ${c(refundCode)} becomes ${c(refundInt)} (not ${c(refundInt - 1)}). A \`byte\` keeps only the low 8 bits: ${status} is ${status % 256 === byte ? `${byte} after removing multiples of 256, which fits in a signed byte` : `${status % 256} in its low 8 bits, which as a signed byte is ${status % 256} - 256 = ${byte}`}. \`Math.round\` rounds halves up toward positive infinity, so ${c(halfValue)} becomes ${c(rounded)}.`,
      };
    },
  }),
  ...gen('plus', {
    family: 'java-char-string-concat',
    difficulty: 2,
    language: 'java',
    hints: [
      '`+` is evaluated from left to right, and it only means concatenation once a `String` is involved.',
    ],
    count: 7,
    exclude: ['3345', '195\nab', '67\nC\nC'],
    params: (r) => {
      const length = r.int(4, 5);
      const stringAt = r.int(1, 3);
      const operands: Operand[] = Array.from({ length }, (_, i): Operand =>
        i === stringAt
          ? { kind: 'string', value: r.pick(['3', '0', 'x', '-', '7']) }
          : { kind: 'int', value: r.int(1, 9) },
      );
      // Sometimes a char before the string: it is added as its code.
      if (r.chance(0.3) && stringAt >= 2)
        operands[0] = { kind: 'char', value: r.pick(['A', 'a', 'B']) };
      // Sometimes parentheses after the string: they are added as numbers first.
      const group = stringAt + 1 < length - 1 && r.chance(0.5) ? stringAt + 1 : -1;
      return { operands, group };
    },
    render: ({ operands, group }) => {
      const parts: string[] = [];
      const steps: string[] = [];
      let acc: { kind: 'int' | 'string'; value: string | number } | undefined;
      const add = (o: Operand, display: string) => {
        if (acc === undefined) {
          acc =
            o.kind === 'string'
              ? { kind: 'string', value: o.value }
              : { kind: 'int', value: o.kind === 'int' ? o.value : o.value.charCodeAt(0) };
          return;
        }
        if (acc.kind === 'string' || o.kind === 'string') {
          const right = o.kind === 'int' ? String(o.value) : o.value;
          const next = `${String(acc.value)}${right}`;
          if (acc.kind === 'int')
            steps.push(`${acc.value} + ${display} is the string ${c(`"${next}"`)}`);
          acc = { kind: 'string', value: next };
        } else {
          const right = o.kind === 'int' ? o.value : o.value.charCodeAt(0);
          const next = (acc.value as number) + right;
          steps.push(`${acc.value} + ${display} is ${next} (numbers are added)`);
          acc = { kind: 'int', value: next };
        }
      };
      for (let i = 0; i < operands.length; i++) {
        const o = operands[i]!;
        if (i === group) {
          const a = operands[i]!;
          const b = operands[i + 1]!;
          const sum = (a.kind === 'int' ? a.value : 0) + (b.kind === 'int' ? b.value : 0);
          parts.push(`(${operandCode(a)} + ${operandCode(b)})`);
          steps.push(
            `the parentheses add ${operandCode(a)} + ${operandCode(b)} as numbers first, giving ${sum}`,
          );
          add({ kind: 'int', value: sum }, String(sum));
          i++;
          continue;
        }
        parts.push(operandCode(o));
        add(o, o.kind === 'char' ? `'${o.value}' (code ${o.value.charCodeAt(0)})` : operandCode(o));
      }
      const output = String(acc!.value);
      const charNote =
        operands[0]!.kind === 'char' ? ' A `char` in arithmetic is its character code.' : '';
      return {
        code: program(`System.out.println(${parts.join(' + ')});`),
        output,
        why: `Java evaluates \`+\` from left to right: ${list(steps)}, and from then on every \`+\` appends to the string, giving ${c(output)}.${charNote}`,
        interesting: operands.findIndex((o) => o.kind === 'string') > 0,
      };
    },
  }),
  ...gen('char', {
    family: 'java-char-string-concat',
    difficulty: 2,
    language: 'java',
    hints: [
      'A `char` in arithmetic is a number (its character code); a cast turns a number back into a `char`.',
    ],
    count: 7,
    exclude: ['3345', '195\nab', '67\nC\nC'],
    params: (r) => {
      const upper = r.chance(0.5);
      const base = (upper ? 65 : 97) + r.int(0, 20);
      return {
        letter: String.fromCharCode(base),
        step: r.int(1, 4),
        name: r.pick(['grade', 'seat', 'row', 'initial', 'level']),
      };
    },
    render: ({ letter, step, name }) => {
      const code = letter.charCodeAt(0);
      const next = String.fromCharCode(code + step);
      return {
        code: program(`char ${name} = '${letter}';
System.out.println(${name} + ${step});
System.out.println("" + ${name} + ${step});
System.out.println((char) (${name} + ${step}));`),
        output: `${code + step}\n${letter}${step}\n${next}`,
        why: `${c(`${name} + ${step}`)} is arithmetic: the \`char\` is promoted to its code, ${code}, so it prints ${c(code + step)}. Starting with \`""\` makes the expression a \`String\`, so both operands are appended: ${c(`${letter}${step}`)}. Casting the sum back to \`char\` gives the character with code ${code + step}: ${c(next)}.`,
      };
    },
  }),
  ...gen('expr', {
    family: 'java-increment-operators',
    difficulty: 3,
    language: 'java',
    hints: [
      'Operands are evaluated from left to right. `x++` yields the old value, `++x` the new one.',
    ],
    count: 7,
    exclude: ['5', '3 4', '10 30 2'],
    params: (r) => {
      const terms: IncTerm[] = Array.from({ length: r.int(2, 3) }, () =>
        r.pick(['x++', '++x', 'x--', '--x', 'x'] as const),
      );
      if (terms.filter((t) => t !== 'x').length < 2) return undefined;
      const ops = terms.slice(1).map(() => r.pick(['+', '-'] as const));
      return { start: r.int(1, 9), terms, ops };
    },
    render: ({ start, terms, ops }) => {
      let x = start;
      const steps: string[] = [];
      const values = terms.map((t) => {
        if (t === 'x') {
          steps.push(`${c('x')} reads ${x}`);
          return x;
        }
        const delta = t.includes('++') ? 1 : -1;
        if (t.startsWith('x')) {
          const old = x;
          x += delta;
          steps.push(`${c(t)} yields ${old} and leaves x at ${x}`);
          return old;
        }
        x += delta;
        steps.push(`${c(t)} makes x ${x} and yields ${x}`);
        return x;
      });
      let y = values[0]!;
      ops.forEach((op, i) => {
        y = op === '+' ? y + values[i + 1]! : y - values[i + 1]!;
      });
      const expr = terms.map((t, i) => (i === 0 ? t : `${ops[i - 1]} ${t}`)).join(' ');
      const arithmetic = values
        .map((v, i) => (i === 0 ? String(v) : `${ops[i - 1]} ${v}`))
        .join(' ');
      return {
        code: program(`int x = ${start};
int y = ${expr};
System.out.println(x + " " + y);`),
        output: `${x} ${y}`,
        why: `The operands are evaluated from left to right: ${list(steps)}. So y = ${arithmetic} = ${y}, and x ends at ${x}.`,
      };
    },
  }),
  ...gen('self', {
    family: 'java-increment-operators',
    difficulty: 3,
    language: 'java',
    hints: ['In `count = count++`, the right-hand side is fully evaluated before the assignment.'],
    count: 6,
    exclude: ['5', '3 4', '10 30 2'],
    params: (r) => {
      const statements = r.sample(SELF_ASSIGN, r.int(2, 3));
      if (!statements.some((s) => s.lost)) return undefined;
      return { start: r.int(2, 9), statements };
    },
    render: ({ start, statements }) => {
      let n = start;
      const steps = statements.map((s) => {
        const before = n;
        n = s.apply(n);
        return `${s.note} (${before === n ? `stays ${n}` : `${before} becomes ${n}`})`;
      });
      return {
        code: program(`int count = ${start};
${statements.map((s) => s.code).join('\n')}
System.out.println(count);`),
        output: String(n),
        why: `${capitalize(list(steps))}. So it prints ${c(n)}.`,
      };
    },
  }),
  ...gen('index', {
    family: 'java-increment-operators',
    difficulty: 3,
    language: 'java',
    hints: ['`codes[i++]` reads at the old index; `codes[++i]` moves first.'],
    count: 6,
    exclude: ['5', '3 4', '10 30 2'],
    params: (r) => {
      const codes = distinctInts(r, 5, 1, 9).map((n) => n * 10 + r.int(0, 9));
      const start = r.int(0, 2);
      const exprs = Array.from({ length: 2 }, () =>
        r.pick(['i++', '++i', 'i', 'i--', '--i'] as const),
      );
      if (exprs.every((e) => e === 'i')) return undefined;
      let i = start;
      for (const e of exprs) {
        if (e === '++i') i++;
        if (e === '--i') i--;
        if (i < 0 || i > 4) return undefined;
        if (e === 'i++') i++;
        if (e === 'i--') i--;
      }
      return { codes, start, exprs };
    },
    render: ({ codes, start, exprs }) => {
      let i = start;
      const steps: string[] = [];
      const read = exprs.map((e) => {
        let index: number;
        if (e === '++i' || e === '--i') {
          i += e === '++i' ? 1 : -1;
          index = i;
          steps.push(`${c(`codes[${e}]`)} moves i to ${i} first and reads ${codes[index]}`);
        } else {
          index = i;
          if (e !== 'i') i += e === 'i++' ? 1 : -1;
          steps.push(
            e === 'i'
              ? `${c('codes[i]')} reads index ${index}: ${codes[index]}`
              : `${c(`codes[${e}]`)} reads index ${index} (${codes[index]}) and then moves i to ${i}`,
          );
        }
        return codes[index]!;
      });
      return {
        code: program(`int[] codes = {${codes.join(', ')}};
int i = ${start};
int a = codes[${exprs[0]}];
int b = codes[${exprs[1]}];
System.out.println(a + " " + b + " " + i);`),
        output: `${read[0]} ${read[1]} ${i}`,
        why: `${capitalize(list(steps))}. So a is ${read[0]}, b is ${read[1]} and i ends at ${i}.`,
      };
    },
  }),
];

// ================================================================ equality, null and control flow

const LOOP_NAMES = [
  ['amounts', 'total'],
  ['scores', 'sum'],
  ['readings', 'counted'],
  ['deposits', 'balance'],
] as const;

const SWITCH_LEVELS = ['GOLD', 'SILVER', 'BRONZE'] as const;

const CACHE_VALUES = [0, 42, 100, 127, 128, 200, 1000, -128, -129, -5, 500, 255] as const;

const STRING_COMPARISONS = [
  {
    code: 'a == b',
    result: true,
    note: '`b` is `"x" + "y"` with two literals: a constant expression, computed by the compiler and interned, so it is the same object as the literal',
  },
  {
    code: 'a == c',
    result: false,
    note: '`c` concatenates a non-final variable at run time, which creates a new `String` object',
  },
  {
    code: 'a == d',
    result: true,
    note: '`d` concatenates a `final` variable initialized with a literal: still a constant expression, so it is interned',
  },
  {
    code: 'a.equals(c)',
    result: true,
    note: '`equals` compares the characters, so the run-time copy is equal',
  },
  {
    code: 'a == c.intern()',
    result: true,
    note: '`intern()` returns the pooled instance, the same object as the literal',
  },
  {
    code: 'a == new String(a)',
    result: false,
    note: '`new String(...)` always creates a new object',
  },
] as const;

export const equalityControlGenerated: readonly QuestionSource[] = [
  ...gen('skip', {
    family: 'java-loops-basics',
    difficulty: 1,
    language: 'java',
    hints: ['`continue` skips to the next iteration; `break` leaves the loop.'],
    count: 7,
    exclude: ['13', 'attempt 10\n11', '2 1'],
    params: (r) => {
      const length = r.int(5, 7);
      const zeroAt = r.int(2, length - 2);
      const values = Array.from({ length }, (_, i) =>
        i === zeroAt ? 0 : r.chance(0.3) ? -r.int(1, 5) : r.int(1, 9),
      );
      if (!values.slice(0, zeroAt).some((v) => v < 0)) return undefined;
      if (!values.slice(zeroAt + 1).some((v) => v > 0)) return undefined;
      return { values, names: r.pick(LOOP_NAMES) };
    },
    render: ({ values, names: [arr, acc] }) => {
      const zeroAt = values.indexOf(0);
      const added = values.slice(0, zeroAt).filter((v) => v > 0);
      const skipped = values.slice(0, zeroAt).filter((v) => v < 0);
      const total = added.reduce((a, b) => a + b, 0);
      const never = values.slice(zeroAt + 1);
      return {
        code: program(`int[] ${arr} = {${values.join(', ')}};
int ${acc} = 0;
for (int value : ${arr}) {
    if (value < 0) continue;
    if (value == 0) break;
    ${acc} += value;
}
System.out.println(${acc});`),
        output: String(total),
        why: `${capitalize(list(skipped.map(String)))} ${skipped.length === 1 ? 'is' : 'are'} skipped by \`continue\`, and the \`0\` at index ${zeroAt} ends the loop with \`break\`, so ${list(never.map(String))} ${never.length === 1 ? 'is' : 'are'} never reached. Only ${list(added.map(String))} ${added.length === 1 ? 'is' : 'are'} added: ${added.length > 1 ? `${added.join(' + ')} = ` : ''}${c(total)}.`,
      };
    },
  }),
  ...gen('while', {
    family: 'java-loops-basics',
    difficulty: 1,
    language: 'java',
    hints: ['The `while` condition is checked before every iteration, including the first.'],
    count: 6,
    exclude: ['13', 'attempt 10\n11', '2 1'],
    params: (r) => {
      const step = r.int(2, 6);
      const start = r.int(step + 1, 30);
      return {
        start,
        step,
        strict: r.chance(0.5),
        names: r.pick([
          ['stock', 'orders'],
          ['budget', 'tickets'],
          ['fuel', 'trips'],
          ['minutes', 'slots'],
        ] as const),
      };
    },
    render: ({ start, step, strict, names: [left, count] }) => {
      let rest = start;
      let n = 0;
      while (strict ? rest > step : rest >= step) {
        rest -= step;
        n++;
      }
      const edge = rest === step && strict;
      return {
        code: program(`int ${left} = ${start};
int ${count} = 0;
while (${left} ${strict ? '>' : '>='} ${step}) {
    ${left} -= ${step};
    ${count}++;
}
System.out.println(${count} + " " + ${left});`),
        output: `${n} ${rest}`,
        why: `Each iteration takes ${step} from ${c(left)}: ${start} → ${Array.from({ length: n }, (_, i) => start - step * (i + 1)).join(' → ')}. The loop runs ${n} time${n === 1 ? '' : 's'}; then ${c(`${left} ${strict ? '>' : '>='} ${step}`)} is false for ${rest}${edge ? ` (with \`>\`, ${rest} is not greater than ${step}, so the last ${step} stays)` : ''}, so it prints ${c(`${n} ${rest}`)}.`,
      };
    },
  }),
  ...gen('do', {
    family: 'java-loops-basics',
    difficulty: 1,
    language: 'java',
    hints: ['A `do`/`while` loop checks its condition after the body.'],
    count: 6,
    exclude: ['13', 'attempt 10\n11', '2 1'],
    params: (r) => ({
      start: r.int(1, 12),
      limit: r.int(3, 10),
      step: r.int(2, 4),
      name: r.pick(['attempt', 'retry', 'page', 'round']),
    }),
    render: ({ start, limit, step, name }) => {
      const lines: string[] = [];
      let n = start;
      do {
        lines.push(`${name} ${n}`);
        n += step;
      } while (n < limit);
      if (lines.length > 4) return { code: '', output: '', why: '', interesting: false };
      const once = start >= limit;
      return {
        code: program(`int ${name} = ${start};
do {
    System.out.println("${name} " + ${name});
    ${name} += ${step};
} while (${name} < ${limit});
System.out.println(${name});`),
        output: [...lines, String(n)].join('\n'),
        why: once
          ? `The body of a \`do\`/\`while\` loop runs before the condition is checked, so it prints ${c(`${name} ${start}`)} even though ${start} is not below ${limit}. Then ${c(name)} is ${n}, the condition ${c(`${n} < ${limit}`)} is false, and the loop ends.`
          : `The body runs first, then the condition is checked: it prints ${list(lines.map((l) => c(l)))}, adding ${step} each time. After the last iteration ${c(name)} is ${n}, ${c(`${n} < ${limit}`)} is false, and ${c(n)} is printed.`,
      };
    },
  }),
  ...gen('fall', {
    family: 'java-switch-fallthrough',
    difficulty: 2,
    language: 'java',
    hints: ['Without `break`, execution falls through into the next case, even `default`.'],
    count: 8,
    exclude: ['7', '10', 'other\nok'],
    params: (r) => {
      const amounts = distinctInts(r, 3, 1, 20);
      const breaks = [r.chance(0.35), r.chance(0.35), r.chance(0.35)];
      const defaultFirst = r.chance(0.35);
      return {
        level: r.pick([...SWITCH_LEVELS, 'BASIC'] as const),
        amounts,
        breaks,
        defaultFirst,
        defaultBreak: r.chance(0.3),
        defaultAmount: r.int(1, 3),
      };
    },
    render: ({ level, amounts, breaks, defaultFirst, defaultBreak, defaultAmount }) => {
      interface Entry {
        readonly label: string;
        readonly amount: number;
        readonly brk: boolean;
      }
      const cases: Entry[] = SWITCH_LEVELS.map((l, i) => ({
        label: l,
        amount: amounts[i]!,
        brk: breaks[i]!,
      }));
      const dflt: Entry = { label: 'default', amount: defaultAmount, brk: defaultBreak };
      const entries = defaultFirst ? [dflt, ...cases] : [...cases, dflt];
      // The last entry never needs a break.
      const last = entries.length - 1;
      const startAt =
        entries.findIndex((e) => e.label === level) >= 0
          ? entries.findIndex((e) => e.label === level)
          : entries.findIndex((e) => e.label === 'default');
      let discount = 0;
      const ran: Entry[] = [];
      for (let i = startAt; i <= last; i++) {
        const e = entries[i]!;
        discount += e.amount;
        ran.push(e);
        if (e.brk && i < last) break;
      }
      const lines = entries.flatMap((e, i) => [
        e.label === 'default' ? '    default:' : `    case "${e.label}":`,
        `        discount += ${e.amount};`,
        ...(e.brk && i < last ? ['        break;'] : []),
      ]);
      const stoppedBy = ran[ran.length - 1]!;
      const stopIndex = entries.indexOf(stoppedBy);
      const how =
        stopIndex === last
          ? 'the end of the `switch`'
          : `the \`break\` in ${stoppedBy.label === 'default' ? '`default`' : c(`case "${stoppedBy.label}"`)}`;
      const start =
        level === entries[startAt]!.label
          ? `Execution jumps to ${c(`case "${level}"`)}`
          : `No case matches ${c(`"${level}"`)}, so execution jumps to \`default\`${defaultFirst ? ' (its position does not matter for matching)' : ''}`;
      return {
        code: program(`String level = "${level}";
int discount = 0;
switch (level) {
${lines.join('\n')}
}
System.out.println(discount);`),
        output: String(discount),
        why: `${start} and runs every statement until ${how}: ${ran.map((e) => e.amount).join(' + ')} = ${c(discount)}.`,
        interesting: ran.length >= 2,
      };
    },
  }),
  ...gen('eval', {
    family: 'java-short-circuit',
    difficulty: 2,
    language: 'java',
    hints: [
      '`&&` and `||` skip the right operand when the left one decides the result; `&` and `|` always evaluate both.',
    ],
    count: 8,
    exclude: ['check a\ncheck c\neither', 'check stock\ncheck credit\nfalse', 'no coupon'],
    params: (r) => ({
      first: r.pick(['&&', '||', '&', '|'] as const),
      second: [r.pick(['&&', '||'] as const), r.pick(['&&', '||'] as const)] as const,
      values: Array.from({ length: 5 }, () => r.chance(0.5)),
    }),
    render: ({ first, second, values }) => {
      const names = ['a', 'b', 'c', 'd', 'e'];
      const lines: string[] = [];
      const call = (i: number) => `check("${names[i]}", ${values[i]})`;
      const evaluate = (i: number) => {
        lines.push(`check ${names[i]}`);
        return values[i]!;
      };
      const skipped: string[] = [];
      // Statement 1: a OP b.
      const a = evaluate(0);
      let r1: boolean;
      if (first === '&' || first === '|') {
        const b = evaluate(1);
        r1 = first === '&' ? a && b : a || b;
      } else if ((first === '&&' && !a) || (first === '||' && a)) {
        skipped.push('b');
        r1 = a;
      } else {
        r1 = evaluate(1);
      }
      // Statement 2: c OP d OP e, with && binding tighter than ||.
      const [op1, op2] = second;
      const and = (x: () => boolean, y: () => boolean, ySkip: string[]) => {
        if (!x()) {
          skipped.push(...ySkip);
          return false;
        }
        return y();
      };
      const or = (x: () => boolean, y: () => boolean, ySkip: string[]) => {
        if (x()) {
          skipped.push(...ySkip);
          return true;
        }
        return y();
      };
      const c2 = () => evaluate(2);
      const d2 = () => evaluate(3);
      const e2 = () => evaluate(4);
      let r2: boolean;
      if (op1 === op2) {
        const combine = op1 === '&&' ? and : or;
        r2 = combine(() => combine(c2, d2, ['d']), e2, ['e']);
      } else if (op1 === '||') {
        // c || (d && e)
        r2 = or(c2, () => and(d2, e2, ['e']), ['d', 'e']);
      } else {
        // (c && d) || e
        r2 = or(() => and(c2, d2, ['d']), e2, ['e']);
      }
      const output = [...lines, `${r1} ${r2}`].join('\n');
      const mixed = op1 !== op2;
      const firstNote =
        first === '&' || first === '|'
          ? `\`${first}\` is not short-circuiting, so ${c('b')} is checked whatever ${c('a')} returns`
          : skipped.includes('b')
            ? `${c('a')} is ${a}, which already decides ${c(first)}, so ${c('b')} is skipped`
            : `${c('a')} is ${a}, which does not decide ${c(first)}, so ${c('b')} is checked`;
      const secondSkipped = skipped.filter((s) => s !== 'b');
      const secondNote = `in the second line ${mixed ? `\`&&\` binds tighter than \`||\`, so it means ${op1 === '||' ? c('c || (d && e)') : c('(c && d) || e')}, and ` : ''}${secondSkipped.length ? `${list(secondSkipped.map((s) => c(s)))} ${secondSkipped.length === 1 ? 'is' : 'are'} never checked because the result is already decided` : 'every operand is needed'}`;
      return {
        code: program(
          `boolean first = ${call(0)} ${first} ${call(1)};
boolean second = ${call(2)} ${op1} ${call(3)} ${op2} ${call(4)};
System.out.println(first + " " + second);`,
          {
            members: `static boolean check(String name, boolean result) {
    System.out.println("check " + name);
    return result;
}`,
          },
        ),
        output,
        why: `${capitalize(firstNote)}. ${capitalize(secondNote)}. The results are ${c(r1)} and ${c(r2)}.`,
        interesting: skipped.length > 0,
      };
    },
  }),
  ...gen('cache', {
    family: 'java-integer-cache-output',
    difficulty: 3,
    language: 'java',
    hints: [
      'Wrapper objects are compared by identity with `==`. Autoboxing small values reuses cached objects; `equals` also checks the wrapper type.',
    ],
    count: 7,
    exclude: ['true false', 'true', 'false\ntrue\ntrue'],
    params: (r) => {
      const values = r.sample(CACHE_VALUES, 4);
      const inRange = values.filter((v) => v >= -128 && v <= 127);
      if (inRange.length === 0 || inRange.length === 4) return undefined;
      return { values };
    },
    render: ({ values }) => {
      const cached = (v: number) => v >= -128 && v <= 127;
      const same = values.filter(cached);
      const different = values.filter((v) => !cached(v));
      return {
        code: program(`int[] values = {${values.join(', ')}};
for (int v : values) {
    Integer a = v;
    Integer b = v;
    System.out.println(v + ": " + (a == b) + " " + a.equals(b));
}`),
        output: values.map((v) => `${v}: ${cached(v)} true`).join('\n'),
        why: `Autoboxing calls \`Integer.valueOf\`, which returns cached objects for -128 to 127. For ${list(same.map(String))} both boxes are the same cached object, so \`==\` is \`true\`; for ${list(different.map(String))} each boxing creates a new object, so \`==\` compares two different references and is \`false\`. \`equals\` compares the values and is always \`true\`.`,
      };
    },
  }),
  ...gen('pool', {
    family: 'java-string-equality-output',
    difficulty: 3,
    language: 'java',
    hints: [
      'String literals and compile-time constant expressions are interned; strings built at run time are new objects.',
    ],
    count: 6,
    exclude: ['true false true', 'false\ntrue', 'true'],
    params: (r) => {
      const picked = r.sample(STRING_COMPARISONS, 4);
      if (!picked.some((p) => !p.result)) return undefined;
      return {
        picked,
        words: r.pick([
          ['or', 'der'],
          ['in', 'voice'],
          ['pay', 'ment'],
          ['cart', 'item'],
          ['ship', 'ping'],
        ] as const),
      };
    },
    render: ({ picked, words: [x, y] }) => {
      const code = program(`String a = "${x}${y}";
String b = "${x}" + "${y}";
String p = "${x}";
String c = p + "${y}";
final String q = "${x}";
String d = q + "${y}";
System.out.println(${picked.map((p) => `(${p.code.replace(/"x"/g, `"${x}"`)})`).join(' + " " + ')});`);
      return {
        code,
        output: picked.map((p) => String(p.result)).join(' '),
        why: `${picked.map((p) => `${c(p.code)} is ${c(p.result)}: ${p.note.replace('"x" + "y"', `"${x}" + "${y}"`)}`).join('. ')}.`,
      };
    },
  }),
  ...gen('label', {
    family: 'java-labeled-break-output',
    difficulty: 4,
    language: 'java',
    hints: [
      'A plain `break` leaves only the innermost loop (or `switch`). A labeled `break` or `continue` names the loop it acts on.',
    ],
    count: 7,
    exclude: ['10', '3', '110'],
    params: (r) => {
      const shelves = Array.from({ length: r.int(2, 3) }, () =>
        Array.from({ length: r.int(2, 3) }, () => r.int(1, 9)),
      );
      const zeroShelf = r.int(0, shelves.length - 2);
      const row = shelves[zeroShelf]!;
      row[r.int(0, row.length - 1)] = 0;
      return {
        shelves,
        mode: r.pick(['break', 'break shelves', 'continue shelves'] as const),
        bonus: r.pick([10, 100]),
      };
    },
    render: ({ shelves, mode, bonus }) => {
      let counted = 0;
      const notes: string[] = [];
      outer: for (const [s, shelf] of shelves.entries()) {
        const added: number[] = [];
        let stopped = false;
        for (const box of shelf) {
          if (box === 0) {
            if (mode === 'break') {
              notes.push(
                `shelf ${s + 1} adds ${added.length ? added.join(' + ') : 'nothing'} before the \`0\` leaves the inner loop, then ${bonus}`,
              );
              stopped = true;
              break;
            }
            if (mode === 'break shelves') {
              notes.push(
                `shelf ${s + 1} adds ${added.length ? added.join(' + ') : 'nothing'}, then the \`0\` ends both loops (the ${c(`counted += ${bonus}`)} is skipped too)`,
              );
              break outer;
            }
            notes.push(
              `shelf ${s + 1} adds ${added.length ? added.join(' + ') : 'nothing'}, then the \`0\` jumps to the next shelf, skipping the ${c(`counted += ${bonus}`)}`,
            );
            continue outer;
          }
          counted += box;
          added.push(box);
        }
        counted += bonus;
        if (!stopped) notes.push(`shelf ${s + 1} adds ${added.join(' + ')} and then ${bonus}`);
      }
      const shelfCode = `{${shelves.map((s) => `{${s.join(', ')}}`).join(', ')}}`;
      const jump = mode === 'break' ? 'break;' : `${mode};`;
      return {
        code: program(`int[][] shelves = ${shelfCode};
int counted = 0;
${mode === 'break' ? '' : 'shelves:\n'}for (int[] shelf : shelves) {
    for (int box : shelf) {
        if (box == 0) ${jump}
        counted += box;
    }
    counted += ${bonus};
}
System.out.println(counted);`).replace(/\n\s*\n/g, '\n'),
        output: String(counted),
        why: `${mode === 'break' ? 'A plain `break` leaves only the inner loop' : mode === 'break shelves' ? '`break shelves` leaves the outer loop labeled `shelves`' : '`continue shelves` jumps to the next iteration of the outer loop'}: ${list(notes)}. Total: ${c(counted)}.`,
      };
    },
  }),
];

// ================================================================ strings, StringBuilder and arrays

interface StringOp {
  readonly code: string;
  readonly apply: (s: string) => string;
}

const stringOps = (r: Rng, s: string): StringOp => {
  const kind = r.pick(['upper', 'concat', 'replace', 'substring', 'repeat'] as const);
  switch (kind) {
    case 'upper':
      return { code: 'toUpperCase()', apply: (x) => x.toUpperCase() };
    case 'concat': {
      const suffix = `-${r.int(1, 99)}`;
      return { code: `concat("${suffix}")`, apply: (x) => x + suffix };
    }
    case 'replace': {
      const from = r.pick([...new Set(s.replace(/[^a-z]/g, ''))]) ?? 'o';
      const to = r.pick(['0', '*', '_', 'x'] as const);
      return { code: `replace('${from}', '${to}')`, apply: (x) => x.split(from).join(to) };
    }
    case 'substring': {
      const k = r.int(1, 2);
      return { code: `substring(${k})`, apply: (x) => x.slice(k) };
    }
    case 'repeat':
      return { code: 'repeat(2)', apply: (x) => x.repeat(2) };
  }
};

const SEPARATED = (r: Rng): string =>
  r.pick([
    () =>
      `${r.pick(['INV', 'ORD', 'SKU', 'REF'])}-${r.int(2019, 2026)}-${String(r.int(1, 999)).padStart(4, '0')}`,
    () =>
      `${r.pick(['ada', 'linus', 'grace', 'alan', 'barbara'])}@${r.pick(['example', 'shop', 'mail'])}.${r.pick(['com', 'org', 'dev'])}`,
    () =>
      `${r.pick(['docs', 'src', 'img'])}/${r.pick(['2026', 'main', 'old'])}/${r.pick(['report', 'logo', 'notes'])}.${r.pick(['pdf', 'png', 'txt'])}`,
    () =>
      `${r.pick(['user', 'role', 'team'])}:${r.pick(['admin', 'guest', 'dev'])}:${r.int(1, 99)}`,
  ])();

interface StringExpr {
  readonly code: string;
  readonly value: string;
  readonly note: string;
}

const stringExprs = (r: Rng, s: string): StringExpr[] => {
  const seps = [...s].filter((ch) => !/[a-z0-9]/i.test(ch));
  const first = seps[0]!;
  const last = seps[seps.length - 1]!;
  const i = s.indexOf(first);
  const j = s.lastIndexOf(last);
  const from = r.int(0, s.length - 3);
  const to = r.int(from + 1, Math.min(s.length, from + 5));
  const k = r.int(0, s.length - 1);
  const second = s.indexOf(first, i + 1);
  const word = s.slice(0, i);
  const exprs: StringExpr[] = [
    {
      code: `s.indexOf('${first}')`,
      value: String(i),
      note: `the first ${c(`'${first}'`)} is at index ${i} (indexes start at 0)`,
    },
    {
      code: `s.lastIndexOf('${last}')`,
      value: String(j),
      note: `the last ${c(`'${last}'`)} is at index ${j}`,
    },
    {
      code: `s.substring(0, s.indexOf('${first}'))`,
      value: word,
      note: `${c(`substring(0, ${i})`)} stops before index ${i}: ${c(word)}`,
    },
    {
      code: `s.substring(s.lastIndexOf('${last}') + 1)`,
      value: s.slice(j + 1),
      note: `${c(`substring(${j + 1})`)} runs to the end: ${c(s.slice(j + 1))}`,
    },
    {
      code: `s.substring(${from}, ${to})`,
      value: s.slice(from, to),
      note: `${c(`substring(${from}, ${to})`)} takes indexes ${from} to ${to - 1} (the end index is excluded): ${c(s.slice(from, to))}`,
    },
    {
      code: `s.charAt(${k})`,
      value: s.charAt(k),
      note: `${c(`charAt(${k})`)} is ${c(`'${s.charAt(k)}'`)}`,
    },
    {
      code: 's.indexOf("#")',
      value: '-1',
      note: 'there is no `#`, so `indexOf` returns `-1` (no exception)',
    },
    { code: 's.length()', value: String(s.length), note: `the string has ${s.length} characters` },
    ...(second > 0
      ? [
          {
            code: `s.indexOf('${first}', ${i + 1})`,
            value: String(second),
            note: `searching from index ${i + 1} finds the next ${c(`'${first}'`)} at ${second}`,
          },
        ]
      : []),
  ];
  return r.sample(exprs, 3);
};

const WHITESPACE = [
  { code: '""', blank: true, empty: true, note: 'the empty string is both blank and empty' },
  { code: '"  "', blank: true, empty: false, note: 'spaces are blank but not empty' },
  { code: '"\\t"', blank: true, empty: false, note: 'a tab is whitespace, so blank but not empty' },
  { code: '" x "', blank: false, empty: false, note: '`" x "` has a non-space character' },
] as const;

interface BuilderStep {
  readonly code: string;
  readonly after: string;
}

const builderSteps = (r: Rng, start: string): BuilderStep[] => {
  let s = start;
  const steps: BuilderStep[] = [];
  const count = r.int(3, 4);
  while (steps.length < count) {
    const kind = r.pick([
      'append',
      'appendInt',
      'insert',
      'reverse',
      'deleteCharAt',
      'replace',
      'delete',
    ] as const);
    if (kind === 'reverse' && steps.some((st) => st.code === 'reverse()')) continue;
    let code: string;
    switch (kind) {
      case 'append': {
        const t = r.pick([': ', '!', '-ok', ' #']);
        s += t;
        code = `append("${t}")`;
        break;
      }
      case 'appendInt': {
        const n = r.int(1, 99);
        s += String(n);
        code = `append(${n})`;
        break;
      }
      case 'insert': {
        const at = r.chance(0.5) ? 0 : r.int(1, s.length);
        const t = r.pick(['[', '<', 'x', '#']);
        s = s.slice(0, at) + t + s.slice(at);
        code = `insert(${at}, "${t}")`;
        break;
      }
      case 'reverse':
        s = [...s].reverse().join('');
        code = 'reverse()';
        break;
      case 'deleteCharAt': {
        const at = r.int(0, s.length - 1);
        s = s.slice(0, at) + s.slice(at + 1);
        code = `deleteCharAt(${at})`;
        break;
      }
      case 'replace': {
        const from = r.int(0, s.length - 2);
        const to = r.int(from + 1, Math.min(s.length, from + 3));
        const t = r.pick(['_', 'AB', '-']);
        s = s.slice(0, from) + t + s.slice(to);
        code = `replace(${from}, ${to}, "${t}")`;
        break;
      }
      case 'delete': {
        const from = r.int(0, s.length - 2);
        const to = r.int(from + 1, Math.min(s.length, from + 3));
        s = s.slice(0, from) + s.slice(to);
        code = `delete(${from}, ${to})`;
        break;
      }
    }
    steps.push({ code, after: s });
  }
  return steps;
};

const ARRAY_NAMES = ['prices', 'stock', 'scores', 'limits'] as const;

/** `Arrays.binarySearch` on a sorted `int[]`, exactly as the JDK implements it. */
const binarySearch = (a: readonly number[], key: number): number => {
  let low = 0;
  let high = a.length - 1;
  while (low <= high) {
    const mid = (low + high) >>> 1;
    const v = a[mid]!;
    if (v < key) low = mid + 1;
    else if (v > key) high = mid - 1;
    else return mid;
  }
  return -(low + 1);
};

/** `String.split` with limit 0: Java drops trailing empty strings. */
const javaSplit = (s: string, sep: string): string[] => {
  const parts = s.split(sep);
  while (parts.length && parts[parts.length - 1] === '') parts.pop();
  return parts;
};

export const stringsArraysGenerated: readonly QuestionSource[] = [
  ...gen('chain', {
    family: 'java-string-immutability',
    difficulty: 1,
    language: 'java',
    hints: ['String methods return a new string; the original never changes.'],
    count: 7,
    exclude: ['eur', 'order\norder-42', '[ ab-12 ]\n[AB12]'],
    params: (r) => {
      const start = r.pick(['order', 'invoice', 'report', 'cart', 'promo', 'ticket']);
      const assigned = [r.chance(0.5), r.chance(0.5), r.chance(0.5)];
      if (assigned.every(Boolean) || !assigned.some(Boolean)) return undefined;
      let s = start;
      const steps = assigned.map((assign) => {
        const op = stringOps(r, s);
        const result = op.apply(s);
        const before = s;
        if (assign) s = result;
        return { op, assign, before, result };
      });
      if (steps.some((st) => st.result === st.before)) return undefined;
      return { start, steps, name: r.pick(['code', 'label', 'text', 'name']) };
    },
    render: ({ start, steps, name }) => {
      const final = steps.reduce((s, st) => (st.assign ? st.result : s), start);
      const notes = steps.map((st) =>
        st.assign
          ? `${c(`${name} = ${name}.${st.op.code}`)} makes ${c(name)} refer to the new string ${c(st.result)}`
          : `${c(`${name}.${st.op.code}`)} returns ${c(st.result)}, which is thrown away`,
      );
      return {
        code: program(`String ${name} = "${start}";
${steps.map((st) => (st.assign ? `${name} = ${name}.${st.op.code};` : `${name}.${st.op.code};`)).join('\n')}
System.out.println(${name});`),
        output: final,
        why: `Strings are immutable, so a method call only matters if its result is kept: ${list(notes)}. So it prints ${c(final)}.`,
      };
    },
  }),
  ...gen('find', {
    family: 'java-string-methods',
    difficulty: 2,
    language: 'java',
    hints: ['Indexes start at 0, and the end index of `substring` is excluded.'],
    count: 8,
    exclude: ['2024\n0042', 'ada\n-1\ntrue', 'id | name | total\n-----\ntrue false'],
    params: (r) => {
      const s = SEPARATED(r);
      return { s, exprs: stringExprs(r, s) };
    },
    render: ({ s, exprs }) => ({
      code: program(`String s = "${s}";
${exprs.map((e) => `System.out.println(${e.code});`).join('\n')}`),
      output: exprs.map((e) => e.value).join('\n'),
      why: `${capitalize(exprs.map((e) => `${c(e.code)}: ${e.note}`).join('. '))}.`,
      interesting: exprs.every((e) => e.value !== ''),
    }),
  }),
  ...gen('join', {
    family: 'java-string-methods',
    difficulty: 2,
    language: 'java',
    hints: ['`isBlank` ignores whitespace; `isEmpty` only checks for zero length.'],
    count: 6,
    exclude: ['2024\n0042', 'ada\n-1\ntrue', 'id | name | total\n-----\ntrue false'],
    params: (r) => ({
      sep: r.pick([' | ', ', ', '/', ' - ', ';']),
      items: r.sample(['id', 'name', 'total', 'city', 'email', 'status', 'date'], r.int(2, 4)),
      ch: r.pick(['-', '=', '*', 'ab']),
      times: r.int(0, 4),
      ws: r.pick(WHITESPACE),
    }),
    render: ({ sep, items, ch, times, ws }) => ({
      code: program(
        `System.out.println(String.join("${sep}", List.of(${items.map((i) => `"${i}"`).join(', ')})));
System.out.println("${ch}".repeat(${times}));
System.out.println(${ws.code}.isBlank() + " " + ${ws.code}.isEmpty());`,
        { imports: ['java.util.List'] },
      ),
      output: `${items.join(sep)}\n${ch.repeat(times)}\n${ws.blank} ${ws.empty}`,
      why: `\`String.join\` puts ${c(`"${sep}"`)} between the items only, not at the ends. ${times === 0 ? `\`repeat(0)\` gives the empty string, so the second line is empty` : `${c(`"${ch}".repeat(${times})`)} is ${c(ch.repeat(times))}`}. And ${ws.note}: ${c(`${ws.blank} ${ws.empty}`)}.`,
    }),
  }),
  ...gen('ops', {
    family: 'java-stringbuilder',
    difficulty: 2,
    language: 'java',
    hints: [
      '`StringBuilder` methods change the builder itself and return it, so calls can be chained.',
    ],
    count: 8,
    exclude: ['[total: 42]\n11', '1,2,3\n3,2,1', 'false\ntrue\ntrue'],
    params: (r) => {
      const start = r.pick(['total', 'order', 'sum', 'item', 'cart']);
      return { start, steps: builderSteps(r, start) };
    },
    render: ({ start, steps }) => {
      const final = steps[steps.length - 1]!.after;
      return {
        code: program(`StringBuilder sb = new StringBuilder("${start}");
sb.${steps.map((s) => s.code).join('.')};
System.out.println(sb);
System.out.println(sb.length());`),
        output: `${final}\n${final.length}`,
        why: `Each call changes the same builder, from left to right: ${steps.map((s) => `${c(s.code)} gives ${c(s.after)}`).join(', ')}. The final text has ${final.length} characters.`,
      };
    },
  }),
  ...gen('csv', {
    family: 'java-stringbuilder',
    difficulty: 2,
    language: 'java',
    hints: ['`reverse()` reverses the characters in place and returns the same builder.'],
    count: 6,
    exclude: ['[total: 42]\n11', '1,2,3\n3,2,1', 'false\ntrue\ntrue'],
    params: (r) => {
      const from = r.int(7, 12);
      return { from, to: from + r.int(2, 3), sep: r.pick([',', ';', '|']) };
    },
    render: ({ from, to, sep }) => {
      const csv = Array.from({ length: to - from + 1 }, (_, i) => String(from + i)).join(sep);
      const reversed = [...csv].reverse().join('');
      return {
        code: program(`StringBuilder csv = new StringBuilder();
for (int i = ${from}; i <= ${to}; i++) {
    csv.append(i).append('${sep}');
}
csv.setLength(csv.length() - 1);
System.out.println(csv);
System.out.println(csv.reverse());
System.out.println(csv);`),
        output: `${csv}\n${reversed}\n${reversed}`,
        why: `The loop appends each number followed by ${c(`'${sep}'`)}, and \`setLength\` cuts off the last separator: ${c(csv)}. \`reverse()\` reverses characters, not numbers, so two-digit numbers come out backwards: ${c(reversed)}. It changes the builder itself, so the last line prints the reversed text again.`,
        interesting: to >= 10,
      };
    },
  }),
  ...gen('copy', {
    family: 'java-array-basics',
    difficulty: 1,
    language: 'java',
    hints: [
      'Assigning an array copies the reference; `clone` and `Arrays.copyOf` create a new array.',
    ],
    count: 7,
    exclude: ['[0, 0, 0]\n[null, null]\nfalse', '99 3', '152'],
    params: (r) => {
      const length = r.int(3, 4);
      const values = distinctInts(r, length, 1, 9).map((n) => n * 10);
      const how = r.pick(['alias', 'clone', 'copyOf'] as const);
      const newLength = how === 'copyOf' ? r.int(2, length + 2) : length;
      const index = r.int(0, Math.min(length, newLength) - 1);
      return { values, how, newLength, index, name: r.pick(ARRAY_NAMES) };
    },
    render: ({ values, how, newLength, index, name }) => {
      const shared = how === 'alias';
      const source =
        how === 'alias'
          ? name
          : how === 'clone'
            ? `${name}.clone()`
            : `Arrays.copyOf(${name}, ${newLength})`;
      const original = shared ? 99 : values[index]!;
      return {
        code: program(
          `int[] ${name} = {${values.join(', ')}};
int[] copy = ${source};
copy[${index}] = 99;
System.out.println(${name}[${index}] + " " + ${name}.length + " " + copy.length);`,
          how === 'copyOf' ? { imports: ['java.util.Arrays'] } : {},
        ),
        output: `${original} ${values.length} ${newLength}`,
        why: shared
          ? `${c(`int[] copy = ${name}`)} copies only the reference, so both variables point to the same array and ${c(`copy[${index}] = 99`)} also changes ${c(`${name}[${index}]`)}. Both have length ${values.length}.`
          : `${c(source)} creates a new array, so ${c(`copy[${index}] = 99`)} leaves ${c(`${name}[${index}]`)} at ${values[index]}.${how === 'copyOf' ? ` \`Arrays.copyOf\` gives the new array length ${newLength}${newLength > values.length ? ', padding with zeros' : newLength < values.length ? ', dropping the elements at the end' : ''}.` : ' A clone has the same length.'}`,
        interesting: how !== 'copyOf' || newLength !== values.length,
      };
    },
  }),
  ...gen('digits', {
    family: 'java-array-basics',
    difficulty: 1,
    language: 'java',
    hints: ['Follow the loop index: which element is read first?'],
    count: 6,
    exclude: ['[0, 0, 0]\n[null, null]\nfalse', '99 3', '152'],
    params: (r) => ({
      digits: Array.from({ length: r.int(3, 4) }, () => r.int(1, 9)),
      backward: r.chance(0.6),
      name: r.pick(['quantities', 'digits', 'codes']),
    }),
    render: ({ digits, backward, name }) => {
      const order = backward ? [...digits].reverse() : digits;
      const result = Number(order.join(''));
      const loop = backward
        ? `for (int i = ${name}.length - 1; i >= 0; i--) {`
        : `for (int i = 0; i < ${name}.length; i++) {`;
      return {
        code: program(`int[] ${name} = {${digits.join(', ')}};
int sum = 0;
${loop}
    sum = sum * 10 + ${name}[i];
}
System.out.println(sum);`),
        output: String(result),
        why: `\`sum * 10 + ...\` appends each element as a new last digit. The loop reads the elements ${backward ? 'from the last index down to 0' : 'from index 0 up'}, so the digits come in the order ${order.join(', ')}: ${c(result)}.`,
        interesting: new Set(digits).size > 1 && (!backward || digits.join('') !== order.join('')),
      };
    },
  }),
  ...gen('clone', {
    family: 'java-multidimensional-arrays',
    difficulty: 4,
    language: 'java',
    hints: ['`clone()` on a 2D array copies only the outer array; the rows are shared.'],
    count: 7,
    exclude: ['3 2\ntrue\n0', '9 3', 'false\ntrue\n[[1, 2], [3]]'],
    params: (r) => {
      const cols = r.int(2, 3);
      const grid = [0, 1].map(() => Array.from({ length: cols }, () => r.int(1, 8)));
      return {
        grid,
        cell: [r.int(0, 1), r.int(0, cols - 1)] as const,
        row: r.int(0, 1),
        value: 9,
        fill: r.int(5, 7),
        rowFirst: r.chance(0.4),
      };
    },
    render: ({ grid, cell: [cr, cc], row, value, fill, rowFirst }) => {
      const original = grid.map((g) => [...g]);
      const copy = [...original];
      const setCell = () => {
        copy[cr]![cc] = value;
      };
      const replaceRow = () => {
        copy[row] = original[row]!.map(() => fill);
      };
      if (rowFirst) {
        replaceRow();
        setCell();
      } else {
        setCell();
        replaceRow();
      }
      const newRow = `new int[] {${grid[row]!.map(() => fill).join(', ')}}`;
      const cellLine = `copy[${cr}][${cc}] = ${value}`;
      const rowLine = `copy[${row}] = ${newRow}`;
      const sharedHit = original[cr]![cc] === value;
      const lines = [
        `${original[cr]![cc]} ${copy[cr]![cc]}`,
        ...(row === cr ? [] : [`${original[row]![0]} ${copy[row]![0]}`]),
      ];
      const prints = [
        `System.out.println(grid[${cr}][${cc}] + " " + copy[${cr}][${cc}]);`,
        ...(row === cr ? [] : [`System.out.println(grid[${row}][0] + " " + copy[${row}][0]);`]),
      ];
      const cellNote =
        rowFirst && cr === row
          ? `${c(cellLine)} runs after row ${row} of the copy was replaced, so it changes the new row, not the shared one`
          : `${c(cellLine)} writes into row ${cr}, which both arrays share, so ${c(`grid[${cr}][${cc}]`)} becomes ${value}`;
      return {
        code: program(`int[][] grid = {${grid.map((g) => `{${g.join(', ')}}`).join(', ')}};
int[][] copy = grid.clone();
${rowFirst ? `${rowLine};\n${cellLine};` : `${cellLine};\n${rowLine};`}
${prints.join('\n')}`),
        output: lines.join('\n'),
        why: `\`grid.clone()\` copies the outer array only: both arrays start with the same row objects. ${capitalize(cellNote)}. ${c(rowLine)} puts a new row into the copy only, so ${c(`grid[${row}]`)} keeps its row${!rowFirst && cr === row ? ` (including the ${value} written just before)` : ''}. So it prints ${list(lines.map((l) => c(l)))}.`,
        interesting: sharedHit || (rowFirst && cr === row),
      };
    },
  }),
  ...gen('split', {
    family: 'java-split-pitfalls-output',
    difficulty: 4,
    language: 'java',
    hints: ['`split` drops trailing empty strings unless you pass a negative limit.'],
    count: 7,
    exclude: ['0', '3\n5', '3\n2'],
    params: (r) => {
      const tokens = Array.from({ length: r.int(4, 6) }, () =>
        r.chance(0.4) ? '' : r.pick(['a', 'b', 'pen', 'ink', '7', 'x']),
      );
      if (tokens[tokens.length - 1] !== '' && tokens[0] !== '') return undefined;
      return { tokens, sep: r.pick([',', ';', ':']) };
    },
    render: ({ tokens, sep }) => {
      const line = tokens.join(sep);
      const parts = javaSplit(line, sep);
      const all = line.split(sep).length;
      const dropped = all - parts.length;
      return {
        code: program(
          `String line = "${line}";
String[] parts = line.split("${sep}");
System.out.println(parts.length + " " + line.split("${sep}", -1).length);
System.out.println(Arrays.toString(parts));`,
          { imports: ['java.util.Arrays'] },
        ),
        output: `${parts.length} ${all}\n${jList(parts)}`,
        why: `Splitting ${c(`"${line}"`)} at every ${c(sep)} gives ${all} pieces. With the default limit, \`split\` removes trailing empty strings${dropped ? `, so ${dropped} ${dropped === 1 ? 'is' : 'are'} dropped and ${parts.length} remain` : ', but there are none here'}; ${tokens[0] === '' ? 'a leading empty string is kept, and ' : ''}empty strings in the middle are kept too. A negative limit keeps all ${all}.`,
        interesting: dropped > 0,
      };
    },
  }),
  ...gen('search', {
    family: 'java-arrays-utilities-output',
    difficulty: 3,
    language: 'java',
    hints: [
      '`Arrays.copyOf` pads with zeros or truncates; `binarySearch` returns `-(insertion point) - 1` for a missing key.',
    ],
    count: 7,
    exclude: ['[42, 7, 19]\n[0, 0, 7, 19, 42]', '.XX..\n[X, .]', '2\n-3'],
    params: (r) => {
      const values = distinctInts(r, r.int(3, 4), 1, 60);
      const newLength = r.pick([values.length - 1, values.length + 1, values.length + 2]);
      const kept = values.slice(0, newLength);
      const key = r.chance(0.5) ? r.pick(kept) : r.int(1, 60);
      return { values, newLength, key };
    },
    render: ({ values, newLength, key }) => {
      const copy = Array.from({ length: newLength }, (_, i) => values[i] ?? 0);
      const sorted = [...copy].sort((a, b) => a - b);
      const found = binarySearch(sorted, key);
      const searchNote =
        found >= 0
          ? `${key} is at index ${found} of the sorted copy`
          : `${key} is not there; it would be inserted at index ${-found - 1}, so \`binarySearch\` returns -${-found - 1} - 1 = ${found}`;
      return {
        code: program(
          `int[] values = {${values.join(', ')}};
int[] sorted = Arrays.copyOf(values, ${newLength});
Arrays.sort(sorted);
System.out.println(Arrays.toString(values));
System.out.println(Arrays.toString(sorted));
System.out.println(Arrays.binarySearch(sorted, ${key}));`,
          { imports: ['java.util.Arrays'] },
        ),
        output: `${jList(values)}\n${jList(sorted)}\n${found}`,
        why: `\`Arrays.copyOf\` creates a new array of length ${newLength}${newLength > values.length ? `, padded with ${newLength - values.length === 1 ? 'a zero' : 'zeros'}` : `, keeping only the first ${newLength} values`}; sorting the copy leaves ${c('values')} unchanged. ${capitalize(searchNote)}.`,
      };
    },
  }),
];

/** `list` under another name, for renders with a local `list` variable. */
const list_ = list;
// ================================================================ collections

const STEP_WORDS = ['pay', 'pack', 'ship', 'deliver', 'check', 'bill', 'sign', 'scan'] as const;

interface ListStep {
  readonly code: string;
  readonly note: string;
}

const STATUSES = ['NEW', 'PAID', 'SHIPPED', 'CANCELLED', 'OPEN'] as const;
const CITIES = ['London', 'Paris', 'Oslo', 'Rome', 'Lisbon'] as const;
const PEOPLE = ['ada', 'linus', 'alan', 'grace', 'barbara', 'ken', 'joan'] as const;
const TIERS = ['bronze', 'silver', 'gold', 'platinum'] as const;
const TAGS = ['java', 'sql', 'aws', 'git', 'css', 'go'] as const;

/** Java's `PriorityQueue` keeps a binary heap in an array; `toString` shows that array. */
const heapAdd = (heap: number[], value: number): void => {
  let k = heap.length;
  heap.push(value);
  while (k > 0) {
    const parent = (k - 1) >>> 1;
    const p = heap[parent]!;
    if (value >= p) break;
    heap[k] = p;
    k = parent;
  }
  heap[k] = value;
};

const listSteps = (r: Rng, list: string[]): ListStep[] | undefined => {
  const steps: ListStep[] = [];
  let pool = r.sample(
    STEP_WORDS.filter((w) => !list.includes(w)),
    6,
  );
  const next = () => {
    const w = pool[0]!;
    pool = pool.slice(1);
    return w;
  };
  while (steps.length < 4) {
    const kind = r.pick(['add', 'addAt', 'set', 'removeAt', 'removeObj'] as const);
    if ((kind === 'removeAt' || kind === 'removeObj') && list.length < 2) continue;
    if (kind === 'add') {
      const w = next();
      list.push(w);
      steps.push({ code: `steps.add("${w}");`, note: `\`add("${w}")\` appends at the end` });
    } else if (kind === 'addAt') {
      const w = next();
      const at = r.int(0, list.length - 1);
      list.splice(at, 0, w);
      steps.push({
        code: `steps.add(${at}, "${w}");`,
        note: `\`add(${at}, "${w}")\` inserts at index ${at} and shifts the rest right`,
      });
    } else if (kind === 'set') {
      const w = next();
      const at = r.int(0, list.length - 1);
      const old = list[at]!;
      list[at] = w;
      steps.push({
        code: `steps.set(${at}, "${w}");`,
        note: `\`set(${at}, "${w}")\` replaces ${c(old)}`,
      });
    } else if (kind === 'removeAt') {
      const at = r.int(0, list.length - 1);
      const old = list[at]!;
      list.splice(at, 1);
      steps.push({
        code: `steps.remove(${at});`,
        note: `\`remove(${at})\` removes ${c(old)}, the element at index ${at}`,
      });
    } else {
      const w = r.pick(list);
      list.splice(list.indexOf(w), 1);
      steps.push({ code: `steps.remove("${w}");`, note: `\`remove("${w}")\` removes it by value` });
    }
  }
  return steps.some((s) => /add\(\d/.test(s.code)) ? steps : undefined;
};

export const collectionsGenerated: readonly QuestionSource[] = [
  ...gen('ops', {
    family: 'java-list-basics',
    difficulty: 1,
    language: 'java',
    hints: [
      '`add(index, x)` shifts later elements right; `set` replaces; `remove` shifts them left.',
    ],
    count: 7,
    exclude: ['[pay, pack, deliver] 3', '0 2 -1\n[sql, java]', '1 8\n[8, 5, 3, 1]'],
    params: (r) => {
      const start = r.sample(STEP_WORDS, 2);
      const list = [...start];
      const steps = listSteps(r, list);
      return steps && { start, steps, final: list };
    },
    render: ({ start, steps, final }) => ({
      code: program(
        `List<String> steps = new ArrayList<>(List.of(${start.map((s) => `"${s}"`).join(', ')}));
${steps.map((s) => s.code).join('\n')}
System.out.println(steps + " " + steps.size());`,
        { imports: ['java.util.ArrayList', 'java.util.List'] },
      ),
      output: `${jList(final)} ${final.length}`,
      why: `Starting from ${c(jList(start))}: ${list(steps.map((s) => s.note))}. The list ends as ${c(jList(final))} with ${final.length} elements.`,
    }),
  }),
  ...gen('find', {
    family: 'java-list-basics',
    difficulty: 1,
    language: 'java',
    hints: [
      '`indexOf` finds the first match, `lastIndexOf` the last; `remove(Object)` removes only the first.',
    ],
    count: 6,
    exclude: ['[pay, pack, deliver] 3', '0 2 -1\n[sql, java]', '1 8\n[8, 5, 3, 1]'],
    params: (r) => {
      const [dup, other, other2, missing] = r.sample(TAGS, 4) as [string, string, string, string];
      const tags = r.sample([dup, dup, other, other2], 4);
      if (tags.indexOf(dup) === tags.lastIndexOf(dup) - 1 && r.chance(0.5)) return undefined;
      return { tags, dup, missing };
    },
    render: ({ tags, dup, missing }) => {
      const first = tags.indexOf(dup);
      const last = tags.lastIndexOf(dup);
      const after = [...tags];
      after.splice(first, 1);
      return {
        code: program(
          `List<String> tags = new ArrayList<>(List.of(${tags.map((t) => `"${t}"`).join(', ')}));
System.out.println(tags.indexOf("${dup}") + " " + tags.lastIndexOf("${dup}") + " " + tags.indexOf("${missing}"));
tags.remove("${dup}");
System.out.println(tags);`,
          { imports: ['java.util.ArrayList', 'java.util.List'] },
        ),
        output: `${first} ${last} -1\n${jList(after)}`,
        why: `${c(`"${dup}"`)} appears at indexes ${first} and ${last}: \`indexOf\` returns the first, \`lastIndexOf\` the last, and a missing element gives \`-1\`. \`remove(Object)\` removes only the first occurrence (index ${first}), so the list becomes ${c(jList(after))}.`,
      };
    },
  }),
  ...gen('remove', {
    family: 'java-list-remove-overload-output',
    difficulty: 3,
    language: 'java',
    hints: [
      'On a `List<Integer>`, `remove(int)` removes by index and `remove(Object)` removes by value.',
    ],
    count: 7,
    exclude: ['[10, 1, 30]', '[10, 20, 30]', '[0, 1] [0, 1]'],
    params: (r) => {
      const values = r.sample([0, 1, 2, 3, 5, 10, 20, 30, 40], r.int(4, 5));
      if (!values.some((v) => v < values.length)) return undefined;
      return {
        values,
        ops: [r.chance(0.5), r.chance(0.5)] as const,
        r1: r.int(0, 9),
        r2: r.int(0, 9),
      };
    },
    render: ({ values, ops, r1, r2 }) => {
      const list = [...values];
      const notes: string[] = [];
      const codes = ops.map((byIndex, i) => {
        const seed = i === 0 ? r1 : r2;
        if (byIndex) {
          // An index that is also a plausible value keeps the trap.
          const candidates = list.map((_, k) => k).filter((k) => k < list.length);
          const at = candidates[seed % candidates.length]!;
          const removed = list[at]!;
          list.splice(at, 1);
          notes.push(
            `${c(`remove(${at})`)} passes an \`int\`, so it removes index ${at} (the value ${removed})`,
          );
          return `ids.remove(${at});`;
        }
        const v = list[seed % list.length]!;
        list.splice(list.indexOf(v), 1);
        notes.push(
          `${c(`remove(Integer.valueOf(${v}))`)} passes an object, so it removes the value ${v}`,
        );
        return `ids.remove(Integer.valueOf(${v}));`;
      });
      return {
        code: program(
          `List<Integer> ids = new ArrayList<>(List.of(${values.join(', ')}));
${codes.join('\n')}
System.out.println(ids);`,
          { imports: ['java.util.ArrayList', 'java.util.List'] },
        ),
        output: jList(list),
        why: `${capitalize(list_(notes))}. The list ends as ${c(jList(list))}.`,
        interesting: ops.some(Boolean),
      };
    },
  }),
  ...gen('ends', {
    family: 'java-list-basics',
    difficulty: 1,
    language: 'java',
    hints: [
      'Java 21 lists have `addFirst`, `addLast`, `getFirst`, `getLast`, `removeFirst` and `reversed()`.',
    ],
    count: 6,
    exclude: ['[pay, pack, deliver] 3', '0 2 -1\n[sql, java]', '1 8\n[8, 5, 3, 1]'],
    params: (r) => {
      const start = distinctInts(r, 3, 1, 9);
      const extra = r.sample(
        [10, 11, 12, 13, 14, 15].filter((x) => !start.includes(x)),
        2,
      );
      const ops = r.sample(
        [
          { code: `addFirst(${extra[0]})`, apply: (l: number[]) => l.unshift(extra[0]!) },
          { code: `addLast(${extra[1]})`, apply: (l: number[]) => l.push(extra[1]!) },
          { code: 'removeFirst()', apply: (l: number[]) => l.shift() },
          { code: 'removeLast()', apply: (l: number[]) => l.pop() },
        ],
        r.int(2, 3),
      );
      return { start, ops };
    },
    render: ({ start, ops }) => {
      const list = [...start];
      for (const op of ops) op.apply(list);
      const reversed = [...list].reverse();
      return {
        code: program(
          `List<Integer> queue = new ArrayList<>(List.of(${start.join(', ')}));
${ops.map((o) => `queue.${o.code};`).join('\n')}
System.out.println(queue.getFirst() + " " + queue.getLast());
System.out.println(queue.reversed());`,
          { imports: ['java.util.ArrayList', 'java.util.List'] },
        ),
        output: `${list[0]} ${list[list.length - 1]}\n${jList(reversed)}`,
        why: `After ${list_(ops.map((o) => c(o.code)))}, the list is ${c(jList(list))}: the first element is ${list[0]} and the last is ${list[list.length - 1]}. \`reversed()\` returns a reversed view, ${c(jList(reversed))}.`,
      };
    },
  }),
  ...gen('put', {
    family: 'java-map-operations',
    difficulty: 2,
    language: 'java',
    hints: [
      '`put`, `putIfAbsent` and `remove` return the previous value, or `null` if there was none.',
    ],
    count: 7,
    exclude: [
      'null\n10\n7 0',
      '{NEW=2, PAID=3, SHIPPED=1}',
      '{London=[ada, alan], Helsinki=[linus]}',
      'silver\n5000\n{0=bronze}',
    ],
    params: (r) => {
      const ops = Array.from({ length: 4 }, () =>
        r.pick(['put', 'put', 'putIfAbsent', 'remove', 'getOrDefault'] as const),
      );
      return {
        ops,
        values: Array.from({ length: 4 }, () => r.int(1, 20)),
        key: r.pick(['pen', 'ink', 'pad', 'cup']),
      };
    },
    render: ({ ops, values, key }) => {
      let current: number | null = null;
      const lines: string[] = [];
      const notes: string[] = [];
      const codes = ops.map((op, i) => {
        const v = values[i]!;
        const before = current;
        if (op === 'put') {
          current = v;
          lines.push(String(before));
          notes.push(`${c(`put("${key}", ${v})`)} returns the old value, ${c(String(before))}`);
          return `System.out.println(stock.put("${key}", ${v}));`;
        }
        if (op === 'putIfAbsent') {
          if (before === null) current = v;
          lines.push(String(before));
          notes.push(
            before === null
              ? `${c(`putIfAbsent("${key}", ${v})`)} stores ${v} and returns \`null\``
              : `${c(`putIfAbsent("${key}", ${v})`)} keeps ${before} and returns it`,
          );
          return `System.out.println(stock.putIfAbsent("${key}", ${v}));`;
        }
        if (op === 'remove') {
          current = null;
          lines.push(String(before));
          notes.push(`${c(`remove("${key}")`)} returns ${c(String(before))}`);
          return `System.out.println(stock.remove("${key}"));`;
        }
        lines.push(String(before ?? 0));
        notes.push(`${c(`getOrDefault("${key}", 0)`)} gives ${before ?? 0}`);
        return `System.out.println(stock.getOrDefault("${key}", 0));`;
      });
      return {
        code: program(
          `Map<String, Integer> stock = new HashMap<>();
${codes.join('\n')}`,
          { imports: ['java.util.HashMap', 'java.util.Map'] },
        ),
        output: lines.join('\n'),
        why: `${capitalize(list_(notes))}.`,
        interesting: lines.includes('null') && new Set(ops).size >= 2,
      };
    },
  }),
  ...gen('merge', {
    family: 'java-map-operations',
    difficulty: 2,
    language: 'java',
    hints: ['`TreeMap` sorts its keys; `LinkedHashMap` keeps insertion order.'],
    count: 7,
    exclude: [
      'null\n10\n7 0',
      '{NEW=2, PAID=3, SHIPPED=1}',
      '{London=[ada, alan], Helsinki=[linus]}',
      'silver\n5000\n{0=bronze}',
    ],
    params: (r) => {
      const kinds = r.sample(STATUSES, r.int(3, 4));
      const events = Array.from({ length: r.int(5, 7) }, () => r.pick(kinds));
      return { events, tree: r.chance(0.5) };
    },
    render: ({ events, tree }) => {
      const counts = new Map<string, number>();
      for (const e of events) counts.set(e, (counts.get(e) ?? 0) + 1);
      const keys = tree ? [...counts.keys()].sort() : [...counts.keys()];
      const text = `{${keys.map((k) => `${k}=${counts.get(k)}`).join(', ')}}`;
      const type = tree ? 'TreeMap' : 'LinkedHashMap';
      return {
        code: program(
          `Map<String, Integer> counts = new ${type}<>();
for (String status : List.of(${events.map((e) => `"${e}"`).join(', ')})) {
    counts.merge(status, 1, Integer::sum);
}
System.out.println(counts);`,
          { imports: ['java.util.List', 'java.util.Map', `java.util.${type}`] },
        ),
        output: text,
        why: `\`merge(status, 1, Integer::sum)\` stores 1 for a new key and adds 1 to an existing count. ${tree ? 'A `TreeMap` keeps its keys sorted (alphabetically for strings)' : 'A `LinkedHashMap` keeps the order in which keys were first inserted'}, so it prints ${c(text)}.`,
      };
    },
  }),
  ...gen('group', {
    family: 'java-map-operations',
    difficulty: 2,
    language: 'java',
    hints: [
      '`computeIfAbsent` creates the value only for a missing key, and returns the value in the map.',
    ],
    count: 6,
    exclude: [
      'null\n10\n7 0',
      '{NEW=2, PAID=3, SHIPPED=1}',
      '{London=[ada, alan], Helsinki=[linus]}',
      'silver\n5000\n{0=bronze}',
    ],
    params: (r) => {
      const people = r.sample(PEOPLE, r.int(4, 5));
      const cities = r.sample(CITIES, r.int(2, 3));
      const pairs = people.map((p) => [p, r.pick(cities)] as const);
      if (new Set(pairs.map((p) => p[1])).size < 2) return undefined;
      return { pairs };
    },
    render: ({ pairs }) => {
      const groups = new Map<string, string[]>();
      for (const [p, city] of pairs) groups.set(city, [...(groups.get(city) ?? []), p]);
      const text = `{${[...groups].map(([k, v]) => `${k}=${jList(v)}`).join(', ')}}`;
      return {
        code: program(
          `Map<String, List<String>> byCity = new LinkedHashMap<>();
String[][] customers = {${pairs.map(([p, city]) => `{"${p}", "${city}"}`).join(', ')}};
for (String[] c : customers) {
    byCity.computeIfAbsent(c[1], city -> new ArrayList<>()).add(c[0]);
}
System.out.println(byCity);`,
          {
            imports: [
              'java.util.ArrayList',
              'java.util.LinkedHashMap',
              'java.util.List',
              'java.util.Map',
            ],
          },
        ),
        output: text,
        why: `For each customer, \`computeIfAbsent\` creates an empty list the first time a city is seen and returns the existing list after that, so every name is added to its city's list. The \`LinkedHashMap\` keeps cities in first-seen order: ${c(text)}.`,
      };
    },
  }),
  ...gen('tree', {
    family: 'java-map-operations',
    difficulty: 2,
    language: 'java',
    hints: [
      '`floor` finds the greatest key at or below, `ceiling` the least key at or above; `headMap` excludes its bound, `tailMap` includes it.',
    ],
    count: 7,
    exclude: [
      'null\n10\n7 0',
      '{NEW=2, PAID=3, SHIPPED=1}',
      '{London=[ada, alan], Helsinki=[linus]}',
      'silver\n5000\n{0=bronze}',
    ],
    params: (r) => {
      const n = r.int(3, 4);
      const keys = [
        0,
        ...distinctInts(r, n - 1, 1, 20)
          .sort((a, b) => a - b)
          .map((k) => k * 500),
      ];
      const query = r.int(1, 22) * 250;
      return { keys, query, bound: r.pick(keys.slice(1)), head: r.chance(0.5) };
    },
    render: ({ keys, query, bound, head }) => {
      const tiers = keys.map((k, i) => [k, TIERS[i]!] as const);
      const floor = [...tiers].reverse().find(([k]) => k <= query)!;
      const ceiling = tiers.find(([k]) => k >= query);
      const sub = tiers.filter(([k]) => (head ? k < bound : k >= bound));
      const subText = `{${sub.map(([k, v]) => `${k}=${v}`).join(', ')}}`;
      return {
        code: program(
          `TreeMap<Integer, String> tiers = new TreeMap<>();
${tiers.map(([k, v]) => `tiers.put(${k}, "${v}");`).join('\n')}
System.out.println(tiers.floorEntry(${query}).getValue());
System.out.println(tiers.ceilingKey(${query}));
System.out.println(tiers.${head ? 'headMap' : 'tailMap'}(${bound}));`,
          { imports: ['java.util.TreeMap'] },
        ),
        output: `${floor[1]}\n${ceiling ? ceiling[0] : 'null'}\n${subText}`,
        why: `The greatest key at or below ${query} is ${floor[0]}, so \`floorEntry\` gives ${c(floor[1])}. ${ceiling ? `The least key at or above ${query} is ${c(ceiling[0])}` : `No key is at or above ${query}, so \`ceilingKey\` returns \`null\``}. ${head ? `\`headMap(${bound})\` holds the keys below ${bound} (the bound itself is excluded)` : `\`tailMap(${bound})\` holds the keys from ${bound} up (the bound itself is included)`}: ${c(subText)}.`,
      };
    },
  }),
  ...gen('deque', {
    family: 'java-queues-deques',
    difficulty: 3,
    language: 'java',
    hints: [
      '`push`/`pop` work at the head (LIFO); `offer`/`poll` add at the tail and take from the head (FIFO).',
    ],
    count: 7,
    exclude: ['ca\n[b, a] [b, c]', '[1, 3, 2]\n123', 'null\nnull\nremove threw'],
    params: (r) => ({
      items: r.sample(['a', 'b', 'c', 'd', 'e', 'x', 'y'], r.int(3, 4)),
      takes: r.int(1, 2),
      peek: r.chance(0.5),
    }),
    render: ({ items, takes, peek }) => {
      const stack = [...items].reverse();
      const queue = [...items];
      const popped = stack.splice(0, takes);
      const polled = queue.splice(0, takes);
      const line1 = popped.map((p, i) => p + polled[i]).join(' ');
      const lines = [line1, `${jList(stack)} ${jList(queue)}`];
      if (peek) lines.push(`${stack[0]} ${queue[0]}`);
      return {
        code: program(
          `Deque<String> stack = new ArrayDeque<>();
Deque<String> queue = new ArrayDeque<>();
for (String s : new String[] {${items.map((i) => `"${i}"`).join(', ')}}) {
    stack.push(s);
    queue.offer(s);
}
${takes === 1 ? 'System.out.println(stack.pop() + queue.poll());' : 'System.out.println(stack.pop() + queue.poll() + " " + stack.pop() + queue.poll());'}
System.out.println(stack + " " + queue);${peek ? '\nSystem.out.println(stack.peek() + " " + queue.peek());' : ''}`,
          { imports: ['java.util.ArrayDeque', 'java.util.Deque'] },
        ),
        output: lines.join('\n'),
        why: `\`push\` adds at the head, so the stack holds ${c(jList([...items].reverse()))} and \`pop\` takes the most recent first (${list_(popped)}). \`offer\` adds at the tail, so \`poll\` takes the oldest first (${list_(polled)}). What is left prints head first: ${c(jList(stack))} and ${c(jList(queue))}${peek ? `, and \`peek\` reads each head without removing it` : ''}.`,
      };
    },
  }),
  ...gen('heap', {
    family: 'java-queues-deques',
    difficulty: 3,
    language: 'java',
    hints: [
      'A `PriorityQueue` polls in priority order, but its `toString` shows its internal heap array.',
    ],
    count: 7,
    exclude: ['ca\n[b, a] [b, c]', '[1, 3, 2]\n123', 'null\nnull\nremove threw'],
    params: (r) => ({ values: distinctInts(r, r.int(4, 5), 1, 9) }),
    render: ({ values }) => {
      const heap: number[] = [];
      for (const v of values) heapAdd(heap, v);
      const sorted = [...values].sort((a, b) => a - b);
      return {
        code: program(
          `PriorityQueue<Integer> tickets = new PriorityQueue<>();
${values.map((v) => `tickets.add(${v});`).join('\n')}
System.out.println(tickets);
StringBuilder order = new StringBuilder();
while (!tickets.isEmpty()) order.append(tickets.poll());
System.out.println(order);`,
          { imports: ['java.util.PriorityQueue'] },
        ),
        output: `${jList(heap)}\n${sorted.join('')}`,
        why: `A \`PriorityQueue\` is a binary heap: each \`add\` puts the value at the end of an array and moves it up while it is smaller than its parent, so the array is only partly ordered: ${c(jList(heap))}. \`toString\` prints that array. \`poll\` always removes the smallest element, so the loop takes them in order: ${c(sorted.join(''))}.`,
        interesting: jList(heap) !== jList(sorted),
      };
    },
  }),
  ...gen('sets', {
    family: 'java-set-ordering-output',
    difficulty: 2,
    language: 'java',
    hints: ['`LinkedHashSet` keeps insertion order, `TreeSet` sorts; both drop duplicates.'],
    count: 6,
    exclude: ['[sql, java, aws] [aws, java, sql]', '[Ada, Linus] true', 'true\nfalse\n1'],
    params: (r) => {
      const unique = r.sample(TAGS, r.int(3, 4));
      const items = [...unique, ...r.sample(unique, r.int(1, 2))];
      return { items: r.sample(items, items.length), probe: r.pick([...TAGS]) };
    },
    render: ({ items, probe }) => {
      const linked = [...new Set(items)];
      const tree = [...linked].sort();
      const has = linked.includes(probe);
      return {
        code: program(
          `List<String> tags = List.of(${items.map((i) => `"${i}"`).join(', ')});
Set<String> linked = new LinkedHashSet<>(tags);
Set<String> sorted = new TreeSet<>(tags);
System.out.println(linked + " " + sorted);
System.out.println(tags.size() + " " + linked.size() + " " + sorted.contains("${probe}"));`,
          {
            imports: [
              'java.util.LinkedHashSet',
              'java.util.List',
              'java.util.Set',
              'java.util.TreeSet',
            ],
          },
        ),
        output: `${jList(linked)} ${jList(tree)}\n${items.length} ${linked.length} ${has}`,
        why: `Both sets drop the duplicates, leaving ${linked.length} of the ${items.length} tags. \`LinkedHashSet\` keeps the order of first insertion, ${c(jList(linked))}; \`TreeSet\` sorts alphabetically, ${c(jList(tree))}. ${c(`"${probe}"`)} is ${has ? '' : 'not '}in the set.`,
        interesting: jList(linked) !== jList(tree),
      };
    },
  }),
];

// ================================================================ generics

const GENERIC_EXCLUDE = ['43\n1', 'Pair[first=3, second=pen]\n6', 'linus -1'];

const NUMBER_LITERALS = [
  { code: '3', value: 3, note: '`3` is an `Integer`' },
  { code: '7', value: 7, note: '`7` is an `Integer`' },
  { code: '12', value: 12, note: '`12` is an `Integer`' },
  { code: '4L', value: 4, note: '`4L` is a `Long`' },
  { code: '20L', value: 20, note: '`20L` is a `Long`' },
  { code: '2.9', value: 2, note: '`2.9` is a `Double`, and `longValue()` truncates it to 2' },
  { code: '5.5', value: 5, note: '`5.5` is a `Double`, truncated to 5' },
  { code: '-1.7', value: -1, note: '`-1.7` is a `Double`, truncated toward zero to -1' },
  { code: '9.99', value: 9, note: '`9.99` is a `Double`, truncated to 9' },
] as const;

export const genericsGenerated: readonly QuestionSource[] = [
  ...gen('max', {
    family: 'java-generic-types',
    difficulty: 1,
    language: 'java',
    hints: [
      '`T extends Comparable<T>` lets the method call `compareTo`, using the natural order of `T`.',
    ],
    count: 7,
    exclude: GENERIC_EXCLUDE,
    params: (r) => {
      const values = distinctInts(r, 3, 2, 120);
      const max = Math.max(...values);
      const maxText = values.map(String).sort().at(-1)!;
      return String(max) === maxText ? undefined : { values };
    },
    render: ({ values }) => {
      const max = Math.max(...values);
      const texts = values.map(String);
      const maxText = [...texts].sort().at(-1)!;
      const maxNumber = String(max);
      let at = 0;
      while (maxText[at] === maxNumber[at]) at++;
      return {
        code: program(
          `System.out.println(max(List.of(${values.join(', ')})));
System.out.println(max(List.of(${texts.map((t) => `"${t}"`).join(', ')})));`,
          {
            imports: ['java.util.List'],
            members: `static <T extends Comparable<T>> T max(List<T> items) {
    T best = items.get(0);
    for (T item : items) {
        if (item.compareTo(best) > 0) best = item;
    }
    return best;
}`,
          },
        ),
        output: `${max}\n${maxText}`,
        why: `The same generic method uses each type's own \`compareTo\`. For \`Integer\` the order is numeric, so the maximum is ${c(max)}. For \`String\` the order compares character by character: ${c(`"${maxText}"`)} beats ${c(`"${maxNumber}"`)} because at the first difference ${c(`'${maxText[at]}'`)} is greater than ${c(`'${maxNumber[at]}'`)}, even though ${maxNumber} is the larger number.`,
      };
    },
  }),
  ...gen('total', {
    family: 'java-generic-types',
    difficulty: 1,
    language: 'java',
    hints: [
      'A bound `T extends Number` allows calling `Number` methods such as `longValue()` on every element.',
    ],
    count: 6,
    exclude: GENERIC_EXCLUDE,
    params: (r) => {
      const items = r.sample(NUMBER_LITERALS, r.int(3, 4));
      if (!items.some((i) => i.code.includes('.'))) return undefined;
      return { items };
    },
    render: ({ items }) => {
      const total = items.reduce((a, i) => a + i.value, 0);
      return {
        code: program(
          `List<Number> amounts = List.of(${items.map((i) => i.code).join(', ')});
System.out.println(total(amounts));`,
          {
            imports: ['java.util.List'],
            members: `static <T extends Number> long total(List<T> items) {
    long sum = 0;
    for (T item : items) {
        sum += item.longValue();
    }
    return sum;
}`,
          },
        ),
        output: String(total),
        why: `The bound \`T extends Number\` makes \`longValue()\` available for every element, whatever its exact type. ${capitalize(
          items
            .filter((i) => i.code.includes('.'))
            .map((i) => i.note)
            .join('; '),
        )}. So the sum is ${items
          .map((i) => i.value)
          .join(' + ')
          .replace(/\+ -/g, '- ')} = ${c(total)}.`,
      };
    },
  }),
  ...gen('box', {
    family: 'java-generic-types',
    difficulty: 1,
    language: 'java',
    hints: ['`map` returns a new `Box` whose type parameter is the function’s result type.'],
    count: 6,
    exclude: GENERIC_EXCLUDE,
    params: (r) => ({
      word: r.pick(['  ada ', ' linus', 'grace  ', ' ken ', 'barbara']),
      factor: r.int(2, 5),
      upper: r.chance(0.5),
    }),
    render: ({ word, factor, upper }) => {
      const trimmed = word.trim();
      const shown = upper ? trimmed.toUpperCase() : trimmed;
      const length = trimmed.length * factor;
      return {
        code: program(
          `Box<String> name = new Box<>("${word}").map(String::trim)${upper ? '.map(String::toUpperCase)' : ''};
Box<Integer> size = name.map(String::length).map(n -> n * ${factor});
System.out.println(name);
System.out.println(size);`,
          {
            classes: `record Box<T>(T value) {
    <R> Box<R> map(Function<T, R> f) {
        return new Box<>(f.apply(value));
    }
}`,
            imports: ['java.util.function.Function'],
          },
        ),
        output: `Box[value=${shown}]\nBox[value=${length}]`,
        why: `Each \`map\` creates a new \`Box\`: ${c('String::trim')} removes the spaces, giving ${c(trimmed)}${upper ? ` and then ${c(shown)}` : ''}, still a \`Box<String>\`. ${c('String::length')} turns it into a \`Box<Integer>\` holding ${trimmed.length}, and the lambda multiplies by ${factor}: ${length}. A record's \`toString\` prints its components: ${c(`Box[value=${shown}]`)} and ${c(`Box[value=${length}]`)}.`,
      };
    },
  }),
  ...gen('last', {
    family: 'java-generic-types',
    difficulty: 1,
    language: 'java',
    hints: ['The type parameter `T` is inferred separately for each call.'],
    count: 6,
    exclude: GENERIC_EXCLUDE,
    params: (r) => ({
      names: r.chance(0.3) ? [] : r.sample(PEOPLE, r.int(1, 3)),
      ids: r.chance(0.5) ? [] : distinctInts(r, r.int(1, 3), 1, 99),
      fallbackName: r.pick(['none', 'guest', '?']),
      fallbackId: r.pick([-1, 0, 404]),
    }),
    render: ({ names, ids, fallbackName, fallbackId }) => {
      const name = names.length ? names[names.length - 1]! : fallbackName;
      const id = ids.length ? ids[ids.length - 1]! : fallbackId;
      return {
        code: program(
          `String name = lastOr(${names.length ? `List.of(${names.map((n) => `"${n}"`).join(', ')})` : 'List.<String>of()'}, "${fallbackName}");
Integer id = lastOr(${ids.length ? `List.of(${ids.join(', ')})` : 'List.<Integer>of()'}, ${fallbackId});
System.out.println(name + " " + id);`,
          {
            imports: ['java.util.List'],
            members: `static <T> T lastOr(List<T> items, T fallback) {
    return items.isEmpty() ? fallback : items.get(items.size() - 1);
}`,
          },
        ),
        output: `${name} ${id}`,
        why: `\`T\` is \`String\` in the first call and \`Integer\` in the second. ${names.length ? `The names list is not empty, so it returns its last element, ${c(name)}` : `The names list is empty, so it returns the fallback ${c(name)}`}; ${ids.length ? `the ids list returns its last element, ${c(id)}` : `the ids list is empty, so the fallback ${c(id)} is returned`}.`,
        interesting: names.length === 0 || ids.length === 0,
      };
    },
  }),
];

// ================================================================ exceptions

const PARSE_INPUTS = [
  { text: '42', ok: true },
  { text: '-7', ok: true },
  { text: '+5', ok: true, note: 'a leading `+` is allowed' },
  { text: '08', ok: true, note: 'a leading zero is fine' },
  { text: 'abc', ok: false, note: '`"abc"` has no digits' },
  { text: '7x', ok: false, note: '`"7x"` has a trailing letter' },
  { text: ' 5', ok: false, note: '`" 5"` has a space, which `parseInt` does not trim' },
  { text: '2147483648', ok: false, note: '`"2147483648"` is too large for an `int`' },
  { text: '1_000', ok: false, note: 'underscores are allowed in literals, not in `parseInt`' },
  { text: '3.0', ok: false, note: '`"3.0"` is not a whole number' },
] as const;

interface Resource {
  readonly name: string;
  readonly fails: boolean;
}

export const exceptionsGenerated: readonly QuestionSource[] = [
  ...gen('parse', {
    family: 'java-try-catch-flow',
    difficulty: 1,
    language: 'java',
    hints: [
      'After an exception, the rest of the `try` block is skipped; `finally` runs either way.',
    ],
    count: 7,
    exclude: ['start\nbad number\ndone\nafter', '43\ndone', 'cast'],
    params: (r) => {
      const inputs = r.sample(PARSE_INPUTS, 3);
      if (inputs.every((i) => i.ok) || inputs.every((i) => !i.ok)) return undefined;
      return { inputs, factor: r.int(2, 3) };
    },
    render: ({ inputs, factor }) => {
      const lines = inputs.map((i) =>
        i.ok ? String(Number.parseInt(i.text, 10) * factor) : `bad [${i.text}]`,
      );
      const ok = inputs.filter((i) => i.ok).length;
      lines.push(`${ok}/${inputs.length}`);
      const notes = inputs.filter((i) => 'note' in i).map((i) => (i as { note: string }).note);
      return {
        code: program(`int ok = 0;
int attempts = 0;
for (String s : new String[] {${inputs.map((i) => `"${i.text}"`).join(', ')}}) {
    try {
        System.out.println(Integer.parseInt(s) * ${factor});
        ok++;
    } catch (NumberFormatException e) {
        System.out.println("bad [" + s + "]");
    } finally {
        attempts++;
    }
}
System.out.println(ok + "/" + attempts);`),
        output: lines.join('\n'),
        why: `When \`parseInt\` throws, the rest of the \`try\` block (including \`ok++\`) is skipped and the \`catch\` block runs; \`finally\` runs for every input. ${notes.length ? `${capitalize(notes.join('; '))}. ` : ''}So ${ok} of the ${inputs.length} inputs parse: ${c(`${ok}/${inputs.length}`)}.`,
      };
    },
  }),
  ...gen('return', {
    family: 'java-finally-semantics-output',
    difficulty: 4,
    language: 'java',
    hints: [
      '`finally` runs after the `return` expression is evaluated, before the method actually returns.',
    ],
    count: 7,
    exclude: ['500', '1', 'start+finally', 'cached'],
    params: (r) => ({
      kind: r.pick(['assign', 'override', 'catch'] as const),
      factor: r.int(2, 5),
      bump: r.pick([10, 100]),
      args: [r.int(1, 9), r.int(1, 9)] as const,
      limit: r.int(3, 6),
    }),
    render: ({ kind, factor, bump, args, limit }) => {
      const lines: string[] = [];
      let body: string;
      let explain: string;
      const results = args.map((x) => {
        if (kind === 'assign') {
          lines.push(`finally ${x * factor + bump}`);
          return x * factor;
        }
        if (kind === 'override') return -1;
        lines.push(`checked ${x}`);
        return x > limit ? 0 : x * factor;
      });
      if (kind === 'assign') {
        body = `static int compute(int x) {
    int result = x * ${factor};
    try {
        return result;
    } finally {
        result += ${bump};
        System.out.println("finally " + result);
    }
}`;
        explain = `\`return result\` evaluates \`result\` before \`finally\` runs, so the value to return is already fixed; \`result += ${bump}\` changes only the local variable, which is printed. The calls return ${list(results.map(String))}`;
      } else if (kind === 'override') {
        body = `static int compute(int x) {
    try {
        return x * ${factor};
    } finally {
        return -1;
    }
}`;
        explain = `A \`return\` in \`finally\` replaces the value the \`try\` block was returning, so every call returns -1`;
      } else {
        body = `static int compute(int x) {
    try {
        if (x > ${limit}) throw new IllegalArgumentException("too big");
        return x * ${factor};
    } catch (IllegalArgumentException e) {
        return 0;
    } finally {
        System.out.println("checked " + x);
    }
}`;
        explain = `\`finally\` prints on both paths, before each call returns. ${list(args.map((x, i) => (x > limit ? `${x} is above ${limit}, so the \`catch\` returns 0` : `${x} returns ${results[i]}`)))}`;
      }
      const total = results[0]! + results[1]!;
      lines.push(`total ${total}`);
      return {
        code: program(
          `System.out.println("total " + (compute(${args[0]}) + compute(${args[1]})));`,
          {
            members: body,
          },
        ),
        output: lines.join('\n'),
        why: `Both calls run before the final \`println\` can build its string, so anything they print comes first. ${explain}. The total is ${results.join(' + ')} = ${c(total)}.`,
        interesting: kind !== 'catch' || args.some((x) => x > limit),
      };
    },
  }),
  ...gen('cause', {
    family: 'java-custom-exceptions',
    difficulty: 2,
    language: 'java',
    hints: ['An exception created with only a cause takes its message from `cause.toString()`.'],
    count: 6,
    exclude: [
      'Order o-9 not found\ntrue',
      'Charge failed for amount 12x\nNumberFormatException\nFor input string: "12x"',
      'stock: pen is out of stock\norder: limit exceeded\nother: unexpected',
    ],
    params: (r) => ({
      input: r.pick(['12x', 'abc', 'ten', '4,5', '0x1F']),
      divisor: r.chance(0.4),
      withMessage: r.chance(0.5),
      action: r.pick(['Import', 'Charge', 'Refund', 'Payment']),
    }),
    render: ({ input, divisor, withMessage, action }) => {
      const causeName = divisor ? 'ArithmeticException' : 'NumberFormatException';
      const causeMessage = divisor ? '/ by zero' : `For input string: "${input}"`;
      const causeString = `java.lang.${causeName}: ${causeMessage}`;
      const message = withMessage ? `${action} failed` : causeString;
      const risky = divisor
        ? `int perItem = 100 / Integer.parseInt("0");`
        : `Integer.parseInt("${input}");`;
      return {
        code: program(
          `try {
    run();
} catch (IllegalStateException e) {
    System.out.println(e.getMessage());
    System.out.println(e.getCause().getMessage());
}`,
          {
            members: `static void run() {
    try {
        ${risky}
    } catch (RuntimeException e) {
        throw new IllegalStateException(${withMessage ? `"${action} failed", e` : 'e'});
    }
}`,
          },
        ),
        output: `${message}\n${causeMessage}`,
        why: `${divisor ? 'Dividing by zero throws `ArithmeticException` with the message `/ by zero`' : `\`parseInt\` throws \`NumberFormatException\` with the message ${c(causeMessage)}`}, and it is wrapped as the cause of an \`IllegalStateException\`. ${withMessage ? `The wrapper has its own message, ${c(message)}` : `The wrapper was created with only a cause, so its message is \`cause.toString()\`: the class name and the cause's message, ${c(causeString)}`}. \`getCause().getMessage()\` returns the original message.`,
      };
    },
  }),
  ...gen('catch', {
    family: 'java-custom-exceptions',
    difficulty: 2,
    language: 'java',
    hints: [
      'The first `catch` clause whose type matches handles the exception, including subclasses.',
    ],
    count: 6,
    exclude: [
      'Order o-9 not found\ntrue',
      'Charge failed for amount 12x\nNumberFormatException\nFor input string: "12x"',
      'stock: pen is out of stock\norder: limit exceeded\nother: unexpected',
    ],
    params: (r) => ({
      codes: Array.from({ length: r.int(3, 4) }, () =>
        r.pick(['stock', 'limit', 'other', 'ok'] as const),
      ),
      stockCatch: r.chance(0.5),
      item: r.pick(['pen', 'ink', 'pad']),
    }),
    render: ({ codes, stockCatch, item }) => {
      const lines = codes.map((code) => {
        if (code === 'ok') return 'ok';
        if (code === 'stock')
          return stockCatch ? `stock: ${item} is out of stock` : `order: ${item} is out of stock`;
        if (code === 'limit') return 'order: limit exceeded';
        return 'other: unexpected';
      });
      const notes = [
        ...(codes.includes('stock')
          ? [
              stockCatch
                ? '`OutOfStockException` is caught by its own clause, which comes first'
                : 'there is no clause for `OutOfStockException`, so the `OrderException` clause catches it (it is a subclass)',
            ]
          : []),
        ...(codes.includes('limit')
          ? ['`OrderException` is caught by the `OrderException` clause']
          : []),
        ...(codes.includes('other')
          ? ['`IllegalStateException` is only a `RuntimeException`']
          : []),
        ...(codes.includes('ok') ? ['`"ok"` throws nothing, so the `try` block prints `ok`'] : []),
      ];
      return {
        code: program(
          `for (String code : new String[] {${codes.map((c2) => `"${c2}"`).join(', ')}}) {
    try {
        check(code);
        System.out.println("ok");
    }${stockCatch ? ` catch (OutOfStockException e) {\n        System.out.println("stock: " + e.getMessage());\n    }` : ''} catch (OrderException e) {
        System.out.println("order: " + e.getMessage());
    } catch (RuntimeException e) {
        System.out.println("other: " + e.getMessage());
    }
}`,
          {
            members: `static void check(String code) {
    switch (code) {
        case "stock" -> throw new OutOfStockException("${item}");
        case "limit" -> throw new OrderException("limit exceeded");
        case "ok" -> {}
        default -> throw new IllegalStateException("unexpected");
    }
}`,
            classes: `class OrderException extends RuntimeException {
    OrderException(String message) { super(message); }
}

class OutOfStockException extends OrderException {
    OutOfStockException(String item) { super(item + " is out of stock"); }
}`,
          },
        ),
        output: lines.join('\n'),
        why: `The first matching clause wins: ${list(notes)}.`,
        interesting: codes.includes('stock') && new Set(codes).size >= 3,
      };
    },
  }),
  ...gen('close', {
    family: 'java-try-with-resources',
    difficulty: 3,
    language: 'java',
    hints: [
      'Resources are closed in reverse order, before `catch` and `finally` run; a resource that failed to open is not closed.',
    ],
    count: 8,
    exclude: [
      'open db\nopen file\nwork\nclose file\nclose db\ncaught boom\nfinally',
      'open db\nclose db\ncaught cache unavailable',
      'body runs, r is null\nend',
    ],
    params: (r) => {
      const names = r.sample(['db', 'file', 'cache', 'queue', 'socket'], r.int(2, 3));
      const failAt = r.chance(0.4) ? r.int(1, names.length - 1) : -1;
      return {
        resources: names.map((name, i): Resource => ({ name, fails: i === failAt })),
        bodyThrows: r.chance(0.5),
      };
    },
    render: ({ resources, bodyThrows }) => {
      const lines: string[] = [];
      const opened: string[] = [];
      const failed = resources.find((x) => x.fails);
      let caught: string | undefined;
      for (const res of resources) {
        if (res.fails) break;
        lines.push(`open ${res.name}`);
        opened.push(res.name);
      }
      if (failed) {
        caught = `${failed.name} unavailable`;
      } else {
        lines.push('work');
        if (bodyThrows) caught = 'boom';
      }
      for (const name of [...opened].reverse()) lines.push(`close ${name}`);
      if (caught) lines.push(`caught ${caught}`);
      lines.push('finally');
      const decl = resources
        .map((res) => `Resource ${res.name} = new Resource("${res.name}", ${res.fails})`)
        .join('; ');
      return {
        code: program(
          `try (${decl}) {
    System.out.println("work");${bodyThrows ? '\n    throw new IllegalStateException("boom");' : ''}
} catch (IllegalStateException e) {
    System.out.println("caught " + e.getMessage());
} finally {
    System.out.println("finally");
}`,
          {
            classes: `class Resource implements AutoCloseable {
    private final String name;

    Resource(String name, boolean fail) {
        if (fail) throw new IllegalStateException(name + " unavailable");
        this.name = name;
        System.out.println("open " + name);
    }

    @Override
    public void close() {
        System.out.println("close " + name);
    }
}`,
          },
        ),
        output: lines.join('\n'),
        why: failed
          ? `Resources open from left to right. ${c(failed.name)} throws in its constructor, so the body never runs and ${c(failed.name)} is never closed (it was never opened); the ones already open are closed in reverse order (${list(opened.reverse().map((n) => c(n)))}) before the \`catch\` block runs, then \`finally\`.`
          : `Resources open from left to right and close in reverse order when the body ends${bodyThrows ? ', even though it ends with an exception' : ''}: ${list([...opened].reverse().map((n) => c(n)))}. ${bodyThrows ? 'The `catch` block runs only after they are closed, then `finally`.' : 'Nothing is thrown, so the `catch` block is skipped and `finally` runs.'}`,
      };
    },
  }),
  ...gen('suppressed', {
    family: 'java-suppressed-exceptions-output',
    difficulty: 5,
    language: 'java',
    hints: [
      'If the body throws, exceptions from `close` are added to it as suppressed; otherwise the first `close` failure is thrown.',
    ],
    count: 6,
    exclude: [
      'query failed\nsuppressed: close failed',
      'close failed / suppressed: 0',
      'query ok\ncaught close failed / suppressed: 0',
    ],
    params: (r) => {
      const names = r.sample(['db', 'file', 'cache', 'lock'], 2);
      const closeFails = [r.chance(0.6), r.chance(0.6)] as const;
      const bodyThrows = r.chance(0.5);
      if (!bodyThrows && !closeFails.some(Boolean)) return undefined;
      return { names, closeFails, bodyThrows };
    },
    render: ({ names, closeFails, bodyThrows }) => {
      // Closing order: the second resource first.
      const closing = [1, 0].map((i) => ({ name: names[i]!, fails: closeFails[i]! }));
      const failures = closing.filter((x) => x.fails).map((x) => `${x.name} close failed`);
      const primary = bodyThrows ? 'query failed' : failures[0]!;
      const suppressed = bodyThrows ? failures : failures.slice(1);
      const lines = [`caught ${primary}`, ...suppressed.map((s) => `suppressed: ${s}`)];
      return {
        code: program(
          `try (Resource ${names[0]} = new Resource("${names[0]}", ${closeFails[0]}); Resource ${names[1]} = new Resource("${names[1]}", ${closeFails[1]})) {
    ${bodyThrows ? 'throw new IllegalStateException("query failed");' : 'System.out.println("query ok");'}
} catch (IllegalStateException e) {
    System.out.println("caught " + e.getMessage());
    for (Throwable s : e.getSuppressed()) {
        System.out.println("suppressed: " + s.getMessage());
    }
}`,
          {
            classes: `class Resource implements AutoCloseable {
    private final String name;
    private final boolean failOnClose;

    Resource(String name, boolean failOnClose) {
        this.name = name;
        this.failOnClose = failOnClose;
    }

    @Override
    public void close() {
        if (failOnClose) throw new IllegalStateException(name + " close failed");
    }
}`,
          },
        ),
        output: [...(bodyThrows ? [] : ['query ok']), ...lines].join('\n'),
        why: `Resources close in reverse order: ${c(names[1]!)} first, then ${c(names[0]!)}${failures.length ? `, and ${list(failures.map((f) => c(f)))} ${failures.length === 1 ? 'is' : 'are'} thrown from \`close\`` : ''}. ${bodyThrows ? `The body's exception, ${c('query failed')}, stays the primary one, and ${suppressed.length ? `the close failures are attached to it as suppressed exceptions, in closing order` : 'nothing is suppressed'}.` : `The body succeeded, so the first close failure, ${c(primary)}, becomes the exception that is thrown${suppressed.length ? `, and the later one is added to it as suppressed` : ''}.`}`,
      };
    },
  }),
];
