import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs, type GeneratedOutputs } from '../generated';

/**
 * Generated versions of the C# fundamentals output questions (see ../generated.ts):
 * value and reference types, nullable types, pattern matching. Each `render`
 * works out the output with the same rules C# uses (copying, lifted operators,
 * switch arms in order); the build compiles and runs every program with the
 * real C# runner and fails if it prints anything else.
 */

/** C# prints booleans as `True` and `False`. */
const cb = (v: boolean): string => (v ? 'True' : 'False');

/** Versions of one template; `tag` keeps ids unique when a family has several templates. */
function gen<P>(spec: Omit<GeneratedOutputs<P>, 'language'>, tag = ''): QuestionSource[] {
  const questions = generatedOutputs({ ...spec, language: 'csharp' });
  return tag
    ? questions.map((q) => ({ ...q, id: q.id.replace('-gen-', `-gen-${tag}`) }))
    : questions;
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- value and reference types

const VALUE_TYPES = [
  { type: 'Point', field: 'X' },
  { type: 'Counter', field: 'Value' },
  { type: 'Cell', field: 'Amount' },
  { type: 'Score', field: 'Points' },
] as const;

interface Comparison {
  readonly code: string;
  readonly result: boolean;
  readonly why: string;
  readonly kind: 'record' | 'class' | 'string';
}

export const valueReferenceGenerated: readonly QuestionSource[] = [
  ...gen({
    family: 'cs-copy-semantics',
    difficulty: 1,
    hints: [
      'Assigning a struct copies the whole value; assigning a class instance copies a reference to the same object.',
    ],
    count: 7,
    exclude: ['1', '5', '9', 'hi'],
    params: (r) => ({
      kind: r.pick(['struct', 'class'] as const),
      t: r.pick(VALUE_TYPES),
      x: r.int(1, 9),
      d: r.int(1, 9),
      k: r.int(2, 5),
    }),
    render: ({ kind, t, x, d, k }) => {
      const struct = kind === 'struct';
      const a = struct ? x * k : (x + d) * k;
      const b = struct ? x + d : a;
      return {
        code: `var a = new ${t.type}(${x});
var b = a;
b.${t.field} += ${d};
a.${t.field} *= ${k};
Console.WriteLine($"{a.${t.field}} {b.${t.field}}");

${kind} ${t.type}
{
    public int ${t.field};
    public ${t.type}(int value) => ${t.field} = value;
}`,
        output: `${a} ${b}`,
        why: struct
          ? `\`${t.type}\` is a struct, so \`var b = a\` copies the value. \`b.${t.field} += ${d}\` changes only the copy (${x} + ${d} = ${b}), and \`a.${t.field} *= ${k}\` only \`a\` (${x} × ${k} = ${a}).`
          : `\`${t.type}\` is a class, so \`var b = a\` copies the reference: both variables name the same object. \`b.${t.field} += ${d}\` makes it ${x + d}, then \`a.${t.field} *= ${k}\` makes it ${a}, and both lines read that one object.`,
      };
    },
  }),
  ...gen({
    family: 'cs-parameter-passing',
    difficulty: 2,
    hints: [
      'Arguments are passed by value unless the parameter is `ref`, `out` or `in`. For a class, the value passed is the reference.',
    ],
    count: 7,
    exclude: ['1', '0', '3'],
    params: (r) => ({
      kind: r.pick(['class', 'struct'] as const),
      byRef: r.chance(0.5),
      start: r.int(1, 9),
      add: r.int(2, 9),
      reset: r.int(10, 30),
    }),
    render: ({ kind, byRef, start, add, reset }) => {
      const output = byRef ? reset + 1 : kind === 'class' ? start + add : start;
      const ref = byRef ? 'ref ' : '';
      return {
        code: `var counter = new Counter { Value = ${start} };
Change(${ref}counter);
Console.WriteLine(counter.Value);

static void Change(${ref}Counter c)
{
    c.Value += ${add};
    c = new Counter { Value = ${reset} };
    c.Value++;
}

${kind} Counter { public int Value; }`,
        output: String(output),
        why: byRef
          ? `With \`ref\`, \`c\` is the caller's variable itself. \`c = new Counter { Value = ${reset} }\` replaces what \`counter\` holds, and \`c.Value++\` then makes it ${output}; the earlier \`+= ${add}\` was lost with the old value.`
          : kind === 'class'
            ? `\`c\` receives a copy of the reference, so \`c.Value += ${add}\` changes the caller's object (${start} + ${add} = ${output}). Then \`c = new Counter ...\` only points the parameter at a new object: \`counter\` still refers to the first one, which nothing changes after that.`
            : `\`Counter\` is a struct passed without \`ref\`, so \`c\` is a copy. Every change in \`Change\`, including the new value, happens to that copy, and \`counter.Value\` is still ${start}.`,
      };
    },
  }),
  ...gen({
    family: 'cs-equality',
    difficulty: 3,
    hints: [
      '`==` on classes compares references unless the type overloads it. Records and strings compare by value.',
    ],
    count: 7,
    exclude: ['True', 'False'],
    params: (r) => {
      const amount = r.int(2, 20);
      const sameAmount = r.chance(0.6);
      const other = sameAmount ? amount : amount + r.int(1, 5);
      const currency = r.pick(['EUR', 'USD', 'GBP']);
      const tag = r.pick(['sale', 'new', 'promo', 'gift']);
      const pool: Comparison[] = [
        {
          code: 'm1 == m2',
          result: sameAmount,
          kind: 'record',
          why: sameAmount
            ? '`m1 == m2` is `True`: records compare their property values'
            : `\`m1 == m2\` is \`False\`: the records hold different amounts (${amount} and ${other})`,
        },
        {
          code: 'm1.Equals(m2)',
          result: sameAmount,
          kind: 'record',
          why: `\`m1.Equals(m2)\` is \`${cb(sameAmount)}\`: for a record, \`Equals\` compares the values, like \`==\``,
        },
        {
          code: 'ReferenceEquals(m1, m2)',
          result: false,
          kind: 'record',
          why: '`ReferenceEquals(m1, m2)` is `False`: they are two different objects',
        },
        {
          code: 'm1 == m3',
          result: true,
          kind: 'record',
          why: '`m1 == m3` is `True`: `m3` is the same object',
        },
        {
          code: `m1 == m1 with { Amount = ${amount} }`,
          result: true,
          kind: 'record',
          why: `\`m1 with { Amount = ${amount} }\` is a new record with the same values, so it equals \`m1\``,
        },
        {
          code: 't1 == t2',
          result: false,
          kind: 'class',
          why: '`t1 == t2` is `False`: `Tag` is a class without its own `==`, so it compares references',
        },
        {
          code: 't1.Equals(t2)',
          result: false,
          kind: 'class',
          why: '`t1.Equals(t2)` is `False`: a class inherits `object.Equals`, which compares references',
        },
        {
          code: 't1 == t3',
          result: true,
          kind: 'class',
          why: '`t1 == t3` is `True`: both variables refer to the same object',
        },
        {
          code: 't1.Name == t2.Name',
          result: true,
          kind: 'string',
          why: '`t1.Name == t2.Name` is `True`: strings compare their characters',
        },
      ];
      const lines = r.sample(pool, 4);
      const results = new Set(lines.map((l) => l.result));
      const kinds = new Set(lines.map((l) => l.kind));
      if (results.size < 2 || !kinds.has('record') || !kinds.has('class')) return undefined;
      return { lines, amount, other, currency, tag };
    },
    render: ({ lines, amount, other, currency, tag }) => ({
      code: `var m1 = new Money(${amount}, "${currency}");
var m2 = new Money(${other}, "${currency}");
var m3 = m1;
var t1 = new Tag("${tag}");
var t2 = new Tag("${tag}");
var t3 = t1;
${lines.map((l) => `Console.WriteLine(${l.code});`).join('\n')}

record Money(int Amount, string Currency);

class Tag(string name)
{
    public string Name { get; } = name;
}`,
      output: lines.map((l) => cb(l.result)).join('\n'),
      why: `${lines.map((l) => cap(l.why)).join('. ')}.`,
    }),
  }),
  ...gen({
    family: 'cs-boxing',
    difficulty: 4,
    hints: [
      'Converting a value type to `object` boxes it: the box holds a copy, and `==` on two `object`s compares references.',
    ],
    count: 6,
    exclude: ['1', 'False\nTrue', 'True\nInt32', '2'],
    params: (r) => ({ a: r.int(2, 30), b: r.int(1, 9), name: r.pick(['n', 'count', 'total']) }),
    render: ({ a, b, name }) => ({
      code: `int ${name} = ${a};
object boxed = ${name};
${name} += ${b};
object other = ${a};
Console.WriteLine($"{${name}} {boxed}");
Console.WriteLine(boxed == other);
Console.WriteLine(boxed.Equals(other));`,
      output: `${a + b} ${a}\nFalse\nTrue`,
      why: `Boxing copies the value ${a} into a new object, so \`${name} += ${b}\` (now ${a + b}) does not change the box. \`other\` is a second box holding ${a}: \`==\` on two \`object\` variables compares references, so it is \`False\`, while \`Equals\` compares the boxed values and is \`True\`.`,
    }),
  }),
  ...gen(
    {
      family: 'cs-boxing',
      difficulty: 4,
      hints: [
        'A struct stored in an interface variable is boxed; casting it back to the struct copies it out of the box.',
      ],
      count: 6,
      exclude: ['1', 'False\nTrue', 'True\nInt32', '2'],
      params: (r) => ({ before: r.int(1, 3), copyCalls: r.int(1, 3), after: r.int(0, 2) }),
      render: ({ before, copyCalls, after }) => {
        const boxed = before + after;
        const copy = before + copyCalls;
        const calls = (target: string, n: number) =>
          Array.from({ length: n }, () => `${target}.Increment();`);
        return {
          interesting: boxed !== copy,
          code: `ICounter counter = new Counter();
${[
  ...calls('counter', before),
  'var copy = (Counter)counter;',
  ...calls('copy', copyCalls),
  ...calls('counter', after),
].join('\n')}
Console.WriteLine(((Counter)counter).Value);
Console.WriteLine(copy.Value);

interface ICounter { void Increment(); }

struct Counter : ICounter
{
    public int Value;
    public void Increment() => Value++;
}`,
          output: `${boxed}\n${copy}`,
          why: `\`counter\` holds a boxed \`Counter\`; calls through the interface change the struct inside the box (${after ? `${before} before the cast and ${after} after it: ${boxed}` : `${before}, all before the cast`}). \`(Counter)counter\` copies the struct out of the box, so \`copy\` starts at ${before} and its own ${copyCalls === 1 ? 'call makes' : `${copyCalls} calls make`} it ${copy}, without touching the box.`,
        };
      },
    },
    'i',
  ),
];

// ---------------------------------------------------------------- nullable types

const show = (v: number | null): string => (v === null ? 'null' : String(v));

type NullStep = { op: 'coalesce'; k: number } | { op: 'add'; k: number } | { op: 'clear' };

export const nullableGenerated: readonly QuestionSource[] = [
  ...gen({
    family: 'cs-null-coalescing',
    difficulty: 1,
    hints: [
      '`a ?? b` is `a` unless `a` is `null`, then `b`. `x?.Member` is `null` when `x` is `null` instead of throwing.',
    ],
    count: 7,
    exclude: ['10', '3', '-1'],
    params: (r) => ({
      a: r.chance(0.5) ? null : r.int(1, 20),
      b: r.chance(0.5) ? null : r.int(1, 20),
      k: r.int(21, 99),
      name: r.pick([null, null, 'Ada', 'Linus', 'Grace', '']),
    }),
    render: ({ a, b, k, name }) => {
      const first = a ?? b ?? k;
      const length = name === null ? -1 : name.length;
      const interesting = a !== null || b !== null || name !== null;
      const source =
        a !== null
          ? '`a`'
          : b !== null
            ? '`a` is `null`, so `b`'
            : 'both are `null`, so the last fallback';
      return {
        interesting,
        code: `int? a = ${show(a)};
int? b = ${show(b)};
string? name = ${name === null ? 'null' : `"${name}"`};
Console.WriteLine(a ?? b ?? ${k});
Console.WriteLine(name?.Length ?? -1);`,
        output: `${first}\n${length}`,
        why: `\`??\` takes the first value that is not \`null\`: ${source}, ${first}. ${
          name === null
            ? '`name` is `null`, so `name?.Length` is `null` instead of throwing, and `?? -1` gives `-1`.'
            : `\`name\` is not \`null\`, so \`name?.Length\` is its length, ${length}${name === '' ? ' (an empty string is not `null`)' : ''}.`
        }`,
      };
    },
  }),
  ...gen(
    {
      family: 'cs-null-coalescing',
      difficulty: 3,
      hints: ['`??` has lower precedence than `+`.'],
      count: 6,
      exclude: ['10', '3', '-1'],
      params: (r) => ({ a: r.int(1, 30), b: r.int(1, 30) }),
      render: ({ a, b }) => ({
        code: `int? a = ${a};
int? b = ${b};
Console.WriteLine((a ?? 0) + (b ?? 0));
Console.WriteLine(a ?? 0 + b ?? 0);`,
        output: `${a + b}\n${a}`,
        why: `With parentheses, both fallbacks apply first: ${a} + ${b} = ${a + b}. Without them, \`+\` binds tighter than \`??\`, so the second line means \`a ?? ((0 + b) ?? 0)\`. \`a\` is not \`null\`, so it prints just ${a}: a classic bug when summing nullable values.`,
      }),
    },
    'p',
  ),
  ...gen({
    family: 'cs-nullable-members',
    difficulty: 2,
    hints: [
      '`HasValue` tells whether a `Nullable<T>` holds a value. `GetValueOrDefault()` returns the value, or the type’s default (or the default you pass).',
    ],
    count: 6,
    exclude: ['False\n0', 'True\n4', '9'],
    params: (r) => {
      const values = [
        null,
        r.chance(0.5) ? 0 : r.int(1, 9),
        r.int(1, 20),
        r.chance(0.4) ? null : r.int(1, 9),
      ];
      return { values: r.sample(values, 3), k: r.int(5, 50) };
    },
    render: ({ values, k }) => {
      const line = (v: number | null) => `${cb(v !== null)} ${v ?? 0} ${v ?? k}`;
      const hasZero = values.includes(0);
      return {
        interesting: values.includes(null) && values.some((v) => v !== null),
        code: `int?[] discounts = [${values.map(show).join(', ')}];
foreach (var d in discounts)
{
    Console.WriteLine($"{d.HasValue} {d.GetValueOrDefault()} {d.GetValueOrDefault(${k})}");
}`,
        output: values.map(line).join('\n'),
        why: `For a value, \`HasValue\` is \`True\` and both \`GetValueOrDefault\` calls return it. For \`null\`, \`HasValue\` is \`False\`, \`GetValueOrDefault()\` returns \`default(int)\`, 0, and \`GetValueOrDefault(${k})\` returns ${k}.${
          hasZero
            ? ' A stored `0` is still a value: only `HasValue` tells it apart from `null` in the middle column.'
            : ''
        }`,
      };
    },
  }),
  ...gen({
    family: 'cs-lifted-operators',
    difficulty: 3,
    hints: [
      'Arithmetic with a `null` operand gives `null`. Comparisons such as `<` and `>=` are `false` when either side is `null`.',
    ],
    count: 7,
    exclude: ['True', 'False\nFalse', 'True\nFalse', 'no'],
    params: (r) => {
      const a = r.int(1, 9);
      const c = r.int(1, 9);
      if (a === c) return undefined;
      const pool = [
        { code: 'a + c ?? -1', out: String(a + c), b: false, why: `\`a + c\` is ${a + c}` },
        {
          code: 'a * b ?? -1',
          out: '-1',
          b: true,
          why: '`a * b` is `null` because `b` is, so `?? -1` gives -1',
        },
        {
          code: 'a < c',
          out: cb(a < c),
          b: false,
          why: `\`a < c\` is \`${cb(a < c)}\`: both have values, so ${a} and ${c} compare normally`,
        },
        {
          code: 'a >= c',
          out: cb(a >= c),
          b: false,
          why: `\`a >= c\` is \`${cb(a >= c)}\`: both have values, so ${a} and ${c} compare normally`,
        },
        { code: 'a < b', out: 'False', b: true, why: '`a < b` is `False` because `b` is `null`' },
        {
          code: 'a >= b',
          out: 'False',
          b: true,
          why: '`a >= b` is `False` as well: with `null`, every `<`, `>`, `<=` and `>=` is `False`',
        },
        {
          code: '!(a < b)',
          out: 'True',
          b: true,
          why: '`!(a < b)` is `True`: it negates `False`, so with `null`, "not less than" is not the same as `>=`',
        },
        { code: 'b == null', out: 'True', b: true, why: '`b == null` is `True`' },
        {
          code: 'a != b',
          out: 'True',
          b: true,
          why: '`a != b` is `True`: a value never equals `null`',
        },
      ];
      const lines = r.sample(pool, 4);
      if (lines.filter((l) => l.b).length < 2 || lines.every((l) => l.b)) return undefined;
      return { a, c, lines };
    },
    render: ({ a, c, lines }) => ({
      code: `int? a = ${a};
int? b = null;
int? c = ${c};
${lines.map((l) => `Console.WriteLine(${l.code});`).join('\n')}`,
      output: lines.map((l) => l.out).join('\n'),
      why: `Operators on nullable values are lifted. ${lines.map((l) => cap(l.why)).join('. ')}.`,
    }),
  }),
  ...gen(
    {
      family: 'cs-lifted-operators',
      difficulty: 3,
      hints: ['`bool?` uses three-valued logic: `null` means "unknown".'],
      count: 6,
      exclude: ['True', 'False\nFalse', 'True\nFalse', 'no'],
      params: (r) => {
        const names = ['yes', 'no', 'unknown'] as const;
        const lines = Array.from({ length: 3 }, () => ({
          x: r.pick(names),
          op: r.pick(['&', '|'] as const),
          y: r.pick(names),
        }));
        if (!lines.every((l) => l.x === 'unknown' || l.y === 'unknown')) return undefined;
        return { lines };
      },
      render: ({ lines }) => {
        const value = { yes: true, no: false, unknown: null } as const;
        const evaluate = (x: boolean | null, op: '&' | '|', y: boolean | null): boolean | null => {
          if (op === '&') {
            if (x === false || y === false) return false;
            return x === null || y === null ? null : true;
          }
          if (x === true || y === true) return true;
          return x === null || y === null ? null : false;
        };
        const fmt = (v: boolean | null) => (v === null ? 'null' : cb(v));
        const results = lines.map((l) => evaluate(value[l.x], l.op, value[l.y]));
        const reason = (l: (typeof lines)[number], v: boolean | null) =>
          `\`${l.x} ${l.op} ${l.y}\` is \`${fmt(v)}\`${
            v === null
              ? ': the unknown value could still decide it'
              : l.op === '&' && v === false && (l.x === 'unknown' || l.y === 'unknown')
                ? ': `false &` anything is `false`, known or not'
                : l.op === '|' && v === true && (l.x === 'unknown' || l.y === 'unknown')
                  ? ': `true |` anything is `true`, known or not'
                  : ''
          }`;
        const keys = lines.map((l) => `${l.x}${l.op}${l.y}`);
        return {
          interesting: new Set(keys).size === keys.length && results.some((v) => v !== null),
          code: `bool? yes = true;
bool? no = false;
bool? unknown = null;
${lines.map((l) => `Console.WriteLine(Show(${l.x} ${l.op} ${l.y}));`).join('\n')}

static string Show(bool? value) => value?.ToString() ?? "null";`,
          output: results.map(fmt).join('\n'),
          why: `\`&\` and \`|\` on \`bool?\` give \`null\` only when the unknown value matters. ${lines
            .map((l, i) => cap(reason(l, results[i]!)))
            .join('. ')}.`,
        };
      },
    },
    'b',
  ),
  ...gen({
    family: 'cs-null-coalescing-assignment',
    difficulty: 3,
    hints: ['`x ??= value` assigns only when `x` is `null`. Adding to `null` gives `null`.'],
    count: 7,
    exclude: ['1', 'guest'],
    params: (r) => {
      const steps: NullStep[] = [{ op: 'coalesce', k: r.int(2, 9) }];
      const length = r.int(4, 5);
      while (steps.length < length) {
        const last = steps[steps.length - 1]!;
        const op = r.pick(['coalesce', 'add', 'add', 'clear'] as const);
        if (op === 'clear' && last.op === 'clear') continue;
        steps.push(op === 'clear' ? { op } : { op, k: op === 'add' ? r.int(1, 9) : r.int(10, 40) });
      }
      return { steps, name: r.pick(['total', 'limit', 'score', 'stock']) };
    },
    render: ({ steps, name }) => {
      let v: number | null = null;
      let skipped = false;
      let nullAdd = false;
      const notes: string[] = [];
      for (const s of steps) {
        if (s.op === 'coalesce') {
          if (v === null) {
            v = s.k;
            notes.push(`\`??= ${s.k}\` assigns ${s.k}`);
          } else {
            skipped = true;
            notes.push(`\`??= ${s.k}\` does nothing (${v} is not \`null\`)`);
          }
        } else if (s.op === 'add') {
          if (v === null) {
            nullAdd = true;
            notes.push(`\`+= ${s.k}\` leaves \`null\``);
          } else {
            notes.push(`\`+= ${s.k}\` gives ${v + s.k}`);
            v += s.k;
          }
        } else {
          v = null;
          notes.push('`= null` clears it');
        }
      }
      const line = (s: NullStep) =>
        s.op === 'coalesce'
          ? `${name} ??= ${s.k};`
          : s.op === 'add'
            ? `${name} += ${s.k};`
            : `${name} = null;`;
      return {
        interesting: skipped || nullAdd,
        code: `int? ${name} = null;
${steps.map(line).join('\n')}
Console.WriteLine(${name}?.ToString() ?? "null");`,
        output: show(v),
        why: `\`${name}\` starts as \`null\`. ${notes.map(cap).join('; ')}. So it prints ${show(v)}.`,
      };
    },
  }),
];

// ---------------------------------------------------------------- pattern matching

const SCALES = [
  ['small', 'medium', 'large'],
  ['cold', 'mild', 'hot'],
  ['low', 'mid', 'high'],
] as const;

const HOMES = ['NL', 'DE', 'FR', 'US'] as const;
const FEES = ['2.5', '3', '4.95', '5', '7.5', '12', '15', '20'] as const;

interface ShipOrder {
  readonly total: number;
  readonly country: string;
  readonly member: boolean;
}

interface Arm {
  readonly pattern: string;
  readonly fee: string;
  readonly test: (o: ShipOrder) => boolean;
  readonly why: string;
}

type LogicalForm = 'range-or' | 'not-range' | 'not-not' | 'outside' | 'not-gt-or';

interface TypedItem {
  readonly code: string;
  readonly kind: 'int' | 'string' | 'null' | 'other';
  readonly value?: number | string;
  readonly note?: string;
}

const TYPED_ITEMS: readonly TypedItem[] = [
  { code: '1', kind: 'int', value: 1 },
  { code: '-5', kind: 'int', value: -5 },
  { code: '12', kind: 'int', value: 12 },
  { code: '"two"', kind: 'string', value: 'two' },
  { code: '"ok"', kind: 'string', value: 'ok' },
  { code: '""', kind: 'string', value: '' },
  { code: 'null', kind: 'null' },
  { code: '3.0', kind: 'other', note: '`3.0` is a `double`' },
  {
    code: "'c'",
    kind: 'other',
    note: "`'c'` is a `char`: a type pattern does not apply the implicit conversion to `int`",
  },
  { code: '42L', kind: 'other', note: '`42L` is a `long`, not an `int`' },
  { code: 'true', kind: 'other', note: '`true` is a `bool`' },
  { code: '2.5f', kind: 'other', note: '`2.5f` is a `float`' },
];

export const patternMatchingGenerated: readonly QuestionSource[] = [
  ...gen({
    family: 'cs-switch-relational',
    difficulty: 1,
    hints: [
      'A switch expression checks its arms from top to bottom and uses the first one that matches.',
    ],
    count: 7,
    exclude: ['small', 'medium', 'large'],
    params: (r) => {
      const t1 = r.int(2, 10) * 5;
      const t2 = t1 + r.int(2, 10) * 5;
      const inclusive = r.chance(0.4);
      const values = r.sample(
        [t1 - r.int(1, 4), t1, t1 + r.int(1, 4), t2 - 1, t2, t2 + r.int(1, 30)],
        4,
      );
      if (!values.includes(t1) && !values.includes(t2)) return undefined;
      return { t1, t2, inclusive, values, scale: r.pick(SCALES) };
    },
    render: ({ t1, t2, inclusive, values, scale }) => {
      const op = inclusive ? '<=' : '<';
      const label = (n: number) =>
        (inclusive ? n <= t1 : n < t1)
          ? scale[0]
          : (inclusive ? n <= t2 : n < t2)
            ? scale[1]
            : scale[2];
      const boundary = values.filter((v) => v === t1 || v === t2);
      return {
        code: `int[] values = [${values.join(', ')}];
foreach (var n in values)
{
    Console.WriteLine(Classify(n));
}

static string Classify(int n) => n switch
{
    ${op} ${t1} => "${scale[0]}",
    ${op} ${t2} => "${scale[1]}",
    _ => "${scale[2]}",
};`,
        output: values.map(label).join('\n'),
        why: `Each value takes the first arm that matches. ${values
          .map((v) => `${v} is ${label(v)}`)
          .join(', ')}. ${boundary
          .map((v) =>
            inclusive
              ? `${v} matches \`<= ${v}\` because the bound is included`
              : `${v} does not match \`< ${v}\`, so it falls to the next arm`,
          )
          .map(cap)
          .join('. ')}.`,
      };
    },
  }),
  ...gen({
    family: 'cs-property-patterns',
    difficulty: 3,
    hints: [
      'Property patterns match on the values of properties; arms are still checked in order.',
    ],
    count: 7,
    exclude: ['0', '2.5', '5', '15'],
    params: (r) => {
      const home = r.pick(HOMES);
      const threshold = r.pick([50, 75, 100, 150]);
      const [f1, f2, f3] = r.sample(FEES, 3) as [string, string, string];
      const away = r.pick(HOMES.filter((c) => c !== home));
      const orders: ShipOrder[] = Array.from({ length: 3 }, () => ({
        total: r.pick([threshold - 10, threshold, threshold + 50, 20, 300]),
        country: r.chance(0.65) ? home : away,
        member: r.chance(0.35),
      }));
      return { home, threshold, f1, f2, f3, orders, memberFirst: r.chance(0.6) };
    },
    render: ({ home, threshold, f1, f2, f3, orders, memberFirst }) => {
      const member: Arm = {
        pattern: '{ IsMember: true }',
        fee: '0',
        test: (o) => o.member,
        why: 'the member arm',
      };
      const arms: Arm[] = [
        {
          pattern: `{ Total: >= ${threshold}m, Country: "${home}" }`,
          fee: f1,
          test: (o) => o.total >= threshold && o.country === home,
          why: `the arm for ${home} orders of at least ${threshold}`,
        },
        {
          pattern: `{ Country: "${home}" }`,
          fee: f2,
          test: (o) => o.country === home,
          why: `the ${home} arm`,
        },
      ];
      if (memberFirst) arms.unshift(member);
      else arms.push(member);
      arms.push({ pattern: '_', fee: f3, test: () => true, why: 'the discard arm' });
      const hit = (o: ShipOrder) => arms.find((a) => a.test(o))!;
      const describe = (o: ShipOrder) =>
        `${o.total}${o.country === home ? ` ${home}` : ` ${o.country}`}${o.member ? ' member' : ''}`;
      const hits = new Set(orders.map(hit));
      const memberMissed = !memberFirst && orders.some((o) => o.member && hit(o) !== member);
      return {
        interesting:
          hits.size >= 2 &&
          orders.some((o) => o.member) &&
          new Set(orders.map(describe)).size === orders.length,
        code: `Order[] orders = [${orders.map((o) => `new(${o.total}m, "${o.country}", ${o.member ? 'true' : 'false'})`).join(', ')}];
foreach (var order in orders)
{
    Console.WriteLine(Shipping(order));
}

static decimal Shipping(Order o) => o switch
{
${arms.map((a) => `    ${a.pattern} => ${a.fee}m,`).join('\n')}
};

record Order(decimal Total, string Country, bool IsMember);`,
        output: orders.map((o) => hit(o).fee).join('\n'),
        why: `The first matching arm wins: ${orders
          .map((o) => `the ${describe(o)} order takes ${hit(o).why} (${hit(o).fee})`)
          .join('; ')}.${
          memberMissed
            ? ` The member arm comes after the ${home} arms, so a member in ${home} never reaches it.`
            : ''
        }`,
      };
    },
  }),
  ...gen({
    family: 'cs-logical-patterns',
    difficulty: 4,
    hints: ['In patterns, `not` binds tightest, then `and`, then `or`, like `!`, `&&` and `||`.'],
    count: 7,
    exclude: ['7\n40', '-3\n0\n12\n40', '-3\n7\n40'],
    params: (r) => {
      const values = r.sample([-8, -3, 0, 2, 5, 7, 9, 12, 15, 20, 31, 40], 5);
      const form = r.pick(['range-or', 'not-range', 'not-not', 'outside', 'not-gt-or'] as const);
      const sorted = [...values].sort((x, y) => x - y);
      const a = sorted[1]! - 1;
      const b = sorted[3]! + 1;
      // A constant outside the range (`or c` would otherwise be redundant), or two of the values.
      const outside = sorted.filter((v) => v <= a || v >= b);
      const c =
        form === 'not-not'
          ? r.sample(values, 2)
          : form === 'not-gt-or'
            ? [r.pick(sorted.slice(2))]
            : [r.pick(outside)];
      return { values, form: form as LogicalForm, a, b, c };
    },
    render: ({ values, form, a, b, c }) => {
      const [c1, c2] = c as [number, number | undefined];
      const forms: Record<
        LogicalForm,
        { pattern: string; test: (v: number) => boolean; why: string }
      > = {
        'range-or': {
          pattern: `> ${a} and < ${b} or ${c1}`,
          test: (v) => (v > a && v < b) || v === c1,
          why: `\`and\` binds tighter than \`or\`, so this is \`(> ${a} and < ${b}) or ${c1}\`: the values strictly between ${a} and ${b}, plus ${c1}`,
        },
        'not-range': {
          pattern: `not (> ${a} and < ${b})`,
          test: (v) => !(v > a && v < b),
          why: `The parentheses make \`not\` apply to the whole range: every value that is not strictly between ${a} and ${b}`,
        },
        'not-not': {
          pattern: `not ${c1} and not ${c2}`,
          test: (v) => v !== c1 && v !== c2,
          why: `\`not\` binds tightest, so this is \`(not ${c1}) and (not ${c2})\`: every value except ${c1} and ${c2}`,
        },
        outside: {
          pattern: `< ${a} or > ${b}`,
          test: (v) => v < a || v > b,
          why: `Only values below ${a} or above ${b} match; the bounds themselves do not`,
        },
        'not-gt-or': {
          pattern: `not > ${a} or ${c1}`,
          test: (v) => !(v > a) || v === c1,
          why: `\`not\` binds tightest, so this is \`(not > ${a}) or ${c1}\`: values up to and including ${a}, plus ${c1}`,
        },
      };
      const f = forms[form];
      const matched = values.filter(f.test);
      return {
        interesting: matched.length > 0 && matched.length < values.length,
        code: `int[] values = [${values.join(', ')}];
foreach (var v in values)
{
    if (v is ${f.pattern}) Console.WriteLine(v);
}`,
        output: matched.join('\n'),
        why: `${f.why}. So it prints ${matched.join(', ')}, in the array's order.`,
      };
    },
  }),
  ...gen({
    family: 'cs-list-patterns',
    difficulty: 5,
    hints: [
      'List patterns match on length and elements: `[]` is empty, `[var x]` one element, `..` any number of elements.',
    ],
    count: 7,
    exclude: ['starts with 1', 'same ends', 'one: 7', 'empty'],
    params: (r) => {
      const array = () => {
        const length = r.pick([0, 1, 2, 2, 3, 4]);
        const xs = Array.from({ length }, () => r.int(1, 9));
        if (length >= 2 && r.chance(0.4)) xs[length - 1] = xs[0]!;
        return xs;
      };
      return { arrays: [array(), array(), array()] };
    },
    render: ({ arrays }) => {
      const classify = (xs: number[]) =>
        xs.length === 0
          ? 'empty'
          : xs.length === 1
            ? `one: ${xs[0]}`
            : xs[0] === xs[xs.length - 1]
              ? 'same ends'
              : `starts with ${xs[0]}`;
      const reason = (xs: number[]) =>
        xs.length === 0
          ? '`[]` matches the empty array'
          : xs.length === 1
            ? `\`[${xs[0]}]\` has one element, so \`[var only]\` matches before the \`same ends\` arm could`
            : xs[0] === xs[xs.length - 1]
              ? `\`[${xs.join(', ')}]\` has equal ends${xs.length === 2 ? ' (`..` can match nothing)' : ''}, so the \`when\` clause passes`
              : `\`[${xs.join(', ')}]\` fails the \`when\` clause, so the last arm matches`;
      const kinds = new Set(arrays.map((xs) => classify(xs).split(':')[0]!.split(' ')[0]));
      return {
        interesting: kinds.size === 3,
        code: `${arrays.map((xs) => `Console.WriteLine(Classify([${xs.join(', ')}]));`).join('\n')}

static string Classify(int[] xs) => xs switch
{
    [] => "empty",
    [var only] => $"one: {only}",
    [var first, .., var last] when first == last => "same ends",
    [var first, ..] => $"starts with {first}",
};`,
        output: arrays.map(classify).join('\n'),
        why: `${arrays.map((xs) => cap(reason(xs))).join('. ')}.`,
      };
    },
  }),
  ...gen({
    family: 'cs-type-patterns',
    difficulty: 2,
    hints: ['Type patterns test the run-time type and, with a name, give you a typed variable.'],
    count: 7,
    exclude: ['int 1\nstring two\nother\nnull', 'PATTERN'],
    params: (r) => {
      const items = r.sample(TYPED_ITEMS, 4);
      if (
        !items.some((i) => i.kind === 'other') ||
        !items.some((i) => i.kind === 'int' || i.kind === 'string')
      )
        return undefined;
      return { items };
    },
    render: ({ items }) => {
      const label = (i: TypedItem) =>
        i.kind === 'int'
          ? `int ${i.value}`
          : i.kind === 'string'
            ? i.value === ''
              ? 'empty string'
              : `string ${i.value}`
            : i.kind;
      const notes = items
        .map((i) =>
          i.note
            ? `${i.note}, so it falls through to \`_\``
            : i.kind === 'null'
              ? '`null` matches no type pattern, only the `null` arm'
              : i.value === ''
                ? '`""` matches `string { Length: 0 }` before the general `string s` arm'
                : undefined,
        )
        .filter((n) => n !== undefined);
      return {
        code: `object?[] items = [${items.map((i) => i.code).join(', ')}];
foreach (var item in items)
{
    Console.WriteLine(item switch
    {
        int i => $"int {i}",
        string { Length: 0 } => "empty string",
        string s => $"string {s}",
        null => "null",
        _ => "other",
    });
}`,
        output: items.map(label).join('\n'),
        why: `Each item takes the first arm whose type matches its run-time type. ${notes.map(cap).join('. ')}.`,
      };
    },
  }),
  ...gen({
    family: 'cs-switch-no-match',
    difficulty: 3,
    hints: ['A switch expression must always produce a value.'],
    count: 7,
    exclude: ['SwitchExpressionException', 'high\nSwitchExpressionException'],
    params: (r) => {
      const k = r.int(1, 50);
      const values = r.sample(
        [k - r.int(1, 9), k + r.int(1, 9), k, k + r.int(10, 20), k - r.int(10, 20)],
        4,
      );
      return {
        k,
        values,
        labels: r.pick([
          ['above', 'below'],
          ['high', 'low'],
          ['more', 'less'],
        ] as const),
      };
    },
    render: ({ k, values, labels }) => {
      const at = values.indexOf(k);
      const printed = (at < 0 ? values : values.slice(0, at)).map((v) =>
        v > k ? labels[0] : labels[1],
      );
      return {
        interesting: at > 0,
        code: `int[] values = [${values.join(', ')}];
try
{
    foreach (var v in values)
    {
        Console.WriteLine(Compare(v));
    }
}
catch (Exception e)
{
    Console.WriteLine(e.GetType().Name);
}

static string Compare(int n) => n switch
{
    > ${k} => "${labels[0]}",
    < ${k} => "${labels[1]}",
};`,
        output: [...printed, 'SwitchExpressionException'].join('\n'),
        why: `The first ${at === 1 ? 'value matches an arm' : `${at} values match an arm`}. ${k} is neither \`> ${k}\` nor \`< ${k}\`, so no arm matches and the switch expression throws \`SwitchExpressionException\`; the loop stops there. The compiler warns that the switch is not exhaustive; a \`_\` arm would fix it.`,
      };
    },
  }),
];
