import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs } from '../generated';

/**
 * Generated versions of the unit testing, dependency injection and
 * refactoring output questions (see ../generated.ts). Each `render` simulates
 * the program (the tiny test runner, the container's lifetimes and
 * registrations, the before and after versions of a refactoring) and builds
 * the explanation from the same steps; the build runs every program with the
 * real .NET runtime and fails on any difference.
 */

const csBool = (b: boolean): string => (b ? 'True' : 'False');
const arr = (xs: readonly number[]): string => `[${xs.join(', ')}]`;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const list = (items: readonly (string | number)[]): string =>
  items.length <= 1
    ? String(items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
/** Gives a template's ids their own prefix, so two templates can share a family. */
const prefixed = (prefix: string) => (q: QuestionSource) => ({
  ...q,
  id: q.id.replace('-gen-', `-gen-${prefix}`),
});

/** A `decimal` written with `digits` decimals prints with exactly those decimals in .NET. */
const dec = (cents: number, digits: number): string =>
  digits === 0 ? String(cents / 100) : (cents / 100).toFixed(digits);

const RUN = `static void Run(string name, Action test)
{
    try
    {
        test();
        Console.WriteLine($"PASS {name}");
    }
    catch (Exception e)
    {
        Console.WriteLine($"FAIL {name}: {e.Message}");
    }
}`;

const CHECK_EQUAL = `static class Check
{
    public static void Equal<T>(T expected, T actual)
    {
        if (!EqualityComparer<T>.Default.Equals(expected, actual))
            throw new Exception($"expected {expected}, got {actual}");
    }
}`;

// ---------------------------------------------------------------- cs-unit-testing

const FEES = ['4.95', '3.50', '5.00', '2.99', '6.25'] as const;

type BasketTest = 'StartsEmpty' | 'AddsOneItem' | 'AddsTwoItems' | 'ClearEmptiesBasket';

const BASKET_TESTS: Record<BasketTest, { body: string; run: (n: number) => [number, number] }> = {
  // Each returns [count after the test, expected count].
  StartsEmpty: {
    body: 'static void StartsEmpty() => Check.Equal(0, Basket.Items.Count);',
    run: (n) => [n, 0],
  },
  AddsOneItem: {
    body: `static void AddsOneItem()
{
    Basket.Items.Add("pen");
    Check.Equal(1, Basket.Items.Count);
}`,
    run: (n) => [n + 1, 1],
  },
  AddsTwoItems: {
    body: `static void AddsTwoItems()
{
    Basket.Items.Add("pen");
    Basket.Items.Add("ink");
    Check.Equal(2, Basket.Items.Count);
}`,
    run: (n) => [n + 2, 2],
  },
  ClearEmptiesBasket: {
    body: `static void ClearEmptiesBasket()
{
    Basket.Items.Clear();
    Check.Equal(0, Basket.Items.Count);
}`,
    run: () => [0, 0],
  },
};

type OrderTest = 'FirstOrderGetsIdOne' | 'IdsIncrease' | 'SecondOrderGetsIdTwo';

const ORDER_TESTS: Record<OrderTest, { body: string; run: (next: number) => [number, string?] }> = {
  // Each returns [orders created so far, failure message if it fails].
  FirstOrderGetsIdOne: {
    body: 'static void FirstOrderGetsIdOne() => Check.Equal(1, new Order().Id);',
    run: (n) => [n + 1, n + 1 === 1 ? undefined : `expected 1, got ${n + 1}`],
  },
  IdsIncrease: {
    body: `static void IdsIncrease()
{
    var a = new Order();
    var b = new Order();
    Check.Equal(a.Id + 1, b.Id);
}`,
    run: (n) => [n + 2],
  },
  SecondOrderGetsIdTwo: {
    body: `static void SecondOrderGetsIdTwo()
{
    new Order();
    Check.Equal(2, new Order().Id);
}`,
    run: (n) => [n + 2, n + 2 === 2 ? undefined : `expected 2, got ${n + 2}`],
  },
};

/** Shows a `double` the way .NET prints it (shortest round-trip; whole numbers without ".0"). */
const showDouble = (x: number): string => String(x);
/** A `double` literal as written in C# code. */
const doubleLiteral = (x: number): string => (Number.isInteger(x) ? x.toFixed(1) : String(x));

export const unitTestingGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'cs-test-runner-output',
    difficulty: 2,
    language: 'csharp',
    hints: [
      'An assertion that fails throws; the runner catches the exception, reports FAIL with its message, and moves on to the next test.',
    ],
    count: 8,
    exclude: [
      'FAIL free shipping from 50: expected 0, got 4.95\nPASS shipping below 50',
      "PASS negative quantity\nFAIL zero quantity: expected ArgumentOutOfRangeException\nFAIL missing name: Value cannot be null. (Parameter 'name')",
    ],
    params: (r) => {
      const t = r.pick([25, 30, 40, 50, 75, 100]);
      const cases = r.sample(['at', 'below', 'above', 'far'] as const, r.int(2, 3));
      return {
        t,
        fee: r.pick(FEES),
        op: r.pick(['>', '>='] as const),
        limit: t + r.pick([0, 0, 1, -1]),
        cases,
      };
    },
    render: ({ t, fee, op, limit, cases }) => {
      const amounts = { at: t * 100, below: t * 100 - 1, above: t * 100 + 1000, far: t * 50 };
      const cost = (cents: number) =>
        (op === '>' ? cents > limit * 100 : cents >= limit * 100) ? '0' : fee;
      const tests = cases.map((c) => {
        const cents = amounts[c];
        const expected = cents >= t * 100 ? '0' : fee;
        const amount = dec(cents, c === 'below' ? 2 : 0);
        const name =
          c === 'at'
            ? `free shipping from ${t}`
            : c === 'above'
              ? `free shipping at ${amount}`
              : `shipping at ${amount}`;
        const actual = cost(cents);
        return { name, amount, expected, actual, pass: expected === actual };
      });
      const failing = tests.filter((x) => !x.pass);
      const bug =
        limit === t
          ? op === '>'
            ? `\`>\` instead of \`>=\` at the boundary`
            : undefined
          : `the limit ${limit} instead of ${t}${op === '>' ? ', with `>`' : ''}`;
      return {
        interesting: failing.length >= 1,
        code: `// Rule: free shipping for orders of ${t} or more.
${tests.map((x) => `Run("${x.name}", () => Check.Equal(${x.expected === '0' ? '0m' : `${fee}m`}, Shipping.Cost(${x.amount}m)));`).join('\n')}

${RUN}

static class Shipping
{
    public static decimal Cost(decimal orderTotal) => orderTotal ${op} ${limit}m ? 0m : ${fee}m;
}

${CHECK_EQUAL}`,
        output: tests
          .map((x) =>
            x.pass ? `PASS ${x.name}` : `FAIL ${x.name}: expected ${x.expected}, got ${x.actual}`,
          )
          .join('\n'),
        why: `The code charges nothing when the total is ${op === '>' ? 'above' : 'at least'} ${limit}. ${cap(
          list(
            tests.map(
              (x) =>
                `for ${x.amount} it returns ${x.actual}${x.pass ? ' as expected' : `, not ${x.expected}`}`,
            ),
          ),
        )}. Each failing assertion throws; the runner prints FAIL with its message and still runs the next test.${bug ? ` The failing test caught a bug: ${bug}.` : ''}`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-test-isolation',
    difficulty: 4,
    language: 'csharp',
    hints: [
      'Static fields live for the whole process. Tests that share them see each other’s leftovers, so the result depends on the order the tests run in.',
    ],
    count: 8,
    exclude: [
      'PASS StartsEmpty\nPASS AddsOneItem\n-- other order --\nFAIL AddsOneItem: expected 1, got 2\nFAIL StartsEmpty: expected 0, got 2',
      'PASS IdsIncrease\nFAIL FirstOrderGetsIdOne: expected 1, got 3',
    ],
    params: (r) => {
      const runs = Array.from({ length: r.int(3, 4) }, () =>
        r.pick(['StartsEmpty', 'AddsOneItem', 'AddsTwoItems', 'ClearEmptiesBasket'] as const),
      );
      // Each test at most twice, never twice in a row: a realistic run order.
      if (runs.some((t, i) => runs[i - 1] === t || runs.filter((u) => u === t).length > 2))
        return undefined;
      return { runs };
    },
    render: ({ runs }) => {
      let n = 0;
      const lines: string[] = [];
      const states: string[] = [];
      for (const t of runs) {
        const [after, expected] = BASKET_TESTS[t].run(n);
        lines.push(
          after === expected ? `PASS ${t}` : `FAIL ${t}: expected ${expected}, got ${after}`,
        );
        states.push(`${t} leaves ${after}`);
        n = after;
      }
      const used = [...new Set(runs)];
      return {
        interesting:
          lines.some((l) => l.startsWith('PASS')) && lines.some((l) => l.startsWith('FAIL')),
        code: `${runs.map((t) => `Run(nameof(${t}), ${t});`).join('\n')}

${used.map((t) => BASKET_TESTS[t].body).join('\n\n')}

${RUN}

static class Basket
{
    public static readonly List<string> Items = [];
}

${CHECK_EQUAL}`,
        output: lines.join('\n'),
        why: `Every test uses the one static \`Basket.Items\` list, so each starts with what the previous tests left: ${list(states.map((s) => s.replace(' leaves ', ' leaves the count at ')))}. A test passes only if the leftovers happen to match what it expects. Give each test its own fresh instance, or reset shared state in setup, so the order does not matter.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-test-isolation',
    difficulty: 4,
    language: 'csharp',
    hints: [
      'Static fields live for the whole process. Tests that share them see each other’s leftovers, so the result depends on the order the tests run in.',
    ],
    count: 6,
    exclude: ['PASS IdsIncrease\nFAIL FirstOrderGetsIdOne: expected 1, got 3'],
    params: (r) => ({
      runs: r.sample(
        ['FirstOrderGetsIdOne', 'IdsIncrease', 'SecondOrderGetsIdTwo'] as const,
        r.int(2, 3),
      ),
    }),
    render: ({ runs }) => {
      let n = 0;
      const lines: string[] = [];
      const notes: string[] = [];
      for (const t of runs) {
        const [after, failure] = ORDER_TESTS[t].run(n);
        lines.push(failure ? `FAIL ${t}: ${failure}` : `PASS ${t}`);
        notes.push(
          `\`${t}\` creates ${after - n === 1 ? 'one order' : 'two orders'} (ids up to ${after})`,
        );
        n = after;
      }
      return {
        interesting: lines.some((l) => l.startsWith('FAIL')),
        code: `${runs.map((t) => `Run(nameof(${t}), ${t});`).join('\n')}

${runs.map((t) => ORDER_TESTS[t].body).join('\n\n')}

${RUN}

class Order
{
    private static int _next;
    public int Id { get; } = ++_next;
}

${CHECK_EQUAL}`,
        output: lines.join('\n'),
        why: `The id counter is static, so it keeps counting across tests: ${list(notes)}. \`IdsIncrease\` only compares two ids with each other, so it passes in any order; the tests that expect a specific id pass only when they happen to run early enough. Tests should not depend on process-wide counters.`,
      };
    },
  }).map(prefixed('o')),
  ...generatedOutputs({
    family: 'cs-test-coverage-limits',
    difficulty: 5,
    language: 'csharp',
    hints: [
      'Coverage says which lines ran during the tests, not whether the results were right for inputs nobody tried.',
    ],
    count: 8,
    exclude: [
      'PASS average of 2 and 4\nPASS average of one value\n1',
      'PASS member, big order\nPASS guest, small order\nFalse\nFalse',
    ],
    params: (r) => ({
      tests: Array.from({ length: r.int(2, 3) }, () =>
        Array.from({ length: r.pick([1, 2, 2, 4]) }, () => r.int(1, 9)),
      ),
      extra: [r.int(1, 9), r.int(1, 9)],
    }),
    render: ({ tests, extra }) => {
      const avg = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
      const intAvg = (xs: readonly number[]) =>
        Math.trunc(xs.reduce((a, b) => a + b, 0) / xs.length);
      const name = (xs: readonly number[]) =>
        xs.length === 1 ? `average of ${xs[0]} alone` : `average of ${list(xs)}`;
      const lines = tests.map((xs) =>
        avg(xs) === intAvg(xs)
          ? `PASS ${name(xs)}`
          : `FAIL ${name(xs)}: expected ${showDouble(avg(xs))}, got ${intAvg(xs)}`,
      );
      const passing = lines.every((l) => l.startsWith('PASS'));
      const extraWrong = avg(extra) !== intAvg(extra);
      return {
        interesting:
          new Set(tests.map((xs) => name(xs))).size === tests.length &&
          (passing ? extraWrong : true),
        code: `${tests.map((xs) => `Run("${name(xs)}", () => Check.Equal(${doubleLiteral(avg(xs))}, Stats.Average(${arr(xs)})));`).join('\n')}
Console.WriteLine(Stats.Average(${arr(extra)}));

${RUN}

static class Stats
{
    public static double Average(int[] values) => values.Sum() / values.Length;
}

${CHECK_EQUAL}`,
        output: [...lines, String(intAvg(extra))].join('\n'),
        why: `\`values.Sum() / values.Length\` is integer division of two \`int\`s, converted to \`double\` only afterwards, so the fraction is lost: ${list(
          [...tests, extra].map(
            (xs) =>
              `${xs.reduce((a, b) => a + b, 0)} / ${xs.length} gives ${intAvg(xs)}${avg(xs) === intAvg(xs) ? '' : ` instead of ${showDouble(avg(xs))}`}`,
          ),
        )}. ${passing ? 'Every test passes and covers every line, yet the method is wrong: the inputs happened to have whole averages.' : 'Only a test whose average has a fraction can catch the bug; full line coverage alone proves nothing.'} The fix is \`(double)values.Sum() / values.Length\`.`,
      };
    },
  }),
];

// ---------------------------------------------------------------- cs-solid-di

type Lifetime = 'Singleton' | 'Scoped' | 'Transient';
const LIFETIMES: readonly Lifetime[] = ['Singleton', 'Scoped', 'Transient'];
const SERVICES = ['Clock', 'Basket', 'Receipt'] as const;
const DISPOSABLES = ['DbSession', 'Cache', 'Mailer', 'FileLog'] as const;
const NOTIFIERS = ['Email', 'Sms', 'Push', 'Slack'] as const;

interface Registration {
  kind: 'Add' | 'TryAdd' | 'TryAddEnumerable';
  impl: string;
}

export const solidDiGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'cs-di-lifetimes',
    difficulty: 2,
    language: 'csharp',
    hints: [
      'Singleton: one instance for the app. Scoped: one per scope (in ASP.NET Core, per request). Transient: a new one every time it is resolved.',
    ],
    count: 8,
    exclude: [
      'True\nTrue\nFalse\nFalse',
      'end of request\nDbSession disposed\nshutting down\nCache disposed',
    ],
    params: (r) => ({
      lifetimes: SERVICES.map(() => r.pick(LIFETIMES)),
      checks: Array.from({ length: 4 }, () => ({
        service: r.int(0, 2),
        sameScope: r.chance(0.5),
      })),
    }),
    render: ({ lifetimes, checks }) => {
      const same = (l: Lifetime, sameScope: boolean) =>
        l === 'Singleton' || (l === 'Scoped' && sameScope);
      const results = checks.map((c) => same(lifetimes[c.service]!, c.sameScope));
      const reasons = checks.map((c, i) => {
        const l = lifetimes[c.service]!;
        return `\`${SERVICES[c.service]}\` (${l.toLowerCase()}) ${c.sameScope ? 'twice in one scope' : 'across two scopes'}: ${l === 'Singleton' ? 'always the same object' : l === 'Transient' ? 'a new object every resolve' : c.sameScope ? 'one per scope, so the same' : 'one per scope, so different'} (${csBool(results[i]!)})`;
      });
      const key = checks.map((c) => `${c.service}${c.sameScope}`);
      return {
        interesting:
          new Set(lifetimes).size >= 2 &&
          new Set(key).size === 4 &&
          new Set(checks.map((c) => lifetimes[c.service])).size >= 2,
        code: `using Microsoft.Extensions.DependencyInjection;

var services = new ServiceCollection();
${SERVICES.map((s, i) => `services.Add${lifetimes[i]}<${s}>();`).join('\n')}
using var provider = services.BuildServiceProvider();

using var scope1 = provider.CreateScope();
using var scope2 = provider.CreateScope();
var a = scope1.ServiceProvider;
var b = scope2.ServiceProvider;

${checks.map((c) => `Console.WriteLine(ReferenceEquals(a.GetRequiredService<${SERVICES[c.service]}>(), ${c.sameScope ? 'a' : 'b'}.GetRequiredService<${SERVICES[c.service]}>()));`).join('\n')}

class Clock { }
class Basket { }
class Receipt { }`,
        output: results.map(csBool).join('\n'),
        why: `${reasons.map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('. ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-di-lifetimes',
    difficulty: 2,
    language: 'csharp',
    hints: [
      'A scope disposes the scoped and transient services it created when it ends; singletons are disposed with the root provider. Disposal runs in reverse order of creation.',
    ],
    count: 7,
    exclude: ['end of request\nDbSession disposed\nshutting down\nCache disposed'],
    params: (r) => {
      const names = r.sample(DISPOSABLES, r.int(3, 4));
      return { names, lifetimes: names.map(() => r.pick(LIFETIMES)) };
    },
    render: ({ names, lifetimes }) => {
      const inScope = names.filter((_, i) => lifetimes[i] !== 'Singleton');
      const root = names.filter((_, i) => lifetimes[i] === 'Singleton');
      const out = [
        'end of request',
        ...[...inScope].reverse().map((n) => `${n} disposed`),
        'shutting down',
        ...[...root].reverse().map((n) => `${n} disposed`),
      ];
      return {
        interesting: inScope.length >= 2 && root.length >= 1,
        code: `using Microsoft.Extensions.DependencyInjection;

var services = new ServiceCollection();
${names.map((n, i) => `services.Add${lifetimes[i]}<${n}>();`).join('\n')}
var provider = services.BuildServiceProvider();

using (var scope = provider.CreateScope())
{
${names.map((n) => `    scope.ServiceProvider.GetRequiredService<${n}>();`).join('\n')}
    Console.WriteLine("end of request");
}
Console.WriteLine("shutting down");
provider.Dispose();

${names
  .map(
    (n) => `class ${n} : IDisposable
{
    public void Dispose() => Console.WriteLine("${n} disposed");
}`,
  )
  .join('\n\n')}`,
        output: out.join('\n'),
        why: `When the scope ends it disposes the services it created, ${list(inScope)} (${list([...new Set(lifetimes.filter((l) => l !== 'Singleton'))].sort().map((l) => l.toLowerCase()))}), in reverse order of creation. ${root.length === 1 ? `The singleton ${root[0]} belongs` : `The singletons ${list(root)} belong`} to the root provider, even though ${root.length === 1 ? 'it was' : 'they were'} resolved inside the scope, so ${root.length === 1 ? 'it is' : 'they are'} disposed only when the provider is${root.length > 1 ? ', again in reverse order' : ''}.`,
      };
    },
  }).map(prefixed('d')),
  ...generatedOutputs({
    family: 'cs-di-multiple-registrations',
    difficulty: 3,
    language: 'csharp',
    hints: [
      'Resolving a single service returns the last registration; resolving `IEnumerable<T>` returns all of them, in registration order. The `TryAdd…` methods skip a registration that already exists.',
    ],
    count: 8,
    exclude: ['push\nemail,sms,push', 'push\nemail,push'],
    params: (r) => ({
      regs: Array.from({ length: r.int(3, 5) }, (): Registration => ({
        kind: r.pick(['Add', 'Add', 'TryAdd', 'TryAddEnumerable'] as const),
        impl: r.pick(NOTIFIERS),
      })),
    }),
    render: ({ regs }) => {
      const kept: string[] = [];
      const notes: string[] = [];
      for (const reg of regs) {
        const call = `\`${reg.kind === 'TryAdd' ? 'TryAddSingleton' : 'TryAddEnumerable'}\` for ${reg.impl}Notifier`;
        if (reg.kind === 'Add') kept.push(reg.impl);
        else if (reg.kind === 'TryAdd') {
          if (kept.length === 0) kept.push(reg.impl);
          else notes.push(`${call} is skipped because \`INotifier\` is already registered`);
        } else if (!kept.includes(reg.impl)) kept.push(reg.impl);
        else notes.push(`${call} is skipped because ${reg.impl}Notifier is already registered`);
      }
      const ch = (impl: string) => impl.toLowerCase();
      const line = (reg: Registration) =>
        reg.kind === 'Add'
          ? `services.AddSingleton<INotifier, ${reg.impl}Notifier>();`
          : reg.kind === 'TryAdd'
            ? `services.TryAddSingleton<INotifier, ${reg.impl}Notifier>();`
            : `services.TryAddEnumerable(ServiceDescriptor.Singleton<INotifier, ${reg.impl}Notifier>());`;
      const impls = [...new Set(regs.map((r) => r.impl))];
      return {
        interesting:
          notes.length >= 1 &&
          new Set(notes).size === notes.length &&
          regs.some((r) => r.kind !== 'Add') &&
          kept.length >= 2,
        code: `using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

var services = new ServiceCollection();
${regs.map(line).join('\n')}
using var provider = services.BuildServiceProvider();

Console.WriteLine(provider.GetRequiredService<INotifier>().Channel);
Console.WriteLine(string.Join(",", provider.GetServices<INotifier>().Select(n => n.Channel)));

interface INotifier
{
    string Channel { get; }
}
${impls
  .map(
    (i) => `
class ${i}Notifier : INotifier
{
    public string Channel => "${ch(i)}";
}`,
  )
  .join('\n')}`,
        output: `${ch(kept[kept.length - 1]!)}\n${kept.map(ch).join(',')}`,
        why: `\`AddSingleton\` always adds another registration, even for an implementation that is already there. ${notes.map((n) => n.charAt(0).toUpperCase() + n.slice(1)).join('. ')}. That leaves ${list(kept.map(ch))}: a single resolve returns the last one, and \`GetServices\` returns all of them in registration order.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-di-captive-dependency',
    difficulty: 4,
    language: 'csharp',
    hints: [
      'A singleton is created once and keeps the dependencies it was given. What scope does a scoped dependency of a singleton come from?',
    ],
    count: 6,
    exclude: ['anonymous: viewed order\nanonymous: viewed order', 'rejected\nanonymous'],
    params: (r) => ({
      users: r.sample(['ada', 'linus', 'grace', 'alan', 'ken'], r.int(2, 3)),
      lifetime: r.pick(LIFETIMES),
      action: r.pick(['viewed order', 'paid invoice', 'changed address', 'logged in']),
    }),
    render: ({ users, lifetime, action }) => {
      const captive = lifetime === 'Singleton';
      return {
        code: `using Microsoft.Extensions.DependencyInjection;

var services = new ServiceCollection();
services.AddScoped<RequestContext>();
services.Add${lifetime}<AuditLog>();
using var provider = services.BuildServiceProvider();

foreach (var user in new[] { ${users.map((u) => `"${u}"`).join(', ')} })
{
    using var scope = provider.CreateScope();
    scope.ServiceProvider.GetRequiredService<RequestContext>().User = user;
    var log = scope.ServiceProvider.GetRequiredService<AuditLog>();
    Console.WriteLine(log.Write("${action}"));
}

class RequestContext
{
    public string User { get; set; } = "anonymous";
}

class AuditLog(RequestContext context)
{
    public string Write(string action) => $"{context.User}: {action}";
}`,
        output: users.map((u) => `${captive ? 'anonymous' : u}: ${action}`).join('\n'),
        why: captive
          ? 'This is a captive dependency: the singleton `AuditLog` is built once, from the root provider, so it captures a `RequestContext` from the root scope, not the one of the current request. Each request sets the user on its own context, which the log never sees. Without scope validation nothing warns you.'
          : `\`AuditLog\` is ${lifetime.toLowerCase()}, so it is created inside each scope and receives that scope’s \`RequestContext\`, the one whose \`User\` was just set. A ${lifetime.toLowerCase()} service may depend on a scoped one; only a singleton would capture a stale context.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-solid-liskov',
    difficulty: 4,
    language: 'csharp',
    hints: [
      'Code written against the base type must keep working with every subtype. Watch for overrides that throw or demand more than the base did.',
    ],
    count: 7,
    exclude: [
      'FileStore: saved 1\nReadOnlyFileStore: NotSupportedException',
      '7.2\nArgumentOutOfRangeException',
    ],
    params: (r) => ({
      amounts: r.sample([4, 6, 8, 12, 15, 20, 30], 2),
      base: r.pick([90, 85, 95]),
      student: r.pick([80, 70, 75]),
      min: r.pick([10, 15, 25]),
    }),
    render: ({ amounts, base, student, min }) => {
      const rate = (p: number) => (p % 10 === 0 ? `0.${p / 10}` : `0.${p}`);
      const digits = (p: number) => (p % 10 === 0 ? 1 : 2);
      const apply = (amount: number, p: number) => ((amount * p) / 100).toFixed(digits(p));
      const lines: string[] = [];
      const notes: string[] = [];
      for (const a of amounts) {
        lines.push(apply(a, base));
        if (a < min) {
          lines.push('ArgumentOutOfRangeException');
          notes.push(`${a} is fine for \`Discount\` but below the subclass’s minimum of ${min}`);
        } else {
          lines.push(apply(a, student));
          notes.push(`${a} meets both preconditions`);
        }
      }
      return {
        interesting: amounts.some((a) => a < min) && amounts.some((a) => a >= min),
        code: `decimal[] amounts = [${amounts.map((a) => `${a}m`).join(', ')}];
Discount[] discounts = [new Discount(), new StudentDiscount()];
foreach (var amount in amounts)
{
    foreach (var discount in discounts)
    {
        try
        {
            Console.WriteLine(discount.Apply(amount));
        }
        catch (Exception e)
        {
            Console.WriteLine(e.GetType().Name);
        }
    }
}

class Discount
{
    public virtual decimal Apply(decimal amount)
    {
        ArgumentOutOfRangeException.ThrowIfNegative(amount);
        return amount * ${rate(base)}m;
    }
}

class StudentDiscount : Discount
{
    public override decimal Apply(decimal amount)
    {
        if (amount < ${min}m)
            throw new ArgumentOutOfRangeException(nameof(amount), "students need a total of ${min} or more");
        return amount * ${rate(student)}m;
    }
}`,
        output: lines.join('\n'),
        why: `${notes.map((n) => n.charAt(0).toUpperCase() + n.slice(1)).join('. ')}. \`StudentDiscount\` demands more than its base class (a stronger precondition), so code written against \`Discount\` breaks when handed the subtype: a Liskov substitution violation. A \`decimal\` product keeps the decimals of its factors, which is why ${amounts[0]} × ${rate(base)} prints ${apply(amounts[0]!, base)}.`,
      };
    },
  }),
];

// ---------------------------------------------------------------- cs-refactoring

type GuardRule = 'paid' | 'stock' | 'country';
const GUARD: Record<GuardRule, { code: string; result: string; fails: (o: Ord) => boolean }> = {
  paid: { code: 'if (!order.IsPaid) return "unpaid";', result: 'unpaid', fails: (o) => !o.paid },
  stock: {
    code: 'if (!order.InStock) return "out of stock";',
    result: 'out of stock',
    fails: (o) => !o.stock,
  },
  country: {
    code: 'if (order.Country == "") return "missing country";',
    result: 'missing country',
    fails: (o) => o.country === '',
  },
};
interface Ord {
  paid: boolean;
  stock: boolean;
  country: string;
}

export const refactoringGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'cs-refactor-guard-clause-order',
    difficulty: 2,
    language: 'csharp',
    hints: [
      'Guard clauses run top to bottom; the first one whose condition holds decides the result.',
    ],
    count: 8,
    exclude: [
      'no order\nunpaid\nout of stock\nmissing country',
      'missing country\nunpaid\nmissing country',
    ],
    params: (r) => ({
      order: r.sample(['paid', 'stock', 'country'] as const, 3),
      orders: Array.from({ length: 3 }, (): Ord => ({
        paid: r.chance(0.5),
        stock: r.chance(0.5),
        country: r.pick(['', 'NL', 'DE']),
      })),
    }),
    render: ({ order, orders }) => {
      const result = (o: Ord) =>
        order.map((g) => GUARD[g]).find((g) => g.fails(o))?.result ?? 'ship';
      const results = orders.map(result);
      const multi = orders.filter((o) => order.filter((g) => GUARD[g].fails(o)).length >= 2);
      const show = (o: Ord) =>
        `new Order(${o.paid ? 'true' : 'false'}, ${o.stock ? 'true' : 'false'}, "${o.country}")`;
      return {
        interesting:
          multi.length >= 1 &&
          new Set(orders.map((o) => JSON.stringify(o))).size === orders.length &&
          new Set(results).size >= 2,
        code: `${orders.map((o) => `Console.WriteLine(CanShip(${show(o)}));`).join('\n')}

static string CanShip(Order? order)
{
    if (order is null) return "no order";
${order.map((g) => `    ${GUARD[g].code}`).join('\n')}
    return "ship";
}

record Order(bool IsPaid, bool InStock, string Country);`,
        output: results.join('\n'),
        why: `The guards are checked in the order ${list(order.map((g) => `\`${GUARD[g].result}\``))}, and the first one that holds decides. ${multi.length === 1 ? 'One order fails' : `${multi.length === 2 ? 'Two' : 'Three'} orders fail`} several checks, but only the earliest guard is reported: the order of the guards is the priority of the rules, so reordering them while refactoring changes the answers.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-refactor-behaviour-preserving',
    difficulty: 3,
    language: 'csharp',
    hints: [
      'A refactoring changes the structure, not the behavior: the before and after versions must print the same results for the same inputs.',
    ],
    count: 6,
    exclude: ['4.75 4.75\n10.875 10.875\n15 15', 'A B C F A\nA B C F A'],
    params: (r) => ({
      a: r.pick([85, 90, 95]),
      b: r.pick([70, 75, 80]),
      c: r.pick([50, 55, 60]),
      scores: Array.from({ length: 5 }, () =>
        r.pick([45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100]),
      ),
    }),
    render: ({ a, b, c, scores }) => {
      const grade = (s: number) => (s >= a ? 'A' : s >= b ? 'B' : s >= c ? 'C' : 'F');
      const line = scores.map(grade).join(' ');
      const edge = scores.filter((s) => s === a || s === b || s === c);
      return {
        interesting: new Set(scores.map(grade)).size >= 3 && edge.length >= 1,
        code: `int[] scores = ${arr(scores)};
Console.WriteLine(string.Join(" ", scores.Select(Before)));
Console.WriteLine(string.Join(" ", scores.Select(After)));

static string Before(int score)
{
    if (score >= ${a}) return "A";
    if (score >= ${b}) return "B";
    if (score >= ${c}) return "C";
    return "F";
}

static string After(int score) => score switch
{
    >= ${a} => "A",
    >= ${b} => "B",
    >= ${c} => "C",
    _ => "F",
};`,
        output: `${line}\n${line}`,
        why: `The switch expression checks its arms top to bottom, exactly like the chain of \`if\`s, with the same \`>=\` boundaries, so both lines are ${line}. Scores exactly on a boundary (${list([...new Set(edge)])}) get the higher grade in both versions: a correct refactoring keeps every boundary as it was.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-refactor-pure-functions',
    difficulty: 3,
    language: 'csharp',
    hints: [
      'A pure function’s result depends only on its arguments, and it changes nothing outside itself. Look for hidden state and mutated inputs.',
    ],
    count: 6,
    exclude: ['10,20\n10,20,30', '90.0\n100'],
    params: (r) => ({
      prices: r.sample([5, 10, 15, 20, 25, 30, 40, 50], r.int(3, 5)),
      take: r.int(2, 3),
    }),
    render: ({ prices, take }) => {
      const sorted = [...prices].sort((x, y) => x - y);
      return {
        interesting: take < prices.length && sorted.join() !== prices.join(),
        code: `var prices = new List<decimal> { ${prices.map((p) => `${p}m`).join(', ')} };
var cheapest = Cheapest(prices, ${take});
Console.WriteLine(string.Join(",", cheapest));
Console.WriteLine(string.Join(",", prices));

static List<decimal> Cheapest(List<decimal> items, int count)
{
    items.Sort();
    return items.GetRange(0, count);
}`,
        output: `${sorted.slice(0, take).join(',')}\n${sorted.join(',')}`,
        why: `\`List<T>.Sort\` sorts in place, so asking for the ${take} cheapest prices also reorders the caller’s list, from ${prices.join(',')} to ${sorted.join(',')}. A pure version, \`items.Order().Take(count).ToList()\`, leaves the input alone.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-refactor-subtle-change',
    difficulty: 4,
    language: 'csharp',
    hints: [
      'Each program prints the result of the original and of a “refactored” version. Check them for the same inputs: are they really equal?',
    ],
    count: 7,
    exclude: ['75\n0', '0 0\n0.05 0.05\n0.10 0.05'],
    params: (r) => {
      const total = r.pick([2, 4, 5, 8, 10, 20, 25]);
      return { done: r.int(1, total + total / 2), total };
    },
    render: ({ done, total }) => {
      const before = (done * 100) / total;
      const after = Math.trunc(done / total) * 100;
      return {
        interesting: before !== after,
        code: `int done = ${done}, total = ${total};
Console.WriteLine(Before(done, total));
Console.WriteLine(After(done, total));

static decimal Before(int done, int total) => done * 100m / total;

static decimal After(int done, int total) => Percent(done, total);

static decimal Percent(int part, int whole) => part / whole * 100;`,
        output: `${before}\n${after}`,
        why: `In \`Before\`, \`done * 100m\` is a \`decimal\`, so the division is done in decimal and keeps any fraction: ${done * 100} / ${total} = ${before}. The extracted \`Percent\` divides two \`int\`s first: ${done} / ${total} is ${Math.trunc(done / total)} in integer division, times 100 is ${after}, and only then converted to \`decimal\`. Extract Method must keep the types and the order of evaluation.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'cs-refactor-subtle-change',
    difficulty: 4,
    language: 'csharp',
    hints: [
      'Each program prints the result of the original and of a “refactored” version. Check them for the same inputs: are they really equal?',
    ],
    count: 6,
    exclude: ['75\n0', '0 0\n0.05 0.05\n0.10 0.05'],
    params: (r) => {
      const [lo, hi] = r.sample([50, 100, 200, 500, 1000], 2).sort((x, y) => x - y) as [
        number,
        number,
      ];
      return {
        lo,
        hi,
        loRate: r.pick(['0.02', '0.05', '0.03']),
        hiRate: r.pick(['0.10', '0.15', '0.08']),
        totals: r.sample([20, 60, 150, 300, 700, 1500], 3).sort((x, y) => x - y),
      };
    },
    render: ({ lo, hi, loRate, hiRate, totals }) => {
      const before = (t: number) => (t >= hi ? hiRate : t >= lo ? loRate : '0');
      const after = (t: number) => (t >= lo ? loRate : '0');
      const wrong = totals.filter((t) => before(t) !== after(t));
      return {
        interesting: wrong.length >= 1 && totals.some((t) => before(t) === after(t)),
        code: `decimal[] totals = [${totals.map((t) => `${t}m`).join(', ')}];
foreach (var t in totals)
    Console.WriteLine($"{Before(t)} {After(t)}");

static decimal Before(decimal total)
{
    if (total >= ${hi}m) return ${hiRate}m;
    if (total >= ${lo}m) return ${loRate}m;
    return 0m;
}

static decimal After(decimal total) =>
    Discounts.Tiers.FirstOrDefault(t => total >= t.Min).Rate;

static class Discounts
{
    public static readonly (decimal Min, decimal Rate)[] Tiers = [(${lo}m, ${loRate}m), (${hi}m, ${hiRate}m)];
}`,
        output: totals.map((t) => `${before(t)} ${after(t)}`).join('\n'),
        why: `The original checks the highest tier first. The table lists the tiers from low to high, and \`FirstOrDefault\` returns the first one that matches, so any total of ${hi} or more already matches the ${lo} tier: ${list(wrong)} ${wrong.length === 1 ? 'gets' : 'get'} ${loRate} instead of ${hiRate}.${totals.some((t) => t < lo) ? ' When no tier matches, `FirstOrDefault` returns the default tuple, whose rate is 0, which happens to be right.' : ''} Order the table from the highest minimum down.`,
      };
    },
  }).map(prefixed('t')),
  ...generatedOutputs({
    family: 'cs-refactor-side-effect-change',
    difficulty: 5,
    language: 'csharp',
    hints: [
      '`&&` skips its right operand when the left one is false. Pulling a call out of a condition can change what runs.',
    ],
    count: 6,
    exclude: ['2 [ada,linus]\n2 [ada,,linus]', 'linus linus\nada InvalidOperationException'],
    params: (r) => ({
      names: Array.from({ length: r.int(3, 5) }, () =>
        r.chance(0.35) ? '' : r.pick(['ada', 'linus', 'grace', 'ken', 'alan']),
      ),
    }),
    render: ({ names }) => {
      const valid = names.filter((n) => n !== '');
      const empties = names.length - valid.length;
      return {
        interesting: empties >= 1 && valid.length >= 1,
        code: `var db = new List<string>();
string[] names = [${names.map((n) => `"${n}"`).join(', ')}];
Console.WriteLine(Before(names, db) + " [" + string.Join(",", db) + "]");
db.Clear();
Console.WriteLine(After(names, db) + " [" + string.Join(",", db) + "]");

static int Before(string[] names, List<string> db)
{
    int count = 0;
    foreach (var name in names)
        if (name != "" && Save(name, db)) count++;
    return count;
}

static int After(string[] names, List<string> db)
{
    int count = 0;
    foreach (var name in names)
    {
        bool saved = Save(name, db);
        bool valid = name != "";
        if (valid && saved) count++;
    }
    return count;
}

static bool Save(string name, List<string> db)
{
    db.Add(name);
    return true;
}`,
        output: `${valid.length} [${valid.join(',')}]\n${valid.length} [${names.join(',')}]`,
        why: `In \`Before\`, \`&&\` short-circuits: for ${empties === 1 ? 'the empty name' : `the ${empties} empty names`} \`Save\` is never called. \`After\` calls \`Save\` for every name before validating, so ${empties === 1 ? 'the empty name is' : 'the empty names are'} stored too. The count is ${valid.length} both times, so a test that checks only the count still passes.`,
      };
    },
  }),
];
