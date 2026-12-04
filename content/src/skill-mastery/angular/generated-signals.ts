import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs, type Rng } from '../generated';

/**
 * Generated versions of the "Writable and computed signals" output questions
 * (see ../generated.ts). The tricky ones simulate Angular's rules step by
 * step (a computed runs lazily, only when read and stale; a write of an equal
 * value is no change; an unchanged computed result does not make its
 * consumers run; dependencies are what the last run read). The build runs
 * every program with the real @angular/core and fails if the simulation and
 * Angular disagree, so the step-by-step explanation is checked too.
 */

const IMPORT_SIGNAL = "import { signal } from '@angular/core';";
const IMPORT_BOTH = "import { computed, signal } from '@angular/core';";

const NAMES = ['Ada', 'Grace', 'Linus', 'Alan', 'Barbara', 'Ken', 'Margaret'] as const;
const STATUSES = ['draft', 'sent', 'archived', 'review', 'published', 'paused'] as const;

const PAIRS = [
  { a: 'price', b: 'quantity', total: 'total' },
  { a: 'width', b: 'height', total: 'area' },
  { a: 'rate', b: 'hours', total: 'pay' },
  { a: 'seats', b: 'rows', total: 'capacity' },
] as const;

/** A step of a scripted program: read the computed, or write a signal. */
type Step = { kind: 'read' } | { kind: 'set'; value: number };

/** Steps with at least one read between writes, ending without a read (the log reads). */
function steps(r: Rng, values: readonly number[], length: number): Step[] {
  const out: Step[] = [{ kind: 'read' }];
  while (out.length < length) {
    const last = out[out.length - 1]!;
    out.push(
      last.kind === 'set' && r.chance(0.6)
        ? { kind: 'read' }
        : r.chance(0.65)
          ? { kind: 'set', value: r.pick(values) }
          : { kind: 'read' },
    );
  }
  return out;
}

export const signalGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- set, update, read
  ...generatedOutputs({
    family: 'ng-signals-print-values',
    difficulty: 1,
    language: 'typescript',
    hints: ['Follow each write in order; a read returns the latest value.'],
    count: 6,
    exclude: ['7', 'sent', '30\n50'],
    params: (r) => ({
      name: r.pick(['count', 'score', 'level', 'total']),
      start: r.int(2, 9),
      times: r.int(2, 4),
      plus: r.int(1, 9),
      setFirst: r.chance(0.5),
    }),
    render: ({ name, start, times, plus, setFirst }) => {
      const afterSet = setFirst ? start + plus : start * times;
      const result = setFirst ? afterSet * times : afterSet + plus;
      const lines = setFirst
        ? [`${name}.set(${name}() + ${plus});`, `${name}.update((c) => c * ${times});`]
        : [`${name}.update((c) => c * ${times});`, `${name}.set(${name}() + ${plus});`];
      return {
        code: `${IMPORT_SIGNAL}

const ${name} = signal(${start});
${lines.join('\n')}
console.log(${name}());`,
        output: String(result),
        why: setFirst
          ? `\`set(${name}() + ${plus})\` reads ${start} and stores ${afterSet}; then \`update\` multiplies the current value: ${afterSet} × ${times} = ${result}.`
          : `\`update\` turns ${start} into ${afterSet}; then \`set(${name}() + ${plus})\` reads ${afterSet} and stores ${result}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'ng-signals-print-values',
    difficulty: 1,
    language: 'typescript',
    hints: ['A computed depends on every signal it reads, and recalculates after one changes.'],
    count: 5,
    // Ids of this template start after the first one's candidates.
    exclude: ['7', 'sent', '30\n50'],
    params: (r) => ({
      pair: r.pick(PAIRS),
      a: r.int(2, 12),
      b: r.int(2, 9),
      b2: r.int(2, 9),
      changeA: r.chance(0.4),
    }),
    render: ({ pair, a, b, b2, changeA }) => {
      const first = a * b;
      const unchanged = changeA ? b2 === a : b2 === b;
      const second = changeA ? b2 * b : a * b2;
      const changed = changeA ? pair.a : pair.b;
      return {
        code: `${IMPORT_BOTH}

const ${pair.a} = signal(${a});
const ${pair.b} = signal(${b});
const ${pair.total} = computed(() => ${pair.a}() * ${pair.b}());
console.log(${pair.total}());
${changed}.set(${b2});
console.log(${pair.total}());`,
        interesting: !unchanged,
        output: `${first}\n${second}`,
        why: `\`${pair.total}\` reads both signals, so it depends on both: first ${a} × ${b} = ${first}, then after \`${changed}\` changes the next read recalculates ${changeA ? `${b2} × ${b}` : `${a} × ${b2}`} = ${second}.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-c') })),
  ...generatedOutputs({
    family: 'ng-signals-print-values',
    difficulty: 1,
    language: 'typescript',
    hints: ['`asReadonly()` returns a view of the same signal, not a copy.'],
    count: 4,
    exclude: ['7', 'sent', '30\n50'],
    params: (r) => {
      const [first, second, third] = r.sample(STATUSES, 3) as [string, string, string];
      return { first, second, third, twice: r.chance(0.5) };
    },
    render: ({ first, second, third, twice }) => {
      const last = twice ? third : second;
      return {
        code: `${IMPORT_SIGNAL}

const status = signal('${first}');
const view = status.asReadonly();
status.set('${second}');${twice ? `\nstatus.set('${third}');` : ''}
console.log(view());`,
        output: last,
        why: `\`asReadonly()\` is a read-only view of the same signal, not a copy of '${first}', so reading it shows the latest write: '${last}'.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-r') })),

  // ---------------------------------------------------------------- lazy, memoized computed
  ...generatedOutputs({
    family: 'ng-computed-recompute-count',
    difficulty: 4,
    language: 'typescript',
    hints: [
      'A computed runs only when it is read, and only if a dependency changed since its last run.',
    ],
    count: 6,
    exclude: ['0\n1\n1\n12 2', '2'],
    params: (r) => {
      const start = r.int(1, 6);
      const values = [start, start, r.int(1, 6), r.int(7, 9)];
      const script = steps(r, values, r.int(5, 7));
      // A real change and at most one no-op write: the program tests both ideas, without padding.
      let current = start;
      let changes = 0;
      let noOps = 0;
      for (const s of script) {
        if (s.kind !== 'set') continue;
        if (s.value === current) noOps++;
        else changes++;
        current = s.value;
      }
      if (changes === 0 || noOps > 1) return undefined;
      return { start, factor: r.int(2, 4), steps: script };
    },
    render: ({ start, factor, steps: script }) => {
      let value = start;
      let runs = 0;
      let stale = true;
      const notes: string[] = [];
      for (const s of script) {
        if (s.kind === 'read') {
          if (stale) {
            runs++;
            stale = false;
            notes.push(`a read runs it (runs = ${runs})`);
          } else notes.push('a read reuses the cached value');
        } else if (Object.is(s.value, value)) {
          notes.push(`\`set(${s.value})\` writes the value it already holds, which is no change`);
        } else {
          value = s.value;
          stale = true;
          notes.push(`\`set(${s.value})\` only marks it stale`);
        }
      }
      if (stale) {
        runs++;
        notes.push(`the final read runs it (runs = ${runs})`);
      } else notes.push('the final read reuses the cached value');
      const lines = script.map((s) => (s.kind === 'read' ? 'scaled();' : `base.set(${s.value});`));
      return {
        code: `${IMPORT_BOTH}

let runs = 0;
const base = signal(${start});
const scaled = computed(() => {
  runs++;
  return base() * ${factor};
});
${lines.join('\n')}
console.log(scaled(), runs);`,
        output: `${value * factor} ${runs}`,
        why: `Step by step: ${notes.join('; ')}. The value is ${value} × ${factor} = ${value * factor}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- equality cut-off
  ...generatedOutputs({
    family: 'ng-computed-dynamic-deps',
    difficulty: 5,
    language: 'typescript',
    hints: [
      'Dependencies are the signals read during the last run, and an unchanged result does not notify further.',
    ],
    count: 6,
    exclude: ['Linus 3', 'even 2'],
    params: (r) => {
      const tests = [
        {
          name: 'isEven',
          code: 'n() % 2 === 0',
          yes: 'even',
          no: 'odd',
          test: (n: number) => n % 2 === 0,
        },
        { name: 'isBig', code: 'n() > 10', yes: 'big', no: 'small', test: (n: number) => n > 10 },
        {
          name: 'isFizz',
          code: 'n() % 3 === 0',
          yes: 'fizz',
          no: 'plain',
          test: (n: number) => n % 3 === 0,
        },
      ] as const;
      const t = r.pick(tests);
      const values = Array.from({ length: 6 }, () => r.int(1, 15));
      return { t, start: r.int(1, 15), steps: steps(r, values, r.int(4, 6)) };
    },
    render: ({ t, start, steps: script }) => {
      let n = start;
      let flag = t.test(n);
      let labelFlag: boolean | undefined;
      let runs = 0;
      // Did a read follow a real change of `n` that left the result as it was? That is the lesson.
      let nChanged = false;
      let cutoff = false;
      const notes: string[] = [];
      const read = (final: boolean) => {
        if (labelFlag !== undefined && labelFlag === flag && nChanged) cutoff = true;
        nChanged = false;
        if (labelFlag === undefined) {
          runs++;
          labelFlag = flag;
          notes.push(
            `${final ? 'the final read' : 'the first read'} runs \`label\` (runs = ${runs})`,
          );
        } else if (labelFlag !== flag) {
          runs++;
          labelFlag = flag;
          notes.push(
            `${final ? 'the final read' : 'a read'} reruns \`label\` because \`${t.name}\` became \`${flag}\` (runs = ${runs})`,
          );
        } else if (!final || notes.length) {
          notes.push(
            `${final ? 'the final read' : 'a read'} does not rerun \`label\`: \`${t.name}\` is still \`${flag}\``,
          );
        }
      };
      for (const s of script) {
        if (s.kind === 'read') read(false);
        else {
          if (s.value !== n) {
            n = s.value;
            flag = t.test(n);
            nChanged = true;
          }
          notes.push(`\`n.set(${s.value})\``);
        }
      }
      read(true);
      const lines = script.map((s) => (s.kind === 'read' ? 'label();' : `n.set(${s.value});`));
      return {
        code: `${IMPORT_BOTH}

let runs = 0;
const n = signal(${start});
const ${t.name} = computed(() => ${t.code});
const label = computed(() => {
  runs++;
  return ${t.name}() ? '${t.yes}' : '${t.no}';
});
${lines.join('\n')}
console.log(label(), runs);`,
        interesting: runs >= 2 && cutoff,
        output: `${flag ? t.yes : t.no} ${runs}`,
        why: `\`label\` depends only on \`${t.name}\`, and reruns only when that result changes, not every time \`n\` does. Step by step: ${notes.join('; ')}.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-e') })),

  // ---------------------------------------------------------------- dynamic dependencies
  ...generatedOutputs({
    family: 'ng-computed-dynamic-deps',
    difficulty: 5,
    language: 'typescript',
    hints: [
      'Dependencies are the signals read during the last run, and an unchanged result does not notify further.',
    ],
    count: 6,
    exclude: ['Linus 3', 'even 2'],
    params: (r) => {
      const names = r.sample(NAMES, 4);
      const ops: (
        { kind: 'read' } | { kind: 'name'; value: string } | { kind: 'show'; value: boolean }
      )[] = [{ kind: 'read' }];
      const length = r.int(5, 7);
      while (ops.length < length) {
        const roll = r.int(0, 2);
        ops.push(
          roll === 0
            ? { kind: 'read' }
            : roll === 1
              ? { kind: 'name', value: r.pick(names) }
              : { kind: 'show', value: r.chance(0.6) },
        );
      }
      // Keep only scripts that turn the name on at some point: that is the lesson.
      if (!ops.some((o) => o.kind === 'show' && o.value)) return undefined;
      return { first: names[0]!, ops, hidden: r.pick(['hidden', '—', 'anonymous']) };
    },
    render: ({ first, ops, hidden }) => {
      // Angular compares versions, not values: a signal changed and changed back is still stale.
      let show = false;
      let name: string = first;
      let showVersion = 0;
      let nameVersion = 0;
      let deps: { show: number; name?: number } | undefined;
      let result = '';
      let runs = 0;
      // The lesson: a write to `name` the last run did not read, then a read that reuses the result.
      let ignoredWrite = false;
      let lesson = false;
      const notes: string[] = [];
      const read = (final: boolean) => {
        const stale =
          deps === undefined ||
          deps.show !== showVersion ||
          (deps.name !== undefined && deps.name !== nameVersion);
        if (!stale && ignoredWrite) lesson = true;
        ignoredWrite = false;
        const who = final ? 'the final read' : 'a read';
        if (!stale) {
          notes.push(`${who} reuses '${result}'`);
          return;
        }
        runs++;
        deps = show ? { show: showVersion, name: nameVersion } : { show: showVersion };
        result = show ? name : hidden;
        notes.push(
          `${who} runs it (runs = ${runs}) and ${show ? 'reads `name`' : 'does not read `name`'}`,
        );
      };
      for (const o of ops) {
        if (o.kind === 'read') read(false);
        else if (o.kind === 'name') {
          const tracked = deps?.name !== undefined;
          notes.push(
            o.value === name
              ? `\`name.set('${o.value}')\` is no change`
              : `\`name.set('${o.value}')\`${tracked ? '' : ' (not read by the last run)'}`,
          );
          if (o.value !== name) {
            nameVersion++;
            if (!tracked) ignoredWrite = true;
          }
          name = o.value;
        } else {
          notes.push(
            o.value === show
              ? `\`showName.set(${o.value})\` is no change`
              : `\`showName.set(${o.value})\``,
          );
          if (o.value !== show) showVersion++;
          show = o.value;
        }
      }
      read(true);
      const lines = ops.map((o) =>
        o.kind === 'read'
          ? 'label();'
          : o.kind === 'name'
            ? `name.set('${o.value}');`
            : `showName.set(${o.value});`,
      );
      return {
        code: `${IMPORT_BOTH}

let runs = 0;
const showName = signal(false);
const name = signal('${first}');
const label = computed(() => {
  runs++;
  return showName() ? name() : '${hidden}';
});
${lines.join('\n')}
console.log(label(), runs);`,
        interesting: lesson && runs >= 2,
        output: `${result} ${runs}`,
        why: `While \`showName\` is false the function never reads \`name\`, so writes to \`name\` do not make \`label\` stale. Step by step: ${notes.join('; ')}.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-d') })),
];
