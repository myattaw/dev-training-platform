import type { QuestionSource } from '@pracstack/content-model';
import { type GeneratedOutputs, generatedOutputs, type Rng } from '../generated';

/** A second or third template of one family: its own id range (`<family>-gen-b<n>`). */
const tagged = <P>(tag: string, spec: GeneratedOutputs<P>): QuestionSource[] =>
  generatedOutputs(spec).map((q) => ({ ...q, id: q.id.replace('-gen-', `-gen-${tag}`) }));

/**
 * Generated versions of the Python collections, mutability, control-flow and
 * comprehension output questions (see ../generated.ts). Each `render`
 * simulates the program with Python's semantics (list identity, dict
 * insertion order, `range` bounds) and prints values the way `print` does
 * (`repr` inside containers). The build runs every program with the real
 * CPython and fails if it prints anything else.
 */

// ---------------------------------------------------------------- Python values

/** A Python value: int, str, bool, list, tuple or dict (a `Map` keeps insertion order like a dict). */
type Py = number | string | boolean | Py[] | Tuple | Map<Py, Py>;

class Tuple {
  constructor(readonly items: readonly Py[]) {}
}

const tuple = (...items: Py[]) => new Tuple(items);

/** `repr` (also what `print` shows for values inside containers). */
function repr(v: Py, quote = "'"): string {
  if (typeof v === 'boolean') return v ? 'True' : 'False';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return `${quote}${v}${quote}`;
  if (Array.isArray(v)) return `[${v.map((x) => repr(x, quote)).join(', ')}]`;
  if (v instanceof Tuple)
    return v.items.length === 1
      ? `(${repr(v.items[0]!, quote)},)`
      : `(${v.items.map((x) => repr(x, quote)).join(', ')})`;
  return `{${[...v].map(([k, x]) => `${repr(k, quote)}: ${repr(x, quote)}`).join(', ')}}`;
}

/** A Python literal in source code (double-quoted strings, as in the hand-written questions). */
const lit = (v: Py): string => repr(v, '"');

const list = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const distinctInts = (r: Rng, count: number, min: number, max: number): number[] =>
  r.sample(
    Array.from({ length: max - min + 1 }, (_, i) => min + i),
    count,
  );

/** Python `range` as a JavaScript array. */
function range(start: number, stop: number, step = 1): number[] {
  const out: number[] = [];
  if (step > 0) for (let i = start; i < stop; i += step) out.push(i);
  else for (let i = start; i > stop; i += step) out.push(i);
  return out;
}

const rangeCode = (start: number, stop: number, step: number) =>
  step === 1 ? `range(${start}, ${stop})` : `range(${start}, ${stop}, ${step})`;

const WORDS = ['pen', 'ink', 'pad', 'cap', 'tape', 'clip', 'glue', 'card'] as const;
const PAIRS2 = ['ab', 'xy', 'hi', 'ok', 'go', 'up'] as const;
const SKILLS = ['python', 'sql', 'docker', 'css', 'git', 'java', 'rust', 'bash', 'html'] as const;
const SETTINGS = ['theme', 'lang', 'size', 'font', 'zoom', 'mode', 'beta'] as const;
const FOODS = ['tea', 'jam', 'oat', 'egg', 'fig', 'rye'] as const;
const COLORS = ['red', 'blue', 'green', 'gold'] as const;
const PAGES = ['home', 'cart', 'pay', 'done', 'help', 'faq'] as const;
const NAMES = ['ana', 'ben', 'cai', 'dev', 'eli', 'fay'] as const;

/** A plausible value for each setting, so the dicts read naturally. */
const settingValue = (r: Rng, key: string): Py => {
  switch (key) {
    case 'theme':
      return r.pick(['light', 'dark', 'blue']);
    case 'lang':
      return r.pick(['en', 'fr', 'de', 'es']);
    case 'font':
      return r.pick(['mono', 'serif', 'sans']);
    case 'mode':
    case 'beta':
      return r.chance(0.5);
    default:
      return r.int(8, 20);
  }
};

// ================================================================ py-collections

type ListOp =
  | { kind: 'appendList'; values: [number, number] }
  | { kind: 'extendList'; values: [number, number] }
  | { kind: 'plusString'; text: string }
  | { kind: 'extendString'; text: string }
  | { kind: 'appendString'; text: string }
  | { kind: 'insert'; index: number; value: number };

const LIST_OP_KINDS = [
  'appendList',
  'extendList',
  'plusString',
  'extendString',
  'appendString',
  'insert',
] as const;
const LIST_TRAPS = new Set<string>(['appendList', 'plusString', 'extendString']);

function listOp(r: Rng, kind: (typeof LIST_OP_KINDS)[number]): ListOp {
  const values = distinctInts(r, 2, 3, 9) as [number, number];
  const text = r.pick(PAIRS2);
  switch (kind) {
    case 'appendList':
    case 'extendList':
      return { kind, values };
    case 'plusString':
    case 'extendString':
    case 'appendString':
      return { kind, text };
    case 'insert':
      return { kind, index: r.int(0, 1), value: r.int(10, 30) };
  }
}

function applyListOp(items: Py[], op: ListOp): { line: string; why: string } {
  switch (op.kind) {
    case 'appendList':
      items.push([...op.values]);
      return {
        line: `items.append(${lit(op.values)})`,
        why: `\`append(${lit(op.values)})\` adds the whole list as one nested element`,
      };
    case 'extendList':
      items.push(...op.values);
      return {
        line: `items.extend(${lit(op.values)})`,
        why: `\`extend(${lit(op.values)})\` adds ${op.values[0]} and ${op.values[1]} separately`,
      };
    case 'plusString':
      items.push(...op.text.split(''));
      return {
        line: `items += ${lit(op.text)}`,
        why: `\`+= ${lit(op.text)}\` works like \`extend\` and adds each character`,
      };
    case 'extendString':
      items.push(...op.text.split(''));
      return {
        line: `items.extend(${lit(op.text)})`,
        why: `\`extend(${lit(op.text)})\` iterates the string and adds each character`,
      };
    case 'appendString':
      items.push(op.text);
      return {
        line: `items.append(${lit(op.text)})`,
        why: `\`append(${lit(op.text)})\` adds the string as one item`,
      };
    case 'insert':
      items.splice(op.index, 0, op.value);
      return {
        line: `items.insert(${op.index}, ${op.value})`,
        why: `\`insert(${op.index}, ${op.value})\` puts ${op.value} at index ${op.index}`,
      };
  }
}

const SET_OPS = {
  '&': {
    name: 'keeps elements in both sets',
    run: (a: Set<string>, b: Set<string>) => [...a].filter((x) => b.has(x)),
  },
  '-': {
    name: 'keeps elements of the left set that are not in the right one',
    run: (a: Set<string>, b: Set<string>) => [...a].filter((x) => !b.has(x)),
  },
  '^': {
    name: 'keeps elements in exactly one of the sets',
    run: (a: Set<string>, b: Set<string>) => [
      ...[...a].filter((x) => !b.has(x)),
      ...[...b].filter((x) => !a.has(x)),
    ],
  },
} as const;

type DictOp =
  | { kind: 'set'; key: string; value: number }
  | { kind: 'add'; key: string; value: number }
  | { kind: 'readd'; key: string; value: number }
  | { kind: 'pop'; key: string };

export const collectionsGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- append, extend, +=
  ...generatedOutputs({
    family: 'py-list-operations',
    difficulty: 2,
    language: 'python',
    hints: ['`append` adds one item; `extend` and `+=` iterate their argument.'],
    count: 8,
    exclude: ['[1, 2, [3, 4], 5, 6] 5', "c a ['z', 'b']", "['x', 'y', 'z', 'w']"],
    params: (r) => {
      const kinds = r.sample(LIST_OP_KINDS, 3);
      if (kinds.filter((k) => LIST_TRAPS.has(k)).length < 2) return undefined;
      return {
        start: distinctInts(r, r.int(1, 2), 1, 2).sort(),
        ops: kinds.map((k) => listOp(r, k)),
      };
    },
    render: ({ start, ops }) => {
      const items: Py[] = [...start];
      const steps = ops.map((op) => applyListOp(items, op));
      return {
        code: `items = ${lit(start)}
${steps.map((s) => s.line).join('\n')}
print(items, len(items))`,
        output: `${repr(items)} ${items.length}`,
        why: `${sentence(list(steps.map((s) => s.why)))}. That leaves ${items.length} elements.`,
      };
    },
  }),
  ...tagged('b', {
    family: 'py-list-operations',
    difficulty: 2,
    language: 'python',
    hints: [
      '`pop()` removes the last item, `pop(i)` the item at index `i`; `insert(i, x)` goes before index `i`.',
    ],
    count: 6,
    exclude: ['[1, 2, [3, 4], 5, 6] 5', "c a ['z', 'b']", "['x', 'y', 'z', 'w']"],
    params: (r) => {
      const queue = r.sample(['a', 'b', 'c', 'd', 'e', 'f'], r.int(4, 5)).sort();
      return { queue, at: r.int(0, 2), insertAt: r.int(0, 3), value: r.pick(['x', 'y', 'z']) };
    },
    render: ({ queue, at, insertAt, value }) => {
      const q = [...queue];
      const last = q.pop()!;
      const taken = q.splice(at, 1)[0]!;
      const afterPops = [...q];
      q.splice(insertAt, 0, value);
      return {
        code: `queue = ${lit(queue)}
last = queue.pop()
taken = queue.pop(${at})
queue.insert(${insertAt}, ${lit(value)})
print(last, taken, queue)`,
        output: `${last} ${taken} ${repr(q)}`,
        why: `\`pop()\` removes the last item (${lit(last)}), then \`pop(${at})\` removes the item at index ${at} (${lit(taken)}), leaving \`${repr(afterPops)}\`. ${
          insertAt >= afterPops.length
            ? `\`insert(${insertAt}, ...)\` at or past the end appends, giving`
            : `\`insert(${insertAt}, ${lit(value)})\` inserts ${lit(value)} before index ${insertAt}, giving`
        } \`${repr(q)}\`. \`print\` shows the two strings without quotes, but the list with them.`,
      };
    },
  }),

  // ---------------------------------------------------------------- set operators
  ...generatedOutputs({
    family: 'py-set-operations',
    difficulty: 2,
    language: 'python',
    hints: ['`&` intersection, `-` difference, `^` symmetric difference, `|` union.'],
    count: 8,
    exclude: [
      "['docker']\n['python', 'sql']\n5",
      "5 3\n['cart', 'home', 'pay']",
      '[1, 2, 5]\nTrue True',
    ],
    params: (r) => {
      const pool = r.sample(SKILLS, 7);
      const shared = pool.slice(0, r.int(1, 2));
      const aOnly = pool.slice(2, 2 + r.int(1, 2));
      const bOnly = pool.slice(4, 4 + r.int(1, 3));
      const ops = r.sample(['&', '-', '^'] as const, 2);
      return {
        a: r.sample([...shared, ...aOnly], shared.length + aOnly.length),
        b: r.sample([...shared, ...bOnly], shared.length + bOnly.length),
        ops,
        flip: r.chance(0.3),
      };
    },
    render: ({ a, b, ops, flip }) => {
      const A = new Set(a);
      const B = new Set(b);
      const left = flip ? 'frontend' : 'backend';
      const right = flip ? 'backend' : 'frontend';
      const [L, R] = flip ? [B, A] : [A, B];
      const results = ops.map((op) => [...SET_OPS[op].run(L, R)].sort());
      const union = new Set([...a, ...b]).size;
      const shared = a.filter((x) => B.has(x)).length;
      return {
        code: `backend = {${a.map(lit).join(', ')}}
frontend = {${b.map(lit).join(', ')}}
${ops.map((op) => `print(sorted(${left} ${op} ${right}))`).join('\n')}
print(len(backend | frontend))`,
        output: `${results.map((x) => repr(x)).join('\n')}\n${union}`,
        why: `${ops.map((op, i) => `\`${op}\` ${SET_OPS[op].name}: \`${repr(results[i]!)}\``).join('; ')}. \`|\` combines both without duplicates: ${a.length} + ${b.length} - ${shared} shared = ${union}. Sets of strings have no reliable order, so the program sorts them.`,
      };
    },
  }),

  // ---------------------------------------------------------------- dict merge with |
  ...generatedOutputs({
    family: 'py-dict-methods',
    difficulty: 3,
    language: 'python',
    hints: ['`a | b` starts with `a`’s keys in order; values from `b` win.'],
    count: 7,
    exclude: [
      "{'theme': 'light', 'lang': 'en', 'size': 14, 'beta': True}",
      "{'red': ['ann', 'cy'], 'blue': ['bo']}",
      'b 20\na 1\nc 3',
    ],
    params: (r) => {
      const keys = r.sample(SETTINGS, 5);
      const left = keys.slice(0, 3);
      const overlap = r.sample(left, r.int(1, 2));
      const fresh = keys.slice(3, 3 + r.int(1, 2));
      const right = r.sample([...overlap, ...fresh], overlap.length + fresh.length);
      const value = (k: string) => settingValue(r, k);
      const defaults = new Map<Py, Py>(left.map((k) => [k, value(k)]));
      const user = new Map<Py, Py>(right.map((k) => [k, value(k)]));
      // Every overlapping key gets a different value, so the winner is visible.
      if (overlap.some((k) => defaults.get(k) === user.get(k))) return undefined;
      return { defaults, user, overlap };
    },
    render: ({ defaults, user, overlap }) => {
      const merge = (x: Map<Py, Py>, y: Map<Py, Py>) => {
        const m = new Map(x);
        for (const [k, v] of y) m.set(k, v);
        return m;
      };
      const ab = merge(defaults, user);
      const ba = merge(user, defaults);
      return {
        code: `defaults = ${lit(defaults)}
user = ${lit(user)}
print(defaults | user)
print(user | defaults)`,
        output: `${repr(ab)}\n${repr(ba)}`,
        why: `\`|\` builds a new dict: the left operand’s keys come first in their order, keys only in the right one follow, and for a shared key the right operand’s value wins while the key keeps its first position. So ${list(overlap.map((k) => lit(k)))} take${overlap.length === 1 ? 's' : ''} the value from \`user\` in the first line and from \`defaults\` in the second.`,
      };
    },
  }),
  ...tagged('b', {
    family: 'py-dict-methods',
    difficulty: 3,
    language: 'python',
    hints: [
      'Dicts keep insertion order. Reassigning a key keeps its position; deleting and re-adding moves it to the end.',
    ],
    count: 8,
    exclude: [
      "{'theme': 'light', 'lang': 'en', 'size': 14, 'beta': True}",
      "{'red': ['ann', 'cy'], 'blue': ['bo']}",
      'b 20\na 1\nc 3',
    ],
    params: (r) => {
      const keys = r.sample(FOODS, 5);
      const start = keys.slice(0, 3);
      const fresh = keys[3]!;
      const kinds = r.sample(['set', 'add', 'readd', 'pop'] as const, 3);
      if (!kinds.includes('set') && !kinds.includes('readd')) return undefined;
      const targets = r.sample(start, 3);
      const ops: DictOp[] = kinds.map((kind, i) =>
        kind === 'add'
          ? { kind, key: fresh, value: r.int(1, 9) }
          : kind === 'pop'
            ? { kind, key: targets[i]! }
            : { kind, key: targets[i]!, value: r.int(10, 40) },
      );
      return { prices: start.map((k) => [k, r.int(1, 9)] as const), ops };
    },
    render: ({ prices, ops }) => {
      const m = new Map<string, number>(prices);
      const lines: string[] = [];
      const whys: string[] = [];
      for (const op of ops) {
        if (op.kind === 'pop') {
          m.delete(op.key);
          lines.push(`prices.pop(${lit(op.key)})`);
          whys.push(`\`pop\` removes ${lit(op.key)}`);
        } else if (op.kind === 'readd') {
          m.delete(op.key);
          m.set(op.key, op.value);
          lines.push(`del prices[${lit(op.key)}]`, `prices[${lit(op.key)}] = ${op.value}`);
          whys.push(`deleting and re-adding ${lit(op.key)} moves it to the end`);
        } else if (op.kind === 'set') {
          m.set(op.key, op.value);
          lines.push(`prices[${lit(op.key)}] = ${op.value}`);
          whys.push(`reassigning ${lit(op.key)} changes its value but keeps its position`);
        } else {
          m.set(op.key, op.value);
          lines.push(`prices[${lit(op.key)}] = ${op.value}`);
          whys.push(`the new key ${lit(op.key)} goes at the end`);
        }
      }
      return {
        code: `prices = ${lit(new Map<Py, Py>(prices))}
${lines.join('\n')}
for key, value in prices.items():
    print(key, value)`,
        output: [...m].map(([k, v]) => `${k} ${v}`).join('\n'),
        why: `Dicts iterate in insertion order: ${list(whys)}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- Counter and deque
  ...generatedOutputs({
    family: 'py-collections-module',
    difficulty: 3,
    language: 'python',
    hints: [
      '`most_common(n)` sorts by count; equal counts keep first-seen order. A missing key counts as 0.',
    ],
    count: 7,
    exclude: [
      "[('red', 3), ('blue', 2)]\n0",
      "{'a': ['ada', 'alan'], 'b': ['bob']}\n0 3",
      "['start', 'cart', 'pay']",
    ],
    params: (r) => {
      const used = r.sample(COLORS, 3);
      const votes = Array.from({ length: r.int(6, 8) }, () => r.pick(used));
      const missing = COLORS.find((c) => !used.includes(c))!;
      return { votes, missing, n: r.int(1, 2) };
    },
    render: ({ votes, missing, n }) => {
      const counts = new Map<string, number>();
      for (const v of votes) counts.set(v, (counts.get(v) ?? 0) + 1);
      // Stable sort, like sorted(..., reverse=True): ties keep first-seen order.
      const ranked = [...counts].sort((x, y) => y[1] - x[1]);
      const top = ranked.slice(0, n);
      const tie = ranked.length > n && ranked[n - 1]![1] === ranked[n]![1];
      const shown = top.map(([k, c]) => tuple(k, c));
      return {
        code: `from collections import Counter
votes = Counter(${lit(votes)})
print(votes.most_common(${n}))
print(votes[${lit(missing)}], len(votes))`,
        output: `${repr(shown)}\n0 ${counts.size}`,
        why: `The counts are ${list([...counts].map(([k, c]) => `${k} ${c}`))}. \`most_common(${n})\` returns a list of the ${n === 1 ? 'highest count' : 'two highest counts'} as \`(item, count)\` tuples${
          tie ? `; ${ranked[n - 1]![0]} and ${ranked[n]![0]} tie, and the one seen first wins` : ''
        }. A missing key such as ${lit(missing)} reads as \`0\` without being inserted, so the Counter still has ${counts.size} keys.`,
      };
    },
  }),
  ...tagged('b', {
    family: 'py-collections-module',
    difficulty: 3,
    language: 'python',
    hints: ['A full bounded `deque` drops an item from the opposite end.'],
    count: 7,
    exclude: [
      "[('red', 3), ('blue', 2)]\n0",
      "{'a': ['ada', 'alan'], 'b': ['bob']}\n0 3",
      "['start', 'cart', 'pay']",
    ],
    params: (r) => {
      const maxlen = r.int(2, 4);
      const pages: string[] = r.sample(PAGES, maxlen + r.int(1, 2));
      return { maxlen, pages, left: r.chance(0.6), extra: r.pick(['start', 'back', 'menu']) };
    },
    render: ({ maxlen, pages, left, extra }) => {
      const q = pages.slice(-maxlen);
      const dropped = pages.slice(0, pages.length - maxlen);
      const before = [...q];
      let lost: string;
      if (left) {
        q.unshift(extra);
        lost = q.pop()!;
      } else {
        q.push(extra);
        lost = q.shift()!;
      }
      return {
        code: `from collections import deque
recent = deque(maxlen=${maxlen})
for page in ${lit(pages)}:
    recent.append(page)
recent.${left ? 'appendleft' : 'append'}(${lit(extra)})
print(list(recent))`,
        output: repr(q),
        why: `With \`maxlen=${maxlen}\`, each append past the limit drops the leftmost item (${list(dropped.map((d) => lit(d)))}), leaving \`${repr(before)}\`. ${
          left
            ? `\`appendleft(${lit(extra)})\` adds on the left, so ${lit(lost)} drops from the right.`
            : `\`append(${lit(extra)})\` adds on the right, so ${lit(lost)} drops from the left.`
        }`,
      };
    },
  }),

  // ---------------------------------------------------------------- {**a, **b} merge
  ...generatedOutputs({
    family: 'py-dict-equality-views',
    difficulty: 3,
    language: 'python',
    hints: [
      'Later values replace earlier ones; each key keeps the position of its first insertion.',
    ],
    count: 6,
    exclude: ['True False', "['debug', 'port']\n['port']", "{'a': 0, 'b': 3, 'c': 4}"],
    params: (r) => {
      const keys = r.sample(['a', 'b', 'c', 'd', 'e'], 4);
      const base = keys.slice(0, r.int(2, 3)).sort();
      const shared = r.pick(base);
      const fresh = keys.slice(base.length, base.length + 1);
      const override = r.sample([shared, ...fresh], 2);
      const last = r.pick(base.filter((k) => k !== shared).concat(fresh));
      return {
        base: base.map((k) => [k, r.int(1, 5)] as [string, number]),
        override: override.map((k) => [k, r.int(6, 9)] as [string, number]),
        last: [last, 0] as [string, number],
      };
    },
    render: ({ base, override, last }) => {
      const m = new Map<Py, Py>([...base, ...override, last]);
      const b = new Map<Py, Py>(base);
      const o = new Map<Py, Py>(override);
      return {
        code: `base = ${lit(b)}
override = ${lit(o)}
merged = {**base, **override, ${lit(last[0])}: ${last[1]}}
print(merged)`,
        output: repr(m),
        why: `Unpacking inserts \`base\`, then \`override\`, then the explicit entry. Later values replace earlier ones, but a replaced key keeps the position where it was first inserted: ${lit(last[0])} ends up with \`0\` in its original place, giving \`${repr(m)}\`.`,
      };
    },
  }),
];

// ================================================================ py-mutability-copying

interface CartOp {
  readonly kind: 'append' | 'iadd' | 'rebind';
  readonly value: string;
}

type RowOp =
  | { kind: 'appendInner'; row: number; value: number }
  | { kind: 'setItem'; row: number; col: number; value: number }
  | { kind: 'replaceRow'; row: number; value: number }
  | { kind: 'appendRow'; value: number };

export const mutabilityGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- aliasing vs rebinding
  ...generatedOutputs({
    family: 'py-aliasing',
    difficulty: 2,
    language: 'python',
    hints: [
      'Mutating a list is visible through every name for it; `x = x + [...]` rebinds only `x`.',
    ],
    count: 8,
    exclude: ["['pen', 'ink']", "['pen'] ['pen', 'ink']", "[{'qty': 5}, {'qty': 5}]"],
    params: (r) => {
      const [first, ...rest] = r.sample(WORDS, 4) as [string, ...string[]];
      const kinds = Array.from({ length: 3 }, () => r.pick(['append', 'iadd', 'rebind'] as const));
      // Start with a change both names see, so the rebinding has something to leave behind.
      if (kinds[0] === 'rebind') return undefined;
      if (!kinds.includes('rebind') || kinds.every((k) => k === 'rebind')) return undefined;
      return { first, ops: kinds.map((kind, i): CartOp => ({ kind, value: rest[i]! })) };
    },
    render: ({ first, ops }) => {
      const saved: string[] = [first];
      let cart = saved;
      const whys = ops.map((op) => {
        const shared = cart === saved;
        if (op.kind === 'rebind') {
          cart = [...cart, op.value];
          return shared
            ? `\`cart = cart + [${lit(op.value)}]\` builds a new list and rebinds only \`cart\``
            : `\`cart = cart + [${lit(op.value)}]\` builds yet another list for \`cart\``;
        }
        cart.push(op.value);
        const what =
          op.kind === 'append' ? `\`append(${lit(op.value)})\`` : `\`+= [${lit(op.value)}]\``;
        return shared
          ? `${what} changes the list both names share`
          : `${what} changes only \`cart\`’s new list`;
      });
      const line = (op: CartOp) =>
        op.kind === 'append'
          ? `cart.append(${lit(op.value)})`
          : op.kind === 'iadd'
            ? `cart += [${lit(op.value)}]`
            : `cart = cart + [${lit(op.value)}]`;
      return {
        code: `cart = [${lit(first)}]
saved = cart
${ops.map(line).join('\n')}
print(saved, cart)`,
        output: `${repr(saved)} ${repr(cart)}`,
        why: `\`saved = cart\` makes two names for one list. Then ${list(whys)}.`,
      };
    },
  }),
  ...tagged('b', {
    family: 'py-aliasing',
    difficulty: 3,
    language: 'python',
    hints: [
      '`[row] * n` repeats references to the same row; a comprehension builds a new row each time.',
    ],
    count: 7,
    exclude: ["['pen', 'ink']", "['pen'] ['pen', 'ink']", "[{'qty': 5}, {'qty': 5}]"],
    params: (r) => {
      const rows = r.int(2, 3);
      const cols = r.int(2, 3);
      return {
        rows,
        cols,
        shared: r.chance(0.65),
        row: r.int(0, rows - 1),
        col: r.int(0, cols - 1),
        value: r.int(1, 9),
      };
    },
    render: ({ rows, cols, shared, row, col, value }) => {
      const grid = Array.from({ length: rows }, (_, i) =>
        Array.from({ length: cols }, (_, j) => (j === col && (shared || i === row) ? value : 0)),
      );
      return {
        code: shared
          ? `grid = [[0] * ${cols}] * ${rows}
grid[${row}][${col}] = ${value}
print(grid)`
          : `grid = [[0] * ${cols} for _ in range(${rows})]
grid[${row}][${col}] = ${value}
print(grid)`,
        output: repr(grid),
        why: shared
          ? `\`[[0] * ${cols}] * ${rows}\` builds one inner list and repeats a reference to it ${rows} times, so setting \`grid[${row}][${col}]\` shows in every row. Use a comprehension to get independent rows.`
          : `The comprehension evaluates \`[0] * ${cols}\` once per row, so the rows are independent and only row ${row} changes. (\`[[0] * ${cols}] * ${rows}\` would share one row.)`,
      };
    },
  }),

  // ---------------------------------------------------------------- shallow copies
  ...generatedOutputs({
    family: 'py-shallow-copy',
    difficulty: 3,
    language: 'python',
    hints: ['A shallow copy is a new outer list holding the same inner lists.'],
    count: 8,
    exclude: [
      '[1, 2, 3] [99, 2, 3]',
      '[[1, 2, 99], [3, 4]]',
      "{'name': 'app', 'tags': ['web', 'beta']}",
    ],
    params: (r) => {
      const n = r.int(2, 3);
      const kinds = r.sample(['appendInner', 'setItem', 'replaceRow', 'appendRow'] as const, 2);
      const ops = kinds.map((kind): RowOp => {
        const row = r.int(0, n - 1);
        const value = r.int(50, 99);
        if (kind === 'appendRow') return { kind, value };
        if (kind === 'setItem') return { kind, row, col: r.int(0, 1), value };
        return { kind, row, value };
      });
      const copiesOnly = ops.filter(
        (o) => o.kind === 'replaceRow' || o.kind === 'appendRow',
      ).length;
      if (copiesOnly !== 1) return undefined;
      // A replaced row has one element: setting index 1 in it would raise IndexError.
      const [first, second] = ops as [RowOp, RowOp];
      if (first.kind === 'replaceRow' && second.kind === 'setItem' && first.row === second.row)
        return undefined;
      return {
        original: Array.from({ length: n }, (_, i) => [2 * i + 1, 2 * i + 2]),
        ops,
        how: r.pick(['original.copy()', 'original[:]', 'list(original)']),
      };
    },
    render: ({ original, ops, how }) => {
      const orig = original.map((row) => [...row]);
      const copy = [...orig];
      const whys: string[] = [];
      const lines: string[] = [];
      for (const op of ops) {
        if (op.kind === 'appendRow') {
          copy.push([op.value]);
          lines.push(`copy.append([${op.value}])`);
          whys.push(`\`copy.append(...)\` adds a row to the copy’s outer list only`);
        } else if (op.kind === 'replaceRow') {
          copy[op.row] = [op.value];
          lines.push(`copy[${op.row}] = [${op.value}]`);
          whys.push(`\`copy[${op.row}] = ...\` replaces a slot in the copy only`);
        } else {
          const shared = copy[op.row] === orig[op.row];
          if (op.kind === 'appendInner') {
            copy[op.row]!.push(op.value);
            lines.push(`copy[${op.row}].append(${op.value})`);
          } else {
            copy[op.row]![op.col] = op.value;
            lines.push(`copy[${op.row}][${op.col}] = ${op.value}`);
          }
          whys.push(
            shared
              ? `\`${lines[lines.length - 1]}\` changes the inner list both share`
              : `\`${lines[lines.length - 1]}\` changes the copy’s new row, not a shared one`,
          );
        }
      }
      return {
        code: `original = ${lit(original)}
copy = ${how}
${lines.join('\n')}
print(original)`,
        output: repr(orig),
        why: `\`${how}\` is a shallow copy: a new outer list holding the same inner lists. ${sentence(list(whys))}.`,
      };
    },
  }),
  ...tagged('b', {
    family: 'py-shallow-copy',
    difficulty: 3,
    language: 'python',
    hints: [
      'Copying a dict copies its references; a list value is still shared unless you deep-copy.',
    ],
    count: 6,
    exclude: [
      '[1, 2, 3] [99, 2, 3]',
      '[[1, 2, 99], [3, 4]]',
      "{'name': 'app', 'tags': ['web', 'beta']}",
    ],
    params: (r) => {
      const [t1, t2, t3] = r.sample(['web', 'beta', 'api', 'cli', 'docs'], 3) as [
        string,
        string,
        string,
      ];
      const kinds = r.sample(['name', 'append', 'replace'] as const, r.int(2, 3));
      if (!kinds.includes('append')) return undefined;
      return {
        t1,
        t2,
        t3,
        kinds,
        how: r.pick([
          'dict(settings)',
          'settings.copy()',
          'dict(settings)',
          'copy.deepcopy(settings)',
        ]),
        name: r.pick(['app', 'shop', 'blog']),
      };
    },
    render: ({ t1, t2, t3, kinds, how, name }) => {
      const deep = how.startsWith('copy.');
      const settingsTags = [t1];
      let draftTags = deep ? [t1] : settingsTags;
      const lines: string[] = [];
      const whys: string[] = [];
      for (const k of kinds) {
        if (k === 'name') {
          lines.push('draft["name"] = "draft"');
          whys.push('reassigning `draft["name"]` changes only the copy');
        } else if (k === 'append') {
          const shared = draftTags === settingsTags;
          draftTags.push(t2);
          lines.push(`draft["tags"].append(${lit(t2)})`);
          whys.push(
            shared
              ? `\`draft["tags"].append(...)\` changes the list both dicts share`
              : `\`draft["tags"].append(...)\` changes the copy’s own list`,
          );
        } else {
          draftTags = [t3];
          lines.push(`draft["tags"] = [${lit(t3)}]`);
          whys.push('assigning a new list to `draft["tags"]` changes only the copy');
        }
      }
      const settings = new Map<Py, Py>([
        ['name', name],
        ['tags', settingsTags],
      ]);
      return {
        interesting: !(deep && kinds.length === 3),
        code: `${deep ? 'import copy\n\n' : ''}settings = {"name": ${lit(name)}, "tags": [${lit(t1)}]}
draft = ${how}
${lines.join('\n')}
print(settings)`,
        output: repr(settings),
        why: `${
          deep
            ? '`copy.deepcopy` copies the `"tags"` list too, so nothing is shared'
            : `\`${how}\` is a shallow copy: the new dict refers to the same \`"tags"\` list`
        }. ${sentence(list(whys))}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- += on parameters
  ...generatedOutputs({
    family: 'py-augmented-assignment-mutation',
    difficulty: 3,
    language: 'python',
    hints: [
      '`values += [...]` extends the caller’s list; `values = values + [...]` builds a new local list.',
    ],
    count: 7,
    exclude: ['[1, 2] [1, 2, 3]', '(1,) (1, 2) False', '[1]'],
    params: (r) => {
      const [a, b, c] = distinctInts(r, 3, 1, 9) as [number, number, number];
      const calls = Array.from({ length: r.int(3, 4) }, () =>
        r.pick(['grow', 'rebuild', 'add'] as const),
      );
      if (!calls.includes('rebuild') || calls.every((c) => c === 'rebuild')) return undefined;
      return { a, b, c, calls };
    },
    render: ({ a, b, c, calls }) => {
      const data: number[] = [];
      for (const call of calls)
        if (call === 'grow') data.push(a);
        else if (call === 'add') data.push(c);
      const rebuilds = calls.filter((x) => x === 'rebuild').length;
      return {
        code: `def grow(values):
    values += [${a}]

def rebuild(values):
    values = values + [${b}]

def add(values):
    values.append(${c})

data = []
${calls.map((x) => `${x}(data)`).join('\n')}
print(data)`,
        output: repr(data),
        why: `\`grow\` (\`+=\`) and \`add\` (\`append\`) change the caller’s list in place. \`rebuild\` creates a new list bound only to its local name, so its ${rebuilds === 1 ? 'call has' : `${rebuilds} calls have`} no effect on \`data\`, and ${b} never appears.`,
      };
    },
  }),

  // ---------------------------------------------------------------- tuple += trap
  ...generatedOutputs({
    family: 'py-tuple-plus-equals-trap',
    difficulty: 4,
    language: 'python',
    hints: [
      '`t[i] += x` first computes the new value (maybe in place), then assigns into the tuple.',
    ],
    count: 7,
    exclude: ["TypeError\n([1, 2, 3], 'x')", "([1, 2, 3, 4], 'x')", 'True\nunhashable'],
    params: (r) => ({
      items: distinctInts(r, 2, 1, 9),
      add: r.int(10, 30),
      label: r.pick(['x', 'tag', 'id', 'key']),
      op: r.pick(['iadd', 'iadd', 'extend', 'outer', 'string'] as const),
    }),
    render: ({ items, add, label, op }) => {
      let t = tuple([...items], label);
      const alias = t;
      let error = false;
      let line: string;
      let why: string;
      const inner = t.items[0] as number[];
      if (op === 'iadd') {
        inner.push(add);
        error = true;
        line = `t[0] += [${add}]`;
        why = `\`t[0] += [${add}]\` first extends the list in place (that succeeds), then tries \`t[0] = ...\`, which raises \`TypeError\`. The list has already changed, and \`t\` is still the same tuple.`;
      } else if (op === 'extend') {
        inner.push(add);
        line = `t[0].extend([${add}])`;
        why = `\`t[0].extend(...)\` calls a method on the list without assigning into the tuple, so there is no error. \`t\` is still the same tuple.`;
      } else if (op === 'outer') {
        t = tuple(...t.items, [add]);
        line = `t += ([${add}],)`;
        why = `\`t += (...)\` on a tuple builds a new, longer tuple and rebinds \`t\`; no item assignment, so no error, but \`alias\` keeps the old tuple and \`alias is t\` is \`False\`.`;
      } else {
        error = true;
        line = `t[1] += "!"`;
        why = `\`t[1] += "!"\` builds a new string (strings are immutable), then fails to assign it into the tuple with \`TypeError\`. Unlike a list, nothing changed in place, so \`t\` is untouched.`;
      }
      return {
        code: `t = (${lit(items)}, ${lit(label)})
alias = t
try:
    ${line}
except TypeError:
    print("TypeError")
print(t, alias is t)`,
        output: `${error ? 'TypeError\n' : ''}${repr(t)} ${repr(alias === t)}`,
        why,
      };
    },
  }),

  // ---------------------------------------------------------------- copy vs deepcopy with shared parts
  ...generatedOutputs({
    family: 'py-copy-object-graphs',
    difficulty: 4,
    language: 'python',
    hints: ['`deepcopy` copies each object once and keeps shared references shared.'],
    count: 6,
    exclude: ['[[1, 2], [1, 2]] True\n[[1], [1]]', "1 ['pen', 'ink']\n['pen', 'ink'] []"],
    params: (r) => ({
      a: r.int(1, 5),
      b: r.int(6, 9),
      v: r.int(10, 30),
      index: r.int(0, 2),
      deep: r.chance(0.6),
    }),
    render: ({ a, b, v, index, deep }) => {
      const shared = [a];
      const other = [b];
      const data = [shared, shared, other];
      const s2 = deep ? [a] : shared;
      const o2 = deep ? [b] : other;
      const clone = [s2, s2, o2];
      clone[index]!.push(v);
      const fn = deep ? 'deepcopy' : 'copy';
      return {
        code: `import copy

shared = [${a}]
data = [shared, shared, [${b}]]
clone = copy.${fn}(data)
clone[${index}].append(${v})
print(clone, clone[0] is clone[1])
print(data)`,
        output: `${repr(clone)} True\n${repr(data)}`,
        why: deep
          ? `\`deepcopy\` copies \`shared\` once and reuses that copy for its second occurrence, so \`clone[0] is clone[1]\` is still \`True\`. ${
              index < 2
                ? `Appending through \`clone[${index}]\` shows in both of the clone’s first two slots`
                : 'Appending to `clone[2]` changes only its own copy'
            }, and \`data\` is untouched.`
          : `\`copy.copy\` makes a new outer list holding the same inner lists, so \`clone[${index}].append(${v})\` changes an inner list \`data\` shares too${
              index < 2 ? ' (and `shared` sits in two slots, so it shows twice)' : ''
            }.`,
      };
    },
  }),
];

// ================================================================ py-control-flow

const CONDITIONS = [
  {
    code: 'n % 2 == 0',
    label: 'first even',
    test: (n: number) => n % 2 === 0,
    none: 'no even number',
  },
  {
    code: 'n % 3 == 0',
    label: 'first multiple of 3',
    test: (n: number) => n % 3 === 0,
    none: 'no multiple of 3',
  },
  {
    code: 'n > 10',
    label: 'first above 10',
    test: (n: number) => n > 10,
    none: 'nothing above 10',
  },
  {
    code: 'n < 0',
    label: 'first negative',
    test: (n: number) => n < 0,
    none: 'no negative number',
  },
] as const;

export const controlFlowGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- range bounds and steps
  ...generatedOutputs({
    family: 'py-range',
    difficulty: 2,
    language: 'python',
    hints: ['`range(start, stop, step)` stops before `stop`; with a negative step it counts down.'],
    count: 8,
    exclude: ['[0, 1, 2, 3]\n[2, 5, 8]', '5 3 1 \n0', '10'],
    params: (r) => {
      const start = r.int(0, 5);
      const step = r.int(2, 4);
      const stop = start + step * r.int(2, 4) + r.int(0, step - 1);
      const down = r.int(6, 12);
      const dstep = r.int(2, 3);
      const dstop = r.int(0, 3);
      const forward = r.chance(0.5);
      const a = r.int(5, 12);
      const b = forward ? a + r.int(2, 5) : a - r.int(2, 5);
      return { start, stop, step, down, dstep, dstop, a, b };
    },
    render: ({ start, stop, step, down, dstep, dstop, a, b }) => {
      const one = range(start, stop, step);
      const two = range(down, dstop, -dstep);
      const len = range(a, b).length;
      return {
        code: `print(list(range(${start}, ${stop}, ${step})))
print(list(range(${down}, ${dstop}, -${dstep})))
print(len(range(${a}, ${b})))`,
        output: `${repr(one)}\n${repr(two)}\n${len}`,
        why: `\`range(${start}, ${stop}, ${step})\` starts at ${start} and adds ${step} while the value stays below ${stop}. \`range(${down}, ${dstop}, -${dstep})\` counts down by ${dstep} while the value stays above ${dstop}. ${
          len === 0
            ? `\`range(${a}, ${b})\` has the default step \`+1\` and ${a} is already past ${b}, so it is empty: it does not count down on its own.`
            : `\`range(${a}, ${b})\` holds ${a} up to ${b - 1}: ${len} numbers, since ${b} is excluded.`
        }`,
      };
    },
  }),
  ...tagged('b', {
    family: 'py-range',
    difficulty: 2,
    language: 'python',
    hints: ['List the numbers the range produces; `stop` itself is never included.'],
    count: 6,
    exclude: ['[0, 1, 2, 3]\n[2, 5, 8]', '5 3 1 \n0', '10'],
    params: (r) => {
      const start = r.int(1, 4);
      const step = r.pick([1, 2, 3]);
      const stop = start + step * r.int(2, 4) + (r.chance(0.5) ? 0 : 1);
      return { start, stop, step };
    },
    render: ({ start, stop, step }) => {
      const nums = range(start, stop, step);
      const total = nums.reduce((x, y) => x + y, 0);
      return {
        code: `total = 0
for i in ${rangeCode(start, stop, step)}:
    total += i
print(total)`,
        output: String(total),
        why: `\`${rangeCode(start, stop, step)}\` gives ${list(nums.map(String))} (${stop} is excluded), which sum to ${total}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- zip
  ...generatedOutputs({
    family: 'py-enumerate-zip',
    difficulty: 2,
    language: 'python',
    hints: ['`zip` stops at the shortest input.'],
    count: 7,
    exclude: [
      '1. ana\n2. ben\n3. cai',
      "ana 90\nben 85\n{'ana': 90, 'ben': 85}",
      "('x', 'y', 'z') 6",
    ],
    params: (r) => {
      const names = r.sample(NAMES, r.int(2, 4));
      let n = r.int(2, 4);
      if (n === names.length) n = names.length === 2 ? 3 : names.length - 1;
      return { names, scores: Array.from({ length: n }, () => r.int(60, 99)) };
    },
    render: ({ names, scores }) => {
      const n = Math.min(names.length, scores.length);
      const longer = names.length > scores.length ? 'names' : 'scores';
      const dropped = (longer === 'names' ? names.slice(n) : scores.slice(n)).map((v) => lit(v));
      const d = new Map<Py, Py>(names.slice(0, n).map((k, i) => [k, scores[i]!]));
      return {
        code: `names = ${lit(names)}
scores = ${lit(scores)}
for name, score in zip(names, scores):
    print(name, score)
print(dict(zip(names, scores)))`,
        output: `${names
          .slice(0, n)
          .map((k, i) => `${k} ${scores[i]}`)
          .join('\n')}\n${repr(d)}`,
        why: `\`zip\` stops when the shorter input runs out after ${n} pairs, so ${list(dropped)} from \`${longer}\` ${dropped.length === 1 ? 'is' : 'are'} silently dropped, in the loop and in the dict.`,
      };
    },
  }),
  ...tagged('b', {
    family: 'py-enumerate-zip',
    difficulty: 3,
    language: 'python',
    hints: ['`zip(*pairs)` transposes the pairs: the first items together, then the second items.'],
    count: 6,
    exclude: [
      '1. ana\n2. ben\n3. cai',
      "ana 90\nben 85\n{'ana': 90, 'ben': 85}",
      "('x', 'y', 'z') 6",
    ],
    params: (r) => ({
      letters: r.sample(['a', 'b', 'c', 'p', 'q', 'x', 'y'], r.int(2, 4)),
      numbers: distinctInts(r, 4, 1, 9),
      fn: r.pick(['sum', 'max', 'min'] as const),
    }),
    render: ({ letters, numbers, fn }) => {
      const nums = numbers.slice(0, letters.length);
      const value =
        fn === 'sum'
          ? nums.reduce((x, y) => x + y, 0)
          : fn === 'max'
            ? Math.max(...nums)
            : Math.min(...nums);
      const pairs = letters.map((l, i) => tuple(l, nums[i]!));
      return {
        code: `pairs = ${lit(pairs)}
letters, numbers = zip(*pairs)
print(letters, ${fn}(numbers))`,
        output: `${repr(tuple(...letters))} ${value}`,
        why: `\`zip(*pairs)\` passes each pair as a separate argument, so \`zip\` groups the first items into \`${repr(tuple(...letters))}\` and the second items into \`${repr(tuple(...nums))}\`, both tuples. \`${fn}\` of the numbers is ${value}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- for/else
  ...generatedOutputs({
    family: 'py-for-else',
    difficulty: 2,
    language: 'python',
    hints: ['The `else` of a loop runs only when the loop ends without `break`.'],
    count: 8,
    exclude: ['first even: 12', 'no even number', 'else ran\nelse ran again'],
    params: (r) => {
      const cond = r.pick(CONDITIONS);
      const nums = Array.from({ length: r.int(3, 5) }, () =>
        r.int(cond.code === 'n < 0' ? -9 : 1, 15),
      );
      // About half the versions find nothing, so the else branch shows up too.
      const none = r.chance(0.45);
      if (none !== !nums.some((n) => cond.test(n))) return undefined;
      return { cond, nums };
    },
    render: ({ cond, nums }) => {
      const found = nums.find((n) => cond.test(n));
      return {
        code: `for n in ${lit(nums)}:
    if ${cond.code}:
        print("${cond.label}:", n)
        break
else:
    print("${cond.none}")`,
        output: found === undefined ? cond.none : `${cond.label}: ${found}`,
        why:
          found === undefined
            ? `No number satisfies \`${cond.code}\`, so the loop runs to the end without \`break\` and the \`else\` block runs.`
            : `The loop breaks at ${found}, the first number with \`${cond.code}\`, so the \`else\` block is skipped. \`for\`/\`else\` reads as "if no break".`,
      };
    },
  }),

  // ---------------------------------------------------------------- nested loops and break
  ...generatedOutputs({
    family: 'py-nested-loop-break',
    difficulty: 3,
    language: 'python',
    hints: ['`break` leaves only the innermost loop.'],
    count: 7,
    exclude: ['0 0\n1 0\n2 0', 'zero in row 1', '2\nNameError'],
    params: (r) => {
      const k = r.int(1, 3);
      const cond = r.pick([`j == ${k}`, 'j > i', `i + j >= ${k + 1}`, 'j == i']);
      return { outer: r.int(2, 3), inner: r.int(2, 4), cond };
    },
    render: ({ outer, inner, cond }) => {
      const test = (i: number, j: number): boolean => {
        const m = /^j == (\d)$/.exec(cond);
        if (m) return j === Number(m[1]);
        if (cond === 'j > i') return j > i;
        if (cond === 'j == i') return j === i;
        return i + j >= Number(/(\d)$/.exec(cond)![1]);
      };
      const lines: string[] = [];
      const breaks: string[] = [];
      for (let i = 0; i < outer; i++) {
        let broke = false;
        for (let j = 0; j < inner; j++) {
          if (test(i, j)) {
            breaks.push(`for \`i = ${i}\` it breaks at \`j = ${j}\``);
            broke = true;
            break;
          }
          lines.push(`${i} ${j}`);
        }
        if (!broke) breaks.push(`for \`i = ${i}\` it never breaks`);
      }
      return {
        interesting:
          lines.length > 0 && lines.length <= 9 && breaks.some((b) => !b.endsWith('never breaks')),
        code: `for i in range(${outer}):
    for j in range(${inner}):
        if ${cond}:
            break
        print(i, j)`,
        output: lines.join('\n'),
        why: `The \`break\` exits only the inner loop; the outer loop then moves on to the next \`i\`. ${sentence(list(breaks))}.`,
      };
    },
  }),
  ...tagged('b', {
    family: 'py-nested-loop-break',
    difficulty: 3,
    language: 'python',
    hints: ['A loop variable keeps its last value after the loop; an empty loop never assigns it.'],
    count: 6,
    exclude: ['0 0\n1 0\n2 0', 'zero in row 1', '2\nNameError'],
    params: (r) => {
      const a = r.int(0, 4);
      const s = r.int(1, 3);
      const b = a + s * r.int(1, 3) + r.int(0, s - 1);
      const c = r.int(2, 8);
      const d = r.chance(0.5) ? c - r.int(0, 2) : c + r.int(1, 3);
      return { a, b, s, c, d };
    },
    render: ({ a, b, s, c, d }) => {
      const first = range(a, b, s);
      const second = range(c, d);
      const last = first[first.length - 1]!;
      return {
        code: `for i in ${rangeCode(a, b, s)}:
    pass
print(i)
try:
    for k in range(${c}, ${d}):
        pass
    print(k)
except NameError:
    print("NameError")`,
        output: `${last}\n${second.length ? second[second.length - 1] : 'NameError'}`,
        why: `A \`for\` loop has no scope of its own, so \`i\` keeps its last value, ${last}. ${
          second.length
            ? `\`range(${c}, ${d})\` ends at ${d - 1}, so \`k\` is ${d - 1}.`
            : `\`range(${c}, ${d})\` is empty, so \`k\` is never assigned and reading it raises \`NameError\`.`
        }`,
      };
    },
  }),

  // ---------------------------------------------------------------- walrus in a while loop
  ...generatedOutputs({
    family: 'py-walrus-loops',
    difficulty: 3,
    language: 'python',
    hints: ['`read(n)` returns up to `n` characters, and `""` at the end, which is falsy.'],
    count: 6,
    exclude: ["['abc', 'def', 'gh']", '[3, 10]'],
    params: (r) => ({
      text: r.pick([
        'streaming',
        'datafile',
        'pythonic',
        'chunked',
        'buffering',
        'readline',
        'abcdefghij',
      ]),
      size: r.int(2, 4),
    }),
    render: ({ text, size }) => {
      const chunks: string[] = [];
      for (let i = 0; i < text.length; i += size) chunks.push(text.slice(i, i + size));
      const short = text.length % size !== 0;
      return {
        code: `import io
stream = io.StringIO(${lit(text)})
chunks = []
while chunk := stream.read(${size}):
    chunks.append(chunk)
print(chunks)`,
        output: repr(chunks),
        why: `Each \`read(${size})\` returns the next ${size} characters${short ? `, and the last chunk holds only the ${text.length % size === 1 ? 'last character' : `last ${text.length % size} characters`}` : ''}. At the end it returns \`""\`, which is falsy, so the walrus loop stops after ${chunks.length} chunks.`,
      };
    },
  }),
];

// ================================================================ py-comprehensions

const EXPRS = [
  { code: 'n * n', run: (n: number) => n * n },
  { code: 'n * 3', run: (n: number) => n * 3 },
  { code: 'n + 10', run: (n: number) => n + 10 },
  { code: 'n // 2', run: (n: number) => Math.floor(n / 2) },
  { code: 'n % 4', run: (n: number) => n % 4 },
] as const;

const FILTERS = [
  { code: 'n % 2 == 0', run: (n: number) => n % 2 === 0, says: 'even numbers' },
  { code: 'n % 2', run: (n: number) => n % 2 !== 0, says: 'odd numbers (`n % 2` is 1, truthy)' },
  { code: 'n > 6', run: (n: number) => n > 6, says: 'numbers above 6' },
  { code: 'n % 3 != 0', run: (n: number) => n % 3 !== 0, says: 'numbers not divisible by 3' },
] as const;

const CHAR_FILTERS = [
  { code: 'c.isdigit()', run: (c: string) => /\d/.test(c), says: 'digits' },
  { code: 'c.isupper()', run: (c: string) => /[A-Z]/.test(c), says: 'uppercase letters' },
  { code: 'c.isalpha()', run: (c: string) => /[A-Za-z]/.test(c), says: 'letters' },
  { code: 'c.islower()', run: (c: string) => /[a-z]/.test(c), says: 'lowercase letters' },
] as const;

const CHAR_EXPRS = [
  { code: 'c', run: (c: string): Py => c, digitsOnly: false },
  { code: 'c.upper()', run: (c: string): Py => c.toUpperCase(), digitsOnly: false },
  { code: 'c * 2', run: (c: string): Py => c + c, digitsOnly: false },
  { code: 'int(c)', run: (c: string): Py => Number(c), digitsOnly: true },
] as const;

export const comprehensionsGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- expression and filter
  ...generatedOutputs({
    family: 'py-list-comprehension',
    difficulty: 2,
    language: 'python',
    hints: ['The `if` filters first; the expression on the left transforms what is kept.'],
    count: 8,
    exclude: ['[1, 4, 9, 16, 25]', "['apple', 'kiwi', 'banana']", "['1', '2', '3']"],
    params: (r) => ({
      nums: distinctInts(r, r.int(5, 6), 1, 12),
      expr: r.pick(EXPRS),
      filter: r.pick(FILTERS),
    }),
    render: ({ nums, expr, filter }) => {
      const kept = nums.filter(filter.run);
      const result = kept.map(expr.run);
      return {
        interesting: kept.length >= 2 && kept.length < nums.length,
        code: `nums = ${lit(nums)}
print([${expr.code} for n in nums if ${filter.code}])`,
        output: repr(result),
        why: `The filter \`${filter.code}\` keeps the ${filter.says}: ${list(kept.map(String))}. Then \`${expr.code}\` turns them into ${list(result.map(String))}.`,
      };
    },
  }),
  ...tagged('b', {
    family: 'py-list-comprehension',
    difficulty: 2,
    language: 'python',
    hints: ['Iterating a string gives one-character strings.'],
    count: 6,
    exclude: ['[1, 4, 9, 16, 25]', "['apple', 'kiwi', 'banana']", "['1', '2', '3']"],
    params: (r) => {
      const chars = r.sample(['a', 'b', 'x', 'Q', 'R', 'Z', '1', '4', '7', '9'], r.int(5, 7));
      const filter = r.pick(CHAR_FILTERS);
      const expr = r.pick(CHAR_EXPRS);
      if (expr.digitsOnly && filter.code !== 'c.isdigit()') return undefined;
      // Uppercasing digits or uppercase letters changes nothing.
      if (
        expr.code === 'c.upper()' &&
        filter.code !== 'c.islower()' &&
        filter.code !== 'c.isalpha()'
      )
        return undefined;
      return { text: chars.join(''), filter, expr };
    },
    render: ({ text, filter, expr }) => {
      const kept = text.split('').filter(filter.run);
      const result = kept.map(expr.run);
      return {
        interesting: kept.length >= 2,
        code: `print([${expr.code} for c in ${lit(text)} if ${filter.code}])`,
        output: repr(result),
        why: `Iterating a string visits each character. \`${filter.code}\` keeps the ${filter.says} (${list(kept.map((c) => lit(c)))}), and \`${expr.code}\` gives ${
          expr.digitsOnly
            ? 'ints, so they print without quotes'
            : 'strings, so they print with quotes inside the list'
        }.`,
      };
    },
  }),

  // ---------------------------------------------------------------- dict and set comprehensions
  ...generatedOutputs({
    family: 'py-dict-set-comprehension',
    difficulty: 3,
    language: 'python',
    hints: [
      'When two items produce the same key, the later value wins, and the key keeps its first position.',
    ],
    count: 7,
    exclude: ["{1: 'ca', 33: 'fr'}", '[2, 3] 2', "{'ink': 8, 'pad': 4}"],
    params: (r) => {
      const countries = r.sample(['us', 'ca', 'fr', 'de', 'it', 'jp', 'mx'], r.int(3, 5));
      const codes = r.sample([1, 7, 33, 39, 44, 49, 52, 81], 3);
      const values = countries.map(() => r.pick(codes));
      if (new Set(values).size === values.length) return undefined;
      return { pairs: countries.map((c, i) => [c, values[i]!] as [string, number]) };
    },
    render: ({ pairs }) => {
      const inv = new Map<Py, Py>();
      for (const [k, v] of pairs) inv.set(v, k);
      const lost = pairs.filter(([k, v]) => inv.get(v) !== k).map(([k]) => lit(k));
      return {
        code: `codes = ${lit(new Map<Py, Py>(pairs))}
by_code = {v: k for k, v in codes.items()}
print(by_code)`,
        output: repr(inv),
        why: `Inverting maps each value to its key. Where countries share a code, the later one overwrites the earlier, so ${list(lost)} ${lost.length === 1 ? 'is' : 'are'} lost; each code keeps the position of its first insertion.`,
      };
    },
  }),
  ...tagged('b', {
    family: 'py-dict-set-comprehension',
    difficulty: 2,
    language: 'python',
    hints: ['A set comprehension keeps only distinct values.'],
    count: 6,
    exclude: ["{1: 'ca', 33: 'fr'}", '[2, 3] 2', "{'ink': 8, 'pad': 4}"],
    params: (r) => ({
      words: Array.from({ length: r.int(5, 7) }, () =>
        r.pick(['to', 'be', 'or', 'not', 'cat', 'bird', 'tree', 'sun', 'a', 'go']),
      ),
      byLength: r.chance(0.5),
    }),
    render: ({ words, byLength }) => {
      const values = words.map((w) => (byLength ? w.length : w[0]!));
      const set = [...new Set(values)];
      const sorted = byLength
        ? [...(set as number[])].sort((x, y) => x - y)
        : [...(set as string[])].sort();
      return {
        interesting: set.length < words.length,
        code: `words = ${lit(words)}
keys = {${byLength ? 'len(w)' : 'w[0]'} for w in words}
print(sorted(keys), len(keys))`,
        output: `${repr(sorted)} ${set.length}`,
        why: `A set keeps each value once, so the ${words.length} words yield ${set.length} distinct ${byLength ? 'lengths' : 'first letters'}. \`sorted\` returns them as a list in order.`,
      };
    },
  }),
  ...tagged('c', {
    family: 'py-dict-set-comprehension',
    difficulty: 2,
    language: 'python',
    hints: ['The comprehension iterates the key-value pairs and drops those failing the `if`.'],
    count: 6,
    exclude: ["{1: 'ca', 33: 'fr'}", '[2, 3] 2', "{'ink': 8, 'pad': 4}"],
    params: (r) => {
      const items = r.sample(WORDS, r.int(3, 4));
      const stock = items.map((k) => [k, r.pick([0, 0, 1, 2, 3, 4, 5, 6])] as [string, number]);
      const t = r.int(1, 3);
      return {
        stock,
        cond: r.pick(['qty', `qty > ${t}`]),
        t,
        k: r.int(2, 5),
        plus: r.chance(0.4),
      };
    },
    render: ({ stock, cond, t, k, plus }) => {
      const test = (q: number) => (cond === 'qty' ? q !== 0 : q > t);
      const out = new Map<Py, Py>(
        stock.filter(([, q]) => test(q)).map(([n, q]) => [n, plus ? q + k : q * k]),
      );
      return {
        interesting: out.size > 0 && out.size < stock.length,
        code: `stock = ${lit(new Map<Py, Py>(stock))}
print({item: ${plus ? `qty + ${k}` : `qty * ${k}`} for item, qty in stock.items() if ${cond}})`,
        output: repr(out),
        why: `${cond === 'qty' ? '`if qty` drops the items whose quantity is 0 (falsy)' : `\`if qty > ${t}\` keeps only quantities above ${t}`}, and the rest get \`${plus ? `qty + ${k}` : `qty * ${k}`}\`, in the original dict order.`,
      };
    },
  }),

  // ---------------------------------------------------------------- nested comprehensions
  ...generatedOutputs({
    family: 'py-nested-comprehension',
    difficulty: 3,
    language: 'python',
    hints: ['The `for` clauses run left to right like nested loops; the rightmost varies fastest.'],
    count: 7,
    exclude: ['[1, 2, 3, 4, 5]', "[('a', 0), ('a', 1), ('b', 1)]", '[[1, 4], [2, 5], [3, 6]]'],
    params: (r) => {
      const n = r.int(2, 3);
      const letters = 'abc'.slice(0, n);
      const m = r.int(2, 3);
      return {
        letters,
        m,
        letter: r.pick(letters.split('')),
        y: r.int(0, m - 1),
        kind: r.int(0, 2),
      };
    },
    render: ({ letters, m, letter, y, kind }) => {
      const cond =
        kind === 0
          ? `x != "${letter}" or y == ${y}`
          : kind === 1
            ? `x == "${letter}" or y > ${y}`
            : `y != ${y}`;
      const test = (x: string, v: number) =>
        kind === 0 ? x !== letter || v === y : kind === 1 ? x === letter || v > y : v !== y;
      const pairs: Tuple[] = [];
      for (const x of letters) for (const v of range(0, m)) if (test(x, v)) pairs.push(tuple(x, v));
      return {
        interesting: pairs.length >= 2 && pairs.length < letters.length * m,
        code: `print([(x, y) for x in ${lit(letters)} for y in range(${m}) if ${cond}])`,
        output: repr(pairs),
        why: `The rightmost \`for\` is the inner loop, so \`y\` runs through 0 to ${m - 1} for each letter. The filter \`${cond}\` is checked for every combination and keeps ${pairs.length} of the ${letters.length * m}.`,
      };
    },
  }),
  ...tagged('b', {
    family: 'py-nested-comprehension',
    difficulty: 3,
    language: 'python',
    hints: ['`for row in matrix` comes first, then `for n in row`.'],
    count: 6,
    exclude: ['[1, 2, 3, 4, 5]', "[('a', 0), ('a', 1), ('b', 1)]", '[[1, 4], [2, 5], [3, 6]]'],
    params: (r) => ({
      matrix: Array.from({ length: r.int(2, 3) }, () => distinctInts(r, r.int(1, 3), 1, 12)),
      k: r.int(2, 3),
    }),
    render: ({ matrix, k }) => {
      const flat = matrix.flat();
      const kept = flat.filter((n) => n % k === 0);
      return {
        interesting: kept.length >= 1 && kept.length < flat.length,
        code: `matrix = ${lit(matrix)}
print([n for row in matrix for n in row if n % ${k} == 0])`,
        output: repr(kept),
        why: `The first \`for\` loops over the rows and the second over each row’s numbers, so the numbers come in reading order: ${list(flat.map(String))}. The filter keeps the multiples of ${k}.`,
      };
    },
  }),
  ...tagged('c', {
    family: 'py-nested-comprehension',
    difficulty: 4,
    language: 'python',
    hints: ['The inner comprehension is the output expression: it builds one new row per `i`.'],
    count: 6,
    exclude: ['[1, 2, 3, 4, 5]', "[('a', 0), ('a', 1), ('b', 1)]", '[[1, 4], [2, 5], [3, 6]]'],
    params: (r) => {
      const rows = r.int(2, 3);
      const cols = r.int(2, 3);
      if (rows === 2 && cols === 3 && r.chance(0.5)) return undefined;
      return { m: Array.from({ length: rows }, () => distinctInts(r, cols, 1, 9)) };
    },
    render: ({ m }) => {
      const cols = m[0]!.length;
      const t = range(0, cols).map((i) => m.map((row) => row[i]!));
      return {
        code: `m = ${lit(m)}
print([[row[i] for row in m] for i in range(${cols})])`,
        output: repr(t),
        why: `For each column index \`i\` from 0 to ${cols - 1}, the inner comprehension collects \`row[i]\` from every row, so the ${m.length}×${cols} matrix becomes ${cols}×${m.length}: it is transposed.`,
      };
    },
  }),

  // ---------------------------------------------------------------- comprehension scope
  ...generatedOutputs({
    family: 'py-comprehension-scope',
    difficulty: 3,
    language: 'python',
    hints: [
      'A name used inside the comprehension is looked up when it runs, not when it is defined.',
    ],
    count: 6,
    exclude: ['outer [0, 1, 2]', '[0, 10, 20]'],
    params: (r) => {
      const [a, b] = distinctInts(r, 2, 2, 9) as [number, number];
      return { a, b, n: r.int(3, 4), early: r.chance(0.5) };
    },
    render: ({ a, b, n, early }) => {
      const at = (f: number) => range(0, n).map((x) => x * f);
      return {
        code: `factor = ${a}
make = lambda: [n * factor for n in range(${n})]
${early ? 'print(make())\n' : ''}factor = ${b}
print(make())`,
        output: `${early ? `${repr(at(a))}\n` : ''}${repr(at(b))}`,
        why: early
          ? `The comprehension reads \`factor\` each time \`make()\` runs: ${a} on the first call, ${b} after the reassignment.`
          : `The comprehension reads \`factor\` when \`make()\` is called, after it was set to ${b}, not when the lambda was defined.`,
      };
    },
  }),
  ...tagged('b', {
    family: 'py-comprehension-scope',
    difficulty: 3,
    language: 'python',
    hints: ['A comprehension’s loop variable is local to it; a `for` statement’s is not.'],
    count: 6,
    exclude: ['outer [0, 1, 2]', '[0, 10, 20]'],
    params: (r) => ({
      n: r.int(2, 5),
      k: r.int(1, 4),
      loop: r.chance(0.5),
      name: r.pick(['x', 'i', 'n']),
    }),
    render: ({ n, k, loop, name }) => {
      const values = range(0, n).map((v) => v * k);
      const expr = k === 1 ? name : `${name} * ${k}`;
      return {
        code: loop
          ? `${name} = "outer"
values = []
for ${name} in range(${n}):
    values.append(${expr})
print(${name}, values)`
          : `${name} = "outer"
values = [${expr} for ${name} in range(${n})]
print(${name}, values)`,
        output: `${loop ? n - 1 : 'outer'} ${repr(values)}`,
        why: loop
          ? `A \`for\` statement has no scope of its own: it rebinds \`${name}\`, which keeps its last value, ${n - 1}, and "outer" is lost.`
          : `In Python 3 a comprehension’s \`${name}\` is local to the comprehension, so the outer \`${name}\` still holds "outer".`,
      };
    },
  }),
];
