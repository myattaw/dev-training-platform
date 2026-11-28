import type { WebReferenceTopic } from '@pracstack/content-model';

/**
 * ASP.NET Core (controllers, .NET 10) reference topics for the in-IDE panel:
 * original, short explanations with generic examples and links to Microsoft Learn.
 */
const learn = (path: string) => `https://learn.microsoft.com/en-us/${path}`;
const api = (type: string) => learn(`dotnet/api/${type.toLowerCase()}`);

const t = (topic: WebReferenceTopic): WebReferenceTopic => topic;

export const ASPNET_TOPICS = {
  routing: t({
    id: 'aspnet-attribute-routing',
    title: '[ApiController], [Route] and [HttpGet]/[HttpPost]',
    source: 'framework',
    section: 'Mapping requests',
    summary:
      '`[Route("api/books")]` on the controller is the path prefix; `[HttpGet("{id:int}")]`, `[HttpPost]`, `[HttpPut]`, `[HttpPatch]`, `[HttpDelete]` map one method. `{id:int}` is a route parameter that only matches integers and binds to the parameter `int id`.',
    signatures: [
      '[HttpGet("{id:int}")]',
      '[HttpPost]',
      '[HttpPut("{id:int}")]',
      '[HttpDelete("{id:int}")]',
    ],
    example: '[HttpGet("{id:int}")]\npublic ActionResult<Book> GetById(int id) { ... }',
    docUrl: learn('aspnet/core/mvc/controllers/routing'),
  }),
  binding: t({
    id: 'aspnet-model-binding',
    title: 'Model binding: body, route and query',
    source: 'framework',
    section: 'Reading the request',
    summary:
      'In an `[ApiController]`, a complex parameter (a record) is read from the JSON body, simple ones from the route or the query string. Missing JSON properties are `null`. A body that is not valid JSON gets an automatic 400 before your method runs. `[FromQuery]` reads a query parameter explicitly; read it as `string?` when you must answer invalid values with your own 400.',
    signatures: ['CreateBookRequest request', '[FromQuery] string? page', '[FromRoute] int id'],
    docUrl: learn('aspnet/core/mvc/models/model-binding'),
  }),
  results: t({
    id: 'aspnet-action-results',
    title: 'Ok, NotFound, BadRequest, Conflict, StatusCode',
    source: 'framework',
    section: 'Returning HTTP responses',
    summary:
      '`ControllerBase` helpers return results with a status code and optional JSON body. Return `ActionResult<T>` to return either a `T` (200) or a result like `NotFound()`.',
    signatures: [
      'OkObjectResult Ok(object? value)',
      'NotFoundResult NotFound()',
      'BadRequestObjectResult BadRequest(object? error)',
      'ConflictObjectResult Conflict(object? error)',
      'ObjectResult StatusCode(int statusCode, object? value)',
      'NoContentResult NoContent()',
    ],
    example: 'return book is null ? NotFound() : Ok(book);',
    docUrl: learn('aspnet/core/web-api/action-return-types'),
  }),
  created: t({
    id: 'aspnet-created-at-action',
    title: 'CreatedAtAction: 201 with Location',
    source: 'framework',
    section: 'Returning HTTP responses',
    summary:
      'Answers 201 Created with the new resource as the body and a `Location` header built from another action of the controller (its route with the given values). `Created(uri, value)` takes the URI directly.',
    signatures: [
      'CreatedAtActionResult CreatedAtAction(string? actionName, object? routeValues, object? value)',
      'CreatedResult Created(string? uri, object? value)',
    ],
    example: 'return CreatedAtAction(nameof(GetById), new { id = book.Id }, book);',
    docUrl: api('microsoft.aspnetcore.mvc.controllerbase.createdataction'),
  }),
  anonymousBodies: t({
    id: 'aspnet-anonymous-bodies',
    title: 'JSON bodies from anonymous objects',
    source: 'language',
    section: 'Returning HTTP responses',
    summary:
      'Anonymous objects and dictionaries are written as JSON objects (property names in camelCase): `new { errors = new { title = new[] { "Required." } } }` → `{"errors":{"title":["Required."]}}`. A `Dictionary<string, string[]>` keeps its keys as written.',
    example: 'return BadRequest(new { errors });',
    docUrl: learn('aspnet/core/web-api/action-return-types'),
  }),
  dictionary: t({
    id: 'csharp-collecting-errors',
    title: 'Collecting errors in a Dictionary',
    source: 'language',
    section: 'C#',
    summary:
      'One entry per invalid field: `errors["title"] = ["Title is required."];`. `errors.Count > 0` tells whether anything was wrong.',
    signatures: [
      'TValue this[TKey key] { get; set; }',
      'int Count { get; }',
      'bool ContainsKey(TKey key)',
    ],
    docUrl: api('system.collections.generic.dictionary-2'),
  }),
  strings: t({
    id: 'csharp-strings',
    title: 'Normalizing strings',
    source: 'language',
    section: 'C#',
    summary:
      '`Trim()` removes surrounding whitespace; `ToLowerInvariant()` lower-cases the same way in every culture. With a nullable `string?`, `value?.Trim() ?? ""` gives an empty string for `null`. `string.IsNullOrWhiteSpace(value)` tests for nothing but whitespace.',
    signatures: [
      'string Trim()',
      'string ToLowerInvariant()',
      'static bool IsNullOrWhiteSpace(string? value)',
    ],
    example: 'var title = request.Title?.Trim() ?? "";',
    docUrl: api('system.string.trim'),
  }),
  switchExpression: t({
    id: 'csharp-switch-expression',
    title: 'switch expressions on result types',
    source: 'language',
    section: 'C#',
    summary:
      'A `switch` expression matches a value against type patterns and returns the arm that matches; `_` is the fallback.',
    example:
      'return result switch\n{\n    Loaded loaded => Ok(loaded.Value),\n    Missing => NotFound(),\n    _ => throw new InvalidOperationException(),\n};',
    docUrl: learn('dotnet/csharp/language-reference/operators/switch-expression'),
  }),
  linq: t({
    id: 'csharp-linq',
    title: 'LINQ: Where, OrderBy, Skip, Take',
    source: 'language',
    section: 'C#',
    summary:
      '`items.Where(x => ...)` filters, `OrderBy` / `ThenBy` / `OrderByDescending` sort, `Skip(n).Take(size)` pages, `ToList()` runs it. `string.Contains(value, StringComparison.OrdinalIgnoreCase)` searches without case.',
    signatures: [
      'IEnumerable<T> Where(Func<T, bool> predicate)',
      'IOrderedEnumerable<T> OrderBy(Func<T, TKey> keySelector)',
      'IEnumerable<T> Skip(int count)',
      'IEnumerable<T> Take(int count)',
    ],
    docUrl: learn('dotnet/csharp/linq/'),
  }),
  decimal: t({
    id: 'csharp-decimal',
    title: 'decimal for money',
    source: 'language',
    section: 'C#',
    summary:
      'Exact decimal arithmetic. `Math.Round(value, 2, MidpointRounding.AwayFromZero)` rounds to cents the way people expect (half up).',
    signatures: ['static decimal Math.Round(decimal d, int decimals, MidpointRounding mode)'],
    docUrl: api('system.math.round'),
  }),
  dependencyInjection: t({
    id: 'aspnet-dependency-injection',
    title: 'Registering services: lifetimes',
    source: 'framework',
    section: 'Dependency injection',
    summary:
      '`AddSingleton` (one instance for the app), `AddScoped` (one per request), `AddTransient` (a new one per injection). A service must not keep a shorter-lived one: a singleton holding a transient keeps that one instance forever. Registering an interface twice: the last registration wins for single injection.',
    signatures: [
      'IServiceCollection AddSingleton<TService, TImplementation>()',
      'IServiceCollection AddScoped<TService, TImplementation>()',
      'IServiceCollection AddTransient<TService, TImplementation>()',
    ],
    docUrl: learn('aspnet/core/fundamentals/dependency-injection'),
  }),
  exceptionHandler: t({
    id: 'aspnet-exception-handler',
    title: 'IExceptionHandler',
    source: 'framework',
    section: 'Errors',
    summary:
      'An `IExceptionHandler` turns exceptions thrown anywhere in the request into a response. `TryHandleAsync` sets the status code, writes the body (`await context.Response.WriteAsJsonAsync(body)`) and returns `true`; returning `false` lets the next handler (or the default) answer.',
    signatures: [
      'ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)',
      'Task HttpResponse.WriteAsJsonAsync<T>(T value, CancellationToken cancellationToken)',
    ],
    docUrl: learn('aspnet/core/fundamentals/error-handling'),
  }),
  invalidModelState: t({
    id: 'aspnet-invalid-model-state',
    title: 'ApiBehaviorOptions.InvalidModelStateResponseFactory',
    source: 'framework',
    section: 'Errors',
    summary:
      'Decides the response `[ApiController]` sends for invalid input (including bodies that are not JSON) before an action runs. Configure it with `services.Configure<ApiBehaviorOptions>(o => o.InvalidModelStateResponseFactory = context => ...)`.',
    signatures: [
      'Func<ActionContext, IActionResult> InvalidModelStateResponseFactory { get; set; }',
    ],
    docUrl: learn('aspnet/core/web-api/handle-errors'),
  }),
  middleware: t({
    id: 'aspnet-middleware',
    title: 'Middleware and HttpContext',
    source: 'framework',
    section: 'Requests before the controller',
    summary:
      'Middleware runs for every request: inspect `context.Request.Headers`, and either call `await next(context)` to continue, or set `context.Response.StatusCode`, headers and body and return to stop. `context.Items` passes values to later code.',
    signatures: [
      'Task InvokeAsync(HttpContext context, RequestDelegate next)',
      'IHeaderDictionary HttpRequest.Headers',
      'int HttpResponse.StatusCode { get; set; }',
      'IDictionary<object, object?> HttpContext.Items',
    ],
    docUrl: learn('aspnet/core/fundamentals/middleware/write'),
  }),
} as const;
