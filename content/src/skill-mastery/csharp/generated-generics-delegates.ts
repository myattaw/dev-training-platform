import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs, type GeneratedOutputs } from '../generated';

/**
 * Generated versions of the C# methods, generics and delegates output questions
 * (see ../generated.ts). Overload resolution, closures, multicast delegates and
 * events are simulated with C#'s rules in each `render`; the build runs every
 * program with the real C# runner and fails on any difference.
 */

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

function gen<P>(spec: Omit<GeneratedOutputs<P>, 'language'>, tag = ''): QuestionSource[] {
  const questions = generatedOutputs({ ...spec, language: 'csharp' });
  return tag
    ? questions.map((q) => ({ ...q, id: q.id.replace('-gen-', `-gen-${tag}`) }))
    : questions;
}

// ---------------------------------------------------------------- methods and generics

interface PriceCall {
  readonly code: (q: number, u: number, d: number) => string;
  readonly value: (q: number, u: number, d: number, du: number, dd: number) => number;
  readonly why: string;
}

const PRICE_CALLS: readonly PriceCall[] = [
  {
    code: (q) => `Price(${q})`,
    value: (q, _u, _d, du, dd) => q * du - dd,
    why: 'uses both defaults',
  },
  {
    code: (q, u) => `Price(${q}, ${u})`,
    value: (q, u, _d, _du, dd) => q * u - dd,
    why: 'sets `unit` by position and keeps the default `discount`',
  },
  {
    code: (q, _u, d) => `Price(${q}, discount: ${d})`,
    value: (q, _u, d, du) => q * du - d,
    why: 'skips `unit` by naming `discount`, so `unit` keeps its default',
  },
  {
    code: (q, _u, d) => `Price(discount: ${d}, qty: ${q})`,
    value: (q, _u, d, du) => q * du - d,
    why: 'names its arguments, so their order does not matter, and `unit` keeps its default',
  },
  {
    code: (q, u) => `Price(unit: ${u}, qty: ${q})`,
    value: (q, u, _d, _du, dd) => q * u - dd,
    why: 'names `unit` and `qty` and keeps the default `discount`',
  },
  {
    code: (q, u, d) => `Price(${q}, ${u}, ${d})`,
    value: (q, u, d) => q * u - d,
    why: 'passes all three by position',
  },
];

type Numeric = 'int' | 'long' | 'double';

interface OverloadArg {
  readonly code: string;
  readonly type: string;
  readonly to: readonly Numeric[];
  readonly note?: string;
}

const OVERLOAD_ARGS: readonly OverloadArg[] = [
  {
    code: '5',
    type: 'int',
    to: ['int', 'long', 'double'],
    note: 'which converts implicitly to `long` and `double`',
  },
  {
    code: '5L',
    type: 'long',
    to: ['long', 'double'],
    note: 'which converts implicitly to `double`',
  },
  { code: '5.0', type: 'double', to: ['double'] },
  { code: '5f', type: 'float', to: ['double'], note: 'which converts implicitly to `double`' },
  {
    code: '2.5m',
    type: 'decimal',
    to: [],
    note: 'which has no implicit conversion to `int`, `long` or `double`',
  },
  {
    code: "'A'",
    type: 'char',
    to: ['int', 'long', 'double'],
    note: 'which converts implicitly to `int`, `long` and `double`',
  },
  {
    code: '(byte)5',
    type: 'byte',
    to: ['int', 'long', 'double'],
    note: 'which converts implicitly to `int`, `long` and `double`',
  },
  {
    code: '(short)5',
    type: 'short',
    to: ['int', 'long', 'double'],
    note: 'which converts implicitly to `int`, `long` and `double`',
  },
  {
    code: '5u',
    type: 'uint',
    to: ['long', 'double'],
    note: 'which converts implicitly to `long` and `double`, but not to `int`',
  },
  { code: '"5"', type: 'string', to: [], note: 'which converts to no numeric type' },
];

interface ParamsLine {
  readonly code: string;
  readonly out: string;
  readonly why: string;
}

interface GenericArg {
  readonly code: string;
  readonly type: 'int' | 'long' | 'string' | 'object' | 'short' | 'double' | 'char';
  readonly name: string;
}

const GENERIC_ARGS: readonly GenericArg[] = [
  { code: '5', type: 'int', name: 'Int32' },
  { code: '5L', type: 'long', name: 'Int64' },
  { code: '"hi"', type: 'string', name: 'String' },
  { code: '(object)3.5', type: 'object', name: 'Object' },
  { code: '(short)2', type: 'short', name: 'Int16' },
  { code: '2.5', type: 'double', name: 'Double' },
  { code: "'c'", type: 'char', name: 'Char' },
];

export const genericsMethodsGenerated: readonly QuestionSource[] = [
  ...gen({
    family: 'cs-method-optional-named',
    difficulty: 1,
    hints: [
      'Optional parameters take their default when the call leaves them out; named arguments can come in any order.',
    ],
    count: 6,
    exclude: ['Hello, Ada.\nHello, Ada!\nHi, Lin?', '3\n12\n10'],
    params: (r) => ({
      du: r.int(5, 12),
      dd: r.int(0, 3),
      calls: r
        .sample(PRICE_CALLS, 3)
        .map((c) => ({ c, q: r.int(2, 6), u: r.int(3, 15), d: r.int(1, 9) })),
    }),
    render: ({ du, dd, calls }) => {
      const values = calls.map(({ c, q, u, d }) => c.value(q, u, d, du, dd));
      return {
        code: `${calls.map(({ c, q, u, d }) => `Console.WriteLine(${c.code(q, u, d)});`).join('\n')}

static int Price(int qty, int unit = ${du}, int discount = ${dd}) => qty * unit - discount;`,
        output: values.join('\n'),
        why: `${calls
          .map(({ c, q, u, d }, i) => `\`${c.code(q, u, d)}\` ${c.why}: ${values[i]}`)
          .map(cap)
          .join('. ')}.`,
      };
    },
  }),
  ...gen({
    family: 'cs-method-overloads',
    difficulty: 2,
    hints: [
      'Overload resolution prefers an exact match, then the most specific implicit conversion; `object` accepts anything, but only as a last resort.',
    ],
    count: 7,
    exclude: ['int\nlong\ndouble\nint', 'int\nobject\nobject'],
    params: (r) => {
      const overloads = (['int', 'long', 'double'] as const).filter(() => r.chance(0.65));
      if (overloads.length === 0) return undefined;
      return { overloads: overloads as Numeric[], args: r.sample(OVERLOAD_ARGS, 4) };
    },
    render: ({ overloads, args }) => {
      const pick = (a: OverloadArg) => a.to.find((t) => overloads.includes(t)) ?? 'object';
      const picks = args.map(pick);
      const reason = (a: OverloadArg, p: string) => {
        if (p === a.type)
          return `\`${a.code}\` is ${a.type === 'int' ? 'an' : 'a'} \`${a.type}\`: an exact match`;
        const is = `\`${a.code}\` is ${a.type === 'int' ? 'an' : 'a'} \`${a.type}\`${a.note ? `, ${a.note}` : ''}`;
        if (p === 'object') return `${is}: no numeric overload accepts it, so \`object\``;
        return `${is}: ${
          a.to.filter((t) => overloads.includes(t)).length > 1
            ? `of the overloads it fits, \`${p}\` is the most specific`
            : `\`${p}\` is the only numeric overload it fits`
        }`;
      };
      return {
        interesting: picks.some((p, i) => p !== args[i]!.type),
        code: `${args.map((a) => `Printer.Show(${a.code});`).join('\n')}

static class Printer
{
${[...overloads, 'object'].map((t) => `    public static void Show(${t} x) => Console.WriteLine("${t}");`).join('\n')}
}`,
        output: picks.join('\n'),
        why: `${args.map((a, i) => cap(reason(a, picks[i]!))).join('. ')}. An implicit conversion to a more specific type (\`int\`, then \`long\`, then \`double\`) beats one to \`object\`.`,
      };
    },
  }),
  ...gen({
    family: 'cs-method-params',
    difficulty: 3,
    hints: [
      'An argument that already is an array of the `params` type is passed as the array itself; otherwise the arguments are collected into a new array.',
    ],
    count: 6,
    exclude: ['3\n1\n0\n3', '6\n30\n1 Int32[]\n2 String'],
    params: (r) => ({
      numbers: Array.from({ length: r.int(2, 4) }, () => r.int(1, 9)),
      words: r.sample(['a', 'b', 'c', 'd'], r.int(2, 4)),
      extra: [r.int(10, 40), r.int(1, 9)] as const,
      pick: r.sample([0, 1, 2, 3, 4], 4).sort(),
    }),
    render: ({ numbers, words, extra, pick }) => {
      const sum = numbers.reduce((a, b) => a + b, 0);
      const all: ParamsLine[] = [
        {
          code: 'Total(numbers)',
          out: String(sum),
          why: `\`Total(numbers)\` passes the \`int[]\` itself: ${numbers.join(' + ')} = ${sum}`,
        },
        {
          code: `Total(${extra[0]}, ${extra[1]})`,
          out: String(extra[0] + extra[1]),
          why: `\`Total(${extra[0]}, ${extra[1]})\` collects both into a new array: ${extra[0] + extra[1]}`,
        },
        {
          code: 'Total()',
          out: '0',
          why: '`Total()` gets an empty array, not `null`, so the sum is 0',
        },
        {
          code: 'Count(numbers)',
          out: '1',
          why: '`Count(numbers)`: an `int[]` is not an `object[]` (array covariance does not apply to value types), so the whole array becomes one element of a new array: 1',
        },
        {
          code: 'Count(words)',
          out: String(words.length),
          why: `\`Count(words)\`: a \`string[]\` converts to \`object[]\` (array covariance), so it is passed as the array itself: ${words.length}`,
        },
      ];
      const lines = pick.map((i) => all[i]!);
      return {
        interesting: lines.some((l) => l.code.startsWith('Count')),
        code: `int[] numbers = [${numbers.join(', ')}];
string[] words = [${words.map((w) => `"${w}"`).join(', ')}];
${lines.map((l) => `Console.WriteLine(${l.code});`).join('\n')}

static int Total(params int[] values) => values.Sum();
static int Count(params object[] values) => values.Length;`,
        output: lines.map((l) => l.out).join('\n'),
        why: `${lines.map((l) => cap(l.why)).join('. ')}.`,
      };
    },
  }),
  ...gen({
    family: 'cs-generic-classes',
    difficulty: 4,
    hints: [
      'Static members belong to each closed generic type, such as `Tracker<int>`, not to the generic definition.',
    ],
    count: 6,
    exclude: ['2\n1\n0', 'Int32\nString\nchanged\nString\nDouble'],
    params: (r) => ({
      created: Array.from({ length: r.int(3, 6) }, () =>
        r.pick(['int', 'string', 'int', 'bool'] as const),
      ),
    }),
    render: ({ created }) => {
      const types = ['int', 'string', 'double', 'bool'] as const;
      const count = (t: string) => created.filter((c) => c === t).length;
      const printed = types.filter((t) => t !== 'bool' || count('bool') > 0);
      const never = printed.filter((t) => count(t) === 0);
      return {
        interesting: never.length > 0 && new Set(created).size >= 2,
        code: `${created.map((t) => `_ = new Tracker<${t}>();`).join('\n')}
${printed.map((t) => `Console.WriteLine(Tracker<${t}>.Created);`).join('\n')}

class Tracker<T>
{
    public static int Created { get; private set; }

    public Tracker() => Created++;
}`,
        output: printed.map((t) => String(count(t))).join('\n'),
        why: `Each closed type, such as \`Tracker<int>\` or \`Tracker<string>\`, is a separate type with its own static \`Created\`, so each counts only its own constructions: ${printed
          .map((t) => `${count(t)} for \`Tracker<${t}>\``)
          .join(
            ', ',
          )}. ${never.map((t) => `\`Tracker<${t}>\``).join(' and ')} ${never.length === 1 ? 'was' : 'were'} never constructed, so ${never.length === 1 ? 'its counter is' : 'their counters are'} still 0.`,
      };
    },
  }),
  ...gen({
    family: 'cs-overload-generic-methods',
    difficulty: 5,
    hints: [
      'A generic method whose `T` matches the argument exactly beats a non-generic one that needs a conversion; on a tie, the non-generic method wins.',
    ],
    count: 7,
    exclude: ['generic Int32\ngeneric String\nobject', 'int\ngeneric Int64\ngeneric Int32'],
    params: (r) => {
      const plain = (['int', 'object', 'long'] as const).filter(() => r.chance(0.55));
      if (plain.length === 0) return undefined;
      const args = r.sample(GENERIC_ARGS, 3);
      const explicit = r.chance(0.4) ? r.pick(['long', 'int', 'object'] as const) : undefined;
      return { plain: [...plain] as string[], args, explicit };
    },
    render: ({ plain, args, explicit }) => {
      const pick = (a: GenericArg) => (plain.includes(a.type) ? a.type : `generic ${a.name}`);
      const names: Record<string, string> = { int: 'Int32', long: 'Int64', object: 'Object' };
      const lines = args.map(pick);
      if (explicit) lines.push(`generic ${names[explicit]}`);
      const reasons = args.map((a, i) =>
        plain.includes(a.type)
          ? `\`${a.code}\` is an exact match for \`Show(${a.type})\` and for \`Show<${a.type}>\`; on that tie the non-generic method wins`
          : `\`${a.code}\` infers \`T\` as \`${a.type}\`, an exact match, which beats ${
              a.type === 'object' ? 'the other overloads' : 'any overload that needs a conversion'
            }: ${lines[i]}`,
      );
      if (explicit)
        reasons.push(
          `\`Show<${explicit}>(5)\` names the type argument, so only the generic method is a candidate`,
        );
      return {
        interesting:
          lines.some((l) => l.startsWith('generic')) && lines.some((l) => !l.startsWith('generic')),
        code: `${args.map((a) => `Printer.Show(${a.code});`).join('\n')}${explicit ? `\nPrinter.Show<${explicit}>(5);` : ''}

static class Printer
{
${plain.map((t) => `    public static void Show(${t} value) => Console.WriteLine("${t}");`).join('\n')}
    public static void Show<T>(T value) => Console.WriteLine($"generic {typeof(T).Name}");
}`,
        output: lines.join('\n'),
        why: `${reasons.map(cap).join('. ')}.`,
      };
    },
  }),
];

// ---------------------------------------------------------------- delegates and events

type Handler = 'Double' | 'Square' | 'Increment' | 'Negate';

const HANDLERS: Record<Handler, { body: string; f: (x: number) => number; label: string }> = {
  Double: { body: 'x * 2', f: (x) => x * 2, label: 'double' },
  Square: { body: 'x * x', f: (x) => x * x, label: 'square' },
  Increment: { body: 'x + 1', f: (x) => x + 1, label: 'increment' },
  Negate: { body: '-x', f: (x) => -x, label: 'negate' },
};

type EventStep =
  | { op: 'set'; t: number }
  | { op: 'sub'; h: 'log' | 'alarm' }
  | { op: 'unsub'; h: 'log' | 'alarm' }
  | { op: 'unsubLambda' };

export const delegatesGenerated: readonly QuestionSource[] = [
  ...gen({
    family: 'cs-delegate-func-action',
    difficulty: 1,
    hints: ['A `Func<int, int>` is called like a method; the inner call runs first.'],
    count: 6,
    exclude: ['[log] 5', '3\n4\nFalse'],
    params: (r) => ({ a: r.int(1, 9), b: r.int(2, 5), n: r.int(1, 9) }),
    render: ({ a, b, n }) => {
      const fg = n * b + a;
      const gf = (n + a) * b;
      return {
        code: `Func<int, int> add = x => x + ${a};
Func<int, int> times = x => x * ${b};
Action<int> log = value => Console.WriteLine($"[log] {value}");
log(add(times(${n})));
log(times(add(${n})));`,
        output: `[log] ${fg}\n[log] ${gf}`,
        why: `The inner call runs first. \`add(times(${n}))\`: ${n} × ${b} = ${n * b}, plus ${a} = ${fg}. \`times(add(${n}))\`: ${n} + ${a} = ${n + a}, times ${b} = ${gf}. \`log\` is an \`Action<int>\`: it takes the value and returns nothing.`,
      };
    },
  }),
  ...gen({
    family: 'cs-lambda-closures',
    difficulty: 3,
    hints: [
      'A lambda captures the variable, not its value. A `for` loop has one variable for the whole loop; `foreach` gets a new one per iteration.',
    ],
    count: 7,
    exclude: ['333', '012', '50'],
    params: (r) => ({
      start: r.int(0, 3),
      n: r.int(2, 4),
      k: r.int(2, 9),
      loop: r.pick(['for', 'foreach', 'copy'] as const),
    }),
    render: ({ start, n, k, loop }) => {
      const end = start + n;
      const values = Array.from({ length: n }, (_, i) => (loop === 'for' ? end : start + i) * k);
      const head =
        loop === 'foreach'
          ? `foreach (var i in Enumerable.Range(${start}, ${n}))
{
    results.Add(() => i * ${k});
}`
          : loop === 'for'
            ? `for (int i = ${start}; i < ${end}; i++)
{
    results.Add(() => i * ${k});
}`
            : `for (int i = ${start}; i < ${end}; i++)
{
    int copy = i;
    results.Add(() => copy * ${k});
}`;
      return {
        code: `var results = new List<Func<int>>();
${head}
Console.WriteLine(string.Join(",", results.Select(f => f())));`,
        output: values.join(','),
        why:
          loop === 'for'
            ? `A \`for\` loop has one variable \`i\` for the whole loop. Every lambda captures that same variable, and they only run after the loop has ended with \`i == ${end}\`, so each returns ${end} × ${k} = ${end * k}.`
            : loop === 'foreach'
              ? `\`foreach\` declares a new \`i\` for each iteration, so each lambda captures its own value: ${Array.from({ length: n }, (_, i) => start + i).join(', ')}, each times ${k}.`
              : `\`copy\` is declared inside the loop body, so each iteration has its own variable and each lambda keeps its own value: ${Array.from({ length: n }, (_, i) => start + i).join(', ')}, each times ${k}.`,
      };
    },
  }),
  ...gen(
    {
      family: 'cs-lambda-closures',
      difficulty: 3,
      hints: ['A lambda reads a captured variable when it runs, and can change it.'],
      count: 6,
      exclude: ['333', '012', '50'],
      params: (r) => ({
        rate: r.int(2, 5),
        rate2: r.int(6, 10),
        amount: r.int(2, 12),
        step: r.int(2, 5),
        calls: r.int(2, 3),
      }),
      render: ({ rate, rate2, amount, step, calls }) => {
        const nexts = Array.from({ length: calls }, (_, i) => (i + 1) * step);
        return {
          code: `int rate = ${rate};
Func<int, int> price = amount => amount * rate;
Console.WriteLine(price(${amount}));
rate = ${rate2};
Console.WriteLine(price(${amount}));

int calls = 0;
Func<int> next = () => ++calls * ${step};
${Array.from({ length: calls }, () => 'next();').join('\n')}
Console.WriteLine(calls);`,
          output: `${amount * rate}\n${amount * rate2}\n${calls}`,
          why: `\`price\` captures the variable \`rate\`, not its value when the lambda was created: the first call uses ${rate} (${amount * rate}), the second the new value ${rate2} (${amount * rate2}). \`next\` changes the captured \`calls\` each time it runs (returning ${nexts.join(', ')}, which are discarded), and that change is visible outside: ${calls}.`,
        };
      },
    },
    'c',
  ),
  ...gen({
    family: 'cs-multicast-delegates',
    difficulty: 4,
    hints: [
      'A multicast delegate calls every handler in order with the same argument; the call returns the last handler’s result. `-=` removes the last matching handler.',
    ],
    count: 7,
    exclude: ['double 3\nsquare 3\n9', 'ping\npong'],
    params: (r) => {
      const names = Object.keys(HANDLERS) as Handler[];
      const added = Array.from({ length: r.int(3, 4) }, () => r.pick(names));
      const removed = r.chance(0.75) ? r.pick(names) : undefined;
      return { added, removed, x: r.int(2, 6) };
    },
    render: ({ added, removed, x }) => {
      const list = [...added];
      const at = removed ? list.lastIndexOf(removed) : -1;
      if (at >= 0) list.splice(at, 1);
      const used = [...new Set([...added, ...(removed ? [removed] : [])])];
      const last = list[list.length - 1];
      const result = last ? HANDLERS[last].f(x) : 0;
      const removal = !removed
        ? ''
        : at < 0
          ? ` \`-= ${removed}\` does nothing: that method is not in the list.`
          : added.filter((h) => h === removed).length > 1
            ? ` \`-= ${removed}\` removes only its last occurrence.`
            : ` \`-= ${removed}\` removes it.`;
      return {
        interesting: list.length >= 2 && new Set(added).size >= 2,
        code: `Func<int, int> steps = ${added[0]};
${added
  .slice(1)
  .map((h) => `steps += ${h};`)
  .join('\n')}${removed ? `\nsteps -= ${removed};` : ''}
Console.WriteLine(steps(${x}));

${used
  .map(
    (h) => `static int ${h}(int x)
{
    Console.WriteLine("${HANDLERS[h].label} " + x);
    return ${HANDLERS[h].body};
}`,
  )
  .join('\n\n')}`,
        output: [...list.map((h) => `${HANDLERS[h].label} ${x}`), String(result)].join('\n'),
        why: `The invocation list ends up as ${list.map((h) => `\`${h}\``).join(', ')}.${removal} Calling \`steps(${x})\` runs each of them in order, each with the original argument ${x}: the results are not chained. The call returns the last handler's result, ${result}; the others are discarded.`,
      };
    },
  }),
  ...gen({
    family: 'cs-event-handler-pattern',
    difficulty: 4,
    hints: [
      'Handlers run in subscription order. `-=` only removes a handler that equals one in the list, so a new lambda removes nothing.',
    ],
    count: 7,
    exclude: ['now 50\nnow 75\naudit\nnow 80', 'logged 7'],
    params: (r) => {
      const limit = r.pick([25, 30, 35]);
      const set = (): EventStep => ({
        op: 'set',
        t: r.pick([limit - r.int(1, 9), limit, limit + r.int(1, 9)]),
      });
      // One report with only `log`, then `alarm` joins, then one change to the subscriptions.
      const change = r.pick<EventStep>([
        { op: 'unsub', h: 'log' },
        { op: 'unsub', h: 'alarm' },
        { op: 'unsubLambda' },
        { op: 'sub', h: 'log' },
      ]);
      const steps: EventStep[] = [
        { op: 'sub', h: 'log' },
        set(),
        { op: 'sub', h: 'alarm' },
        ...(r.chance(0.3) ? [{ op: 'sub', h: 'alarm' } as const] : []),
        set(),
        change,
        set(),
      ];
      return { limit, steps };
    },
    render: ({ limit, steps }) => {
      let subs: ('log' | 'alarm')[] = [];
      const out: string[] = [];
      const reports: string[] = [];
      let alarmSilent = false;
      for (const s of steps) {
        if (s.op === 'sub') subs.push(s.h);
        else if (s.op === 'unsub') {
          const at = subs.lastIndexOf(s.h);
          if (at >= 0) subs = subs.filter((_, i) => i !== at);
        } else if (s.op === 'set') {
          for (const h of subs) {
            if (h === 'log') out.push(`now ${s.t}`);
            else if (s.t > limit) out.push('alarm');
            else alarmSilent = true;
          }
          const names = subs.map((h) => `\`${h}\``);
          reports.push(`\`Report(${s.t})\` runs ${names.length ? names.join(', ') : 'nothing'}`);
        }
      }
      const changeStep = steps[steps.length - 2]!;
      const changeWhy =
        changeStep.op === 'unsubLambda'
          ? '`-=` with a new lambda removes nothing: it is a different delegate from `log`, even with the same code'
          : changeStep.op === 'sub'
            ? 'subscribing `log` a second time makes it run twice'
            : changeStep.op === 'unsub' &&
                changeStep.h === 'alarm' &&
                steps.filter((s) => s.op === 'sub' && s.h === 'alarm').length > 1
              ? '`-= alarm` removes only its last subscription, so one `alarm` remains'
              : `\`-= ${changeStep.op === 'unsub' ? changeStep.h : ''}\` removes it`;
      const line = (s: EventStep) =>
        s.op === 'set'
          ? `sensor.Report(${s.t});`
          : s.op === 'sub'
            ? `sensor.Changed += ${s.h};`
            : s.op === 'unsub'
              ? `sensor.Changed -= ${s.h};`
              : 'sensor.Changed -= (sender, t) => Console.WriteLine($"now {t}");';
      return {
        interesting:
          out.includes('alarm') && (alarmSilent || out.filter((o) => o === 'alarm').length > 1),
        code: `var sensor = new Sensor();
EventHandler<int> log = (sender, t) => Console.WriteLine($"now {t}");
EventHandler<int> alarm = (sender, t) =>
{
    if (t > ${limit}) Console.WriteLine("alarm");
};
${steps.map(line).join('\n')}

class Sensor
{
    public event EventHandler<int>? Changed;

    public void Report(int value) => Changed?.Invoke(this, value);
}`,
        output: out.join('\n'),
        why: `Each \`Report\` runs the handlers subscribed at that moment, in subscription order, and \`alarm\` prints only above ${limit}. ${cap(changeWhy)}. So ${reports.join('; ')}.`,
      };
    },
  }),
];
