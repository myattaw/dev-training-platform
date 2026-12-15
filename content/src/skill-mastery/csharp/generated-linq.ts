import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs } from '../generated';

/**
 * Generated versions of the LINQ output questions (see ../generated.ts). Each
 * `render` evaluates the query with the same semantics as LINQ to Objects
 * (source order, stable sorting, deferred execution, captured variables); the
 * build then compiles and runs every program and fails on any difference.
 */

const csBool = (b: boolean): string => (b ? 'True' : 'False');
const arr = (xs: readonly number[]): string => `[${xs.join(', ')}]`;
const list = (items: readonly (string | number)[]): string =>
  items.length <= 1
    ? String(items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const ints = (n: number, min: number, max: number, r: { int(a: number, b: number): number }) =>
  Array.from({ length: n }, () => r.int(min, max));
const sortedAsc = (xs: readonly number[]) => xs.every((x, i) => i === 0 || xs[i - 1]! <= x);
/** Gives a template's ids their own prefix, so two templates can share a family. */
const prefixed = (prefix: string) => (q: QuestionSource) => ({
  ...q,
  id: q.id.replace('-gen-', `-gen-${prefix}`),
});

const NAMES = ['Ada', 'Bo', 'Cy', 'Di', 'Ed', 'Flo', 'Gus', 'Hal', 'Ivy', 'Jo'] as const;
const CUSTOMERS = ['Ada', 'Linus', 'Grace', 'Alan', 'Ken', 'Barbara'] as const;
const CATEGORIES = ['books', 'games', 'music', 'tools', 'plants'] as const;

// ---------------------------------------------------------------- cs-linq

export const linqGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'cs-linq-where-select',
    difficulty: 1,
    language: 'csharp',
    hints: [
      '`Where` keeps the elements that pass the test, in their original order; `Select` transforms each element.',
    ],
    count: 7,
    exclude: ['24, 60, 42', '1. Ines\n2. Tom\n3. Mia'],
    params: (r) => ({
      name: r.pick(['prices', 'scores', 'sizes', 'stock', 'weights']),
      values: ints(r.int(5, 7), 1, 40, r),
      t: r.int(8, 25),
      less: r.chance(0.3),
      times: r.chance(0.6),
      k: r.int(2, 5),
      selectFirst: r.chance(0.35),
    }),
    render: ({ name, values, t, less, times, k, selectFirst }) => {
      const v = name[0]!;
      const f = (x: number) => (times ? x * k : x + k);
      const test = (x: number) => (less ? x < t : x > t);
      const cmp = less ? '<' : '>';
      const op = times ? '*' : '+';
      const opText = times ? '×' : '+';
      const filterFirst = values.filter(test).map(f);
      const mapped = values.map(f);
      const result = selectFirst ? mapped.filter(test) : filterFirst;
      const kept = values.filter(test);
      const query = selectFirst
        ? `${name}.Select(${v} => ${v} ${op} ${k}).Where(${v} => ${v} ${cmp} ${t})`
        : `${name}.Where(${v} => ${v} ${cmp} ${t}).Select(${v} => ${v} ${op} ${k})`;
      return {
        interesting:
          result.length >= 2 &&
          result.length < values.length &&
          (selectFirst ? result.join() !== filterFirst.join() : !sortedAsc(result)),
        code: `int[] ${name} = ${arr(values)};
var result = ${query};
Console.WriteLine(string.Join(", ", result));`,
        output: result.join(', '),
        why: selectFirst
          ? `\`Select\` runs first, so \`Where\` tests the transformed values ${list(mapped)}: the ones ${less ? 'less' : 'greater'} than ${t} are ${list(result)}, in source order. Filtering before transforming would test the original values and give ${filterFirst.length ? list(filterFirst) : 'nothing'}: the order of the operators matters.`
          : `\`Where\` keeps ${list(kept)} in the order they appear (it does not sort), and \`Select\` computes each one ${opText} ${k}: ${kept.map((x) => `${x} ${opText} ${k} = ${f(x)}`).join(', ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-linq-any-all-count',
    difficulty: 2,
    language: 'csharp',
    hints: [
      '`Any` asks “is there at least one?”, `All` asks “is there no counter-example?”, and `Count(predicate)` counts the matches.',
    ],
    count: 7,
    exclude: ['False\nTrue\n0', '2\nTrue\nTrue'],
    params: (r) => ({
      scores: ints(r.int(4, 6), 20, 99, r),
      hi: r.int(60, 95),
      lo: r.int(25, 60),
      mid: r.int(40, 80),
      retakes: r.chance(0.5) ? [] : ints(r.int(1, 3), 20, 99, r),
    }),
    render: ({ scores, hi, lo, mid, retakes }) => {
      const any = scores.some((s) => s >= hi);
      const all = scores.every((s) => s >= lo);
      const count = scores.filter((s) => s >= mid).length;
      const retakeAll = retakes.every((s) => s >= lo);
      const failing = scores.filter((s) => s < lo);
      return {
        interesting: retakes.length === 0 || !retakeAll,
        code: `List<int> scores = ${arr(scores)};
List<int> retakes = ${arr(retakes)};
Console.WriteLine(scores.Any(s => s >= ${hi}));
Console.WriteLine(scores.All(s => s >= ${lo}));
Console.WriteLine(scores.Count(s => s >= ${mid}));
Console.WriteLine(retakes.All(s => s >= ${lo}));`,
        output: [csBool(any), csBool(all), String(count), csBool(retakeAll)].join('\n'),
        why: `${any ? `At least one score is ${hi} or more, so \`Any\` is \`true\`` : `No score reaches ${hi}, so \`Any\` is \`false\``}. ${all ? `Every score is at least ${lo}, so \`All\` is \`true\`` : `${list(failing)} ${failing.length === 1 ? 'is' : 'are'} below ${lo}, so \`All\` is \`false\``}. ${count} ${count === 1 ? 'score is' : 'scores are'} ${mid} or more. ${
          retakes.length === 0
            ? '`retakes` is empty, so `All` is `true`: there is no element that fails the test (it is “vacuously true”).'
            : `In \`retakes\`, ${list(retakes.filter((s) => s < lo))} ${retakes.filter((s) => s < lo).length === 1 ? 'fails' : 'fail'} the test, so \`All\` is \`false\`.`
        }`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-linq-chunk-skip-take',
    difficulty: 2,
    language: 'csharp',
    hints: [
      '`Skip` and `Take` never throw when you ask for more elements than exist. `Chunk` splits a sequence into arrays of a fixed size; the last one may be shorter.',
    ],
    count: 7,
    exclude: ['[4,7]\n[1,9]\n[2]\n2', '1: [Ann,Bo]\n2: [Cy,Di]\n3: [Ed]\n4: []\n2'],
    params: (r) => {
      const values = ints(r.int(6, 8), 1, 9, r);
      const skip = r.int(values.length - 3, values.length - 1);
      return { values, size: r.int(2, 3), skip, take: r.int(values.length - skip + 1, 10) };
    },
    render: ({ values, size, skip, take }) => {
      const distinct = [...new Set(values)];
      const chunks: number[][] = [];
      for (let i = 0; i < distinct.length; i += size) chunks.push(distinct.slice(i, i + size));
      const left = values.length - skip;
      return {
        interesting: distinct.length < values.length && distinct.length % size !== 0,
        code: `int[] readings = ${arr(values)};
foreach (int[] batch in readings.Distinct().Chunk(${size}))
{
    Console.WriteLine($"[{string.Join(",", batch)}]");
}
Console.WriteLine(readings.Skip(${skip}).Take(${take}).Count());`,
        output: [...chunks.map((c) => `[${c.join(',')}]`), String(left)].join('\n'),
        why: `\`Distinct\` drops the repeats and keeps the first appearance of each value: ${list(distinct)}. \`Chunk(${size})\` groups them ${size} at a time, and the last chunk holds the ${distinct.length % size} leftover ${distinct.length % size === 1 ? 'element' : 'elements'}. \`Skip(${skip})\` leaves ${left} of the ${values.length} readings, and \`Take(${take})\` returns ${left === 1 ? 'that one' : `those ${left}`}: asking for more than exists is not an error.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-linq-chunk-skip-take',
    difficulty: 2,
    language: 'csharp',
    hints: [
      '`Skip` and `Take` never throw when you ask for more elements than exist. `Chunk` splits a sequence into arrays of a fixed size; the last one may be shorter.',
    ],
    count: 6,
    exclude: ['[4,7]\n[1,9]\n[2]\n2', '1: [Ann,Bo]\n2: [Cy,Di]\n3: [Ed]\n4: []\n2'],
    params: (r) => {
      const n = r.int(4, 7);
      return { names: NAMES.slice(0, n), size: r.int(2, 3), chunk: r.int(2, 4) };
    },
    render: ({ names, size, chunk }) => {
      const pages = Math.ceil(names.length / size) + 1;
      const lines = Array.from(
        { length: pages },
        (_, i) => `${i + 1}: [${names.slice(i * size, i * size + size).join(',')}]`,
      );
      const chunks = Math.ceil(names.length / chunk);
      const last = names.slice((pages - 2) * size);
      return {
        interesting: names.length % size !== 0 || chunk !== size,
        code: `string[] names = [${names.map((n) => `"${n}"`).join(', ')}];
const int pageSize = ${size};
for (int page = 1; page <= ${pages}; page++)
{
    var items = names.Skip((page - 1) * pageSize).Take(pageSize);
    Console.WriteLine($"{page}: [{string.Join(",", items)}]");
}
Console.WriteLine(names.Chunk(${chunk}).Count());`,
        output: [...lines, String(chunks)].join('\n'),
        why: `Page ${pages - 1} skips ${(pages - 2) * size} names and takes the remaining ${last.length}; page ${pages} skips past the end and is simply empty, with no exception. \`Chunk(${chunk})\` splits the ${names.length} names into ${chunks} ${chunks === 1 ? 'array' : 'arrays'}${names.length % chunk ? ', the last one shorter' : ''}.`,
      };
    },
  }).map(prefixed('p')),
  ...generatedOutputs({
    family: 'cs-linq-element-operators',
    difficulty: 3,
    language: 'csharp',
    hints: [
      '`First` and `Single` throw when there is no suitable element. The `OrDefault` versions return a default instead, but `SingleOrDefault` still throws when there is more than one match.',
    ],
    count: 7,
    exclude: ['0\nInvalidOperationException', 'ana\nInvalidOperationException', 'True\nnone\nB2'],
    params: (r) => ({
      xs: ints(r.int(4, 6), 1, 30, r),
      a: r.int(10, 35),
      m: r.int(3, 9),
      op: r.pick(['First', 'Single', 'SingleOrDefault'] as const),
    }),
    render: ({ xs, a, m, op }) => {
      const firstBig = xs.find((x) => x > a);
      const matches = xs.filter((x) => x % m === 0);
      const IOE = 'InvalidOperationException';
      const second =
        op === 'First'
          ? matches.length
            ? String(matches[0])
            : IOE
          : op === 'Single'
            ? matches.length === 1
              ? String(matches[0])
              : IOE
            : matches.length === 0
              ? '0'
              : matches.length === 1
                ? String(matches[0])
                : IOE;
      const reason =
        matches.length === 0
          ? `No element is a multiple of ${m}, so \`${op}\` ${op === 'SingleOrDefault' ? 'returns `default(int)`, `0`' : 'throws `InvalidOperationException`'}.`
          : matches.length === 1
            ? `Only ${matches[0]} is a multiple of ${m}, so \`${op}\` returns it.`
            : op === 'First'
              ? `${list(matches)} are multiples of ${m}; \`First\` returns the first, ${matches[0]}.`
              : `${list(matches)} are all multiples of ${m}, and \`${op}\` throws \`InvalidOperationException\` when more than one element matches${op === 'SingleOrDefault' ? ': “or default” only covers the case of no match' : ''}.`;
      return {
        interesting: op !== 'First' || matches.length !== 1,
        code: `int[] xs = ${arr(xs)};
Console.WriteLine(xs.FirstOrDefault(x => x > ${a}));
try
{
    Console.WriteLine(xs.${op}(x => x % ${m} == 0));
}
catch (Exception e)
{
    Console.WriteLine(e.GetType().Name);
}`,
        output: `${firstBig ?? 0}\n${second}`,
        why: `${firstBig === undefined ? `No element is greater than ${a}, so \`FirstOrDefault\` returns \`default(int)\`, which is \`0\`: you cannot tell “none” from “the first match is 0”.` : `The first element greater than ${a} is ${firstBig}.`} ${reason}`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-linq-ordering-grouping',
    difficulty: 4,
    language: 'csharp',
    hints: [
      'Each `OrderBy` starts a brand-new sort; `ThenBy` adds a tie-breaker to the previous one. `GroupBy` yields groups in the order their keys first appear.',
    ],
    count: 7,
    exclude: [
      'Mia 30\nZoe 30\nAdam 25\nBo 25',
      'Adam 25\nBo 25\nMia 30\nZoe 30',
      'music: 1\ngames: 2\nbooks: 3\nbooks,games,music',
    ],
    params: (r) => {
      const names = r.sample(NAMES, r.int(4, 5));
      const ages = r.sample([22, 25, 30, 34, 41], 2);
      return {
        people: names.map((n) => ({ name: n, age: r.pick(ages) })),
        ageDesc: r.chance(0.5),
        nameDesc: r.chance(0.3),
        twice: r.chance(0.35),
      };
    },
    render: ({ people, ageDesc, nameDesc, twice }) => {
      const byAge = (a: { age: number }, b: { age: number }) =>
        ageDesc ? b.age - a.age : a.age - b.age;
      const byName = (a: { name: string }, b: { name: string }) =>
        (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) * (nameDesc ? -1 : 1);
      const thenBy = [...people].sort((a, b) => byAge(a, b) || byName(a, b));
      const ageOnly = [...people].sort(byAge);
      const result = twice ? [...people].sort(byName) : thenBy;
      const first = `${ageDesc ? 'OrderByDescending' : 'OrderBy'}(p => p.Age)`;
      const second = twice
        ? `${nameDesc ? 'OrderByDescending' : 'OrderBy'}(p => p.Name)`
        : `${nameDesc ? 'ThenByDescending' : 'ThenBy'}(p => p.Name)`;
      const show = (ps: typeof people) => ps.map((p) => `${p.name} ${p.age}`);
      return {
        interesting:
          new Set(people.map((p) => p.age)).size === 2 &&
          (twice
            ? result.map((p) => p.name).join() !== thenBy.map((p) => p.name).join()
            : thenBy.map((p) => p.name).join() !== ageOnly.map((p) => p.name).join()),
        code: `Person[] people = [${people.map((p) => `new("${p.name}", ${p.age})`).join(', ')}];
foreach (var p in people.${first}.${second})
{
    Console.WriteLine($"{p.Name} {p.Age}");
}

record Person(string Name, int Age);`,
        output: show(result).join('\n'),
        why: twice
          ? `The second \`${nameDesc ? 'OrderByDescending' : 'OrderBy'}\` starts a new sort of the whole sequence by name${nameDesc ? ', Z to A' : ''}, so the age ordering is thrown away (it would only survive among equal names). Use \`${nameDesc ? 'ThenByDescending' : 'ThenBy'}\` to keep age as the main key.`
          : `People are sorted by age, ${ageDesc ? 'oldest' : 'youngest'} first, and \`${nameDesc ? 'ThenByDescending' : 'ThenBy'}\` orders people of the same age by name${nameDesc ? ' from Z to A' : ''}. \`${nameDesc ? 'ThenByDescending' : 'ThenBy'}\` only breaks ties; it never overrides the first key.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-linq-ordering-grouping',
    difficulty: 4,
    language: 'csharp',
    hints: [
      'Each `OrderBy` starts a brand-new sort; `ThenBy` adds a tie-breaker to the previous one. `GroupBy` yields groups in the order their keys first appear.',
    ],
    count: 6,
    exclude: ['music: 1\ngames: 2\nbooks: 3\nbooks,games,music'],
    params: (r) => {
      const cats = r.sample(CATEGORIES, r.int(3, 4));
      return { orders: Array.from({ length: r.int(6, 7) }, () => r.pick(cats)) };
    },
    render: ({ orders }) => {
      const keys = [...new Set(orders)];
      const count = (k: string) => orders.filter((o) => o === k).length;
      const ranked = [...keys].sort((a, b) => count(b) - count(a) || (a < b ? -1 : 1));
      return {
        interesting: keys.length >= 3 && ranked.join() !== keys.join(),
        code: `string[] orders = [${orders.map((o) => `"${o}"`).join(', ')}];
foreach (var g in orders.GroupBy(o => o))
{
    Console.WriteLine($"{g.Key}: {g.Count()}");
}
var ranked = orders
    .GroupBy(o => o)
    .OrderByDescending(g => g.Count())
    .ThenBy(g => g.Key)
    .Select(g => g.Key);
Console.WriteLine(string.Join(",", ranked));`,
        output: [...keys.map((k) => `${k}: ${count(k)}`), ranked.join(',')].join('\n'),
        why: `\`GroupBy\` does not sort: the groups come out in the order their keys first appear (${list(keys)}). The ranking sorts the groups by size, largest first, and \`ThenBy\` puts groups of the same size in alphabetical order: ${list(ranked)}.`,
      };
    },
  }).map(prefixed('g')),
  ...generatedOutputs({
    family: 'cs-linq-empty-aggregates',
    difficulty: 4,
    language: 'csharp',
    hints: [
      'On an empty sequence, `Sum` and `Count` return 0, but `Min`, `Max` and `Average` of a non-nullable type have no answer and throw.',
    ],
    count: 7,
    exclude: ['0\nInvalidOperationException', 'True\n-1\n1'],
    params: (r) => {
      const xs = ints(r.int(3, 5), 1, 40, r);
      const empty = r.chance(0.5);
      const max = Math.max(...xs);
      const min = Math.min(...xs);
      return {
        xs,
        t: empty ? max + r.int(0, 5) : r.int(min, max - 1),
        d: r.pick([-1, 0, 100]),
      };
    },
    render: ({ xs, t, d }) => {
      const big = xs.filter((x) => x > t);
      const empty = big.length === 0;
      const sum = big.reduce((a, b) => a + b, 0);
      return {
        interesting:
          !(empty && d === 0) && !(!empty && (big.length === xs.length || big.length < 2)),
        code: `int[] xs = ${arr(xs)};
var big = xs.Where(x => x > ${t});
Console.WriteLine(big.Sum());
Console.WriteLine(big.DefaultIfEmpty(${d}).Min());
try
{
    Console.WriteLine(big.Max());
}
catch (Exception e)
{
    Console.WriteLine(e.GetType().Name);
}`,
        output: empty
          ? `0\n${d}\nInvalidOperationException`
          : `${sum}\n${Math.min(...big)}\n${Math.max(...big)}`,
        why: empty
          ? `No element is greater than ${t}, so \`big\` is empty. The sum of no numbers is 0, and \`DefaultIfEmpty(${d})\` turns the empty sequence into one holding ${d}, so \`Min\` has an answer. Plain \`Max\` on an empty sequence of \`int\` has none and throws \`InvalidOperationException\`.`
          : `\`big\` holds ${list(big)}: the sum is ${sum}, \`DefaultIfEmpty(${d})\` changes nothing because the sequence is not empty (\`Min\` is ${Math.min(...big)}), and \`Max\` is ${Math.max(...big)}. Only an empty sequence would make \`Max\` throw.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-linq-join-selectmany',
    difficulty: 5,
    language: 'csharp',
    hints: [
      '`SelectMany` flattens one sequence per element into a single sequence. `Join` is an inner join; `GroupJoin` keeps every outer element with its (possibly empty) matches.',
    ],
    count: 7,
    exclude: ['3\n4\n1-pen,1-ink,3-pad,3-tape', 'Ada:50 Ada:5 Grace:20\nAda=55 Linus=0 Grace=20'],
    params: (r) => ({
      names: r.sample(CUSTOMERS, 3),
      orders: Array.from({ length: r.int(3, 5) }, () => ({
        id: r.pick([1, 2, 3, 9]),
        total: r.int(1, 12) * 5,
      })),
    }),
    render: ({ names, orders }) => {
      const customers = names.map((n, i) => ({ id: i + 1, name: n }));
      const rows = customers.flatMap((c) =>
        orders.filter((o) => o.id === c.id).map((o) => `${c.name}:${o.total}`),
      );
      const totals = customers.map(
        (c) => `${c.name}=${orders.filter((o) => o.id === c.id).reduce((s, o) => s + o.total, 0)}`,
      );
      const none = customers.filter((c) => !orders.some((o) => o.id === c.id));
      const orphans = orders.filter((o) => !customers.some((c) => c.id === o.id));
      return {
        interesting: none.length >= 1 && rows.length >= 2,
        code: `Customer[] customers = [${customers.map((c) => `new(${c.id}, "${c.name}")`).join(', ')}];
Order[] orders = [${orders.map((o) => `new(${o.id}, ${o.total}m)`).join(', ')}];
var rows = customers.Join(orders, c => c.Id, o => o.CustomerId, (c, o) => $"{c.Name}:{o.Total}");
Console.WriteLine(string.Join(" ", rows));
var totals = customers.GroupJoin(orders, c => c.Id, o => o.CustomerId,
    (c, matches) => $"{c.Name}={matches.Sum(o => o.Total)}");
Console.WriteLine(string.Join(" ", totals));

record Customer(int Id, string Name);
record Order(int CustomerId, decimal Total);`,
        output: `${rows.join(' ')}\n${totals.join(' ')}`,
        why: `\`Join\` is an inner join: it goes through the customers in order and pairs each with its matching orders, so ${list(none.map((c) => c.name))} ${none.length === 1 ? 'has no row' : 'have no rows'}${orphans.length ? `, and the ${orphans.length === 1 ? 'order' : 'orders'} for customer 9 ${orphans.length === 1 ? 'is' : 'are'} dropped too` : ''}. \`GroupJoin\` keeps every customer with its (possibly empty) group of orders, and the sum of an empty group is 0.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-linq-query-syntax',
    difficulty: 5,
    language: 'csharp',
    hints: [
      'The compiler translates query syntax into method calls: `where` → `Where`, a second `from` → `SelectMany`, `orderby … descending` → `OrderByDescending`.',
    ],
    count: 6,
    exclude: ['23,21,13,11\nTrue', '4:kiwi/plum/pear/date/lime'],
    params: (r) => {
      const a = r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], 3);
      return { a, b: r.sample([10, 20, 30, 40, 50], 2), skip: r.pick(a) };
    },
    render: ({ a, b, skip }) => {
      const kept = a.filter((x) => x !== skip);
      const pairs = kept.flatMap((x) => b.map((y) => x + y));
      const sums = [...pairs].sort((p, q) => q - p);
      return {
        code: `int[] a = ${arr(a)};
int[] b = ${arr(b)};
var query =
    from x in a
    where x != ${skip}
    from y in b
    let sum = x + y
    orderby sum descending
    select sum;
var methods = a
    .Where(x => x != ${skip})
    .SelectMany(x => b, (x, y) => x + y)
    .OrderByDescending(sum => sum);
Console.WriteLine(string.Join(",", query));
Console.WriteLine(query.SequenceEqual(methods));`,
        output: `${sums.join(',')}\nTrue`,
        why: `The \`where\` runs before the second \`from\`, so only ${list(kept)} are paired with ${list(b)}, giving the sums ${list(pairs)}, which \`orderby … descending\` sorts. The second \`from\` is translated to \`SelectMany\`, so the method chain produces the same sequence: query syntax is another way to write the same calls.`,
      };
    },
  }),
];

// ---------------------------------------------------------------- cs-linq-execution

type Mutation =
  | { kind: 'add'; value: number }
  | { kind: 'remove'; value: number }
  | { kind: 'set'; index: number; value: number }
  | { kind: 'insert'; value: number };

export const linqExecutionGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'cs-linq-deferred-source',
    difficulty: 1,
    language: 'csharp',
    hints: [
      'A LINQ query is a recipe, not a result: it reads the source when you enumerate it, unless you materialize it with `ToList()` or `ToArray()`.',
    ],
    count: 7,
    exclude: ['3,8,9', '3,8'],
    params: (r) => {
      const values = ints(r.int(3, 4), 1, 12, r);
      const kind = r.pick(['add', 'remove', 'set', 'insert'] as const);
      const mutation: Mutation =
        kind === 'add'
          ? { kind, value: r.int(1, 15) }
          : kind === 'insert'
            ? { kind, value: r.int(1, 15) }
            : kind === 'remove'
              ? { kind, value: r.pick(values) }
              : { kind, index: r.int(0, values.length - 1), value: r.int(1, 15) };
      return { values, t: r.int(3, 8), mutation, snapshot: r.chance(0.35) };
    },
    render: ({ values, t, mutation, snapshot }) => {
      const after = [...values];
      let line: string;
      let what: string;
      switch (mutation.kind) {
        case 'add':
          after.push(mutation.value);
          line = `queue.Add(${mutation.value});`;
          what = `adds ${mutation.value} at the end`;
          break;
        case 'insert':
          after.unshift(mutation.value);
          line = `queue.Insert(0, ${mutation.value});`;
          what = `inserts ${mutation.value} at the front`;
          break;
        case 'remove':
          after.splice(after.indexOf(mutation.value), 1);
          line = `queue.Remove(${mutation.value});`;
          what = `removes the first ${mutation.value}`;
          break;
        case 'set':
          after[mutation.index] = mutation.value;
          line = `queue[${mutation.index}] = ${mutation.value};`;
          what = `replaces element ${mutation.index} with ${mutation.value}`;
          break;
      }
      const before = values.filter((n) => n > t);
      const live = after.filter((n) => n > t);
      const result = snapshot ? before : live;
      return {
        interesting: result.length > 0 && before.join() !== live.join(),
        code: `var queue = new List<int> { ${values.join(', ')} };
var large = queue.Where(n => n > ${t})${snapshot ? '.ToList()' : ''};
${line}
Console.WriteLine(string.Join(",", large));`,
        output: result.join(','),
        why: snapshot
          ? `\`ToList()\` runs the query immediately and stores the result, ${list(before)}. The list it copied from changes afterwards (the next line ${what}), but the snapshot does not.`
          : `Defining \`large\` runs nothing. \`string.Join\` enumerates it after the next line ${what}, so the filter sees the current list, ${list(after)}, and keeps ${list(live)}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-linq-captured-variable',
    difficulty: 2,
    language: 'csharp',
    hints: [
      'A lambda captures the variable itself, not its value at the time the lambda was written.',
    ],
    count: 7,
    exclude: ['2', 'bsplit'],
    params: (r) => ({
      stock: ints(r.int(4, 5), 1, 12, r),
      less: r.chance(0.6),
      a: r.int(3, 9),
      b: r.int(2, 10),
      snapshot: r.chance(0.3),
    }),
    render: ({ stock, less, a, b, snapshot }) => {
      const name = less ? 'minimum' : 'limit';
      const cmp = less ? '<' : '>';
      const test = (v: number) => (s: number) => (less ? s < v : s > v);
      const atDefinition = stock.filter(test(a));
      const atRun = stock.filter(test(b));
      const result = snapshot ? atDefinition : atRun;
      return {
        interesting: a !== b && result.length > 0 && atDefinition.join() !== atRun.join(),
        code: `int ${name} = ${a};
int[] stock = ${arr(stock)};
var picked = stock.Where(s => s ${cmp} ${name})${snapshot ? '.ToArray()' : ''};
${name} = ${b};
Console.WriteLine(string.Join(",", picked));`,
        output: result.join(','),
        why: snapshot
          ? `\`ToArray()\` runs the query at once, while \`${name}\` is still ${a}, and stores ${list(result)}. Changing \`${name}\` afterwards cannot affect an array that already exists.`
          : `The query runs when \`string.Join\` enumerates it, and at that moment \`${name}\` is ${b}, so it keeps ${list(result)}. The lambda captured the variable, not the value ${a} it had when the query was written.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-linq-multiple-enumeration',
    difficulty: 3,
    language: 'csharp',
    hints: [
      'Every time a deferred query is enumerated, the whole pipeline runs again, including any side effects in its lambdas.',
    ],
    count: 7,
    exclude: ['120\n6', '120\n3', '40\n40\n4'],
    params: (r) => {
      const prices = r.sample([5, 10, 15, 20, 25, 30, 40], r.int(3, 5));
      const idx = Math.min(r.int(1, 3), prices.length - 1);
      // `First(d => d > x)` must stop at element `idx`: every earlier price is smaller.
      if (Math.max(...prices.slice(0, idx)) >= prices[idx]!) return undefined;
      return {
        prices,
        idx,
        k: r.int(2, 3),
        ops: Array.from({ length: r.int(2, 3) }, () =>
          r.pick(['foreach', 'sum', 'first', 'max'] as const),
        ),
        materialize: r.chance(0.3),
      };
    },
    render: ({ prices, idx, k, ops, materialize }) => {
      const doubled = prices.map((p) => p * k);
      const x = doubled[idx]! - 1;
      const lines: string[] = [];
      const out: string[] = [];
      const steps: string[] = [];
      let calls = materialize ? prices.length : 0;
      for (const op of ops) {
        const cost = op === 'first' ? idx + 1 : prices.length;
        if (!materialize) calls += cost;
        if (op === 'foreach') {
          lines.push('foreach (var p in doubled) { }');
          steps.push(
            `the \`foreach\` ${materialize ? 'reads the list' : `runs the selector ${cost} times`}`,
          );
        } else if (op === 'sum') {
          lines.push('Console.WriteLine(doubled.Sum());');
          out.push(String(doubled.reduce((a, b) => a + b, 0)));
          steps.push(
            `\`Sum\` ${materialize ? 'reads the list' : `enumerates it all (${cost} calls)`}`,
          );
        } else if (op === 'max') {
          lines.push('Console.WriteLine(doubled.Max());');
          out.push(String(Math.max(...doubled)));
          steps.push(
            `\`Max\` ${materialize ? 'reads the list' : `enumerates it all (${cost} calls)`}`,
          );
        } else {
          lines.push(`Console.WriteLine(doubled.First(d => d > ${x}));`);
          out.push(String(doubled[idx]));
          steps.push(
            `\`First\` ${materialize ? 'reads the list' : `stops at the first match, ${doubled[idx]}, after ${cost} calls`}`,
          );
        }
      }
      return {
        interesting: out.length > 0 && new Set(ops).size === ops.length,
        code: `int calls = 0;
int[] prices = ${arr(prices)};
var doubled = prices.Select(p => { calls++; return p * ${k}; })${materialize ? '.ToList()' : ''};
${lines.join('\n')}
Console.WriteLine(calls);`,
        output: [...out, String(calls)].join('\n'),
        why: materialize
          ? `\`ToList()\` runs the selector once per price (${prices.length} calls) and stores the results; after that, ${list(steps)}, so \`calls\` stays ${calls}.`
          : `The query is deferred, so every operation runs the pipeline again: ${list(steps)}. In total, ${calls} calls for ${prices.length} prices.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-linq-deferred-exceptions',
    difficulty: 4,
    language: 'csharp',
    hints: [
      'Work inside the lambdas happens during enumeration. Argument checks of the built-in LINQ operators happen when you call them; the body of an iterator method (with `yield`) runs only when it is enumerated.',
    ],
    count: 7,
    exclude: [
      'query ready\n25\n50\nDivideByZeroException',
      'ArgumentNullException',
      'query ready\nArgumentNullException',
    ],
    params: (r) => {
      const n = r.int(3, 5);
      const divisors = ints(n, 1, 9, r);
      divisors[r.int(1, n - 1)] = 0;
      return { divisors, numerator: r.pick([60, 90, 100, 120, 50, 75]), mod: r.chance(0.3) };
    },
    render: ({ divisors, numerator, mod }) => {
      const zero = divisors.indexOf(0);
      const op = mod ? '%' : '/';
      const values = divisors
        .slice(0, zero)
        .map((d) => (mod ? numerator % d : Math.trunc(numerator / d)));
      const inexact = divisors.slice(0, zero).find((d) => !mod && numerator % d !== 0);
      return {
        code: `int[] divisors = ${arr(divisors)};
var parts = divisors.Select(d => ${numerator} ${op} d);
Console.WriteLine("query ready");
try
{
    foreach (var p in parts) Console.WriteLine(p);
}
catch (Exception e)
{
    Console.WriteLine(e.GetType().Name);
}`,
        output: ['query ready', ...values, 'DivideByZeroException'].join('\n'),
        why: `Defining the query computes nothing, so \`"query ready"\` prints first. The ${mod ? 'remainders' : 'divisions'} happen one at a time during the \`foreach\`: ${list(values)} ${values.length === 1 ? 'is' : 'are'} printed before \`${numerator} ${op} 0\` throws \`DivideByZeroException\`${mod ? ' (integer `%` by zero throws too)' : ''}.${inexact !== undefined ? ` Integer division drops the fraction: ${numerator} / ${inexact} is ${Math.trunc(numerator / inexact)}.` : ''}`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-linq-loop-counter-capture',
    difficulty: 4,
    language: 'csharp',
    hints: [
      'A `for` loop has one counter variable for the whole loop. When does each lambda read it?',
    ],
    count: 7,
    exclude: ['IndexOutOfRangeException', '4 1 3 1 2 1'],
    params: (r) => {
      const step = r.pick([5, 10, 15, 20]);
      return {
        prices: r.sample([3, 8, 12, 18, 24, 33, 41, 47, 55], 4).sort((a, b) => a - b),
        step,
        limit: step * r.int(2, 3) + r.pick([0, -2, 3]),
        counterFirst: r.chance(0.3),
      };
    },
    render: ({ prices, step, limit, counterFirst }) => {
      const mins: number[] = [];
      let min = 0;
      for (; min < limit; min += step) mins.push(min);
      const count = (v: number) => prices.filter((p) => p > v).length;
      const finalCount = count(min);
      const counts = mins.flatMap((m) =>
        counterFirst ? [finalCount, count(m)] : [count(m), finalCount],
      );
      const adds = counterFirst
        ? ['queries.Add(prices.Where(p => p > min));', 'queries.Add(prices.Where(p => p > copy));']
        : ['queries.Add(prices.Where(p => p > copy));', 'queries.Add(prices.Where(p => p > min));'];
      return {
        interesting: mins.length >= 2 && count(mins[0]!) !== finalCount,
        code: `int[] prices = ${arr(prices)};
var queries = new List<IEnumerable<int>>();
for (int min = 0; min < ${limit}; min += ${step})
{
    int copy = min;
    ${adds.join('\n    ')}
}
Console.WriteLine(string.Join(" ", queries.Select(q => q.Count())));`,
        output: counts.join(' '),
        why: `The queries only run when \`Count()\` is called, after the loop. Each \`copy\` is a new variable per iteration, so those queries use ${list(mins)}. All the \`min\` queries share the one loop variable, which ended at ${min} (the first value that is not below ${limit}), so each of them counts the prices above ${min}: ${finalCount}.`,
      };
    },
  }),
];
