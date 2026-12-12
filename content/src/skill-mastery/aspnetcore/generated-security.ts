import type { QuestionSource } from '@pracstack/content-model';
import type { Rng } from '../generated';
import { web } from './builders';
import { list, listOr, programOutputs, sentence, sentences, webOutputs } from './generated-shared';
import { HEADER_AUTH_SERVICES, HEADER_AUTH_TYPE, HEADER_AUTH_USINGS, SEND_AS } from './shared';

/**
 * Generated versions of the validation, security and testing output
 * questions. `render` applies the same rules as the framework (data
 * annotation messages and order, exception handler order, policy
 * requirements, fallback and default policies, 401 versus 403), and the
 * build runs every program and fails on any difference.
 */

// ================================================================ Validation and error handling

interface Shape {
  readonly type: string;
  readonly variable: string;
  readonly required: string;
  readonly text: string;
  readonly number: string;
  readonly good: string;
  readonly words: readonly string[];
}

const SHAPES: readonly Shape[] = [
  {
    type: 'Signup',
    variable: 'signup',
    required: 'Email',
    text: 'Name',
    number: 'Age',
    good: 'ana@example.com',
    words: ['Al', 'Ana', 'Grace', 'Margaret', 'Bo'],
  },
  {
    type: 'SmtpSettings',
    variable: 'smtp',
    required: 'Host',
    text: 'User',
    number: 'Port',
    good: 'mail.internal',
    words: ['ops', 'mailer', 'x', 'notifications', 'app'],
  },
  {
    type: 'NewOrder',
    variable: 'order',
    required: 'Sku',
    text: 'Note',
    number: 'Quantity',
    good: 'A1',
    words: ['ok', 'gift', 'leave at door', 'fragile', 'n'],
  },
];

/** `undefined` leaves the property out of the initializer (null). */
const REQUIRED_VALUES = [undefined, '', ' ', 'good'] as const;

interface Annotated {
  readonly shape: Shape;
  readonly requiredValue: (typeof REQUIRED_VALUES)[number];
  readonly textRequired: boolean;
  readonly text: string | undefined;
  readonly max: number;
  readonly min: number | undefined;
  readonly lo: number;
  readonly hi: number;
  readonly number: number;
}

function annotatedParams(r: Rng): Annotated {
  const shape = r.pick(SHAPES);
  const lo = r.int(1, 18);
  const hi = lo + r.int(5, 100);
  return {
    shape,
    requiredValue: r.pick(REQUIRED_VALUES),
    textRequired: r.chance(0.35),
    text: r.chance(0.2) ? undefined : r.pick(shape.words),
    max: r.int(3, 8),
    min: r.chance(0.4) ? r.int(2, 3) : undefined,
    lo,
    hi,
    number: r.pick([lo - 1, lo, hi, hi + 1, Math.floor((lo + hi) / 2), 0]),
  };
}

/** The errors `Validator` reports, in property order; with `all = false` only `[Required]` is checked. */
function validate(p: Annotated, all: boolean): { messages: string[]; notes: string[] } {
  const { shape } = p;
  const messages: string[] = [];
  const notes: string[] = [];
  const req = p.requiredValue === 'good' ? shape.good : p.requiredValue;
  if (req === undefined || req.trim() === '') {
    messages.push(`The ${shape.required} field is required.`);
    notes.push(
      req === undefined
        ? `\`${shape.required}\` is null, so \`[Required]\` fails`
        : `\`${shape.required}\` is ${req === '' ? 'empty' : 'only white space'}, which \`[Required]\` rejects like null`,
    );
  }
  if (p.textRequired && (p.text === undefined || p.text.trim() === '')) {
    messages.push(`The ${shape.text} field is required.`);
    notes.push(`\`${shape.text}\` is null, so its \`[Required]\` fails`);
  } else if (all && p.text !== undefined) {
    const n = p.text.length;
    if (n > p.max || (p.min !== undefined && n < p.min)) {
      messages.push(
        p.min === undefined
          ? `The field ${shape.text} must be a string with a maximum length of ${p.max}.`
          : `The field ${shape.text} must be a string with a minimum length of ${p.min} and a maximum length of ${p.max}.`,
      );
      notes.push(`"${p.text}" has ${n} characters, outside the \`[StringLength]\` limits`);
    }
  } else if (all && p.text === undefined) {
    notes.push(
      `a null \`${shape.text}\` passes \`[StringLength]\`: only \`[Required]\` rejects null`,
    );
  }
  if (all && (p.number < p.lo || p.number > p.hi)) {
    messages.push(`The field ${shape.number} must be between ${p.lo} and ${p.hi}.`);
    notes.push(`${p.number} is outside \`[Range(${p.lo}, ${p.hi})]\``);
  }
  return { messages, notes };
}

function annotatedCode(p: Annotated, all: boolean): string {
  const { shape } = p;
  const req = p.requiredValue === 'good' ? shape.good : p.requiredValue;
  const init = [
    ...(req === undefined ? [] : [`${shape.required} = "${req}"`]),
    ...(p.text === undefined ? [] : [`${shape.text} = "${p.text}"`]),
    `${shape.number} = ${p.number}`,
  ];
  const length =
    p.min === undefined
      ? `[StringLength(${p.max})]`
      : `[StringLength(${p.max}, MinimumLength = ${p.min})]`;
  return `using System.ComponentModel.DataAnnotations;

var ${shape.variable} = new ${shape.type} { ${init.join(', ')} };
var errors = new List<ValidationResult>();
var valid = Validator.TryValidateObject(${shape.variable}, new ValidationContext(${shape.variable}), errors${all ? ', validateAllProperties: true' : ''});
Console.WriteLine(valid);
foreach (var error in errors) Console.WriteLine(error.ErrorMessage);

class ${shape.type}
{
    [Required] public string? ${shape.required} { get; set; }
    ${p.textRequired ? '[Required, ' + length.slice(1) : length} public string? ${shape.text} { get; set; }
    [Range(${p.lo}, ${p.hi})] public int ${shape.number} { get; set; }
}`;
}

const annotationsGenerated = programOutputs({
  family: 'aspnet-val-annotations',
  difficulty: 1,
  hints: [
    '`Validator.TryValidateObject` returns whether the object is valid and fills the list with one result per failed rule.',
  ],
  count: 8,
  exclude: [
    'False\nThe field Age must be between 18 and 120.',
    'False\nThe Email field is required.',
  ],
  params: annotatedParams,
  render: (p) => {
    const { messages, notes } = validate(p, true);
    return {
      interesting: messages.length > 0,
      code: annotatedCode(p, true),
      output: ['False', ...messages].join('\n'),
      why: `${sentences(notes)} Each failed rule adds its default message, property by property, and \`valid\` is \`False\`.`,
    };
  },
});

const validateAllGenerated = programOutputs({
  family: 'aspnet-val-validate-all-properties',
  difficulty: 4,
  hints: [
    'Look at the last argument of `TryValidateObject`. Without it, which attributes are checked?',
  ],
  count: 6,
  exclude: ['True\n0', 'False\nThe Host field is required.'],
  params: annotatedParams,
  render: (p) => {
    const full = validate(p, true);
    const { messages } = validate(p, false);
    const missed = full.messages.length - messages.length;
    return {
      // The trap: a rule that validateAllProperties would have caught is skipped.
      interesting: missed > 0,
      code: annotatedCode(p, false),
      output: [messages.length ? 'False' : 'True', ...messages].join('\n'),
      why: `Without \`validateAllProperties: true\`, \`TryValidateObject\` only checks \`[Required]\`. ${
        messages.length
          ? `It reports ${list(messages.map((m) => `"${m}"`))}`
          : 'Every required property has a value, so the object is reported valid'
      }, but it never looks at the other rules: ${list(full.notes.filter((n) => n.includes('outside')))}, and nobody notices.`,
    };
  },
});

// ---------------------------------------------------------------- [ApiController] validation

interface Payload {
  readonly sku: string | null | undefined;
  readonly quantity: number | undefined;
}

const apiControllerGenerated = webOutputs({
  family: 'aspnet-val-api-controller',
  difficulty: 2,
  hints: ['With `[ApiController]`, an invalid model is rejected before the action runs.'],
  count: 7,
  exclude: ['400\nQuantity,Sku', 'action ran for A1\n201\n/api/orders/7'],
  params: (r) => ({
    max: r.pick([10, 20, 50, 100]),
    payload: {
      sku: r.pick([undefined, '', 'B2', 'C9', 'K4']),
      quantity: r.pick([undefined, 0, 1, 5, 12, 60, 150]),
    } satisfies Payload,
    id: r.int(2, 40),
  }),
  render: ({ max, payload, id }) => {
    const keys: string[] = [];
    if (payload.quantity === undefined || payload.quantity < 1 || payload.quantity > max)
      keys.push('Quantity');
    if (payload.sku === undefined || payload.sku === null || payload.sku === '') keys.push('Sku');
    const props = [
      ...(payload.sku === undefined ? [] : [`sku = "${payload.sku}"`]),
      ...(payload.quantity === undefined ? [] : [`quantity = ${payload.quantity}`]),
    ];
    const notes = [
      payload.sku === undefined
        ? '`sku` is missing, so `[Required]` fails'
        : payload.sku === ''
          ? 'an empty `sku` fails `[Required]`'
          : `\`sku\` "${payload.sku}" passes \`[Required]\``,
      payload.quantity === undefined
        ? `a missing \`quantity\` binds as 0, outside \`[Range(1, ${max})]\``
        : payload.quantity < 1 || payload.quantity > max
          ? `quantity ${payload.quantity} is outside \`[Range(1, ${max})]\``
          : `quantity ${payload.quantity} is within \`[Range(1, ${max})]\``,
    ];
    return {
      code: web({
        full: true,
        usings: [
          'System.ComponentModel.DataAnnotations',
          'System.Net.Http.Json',
          'System.Text.Json',
          'Microsoft.AspNetCore.Mvc',
        ],
        services: `// The program is compiled in memory, so its controllers are registered explicitly.
builder.Services.AddControllers().AddApplicationPart(typeof(OrdersController).Assembly);`,
        app: 'app.MapControllers();',
        client: `var res = await http.PostAsJsonAsync("/api/orders", new { ${props.join(', ')} });
Console.WriteLine((int)res.StatusCode);
if (res.IsSuccessStatusCode)
{
    Console.WriteLine(res.Headers.Location);
}
else
{
    var body = JsonDocument.Parse(await res.Content.ReadAsStringAsync()).RootElement;
    Console.WriteLine(string.Join(",", body.GetProperty("errors").EnumerateObject().Select(e => e.Name).Order()));
}`,
        types: `[ApiController]
[Route("api/orders")]
public class OrdersController : ControllerBase
{
    [HttpPost]
    public IActionResult Create(NewOrder order)
    {
        Console.WriteLine($"action ran for {order.Sku}");
        return Created("/api/orders/${id}", order);
    }
}

public class NewOrder
{
    [Required] public string? Sku { get; set; }
    [Range(1, ${max})] public int Quantity { get; set; }
}`,
      }),
      output: keys.length
        ? `400\n${keys.join(',')}`
        : `action ran for ${payload.sku}\n201\n/api/orders/${id}`,
      why: `${sentences(notes)} ${
        keys.length
          ? `\`[ApiController]\` rejects the invalid model with a 400 validation problem whose \`errors\` has an entry per failed field (${keys.join(', ')}), and the action never runs.`
          : `The model is valid, so the action runs, prints its line, and returns 201 with \`Location\` /api/orders/${id}.`
      }`,
    };
  },
});

// ---------------------------------------------------------------- IExceptionHandler order

type HandlerName = 'NotFound' | 'Conflict' | 'CatchAll';

const HANDLER_CODE: Record<HandlerName, string> = {
  NotFound: `class NotFoundHandler : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is not NotFoundException) return false;
        context.Response.StatusCode = StatusCodes.Status404NotFound;
        await context.Response.WriteAsJsonAsync(new { title = exception.Message }, cancellationToken);
        return true;
    }
}`,
  Conflict: `class ConflictHandler : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is not ConflictException) return false;
        context.Response.StatusCode = StatusCodes.Status409Conflict;
        await context.Response.WriteAsJsonAsync(new { title = exception.Message }, cancellationToken);
        return true;
    }
}`,
  CatchAll: `class CatchAllHandler : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken cancellationToken)
    {
        context.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
        await context.Response.WriteAsJsonAsync(new { title = "Try again later" }, cancellationToken);
        return true;
    }
}`,
};

const EXCEPTION_PATHS = ['/orders/1', '/orders/2', '/orders/1/pay', '/crash'] as const;
type ExceptionPath = (typeof EXCEPTION_PATHS)[number];
const THROWS: Record<
  ExceptionPath,
  'none' | 'NotFoundException' | 'ConflictException' | 'InvalidOperationException'
> = {
  '/orders/1': 'none',
  '/orders/2': 'NotFoundException',
  '/orders/1/pay': 'ConflictException',
  '/crash': 'InvalidOperationException',
};

const exceptionHandlersGenerated = webOutputs({
  family: 'aspnet-val-exception-handlers',
  difficulty: 4,
  hints: [
    'Each `IExceptionHandler` decides whether it handled the exception, in registration order; if none does, the default problem details response is used.',
  ],
  count: 8,
  exclude: ['/orders/1 200 False\n/orders/2 404 False\n/crash 500 False', '500 True'],
  params: (r) => ({
    handlers: r.sample(
      ['NotFound', 'Conflict', 'CatchAll'] as const satisfies HandlerName[],
      r.int(1, 3),
    ),
    paths: r.sample(EXCEPTION_PATHS, 3),
  }),
  render: ({ handlers, paths }) => {
    const handles = (h: HandlerName, ex: string) =>
      h === 'CatchAll' ||
      (h === 'NotFound' ? ex === 'NotFoundException' : ex === 'ConflictException');
    const status = { NotFound: 404, Conflict: 409, CatchAll: 503 } as const;
    const results = paths.map((p) => {
      const ex = THROWS[p];
      if (ex === 'none') return { p, status: 200, note: `\`${p}\` does not throw: 200` };
      const h = handlers.find((x) => handles(x, ex));
      const skipped = handlers.slice(0, h ? handlers.indexOf(h) : handlers.length);
      return h
        ? {
            p,
            status: status[h],
            note: `\`${p}\` throws \`${ex}\`; ${skipped.length ? `${list(skipped.map((s) => `\`${s}Handler\``))} ${skipped.length === 1 ? 'returns' : 'return'} false, then ` : ''}\`${h}Handler\` handles it: ${status[h]}`,
          }
        : {
            p,
            status: 500,
            note: `\`${p}\` throws \`${ex}\` and no handler takes it, so the default problem details response is a 500`,
          };
    });
    return {
      // At least one exception, and the registered order or a missing handler must matter.
      interesting:
        results.some((x) => x.status !== 200) &&
        (handlers.includes('CatchAll') || results.some((x) => x.status === 500)),
      code: web({
        usings: ['Microsoft.AspNetCore.Diagnostics'],
        services: `builder.Services.AddProblemDetails();
${handlers.map((h) => `builder.Services.AddExceptionHandler<${h}Handler>();`).join('\n')}`,
        app: `app.UseExceptionHandler();
app.MapGet("/orders/{id:int}", (int id) => id == 1 ? "order 1" : throw new NotFoundException($"order {id}"));
app.MapGet("/orders/{id:int}/pay", string (int id) => throw new ConflictException($"order {id} is already paid"));
app.MapGet("/crash", string () => throw new InvalidOperationException("connection lost"));`,
        client: `foreach (var path in new[] { ${paths.map((p) => `"${p}"`).join(', ')} })
    Console.WriteLine($"{path} {(int)(await http.GetAsync(path)).StatusCode}");`,
        types: `class NotFoundException(string message) : Exception(message);
class ConflictException(string message) : Exception(message);

${handlers.map((h) => HANDLER_CODE[h]).join('\n\n')}`,
      }),
      output: results.map((x) => `${x.p} ${x.status}`).join('\n'),
      why: `The exception handlers are asked in registration order (${handlers.map((h) => `\`${h}Handler\``).join(', then ')}), and the first that returns true wins. ${sentences(results.map((x) => x.note))}`,
    };
  },
});

export const validationGenerated: readonly QuestionSource[] = [
  ...annotationsGenerated,
  ...apiControllerGenerated,
  ...validateAllGenerated,
  ...exceptionHandlersGenerated,
];

// ================================================================ API security

interface Caller {
  readonly user: string | null;
  readonly roles: string;
}

const ROLES = ['admin', 'editor', 'billing', 'support'] as const;
const USER_NAMES = ['ana', 'bo', 'cy', 'dee', 'eve'] as const;

const has = (roles: string, role: string) => roles.split(',').includes(role);

const liveRolesGenerated = webOutputs({
  family: 'aspnet-sec-live-401-403',
  difficulty: 2,
  hints: [
    'Anonymous callers are challenged (401); authenticated callers who fail the policy are forbidden (403).',
  ],
  count: 8,
  exclude: ['401\n403\n200', '401\nhello ana\n200'],
  params: (r) => {
    const required = r.sample(ROLES, r.int(1, 2));
    const others = ROLES.filter((x) => !required.includes(x));
    const names = r.sample(USER_NAMES, 3);
    const options: Caller[] = [
      { user: null, roles: '' },
      { user: names[0]!, roles: '' },
      { user: names[1]!, roles: r.pick(required) },
      { user: names[2]!, roles: r.pick(others) },
      { user: names[1]!, roles: `${r.pick(others)},${r.pick(required)}` },
      { user: names[2]!, roles: r.pick(required).replace(/^./, (c) => c.toUpperCase()) },
    ];
    return {
      required,
      callers: r.sample(options, 3),
      path: r.pick(['/admin/stats', '/reports', '/invoices'] as const),
    };
  },
  render: ({ required, callers, path }) => {
    const status = (c: Caller) =>
      c.user === null ? 401 : required.some((role) => has(c.roles, role)) ? 200 : 403;
    const statuses = callers.map(status);
    const notes = callers.map((c, i) =>
      c.user === null
        ? 'the anonymous request is challenged: 401'
        : statuses[i] === 200
          ? `${c.user} has the role "${required.find((role) => has(c.roles, role))}": 200`
          : c.roles === ''
            ? `${c.user} is signed in but has no role: 403`
            : required.some((role) => role.toLowerCase() === c.roles.toLowerCase())
              ? `${c.user} has "${c.roles}", and role names are case-sensitive: 403`
              : `${c.user} is signed in, but "${c.roles}" is not ${required.length === 1 ? `"${required[0]}"` : `one of ${list(required.map((x) => `"${x}"`))}`}: 403`,
    );
    return {
      interesting: new Set(statuses).size > 1,
      code: web({
        usings: HEADER_AUTH_USINGS,
        services: `${HEADER_AUTH_SERVICES}
builder.Services.AddAuthorization(options =>
    options.AddPolicy("Staff", policy => policy.RequireRole(${required.map((x) => `"${x}"`).join(', ')})));`,
        app: `app.UseAuthentication();
app.UseAuthorization();
app.MapGet("${path}", () => "data").RequireAuthorization("Staff");`,
        client: `${SEND_AS}

${callers
  .map(
    (c) =>
      `Console.WriteLine((int)(await Send("${path}", ${c.user === null ? 'null' : `"${c.user}"`}${c.roles ? `, "${c.roles}"` : ''})).StatusCode);`,
  )
  .join('\n')}`,
        types: HEADER_AUTH_TYPE,
      }),
      output: statuses.join('\n'),
      why: `${required.length > 1 ? `\`RequireRole\` with several roles needs any one of them. ` : ''}${sentences(notes)}`,
    };
  },
});

// ---------------------------------------------------------------- policies (AND, any of, exact values)

type Requirement =
  | { kind: 'role'; values: readonly string[] }
  | { kind: 'claim'; values: readonly string[] }
  | { kind: 'claim-any' };

interface Person {
  readonly name: string;
  readonly role?: string;
  readonly region?: string;
}

const policiesGenerated = programOutputs({
  family: 'aspnet-sec-policies',
  difficulty: 3,
  hints: [
    'All requirements of one policy must succeed. `RequireRole` and `RequireClaim` with several values accept any one of them, compared exactly, including case.',
  ],
  count: 8,
  exclude: ['False\nTrue', 'False\nTrue\nFalse', 'False\nTrue\nTrue'],
  params: (r) => {
    const roleReq: Requirement = {
      kind: 'role',
      values: r.sample(['manager', 'admin'], r.int(1, 2)),
    };
    const claimReq: Requirement = r.chance(0.3)
      ? { kind: 'claim-any' }
      : { kind: 'claim', values: r.sample(['emea', 'apac', 'amer'], r.int(1, 2)) };
    const requirements = r.pick([[roleReq], [claimReq], [roleReq, claimReq]]);
    const names = r.sample(['ana', 'bob', 'eve', 'kim', 'lou'], 3);
    const people: Person[] = names.map((name) => {
      const role = r.pick([undefined, 'manager', 'Manager', 'admin', 'staff']);
      const region = r.pick([undefined, 'emea', 'EMEA', 'apac', 'amer']);
      return { name, ...(role ? { role } : {}), ...(region ? { region } : {}) };
    });
    return { requirements, people };
  },
  render: ({ requirements, people }) => {
    const check = (req: Requirement, p: Person): { ok: boolean; why: string } => {
      if (req.kind === 'role') {
        const ok = p.role !== undefined && req.values.includes(p.role);
        return {
          ok,
          why: ok
            ? `has the role ${p.role}`
            : p.role && req.values.some((v) => v.toLowerCase() === p.role!.toLowerCase())
              ? `has "${p.role}", which does not match "${req.values.find((v) => v.toLowerCase() === p.role!.toLowerCase())}" (case-sensitive)`
              : p.role
                ? `has the role ${p.role}, not ${listOr(req.values)}`
                : 'has no role',
        };
      }
      if (req.kind === 'claim-any') {
        return {
          ok: p.region !== undefined,
          why: p.region ? `has a region claim (any value will do)` : 'has no region claim',
        };
      }
      const ok = p.region !== undefined && req.values.includes(p.region);
      return {
        ok,
        why: ok
          ? `has region ${p.region}`
          : p.region && req.values.some((v) => v.toLowerCase() === p.region!.toLowerCase())
            ? `has region "${p.region}", which does not match "${req.values.find((v) => v.toLowerCase() === p.region!.toLowerCase())}" (case-sensitive)`
            : p.region
              ? `has region ${p.region}, not ${listOr(req.values)}`
              : 'has no region claim',
      };
    };
    const results = people.map((p) => {
      const checks = requirements.map((req) => check(req, p));
      const ok = checks.every((c) => c.ok);
      const deciding = ok ? checks : checks.filter((c) => !c.ok);
      return { p, ok, why: `${p.name} ${list(deciding.map((c) => c.why))}` };
    });
    const builder = requirements
      .map((req) =>
        req.kind === 'role'
          ? `.RequireRole(${req.values.map((v) => `"${v}"`).join(', ')})`
          : req.kind === 'claim'
            ? `.RequireClaim("region", ${req.values.map((v) => `"${v}"`).join(', ')})`
            : '.RequireClaim("region")',
      )
      .join('\n        ');
    const claims = (p: Person) =>
      [
        ...(p.role ? [`new Claim(ClaimTypes.Role, "${p.role}")`] : []),
        ...(p.region ? [`new Claim("region", "${p.region}")`] : []),
      ].join(', ');
    return {
      interesting: results.some((x) => x.ok) && results.some((x) => !x.ok),
      code: `using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.DependencyInjection;

var services = new ServiceCollection();
services.AddLogging();
services.AddAuthorization(options =>
    options.AddPolicy("Policy", policy => policy
        ${builder}));
var authorization = services.BuildServiceProvider().GetRequiredService<IAuthorizationService>();

ClaimsPrincipal User(string name, params Claim[] claims) =>
    new(new ClaimsIdentity([new Claim(ClaimTypes.Name, name), .. claims], "test"));
${people.map((p) => `var ${p.name} = User(${[`"${p.name}"`, ...(claims(p) ? [claims(p)] : [])].join(', ')});`).join('\n')}

foreach (var user in new[] { ${people.map((p) => p.name).join(', ')} })
    Console.WriteLine($"{user.Identity!.Name}: {(await authorization.AuthorizeAsync(user, "Policy")).Succeeded}");`,
      output: results.map((x) => `${x.p.name}: ${x.ok ? 'True' : 'False'}`).join('\n'),
      why: `${requirements.length > 1 ? 'Every requirement of the policy must pass. ' : ''}${sentences(results.map((x) => `${x.why}: ${x.ok ? 'True' : 'False'}`))}`,
    };
  },
});

// ---------------------------------------------------------------- fallback and default policies

type PolicyKind = 'none' | 'authenticated' | 'staff';

interface Visit {
  readonly path: '/orders' | '/reports' | '/health';
  readonly caller: Caller;
}

const policyCode = (p: PolicyKind) =>
  p === 'authenticated'
    ? 'new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build()'
    : 'new AuthorizationPolicyBuilder().RequireAuthenticatedUser().RequireRole("staff").Build()';

const fallbackGenerated = webOutputs({
  family: 'aspnet-sec-fallback-policy',
  difficulty: 5,
  hints: [
    'The fallback policy applies to endpoints with no authorization metadata; the default policy applies to endpoints that ask for authorization without naming a policy.',
  ],
  count: 8,
  exclude: ['401\n200\n200', '200\n403'],
  params: (r) => {
    const fallback = r.pick(['none', 'authenticated', 'staff'] as const satisfies PolicyKind[]);
    const custom = r.chance(0.5);
    if (fallback === 'none' && !custom) return undefined;
    const callers: Caller[] = [
      { user: null, roles: '' },
      { user: 'ana', roles: '' },
      { user: 'bo', roles: 'staff' },
    ];
    const visits: Visit[] = r.sample(
      (['/orders', '/reports', '/health'] as const).flatMap((path) =>
        callers.map((caller) => ({ path, caller })),
      ),
      r.int(3, 4),
    );
    // `/health` is always 200: once is enough.
    if (visits.filter((v) => v.path === '/health').length > 1) return undefined;
    return { fallback, custom, visits };
  },
  render: ({ fallback, custom, visits }) => {
    const defaultPolicy: PolicyKind = custom ? 'staff' : 'authenticated';
    const policyFor = (path: Visit['path']): { policy: PolicyKind; source: string } =>
      path === '/health'
        ? { policy: 'none', source: '`AllowAnonymous()` skips authorization' }
        : path === '/reports'
          ? { policy: defaultPolicy, source: 'the default policy' }
          : fallback === 'none'
            ? { policy: 'none', source: 'no metadata and no fallback policy, so it is open' }
            : { policy: fallback, source: 'the fallback policy' };
    const status = (policy: PolicyKind, c: Caller) =>
      policy === 'none'
        ? 200
        : c.user === null
          ? 401
          : policy === 'staff' && !has(c.roles, 'staff')
            ? 403
            : 200;
    const describe = (p: PolicyKind) =>
      p === 'authenticated' ? 'a signed-in user' : 'a signed-in user with the staff role';
    const who = (c: Caller) => (c.user === null ? 'anonymous' : c.user);
    const results = visits.map((v) => {
      const { policy, source } = policyFor(v.path);
      const s = status(policy, v.caller);
      return {
        line: `${v.path} ${who(v.caller)} ${s}`,
        note:
          policy === 'none'
            ? `\`${v.path}\`: ${source}: ${s}`
            : `\`${v.path}\` uses ${source} (${describe(policy)}), and ${who(v.caller)} ${
                s === 200
                  ? 'passes: 200'
                  : s === 401
                    ? 'is not signed in: 401'
                    : 'is signed in but lacks the role: 403'
              }`,
      };
    });
    const options = [
      ...(fallback === 'none' ? [] : [`    options.FallbackPolicy = ${policyCode(fallback)};`]),
      ...(custom ? [`    options.DefaultPolicy = ${policyCode('staff')};`] : []),
    ];
    return {
      interesting: new Set(results.map((x) => x.line.split(' ').pop())).size > 1,
      code: web({
        usings: HEADER_AUTH_USINGS,
        services: `${HEADER_AUTH_SERVICES}
builder.Services.AddAuthorization(options =>
{
${options.join('\n')}
});`,
        app: `app.UseAuthentication();
app.UseAuthorization();
app.MapGet("/orders", () => "orders");
app.MapGet("/reports", () => "reports").RequireAuthorization();
app.MapGet("/health", () => "ok").AllowAnonymous();`,
        client: `${SEND_AS}

${visits
  .map(
    (v) =>
      `Console.WriteLine($"${v.path} ${who(v.caller)} {(int)(await Send("${v.path}", ${v.caller.user === null ? 'null' : `"${v.caller.user}"`}${v.caller.roles ? `, "${v.caller.roles}"` : ''})).StatusCode}");`,
  )
  .join('\n')}`,
        types: HEADER_AUTH_TYPE,
      }),
      output: results.map((x) => x.line).join('\n'),
      why: `${sentences(results.map((x) => x.note))} ${
        custom ? '' : 'The default policy was not changed, so it only requires a signed-in user. '
      }A 401 means "sign in first"; a 403 means "signed in, but not allowed".`.trim(),
    };
  },
});

// ---------------------------------------------------------------- resource-based authorization

interface DocCheck {
  readonly user: string;
  readonly role?: string;
  readonly author: string;
  readonly published: boolean;
}

const resourceGenerated = programOutputs({
  family: 'aspnet-sec-resource-authorization',
  difficulty: 5,
  hints: [
    'An `AuthorizationHandler<TRequirement, TResource>` decides using both the user and the specific resource. What if no handler is registered?',
  ],
  count: 7,
  exclude: ['True\nFalse\nTrue', 'False'],
  params: (r) => {
    const names = ['ana', 'bob', 'cy', 'dee'];
    const checks: DocCheck[] = Array.from({ length: 3 }, () => {
      const user = r.pick(names);
      const role = r.pick([undefined, undefined, 'editor', 'viewer']);
      return {
        user,
        ...(role ? { role } : {}),
        author: r.chance(0.4) ? user : r.pick(names.filter((n) => n !== user)),
        published: r.chance(0.5),
      };
    });
    return {
      checks,
      rule: r.pick(['edit', 'read'] as const),
      registered: r.chance(0.85),
    };
  },
  render: ({ checks, rule, registered }) => {
    const allowed = (c: DocCheck) =>
      registered &&
      (c.user === c.author || c.role === 'editor' || (rule === 'read' && c.published));
    const reason = (c: DocCheck) => {
      if (!registered) return 'no handler ever calls `Succeed`';
      if (c.user === c.author) return `${c.user} wrote it`;
      if (c.role === 'editor') return `${c.user} is an editor`;
      if (rule === 'read' && c.published) return 'it is published';
      return `${c.user} is not the author${c.role ? ` and "${c.role}" is not editor` : ''}${rule === 'read' ? ', and it is a draft' : ''}`;
    };
    const results = checks.map((c) => ({ user: c.user, ok: allowed(c), why: reason(c) }));
    const condition =
      rule === 'edit'
        ? 'context.User.Identity?.Name == document.Author || context.User.IsInRole("editor")'
        : 'document.Published || context.User.Identity?.Name == document.Author || context.User.IsInRole("editor")';
    const requirement = rule === 'edit' ? 'EditRequirement' : 'ReadRequirement';
    const handler = rule === 'edit' ? 'EditDocumentHandler' : 'ReadDocumentHandler';
    return {
      interesting: !registered || (results.some((x) => x.ok) && results.some((x) => !x.ok)),
      code: `using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.DependencyInjection;

var services = new ServiceCollection();
services.AddLogging();
services.AddAuthorization();
${registered ? `services.AddSingleton<IAuthorizationHandler, ${handler}>();` : `// ${handler} is written below but never registered.`}
var authorization = services.BuildServiceProvider().GetRequiredService<IAuthorizationService>();

ClaimsPrincipal User(string name, string? role = null) => new(new ClaimsIdentity(
    role is null ? [new Claim(ClaimTypes.Name, name)] : [new Claim(ClaimTypes.Name, name), new Claim(ClaimTypes.Role, role)],
    "test"));

var checks = new (ClaimsPrincipal User, Document Document)[]
{
${checks.map((c) => `    (User("${c.user}"${c.role ? `, "${c.role}"` : ''}), new Document("${c.author}", Published: ${c.published})),`).join('\n')}
};
foreach (var (user, document) in checks)
    Console.WriteLine($"{user.Identity!.Name}: {(await authorization.AuthorizeAsync(user, document, new ${requirement}())).Succeeded}");

record Document(string Author, bool Published);
class ${requirement} : IAuthorizationRequirement;
class ${handler} : AuthorizationHandler<${requirement}, Document>
{
    protected override Task HandleRequirementAsync(AuthorizationHandlerContext context, ${requirement} requirement, Document document)
    {
        if (${condition})
            context.Succeed(requirement);
        return Task.CompletedTask;
    }
}`,
      output: results.map((x) => `${x.user}: ${x.ok ? 'True' : 'False'}`).join('\n'),
      why: registered
        ? `The handler gets each user together with the document, so the answer depends on both. ${sentences(results.map((x) => `${x.why}: ${x.ok ? 'True' : 'False'}`))}`
        : `The handler is never registered, so nothing calls \`context.Succeed\`, and a requirement nobody marks as succeeded fails: every check is False, even for the author.`,
    };
  },
});

export const securityGenerated: readonly QuestionSource[] = [
  ...liveRolesGenerated,
  ...policiesGenerated,
  ...fallbackGenerated,
  ...resourceGenerated,
];

// ================================================================ Testing and architecture

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const iso = (d: Date) => d.toISOString().slice(0, 10);

const fixedClockGenerated = webOutputs({
  family: 'aspnet-test-swap-dependencies',
  difficulty: 3,
  hints: [
    'Integration tests reuse the app’s registrations, then register test doubles afterwards. Which registration does the endpoint receive?',
  ],
  count: 6,
  exclude: ['2025-03-02', '400\n201\n25.5'],
  params: (r) => {
    const year = r.pick([2024, 2025, 2026]);
    const month = r.int(1, 12);
    const day = r.pick([1, 15, 28, 29, 30, 31].filter((d) => d <= daysIn(year, month)));
    return {
      year,
      month,
      day,
      months: r.chance(0.5),
      amount: r.pick([1, 2, 3]),
      days: r.pick([14, 30, 45, 60]),
    };
  },
  render: ({ year, month, day, months, amount, days }) => {
    let result: string;
    let note: string;
    if (months) {
      const total = month - 1 + amount;
      const y = year + Math.floor(total / 12);
      const m = (total % 12) + 1;
      const d = Math.min(day, daysIn(y, m));
      result = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      note =
        d < day
          ? `${MONTHS[month - 1]} ${day} plus ${amount} month${amount > 1 ? 's' : ''} would be ${MONTHS[m - 1]} ${day}, which does not exist, so \`AddMonths\` clamps to the last day of the month, ${MONTHS[m - 1]} ${d}`
          : `${MONTHS[month - 1]} ${day} plus ${amount} month${amount > 1 ? 's' : ''} is ${MONTHS[m - 1]} ${d}, ${y}`;
    } else {
      const date = new Date(Date.UTC(year, month - 1, day + days));
      result = iso(date);
      note = `${MONTHS[month - 1]} ${day}, ${year} plus ${days} days is ${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
    }
    const call = months ? `AddMonths(${amount})` : `AddDays(${days})`;
    return {
      interesting: months
        ? true
        : new Date(Date.UTC(year, month - 1, day + days)).getUTCMonth() !== month - 1,
      code: web({
        services: `builder.Services.AddSingleton<IClock, SystemClock>();
// What an integration test adds afterwards (for example in ConfigureTestServices):
builder.Services.AddSingleton<IClock>(new FixedClock(new DateOnly(${year}, ${month}, ${day})));`,
        app: `app.MapGet("/invoices/due-date", (IClock clock) => clock.Today.${call}.ToString("yyyy-MM-dd"));`,
        client: 'Console.WriteLine(await http.GetStringAsync("/invoices/due-date"));',
        types: `interface IClock { DateOnly Today { get; } }
class SystemClock : IClock { public DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow); }
class FixedClock(DateOnly today) : IClock { public DateOnly Today => today; }`,
      }),
      output: result,
      why: `The last registration of \`IClock\` wins, so the endpoint gets the fixed clock and the answer does not depend on today's date. ${sentence(note)}.`,
    };
  },
});

const AMOUNTS = ['0', '-5', '12', '25.5', '40', '99.99', '150', '7.25'] as const;

const paymentSpyGenerated = webOutputs({
  family: 'aspnet-test-swap-dependencies',
  difficulty: 3,
  hints: [
    'Integration tests reuse the app’s registrations, then register test doubles afterwards. Which registration does the endpoint receive?',
  ],
  count: 6,
  exclude: ['2025-03-02', '400\n201\n25.5'],
  params: (r) => ({
    amounts: r.sample(AMOUNTS, 3),
    limit: r.pick([50, 100, 120]),
  }),
  render: ({ amounts, limit }) => {
    const results = amounts.map((a) => {
      const n = Number(a);
      return n <= 0 ? 400 : n > limit ? 422 : 201;
    });
    const charged = amounts.filter((_, i) => results[i] === 201);
    const notes = amounts.map((a, i) =>
      results[i] === 400
        ? `${a} is not positive: 400, nothing charged`
        : results[i] === 422
          ? `${a} is over the limit of ${limit}: 422, nothing charged`
          : `${a} is charged: 201`,
    );
    return {
      interesting: charged.length > 0 && charged.length < amounts.length,
      code: web({
        usings: ['System.Net.Http.Json'],
        services: `builder.Services.AddSingleton<IPaymentGateway, CardGateway>();
// What an integration test adds afterwards:
var gateway = new RecordingGateway();
builder.Services.AddSingleton<IPaymentGateway>(gateway);`,
        app: `app.MapPost("/checkout", (Checkout request, IPaymentGateway payments) =>
{
    if (request.Amount <= 0) return Results.BadRequest();
    if (request.Amount > ${limit}) return Results.UnprocessableEntity();
    payments.Charge(request.Amount);
    return Results.Created("/orders/1", null);
});`,
        client: `${amounts.map((a) => `Console.WriteLine((int)(await http.PostAsJsonAsync("/checkout", new { amount = ${a} })).StatusCode);`).join('\n')}
Console.WriteLine(string.Join(",", gateway.Charges));`,
        types: `record Checkout(decimal Amount);
interface IPaymentGateway { void Charge(decimal amount); }
class CardGateway : IPaymentGateway { public void Charge(decimal amount) => throw new InvalidOperationException("real card network"); }
class RecordingGateway : IPaymentGateway
{
    public List<decimal> Charges { get; } = [];
    public void Charge(decimal amount) => Charges.Add(amount);
}`,
      }),
      output: [...results.map(String), charged.join(',')].join('\n'),
      why: `The recording gateway is registered last, so the endpoint charges the test double instead of the real card network, and the test can check exactly what was charged. ${sentences(notes)} The spy recorded ${list(charged)}.`,
    };
  },
});

export const testingGenerated: readonly QuestionSource[] = [
  ...fixedClockGenerated,
  ...paymentSpyGenerated.map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-p') })),
];
