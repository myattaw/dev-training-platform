import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs, type Rng } from '../generated';

/**
 * Generated versions of the output questions on signal immutability,
 * linkedSignal, signal stores and computed caching (see ../generated.ts).
 * Each `render` works out its answer with a small simulation of Angular's
 * signal rules (a write of an equal value is no change, by `Object.is` or a
 * custom `equal`; a computed runs lazily, only when read and stale; an
 * unchanged computed result does not make its consumers run). The build runs
 * every program with the real @angular/core and fails if the simulation and
 * Angular disagree, so the step-by-step explanations are checked too.
 */

const IMPORT_BOTH = "import { computed, signal } from '@angular/core';";
const IMPORT_SIGNAL = "import { signal } from '@angular/core';";
const IMPORT_LINKED = "import { linkedSignal, signal } from '@angular/core';";

const NAMES = ['Ada', 'Grace', 'Linus', 'Alan', 'Barbara', 'Ken', 'Margaret'] as const;

/** Ids of a second, third, … template of one family. */
const suffix =
  (letter: string) =>
  (q: QuestionSource): QuestionSource => ({ ...q, id: q.id.replace('-gen-', `-gen-${letter}`) });

const quote = (s: string): string => `'${s}'`;
const arrayCode = (items: readonly (string | number)[]): string =>
  `[${items.map((i) => (typeof i === 'string' ? quote(i) : String(i))).join(', ')}]`;
const sum = (items: readonly number[]): number => items.reduce((a, b) => a + b, 0);
const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const times = (n: number): string => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
const sentences = (notes: readonly string[]): string => notes.map(capitalize).join('. ');

// ---------------------------------------------------------------- a small signal simulation

type Equal<T> = (a: T, b: T) => boolean;

interface Producer {
  readonly version: number;
  refresh(): void;
}

/** Producers read by the computation running now, with the version each had when read. */
let reading: Map<Producer, number> | undefined;

class SimSignal<T> implements Producer {
  version = 0;
  constructor(
    public value: T,
    private readonly equal: Equal<T> = Object.is,
  ) {}
  refresh(): void {
    // A plain signal is always up to date.
  }
  get(): T {
    reading?.set(this, this.version);
    return this.value;
  }
  /** Returns whether the write was a change. */
  set(value: T): boolean {
    if (this.equal(this.value, value)) return false;
    this.value = value;
    this.version++;
    return true;
  }
}

class SimComputed<T> implements Producer {
  version = 0;
  runs = 0;
  value!: T;
  private deps: Map<Producer, number> | undefined;
  constructor(
    private readonly fn: () => T,
    private readonly equal: Equal<T> = Object.is,
  ) {}
  /** Like Angular: rerun only if a dependency (refreshed first, in order) has a new version. */
  refresh(): void {
    if (
      this.deps &&
      ![...this.deps].some(([p, v]) => {
        p.refresh();
        return p.version !== v;
      })
    )
      return;
    const outer = reading;
    reading = new Map();
    let value: T;
    try {
      value = this.fn();
    } finally {
      this.deps = reading;
      reading = outer;
    }
    this.runs++;
    if (this.runs === 1 || !this.equal(this.value, value)) {
      this.value = value;
      this.version++;
    }
  }
  get(): T {
    this.refresh();
    reading?.set(this, this.version);
    return this.value;
  }
}

// ---------------------------------------------------------------- immutability: mutation

type ListOp = 'push' | 'update-same' | 'set-same' | 'spread' | 'set-copy';

const LISTS = [
  { list: 'items', n: 'count' },
  { list: 'tags', n: 'tagCount' },
  { list: 'queue', n: 'size' },
] as const;

const mutationOutput = generatedOutputs({
  family: 'ng-immutability-mutation-output',
  difficulty: 2,
  language: 'typescript',
  hints: [
    'A signal only changes when it is written with a value that is not `Object.is`-equal to the old one.',
  ],
  count: 7,
  exclude: ['1\n1', '1\n2'],
  params: (r) => {
    const letters = r.sample(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], 6);
    const start = letters.slice(0, r.int(1, 2));
    const ops: ListOp[] = Array.from({ length: r.int(2, 3) }, () =>
      r.pick(['push', 'update-same', 'set-same', 'spread', 'set-copy'] as const),
    );
    const changes = (o: ListOp) => o === 'spread' || o === 'set-copy';
    // A write that is no change, then a real change: the stale count and the jump are the lesson.
    const firstChange = ops.findIndex(changes);
    if (firstChange <= 0 || !ops.slice(0, firstChange).some((o) => o !== 'set-same'))
      return undefined;
    return { names: r.pick(LISTS), start, added: letters.slice(start.length), ops };
  },
  render: ({ names, start, added, ops }) => {
    const { list, n } = names;
    let items = [...start];
    let count = items.length;
    const lines: string[] = [];
    const outputs = [count];
    const notes: string[] = [];
    let next = 0;
    for (const op of ops) {
      if (op === 'set-same') {
        lines.push(`${list}.set(${list}());`);
        notes.push(
          `\`${list}.set(${list}())\` writes the same array again, which is no change: ${count}`,
        );
      } else {
        const x = added[next++]!;
        if (op === 'push') {
          items.push(x);
          lines.push(`${list}().push('${x}');`);
          notes.push(
            `\`${list}().push('${x}')\` changes the array in place without writing the signal, so \`${n}\` stays ${count}`,
          );
        } else if (op === 'update-same') {
          items.push(x);
          lines.push(`${list}.update((list) => {\n  list.push('${x}');\n  return list;\n});`);
          notes.push(
            `the updater pushes '${x}' but returns the same array, which by \`Object.is\` is no change, so \`${n}\` stays ${count}`,
          );
        } else {
          const hidden = items.length > count;
          items = [...items, x];
          count = items.length;
          lines.push(
            op === 'spread'
              ? `${list}.update((list) => [...list, '${x}']);`
              : `${list}.set([...${list}(), '${x}']);`,
          );
          notes.push(
            `the spread creates a new array, so \`${n}\` recalculates: ${count}${hidden ? ', counting the items added in place earlier too' : ''}`,
          );
        }
      }
      lines.push(`console.log(${n}());`);
      outputs.push(count);
    }
    return {
      code: `${IMPORT_BOTH}

const ${list} = signal(${arrayCode(start)});
const ${n} = computed(() => ${list}().length);
console.log(${n}());
${lines.join('\n')}`,
      output: outputs.join('\n'),
      why: `\`${n}\` starts at ${start.length}. ${sentences(notes)}.`,
    };
  },
});

// ---------------------------------------------------------------- immutability: default equality (objects)

type UserStep =
  { kind: 'read' } | { kind: 'mutate' | 'mutate-update' | 'fresh' | 'spread'; name: string };

const defaultEqualObjects = generatedOutputs({
  family: 'ng-immutability-default-equal',
  difficulty: 3,
  language: 'typescript',
  hints: [
    'By default a write is a change only when the new value is not `Object.is`-equal to the old one: objects compare by reference.',
  ],
  count: 7,
  exclude: ['Hi Ada 1', 'Hi Ada 2', 'NaN 1'],
  params: (r) => {
    const names: string[] = r.sample(NAMES, 3);
    const steps: UserStep[] = [];
    const length = r.int(2, 4);
    while (steps.length < length) {
      const last = steps[steps.length - 1];
      if (last && last.kind !== 'read' && r.chance(0.5)) steps.push({ kind: 'read' });
      else
        steps.push({
          kind: r.pick(['mutate', 'mutate-update', 'fresh', 'spread'] as const),
          name: r.pick(names),
        });
    }
    const writes = steps.filter((s) => s.kind !== 'read');
    if (!writes.some((s) => s.kind === 'mutate' || s.kind === 'mutate-update')) return undefined;
    return {
      first: names[0]!,
      steps,
      hello: r.pick(['Hi', 'Hello', 'Welcome']),
    };
  },
  render: ({ first, steps, hello }) => {
    const user = new SimSignal({ name: first });
    const greeting = new SimComputed(() => `${hello} ${user.get().name}`);
    greeting.get();
    const notes: string[] = [];
    const lines: string[] = [];
    const read = (who: string) => {
      const before = greeting.runs;
      greeting.get();
      notes.push(
        greeting.runs > before
          ? `${who} reruns \`greeting\` (runs = ${greeting.runs})`
          : `${who} reuses '${greeting.value}'`,
      );
    };
    // A rename that the signal never sees: the cached greeting goes stale.
    let renamesToSame = false;
    for (const s of steps) {
      if (s.kind === 'read') {
        lines.push('greeting();');
        read('a read');
      } else if (s.kind === 'mutate' || s.kind === 'mutate-update') {
        const obj = user.value;
        if (obj.name === s.name) renamesToSame = true;
        obj.name = s.name;
        user.set(obj);
        lines.push(
          s.kind === 'mutate'
            ? `user().name = '${s.name}';\nuser.set(user());`
            : `user.update((u) => {\n  u.name = '${s.name}';\n  return u;\n});`,
        );
        notes.push(
          s.kind === 'mutate'
            ? `\`user().name = '${s.name}'\` renames the object in place, and \`user.set(user())\` sets the same reference, which is no change`
            : `the updater renames the object to '${s.name}' in place and returns the same reference, which is no change`,
        );
      } else {
        const sameName = s.name === user.value.name;
        user.set(s.kind === 'fresh' ? { name: s.name } : { ...user.value, name: s.name });
        lines.push(
          s.kind === 'fresh'
            ? `user.set({ name: '${s.name}' });`
            : `user.update((u) => ({ ...u, name: '${s.name}' }));`,
        );
        notes.push(
          `\`${s.kind === 'fresh' ? 'set' : 'update'}\` stores a new object, which is a change${sameName ? ' even with the same name' : ''}`,
        );
      }
    }
    read('the final read');
    const actual = `${hello} ${user.value.name}`;
    return {
      interesting: !renamesToSame,
      code: `${IMPORT_BOTH}

let runs = 0;
const user = signal({ name: '${first}' });
const greeting = computed(() => {
  runs++;
  return '${hello} ' + user().name;
});
greeting();
${lines.join('\n')}
console.log(greeting(), runs);`,
      output: `${greeting.value} ${greeting.runs}`,
      why: `The first read runs \`greeting\` (runs = 1). Then: ${notes.join('; ')}.${
        greeting.value === actual
          ? ''
          : ` The object now says '${user.value.name}', but the signal never saw a change, so the cached '${greeting.value}' is stale.`
      }`,
    };
  },
});

// ---------------------------------------------------------------- immutability: default equality (numbers)

const NUMBERS = [
  { code: 'NaN', value: Number.NaN },
  { code: '0', value: 0 },
  { code: '-0', value: -0 },
  { code: '0.5', value: 0.5 },
  { code: '2', value: 2 },
] as const;

const defaultEqualNumbers = generatedOutputs({
  family: 'ng-immutability-default-equal',
  difficulty: 3,
  language: 'typescript',
  hints: [
    'Signals compare with `Object.is`, which differs from `===` for `NaN` and for `0` and `-0`.',
  ],
  count: 6,
  exclude: ['Hi Ada 1', 'Hi Ada 2', 'NaN 1'],
  params: (r) => {
    const start = r.pick(NUMBERS);
    const steps: ({ kind: 'read' } | { kind: 'set'; n: (typeof NUMBERS)[number] })[] = [];
    const length = r.int(3, 5);
    while (steps.length < length) {
      const last = steps[steps.length - 1];
      if (last && last.kind === 'set' && r.chance(0.5)) steps.push({ kind: 'read' });
      else steps.push({ kind: 'set', n: r.pick(NUMBERS) });
    }
    // Keep scripts where Object.is differs from ===: NaN again, or 0 and -0.
    let current: number = start.value;
    let quirk = false;
    for (const s of steps) {
      if (s.kind !== 'set') continue;
      if (
        (Number.isNaN(current) && Number.isNaN(s.n.value)) ||
        (current === s.n.value && !Object.is(current, s.n.value))
      )
        quirk = true;
      current = s.n.value;
    }
    if (!quirk) return undefined;
    return { start, steps };
  },
  render: ({ start, steps }) => {
    const ratio = new SimSignal<number>(start.value);
    const label = new SimComputed(() => String(ratio.get()));
    label.get();
    const notes: string[] = [];
    const lines: string[] = [];
    // The quirk must decide a read: no ordinary change since the read before.
    let ordinary = false;
    let quirk = false;
    let decisive = false;
    const read = (who: string) => {
      if (quirk && !ordinary) decisive = true;
      quirk = false;
      ordinary = false;
      const before = label.runs;
      label.get();
      notes.push(
        label.runs > before
          ? `${who} reruns \`label\` (runs = ${label.runs})`
          : `${who} reuses '${label.value}'`,
      );
    };
    for (const s of steps) {
      if (s.kind === 'read') {
        lines.push('label();');
        read('a read');
        continue;
      }
      const old = ratio.value;
      const changed = ratio.set(s.n.value);
      lines.push(`ratio.set(${s.n.code});`);
      const call = `\`set(${s.n.code})\``;
      if (Number.isNaN(old) && Number.isNaN(s.n.value)) {
        quirk = true;
        notes.push(
          `${call} is no change: \`Object.is(NaN, NaN)\` is \`true\`, unlike \`NaN === NaN\``,
        );
      } else if (old === s.n.value && changed) {
        quirk = true;
        notes.push(
          `${call} is a change: \`Object.is(${Object.is(old, -0) ? '-0' : '0'}, ${s.n.code})\` is \`false\`, although \`===\` says they are equal`,
        );
      } else if (!changed) notes.push(`${call} writes the same value, which is no change`);
      else {
        ordinary = true;
        notes.push(`${call} is a change`);
      }
    }
    read('the final read');
    return {
      interesting: decisive,
      code: `${IMPORT_BOTH}

let runs = 0;
const ratio = signal(${start.code});
const label = computed(() => {
  runs++;
  return String(ratio());
});
label();
${lines.join('\n')}
console.log(label(), runs);`,
      output: `${label.value} ${label.runs}`,
      why: `The first read runs \`label\` (runs = 1). Then: ${notes.join('; ')}.${
        Object.is(ratio.value, -0)
          ? ' `String(-0)` is `"0"`, so the text cannot show the sign.'
          : ''
      }`,
    };
  },
});

// ---------------------------------------------------------------- immutability: custom equal on a signal

const ENTITIES = [
  {
    signal: 'user',
    key: 'id',
    field: 'name',
    keys: [1, 2, 3],
    values: ['Ada', 'Grace', 'Linus', 'Alan', 'Ken'],
  },
  {
    signal: 'product',
    key: 'sku',
    field: 'price',
    keys: ["'A1'", "'B2'", "'C3'"],
    values: [5, 8, 12, 15, 20],
  },
] as const;

const customEqualSignal = generatedOutputs({
  family: 'ng-immutability-custom-equal',
  difficulty: 4,
  language: 'typescript',
  hints: ['When `equal` returns `true`, the signal keeps its old value and ignores the new one.'],
  count: 7,
  exclude: ['Ada\nLinus', '8+5+9 2'],
  params: (r) => {
    const e = r.pick(ENTITIES);
    const value = () => r.pick(e.values as readonly (string | number)[]);
    const key = () => r.pick(e.keys as readonly (string | number)[]);
    const start = { key: key(), value: value() };
    const sets = Array.from({ length: 3 }, () => ({ key: key(), value: value() }));
    let current = start;
    let ignored = false;
    let stored = false;
    for (const s of sets) {
      if (s.key === current.key) {
        if (s.value !== current.value) ignored = true;
      } else {
        stored = true;
        current = s;
      }
    }
    return ignored && stored ? { e, start, sets } : undefined;
  },
  render: ({ e, start, sets }) => {
    const literal = (o: { key: string | number; value: string | number }) =>
      `{ ${e.key}: ${o.key}, ${e.field}: ${typeof o.value === 'string' ? quote(o.value) : o.value} }`;
    const sig = new SimSignal(start, (a, b) => a.key === b.key);
    const notes: string[] = [];
    const outputs: string[] = [];
    for (const s of sets) {
      const changed = sig.set(s);
      outputs.push(String(sig.value.value));
      notes.push(
        changed
          ? `${e.key} ${s.key} differs, so the new object is stored: ${sig.value.value}`
          : `${e.key} ${s.key} is the same, so \`equal\` reports no change and the old ${e.field} ${sig.value.value} stays${s.value === sig.value.value ? '' : ` (${s.value} is lost)`}`,
      );
    }
    return {
      code: `${IMPORT_SIGNAL}

const ${e.signal} = signal(${literal(start)}, {
  equal: (a, b) => a.${e.key} === b.${e.key},
});
${sets.map((s) => `${e.signal}.set(${literal(s)});\nconsole.log(${e.signal}().${e.field});`).join('\n')}`,
      output: outputs.join('\n'),
      why: `\`equal\` compares only the ${e.key}. ${sentences(notes)}.`,
    };
  },
});

// ---------------------------------------------------------------- immutability: custom equal on a computed

const customEqualComputed = generatedOutputs({
  family: 'ng-immutability-custom-equal',
  difficulty: 4,
  language: 'typescript',
  hints: [
    'A computed with a custom `equal` that finds the new result equal keeps the old one, and its consumers do not rerun.',
  ],
  count: 7,
  exclude: ['Ada\nLinus', '8+5+9 2'],
  params: (r) => {
    const min = r.int(4, 7);
    const list = () => Array.from({ length: 3 }, () => r.int(1, 9));
    const start = list();
    const sets = Array.from({ length: r.int(2, 3) }, list);
    const passes = (l: number[]) => l.filter((s) => s >= min);
    if ([start, ...sets].some((l) => passes(l).length === 0)) return undefined;
    return { min, start, sets };
  },
  render: ({ min, start, sets }) => {
    const same = (a: number[], b: number[]) =>
      a.length === b.length && a.every((v, i) => v === b[i]);
    const scores = new SimSignal(start);
    const passed = new SimComputed(() => scores.get().filter((s) => s >= min), same);
    const label = new SimComputed(() => passed.get().join('+'));
    label.get();
    const notes: string[] = [];
    let cutoff = false;
    for (const s of sets) {
      scores.set(s);
      const before = label.runs;
      label.get();
      const kept = s.filter((v) => v >= min);
      if (label.runs > before)
        notes.push(
          `\`${arrayCode(s)}\` keeps [${kept.join(', ')}], a change, so \`label\` reruns (runs = ${label.runs})`,
        );
      else {
        cutoff = true;
        notes.push(
          `\`${arrayCode(s)}\` keeps [${kept.join(', ')}] again, so \`equal\` says no change and \`label\` does not rerun`,
        );
      }
    }
    const lines = sets.map((s) => `scores.set(${arrayCode(s)});`);
    return {
      interesting: cutoff && label.runs >= 2,
      code: `${IMPORT_BOTH}

let runs = 0;
const scores = signal(${arrayCode(start)});
const passed = computed(() => scores().filter((s) => s >= ${min}), {
  equal: (a, b) => a.length === b.length && a.every((v, i) => v === b[i]),
});
const label = computed(() => {
  runs++;
  return passed().join('+');
});
label();
${lines
  .slice(0, -1)
  .map((l) => `${l}\nlabel();`)
  .join('\n')}${lines.length > 1 ? '\n' : ''}${lines[lines.length - 1]}
console.log(label(), runs);`,
      output: `${label.value} ${label.runs}`,
      why: `\`filter\` always returns a new array, but the custom \`equal\` compares the contents. The first read runs \`label\` (runs = 1) with [${start.filter((v) => v >= min).join(', ')}]. Then ${notes.join('; ')}.`,
    };
  },
});

export const signalImmutabilityGenerated: readonly QuestionSource[] = [
  ...mutationOutput,
  ...defaultEqualObjects,
  ...defaultEqualNumbers.map(suffix('n')),
  ...customEqualSignal,
  ...customEqualComputed.map(suffix('c')),
];

// ---------------------------------------------------------------- linkedSignal

const CHOICES = [
  { list: 'sizes', sel: 'selected', pool: ['XS', 'S', 'M', 'L', 'XL'] },
  { list: 'colors', sel: 'color', pool: ['red', 'green', 'blue', 'black', 'white'] },
  { list: 'plans', sel: 'plan', pool: ['free', 'basic', 'pro', 'team'] },
] as const;

type ChoiceOp = { kind: 'pick'; value: string } | { kind: 'source'; list: string[] };

/** A script over a list source: user picks and new lists, a pick first. */
function choiceScript(
  r: Rng,
  pool: readonly string[],
  start: string[],
  length: number,
  keepPrevious: boolean,
): ChoiceOp[] {
  const ops: ChoiceOp[] = [];
  let list = start;
  let value = start[0]!;
  while (ops.length < length) {
    if (ops.length === 0 || r.chance(0.5)) {
      // A pick always changes the value: picking the current one teaches nothing.
      value = r.pick(list.filter((v) => v !== value));
      ops.push({ kind: 'pick', value });
    } else {
      list = !keepPrevious && r.chance(0.3) ? [...list] : r.sample(pool, r.int(2, 4));
      if (!keepPrevious || !list.includes(value)) value = list[0]!;
      ops.push({ kind: 'source', list });
    }
  }
  return ops;
}

const linkedReset = generatedOutputs({
  family: 'ng-linked-signal-output',
  difficulty: 2,
  language: 'typescript',
  hints: [
    'A `linkedSignal` keeps a value set by `set` until its source changes; then it recomputes.',
  ],
  count: 7,
  exclude: ['L\nXS', 'Custom\nPage 2'],
  params: (r) => {
    const c = r.pick(CHOICES);
    const start: string[] = r.sample(c.pool, 3);
    const ops = choiceScript(r, c.pool, start, 3, false);
    // A new list right after a pick, whose first item differs from the pick: the reset shows.
    const visibleReset = ops.some((o, i) => {
      const prev = ops[i - 1];
      return o.kind === 'source' && prev?.kind === 'pick' && o.list[0] !== prev.value;
    });
    if (!visibleReset) return undefined;
    return { c, start, ops };
  },
  render: ({ c, start, ops }) => {
    let list = start;
    let value: string;
    const outputs: string[] = [];
    const notes: string[] = [];
    const lines: string[] = [];
    for (const o of ops) {
      if (o.kind === 'pick') {
        lines.push(`${c.sel}.set('${o.value}');`);
        notes.push(`\`${c.sel}.set('${o.value}')\` overrides it: '${o.value}'`);
        value = o.value;
      } else {
        const same = o.list.length === list.length && o.list.every((v, i) => v === list[i]);
        list = o.list;
        value = list[0]!;
        lines.push(`${c.list}.set(${arrayCode(list)});`);
        notes.push(
          `\`${c.list}.set(…)\` stores a new array${same ? ' (with the same items, but a new reference)' : ''}, so the computation runs again: '${value}'`,
        );
      }
      lines.push(`console.log(${c.sel}());`);
      outputs.push(value);
    }
    return {
      code: `${IMPORT_LINKED}

const ${c.list} = signal(${arrayCode(start)});
const ${c.sel} = linkedSignal(() => ${c.list}()[0]);
${lines.join('\n')}`,
      output: outputs.join('\n'),
      why: `\`${c.sel}\` starts as the first item, '${start[0]}'. ${sentences(notes)}.`,
    };
  },
});

const linkedPrimitive = generatedOutputs({
  family: 'ng-linked-signal-output',
  difficulty: 2,
  language: 'typescript',
  hints: ['Writing a source signal with the value it already has is no change.'],
  count: 7,
  exclude: ['L\nXS', 'Custom\nPage 2'],
  params: (r) => {
    const start = r.int(1, 5);
    const custom = r.sample(['Custom', 'Intro', 'Summary', 'Draft', 'Notes'], 2);
    const ops: ({ kind: 'title'; text: string } | { kind: 'page'; n: number })[] = [];
    let page = start;
    let title = '';
    let kept = false;
    let reset = false;
    const length = r.int(3, 4);
    while (ops.length < length) {
      if (ops.length === 0 || r.chance(0.4)) {
        title = r.pick(custom.filter((t) => t !== title));
        ops.push({ kind: 'title', text: title });
      } else {
        const n = r.chance(0.5) ? page : r.int(1, 6);
        // Both lessons while a custom title is showing: no change keeps it, a change resets it.
        if (title) {
          if (n === page) kept = true;
          else reset = true;
        }
        if (n !== page) title = '';
        page = n;
        ops.push({ kind: 'page', n });
      }
    }
    if (!kept || !reset) return undefined;
    return { start, ops, prefix: r.pick(['Page', 'Step', 'Chapter']) };
  },
  render: ({ start, ops, prefix }) => {
    let page = start;
    let title = `${prefix} ${start}`;
    const outputs: string[] = [];
    const notes: string[] = [];
    const lines: string[] = [];
    for (const o of ops) {
      if (o.kind === 'title') {
        title = o.text;
        lines.push(`title.set('${o.text}');`);
        notes.push(`\`title.set('${o.text}')\` overrides it`);
      } else {
        lines.push(`page.set(${o.n});`);
        if (o.n === page) notes.push(`\`page.set(${o.n})\` is no change, so '${title}' stays`);
        else {
          page = o.n;
          title = `${prefix} ${page}`;
          notes.push(`\`page.set(${o.n})\` is a change, so the computation runs again: '${title}'`);
        }
      }
      lines.push('console.log(title());');
      outputs.push(title);
    }
    return {
      code: `${IMPORT_LINKED}

const page = signal(${start});
const title = linkedSignal(() => '${prefix} ' + page());
${lines.join('\n')}`,
      output: outputs.join('\n'),
      why: `\`title\` starts as '${prefix} ${start}'. ${sentences(notes)}.`,
    };
  },
});

const linkedPrevious = generatedOutputs({
  family: 'ng-linked-signal-output',
  difficulty: 3,
  language: 'typescript',
  hints: [
    'With `source` and `computation`, the computation receives the previous source and value, and can keep a choice that is still valid.',
  ],
  count: 7,
  exclude: ['L\nXS', 'Custom\nPage 2'],
  params: (r) => {
    const c = r.pick(CHOICES);
    const start: string[] = r.sample(c.pool, 3);
    const ops = choiceScript(r, c.pool, start, r.int(3, 4), true);
    // A new list that keeps a choice other than its first item, and one that falls back.
    let value = start[0]!;
    let keptNotFirst = false;
    let fallback = false;
    for (const o of ops) {
      if (o.kind === 'pick') value = o.value;
      else if (o.list.includes(value)) {
        if (o.list[0] !== value) keptNotFirst = true;
      } else {
        fallback = true;
        value = o.list[0]!;
      }
    }
    return keptNotFirst && fallback ? { c, start, ops } : undefined;
  },
  render: ({ c, start, ops }) => {
    let value = start[0]!;
    const outputs: string[] = [];
    const notes: string[] = [];
    const lines: string[] = [];
    for (const o of ops) {
      if (o.kind === 'pick') {
        lines.push(`${c.sel}.set('${o.value}');`);
        notes.push(`\`${c.sel}.set('${o.value}')\` makes it '${o.value}'`);
        value = o.value;
      } else {
        lines.push(`${c.list}.set(${arrayCode(o.list)});`);
        if (o.list.includes(value))
          notes.push(`the new list still has '${value}', so the computation keeps it`);
        else {
          notes.push(
            `the new list has no '${value}', so it falls back to the first item, '${o.list[0]}'`,
          );
          value = o.list[0]!;
        }
      }
      lines.push(`console.log(${c.sel}());`);
      outputs.push(value);
    }
    return {
      code: `${IMPORT_LINKED}

const ${c.list} = signal(${arrayCode(start)});
const ${c.sel} = linkedSignal<string[], string>({
  source: ${c.list},
  computation: (list, previous) =>
    previous && list.includes(previous.value) ? previous.value : list[0],
});
${lines.join('\n')}`,
      output: outputs.join('\n'),
      why: `With no previous value, \`${c.sel}\` starts as '${start[0]}'. ${sentences(notes)}.`,
    };
  },
});

const PRODUCTS = ['tea', 'coffee', 'cake', 'juice', 'bread'] as const;

const linkedQuantity = generatedOutputs({
  family: 'ng-linked-signal-output',
  difficulty: 2,
  language: 'typescript',
  hints: ['The linked value follows `set` and `update` until the source changes, then resets.'],
  count: 7,
  exclude: ['L\nXS', 'Custom\nPage 2'],
  params: (r) => {
    const products: string[] = r.sample(PRODUCTS, 2);
    const ops: (
      { kind: 'add'; k: number } | { kind: 'set'; n: number } | { kind: 'product'; name: string }
    )[] = [];
    const length = r.int(3, 4);
    let qty = 1;
    let product = products[0]!;
    let reset = false;
    while (ops.length < length) {
      const roll = ops.length === 0 ? r.int(0, 1) : r.int(0, 2);
      if (roll === 0) {
        const k = r.int(1, 4);
        qty += k;
        ops.push({ kind: 'add', k });
      } else if (roll === 1) {
        const n = r.int(2, 9);
        qty = n;
        ops.push({ kind: 'set', n });
      } else {
        const name = r.pick(products);
        if (name !== product && qty !== 1) reset = true;
        if (name !== product) qty = 1;
        product = name;
        ops.push({ kind: 'product', name });
      }
    }
    return reset ? { products, ops } : undefined;
  },
  render: ({ products, ops }) => {
    let qty = 1;
    let product = products[0]!;
    const outputs: number[] = [];
    const notes: string[] = [];
    const lines: string[] = [];
    for (const o of ops) {
      if (o.kind === 'add') {
        qty += o.k;
        lines.push(`quantity.update((q) => q + ${o.k});`);
        notes.push(`\`update\` adds ${o.k}: ${qty}`);
      } else if (o.kind === 'set') {
        qty = o.n;
        lines.push(`quantity.set(${o.n});`);
        notes.push(`\`set(${o.n})\` stores ${o.n}`);
      } else {
        lines.push(`product.set('${o.name}');`);
        if (o.name === product)
          notes.push(`\`product.set('${o.name}')\` is no change, so it stays ${qty}`);
        else {
          qty = 1;
          notes.push(`\`product.set('${o.name}')\` changes the source, so it resets to 1`);
        }
        product = o.name;
      }
      lines.push('console.log(quantity());');
      outputs.push(qty);
    }
    return {
      code: `${IMPORT_LINKED}

const product = signal('${products[0]}');
const quantity = linkedSignal({ source: product, computation: () => 1 });
${lines.join('\n')}`,
      output: outputs.join('\n'),
      why: `\`quantity\` starts at 1. ${sentences(notes)}.`,
    };
  },
});

export const linkedSignalGenerated: readonly QuestionSource[] = [
  ...linkedReset,
  ...linkedPrimitive.map(suffix('p')),
  ...linkedPrevious.map(suffix('s')),
  ...linkedQuantity.map(suffix('q')),
];

// ---------------------------------------------------------------- state management

const GOODS = [
  { name: 'tea', price: 4 },
  { name: 'cake', price: 3 },
  { name: 'milk', price: 2 },
  { name: 'bread', price: 5 },
  { name: 'jam', price: 6 },
] as const;

type CartOp =
  | { kind: 'add'; name: string; price: number }
  | { kind: 'qty'; name: string; qty: number }
  | { kind: 'remove'; name: string };

const STATE_EXCLUDE = ['15', '2\n1\n2', 'compute\n7\n7\ncompute\n12'];

const cartTotal = generatedOutputs({
  family: 'ng-state-management-derived',
  difficulty: 4,
  language: 'typescript',
  hints: ['A derived value is computed from the current state each time the state changes.'],
  count: 7,
  exclude: STATE_EXCLUDE,
  params: (r) => {
    const goods = r.sample(GOODS, 5);
    const start = goods.slice(0, r.int(1, 2)).map((g) => ({ ...g, qty: r.int(1, 2) }));
    let lines = [...start];
    const ops: CartOp[] = [];
    let spare = goods.slice(start.length);
    const length = r.int(2, 3);
    while (ops.length < length) {
      const roll = r.int(0, 2);
      if (roll === 0 && spare.length) {
        const g = spare[0]!;
        spare = spare.slice(1);
        lines = [...lines, { ...g, qty: 1 }];
        ops.push({ kind: 'add', name: g.name, price: g.price });
      } else if (roll === 1 || lines.length < 2) {
        const l = r.pick(lines);
        const qty = r.pick([2, 3, 4].filter((q) => q !== l.qty));
        lines = lines.map((x) => (x.name === l.name ? { ...x, qty } : x));
        ops.push({ kind: 'qty', name: l.name, qty });
      } else {
        const l = r.pick(lines);
        lines = lines.filter((x) => x.name !== l.name);
        ops.push({ kind: 'remove', name: l.name });
      }
    }
    if (!ops.some((o) => o.kind === 'qty') || lines.length < 2) return undefined;
    return { start, ops };
  },
  render: ({ start, ops }) => {
    let lines = [...start];
    const calls: string[] = [];
    for (const o of ops) {
      if (o.kind === 'add') {
        lines = [...lines, { name: o.name, price: o.price, qty: 1 }] as typeof lines;
        calls.push(`cart.add('${o.name}', ${o.price});`);
      } else if (o.kind === 'qty') {
        lines = lines.map((l) => (l.name === o.name ? { ...l, qty: o.qty } : l));
        calls.push(`cart.setQty('${o.name}', ${o.qty});`);
      } else {
        lines = lines.filter((l) => l.name !== o.name);
        calls.push(`cart.remove('${o.name}');`);
      }
    }
    const used = new Set(ops.map((o) => o.kind));
    const methods = [
      used.has('add')
        ? `  add(name: string, price: number) {
    this.lines.update((lines) => [...lines, { name, price, qty: 1 }]);
  }`
        : '',
      used.has('qty')
        ? `  setQty(name: string, qty: number) {
    this.lines.update((lines) => lines.map((l) => (l.name === name ? { ...l, qty } : l)));
  }`
        : '',
      used.has('remove')
        ? `  remove(name: string) {
    this.lines.update((lines) => lines.filter((l) => l.name !== name));
  }`
        : '',
    ].filter(Boolean);
    const total = sum(lines.map((l) => l.price * l.qty));
    const parts = lines.map((l) => `${l.name} ${l.price} × ${l.qty}`);
    return {
      code: `${IMPORT_BOTH}

class CartStore {
  private readonly lines = signal([
${start.map((l) => `    { name: '${l.name}', price: ${l.price}, qty: ${l.qty} },`).join('\n')}
  ]);
  readonly total = computed(() => this.lines().reduce((sum, l) => sum + l.price * l.qty, 0));
${methods.join('\n')}
}

const cart = new CartStore();
${calls.join('\n')}
console.log(cart.total());`,
      output: String(total),
      why: `After the changes the lines are ${parts.join(', ')}, so the derived total is ${lines.map((l) => l.price * l.qty).join(' + ')} = ${total}. The total is never stored, so it cannot go out of date.`,
    };
  },
});

const TODO_TITLES = ['mail', 'gym', 'read', 'cook', 'shop'] as const;
type Filter = 'all' | 'open' | 'done';

const todoFilter = generatedOutputs({
  family: 'ng-state-management-derived',
  difficulty: 4,
  language: 'typescript',
  hints: ['A computed depends on every signal it reads: here both the list and the filter.'],
  count: 7,
  exclude: STATE_EXCLUDE,
  params: (r) => {
    const titles = r.sample(TODO_TITLES, r.int(3, 4));
    const todos = titles.map((title) => ({ title, done: r.chance(0.4) }));
    const filter = r.pick(['all', 'open', 'done'] as const);
    const ops: ({ kind: 'toggle'; title: string } | { kind: 'filter'; f: Filter })[] = [];
    let f: Filter = filter;
    while (ops.length < 3) {
      if (r.chance(0.55)) ops.push({ kind: 'toggle', title: r.pick(titles) });
      else {
        const next = r.pick((['all', 'open', 'done'] as const).filter((x) => x !== f));
        f = next;
        ops.push({ kind: 'filter', f: next });
      }
    }
    if (!ops.some((o) => o.kind === 'filter') || !ops.some((o) => o.kind === 'toggle'))
      return undefined;
    return { todos, filter, ops };
  },
  render: ({ todos, filter, ops }) => {
    let list = todos;
    let f: Filter = filter;
    const visible = () => list.filter((t) => f === 'all' || t.done === (f === 'done'));
    const outputs = [visible().length];
    const notes: string[] = [`with the filter '${f}', ${outputs[0]} visible`];
    const lines: string[] = [];
    for (const o of ops) {
      if (o.kind === 'toggle') {
        const done = !list.find((t) => t.title === o.title)!.done;
        list = list.map((t) => (t.title === o.title ? { ...t, done } : t));
        lines.push(
          `todos.update((list) => list.map((t) => (t.title === '${o.title}' ? { ...t, done: !t.done } : t)));`,
        );
        notes.push(`'${o.title}' becomes ${done ? 'done' : 'open'}: ${visible().length}`);
      } else {
        f = o.f;
        lines.push(`filter.set('${o.f}');`);
        notes.push(`the filter '${o.f}' shows ${visible().length}`);
      }
      lines.push('console.log(visible().length);');
      outputs.push(visible().length);
    }
    const literal = todos.map((t) => `  { title: '${t.title}', done: ${t.done} },`).join('\n');
    return {
      interesting: new Set(outputs).size >= 3,
      code: `${IMPORT_BOTH}

type Filter = 'all' | 'open' | 'done';
const todos = signal([
${literal}
]);
const filter = signal<Filter>('${filter}');
const visible = computed(() =>
  todos().filter((t) => filter() === 'all' || t.done === (filter() === 'done')),
);

console.log(visible().length);
${lines.join('\n')}`,
      output: outputs.join('\n'),
      why: `\`visible\` depends on both \`todos\` and \`filter\`, so a change to either recalculates it: ${notes.join('; ')}.`,
    };
  },
});

type PriceStep =
  | { kind: 'log' }
  | { kind: 'append'; x: number }
  | { kind: 'double' }
  | { kind: 'same' }
  | { kind: 'push'; x: number };

const memoizedLog = generatedOutputs({
  family: 'ng-state-management-derived',
  difficulty: 4,
  language: 'typescript',
  hints: [
    'A computed caches its value until a signal it read changes; a mutation in place is not a change.',
  ],
  count: 7,
  exclude: STATE_EXCLUDE,
  params: (r) => {
    const start = Array.from({ length: 2 }, () => r.int(1, 9));
    const steps: PriceStep[] = [{ kind: 'log' }];
    const length = r.int(4, 6);
    while (steps.length < length) {
      const last = steps[steps.length - 1]!;
      if (last.kind !== 'log' && r.chance(0.6)) steps.push({ kind: 'log' });
      else {
        const roll = r.int(0, 4);
        steps.push(
          roll === 0
            ? { kind: 'log' }
            : roll === 1
              ? { kind: 'append', x: r.int(1, 9) }
              : roll === 2
                ? { kind: 'double' }
                : roll === 3
                  ? { kind: 'same' }
                  : { kind: 'push', x: r.int(1, 9) },
        );
      }
    }
    steps.push({ kind: 'log' });
    const writes = steps.filter((s) => s.kind !== 'log');
    const real = writes.some((s) => s.kind === 'append' || s.kind === 'double');
    const noop = writes.some((s) => s.kind === 'same' || s.kind === 'push');
    return real && noop ? { start, steps } : undefined;
  },
  render: ({ start, steps }) => {
    const prices = new SimSignal([...start]);
    const total = new SimComputed(() => sum(prices.get()));
    const outputs: string[] = [];
    const notes: string[] = [];
    const lines: string[] = [];
    for (const s of steps) {
      if (s.kind === 'log') {
        const before = total.runs;
        total.get();
        if (total.runs > before) {
          outputs.push('compute');
          notes.push(`a read computes ${total.value}`);
        } else notes.push(`a read reuses ${total.value}`);
        outputs.push(String(total.value));
        lines.push('console.log(total());');
      } else if (s.kind === 'append') {
        prices.set([...prices.value, s.x]);
        lines.push(`prices.update((p) => [...p, ${s.x}]);`);
        notes.push(`adding ${s.x} stores a new array`);
      } else if (s.kind === 'double') {
        prices.set(prices.value.map((v) => v * 2));
        lines.push('prices.update((p) => p.map((v) => v * 2));');
        notes.push('`map` doubles the prices into a new array');
      } else if (s.kind === 'same') {
        prices.set(prices.value);
        lines.push('prices.set(prices());');
        notes.push('`prices.set(prices())` writes the same array, which is no change');
      } else {
        prices.value.push(s.x);
        lines.push(`prices().push(${s.x});`);
        notes.push(`\`push(${s.x})\` changes the array in place, which the signal does not see`);
      }
    }
    return {
      code: `${IMPORT_BOTH}

const prices = signal(${arrayCode(start)});
const total = computed(() => {
  console.log('compute');
  return prices().reduce((a, b) => a + b, 0);
});

${lines.join('\n')}`,
      output: outputs.join('\n'),
      why: `\`total\` logs \`compute\` only when it actually runs. ${sentences(notes)}.`,
    };
  },
});

type StoreStep =
  { kind: 'read' } | { kind: 'step'; n: number } | { kind: 'inc' } | { kind: 'reset' };

const selectorCutoff = generatedOutputs({
  family: 'ng-state-management-derived',
  difficulty: 5,
  language: 'typescript',
  hints: [
    'A selector `computed` that returns the same value as before does not make its consumers rerun.',
  ],
  count: 7,
  exclude: STATE_EXCLUDE,
  params: (r) => {
    const steps: StoreStep[] = [];
    const length = r.int(4, 6);
    while (steps.length < length) {
      const last = steps[steps.length - 1];
      if (last && last.kind !== 'read' && r.chance(0.6)) steps.push({ kind: 'read' });
      else {
        const roll = r.int(0, 3);
        steps.push(
          roll === 0
            ? {
                kind: 'step',
                n: r.pick(
                  [2, 3, 4, 5].filter((n) => !steps.some((s) => s.kind === 'step' && s.n === n)),
                ),
              }
            : roll === 3
              ? { kind: 'reset' }
              : { kind: 'inc' },
        );
      }
    }
    return { start: r.int(0, 3), steps, word: r.pick(['count', 'total', 'clicks']) };
  },
  render: ({ start, steps, word }) => {
    const state = new SimSignal({ count: start, step: 1 });
    const count = new SimComputed(() => state.get().count);
    const label = new SimComputed(() => `${word}: ${count.get()}`);
    label.get();
    const notes: string[] = [];
    const lines: string[] = [];
    let cutoff = false;
    let changedSinceRead = false;
    const read = (who: string) => {
      const before = label.runs;
      label.get();
      if (label.runs > before) notes.push(`${who} reruns \`label\` (runs = ${label.runs})`);
      else if (changedSinceRead) {
        cutoff = true;
        notes.push(
          `${who} reruns \`count\`, which still returns ${count.value}, so \`label\` does not rerun`,
        );
      } else notes.push(`${who} reuses the cached label`);
      changedSinceRead = false;
    };
    for (const s of steps) {
      if (s.kind === 'read') {
        lines.push('label();');
        read('a read');
        continue;
      }
      const v = state.value;
      if (s.kind === 'step') {
        state.set({ ...v, step: s.n });
        lines.push(`state.update((s) => ({ ...s, step: ${s.n} }));`);
        notes.push(`the step becomes ${s.n}`);
      } else if (s.kind === 'inc') {
        state.set({ ...v, count: v.count + v.step });
        lines.push('state.update((s) => ({ ...s, count: s.count + s.step }));');
        notes.push(`the count goes up by ${v.step} to ${v.count + v.step}`);
      } else {
        state.set({ ...v, count: 0 });
        lines.push('state.update((s) => ({ ...s, count: 0 }));');
        notes.push(
          v.count === 0
            ? 'resetting stores a new object, but the count is already 0'
            : 'the count resets to 0',
        );
      }
      changedSinceRead = true;
    }
    read('the final read');
    return {
      interesting: cutoff && label.runs >= 2,
      code: `${IMPORT_BOTH}

let runs = 0;
const state = signal({ count: ${start}, step: 1 });
const count = computed(() => state().count);
const label = computed(() => {
  runs++;
  return '${word}: ' + count();
});
label();
${lines.join('\n')}
console.log(label(), runs);`,
      output: `${label.value} ${label.runs}`,
      why: `Every \`update\` stores a new state object, so \`count\` reruns after each one, but \`label\` depends only on \`count\` and reruns only when the number changes. The first read runs \`label\` (runs = 1). Then: ${notes.join('; ')}.`,
    };
  },
});

export const stateManagementGenerated: readonly QuestionSource[] = [
  ...cartTotal,
  ...todoFilter.map(suffix('f')),
  ...memoizedLog.map(suffix('m')),
  ...selectorCutoff.map(suffix('s')),
];

// ---------------------------------------------------------------- architecture: computed caching

const ARCH_EXCLUDE = ['1', '2'];

type SortStep =
  | { kind: 'read' }
  | { kind: 'set'; list: number[] }
  | { kind: 'same' }
  | { kind: 'append'; x: number };

const sortedCache = generatedOutputs({
  family: 'ng-architecture-computed-cache',
  difficulty: 3,
  language: 'typescript',
  hints: [
    'A computed recalculates only when it is read after a change, at most once however many writes came before.',
  ],
  count: 9,
  exclude: ARCH_EXCLUDE,
  params: (r) => {
    const value = () => r.pick([5, 10, 15, 20, 25, 30, 40]);
    const start = [value(), value(), value()];
    const steps: SortStep[] = [{ kind: 'read' }];
    const length = r.int(4, 6);
    while (steps.length < length) {
      const roll = r.int(0, 3);
      steps.push(
        roll === 0
          ? { kind: 'read' }
          : roll === 1
            ? { kind: 'set', list: [value(), value()] }
            : roll === 2
              ? { kind: 'same' }
              : { kind: 'append', x: value() },
      );
    }
    // Two writes in a row, or a write that is no change: the lesson either way.
    const kinds = steps.map((s) => s.kind);
    const batched = kinds.some(
      (k, i) =>
        k !== 'read' && k !== 'same' && i > 0 && kinds[i - 1] !== 'read' && kinds[i - 1] !== 'same',
    );
    if (!batched && !kinds.includes('same')) return undefined;
    return { start, steps };
  },
  render: ({ start, steps }) => {
    const prices = new SimSignal([...start]);
    const sorted = new SimComputed(() => [...prices.get()].sort((a, b) => a - b));
    const notes: string[] = [];
    const lines: string[] = [];
    let pending = 0;
    const read = (who: string) => {
      const before = sorted.runs;
      sorted.get();
      notes.push(
        sorted.runs > before
          ? `${who} calculates (runs = ${sorted.runs})${pending > 1 ? `, once for ${pending} writes` : ''}`
          : `${who} returns the cached array`,
      );
      pending = 0;
    };
    for (const s of steps) {
      if (s.kind === 'read') {
        lines.push('sorted();');
        read(sorted.runs === 0 ? 'the first read' : 'a read');
      } else if (s.kind === 'same') {
        prices.set(prices.value);
        lines.push('prices.set(prices());');
        notes.push('`prices.set(prices())` writes the same array, which is no change');
      } else {
        prices.set(s.kind === 'set' ? s.list : [...prices.value, s.x]);
        lines.push(
          s.kind === 'set'
            ? `prices.set(${arrayCode(s.list)});`
            : `prices.update((p) => [...p, ${s.x}]);`,
        );
        notes.push(`\`${s.kind === 'set' ? 'set' : 'update'}\` only marks it stale`);
        pending++;
      }
    }
    read('the final read');
    return {
      interesting: sorted.runs >= 2,
      code: `${IMPORT_BOTH}

let runs = 0;
const prices = signal(${arrayCode(start)});
const sorted = computed(() => {
  runs++;
  return [...prices()].sort((a, b) => a - b);
});
${lines.join('\n')}
console.log(sorted().join(','), runs);`,
      output: `${sorted.value.join(',')} ${sorted.runs}`,
      why: `${sentences(notes)}. It prints the sorted prices and runs = ${sorted.runs}.`,
    };
  },
});

const functionVsComputed = generatedOutputs({
  family: 'ng-architecture-computed-cache',
  difficulty: 3,
  language: 'typescript',
  hints: [
    'A plain function runs on every call; a computed returns its cached value until a dependency changes.',
  ],
  count: 9,
  exclude: ARCH_EXCLUDE,
  params: (r) => ({
    before: r.int(2, 5),
    after: r.int(1, 4),
    write: r.pick(['append', 'append', 'same'] as const),
    x: r.pick([5, 15, 25]),
  }),
  render: ({ before, after, write, x }) => {
    const changed = write === 'append';
    const computedRuns = changed ? 2 : 1;
    const loop = (n: number) => `for (let check = 0; check < ${n}; check++) {
  sortedNow();
  sorted();
}`;
    return {
      code: `${IMPORT_BOTH}

let fnRuns = 0;
let computedRuns = 0;
const prices = signal([30, 10, 20]);
function sortedNow() {
  fnRuns++;
  return [...prices()].sort((a, b) => a - b);
}
const sorted = computed(() => {
  computedRuns++;
  return [...prices()].sort((a, b) => a - b);
});
${loop(before)}
${changed ? `prices.update((p) => [...p, ${x}]);` : 'prices.set(prices());'}
${loop(after)}
console.log(fnRuns, computedRuns);`,
      output: `${before + after} ${computedRuns}`,
      why: `Each loop pass calls both, like a template that is checked again and again. The function sorts on every call: ${before} + ${after} = ${before + after}. The computed sorts on the first read, then ${
        changed
          ? 'once more on the first read after `update` stores a new array: 2'
          : 'never again, because `prices.set(prices())` writes the same array, which is no change: 1'
      }.`,
    };
  },
});

type PayStep =
  | { kind: 'read' }
  | { kind: 'add'; x: number }
  | { kind: 'reverse' }
  | { kind: 'discount'; d: number };

const splitComputed = generatedOutputs({
  family: 'ng-architecture-computed-cache',
  difficulty: 4,
  language: 'typescript',
  hints: [
    'Each computed reruns only when a signal or computed it read has changed, and an unchanged result stops there.',
  ],
  count: 9,
  exclude: ARCH_EXCLUDE,
  params: (r) => {
    const price = () => r.pick([10, 20, 30, 40, 50]);
    const discounts = [0, 10, 20, 50];
    const start = [price(), price()];
    const steps: PayStep[] = [];
    const length = r.int(4, 6);
    while (steps.length < length) {
      const last = steps[steps.length - 1];
      if (last && last.kind !== 'read' && r.chance(0.6)) steps.push({ kind: 'read' });
      else {
        const roll = r.int(0, 2);
        steps.push(
          roll === 0
            ? { kind: 'add', x: price() }
            : roll === 1
              ? { kind: 'reverse' }
              : { kind: 'discount', d: r.pick(discounts) },
        );
      }
    }
    return { start, discount: r.pick(discounts), steps };
  },
  render: ({ start, discount: d0, steps }) => {
    const prices = new SimSignal([...start]);
    const discount = new SimSignal(d0);
    const total = new SimComputed(() => sum(prices.get()));
    const toPay = new SimComputed(() => (total.get() * (100 - discount.get())) / 100);
    toPay.get();
    const notes: string[] = [];
    const lines: string[] = [];
    let cutoff = false;
    let discountOnly = false;
    const read = (who: string) => {
      const t = total.runs;
      const p = toPay.runs;
      toPay.get();
      const dt = total.runs > t;
      const dp = toPay.runs > p;
      if (dt && dp)
        notes.push(`${who} reruns both: \`total\` is ${total.value}, \`toPay\` ${toPay.value}`);
      else if (dp) {
        discountOnly = true;
        notes.push(`${who} reruns only \`toPay\` (${toPay.value}): \`total\` did not change`);
      } else if (dt) {
        cutoff = true;
        notes.push(
          `${who} reruns \`total\`, which is still ${total.value}, so \`toPay\` is not rerun`,
        );
      } else notes.push(`${who} reuses both cached values`);
    };
    for (const s of steps) {
      if (s.kind === 'read') {
        lines.push('toPay();');
        read('a read');
      } else if (s.kind === 'add') {
        prices.set([...prices.value, s.x]);
        lines.push(`prices.update((p) => [...p, ${s.x}]);`);
        notes.push(`adding ${s.x} changes \`prices\``);
      } else if (s.kind === 'reverse') {
        prices.set([...prices.value].reverse());
        lines.push('prices.update((p) => [...p].reverse());');
        notes.push('reversing stores a new array with the same sum');
      } else {
        const changed = discount.set(s.d);
        lines.push(`discount.set(${s.d});`);
        notes.push(
          changed ? `the discount becomes ${s.d}` : `\`discount.set(${s.d})\` is no change`,
        );
      }
    }
    read('the final read');
    return {
      interesting: (cutoff || discountOnly) && total.runs !== toPay.runs,
      code: `${IMPORT_BOTH}

let totalRuns = 0;
let payRuns = 0;
const prices = signal(${arrayCode(start)});
const discount = signal(${d0});
const total = computed(() => {
  totalRuns++;
  return prices().reduce((a, b) => a + b, 0);
});
const toPay = computed(() => {
  payRuns++;
  return (total() * (100 - discount())) / 100;
});
toPay();
${lines.join('\n')}
console.log(toPay(), totalRuns, payRuns);`,
      output: `${toPay.value} ${total.runs} ${toPay.runs}`,
      why: `The first read runs both. Then: ${notes.join('; ')}. So \`toPay\` is ${toPay.value}, with \`total\` run ${times(total.runs)} and \`toPay\` ${times(toPay.runs)}.`,
    };
  },
});

export const architectureGenerated: readonly QuestionSource[] = [
  ...sortedCache,
  ...functionVsComputed.map(suffix('f')),
  ...splitComputed.map(suffix('p')),
];
