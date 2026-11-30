import type { LessonSource } from '@pracstack/content-model';
import { csharp, doc, fragment, text } from '../helpers';

export const aspnetCoreLessons: readonly LessonSource[] = [
  {
    skillId: 'aspnet-http-rest',
    version: 1,
    versions: 'HTTP semantics (RFC 9110), problem details (RFC 9457); samples on ASP.NET Core 10',
    summary:
      'Designing an HTTP API so that clients, proxies and retries can rely on it: resources as URLs, methods with well-defined safety and idempotency, and status codes and headers that say exactly what happened.',
    objectives: [
      'Choose the HTTP method for an operation from its safety and idempotency.',
      'Pick the status code and headers that describe the outcome, including `201` with `Location`, `204`, `404`, `405`, `409` and `415`.',
      'Model collections, items and sub-resources as URLs, and put filtering, sorting and paging in the query string.',
      'Use ETags with `If-None-Match` and `If-Match` to save bandwidth and prevent lost updates.',
      'Make retries safe with idempotent methods and idempotency keys, and page large collections with keyset paging.',
      'Return errors as problem details that clients can parse in one way.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A REST-style API exposes resources (orders, customers, a customer’s invoices) at URLs, and lets clients act on them with the standard HTTP methods. The path names the thing, the method says what to do with it, and the status code and headers report the result. Because these meanings are shared by every HTTP client, cache and proxy, an API that follows them works with tools you never wrote code for.',
      },
      {
        kind: 'paragraph',
        text: 'Two properties of methods matter more than any naming convention. A safe method (`GET`, `HEAD`, `OPTIONS`) asks for no change on the server, so crawlers, link previews and prefetchers may send it at will. An idempotent method (`GET`, `HEAD`, `OPTIONS`, `PUT`, `DELETE`) has the same effect whether it arrives once or five times, so a client that timed out can simply send it again. `POST` and `PATCH` are neither by definition.',
      },
      {
        kind: 'list',
        items: [
          '`GET /api/loans/17`: read one loan. Safe and idempotent.',
          '`PUT /api/loans/17`: replace the whole loan with the representation in the body. Idempotent.',
          '`PATCH /api/loans/17`: change some fields. Not guaranteed idempotent (think "add 3 days").',
          '`DELETE /api/loans/17`: remove it. Idempotent: after the first call it stays deleted.',
          '`POST /api/loans`: create a loan in the collection. Each call may create another one.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Status codes come in families: `2xx` success, `3xx` redirection or "use your cached copy", `4xx` the client must change something, `5xx` the server failed. Within a family, the specific code tells the client what to do next, so returning `200` for everything (with an error flag in the body) throws that information away.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'When you are unsure about a code, ask what the client should do on receiving it. Retry later? Fix the request? Reload and merge? Follow a URL? The code that triggers the right reaction is the right code.',
      },
    ],
    concepts: [
      {
        term: 'Created and Location',
        text: '`201 Created` says a new resource exists. The `Location` header carries its URL, so the client can fetch it or link to it without building URLs itself. The body usually contains the new resource, including server-generated values such as the id.',
      },
      {
        term: 'Success without a body',
        text: '`204 No Content` reports success with an intentionally empty body, typical for `DELETE` and for `PUT` when nothing needs to be returned. `202 Accepted` is different: the work was queued and has not finished yet.',
      },
      {
        term: 'Telling client errors apart',
        text: '`404` means no resource at that URL. `405 Method Not Allowed` means the URL exists but not for this method. `415 Unsupported Media Type` means the body’s `Content-Type` is not one the endpoint reads. `400` means the request is malformed (for example, broken JSON). `409 Conflict` means the request clashes with the current state, such as booking a seat that is already taken.',
      },
      {
        term: 'Conditional requests',
        text: 'An `ETag` header identifies one version of a representation. A client that sends `If-None-Match` with the ETag it cached gets `304 Not Modified` (no body) if nothing changed. A client that sends `If-Match` on a `PUT` or `PATCH` gets `412 Precondition Failed` if someone else changed the resource first, which prevents silently overwriting their work. A server can insist on the header with `428 Precondition Required`.',
      },
      {
        term: 'Problem details',
        text: 'RFC 9457 defines one JSON shape for errors, served as `application/problem+json`: `type`, `title`, `status`, `detail` and `instance`, plus extension members such as `errors` for validation messages. In ASP.NET Core, `Results.Problem(...)` and `Results.ValidationProblem(...)` write it for you.',
      },
      {
        term: 'Idempotency keys',
        text: 'A client cannot tell "my request never arrived" from "the response got lost". For non-idempotent operations such as payments, the client sends a unique `Idempotency-Key` header per operation. The server stores the key with the outcome, replays that outcome for a retry, and rejects the key if it comes back with a different payload.',
      },
    ],
    syntax: [
      {
        title: 'Resource-oriented URLs',
        code: text(`GET    /api/members                         list (filter, sort, page in the query)
GET    /api/members?status=active&sort=-joinedAt&limit=25
POST   /api/members                         create, answer 201 + Location
GET    /api/members/88                      one member, or 404
PUT    /api/members/88                      replace the whole member
PATCH  /api/members/88                      change some fields
DELETE /api/members/88                      remove, answer 204
GET    /api/members/88/loans                a sub-resource: this member's loans`),
        text: 'Nouns in the path, verbs as methods. Path segments express hierarchy; optional refinements go in the query string.',
      },
      {
        title: 'Status codes from a minimal API handler',
        code: fragment(
          'csharp',
          `TypedResults.Created($"/api/members/{member.Id}", member)   // 201 + Location
TypedResults.NoContent()                                      // 204
TypedResults.NotFound()                                       // 404
TypedResults.Conflict()                                       // 409
Results.Problem(title: "...", statusCode: 409)               // problem details
Results.ValidationProblem(errors)                             // 400 with an errors object`,
        ),
      },
    ],
    examples: [
      {
        title: 'The life of one resource',
        goal: 'Create, delete and re-read a book, and see which status code each step returns.',
        code: csharp(
          `using System.Net.Http.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

var builder = WebApplication.CreateSlimBuilder();
builder.Logging.ClearProviders();
builder.WebHost.UseUrls("http://127.0.0.1:5080");
var app = builder.Build();

var books = new Dictionary<int, Book>();
var nextId = 100;

app.MapPost("/api/books", (NewBook input) =>
{
    var book = new Book(nextId++, input.Title);
    books[book.Id] = book;
    return TypedResults.Created($"/api/books/{book.Id}", book);
});
app.MapGet("/api/books/{id:int}", (int id) =>
    books.TryGetValue(id, out var book) ? Results.Ok(book) : Results.NotFound());
app.MapDelete("/api/books/{id:int}", (int id) =>
    books.Remove(id) ? Results.NoContent() : Results.NotFound());

await app.StartAsync();
using var http = new HttpClient { BaseAddress = new Uri("http://127.0.0.1:5080") };

var created = await http.PostAsJsonAsync("/api/books", new { title = "Dune" });
Console.WriteLine($"{(int)created.StatusCode} {created.Headers.Location}");
Console.WriteLine((int)(await http.DeleteAsync("/api/books/100")).StatusCode);
Console.WriteLine((int)(await http.GetAsync("/api/books/100")).StatusCode);
Console.WriteLine((int)(await http.PutAsync("/api/books/100", null)).StatusCode);
await app.StopAsync();

record NewBook(string Title);
record Book(int Id, string Title);`,
          '201 /api/books/100\n204\n404\n405',
        ),
        steps: [
          'The `POST` creates book 100 and answers `201` with `Location: /api/books/100`, so the client learns the new URL from the server instead of guessing it.',
          'The `DELETE` succeeds and there is nothing useful to send back, so it answers `204`.',
          'Reading the deleted book gives `404`: the URL names nothing now. Repeating the `DELETE` would also give `404`, yet the server state is the same, which is what idempotent means (the effect, not the response, is repeatable).',
          'No endpoint maps `PUT` to that path, but `GET` and `DELETE` do, so routing answers `405`: right resource, wrong method.',
        ],
      },
      {
        title: 'ETags: cached reads and safe concurrent writes',
        goal: 'Serve a setting with an ETag, answer `304` to a client whose copy is current, and refuse a write based on an outdated version.',
        code: csharp(
          `using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

var builder = WebApplication.CreateSlimBuilder();
builder.Logging.ClearProviders();
builder.WebHost.UseUrls("http://127.0.0.1:5080");
var app = builder.Build();

var version = 3;
var theme = "light";
string CurrentTag() => $"\\"v{version}\\"";

app.MapGet("/api/theme", (HttpRequest request, HttpResponse response) =>
{
    response.Headers.ETag = CurrentTag();
    return request.Headers.IfNoneMatch == CurrentTag()
        ? Results.StatusCode(StatusCodes.Status304NotModified)
        : Results.Ok(new { theme });
});
app.MapPut("/api/theme", (HttpRequest request, ThemeUpdate update) =>
{
    if (request.Headers.IfMatch.Count == 0)
        return Results.StatusCode(StatusCodes.Status428PreconditionRequired);
    if (request.Headers.IfMatch != CurrentTag())
        return Results.StatusCode(StatusCodes.Status412PreconditionFailed);
    theme = update.Theme;
    version++;
    return Results.NoContent();
});

await app.StartAsync();
using var http = new HttpClient { BaseAddress = new Uri("http://127.0.0.1:5080") };

var first = await http.GetAsync("/api/theme");
var tag = first.Headers.ETag!;
Console.WriteLine($"{(int)first.StatusCode} {tag.Tag}");

var reread = new HttpRequestMessage(HttpMethod.Get, "/api/theme");
reread.Headers.IfNoneMatch.Add(tag);
Console.WriteLine((int)(await http.SendAsync(reread)).StatusCode);

async Task<int> Save(string value, EntityTagHeaderValue? ifMatch)
{
    var put = new HttpRequestMessage(HttpMethod.Put, "/api/theme")
    {
        Content = JsonContent.Create(new { theme = value }),
    };
    if (ifMatch is not null) put.Headers.IfMatch.Add(ifMatch);
    return (int)(await http.SendAsync(put)).StatusCode;
}

Console.WriteLine(await Save("dark", tag));
Console.WriteLine(await Save("sepia", tag));
Console.WriteLine(await Save("sepia", null));
await app.StopAsync();

record ThemeUpdate(string Theme);`,
          '200 "v3"\n304\n204\n412\n428',
        ),
        steps: [
          'Every read sends the current version as `ETag: "v3"`. The quotes are part of the ETag syntax.',
          'The second read says `If-None-Match: "v3"`. The version is unchanged, so the server answers `304` with no body and the client keeps its cached copy.',
          'The first save carries `If-Match: "v3"`, which still matches: the update is applied, the version becomes 4, and the answer is `204`.',
          'The second save is based on the same old ETag. The resource is now at v4, so the precondition fails with `412`: this client must reload and merge instead of overwriting the change.',
          'A save with no `If-Match` at all gets `428`, because this API requires writers to say which version they edited.',
        ],
      },
      {
        title: 'Why offset paging repeats rows, and keyset paging does not',
        goal: 'Compare "skip N rows" with "rows after the last one I saw" when a new row arrives between two page requests.',
        code: csharp(
          `var ids = Enumerable.Range(1, 12).Reverse().ToList(); // newest first: 12, 11, ..., 1

List<int> OffsetPage(int page, int size) => ids.Skip((page - 1) * size).Take(size).ToList();
List<int> KeysetPage(int? before, int size) =>
    ids.Where(id => before is null || id < before).Take(size).ToList();

var first = OffsetPage(1, 4);
Console.WriteLine($"page 1:        {string.Join(", ", first)}");

ids.Insert(0, 13); // someone creates a new row before page 2 is requested

Console.WriteLine($"offset page 2: {string.Join(", ", OffsetPage(2, 4))}");
Console.WriteLine($"keyset page 2: {string.Join(", ", KeysetPage(first[^1], 4))}");`,
          'page 1:        12, 11, 10, 9\noffset page 2: 9, 8, 7, 6\nkeyset page 2: 8, 7, 6, 5',
        ),
        steps: [
          'Page 1 shows ids 12 to 9. The client remembers the last id it saw, 9.',
          'A new row (13) is inserted at the front of the ordering before the next request.',
          'Offset paging skips 4 rows of the new list, so id 9 slides into page 2 and is shown twice. Deletes cause the opposite problem: rows are skipped.',
          'Keyset paging asks for rows after id 9 (`?before=9` in the URL, `WHERE id < 9 ORDER BY id DESC` in SQL). Inserts elsewhere do not move that boundary, and with an index on `id` the database seeks straight to it instead of reading and discarding every skipped row.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'A `GET` that changes something',
        text: 'Links like `GET /api/subscriptions/5/cancel` look convenient, but clients and intermediaries assume `GET` is safe: link previewers, crawlers and browser prefetchers follow it, and caches may answer it without reaching you. Any state change belongs in `POST`, `PUT`, `PATCH` or `DELETE`.',
        wrong: text('GET  /api/subscriptions/5/cancel'),
        right: text(`DELETE /api/subscriptions/5
POST   /api/subscriptions/5/cancellations`),
      },
      {
        title: 'Using `PUT` for a partial update',
        text: '`PUT` means "replace the resource with this representation". A `PUT` body with one field asks, by definition, for every other field to be cleared or reset, and servers that quietly merge instead make the API ambiguous. Send partial changes with `PATCH` (for example JSON Merge Patch, `application/merge-patch+json`).',
      },
      {
        title: 'Answering `200` with `null` or an error flag',
        text: 'A missing item is `404`, a rejected request is a `4xx` with a problem details body. A `200` with `null`, or `{ "success": false }`, forces every client to parse bodies to discover failures, breaks generic retry and monitoring logic, and hides errors from dashboards that count status codes.',
      },
      {
        title: 'Letting the client choose any page size',
        text: 'Paging only protects the server if the server limits it. Apply a default page size, clamp (or reject with `400`) anything above a maximum such as 100, and prefer keyset paging for large or fast-changing collections, where deep offsets get slower with every page.',
      },
      {
        title: 'Retrying a `POST` blindly',
        text: 'Timeouts are ambiguous: the server may have done the work. Retrying a payment or an order creation without an idempotency key can do it twice. Either make the operation idempotent (a client-chosen id with `PUT`) or accept an `Idempotency-Key` and deduplicate on the server.',
      },
    ],
    api: [
      {
        name: 'TypedResults.Created',
        signature: 'TypedResults.Created(string uri, TValue value)',
        summary: '`201 Created` with `Location: uri` and the value as the JSON body.',
      },
      {
        name: 'TypedResults.NoContent',
        signature: 'TypedResults.NoContent()',
        summary: '`204 No Content`: success with an empty body.',
      },
      {
        name: 'Results.Problem',
        signature: 'Results.Problem(detail?, instance?, statusCode?, title?, type?, extensions?)',
        summary:
          'Writes a problem details body (`application/problem+json`) with the given status.',
      },
      {
        name: 'Results.ValidationProblem',
        signature: 'Results.ValidationProblem(IDictionary<string, string[]> errors, ...)',
        summary: 'A `400` problem details body with an `errors` object mapping fields to messages.',
      },
      {
        name: 'ETag, If-None-Match, If-Match',
        signature: 'ETag: "v4"    If-None-Match: "v4"    If-Match: "v4"',
        summary:
          'Version a representation; make a read return `304` when unchanged, or a write fail with `412` when outdated.',
      },
      {
        name: 'Idempotency-Key',
        signature: 'Idempotency-Key: 7d6c1e0a-...',
        summary:
          'A client-generated id per operation that lets the server recognize and deduplicate retries of a `POST`.',
      },
    ],
    patterns: [
      {
        title: 'One error format for the whole API',
        text: 'Call `builder.Services.AddProblemDetails()` and use problem details for every error, including unhandled exceptions and status codes without a body. Clients then need one parser: read `status` and `title`, show `detail`, and map `errors` to form fields.',
        code: text(`HTTP/1.1 409 Conflict
Content-Type: application/problem+json

{
  "type": "https://example.com/problems/seat-taken",
  "title": "Seat already booked",
  "status": 409,
  "detail": "Seat 14C on flight 220 was booked by another passenger."
}`),
      },
      {
        title: 'Long-running work: accept, then let the client poll',
        text: 'When an operation takes minutes (an export, a report), answer `202 Accepted` immediately with a `Location` pointing at a status resource such as `/api/exports/31`. The client polls it until it reports completion and a link to the result. No HTTP request has to stay open for the whole job.',
      },
    ],
    docs: [
      doc(
        'Azure Architecture Center: Web API design best practices',
        'https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design',
      ),
      doc(
        'ASP.NET Core: Create responses in minimal API applications',
        'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/minimal-apis/responses',
      ),
      doc(
        'MDN: HTTP response status codes',
        'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status',
      ),
      doc(
        'MDN: HTTP conditional requests',
        'https://developer.mozilla.org/en-US/docs/Web/HTTP/Conditional_requests',
      ),
    ],
  },
  {
    skillId: 'aspnet-minimal-apis-routing',
    version: 1,
    versions: 'ASP.NET Core 10 (.NET 10, C# 14)',
    summary:
      'How ASP.NET Core picks the endpoint for a request and fills in the handler’s parameters: route templates and constraints, binding from the route, query, body and services, typed results, route groups, and where controllers differ.',
    objectives: [
      'Map endpoints with `MapGet`, `MapPost`, `MapPut` and `MapDelete`, and predict when routing answers `404` or `405`.',
      'Use route constraints and optional parameters, and explain why a failed constraint gives `404`, not `400`.',
      'Predict where each handler parameter is bound from: route, query string, body or the service container.',
      'Return `TypedResults` and declare `Results<...>` unions when a handler has several outcomes.',
      'Organize endpoints with route groups, and predict which template wins when several match.',
      'Know what `[ApiController]` adds for controllers and what minimal APIs need to validate input.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A minimal API endpoint is a route template, an HTTP method and a handler (a lambda or method). When a request arrives, routing compares its path with every template, keeps those whose method matches, and picks the most specific one. Then the framework binds each handler parameter from the request or from dependency injection, calls the handler and turns its return value into a response.',
      },
      {
        kind: 'code',
        caption: 'A small API: one group, three endpoints.',
        code: csharp(`using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;

var app = WebApplication.CreateSlimBuilder().Build();

var tickets = app.MapGroup("/api/tickets");
tickets.MapGet("/", (string? status) => $"tickets with status {status ?? "any"}");
tickets.MapGet("/{id:int}", (int id) => $"ticket {id}");
tickets.MapPost("/", (NewTicket ticket) => TypedResults.Created("/api/tickets/1", ticket));


record NewTicket(string Title, string Priority);`),
      },
      {
        kind: 'paragraph',
        text: 'Two outcomes come from routing alone, before any of your code runs. If no template matches the path, the answer is `404`. If a template matches the path but none of its endpoints accepts the method, the answer is `405 Method Not Allowed`. Binding problems come afterwards: a required value that is missing or cannot be parsed gives `400`.',
      },
      {
        kind: 'paragraph',
        text: 'Parameter sources are inferred. A simple type (`int`, `string`, `Guid`, `DateOnly` and anything with a `TryParse`) whose name appears in the template is read from the route; otherwise it is read from the query string. A type registered in the service container is injected. Exactly one remaining complex type is read from the JSON body. Special types such as `HttpContext`, `HttpRequest` and `CancellationToken` are supplied directly. Attributes (`[FromRoute]`, `[FromQuery]`, `[FromHeader]`, `[FromBody]`, `[FromServices]`, `[AsParameters]`) override the inference.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Nullability carries meaning: a non-nullable `int page` from the query is required (missing means `400`), while `int? page` or `int page = 1` is optional.',
      },
    ],
    concepts: [
      {
        term: 'Route constraints',
        text: 'A constraint such as `{id:int}`, `{id:guid}`, `{code:length(6)}` or `{n:int:min(1)}` restricts which segments a template matches. A segment that fails the constraint simply does not match that route, so the result is `404` (or another route matches). Constraints exist to tell routes apart; validate input values in the handler or with validation.',
      },
      {
        term: 'Optional parameters and defaults',
        text: '`{year:int?}` matches with or without the segment, and the handler parameter must be nullable. `{format=json}` supplies a default value when the segment is missing.',
      },
      {
        term: 'Route precedence',
        text: 'Order of `Map` calls does not decide the winner. For each segment, a literal (`/users/me`) beats a parameter with a constraint (`{id:int}`), which beats a plain parameter (`{name}`), which beats a catch-all (`{**path}`). Two templates that are equally specific, such as `/users/{id}` and `/users/{name}`, are ambiguous and the request fails with a server error.',
      },
      {
        term: '`Results` and `TypedResults`',
        text: '`Results.Ok(...)` and friends return the interface `IResult`. `TypedResults.Ok(...)` returns concrete types such as `Ok<T>` and `NotFound`, which unit tests can inspect and OpenAPI can describe. When a handler returns different typed results, declare the union `Results<Ok<T>, NotFound>` as its return type.',
      },
      {
        term: 'Route groups',
        text: '`app.MapGroup("/api/v1")` returns a builder whose endpoints share the prefix. Groups nest (prefixes concatenate), and anything added to a group, such as `RequireAuthorization()`, `AddEndpointFilter(...)` or `WithTags(...)`, applies to every endpoint mapped on it, and only to those.',
      },
      {
        term: 'Controllers with `[ApiController]`',
        text: 'Controllers are classes with action methods and attribute routes. `[ApiController]` turns on API conventions: attribute routing is required, complex parameters come from the body, and an invalid model is rejected with a `400` validation problem before the action runs. Without the attribute, MVC still records errors in `ModelState`, but the action runs anyway.',
      },
    ],
    syntax: [
      {
        title: 'Templates and constraints',
        code: fragment(
          'csharp',
          `app.MapGet("/orders/{id:int}", (int id) => ...);              // integer segment
app.MapGet("/orders/{id:int:min(1)}", (int id) => ...);       // constraints combine
app.MapGet("/archive/{year:int?}", (int? year) => ...);        // optional segment
app.MapGet("/files/{**path}", (string path) => ...);           // catch-all
app.MapGet("/orders/{orderId}", ([FromRoute(Name = "orderId")] int id) => ...);`,
        ),
      },
      {
        title: 'Binding sources',
        code: fragment(
          'csharp',
          `(int id)                         // route value "id", else query ?id=
(string? sort)                   // query string, optional
(NewOrder order)                 // JSON body (one complex type, not on GET)
(IClock clock)                   // registered service
([AsParameters] Paging paging)   // each property bound as its own parameter
([FromHeader(Name = "X-Tenant")] string tenant)`,
        ),
      },
    ],
    examples: [
      {
        title: 'Which endpoint answers?',
        goal: 'Predict routing results for literals, constraints, unconstrained parameters and group prefixes.',
        code: csharp(
          `using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

var builder = WebApplication.CreateSlimBuilder();
builder.Logging.ClearProviders();
builder.WebHost.UseUrls("http://127.0.0.1:5080");
var app = builder.Build();

var shop = app.MapGroup("/shop");
shop.MapGet("/items/{slug}", (string slug, int? qty) => $"item {slug} x{qty ?? 1}");
shop.MapGet("/items/{id:int}", (int id) => $"item #{id}");
shop.MapGet("/items/featured", () => "featured list");
shop.MapGet("/orders/{number:int:range(1000,9999)}", (int number) => $"order {number}");

await app.StartAsync();
using var http = new HttpClient { BaseAddress = new Uri("http://127.0.0.1:5080") };

string[] paths =
[
    "/shop/items/lamp?qty=3", "/shop/items/7", "/shop/items/featured",
    "/shop/orders/1234", "/shop/orders/42", "/items/lamp",
];
foreach (var path in paths)
{
    var res = await http.GetAsync(path);
    var body = res.IsSuccessStatusCode ? await res.Content.ReadAsStringAsync() : "";
    Console.WriteLine($"{path} -> {(int)res.StatusCode} {body}".TrimEnd());
}
await app.StopAsync();`,
          `/shop/items/lamp?qty=3 -> 200 item lamp x3
/shop/items/7 -> 200 item #7
/shop/items/featured -> 200 featured list
/shop/orders/1234 -> 200 order 1234
/shop/orders/42 -> 404
/items/lamp -> 404`,
        ),
        steps: [
          '`lamp` only matches `{slug}`. `qty` is not in the template, so it is read from the query string, and because it is `int?` it is optional.',
          '`7` matches both `{slug}` and `{id:int}`. The constrained parameter is more specific, so `item #7` wins.',
          '`featured` matches `{slug}` too, but a literal segment beats any parameter, regardless of the order of the `Map` calls.',
          '`42` is an integer but outside `range(1000,9999)`, so that route does not match at all: `404`, not a validation error.',
          'Every endpoint lives under the group prefix `/shop`, so `/items/lamp` matches nothing.',
        ],
      },
      {
        title: 'Body, services and a typed union',
        goal: 'Accept a JSON body and an injected service, and return either the item or `404` with precise types.',
        code: csharp(
          `using System.Net.Http.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

var builder = WebApplication.CreateSlimBuilder();
builder.Logging.ClearProviders();
builder.WebHost.UseUrls("http://127.0.0.1:5080");
builder.Services.AddSingleton<Inventory>();
var app = builder.Build();

app.MapPost("/stock", Created<StockLevel> (StockLevel level, Inventory inventory) =>
{
    inventory.Add(level);
    return TypedResults.Created($"/stock/{level.Sku}", level);
});
app.MapGet("/stock/{sku}", Results<Ok<StockLevel>, NotFound> (string sku, Inventory inventory) =>
    inventory.Find(sku) is { } level ? TypedResults.Ok(level) : TypedResults.NotFound());

await app.StartAsync();
using var http = new HttpClient { BaseAddress = new Uri("http://127.0.0.1:5080") };

var saved = await http.PostAsJsonAsync("/stock", new { sku = "pen", units = 40 });
Console.WriteLine((int)saved.StatusCode);
Console.WriteLine(await http.GetStringAsync("/stock/pen"));
Console.WriteLine((int)(await http.GetAsync("/stock/ink")).StatusCode);
await app.StopAsync();

class Inventory
{
    private readonly Dictionary<string, StockLevel> levels = new();
    public void Add(StockLevel level) => levels[level.Sku] = level;
    public StockLevel? Find(string sku) => levels.GetValueOrDefault(sku);
}

record StockLevel(string Sku, int Units);`,
          '201\n{"sku":"pen","units":40}\n404',
        ),
        steps: [
          '`Inventory` is registered in the container, so the framework injects it; `StockLevel` is the one remaining complex type, so it is read from the JSON body. No attributes are needed.',
          'JSON property names are matched case-insensitively on input and written in camel case on output, which is why the body reads `{"sku":"pen","units":40}`.',
          'The `GET` handler declares `Results<Ok<StockLevel>, NotFound>`. Both branches convert to that union, so the conditional expression compiles; without the declared type, `Ok<StockLevel>` and `NotFound` have no common type and the lambda would not compile.',
          'An unknown SKU takes the `NotFound` branch and the client sees `404`.',
        ],
      },
      {
        title: 'A group with a shared filter',
        goal: 'Apply a cross-cutting rule (a required header) to every endpoint of a group and nothing else.',
        code: csharp(`using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;

var app = WebApplication.CreateSlimBuilder().Build();

var admin = app.MapGroup("/admin");
admin.AddEndpointFilter(async (context, next) =>
{
    if (!context.HttpContext.Request.Headers.ContainsKey("X-Admin-Key"))
        return TypedResults.Unauthorized();
    return await next(context);
});
admin.MapGet("/reports", () => "all reports");
admin.MapDelete("/cache", () => TypedResults.NoContent());

app.MapGet("/health", () => "ok"); // not in the group: no filter`),
        steps: [
          'The filter runs before the handler of every endpoint mapped on `admin`, and can short-circuit by returning a result instead of calling `next`.',
          '`/health` is mapped on `app`, so the filter never runs for it.',
          'This only illustrates filters: real authentication belongs in the authentication and authorization middleware, attached to a group with `RequireAuthorization()`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Parameter name and route name differ',
        text: 'Binding matches handler parameters to route values by name. If the template says `{invoiceId}` and the parameter is `id`, the parameter is not bound from the route at all; it silently falls back to the query string. A non-nullable parameter then fails with `400`, and a nullable one is just `null` while the path value is ignored.',
        wrong: fragment('csharp', `app.MapGet("/invoices/{invoiceId}", (int id) => ...);`),
        right: fragment('csharp', `app.MapGet("/invoices/{invoiceId}", (int invoiceId) => ...);`),
      },
      {
        title: 'Using a constraint as validation',
        text: '`{quantity:int:min(1)}` does not produce a helpful `400` for `0`; the route just does not match and the client gets `404`, which suggests the resource does not exist. Use constraints to separate routes, and validate values (range, format) in the handler or with validation, returning a validation problem.',
      },
      {
        title: 'A complex type on a `GET` handler',
        text: 'A record parameter with no attribute is inferred to come from the JSON body, and a body is not inferred for `GET`, so the endpoint fails at startup or on first request. Query values are not mapped onto a record automatically. Use `[AsParameters]` to bind each property from the route or query.',
        wrong: fragment('csharp', `app.MapGet("/search", (SearchQuery query) => ...);`),
        right: fragment(
          'csharp',
          `app.MapGet("/search", ([AsParameters] SearchQuery query) => ...);

record SearchQuery(string Term, int Page = 1);`,
        ),
      },
      {
        title: 'Mixing typed results without declaring the union',
        text: 'In `id > 0 ? TypedResults.Ok(x) : TypedResults.BadRequest()` the two branches have unrelated types, so the lambda has no inferable return type and does not compile. Declare `Results<Ok<T>, BadRequest>` as the lambda’s return type, or use `Results.*`, which always returns `IResult` (at the cost of losing the precise types).',
      },
      {
        title: 'Expecting data annotations to run by themselves',
        text: 'Attributes such as `[Required]` and `[Range]` are only metadata. Controllers with `[ApiController]` validate them automatically. Minimal APIs validate only when you opt in: in .NET 10, call `builder.Services.AddValidation()`; otherwise the handler receives invalid data unchecked.',
      },
    ],
    api: [
      {
        name: 'MapGet / MapPost / MapPut / MapDelete / MapPatch',
        signature: 'app.MapGet(string pattern, Delegate handler)',
        summary: 'Maps a route template and HTTP method to a handler.',
      },
      {
        name: 'MapGroup',
        signature: 'app.MapGroup(string prefix): RouteGroupBuilder',
        summary: 'Shares a prefix, filters and metadata across the endpoints mapped on it.',
      },
      {
        name: 'Results<T1, T2, ...>',
        signature: 'Results<Ok<Order>, NotFound, ValidationProblem>',
        summary: 'A handler return type that accepts any of the listed typed results.',
      },
      {
        name: '[AsParameters]',
        signature: '([AsParameters] Paging paging)',
        summary:
          'Binds each constructor parameter or property of a type as a separate handler parameter.',
      },
      {
        name: 'AddEndpointFilter',
        signature: 'builder.AddEndpointFilter(async (context, next) => ...)',
        summary:
          'Runs code around the handler; can inspect arguments or short-circuit with a result.',
      },
      {
        name: '[ApiController]',
        signature: '[ApiController] [Route("api/[controller]")]',
        summary:
          'Controller conventions: attribute routing, body inference and automatic `400` for invalid models.',
      },
    ],
    patterns: [
      {
        title: 'Endpoints organized by feature',
        text: 'Put each feature’s endpoints in an extension method on `IEndpointRouteBuilder` that creates its own group. `Program.cs` stays a list of `app.MapOrders()` and `app.MapCustomers()` calls, and each group carries its own tags, authorization and filters.',
        code: fragment(
          'csharp',
          `public static class OrderEndpoints
{
    public static RouteGroupBuilder MapOrders(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("/api/orders").WithTags("Orders");
        group.MapGet("/{id:int}", GetById);
        group.MapPost("/", Create);
        return group;
    }

    static async Task<Results<Ok<OrderDto>, NotFound>> GetById(int id, OrderService orders) =>
        await orders.FindAsync(id) is { } order ? TypedResults.Ok(order) : TypedResults.NotFound();

    static async Task<Created<OrderDto>> Create(NewOrderDto input, OrderService orders)
    {
        var order = await orders.CreateAsync(input);
        return TypedResults.Created($"/api/orders/{order.Id}", order);
    }
}`,
        ),
      },
      {
        title: 'Versioned prefixes',
        text: 'When a breaking change is unavoidable, map the new contract on a new group (`/api/v2`) and keep `/api/v1` running until clients move. Nested groups make it cheap: `var api = app.MapGroup("/api"); var v2 = api.MapGroup("/v2");`.',
      },
    ],
    docs: [
      doc(
        'ASP.NET Core: Minimal APIs overview',
        'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/minimal-apis/overview',
      ),
      doc(
        'ASP.NET Core: Parameter binding in minimal API apps',
        'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/minimal-apis/parameter-binding',
      ),
      doc(
        'ASP.NET Core: Routing',
        'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/routing',
      ),
      doc(
        'ASP.NET Core: Create web APIs with controllers',
        'https://learn.microsoft.com/en-us/aspnet/core/web-api/',
      ),
    ],
  },
];
