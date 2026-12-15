import type { LessonSource } from '@pracstack/content-model';
import { iisLessons } from './iis';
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
  {
    skillId: 'aspnet-middleware-pipeline',
    version: 1,
    versions: 'ASP.NET Core 10 (.NET 10, C# 14)',
    summary:
      'How a request travels through the middleware pipeline in ASP.NET Core: the order of `Use`, `Run`, `Map` and `UseWhen`, short-circuiting, where exception handling, routing, authentication and authorization belong, and how middleware gets services.',
    objectives: [
      'Predict the order in which middleware runs on the way in and on the way out.',
      'Short-circuit a request, and choose between `Use`, `Run`, `Map` and `UseWhen`.',
      'Place the exception handler, routing, CORS, authentication and authorization in the right order, and explain why.',
      'Write middleware as a class and receive scoped services correctly.',
      'Avoid changing a response after it has started.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Every request to an ASP.NET Core app passes through a chain of middleware components. Each one receives the `HttpContext` and a `next` delegate. It can do work before calling `next`, call it to pass the request along, do more work after `next` returns, or not call `next` at all and answer the request itself. Middleware registered first wraps everything registered after it, like nested function calls.',
      },
      {
        kind: 'code',
        caption:
          'A typical API pipeline. The order of these calls is the order requests flow through them.',
        code: csharp(`using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddProblemDetails();
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.WithOrigins("https://app.example.com")));
builder.Services.AddAuthentication();
builder.Services.AddAuthorization();
var app = builder.Build();

app.UseExceptionHandler();     // outermost: catches what everything below throws
app.UseHsts();
app.UseHttpsRedirection();
app.UseRouting();              // picks the endpoint, so later middleware can read its metadata
app.UseCors();
app.UseAuthentication();       // who is calling: sets HttpContext.User
app.UseAuthorization();        // may they call this endpoint
app.MapGet("/api/ping", () => "pong");   // endpoints run at the end of the pipeline
`),
      },
      {
        kind: 'paragraph',
        text: '`WebApplication` takes care of two details for you. If you map endpoints and do not call `UseRouting`, it adds routing at the very start of the pipeline. And mapped endpoints always execute at the end, after all middleware, whatever line they are written on.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'A middleware can only see requests that reach it and exceptions thrown inside its own `next`. Most ordering bugs come down to one of those two facts.',
      },
    ],
    concepts: [
      {
        term: '`Use`',
        text: '`app.Use(async (context, next) => { ...; await next(context); ... })` adds middleware that may pass the request on. The code after `await next(context)` runs on the way back, after everything later in the pipeline has finished, in the reverse order of registration.',
      },
      {
        term: 'Short-circuiting',
        text: 'A middleware that writes a response (or only sets a status code) and returns without calling `next` ends the request there. Nothing registered after it runs, not even the endpoint, while middleware registered before it still completes its after-code.',
      },
      {
        term: '`Run`, `Map`, `MapWhen` and `UseWhen`',
        text: '`Run` adds terminal middleware that has no `next`. `Map("/prefix", branch => ...)` sends matching requests into a separate branch for good and moves the matched prefix from `Request.Path` to `Request.PathBase`. `MapWhen` branches on any condition. `UseWhen` runs a branch for matching requests and then rejoins the main pipeline.',
      },
      {
        term: 'Exception handling goes first',
        text: '`UseExceptionHandler` catches exceptions thrown by the middleware and endpoints after it, and turns them into an error response (with `AddProblemDetails`, a problem details body). Anything registered before it is not covered.',
      },
      {
        term: 'Routing, then authentication, then authorization',
        text: 'Routing selects the endpoint, which carries metadata such as `RequireAuthorization` and CORS policies. Authentication builds `HttpContext.User` from the cookie or token. Authorization then decides using both, so it must come after the other two.',
      },
      {
        term: 'Middleware classes and services',
        text: 'A middleware class has a constructor taking `RequestDelegate next` and an `InvokeAsync(HttpContext context, ...)` method, and is added with `UseMiddleware<T>()`. It is created once for the app, so its constructor may only take singletons. Scoped services, such as a `DbContext`, go in the `InvokeAsync` parameters, which are resolved for every request.',
      },
      {
        term: 'The response starts once',
        text: 'The status code and headers are sent with the first bytes of the body. After that, `Response.HasStarted` is true and they cannot change: setting them throws, and an error handler can no longer turn the response into a 500. Use `Response.OnStarting` to add headers just before they are sent.',
      },
    ],
    syntax: [
      {
        title: 'The four ways to add middleware',
        code: fragment(
          'csharp',
          `app.Use(async (context, next) => { /* before */ await next(context); /* after */ });
app.Run(async context => await context.Response.WriteAsync("end of the line"));
app.Map("/admin", admin => admin.UseMiddleware<AdminOnlyMiddleware>());
app.UseWhen(context => context.Request.Path.StartsWithSegments("/api"),
    api => api.UseMiddleware<ApiKeyMiddleware>());`,
        ),
      },
    ],
    examples: [
      {
        title: 'Tracing a request, and a short circuit',
        goal: 'Log every request with its final status, and reject requests that lack a tenant header before they reach the endpoint.',
        code: csharp(
          `using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

var builder = WebApplication.CreateSlimBuilder();
builder.Logging.ClearProviders();
builder.WebHost.UseUrls("http://127.0.0.1:5080");
var app = builder.Build();

app.Use(async (context, next) =>
{
    Console.WriteLine($"-> {context.Request.Path}");
    await next(context);
    Console.WriteLine($"<- {context.Response.StatusCode}");
});

app.Use(async (context, next) =>
{
    if (!context.Request.Headers.ContainsKey("X-Tenant"))
    {
        context.Response.StatusCode = StatusCodes.Status400BadRequest;
        await context.Response.WriteAsync("missing tenant");
        return;
    }
    await next(context);
});

app.MapGet("/invoices", (HttpContext context) =>
{
    Console.WriteLine("endpoint");
    return $"invoices for {context.Request.Headers["X-Tenant"]}";
});

await app.StartAsync();
using var http = new HttpClient { BaseAddress = new Uri("http://127.0.0.1:5080") };

Console.WriteLine(await (await http.GetAsync("/invoices")).Content.ReadAsStringAsync());
var request = new HttpRequestMessage(HttpMethod.Get, "/invoices");
request.Headers.Add("X-Tenant", "north");
Console.WriteLine(await (await http.SendAsync(request)).Content.ReadAsStringAsync());
await app.StopAsync();`,
          `-> /invoices
<- 400
missing tenant
-> /invoices
endpoint
<- 200
invoices for north`,
        ),
        steps: [
          'The first middleware is outermost. It prints on the way in, and on the way out prints the status that the rest of the pipeline produced, which is only final after `next` returns.',
          'Without the header, the second middleware answers 400 and returns. The endpoint never runs, but the first middleware still prints `<- 400`.',
          'With the header, the second middleware calls `next`, the endpoint runs, and the status on the way out is 200.',
          'The server-side lines appear before each response body, because the client finishes reading the response only after the pipeline has returned.',
        ],
      },
      {
        title: 'Branches: Map versus UseWhen',
        goal: 'Serve a status branch under its own prefix, and add a debug header to some requests without leaving the main pipeline.',
        code: csharp(
          `using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

var builder = WebApplication.CreateSlimBuilder();
builder.Logging.ClearProviders();
builder.WebHost.UseUrls("http://127.0.0.1:5080");
var app = builder.Build();

app.UseWhen(context => context.Request.Query.ContainsKey("debug"), debug =>
{
    debug.Use(async (context, next) =>
    {
        context.Response.Headers["X-Debug"] = "on";
        await next(context);
    });
});

app.Map("/status", status =>
{
    status.Run(context => context.Response.WriteAsync(
        $"status branch: PathBase={context.Request.PathBase} Path={context.Request.Path}"));
});

app.MapGet("/catalog", () => "catalog endpoint");

await app.StartAsync();
using var http = new HttpClient { BaseAddress = new Uri("http://127.0.0.1:5080") };

foreach (var path in new[] { "/status/db", "/catalog?debug=1", "/catalog" })
{
    var response = await http.GetAsync(path);
    var flag = response.Headers.Contains("X-Debug") ? " [debug]" : "";
    Console.WriteLine($"{path} -> {await response.Content.ReadAsStringAsync()}{flag}");
}
await app.StopAsync();`,
          `/status/db -> status branch: PathBase=/status Path=/db
/catalog?debug=1 -> catalog endpoint [debug]
/catalog -> catalog endpoint`,
        ),
        steps: [
          '`/status/db` matches the `Map` prefix. The branch sees the rest of the path, `/db`, while the prefix moves to `PathBase`. The branch ends in `Run`, so the request never returns to the main pipeline.',
          '`/catalog?debug=1` satisfies the `UseWhen` condition: the branch adds a header and then rejoins the main pipeline, where the endpoint answers.',
          'Plain `/catalog` skips the conditional branch entirely.',
        ],
      },
      {
        title: 'Errors are handled by what wraps them',
        goal: 'Turn an endpoint exception into a safe 500 response, and see what happens to the after-code of middleware in between.',
        code: csharp(
          `using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

var builder = WebApplication.CreateSlimBuilder();
builder.Logging.ClearProviders();
builder.WebHost.UseUrls("http://127.0.0.1:5080");
builder.Services.AddProblemDetails();
var app = builder.Build();

app.UseExceptionHandler();

app.Use(async (context, next) =>
{
    try
    {
        await next(context);
        Console.WriteLine("timing: completed");
    }
    finally
    {
        Console.WriteLine("timing: finally");
    }
});

app.MapGet("/boom", string () =>
    throw new InvalidOperationException("Server=db01;Password=letmein"));

await app.StartAsync();
using var http = new HttpClient { BaseAddress = new Uri("http://127.0.0.1:5080") };

var response = await http.GetAsync("/boom");
var body = await response.Content.ReadAsStringAsync();
Console.WriteLine($"{(int)response.StatusCode} {response.Content.Headers.ContentType?.MediaType}");
Console.WriteLine($"password in body: {body.Contains("letmein")}");
await app.StopAsync();`,
          `timing: finally
500 application/problem+json
password in body: False`,
        ),
        steps: [
          'The endpoint throws. The exception travels back up through the timing middleware: its line after `await next` is skipped, and only the `finally` block runs.',
          'The exception reaches `UseExceptionHandler`, registered first, which logs it and writes a generic problem details response with status 500.',
          'The exception message, which here contains a password, is not sent to the client. A middleware registered before `UseExceptionHandler` would not be protected this way.',
        ],
      },
      {
        title: 'A middleware class with a scoped service',
        goal: 'Read a correlation id once per request and share it with the endpoint through a scoped service.',
        code: csharp(
          `using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

var builder = WebApplication.CreateSlimBuilder();
builder.Logging.ClearProviders();
builder.WebHost.UseUrls("http://127.0.0.1:5080");
builder.Services.AddScoped<Correlation>();
var app = builder.Build();

app.UseMiddleware<CorrelationMiddleware>();
app.MapGet("/work", (Correlation correlation) => $"handled {correlation.Id}");

await app.StartAsync();
using var http = new HttpClient { BaseAddress = new Uri("http://127.0.0.1:5080") };

var request = new HttpRequestMessage(HttpMethod.Get, "/work");
request.Headers.Add("X-Correlation-Id", "abc-123");
var first = await http.SendAsync(request);
Console.WriteLine(await first.Content.ReadAsStringAsync());
Console.WriteLine(first.Headers.GetValues("X-Correlation-Id").Single());
Console.WriteLine(await http.GetStringAsync("/work"));
await app.StopAsync();

class Correlation
{
    public string Id { get; set; } = "";
}

class CorrelationMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context, Correlation correlation)
    {
        correlation.Id = context.Request.Headers["X-Correlation-Id"].FirstOrDefault() ?? "generated";
        context.Response.Headers["X-Correlation-Id"] = correlation.Id;
        await next(context);
    }
}`,
          `handled abc-123
abc-123
handled generated`,
        ),
        steps: [
          'The constructor takes only `next`, which never changes. The scoped `Correlation` is an `InvokeAsync` parameter, so each request gets its own instance.',
          'Within one request, the middleware and the endpoint receive the same scoped instance, so the endpoint sees the id the middleware stored.',
          'The second request has no header and a fresh `Correlation`, so it gets the fallback value instead of the previous request’s id.',
          'Taking `Correlation` in the constructor would capture one instance for the whole app and leak one request’s id into the next.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Calling `next` after writing the response',
        text: 'Once a middleware has written to the body, the headers are sent. If it then calls `next`, the endpoint tries to set its own status and headers and fails, or appends to a response that was meant to be complete. Either answer the request and return, or call `next` and let others answer.',
        wrong: fragment(
          'csharp',
          `app.Use(async (context, next) =>
{
    await context.Response.WriteAsync("maintenance window");
    await next(context);
});`,
        ),
        right: fragment(
          'csharp',
          `app.Use(async (context, next) =>
{
    if (maintenance.IsActive)
    {
        context.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
        await context.Response.WriteAsync("maintenance window");
        return;
    }
    await next(context);
});`,
        ),
      },
      {
        title: 'Registering the exception handler late',
        text: 'An exception handler added after other middleware cannot catch what they throw, and those failures reach the client as bare 500 responses or, in Development, as the detailed error page. Call `UseExceptionHandler` first.',
      },
      {
        title: 'Authorization before authentication',
        text: 'With `UseAuthorization` first, authorization sees an anonymous user and challenges every protected request with 401, even when valid credentials were sent. Authentication must run before authorization, and both after routing.',
      },
      {
        title: 'A scoped service in a middleware constructor',
        text: 'Convention-based middleware is a singleton in effect. A scoped dependency taken in its constructor is created once and shared by every request (and in Development the host rejects it). Move it to `InvokeAsync`, or implement `IMiddleware` and register the class with the lifetime you need.',
      },
      {
        title: 'Expecting `Run` to come after the endpoints',
        text: '`app.Run(...)` is middleware, and endpoints execute after all middleware. A `Run` delegate meant as a fallback therefore answers every request that reaches it, including those for mapped endpoints. Use `app.MapFallback(...)` for "anything else".',
      },
    ],
    api: [
      {
        name: 'Use',
        signature: 'app.Use(async (HttpContext context, RequestDelegate next) => ...)',
        summary: 'Adds inline middleware that can call the rest of the pipeline.',
      },
      {
        name: 'Run',
        signature: 'app.Run(RequestDelegate handler)',
        summary: 'Adds terminal middleware.',
      },
      {
        name: 'Map / MapWhen / UseWhen',
        signature: 'app.Map("/prefix", branch => ...)',
        summary: 'Branch by path or condition; `UseWhen` rejoins the main pipeline.',
      },
      {
        name: 'UseMiddleware<T>',
        signature: 'app.UseMiddleware<TMiddleware>()',
        summary: 'Adds a middleware class with `InvokeAsync(HttpContext, ...)`.',
      },
      {
        name: 'UseExceptionHandler',
        signature: 'app.UseExceptionHandler()',
        summary: 'Catches later exceptions and writes an error response.',
      },
      {
        name: 'HttpContext.GetEndpoint',
        signature: 'context.GetEndpoint()?.Metadata',
        summary: 'The endpoint chosen by routing, or null before routing has run.',
      },
      {
        name: 'Response.HasStarted / OnStarting',
        signature: 'context.Response.OnStarting(() => ...)',
        summary: 'Whether headers were sent; a callback just before they are.',
      },
    ],
    patterns: [
      {
        title: 'Cross-cutting concerns as middleware',
        text: 'Correlation ids, request timing, security headers and tenant resolution are written once as middleware and apply to every endpoint. Concerns that depend on the endpoint, such as validation of its arguments, fit endpoint filters better.',
      },
      {
        title: 'Cheap endpoints that skip the pipeline',
        text: 'Health and readiness probes are hit constantly by load balancers. `app.MapHealthChecks("/healthz")` combined with `.ShortCircuit()` answers right after routing, skipping authentication, logging and the rest of the middleware.',
      },
    ],
    docs: [
      doc(
        'ASP.NET Core: Middleware',
        'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/middleware/',
      ),
      doc(
        'ASP.NET Core: Write custom middleware',
        'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/middleware/write',
      ),
      doc(
        'ASP.NET Core: Handle errors',
        'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/error-handling',
      ),
    ],
  },
  {
    skillId: 'aspnet-dependency-injection-config',
    version: 1,
    versions: 'ASP.NET Core 10 (.NET 10, C# 14)',
    summary:
      'Wiring an ASP.NET Core app together: service lifetimes and their pitfalls, several registrations of one service, configuration sources and precedence, the options pattern with validation, and structured logging.',
    objectives: [
      'Choose singleton, scoped or transient for a service, and spot captive dependencies.',
      'Predict which implementation is injected when a service is registered more than once.',
      'Predict a configuration value from the order of its sources, including environment variables.',
      'Bind settings to typed options, validate them, and pick between `IOptions`, `IOptionsSnapshot` and `IOptionsMonitor`.',
      'Write log messages with templates, and control what is logged with categories and levels.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'ASP.NET Core builds the app from a service container. In `Program.cs` you register services on `builder.Services`; afterwards the framework creates them and passes them to constructors, endpoint handlers and middleware. Each registration has a lifetime that decides how long an instance lives and who shares it.',
      },
      {
        kind: 'list',
        items: [
          '`AddSingleton`: one instance for the whole app, shared by all requests and threads, so it must be thread-safe.',
          '`AddScoped`: one instance per scope. The web host creates a scope for every request, so everything handling one request shares it. `DbContext` is the classic example.',
          '`AddTransient`: a new instance every time one is requested. Suited to small stateless helpers.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Configuration comes from several sources merged into one set of keys such as `Storage:Container`. The default host reads `appsettings.json`, then `appsettings.{Environment}.json`, then user secrets (in Development), then environment variables, then the command line. A source read later overrides the same key from an earlier one.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Never commit real secrets to `appsettings.json`. Use user secrets on developer machines and environment variables or a secret store such as Azure Key Vault in deployed environments; they override the file because they are read later.',
      },
    ],
    concepts: [
      {
        term: 'Captive dependencies',
        text: 'A service must not depend on one with a shorter lifetime. A singleton that takes a scoped service in its constructor keeps that one instance forever, so all requests share what was meant to be per request. In the Development environment the host validates scopes and refuses to build such an app; in Production it is not checked.',
      },
      {
        term: 'Scopes outside requests',
        text: 'Background services and startup code have no request scope. To use scoped services there, inject `IServiceScopeFactory`, create a scope per unit of work, resolve from `scope.ServiceProvider` and dispose the scope when done.',
      },
      {
        term: 'Several registrations',
        text: 'Registering a second implementation does not remove the first. Asking for one service returns the last registration; asking for `IEnumerable<T>` returns all of them in order. `TryAddSingleton` and friends register only if nothing is registered yet, and `Replace` swaps an existing registration. Keyed services (`AddKeyedSingleton<T, Impl>("key")` with `[FromKeyedServices("key")]`) choose an implementation by name.',
      },
      {
        term: 'Environment variables',
        text: 'Because `:` is not allowed in environment variable names on every platform, a double underscore stands for it: `Storage__Container` sets `Storage:Container`.',
      },
      {
        term: 'The options pattern',
        text: '`builder.Services.AddOptions<T>().Bind(config.GetSection("Name"))` copies matching keys onto a settings class; properties without a key keep their initializers, and unknown keys are ignored. Inject `IOptions<T>` (computed once), `IOptionsSnapshot<T>` (scoped, recomputed per request) or `IOptionsMonitor<T>` (singleton, follows configuration reloads).',
      },
      {
        term: 'Options validation',
        text: '`.ValidateDataAnnotations()` and `.Validate(predicate, message)` check the settings when they are first created, which is the first time `.Value` is read. Add `.ValidateOnStart()` so that a bad setting stops the app at startup instead of failing a request later.',
      },
      {
        term: 'Logging categories, levels and templates',
        text: '`ILogger<T>` logs under the category of `T`’s full name. Filters set a minimum level per category prefix, and the most specific rule wins. Write messages as templates with named placeholders, `LogInformation("Order {OrderId} shipped", id)`, so logging systems keep `OrderId` as a searchable property.',
      },
    ],
    examples: [
      {
        title: 'Lifetimes, observed',
        goal: 'Count how many instances of each lifetime two simulated requests create.',
        code: csharp(
          `using Microsoft.Extensions.DependencyInjection;

var services = new ServiceCollection();
services.AddSingleton<Catalog>();
services.AddScoped<Basket>();
services.AddTransient<PriceFormatter>();
using var provider = services.BuildServiceProvider(validateScopes: true);

for (var request = 1; request <= 2; request++)
{
    using var scope = provider.CreateScope();
    var sp = scope.ServiceProvider;
    var basketA = sp.GetRequiredService<Basket>();
    var basketB = sp.GetRequiredService<Basket>();
    var formatterA = sp.GetRequiredService<PriceFormatter>();
    var formatterB = sp.GetRequiredService<PriceFormatter>();
    Console.WriteLine($"request {request}: catalog #{sp.GetRequiredService<Catalog>().Number}, " +
        $"basket #{basketA.Number}/#{basketB.Number}, formatter #{formatterA.Number}/#{formatterB.Number}");
}

abstract class Numbered
{
    private static readonly Dictionary<Type, int> created = new();

    protected Numbered()
    {
        created[GetType()] = created.GetValueOrDefault(GetType()) + 1;
        Number = created[GetType()];
    }

    public int Number { get; }
}

class Catalog : Numbered { }
class Basket : Numbered { }
class PriceFormatter : Numbered { }`,
          `request 1: catalog #1, basket #1/#1, formatter #1/#2
request 2: catalog #1, basket #2/#2, formatter #3/#4`,
        ),
        steps: [
          'Each loop pass creates a scope, which is what the web host does for every request.',
          'The singleton is created once and reused: catalog #1 in both requests.',
          'Within one scope both `Basket` requests get the same instance; the next scope gets a new one.',
          'Every request for the transient `PriceFormatter` creates a new instance, four in total.',
        ],
      },
      {
        title: 'Catching a captive dependency, and the fix',
        goal: 'See scope validation reject a singleton that captures a scoped service, then use a scope factory instead.',
        code: csharp(
          `using Microsoft.Extensions.DependencyInjection;

var services = new ServiceCollection();
services.AddScoped<UnitOfWork>();
services.AddSingleton<NightlyJob>();
services.AddSingleton<SafeNightlyJob>();
using var provider = services.BuildServiceProvider(new ServiceProviderOptions { ValidateScopes = true });

try
{
    provider.GetRequiredService<NightlyJob>();
}
catch (InvalidOperationException ex)
{
    Console.WriteLine(ex.Message);
}

var job = provider.GetRequiredService<SafeNightlyJob>();
job.Run();
job.Run();

class UnitOfWork
{
    private static int created;
    public int Number { get; } = ++created;
}

class NightlyJob(UnitOfWork work)
{
    public UnitOfWork Work => work;
}

class SafeNightlyJob(IServiceScopeFactory scopes)
{
    public void Run()
    {
        using var scope = scopes.CreateScope();
        var work = scope.ServiceProvider.GetRequiredService<UnitOfWork>();
        Console.WriteLine($"run with unit of work #{work.Number}");
    }
}`,
          `Cannot consume scoped service 'UnitOfWork' from singleton 'NightlyJob'.
run with unit of work #1
run with unit of work #2`,
        ),
        steps: [
          '`ValidateScopes` is what the web host turns on in Development. Resolving `NightlyJob` would capture a `UnitOfWork` for the app’s lifetime, so the container refuses and names both services.',
          '`SafeNightlyJob` depends on `IServiceScopeFactory`, a singleton, which is always safe.',
          'Each run creates its own scope, gets a fresh `UnitOfWork`, and disposes it at the end: #1, then #2.',
        ],
      },
      {
        title: 'Layered configuration bound to options',
        goal: 'Combine three configuration sources, bind the result to a settings class, and validate it.',
        code: csharp(
          `using System.ComponentModel.DataAnnotations;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

Environment.SetEnvironmentVariable("Storage__MaxUploadMb", "50");

var configuration = new ConfigurationBuilder()
    .AddInMemoryCollection(new Dictionary<string, string?>   // stands in for appsettings.json
    {
        ["Storage:Container"] = "uploads",
        ["Storage:MaxUploadMb"] = "10",
    })
    .AddEnvironmentVariables()
    .AddCommandLine(["--Storage:Container=uploads-staging"])
    .Build();

var services = new ServiceCollection();
services.AddOptions<StorageOptions>()
    .Bind(configuration.GetSection("Storage"))
    .ValidateDataAnnotations();
using var provider = services.BuildServiceProvider();

var storage = provider.GetRequiredService<IOptions<StorageOptions>>().Value;
Console.WriteLine($"{storage.Container}, {storage.MaxUploadMb} MB, kept {storage.RetentionDays} days");

configuration["Storage:MaxUploadMb"] = "500";
var strict = new ServiceCollection();
strict.AddOptions<StorageOptions>().Bind(configuration.GetSection("Storage")).ValidateDataAnnotations();
try
{
    _ = strict.BuildServiceProvider().GetRequiredService<IOptions<StorageOptions>>().Value;
}
catch (OptionsValidationException ex)
{
    Console.WriteLine(ex.Failures.Single());
}

class StorageOptions
{
    [Required] public string Container { get; set; } = "";
    [Range(1, 100)] public int MaxUploadMb { get; set; }
    public int RetentionDays { get; set; } = 30;
}`,
          `uploads-staging, 50 MB, kept 30 days
DataAnnotation validation failed for 'StorageOptions' members: 'MaxUploadMb' with the error: 'The field MaxUploadMb must be between 1 and 100.'.`,
        ),
        steps: [
          'The environment variable `Storage__MaxUploadMb` maps to `Storage:MaxUploadMb` and, read later, overrides 10 with 50. The command line, read last, overrides the container name.',
          '`RetentionDays` has no key in any source, so it keeps its initializer, 30.',
          'Setting a value of 500 breaks `[Range]`. Validation runs when `.Value` is first read and throws `OptionsValidationException` listing each failure.',
          'In an app, `.ValidateOnStart()` would surface the same failure while starting up.',
        ],
      },
      {
        title: 'Templates, categories and levels',
        goal: 'Log with message templates, keep the placeholders as properties, and raise the detail level for one area only.',
        code: csharp(
          `using Microsoft.Extensions.Logging;

using var factory = LoggerFactory.Create(logging =>
{
    logging.SetMinimumLevel(LogLevel.Information);
    logging.AddFilter("Shop.Checkout", LogLevel.Debug);
    logging.AddProvider(new PropertyPrinter());
});

var checkout = factory.CreateLogger("Shop.Checkout.Payments");
var search = factory.CreateLogger("Shop.Search");

checkout.LogDebug("Cart {CartId} has {ItemCount} items", "c-81", 3);
search.LogDebug("Query parsed");
search.LogWarning("Slow query took {ElapsedMs} ms", 870);

sealed class PropertyPrinter : ILoggerProvider
{
    public ILogger CreateLogger(string category) => new PropertyLogger(category);
    public void Dispose() { }
}

sealed class PropertyLogger(string category) : ILogger
{
    public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
    public bool IsEnabled(LogLevel level) => level != LogLevel.None;

    public void Log<TState>(LogLevel level, EventId id, TState state, Exception? error,
        Func<TState, Exception?, string> formatter)
    {
        var properties = state is IEnumerable<KeyValuePair<string, object?>> pairs
            ? string.Join(", ", pairs.Where(p => p.Key != "{OriginalFormat}").Select(p => $"{p.Key}={p.Value}"))
            : "";
        Console.WriteLine($"[{level}] {category}: {formatter(state, error)} | {properties}");
    }
}`,
          `[Debug] Shop.Checkout.Payments: Cart c-81 has 3 items | CartId=c-81, ItemCount=3
[Warning] Shop.Search: Slow query took 870 ms | ElapsedMs=870`,
        ),
        steps: [
          'The rule for `Shop.Checkout` applies to every category that starts with it, so `Shop.Checkout.Payments` logs from Debug upward.',
          '`Shop.Search` has no specific rule, so the minimum level, Information, applies: its Debug message is dropped before any provider sees it.',
          'The provider receives the placeholders as named values (`CartId`, `ItemCount`) next to the formatted text. An interpolated string would arrive as text only.',
          'In an app, the same rules usually come from the `Logging:LogLevel` section of `appsettings.json`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Resolving scoped services from `app.Services`',
        text: '`app.Services` is the root provider. Resolving a scoped service such as a `DbContext` from it at startup either throws (in Development) or creates an instance that lives as long as the app. Create a scope first.',
        wrong: fragment('csharp', `var db = app.Services.GetRequiredService<ShopDb>();`),
        right: fragment(
          'csharp',
          `using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ShopDb>();
    // seed or check data
}`,
        ),
      },
      {
        title: 'Interpolating log messages',
        text: '`logger.LogInformation($"Order {id} shipped")` builds the string even when the level is disabled and loses `id` as a property. Pass a template and arguments instead. Never log passwords, tokens or full request bodies.',
      },
      {
        title: 'Expecting `IOptions<T>` to pick up changes',
        text: '`IOptions<T>.Value` is computed once. When settings can change at run time (a reloaded JSON file, a refreshed secret), read them through `IOptionsMonitor<T>.CurrentValue`, or `IOptionsSnapshot<T>` in scoped code. Do not inject `IOptionsSnapshot<T>` into a singleton: it is scoped.',
      },
      {
        title: 'A colon in an environment variable name',
        text: '`Storage:Container` cannot be set as an environment variable on Linux shells and many hosting platforms. Use `Storage__Container`.',
      },
      {
        title: 'Trusting Production to catch lifetime mistakes',
        text: 'Scope validation and build-time validation are on only in Development. A captive dependency that slipped through builds and runs in Production, with subtle data mixing between requests. Run the app and its integration tests in Development to catch it.',
      },
    ],
    api: [
      {
        name: 'AddSingleton / AddScoped / AddTransient',
        signature: 'services.AddScoped<IOrders, SqlOrders>()',
        summary: 'Registers a service with a lifetime.',
      },
      {
        name: 'TryAdd* / Replace',
        signature: 'services.TryAddSingleton<IClock, SystemClock>()',
        summary: 'Registers only if missing, or swaps an existing registration.',
      },
      {
        name: 'IServiceScopeFactory',
        signature: 'using var scope = scopes.CreateScope();',
        summary: 'Creates a scope for scoped services outside a request.',
      },
      {
        name: 'AddOptions<T>',
        signature:
          'services.AddOptions<T>().Bind(section).ValidateDataAnnotations().ValidateOnStart()',
        summary: 'Typed settings bound from configuration, with validation.',
      },
      {
        name: 'IOptions / IOptionsSnapshot / IOptionsMonitor',
        signature: 'IOptionsMonitor<T>.CurrentValue',
        summary: 'Settings computed once, per request, or kept current on reload.',
      },
      {
        name: 'ILogger<T>',
        signature: 'logger.LogWarning("Retry {Attempt} for {Url}", attempt, url)',
        summary: 'Structured logging under the category of `T`.',
      },
    ],
    patterns: [
      {
        title: 'Registration extension methods per feature',
        text: 'Each feature exposes `services.AddBilling(configuration)`, which registers its services, binds and validates its options, and keeps `Program.cs` short. Libraries use `TryAdd*` inside such methods so the application can override any default.',
      },
      {
        title: 'Settings per environment',
        text: 'Shared defaults live in `appsettings.json`, differences in `appsettings.Production.json`, and secrets in environment variables or a vault. Startup validation of every options class turns a mistyped key into a failed deployment instead of an outage at the first request.',
      },
    ],
    docs: [
      doc(
        'ASP.NET Core: Dependency injection',
        'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/dependency-injection',
      ),
      doc(
        'ASP.NET Core: Configuration',
        'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/configuration/',
      ),
      doc(
        'ASP.NET Core: Options pattern',
        'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/configuration/options',
      ),
      doc(
        'ASP.NET Core: Logging in .NET and ASP.NET Core',
        'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/logging/',
      ),
    ],
  },
  {
    skillId: 'aspnet-validation-errors',
    version: 1,
    versions: 'ASP.NET Core 10 (.NET 10, C# 14); problem details per RFC 9457',
    summary:
      'Rejecting bad input with clear, structured errors and failing safely: data annotations, validation in controllers and minimal APIs, `400` versus `422`, problem details, and global exception handling that never leaks internals.',
    objectives: [
      'Declare input rules with data annotations and `IValidatableObject`, and run them with `Validator`.',
      'Know where validation happens automatically (controllers with `[ApiController]`) and where you must enable or call it (minimal APIs).',
      'Return validation and business errors as problem details, choosing between `400` and `422`.',
      'Handle unexpected exceptions globally with `UseExceptionHandler` and `IExceptionHandler`, without exposing exception details.',
      'Decide which rules belong on the request model and which in the domain logic.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'An API meets three kinds of bad requests. Some cannot even be read (broken JSON, a number field that holds text). Some can be read but break a simple rule about the input itself (a required field is missing, a quantity is out of range). And some are well-formed but conflict with the state of the system (not enough stock, an account that is closed). Each deserves a precise status code and a body the client can parse in one consistent way.',
      },
      {
        kind: 'paragraph',
        text: 'That consistent way is problem details (RFC 9457): a JSON object with `type`, `title`, `status`, optionally `detail` and `instance`, and for validation errors an `errors` object mapping each field to its messages. It is sent with the media type `application/problem+json`. `Results.ValidationProblem(...)`, `Results.Problem(...)` and `[ApiController]` all produce it.',
      },
      {
        kind: 'list',
        items: [
          '`400 Bad Request`: the request could not be parsed or bound, or failed input validation.',
          '`422 Unprocessable Content`: a common convention for a well-formed request that breaks a business rule. Teams that do not use 422 send these as 400 or `409 Conflict`; what matters is choosing one convention and documenting it.',
          '`500 Internal Server Error`: a bug or an outage on the server. Never use it for a client mistake, and never send the exception text with it.',
        ],
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'The developer exception page shows exception messages and stack traces. `WebApplication` enables it only in the Development environment; make sure deployed apps never run as Development.',
      },
    ],
    concepts: [
      {
        term: 'Data annotations',
        text: 'Attributes from `System.ComponentModel.DataAnnotations` such as `[Required]`, `[Range]`, `[StringLength]`, `[EmailAddress]` and `[RegularExpression]` describe rules on properties. They are metadata only: something has to run a validator for them to have any effect.',
      },
      {
        term: 'Running the validator by hand',
        text: '`Validator.TryValidateObject(obj, new ValidationContext(obj), results, validateAllProperties: true)` collects the failures. Without `validateAllProperties: true` it checks only `[Required]`. A class implementing `IValidatableObject` adds cross-field rules in `Validate`, which runs only after all property attributes have passed.',
      },
      {
        term: 'Controllers with `[ApiController]`',
        text: 'Model binding validates the action’s parameters, and `[ApiController]` turns an invalid model into an automatic `400` with a validation problem body before the action runs. Without the attribute, errors are only recorded in `ModelState` and the action runs anyway.',
      },
      {
        term: 'Minimal APIs',
        text: 'Minimal API handlers receive their arguments unvalidated unless you opt in. In .NET 10, `builder.Services.AddValidation()` makes the framework validate annotated parameters and return the same `400` validation problem. Otherwise validate in the handler or in an endpoint filter.',
      },
      {
        term: 'Nullable reference types are not validation',
        text: '`string Name` only tells the compiler that you expect a value. By default the JSON deserializer leaves a missing property as null, so the handler receives null anyway. Use `[Required]`, the `required` keyword with serializer support, or explicit checks.',
      },
      {
        term: 'Global exception handling',
        text: '`builder.Services.AddProblemDetails()` with `app.UseExceptionHandler()` turns any unhandled exception into a generic `500` problem details response and logs the details on the server. Classes implementing `IExceptionHandler`, registered with `AddExceptionHandler<T>()`, run first and can map known exception types to specific responses; returning `false` passes the exception on to the default handling.',
      },
      {
        term: 'Where rules live',
        text: 'Rules about the shape of one request (required, length, range, format) belong on the request DTO, where they produce field-level errors. Rules that depend on stored data (stock, ownership, account state) belong in the domain or application service, so they hold no matter how the operation is invoked.',
      },
    ],
    examples: [
      {
        title: 'Attributes first, then cross-field rules',
        goal: 'Validate a booking with property attributes and a date rule, and see when each kind of rule reports.',
        code: csharp(
          `using System.ComponentModel.DataAnnotations;

var booking = new RoomBooking
{
    Guests = 0,
    CheckIn = new DateOnly(2026, 5, 10),
    CheckOut = new DateOnly(2026, 5, 8),
};
Report(booking);

booking.GuestName = "Rivera";
booking.Guests = 2;
Report(booking);

static void Report(RoomBooking booking)
{
    var results = new List<ValidationResult>();
    var valid = Validator.TryValidateObject(booking, new ValidationContext(booking), results,
        validateAllProperties: true);
    Console.WriteLine(valid);
    foreach (var result in results)
        Console.WriteLine($"  {string.Join(",", result.MemberNames)}: {result.ErrorMessage}");
}

class RoomBooking : IValidatableObject
{
    [Required, StringLength(40)] public string? GuestName { get; set; }
    [Range(1, 6)] public int Guests { get; set; }
    public DateOnly CheckIn { get; set; }
    public DateOnly CheckOut { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (CheckOut <= CheckIn)
            yield return new ValidationResult("Check-out must be after check-in.", [nameof(CheckOut)]);
    }
}`,
          `False
  GuestName: The GuestName field is required.
  Guests: The field Guests must be between 1 and 6.
False
  CheckOut: Check-out must be after check-in.`,
        ),
        steps: [
          'The first booking breaks two attributes: no name, and 0 guests. Both are reported because `validateAllProperties` is true.',
          'The dates are also wrong, but `Validate` is not called yet: cross-field rules run only once every attribute has passed.',
          'After fixing the name and the guest count, the second run reaches `Validate`, which reports the date problem under the `CheckOut` member.',
          'Clients fixing errors one round at a time is a consequence of this order; keep it in mind when designing forms.',
        ],
      },
      {
        title: 'Three kinds of bad request in one endpoint',
        goal: 'Answer unreadable JSON, invalid input and a sold-out event with distinct, parseable responses.',
        code: csharp(
          `using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

var builder = WebApplication.CreateSlimBuilder();
builder.Logging.ClearProviders();
builder.WebHost.UseUrls("http://127.0.0.1:5080");
var app = builder.Build();

var seatsLeft = 2;
app.MapPost("/reservations", (ReservationRequest input) =>
{
    var errors = new Dictionary<string, string[]>();
    if (string.IsNullOrWhiteSpace(input.EventCode)) errors["eventCode"] = ["Choose an event."];
    if (input.Seats is < 1 or > 8) errors["seats"] = ["Book between 1 and 8 seats."];
    if (errors.Count > 0) return Results.ValidationProblem(errors);

    if (input.Seats > seatsLeft)
        return Results.Problem(title: "Sold out", detail: $"Only {seatsLeft} seats are left.",
            statusCode: StatusCodes.Status422UnprocessableEntity);

    seatsLeft -= input.Seats;
    return Results.Created($"/reservations/{input.EventCode}", input);
});

await app.StartAsync();
using var http = new HttpClient { BaseAddress = new Uri("http://127.0.0.1:5080") };

async Task Send(string json)
{
    var response = await http.PostAsync("/reservations", new StringContent(json, Encoding.UTF8, "application/json"));
    var summary = "";
    if (response.Content.Headers.ContentType?.MediaType == "application/problem+json")
    {
        var root = JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement;
        summary = root.TryGetProperty("errors", out var fields)
            ? string.Join(",", fields.EnumerateObject().Select(f => f.Name))
            : root.GetProperty("title").GetString()!;
    }
    Console.WriteLine($"{(int)response.StatusCode} {summary}".TrimEnd());
}

await Send("""{"eventCode":"","seats":0}""");
await Send("""{"eventCode":"JAZZ","seats":3}""");
await Send("""{"eventCode":"JAZZ","seats":""");
await Send("""{"eventCode":"JAZZ","seats":2}""");
await app.StopAsync();

record ReservationRequest(string? EventCode, int Seats);`,
          `400 eventCode,seats
422 Sold out
400
201`,
        ),
        steps: [
          'The first body parses but breaks both input rules. `Results.ValidationProblem` answers `400` with an `errors` entry per field, so a form can show each message next to its input.',
          'The second is valid input, but only 2 seats are left: a business rule, answered with `422` and a problem whose `title` and `detail` explain it.',
          'The third body is cut off. Binding fails before the handler runs, and the framework answers `400` on its own.',
          'The last request fits and is created. The order matters: cheap input checks first, then checks against the current state.',
        ],
      },
      {
        title: 'Mapping known exceptions, hiding the rest',
        goal: 'Turn a domain exception into a `404` problem, and every other exception into a generic `500` without its message.',
        code: csharp(
          `using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

var builder = WebApplication.CreateSlimBuilder();
builder.Logging.ClearProviders();
builder.WebHost.UseUrls("http://127.0.0.1:5080");
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<AccountExceptionHandler>();
var app = builder.Build();

app.UseExceptionHandler();
app.MapGet("/accounts/{id:int}", (int id) => id == 1 ? "account 1" : throw new AccountNotFoundException(id));
app.MapGet("/statements", string () =>
    throw new InvalidOperationException("Login failed for user 'svc' on sql-prod-03"));

await app.StartAsync();
using var http = new HttpClient { BaseAddress = new Uri("http://127.0.0.1:5080") };

foreach (var path in new[] { "/accounts/1", "/accounts/7", "/statements" })
{
    var response = await http.GetAsync(path);
    var body = await response.Content.ReadAsStringAsync();
    var shown = response.Content.Headers.ContentType?.MediaType == "application/problem+json"
        ? JsonDocument.Parse(body).RootElement.GetProperty("title").GetString()
        : body;
    Console.WriteLine($"{(int)response.StatusCode} {shown} (leak: {body.Contains("sql-prod")})");
}
await app.StopAsync();

class AccountNotFoundException(int id) : Exception($"Account {id} was not found.");

class AccountExceptionHandler(IProblemDetailsService problems) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken token)
    {
        if (exception is not AccountNotFoundException) return false;
        context.Response.StatusCode = StatusCodes.Status404NotFound;
        return await problems.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = context,
            ProblemDetails = { Title = "Account not found", Detail = exception.Message },
        });
    }
}`,
          `200 account 1 (leak: False)
404 Account not found (leak: False)
500 An error occurred while processing your request. (leak: False)`,
        ),
        steps: [
          'Account 1 exists, so the endpoint returns plain text and no handler is involved.',
          'Account 7 throws `AccountNotFoundException`. The custom handler recognizes it, writes a `404` problem with a safe message, and returns `true`, which ends exception handling.',
          'The `/statements` failure is not a known type, so the custom handler returns `false` and the default handling writes a generic `500` problem. The server name and user in the exception message stay in the server logs.',
          'Exceptions used for expected outcomes are a design choice; many teams prefer returning result values from services and reserve exceptions for the unexpected.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Validating by hand without `validateAllProperties`',
        text: '`Validator.TryValidateObject(obj, context, results)` checks only `[Required]`, so a value outside its `[Range]` passes silently. Always pass `validateAllProperties: true`.',
      },
      {
        title: 'Assuming minimal APIs validate annotations',
        text: 'Putting `[Range]` on a record used by a minimal API changes nothing until validation is enabled (`AddValidation()` in .NET 10) or performed by your code. Write a test that sends an invalid request and expects `400`.',
      },
      {
        title: 'Sending exception details to the client',
        text: 'A handler that writes `exception.Message` or the stack trace into the response leaks connection strings, SQL, file paths and library versions, which help attackers. Log the details with a trace id and return a generic message that includes the trace id, so support can find the log entry.',
        wrong: fragment(
          'csharp',
          `return Results.Problem(detail: exception.ToString(), statusCode: 500);`,
        ),
        right: fragment(
          'csharp',
          `logger.LogError(exception, "Statement export failed for {AccountId}", accountId);
return Results.Problem(title: "Export failed", statusCode: 500,
    extensions: new Dictionary<string, object?> { ["traceId"] = Activity.Current?.Id });`,
        ),
      },
      {
        title: 'Reporting errors with `200`',
        text: 'Returning `200 OK` with `{"success": false}` hides failures from monitoring, retries, caches and every HTTP client library. Use the status code that describes the outcome and put the explanation in a problem details body.',
      },
      {
        title: 'Validating only in the front end',
        text: 'Browser checks are for convenience; anyone can call the API directly. Every rule must be enforced on the server, with the front end repeating the simple ones for a quicker response.',
      },
    ],
    api: [
      {
        name: 'Validator.TryValidateObject',
        signature:
          'Validator.TryValidateObject(obj, context, results, validateAllProperties: true)',
        summary: 'Runs data annotations and `IValidatableObject` rules.',
      },
      {
        name: 'IValidatableObject',
        signature: 'IEnumerable<ValidationResult> Validate(ValidationContext context)',
        summary: 'Cross-field rules, run after property attributes pass.',
      },
      {
        name: 'Results.ValidationProblem',
        signature: 'Results.ValidationProblem(IDictionary<string, string[]> errors)',
        summary: '`400` with an `errors` object per field.',
      },
      {
        name: 'Results.Problem',
        signature: 'Results.Problem(title:, detail:, statusCode:)',
        summary: 'A problem details response with any status.',
      },
      {
        name: 'AddProblemDetails',
        signature: 'builder.Services.AddProblemDetails()',
        summary: 'Problem details for errors from the exception handler and status code pages.',
      },
      {
        name: 'IExceptionHandler',
        signature: 'ValueTask<bool> TryHandleAsync(HttpContext, Exception, CancellationToken)',
        summary: 'Maps known exceptions to responses; `false` passes them on.',
      },
      {
        name: 'AddValidation',
        signature: 'builder.Services.AddValidation()',
        summary: 'Built-in validation of minimal API parameters (.NET 10).',
      },
    ],
    patterns: [
      {
        title: 'One error format for the whole API',
        text: 'Teams register `AddProblemDetails` with a `CustomizeProblemDetails` callback that adds a `traceId` to every error, so validation failures, business rule violations and crashes all look the same to clients, and every one can be traced to its log entry.',
        code: fragment(
          'csharp',
          `builder.Services.AddProblemDetails(options =>
    options.CustomizeProblemDetails = context =>
        context.ProblemDetails.Extensions["traceId"] = context.HttpContext.TraceIdentifier);`,
        ),
      },
      {
        title: 'Validation at the edge, invariants in the domain',
        text: 'Request DTOs carry annotations for field-level feedback; services check rules against stored data and return results such as `SoldOut` that the endpoint maps to `422`. The same service then behaves the same when called from a background job or a message handler.',
      },
    ],
    docs: [
      doc(
        'ASP.NET Core: Handle errors in ASP.NET Core',
        'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/error-handling',
      ),
      doc(
        'ASP.NET Core: Handle errors in minimal API apps',
        'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/minimal-apis/handle-errors',
      ),
      doc(
        'ASP.NET Core: Model validation in ASP.NET Core MVC',
        'https://learn.microsoft.com/en-us/aspnet/core/mvc/models/validation',
      ),
    ],
  },
  {
    skillId: 'aspnet-security',
    version: 1,
    versions: 'ASP.NET Core 10 (.NET 10, C# 14)',
    summary:
      'Securing an ASP.NET Core API: authentication versus authorization, `401` and `403`, claims, roles and policies, checks on individual resources, broken object-level authorization, over-posting, JWT validation and secure defaults.',
    objectives: [
      'Explain the difference between authentication and authorization, and between `401` and `403`.',
      'Protect endpoints with policies built from roles, claims and custom logic, and make protection the default.',
      'Authorize access to a specific resource with `IAuthorizationService` and a requirement handler.',
      'Prevent broken object-level authorization by scoping data to the signed-in user.',
      'Prevent over-posting with request DTOs, and know which JWT properties an API must validate.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Authentication answers "who is calling?": the authentication middleware reads a cookie or bearer token, validates it, and sets `HttpContext.User`, a `ClaimsPrincipal` holding claims such as the user id, name, roles and scopes. Authorization answers "may this caller do this?": it evaluates policies against those claims, and sometimes against the specific resource being accessed.',
      },
      {
        kind: 'list',
        items: [
          '`401 Unauthorized` means not authenticated: no credentials, or credentials that failed validation (bad signature, expired token, wrong audience). The client should sign in and retry.',
          '`403 Forbidden` means authenticated but not allowed. Signing in again will not help.',
          'For data the caller may not even know exists, `404 Not Found` is often better than `403`, because it does not confirm that the resource exists.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'The examples below use a small demo authentication handler that reads the user from an `X-Demo-User` header, so they can run without an identity provider. Real APIs use cookies, or JWT bearer tokens issued by an identity provider; the authorization side is identical.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Authorization is only as good as the identity it uses. Take the user id from `HttpContext.User`, never from the route, the query string or the request body, where any caller can put any value.',
      },
    ],
    concepts: [
      {
        term: 'Policies',
        text: 'A policy is a named list of requirements, for example `policy.RequireRole("billing").RequireClaim("mfa", "true")`. All requirements must succeed. For "either A or B" logic, write one requirement with `RequireAssertion(context => ...)` or a custom handler. Claim values are compared exactly, including case.',
      },
      {
        term: 'Default and fallback policies',
        text: '`RequireAuthorization()` and `[Authorize]` without a name use the default policy: any authenticated user. The fallback policy applies to endpoints with no authorization metadata at all. Setting it to require an authenticated user makes the API secure by default; public endpoints then opt out with `AllowAnonymous()`.',
      },
      {
        term: 'Resource-based authorization',
        text: 'When the decision depends on the data ("only the author or a maintainer may edit this project"), it cannot be an attribute on the endpoint. Load the resource, then call `IAuthorizationService.AuthorizeAsync(user, resource, requirement)`. A handler deriving from `AuthorizationHandler<TRequirement, TResource>` calls `context.Succeed(requirement)` when access is allowed. If no handler succeeds, access is denied.',
      },
      {
        term: 'Broken object-level authorization (BOLA, IDOR)',
        text: 'An endpoint that only checks "is signed in" and then loads `/orders/{id}` by id lets any user read anyone’s order by changing the number. Every query for a user-owned object must also filter by the owner taken from the claims.',
      },
      {
        term: 'Over-posting (mass assignment)',
        text: 'Binding a request directly to an entity lets the client set any property, including `IsAdmin`, `OwnerId` or `Balance`. Bind to a DTO that contains only the fields this operation may change, and set everything else on the server.',
      },
      {
        term: 'JWT bearer tokens',
        text: 'A signed JWT is encoded, not encrypted: anyone holding it can read its claims, so it must not contain secrets. The API must validate the signature with the expected algorithm and keys, the issuer, the audience (the token was issued for this API), and the expiry. `AddJwtBearer` with the authority and audience does these checks.',
      },
      {
        term: 'Secure defaults',
        text: 'HTTPS with HSTS, a fallback policy, CORS limited to known origins, rate limiting on sign-in and expensive endpoints, secrets outside the code, and generic error messages. Each closes a whole class of mistakes at once.',
      },
    ],
    examples: [
      {
        title: '401, 403 and 200 from policies',
        goal: 'Protect two endpoints with claim- and role-based policies, and see each status code.',
        code: csharp(
          `using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateSlimBuilder();
builder.Logging.ClearProviders();
builder.WebHost.UseUrls("http://127.0.0.1:5080");
builder.Services.AddAuthentication("Demo")
    .AddScheme<AuthenticationSchemeOptions, DemoAuthHandler>("Demo", null);
builder.Services.AddAuthorizationBuilder()
    .AddPolicy("ProPlan", policy => policy.RequireClaim("plan", "pro", "enterprise"))
    .AddPolicy("BillingAdmin", policy => policy.RequireRole("billing").RequireClaim("mfa", "true"));
var app = builder.Build();

app.UseAuthentication();
app.UseAuthorization();
app.MapGet("/exports", () => "export started").RequireAuthorization("ProPlan");
app.MapGet("/refunds", () => "refund issued").RequireAuthorization("BillingAdmin");

await app.StartAsync();
using var http = new HttpClient { BaseAddress = new Uri("http://127.0.0.1:5080") };

async Task Show(string path, string? user)
{
    var request = new HttpRequestMessage(HttpMethod.Get, path);
    if (user is not null) request.Headers.Add("X-Demo-User", user);
    var response = await http.SendAsync(request);
    Console.WriteLine($"{path} as {user ?? "anonymous"}: {(int)response.StatusCode}");
}

await Show("/exports", null);
await Show("/exports", "kim; plan=free");
await Show("/exports", "kim; plan=pro");
await Show("/refunds", "lee; role=billing");
await Show("/refunds", "lee; role=billing; mfa=true");
await app.StopAsync();

// Demo sign-in: "X-Demo-User: id; claim=value; ...". Real apps use cookies or JWT bearer tokens.
class DemoAuthHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!Request.Headers.TryGetValue("X-Demo-User", out var header))
            return Task.FromResult(AuthenticateResult.NoResult());
        var parts = header.ToString().Split(';', StringSplitOptions.TrimEntries);
        var claims = new List<Claim> { new(ClaimTypes.NameIdentifier, parts[0]) };
        foreach (var pair in parts.Skip(1))
        {
            var kv = pair.Split('=');
            claims.Add(new Claim(kv[0], kv[1]));
        }
        var identity = new ClaimsIdentity(claims, Scheme.Name, ClaimTypes.NameIdentifier, "role");
        var ticket = new AuthenticationTicket(new ClaimsPrincipal(identity), Scheme.Name);
        return Task.FromResult(AuthenticateResult.Success(ticket));
    }
}`,
          `/exports as anonymous: 401
/exports as kim; plan=free: 403
/exports as kim; plan=pro: 200
/refunds as lee; role=billing: 403
/refunds as lee; role=billing; mfa=true: 200`,
        ),
        steps: [
          'Without the header there is no user, so the policy cannot even be evaluated: authorization challenges, which gives `401`.',
          'Kim is authenticated, but `RequireClaim("plan", "pro", "enterprise")` accepts only those values, so `free` is forbidden: `403`.',
          'The `BillingAdmin` policy has two requirements, and both must succeed. Lee has the role but no `mfa` claim at first, then both.',
          '`RequireRole` checks claims of the identity’s role claim type, which the handler set to `role`.',
        ],
      },
      {
        title: 'Scoping data to the caller, and binding only what may change',
        goal: 'Stop users from reading other users’ notes by id, and from reassigning a note through extra JSON fields.',
        code: csharp(
          `using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateSlimBuilder();
builder.Logging.ClearProviders();
builder.WebHost.UseUrls("http://127.0.0.1:5080");
builder.Services.AddAuthentication("Demo")
    .AddScheme<AuthenticationSchemeOptions, DemoAuthHandler>("Demo", null);
builder.Services.AddAuthorization();
var app = builder.Build();
app.UseAuthentication();
app.UseAuthorization();

var notes = new List<Note> { new(1, "kim", "launch plan"), new(2, "lee", "budget draft") };
Note? FindOwn(int id, ClaimsPrincipal user) =>
    notes.FirstOrDefault(n => n.Id == id && n.OwnerId == user.FindFirstValue(ClaimTypes.NameIdentifier));

var api = app.MapGroup("/notes").RequireAuthorization();
api.MapGet("/{id:int}", (int id, ClaimsPrincipal user) =>
    FindOwn(id, user) is { } note ? Results.Ok(new NoteResponse(note.Id, note.Text)) : Results.NotFound());
api.MapPut("/{id:int}", (int id, NoteUpdate update, ClaimsPrincipal user) =>
{
    if (FindOwn(id, user) is not { } note) return Results.NotFound();
    note.Text = update.Text;
    return Results.NoContent();
});

await app.StartAsync();
using var http = new HttpClient { BaseAddress = new Uri("http://127.0.0.1:5080") };
http.DefaultRequestHeaders.Add("X-Demo-User", "lee");

var own = await http.GetAsync("/notes/2");
Console.WriteLine($"{(int)own.StatusCode} {await own.Content.ReadAsStringAsync()}");
Console.WriteLine((int)(await http.GetAsync("/notes/1")).StatusCode);
var put = await http.PutAsJsonAsync("/notes/2", new { text = "budget v2", ownerId = "kim" });
Console.WriteLine($"{(int)put.StatusCode} owner of note 2: {notes[1].OwnerId}, text: {notes[1].Text}");
await app.StopAsync();

class Note(int id, string ownerId, string text)
{
    public int Id { get; } = id;
    public string OwnerId { get; set; } = ownerId;
    public string Text { get; set; } = text;
}
record NoteResponse(int Id, string Text);
record NoteUpdate(string Text);

class DemoAuthHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var id = Request.Headers["X-Demo-User"].ToString();
        if (id == "") return Task.FromResult(AuthenticateResult.NoResult());
        var identity = new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, id)], Scheme.Name);
        var ticket = new AuthenticationTicket(new ClaimsPrincipal(identity), Scheme.Name);
        return Task.FromResult(AuthenticateResult.Success(ticket));
    }
}`,
          `200 {"id":2,"text":"budget draft"}
404
204 owner of note 2: lee, text: budget v2`,
        ),
        steps: [
          'Every lookup goes through `FindOwn`, which filters by id and by the user id from the claims, so Lee reads her own note 2.',
          'Note 1 belongs to Kim. To Lee it simply does not exist: `404`, which also avoids confirming the id is valid.',
          'The update binds to `NoteUpdate`, which has only `Text`. The extra `ownerId` in the JSON has no property to land on and is ignored, so the note stays Lee’s.',
          'The response uses `NoteResponse` rather than the stored object, so internal fields such as `OwnerId` are never serialized by accident.',
        ],
      },
      {
        title: 'Authorizing against the resource itself',
        goal: 'Let the owner of a project, or anyone with the maintainer role, edit it.',
        code: csharp(
          `using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateSlimBuilder();
builder.Logging.ClearProviders();
builder.WebHost.UseUrls("http://127.0.0.1:5080");
builder.Services.AddAuthentication("Demo")
    .AddScheme<AuthenticationSchemeOptions, DemoAuthHandler>("Demo", null);
builder.Services.AddAuthorization();
builder.Services.AddSingleton<IAuthorizationHandler, ProjectEditHandler>();
var app = builder.Build();
app.UseAuthentication();
app.UseAuthorization();

var projects = new[] { new Project(7, "kim") };
app.MapPut("/projects/{id:int}", async (int id, ClaimsPrincipal user, IAuthorizationService authorization) =>
{
    var project = projects.FirstOrDefault(p => p.Id == id);
    if (project is null) return Results.NotFound();
    var result = await authorization.AuthorizeAsync(user, project, new EditProjectRequirement());
    return result.Succeeded ? Results.NoContent() : Results.Forbid();
}).RequireAuthorization();

await app.StartAsync();
using var http = new HttpClient { BaseAddress = new Uri("http://127.0.0.1:5080") };

foreach (var user in new[] { "kim", "lee", "sam; role=maintainer" })
{
    var request = new HttpRequestMessage(HttpMethod.Put, "/projects/7");
    request.Headers.Add("X-Demo-User", user);
    Console.WriteLine($"{user}: {(int)(await http.SendAsync(request)).StatusCode}");
}
await app.StopAsync();

record Project(int Id, string OwnerId);
class EditProjectRequirement : IAuthorizationRequirement { }

class ProjectEditHandler : AuthorizationHandler<EditProjectRequirement, Project>
{
    protected override Task HandleRequirementAsync(AuthorizationHandlerContext context,
        EditProjectRequirement requirement, Project project)
    {
        var userId = context.User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (project.OwnerId == userId || context.User.IsInRole("maintainer"))
            context.Succeed(requirement);
        return Task.CompletedTask;
    }
}

class DemoAuthHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!Request.Headers.TryGetValue("X-Demo-User", out var header))
            return Task.FromResult(AuthenticateResult.NoResult());
        var parts = header.ToString().Split(';', StringSplitOptions.TrimEntries);
        var claims = new List<Claim> { new(ClaimTypes.NameIdentifier, parts[0]) };
        claims.AddRange(parts.Skip(1).Select(p => p.Split('=')).Select(kv => new Claim(kv[0], kv[1])));
        var identity = new ClaimsIdentity(claims, Scheme.Name, ClaimTypes.NameIdentifier, "role");
        var ticket = new AuthenticationTicket(new ClaimsPrincipal(identity), Scheme.Name);
        return Task.FromResult(AuthenticateResult.Success(ticket));
    }
}`,
          `kim: 204
lee: 403
sam; role=maintainer: 204`,
        ),
        steps: [
          'The endpoint first requires any signed-in user, then loads the project, because the decision needs its owner.',
          '`AuthorizeAsync` runs every registered handler for `EditProjectRequirement` with this project. Kim owns it, so the handler succeeds: `204`.',
          'Lee is neither the owner nor a maintainer. No handler succeeds, so `Results.Forbid()` answers `403`.',
          'Sam is not the owner but has the maintainer role, which the same handler accepts. Forgetting to register the handler would deny everyone, which fails safe but is easy to misdiagnose.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Taking the user id from the request',
        text: 'An endpoint that reads `userId` from the body or route and compares it with the resource owner checks nothing: the caller chooses the value. Use the identifier claim from `HttpContext.User`.',
        wrong: fragment(
          'csharp',
          `app.MapGet("/orders", (string customerId, ShopDb db) =>
    db.Orders.Where(o => o.CustomerId == customerId));`,
        ),
        right: fragment(
          'csharp',
          `app.MapGet("/orders", (ClaimsPrincipal user, ShopDb db) =>
{
    var customerId = user.FindFirstValue(ClaimTypes.NameIdentifier);
    return db.Orders.Where(o => o.CustomerId == customerId).Select(o => new OrderSummary(o.Id, o.Total));
}).RequireAuthorization();`,
        ),
      },
      {
        title: 'Binding requests to entities',
        text: 'Accepting the `User` entity in a sign-up or profile endpoint lets clients send `"isAdmin": true` or a different id. Accept a DTO with only the editable fields, and copy them onto the entity explicitly.',
      },
      {
        title: 'Returning 403 when authentication failed',
        text: 'An expired or invalid token means the caller is not authenticated: `401`, so the client knows to get a new token. `403` tells it that retrying with the same identity is pointless, which is wrong here.',
      },
      {
        title: 'Turning off token validation checks',
        text: 'Setting `ValidateAudience = false` or `ValidateIssuer = false` to make an error go away lets tokens issued for other APIs, or by other identity providers, into yours. Fix the configured audience and authority instead.',
      },
      {
        title: 'Relying on remembering `RequireAuthorization` everywhere',
        text: 'Without a fallback policy, every new endpoint is public until someone adds protection. Set a fallback policy that requires an authenticated user and mark the few public endpoints with `AllowAnonymous()`.',
      },
    ],
    api: [
      {
        name: 'AddAuthentication / AddJwtBearer',
        signature:
          'services.AddAuthentication().AddJwtBearer(o => { o.Authority = ...; o.Audience = ...; })',
        summary: 'Registers authentication schemes; JWT bearer comes from a NuGet package.',
      },
      {
        name: 'AddAuthorizationBuilder',
        signature: '.AddPolicy("Name", p => p.RequireRole(...).RequireClaim(...))',
        summary: 'Defines named policies, and default and fallback policies.',
      },
      {
        name: 'RequireAuthorization / AllowAnonymous',
        signature: 'endpoint.RequireAuthorization("Policy")',
        summary: 'Applies a policy to an endpoint or group, or exempts it.',
      },
      {
        name: 'IAuthorizationService',
        signature: 'await authorization.AuthorizeAsync(user, resource, requirement)',
        summary: 'Evaluates requirements against a specific resource.',
      },
      {
        name: 'AuthorizationHandler<TRequirement, TResource>',
        signature: 'protected override Task HandleRequirementAsync(context, requirement, resource)',
        summary: 'Custom logic that calls `context.Succeed(requirement)`.',
      },
      {
        name: 'ClaimsPrincipal.FindFirstValue',
        signature: 'user.FindFirstValue(ClaimTypes.NameIdentifier)',
        summary: 'Reads one claim of the signed-in user.',
      },
    ],
    patterns: [
      {
        title: 'Secure by default',
        text: 'A fallback policy makes every endpoint require a signed-in user unless it says otherwise, so a forgotten attribute fails closed.',
        code: fragment(
          'csharp',
          `builder.Services.AddAuthorizationBuilder()
    .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());

app.MapGet("/healthz", () => "ok").AllowAnonymous();`,
        ),
      },
      {
        title: 'Ownership in the query, not after it',
        text: 'Repositories and services take the current user id as a parameter and include it in every query (`WHERE owner_id = @user`), often through a scoped "current user" service fed from the claims. Global query filters in EF Core apply the same idea to multi-tenant data.',
      },
    ],
    docs: [
      doc(
        'ASP.NET Core: Overview of authentication',
        'https://learn.microsoft.com/en-us/aspnet/core/security/authentication/',
      ),
      doc(
        'ASP.NET Core: Policy-based authorization',
        'https://learn.microsoft.com/en-us/aspnet/core/security/authorization/policies',
      ),
      doc(
        'ASP.NET Core: Resource-based authorization',
        'https://learn.microsoft.com/en-us/aspnet/core/security/authorization/resourcebased',
      ),
      doc(
        'ASP.NET Core: Configure JWT bearer authentication',
        'https://learn.microsoft.com/en-us/aspnet/core/security/authentication/configure-jwt-bearer-authentication',
      ),
    ],
  },
  {
    skillId: 'aspnet-data-access-efcore',
    version: 1,
    versions: 'EF Core 10 with ASP.NET Core 10 (.NET 10, C# 14)',
    summary:
      'Persisting data with Entity Framework Core in an ASP.NET Core app: the `DbContext` and its lifetime, relationships, migrations, how LINQ becomes SQL, change tracking, loading related data without N+1 queries, transactions and optimistic concurrency.',
    objectives: [
      'Register and use a `DbContext` with the right lifetime, and avoid sharing one between requests or parallel operations.',
      'Model one-to-many and many-to-many relationships by convention, and evolve the schema with migrations.',
      'Predict which parts of a LINQ query run as SQL and which run in memory.',
      'Use tracking for updates and `AsNoTracking` or projections for reads, and avoid N+1 queries.',
      'Keep related changes atomic, and detect conflicting updates with a concurrency token.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'EF Core maps C# classes (entities) to tables. A `DbContext` represents a session with the database: its `DbSet<T>` properties are the starting points of queries, it tracks the entities it loaded, and `SaveChanges` writes all pending changes in one transaction. In ASP.NET Core you register it with `AddDbContext`, which gives it a scoped lifetime: one context per request, disposed when the request ends.',
      },
      {
        kind: 'code',
        caption:
          'Entities, a context and its registration (EF Core is a NuGet package, so this code is shown, not run).',
        code: fragment(
          'csharp',
          `public class Customer
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public List<Order> Orders { get; } = [];          // one customer, many orders
}

public class Order
{
    public int Id { get; set; }
    public decimal Total { get; set; }
    public int CustomerId { get; set; }               // required foreign key
    public Customer Customer { get; set; } = null!;
    public List<Tag> Tags { get; } = [];              // many-to-many: EF Core adds a join table
    [Timestamp] public byte[] Version { get; set; } = [];  // concurrency token (SQL Server rowversion)
}

public class Tag
{
    public int Id { get; set; }
    public string Label { get; set; } = "";
    public List<Order> Orders { get; } = [];
}

public class ShopDb(DbContextOptions<ShopDb> options) : DbContext(options)
{
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<Tag> Tags => Set<Tag>();
}

// Program.cs
builder.Services.AddDbContext<ShopDb>(o => o.UseSqlServer(builder.Configuration.GetConnectionString("Shop")));`,
        ),
      },
      {
        kind: 'paragraph',
        text: 'A query is built as an `IQueryable<T>`: every `Where`, `OrderBy`, `Select` or `Take` adds to an expression tree that EF Core translates into one SQL statement when the query is executed by `ToListAsync`, `FirstOrDefaultAsync`, `CountAsync` or a `foreach`. Anything you call after that point runs in memory on the rows already loaded.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Turn on SQL logging in development (`optionsBuilder.LogTo(Console.WriteLine)` or the `Microsoft.EntityFrameworkCore.Database.Command` log category). Reading the SQL that each endpoint sends is the fastest way to spot slow or repeated queries.',
      },
    ],
    concepts: [
      {
        term: 'One context per unit of work',
        text: 'A `DbContext` is cheap to create, not thread-safe, and accumulates tracked entities. Use the scoped instance injected into the request, never a static or singleton one. A context supports one operation at a time, so `Task.WhenAll` over two queries on the same context throws. In singletons and background services, create contexts with `IDbContextFactory<T>` or a new scope per unit of work.',
      },
      {
        term: 'Relationships by convention',
        text: 'A collection navigation on one side and a reference navigation plus a foreign key property on the other form a one-to-many relationship. A non-nullable foreign key (`int CustomerId`) makes it required. Collections on both sides form a many-to-many relationship, stored in a join table EF Core creates for you.',
      },
      {
        term: 'Migrations',
        text: '`dotnet ef migrations add AddCustomerPhone` compares the model with the last snapshot and generates code (`AddColumn`, `RenameColumn`, `CreateIndex`). Review it like any code: a renamed property may be generated as drop-and-add, which loses data. In production, apply migrations as a controlled deployment step (an idempotent SQL script or a migration bundle), not from every app instance at startup. `EnsureCreated` is for tests and prototypes; it never updates an existing schema.',
      },
      {
        term: 'Translation boundaries',
        text: 'EF Core translates expressions it understands into SQL. A call to your own C# method inside `Where` cannot be translated and throws, rather than silently loading the whole table. Calling `ToList()` or `AsEnumerable()` early, or passing the query around as `IEnumerable<T>`, moves every later operator into memory.',
      },
      {
        term: 'Change tracking',
        text: 'Entities loaded by a normal query are tracked: change a property, call `SaveChangesAsync`, and EF Core updates just the changed columns. `AsNoTracking()` skips the snapshot for read-only queries; changing such entities has no effect unless you attach them. `ExecuteUpdateAsync` and `ExecuteDeleteAsync` change many rows in one statement without loading them.',
      },
      {
        term: 'Loading related data',
        text: 'Navigations are not loaded automatically. `Include(o => o.Customer)` loads them with a join, and a projection (`Select(o => new { o.Id, o.Customer.Name })`) loads only the columns you need. Touching navigations in a loop with lazy loading enabled, or querying per item, causes N+1 queries. Including several collections at once can multiply rows; `AsSplitQuery()` loads them in separate queries instead.',
      },
      {
        term: 'Transactions and concurrency',
        text: 'One `SaveChangesAsync` call is atomic. Two calls are two transactions unless you open one with `Database.BeginTransactionAsync()`. For lost updates between users, a concurrency token (`[Timestamp]` row version, or `IsConcurrencyToken()`) is added to the `WHERE` clause of each update; if another user changed the row first, no row matches and EF Core throws `DbUpdateConcurrencyException`.',
      },
    ],
    examples: [
      {
        title: 'Where the query stops being a query',
        goal: 'See which operators stay part of the translatable query and which run in memory, using LINQ’s in-memory query provider as a stand-in for EF Core.',
        code: csharp(
          `var orders = new List<Order> { new(1, 120m, "open"), new(2, 40m, "paid"), new(3, 300m, "open") }
    .AsQueryable();

IQueryable<Order> query = orders.Where(o => o.Status == "open").OrderBy(o => o.Id);
Console.WriteLine(query.Expression);

IEnumerable<Order> asSequence = query;
var big = asSequence.Where(o => o.Total > 100);
Console.WriteLine(big is IQueryable<Order>);

var stillQuery = query.Where(o => o.Total > 100);
Console.WriteLine(stillQuery is IQueryable<Order>);
Console.WriteLine(string.Join(", ", stillQuery.Select(o => o.Id)));

record Order(int Id, decimal Total, string Status);`,
          `System.Collections.Generic.List\`1[Order].Where(o => (o.Status == "open")).OrderBy(o => o.Id)
False
True
1, 3`,
        ),
        steps: [
          'On an `IQueryable<T>`, `Where` and `OrderBy` do not run anything: they record an expression tree. With EF Core, that tree is what gets translated to SQL.',
          'Once the query is typed as `IEnumerable<Order>`, the compiler picks `Enumerable.Where`, which takes a compiled delegate. With EF Core this means the earlier part runs as SQL and the rest filters rows in memory.',
          'Composing on the `IQueryable<Order>` keeps the filter in the tree, so it would become part of the `WHERE` clause.',
          'This is why repository methods returning `IEnumerable<T>` hide the database from callers in a costly way.',
        ],
      },
      {
        title: 'Fixing an N+1 query with a projection',
        goal: 'List recent orders with customer names in one query instead of one per order.',
        code: fragment(
          'csharp',
          `// N+1: one query for the orders, then one per order for its customer (with lazy loading),
// or a null reference (without it).
var orders = await db.Orders.OrderByDescending(o => o.Id).Take(50).ToListAsync();
var lines = orders.Select(o => $"{o.Id}: {o.Customer.Name}");

// One query, only the needed columns, no tracking needed.
var rows = await db.Orders
    .OrderByDescending(o => o.Id)
    .Take(50)
    .Select(o => new OrderRow(o.Id, o.Customer.Name, o.Total))
    .ToListAsync();

public record OrderRow(int Id, string CustomerName, decimal Total);`,
        ),
        steps: [
          'The first version loads orders without their customers. Each `o.Customer` access then either triggers another round trip (lazy loading) or finds null.',
          'The projection references `o.Customer.Name` inside the query, so EF Core writes a single SQL statement with a join and selects three columns.',
          'Projected results are not entities, so they are never tracked: the cheapest shape for read endpoints.',
          '`Include(o => o.Customer)` also avoids N+1, but loads whole entities; use it when you need them, for example to update.',
        ],
      },
      {
        title: 'Updating with optimistic concurrency',
        goal: 'Update an order total, and answer `409 Conflict` if someone else changed the order in the meantime.',
        code: fragment(
          'csharp',
          `app.MapPut("/orders/{id:int}", async (int id, OrderUpdate input, ShopDb db) =>
{
    var order = await db.Orders.FindAsync(id);
    if (order is null) return Results.NotFound();

    // The client sends back the version it read; EF Core compares it in the UPDATE.
    db.Entry(order).Property(o => o.Version).OriginalValue = input.Version;
    order.Total = input.Total;

    try
    {
        await db.SaveChangesAsync();   // UPDATE Orders SET Total = @p0 WHERE Id = @p1 AND Version = @p2
        return Results.NoContent();
    }
    catch (DbUpdateConcurrencyException)
    {
        return Results.Problem(title: "The order was changed by someone else", statusCode: 409);
    }
});

public record OrderUpdate(decimal Total, byte[] Version);`,
        ),
        steps: [
          '`FindAsync` loads and tracks the order; changing `Total` marks only that column as modified.',
          'Setting the original value of `Version` to the one the client read makes EF Core check exactly that version in the `WHERE` clause.',
          'If another request saved first, the row version has changed, the `UPDATE` affects 0 rows and EF Core throws `DbUpdateConcurrencyException`.',
          'The client gets `409`, reloads, and decides how to merge, instead of silently overwriting the other change.',
        ],
      },
      {
        title: 'Keeping related changes atomic',
        goal: 'Create an order and decrease stock so that either both happen or neither does.',
        code: fragment(
          'csharp',
          `// Preferred: one SaveChanges, one transaction.
var order = new Order { CustomerId = customerId, Total = total };
db.Orders.Add(order);
product.Stock -= quantity;               // tracked entity
await db.SaveChangesAsync();             // INSERT and UPDATE commit together

// When several SaveChanges calls are unavoidable:
await using var tx = await db.Database.BeginTransactionAsync();
db.Orders.Add(order);
await db.SaveChangesAsync();             // order.Id is now known
db.Invoices.Add(new Invoice { OrderId = order.Id });
await db.SaveChangesAsync();
await tx.CommitAsync();                  // without this, disposing rolls everything back`,
        ),
        steps: [
          'All changes tracked by one context are written by one `SaveChangesAsync` call inside a single transaction.',
          'Separate calls commit separately, so a failure between them would leave an order without an invoice.',
          'An explicit transaction spans both calls. Often it is not needed: adding the invoice through a navigation (`order.Invoice = new Invoice()`) lets EF Core insert both and fill the foreign key in one save.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'A context that outlives its request',
        text: 'A `DbContext` in a static field, a singleton, or captured by a hosted service is shared across requests and threads. It corrupts its state under concurrent use, keeps growing its change tracker, and returns stale data. Inject the scoped context in request code, and use `IDbContextFactory<T>` or a scope per job elsewhere.',
      },
      {
        title: 'Running two queries in parallel on one context',
        text: '`await Task.WhenAll(db.Orders.CountAsync(), db.Customers.CountAsync())` fails because the context allows one operation at a time. Await the queries one after another; they are usually fast enough. If they truly must run in parallel, give each its own context.',
      },
      {
        title: 'Materializing too early',
        text: '`db.Orders.ToList().Where(o => o.Total > 100).Take(10)` reads the whole table and filters in memory. Put `Where`, `OrderBy`, `Select` and `Take` before `ToListAsync()`.',
        wrong: fragment(
          'csharp',
          `var top = db.Orders.ToList().Where(o => o.Total > 100).Take(10).ToList();`,
        ),
        right: fragment(
          'csharp',
          `var top = await db.Orders.Where(o => o.Total > 100).OrderBy(o => o.Id).Take(10).ToListAsync();`,
        ),
      },
      {
        title: 'Updating an untracked entity',
        text: 'An entity loaded with `AsNoTracking()` is unknown to the context; changing it and calling `SaveChangesAsync` saves nothing and returns 0. Load with tracking when you intend to update, or use `ExecuteUpdateAsync` for set-based changes.',
      },
      {
        title: 'Using `EnsureCreated` instead of migrations',
        text: '`EnsureCreated` creates a database only if none exists and ignores later model changes, so a new column never appears in an existing database. Use migrations for every database that holds real data, and never mix the two on one database.',
      },
    ],
    api: [
      {
        name: 'AddDbContext',
        signature: 'services.AddDbContext<ShopDb>(o => o.UseSqlServer(connectionString))',
        summary: 'Registers a scoped context; `AddDbContextFactory` registers a factory.',
      },
      {
        name: 'Include / ThenInclude / AsSplitQuery',
        signature: 'db.Orders.Include(o => o.Customer).ThenInclude(c => c.Address)',
        summary: 'Loads related entities with the query.',
      },
      {
        name: 'AsNoTracking',
        signature: 'db.Orders.AsNoTracking()',
        summary: 'Read-only queries without change tracking.',
      },
      {
        name: 'SaveChangesAsync',
        signature: 'await db.SaveChangesAsync()',
        summary: 'Writes all tracked changes in one transaction.',
      },
      {
        name: 'ExecuteUpdateAsync / ExecuteDeleteAsync',
        signature: 'db.Orders.Where(...).ExecuteDeleteAsync()',
        summary: 'Set-based changes without loading entities.',
      },
      {
        name: 'Database.BeginTransactionAsync',
        signature: 'await using var tx = await db.Database.BeginTransactionAsync();',
        summary: 'A transaction spanning several operations.',
      },
      {
        name: 'dotnet ef migrations',
        signature: 'dotnet ef migrations add Name; dotnet ef migrations script --idempotent',
        summary: 'Creates migrations and the SQL to apply them.',
      },
    ],
    patterns: [
      {
        title: 'Read models and write models',
        text: 'Read endpoints project straight into response DTOs with `Select` (no tracking, minimal columns). Write endpoints load tracked entities, apply domain rules, and save once. Keeping the two paths separate avoids both N+1 reads and accidental over-fetching.',
      },
      {
        title: 'Migrations in the delivery pipeline',
        text: 'The build produces an idempotent migration script or bundle alongside the app. The release runs it once, with a database account allowed to alter the schema, before the new app version starts. The app itself connects with an account that can only read and write data.',
      },
    ],
    docs: [
      doc('Entity Framework Core overview', 'https://learn.microsoft.com/en-us/ef/core/'),
      doc(
        'EF Core: Loading related data',
        'https://learn.microsoft.com/en-us/ef/core/querying/related-data/',
      ),
      doc(
        'EF Core: Handling concurrency conflicts',
        'https://learn.microsoft.com/en-us/ef/core/saving/concurrency',
      ),
      doc(
        'EF Core: Migrations overview',
        'https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/',
      ),
    ],
  },
  {
    skillId: 'aspnet-testing-architecture',
    version: 1,
    versions: 'ASP.NET Core 10 (.NET 10, C# 14)',
    summary:
      'Testing an ASP.NET Core API at the right level, with the right test doubles, and structuring the code so that it stays testable: service layers, DTOs, repositories, clean architecture boundaries, modular monoliths and the outbox pattern.',
    objectives: [
      'Choose between unit, integration and end-to-end tests for a given behavior.',
      'Name and use test doubles: dummy, stub, spy, mock and fake.',
      'Write integration tests that run the real pipeline and swap selected dependencies.',
      'Apply TDD’s red-green-refactor cycle, and phrase behavior as Given, When, Then.',
      'Keep business rules in a service layer with DTOs at the edges, and explain clean architecture, modular monoliths and the outbox pattern.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Different tests answer different questions. A unit test calls one class directly and checks its logic in milliseconds. An integration test boots the real app in memory and sends HTTP requests through routing, model binding, validation, authentication and serialization, with only selected dependencies replaced. An end-to-end test drives the deployed system, usually through its UI. Most tests should be fast unit tests, with enough integration tests to prove the wiring and a few end-to-end tests for critical journeys.',
      },
      {
        kind: 'paragraph',
        text: 'In ASP.NET Core, integration tests usually use `WebApplicationFactory<Program>` from the `Microsoft.AspNetCore.Mvc.Testing` package with xUnit or another test framework. It starts the app with an in-memory server and hands out an `HttpClient` connected to it.',
      },
      {
        kind: 'code',
        caption:
          'An integration test with WebApplicationFactory and xUnit (packages, so shown rather than run).',
        code: fragment(
          'csharp',
          `public class PasswordResetTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    [Fact]
    public async Task Valid_request_sends_one_email()
    {
        var mailer = new MailerSpy();
        var client = factory.WithWebHostBuilder(host =>
            host.ConfigureTestServices(services => services.AddSingleton<IMailer>(mailer)))
            .CreateClient();

        var response = await client.PostAsJsonAsync("/password-resets", new { email = "dev@example.com" });

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        Assert.Single(mailer.Sent);
    }
}`,
        ),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: '`ConfigureTestServices` runs after the app’s own registrations, so a test double registered there is the last registration and wins when one instance is resolved.',
      },
    ],
    concepts: [
      {
        term: 'Test doubles',
        text: 'A dummy fills a parameter and is never used. A stub returns canned answers so the test controls inputs (a fixed clock). A spy records how it was called so the test can check afterwards (which emails were sent). A mock is configured with expectations and verifies them itself. A fake is a working lightweight implementation (an in-memory repository).',
      },
      {
        term: 'Isolation',
        text: 'Each test must set up the data it needs and must not depend on what other tests did. Shared mutable state, a shared database without cleanup, or a fixed test order produce tests that pass alone and fail together. For data access, test against the real database engine (for example in a container); the EF Core in-memory provider does not translate SQL or enforce relational constraints.',
      },
      {
        term: 'TDD and BDD',
        text: 'Test-driven development repeats red (write a failing test for the next behavior), green (the simplest code that passes) and refactor (improve the design while all tests stay green). Behavior-driven development phrases tests as scenarios in business language: Given a context, When one action happens, Then an observable outcome, the same shape as Arrange, Act, Assert.',
      },
      {
        term: 'A service layer',
        text: 'Endpoints should translate HTTP to method calls and results to status codes, nothing more. Business rules live in services that take plain inputs (including the current user id) and return domain results, so they can be unit tested and reused by background jobs and message handlers.',
      },
      {
        term: 'DTOs versus entities',
        text: 'Request and response DTOs define the public contract. Returning entities exposes every column (password hashes, internal flags), creates serialization cycles through navigations, and couples clients to the database schema; binding to entities enables over-posting.',
      },
      {
        term: 'Repositories over EF Core',
        text: '`DbContext` is already a unit of work and `DbSet<T>` a repository. A generic `IRepository<T>` returning `IEnumerable<T>` mostly hides query translation. Specific interfaces such as `IOrderReader.GetOpenOrdersFor(customerId)` pay off: they name the queries the domain needs and are trivial to fake in unit tests.',
      },
      {
        term: 'Clean architecture and modular monoliths',
        text: 'Dependencies point inward: the domain depends on nothing; the application layer defines interfaces such as `IMailer`; infrastructure implements them; the API project wires everything together. A modular monolith applies clear module boundaries inside one deployable app; splitting into microservices is worth its network and operational cost only when modules need independent deployment or scaling.',
      },
      {
        term: 'The outbox pattern',
        text: 'Saving to the database and publishing a message to a broker cannot share one transaction. Instead, write the message to an outbox table in the same transaction as the business data; a background relay publishes pending rows and marks them sent. Delivery is at least once, so consumers must be idempotent.',
      },
    ],
    examples: [
      {
        title: 'A unit test with a stub',
        goal: 'Test date-dependent fee logic deterministically by controlling "today".',
        code: csharp(
          `var clock = new FixedClock(new DateOnly(2026, 3, 15));
var fees = new LateFeeCalculator(clock);

Check("returned on the due date is free", fees.FeeFor(dueDate: new DateOnly(2026, 3, 15)) == 0m);
Check("each late day costs 0.50", fees.FeeFor(dueDate: new DateOnly(2026, 3, 11)) == 2.00m);
Check("the fee is capped at 10", fees.FeeFor(dueDate: new DateOnly(2026, 1, 1)) == 10m);

static void Check(string name, bool passed) => Console.WriteLine($"{(passed ? "PASS" : "FAIL")} {name}");

interface IClock { DateOnly Today { get; } }

class FixedClock(DateOnly today) : IClock
{
    public DateOnly Today => today;
}

class LateFeeCalculator(IClock clock)
{
    public decimal FeeFor(DateOnly dueDate)
    {
        var daysLate = clock.Today.DayNumber - dueDate.DayNumber;
        return daysLate <= 0 ? 0m : Math.Min(daysLate * 0.50m, 10m);
    }
}`,
          `PASS returned on the due date is free
PASS each late day costs 0.50
PASS the fee is capped at 10`,
        ),
        steps: [
          'The calculator depends on `IClock`, not on `DateTime.Now`, so a test can decide what today is. `FixedClock` is a stub: it only returns a canned value.',
          '15 March minus 11 March is 4 days, so the fee is 2.00. The third case is 73 days late, 36.50 before the cap, so 10.',
          'Each check is one behavior with a descriptive name, as a test method in xUnit would be (`[Fact]` with `Assert.Equal`).',
        ],
      },
      {
        title: 'An integration test through real HTTP with a spy',
        goal: 'Send requests through the real pipeline while replacing the email sender, then check what would have been sent.',
        code: csharp(
          `using System.Net.Http.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

// The app's composition, as Program.cs would write it; tests add their registrations last.
WebApplication CreateApp(Action<IServiceCollection>? testServices = null)
{
    var builder = WebApplication.CreateSlimBuilder();
    builder.Logging.ClearProviders();
    builder.WebHost.UseUrls("http://127.0.0.1:5080");
    builder.Services.AddSingleton<IMailer, SmtpMailer>();
    testServices?.Invoke(builder.Services);
    var app = builder.Build();

    app.MapPost("/password-resets", async (ResetRequest input, IMailer mailer) =>
    {
        if (!input.Email.Contains('@'))
            return Results.ValidationProblem(new Dictionary<string, string[]> { ["email"] = ["Enter an email address."] });
        await mailer.SendAsync(input.Email, "Reset your password");
        return Results.Accepted();
    });
    return app;
}

var spy = new MailerSpy();
var app = CreateApp(services => services.AddSingleton<IMailer>(spy));
await app.StartAsync();
using var http = new HttpClient { BaseAddress = new Uri("http://127.0.0.1:5080") };

var rejected = await http.PostAsJsonAsync("/password-resets", new { email = "not-an-address" });
var accepted = await http.PostAsJsonAsync("/password-resets", new { email = "dev@example.com" });
Console.WriteLine($"{(int)rejected.StatusCode} {(int)accepted.StatusCode}");
Console.WriteLine(string.Join("; ", spy.Sent));
await app.StopAsync();

record ResetRequest(string Email);

interface IMailer { Task SendAsync(string to, string subject); }

class SmtpMailer : IMailer
{
    public Task SendAsync(string to, string subject) => throw new InvalidOperationException("no SMTP in tests");
}

class MailerSpy : IMailer
{
    public List<string> Sent { get; } = [];
    public Task SendAsync(string to, string subject)
    {
        Sent.Add($"{to}: {subject}");
        return Task.CompletedTask;
    }
}`,
          `400 202
dev@example.com: Reset your password`,
        ),
        steps: [
          '`CreateApp` plays the role of `Program.cs` plus `WebApplicationFactory`: the app registers the real `SmtpMailer`, then the test’s registration comes last and wins.',
          'The requests go through routing, JSON binding and the endpoint over real HTTP. The invalid address is rejected with `400` before any email is sent.',
          'The valid request is accepted with `202`, and the spy shows exactly one message, to the right address. The real SMTP sender, which would throw here, is never used.',
        ],
      },
      {
        title: 'A service that knows nothing about HTTP',
        goal: 'Keep the cancellation rules in a service that returns domain results, and map them to status codes at the edge.',
        code: csharp(
          `var service = new OrderService([new Order(1, "kim", OrderStatus.Open), new Order(2, "kim", OrderStatus.Shipped)]);

foreach (var (id, user) in new[] { (1, "kim"), (2, "kim"), (3, "kim"), (1, "lee") })
{
    var result = service.Cancel(id, user);
    Console.WriteLine($"cancel {id} as {user}: {result} -> {ToStatusCode(result)}");
}

// The endpoint's only job: translate the result into HTTP.
static int ToStatusCode(CancelResult result) => result switch
{
    CancelResult.Cancelled => 204,
    CancelResult.NotFound => 404,
    CancelResult.AlreadyShipped => 409,
    _ => 500,
};

enum OrderStatus { Open, Shipped, Cancelled }
enum CancelResult { Cancelled, NotFound, AlreadyShipped }

class Order(int id, string ownerId, OrderStatus status)
{
    public int Id { get; } = id;
    public string OwnerId { get; } = ownerId;
    public OrderStatus Status { get; set; } = status;
}

class OrderService(List<Order> orders)
{
    public CancelResult Cancel(int orderId, string userId)
    {
        var order = orders.FirstOrDefault(o => o.Id == orderId && o.OwnerId == userId);
        if (order is null) return CancelResult.NotFound;
        if (order.Status == OrderStatus.Shipped) return CancelResult.AlreadyShipped;
        order.Status = OrderStatus.Cancelled;
        return CancelResult.Cancelled;
    }
}`,
          `cancel 1 as kim: Cancelled -> 204
cancel 2 as kim: AlreadyShipped -> 409
cancel 3 as kim: NotFound -> 404
cancel 1 as lee: NotFound -> 404`,
        ),
        steps: [
          'The service takes the user id as a plain argument, so it can be called from an endpoint, a job or a unit test, and it never reads `HttpContext`.',
          'It returns a domain result instead of an HTTP status; deciding that "already shipped" means `409` is the endpoint’s job.',
          'Ownership is part of the lookup: Lee asking to cancel Kim’s order gets `NotFound`, exactly like a missing order.',
          'In a real app the list would be a repository interface, faked in unit tests and backed by EF Core in production.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Testing framework wiring with unit tests',
        text: 'Calling an endpoint’s handler method directly skips routing, binding, validation, authorization and serialization, so it cannot catch a wrong route template or a missing `RequireAuthorization`. Cover those with integration tests through HTTP.',
      },
      {
        title: 'Registering test doubles before the app’s services',
        text: 'Single resolution uses the last registration. A double added before `Program.cs` runs its own `AddSingleton<IMailer, SmtpMailer>()` is overridden, and the test silently uses the real implementation. Use `ConfigureTestServices`, which runs last, or `Replace`.',
      },
      {
        title: 'Tests that share state',
        text: 'Tests that reuse one database or static list without resetting it pass or fail depending on order and parallelism. Give each test its own data (unique ids, a transaction rolled back at the end, or a fresh database per test class).',
      },
      {
        title: 'Using the EF Core in-memory provider to test queries',
        text: 'The in-memory provider runs LINQ against objects, so a query that EF Core cannot translate, or that breaks a unique constraint, still passes. Test queries against the same database engine you run in production.',
      },
      {
        title: 'Publishing a message after committing, and hoping',
        text: 'If the process crashes or the broker is down right after the commit, the message is lost and other services never learn about the change. Publishing before committing has the opposite problem. Write the message to an outbox table in the same transaction and let a relay publish it.',
      },
    ],
    api: [
      {
        name: 'WebApplicationFactory<TEntryPoint>',
        signature: 'factory.WithWebHostBuilder(...).CreateClient()',
        summary:
          'Boots the app in memory for integration tests (Microsoft.AspNetCore.Mvc.Testing).',
      },
      {
        name: 'ConfigureTestServices',
        signature: 'host.ConfigureTestServices(services => ...)',
        summary: 'Registers test doubles after the app’s own services.',
      },
      {
        name: 'ServiceCollection Replace',
        signature: 'services.Replace(ServiceDescriptor.Singleton<IMailer, FakeMailer>())',
        summary: 'Swaps an existing registration.',
      },
      {
        name: 'xUnit [Fact] / [Theory]',
        signature: '[Theory, InlineData(1), InlineData(2)]',
        summary: 'A test, or a test run once per data row.',
      },
      {
        name: 'Typed results',
        signature: 'TypedResults.Ok(dto) returns Ok<T>',
        summary: 'Handler results that unit tests can inspect without HTTP.',
      },
    ],
    patterns: [
      {
        title: 'A test project per level',
        text: 'Solutions commonly have a unit test project for the domain and application layers (no ASP.NET Core references), and an integration test project that uses `WebApplicationFactory` with a containerized database. Both run on every build; end-to-end tests run against a deployed environment.',
      },
      {
        title: 'Outbox with a background relay',
        text: 'The same `SaveChangesAsync` that stores an order also stores an `OutboxMessage` row. A hosted service polls for unsent rows, publishes them, and marks them sent; consumers store the ids of processed messages so that duplicates are ignored.',
        code: fragment(
          'csharp',
          `db.Orders.Add(order);
db.Outbox.Add(new OutboxMessage("OrderPlaced", JsonSerializer.Serialize(new { order.Id, order.Total })));
await db.SaveChangesAsync();   // both rows, one transaction`,
        ),
      },
    ],
    docs: [
      doc(
        'ASP.NET Core: Integration tests in ASP.NET Core',
        'https://learn.microsoft.com/en-us/aspnet/core/test/integration-tests',
      ),
      doc(
        '.NET: Unit testing best practices',
        'https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices',
      ),
      doc(
        '.NET architecture: Common web application architectures',
        'https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures',
      ),
      doc(
        'EF Core: Choosing a testing strategy',
        'https://learn.microsoft.com/en-us/ef/core/testing/choosing-a-testing-strategy',
      ),
    ],
  },
  ...iisLessons,
];
