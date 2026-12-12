import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs, type GeneratedOutputs } from '../generated';

/**
 * Generated versions of the C# collections, OOP and records output questions
 * (see ../generated.ts). Each `render` simulates what the program does
 * (collection operations, virtual dispatch, constructor order, record
 * copying) and explains it from the same simulation; the build runs every
 * program with the real C# runner and fails on any difference.
 */

const cb = (v: boolean): string => (v ? 'True' : 'False');
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const join = (xs: readonly (string | number)[]): string => xs.join(',');

function gen<P>(spec: Omit<GeneratedOutputs<P>, 'language'>, tag = ''): QuestionSource[] {
  const questions = generatedOutputs({ ...spec, language: 'csharp' });
  return tag
    ? questions.map((q) => ({ ...q, id: q.id.replace('-gen-', `-gen-${tag}`) }))
    : questions;
}

// ---------------------------------------------------------------- collections

const LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const KEYS = ['ink', 'pad', 'pen', 'tape'] as const;
const PEOPLE = ['Al', 'Bo', 'Cy', 'Di', 'Ed', 'Flo', 'Gus'] as const;
const COUNTRIES = [
  ['nl', 31],
  ['de', 49],
  ['fr', 33],
  ['be', 32],
  ['it', 39],
  ['es', 34],
] as const;

type DictStep =
  | { op: 'set'; key: string; value: number }
  | { op: 'add'; key: string; value: number }
  | { op: 'tryAdd'; key: string; value: number }
  | { op: 'inc'; key: string }
  | { op: 'get'; key: string };

type SetOp = 'IntersectWith' | 'UnionWith' | 'ExceptWith' | 'SymmetricExceptWith';

const SORTS = [
  { code: 'OrderBy(p => p.Age)', key: 'age-asc' },
  { code: 'OrderByDescending(p => p.Age)', key: 'age-desc' },
  { code: 'OrderBy(p => p.Age).ThenBy(p => p.Name)', key: 'age-name' },
  { code: 'OrderBy(p => p.Age).OrderBy(p => p.Name)', key: 'name' },
] as const;

const PREDICATES = [
  { code: 'numbers[i] % 2 == 0', test: (n: number) => n % 2 === 0, what: 'even numbers' },
  { code: 'numbers[i] % 3 == 0', test: (n: number) => n % 3 === 0, what: 'multiples of 3' },
  { code: 'numbers[i] > 5', test: (n: number) => n > 5, what: 'numbers above 5' },
] as const;

export const collectionsGenerated: readonly QuestionSource[] = [
  ...gen({
    family: 'cs-queue-stack-order',
    difficulty: 1,
    hints: [
      'A queue is first in, first out; a stack is last in, first out. `Peek` looks at the next item without removing it.',
    ],
    count: 6,
    exclude: ['ac\nbb', '1,2,3,3\n2,1'],
    params: (r) => ({ items: r.sample(LETTERS, r.int(3, 5)).sort(), takes: r.int(1, 2) }),
    render: ({ items, takes }) => {
      const queue = [...items];
      const stack = [...items];
      const lines: string[] = [];
      for (let i = 0; i < takes; i++) lines.push(queue.shift()! + stack.pop()!);
      lines.push(queue[0]! + stack[stack.length - 1]!);
      const stackOrder = [...stack].reverse();
      return {
        code: `var queue = new Queue<string>();
var stack = new Stack<string>();
foreach (var item in new[] { ${items.map((i) => `"${i}"`).join(', ')} })
{
    queue.Enqueue(item);
    stack.Push(item);
}
${Array.from({ length: takes }, () => 'Console.WriteLine(queue.Dequeue() + stack.Pop());').join('\n')}
Console.WriteLine(queue.Peek() + stack.Peek());
Console.WriteLine(string.Join(",", stack));`,
        output: [...lines, join(stackOrder)].join('\n'),
        why: `\`Dequeue\` removes the oldest item and \`Pop\` the newest: ${lines
          .slice(0, takes)
          .map((l) => `\`${l[0]}\` and \`${l[1]}\``)
          .join(
            ', then ',
          )}. \`Peek\` then shows the next ones without removing them: \`${queue[0]}\` at the front of the queue and \`${stack[stack.length - 1]}\` on top of the stack. Enumerating a stack goes from the top down: ${join(stackOrder)}.`,
      };
    },
  }),
  ...gen({
    family: 'cs-dictionary-access',
    difficulty: 2,
    hints: [
      'The indexer throws when reading a missing key but overwrites when writing; `Add` throws on an existing key; `TryAdd` and `GetValueOrDefault` never throw.',
    ],
    count: 7,
    exclude: ['KeyNotFoundException', 'False\n0', '5\nArgumentException\n5'],
    params: (r) => {
      const [k1, k2, k3] = r.sample(KEYS, 3) as [string, string, string];
      const start = new Map([[k1, r.int(1, 5)]]);
      const keys = [k1, k2, k3];
      const steps: DictStep[] = Array.from({ length: r.int(4, 5) }, () => {
        const key = r.pick(keys);
        const op = r.pick(['set', 'add', 'tryAdd', 'inc', 'inc', 'get'] as const);
        return op === 'inc' || op === 'get' ? { op, key } : { op, key, value: r.int(2, 9) };
      });
      return { start, steps };
    },
    render: ({ start, steps }) => {
      const d = new Map(start);
      const out: string[] = [];
      const notes: string[] = [];
      let surprises = 0;
      for (const s of steps) {
        const has = d.has(s.key);
        if (s.op === 'set') {
          notes.push(`\`stock["${s.key}"] = ${s.value}\` ${has ? 'overwrites' : 'adds'} it`);
          d.set(s.key, s.value);
        } else if (s.op === 'add') {
          if (has) {
            surprises++;
            out.push('ArgumentException');
            notes.push(
              `\`Add("${s.key}", ${s.value})\` throws \`ArgumentException\`: the key exists`,
            );
          } else {
            d.set(s.key, s.value);
            notes.push(`\`Add("${s.key}", ${s.value})\` adds it`);
          }
        } else if (s.op === 'tryAdd') {
          out.push(cb(!has));
          if (!has) d.set(s.key, s.value);
          else surprises++;
          notes.push(
            has
              ? `\`TryAdd("${s.key}", ${s.value})\` returns \`False\` and keeps ${d.get(s.key)}`
              : `\`TryAdd("${s.key}", ${s.value})\` adds it and returns \`True\``,
          );
        } else if (s.op === 'inc') {
          if (has) {
            d.set(s.key, d.get(s.key)! + 1);
            notes.push(`\`stock["${s.key}"]++\` makes it ${d.get(s.key)}`);
          } else {
            surprises++;
            out.push('KeyNotFoundException');
            notes.push(
              `\`stock["${s.key}"]++\` must read the missing key first, so it throws \`KeyNotFoundException\``,
            );
          }
        } else {
          out.push(String(d.get(s.key) ?? 0));
          notes.push(
            has
              ? `\`GetValueOrDefault("${s.key}")\` returns ${d.get(s.key)}`
              : `\`GetValueOrDefault("${s.key}")\` returns 0 for the missing key`,
          );
        }
      }
      const final = [...d.entries()].sort(([a], [b]) => (a < b ? -1 : 1));
      const line = (s: DictStep): string =>
        s.op === 'set'
          ? `stock["${s.key}"] = ${s.value};`
          : s.op === 'add'
            ? `Run(() => stock.Add("${s.key}", ${s.value}));`
            : s.op === 'tryAdd'
              ? `Console.WriteLine(stock.TryAdd("${s.key}", ${s.value}));`
              : s.op === 'inc'
                ? `Run(() => stock["${s.key}"]++);`
                : `Console.WriteLine(stock.GetValueOrDefault("${s.key}"));`;
      const [[k1, v1]] = [...start.entries()] as [[string, number]];
      return {
        interesting:
          surprises > 0 &&
          out.length > 0 &&
          steps.every((s, i) => i === 0 || line(s) !== line(steps[i - 1]!)),
        code: `var stock = new Dictionary<string, int> { ["${k1}"] = ${v1} };
${steps.map(line).join('\n')}
Console.WriteLine(string.Join(",", stock.OrderBy(p => p.Key).Select(p => $"{p.Key}={p.Value}")));

static void Run(Action action)
{
    try
    {
        action();
    }
    catch (Exception e)
    {
        Console.WriteLine(e.GetType().Name);
    }
}`,
        output: [...out, final.map(([k, v]) => `${k}=${v}`).join(',')].join('\n'),
        why: `${notes.map(cap).join('. ')}. The last line lists the entries sorted by key.`,
      };
    },
  }),
  ...gen({
    family: 'cs-set-operations',
    difficulty: 3,
    hints: [
      '`HashSet<T>.Add` returns whether the item was new instead of throwing on a duplicate.',
    ],
    count: 6,
    exclude: ['duplicate 4\nduplicate 7\n3', 'go,sql\n3'],
    params: (r) => {
      const ids = Array.from({ length: r.int(5, 7) }, () => r.int(1, 9));
      return { ids };
    },
    render: ({ ids }) => {
      const seen = new Set<number>();
      const dups: number[] = [];
      for (const id of ids) {
        if (seen.has(id)) dups.push(id);
        seen.add(id);
      }
      return {
        interesting: dups.length >= 2 && dups.length <= 3,
        code: `int[] ids = [${ids.join(', ')}];
var seen = new HashSet<int>();
foreach (var id in ids)
{
    if (!seen.Add(id)) Console.WriteLine($"duplicate {id}");
}
Console.WriteLine(seen.Count);`,
        output: [...dups.map((d) => `duplicate ${d}`), String(seen.size)].join('\n'),
        why: `\`Add\` returns \`false\` for a value already in the set and leaves the set unchanged, so each repeat (${dups.join(', ')}) prints a line, in the order the repeats appear. The set ends with the ${seen.size} distinct ids.`,
      };
    },
  }),
  ...gen(
    {
      family: 'cs-set-operations',
      difficulty: 3,
      hints: [
        'Methods such as `IntersectWith` change the set they are called on, and return nothing.',
      ],
      count: 6,
      exclude: ['duplicate 4\nduplicate 7\n3', 'go,sql\n3'],
      params: (r) => {
        const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9];
        const mine = r.sample(pool, r.int(3, 5));
        const yours = r.sample(pool, r.int(3, 5));
        const op = r.pick([
          'IntersectWith',
          'UnionWith',
          'ExceptWith',
          'SymmetricExceptWith',
        ] as const);
        return { mine, yours, op: op as SetOp };
      },
      render: ({ mine, yours, op }) => {
        const a = new Set(mine);
        const b = new Set(yours);
        const result =
          op === 'IntersectWith'
            ? [...a].filter((x) => b.has(x))
            : op === 'UnionWith'
              ? [...new Set([...a, ...b])]
              : op === 'ExceptWith'
                ? [...a].filter((x) => !b.has(x))
                : [...[...a].filter((x) => !b.has(x)), ...[...b].filter((x) => !a.has(x))];
        result.sort((x, y) => x - y);
        const meaning = {
          IntersectWith: 'keeps only the numbers that are in both sets',
          UnionWith: 'adds every number of `yours` that `mine` does not have yet',
          ExceptWith: 'removes the numbers that are also in `yours`',
          SymmetricExceptWith: 'keeps the numbers that are in exactly one of the two sets',
        }[op];
        return {
          interesting: result.length > 0 && result.length !== a.size,
          code: `var mine = new HashSet<int> { ${mine.join(', ')} };
var yours = new HashSet<int> { ${yours.join(', ')} };
mine.${op}(yours);
Console.WriteLine(string.Join(",", mine.Order()));
Console.WriteLine(yours.Count);`,
          output: `${join(result)}\n${b.size}`,
          why: `\`${op}\` changes \`mine\` in place: it ${meaning}, leaving ${join(result)} (printed sorted). \`yours\` is only read, so it still has ${b.size} items.`,
        };
      },
    },
    'o',
  ),
  ...gen({
    family: 'cs-modify-while-iterating',
    difficulty: 3,
    hints: [
      'A `foreach` over a `List<T>` checks whether the list was changed since the loop started.',
    ],
    count: 6,
    exclude: ['InvalidOperationException\n3', '2\n80,90'],
    params: (r) => {
      const scores = r.sample([20, 35, 45, 50, 65, 70, 80, 90, 95], r.int(4, 5));
      return { scores, limit: r.pick([40, 50, 60, 75]) };
    },
    render: ({ scores, limit }) => {
      const first = scores.findIndex((s) => s < limit);
      const visited = scores.slice(0, first + 1);
      const rest = scores.filter((_, i) => i !== first);
      const laterMatches = scores.slice(first + 1).filter((s) => s < limit);
      return {
        interesting: first >= 1 && first < scores.length - 1,
        code: `var scores = new List<int> { ${scores.join(', ')} };
try
{
    foreach (var s in scores)
    {
        Console.WriteLine(s);
        if (s < ${limit}) scores.Remove(s);
    }
}
catch (Exception e)
{
    Console.WriteLine(e.GetType().Name);
}
Console.WriteLine(string.Join(",", scores));`,
        output: [...visited, 'InvalidOperationException', join(rest)].join('\n'),
        why: `The loop prints ${visited.join(', ')}; removing ${scores[first]} succeeds, but it changes the list's version, so the enumerator's next \`MoveNext\` throws \`InvalidOperationException\`. Only ${scores[first]} was removed${
          laterMatches.length
            ? `: ${laterMatches.length === 1 ? `${laterMatches[0]} was` : `${laterMatches.slice(0, -1).join(', ')} and ${laterMatches[laterMatches.length - 1]} were`} never reached`
            : ''
        }. Use \`RemoveAll\`, or iterate over a copy.`,
      };
    },
  }),
  ...gen({
    family: 'cs-sorting',
    difficulty: 4,
    hints: [
      '`OrderBy` returns a new, stable sequence and leaves the source alone. A second `OrderBy` replaces the first ordering; `ThenBy` refines it.',
    ],
    count: 7,
    exclude: ['Al Di Cy Bo\nCy', 'Al Bo Cy Di'],
    params: (r) => {
      const names = r.sample(PEOPLE, r.int(4, 5));
      const people = names.map((name) => ({ name, age: r.pick([25, 30, 35]) }));
      return { people, sort: r.pick(SORTS) };
    },
    render: ({ people, sort }) => {
      const byName = (a: { name: string }, b: { name: string }) =>
        a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
      const sorted = [...people].sort((a, b) => {
        switch (sort.key) {
          case 'age-asc':
            return a.age - b.age;
          case 'age-desc':
            return b.age - a.age;
          case 'age-name':
            return a.age - b.age || byName(a, b);
          default:
            return byName(a, b);
        }
      });
      const ties = new Set(people.map((p) => p.age)).size < people.length;
      const alreadyByName = people.every((p, i) => i === 0 || people[i - 1]!.name < p.name);
      const result = sorted.map((p) => p.name).join(' ');
      const why = {
        'age-asc': 'sorts by age and is stable: people with the same age keep their original order',
        'age-desc':
          'sorts by age, oldest first, and it is stable: people with the same age keep their original order (they are not reversed)',
        'age-name': 'sorts by age, and `ThenBy` breaks ties by name',
        name: 'sorts by age, but the second `OrderBy` sorts the whole sequence again by name, so the age order is lost (only `ThenBy` would keep it)',
      }[sort.key];
      return {
        interesting: ties && !alreadyByName && result !== people.map((p) => p.name).join(' '),
        code: `var people = new List<(string Name, int Age)>
{
    ${people.map((p) => `("${p.name}", ${p.age})`).join(', ')},
};
var sorted = people.${sort.code};
Console.WriteLine(string.Join(" ", sorted.Select(p => p.Name)));
Console.WriteLine(people[0].Name);`,
        output: `${result}\n${people[0]!.name}`,
        why: `\`${sort.code.split('(')[0]}\` ${why}: ${result}. LINQ does not sort \`people\` itself, so \`people[0]\` is still ${people[0]!.name}.`,
      };
    },
  }),
  ...gen({
    family: 'cs-dictionary-initializers',
    difficulty: 4,
    hints: [
      'A collection initializer `{ { k, v } }` calls `Add`; an index initializer `{ [k] = v }` uses the indexer setter.',
    ],
    count: 6,
    exclude: ['ArgumentException', '2\n32'],
    params: (r) => {
      const pairs = r.sample(COUNTRIES, r.int(2, 4));
      const dup = r.pick(pairs);
      const value = dup[1] + r.int(1, 9);
      const at = r.int(1, pairs.length);
      const entries: [string, number][] = pairs.map(([k, v]) => [k, v]);
      entries.splice(at, 0, [dup[0], value]);
      return { entries, dup: dup[0] as string, value };
    },
    render: ({ entries, dup }) => {
      const count = new Set(entries.map(([k]) => k)).size;
      // The indexer keeps the last value written for the key, wherever the duplicate was inserted.
      const value = entries.filter(([k]) => k === dup).at(-1)![1];
      return {
        code: `var byIndex = new Dictionary<string, int> { ${entries.map(([k, v]) => `["${k}"] = ${v}`).join(', ')} };
Console.WriteLine($"{byIndex.Count} {byIndex["${dup}"]}");
try
{
    var byAdd = new Dictionary<string, int> { ${entries.map(([k, v]) => `{ "${k}", ${v} }`).join(', ')} };
    Console.WriteLine(byAdd.Count);
}
catch (Exception e)
{
    Console.WriteLine(e.GetType().Name);
}`,
        output: `${count} ${value}\nArgumentException`,
        why: `The index initializer uses the indexer setter, so the later \`"${dup}"\` overwrites the earlier one: ${count} keys, and \`"${dup}"\` is ${value}. The same pairs written as \`{ key, value }\` are compiled into \`Add\` calls, and \`Add\` throws \`ArgumentException\` on the duplicate key, so \`byAdd.Count\` is never printed.`,
      };
    },
  }),
  ...gen({
    family: 'cs-remove-in-for-loop',
    difficulty: 5,
    hints: ['When `RemoveAt(i)` runs, every later element moves down one index.'],
    count: 7,
    exclude: ['4,5', '5'],
    params: (r) => ({
      numbers: Array.from({ length: r.int(5, 6) }, () => r.int(1, 12)),
      pred: r.pick(PREDICATES),
      backward: r.chance(0.35),
    }),
    render: ({ numbers, pred, backward }) => {
      const list = [...numbers];
      if (backward) {
        for (let i = list.length - 1; i >= 0; i--) if (pred.test(list[i]!)) list.splice(i, 1);
      } else {
        for (let i = 0; i < list.length; i++) if (pred.test(list[i]!)) list.splice(i, 1);
      }
      const correct = numbers.filter((n) => !pred.test(n));
      const skipped = list.filter((n) => pred.test(n));
      const removed = numbers.length - list.length;
      return {
        interesting: removed > 0 && list.length > 0 && (backward || skipped.length > 0),
        code: `var numbers = new List<int> { ${numbers.join(', ')} };
for (int i = ${backward ? 'numbers.Count - 1; i >= 0; i--' : '0; i < numbers.Count; i++'})
{
    if (${pred.code}) numbers.RemoveAt(i);
}
Console.WriteLine(string.Join(",", numbers));`,
        output: join(list),
        why: backward
          ? `Looping backwards, a removal only shifts elements that were already checked, so every one of the ${pred.what} is removed: ${join(list)}.`
          : `Each \`RemoveAt(i)\` shifts the next element down to index \`i\`, but the loop then moves on to \`i + 1\`, so the element right after a removed one is never checked. ${skipped.join(' and ')} ${skipped.length === 1 ? 'survives' : 'survive'} that way, giving ${join(list)} instead of ${join(correct) || 'an empty list'}. No exception warns you.`,
      };
    },
  }),
  ...gen({
    family: 'cs-dictionary-enumeration-mutation',
    difficulty: 5,
    hints: [
      'Since .NET Core 3.0, `Dictionary` lets you remove entries (or overwrite existing keys) while enumerating it, but not add new keys.',
    ],
    count: 6,
    exclude: ['1', 'InvalidOperationException\n3'],
    params: (r) => {
      const names = r.sample(['apple', 'kiwi', 'lime', 'pear', 'plum'], r.int(3, 4)).sort();
      const qty = names.map(() => (r.chance(0.4) ? 0 : r.int(1, 6)));
      return { names, qty, factor: r.int(2, 10) };
    },
    render: ({ names, qty, factor }) => {
      const kept = names
        .map((n, i) => [n, qty[i]! * factor] as const)
        .filter((_, i) => qty[i]! > 0);
      const removed = names.filter((_, i) => qty[i] === 0);
      return {
        interesting: removed.length > 0 && kept.length > 0,
        code: `var stock = new Dictionary<string, int> { ${names.map((n, i) => `["${n}"] = ${qty[i]}`).join(', ')} };
foreach (var (name, qty) in stock)
{
    if (qty == 0) stock.Remove(name);
    else stock[name] = qty * ${factor};
}
Console.WriteLine(stock.Count);
Console.WriteLine(string.Join(",", stock.OrderBy(p => p.Key).Select(p => $"{p.Key}={p.Value}")));`,
        output: `${kept.length}\n${kept.map(([n, v]) => `${n}=${v}`).join(',')}`,
        why: `On modern .NET, neither \`Remove\` nor overwriting the value of an existing key invalidates a \`Dictionary\` enumerator, so the loop completes: ${removed.join(' and ')} ${removed.length === 1 ? 'is' : 'are'} removed and the rest are multiplied by ${factor}. Adding a new key would throw \`InvalidOperationException\`, and so would removing from a \`List<T>\`.`,
      };
    },
  }),
];

// ---------------------------------------------------------------- object-oriented programming

type Modifier = 'override' | 'new virtual' | 'new' | 'none';

const HIERARCHIES = [
  ['Vehicle', 'Car', 'SportsCar'],
  ['Shape', 'Polygon', 'Square'],
  ['Animal', 'Dog', 'Puppy'],
  ['Account', 'Savings', 'Bonus'],
] as const;

export const oopGenerated: readonly QuestionSource[] = [
  ...gen({
    family: 'cs-computed-properties',
    difficulty: 1,
    hints: [
      'An expression-bodied property (`=>`) is evaluated on every read; an auto-property initializer (`{ get; } = ...`) runs once.',
    ],
    count: 6,
    exclude: ['30\n6', '22\n10'],
    params: (r) => ({
      w: r.int(2, 9),
      h: r.int(2, 9),
      change: r.pick(['Width', 'Height', 'both'] as const),
      w2: r.int(2, 12),
      h2: r.int(2, 12),
    }),
    render: ({ w, h, change, w2, h2 }) => {
      const width = change === 'Height' ? w : w2;
      const height = change === 'Width' ? h : h2;
      const sets = [
        ...(change !== 'Height' ? [`rect.Width = ${w2};`] : []),
        ...(change !== 'Width' ? [`rect.Height = ${h2};`] : []),
      ];
      return {
        interesting: width * height !== w * h,
        code: `var rect = new Rectangle(${w}, ${h});
${sets.join('\n')}
Console.WriteLine(rect.Area);
Console.WriteLine(rect.InitialArea);

class Rectangle(int width, int height)
{
    public int Width { get; set; } = width;
    public int Height { get; set; } = height;
    public int Area => Width * Height;
    public int InitialArea { get; } = width * height;
}`,
        output: `${width * height}\n${w * h}`,
        why: `\`Area => Width * Height\` is computed on every read, so it sees the new size: ${width} × ${height} = ${width * height}. \`InitialArea { get; } = ...\` stored ${w} × ${h} = ${w * h} once, when the object was created.`,
      };
    },
  }),
  ...gen({
    family: 'cs-static-members',
    difficulty: 2,
    hints: ['A static field belongs to the type: there is one copy, shared by all instances.'],
    count: 6,
    exclude: ['1 3 3', '2 1 3'],
    params: (r) => ({
      calls: Array.from({ length: r.int(4, 6) }, () => r.pick(['a', 'b', 'c'] as const)),
      step: r.int(1, 3),
    }),
    render: ({ calls, step }) => {
      const mine = { a: 0, b: 0, c: 0 };
      for (const c of calls) mine[c] += step;
      const total = calls.length * step;
      return {
        interesting: mine.a !== mine.b || mine.b !== mine.c,
        code: `var a = new Counter();
var b = new Counter();
var c = new Counter();
${calls.map((c) => `${c}.Add(${step});`).join('\n')}
Console.WriteLine($"{a.Mine} {b.Mine} {c.Mine} {Counter.Total}");

class Counter
{
    public static int Total;
    public int Mine;

    public void Add(int amount)
    {
        Mine += amount;
        Total += amount;
    }
}`,
        output: `${mine.a} ${mine.b} ${mine.c} ${total}`,
        why: `Each object has its own \`Mine\`, and each call adds ${step}: \`a\` got ${calls.filter((c) => c === 'a').length} of the ${calls.length} calls (${mine.a}), \`b\` ${calls.filter((c) => c === 'b').length} (${mine.b}) and \`c\` ${calls.filter((c) => c === 'c').length} (${mine.c}). \`Total\` is static, a single field shared by all of them, so every call adds to it: ${calls.length} × ${step} = ${total}.`,
      };
    },
  }),
  ...gen({
    family: 'cs-constructor-chaining',
    difficulty: 3,
    hints: [
      'Field initializers run before the base constructor is called; constructor bodies run base first.',
    ],
    count: 7,
    exclude: ['Employee\nManager\nAda (manager)', 'Grace (manager)'],
    params: (r) => ({
      names: r.pick(HIERARCHIES),
      fields: [r.chance(0.6), r.chance(0.6), r.chance(0.7)],
      level: r.pick([1, 2] as const),
    }),
    render: ({ names, fields, level }) => {
      const lines: string[] = [];
      for (let i = level; i >= 0; i--) if (fields[i]) lines.push(`${names[i]} field`);
      for (let i = 0; i <= level; i++) lines.push(`${names[i]} body`);
      const withFields = [0, 1, 2].filter((i) => i <= level && fields[i]);
      const classes = names.map((n, i) => {
        const field = fields[i]
          ? `\n    private readonly int _created = Trace.Log("${n} field");`
          : '';
        return `class ${n}${i > 0 ? ` : ${names[i - 1]}` : ''}
{${field}
    public ${n}() => Console.WriteLine("${n} body");
}`;
      });
      return {
        interesting: withFields.length >= 2 && fields[level]!,
        code: `_ = new ${names[level]}();

${classes.join('\n\n')}

static class Trace
{
    public static int Log(string message)
    {
        Console.WriteLine(message);
        return 0;
    }
}`,
        output: lines.join('\n'),
        why: `Creating a \`${names[level]}\` first runs its own field initializers, then calls the base constructor, which does the same one level up. So field initializers run from the most derived class upward (${withFields
          .slice()
          .reverse()
          .map((i) => names[i])
          .join(
            ', then ',
          )}), and constructor bodies from the base class down (${names.slice(0, level + 1).join(', then ')}).${
          level === 1 ? ` \`${names[2]}\` is never created, so its members do not run.` : ''
        }`,
      };
    },
  }),
  ...gen({
    family: 'cs-new-virtual-chain',
    difficulty: 5,
    hints: [
      '`new virtual` starts a new virtual slot; an `override` further down only overrides the slot it inherits. A plain `new` method is not virtual.',
    ],
    count: 8,
    exclude: ['B B D', 'A C C D'],
    params: (r) => {
      const mods: Modifier[] = ['override', 'new virtual', 'new', 'none'];
      const levels: Modifier[] = [r.pick(mods), r.pick(mods), r.pick(mods)];
      // `override` needs an inherited virtual method: invalid after a plain `new`.
      let nearest: Modifier = 'new virtual';
      for (const m of levels) {
        if (m === 'override' && nearest === 'new') return undefined;
        if (m !== 'none') nearest = m;
      }
      return { levels };
    },
    render: ({ levels }) => {
      const names = ['A', 'B', 'C', 'D'];
      const mods: Modifier[] = ['new virtual', ...levels];
      const slot: (number | null)[] = [];
      for (let i = 0; i < 4; i++) {
        const m = mods[i]!;
        if (m === 'none') slot.push(null);
        else if (m === 'new virtual') slot.push(i);
        else if (m === 'new') slot.push(-1);
        else {
          let j = i - 1;
          while (mods[j] === 'none') j--;
          slot.push(slot[j]!);
        }
      }
      const declared = (i: number) => mods[i] !== 'none';
      const call = (t: number) => {
        let m = t;
        while (!declared(m)) m--;
        const s = slot[m]!;
        if (s === -1) return { m, run: m, virtual: false };
        let run = 3;
        while (!(declared(run) && slot[run] === s)) run--;
        return { m, run, virtual: true };
      };
      const results = [0, 1, 2, 3].map(call);
      const out = results.map((c) => names[c.run]).join(' ');
      const decl = (i: number) => {
        const m = mods[i]!;
        const base = i === 0 ? '' : ` : ${names[i - 1]}`;
        if (m === 'none') return `class ${names[i]}${base} { }`;
        const mod = i === 0 ? 'virtual' : m;
        return `class ${names[i]}${base} { public ${mod} string Name() => "${names[i]}"; }`;
      };
      const describe = (i: number) => {
        const m = mods[i]!;
        if (m === 'none') return `\`${names[i]}\` declares nothing and inherits`;
        if (m === 'override') {
          let j = i - 1;
          while (mods[j] === 'none') j--;
          return `\`${names[i]}.Name\` overrides \`${names[j]}.Name\``;
        }
        if (m === 'new virtual')
          return `\`${names[i]}.Name\` is \`new virtual\`: it hides the inherited method and starts a separate virtual method`;
        return `\`${names[i]}.Name\` is a plain \`new\` method: it hides the inherited one and is not virtual`;
      };
      // Variables that bind to the same method are explained together.
      const groups: { vars: string[]; c: (typeof results)[number] }[] = [];
      results.forEach((c, t) => {
        const v = `\`${names[t]!.toLowerCase()}\``;
        const last = groups[groups.length - 1];
        if (last && last.c.m === c.m) last.vars.push(v);
        else groups.push({ vars: [v], c });
      });
      const explain = groups.map(({ vars, c }) => {
        const who = `through ${vars.join(' and ')}, the call binds to`;
        const m = `\`${names[c.m]}.Name\``;
        if (!c.virtual) return `${who} the non-virtual ${m}, which runs as is`;
        if (c.run === c.m)
          return c.m === 3
            ? `${who} ${m}`
            : `${who} the virtual ${m}, which nothing below overrides`;
        return `${who} the virtual ${m}, whose most derived override in a \`D\` is \`${names[c.run]}.Name\``;
      });
      return {
        interesting:
          levels.some((m) => m === 'new' || m === 'new virtual') &&
          new Set(results.map((c) => c.run)).size > 1,
        code: `A a = new D();
B b = new D();
C c = new D();
D d = new D();
Console.WriteLine($"{a.Name()} {b.Name()} {c.Name()} {d.Name()}");

${[0, 1, 2, 3].map(decl).join('\n')}`,
        output: out,
        why: `${[1, 2, 3].map((i) => cap(describe(i))).join('. ')}. Every object is a \`D\`, but the variable's type decides which method the call binds to: ${explain.join('; ')}.`,
      };
    },
  }),
];

// ---------------------------------------------------------------- records

interface RecordMember {
  readonly decl: string;
  readonly value: string;
  readonly printed: string;
  readonly note?: string;
}

const RECORD_MEMBERS: readonly RecordMember[] = [
  { decl: 'string Name', value: '"Pen"', printed: 'Pen' },
  { decl: 'int Qty', value: '3', printed: '3' },
  {
    decl: 'decimal Price',
    value: '1.50m',
    printed: '1.50',
    note: 'a `decimal` keeps its scale, so `1.50m` prints `1.50`',
  },
  { decl: 'bool InStock', value: 'true', printed: 'True', note: '`true` prints as `True`' },
  {
    decl: 'int[] Sizes',
    value: '[1, 2]',
    printed: 'System.Int32[]',
    note: 'an array has no `ToString` of its own, so it prints its type name, `System.Int32[]`',
  },
  {
    decl: 'List<string> Tags',
    value: '["new"]',
    printed: 'System.Collections.Generic.List`1[System.String]',
    note: 'a `List<string>` prints its type name, not its items',
  },
  {
    decl: 'Size Box',
    value: 'new Size(2, 3)',
    printed: 'Size { W = 2, H = 3 }',
    note: 'a nested record uses its own generated `ToString`',
  },
  { decl: 'double Weight', value: '2.5', printed: '2.5' },
];

type ShallowMode = 'owner' | 'copy' | 'empty';

export const recordsGenerated: readonly QuestionSource[] = [
  ...gen({
    family: 'cs-record-tostring',
    difficulty: 1,
    hints: [
      'A record’s generated `ToString` prints the type name and its public properties in braces.',
    ],
    count: 7,
    exclude: ['Point { X = 1, Y = 2 }', 'Product { Name = Pen, Price = 1.50 }'],
    params: (r) => {
      const members = r.sample(RECORD_MEMBERS, 3);
      if (!members.some((m) => m.note)) return undefined;
      return { members, type: r.pick(['Product', 'Item', 'Article']) };
    },
    render: ({ members, type }) => {
      const nested = members.some((m) => m.decl.startsWith('Size'));
      const fields = (m: RecordMember) => m.decl.split(' ')[1]!;
      return {
        code: `var item = new ${type}(${members.map((m) => m.value).join(', ')});
Console.WriteLine(item);

record ${type}(${members.map((m) => m.decl).join(', ')});${nested ? '\nrecord Size(int W, int H);' : ''}`,
        output: `${type} { ${members.map((m) => `${fields(m)} = ${m.printed}`).join(', ')} }`,
        why: `The generated \`ToString\` prints \`${type} { ... }\` with each property as \`Property = value\`, and each value is printed with its own \`ToString\`: ${members
          .filter((m) => m.note)
          .map((m) => m.note)
          .join('; ')}.`,
      };
    },
  }),
  ...gen({
    family: 'cs-with-expression',
    difficulty: 2,
    hints: ['`with` copies a record and changes the copy; records compare by value.'],
    count: 6,
    exclude: ['Point { X = 1, Y = 2 }\nPoint { X = 10, Y = 2 }', 'True\nFalse'],
    params: (r) => {
      const x = r.int(0, 9);
      const y = r.int(0, 9);
      const nx = r.int(10, 30);
      const back = r.chance(0.6) ? x : x + r.int(1, 5);
      return { x, y, nx, back };
    },
    render: ({ x, y, nx, back }) => {
      const equal = back === x;
      return {
        code: `var original = new Point(${x}, ${y});
var moved = original with { X = ${nx} };
var back = moved with { X = ${back} };
Console.WriteLine(original);
Console.WriteLine(moved);
Console.WriteLine(original == back);
Console.WriteLine(ReferenceEquals(original, back));

record Point(int X, int Y);`,
        output: `Point { X = ${x}, Y = ${y} }\nPoint { X = ${nx}, Y = ${y} }\n${cb(equal)}\nFalse`,
        why: `\`with\` copies the record and sets \`X\` on the copy, so \`original\` is unchanged. ${
          equal
            ? `\`back\` has the same values as \`original\` again (${x}, ${y}), so \`==\` is \`True\`: records compare by value. It is still a different object, so \`ReferenceEquals\` is \`False\`.`
            : `\`back\` has \`X = ${back}\`, not ${x}, so \`==\` is \`False\`, and it is a different object as well.`
        }`,
      };
    },
  }),
  ...gen({
    family: 'cs-record-struct',
    difficulty: 3,
    hints: [
      'A `record struct` is copied on assignment. An array element is a variable you can change in place; a copy is not.',
    ],
    count: 6,
    exclude: ['Point { X = 1, Y = 2 }\nPoint { X = 5, Y = 2 }', 'Point { X = 1, Y = 2 }'],
    params: (r) => ({
      p: [r.int(0, 9), r.int(0, 9)] as const,
      q: [r.int(0, 9), r.int(0, 9)] as const,
      nx: r.int(10, 20),
      ny: r.int(10, 20),
      writeBack: r.chance(0.4),
    }),
    render: ({ p, q, nx, ny, writeBack }) => {
      const pt = (x: number, y: number) => `Point { X = ${x}, Y = ${y} }`;
      return {
        code: `Point[] points = [new(${p[0]}, ${p[1]}), new(${q[0]}, ${q[1]})];
var list = new List<Point>(points);
var first = points[0];
first.X = ${nx};${writeBack ? '\npoints[0] = first;' : ''}
points[1].Y = ${ny};
Console.WriteLine(points[0]);
Console.WriteLine(points[1]);
Console.WriteLine(list[1]);

record struct Point(int X, int Y);`,
        output: [pt(writeBack ? nx : p[0], p[1]), pt(q[0], ny), pt(q[0], q[1])].join('\n'),
        why: `\`var first = points[0]\` copies the struct, so setting \`first.X\` ${
          writeBack
            ? 'changes only the copy, until `points[0] = first` copies it back into the array'
            : 'leaves `points[0]` as it was'
        }. \`points[1].Y = ${ny}\` changes the array element itself, in place. \`list\` was filled with copies before that, so \`list[1]\` still has \`Y = ${q[1]}\`.`,
      };
    },
  }),
  ...gen({
    family: 'cs-positional-deconstruction',
    difficulty: 3,
    hints: [
      'Positional patterns match the record’s `Deconstruct` values in order; arms are tried top to bottom.',
    ],
    count: 7,
    exclude: [
      'Pen\ncheap\nbook\nother\ncheap',
      '-4 3\norigin\ny-axis\nx-axis\ndiagonal\nelsewhere',
    ],
    params: (r) => {
      const point = (): [number, number] =>
        r.pick([
          [0, 0],
          [0, r.int(1, 9)],
          [r.int(-9, -1), 0],
          [r.int(1, 9), 0],
          [3, 3],
          [-2, -2],
          [r.int(1, 9), r.int(-9, -1)],
          [0, -r.int(1, 9)],
        ] as [number, number][]);
      return {
        start: [r.int(-9, 9), r.int(-9, 9)] as [number, number],
        points: [point(), point(), point(), point()],
      };
    },
    render: ({ start, points }) => {
      const label = ([x, y]: [number, number]) =>
        x === 0 && y === 0
          ? 'origin'
          : x === 0
            ? 'y-axis'
            : y === 0
              ? 'x-axis'
              : x === y
                ? 'diagonal'
                : 'elsewhere';
      const labels = points.map(label);
      const zeroBoth = points.some(([x, y]) => x === 0 && y === 0);
      return {
        interesting:
          new Set(labels).size >= 3 &&
          start[0] !== start[1] &&
          new Set(points.map((p) => p.join())).size === points.length,
        code: `var (x, y) = new Point(${start[0]}, ${start[1]});
(x, y) = (y, x);
Console.WriteLine($"{x} {y}");

Point[] points = [${points.map(([a, b]) => `new(${a}, ${b})`).join(', ')}];
foreach (var point in points)
{
    Console.WriteLine(point switch
    {
        (0, 0) => "origin",
        (0, _) => "y-axis",
        (_, 0) => "x-axis",
        var (a, b) when a == b => "diagonal",
        _ => "elsewhere",
    });
}

record Point(int X, int Y);`,
        output: [`${start[1]} ${start[0]}`, ...labels].join('\n'),
        why: `Deconstruction gives \`x = ${start[0]}\` and \`y = ${start[1]}\`, and the tuple assignment swaps them. Each point then takes the first arm that matches: ${points
          .map((p, i) => `(${p[0]}, ${p[1]}) is ${labels[i]}`)
          .join(
            ', ',
          )}.${zeroBoth ? ' `(0, 0)` would also match the axis arms, but the `origin` arm comes first.' : ''}`,
      };
    },
  }),
  ...gen({
    family: 'cs-with-shallow-copy',
    difficulty: 4,
    hints: ['`with` makes a shallow copy: reference-type members point to the same objects.'],
    count: 6,
    exclude: ['2\nTrue', '1\n2'],
    params: (r) => ({
      items: r.sample(['pen', 'ink', 'pad', 'tape', 'clip'], r.int(1, 3)),
      added: r.sample(['cup', 'mug', 'box'], r.int(1, 2)),
      mode: r.pick(['owner', 'copy', 'empty'] as const) as ShallowMode,
    }),
    render: ({ items, added, mode }) => {
      const shared = mode !== 'copy';
      const count = items.length + (shared ? added.length : 0);
      const equal = mode === 'empty';
      const withCode =
        mode === 'owner'
          ? 'a with { Owner = "grace" }'
          : mode === 'copy'
            ? 'a with { Items = [.. a.Items] }'
            : 'a with { }';
      return {
        code: `var a = new Cart("ada", new List<string> { ${items.map((i) => `"${i}"`).join(', ')} });
var b = ${withCode};
${added.map((i) => `b.Items.Add("${i}");`).join('\n')}
Console.WriteLine(a.Items.Count);
Console.WriteLine(a == b);

record Cart(string Owner, List<string> Items);`,
        output: `${count}\n${cb(equal)}`,
        why:
          mode === 'copy'
            ? `\`[.. a.Items]\` gives \`b\` a new list, so adding to it leaves \`a\` with ${items.length}. The records are not equal: their \`Items\` are different list objects, and a \`List\` compares by reference.`
            : `\`with\` makes a shallow copy: \`b.Items\` is the same list as \`a.Items\`, so ${added.length === 1 ? 'the item added through `b` shows' : `the ${added.length} items added through \`b\` show`} up in \`a\` (${count}). ${
                mode === 'owner'
                  ? 'The owners differ, so `a == b` is `False`.'
                  : 'Nothing was changed by `with { }` and both records hold the same list, so `a == b` is `True`.'
              }`,
      };
    },
  }),
];
