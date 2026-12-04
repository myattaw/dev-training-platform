import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs, type Rng } from '../generated';

/**
 * Generated versions of the Python output questions on functions, functional
 * tools, classes and dataclasses (see ../generated.ts). Each `render` works
 * out the answer with Python's semantics (argument binding, closures, stable
 * sorting, `lru_cache` statistics, C3 method resolution order, class
 * attribute lookup); the build runs every program with CPython and fails if
 * it prints anything else.
 */

// ---------------------------------------------------------------- Python formatting

/** `repr` of a plain string (the values used here never contain quotes). */
const q = (s: string): string => `'${s}'`;
const pyList = (items: readonly string[]): string => `[${items.join(', ')}]`;
const pyTuple = (items: readonly string[]): string =>
  items.length === 1 ? `(${items[0]},)` : `(${items.join(', ')})`;
const pyDict = (entries: readonly (readonly [string, string])[]): string =>
  `{${entries.map(([k, v]) => `${q(k)}: ${v}`).join(', ')}}`;
const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
const list = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

const NAMES = ['ana', 'ben', 'cai', 'dev', 'eva', 'finn', 'gus', 'ida', 'jon', 'kim'] as const;

// ================================================================ py-functions

interface DefaultCall {
  readonly a: number;
  readonly b?: number;
  readonly extra: readonly number[];
  readonly c?: number;
}

type DefaultKind = 'a' | 'ab' | 'args' | 'ac' | 'abc' | 'argsc';
const DEFAULT_KINDS: readonly DefaultKind[] = ['a', 'ab', 'args', 'ac', 'abc', 'argsc'];

function defaultCall(r: Rng, kind: DefaultKind): DefaultCall {
  const a = r.int(1, 9);
  const b = kind === 'a' || kind === 'ac' ? undefined : r.int(1, 9);
  const extra =
    kind === 'args' || kind === 'argsc'
      ? Array.from({ length: r.int(1, 2) }, () => r.int(1, 9))
      : [];
  const c = kind.endsWith('c') ? r.int(0, 9) : undefined;
  return { a, b, extra, c };
}

interface Binding {
  readonly a: number;
  readonly b?: number;
  readonly extra: readonly number[];
  readonly c: number;
  readonly d?: number;
  readonly kw: readonly (readonly [string, number])[];
  /** Keyword arguments in the order they are written. */
  readonly order: readonly string[];
}

const DESCRIBE_FORMS = ['pos', 'level', 'role', 'all-kw', 'all-pos'] as const;
type DescribeForm = (typeof DESCRIBE_FORMS)[number];

const LOG_VALUES = ['1', '2', '7', '"a"', '"x"', '42'] as const;
const pyValue = (code: string): string => (code.startsWith('"') ? q(code.slice(1, -1)) : code);

const WORDS = [
  'kiwi',
  'banana',
  'fig',
  'cherry',
  'apple',
  'plum',
  'mango',
  'pear',
  'lemon',
  'grape',
  'melon',
  'date',
  'lime',
] as const;

export const functionsGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- defaults and keyword-only
  ...generatedOutputs({
    family: 'py-argument-binding',
    difficulty: 3,
    language: 'python',
    hints: [
      'Positional arguments fill parameters left to right; once `*args` starts, extra positionals go there.',
      'A parameter after `*args` is keyword-only: only `name=value` can set it.',
    ],
    count: 7,
    exclude: [
      '31 23 26 11',
      "(1, 3, (5, 6), 7, 4, {'e': 8})",
      "('div', ['id', 'name_hint'])\n('span', ['cls'])",
    ],
    params: (r) => {
      const B = r.int(2, 15);
      const C = r.int(10, 40);
      const kinds = r.sample(DEFAULT_KINDS, 4);
      if (!kinds.some((k) => k.startsWith('args'))) return undefined;
      if (!kinds.some((k) => k.endsWith('c'))) return undefined;
      return { B, C, calls: kinds.map((k) => defaultCall(r, k)) };
    },
    render: ({ B, C, calls }) => {
      const show = (c: DefaultCall) =>
        `f(${[c.a, ...(c.b === undefined ? [] : [c.b]), ...c.extra].join(', ')}${
          c.c === undefined ? '' : `, c=${c.c}`
        })`;
      const terms = (c: DefaultCall) => [c.a, c.b ?? B, c.c ?? C, ...c.extra];
      const results = calls.map((c) => sum(terms(c)));
      return {
        code: `def f(a, b=${B}, *args, c=${C}):
    return a + b + c + sum(args)

print(${calls.map(show).join(', ')})`,
        output: results.join(' '),
        why: `Missing arguments take their defaults (\`b=${B}\`, \`c=${C}\`), and positionals after \`b\` go to \`args\`, never to the keyword-only \`c\`. ${calls
          .map((c, i) => `\`${show(c)}\` is ${terms(c).join(' + ')} = ${results[i]}`)
          .join('; ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-argument-binding',
    difficulty: 4,
    language: 'python',
    hints: [
      'Bind positionals first, then `*args`; keyword-only parameters come after `*args`, unknown keywords go to `**kw`.',
    ],
    count: 7,
    exclude: [
      '31 23 26 11',
      "(1, 3, (5, 6), 7, 4, {'e': 8})",
      "('div', ['id', 'name_hint'])\n('span', ['cls'])",
    ],
    params: (r): { B: number; D: number; call: Binding } | undefined => {
      const B = r.int(2, 9);
      const D = r.int(2, 9);
      const hasB = r.chance(0.7);
      const extra = hasB ? Array.from({ length: r.int(0, 3) }, () => r.int(1, 9)) : [];
      const kwNames = r.sample(['e', 'g', 'x', 'flag', 'mode'], r.int(0, 2));
      const kw = kwNames.map((k) => [k, r.int(0, 9)] as const);
      const hasD = r.chance(0.4);
      if (extra.length === 0 && kw.length === 0) return undefined;
      const order = r.sample(['c', ...(hasD ? ['d'] : []), ...kwNames], 9);
      return {
        B,
        D,
        call: {
          a: r.int(1, 9),
          b: hasB ? r.int(1, 9) : undefined,
          extra,
          c: r.int(0, 9),
          d: hasD ? r.int(0, 9) : undefined,
          // **kw keeps the order the unknown keywords were written in.
          kw: order.filter((k) => kwNames.includes(k)).map((k) => kw.find(([n]) => n === k)!),
          order,
        },
      };
    },
    render: ({ B, D, call }) => {
      const value = (k: string) =>
        k === 'c' ? call.c : k === 'd' ? call.d! : call.kw.find(([n]) => n === k)![1];
      const args = [call.a, ...(call.b === undefined ? [] : [call.b]), ...call.extra].map(String);
      const keywords = call.order.map((k) => `${k}=${value(k)}`);
      const b = call.b ?? B;
      const d = call.d ?? D;
      const kwText = pyDict(call.kw.map(([k, v]) => [k, String(v)]));
      const steps = [
        `\`a\` is ${call.a}`,
        call.b === undefined ? `\`b\` keeps its default ${B}` : `\`b\` is ${call.b}`,
        call.extra.length
          ? `the remaining positionals go to \`args\` as ${pyTuple(call.extra.map(String))}`
          : '`args` is empty',
        `\`c\` is keyword-only and set to ${call.c}`,
        call.d === undefined ? `\`d\` keeps its default ${D}` : `\`d\` is set to ${call.d}`,
        call.kw.length
          ? `the unknown keyword${call.kw.length > 1 ? 's' : ''} ${list(call.kw.map(([k]) => `\`${k}\``))} land${call.kw.length > 1 ? '' : 's'} in \`kw\``
          : '`kw` is empty',
      ];
      return {
        code: `def f(a, b=${B}, *args, c, d=${D}, **kw):
    return a, b, args, c, d, kw

print(f(${[...args, ...keywords].join(', ')}))`,
        output: `(${call.a}, ${b}, ${pyTuple(call.extra.map(String))}, ${call.c}, ${d}, ${kwText})`,
        why: `${cap(list(steps))}.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-s') })),

  // ---------------------------------------------------------------- keyword arguments
  ...generatedOutputs({
    family: 'py-keyword-arguments',
    difficulty: 2,
    language: 'python',
    hints: [
      'Missing arguments take their defaults; named arguments can come in any order.',
      'Each positional argument takes the next parameter in the signature.',
    ],
    count: 6,
    exclude: ['ana/dev/1\nben/dev/3\ncai/ops/2', '110.0\n115.0'],
    params: (r) => {
      const forms = Array.from({ length: 3 }, () => r.pick(DESCRIBE_FORMS));
      if (!forms.some((f) => f === 'level' || f === 'all-kw')) return undefined;
      if (new Set(forms).size < 3) return undefined;
      const role = r.pick(['dev', 'ops', 'qa', 'pm']);
      const roles = ['dev', 'ops', 'qa', 'pm', 'hr'].filter((x) => x !== role);
      return {
        role,
        level: r.int(1, 3),
        calls: r.sample(NAMES, 3).map((name, i) => ({
          name,
          form: forms[i]!,
          role: r.pick(roles),
          level: r.int(4, 9),
          kwOrder: r.sample(['level', 'name', 'role'], 3),
        })),
      };
    },
    render: ({ role, level, calls }) => {
      const parts = calls.map((c) => {
        const named: Record<string, string> = {
          name: `name="${c.name}"`,
          role: `role="${c.role}"`,
          level: `level=${c.level}`,
        };
        const f: DescribeForm = c.form;
        switch (f) {
          case 'pos':
            return {
              call: `describe("${c.name}")`,
              out: `${c.name}/${role}/${level}`,
              why: 'both defaults apply',
            };
          case 'level':
            return {
              call: `describe("${c.name}", level=${c.level})`,
              out: `${c.name}/${role}/${c.level}`,
              why: `the keyword skips \`role\`, which keeps \`${role}\``,
            };
          case 'role':
            return {
              call: `describe("${c.name}", "${c.role}")`,
              out: `${c.name}/${c.role}/${level}`,
              why: `the second positional fills \`role\`; \`level\` keeps ${level}`,
            };
          case 'all-kw':
            return {
              call: `describe(${c.kwOrder.map((k) => named[k]).join(', ')})`,
              out: `${c.name}/${c.role}/${c.level}`,
              why: 'every argument is named, so their order does not matter',
            };
          case 'all-pos':
            return {
              call: `describe("${c.name}", "${c.role}", ${c.level})`,
              out: `${c.name}/${c.role}/${c.level}`,
              why: 'three positionals fill the parameters in order',
            };
        }
      });
      return {
        code: `def describe(name, role="${role}", level=${level}):
    return f"{name}/{role}/{level}"

${parts.map((p) => `print(${p.call})`).join('\n')}`,
        output: parts.map((p) => p.out).join('\n'),
        why: `${parts.map((p) => `\`${p.call}\` prints \`${p.out}\`: ${p.why}`).join('. ')}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- nonlocal counters
  ...generatedOutputs({
    family: 'py-global-nonlocal',
    difficulty: 3,
    language: 'python',
    hints: [
      '`nonlocal` rebinds the variable of the enclosing call.',
      'Every call of the outer function creates a new, separate variable.',
    ],
    count: 7,
    exclude: ['3 1', '100\n0', "['start', 'stop']"],
    params: (r) => {
      const calls = Array.from({ length: r.int(1, 4) }, () => r.pick(['c1', 'c2'] as const));
      const n1 = calls.filter((c) => c === 'c1').length;
      if (n1 === calls.length - n1) return undefined;
      return { s1: r.int(0, 10), s2: r.int(0, 10), k: r.int(2, 5), calls };
    },
    render: ({ s1, s2, k, calls }) => {
      const n1 = calls.filter((c) => c === 'c1').length + 1;
      const n2 = calls.filter((c) => c === 'c2').length + 1;
      const v1 = s1 + n1 * k;
      const v2 = s2 + n2 * k;
      const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
      return {
        code: `def make_counter(start):
    count = start
    def step():
        nonlocal count
        count += ${k}
        return count
    return step

c1 = make_counter(${s1})
c2 = make_counter(${s2})
${calls.map((c) => `${c}()`).join('\n')}
print(c1(), c2())`,
        output: `${v1} ${v2}`,
        why: `Each \`make_counter\` call creates its own \`count\`, which \`nonlocal\` lets \`step\` update. Counting the calls in \`print\`, \`c1\` runs ${times(n1)}: ${s1} + ${n1} × ${k} = ${v1}; \`c2\` runs ${times(n2)}: ${s2} + ${n2} × ${k} = ${v2}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-global-nonlocal',
    difficulty: 3,
    language: 'python',
    hints: [
      'Assigning to a name inside a function makes it local, unless it is declared `global`.',
      'All arguments of `print` are evaluated, left to right, before anything is printed.',
    ],
    count: 6,
    exclude: ['3 1', '100\n0', "['start', 'stop']"],
    params: (r) => {
      const calls = Array.from({ length: 3 }, () => ({
        kind: r.pick(['set', 'add'] as const),
        value: r.int(1, 9),
      }));
      if (!calls.some((c) => c.kind === 'set') || !calls.some((c) => c.kind === 'add'))
        return undefined;
      return { start: r.pick([10, 20, 50, 100]), calls };
    },
    render: ({ start, calls }) => {
      let total = start;
      const results = calls.map((c) => {
        if (c.kind === 'set') return c.value;
        total += c.value;
        return total;
      });
      const show = (c: (typeof calls)[number]) =>
        c.kind === 'set' ? `set_total(${c.value})` : `add_total(${c.value})`;
      const adds = calls.filter((c) => c.kind === 'add').map((c) => c.value);
      return {
        code: `total = ${start}

def set_total(value):
    total = value
    return total

def add_total(amount):
    global total
    total += amount
    return total

print(${calls.map(show).join(', ')}, total)`,
        output: `${results.join(' ')} ${total}`,
        why: `\`set_total\` assigns a new local \`total\` and returns it, leaving the global unchanged. \`add_total\` declares \`global total\`, so it updates the module-level value: ${[start, ...adds].join(' + ')} = ${total}. The last argument, \`total\`, is read after the three calls, so it is ${total}.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-g') })),

  // ---------------------------------------------------------------- *args and **kwargs
  ...generatedOutputs({
    family: 'py-args-kwargs',
    difficulty: 2,
    language: 'python',
    hints: [
      '`*args` collects extra positionals in a tuple; `**kwargs` collects keywords in a dict.',
    ],
    count: 6,
    exclude: ["info (1, 2) {'user': 'ana'}\ndebug () {}", '12 m', 'HI ANA?'],
    params: (r) => {
      const calls = r.sample(['info', 'debug', 'warn', 'error'], 2).map((level) => ({
        level,
        args: r.sample(LOG_VALUES, r.int(0, 3)),
        kwargs: r
          .sample(['user', 'id', 'tag', 'retry'], r.int(0, 2))
          .map((k) => [k, r.pick(['"ana"', '"ben"', '3', '0', 'True', 'None'])] as const),
      }));
      if (!calls.some((c) => c.args.length) || !calls.some((c) => c.kwargs.length))
        return undefined;
      if (calls.every((c) => c.args.length && c.kwargs.length)) return undefined;
      return { calls };
    },
    render: ({ calls }) => {
      const lines = calls.map(
        (c) =>
          `${c.level} ${pyTuple(c.args.map(pyValue))} ${pyDict(c.kwargs.map(([k, v]) => [k, pyValue(v)]))}`,
      );
      const singles = calls.filter((c) => c.args.length === 1);
      return {
        code: `def log(level, *args, **kwargs):
    print(level, args, kwargs)

${calls
  .map(
    (c) =>
      `log(${[`"${c.level}"`, ...c.args, ...c.kwargs.map(([k, v]) => `${k}=${v}`)].join(', ')})`,
  )
  .join('\n')}`,
        output: lines.join('\n'),
        why: `\`level\` takes the first argument; the other positionals become the tuple \`args\` and the keywords become the dict \`kwargs\` (empty: \`()\` and \`{}\`). Inside a tuple or dict, strings print with quotes, because containers show their items with \`repr\`.${
          singles.length ? ' A one-item tuple prints with a trailing comma.' : ''
        }`,
      };
    },
  }),

  // ---------------------------------------------------------------- lambdas as keys
  ...generatedOutputs({
    family: 'py-lambda',
    difficulty: 2,
    language: 'python',
    hints: [
      'The key only decides the comparison; equal keys keep their original order.',
      '`reverse=True` reverses the comparison but still keeps equal items in their original order.',
    ],
    count: 6,
    exclude: ["[('ben', 25), ('ana', 31), ('cai', 31)]", '32 ab', 'banana banana'],
    params: (r) => {
      const names = r.sample(NAMES, 4);
      const ages = names.map(() => r.pick([22, 25, 28, 31, 34]));
      if (new Set(ages).size === ages.length || new Set(ages).size === 1) return undefined;
      return { people: names.map((n, i) => ({ name: n, age: ages[i]! })), reverse: r.chance(0.4) };
    },
    render: ({ people, reverse }) => {
      const sorted = [...people].sort((x, y) => (reverse ? y.age - x.age : x.age - y.age));
      const show = (p: { name: string; age: number }) => `(${q(p.name)}, ${p.age})`;
      const tied = [...new Set(people.map((p) => p.age))]
        .map((age) => people.filter((p) => p.age === age))
        .filter((g) => g.length > 1);
      return {
        code: `people = ${pyList(people.map((p) => `("${p.name}", ${p.age})`))}
print(sorted(people, key=lambda p: p[1]${reverse ? ', reverse=True' : ''}))`,
        output: pyList(sorted.map(show)),
        why: `The key extracts the age, so people are ordered by age${reverse ? ', highest first' : ''}. Python’s sort is stable${reverse ? ', even with `reverse=True`' : ''}: equal ages keep their original order (${tied
          .map((g) => `${list(g.map((p) => `\`${p.name}\``))} at ${g[0]!.age}`)
          .join('; ')}).`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-lambda',
    difficulty: 3,
    language: 'python',
    hints: [
      '`max` and `min` return the original item, and the first one wins a tie.',
      '`w[-1]` is the last character.',
    ],
    count: 6,
    exclude: ["[('ben', 25), ('ana', 31), ('cai', 31)]", '32 ab', 'banana banana'],
    params: (r) => {
      const words = r.sample(WORDS, r.int(4, 5));
      const longest = Math.max(...words.map((w) => w.length));
      if (words.filter((w) => w.length === longest).length < 2) return undefined;
      return { words };
    },
    render: ({ words }) => {
      const longest = Math.max(...words.map((w) => w.length));
      const maxWord = words.find((w) => w.length === longest)!;
      const lasts = words.map((w) => w.charAt(w.length - 1));
      const minLast = [...lasts].sort()[0]!;
      const minWord = words[lasts.indexOf(minLast)]!;
      const sameLast = words.filter((w) => w.endsWith(minLast));
      return {
        code: `words = ${pyList(words.map((w) => `"${w}"`))}
print(max(words, key=len), min(words, key=lambda w: w[-1]))`,
        output: `${maxWord} ${minWord}`,
        why: `${list(words.filter((w) => w.length === longest).map((w) => `\`${w}\``))} share the longest length, ${longest}, and \`max\` returns the first of them: \`${maxWord}\`. By last letter, \`min\` compares ${list(lasts.map((l) => `\`${l}\``))}; the smallest is \`${minLast}\`${
          sameLast.length > 1
            ? `, and \`${minWord}\` is the first word ending in it`
            : `, from \`${minWord}\``
        }.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-m') })),
];

// ================================================================ py-functional

const FILTER_VALUES: readonly { code: string; repr: string; truthy: boolean; note?: string }[] = [
  { code: '0', repr: '0', truthy: false },
  { code: '1', repr: '1', truthy: true },
  { code: '-1', repr: '-1', truthy: true, note: '`-1` is a non-zero number' },
  { code: '""', repr: "''", truthy: false },
  { code: '"a"', repr: "'a'", truthy: true },
  { code: '" "', repr: "' '", truthy: true, note: '`" "` is a non-empty string (one space)' },
  { code: '"0"', repr: "'0'", truthy: true, note: '`"0"` is a non-empty string' },
  { code: 'None', repr: 'None', truthy: false },
  { code: '[]', repr: '[]', truthy: false },
  { code: '[0]', repr: '[0]', truthy: true, note: '`[0]` is a non-empty list' },
  { code: '()', repr: '()', truthy: false },
  { code: '{}', repr: '{}', truthy: false },
  { code: '0.0', repr: '0.0', truthy: false },
  { code: 'False', repr: 'False', truthy: false },
  { code: '7', repr: '7', truthy: true },
];

const PIPELINE: readonly { name: string; body: string; fn: (x: number) => number }[] = [
  { name: 'double', body: 'x * 2', fn: (x) => x * 2 },
  { name: 'add_three', body: 'x + 3', fn: (x) => x + 3 },
  { name: 'square', body: 'x * x', fn: (x) => x * x },
  { name: 'minus_one', body: 'x - 1', fn: (x) => x - 1 },
  { name: 'tenfold', body: 'x * 10', fn: (x) => x * 10 },
];

const TAGS = ['b', 'i', 'u', 'em', 'code'] as const;

/** A memoized recurrence and the statistics `lru_cache(maxsize=None)` reports. */
interface Recurrence {
  readonly name: string;
  readonly base: number;
  readonly offsets: readonly number[];
}

const RECURRENCES: readonly Recurrence[] = [
  { name: 'fib', base: 2, offsets: [1, 2] },
  { name: 'trib', base: 3, offsets: [1, 2, 3] },
];

function cached(rec: Recurrence, calls: readonly number[]) {
  const memo = new Map<number, number>();
  let hits = 0;
  let misses = 0;
  const call = (n: number): number => {
    const known = memo.get(n);
    if (known !== undefined) {
      hits++;
      return known;
    }
    misses++;
    // The base case returns n; otherwise the calls run left to right.
    const value = n < rec.base ? n : sum(rec.offsets.map((o) => call(n - o)));
    memo.set(n, value);
    return value;
  };
  const values = calls.map(call);
  return { values, hits, misses };
}

export const functionalGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- map with two iterables
  ...generatedOutputs({
    family: 'py-map-filter',
    difficulty: 3,
    language: 'python',
    hints: ['With several iterables, `map` takes one item from each and stops at the shortest.'],
    count: 6,
    exclude: ["[3.5, 10.0, 0.99]\n['3.50', '10']", "['a', [0], 7]", '32'],
    params: (r) => {
      const n = r.int(2, 4);
      const qty = Array.from({ length: n }, () => r.int(1, 5));
      const unit = Array.from({ length: n + r.int(1, 2) }, () => r.int(2, 12));
      return r.chance(0.5) ? { qty, unit } : { qty: [...qty, r.int(1, 5)], unit: unit.slice(0, n) };
    },
    render: ({ qty, unit }) => {
      const n = Math.min(qty.length, unit.length);
      const total = sum(qty.slice(0, n).map((x, i) => x * unit[i]!));
      const extra = qty.length > n ? qty.slice(n) : unit.slice(n);
      return {
        code: `qty = ${pyList(qty.map(String))}
unit = ${pyList(unit.map(String))}
print(sum(map(lambda q, u: q * u, qty, unit)))`,
        output: String(total),
        why: `\`map\` pairs items by position and stops at the shorter list: ${qty
          .slice(0, n)
          .map((x, i) => `${x}*${unit[i]}`)
          .join(' + ')} = ${total}. The extra ${list(extra.map((x) => `\`${x}\``))} in \`${
          qty.length > n ? 'qty' : 'unit'
        }\` ${extra.length > 1 ? 'are' : 'is'} ignored.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-map-filter',
    difficulty: 2,
    language: 'python',
    hints: ['`filter(None, items)` keeps the truthy items.'],
    count: 6,
    exclude: ["[3.5, 10.0, 0.99]\n['3.50', '10']", "['a', [0], 7]", '32'],
    params: (r) => {
      const values = r.sample(FILTER_VALUES, r.int(6, 7));
      if (!values.some((v) => v.note)) return undefined;
      if (values.filter((v) => !v.truthy).length < 2) return undefined;
      return { values };
    },
    render: ({ values }) => {
      const kept = values.filter((v) => v.truthy);
      const dropped = values.filter((v) => !v.truthy);
      const notes = kept.filter((v) => v.note).map((v) => v.note!);
      return {
        code: `values = ${pyList(values.map((v) => v.code))}
print(list(filter(None, values)))`,
        output: pyList(kept.map((v) => v.repr)),
        why: `With \`None\` as the function, \`filter\` keeps the truthy items, dropping ${list(
          dropped.map((v) => `\`${v.code}\``),
        )}. ${cap(list(notes))}, so ${notes.length > 1 ? 'they stay' : 'it stays'}. Strings print with quotes inside a list.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-n') })),

  // ---------------------------------------------------------------- sort keys
  ...generatedOutputs({
    family: 'py-sort-keys',
    difficulty: 3,
    language: 'python',
    hints: [
      'A tuple key compares element by element.',
      'Negating a number sorts it from highest to lowest.',
    ],
    count: 7,
    exclude: ['cai ana ben', "['ben', 'ana', 'cai']", "['C', 'A', 'B']"],
    params: (r) => {
      const names = r.sample(NAMES, r.int(4, 5));
      const scores = names.map(() => r.pick([70, 80, 85, 90, 95]));
      if (new Set(scores).size === scores.length) return undefined;
      // A tie only teaches the tie-breaker when the names are not already in order.
      const tieOutOfOrder = names.some((n, i) =>
        names.some((m, j) => j > i && scores[j] === scores[i] && m < n),
      );
      if (!tieOutOfOrder) return undefined;
      return { scores: names.map((n, i) => ({ name: n, score: scores[i]! })) };
    },
    render: ({ scores }) => {
      const ranked = [...scores].sort((a, b) =>
        a.score !== b.score ? b.score - a.score : a.name < b.name ? -1 : 1,
      );
      const ties = [...new Set(scores.map((s) => s.score))]
        .map((sc) => ranked.filter((s) => s.score === sc))
        .filter((g) => g.length > 1);
      return {
        code: `scores = ${pyList(scores.map((s) => `("${s.name}", ${s.score})`))}
ranked = sorted(scores, key=lambda s: (-s[1], s[0]))
print([name for name, _ in ranked])`,
        output: pyList(ranked.map((s) => q(s.name))),
        why: `The key \`(-score, name)\` sorts scores from highest to lowest and breaks ties alphabetically: ${ties
          .map((g) => `${list(g.map((s) => `\`${s.name}\``))} (${g[0]!.score})`)
          .join('; ')}. \`reverse=True\` would have reversed the names too.`,
      };
    },
  }),

  // ---------------------------------------------------------------- lru_cache statistics
  ...generatedOutputs({
    family: 'py-functools-tools',
    difficulty: 5,
    language: 'python',
    hints: [
      'Each new argument is a miss and is computed once; every later call with it is a hit.',
      'The recursive calls run left to right.',
    ],
    count: 6,
    exclude: ['11.00 USD 22.00 CAD', "{'a': 3, 'b': 2}", '832040\n31 28'],
    params: (r) => {
      const rec = r.pick(RECURRENCES);
      const first = r.int(6, 15);
      const calls = r.chance(0.5) ? [first] : [first, r.int(3, 18)];
      if (calls.length === 2 && calls[0] === calls[1]) return undefined;
      return { rec, calls };
    },
    render: ({ rec, calls }) => {
      const { values, hits, misses } = cached(rec, calls);
      const body = rec.offsets.map((o) => `${rec.name}(n - ${o})`).join(' + ');
      const top = Math.max(...calls);
      const second = calls[1];
      return {
        code: `from functools import lru_cache

@lru_cache(maxsize=None)
def ${rec.name}(n):
    return n if n < ${rec.base} else ${body}

${calls.map((n) => `print(${rec.name}(${n}))`).join('\n')}
info = ${rec.name}.cache_info()
print(info.misses, info.hits)`,
        output: [...values.map(String), `${misses} ${hits}`].join('\n'),
        why: `Every \`n\` from 0 to ${top} is computed exactly once, so there are ${misses} misses. ${
          second !== undefined && second < calls[0]!
            ? `The second call, \`${rec.name}(${second})\`, is already cached: one more hit. `
            : second !== undefined
              ? `The second call computes only the new values above ${calls[0]}. `
              : ''
        }All other calls are answered from the cache: ${hits} hits. ${
          rec.offsets.length === 3
            ? 'The first call of each `n` computes `n - 1` first, so the `n - 2` and `n - 3` calls are mostly cached.'
            : `The first call of each \`n\` computes \`n - ${rec.offsets[0]}\` first, so the \`n - ${rec.offsets[1]}\` call is mostly cached.`
        }`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-functools-tools',
    difficulty: 3,
    language: 'python',
    hints: [
      '`reduce` folds the list left to right into the accumulator.',
      'In `a | b`, keys of `b` win, but a key keeps its first position.',
    ],
    count: 6,
    exclude: ['11.00 USD 22.00 CAD', "{'a': 3, 'b': 2}", '832040\n31 28'],
    params: (r) => {
      const dicts = Array.from({ length: r.int(3, 4) }, () =>
        r.sample(['a', 'b', 'c', 'd'], r.int(1, 2)).map((k) => [k, r.int(1, 9)] as const),
      );
      const keys = dicts.flatMap((d) => d.map(([k]) => k));
      if (new Set(keys).size === keys.length) return undefined;
      return { dicts };
    },
    render: ({ dicts }) => {
      const merged = new Map<string, number>();
      for (const d of dicts) for (const [k, v] of d) merged.set(k, v);
      const repeated = [...merged.keys()].filter(
        (k) => dicts.flatMap((d) => d.map(([x]) => x)).filter((x) => x === k).length > 1,
      );
      return {
        code: `from functools import reduce

dicts = ${pyList(dicts.map((d) => `{${d.map(([k, v]) => `"${k}": ${v}`).join(', ')}}`))}
print(reduce(lambda acc, d: acc | d, dicts, {}))`,
        output: pyDict([...merged].map(([k, v]) => [k, String(v)])),
        why: `\`reduce\` starts from \`{}\` and merges each dict into the result, left to right. For ${list(
          repeated.map((k) => `\`"${k}"\``),
        )} the last value wins (${list(repeated.map((k) => `${merged.get(k)}`))}), but each key stays where it first appeared.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-r') })),

  // ---------------------------------------------------------------- stacked decorators
  ...generatedOutputs({
    family: 'py-decorators',
    difficulty: 3,
    language: 'python',
    hints: ['Stacked decorators apply bottom-up: the one closest to `def` wraps first.'],
    count: 6,
    exclude: ['calling add (2, 3)\n5', '<b><i>Hi</i></b>', 'None'],
    params: (r) => ({
      tags: r.sample(TAGS, r.int(2, 3)),
      text: r.pick(['Hi', 'Go', 'Ok', 'Yes', 'Done']),
    }),
    render: ({ tags, text }) => {
      const wrapped = tags.reduceRight((inner, t) => `<${t}>${inner}</${t}>`, text);
      return {
        code: `def tag(name):
    def decorator(fn):
        return lambda: f"<{name}>" + fn() + f"</{name}>"
    return decorator

${tags.map((t) => `@tag("${t}")`).join('\n')}
def title():
    return "${text}"

print(title())`,
        output: wrapped,
        why: `The stack means \`title = ${tags.map((t) => `tag("${t}")(`).join('')}title${')'.repeat(tags.length)}\`: \`${tags[tags.length - 1]}\`, closest to \`def\`, wraps first, and \`${tags[0]}\`, at the top, is the outer tag.`,
      };
    },
  }),

  // ---------------------------------------------------------------- late binding
  ...generatedOutputs({
    family: 'py-closures',
    difficulty: 4,
    language: 'python',
    hints: [
      'A closure looks up the variable when it is called, not when it is created.',
      'A default argument is evaluated once, when the function is defined.',
    ],
    count: 6,
    exclude: ['10 15 2', '50'],
    params: (r) => ({
      start: r.int(0, 3),
      n: r.int(3, 4),
      k: r.int(2, 10),
      comprehension: r.chance(0.5),
    }),
    render: ({ start, n, k, comprehension }) => {
      const values = Array.from({ length: n }, (_, i) => start + i);
      const last = values[values.length - 1]!;
      const late = values.map(() => last * k);
      const bound = values.map((v) => v * k);
      const range = start === 0 ? `range(${n})` : `range(${start}, ${start + n})`;
      const code = comprehension
        ? `late = [lambda: i * ${k} for i in ${range}]
bound = [lambda i=i: i * ${k} for i in ${range}]
print([f() for f in late])
print([f() for f in bound])`
        : `late = []
bound = []
for i in ${range}:
    late.append(lambda: i * ${k})
    bound.append(lambda i=i: i * ${k})
print([f() for f in late])
print([f() for f in bound])`;
      return {
        code,
        output: `${pyList(late.map(String))}\n${pyList(bound.map(String))}`,
        why: `The lambdas in \`late\` all read the same \`i\` when they are called, after the loop has finished, so each sees the last value ${last}: ${last} × ${k} = ${last * k}. In \`bound\`, the default \`i=i\` is evaluated when each lambda is created, so each keeps its own value: ${list(values.map((v) => `${v} × ${k}`))}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- functions in a list
  ...generatedOutputs({
    family: 'py-first-class-functions',
    difficulty: 2,
    language: 'python',
    hints: ['The loop calls each function in list order, feeding it the previous result.'],
    count: 6,
    exclude: ['12 HI', '125.0'],
    params: (r) => ({ steps: r.sample(PIPELINE, 3), start: r.int(2, 6) }),
    render: ({ steps, start }) => {
      const trail = [start];
      for (const s of steps) trail.push(s.fn(trail[trail.length - 1]!));
      const result = trail[trail.length - 1]!;
      return {
        code: `${steps.map((s) => `def ${s.name}(x):\n    return ${s.body}`).join('\n\n')}

steps = [${[...steps]
          .reverse()
          .map((s) => s.name)
          .join(', ')}]
value = ${start}
for step in reversed(steps):
    value = step(value)
print(value)`,
        output: String(result),
        why: `\`reversed(steps)\` calls the functions from the end of the list: ${steps
          .map((s, i) => `\`${s.name}\` turns ${trail[i]} into ${trail[i + 1]}`)
          .join(
            ', then ',
          )}. The list holds function objects, so the order of the list decides the result.`,
      };
    },
  }),
];

// ================================================================ py-classes

const CHAIN_OPS: readonly {
  name: string;
  body: string;
  sign: string;
  fn: (v: number, n: number) => number;
}[] = [
  { name: 'add', body: 'self.value += n', sign: '+', fn: (v, n) => v + n },
  { name: 'times', body: 'self.value *= n', sign: '×', fn: (v, n) => v * n },
  { name: 'minus', body: 'self.value -= n', sign: '−', fn: (v, n) => v - n },
];

/** C3 linearization; `undefined` when no consistent order exists. */
function c3(
  name: string,
  parents: Readonly<Record<string, readonly string[]>>,
): string[] | undefined {
  const bases = parents[name] ?? [];
  if (bases.length === 0) return [name];
  const seqs: string[][] = [];
  for (const b of bases) {
    const l = c3(b, parents);
    if (!l) return undefined;
    seqs.push([...l]);
  }
  seqs.push([...bases]);
  const out = [name];
  for (;;) {
    const live = seqs.filter((s) => s.length > 0);
    if (live.length === 0) return out;
    const head = live.map((s) => s[0]!).find((h) => !live.some((s) => s.slice(1).includes(h)));
    if (head === undefined) return undefined;
    out.push(head);
    for (const s of live) if (s[0] === head) s.shift();
  }
}

const MIXINS = ['Logging', 'Caching', 'Auth', 'Metrics', 'Retry'] as const;

export const classesGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- method chaining
  ...generatedOutputs({
    family: 'py-init-and-self',
    difficulty: 2,
    language: 'python',
    hints: ['Each method returns `self`, so the next call works on the same object.'],
    count: 6,
    exclude: ['20 50', '5'],
    params: (r) => {
      const ops = r.sample(CHAIN_OPS, 3);
      const chain = Array.from({ length: r.int(3, 4) }, () => ({
        op: r.pick(ops),
        n: r.int(2, 6),
      }));
      if (new Set(chain.map((c) => c.op.name)).size < 2) return undefined;
      return { ops, chain, start: r.int(0, 5) };
    },
    render: ({ ops, chain, start }) => {
      const used = ops.filter((o) => chain.some((c) => c.op === o));
      const trail = [start];
      for (const c of chain) trail.push(c.op.fn(trail[trail.length - 1]!, c.n));
      return {
        code: `class Counter:
    def __init__(self, start):
        self.value = start
${used
  .map(
    (o) => `
    def ${o.name}(self, n):
        ${o.body}
        return self`,
  )
  .join('\n')}

c = Counter(${start})${chain.map((c) => `.${c.op.name}(${c.n})`).join('')}
print(c.value)`,
        output: String(trail[trail.length - 1]),
        why: `Each method changes the same instance and returns \`self\`, so the calls chain in order: ${trail.join(' → ')}. \`c\` is that one counter.`,
      };
    },
  }),

  // ---------------------------------------------------------------- overriding and super
  ...generatedOutputs({
    family: 'py-inheritance-super',
    difficulty: 3,
    language: 'python',
    hints: [
      '`self.speak()` is looked up on the actual object, starting at its own class.',
      '`super().speak()` runs the next class up the chain.',
    ],
    count: 7,
    exclude: ['I say ... I say woof', 'ana 2 True', 'body / signed'],
    params: (r) => ({
      sounds: r.sample(['woof', 'meow', 'moo', 'quack', 'hiss', 'tweet'], 2),
      base: r.pick(['...', '?', 'hm']),
      bOverrides: r.chance(0.6),
      cKind: r.pick(['none', 'replace', 'extend'] as const),
      suffix: r.pick(['!', '!!', ' twice']),
    }),
    render: ({ sounds, base, bOverrides, cKind, suffix }) => {
      const aSpeak = base;
      const bSpeak = bOverrides ? sounds[0]! : aSpeak;
      const cSpeak = cKind === 'none' ? bSpeak : cKind === 'replace' ? sounds[1]! : bSpeak + suffix;
      const intro = (s: string) => `I say ${s}`;
      const bClass = bOverrides
        ? `class Dog(Animal):
    def speak(self):
        return "${sounds[0]}"`
        : `class Dog(Animal):
    pass`;
      const cClass =
        cKind === 'none'
          ? `class Puppy(Dog):
    pass`
          : cKind === 'replace'
            ? `class Puppy(Dog):
    def speak(self):
        return "${sounds[1]}"`
            : `class Puppy(Dog):
    def speak(self):
        return super().speak() + "${suffix}"`;
      const cWhy =
        cKind === 'none'
          ? `\`Puppy\` defines nothing, so it uses \`Dog\`’s ${bOverrides ? 'override' : 'inherited method'}`
          : cKind === 'replace'
            ? '`Puppy` overrides `speak` again'
            : `\`Puppy\` extends \`speak\` with \`super()\`: \`${bSpeak}\` plus \`${suffix}\``;
      return {
        interesting: cKind !== 'none' || bOverrides,
        code: `class Animal:
    def speak(self):
        return "${base}"

    def intro(self):
        return "I say " + self.speak()

${bClass}

${cClass}

print(Animal().intro())
print(Dog().intro())
print(Puppy().intro())`,
        output: [intro(aSpeak), intro(bSpeak), intro(cSpeak)].join('\n'),
        why: `\`intro\` is inherited by every class, but \`self.speak()\` is looked up on the actual object. ${
          bOverrides
            ? '`Dog` overrides `speak`'
            : '`Dog` does not override `speak`, so it keeps `Animal`’s'
        }; ${cWhy}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- MRO
  ...generatedOutputs({
    family: 'py-mro-cooperative-super',
    difficulty: 5,
    language: 'python',
    hints: [
      '`super()` calls the next class in the MRO of the instance, not the parent of the class it is written in.',
      'In the MRO a class comes before its bases, and bases keep the order they are listed in.',
    ],
    count: 8,
    exclude: [
      "['Service', 'Logging', 'Caching', 'Base']\n['Service', 'Logging', 'Caching', 'Base', 'object']",
      'C>B>A B>A',
    ],
    params: (r) => {
      const mixins = r.sample(MIXINS, r.int(2, 3));
      const parents: Record<string, string[]> = { Base: [] };
      mixins.forEach((m, i) => {
        const earlier = mixins.slice(0, i);
        parents[m] = earlier.length && r.chance(0.4) ? [r.pick(earlier)] : ['Base'];
      });
      parents['Service'] = r.sample(mixins, r.int(2, mixins.length));
      const mro = c3('Service', parents);
      if (!mro) return undefined;
      const stopper = r.chance(0.35) ? r.pick(mro.slice(1, -1)) : undefined;
      return { mixins, parents, mro, stopper };
    },
    render: ({ mixins, parents, mro, stopper }) => {
      const stopAt = stopper === undefined ? mro.length : mro.indexOf(stopper) + 1;
      const chain = mro.slice(0, stopAt);
      const defined = ['Base', ...mixins].filter((c) => c === 'Base' || mro.includes(c));
      const classDef = (c: string) =>
        c === 'Base'
          ? `class Base:
    def setup(self):
        return ["Base"]`
          : `class ${c}(${parents[c]!.join(', ')}):
    def setup(self):
        return ["${c}"]${c === stopper ? '' : ' + super().setup()'}`;
      const naive = parents['Service']!.length;
      return {
        code: `${[...defined, 'Service'].map(classDef).join('\n\n')}

print(Service().setup())`,
        output: pyList(chain.map(q)),
        why: `The MRO of \`Service\` is ${mro.join(', ')}, object: each class comes before its bases, and the ${naive} bases of \`Service\` keep their listed order. Each \`super().setup()\` calls the next class in that order${
          stopper === undefined
            ? ', so every class runs once.'
            : `, but \`${stopper}\` does not call \`super()\`, so the chain stops there.`
        }`,
      };
    },
  }),

  // ---------------------------------------------------------------- property setter validation
  ...generatedOutputs({
    family: 'py-properties',
    difficulty: 3,
    language: 'python',
    hints: [
      'Every assignment to `p.price`, including the one in `__init__`, runs the setter.',
      'A rejected assignment leaves the stored value unchanged.',
    ],
    count: 6,
    exclude: ['negative price\ninit: negative price\n5', '30\nread-only', '8\nTypeError'],
    params: (r) => {
      const min = r.pick([0, 1, 5, 10]);
      const values = Array.from({ length: 3 }, () => r.int(min - 6, min + 20));
      if (!values.some((v) => v < min) || !values.some((v) => v >= min)) return undefined;
      return { min, start: r.int(min, min + 20), values };
    },
    render: ({ min, start, values }) => {
      let price = start;
      const lines: string[] = [];
      for (const v of values) {
        if (v < min) lines.push(`below ${min}: ${v}`);
        else price = v;
      }
      const lastValid = [...values].reverse().find((v) => v >= min);
      const lastIsInvalid = values[values.length - 1]! < min;
      return {
        code: `class Product:
    def __init__(self, price):
        self.price = price

    @property
    def price(self):
        return self._price

    @price.setter
    def price(self, value):
        if value < ${min}:
            raise ValueError(f"below ${min}: {value}")
        self._price = value

p = Product(${start})
for value in ${pyList(values.map(String))}:
    try:
        p.price = value
    except ValueError as e:
        print(e)
print(p.price)`,
        output: [...lines, String(price)].join('\n'),
        why: `\`Product(${start})\` already goes through the setter. In the loop, the setter raises \`ValueError\` for ${list(
          values.filter((v) => v < min).map(String),
        )}, and the loop prints the message; the other values are stored. ${
          lastIsInvalid
            ? `The last assignment fails, so \`_price\` keeps the last accepted value, ${lastValid}.`
            : `The last value, ${lastValid}, is accepted and printed.`
        }`,
      };
    },
  }),

  // ---------------------------------------------------------------- cls.count += 1
  ...generatedOutputs({
    family: 'py-method-kinds',
    difficulty: 5,
    language: 'python',
    hints: [
      '`cls.count += 1` reads `cls.count` (possibly inherited) and then assigns `count` on `cls` itself.',
      'Once a subclass has its own attribute, it no longer sees the parent’s.',
    ],
    count: 7,
    exclude: ['1234 False', 'Circle Shape', 'unit C 212.0'],
    params: (r) => {
      const calls = Array.from({ length: r.int(3, 5) }, () => r.pick(['Shape', 'Circle'] as const));
      const firstCircle = calls.indexOf('Circle');
      // The trap needs a Shape call before Circle's first call.
      if (firstCircle <= 0) return undefined;
      return { calls };
    },
    render: ({ calls }) => {
      let shape = 0;
      let circle: number | undefined;
      let copied = 0;
      for (const c of calls) {
        if (c === 'Shape') shape++;
        else {
          if (circle === undefined) copied = shape;
          circle = (circle ?? shape) + 1;
        }
      }
      const nShape = calls.filter((c) => c === 'Shape').length;
      const nCircle = calls.length - nShape;
      return {
        code: `class Shape:
    count = 0

    @classmethod
    def create(cls):
        cls.count += 1
        return cls()

class Circle(Shape):
    pass

${calls.map((c) => `${c}.create()`).join('\n')}
print(Shape.count, Circle.count)`,
        output: `${shape} ${circle}`,
        why: `\`cls.count += 1\` means \`cls.count = cls.count + 1\`. \`Shape.create()\` runs ${nShape} time${nShape > 1 ? 's' : ''}, so \`Shape.count\` is ${shape}. The first \`Circle.create()\` reads the inherited \`Shape.count\` (${copied} at that point) and stores ${copied + 1} as \`Circle\`’s own \`count\`; ${
          nCircle === 1
            ? 'there are no more `Circle` calls'
            : nCircle === 2
              ? `the second call adds to that, giving ${circle}`
              : `the other ${nCircle - 1} calls add to that, giving ${circle}`
        }.${
          calls.lastIndexOf('Shape') > calls.indexOf('Circle')
            ? ' From then on, `Shape` calls no longer affect `Circle.count`.'
            : ''
        }`,
      };
    },
  }),
];

// ================================================================ py-dataclasses-dunders

const cents = (c: number): string => `${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}`;

export const dataclassesGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- order=True
  ...generatedOutputs({
    family: 'py-dataclass-ordering',
    difficulty: 3,
    language: 'python',
    hints: ['`order=True` compares instances like tuples of their fields, in field order.'],
    count: 7,
    exclude: [
      "Version(major=1, minor=10, patch=0)\n['0.99', '1.2', '1.10']",
      "['z', 'b', 'a']\nTrue",
    ],
    params: (r) => {
      const major = r.int(1, 3);
      const versions = [
        [major, r.int(10, 20), r.int(0, 2)],
        [major, r.int(2, 9), r.int(0, 9)],
        [major - r.int(0, 1), r.int(0, 99), r.int(0, 3)],
      ].map((v) => v as [number, number, number]);
      const ordered = r.sample(versions, 3);
      const keys = ordered.map((v) => v.join('.'));
      if (new Set(keys).size < 3) return undefined;
      return { versions: ordered, withPatch: ordered.map(() => r.chance(0.5)) };
    },
    render: ({ versions, withPatch }) => {
      const cmp = (a: readonly number[], b: readonly number[]) =>
        a[0]! - b[0]! || a[1]! - b[1]! || a[2]! - b[2]!;
      const vs = versions.map((v, i) => (withPatch[i] ? v : ([v[0], v[1], 0] as const)));
      const sorted = [...vs].sort(cmp);
      const max = sorted[sorted.length - 1]!;
      const ctor = (v: readonly number[], i: number) =>
        withPatch[i] ? `Version(${v.join(', ')})` : `Version(${v[0]}, ${v[1]})`;
      const asText = vs.map((v) => v.join('.')).sort();
      return {
        // The lesson is numeric comparison: keep versions that strings would sort differently.
        interesting: asText.join() !== sorted.map((v) => v.join('.')).join(),
        code: `from dataclasses import dataclass

@dataclass(order=True)
class Version:
    major: int
    minor: int
    patch: int = 0

versions = [${vs.map(ctor).join(', ')}]
print(max(versions))
print([f"{v.major}.{v.minor}.{v.patch}" for v in sorted(versions)])`,
        output: `Version(major=${max[0]}, minor=${max[1]}, patch=${max[2]})\n${pyList(
          sorted.map((v) => q(v.join('.'))),
        )}`,
        why: `\`order=True\` compares versions like \`(major, minor, patch)\` tuples of integers, so ${sorted
          .map((v) => v.join('.'))
          .join(
            ' < ',
          )}. As strings they would sort differently (${asText.join(', ')}). A missing \`patch\` is 0.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-dataclass-ordering',
    difficulty: 4,
    language: 'python',
    hints: [
      '`field(compare=False)` leaves a field out of comparisons and equality.',
      'Sorting is stable.',
    ],
    count: 6,
    exclude: [
      "Version(major=1, minor=10, patch=0)\n['0.99', '1.2', '1.10']",
      "['z', 'b', 'a']\nTrue",
    ],
    params: (r) => {
      const names = r.sample(['a', 'b', 'c', 'x', 'y', 'z', 'm'], 4);
      const prios = names.map(() => r.int(1, 3));
      if (new Set(prios).size === prios.length) return undefined;
      // A tie whose names are out of alphabetical order shows that names are not compared.
      const tieOut = names.some((n, i) =>
        names.some((m, j) => j > i && prios[i] === prios[j] && m < n),
      );
      if (!tieOut) return undefined;
      return {
        jobs: names.map((n, i) => ({ name: n, prio: prios[i]! })),
        eq: { p: r.int(1, 3), a: r.pick(['x', 'y']), b: r.pick(['p', 'q']), same: r.chance(0.5) },
      };
    },
    render: ({ jobs, eq }) => {
      const sorted = [...jobs].sort((a, b) => a.prio - b.prio);
      const p2 = eq.same ? eq.p : eq.p + 1;
      return {
        code: `from dataclasses import dataclass, field

@dataclass(order=True)
class Job:
    priority: int
    name: str = field(compare=False)

jobs = sorted([${jobs.map((j) => `Job(${j.prio}, "${j.name}")`).join(', ')}])
print([j.name for j in jobs])
print(Job(${eq.p}, "${eq.a}") == Job(${p2}, "${eq.b}"))`,
        output: `${pyList(sorted.map((j) => q(j.name)))}\n${eq.same ? 'True' : 'False'}`,
        why: `Only \`priority\` takes part in comparisons, so jobs with equal priority keep their original order (sorting is stable), whatever their names. For the same reason, equality ignores the names: ${
          eq.same
            ? 'equal priorities make the jobs equal'
            : `priorities ${eq.p} and ${p2} differ, so they are not equal`
        }.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-j') })),

  // ---------------------------------------------------------------- generated __repr__ and __eq__
  ...generatedOutputs({
    family: 'py-dataclass-basics',
    difficulty: 2,
    language: 'python',
    hints: [
      'A dataclass generates `__repr__` with every field and a field-by-field `__eq__`.',
      'A plain class compares by identity.',
    ],
    count: 6,
    exclude: ['Point(x=1, y=2)\nTrue Point(x=3, y=0)', 'False True'],
    params: (r) => ({
      cls: r.pick(['Point', 'Size', 'Pair']),
      fields: r.pick([
        ['x', 'y'],
        ['w', 'h'],
        ['left', 'right'],
      ]),
      dflt: r.int(0, 5),
      a: r.int(1, 9),
      b: r.int(1, 9),
      other: r.pick(['same', 'swap', 'plain'] as const),
      c: r.int(1, 9),
    }),
    render: ({ cls, fields, dflt, a, b, other, c }) => {
      const [f1, f2] = fields as [string, string];
      const eqCode =
        other === 'same'
          ? `p == ${cls}(${a}, ${b})`
          : other === 'swap'
            ? `p == ${cls}(${b}, ${a})`
            : `Plain(${a}) == Plain(${a})`;
      const eqVal = other === 'same' ? true : other === 'swap' ? a === b : false;
      const eqWhy =
        other === 'same'
          ? 'the generated `__eq__` compares fields, so a separate object with the same values is equal'
          : other === 'swap'
            ? a === b
              ? 'swapping two equal values changes nothing, so the fields match'
              : 'swapping the values makes the fields differ, so `__eq__` returns `False`'
            : '`Plain` is not a dataclass: it inherits `object.__eq__`, which compares identity, so two instances are never equal';
      return {
        interesting: other !== 'swap' || a !== b,
        code: `from dataclasses import dataclass
${
  other === 'plain'
    ? `
class Plain:
    def __init__(self, value):
        self.value = value
`
    : ''
}
@dataclass
class ${cls}:
    ${f1}: int
    ${f2}: int = ${dflt}

p = ${cls}(${a}, ${b})
print(p)
print(${eqCode}, ${cls}(${c}))`,
        output: `${cls}(${f1}=${a}, ${f2}=${b})\n${eqVal ? 'True' : 'False'} ${cls}(${f1}=${c}, ${f2}=${dflt})`,
        why: `The generated \`__repr__\` shows the class name and every field. In the second line, ${eqWhy}; \`${cls}(${c})\` uses the default \`${f2}=${dflt}\`.`,
      };
    },
  }),

  // ---------------------------------------------------------------- operator dunders
  ...generatedOutputs({
    family: 'py-operator-dunders',
    difficulty: 3,
    language: 'python',
    hints: [
      '`v * 3` calls `v.__mul__(3)`; `3 * v` first tries `int.__mul__`, then `v.__rmul__(3)`.',
    ],
    count: 6,
    exclude: ['425', '1 False has items', "['S', 'M', 'L'] True"],
    params: (r) => ({
      a: r.int(-3, 6),
      b: r.int(-3, 6),
      c: r.int(1, 5),
      d: r.int(-2, 5),
      k: r.int(2, 4),
      rmul: r.chance(0.6),
    }),
    render: ({ a, b, c, d, k, rmul }) => {
      const vec = (x: number, y: number) => `Vec(${x}, ${y})`;
      const third = rmul ? vec(k * a, k * b) : 'TypeError';
      return {
        code: `class Vec:
    def __init__(self, x, y):
        self.x, self.y = x, y

    def __add__(self, other):
        return Vec(self.x + other.x, self.y + other.y)

    def __mul__(self, k):
        return Vec(self.x * k, self.y * k)
${
  rmul
    ? `
    __rmul__ = __mul__
`
    : ''
}
    def __repr__(self):
        return f"Vec({self.x}, {self.y})"

v = Vec(${a}, ${b})
w = Vec(${c}, ${d})
print(v + w, v * ${k})
try:
    print(${k} * v)
except TypeError:
    print("TypeError")`,
        output: `${vec(a + c, b + d)} ${vec(a * k, b * k)}\n${third}`,
        why: `\`v + w\` calls \`__add__\`, adding the coordinates; \`v * ${k}\` calls \`__mul__\`. For \`${k} * v\`, \`int.__mul__\` returns \`NotImplemented\` for a \`Vec\`, so Python tries the reflected \`__rmul__\`${
          rmul
            ? ', which is the same method here'
            : '. The class has none, so it raises `TypeError`'
        }.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-operator-dunders',
    difficulty: 3,
    language: 'python',
    hints: ['Truth testing uses `__bool__` if it exists, otherwise `__len__` (0 is false).'],
    count: 6,
    exclude: ['425', '1 False has items', "['S', 'M', 'L'] True"],
    params: (r) => {
      const carts = Array.from({ length: 3 }, () =>
        Array.from({ length: r.int(0, 3) }, () => r.pick([0, 0, 1, 2, 3])),
      );
      const withBool = r.chance(0.5);
      const trap = withBool
        ? carts.some((c) => c.length > 0 && sum(c) === 0)
        : carts.some((c) => c.length === 0);
      if (!trap || !carts.some((c) => c.length > 0 && sum(c) > 0)) return undefined;
      return { carts, withBool };
    },
    render: ({ carts, withBool }) => {
      const truth = carts.map((c) => (withBool ? sum(c) > 0 : c.length > 0));
      const py = (b: boolean) => (b ? 'True' : 'False');
      return {
        code: `class Cart:
    def __init__(self, *quantities):
        self.quantities = list(quantities)

    def __len__(self):
        return len(self.quantities)
${
  withBool
    ? `
    def __bool__(self):
        return sum(self.quantities) > 0
`
    : ''
}
carts = [${carts.map((c) => `Cart(${c.join(', ')})`).join(', ')}]
print([len(c) for c in carts])
print([bool(c) for c in carts])`,
        output: `${pyList(carts.map((c) => String(c.length)))}\n${pyList(truth.map(py))}`,
        why: withBool
          ? `\`len\` counts the quantities, but truth testing calls \`__bool__\` first, which checks their sum: ${carts
              .map((c, i) => `${c.length ? c.join(' + ') : 'nothing'} → ${py(truth[i]!)}`)
              .join(', ')}. A cart of zero quantities has a length but is falsy.`
          : `Without \`__bool__\`, truth testing falls back to \`__len__\`: a length of 0 is falsy, any other length is truthy, even if the quantities are zero.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-b') })),

  // ---------------------------------------------------------------- __post_init__
  ...generatedOutputs({
    family: 'py-dataclass-post-init',
    difficulty: 3,
    language: 'python',
    hints: [
      '`__post_init__` runs once, after the generated `__init__`.',
      'A field computed there does not update when other fields change later.',
    ],
    count: 6,
    exclude: ['Line(unit_price=250, qty=4, total=1000)\n1000', "Child(id=7, name='ana')"],
    params: (r) => {
      const price = r.pick([120, 150, 199, 250, 300, 75]);
      const qty = r.int(2, 6);
      const later = r.int(1, 9);
      if (later === qty) return undefined;
      return { price, qty, later };
    },
    render: ({ price, qty, later }) => {
      const total = price * qty;
      return {
        code: `from dataclasses import dataclass, field

@dataclass
class Line:
    unit_price: int
    qty: int
    total: int = field(init=False)

    def __post_init__(self):
        self.total = self.unit_price * self.qty

line = Line(${price}, ${qty})
line.qty = ${later}
print(line)`,
        output: `Line(unit_price=${price}, qty=${later}, total=${total})`,
        why: `\`total\` is computed once, in \`__post_init__\`: ${price} × ${qty} = ${total}. Setting \`qty\` to ${later} afterwards changes only that field, so the repr shows the new \`qty\` next to the old total. Use a \`@property\` for a value that must stay in sync.`,
      };
    },
  }),

  // ---------------------------------------------------------------- __repr__ and __str__
  ...generatedOutputs({
    family: 'py-repr-str',
    difficulty: 3,
    language: 'python',
    hints: [
      '`print` and `str()` use `__str__`; containers and `!r` use `__repr__`.',
      'Without `__str__`, `str()` falls back to `__repr__`.',
    ],
    count: 6,
    exclude: ['12.50 EUR\n[Money(1250)]\nMoney(1250)', "Tag('new') Tag('new') [Tag('new')]"],
    params: (r) => ({
      amount: r.int(101, 9999),
      currency: r.pick(['EUR', 'USD', 'GBP', 'CHF']),
      order: r.sample(['print', 'list', 'r', 'fstr'] as const, 3),
      withStr: r.chance(0.75),
    }),
    render: ({ amount, currency, order, withStr }) => {
      const repr = `Money(${amount})`;
      const str = withStr ? `${cents(amount)} ${currency}` : repr;
      const forms = {
        print: { code: 'print(m)', out: str, why: '`print(m)` uses `__str__`' },
        list: {
          code: 'print([m])',
          out: `[${repr}]`,
          why: 'a list shows its items with `__repr__`',
        },
        r: { code: 'print(f"{m!r}")', out: repr, why: '`!r` asks for `repr()`' },
        fstr: { code: 'print(f"{m}")', out: str, why: 'a plain f-string field uses `str()`' },
      } as const;
      const used = order.map((o) => forms[o]);
      return {
        code: `class Money:
    def __init__(self, cents):
        self.cents = cents

    def __repr__(self):
        return f"Money({self.cents})"
${
  withStr
    ? `
    def __str__(self):
        return f"{self.cents / 100:.2f} ${currency}"
`
    : ''
}
m = Money(${amount})
${used.map((u) => u.code).join('\n')}`,
        output: used.map((u) => u.out).join('\n'),
        why: withStr
          ? `${cap(list(used.map((u) => u.why)))}.`
          : 'The class defines only `__repr__`, and `str()` falls back to it, so every form prints the same text.',
      };
    },
  }),
];
