import type { QuestionSource } from '@pracstack/content-model';
import type { Rng } from '../generated';
import { web } from './builders';
import { list, sentence, sentences, webOutputs } from './generated-shared';

/**
 * Generated versions of the HTTP and routing output questions. Each `render`
 * works out the response the way ASP.NET Core does (status code per result
 * type, route matching and precedence, parameter binding), and the build runs
 * every program against a real app and fails on any difference.
 */

// ================================================================ HTTP and REST

interface Resource {
  readonly path: string;
  readonly type: string;
  readonly field: string;
  readonly values: readonly string[];
}

const RESOURCES: readonly Resource[] = [
  { path: 'orders', type: 'NewOrder', field: 'Sku', values: ['A1', 'B7', 'C3', 'D9'] },
  { path: 'tickets', type: 'NewTicket', field: 'Title', values: ['login', 'refund', 'outage'] },
  { path: 'books', type: 'NewBook', field: 'Isbn', values: ['978-1', '978-2', '978-3'] },
  { path: 'users', type: 'NewUser', field: 'Name', values: ['ana', 'bo', 'cy', 'dee'] },
];

const camel = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

type SuccessKind = 'Created' | 'Accepted' | 'Ok' | 'NoContent';

const successGenerated = webOutputs({
  family: 'aspnet-http-live-success',
  difficulty: 2,
  hints: [
    'Look at which `Results`/`TypedResults` method each endpoint returns: each maps to a specific status code.',
  ],
  count: 8,
  exclude: [
    '201\n/orders/42\n{"id":42,"sku":"A1"}',
    '204\n0',
    '200\napplication/json; charset=utf-8\n{"id":3,"status":"open"}',
  ],
  params: (r) => {
    const res = r.pick(RESOURCES);
    return {
      res,
      value: r.pick(res.values),
      id: r.int(2, 99),
      kind: r.pick(['Created', 'Accepted', 'Ok', 'NoContent'] as const satisfies SuccessKind[]),
    };
  },
  render: ({ res, value, id, kind }) => {
    const f = res.field;
    const result =
      kind === 'Created'
        ? `TypedResults.Created("/${res.path}/${id}", new { id = ${id}, input.${f} })`
        : kind === 'Accepted'
          ? `TypedResults.Accepted("/${res.path}/${id}/status", new { id = ${id}, state = "queued" })`
          : kind === 'Ok'
            ? `TypedResults.Ok(new { id = ${id}, input.${f} })`
            : 'TypedResults.NoContent()';
    const status = { Created: 201, Accepted: 202, Ok: 200, NoContent: 204 }[kind];
    const location =
      kind === 'Created'
        ? `/${res.path}/${id}`
        : kind === 'Accepted'
          ? `/${res.path}/${id}/status`
          : 'no Location';
    const body =
      kind === 'Accepted'
        ? `{"id":${id},"state":"queued"}`
        : kind === 'NoContent'
          ? 'empty body'
          : `{"id":${id},"${camel(f)}":"${value}"}`;
    const why = {
      Created: `\`TypedResults.Created(uri, value)\` sends \`201 Created\`, puts the URI in the \`Location\` header and serializes the value as the body, with camel-cased property names (\`${camel(f)}\` from \`${f}\`).`,
      Accepted: `\`TypedResults.Accepted(uri, value)\` sends \`202 Accepted\`: the work is queued, not done, and the \`Location\` header points to where the client can check its status. The value is serialized as the body.`,
      Ok: `\`TypedResults.Ok(value)\` sends \`200 OK\` with the value serialized as JSON (camel-cased: \`${camel(f)}\`). It sets no \`Location\` header: only results that point to another resource, such as \`Created\` and \`Accepted\`, do.`,
      NoContent: `\`TypedResults.NoContent()\` sends \`204 No Content\`: no body and no \`Location\` header, even though the request body was bound to \`input\`.`,
    }[kind];
    return {
      code: web({
        usings: ['System.Net.Http.Json'],
        app: `app.MapPost("/${res.path}", (${res.type} input) =>
    ${result});`,
        client: `var res = await http.PostAsJsonAsync("/${res.path}", new { ${camel(f)} = "${value}" });
var body = await res.Content.ReadAsStringAsync();
Console.WriteLine((int)res.StatusCode);
Console.WriteLine(res.Headers.Location?.ToString() ?? "no Location");
Console.WriteLine(body == "" ? "empty body" : body);`,
        types: `record ${res.type}(string ${f});`,
      }),
      output: [String(status), location, body].join('\n'),
      why,
    };
  },
});

// ---------------------------------------------------------------- 404, 405, 415, 400

type Content = 'none' | 'json' | 'text' | 'broken';

interface ApiRequest {
  readonly method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  readonly path: (r: Resource) => string;
  readonly content: Content;
  readonly status: number;
  readonly why: (r: Resource) => string;
}

const API_REQUESTS: readonly ApiRequest[] = [
  {
    method: 'GET',
    path: (r) => `/${r.path}`,
    content: 'none',
    status: 200,
    why: (r) => `\`GET /${r.path}\` matches the list endpoint: 200`,
  },
  {
    method: 'PUT',
    path: (r) => `/${r.path}`,
    content: 'none',
    status: 405,
    why: (r) =>
      `\`/${r.path}\` exists, but only for GET and POST, so \`PUT\` is 405 Method Not Allowed`,
  },
  {
    method: 'GET',
    path: (r) => `/${r.path.slice(0, -1)}`,
    content: 'none',
    status: 404,
    why: (r) => `\`/${r.path.slice(0, -1)}\` (singular) matches no route at all: 404`,
  },
  {
    method: 'DELETE',
    path: (r) => `/${r.path}/5`,
    content: 'none',
    status: 204,
    why: (r) => `\`DELETE /${r.path}/5\` matches the delete endpoint, which returns 204`,
  },
  {
    method: 'DELETE',
    path: (r) => `/${r.path}/abc`,
    content: 'none',
    status: 404,
    why: () => '`abc` fails the `{id:int}` constraint, so no route matches and it is 404, not 400',
  },
  {
    method: 'GET',
    path: (r) => `/${r.path}/5`,
    content: 'none',
    status: 405,
    why: (r) =>
      `\`/${r.path}/5\` matches the delete route's path, but not its method, so \`GET\` is 405`,
  },
  {
    method: 'POST',
    path: (r) => `/${r.path}`,
    content: 'json',
    status: 201,
    why: () => 'the JSON body binds, and the endpoint returns 201',
  },
  {
    method: 'POST',
    path: (r) => `/${r.path}`,
    content: 'text',
    status: 415,
    why: () =>
      'the body is sent as `text/plain`, and a JSON body parameter only reads `application/json`: 415 Unsupported Media Type',
  },
  {
    method: 'POST',
    path: (r) => `/${r.path}`,
    content: 'broken',
    status: 400,
    why: () => 'the body is `application/json` but not valid JSON, so binding fails with 400',
  },
];

const methodName = { GET: 'Get', POST: 'Post', PUT: 'Put', DELETE: 'Delete' } as const;

const clientErrorsGenerated = webOutputs({
  family: 'aspnet-http-live-client-errors',
  difficulty: 3,
  hints: [
    'Ask, for each request: does any endpoint match the path? Does one match the method? Can the body be read in its content type?',
  ],
  count: 8,
  exclude: ['405\n404', '415\n400'],
  params: (r) => {
    const requests = r.sample(API_REQUESTS, 4);
    const statuses = new Set(requests.map((q) => q.status));
    // Keep at least one 405 or 415 and three different statuses: that is the point.
    if (!statuses.has(405) && !statuses.has(415)) return undefined;
    if (statuses.size < 3) return undefined;
    return { res: r.pick(RESOURCES), requests };
  },
  render: ({ res, requests }) => {
    const f = res.field;
    const value = res.values[0]!;
    const content = (c: Content): string =>
      c === 'json'
        ? `, Json("{\\"${camel(f)}\\":\\"${value}\\"}")`
        : c === 'text'
          ? `, Text("{\\"${camel(f)}\\":\\"${value}\\"}")`
          : c === 'broken'
            ? `, Json("{\\"${camel(f)}\\":")`
            : '';
    const calls = requests.map(
      (q) =>
        `await Show(HttpMethod.${methodName[q.method]}, "${q.path(res)}"${content(q.content)});`,
    );
    return {
      code: web({
        app: `app.MapGet("/${res.path}", () => "list");
app.MapPost("/${res.path}", (${res.type} item) => Results.Created($"/${res.path}/1", item));
app.MapDelete("/${res.path}/{id:int}", (int id) => Results.NoContent());`,
        client: `async Task Show(HttpMethod method, string path, HttpContent? content = null)
{
    var res = await http.SendAsync(new HttpRequestMessage(method, path) { Content = content });
    Console.WriteLine($"{method} {path} {(int)res.StatusCode}");
}
StringContent Json(string json) => new(json, Encoding.UTF8, "application/json");
StringContent Text(string text) => new(text, Encoding.UTF8, "text/plain");

${calls.join('\n')}`,
        types: `record ${res.type}(string ${f});`,
      }),
      output: requests.map((q) => `${q.method} ${q.path(res)} ${q.status}`).join('\n'),
      why: `${requests.map((q) => `${sentence(q.why(res))}.`).join(' ')} A 404 means no route matches the path; a 405 means the path exists, but for other methods.`,
    };
  },
});

// ---------------------------------------------------------------- problem details

/** ASP.NET Core's default problem details titles (ProblemDetailsDefaults). */
const PROBLEM_TITLES: Readonly<Record<number, string>> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  412: 'Precondition Failed',
  422: 'Unprocessable Entity',
  500: 'An error occurred while processing your request.',
  503: 'Service Unavailable',
};

const PROBLEMS = [
  { detail: 'SKU A1 has 0 units left.', title: 'Out of stock', statuses: [409, 422] },
  { detail: 'Order 7 was already paid.', title: 'Already paid', statuses: [409] },
  { detail: 'The cart is empty.', title: 'Empty cart', statuses: [400, 422] },
  { detail: 'The ETag does not match.', title: 'Stale version', statuses: [412] },
  { detail: 'Payments are paused.', title: 'Payments unavailable', statuses: [503] },
  { detail: 'Only the owner may cancel.', title: 'Not your order', statuses: [403, 404] },
] as const;

const problemGenerated = webOutputs({
  family: 'aspnet-http-problem-results',
  difficulty: 4,
  hints: [
    'Problem details (RFC 9457) is a JSON body with `type`, `title`, `status` and optional `detail`, served as `application/problem+json`.',
  ],
  count: 8,
  exclude: [
    '409\napplication/problem+json\nOut of stock\n409',
    '400\nOne or more validation errors occurred.\nQuantity must be at least 1.',
  ],
  params: (r) => {
    const problem = r.pick(PROBLEMS);
    const status: number | undefined = r.chance(0.3) ? undefined : r.pick(problem.statuses);
    return { problem, status, withTitle: r.chance(0.4) };
  },
  render: ({ problem, status, withTitle }) => {
    const actual = status ?? 500;
    const title = withTitle ? problem.title : PROBLEM_TITLES[actual]!;
    const args = [
      ...(withTitle ? [`title: "${problem.title}"`] : []),
      `detail: "${problem.detail}"`,
      ...(status ? [`statusCode: ${status}`] : []),
    ];
    return {
      // A version that sets everything explicitly is only an echo of the code.
      interesting: !(withTitle && status !== undefined),
      code: web({
        usings: ['System.Text.Json'],
        app: `app.MapPost("/orders", () => Results.Problem(${args.join(', ')}));`,
        client: `var res = await http.PostAsync("/orders", null);
var body = JsonDocument.Parse(await res.Content.ReadAsStringAsync()).RootElement;
Console.WriteLine((int)res.StatusCode);
Console.WriteLine(res.Content.Headers.ContentType?.MediaType);
Console.WriteLine(body.GetProperty("title").GetString());`,
      }),
      output: `${actual}\napplication/problem+json\n${title}`,
      why: `${
        status === undefined
          ? '`Results.Problem` without a `statusCode` uses 500.'
          : `The status code ${status} is used for the response and the body's \`status\`.`
      } ${
        withTitle
          ? `The title is the one given, "${title}".`
          : `No title is given, so the default title for ${actual} is filled in: "${title}".`
      } The body is served as \`application/problem+json\`.`,
    };
  },
});

export const httpRestGenerated: readonly QuestionSource[] = [
  ...successGenerated,
  ...clientErrorsGenerated,
  ...problemGenerated,
];

// ================================================================ Minimal APIs and routing

/** Prints the body of a successful response, or the status code. */
const SHOW_PATHS = (paths: readonly string[]) => `foreach (var path in new[] { ${paths
  .map((p) => `"${p}"`)
  .join(', ')} })
{
    var res = await http.GetAsync(path);
    Console.WriteLine(res.IsSuccessStatusCode ? await res.Content.ReadAsStringAsync() : $"{(int)res.StatusCode}");
}`;

interface Constraint {
  readonly template: (r: Rng) => { text: string; test: (v: string) => string | undefined };
  readonly param: string;
  readonly type: string;
  readonly values: readonly string[];
  readonly rule: string;
  readonly roots: readonly string[];
}

const NUMBER_ROOTS = ['items', 'orders', 'products'];
const isInt = (v: string) => /^-?\d+$/.test(v);

/** Each `test` returns the bound value as the handler prints it, or `undefined` (no match). */
const CONSTRAINTS: readonly Constraint[] = [
  {
    template: () => ({ text: 'int', test: (v) => (isInt(v) ? String(Number(v)) : undefined) }),
    param: 'id',
    type: 'int',
    values: ['7', 'abc', '7.5', '-3', '007', '12a', '42'],
    rule: '`int` matches whole numbers (a leading zero or minus sign is fine)',
    roots: NUMBER_ROOTS,
  },
  {
    template: (r) => {
      const min = r.int(1, 10);
      return {
        text: `int:min(${min})`,
        test: (v) => (isInt(v) && Number(v) >= min ? String(Number(v)) : undefined),
      };
    },
    param: 'id',
    type: 'int',
    values: ['0', '1', '3', '5', '8', '10', '12', '-2', 'x'],
    rule: '`min(n)` matches numbers of at least n',
    roots: NUMBER_ROOTS,
  },
  {
    template: (r) => {
      const lo = r.int(1, 5);
      const hi = lo + r.int(3, 10);
      return {
        text: `int:range(${lo},${hi})`,
        test: (v) =>
          isInt(v) && Number(v) >= lo && Number(v) <= hi ? String(Number(v)) : undefined,
      };
    },
    param: 'id',
    type: 'int',
    values: ['0', '1', '4', '6', '9', '12', '15', '20'],
    rule: '`range(a,b)` matches numbers from a to b, both included',
    roots: NUMBER_ROOTS,
  },
  {
    template: () => ({
      text: 'alpha',
      test: (v) => (/^[a-z]+$/i.test(v) ? v : undefined),
    }),
    param: 'name',
    type: 'string',
    values: ['abc', 'Ada', 'a1', 'x-y', 'ZED', '42'],
    rule: '`alpha` matches letters only, in either case',
    roots: ['users', 'tags'],
  },
  {
    template: (r) => {
      const n = r.int(3, 5);
      return {
        text: `length(${n})`,
        test: (v) => (v.length === n ? v : undefined),
      };
    },
    param: 'code',
    type: 'string',
    values: ['ab', 'abc', 'abcd', 'abcde', 'x1y2', '12345', 'q'],
    rule: '`length(n)` matches exactly n characters',
    roots: ['codes', 'coupons'],
  },
  {
    template: (r) => {
      const n = r.int(2, 4);
      return {
        text: `minlength(${n})`,
        test: (v) => (v.length >= n ? v : undefined),
      };
    },
    param: 'code',
    type: 'string',
    values: ['a', 'ab', 'abc', 'abcd', 'z9', 'xyz12'],
    rule: '`minlength(n)` matches at least n characters',
    roots: ['codes', 'coupons'],
  },
  {
    template: () => ({
      text: 'bool',
      test: (v) =>
        /^(true|false)$/i.test(v) ? (v.toLowerCase() === 'true' ? 'True' : 'False') : undefined,
    }),
    param: 'flag',
    type: 'bool',
    values: ['true', 'FALSE', 'yes', '1', 'False', 'no'],
    rule: '`bool` matches `true` or `false` in any case (not `yes` or `1`), and a C# `bool` prints as `True` or `False`',
    roots: ['flags', 'toggles'],
  },
];

const constraintsGenerated = webOutputs({
  family: 'aspnet-route-constraints',
  difficulty: 2,
  hints: [
    'A route constraint that does not match makes the route not match at all; there is no binding error.',
  ],
  count: 8,
  exclude: ['200\n404\n404', '404\n200 item 3\n404', 'all years\n2025'],
  params: (r) => {
    const c = r.pick(CONSTRAINTS);
    const t = c.template(r);
    const values = r.sample(c.values, 3);
    const results = values.map((v) => t.test(v));
    if (results.every((x) => x === undefined) || results.every((x) => x !== undefined))
      return undefined;
    return { c, t, values, root: r.pick(c.roots) };
  },
  render: ({ c, t, values, root }) => {
    const label = root.slice(0, -1);
    const results = values.map((v) => t.test(v));
    const lines = results.map((x) => (x === undefined ? '404' : `${label} ${x}`));
    const reasons = values.map((v, i) =>
      results[i] === undefined
        ? `\`${v}\` does not match, so no route matches: 404`
        : `\`${v}\` matches${results[i] === v ? '' : `, and binds as \`${results[i]}\``}`,
    );
    return {
      code: web({
        app: `app.MapGet("/${root}/{${c.param}:${t.text}}", (${c.type} ${c.param}) => $"${label} {${c.param}}");`,
        client: SHOW_PATHS(values.map((v) => `/${root}/${v}`)),
      }),
      output: lines.join('\n'),
      why: `${sentence(c.rule)}. ${sentences(reasons)} A failed constraint is a 404, not a 400: constraints tell routes apart, they do not validate input.`,
    };
  },
});

// ---------------------------------------------------------------- binding sources

interface BindingRequest {
  readonly query: string;
  readonly page?: string;
  readonly sort?: string;
  readonly badId?: boolean;
}

const BINDING_REQUESTS: readonly BindingRequest[] = [
  { query: '' },
  { query: '?page=2', page: '2' },
  { query: '?page=x&sort=name', page: 'x', sort: 'name' },
  { query: '?sort=price', sort: 'price' },
  { query: '?page=3&sort=date', page: '3', sort: 'date' },
  { query: '?PAGE=4', page: '4' },
  { query: '?page=5', page: '5', badId: true },
];

const bindingGenerated = webOutputs({
  family: 'aspnet-route-binding-sources',
  difficulty: 2,
  hints: [
    'A simple-type parameter that is not in the route template is bound from the query string; non-nullable means required.',
  ],
  count: 8,
  exclude: [
    '400\n200\n400',
    '1:price\n3:none',
    'customer 42, status open\ncustomer 42, status any',
  ],
  params: (r) => ({
    root: r.pick(['customers', 'stores', 'teams'] as const),
    id: r.int(2, 60),
    required: r.chance(0.5),
    requests: r.sample(BINDING_REQUESTS, 3),
  }),
  render: ({ root, id, required, requests }) => {
    const pageType = required ? 'int page' : 'int? page';
    const pageShown = required ? '{page}' : '{page ?? 1}';
    const results = requests.map((q) => {
      const path = `/${root}/${q.badId ? 'abc' : id}${q.query}`;
      if (q.badId)
        return {
          line: '404',
          why: `in \`${path}\`, \`abc\` fails \`{id:int}\`, so no route matches: 404`,
        };
      if (q.page === undefined && required)
        return {
          line: '400',
          why: `\`${path}\` has no \`page\`, so the required \`int page\` cannot bind: 400`,
        };
      if (q.page !== undefined && !/^\d+$/.test(q.page))
        return {
          line: '400',
          why: `in \`${path}\`, \`page=${q.page}\` is present but not a number, which is a 400 even for ${required ? 'a required' : 'a nullable'} parameter`,
        };
      const page = q.page ?? '1';
      const sort = q.sort ?? 'none';
      return {
        line: `${root} ${id} page ${page} sort ${sort}`,
        why: `\`/${root}/${id}${q.query}\` gives page ${page}${
          q.page === undefined
            ? ' (no `page`, so the `?? 1` fallback)'
            : q.query.includes('PAGE')
              ? ' (`PAGE` binds `page`: query keys ignore case)'
              : ''
        } and sort ${sort}`,
      };
    });
    const paths = requests.map((q) => `/${root}/${q.badId ? 'abc' : id}${q.query}`);
    return {
      interesting: new Set(results.map((x) => x.line.split(' ')[0])).size > 1,
      code: web({
        app: `app.MapGet("/${root}/{id:int}", (int id, ${pageType}, string? sort) =>
    $"${root} {id} page ${pageShown} sort {sort ?? "none"}");`,
        client: SHOW_PATHS(paths),
      }),
      output: results.map((x) => x.line).join('\n'),
      why: `\`id\` is in the route template; \`page\` and \`sort\` are not, so they come from the query string, and \`${pageType}\` is ${required ? 'required' : 'optional'}. ${sentences(results.map((x) => x.why))}`,
    };
  },
});

// ---------------------------------------------------------------- route groups

const GROUP_OUTER = ['/api', '/shop', '/admin'] as const;
const GROUP_INNER = ['/v1', '/v2', '/internal'] as const;

const groupsGenerated = webOutputs({
  family: 'aspnet-route-groups',
  difficulty: 3,
  hints: [
    'A route group adds its prefix (and its filters or metadata) to every endpoint mapped on it.',
  ],
  count: 8,
  exclude: [
    '/api/v1/products 200\n/products 404\n/api/v1/products/5 404',
    '/api/v2/ping 200\n/v2/ping 404\n/api/ping 404',
    'filter\nhandler a\nhandler health',
  ],
  params: (r) => {
    const outer = r.pick(GROUP_OUTER);
    const inner = r.pick(GROUP_INNER);
    const resource = r.pick(['/products', '/orders', '/reports'] as const);
    const candidates = [
      `${outer}${inner}${resource}`,
      `${inner}${resource}`,
      `${outer}${resource}`,
      `${outer}${inner}${resource}/7`,
      `${outer}${inner}${resource}/x`,
      `${outer}/health`,
      `${outer}${inner}/health`,
      `${outer.toUpperCase()}${inner}${resource}`,
    ];
    return { outer, inner, resource, paths: r.sample(candidates, 4) };
  },
  render: ({ outer, inner, resource, paths }) => {
    const endpoints = [
      { template: `${outer}${inner}${resource}`, how: 'the inner group' },
      { template: `${outer}${inner}${resource}/{id:int}`, how: 'the inner group' },
      { template: `${outer}/health`, how: `the outer group only` },
    ];
    const matches = (path: string, template: string) => {
      const p = path.toLowerCase().split('/');
      const t = template.toLowerCase().split('/');
      return (
        p.length === t.length &&
        t.every((seg, i) => (seg === '{id:int}' ? /^\d+$/.test(p[i]!) : seg === p[i]))
      );
    };
    const results = paths.map((path) => endpoints.find((e) => matches(path, e.template)));
    const notes = paths.map((path, i) => {
      const e = results[i];
      if (e)
        return path !== path.toLowerCase()
          ? `\`${path}\` matches \`${e.template}\` because routing ignores case`
          : `\`${path}\` matches \`${e.template}\``;
      if (path.endsWith('/x')) return `\`${path}\` fails the \`{id:int}\` constraint`;
      return `\`${path}\` is not a full prefix-plus-route, so nothing matches`;
    });
    return {
      interesting: results.some((x) => x) && results.some((x) => !x),
      code: web({
        app: `var outer = app.MapGroup("${outer}");
var inner = outer.MapGroup("${inner}");
inner.MapGet("${resource}", () => "list");
inner.MapGet("${resource}/{id:int}", (int id) => $"one {id}");
outer.MapGet("/health", () => "ok");`,
        client: `foreach (var path in new[] { ${paths.map((p) => `"${p}"`).join(', ')} })
    Console.WriteLine($"{path} {(int)(await http.GetAsync(path)).StatusCode}");`,
      }),
      output: paths.map((p, i) => `${p} ${results[i] ? 200 : 404}`).join('\n'),
      why: `Nested groups add both prefixes, so the endpoints are \`${outer}${inner}${resource}\`, \`${outer}${inner}${resource}/{id:int}\` and \`${outer}/health\`. ${sentences(notes)}`,
    };
  },
});

// ---------------------------------------------------------------- filters on groups

const FILTER_NAMES = [
  { group: 'audit', endpoint: 'cache' },
  { group: 'auth check', endpoint: 'timing' },
  { group: 'log', endpoint: 'validate' },
] as const;

const groupFiltersGenerated = webOutputs({
  family: 'aspnet-route-groups',
  difficulty: 3,
  hints: [
    'A route group adds its prefix (and its filters or metadata) to every endpoint mapped on it.',
  ],
  count: 6,
  exclude: [
    '/api/v1/products 200\n/products 404\n/api/v1/products/5 404',
    '/api/v2/ping 200\n/v2/ping 404\n/api/ping 404',
    'filter\nhandler a\nhandler health',
  ],
  params: (r) => ({
    names: r.pick(FILTER_NAMES),
    requests: Array.from({ length: r.int(2, 3) }, () => r.pick(['a', 'b', 'health'] as const)),
    endpointFilterOn: r.pick(['a', 'b'] as const),
  }),
  render: ({ names, requests, endpointFilterOn }) => {
    const trace = (target: 'a' | 'b' | 'health'): string[] =>
      target === 'health'
        ? ['handler health']
        : target === endpointFilterOn
          ? [
              `${names.group} in`,
              `${names.endpoint} in`,
              `handler ${target}`,
              `${names.endpoint} out`,
              `${names.group} out`,
            ]
          : [`${names.group} in`, `handler ${target}`, `${names.group} out`];
    const path = (t: string) => (t === 'health' ? '/health' : `/api/${t}`);
    const filter = (name: string, indent: string) => `${indent}async (context, next) =>
${indent}{
${indent}    Console.WriteLine("${name} in");
${indent}    var result = await next(context);
${indent}    Console.WriteLine("${name} out");
${indent}    return result;
${indent}}`;
    return {
      interesting: requests.includes(endpointFilterOn),
      code: web({
        app: `var api = app.MapGroup("/api");
api.AddEndpointFilter(${filter(names.group, '').trimStart()});
api.MapGet("/a", () => { Console.WriteLine("handler a"); return "a"; })${
          endpointFilterOn === 'a'
            ? `\n    .AddEndpointFilter(${filter(names.endpoint, '    ').trimStart()})`
            : ''
        };
api.MapGet("/b", () => { Console.WriteLine("handler b"); return "b"; })${
          endpointFilterOn === 'b'
            ? `\n    .AddEndpointFilter(${filter(names.endpoint, '    ').trimStart()})`
            : ''
        };
app.MapGet("/health", () => { Console.WriteLine("handler health"); return "ok"; });`,
        client: requests.map((t) => `await http.GetAsync("${path(t)}");`).join('\n'),
      }),
      output: requests.flatMap(trace).join('\n'),
      why: `The "${names.group}" filter is on the group, so it wraps both \`/api\` endpoints; "${names.endpoint}" is only on \`/api/${endpointFilterOn}\`, and runs inside the group's filter. \`/health\` is mapped on \`app\`, not on the group, so no filter runs for it. Each filter prints "in" before \`next\` and "out" after it.`,
    };
  },
});

// ---------------------------------------------------------------- precedence

type RouteKind = 'literal' | 'constrained' | 'parameter' | 'catch-all';

const PRECEDENCE_ROOTS = [
  { root: 'files', literal: 'readme', word: 'report' },
  { root: 'users', literal: 'me', word: 'bob' },
  { root: 'pages', literal: 'home', word: 'about' },
  { root: 'docs', literal: 'latest', word: 'intro' },
] as const;

const RANK: Record<RouteKind, number> = {
  literal: 0,
  constrained: 1,
  parameter: 2,
  'catch-all': 3,
};

const precedenceGenerated = webOutputs({
  family: 'aspnet-route-precedence',
  difficulty: 4,
  hints: [
    'Routing does not use registration order: it ranks matching templates by how specific each segment is, and fails if two are equally specific.',
  ],
  count: 8,
  exclude: ['current user\nuser 5', 'by id\nby name', '500'],
  params: (r) => {
    const root = r.pick(PRECEDENCE_ROOTS);
    const kinds = r.sample(['literal', 'constrained', 'parameter', 'catch-all'] as const, 3);
    const paths = r.sample([root.literal, String(r.int(2, 99)), root.word, `${root.word}/2025`], 3);
    return { root, kinds, paths };
  },
  render: ({ root, kinds, paths }) => {
    const template = (k: RouteKind) =>
      k === 'literal'
        ? `/${root.root}/${root.literal}`
        : k === 'constrained'
          ? `/${root.root}/{id:int}`
          : k === 'parameter'
            ? `/${root.root}/{name}`
            : `/${root.root}/{*rest}`;
    const handler = (k: RouteKind) =>
      k === 'literal'
        ? `() => "${root.literal}"`
        : k === 'constrained'
          ? '(int id) => $"id {id}"'
          : k === 'parameter'
            ? '(string name) => $"name {name}"'
            : '(string rest) => $"rest {rest}"';
    const matchKind = (k: RouteKind, p: string) =>
      k === 'catch-all'
        ? true
        : p.includes('/')
          ? false
          : k === 'literal'
            ? p === root.literal
            : k === 'constrained'
              ? /^\d+$/.test(p)
              : true;
    const body = (k: RouteKind, p: string) =>
      k === 'literal'
        ? root.literal
        : k === 'constrained'
          ? `id ${p}`
          : k === 'parameter'
            ? `name ${p}`
            : `rest ${p}`;
    const results = paths.map((p) => {
      const winner = kinds.filter((k) => matchKind(k, p)).sort((a, b) => RANK[a] - RANK[b])[0];
      return { p, winner, matching: kinds.filter((k) => matchKind(k, p)) };
    });
    const notes = results.map(({ p, winner, matching }) =>
      !winner
        ? `\`/${root.root}/${p}\` matches no template: 404`
        : matching.length === 1
          ? `only \`${template(winner)}\` matches \`/${root.root}/${p}\``
          : `\`/${root.root}/${p}\` matches ${list(matching.map((k) => `\`${template(k)}\``))}, and the ${winner === 'literal' ? 'literal' : winner === 'constrained' ? 'constrained parameter' : 'plain parameter'} is the most specific`,
    );
    return {
      interesting: results.some((x) => x.matching.length > 1),
      code: web({
        app: kinds.map((k) => `app.MapGet("${template(k)}", ${handler(k)});`).join('\n'),
        client: SHOW_PATHS(paths.map((p) => `/${root.root}/${p}`)),
      }),
      output: results.map(({ p, winner }) => (winner ? body(winner, p) : '404')).join('\n'),
      why: `Endpoint routing ranks templates, not registration order: a literal segment beats a constrained parameter, which beats a plain parameter, which beats a catch-all. ${sentences(notes)}`,
    };
  },
});

export const routingGenerated: readonly QuestionSource[] = [
  ...constraintsGenerated,
  ...bindingGenerated,
  ...groupsGenerated,
  ...groupFiltersGenerated.map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-f') })),
  ...precedenceGenerated,
];
