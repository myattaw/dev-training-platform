import type { QuestionSource } from '@pracstack/content-model';
import { web } from './builders';
import { list, programOutputs, sentence, sentences, webOutputs } from './generated-shared';

/**
 * Generated versions of the middleware and dependency injection output
 * questions. Each `render` follows the pipeline (or the container, the
 * configuration builder, the options factory, the logger filter rules) step
 * by step; the build runs every program and fails on any difference.
 */

// ================================================================ Middleware pipeline

type MiddlewareKind = 'wrap' | 'before' | 'after';

const MIDDLEWARE_NAMES = ['log', 'auth', 'cache', 'timing', 'cors', 'gzip'] as const;

const middleware = (name: string, kind: MiddlewareKind): string =>
  [
    'app.Use(async (context, next) =>',
    '{',
    ...(kind !== 'after' ? [`    Console.WriteLine("${name} in");`] : []),
    '    await next(context);',
    ...(kind !== 'before' ? [`    Console.WriteLine("${name} out");`] : []),
    '});',
  ].join('\n');

const orderTraceGenerated = webOutputs({
  family: 'aspnet-mw-order-trace',
  difficulty: 1,
  hints: [
    'Each middleware runs its code before `next` on the way in, and its code after `next` on the way out.',
  ],
  count: 8,
  exclude: ['before\nendpoint\nafter', 'A in\nB in\nendpoint\nB out\nA out'],
  params: (r) => {
    const names = r.sample(MIDDLEWARE_NAMES, r.int(2, 3));
    const kinds = names.map(() => r.pick(['wrap', 'wrap', 'before', 'after'] as const));
    // At least one middleware must print on the way out, or there is no nesting to see.
    if (!kinds.some((k) => k !== 'before')) return undefined;
    return { names, kinds, mapFirst: r.chance(0.35) };
  },
  render: ({ names, kinds, mapFirst }) => {
    const ins = names.filter((_, i) => kinds[i] !== 'after').map((n) => `${n} in`);
    const outs = names
      .map((n, i) => ({ n, k: kinds[i] }))
      .filter((x) => x.k !== 'before')
      .reverse()
      .map((x) => `${x.n} out`);
    const endpoint = 'app.MapGet("/", () => { Console.WriteLine("endpoint"); return "hi"; });';
    const uses = names.map((n, i) => middleware(n, kinds[i]!));
    const outsText = outs.map((o) => `"${o}"`);
    return {
      code: web({
        app: (mapFirst ? [endpoint, ...uses] : [...uses, endpoint]).join('\n'),
        client: 'await http.GetAsync("/");',
      }),
      output: [...ins, 'endpoint', ...outs].join('\n'),
      why: `Middleware runs in registration order on the way in, then the endpoint, then the code after \`await next(context)\` in reverse order on the way out${
        outsText.length ? ` (${list(outsText)})` : ''
      }.${
        kinds.includes('after')
          ? ' A middleware that prints only after `next` prints nothing on the way in.'
          : ''
      }${
        mapFirst
          ? ' `MapGet` comes first in the code, but with `WebApplication` endpoints always run at the end of the pipeline, after every middleware.'
          : ''
      }`,
    };
  },
});

// ---------------------------------------------------------------- short-circuiting

const SECRETS = ['s3cret', 'open-door', 'key-42', 'letmein'] as const;

const shortCircuitGenerated = webOutputs({
  family: 'aspnet-mw-short-circuit',
  difficulty: 2,
  hints: ['Follow each request: which middleware returns without calling `next`?'],
  count: 8,
  exclude: [
    'check key\n401\ncheck key\nlog request\nendpoint\n200',
    'pong\npass through\ntiming\norders',
  ],
  params: (r) => {
    const secret = r.pick(SECRETS);
    const keys = r.sample(
      [null, secret, secret.toUpperCase(), 'wrong', secret] as const,
      r.int(2, 3),
    );
    if (!keys.includes(secret) || keys.every((k) => k === secret)) return undefined;
    return { secret, keys, logFirst: r.chance(0.5) };
  },
  render: ({ secret, keys, logFirst }) => {
    const gate = `app.Use(async (context, next) =>
{
    Console.WriteLine("check key");
    if (context.Request.Headers["X-Api-Key"] != "${secret}")
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return;
    }
    await next(context);
});`;
    const log = `app.Use(async (context, next) =>
{
    Console.WriteLine("log request");
    await next(context);
});`;
    const trace = (key: string | null): string[] => {
      const ok = key === secret;
      const first = logFirst ? ['log request', 'check key'] : ['check key'];
      if (!ok) return [...first, '401'];
      return [...first, ...(logFirst ? [] : ['log request']), 'endpoint', '200'];
    };
    const describe = (key: string | null) =>
      key === null
        ? 'without the header'
        : key === secret
          ? `with "${key}"`
          : key === secret.toUpperCase()
            ? `with "${key}" (the comparison is case-sensitive)`
            : `with "${key}"`;
    return {
      code: web({
        app: `${(logFirst ? [log, gate] : [gate, log]).join('\n')}
app.MapGet("/data", () => { Console.WriteLine("endpoint"); return "data"; });`,
        client: `async Task Send(string? key)
{
    var request = new HttpRequestMessage(HttpMethod.Get, "/data");
    if (key is not null) request.Headers.Add("X-Api-Key", key);
    Console.WriteLine((int)(await http.SendAsync(request)).StatusCode);
}

${keys.map((k) => `await Send(${k === null ? 'null' : `"${k}"`});`).join('\n')}`,
      }),
      output: keys.flatMap(trace).join('\n'),
      why: `${
        logFirst
          ? 'The logging middleware is registered first, so it prints for every request, before the key check.'
          : 'The key check is registered first, so the logging middleware only runs for requests it lets through.'
      } A request ${list(
        keys
          .filter((k) => k !== secret)
          .map(describe)
          .filter((d, i, all) => all.indexOf(d) === i),
      )} gets 401 and never reaches the endpoint: the check returns without calling \`next\`. With "${secret}" the request flows on to the endpoint: 200.`,
    };
  },
});

// ---------------------------------------------------------------- Use, Run, Map, UseWhen

type Component = 'map' | 'when' | 'everyone';

const BRANCHES = ['admin', 'legacy', 'metrics'] as const;
const WHEN_PREFIXES = ['api', 'shop'] as const;

const startsWithSegments = (path: string, prefix: string) =>
  path.toLowerCase() === prefix.toLowerCase() ||
  path.toLowerCase().startsWith(`${prefix.toLowerCase()}/`);

const useRunMapGenerated = webOutputs({
  family: 'aspnet-mw-use-run-map',
  difficulty: 3,
  hints: [
    '`Run` is terminal, `Map` branches by path for good, `UseWhen` branches and rejoins. Endpoints run at the end of the main pipeline.',
  ],
  count: 8,
  exclude: [
    'A in\nrun\nA out\nfrom Run',
    'admin branch, path /users\nmain pipeline',
    'api only\neveryone\neveryone',
  ],
  params: (r) => {
    const b = r.pick(BRANCHES);
    const w = r.pick(WHEN_PREFIXES);
    const order = r.sample(['map', 'when', 'everyone'] as const, 3);
    const paths = r.sample(
      [`/${w}/items`, '/home', `/${b}/users`, `/${b.toUpperCase()}/reports`, `/${b}x`],
      r.int(2, 3),
    );
    if (!paths.some((p) => startsWithSegments(p, `/${b}`))) return undefined;
    return { b, w, order, paths };
  },
  render: ({ b, w, order, paths }) => {
    const code: Record<Component, string> = {
      map: `app.Map("/${b}", branch => branch.Run(async context =>
{
    Console.WriteLine($"${b} branch, path {context.Request.Path}");
    await context.Response.WriteAsync("${b}");
}));`,
      when: `app.UseWhen(context => context.Request.Path.StartsWithSegments("/${w}"), branch =>
    branch.Use(async (context, next) =>
    {
        Console.WriteLine("${w} only");
        await next(context);
    }));`,
      everyone: `app.Use(async (context, next) =>
{
    Console.WriteLine("everyone");
    await next(context);
});`,
    };
    const endpoints = [`/${w}/items`, '/home'];
    const run = (path: string): string[] => {
      const lines: string[] = [];
      for (const c of order) {
        if (c === 'everyone') lines.push('everyone');
        if (c === 'when' && startsWithSegments(path, `/${w}`)) lines.push(`${w} only`);
        if (c === 'map' && startsWithSegments(path, `/${b}`))
          return [...lines, `${b} branch, path ${path.slice(b.length + 1)}`, '-> 200'];
      }
      return [...lines, endpoints.includes(path) ? '-> 200' : '-> 404'];
    };
    const after = order.slice(order.indexOf('map') + 1);
    const skipped = after.map((c) => (c === 'when' ? `the \`${w}\` middleware` : '"everyone"'));
    const notes = paths.map((p) =>
      startsWithSegments(p, `/${b}`)
        ? `\`${p}\` enters the \`Map\` branch${p.includes(b.toUpperCase()) ? ' (segments match ignoring case)' : ''}: the branch sees the path without \`/${b}\`, and its \`Run\` ends the request${
            skipped.length ? `, so ${list(skipped)}, registered after \`Map\`, never runs` : ''
          }`
        : p === `/${b}x`
          ? `\`${p}\` does not start with the segment \`/${b}\`, so it stays in the main pipeline and finds no endpoint: 404`
          : `\`${p}\` stays in the main pipeline${startsWithSegments(p, `/${w}`) ? `, where \`UseWhen\` adds the \`${w}\` middleware and rejoins,` : ''} and reaches its endpoint`,
    );
    return {
      code: web({
        app: `${order.map((c) => code[c]).join('\n')}
app.MapGet("/${w}/items", () => "items");
app.MapGet("/home", () => "home");`,
        client: `foreach (var path in new[] { ${paths.map((p) => `"${p}"`).join(', ')} })
    Console.WriteLine($"-> {(int)(await http.GetAsync(path)).StatusCode}");`,
      }),
      output: paths.flatMap(run).join('\n'),
      why: `Middleware runs in registration order. ${sentences(notes)}`,
    };
  },
});

// ---------------------------------------------------------------- exception handler placement

const MESSAGES = ['disk full', 'timeout', 'bad state', 'lost connection'] as const;

const exceptionPlacementGenerated = webOutputs({
  family: 'aspnet-mw-exception-placement',
  difficulty: 4,
  hints: [
    'A try/catch in middleware only covers what runs inside its `await next(context)`. And once the response has started, its status line and headers are already sent.',
  ],
  count: 7,
  exclude: [
    'handled crash\n500 friendly error\n500',
    'too late to change the status\n200 partial report',
  ],
  params: (r) => {
    const [crash, fail] = r.sample(MESSAGES, 2) as [string, string];
    const paths = r.sample(['/crash', '/fail', '/ok'] as const, r.int(2, 3));
    if (!paths.includes('/fail')) return undefined;
    return { crash, fail, paths, handlerFirst: r.chance(0.5) };
  },
  render: ({ crash, fail, paths, handlerFirst }) => {
    const thrower = `app.Use(async (context, next) =>
{
    if (context.Request.Path == "/fail") throw new InvalidOperationException("${fail}");
    await next(context);
});`;
    const handler = `app.Use(async (context, next) =>
{
    try
    {
        await next(context);
    }
    catch (Exception ex)
    {
        Console.WriteLine($"handled {ex.Message}");
        context.Response.StatusCode = 500;
        await context.Response.WriteAsync("friendly error");
    }
});`;
    const result = (p: string): string[] =>
      p === '/ok'
        ? ['200 ok']
        : p === '/crash'
          ? [`handled ${crash}`, '500 friendly error']
          : handlerFirst
            ? [`handled ${fail}`, '500 friendly error']
            : ['500'];
    const notes = paths.map((p) =>
      p === '/ok'
        ? '`/ok` succeeds'
        : p === '/crash'
          ? "the endpoint behind `/crash` runs inside the handler's `next`, so its exception is caught"
          : handlerFirst
            ? 'the `/fail` middleware is registered after the handler, so its exception is caught too'
            : 'the `/fail` middleware throws before the handler is reached, so the server sends its default 500 with an empty body and nothing is printed',
    );
    return {
      code: web({
        app: `${(handlerFirst ? [handler, thrower] : [thrower, handler]).join('\n')}
app.MapGet("/crash", string () => throw new InvalidOperationException("${crash}"));
app.MapGet("/ok", () => "ok");`,
        client: `foreach (var path in new[] { ${paths.map((p) => `"${p}"`).join(', ')} })
{
    var res = await http.GetAsync(path);
    Console.WriteLine($"{(int)res.StatusCode} {await res.Content.ReadAsStringAsync()}");
}`,
      }),
      output: paths.flatMap(result).join('\n'),
      why: `${sentences(notes)} ${handlerFirst ? 'Because the handler is registered first, it covers every later middleware and the endpoints.' : 'Registered first, the handler would have covered the `/fail` middleware too.'}`,
    };
  },
});

// ---------------------------------------------------------------- where routing runs

const DISPLAY_NAMES = ['list orders', 'get cart', 'health check', 'show profile'] as const;
const ORDINALS = ['first', 'second', 'third'] as const;

const routingPositionGenerated = webOutputs({
  family: 'aspnet-mw-routing-position',
  difficulty: 5,
  hints: [
    '`HttpContext.GetEndpoint()` is set by the routing middleware. Where does `WebApplication` put routing if you do not call `UseRouting` yourself?',
  ],
  count: 7,
  exclude: ['first: none\nsecond: list orders', 'first: list orders'],
  params: (r) => {
    const n = r.int(2, 3);
    const routing = r.chance(0.2) ? undefined : r.int(1, n - 1);
    const unmatched = r.chance(0.4);
    // The name follows the structure: versions that differ only in the name are not new.
    const name =
      DISPLAY_NAMES[(n * 3 + (routing ?? 0) * 2 + (unmatched ? 1 : 0)) % DISPLAY_NAMES.length]!;
    return { n, routing, name, unmatched };
  },
  render: ({ n, routing, name, unmatched }) => {
    const names = ORDINALS.slice(0, n);
    const parts: string[] = [];
    names.forEach((label, i) => {
      if (routing === i) parts.push('app.UseRouting();');
      parts.push(`app.Use(async (context, next) =>
{
    Console.WriteLine($"${label}: {context.GetEndpoint()?.DisplayName ?? "none"}");
    await next(context);
});`);
    });
    const sees = (i: number) => routing === undefined || i >= routing;
    const lines = (matched: boolean) =>
      names.map((label, i) => `${label}: ${matched && sees(i) ? name : 'none'}`);
    const before = names.filter((_, i) => !sees(i));
    return {
      code: web({
        app: `${parts.join('\n')}
app.MapGet("/orders", () => "orders").WithDisplayName("${name}");`,
        client: `await http.GetAsync("/orders");${unmatched ? '\nawait http.GetAsync("/missing");' : ''}`,
      }),
      output: [...lines(true), ...(unmatched ? lines(false) : [])].join('\n'),
      why: `${
        routing === undefined
          ? 'Without an explicit `UseRouting()`, `WebApplication` adds routing at the start of the pipeline, so every middleware already sees the selected endpoint.'
          : `\`UseRouting()\` selects the endpoint at that point in the pipeline: ${list(before.map((b) => `"${b}"`))} ${before.length === 1 ? 'runs' : 'run'} before it and ${before.length === 1 ? 'sees' : 'see'} none; the rest see "${name}".`
      }${unmatched ? ' `/missing` matches no endpoint, so every middleware sees none.' : ''}`,
    };
  },
});

export const middlewareGenerated: readonly QuestionSource[] = [
  ...orderTraceGenerated,
  ...shortCircuitGenerated,
  ...useRunMapGenerated,
  ...exceptionPlacementGenerated,
  ...routingPositionGenerated,
];

// ================================================================ Dependency injection and configuration

type Lifetime = 'Singleton' | 'Scoped' | 'Transient';

const lifetimesGenerated = webOutputs({
  family: 'aspnet-di-lifetimes-live',
  difficulty: 2,
  hints: [
    'Within one request, a scoped service is resolved once; a transient is new each time; a singleton is shared across requests.',
  ],
  count: 7,
  exclude: ['True 1 False\nTrue 2 False', '2\n2'],
  params: (r) => ({
    lifetime: r.pick(['Singleton', 'Scoped', 'Transient'] as const satisfies Lifetime[]),
    calls: r.int(1, 3),
    requests: r.int(2, 3),
  }),
  render: ({ lifetime, calls, requests }) => {
    const results = Array.from({ length: requests }, (_, i) =>
      lifetime === 'Singleton' ? (i + 1) * (calls + 1) : lifetime === 'Scoped' ? calls + 1 : 1,
    );
    const firstCalls =
      calls === 1 ? '    first.Next();' : `    for (var i = 0; i < ${calls}; i++) first.Next();`;
    return {
      code: web({
        services: `builder.Services.Add${lifetime}<Counter>();`,
        app: `app.MapGet("/", (Counter first, Counter second) =>
{
${firstCalls}
    return second.Next();
});`,
        client: Array.from(
          { length: requests },
          () => 'Console.WriteLine(await http.GetStringAsync("/"));',
        ).join('\n'),
        types: 'class Counter { private int n; public int Next() => ++n; }',
      }),
      output: results.join('\n'),
      why:
        lifetime === 'Singleton'
          ? `A singleton is one instance for the whole app: \`first\` and \`second\` are the same counter, and it keeps counting across requests. Each request adds ${calls + 1}, so the requests print ${list(results.map(String))}.`
          : lifetime === 'Scoped'
            ? `A scoped service is one instance per request: \`first\` and \`second\` are the same counter, so \`second.Next()\` returns ${calls + 1} after ${calls} call${calls === 1 ? '' : 's'} on \`first\`. The next request gets a new counter and prints ${calls + 1} again.`
            : `A transient service is a new instance every time it is resolved: \`second\` is a different counter from \`first\`, so its first \`Next()\` returns 1 in every request.`,
    };
  },
});

// ---------------------------------------------------------------- configuration precedence

interface ConfigSource {
  readonly label: string;
  readonly kind: 'memory' | 'cli';
  readonly values: Readonly<Record<string, string>>;
  readonly lowercase?: boolean;
}

const HOSTS = ['localhost', 'mail.internal', 'smtp.example.com', 'relay.local'] as const;
const PORTS = ['25', '587', '2525', '465'] as const;
const USERS = ['app', 'mailer', 'noreply', 'ops'] as const;
const KEYS = ['Host', 'Port', 'User'] as const;

const configPrecedenceGenerated = programOutputs({
  family: 'aspnet-di-config-precedence',
  difficulty: 2,
  hints: [
    'Configuration sources are read in the order they are added; a later source overrides keys from earlier ones.',
  ],
  count: 8,
  exclude: ['localhost:587', 'cli.internal:2525', '25'],
  params: (r) => {
    // Every source sets a different value for a key, so the answer shows which source won.
    const columns = [r.sample(HOSTS, 3), r.sample(PORTS, 3), r.sample(USERS, 3)];
    const base = columns.map((c) => c[0]!);
    const prod = columns.map((c) => c[1]!);
    const prodKeys = r.sample(KEYS, r.int(1, 2));
    const cliKey = r.pick(KEYS);
    const cliValue = columns[KEYS.indexOf(cliKey)]![2]!;
    const sources: ConfigSource[] = [
      {
        label: 'defaults (appsettings.json)',
        kind: 'memory',
        values: { Host: base[0], Port: base[1], User: base[2] },
      },
      {
        label: 'production overrides (appsettings.Production.json)',
        kind: 'memory',
        values: Object.fromEntries(prodKeys.map((k) => [k, prod[KEYS.indexOf(k)]!])),
      },
      {
        label: 'command line',
        kind: 'cli',
        values: { [cliKey]: cliValue },
        lowercase: r.chance(0.3),
      },
    ];
    return { sources: r.sample(sources, 3) };
  },
  render: ({ sources }) => {
    const winner = (key: string) =>
      [...sources].reverse().find((s) => s.values[key] !== undefined)!;
    const final = Object.fromEntries(KEYS.map((k) => [k, winner(k).values[k]!]));
    const winners = new Set(KEYS.map((k) => winner(k).label));
    const source = (s: ConfigSource) =>
      s.kind === 'cli'
        ? `    // ${s.label}
    .AddCommandLine([${Object.entries(s.values)
      .map(([k, v]) => `"--${s.lowercase ? `smtp:${k.toLowerCase()}` : `Smtp:${k}`}=${v}"`)
      .join(', ')}])`
        : `    // ${s.label}
    .AddInMemoryCollection(new Dictionary<string, string?>
    {
${Object.entries(s.values)
  .map(([k, v]) => `        ["Smtp:${k}"] = "${v}",`)
  .join('\n')}
    })`;
    const notes = KEYS.map((k) => `\`${k}\` from the ${winner(k).label.replace(/ \(.*\)$/, '')}`);
    const lower = sources.find((s) => s.lowercase);
    return {
      // The point is the merge: the answer must come from more than one source.
      interesting: winners.size > 1,
      code: `using Microsoft.Extensions.Configuration;

var config = new ConfigurationBuilder()
${sources.map(source).join('\n')}
    .Build();

Console.WriteLine($"{config["Smtp:Host"]}:{config["Smtp:Port"]} as {config["Smtp:User"]}");`,
      output: `${final['Host']}:${final['Port']} as ${final['User']}`,
      why: `Each key takes its value from the last source that sets it, in the order the sources were added: ${list(notes)}.${
        lower && Object.keys(lower.values).some((k) => winner(k) === lower)
          ? ' Configuration keys ignore case, so the lowercase command-line key overrides the same setting.'
          : ''
      }`,
    };
  },
});

// ---------------------------------------------------------------- options: configure order

type OptionStep =
  | { kind: 'set'; value: number }
  | { kind: 'bind' }
  | { kind: 'post'; value: number }
  | { kind: 'times'; value: number };

const optionsGenerated = programOutputs({
  family: 'aspnet-di-options-binding',
  difficulty: 3,
  hints: [
    'Binding copies matching keys onto the options object; every `Configure` step runs in registration order when the options are first created, and `PostConfigure` steps run after all of them.',
  ],
  count: 8,
  exclude: ['5 200 True', '5871', 'provider built\nbinding failed'],
  params: (r) => {
    const all: OptionStep[] = [
      { kind: 'set', value: r.pick([2525, 465, 25, 1025]) },
      { kind: 'bind' },
      { kind: 'post', value: r.int(1, 9) },
      { kind: 'times', value: r.int(2, 3) },
    ];
    const steps = r.sample(all, r.int(3, 4));
    const hasPort = r.chance(0.7);
    const post = steps.findIndex((s) => s.kind === 'post');
    const bind = steps.some((s) => s.kind === 'bind');
    // The traps: PostConfigure registered before a Configure step, or a section without Port.
    if (!(post >= 0 && post < steps.length - 1) && !(bind && !hasPort)) return undefined;
    return {
      steps,
      hasPort,
      port: r.pick([587, 2587, 8025]),
      host: r.pick(['mail.internal', 'smtp.example.com']),
    };
  },
  render: ({ steps, hasPort, port, host }) => {
    let value = 25;
    let shownHost = 'localhost';
    const trace: string[] = [];
    const apply = (s: OptionStep) => {
      if (s.kind === 'set') {
        value = s.value;
        trace.push(`set ${value}`);
      } else if (s.kind === 'bind') {
        shownHost = host;
        if (hasPort) {
          value = port;
          trace.push(`bind ${port}`);
        } else trace.push('bind (no Port key, so it stays ' + value + ')');
      } else if (s.kind === 'times') {
        value *= s.value;
        trace.push(`× ${s.value} = ${value}`);
      } else {
        value += s.value;
        trace.push(`PostConfigure + ${s.value} = ${value}`);
      }
    };
    steps.filter((s) => s.kind !== 'post').forEach(apply);
    steps.filter((s) => s.kind === 'post').forEach(apply);
    const line = (s: OptionStep) =>
      s.kind === 'set'
        ? `services.Configure<SmtpOptions>(o => o.Port = ${s.value});`
        : s.kind === 'bind'
          ? 'services.Configure<SmtpOptions>(config.GetSection("Smtp"));'
          : s.kind === 'times'
            ? `services.Configure<SmtpOptions>(o => o.Port *= ${s.value});`
            : `services.PostConfigure<SmtpOptions>(o => o.Port += ${s.value});`;
    const settings = [
      `["Smtp:Host"] = "${host}"`,
      ...(hasPort ? [`["Smtp:Port"] = "${port}"`] : []),
    ];
    return {
      code: `using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

var config = new ConfigurationBuilder()
    .AddInMemoryCollection(new Dictionary<string, string?> { ${settings.join(', ')} })
    .Build();

var services = new ServiceCollection();
${steps.map(line).join('\n')}
var options = services.BuildServiceProvider().GetRequiredService<IOptions<SmtpOptions>>().Value;
Console.WriteLine($"{options.Host} {options.Port}");

class SmtpOptions
{
    public string Host { get; set; } = "localhost";
    public int Port { get; set; } = 25;
}`,
      output: `${shownHost} ${value}`,
      why: `The options start at localhost 25. The \`Configure\` steps run in registration order${
        steps.some((s) => s.kind === 'post')
          ? ' and every `PostConfigure` runs after them, wherever it was registered'
          : ''
      }: ${trace.join(', then ')}.${
        steps.some((s) => s.kind === 'bind')
          ? ` Binding sets \`Host\` to ${host}${hasPort ? '' : ' and leaves `Port` alone, since the section has no `Port` key'}.`
          : ' Nothing binds the configuration section, so `Host` keeps its initializer.'
      }`,
    };
  },
});

// ---------------------------------------------------------------- multiple registrations

interface RegistrationOp {
  readonly kind: 'Add' | 'TryAdd' | 'Replace';
  readonly impl: string;
}

const NOTIFIERS = ['Email', 'Sms', 'Push', 'Fake'] as const;

const registrationsGenerated = programOutputs({
  family: 'aspnet-di-registrations',
  difficulty: 3,
  hints: [
    'Resolving one service returns the last registration; resolving `IEnumerable<T>` returns all of them. `TryAdd*` only adds when nothing is registered yet, and `Replace` swaps out the first registration.',
  ],
  count: 8,
  exclude: ['sms\nemail,sms', 'email\n1', 'fake\n1'],
  params: (r) => {
    const impls = r.sample(NOTIFIERS, r.int(3, 4));
    const ops: RegistrationOp[] = impls.map((impl, i) => ({
      impl,
      kind: i === 0 ? 'Add' : r.pick(['Add', 'TryAdd', 'Replace'] as const),
    }));
    if (!ops.some((o) => o.kind !== 'Add')) return undefined;
    return { ops };
  },
  render: ({ ops }) => {
    const registered: string[] = [];
    const notes: string[] = [];
    for (const op of ops) {
      const name = op.impl.toLowerCase();
      if (op.kind === 'Add') {
        registered.push(name);
        notes.push(`\`AddSingleton\` appends ${name}`);
      } else if (op.kind === 'TryAdd') {
        if (registered.length === 0) {
          registered.push(name);
          notes.push(`\`TryAddSingleton\` adds ${name}`);
        } else
          notes.push(
            `\`TryAddSingleton\` skips ${name}, because \`INotifier\` is already registered`,
          );
      } else {
        const removed = registered.shift();
        registered.push(name);
        notes.push(
          removed
            ? `\`Replace\` removes the first registration (${removed}) and appends ${name}`
            : `\`Replace\` finds nothing to remove and adds ${name}`,
        );
      }
    }
    const line = (op: RegistrationOp) =>
      op.kind === 'Add'
        ? `services.AddSingleton<INotifier, ${op.impl}Notifier>();`
        : op.kind === 'TryAdd'
          ? `services.TryAddSingleton<INotifier, ${op.impl}Notifier>();`
          : `services.Replace(ServiceDescriptor.Singleton<INotifier, ${op.impl}Notifier>());`;
    return {
      code: `using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

var services = new ServiceCollection();
${ops.map(line).join('\n')}
var provider = services.BuildServiceProvider();
Console.WriteLine(provider.GetRequiredService<INotifier>().Name);
Console.WriteLine(string.Join(",", provider.GetServices<INotifier>().Select(n => n.Name)));

interface INotifier { string Name { get; } }
${ops.map((o) => `class ${o.impl}Notifier : INotifier { public string Name => "${o.impl.toLowerCase()}"; }`).join('\n')}`,
      output: `${registered[registered.length - 1]}\n${registered.join(',')}`,
      why: `${sentence(notes.join('; '))}. That leaves ${registered.join(', ')}: resolving one \`INotifier\` gives the last (${registered[registered.length - 1]}), and \`GetServices\` returns all of them in order.`,
    };
  },
});

// ---------------------------------------------------------------- log filtering

const LEVELS = ['Trace', 'Debug', 'Information', 'Warning', 'Error'] as const;
type Level = (typeof LEVELS)[number];
const rank = (l: Level) => LEVELS.indexOf(l);

/** Categories with the messages they log. */
const CATEGORIES: Readonly<Record<string, readonly string[]>> = {
  'Orders.Api': ['order placed', 'order rejected', 'cart loaded'],
  'Orders.Worker': ['retrying export', 'export done', 'queue empty'],
  'Payments.Gateway': ['calling gateway', 'gateway timeout', 'card declined'],
  'Payments.Refunds': ['refund issued', 'refund failed'],
  'Shipping.Labels': ['label printed', 'printer offline'],
};
const RULE_PREFIXES = ['Orders', 'Payments', 'Orders.Worker', 'Shipping'] as const;

const logMethod = (l: Level) => `Log${l}`;

const logFilteringGenerated = programOutputs({
  family: 'aspnet-di-log-filtering',
  difficulty: 4,
  hints: [
    'A filter for a category applies to every category that starts with it; the most specific rule wins, otherwise the minimum level applies.',
  ],
  count: 8,
  exclude: [
    'Error Orders.Api: order failed\nDebug Payments.Gateway: calling gateway',
    'Warning Microsoft.AspNetCore.Server: slow request\nInformation Shop.Orders: order placed',
  ],
  params: (r) => {
    const min = r.pick(['Information', 'Warning'] as const satisfies Level[]);
    const prefixes = r.sample(RULE_PREFIXES, r.int(1, 2));
    const rules = prefixes.map((p) => ({
      prefix: p,
      // A rule at the minimum level changes nothing.
      level: r.pick(
        (['Debug', 'Information', 'Warning', 'Error'] as const).filter((l) => l !== min),
      ),
    }));
    const used = new Set<string>();
    const calls = Array.from({ length: 4 }, () => {
      const category = r.pick(Object.keys(CATEGORIES));
      const message = r.pick(CATEGORIES[category]!);
      if (used.has(message)) return undefined;
      used.add(message);
      return {
        category,
        level: r.pick(['Debug', 'Information', 'Warning', 'Error'] as const satisfies Level[]),
        message,
      };
    });
    if (calls.some((c) => c === undefined)) return undefined;
    return { min, rules, calls: calls.map((c) => c!) };
  },
  render: ({ min, rules, calls }) => {
    const ruleFor = (category: string) =>
      rules
        .filter((x) => category.toLowerCase().startsWith(x.prefix.toLowerCase()))
        .sort((a, b) => b.prefix.length - a.prefix.length)[0];
    const results = calls.map((c) => {
      const rule = ruleFor(c.category);
      const threshold = rule?.level ?? min;
      return { ...c, rule, threshold, kept: rank(c.level) >= rank(threshold) };
    });
    const kept = results.filter((x) => x.kept);
    const notes = results.map(
      (x) =>
        `${x.level} for ${x.category} is ${x.kept ? 'kept' : 'dropped'} (${
          x.rule ? `rule "${x.rule.prefix}": ${x.threshold}` : `minimum ${x.threshold}`
        })`,
    );
    return {
      // Some lines kept, some dropped, and at least one decided differently by a rule than by the minimum.
      interesting:
        kept.length > 0 &&
        kept.length < results.length &&
        results.some((x) => x.rule && x.kept !== rank(x.level) >= rank(min)),
      code: `using Microsoft.Extensions.Logging;

using var factory = LoggerFactory.Create(logging =>
{
    logging.SetMinimumLevel(LogLevel.${min});
${rules.map((x) => `    logging.AddFilter("${x.prefix}", LogLevel.${x.level});`).join('\n')}
    logging.AddProvider(new LineProvider());
});
${calls.map((c) => `factory.CreateLogger("${c.category}").${logMethod(c.level)}("${c.message}");`).join('\n')}

class LineProvider : ILoggerProvider
{
    public ILogger CreateLogger(string category) => new LineLogger(category);
    public void Dispose() { }
}

class LineLogger(string category) : ILogger
{
    public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
    public bool IsEnabled(LogLevel level) => true;
    public void Log<TState>(LogLevel level, EventId id, TState state, Exception? error,
        Func<TState, Exception?, string> format) =>
        Console.WriteLine($"{level} {category}: {format(state, error)}");
}`,
      output: kept.map((x) => `${x.level} ${x.category}: ${x.message}`).join('\n'),
      why: `Each category uses the longest rule whose name it starts with, or else the minimum level ${min}: ${notes.join('; ')}.`,
    };
  },
});

export const diConfigGenerated: readonly QuestionSource[] = [
  ...lifetimesGenerated,
  ...configPrecedenceGenerated,
  ...optionsGenerated,
  ...registrationsGenerated,
  ...logFilteringGenerated,
];
