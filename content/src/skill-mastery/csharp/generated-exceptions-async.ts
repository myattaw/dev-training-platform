import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs } from '../generated';

/**
 * Generated versions of the exception and async output questions (see
 * ../generated.ts). Each `render` simulates the control flow (which catch
 * clause matches, when `finally` and `Dispose` run, the two passes of
 * exception filters, where an async method first suspends) and builds the
 * explanation from the same steps; the build runs every program with the real
 * .NET runtime and fails on any difference.
 */

const list = (items: readonly (string | number)[]): string =>
  items.length <= 1
    ? String(items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const indent = (lines: readonly string[], by = 4): string[] =>
  lines.map((l) => (l ? `${' '.repeat(by)}${l}` : l));
/** Gives a template's ids their own prefix, so two templates can share a family. */
const prefixed = (prefix: string) => (q: QuestionSource) => ({
  ...q,
  id: q.id.replace('-gen-', `-gen-${prefix}`),
});

// ---------------------------------------------------------------- cs-exceptions

interface Failure {
  readonly setup: string;
  readonly statement: string;
  /** The exception thrown, or undefined when the statement prints `value`. */
  readonly thrown?: string;
  readonly value?: string;
  readonly what: string;
}

function failure(kind: 'index' | 'divide' | 'parse', fails: boolean, v: number): Failure {
  if (kind === 'index') {
    const i = fails ? 3 : v % 3;
    return {
      setup: 'int[] data = [4, 8, 15];',
      statement: `Console.WriteLine(data[${i}]);`,
      ...(fails ? { thrown: 'IndexOutOfRangeException' } : { value: String([4, 8, 15][i]) }),
      what: fails ? '`data[3]` is past the end of a 3-element array' : `\`data[${i}]\` is valid`,
    };
  }
  if (kind === 'divide') {
    const d = fails ? 0 : v;
    return {
      setup: `int parts = ${d};`,
      statement: 'Console.WriteLine(60 / parts);',
      ...(fails ? { thrown: 'DivideByZeroException' } : { value: String(Math.trunc(60 / d)) }),
      what: fails ? 'integer division by zero throws' : `60 / ${d} is fine`,
    };
  }
  const text = fails ? `${v}x` : String(v);
  return {
    setup: `string input = "${text}";`,
    statement: 'Console.WriteLine(int.Parse(input));',
    ...(fails ? { thrown: 'FormatException' } : { value: String(v) }),
    what: fails ? `\`"${text}"\` is not a whole number` : `\`"${text}"\` parses`,
  };
}

/** Exception type → its base types that a catch clause could name. */
const CATCHES: Record<string, readonly string[]> = {
  IndexOutOfRangeException: ['IndexOutOfRangeException', 'SystemException', 'Exception'],
  DivideByZeroException: [
    'DivideByZeroException',
    'ArithmeticException',
    'SystemException',
    'Exception',
  ],
  FormatException: ['FormatException', 'SystemException', 'Exception'],
};

const STEP_WORDS = [
  ['open', 'read', 'error', 'close', 'done'],
  ['connect', 'query', 'failed', 'disconnect', 'finished'],
  ['start', 'load', 'oops', 'cleanup', 'end'],
] as const;

interface Level {
  readonly name: string;
  readonly filter?: boolean;
  readonly fin: boolean;
}

const RESOURCE_NAMES = ['db', 'file', 'log', 'socket', 'stream', 'cache'] as const;

interface Guard {
  readonly code: string;
  /** The exception it throws for these arguments, or undefined. */
  readonly check: (email: string | null, seats: number) => string | undefined;
}

const emailGuard = (orEmpty: boolean): Guard => ({
  code: orEmpty
    ? 'ArgumentException.ThrowIfNullOrEmpty(email);'
    : 'ArgumentNullException.ThrowIfNull(email);',
  check: (email) =>
    email === null
      ? 'ArgumentNullException(email)'
      : orEmpty && email === ''
        ? 'ArgumentException(email)'
        : undefined,
});

const SEAT_GUARDS: readonly Guard[] = [
  {
    code: 'ArgumentOutOfRangeException.ThrowIfNegative(seats);',
    check: (_, s) => (s < 0 ? 'ArgumentOutOfRangeException(seats)' : undefined),
  },
  {
    code: 'ArgumentOutOfRangeException.ThrowIfZero(seats);',
    check: (_, s) => (s === 0 ? 'ArgumentOutOfRangeException(seats)' : undefined),
  },
  {
    code: 'ArgumentOutOfRangeException.ThrowIfGreaterThan(seats, 8);',
    check: (_, s) => (s > 8 ? 'ArgumentOutOfRangeException(seats)' : undefined),
  },
];

const showArg = (email: string | null) => (email === null ? 'null' : `"${email}"`);

export const exceptionsGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'cs-try-catch-finally-order',
    difficulty: 1,
    language: 'csharp',
    hints: [
      'A `catch` block runs only when a matching exception is thrown; `finally` always runs, after `try` (and `catch`, if one ran).',
    ],
    count: 8,
    exclude: ['open\nread\nclose\ndone', 'open\nerror\nclose\ndone'],
    params: (r) => {
      const kind = r.pick(['index', 'divide', 'parse'] as const);
      const fails = r.chance(0.75);
      const f = failure(kind, fails, r.int(2, 9));
      const all = Object.values(CATCHES).flat();
      return { f, words: r.pick(STEP_WORDS), caught: r.pick([...new Set(all)]) };
    },
    render: ({ f, words, caught }) => {
      const [first, second, error, close, done] = words;
      const matches = f.thrown !== undefined && CATCHES[f.thrown]!.includes(caught);
      const lines =
        f.thrown === undefined
          ? [first, f.value!, second, close, done]
          : matches
            ? [first, error, close, done]
            : [first, close, `outer ${f.thrown}`];
      const why =
        f.thrown === undefined
          ? `${cap(f.what)}, so nothing is thrown: the \`catch\` block is skipped, \`finally\` runs after the \`try\` block, and execution continues with \`"${done}"\`.`
          : matches
            ? `${cap(f.what)}: \`${f.thrown}\` skips the rest of the \`try\` block${caught !== f.thrown ? ` and is caught by \`catch (${caught})\`, because it derives from \`${caught}\`` : ' and is caught'}. \`finally\` runs after the \`catch\` block, and execution then continues normally with \`"${done}"\`.`
            : `${cap(f.what)}: \`${f.thrown}\` is not a \`${caught}\`, so the inner \`catch\` does not match. \`finally\` still runs while the exception leaves the inner \`try\`, then the outer \`catch\` handles it, so \`"${done}"\` is never printed.`;
      return {
        code: `try
{
    ${f.setup}
    try
    {
        Console.WriteLine("${first}");
        ${f.statement}
        Console.WriteLine("${second}");
    }
    catch (${caught})
    {
        Console.WriteLine("${error}");
    }
    finally
    {
        Console.WriteLine("${close}");
    }
    Console.WriteLine("${done}");
}
catch (Exception e)
{
    Console.WriteLine($"outer {e.GetType().Name}");
}`,
        output: lines.join('\n'),
        why,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-finally-on-return',
    difficulty: 2,
    language: 'csharp',
    hints: [
      '`return` inside `try` does not skip `finally`. The return value is decided when `return` executes.',
    ],
    count: 7,
    exclude: ['loading\ncleanup\ndata', 'finally sees 99\n1'],
    params: (r) => ({
      kind: r.pick(['int', 'int', 'add', 'reassign'] as const),
      a: r.int(1, 9),
      k: r.int(2, 5),
      b: r.int(2, 50),
      items: r.sample(['pen', 'ink', 'pad', 'tape', 'clip'], r.int(1, 3)),
    }),
    render: ({ kind, a, k, b, items }) => {
      if (kind === 'int') {
        const result = a * k;
        return {
          code: `Console.WriteLine(Next());

static int Next()
{
    int counter = ${a};
    try
    {
        return counter * ${k};
    }
    finally
    {
        counter += ${b};
        Console.WriteLine($"finally sees {counter}");
    }
}`,
          output: `finally sees ${a + b}\n${result}`,
          why: `\`return counter * ${k}\` computes ${result} and stores it as the return value before \`finally\` runs. \`finally\` then changes \`counter\` to ${a + b} and prints it, but the value already chosen to return is still ${result}. The caller prints only after \`finally\` has finished.`,
        };
      }
      const n = items.length;
      const add = kind === 'add';
      return {
        code: `var items = Load();
Console.WriteLine(items.Count);

static List<string> Load()
{
    var list = new List<string> { ${items.map((i) => `"${i}"`).join(', ')} };
    try
    {
        return list;
    }
    finally
    {
        ${add ? 'list.Add("extra");' : 'list = new List<string>();'}
        Console.WriteLine($"finally sees {list.Count}");
    }
}`,
        output: add ? `finally sees ${n + 1}\n${n + 1}` : `finally sees 0\n${n}`,
        why: add
          ? `\`return list\` fixes the return value: a reference to the list. \`finally\` adds to that same list object, so the caller, which gets the reference after \`finally\`, sees ${n + 1} items.`
          : `\`return list\` fixes the return value: a reference to the original list with ${n} ${n === 1 ? 'item' : 'items'}. \`finally\` points the local variable at a new, empty list, but that does not change the reference already chosen to return, so the caller sees ${n}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-exception-filters-custom',
    difficulty: 3,
    language: 'csharp',
    hints: [
      'A `catch` clause matches when the exception is of that type or a derived type, and its `when` filter (if any) is `true`.',
    ],
    count: 8,
    exclude: ['give up 404\nretry 503', 'InsufficientFundsException: short by 30'],
    params: (r) => ({
      statuses: r.sample([400, 401, 404, 408, 429, 500, 502, 503], r.int(3, 4)),
      t: r.pick([500, 502, 429, 408]),
      special: r.chance(0.6) ? r.pick([408, 429, 503, 401]) : undefined,
    }),
    render: ({ statuses, t, special }) => {
      const outcome = (s: number) =>
        s >= t ? 'retry' : special !== undefined && s === special ? 'slow down' : 'give up';
      const lines = statuses.map((s) => `${outcome(s)} ${s}`);
      const shadowed = special !== undefined && special >= t;
      return {
        interesting:
          new Set(statuses.map(outcome)).size >= 2 &&
          (special === undefined || statuses.includes(special)),
        code: `foreach (var status in new[] { ${statuses.join(', ')} })
{
    try
    {
        throw new ApiException(status);
    }
    catch (ApiException e) when (e.Status >= ${t})
    {
        Console.WriteLine($"retry {e.Status}");
    }
${
  special === undefined
    ? ''
    : `    catch (ApiException e) when (e.Status == ${special})
    {
        Console.WriteLine($"slow down {e.Status}");
    }
`
}    catch (ApiException e)
    {
        Console.WriteLine($"give up {e.Status}");
    }
}

class ApiException(int status) : Exception($"HTTP {status}")
{
    public int Status { get; } = status;
}`,
        output: lines.join('\n'),
        why: `The clauses are tried in order, and a clause whose filter is \`false\` is skipped without being entered. Statuses of ${t} or more are retried${special === undefined ? '' : shadowed ? `; ${special} is also at least ${t}, so the first clause takes it and the \`== ${special}\` clause never runs` : `; ${special} fails the first filter and matches the second`}, and everything else reaches the last clause: ${lines.join(', ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-using-dispose',
    difficulty: 3,
    language: 'csharp',
    hints: [
      '`using` calls `Dispose` when the variable goes out of scope, even when an exception is thrown. Several `using` declarations are disposed in reverse order.',
    ],
    count: 8,
    exclude: ['working\ndispose file\ndispose db\nafter', 'begin\nrollback\ncaught conflict'],
    params: (r) => {
      const names = r.sample(RESOURCE_NAMES, r.int(3, 4));
      const kinds = names.map(() => (r.chance(0.35) ? 'block' : 'decl'));
      if (!kinds.includes('block') || kinds.filter((k) => k === 'decl').length < 2)
        return undefined;
      return { names, kinds, throws: r.chance(0.4) };
    },
    render: ({ names, kinds, throws }) => {
      const body: string[] = [];
      const out: string[] = [];
      const stack: string[] = [];
      names.forEach((n, i) => {
        if (kinds[i] === 'decl') {
          body.push(`using var ${n} = new Resource("${n}");`);
          stack.push(n);
        } else {
          body.push(
            `using (var ${n} = new Resource("${n}"))`,
            '{',
            `    Console.WriteLine("use ${n}");`,
            '}',
          );
          out.push(`use ${n}`, `dispose ${n}`);
        }
      });
      body.push('Console.WriteLine("working");');
      out.push('working');
      if (throws) body.push('throw new InvalidOperationException("boom");');
      out.push(...[...stack].reverse().map((n) => `dispose ${n}`));
      out.push(throws ? 'caught boom' : 'after');
      const blocks = names.filter((_, i) => kinds[i] === 'block');
      const call = throws
        ? `try
{
    Process();
}
catch (InvalidOperationException e)
{
    Console.WriteLine($"caught {e.Message}");
}`
        : `Process();
Console.WriteLine("after");`;
      return {
        code: `${call}

static void Process()
{
${indent(body).join('\n')}
}

class Resource(string name) : IDisposable
{
    public void Dispose() => Console.WriteLine($"dispose {name}");
}`,
        output: out.join('\n'),
        why: `A \`using\` statement with a block disposes its resource at the end of that block, so ${list(blocks)} ${blocks.length === 1 ? 'is' : 'are'} disposed right after use. \`using\` declarations (${list(stack)}) are disposed at the end of \`Process\`, in reverse order of declaration, like a stack${throws ? ', and that happens while the exception leaves the method, before the caller’s `catch` runs' : ''}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-guard-clauses',
    difficulty: 4,
    language: 'csharp',
    hints: [
      '`ThrowIfNull` and the `ArgumentOutOfRangeException.ThrowIf…` helpers fill in the parameter name for you. Both exception types derive from `ArgumentException`.',
    ],
    count: 8,
    exclude: [
      'ArgumentNullException email',
      'ok\nArgumentOutOfRangeException(seats)\nArgumentNullException(email)',
    ],
    params: (r) => {
      const seatGuards = r.sample(SEAT_GUARDS, r.int(1, 2));
      const guards = r.chance(0.5)
        ? [emailGuard(r.chance(0.5)), ...seatGuards]
        : [...seatGuards, emailGuard(r.chance(0.5))];
      const calls = Array.from({ length: 3 }, () => ({
        email: r.pick([null, '', 'a@b.c'] as const),
        seats: r.pick([-1, 0, 3, 12]),
      }));
      return { guards, calls };
    },
    render: ({ guards, calls }) => {
      const result = (c: { email: string | null; seats: number }) => {
        for (const g of guards) {
          const e = g.check(c.email, c.seats);
          if (e) return e;
        }
        return 'ok';
      };
      const results = calls.map(result);
      const both = calls.find(
        (c) => guards.filter((g) => g.check(c.email, c.seats) !== undefined).length >= 2,
      );
      const reasons = calls.map((c, i) => {
        const r = results[i]!;
        return `\`(${showArg(c.email)}, ${c.seats})\` ${r === 'ok' ? 'passes every guard' : `is stopped by \`${guards.find((g) => g.check(c.email, c.seats))!.code.split('(')[0]}\``}`;
      });
      return {
        interesting:
          new Set(results).size === 3 &&
          both !== undefined &&
          new Set(calls.map((c) => `${c.email}|${c.seats}`)).size === 3,
        code: `${calls.map((c) => `Console.WriteLine(TryRegister(${showArg(c.email)}, ${c.seats}));`).join('\n')}

static string TryRegister(string? email, int seats)
{
    try
    {
${guards.map((g) => `        ${g.code}`).join('\n')}
        return "ok";
    }
    catch (ArgumentException e)
    {
        return $"{e.GetType().Name}({e.ParamName})";
    }
}`,
        output: results.join('\n'),
        why: `Guards run top to bottom and the first failing one throws: ${list(reasons)}. ${guards.some((g) => g.code.includes('NullOrEmpty')) ? '`ThrowIfNullOrEmpty` throws `ArgumentNullException` for `null` but plain `ArgumentException` for `""`. ' : ''}Every one of these exceptions is an \`ArgumentException\`, so one \`catch\` handles them all, and \`ParamName\` comes from the argument expression.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-exception-filter-timing',
    difficulty: 5,
    language: 'csharp',
    hints: [
      'The runtime first searches for a matching handler (evaluating `when` filters) and only then unwinds the stack, running `finally` blocks.',
    ],
    count: 8,
    exclude: [
      'filter\ninner finally\nhandler',
      'inner filter\nouter filter\ninner finally\nouter handler',
    ],
    params: (r) => {
      const n = r.int(2, 3);
      const names = n === 2 ? ['inner', 'outer'] : ['inner', 'middle', 'outer'];
      const levels: Level[] = names.map((name) => {
        const hasCatch = r.chance(0.6);
        return {
          name,
          ...(hasCatch ? { filter: r.chance(0.5) } : {}),
          fin: !hasCatch || r.chance(0.6),
        };
      });
      const handler = levels.findIndex((l) => l.filter === true);
      if (handler < 0) return undefined;
      if (!levels.slice(0, handler).some((l) => l.fin)) return undefined;
      return { levels };
    },
    render: ({ levels }) => {
      const handler = levels.findIndex((l) => l.filter === true);
      const out: string[] = [];
      const evaluated: string[] = [];
      for (let i = 0; i <= handler; i++) {
        const l = levels[i]!;
        if (l.filter !== undefined) {
          out.push(`${l.name} filter`);
          evaluated.push(`${l.name} (${l.filter ? 'true' : 'false'})`);
        }
      }
      const unwound = levels.slice(0, handler).filter((l) => l.fin);
      out.push(...unwound.map((l) => `${l.name} finally`));
      out.push(`${levels[handler]!.name} handler`);
      const after = levels.slice(handler).filter((l) => l.fin);
      out.push(...after.map((l) => `${l.name} finally`));

      let body = ['throw new InvalidOperationException();'];
      for (const l of levels) {
        body = [
          'try',
          '{',
          ...indent(body),
          '}',
          ...(l.filter === undefined
            ? []
            : [
                `catch (Exception) when (Log("${l.name} filter", ${l.filter ? 'true' : 'false'}))`,
                '{',
                `    Console.WriteLine("${l.name} handler");`,
                '}',
              ]),
          ...(l.fin ? ['finally', '{', `    Console.WriteLine("${l.name} finally");`, '}'] : []),
        ];
      }
      const h = levels[handler]!.name;
      return {
        interesting: out.length >= 4,
        code: `${body.join('\n')}

static bool Log(string message, bool result)
{
    Console.WriteLine(message);
    return result;
}`,
        output: out.join('\n'),
        why: `Exception handling has two passes. First the runtime looks for a handler, running the filters from the inside out: ${list(evaluated)}, so the ${h} \`catch\` will handle it. Only then does it unwind, running ${list(unwound.map((l) => `the ${l.name} \`finally\``))} before the ${h} handler.${after.length ? ` After the handler, ${list(after.map((l) => `the ${l.name} \`finally\``))} ${after.length === 1 ? 'runs' : 'run'} as normal.` : ''}`,
      };
    },
  }),
];

// ---------------------------------------------------------------- cs-async

const EXCEPTIONS = [
  'FormatException',
  'TimeoutException',
  'KeyNotFoundException',
  'InvalidOperationException',
  'NotSupportedException',
] as const;

type Access = 'wait' | 'result' | 'await' | 'getresult';

const ACCESS: Record<Access, { code: string; wraps: boolean; text: string }> = {
  wait: { code: 'failed.Wait();', wraps: true, text: '`Wait()`' },
  result: { code: 'Console.WriteLine(failed.Result);', wraps: true, text: '`.Result`' },
  await: { code: 'Console.WriteLine(await failed);', wraps: false, text: '`await`' },
  getresult: {
    code: 'Console.WriteLine(failed.GetAwaiter().GetResult());',
    wraps: false,
    text: '`GetAwaiter().GetResult()`',
  },
};

const STEPS = ['load', 'parse', 'save', 'notify', 'log', 'check'] as const;

type Await = 'completed' | 'delay0' | 'gate';

const AWAIT_CODE: Record<Await, string> = {
  completed: 'await Task.CompletedTask;',
  delay0: 'await Task.Delay(0);',
  gate: 'await gate;',
};

const TASK_NAMES = ['disk', 'network', 'cache', 'billing', 'mail'] as const;

export const asyncGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'cs-async-task-basics',
    difficulty: 1,
    language: 'csharp',
    hints: [
      'A `Task<T>` represents one operation that eventually produces a `T`. Awaiting the same task again does not run the operation again.',
    ],
    count: 7,
    exclude: ['5\nTrue', '20\n1'],
    params: (r) => ({
      a: r.int(2, 15),
      b: r.int(2, 15),
      terms: Array.from({ length: r.int(2, 3) }, () => r.chance(0.6)),
    }),
    render: ({ a, b, terms }) => {
      // true: `await price` (the existing task); false: `await LoadPriceAsync(b)` (a new call).
      const sum = terms.reduce((s, reuse) => s + (reuse ? a : b), 0);
      const calls = 1 + terms.filter((t) => !t).length;
      const reused = terms.filter((t) => t).length;
      return {
        interesting: reused >= 1,
        code: `int calls = 0;
Task<int> price = LoadPriceAsync(${a});
Console.WriteLine(${terms.map((t) => (t ? 'await price' : `await LoadPriceAsync(${b})`)).join(' + ')});
Console.WriteLine(calls);

async Task<int> LoadPriceAsync(int amount)
{
    calls++;
    await Task.Delay(10);
    return amount;
}`,
        output: `${sum}\n${calls}`,
        why: `\`price\` is one task: the method ran once when it was created, and awaiting it ${reused === 1 ? 'gives' : `${reused} times just reads`} its result, ${a}${reused > 1 ? ', each time' : ''}. ${calls > 1 ? `Each \`LoadPriceAsync(${b})\` in the expression is a new call that starts the method again, so \`calls\` ends at ${calls}` : 'No other call is made, so `calls` stays 1'}, and the sum is ${terms.map((t) => (t ? a : b)).join(' + ')} = ${sum}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-async-execution-order',
    difficulty: 2,
    language: 'csharp',
    hints: [
      'An async method runs synchronously, on the caller’s thread, until it reaches an `await` on a task that has not completed yet. Only then does it return to the caller.',
    ],
    count: 8,
    exclude: [
      'start\nin method\nafter await\nafter call\nend',
      'start\nbefore await\ncaller continues\nafter await\nend',
    ],
    params: (r) => {
      const n = r.int(2, 3);
      return {
        steps: r.sample(STEPS, n + 1),
        awaits: Array.from({ length: n }, () => r.pick(['completed', 'delay0', 'gate'] as const)),
      };
    },
    render: ({ steps, awaits }) => {
      const gateAt = awaits.indexOf('gate');
      const before = gateAt < 0 ? steps : steps.slice(0, gateAt + 1);
      const after = gateAt < 0 ? [] : steps.slice(gateAt + 1);
      const out = ['start', ...before, 'after call', ...after, 'end'];
      const body: string[] = [`Console.WriteLine("${steps[0]}");`];
      awaits.forEach((a, i) => body.push(AWAIT_CODE[a], `Console.WriteLine("${steps[i + 1]}");`));
      const sync = awaits.slice(0, gateAt < 0 ? awaits.length : gateAt);
      const syncText = sync.length
        ? ` Awaiting ${list([...new Set(sync)].map((a) => (a === 'delay0' ? '`Task.Delay(0)` (which returns an already completed task)' : '`Task.CompletedTask`')))} does not suspend anything.`
        : '';
      return {
        interesting: sync.length >= 1 || gateAt < 0,
        code: `var gate = new TaskCompletionSource();
Console.WriteLine("start");
Task work = RunAsync(gate.Task);
Console.WriteLine("after call");
gate.SetResult();
await work;
Console.WriteLine("end");

static async Task RunAsync(Task gate)
{
${indent(body).join('\n')}
}`,
        output: out.join('\n'),
        why:
          gateAt < 0
            ? `\`RunAsync\` never awaits an unfinished task, so it runs to the end before it returns to the caller.${syncText} So every step prints before \`"after call"\`: \`async\` by itself does not make code run in the background.`
            : `\`RunAsync\` runs synchronously until \`await gate\`, the first await on a task that has not completed.${syncText} At \`await gate\` it returns to the caller, which prints \`"after call"\` and completes the gate; the rest of the method then runs before \`await work\` finishes.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-async-combinators',
    difficulty: 3,
    language: 'csharp',
    hints: [
      '`Task.WhenAll` finishes when every task has finished; `Task.WhenAny` finishes as soon as one of them has, and returns that task.',
    ],
    count: 6,
    exclude: ['1,2,3', 'timed out\nFalse'],
    params: (r) => {
      const n = r.int(3, 4);
      return { delays: r.sample([1, 15, 40, 70], n), values: r.sample([2, 3, 5, 7, 8, 9], n) };
    },
    render: ({ delays, values }) => {
      const finish = delays
        .map((d, i) => ({ d, v: values[i]! }))
        .sort((x, y) => x.d - y.d)
        .map((x) => x.v);
      return {
        interesting: finish.join() !== values.join(),
        code: `int[] results = await Task.WhenAll(
${delays.map((d, i) => `    DelayedAsync(${d}, ${values[i]})`).join(',\n')});
Console.WriteLine(string.Join(",", results));
Console.WriteLine(results[0]);

static async Task<int> DelayedAsync(int ms, int value)
{
    await Task.Delay(ms);
    return value;
}`,
        output: `${values.join(',')}\n${values[0]}`,
        why: `The tasks run concurrently and finish in the order of their delays (${list(finish)}), but \`WhenAll\` returns the results in the order the tasks were passed in, not the order they completed, so \`results[0]\` is the first task’s value, ${values[0]}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-async-cancellation',
    difficulty: 4,
    language: 'csharp',
    hints: [
      'Cancelling a `CancellationTokenSource` only sets a flag; code that receives the token decides when to stop, by throwing `OperationCanceledException`.',
    ],
    count: 8,
    exclude: ['TaskCanceledException\nTrue', 'OperationCanceledException\n1,2'],
    params: (r) => {
      const ids = r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], r.int(3, 5));
      return { ids, stopAt: r.pick(ids), checkFirst: r.chance(0.5) };
    },
    render: ({ ids, stopAt, checkFirst }) => {
      const k = ids.indexOf(stopAt);
      const last = k === ids.length - 1;
      const processed = ids.slice(0, k + 1);
      const throws = !(checkFirst && last);
      const check = 'cts.Token.ThrowIfCancellationRequested();';
      const loop = checkFirst
        ? [check, 'await Task.Yield();', 'processed.Add(id);', `if (id == ${stopAt}) cts.Cancel();`]
        : [
            'await Task.Yield();',
            'processed.Add(id);',
            `if (id == ${stopAt}) cts.Cancel();`,
            check,
          ];
      return {
        code: `using var cts = new CancellationTokenSource();
var processed = new List<int>();
try
{
    foreach (var id in new[] { ${ids.join(', ')} })
    {
${indent(loop, 8).join('\n')}
    }
    Console.WriteLine("all done");
}
catch (OperationCanceledException e)
{
    Console.WriteLine(e.GetType().Name);
}
Console.WriteLine(string.Join(",", processed));`,
        output: `${throws ? 'OperationCanceledException' : 'all done'}\n${processed.join(',')}`,
        why: throws
          ? `\`Cancel()\` only sets a flag after ${stopAt} is processed; the loop stops at the next \`ThrowIfCancellationRequested\`, ${checkFirst ? 'at the top of the next iteration' : 'right after the cancel'}, which throws \`OperationCanceledException\`. So ${list(processed)} ${processed.length === 1 ? 'was' : 'were'} processed.`
          : `${stopAt} is the last id: \`Cancel()\` sets the flag, but the check only runs at the top of an iteration, and there is none left. The loop ends normally and prints \`"all done"\`: cancellation is cooperative, and nothing checks the token afterwards.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-async-exceptions',
    difficulty: 5,
    language: 'csharp',
    hints: [
      '`Wait()` and `.Result` wrap a failure in an `AggregateException`; `await` and `GetAwaiter().GetResult()` rethrow the original exception.',
    ],
    count: 8,
    exclude: [
      '1\nAggregateException\ndisk,network',
      'AggregateException\nFormatException\nFormatException',
    ],
    params: (r) => ({
      ex: r.pick(EXCEPTIONS),
      accesses: r.sample(['wait', 'result', 'await', 'getresult'] as const, 3),
    }),
    render: ({ ex, accesses }) => {
      const names = accesses.map((a) => (ACCESS[a].wraps ? 'AggregateException' : ex));
      const wrapping = accesses.filter((a) => ACCESS[a].wraps).map((a) => ACCESS[a].text);
      const direct = accesses.filter((a) => !ACCESS[a].wraps).map((a) => ACCESS[a].text);
      return {
        interesting: wrapping.length >= 1 && direct.length >= 1,
        code: `Task<int> failed = Task.FromException<int>(new ${ex}("bad input"));
${accesses
  .map(
    (a) => `try
{
    ${ACCESS[a].code}
}
catch (Exception e)
{
    Console.WriteLine(e.GetType().Name);
}`,
  )
  .join('\n')}`,
        output: names.join('\n'),
        why: `${list(wrapping)} ${wrapping.length === 1 ? 'is a blocking API that wraps' : 'are blocking APIs that wrap'} the failure in an \`AggregateException\`. ${list(direct)} ${direct.length === 1 ? 'rethrows' : 'rethrow'} the original \`${ex}\`, so a \`catch (${ex})\` works only with ${direct.length === 1 ? 'that one' : 'those'}.`,
      };
    },
  }).map(prefixed('w')),
  ...generatedOutputs({
    family: 'cs-async-exceptions',
    difficulty: 5,
    language: 'csharp',
    hints: [
      '`await` on a faulted `WhenAll` task rethrows one exception; the task’s `Exception` property is an `AggregateException` holding all of them.',
    ],
    count: 7,
    exclude: [
      '1\nAggregateException\ndisk,network',
      'AggregateException\nFormatException\nFormatException',
    ],
    params: (r) => {
      const names = r.sample(TASK_NAMES, r.int(3, 4));
      return {
        tasks: names.map((name) => ({
          name,
          ms: r.pick([1, 10, 20, 30]),
          fails: r.chance(0.5),
          value: r.int(1, 9),
        })),
      };
    },
    render: ({ tasks }) => {
      const failed = tasks.filter((t) => t.fails);
      const ok = tasks.filter((t) => !t.fails);
      return {
        interesting: failed.length >= 1 && ok.length >= 1,
        code: `Task<int>[] tasks =
[
${tasks.map((t) => `    LoadAsync("${t.name}", ${t.ms}, fail: ${t.fails ? 'true' : 'false'}, value: ${t.value}),`).join('\n')}
];
Task<int[]> all = Task.WhenAll(tasks);
try
{
    Console.WriteLine(string.Join(",", await all));
}
catch (InvalidOperationException)
{
    Console.WriteLine("caught");
}
Console.WriteLine(all.Exception!.InnerExceptions.Count);
Console.WriteLine(string.Join(",", tasks.Where(t => t.IsCompletedSuccessfully).Select(t => t.Result)));

static async Task<int> LoadAsync(string name, int ms, bool fail, int value)
{
    await Task.Delay(ms);
    if (fail) throw new InvalidOperationException(name);
    return value;
}`,
        output: `caught\n${failed.length}\n${ok.map((t) => t.value).join(',')}`,
        why: `The ${list(failed.map((t) => `"${t.name}"`))} ${failed.length === 1 ? 'task fails' : 'tasks fail'}, so \`await all\` throws instead of printing the results, and the \`catch\` runs once: \`await\` rethrows only one exception. \`WhenAll\` waited for every task, so its \`AggregateException\` holds ${failed.length === 1 ? 'the one failure' : `all ${failed.length} failures`}, and the other tasks (${list(ok.map((t) => t.name))}) still completed with ${list(ok.map((t) => t.value))}.`,
      };
    },
  }),
];
