import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs } from '../generated';

/**
 * Generated versions of the Python output questions on exceptions, iterators
 * and generators, type hints and practical data processing (see
 * ../generated.ts). Each `render` simulates the CPython 3.14 behavior it
 * tests; the build runs every program with the real interpreter and fails if
 * it prints anything else.
 */

/** Python's `repr` of a list of already-formatted items. */
const pyList = (items: readonly (string | number)[]): string => `[${items.join(', ')}]`;
/** `repr` of a simple string (no quotes or backslashes inside). */
const q = (s: string): string => `'${s}'`;
const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
const list = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** Distinct ids when several templates add versions to one family. */
const suffix =
  (tag: string) =>
  (qs: QuestionSource[]): QuestionSource[] =>
    qs.map((x) => ({ ...x, id: x.id.replace('-gen-', `-gen-${tag}`) }));

// ================================================================ exceptions

interface RawInt {
  readonly code: string;
  readonly value?: number;
  readonly note?: string;
}

const RAW_INTS: readonly RawInt[] = [
  { code: '"12"', value: 12 },
  { code: '"-4"', value: -4 },
  { code: '" 7 "', value: 7, note: '`int` ignores surrounding whitespace' },
  { code: '"1_000"', value: 1000, note: '`int` accepts underscores between digits' },
  { code: '"+5"', value: 5 },
  { code: '"x"', note: '`"x"` is not a number' },
  { code: '"3.5"', note: '`int` does not accept a decimal point' },
  { code: '""', note: 'an empty string is not a number' },
  { code: '"0x10"', note: '`int` reads base 10 unless you pass a base' },
  { code: '"1e3"', note: 'exponent notation is not an integer literal' },
];

/** `repr` of the string a raw literal holds. */
const reprOf = (code: string): string => `'${code.slice(1, -1)}'`;

interface LookupCall {
  readonly code: (k: string) => string;
  readonly result: (nums: readonly number[], word: string) => string | number;
  readonly error?: 'IndexError' | 'KeyError' | 'TypeError';
  readonly note: string;
}

const LOOKUP_CALLS: readonly LookupCall[] = [
  { code: () => 'get("nums", 1)', result: (n) => n[1]!, note: '`nums[1]` exists' },
  { code: () => 'get("nums", -1)', result: (n) => n[2]!, note: '`nums[-1]` is the last item' },
  {
    code: () => 'get("nums", 3)',
    result: () => '',
    error: 'IndexError',
    note: '`nums[3]` raises `IndexError`',
  },
  {
    code: () => 'get("word", 0)',
    result: (_, w) => w[0]!,
    note: 'a string can be indexed',
  },
  {
    code: () => 'get("word", 9)',
    result: () => '',
    error: 'IndexError',
    note: '`word[9]` raises `IndexError`',
  },
  {
    code: (k) => `get("${k}", 0)`,
    result: () => '',
    error: 'KeyError',
    note: 'the missing key raises `KeyError`',
  },
  {
    code: () => 'get("none", 0)',
    result: () => '',
    error: 'TypeError',
    note: '`None[0]` raises `TypeError`',
  },
  {
    code: () => 'get("nums", "0")',
    result: () => '',
    error: 'TypeError',
    note: 'a list index must be an integer, so `"0"` raises `TypeError`',
  },
];

interface InnerError {
  readonly code: string;
  readonly type: string;
}

const INNER_ERRORS: readonly InnerError[] = [
  { code: 'int("x")', type: 'ValueError' },
  { code: '{}["key"]', type: 'KeyError' },
  { code: '1 / 0', type: 'ZeroDivisionError' },
  { code: '[][0]', type: 'IndexError' },
  { code: 'None + 1', type: 'TypeError' },
];

const RESOURCE_PAIRS = [
  ['db', 'cache'],
  ['file', 'lock'],
  ['socket', 'buffer'],
  ['session', 'cursor'],
] as const;

const SWALLOW = ['ValueError', 'KeyError', 'None'] as const;

const STEP_NAMES = ['a', 'b', 'c', 'd', 'e'] as const;

const GROUP_ERRORS = ['ValueError', 'KeyError', 'IndexError', 'TypeError'] as const;
const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four'] as const;
/** `['KeyError', 'KeyError', 'IndexError']` → "two `KeyError`s and one `IndexError`". */
const tally = (names: readonly string[]): string =>
  list(
    [...new Set(names)].map((n) => {
      const c = names.filter((x) => x === n).length;
      return `${NUMBER_WORDS[c]} \`${n}\`${c > 1 ? 's' : ''}`;
    }),
  );
const isLookup = (t: string) => t === 'KeyError' || t === 'IndexError';

export const exceptionsGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- try / except / else / finally
  ...generatedOutputs({
    family: 'py-try-flow',
    difficulty: 3,
    language: 'python',
    hints: [
      '`else` runs only when the `try` block raised nothing; `finally` always runs, even after `return`.',
    ],
    count: 7,
    exclude: ['start\nbad input\ndone', 'got 42\ndone', '[1, 0, 3]'],
    params: (r) => {
      const raws = r.sample(RAW_INTS, 3);
      const ok = raws.filter((x) => x.value !== undefined).length;
      if (ok === 0 || ok === 3) return undefined;
      return { raws, k: r.int(2, 4), fallback: r.pick([0, -1]) };
    },
    render: ({ raws, k, fallback }) => {
      const lines: string[] = [];
      let total = 0;
      for (const raw of raws) {
        if (raw.value === undefined) {
          lines.push(`bad ${reprOf(raw.code)}`);
          total += fallback;
        } else {
          lines.push(`ok ${raw.value}`);
          total += raw.value * k;
        }
        lines.push('done');
      }
      lines.push(String(total));
      const parts = raws.map((raw) =>
        raw.value === undefined
          ? `\`${raw.code}\` raises \`ValueError\` (${raw.note}), so it returns ${fallback}`
          : `\`${raw.code}\` parses to ${raw.value}${raw.note ? ` (${raw.note})` : ''}, so \`else\` returns ${raw.value * k}`,
      );
      return {
        code: `def parse(raw):
    try:
        n = int(raw)
    except ValueError:
        print("bad", repr(raw))
        return ${fallback}
    else:
        print("ok", n)
        return n * ${k}
    finally:
        print("done")

total = 0
for raw in [${raws.map((x) => x.code).join(', ')}]:
    total += parse(raw)
print(total)`,
        output: lines.join('\n'),
        why: `Both \`except\` and \`else\` return, but \`finally\` still prints \`done\` before each call actually returns. ${cap(parts.join('; '))}. The total is ${total}.`,
      };
    },
  }),
  ...suffix('h')(
    generatedOutputs({
      family: 'py-try-flow',
      difficulty: 4,
      language: 'python',
      hints: [
        'Handlers are tried from top to bottom, and the first one that matches the exception or one of its base classes wins.',
        '`KeyError` and `IndexError` are both subclasses of `LookupError`.',
      ],
      count: 7,
      exclude: ['start\nbad input\ndone', 'got 42\ndone', '[1, 0, 3]'],
      params: (r) => {
        const calls = r.sample(LOOKUP_CALLS, 3);
        const kinds = new Set(calls.map((c) => c.error ?? 'ok'));
        const lookupFirst = r.chance(0.4);
        if (kinds.size < 2) return undefined;
        if (lookupFirst && !calls.some((c) => c.error === 'IndexError')) return undefined;
        return {
          calls,
          lookupFirst,
          nums: r.sample([10, 20, 30, 40, 50, 60, 70], 3),
          word: r.pick(['hey', 'sky', 'tea', 'owl']),
          missing: r.pick(['size', 'name', 'id']),
        };
      },
      render: ({ calls, lookupFirst, nums, word, missing }) => {
        const label = (e: LookupCall['error']): string =>
          e === 'TypeError' ? 'type' : e === 'KeyError' || lookupFirst ? 'key' : 'index';
        const results = calls.map((c) => (c.error ? label(c.error) : c.result(nums, word)));
        const handlers = lookupFirst
          ? `    except LookupError:
        return "key"
    except IndexError:
        return "index"`
          : `    except IndexError:
        return "index"
    except LookupError:
        return "key"`;
        const notes = calls.map(
          (c, i) => `${c.note}${c.error ? `, giving \`${results[i]}\`` : ` (\`${results[i]}\`)`}`,
        );
        return {
          code: `data = {"nums": ${pyList(nums)}, "word": "${word}", "none": None}

def get(key, index):
    try:
        return data[key][index]
${handlers}
    except TypeError:
        return "type"

print(${calls.map((c) => c.code(missing)).join(', ')})`,
          output: results.join(' '),
          why: `${cap(notes.join('; '))}. ${
            lookupFirst
              ? '`except LookupError` comes first and also matches `IndexError` (a subclass of `LookupError`), so the `IndexError` handler below it can never run.'
              : calls.some((c) => c.error === 'KeyError')
                ? '`IndexError` is checked first; a `KeyError` skips it and is caught by `except LookupError`, its base class.'
                : '`except IndexError` comes before `except LookupError`, so an `IndexError` gets its own handler.'
          }`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- finally and return
  ...generatedOutputs({
    family: 'py-finally-return',
    difficulty: 4,
    language: 'python',
    hints: [
      'The `return` expression is evaluated before `finally` runs; later changes only show if they mutate the returned object.',
    ],
    count: 7,
    exclude: ['fetching\ncleanup\ndata', "(['a', 'b'], 1)", "finally runs\ncaught 'id'"],
    params: (r) => {
      const [a, b] = r.sample(['a', 'b', 'x', 'y', 'id', 'ok', 'new'], 2) as [string, string];
      return {
        a,
        b,
        listOp: r.pick(['append', 'plusEquals', 'rebind'] as const),
        c: r.int(1, 9),
        d: r.int(2, 50),
        countOp: r.pick(['plus', 'set'] as const),
      };
    },
    render: ({ a, b, listOp, c, d, countOp }) => {
      const mutates = listOp !== 'rebind';
      const items = mutates ? [q(a), q(b)] : [q(a)];
      const listLine =
        listOp === 'append'
          ? `items.append("${b}")`
          : listOp === 'plusEquals'
            ? `items += ["${b}"]`
            : `items = items + ["${b}"]`;
      const countLine = countOp === 'plus' ? `count += ${d}` : `count = ${d === c ? d + 1 : d}`;
      const listWhy =
        listOp === 'append'
          ? `\`append\` mutates that same list, so the returned tuple shows \`'${b}'\``
          : listOp === 'plusEquals'
            ? `\`+=\` on a list extends it in place, so the returned tuple shows \`'${b}'\``
            : `\`items + [...]\` builds a new list and rebinds the local name, so the returned tuple still holds the old list`;
      return {
        code: `def build():
    items = ["${a}"]
    count = ${c}
    try:
        return items, count
    finally:
        ${listLine}
        ${countLine}

print(build())`,
        output: `(${pyList(items)}, ${c})`,
        why: `\`return items, count\` builds the tuple before \`finally\` runs: it holds the list object and the int ${c}. ${cap(listWhy)}. \`${countLine}\` only rebinds the local name, so the tuple keeps ${c}.`,
      };
    },
  }),
  ...suffix('l')(
    generatedOutputs({
      family: 'py-finally-return',
      difficulty: 3,
      language: 'python',
      hints: [
        '`finally` runs whether the function returns or raises, before the caller sees either.',
      ],
      count: 7,
      exclude: ['fetching\ncleanup\ndata', "(['a', 'b'], 1)", "finally runs\ncaught 'id'"],
      params: (r) => {
        const values = r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], r.int(3, 4));
        const m = r.int(2, 4);
        const bad = values.filter((v) => v % m === 0).length;
        if (bad === 0 || bad === values.length) return undefined;
        return { values, m, k: r.int(2, 10) };
      },
      render: ({ values, m, k }) => {
        const lines: string[] = [];
        const results: number[] = [];
        for (const n of values) {
          lines.push(`finally ${n}`);
          if (n % m === 0) lines.push(`caught ${n}`);
          else results.push(n * k);
        }
        lines.push(pyList(results));
        const bad = values.filter((n) => n % m === 0);
        return {
          code: `def step(n):
    try:
        if n % ${m} == 0:
            raise ValueError(n)
        return n * ${k}
    finally:
        print("finally", n)

results = []
for n in ${pyList(values)}:
    try:
        results.append(step(n))
    except ValueError as e:
        print("caught", e)
print(results)`,
          output: lines.join('\n'),
          why: `Every call prints \`finally\` before its result or exception reaches the loop. ${list(bad.map(String))} ${bad.length === 1 ? 'is' : 'are'} divisible by ${m}, so \`step\` raises, \`finally\` prints, and then the caller's \`except\` prints \`caught\` (\`str\` of the exception is its argument); nothing is appended. The other values return \`n * ${k}\`: ${pyList(results)}.`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- chaining
  ...generatedOutputs({
    family: 'py-exception-chaining',
    difficulty: 4,
    language: 'python',
    hints: [
      '`__cause__` is set only by `raise ... from ...`; `__context__` records the exception being handled; `from` (any form) sets `__suppress_context__`.',
    ],
    count: 7,
    exclude: [
      "invalid port 'http'\nValueError",
      'None ZeroDivisionError',
      'unknown code X1 None True',
    ],
    params: (r) => ({
      inner: r.pick(INNER_ERRORS),
      mode: r.pick(['from e', 'implicit', 'from None'] as const),
      name: r.pick(['AppError', 'ConfigError', 'ReportError', 'ImportFailed']),
    }),
    render: ({ inner, mode, name }) => {
      const cause = mode === 'from e' ? inner.type : 'NoneType';
      const suppress = mode === 'implicit' ? 'False' : 'True';
      const handler =
        mode === 'from e'
          ? `    except ${inner.type} as e:
        raise ${name}("failed") from e`
          : `    except ${inner.type}:
        raise ${name}("failed")${mode === 'from None' ? ' from None' : ''}`;
      const why =
        mode === 'from e'
          ? `\`raise ... from e\` sets \`__cause__\` to the \`${inner.type}\`, and setting a cause also sets \`__suppress_context__\` to \`True\` (the traceback shows the cause instead of the context).`
          : mode === 'implicit'
            ? `Without \`from\`, \`__cause__\` stays \`None\` (\`type(None).__name__\` is \`NoneType\`) and \`__suppress_context__\` stays \`False\`.`
            : `\`from None\` leaves \`__cause__\` as \`None\` and sets \`__suppress_context__\` to \`True\`, which hides the context in the traceback; the context itself is still recorded.`;
      return {
        code: `class ${name}(Exception):
    pass

try:
    try:
        ${inner.code}
${handler}
except ${name} as err:
    print(type(err.__cause__).__name__, type(err.__context__).__name__, err.__suppress_context__)`,
        output: `${cause} ${inner.type} ${suppress}`,
        why: `\`${inner.code}\` raises \`${inner.type}\`, and raising inside its handler always records it as \`__context__\`. ${why}`,
      };
    },
  }),

  // ---------------------------------------------------------------- context managers
  ...generatedOutputs({
    family: 'py-context-managers',
    difficulty: 4,
    language: 'python',
    hints: [
      'Nested context managers exit in reverse order; an `__exit__` that returns a true value suppresses the exception.',
    ],
    count: 7,
    exclude: [
      'open db\nusing db\nclose db RuntimeError\nhandled',
      "['begin', 'insert', 'commit', 'begin', 'rollback']",
      'True\nhello',
    ],
    params: (r) => ({
      names: r.pick(RESOURCE_PAIRS),
      swallowA: r.pick(SWALLOW),
      swallowB: r.pick(SWALLOW),
      error: r.pick(['ValueError', 'KeyError'] as const),
    }),
    render: ({ names: [a, b], swallowA, swallowB, error }) => {
      const lines = [`open ${a}`, `open ${b}`, 'work', `close ${b} ${error}`];
      const bSwallows = swallowB === error;
      const aSwallows = !bSwallows && swallowA === error;
      lines.push(`close ${a} ${bSwallows ? 'None' : error}`);
      lines.push(bSwallows || aSwallows ? 'after with' : `handled ${error}`);
      const why = bSwallows
        ? `\`${b}\` exits first and its \`__exit__\` returns \`True\` (\`${error} is ${error}\`), so the exception is suppressed: \`${a}\` exits normally with \`None\` and execution continues after the \`with\`.`
        : aSwallows
          ? `\`${b}\` exits first and returns \`False\`, so the exception reaches \`${a}\`, whose \`__exit__\` returns \`True\` and suppresses it; execution continues after the \`with\`.`
          : `\`${b}\` and then \`${a}\` exit with the \`${error}\`; neither \`__exit__\` returns a true value, so the exception skips \`"after with"\` and reaches the outer \`except\`.`;
      return {
        code: `class Res:
    def __init__(self, name, swallow):
        self.name = name
        self.swallow = swallow

    def __enter__(self):
        print("open", self.name)
        return self

    def __exit__(self, exc_type, exc, tb):
        print("close", self.name, exc_type.__name__ if exc_type else None)
        return exc_type is self.swallow

try:
    with Res("${a}", ${swallowA}), Res("${b}", ${swallowB}):
        print("work")
        raise ${error}("x")
    print("after with")
except (ValueError, KeyError) as e:
    print("handled", type(e).__name__)`,
        output: lines.join('\n'),
        why: `The resources open left to right and close in reverse. ${why}`,
      };
    },
  }),

  // ---------------------------------------------------------------- ExitStack and generator cleanup
  ...generatedOutputs({
    family: 'py-exit-suppression',
    difficulty: 4,
    language: 'python',
    hints: [
      '`ExitStack` exits the context managers it entered in reverse order, also when entering a later one fails.',
    ],
    count: 7,
    exclude: [
      'after\nstill running',
      "['acquire']",
      'enter a\nenter b\nenter c\nwork\nexit c\nexit b\nexit a',
    ],
    params: (r) => {
      const names = r.sample(STEP_NAMES, r.int(3, 4));
      const failAt = r.int(0, names.length);
      const fail =
        failAt < names.length ? names[failAt]! : STEP_NAMES.find((n) => !names.includes(n))!;
      return { names, fail, failAt };
    },
    render: ({ names, fail, failAt }) => {
      const entered = names.slice(0, failAt);
      const fails = failAt < names.length;
      const lines = [
        ...entered.map((n) => `enter ${n}`),
        ...(fails ? [] : ['work']),
        ...[...entered].reverse().map((n) => `exit ${n}`),
        ...(fails ? [`failed ${fail}`] : []),
      ];
      return {
        code: `from contextlib import ExitStack

class Step:
    def __init__(self, name):
        self.name = name

    def __enter__(self):
        if self.name == "${fail}":
            raise RuntimeError(self.name)
        print("enter", self.name)

    def __exit__(self, *args):
        print("exit", self.name)

try:
    with ExitStack() as stack:
        for name in ${pyList(names.map(q))}:
            stack.enter_context(Step(name))
        print("work")
except RuntimeError as e:
    print("failed", e)`,
        output: lines.join('\n'),
        why: fails
          ? `${failAt === 0 ? `The first step, \`${fail}\`, fails in \`__enter__\`, so nothing was entered and nothing exits` : `${list(entered.map((n) => `\`${n}\``))} enter${entered.length === 1 ? 's' : ''}; then \`${fail}\` raises in \`__enter__\`, so \`"work"\` never runs. \`ExitStack\` exits only what it entered, in reverse order`}; then the \`RuntimeError\` reaches the \`except\`.`
          : `No step is named \`${fail}\`, so all of them enter, \`"work"\` prints, and \`ExitStack\` exits them in reverse order, like nested \`with\` statements.`,
      };
    },
  }),
  ...suffix('g')(
    generatedOutputs({
      family: 'py-exit-suppression',
      difficulty: 5,
      language: 'python',
      hints: [
        'In a `@contextmanager` generator, an exception in the block is raised at the `yield`; code after it runs only if it is in a `finally`.',
      ],
      count: 7,
      exclude: [
        'after\nstill running',
        "['acquire']",
        'enter a\nenter b\nenter c\nwork\nexit c\nexit b\nexit a',
      ],
      params: (r) => {
        const jobs = r.sample(['a', 'b', 'c', 'd', 'e', 'f'], 3);
        const failing = jobs.filter(() => r.chance(0.45));
        if (failing.length === 0 || failing.length === jobs.length) return undefined;
        return { jobs, failing, safe: r.chance(0.5) };
      },
      render: ({ jobs, failing, safe }) => {
        const events: string[] = [];
        for (const job of jobs) {
          events.push(`+${job}`);
          if (failing.includes(job)) {
            if (safe) events.push(`-${job}`);
            events.push(`!${job}`);
          } else {
            events.push(job, `-${job}`);
          }
        }
        const body = safe
          ? `    try:
        yield
    finally:
        events.append("-" + name)`
          : `    yield
    events.append("-" + name)`;
        const failingCode =
          failing.length === 1
            ? `("${failing[0]}",)`
            : `(${failing.map((f) => `"${f}"`).join(', ')})`;
        return {
          code: `from contextlib import contextmanager

events = []

@contextmanager
def lock(name):
    events.append("+" + name)
${body}

for job in ${pyList(jobs.map((j) => `"${j}"`))}:
    try:
        with lock(job):
            if job in ${failingCode}:
                raise ValueError(job)
            events.append(job)
    except ValueError:
        events.append("!" + job)
print(" ".join(events))`,
          output: events.join(' '),
          why: safe
            ? `A job that succeeds resumes after \`yield\`, and the \`finally\` releases it. For ${list(failing.map((f) => `\`${f}\``))} the \`ValueError\` is raised at the \`yield\`; the \`finally\` still releases the lock before the exception reaches the loop's \`except\`, so \`-\` comes before \`!\`.`
            : `A job that succeeds resumes after \`yield\` and releases. For ${list(failing.map((f) => `\`${f}\``))} the \`ValueError\` is raised at the \`yield\`, and with no \`try\`/\`finally\` the release line never runs: the lock leaks and only \`!\` is recorded.`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- exception groups
  ...generatedOutputs({
    family: 'py-exception-groups',
    difficulty: 5,
    language: 'python',
    hints: [
      'Each `except*` clause receives the matching part of the group; whatever no clause matches is raised again as a group.',
    ],
    count: 7,
    exclude: ["values: ['email missing', 'age negative']\nkeys: 1", "2 ['TypeError']\nTrue"],
    params: (r) => {
      const errors = Array.from({ length: r.int(3, 4) }, () => r.pick(GROUP_ERRORS));
      const kinds = new Set(
        errors.map((e) => (e === 'ValueError' ? 'v' : isLookup(e) ? 'l' : 't')),
      );
      if (kinds.size < 2) return undefined;
      return { errors };
    },
    render: ({ errors }) => {
      const values = errors.filter((e) => e === 'ValueError');
      const lookups = errors.filter(isLookup);
      const rest = errors.filter((e) => e === 'TypeError');
      const lines: string[] = [];
      if (values.length) lines.push(`value ${values.length}`);
      if (lookups.length) lines.push(`lookup ${pyList(lookups.map(q))}`);
      if (rest.length) lines.push(`unhandled ${pyList(rest.map(q))}`);
      const notes = [
        values.length
          ? `\`except* ValueError\` gets ${tally(values)}`
          : 'no `ValueError` is in the group, so that clause does not run',
        lookups.length
          ? `\`except* LookupError\` gets ${tally(lookups)} (\`KeyError\` and \`IndexError\` are subclasses of \`LookupError\`)`
          : 'no `LookupError` is in the group, so that clause does not run',
        rest.length
          ? `the unmatched \`TypeError\`${rest.length > 1 ? 's are' : ' is'} raised again as an \`ExceptionGroup\` and caught outside`
          : 'nothing is left over, so the outer handler does not run',
      ];
      return {
        code: `try:
    try:
        raise ExceptionGroup("batch", [${errors.map((e, i) => `${e}("e${i + 1}")`).join(', ')}])
    except* ValueError as g:
        print("value", len(g.exceptions))
    except* LookupError as g:
        print("lookup", [type(e).__name__ for e in g.exceptions])
except ExceptionGroup as rest:
    print("unhandled", [type(e).__name__ for e in rest.exceptions])`,
        output: lines.join('\n'),
        why: `Several \`except*\` clauses can run for one group. ${cap(notes.join('; '))}.`,
      };
    },
  }),
];

// ================================================================ iterators and generators

export const iteratorsGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- lazy generators
  ...generatedOutputs({
    family: 'py-generator-function',
    difficulty: 3,
    language: 'python',
    hints: ['A generator body runs only when a value is requested, and pauses at each `yield`.'],
    count: 7,
    exclude: ['[3, 2, 1]\n2\n1', '60'],
    params: (r) => {
      const values = r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 5);
      const m = r.int(2, 4);
      const hits = values.filter((v) => v % m === 0).length;
      if (hits < 2) return undefined;
      return { values, m, k: r.pick([1, 10, 100]) };
    },
    render: ({ values, m, k }) => {
      const lines = ['start'];
      let found = 0;
      const yielded: number[] = [];
      for (const v of values) {
        if (found === 2) break;
        lines.push(`check ${v}`);
        if (v % m === 0) {
          lines.push(String(v * k));
          yielded.push(v);
          found++;
        }
      }
      const unchecked = values.slice(values.indexOf(yielded[1]!) + 1);
      return {
        code: `def multiples(values):
    for v in values:
        print("check", v)
        if v % ${m} == 0:
            yield v${k === 1 ? '' : ` * ${k}`}

gen = multiples(${pyList(values)})
print("start")
print(next(gen))
print(next(gen))`,
        output: lines.join('\n'),
        why: `Calling \`multiples\` runs nothing, so \`start\` prints first. Each \`next\` resumes the loop until the next multiple of ${m}: first ${yielded[0]}, then ${yielded[1]}.${
          unchecked.length
            ? ` ${list(unchecked.map(String))} ${unchecked.length === 1 ? 'is' : 'are'} never checked, because nobody asks for a third value.`
            : ''
        }`,
      };
    },
  }),

  // ---------------------------------------------------------------- iterators remember their position
  ...generatedOutputs({
    family: 'py-iterable-vs-iterator',
    difficulty: 4,
    language: 'python',
    hints: ['An iterator remembers its position; a `for` loop over it does not restart it.'],
    count: 7,
    exclude: ['4.0\n[]', 'True False\n[3, 4]', '[(1, 2), (3, 4), (5, 6)]'],
    params: (r) => {
      const values = r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], r.int(5, 6));
      return { values, t: r.int(3, 9) };
    },
    render: ({ values, t }) => {
      const at = values.findIndex((v) => v > t);
      const breaks = at !== -1;
      const n = breaks ? values[at]! : values[values.length - 1]!;
      const rest = breaks ? values.slice(at + 1) : [];
      return {
        interesting: breaks && rest.length > 0,
        code: `it = iter(${pyList(values)})
for n in it:
    if n > ${t}:
        break
print(n, list(it))`,
        output: `${n} ${pyList(rest)}`,
        why: `The loop takes items from the iterator until ${n}, the first value above ${t}, and breaks. That item has already been consumed, so \`list(it)\` continues after it: ${pyList(rest)}.`,
      };
    },
  }),
  ...suffix('in')(
    generatedOutputs({
      family: 'py-iterable-vs-iterator',
      difficulty: 5,
      language: 'python',
      hints: ['`x in iterator` consumes items until it finds `x`, or until the end.'],
      count: 7,
      exclude: ['4.0\n[]', 'True False\n[3, 4]', '[(1, 2), (3, 4), (5, 6)]'],
      params: (r) => {
        const values = r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], r.int(5, 6));
        const a = r.pick(values);
        const before = values.slice(0, values.indexOf(a));
        const after = values.slice(values.indexOf(a) + 1);
        const roll = r.int(1, 10);
        const b =
          roll <= 4 && before.length
            ? r.pick(before)
            : roll <= 8 && after.length
              ? r.pick(after)
              : r.int(10, 12);
        return { values, a, b };
      },
      render: ({ values, a, b }) => {
        const ia = values.indexOf(a);
        const after = values.slice(ia + 1);
        const ib = after.indexOf(b);
        const bFound = ib !== -1;
        const rest = bFound ? after.slice(ib + 1) : [];
        const bWhy = bFound
          ? `\`${b} in it\` continues from there and finds ${b}, consuming it too`
          : values.includes(b)
            ? `${b} comes before ${a}, so it was already consumed: \`${b} in it\` searches the rest, finds nothing and exhausts the iterator`
            : `${b} is not in the data, so \`${b} in it\` exhausts the iterator`;
        return {
          code: `it = iter(${pyList(values)})
print(${a} in it, ${b} in it)
print(list(it))`,
          output: `True ${bFound ? 'True' : 'False'}\n${pyList(rest)}`,
          why: `\`${a} in it\` pulls items until it reaches ${a}, so everything up to and including ${a} is consumed. ${cap(bWhy)}. \`list(it)\` gets what is left: ${pyList(rest)}.`,
        };
      },
    }),
  ),
  ...suffix('z')(
    generatedOutputs({
      family: 'py-iterable-vs-iterator',
      difficulty: 4,
      language: 'python',
      hints: [
        'When every argument of `zip` is the same iterator, each tuple takes consecutive items.',
      ],
      count: 7,
      exclude: ['4.0\n[]', 'True False\n[3, 4]', '[(1, 2), (3, 4), (5, 6)]'],
      params: (r) => ({ start: r.int(0, 5), length: r.int(5, 10), k: r.int(2, 3) }),
      render: ({ start, length, k }) => {
        const items = Array.from({ length }, (_, i) => start + i);
        const groups: number[][] = [];
        for (let i = 0; i + k <= items.length; i += k) groups.push(items.slice(i, i + k));
        const dropped = items.slice(groups.length * k);
        return {
          code: `it = iter(range(${start}, ${start + length}))
print(list(zip(${Array(k).fill('it').join(', ')})))`,
          output: pyList(groups.map((g) => `(${g.join(', ')})`)),
          why: `${k === 2 ? 'Both' : 'All three'} arguments are the same iterator over ${start}…${start + length - 1}, so each tuple takes the next ${k} items.${
            dropped.length
              ? ` ${list(dropped.map(String))} ${dropped.length === 1 ? 'is' : 'are'} left over, not enough for a full tuple, and \`zip\` stops at the shortest input, so ${dropped.length === 1 ? 'it is' : 'they are'} dropped.`
              : ' The items divide evenly, so nothing is dropped.'
          }`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- yield from and return values
  ...generatedOutputs({
    family: 'py-generator-return-close',
    difficulty: 4,
    language: 'python',
    hints: [
      '`yield from` passes the inner values through and evaluates to the inner generator’s `return` value.',
    ],
    count: 7,
    exclude: ["['A', 'B', '2 lines']", 'after loop\nstream closed\nend'],
    params: (r) => ({
      values: r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], r.int(4, 5)),
      t: r.int(4, 9),
    }),
    render: ({ values, t }) => {
      const kept = values.filter((v) => v > t);
      return {
        interesting: kept.length > 0 && kept.length < values.length,
        code: `def keep(items):
    kept = 0
    for x in items:
        if x > ${t}:
            yield x
            kept += 1
    return kept

def report(items):
    total = yield from keep(items)
    yield f"kept {total}"

print(list(report(${pyList(values)})))`,
        output: pyList([...kept, q(`kept ${kept.length}`)]),
        why: `\`yield from keep(...)\` passes through ${list(kept.map(String))}, the values above ${t}. When \`keep\` finishes, its \`return kept\` (${kept.length}) becomes the value of the \`yield from\` expression, so \`report\` then yields \`'kept ${kept.length}'\`. \`list\` itself never sees a return value.`,
      };
    },
  }),
  ...suffix('c')(
    generatedOutputs({
      family: 'py-generator-return-close',
      difficulty: 4,
      language: 'python',
      hints: [
        '`break` only stops asking for values; a paused generator runs its `finally` when it is exhausted or closed.',
      ],
      count: 7,
      exclude: ["['A', 'B', '2 lines']", 'after loop\nstream closed\nend'],
      params: (r) => ({ n: r.int(3, 7), stop: r.int(1, 8) }),
      render: ({ n, stop }) => {
        const breaks = stop < n;
        const total = breaks ? (stop * (stop - 1)) / 2 : (n * (n - 1)) / 2;
        const lines = breaks
          ? [`after loop ${total}`, 'stream closed', 'end']
          : ['stream closed', `after loop ${total}`, 'end'];
        return {
          code: `def stream(n):
    try:
        for i in range(n):
            yield i
    finally:
        print("stream closed")

gen = stream(${n})
total = 0
for value in gen:
    if value == ${stop}:
        break
    total += value
print("after loop", total)
gen.close()
print("end")`,
          output: lines.join('\n'),
          why: breaks
            ? `The loop adds ${stop === 1 ? '0' : `0…${stop - 1}`} (total ${total}) and breaks at ${stop}, leaving the generator paused at \`yield\`. Its \`finally\` runs only when \`gen.close()\` raises \`GeneratorExit\` there, after \`after loop\`.`
            : `\`range(${n})\` never reaches ${stop}, so the loop runs to the end: the generator finishes, its \`finally\` prints \`stream closed\` before the loop exits, and the total is ${total}. \`close()\` on a finished generator does nothing.`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- itertools
  ...generatedOutputs({
    family: 'py-itertools',
    difficulty: 3,
    language: 'python',
    hints: ['`islice` takes items lazily; the iterator below continues where it stopped.'],
    count: 7,
    exclude: [
      '[100, 105, 110]\n115',
      '[100, 150, 120, 200]',
      "[('a', 'b', 'c'), ('d', 'e', 'f'), ('g',)]\n[4, 5]",
    ],
    params: (r) => ({
      start: r.int(0, 50),
      step: r.pick([-5, -3, -2, 2, 3, 4, 5, 10]),
      from: r.int(0, 2),
      take: r.int(2, 3),
    }),
    render: ({ start, step, from, take }) => {
      const at = (i: number) => start + i * step;
      const taken = Array.from({ length: take }, (_, i) => at(from + i));
      const next = at(from + take);
      const call = from === 0 ? `islice(ids, ${take})` : `islice(ids, ${from}, ${from + take})`;
      return {
        code: `from itertools import count, islice

ids = count(start=${start}, step=${step})
print(list(${call}))
print(next(ids))`,
        output: `${pyList(taken)}\n${next}`,
        why: `\`count\` yields ${start}, ${at(1)}, ${at(2)}, … (step ${step}). ${
          from === 0
            ? `\`${call}\` takes the first ${take}`
            : `\`${call}\` skips ${from === 1 ? 'the first value' : `the first ${from} values`} (consuming ${from === 1 ? 'it' : 'them'}) and takes the next ${take}`
        }: ${pyList(taken)}. \`islice\` stops without reading further, so \`next(ids)\` gives ${next}.`,
      };
    },
  }),
  ...suffix('t')(
    generatedOutputs({
      family: 'py-itertools',
      difficulty: 4,
      language: 'python',
      hints: [
        '`takewhile` stops at the first item that fails the test; `dropwhile` drops only the leading items that pass it.',
      ],
      count: 7,
      exclude: [
        '[100, 105, 110]\n115',
        '[100, 150, 120, 200]',
        "[('a', 'b', 'c'), ('d', 'e', 'f'), ('g',)]\n[4, 5]",
      ],
      params: (r) => ({
        data: Array.from({ length: r.int(5, 7) }, () => r.int(1, 12)),
        t: r.int(4, 8),
      }),
      render: ({ data, t }) => {
        const cut = data.findIndex((x) => x >= t);
        const take = cut === -1 ? data : data.slice(0, cut);
        const drop = cut === -1 ? [] : data.slice(cut);
        const filtered = data.filter((x) => x < t);
        return {
          interesting: cut > 0 && filtered.length > take.length,
          code: `from itertools import dropwhile, takewhile

data = ${pyList(data)}
print(list(takewhile(lambda x: x < ${t}, data)))
print(list(dropwhile(lambda x: x < ${t}, data)))
print([x for x in data if x < ${t}])`,
          output: [take, drop, filtered].map(pyList).join('\n'),
          why: `The first item that is not below ${t} is ${data[cut]}. \`takewhile\` stops there, giving ${pyList(take)}; \`dropwhile\` drops the items before it and keeps everything from it on, small values included: ${pyList(drop)}. Only the comprehension tests every item: ${pyList(filtered)}.`,
        };
      },
    }),
  ),
  ...suffix('g')(
    generatedOutputs({
      family: 'py-itertools',
      difficulty: 4,
      language: 'python',
      hints: ['`groupby` groups only consecutive equal items; sort first to group them all.'],
      count: 7,
      exclude: [
        '[100, 105, 110]\n115',
        '[100, 150, 120, 200]',
        "[('a', 'b', 'c'), ('d', 'e', 'f'), ('g',)]\n[4, 5]",
      ],
      params: (r) => ({
        word: Array.from({ length: r.int(6, 8) }, () => r.pick(['a', 'b', 'c'])).join(''),
      }),
      render: ({ word }) => {
        const runs: [string, number][] = [];
        for (const ch of word) {
          const last = runs[runs.length - 1];
          if (last && last[0] === ch) last[1]++;
          else runs.push([ch, 1]);
        }
        const sorted = [...new Set(word)]
          .sort()
          .map((ch): [string, number] => [ch, [...word].filter((c) => c === ch).length]);
        const show = (groups: readonly [string, number][]) =>
          pyList(groups.map(([k, n]) => `(${q(k)}, ${n})`));
        const split = [...new Set(runs.map(([k]) => k))].filter(
          (k) => runs.filter(([c]) => c === k).length > 1,
        );
        return {
          interesting: split.length > 0 && runs.length <= 6,
          code: `from itertools import groupby

word = "${word}"
print([(k, len(list(g))) for k, g in groupby(word)])
print([(k, len(list(g))) for k, g in groupby(sorted(word))])`,
          output: `${show(runs)}\n${show(sorted)}`,
          why: `\`groupby\` starts a new group whenever the key changes, so ${list(split.map((k) => `\`${q(k)}\``))} ${split.length === 1 ? 'appears' : 'appear'} in more than one group in \`${q(word)}\`. After \`sorted\`, equal letters are adjacent and each letter forms one group with its total count.`,
        };
      },
    }),
  ),
];

// ================================================================ type hints

interface HintArgs {
  readonly code: string;
  readonly result: string;
  readonly note: string;
}

const PLUS_ARGS: readonly HintArgs[] = [
  { code: '"py", "thon"', result: 'python', note: 'two strings concatenate' },
  { code: '[1, 2], [3]', result: '[1, 2, 3]', note: 'two lists concatenate' },
  { code: '1.5, 2', result: '3.5', note: 'a float and an int add to a float' },
  { code: 'True, True', result: '2', note: '`bool` is a subclass of `int`, so `True + True` is 2' },
  { code: '(1,), (2,)', result: '(1, 2)', note: 'two tuples concatenate' },
  { code: '"4", "2"', result: '42', note: 'digit strings concatenate, they are not added' },
];

const TIMES_ARGS: readonly HintArgs[] = [
  { code: '"ab", 3', result: 'ababab', note: 'a string times an int repeats it' },
  { code: '[0], 3', result: '[0, 0, 0]', note: 'a list times an int repeats its items' },
  { code: '2.5, 2', result: '5.0', note: 'a float times an int is a float' },
  { code: 'True, 7', result: '7', note: '`True` counts as 1' },
  { code: '(1, 2), 2', result: '(1, 2, 1, 2)', note: 'a tuple times an int repeats it' },
  { code: '"-", 4', result: '----', note: 'a string times an int repeats it' },
];

interface Annotation {
  readonly code: string;
  /** `repr` of the evaluated annotation; undefined: the name is not defined. */
  readonly value?: string;
}

const PARAM_TYPES: readonly Annotation[] = [
  { code: 'int', value: "<class 'int'>" },
  { code: 'str', value: "<class 'str'>" },
  { code: 'list[int]', value: 'list[int]' },
  { code: 'int | None', value: 'int | None' },
  { code: 'dict[str, int]', value: 'dict[str, int]' },
  { code: 'Event' },
  { code: 'User' },
  { code: 'Order' },
  { code: 'Invoice' },
];

const RETURN_TYPES: readonly Annotation[] = [
  { code: 'None', value: 'None' },
  { code: 'bool', value: "<class 'bool'>" },
  { code: 'float', value: "<class 'float'>" },
  { code: 'Response' },
  { code: 'Result' },
];

interface StackValue {
  readonly code: string;
  readonly str: string;
  readonly repr: string;
  readonly type: 'int' | 'str' | 'float' | 'None';
}

const STACK_VALUES: readonly StackValue[] = [
  { code: '1', str: '1', repr: '1', type: 'int' },
  { code: '42', str: '42', repr: '42', type: 'int' },
  { code: '7', str: '7', repr: '7', type: 'int' },
  { code: '"two"', str: 'two', repr: "'two'", type: 'str' },
  { code: '"x"', str: 'x', repr: "'x'", type: 'str' },
  { code: '"9"', str: '9', repr: "'9'", type: 'str' },
  { code: '2.5', str: '2.5', repr: '2.5', type: 'float' },
  { code: 'None', str: 'None', repr: 'None', type: 'None' },
];

export const typeHintsGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'py-hints-not-enforced',
    difficulty: 2,
    language: 'python',
    hints: ['Python does not check annotations when it calls a function.'],
    count: 7,
    exclude: ['python\n3.5', 'zero str'],
    params: (r) => {
      const times = r.chance(0.5);
      const [x, y] = r.sample(times ? TIMES_ARGS : PLUS_ARGS, 2) as [HintArgs, HintArgs];
      return { times, x, y, name: r.pick(['combine', 'add', 'total', 'merge']) };
    },
    render: ({ times, x, y, name }) => ({
      code: `def ${name}(a: int, b: int) -> int:
    return a ${times ? '*' : '+'} b

print(${name}(${x.code}))
print(${name}(${y.code}))`,
      output: `${x.result}\n${y.result}`,
      why: `The \`int\` annotations are not checked at run time: \`${times ? '*' : '+'}\` simply does what it does for the actual arguments. ${cap(x.note)}, and ${y.note}. A type checker such as mypy would flag ${x.result === y.result ? 'such calls' : 'calls like these'} before the program runs.`,
    }),
  }),
  ...generatedOutputs({
    family: 'py-generic-syntax',
    difficulty: 3,
    language: 'python',
    hints: ['`Stack[int]()` creates an ordinary instance: the type argument is not checked.'],
    count: 7,
    exclude: ["3 b\n['T']", 'two 1', '2 tuple[float, float] TypeAliasType'],
    params: (r) => {
      const values = r.sample(STACK_VALUES, 3);
      const declared = r.pick(['int', 'str'] as const);
      if (values.every((v) => v.type === declared)) return undefined;
      return { values, declared, fifo: r.chance(0.4) };
    },
    render: ({ values, declared, fifo }) => {
      const order = fifo ? values : [...values].reverse();
      const [first, second] = order as [StackValue, StackValue];
      const left = fifo ? values.slice(2) : values.slice(0, 1);
      const name = fifo ? 'Queue' : 'Stack';
      const wrong = values.filter((v) => v.type !== declared);
      return {
        code: `class ${name}[T]:
    def __init__(self) -> None:
        self.items: list[T] = []

    def push(self, item: T) -> None:
        self.items.append(item)

    def pop(self) -> T:
        return self.items.pop(${fifo ? '0' : ''})

s = ${name}[${declared}]()
for v in ${pyList(values.map((v) => v.code))}:
    s.push(v)
print(s.pop(), s.pop(), s.items)`,
        output: `${first.str} ${second.str} ${pyList(left.map((v) => v.repr))}`,
        why: `\`${name}[${declared}]()\` creates a plain \`${name}\`; nothing checks that ${list(wrong.map((v) => `\`${v.code}\``))} ${wrong.length === 1 ? 'is not' : 'are not'} ${declared === 'int' ? 'an' : 'a'} \`${declared}\`. \`pop(${fifo ? '0' : ''})\` removes from the ${fifo ? 'front (first in, first out)' : 'end (last in, first out)'}, so it returns \`${first.code}\` and then \`${second.code}\`; \`print\` shows strings without quotes, but the list shows the remaining item with \`repr\`.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-deferred-annotations',
    difficulty: 4,
    language: 'python',
    hints: ['In Python 3.14 annotations are evaluated only when something asks for their values.'],
    count: 7,
    exclude: [
      '2 1',
      "defined\n{'event': 'Event', 'return': 'Response'}\nNameError: name 'Event' is not defined",
    ],
    params: (r) => {
      const [a, b] = r.sample(PARAM_TYPES, 2) as [Annotation, Annotation];
      return { a, b, ret: r.pick(RETURN_TYPES), name: r.pick(['handle', 'process', 'notify']) };
    },
    render: ({ a, b, ret, name }) => {
      const entries: [string, Annotation][] = [
        ['a', a],
        ['b', b],
        ['return', ret],
      ];
      const missing = entries.find(([, t]) => t.value === undefined);
      const strings = `{${entries.map(([k, t]) => `${q(k)}: ${q(t.code)}`).join(', ')}}`;
      const second = missing
        ? `NameError: name '${missing[1].code}' is not defined`
        : `{${entries.map(([k, t]) => `${q(k)}: ${t.value}`).join(', ')}}`;
      return {
        code: `import annotationlib

def ${name}(a: ${a.code}, b: ${b.code}) -> ${ret.code}:
    return None

print(annotationlib.get_annotations(${name}, format=annotationlib.Format.STRING))
try:
    print(${name}.__annotations__)
except NameError as e:
    print("NameError:", e)`,
        output: `${strings}\n${second}`,
        why: `Defining \`${name}\` does not evaluate its annotations, and the \`STRING\` format returns their source text without evaluating anything. ${
          missing
            ? `\`__annotations__\` evaluates them in order (parameters, then the return), and \`${missing[1].code}\` is the first name that is not defined, so it raises \`NameError\`.`
            : 'Every name is defined, so `__annotations__` evaluates them to the real objects: classes print as `<class ...>`, while generic aliases and unions print as written.'
        }`,
      };
    },
  }),
];

// ================================================================ practical data processing

interface JsonEntry {
  readonly key: string;
  readonly py: string;
  readonly json: string;
  readonly change?: string;
}

const JSON_ENTRIES: readonly JsonEntry[] = [
  { key: 'ok', py: '"ok": True', json: '"ok": true' },
  { key: 'off', py: '"off": False', json: '"off": false' },
  { key: 'boss', py: '"boss": None', json: '"boss": null' },
  {
    key: 'tags',
    py: '"tags": ("a", "b")',
    json: '"tags": ["a", "b"]',
    change: 'the tuple in `tags` comes back as a list',
  },
  {
    key: 'pair',
    py: '"pair": (0, 1)',
    json: '"pair": [0, 1]',
    change: 'the tuple in `pair` comes back as a list',
  },
  {
    key: '1',
    py: '1: "pen"',
    json: '"1": "pen"',
    change: 'the int key `1` comes back as the string `"1"`',
  },
  {
    key: '2',
    py: '2: None',
    json: '"2": null',
    change: 'the int key `2` comes back as the string `"2"`',
  },
  { key: 'score', py: '"score": 9.5', json: '"score": 9.5' },
  { key: 'name', py: '"name": "Ana"', json: '"name": "Ana"' },
  { key: 'ids', py: '"ids": [3, 4]', json: '"ids": [3, 4]' },
  { key: 'qty', py: '"qty": 7', json: '"qty": 7' },
];

const NOTES: readonly { code: string; value: string }[] = [
  { code: '"plain"', value: 'plain' },
  { code: '"a, b"', value: 'a, b' },
  { code: `'say "hi"'`, value: 'say "hi"' },
  { code: `'5" tall'`, value: '5" tall' },
  { code: `"it's"`, value: "it's" },
  { code: '"x;y"', value: 'x;y' },
  { code: '"red,green"', value: 'red,green' },
];

const csvField = (v: string): string => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

const LINE_WORDS = ['ana', 'ben', 'cai', 'dev', 'eli'] as const;

const REGIONS = ['west', 'east', 'north', 'south'] as const;
const EVENTS = ['login', 'view', 'buy', 'logout'] as const;

const fmtCents = (c: number): string =>
  `${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}`;
const fmtMills = (m: number): string =>
  `${Math.floor(m / 1000)}.${String(m % 1000).padStart(3, '0')}`;
/** Positive mills to cents with Decimal's ROUND_HALF_UP or ROUND_HALF_EVEN. */
const roundMills = (m: number, even: boolean): number => {
  const down = Math.floor(m / 10);
  const rest = m % 10;
  if (rest > 5) return down + 1;
  if (rest < 5) return down;
  return even ? (down % 2 === 0 ? down : down + 1) : down + 1;
};
/** Python's `repr` of a float in a modest range (shortest round-trip digits, like JavaScript). */
const pyFloat = (x: number): string => (Number.isInteger(x) ? `${x}.0` : String(x));

export const practicalGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'py-json-roundtrip',
    difficulty: 3,
    language: 'python',
    hints: [
      '`json.dumps` writes `true`, `false` and `null`, turns tuples into arrays, and makes every object key a string.',
    ],
    count: 7,
    exclude: [
      '{"active": true, "manager": null, "tags": ["a", "b"], "score": 9.5}\n[\'a\', \'b\']',
      "{'1': 'pen', '2': 'ink'}\nNone pen",
    ],
    params: (r) => {
      const entries = r.sample(JSON_ENTRIES, 3);
      return entries.some((e) => /True|False|None/.test(e.py) || e.change)
        ? { entries }
        : undefined;
    },
    render: ({ entries }) => {
      const changes = entries.filter((e) => e.change).map((e) => e.change!);
      return {
        code: `import json

data = {${entries.map((e) => e.py).join(', ')}}
text = json.dumps(data)
print(text)
print(json.loads(text) == data)`,
        output: `{${entries.map((e) => e.json).join(', ')}}\n${changes.length ? 'False' : 'True'}`,
        why: `\`dumps\` writes JSON: \`True\`/\`False\`/\`None\` become \`true\`/\`false\`/\`null\`, tuples become arrays and keys become strings. ${
          changes.length
            ? `Parsing it back does not restore every Python type: ${list(changes)}, so the result is not equal to \`data\`.`
            : 'Every value here survives the round trip unchanged, so the parsed dict equals `data`.'
        }`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-csv-processing',
    difficulty: 3,
    language: 'python',
    hints: ['`csv` gives you strings; compare them as numbers only after converting them.'],
    count: 7,
    exclude: [
      '17.0',
      "2 Smith, Ana\n['\"Smith', ' Ana\"', 'Berlin']",
      'id,note\n1,"said ""hi"", left"',
    ],
    params: (r) => ({ qtys: r.sample([3, 5, 8, 9, 12, 25, 40, 75, 100, 150], r.int(3, 4)) }),
    render: ({ qtys }) => {
      const strs = qtys.map(String);
      const strMax = strs.reduce((a, b) => (b > a ? b : a));
      const intMax = Math.max(...qtys);
      const rows = qtys.map((n, i) => `${String.fromCharCode(65 + i)}${i + 1},${n}`);
      return {
        interesting: Number(strMax) !== intMax,
        code: `import csv
import io

data = io.StringIO("sku,qty\\n${rows.join('\\n')}\\n")
qtys = [row["qty"] for row in csv.DictReader(data)]
print(max(qtys), max(qtys, key=int), sum(map(int, qtys)))`,
        output: `${strMax} ${intMax} ${sum(qtys)}`,
        why: `Every CSV field is a string, so \`max(qtys)\` compares text character by character: \`'${strMax}'\` wins because its first character is the largest. \`key=int\` compares the numbers and finds ${intMax}; converting before \`sum\` gives ${sum(qtys)}.`,
      };
    },
  }),
  ...suffix('w')(
    generatedOutputs({
      family: 'py-csv-processing',
      difficulty: 4,
      language: 'python',
      hints: [
        '`csv.writer` quotes a field only when it contains the delimiter, a quote or a line break, and doubles quotes inside it.',
      ],
      count: 7,
      exclude: [
        '17.0',
        "2 Smith, Ana\n['\"Smith', ' Ana\"', 'Berlin']",
        'id,note\n1,"said ""hi"", left"',
      ],
      params: (r) => {
        const notes = r.sample(NOTES, 3);
        return notes.some((n) => csvField(n.value) !== n.value) ? { notes } : undefined;
      },
      render: ({ notes }) => {
        const quoted = notes.filter((n) => csvField(n.value) !== n.value);
        const plain = notes.filter((n) => csvField(n.value) === n.value);
        return {
          code: `import csv
import io

out = io.StringIO()
writer = csv.writer(out, lineterminator="\\n")
writer.writerow(["id", "note"])
${notes.map((n, i) => `writer.writerow([${i + 1}, ${n.code}])`).join('\n')}
print(out.getvalue(), end="")`,
          output: ['id,note', ...notes.map((n, i) => `${i + 1},${csvField(n.value)}`)].join('\n'),
          why: `${list(quoted.map((n) => `\`${n.value}\``))} ${quoted.length === 1 ? 'contains' : 'contain'} a comma or a quote, so the writer wraps ${quoted.length === 1 ? 'it' : 'them'} in quotes and doubles any inner quote.${
            plain.length
              ? ` ${list(plain.map((n) => `\`${n.value}\``))} ${plain.length === 1 ? 'needs' : 'need'} no quoting${plain.some((n) => /[';]/.test(n.value)) ? ' (an apostrophe or a semicolon is not special)' : ''}.`
              : ''
          } Numbers are written with \`str\`.`,
        };
      },
    }),
  ),
  ...generatedOutputs({
    family: 'py-text-file-lines',
    difficulty: 3,
    language: 'python',
    hints: [
      '`split("\\n")` leaves an empty string after a final newline; `splitlines()` does not.',
    ],
    count: 7,
    exclude: [
      "['ana\\n', 'ben\\n', '\\n', 'cai\\n']\n['ana', 'ben', 'cai']",
      "['ok', 'fail', 'ok', '']\n2",
    ],
    params: (r) => {
      const lines = r.sample(LINE_WORDS, r.int(2, 3)) as string[];
      const blank = r.pick(['', '  ']);
      lines.splice(r.int(1, lines.length - 1), 0, blank);
      return { lines, trailing: r.chance(0.7) };
    },
    render: ({ lines, trailing }) => {
      const text = lines.join('\n') + (trailing ? '\n' : '');
      const split = text.split('\n');
      const kept = lines.filter((l) => l.trim());
      const literal = text.replace(/\n/g, '\\n');
      const blank = lines.find((l) => !l.trim())!;
      return {
        code: `from pathlib import Path

path = Path("/tmp/names.txt")
path.write_text("${literal}", encoding="utf-8")
text = path.read_text(encoding="utf-8")
print(text.split("\\n"))
print(len(text.splitlines()), [l for l in text.splitlines() if l.strip()])`,
        output: `${pyList(split.map(q))}\n${lines.length} ${pyList(kept.map(q))}`,
        why: `${
          trailing
            ? '`split("\\n")` cuts at every newline, so the final newline leaves an empty string at the end; `splitlines()` does not'
            : 'The text has no final newline, so `split("\\n")` and `splitlines()` give the same pieces'
        }. The ${blank === '' ? 'empty line' : 'line of spaces'} \`${q(blank)}\` counts as a line (${lines.length} in all), but \`strip()\` makes it empty, so the filter drops it.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-grouping-aggregation',
    difficulty: 3,
    language: 'python',
    hints: [
      '`defaultdict(int)` starts every new key at 0; sort by `(-total, name)` for largest first with ties by name.',
    ],
    count: 7,
    exclude: ['west 150\neast 80\nnorth 80', 'ana 3 40.0 70\nben 1 50.0 50', "('view', 3) 6 0"],
    params: (r) => {
      const regions = r.sample(REGIONS, 3);
      const sales = Array.from({ length: r.int(4, 5) }, () => ({
        region: r.pick(regions),
        amount: r.int(1, 9) * 10,
      }));
      return { sales };
    },
    render: ({ sales }) => {
      const totals = new Map<string, number>();
      for (const s of sales) totals.set(s.region, (totals.get(s.region) ?? 0) + s.amount);
      const sorted = [...totals].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
      const tie = sorted.some((x, i) => i > 0 && sorted[i - 1]![1] === x[1]);
      const multi = [...totals.keys()].filter(
        (k) => sales.filter((s) => s.region === k).length > 1,
      );
      return {
        interesting: totals.size >= 2 && multi.length > 0,
        code: `from collections import defaultdict

sales = [
${sales.map((s) => `    {"region": "${s.region}", "amount": ${s.amount}},`).join('\n')}
]
totals = defaultdict(int)
for sale in sales:
    totals[sale["region"]] += sale["amount"]
for region, total in sorted(totals.items(), key=lambda kv: (-kv[1], kv[0])):
    print(region, total)`,
        output: sorted.map(([k, v]) => `${k} ${v}`).join('\n'),
        why: `The loop adds up each region: ${list(
          multi.map(
            (k) =>
              `${k} ${sales
                .filter((s) => s.region === k)
                .map((s) => s.amount)
                .join(' + ')} = ${totals.get(k)}`,
          ),
        )}. Sorting by negative total puts the largest first${tie ? ', and the name breaks the tie between equal totals' : ''}.`,
      };
    },
  }),
  ...suffix('c')(
    generatedOutputs({
      family: 'py-grouping-aggregation',
      difficulty: 4,
      language: 'python',
      hints: [
        '`most_common` sorts by count; equal counts keep the order in which the items were first seen.',
      ],
      count: 7,
      exclude: ['west 150\neast 80\nnorth 80', 'ana 3 40.0 70\nben 1 50.0 50', "('view', 3) 6 0"],
      params: (r) => ({
        log: Array.from({ length: r.int(6, 8) }, () => r.pick(EVENTS.slice(0, 3))),
        missing: r.pick(['refund', 'logout', 'error']),
      }),
      render: ({ log, missing }) => {
        const counts = new Map<string, number>();
        for (const e of log) counts.set(e, (counts.get(e) ?? 0) + 1);
        // Stable sort by count, descending: ties keep first-seen order, like Counter.most_common.
        const ranked = [...counts].sort((a, b) => b[1] - a[1]);
        const top = ranked.slice(0, 2);
        const tie = ranked.length > 2 && ranked[1]![1] === ranked[2]![1];
        const tieTop = ranked[0]![1] === ranked[1]?.[1];
        return {
          interesting: ranked.length === 3 && (tie || tieTop),
          code: `from collections import Counter

log = ${pyList(log.map(q))}
counts = Counter(log)
print(counts.most_common(2))
print(counts["${missing}"], len(counts))`,
          output: `${pyList(top.map(([k, n]) => `(${q(k)}, ${n})`))}\n${counts.get(missing) ?? 0} ${counts.size}`,
          why: `The counts are ${list(ranked.map(([k, n]) => `${k} ${n}`))}. ${
            tie
              ? `\`${ranked[1]![0]}\` and \`${ranked[2]![0]}\` tie with ${ranked[1]![1]}, and \`${ranked[1]![0]}\` was seen first, so it takes the second place.`
              : `\`${ranked[0]![0]}\` and \`${ranked[1]![0]}\` tie for first; \`${ranked[0]![0]}\` was seen first, so it comes first.`
          } A missing key counts as 0 and is not added, so there are still ${counts.size} keys.`,
        };
      },
    }),
  ),
  ...generatedOutputs({
    family: 'py-money-pipeline',
    difficulty: 5,
    language: 'python',
    hints: [
      'Rounding each line and rounding the total are different rules; `ROUND_HALF_EVEN` rounds a 5 to the even cent.',
    ],
    count: 7,
    exclude: ['1.02 1.01', 'books 12.350 12.35\ntoys 5.10 5.10'],
    params: (r) => ({
      mills: Array.from({ length: r.int(2, 3) }, () => r.int(1, 30) * 10 + r.pick([5, 5, 5, 4, 6])),
      even: r.chance(0.5),
    }),
    render: ({ mills, even }) => {
      const mode = even ? 'ROUND_HALF_EVEN' : 'ROUND_HALF_UP';
      const lineCents = mills.map((m) => roundMills(m, even));
      const perLine = sum(lineCents);
      const exact = sum(mills);
      const onTotal = roundMills(exact, even);
      return {
        interesting: perLine !== onTotal,
        code: `from decimal import Decimal, ${mode}

CENT = Decimal("0.01")
lines = [${mills.map((m) => `Decimal("${fmtMills(m)}")`).join(', ')}]
per_line = sum(l.quantize(CENT, rounding=${mode}) for l in lines)
on_total = sum(lines).quantize(CENT, rounding=${mode})
print(per_line, on_total)`,
        output: `${fmtCents(perLine)} ${fmtCents(onTotal)}`,
        why: `With \`${mode}\`${even ? ' (a 5 rounds to the even cent)' : ' (a 5 rounds up)'}, the lines round to ${list(lineCents.map(fmtCents))}, which add up to ${fmtCents(perLine)}. The exact total is ${fmtMills(exact)}, which rounds to ${fmtCents(onTotal)}. Which rule applies is a business decision; the code should make it explicit.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-json-customization',
    difficulty: 4,
    language: 'python',
    hints: ['`parse_float=Decimal` builds each number from the JSON text, digits and all.'],
    count: 7,
    exclude: [
      '{"due": "2026-12-01", "id": 7, "total": "19.90"}',
      '3.30',
      '{"b":[1,2],"a":"é"}\n"\\u00e9"',
    ],
    params: (r) => {
      const prices = Array.from({ length: 2 }, () => {
        const places = r.int(1, 2);
        const units = r.int(1, 99) * (places === 1 ? 10 : 1) + r.int(1, 5) * 100;
        return { units, places: units % 10 === 0 && r.chance(0.5) ? 2 : places };
      });
      return { prices };
    },
    render: ({ prices }) => {
      // Units are hundredths; `places` is how many decimals the JSON text shows.
      const text = (p: { units: number; places: number }) =>
        p.places === 2 ? fmtCents(p.units) : `${Math.floor(p.units / 100)}.${(p.units % 100) / 10}`;
      const places = Math.max(...prices.map((p) => p.places));
      const total = sum(prices.map((p) => p.units));
      const decimal =
        places === 2 ? fmtCents(total) : `${Math.floor(total / 100)}.${(total % 100) / 10}`;
      const float = pyFloat(prices.map((p) => Number(text(p))).reduce((a, b) => a + b, 0));
      const exactFloat = pyFloat(total / 100);
      return {
        interesting: float !== exactFloat,
        code: `import json
from decimal import Decimal

text = '{"prices": [${prices.map(text).join(', ')}]}'
exact = json.loads(text, parse_float=Decimal)
plain = json.loads(text)
print(sum(exact["prices"]), sum(plain["prices"]))`,
        output: `${decimal} ${float}`,
        why: `With \`parse_float=Decimal\` the prices are exact decimals, and their sum keeps the most decimal places of its inputs: \`${decimal}\`. The default parser makes binary floats, which cannot represent these values exactly, so their sum is \`${float}\`.`,
      };
    },
  }),
];
