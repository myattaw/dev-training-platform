import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs } from '../generated';

/**
 * Generated versions of the RxJS output questions (see ../generated.ts).
 * Each `render` works out the answer with a small simulation of the RxJS
 * rules involved (subjects, completion, flattening strategies, debouncing,
 * combination operators); the build runs every program with the real RxJS
 * and fails if the simulation and RxJS disagree, so the step-by-step
 * explanation is checked too.
 *
 * Timer-based programs keep every pair of events at least 50 ms apart (more
 * than the hand-written questions), so real timers order them reliably.
 */

const lines = (items: readonly string[]): string => items.join('\n');
const list = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const code = (s: string | number): string => `\`${s}\``;
const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const withId =
  (letter: string) =>
  (q: QuestionSource): QuestionSource => ({ ...q, id: q.id.replace('-gen-', `-gen-${letter}`) });
/** True when all times are at least `gap` ms apart. */
const spaced = (times: readonly number[], gap = 50): boolean => {
  const sorted = [...times].sort((a, b) => a - b);
  return sorted.every((t, i) => i === 0 || t - sorted[i - 1]! >= gap);
};

// ---------------------------------------------------------------- shared value pools

interface NumberTest {
  readonly code: string;
  readonly test: (n: number) => boolean;
  readonly says: string;
}

const tests = (k: number): readonly NumberTest[] => [
  { code: 'n % 2 === 0', test: (n) => n % 2 === 0, says: 'even' },
  { code: 'n % 3 === 0', test: (n) => n % 3 === 0, says: 'a multiple of 3' },
  { code: `n > ${k}`, test: (n) => n > k, says: `greater than ${k}` },
  { code: `n < ${k}`, test: (n) => n < k, says: `less than ${k}` },
];

interface NumberMap {
  readonly code: string;
  readonly fn: (n: number) => number;
  readonly sign: string;
}

const maps = (k: number): readonly NumberMap[] => [
  { code: `n * ${k}`, fn: (n) => n * k, sign: `× ${k}` },
  { code: `n + ${k}`, fn: (n) => n + k, sign: `+ ${k}` },
  { code: `n - ${k}`, fn: (n) => n - k, sign: `− ${k}` },
];

const WORDS = ['red', 'blue', 'green', 'gold', 'teal', 'pink', 'gray', 'navy'] as const;

// ================================================================ ng-rxjs-basics

const basicsOperators = [
  ...generatedOutputs({
    family: 'ng-rxjs-basics-operators',
    difficulty: 1,
    language: 'typescript',
    hints: ['Each operator works on what the operator before it emits.'],
    count: 7,
    exclude: ['20\n40', 'tap 1\ntap 2\ngot 2\ntap 3\ngot 3', '1\n2'],
    params: (r) => {
      const values = r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15], r.int(4, 5));
      return {
        values,
        test: r.pick(tests(r.int(3, 9))),
        map: r.pick(maps(r.int(2, 5))),
        mapFirst: r.chance(0.45),
      };
    },
    render: ({ values, test, map, mapFirst }) => {
      const out = mapFirst
        ? values.map(map.fn).filter(test.test)
        : values.filter(test.test).map(map.fn);
      const passed = mapFirst ? values.map(map.fn).filter(test.test) : values.filter(test.test);
      const ops = mapFirst
        ? [`map((n) => ${map.code})`, `filter((n) => ${test.code})`]
        : [`filter((n) => ${test.code})`, `map((n) => ${map.code})`];
      const mapped = values.map(map.fn);
      return {
        // Something passes and something is dropped; with map first, the order must matter.
        interesting:
          out.length > 0 &&
          out.length < values.length &&
          (!mapFirst || values.filter(test.test).map(map.fn).join() !== out.join()),
        code: `import { filter, map, of } from 'rxjs';

of(${values.join(', ')})
  .pipe(
    ${ops.join(',\n    ')},
  )
  .subscribe((n) => console.log(n));`,
        output: lines(out.map(String)),
        why: mapFirst
          ? `\`map\` runs first, so \`filter\` tests the mapped values ${mapped.join(', ')}, not the originals. It keeps those that are ${test.says}: ${passed.join(', ')}.`
          : `\`filter\` keeps the values that are ${test.says} (${passed.join(', ')}), and \`map\` then applies ${map.sign} to each of them: ${out.join(', ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'ng-rxjs-basics-operators',
    difficulty: 1,
    language: 'typescript',
    hints: ['Values pass through the whole pipe one at a time.'],
    count: 6,
    exclude: ['20\n40', 'tap 1\ntap 2\ngot 2\ntap 3\ngot 3', '1\n2'],
    params: (r) => ({
      values: r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], 3),
      test: r.pick(tests(r.int(3, 6))),
      tapAfter: r.chance(0.35),
    }),
    render: ({ values, test, tapAfter }) => {
      const out: string[] = [];
      for (const n of values) {
        if (!tapAfter) out.push(`tap ${n}`);
        if (!test.test(n)) continue;
        if (tapAfter) out.push(`tap ${n}`);
        out.push(`got ${n}`);
      }
      const kept = values.filter(test.test);
      const dropped = values.filter((n) => !test.test(n));
      const ops = tapAfter
        ? ['filter((n) => ' + test.code + ')', "tap((n) => console.log('tap ' + n))"]
        : ["tap((n) => console.log('tap ' + n))", 'filter((n) => ' + test.code + ')'];
      return {
        interesting: dropped.length > 0 && kept.some((n) => n !== values[values.length - 1]),
        code: `import { filter, of, tap } from 'rxjs';

of(${values.join(', ')})
  .pipe(
    ${ops.join(',\n    ')},
  )
  .subscribe((n) => console.log('got ' + n));`,
        output: lines(out),
        why: tapAfter
          ? `\`tap\` comes after \`filter\`, so it only sees values that are ${test.says} (${kept.join(', ')}); each is logged by \`tap\` and then by the subscriber before the next value starts.`
          : `Each value runs through the whole pipe before the next one starts. \`tap\` logs every value, and only those that are ${test.says} (${kept.join(', ')}) reach the subscriber; ${list(dropped.map(String))} ${dropped.length === 1 ? 'is' : 'are'} filtered out right after being tapped.`,
      };
    },
  }).map(withId('t')),
];

// ---------------------------------------------------------------- subjects

type SubjectKind = 'Subject' | 'BehaviorSubject' | 'ReplaySubject';

const basicsSubjects = generatedOutputs({
  family: 'ng-rxjs-basics-subjects',
  difficulty: 3,
  language: 'typescript',
  hints: ['Subjects are hot: what a late subscriber sees depends on the kind of subject.'],
  count: 8,
  exclude: ['b', 'a\nb', '2\n3'],
  params: (r) => {
    const kind = r.pick<SubjectKind>(['Subject', 'BehaviorSubject', 'ReplaySubject']);
    const values = r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], 6);
    const before = r.int(kind === 'BehaviorSubject' ? 0 : 1, 3);
    const between = r.int(1, 2);
    const after = r.int(0, 1);
    if (before + between + after > 5) return undefined;
    return {
      kind,
      initial: values[5]!,
      before: values.slice(0, before),
      between: values.slice(before, before + between),
      after: values.slice(before + between, before + between + after),
      size: r.int(1, 3),
      second: r.chance(0.5),
    };
  },
  render: ({ kind, initial, before, between, after, size, second }) => {
    const ctor =
      kind === 'Subject'
        ? 'new Subject<number>()'
        : kind === 'BehaviorSubject'
          ? `new BehaviorSubject(${initial})`
          : `new ReplaySubject<number>(${size})`;
    const history: number[] = kind === 'BehaviorSubject' ? [initial, ...before] : [...before];
    const onSubscribe = (h: readonly number[]): number[] =>
      kind === 'Subject' ? [] : kind === 'BehaviorSubject' ? h.slice(-1) : h.slice(-size);
    const out: string[] = [];
    const notes: string[] = [];
    const replay = (who: string, h: readonly number[]) => {
      const got = onSubscribe(h);
      out.push(...got.map((v) => `${who} ${v}`));
      notes.push(
        got.length === 0
          ? `${who} subscribes and gets nothing yet`
          : `${who} subscribes and immediately gets ${list(got.map(String))}`,
      );
    };
    replay('A', history);
    for (const v of between) out.push(`A ${v}`);
    if (second) {
      replay('B', [...history, ...between]);
      for (const v of after) out.push(`A ${v}`, `B ${v}`);
    } else for (const v of after) out.push(`A ${v}`);
    const later = [...between, ...(second ? [] : after)];
    const rule =
      kind === 'Subject'
        ? 'A plain `Subject` stores nothing: a subscriber only sees values sent after it subscribed.'
        : kind === 'BehaviorSubject'
          ? `A \`BehaviorSubject\` holds a current value (initially ${initial}) and gives it to each new subscriber.`
          : `\`ReplaySubject(${size})\` keeps the last ${size === 1 ? 'value' : `${size} values`} and replays ${size === 1 ? 'it' : 'them'} to each new subscriber.`;
    const imports = kind === 'Subject' ? 'Subject' : kind;
    const nexts = (vs: readonly number[]) => vs.map((v) => `subject.next(${v});`);
    return {
      code: `import { ${imports} } from 'rxjs';

const subject = ${ctor};
${lines([
  ...nexts(before),
  "subject.subscribe((v) => console.log('A ' + v));",
  ...nexts(between),
  ...(second ? ["subject.subscribe((v) => console.log('B ' + v));"] : []),
  ...nexts(after),
])}`,
      output: lines(out),
      why: `${rule} ${capitalize(notes[0]!)}, then receives ${list(later.map(String))} as ${later.length === 1 ? 'it is' : 'they are'} sent.${
        second
          ? ` ${capitalize(notes[1]!)}${after.length ? `, and both receive ${list(after.map(String))}` : ''}.`
          : ''
      }`,
    };
  },
});

// ---------------------------------------------------------------- lifecycle

type Call =
  { kind: 'next'; value: number } | { kind: 'complete' } | { kind: 'error'; message: string };

const MESSAGES = ['boom', 'oops', 'timeout', 'denied', 'offline'] as const;

const basicsLifecycle = [
  ...generatedOutputs({
    family: 'ng-rxjs-basics-lifecycle',
    difficulty: 2,
    language: 'typescript',
    hints: ['After `complete` or `error`, an observable is finished: nothing else is delivered.'],
    count: 7,
    exclude: ['next 1\ncomplete', 'next 1\nerror boom', 'next 10\nerror bad 2'],
    params: (r) => {
      const values = r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], 5);
      const firstNexts = r.int(1, 3);
      const calls: Call[] = values.slice(0, firstNexts).map((value) => ({ kind: 'next', value }));
      const terminal: Call = r.chance(0.5)
        ? { kind: 'complete' }
        : { kind: 'error', message: r.pick(MESSAGES) };
      calls.push(terminal);
      const tail: Call[] = [{ kind: 'next', value: values[firstNexts]! }];
      if (r.chance(0.5))
        tail.push(
          terminal.kind === 'complete'
            ? { kind: 'error', message: r.pick(MESSAGES) }
            : { kind: 'complete' },
        );
      if (r.chance(0.4)) tail.push({ kind: 'next', value: values[firstNexts + 1]! });
      return { calls: [...calls, ...tail] };
    },
    render: ({ calls }) => {
      const out: string[] = [];
      let done: Call | undefined;
      for (const c of calls) {
        if (done) continue;
        if (c.kind === 'next') out.push(`next ${c.value}`);
        else if (c.kind === 'complete') {
          out.push('complete');
          done = c;
        } else {
          out.push(`error ${c.message}`);
          done = c;
        }
      }
      const index = calls.indexOf(done!);
      const ignored = calls
        .slice(index + 1)
        .map((c) =>
          c.kind === 'next'
            ? `next(${c.value})`
            : c.kind === 'complete'
              ? 'complete()'
              : 'error(…)',
        );
      const callCode = (c: Call) =>
        c.kind === 'next'
          ? `s.next(${c.value});`
          : c.kind === 'complete'
            ? 's.complete();'
            : `s.error(new Error('${c.message}'));`;
      return {
        code: `import { Observable } from 'rxjs';

const o = new Observable<number>((s) => {
${calls.map((c) => `  ${callCode(c)}`).join('\n')}
});
o.subscribe({
  next: (n) => console.log('next ' + n),
  error: (e: Error) => console.log('error ' + e.message),
  complete: () => console.log('complete'),
});`,
        output: lines(out),
        why: `${
          done!.kind === 'complete'
            ? '`complete()` ends the observable'
            : `\`error\` ends the observable (and an error means it never completes)`
        }, so the later ${list(ignored.map(code))} ${ignored.length === 1 ? 'call is' : 'calls are'} ignored. The subscriber gets ${out.length > 1 ? `${list(out.slice(0, -1).map((o) => code(o.replace('next ', ''))))} and then the ${done!.kind === 'complete' ? 'completion' : 'error'}` : `only the ${done!.kind}`}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'ng-rxjs-basics-lifecycle',
    difficulty: 2,
    language: 'typescript',
    hints: ['An exception thrown inside an operator becomes an error notification.'],
    count: 6,
    exclude: ['next 1\ncomplete', 'next 1\nerror boom', 'next 10\nerror bad 2'],
    params: (r) => {
      const values = r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], r.int(3, 5));
      return {
        values,
        bad: r.pick(values),
        factor: r.int(2, 10),
        word: r.pick(['bad', 'invalid', 'rejected']),
        complete: r.chance(0.5),
      };
    },
    render: ({ values, bad, factor, word, complete }) => {
      const at = values.indexOf(bad);
      const good = values.slice(0, at);
      const skipped = values.slice(at + 1);
      return {
        interesting: skipped.length > 0 && good.length > 0,
        code: `import { map, of } from 'rxjs';

of(${values.join(', ')})
  .pipe(
    map((n) => {
      if (n === ${bad}) throw new Error('${word} ' + n);
      return n * ${factor};
    }),
  )
  .subscribe({
    next: (n) => console.log('next ' + n),
    error: (e: Error) => console.log('error ' + e.message),${complete ? "\n    complete: () => console.log('complete')," : ''}
  });`,
        output: lines([...good.map((n) => `next ${n * factor}`), `error ${word} ${bad}`]),
        why: `${good.length ? `${list(good.map(String))} ${good.length === 1 ? 'is' : 'are'} multiplied by ${factor} and delivered. ` : ''}When \`map\` throws for ${bad}, the exception becomes an error notification and the stream ends there: ${list(skipped.map(String))} ${skipped.length === 1 ? 'is' : 'are'} never processed${complete ? ', and `complete` is never called' : ''}.`,
      };
    },
  }).map(withId('m')),
];

// ---------------------------------------------------------------- sync and async

interface Statement {
  kind: 'of' | 'promise' | 'from' | 'log';
  label: string;
}

const basicsSyncAsync = generatedOutputs({
  family: 'ng-rxjs-basics-sync-async',
  difficulty: 2,
  language: 'typescript',
  hints: [
    '`of` emits during `subscribe`; promise callbacks, and observables made from promises, run later.',
  ],
  count: 7,
  exclude: ['observable\nsync\npromise', 'b\nc\na', 'promise starts\nend'],
  params: (r) => {
    const labels = r.sample(WORDS, r.int(4, 5));
    const statements: Statement[] = labels.map((label) => ({
      kind: r.pick(['of', 'promise', 'from', 'log'] as const),
      label,
    }));
    const isAsync = (s: Statement) => s.kind === 'promise' || s.kind === 'from';
    // An async statement before a sync one is the trap; keep at least one of each kind of output.
    const firstAsync = statements.findIndex(isAsync);
    if (firstAsync < 0 || !statements.slice(firstAsync).some((s) => !isAsync(s))) return undefined;
    if (!statements.some((s) => s.kind === 'of')) return undefined;
    return statements;
  },
  render: (statements) => {
    const isAsync = (s: Statement) => s.kind === 'promise' || s.kind === 'from';
    const sync = statements.filter((s) => !isAsync(s));
    const later = statements.filter(isAsync);
    const used = [...new Set(statements.map((s) => s.kind))];
    const imports = [
      ...(used.includes('from') ? ['from'] : []),
      ...(used.includes('of') ? ['of'] : []),
    ];
    const stmt = (s: Statement) =>
      s.kind === 'of'
        ? `of('${s.label}').subscribe((v) => console.log(v));`
        : s.kind === 'promise'
          ? `Promise.resolve('${s.label}').then((v) => console.log(v));`
          : s.kind === 'from'
            ? `from(Promise.resolve('${s.label}')).subscribe((v) => console.log(v));`
            : `console.log('${s.label}');`;
    return {
      code: `import { ${imports.join(', ')} } from 'rxjs';

${lines(statements.map(stmt))}`,
      output: lines([...sync, ...later].map((s) => s.label)),
      why: `\`of\` emits synchronously during \`subscribe\`, so ${list(sync.map((s) => code(s.label)))} ${sync.length === 1 ? 'prints' : 'print in program order'}, like the plain logs. ${list(later.map((s) => code(s.label)))} ${later.length === 1 ? 'comes' : 'come'} from ${
        later.every((s) => s.kind === 'from')
          ? later.length === 1
            ? 'an observable made from a promise'
            : 'observables made from promises'
          : later.every((s) => s.kind === 'promise')
            ? later.length === 1
              ? 'a promise callback'
              : 'promise callbacks'
            : 'promises (a `then` callback or `from(promise)`)'
      }, which always ${later.length === 1 ? 'runs' : 'run, in order,'} in a later microtask, after the synchronous code finishes.`,
    };
  },
});

// ---------------------------------------------------------------- lazy, cold observables

type LazyStep = { kind: 'log'; label: string } | { kind: 'sub'; doubled: boolean };

const basicsLazy = generatedOutputs({
  family: 'ng-rxjs-basics-lazy',
  difficulty: 1,
  language: 'typescript',
  hints: ['An observable runs its producer once per subscription, and only then.'],
  count: 7,
  exclude: ['before\nproducer runs\n1\nafter', 'producer runs\n1\nproducer runs\n1'],
  params: (r) => {
    const values = r.sample([1, 2, 3, 4, 5, 6, 7], r.int(1, 2));
    const steps: LazyStep[] = [];
    const subs = r.int(1, 2);
    for (let i = 0; i < subs; i++) steps.push({ kind: 'sub', doubled: r.chance(0.5) });
    for (let k = r.int(1, 3); k > 0; k--)
      steps.splice(r.int(0, steps.length), 0, { kind: 'log', label: '' });
    let line = 0;
    for (const s of steps) if (s.kind === 'log') s.label = `step ${++line}`;
    return { values, steps, defineDoubled: r.chance(0.6) };
  },
  render: ({ values, steps, defineDoubled }) => {
    const usesDoubled = steps.some((s) => s.kind === 'sub' && s.doubled);
    const declareDoubled = usesDoubled || defineDoubled;
    const out: string[] = [];
    let runs = 0;
    for (const s of steps) {
      if (s.kind === 'log') out.push(s.label);
      else {
        runs++;
        out.push('producer runs', ...values.map((v) => String(s.doubled ? v * 2 : v)));
      }
    }
    const subs = steps.filter((s) => s.kind === 'sub');
    return {
      interesting: steps[0]!.kind === 'log' || subs.length > 1 || (declareDoubled && !usesDoubled),
      code: `import { ${declareDoubled ? 'map, ' : ''}Observable } from 'rxjs';

const numbers$ = new Observable<number>((subscriber) => {
  console.log('producer runs');
${values.map((v) => `  subscriber.next(${v});`).join('\n')}
  subscriber.complete();
});${declareDoubled ? '\nconst doubled$ = numbers$.pipe(map((n) => n * 2));' : ''}
${lines(
  steps.map((s) =>
    s.kind === 'log'
      ? `console.log('${s.label}');`
      : `${s.doubled ? 'doubled$' : 'numbers$'}.subscribe((n) => console.log(n));`,
  ),
)}`,
      output: lines(out),
      why: `Creating an observable${declareDoubled ? ' or piping it' : ''} runs nothing: the producer runs once per \`subscribe\`, here ${runs === 1 ? 'once' : 'twice'}, and emits synchronously during that call.${
        declareDoubled && usesDoubled
          ? ' Subscribing to `doubled$` subscribes to `numbers$` too, so it also starts its own run of the producer.'
          : declareDoubled
            ? ' Nobody subscribes to `doubled$`, so it never runs.'
            : ''
      }${subs.length > 1 ? ' The observable is cold: every subscriber gets its own run.' : ''}`,
    };
  },
});

// ---------------------------------------------------------------- unsubscribe, take, finalize

const basicsUnsubscribe = generatedOutputs({
  family: 'ng-rxjs-basics-unsubscribe',
  difficulty: 4,
  language: 'typescript',
  hints: ['Unsubscribing stops the stream without completing it; `take` completes it.'],
  count: 6,
  exclude: ['0\n1', '0\n1\n2\ndone', '0\n1\ncleanup'],
  params: (r) => ({
    period: r.pick([100, 120]),
    n: r.int(1, 4),
    take: r.chance(0.5),
    finalize: r.chance(0.6),
  }),
  render: ({ period, n, take, finalize }) => {
    const stop = period * n + period / 2;
    const imports = [...(finalize ? ['finalize'] : []), 'interval', ...(take ? ['take'] : [])];
    const ops = [
      ...(take ? [`take(${n})`] : []),
      ...(finalize ? ["finalize(() => console.log('cleanup'))"] : []),
    ];
    const handlers = (indent: string) =>
      `{\n${indent}  next: (n) => console.log(n),\n${indent}  complete: () => console.log('done'),\n${indent}});`;
    const source = ops.length
      ? `interval(${period})\n  .pipe(${ops.join(', ')})\n  .subscribe(${handlers('  ')}`
      : `interval(${period}).subscribe(${handlers('')}`;
    const values = Array.from({ length: n }, (_, i) => String(i));
    const times = values.map((_, i) => `\`${i}\` at ${period * (i + 1)} ms`);
    return {
      code: `import { ${imports.join(', ')} } from 'rxjs';

${take ? '' : 'const sub = '}${source}${take ? '' : `\nsetTimeout(() => sub.unsubscribe(), ${stop});`}`,
      output: lines([...values, ...(take ? ['done'] : []), ...(finalize ? ['cleanup'] : [])]),
      why: take
        ? `\`interval(${period})\` emits ${list(times)}; \`take(${n})\` then completes the stream, so \`done\` is logged, and unsubscribes from \`interval\`.${finalize ? ' `finalize` runs last, once the subscription is torn down.' : ''}`
        : `\`interval(${period})\` emits ${list(times)}. At ${stop} ms the subscription ends, before the next tick at ${period * (n + 1)} ms. Unsubscribing does not call \`complete\`, so \`done\` is never logged${finalize ? ', but `finalize` runs on unsubscribe too, so `cleanup` is' : ''}.`,
    };
  },
});

export const rxjsBasicsGenerated: readonly QuestionSource[] = [
  ...basicsLazy,
  ...basicsOperators,
  ...basicsSyncAsync,
  ...basicsLifecycle,
  ...basicsSubjects,
  ...basicsUnsubscribe,
];

// ================================================================ ng-rxjs-flattening

type Flatten = 'switchMap' | 'mergeMap' | 'concatMap' | 'exhaustMap';

const FLATTEN_RULE: Record<Flatten, string> = {
  switchMap: '`switchMap` cancels the running request whenever a new click arrives',
  mergeMap: '`mergeMap` runs every request at once and passes on responses as they finish',
  concatMap: '`concatMap` queues each click until the previous request has finished',
  exhaustMap: '`exhaustMap` ignores clicks while a request is still running',
};

interface Flight {
  readonly n: number;
  readonly finish: number;
}

/** Click times and request durations, simulated with each flattening operator. */
function flattenTimeline(op: Flatten, clicks: readonly number[], durations: readonly number[]) {
  const out: number[] = [];
  const notes: string[] = [];
  const events: number[] = [...clicks];
  let active: Flight[] = [];
  const queue: number[] = [];
  let next = 0;
  const start = (n: number, at: number) => {
    const finish = at + durations[n]!;
    active.push({ n, finish });
    events.push(finish);
    return finish;
  };
  for (;;) {
    const click = next < clicks.length ? clicks[next]! : Infinity;
    const first = active.reduce<Flight | undefined>(
      (a, f) => (a === undefined || f.finish < a.finish ? f : a),
      undefined,
    );
    const finish = first?.finish ?? Infinity;
    if (click === Infinity && finish === Infinity) break;
    if (click < finish) {
      const n = next++;
      if (op === 'switchMap' && active.length) {
        const old = active[0]!.n;
        active = [];
        const f = start(n, click);
        notes.push(
          `at ${click} ms click ${n} cancels request ${old} and starts request ${n} (done at ${f} ms)`,
        );
      } else if (op === 'exhaustMap' && active.length) {
        notes.push(
          `at ${click} ms click ${n} is ignored: request ${active[0]!.n} is still running`,
        );
      } else if (op === 'concatMap' && active.length) {
        queue.push(n);
        notes.push(`at ${click} ms click ${n} waits for request ${active[0]!.n}`);
      } else {
        const f = start(n, click);
        notes.push(`at ${click} ms request ${n} starts (done at ${f} ms)`);
      }
    } else {
      active = active.filter((f) => f !== first);
      out.push(first!.n);
      const queued = queue.shift();
      if (queued !== undefined) {
        const f = start(queued, finish);
        notes.push(
          `at ${finish} ms response ${first!.n} arrives and request ${queued} starts (done at ${f} ms)`,
        );
      } else notes.push(`at ${finish} ms response ${first!.n} arrives`);
    }
  }
  return { out, notes, events };
}

const flatteningTiming = generatedOutputs({
  family: 'ng-rxjs-flattening-timing',
  difficulty: 3,
  language: 'typescript',
  hints: [
    'Work out when each click happens and when each request would finish, then apply the operator’s rule.',
  ],
  count: 8,
  exclude: ['response 1', 'response 1\nresponse 0', 'response 0\nresponse 1', 'response 0'],
  params: (r) => {
    // Requests finish halfway between clicks, so no response is close to a click.
    const gap = r.pick([100, 120]);
    const durations = Array.from(
      { length: r.int(3, 4) },
      () => gap * r.int(0, 2) + (gap === 120 ? r.pick([50, 60, 70]) : 50),
    );
    return {
      op: r.pick<Flatten>(['switchMap', 'mergeMap', 'concatMap', 'exhaustMap']),
      gap,
      durations,
    };
  },
  render: ({ op, gap, durations }) => {
    const clicks = durations.map((_, i) => i * gap);
    const { out, notes, events } = flattenTimeline(op, clicks, durations);
    // A request still running at the next click is the point; events must be far apart for real timers.
    const overlap = durations.slice(0, -1).some((d) => d > gap);
    return {
      interesting: overlap && spaced(events) && out.length > 0,
      code: `import { map, ${op}, take, timer } from 'rxjs';

const clicks$ = timer(0, ${gap}).pipe(take(${durations.length})); // clicks ${list(clicks.map((_, i) => String(i)))}
const durations = [${durations.join(', ')}];
const request = (n: number) => timer(durations[n]).pipe(map(() => 'response ' + n));

clicks$.pipe(${op}((n) => request(n))).subscribe((r) => console.log(r));`,
      output: lines(out.map((n) => `response ${n}`)),
      why: `Clicks come at ${list(clicks.map((t) => `${t} ms`))}, and ${FLATTEN_RULE[op]}. Step by step: ${notes.join('; ')}.`,
    };
  },
});

const flatteningConcurrency = generatedOutputs({
  family: 'ng-rxjs-flattening-concurrency',
  difficulty: 4,
  language: 'typescript',
  hints: [
    'The second argument of `mergeMap` limits how many inner observables run at once; the rest wait in order.',
  ],
  count: 8,
  exclude: ['60\n20', '40\n20\n200', '20'],
  params: (r) => {
    const values = r.sample([50, 100, 150, 200, 300, 400], r.int(3, 4));
    return { values, limit: r.chance(0.15) ? 1 : r.int(2, values.length - 1) };
  },
  render: ({ values, limit }) => {
    const running: { ms: number; finish: number }[] = [];
    const finishes: number[] = [];
    const notes: string[] = [];
    const out: number[] = [];
    let i = 0;
    let now = 0;
    const startUntilFull = () => {
      const started: number[] = [];
      while (i < values.length && running.length < limit) {
        const ms = values[i++]!;
        running.push({ ms, finish: now + ms });
        finishes.push(now + ms);
        started.push(ms);
      }
      return started;
    };
    const first = startUntilFull();
    notes.push(`${list(first.map(String))} ${first.length === 1 ? 'starts' : 'start'} at 0 ms`);
    while (running.length) {
      running.sort((a, b) => a.finish - b.finish);
      const done = running.shift()!;
      now = done.finish;
      out.push(done.ms);
      const started = startUntilFull();
      notes.push(
        `at ${now} ms \`${done.ms}\` is emitted${started.length ? ` and \`${started[0]}\` starts (done at ${now + started[0]!} ms)` : ''}`,
      );
    }
    const sorted = [...values].sort((a, b) => a - b);
    return {
      interesting:
        spaced(finishes) &&
        out.join() !== sorted.join() &&
        (limit === 1 || out.join() !== values.join()),
      code: `import { map, mergeMap, of, timer } from 'rxjs';

of(${values.join(', ')})
  .pipe(mergeMap((ms) => timer(ms).pipe(map(() => ms)), ${limit}))
  .subscribe((ms) => console.log(ms));`,
      output: lines(out.map(String)),
      why: `${limit === 1 ? 'With a limit of 1, `mergeMap` behaves like `concatMap`: each timer waits for the previous one. ' : `At most ${limit} timers run at once; the next value starts when a slot frees up. `}Step by step: ${notes.join('; ')}.`,
    };
  },
});

// ---------------------------------------------------------------- subject-driven traces

type Trace =
  | { kind: 'click'; key: string }
  | { kind: 'next'; key: string; value: string }
  | { kind: 'complete'; key: string };

/** Simulates `clicks.pipe(op((k) => sources[k]))` with hot subjects as the inner sources. */
function traceFlatten(op: Flatten, script: readonly Trace[]) {
  const out: string[] = [];
  const notes: string[] = [];
  const completed = new Set<string>();
  let active: string[] = [];
  const queue: string[] = [];
  const subscribe = (key: string): string => {
    if (completed.has(key)) {
      // A completed subject completes new subscribers at once.
      return `subscribes to \`${key}\`, which has already completed`;
    }
    active.push(key);
    return `subscribes to \`${key}\``;
  };
  const drain = () => {
    while (op === 'concatMap' && active.length === 0 && queue.length) {
      const key = queue.shift()!;
      notes.push(`\`concatMap\` now ${subscribe(key)}`);
    }
  };
  for (const s of script) {
    if (s.kind === 'click') {
      if (op === 'switchMap') {
        const old = active[0];
        active = [];
        notes.push(
          `click \`${s.key}\`: \`switchMap\` ${old ? `drops \`${old}\` and ` : ''}${subscribe(s.key)}`,
        );
      } else if (op === 'exhaustMap' && active.length) {
        notes.push(`click \`${s.key}\` is ignored while \`${active[0]}\` is active`);
      } else if (op === 'concatMap' && active.length) {
        queue.push(s.key);
        notes.push(`click \`${s.key}\` waits until \`${active[0]}\` completes`);
      } else notes.push(`click \`${s.key}\`: \`${op}\` ${subscribe(s.key)}`);
    } else if (s.kind === 'next') {
      if (active.includes(s.key)) {
        out.push(s.value);
        notes.push(`\`${s.value}\` is passed on`);
      } else notes.push(`\`${s.value}\` is lost (nobody is subscribed to \`${s.key}\`)`);
    } else {
      completed.add(s.key);
      const was = active.includes(s.key);
      active = active.filter((k) => k !== s.key);
      if (was) notes.push(`\`${s.key}\` completes`);
      drain();
    }
  }
  return { out, notes };
}

const flatteningTraces = generatedOutputs({
  family: 'ng-rxjs-flattening-traces',
  difficulty: 5,
  language: 'typescript',
  hints: [
    'Track which inner subject the operator is subscribed to at each line; a subject does not replay values sent before that.',
  ],
  count: 10,
  exclude: ['a\nc', 'b\nc', 'a0\na1\nb0\nb1'],
  params: (r) => {
    const op = r.pick<Flatten>(['switchMap', 'mergeMap', 'concatMap', 'exhaustMap']);
    const script: Trace[] = [{ kind: 'click', key: 'a' }];
    const counters: Record<string, number> = { a: 0, b: 0 };
    const done = new Set<string>();
    let clickedB = false;
    const length = r.int(6, 8);
    for (let tries = 0; script.length < length; tries++) {
      if (tries > 60) return undefined;
      const roll = r.int(0, 5);
      if (roll <= 2) {
        const key = clickedB ? r.pick(['a', 'b']) : 'a';
        if (done.has(key)) continue;
        script.push({ kind: 'next', key, value: `${key}${++counters[key]!}` });
      } else if (roll === 3 && !clickedB) {
        clickedB = true;
        script.push({ kind: 'click', key: 'b' });
      } else if (roll === 4) {
        const key = clickedB ? r.pick(['a', 'b']) : 'a';
        if (done.has(key) || counters[key] === 0) continue;
        done.add(key);
        script.push({ kind: 'complete', key });
      }
    }
    // Click b while a is still running: that is where the four operators differ.
    const clickB = script.findIndex((s) => s.kind === 'click' && s.key === 'b');
    const aDone = script.findIndex((s) => s.kind === 'complete' && s.key === 'a');
    if (clickB < 0 || (aDone >= 0 && aDone < clickB)) return undefined;
    if (!script.slice(clickB).some((s) => s.kind === 'next' && s.key === 'a')) return undefined;
    if (!script.slice(clickB).some((s) => s.kind === 'next' && s.key === 'b')) return undefined;
    return { op, script };
  },
  render: ({ op, script }) => {
    const { out, notes } = traceFlatten(op, script);
    const stmt = (s: Trace) =>
      s.kind === 'click'
        ? `clicks.next('${s.key}');`
        : s.kind === 'next'
          ? `${s.key}.next('${s.value}');`
          : `${s.key}.complete();`;
    return {
      interesting: out.length > 0,
      code: `import { Subject, ${op} } from 'rxjs';

const a = new Subject<string>();
const b = new Subject<string>();
const sources = { a, b };
const clicks = new Subject<'a' | 'b'>();
clicks.pipe(${op}((k) => sources[k])).subscribe((v) => console.log(v));

${lines(script.map(stmt))}`,
      output: lines(out),
      why: `Step by step: ${notes.join('; ')}.`,
    };
  },
});

export const rxjsFlatteningGenerated: readonly QuestionSource[] = [
  ...flatteningTiming,
  ...flatteningConcurrency,
  ...flatteningTraces,
];

// ================================================================ ng-rxjs-search

const TERMS = ['ng', 'rx', 'ts', 'nx', 'npm', 'css'] as const;

const searchDistinct = generatedOutputs({
  family: 'ng-rxjs-search-distinct',
  difficulty: 2,
  language: 'typescript',
  hints: ['`distinctUntilChanged` compares each value with the previous one using `===`.'],
  count: 8,
  exclude: ['ng\nrx\nng', 'ng\nng', 'ng'],
  params: (r) => {
    const words = r.sample(TERMS, 2);
    const normalize = r.chance(0.45);
    const terms = Array.from({ length: r.int(4, 6) }, () => {
      const w = r.pick(words);
      if (!normalize || r.chance(0.5)) return w;
      return r.chance(0.5) ? w.toUpperCase() : ` ${w}`;
    });
    return { terms, normalize };
  },
  render: ({ terms, normalize }) => {
    const values = normalize ? terms.map((q) => q.trim().toLowerCase()) : terms;
    const out = values.filter((q, i) => i === 0 || q !== values[i - 1]);
    const dropped = values.length - out.length;
    const repeatLater = out.some((q, i) => out.indexOf(q) < i);
    const changed = terms.some((t, i) => t !== values[i]);
    return {
      interesting: dropped > 0 && (repeatLater || (normalize && changed)),
      code: `import { distinctUntilChanged, ${normalize ? 'map, ' : ''}of } from 'rxjs';

of(${terms.map((t) => `'${t}'`).join(', ')})
  .pipe(${normalize ? '\n    map((q) => q.trim().toLowerCase()),\n    distinctUntilChanged(),\n  ' : 'distinctUntilChanged()'})
  .subscribe((q) => console.log(q));`,
      output: lines(out),
      why: `${normalize ? `\`map\` normalizes the terms first, giving ${list(values.map(code))}. ` : ''}Only a value equal to the one right before it is dropped (${dropped} here)${repeatLater ? '; a term that comes back after a different one passes again' : ''}.`,
    };
  },
});

const searchMinLength = generatedOutputs({
  family: 'ng-rxjs-search-min-length',
  difficulty: 3,
  language: 'typescript',
  hints: ['Each operator only sees what the operators before it let through.'],
  count: 7,
  exclude: ['ang', 'ang\nang'],
  params: (r) => {
    const long = r.sample(['ang', 'rxjs', 'node', 'vite', 'form'], 2);
    const short = r.sample(['a', 'an', 'rx', 'no', 'vi', 'f'], 2);
    const terms = Array.from({ length: r.int(4, 6) }, () =>
      r.chance(0.55) ? r.pick(long) : r.pick(short),
    );
    return { terms, min: 3, filterFirst: r.chance(0.5) };
  },
  render: ({ terms, min, filterFirst }) => {
    const distinct = (xs: readonly string[]) => xs.filter((q, i) => i === 0 || q !== xs[i - 1]);
    const long = (xs: readonly string[]) => xs.filter((q) => q.length >= min);
    const out = filterFirst ? distinct(long(terms)) : long(distinct(terms));
    const other = filterFirst ? long(distinct(terms)) : distinct(long(terms));
    const ops = filterFirst
      ? [`filter((q) => q.length >= ${min})`, 'distinctUntilChanged()']
      : ['distinctUntilChanged()', `filter((q) => q.length >= ${min})`];
    const middle = filterFirst ? long(terms) : distinct(terms);
    return {
      // The order must matter, and something must be sent.
      interesting: out.join() !== other.join() && out.length > 0,
      code: `import { distinctUntilChanged, filter, of } from 'rxjs';

of(${terms.map((t) => `'${t}'`).join(', ')})
  .pipe(
    ${ops.join(',\n    ')},
  )
  .subscribe((q) => console.log(q));`,
      output: lines(out),
      why: filterFirst
        ? `\`filter\` runs first and removes the short terms, leaving ${list(middle.map(code))}; \`distinctUntilChanged\` then drops a term equal to the one right before it, so ${out.length === 1 ? 'one search is' : `${out.length} searches are`} sent.`
        : `\`distinctUntilChanged\` runs first and sees all the terms, so it passes ${list(middle.map(code))}; \`filter\` then removes the short ones. Because the short terms separated the duplicates, the same search can be sent more than once: ${list(out.map(code))}.`,
    };
  },
});

type CatchMode = 'outside' | 'inside' | 'empty';

const searchCatch = generatedOutputs({
  family: 'ng-rxjs-search-catch',
  difficulty: 4,
  language: 'typescript',
  hints: [
    'An error that reaches the outer stream ends it; one caught on the inner observable ends only that search.',
  ],
  count: 8,
  exclude: ['results ng\nerror 500', 'results ng\nerror 500\nresults rx', 'results ng\nresults rx'],
  params: (r) => {
    const good = r.sample(['ng', 'rx', 'ts', 'css', 'nx'], 3);
    const terms = [...good];
    terms.splice(r.int(0, 2), 0, 'bad');
    return {
      terms: terms.slice(0, r.int(3, 4)),
      mode: r.pick<CatchMode>(['outside', 'inside', 'empty']),
      status: r.pick(['500', '503', '404', '429']),
    };
  },
  render: ({ terms, mode, status }) => {
    const out: string[] = [];
    let ended = false;
    for (const q of terms) {
      if (ended) break;
      if (q !== 'bad') out.push(`results ${q}`);
      else if (mode === 'empty') continue;
      else {
        out.push(`error ${status}`);
        if (mode === 'outside') ended = true;
      }
    }
    const after = terms.slice(terms.indexOf('bad') + 1);
    const inner =
      mode === 'inside'
        ? `search(q).pipe(catchError((e: Error) => of('error ' + e.message)))`
        : mode === 'empty'
          ? 'search(q).pipe(catchError(() => EMPTY))'
          : 'search(q)';
    const pipe =
      mode === 'outside'
        ? `switchMap((q) => ${inner}),\n    catchError((e: Error) => of('error ' + e.message)),`
        : `switchMap((q) => ${inner}),`;
    const imports =
      mode === 'empty'
        ? 'EMPTY, Subject, catchError, of, switchMap, throwError'
        : 'Subject, catchError, of, switchMap, throwError';
    return {
      interesting: after.length > 0,
      code: `import { ${imports} } from 'rxjs';

const search = (q: string) =>
  q === 'bad' ? throwError(() => new Error('${status}')) : of('results ' + q);

const terms = new Subject<string>();
terms
  .pipe(
    ${pipe}
  )
  .subscribe((r) => console.log(r));

${lines(terms.map((t) => `terms.next('${t}');`))}`,
      output: lines(out),
      why:
        mode === 'outside'
          ? `The error escapes \`switchMap\` and ends the outer stream. \`catchError\` replaces it with one value and completes, so ${list(after.map(code))} ${after.length === 1 ? 'is' : 'are'} never searched.`
          : mode === 'inside'
            ? `The error is caught on the inner observable, so only the \`bad\` search fails (it shows \`error ${status}\`); the outer stream stays alive and ${list(after.map(code))} ${after.length === 1 ? 'is' : 'are'} still searched.`
            : `\`EMPTY\` completes without a value, so the failed search shows nothing, and the outer stream keeps going: ${list(after.map(code))} ${after.length === 1 ? 'is' : 'are'} still searched.`,
    };
  },
});

const PROGRESSIONS = [
  ['a', 'an', 'ang', 'angu', 'angul'],
  ['s', 'si', 'sig', 'sign', 'signal'],
  ['p', 'pi', 'pip', 'pipe', 'pipes'],
  ['f', 'fo', 'for', 'form', 'forms'],
  ['v', 'vi', 'vit', 'vite', 'vitest'],
] as const;

const searchDebounce = generatedOutputs({
  family: 'ng-rxjs-search-debounce',
  difficulty: 3,
  language: 'typescript',
  hints: ['`debounceTime` emits a value only after the given time passes without a newer value.'],
  count: 8,
  exclude: ['ang', 'a\nab', 'ng'],
  params: (r) => {
    const words = r.pick(PROGRESSIONS);
    const groupCount = r.int(2, 4);
    let t = 0;
    const groups: { at: number; terms: string[] }[] = [];
    let w = 0;
    for (let g = 0; g < groupCount; g++) {
      const size = r.int(1, 2);
      const terms: string[] = [];
      for (let k = 0; k < size; k++) {
        if (w >= words.length) return undefined;
        terms.push(words[w++]!);
      }
      groups.push({ at: t, terms });
      t += r.pick([50, 100, 200, 250]);
    }
    return { groups, wait: r.pick([100, 150]) };
  },
  render: ({ groups, wait }) => {
    const out: string[] = [];
    const notes: string[] = [];
    const times: number[] = [];
    groups.forEach((g, i) => {
      const due = g.at + wait;
      const next = groups[i + 1];
      const last = g.terms[g.terms.length - 1]!;
      times.push(g.at, due);
      if (next && next.at < due) {
        notes.push(
          `\`${last}\` (at ${g.at} ms) would be emitted at ${due} ms, but a newer term arrives at ${next.at} ms`,
        );
      } else {
        out.push(last);
        notes.push(
          `\`${last}\` is emitted at ${due} ms${g.terms.length > 1 ? ` (it replaced ${list(g.terms.slice(0, -1).map(code))} in the same instant)` : ''}`,
        );
      }
    });
    const stmt = (terms: readonly string[]) => terms.map((q) => `terms.next('${q}');`);
    const body = groups.map((g) =>
      g.at === 0
        ? lines(stmt(g.terms))
        : g.terms.length === 1
          ? `setTimeout(() => terms.next('${g.terms[0]}'), ${g.at});`
          : `setTimeout(() => {\n${stmt(g.terms)
              .map((s) => `  ${s}`)
              .join('\n')}\n}, ${g.at});`,
    );
    return {
      // A dropped group is the lesson; due times must stay clear of later terms for real timers.
      interesting: out.length < groups.length && spaced(times),
      code: `import { Subject, debounceTime } from 'rxjs';

const terms = new Subject<string>();
terms.pipe(debounceTime(${wait})).subscribe((q) => console.log(q));

${lines(body)}`,
      output: lines(out),
      why: `Each term restarts the ${wait} ms wait. ${capitalize(notes.join('; '))}.`,
    };
  },
});

export const rxjsSearchGenerated: readonly QuestionSource[] = [
  ...searchDistinct,
  ...searchDebounce,
  ...searchMinLength,
  ...searchCatch,
];

// ================================================================ ng-rxjs-combining

const PAIRS = [
  { a: 'page', b: 'sort', as: [1, 2, 3, 4], bs: ['name', 'price', 'date', 'rating'] },
  { a: 'size', b: 'color', as: [36, 38, 40, 42], bs: ['red', 'blue', 'black', 'white'] },
  { a: 'year', b: 'tag', as: [2023, 2024, 2025, 2026], bs: ['ng', 'rx', 'ts', 'css'] },
] as const;

const combiningLatest = generatedOutputs({
  family: 'ng-rxjs-combining-combine-latest',
  difficulty: 3,
  language: 'typescript',
  hints: [
    '`combineLatest` emits once every input has a value, then again whenever any input emits.',
  ],
  count: 8,
  exclude: ['page 1 by name\npage 2 by name\npage 2 by price', '2a\n2b', 'done'],
  params: (r) => {
    const pair = r.pick(PAIRS);
    const as = r.sample(pair.as, 4);
    const bs = r.sample(pair.bs, 4);
    const steps: { which: 'a' | 'b'; value: string | number }[] = [];
    let ai = 1;
    let bi = 1;
    for (let k = r.int(2, 4); k > 0; k--) {
      steps.push(
        r.chance(0.5) ? { which: 'a', value: as[ai++ % 4]! } : { which: 'b', value: bs[bi++ % 4]! },
      );
    }
    return { pair, a0: as[0]!, b0: bs[0]!, plain: r.chance(0.4), steps };
  },
  render: ({ pair, a0, b0, plain, steps }) => {
    let a: string | number = a0;
    let b: string | number | undefined = plain ? undefined : b0;
    const out: string[] = [];
    const show = () => `${pair.a} ${a} ${pair.b} ${b}`;
    if (b !== undefined) out.push(show());
    let silent = 0;
    for (const s of steps) {
      if (s.which === 'a') a = s.value;
      else b = s.value;
      if (b === undefined) silent++;
      else out.push(show());
    }
    const q = (v: string | number) => (typeof v === 'string' ? `'${v}'` : String(v));
    return {
      interesting: out.length > 0,
      code: `import { BehaviorSubject, combineLatest${plain ? ', Subject' : ''} } from 'rxjs';

const ${pair.a}$ = new BehaviorSubject(${q(a0)});
const ${pair.b}$ = ${plain ? `new Subject<${typeof b0 === 'string' ? 'string' : 'number'}>()` : `new BehaviorSubject(${q(b0)})`};
combineLatest([${pair.a}$, ${pair.b}$]).subscribe(([a, b]) => console.log('${pair.a} ' + a + ' ${pair.b} ' + b));

${lines(steps.map((s) => `${s.which === 'a' ? pair.a : pair.b}$.next(${q(s.value)});`))}`,
      output: lines(out),
      why: plain
        ? `\`${pair.b}$\` is a plain \`Subject\` with no value at first, so nothing is emitted until it gets one${silent ? ` (${silent === 1 ? 'a change' : `${silent} changes`} of \`${pair.a}$\` before that only ${silent === 1 ? 'updates' : 'update'} its latest value)` : ''}. From then on every \`next\` on either input emits a pair with the latest value of the other.`
        : `Both inputs are \`BehaviorSubject\`s, so \`combineLatest\` emits right away, then once for every \`next\` on either input, with the latest value of the other: ${out.length} lines.`,
    };
  },
});

const combiningWithLatest = generatedOutputs({
  family: 'ng-rxjs-combining-with-latest',
  difficulty: 4,
  language: 'typescript',
  hints: [
    '`withLatestFrom` emits only when the source emits; `combineLatest` emits when any input does.',
  ],
  count: 8,
  exclude: ['save ada\ndelete bob', 'b ada', 'save ada\nsave bob\ndelete bob'],
  params: (r) => {
    const users = r.sample(['ada', 'bob', 'eve', 'kim', 'lin'], 3);
    const actions = r.sample(['save', 'delete', 'open', 'share', 'print'], 3);
    const steps: { kind: 'click' | 'user'; value: string }[] = [];
    let ui = 1;
    let ai = 0;
    for (let k = r.int(3, 4); k > 0; k--) {
      if (r.chance(0.55) && ai < actions.length)
        steps.push({ kind: 'click', value: actions[ai++]! });
      else if (ui < users.length) steps.push({ kind: 'user', value: users[ui++]! });
    }
    return {
      steps,
      first: users[0]!,
      behavior: r.chance(0.6),
      combine: r.chance(0.4),
    };
  },
  render: ({ steps, first, behavior, combine }) => {
    let user: string | undefined = behavior ? first : undefined;
    let click: string | undefined;
    const out: string[] = [];
    const notes: string[] = [];
    for (const s of steps) {
      if (s.kind === 'user') {
        user = s.value;
        if (combine && click !== undefined) {
          out.push(`${click} ${user}`);
          notes.push(`\`user\` → '${s.value}' emits again with the latest click, '${click}'`);
        } else notes.push(`\`user\` → '${s.value}' emits nothing`);
      } else {
        click = s.value;
        if (user === undefined)
          notes.push(
            combine
              ? `'${s.value}' is stored, but \`user\` has no value yet`
              : `'${s.value}' is dropped: \`user\` has no value yet`,
          );
        else {
          out.push(`${click} ${user}`);
          notes.push(`'${s.value}' pairs with '${user}'`);
        }
      }
    }
    const op = combine ? 'combineLatest' : 'withLatestFrom';
    const imports = [...(behavior ? ['BehaviorSubject'] : []), 'Subject', op];
    const pipe = combine ? 'combineLatest([clicks, user])' : 'clicks.pipe(withLatestFrom(user))';
    const stmts = steps.map((s) =>
      s.kind === 'click' ? `clicks.next('${s.value}');` : `user.next('${s.value}');`,
    );
    return {
      interesting:
        out.length > 0 &&
        steps.some((s) => s.kind === 'user') &&
        steps.some((s) => s.kind === 'click'),
      code: `import { ${imports.join(', ')} } from 'rxjs';

const clicks = new Subject<string>();
const user = ${behavior ? `new BehaviorSubject('${first}')` : 'new Subject<string>()'};
${pipe}.subscribe(([c, u]) => console.log(c + ' ' + u));

${lines(stmts)}`,
      output: lines(out),
      why: `${combine ? '`combineLatest` emits whenever either input emits, once both have a value' : '`withLatestFrom` emits only on a click, pairing it with the latest `user` value'}${behavior ? ` (\`user\` starts as '${first}')` : ' (`user` is a plain `Subject`, so it starts without a value)'}. Step by step: ${notes.join('; ')}.`,
    };
  },
});

type JoinSource =
  | { kind: 'of'; values: readonly string[] }
  | { kind: 'fail'; message: string }
  | { kind: 'fallback'; message: string; value: string }
  | { kind: 'empty' };

const combiningForkJoin = generatedOutputs({
  family: 'ng-rxjs-combining-fork-join',
  difficulty: 3,
  language: 'typescript',
  hints: [
    '`forkJoin` waits for every source to complete and emits once, with the last value of each.',
  ],
  count: 8,
  exclude: ['3 x', 'error 404', 'user none'],
  params: (r) => {
    const sources: JoinSource[] = Array.from({ length: r.int(2, 3) }, () => {
      const roll = r.int(0, 9);
      return roll < 5
        ? {
            kind: 'of',
            values: r
              .pick([
                ['a', 'b', 'c'],
                ['x', 'y', 'z'],
                ['user', 'admin', 'guest'],
                ['1', '2', '3'],
              ])
              .slice(r.int(0, 1), r.int(2, 3)),
          }
        : roll < 7
          ? {
              kind: 'fallback',
              message: r.pick(['404', '500']),
              value: r.pick(['none', 'empty', 'n/a']),
            }
          : roll < 9
            ? { kind: 'fail', message: r.pick(['404', '500', '403']) }
            : { kind: 'empty' };
    });
    if (!sources.some((s) => s.kind === 'of')) return undefined;
    return sources;
  },
  render: (sources) => {
    const bad = sources.find((s) => s.kind === 'fail' || s.kind === 'empty');
    const last = sources.map((s) =>
      s.kind === 'of' ? s.values[s.values.length - 1]! : s.kind === 'fallback' ? s.value : '',
    );
    const output = !bad
      ? `${last.join(' ')}\ndone`
      : bad.kind === 'empty'
        ? 'done'
        : `error ${bad.message}`;
    const used = new Set(sources.map((s) => s.kind));
    const imports = [
      ...(used.has('empty') ? ['EMPTY'] : []),
      ...(used.has('fallback') ? ['catchError'] : []),
      'forkJoin',
      ...(used.has('of') || used.has('fallback') ? ['of'] : []),
      ...(used.has('fail') || used.has('fallback') ? ['throwError'] : []),
    ];
    const src = (s: JoinSource) =>
      s.kind === 'of'
        ? `of(${s.values.map((v) => `'${v}'`).join(', ')})`
        : s.kind === 'fail'
          ? `throwError(() => new Error('${s.message}'))`
          : s.kind === 'fallback'
            ? `throwError(() => new Error('${s.message}')).pipe(catchError(() => of('${s.value}')))`
            : 'EMPTY';
    const multi = sources.some((s) => s.kind === 'of' && s.values.length > 1);
    const fallbacks = sources.filter((s) => s.kind === 'fallback');
    return {
      interesting: multi || fallbacks.length > 0 || bad !== undefined,
      code: `import { ${imports.join(', ')} } from 'rxjs';

forkJoin([
${sources.map((s) => `  ${src(s)},`).join('\n')}
]).subscribe({
  next: (values) => console.log(values.join(' ')),
  error: (e: Error) => console.log('error ' + e.message),
  complete: () => console.log('done'),
});`,
      output,
      why: !bad
        ? `Every source completes, so \`forkJoin\` emits once with the last value of each (${list(last.map(code))})${multi ? ', ignoring earlier values' : ''}, then completes.${fallbacks.length ? ' `catchError` turned the failed request into a fallback value, so it counts as a success.' : ''}`
        : bad.kind === 'empty'
          ? '`EMPTY` completes without a value, so there is nothing to combine: `forkJoin` completes right away without emitting.'
          : `The sources are subscribed in order, and the first error from \`throwError\` reaches \`forkJoin\` before anything is emitted, so it fails at once and the other results are lost.${fallbacks.length ? ' Only errors caught on their own source become fallback values.' : ''}`,
    };
  },
});

const combiningGlitch = generatedOutputs({
  family: 'ng-rxjs-combining-glitch',
  difficulty: 5,
  language: 'typescript',
  hints: [
    'Each input of `combineLatest` is its own subscription, and a subject notifies its subscribers one after another.',
  ],
  count: 7,
  exclude: ['1 10\n2 10\n2 20', '2\n6\n10'],
  params: (r) => {
    const values = r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], 3);
    return {
      start: values[0]!,
      nexts: values.slice(1, 1 + r.int(1, 2)),
      map: r.pick(maps(r.pick([2, 3, 10, 100]))),
      derivedFirst: r.chance(0.4),
      names: r.pick([
        ['price', 'tax'],
        ['count', 'total'],
        ['width', 'area'],
        ['level', 'score'],
      ] as const),
    };
  },
  render: ({ start, nexts, map: m, derivedFirst, names }) => {
    const [src, derived] = names;
    let v = start;
    const pair = (x: number, d: number) => (derivedFirst ? `${d} ${x}` : `${x} ${d}`);
    const out = [pair(v, m.fn(v))];
    const notes: string[] = [];
    for (const n of nexts) {
      const old = v;
      v = n;
      if (derivedFirst) {
        out.push(pair(old, m.fn(v)), pair(v, m.fn(v)));
        notes.push(
          `\`next(${n})\` first updates \`${derived}\` (to ${m.fn(v)}) while the other input still holds ${old}, then \`${src}\` itself`,
        );
      } else {
        out.push(pair(v, m.fn(old)), pair(v, m.fn(v)));
        notes.push(
          `\`next(${n})\` first reaches the \`${src}\` input while \`${derived}\` still holds ${m.fn(old)}, then \`${derived}\` updates to ${m.fn(v)}`,
        );
      }
    }
    const inputs = derivedFirst ? `${derived}, ${src}` : `${src}, ${derived}`;
    return {
      code: `import { BehaviorSubject, combineLatest, map } from 'rxjs';

const ${src} = new BehaviorSubject(${start});
const ${derived} = ${src}.pipe(map((n) => ${m.code}));
combineLatest([${inputs}]).subscribe(([x, y]) => console.log(x + ' ' + y));

${lines(nexts.map((n) => `${src}.next(${n});`))}`,
      output: lines(out),
      why: `\`combineLatest\` subscribes to its inputs in order, so \`${src}\` notifies the ${derivedFirst ? `\`${derived}\` input (through \`map\`)` : 'direct input'} first. It emits once at the start (${out[0]}), then twice per change: ${notes.join('; ')}. The in-between pair${nexts.length > 1 ? 's are' : ' is'} inconsistent; computed signals do not have this glitch.`,
    };
  },
});

const combiningStartWith = generatedOutputs({
  family: 'ng-rxjs-combining-start-with',
  difficulty: 1,
  language: 'typescript',
  hints: [
    '`startWith` puts values in front of what reaches it, and operators after it see them too.',
  ],
  count: 7,
  exclude: ['loading\ndata', 'all\nactive'],
  params: (r) => ({
    values: r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], r.int(2, 3)),
    initial: r.pick([0, 1, 10]),
    map: r.pick(maps(r.int(2, 5))),
    startFirst: r.chance(0.5),
  }),
  render: ({ values, initial, map: m, startFirst }) => {
    const out = startFirst ? [initial, ...values].map(m.fn) : [initial, ...values.map(m.fn)];
    const ops = startFirst
      ? [`startWith(${initial})`, `map((n) => ${m.code})`]
      : [`map((n) => ${m.code})`, `startWith(${initial})`];
    return {
      interesting: m.fn(initial) !== initial,
      code: `import { map, of, startWith } from 'rxjs';

of(${values.join(', ')})
  .pipe(${ops.join(', ')})
  .subscribe((n) => console.log(n));`,
      output: lines(out.map(String)),
      why: startFirst
        ? `\`startWith(${initial})\` comes before \`map\`, so the start value is mapped like the others: ${initial} ${m.sign} = ${m.fn(initial)}, followed by ${list(values.slice().map((v) => String(m.fn(v))))}.`
        : `\`startWith(${initial})\` comes after \`map\`, so ${initial} is emitted first exactly as it is; only the source values are mapped (${m.sign}): ${list(values.map((v) => String(m.fn(v))))}.`,
    };
  },
});

export const rxjsCombiningGenerated: readonly QuestionSource[] = [
  ...combiningStartWith,
  ...combiningLatest,
  ...combiningForkJoin,
  ...combiningWithLatest,
  ...combiningGlitch,
];
