import type { ProjectLanguage } from './symbols';

/*
 * Short, original explanations of the framework symbols learners meet most
 * often, shown on hover and in suggestion details, with a link to the
 * official documentation. Keys are `Type` or `Type.member` (Java nested types
 * as `ResponseEntity.BodyBuilder`). Anything without an entry still gets its
 * signature and a documentation link built from its package.
 */

export interface SymbolDoc {
  readonly summary: string;
}

const JAVA: Readonly<Record<string, string>> = {
  RestController:
    'Marks a class whose methods answer HTTP requests; return values are written as JSON.',
  RequestMapping: 'A path prefix (on a class) or a mapping of any HTTP method (on a method).',
  GetMapping: 'Maps HTTP GET requests (optionally below a path such as "/{id}") to this method.',
  PostMapping: 'Maps HTTP POST requests to this method: typically creating a resource.',
  PutMapping: 'Maps HTTP PUT requests to this method: typically replacing a resource.',
  PatchMapping: 'Maps HTTP PATCH requests to this method: typically changing part of a resource.',
  DeleteMapping: 'Maps HTTP DELETE requests to this method.',
  PathVariable: 'Binds a {name} segment of the request path to this parameter.',
  RequestParam:
    'Binds a query parameter (?name=value) to this parameter. Set required = false when it is optional.',
  RequestBody:
    'Reads the JSON request body into this parameter. Missing properties are null; invalid JSON is answered with 400 by Spring.',
  RequestHeader: 'Binds a request header to this parameter.',
  RequestAttribute:
    'Binds a request attribute (set earlier, e.g. by an interceptor) to this parameter.',
  ResponseStatus: 'Sets the status code of the response (on a method or an exception class).',
  ExceptionHandler:
    'Handles the listed exception types thrown by controllers and turns them into a response.',
  RestControllerAdvice:
    'A class whose @ExceptionHandler methods apply to every controller; return values are written as JSON.',
  Service: 'A Spring bean holding business logic; created once and injected where it is needed.',
  Component: 'A Spring bean: created by Spring and injected into constructors that need it.',
  Repository: 'A Spring bean for data access.',
  Configuration: 'A class with @Bean methods that create beans.',
  Bean: 'The return value of this method is a Spring bean.',
  Primary: 'The bean to inject when several implement the same type.',
  Qualifier: 'Picks a bean by name when several implement the same type.',
  Scope: 'The bean scope: singleton (default) or prototype (a new instance per injection point).',
  ResponseEntity:
    'A whole HTTP response: status code, headers and body. Its static methods start a builder.',
  'ResponseEntity.ok':
    '200 OK. With an argument, the body; without, a builder to finish with .body(…) or .build().',
  'ResponseEntity.created':
    '201 Created with a Location header set to the given URI. Returns a BodyBuilder: add the new resource with .body(…).',
  'ResponseEntity.badRequest':
    '400 Bad Request. Returns a BodyBuilder: add the error details with .body(…).',
  'ResponseEntity.notFound':
    '404 Not Found. Returns a HeadersBuilder: finish with .build() (no body).',
  'ResponseEntity.noContent': '204 No Content. Finish with .build().',
  'ResponseEntity.status': 'Any status code (e.g. HttpStatus.CONFLICT). Returns a BodyBuilder.',
  'ResponseEntity.of':
    '200 with the value when the Optional has one, 404 Not Found when it is empty.',
  'ResponseEntity.accepted': '202 Accepted. Returns a BodyBuilder.',
  'ResponseEntity.internalServerError': '500 Internal Server Error. Returns a BodyBuilder.',
  'ResponseEntity.BodyBuilder':
    'Builds a response that can have a body: finish with .body(value) or .build().',
  'ResponseEntity.BodyBuilder.body': 'Finishes the response with this value as its JSON body.',
  'ResponseEntity.BodyBuilder.contentType': 'Sets the Content-Type header.',
  'ResponseEntity.HeadersBuilder': 'Builds a response: add headers, then finish with .build().',
  'ResponseEntity.HeadersBuilder.build': 'Finishes the response without a body.',
  'ResponseEntity.HeadersBuilder.header': 'Adds a header with one or more values.',
  'ResponseEntity.HeadersBuilder.location':
    'Sets the Location header (the URL of a created resource).',
  HttpStatus: 'Named HTTP status codes: OK, CREATED, BAD_REQUEST, NOT_FOUND, CONFLICT, …',
  'HttpStatus.CONFLICT':
    '409 Conflict: the request conflicts with the current state (e.g. a duplicate).',
  'HttpStatus.CREATED': '201 Created.',
  'HttpStatus.BAD_REQUEST': '400 Bad Request.',
  'HttpStatus.NOT_FOUND': '404 Not Found.',
  URI: 'A URI. URI.create("/api/items/7") makes one from text (relative URIs are fine for Location).',
  'URI.create': 'Makes a URI from text; relative paths such as "/api/items/7" are fine.',
  Optional:
    'A value that may be absent: test with isPresent() / isEmpty(), read with orElseThrow() or orElse(…).',
  'Optional.isPresent': 'Whether there is a value.',
  'Optional.isEmpty': 'Whether there is no value.',
  'Optional.orElseThrow': 'The value, or NoSuchElementException when there is none.',
  'Optional.orElse': 'The value, or the given default when there is none.',
  'Optional.map': 'Applies the function to the value when present.',
  'Optional.get': 'The value, or NoSuchElementException when there is none (prefer orElseThrow()).',
  List: 'An ordered collection. List.of(…) makes an unmodifiable one.',
  'List.of': 'An unmodifiable list of the given elements (no nulls).',
  Map: 'Keys to values. Map.of(…) makes an unmodifiable one; a Map is written as a JSON object.',
  'Map.of':
    'An unmodifiable map (no nulls, no fixed order). Map.of("errors", errors) → {"errors": …}.',
  'Map.put': 'Associates the value with the key (replacing an earlier value).',
  'Map.isEmpty': 'Whether the map has no entries.',
  LinkedHashMap: 'A map that keeps insertion order.',
  HashMap: 'A map with no particular order.',
  ArrayList: 'A resizable list.',
  Locale: 'A language and region. Locale.ROOT gives the same lower/upper-casing everywhere.',
  'String.trim': 'The text without leading and trailing whitespace.',
  'String.toLowerCase':
    'Lower-cased text. Pass Locale.ROOT so the result does not depend on the server locale.',
  'String.isEmpty': 'Whether the text has no characters.',
  'String.isBlank': 'Whether the text is empty or only whitespace.',
  'String.length': 'The number of characters.',
  'String.equalsIgnoreCase': 'Whether two texts are equal, ignoring case.',
  'String.join': 'Joins texts with a separator.',
  BigDecimal: 'Exact decimal numbers, for money. Compare with compareTo, round with setScale.',
  Comparator:
    'An ordering. Comparator.comparing(Item::name) sorts by a key; thenComparing breaks ties.',
  Collectors: 'Ways to collect a stream: toList(), groupingBy(…), joining(…), …',
  HandlerInterceptor: 'Code that runs before (preHandle) and after controller methods.',
  'HandlerInterceptor.preHandle':
    'Runs before the controller method. Return true to continue, false to stop (after writing the response).',
};

const CSHARP: Readonly<Record<string, string>> = {
  ApiController:
    'Enables API behavior: automatic 400 for invalid input, binding complex parameters from the body.',
  Route: 'The path (prefix on a controller) this code answers.',
  HttpGet: 'Maps HTTP GET (optionally below a path such as "{id:int}") to this action.',
  HttpPost: 'Maps HTTP POST to this action: typically creating a resource.',
  HttpPut: 'Maps HTTP PUT to this action.',
  HttpPatch: 'Maps HTTP PATCH to this action.',
  HttpDelete: 'Maps HTTP DELETE to this action.',
  FromBody: 'Reads this parameter from the JSON body.',
  FromQuery: 'Reads this parameter from the query string.',
  FromRoute: 'Reads this parameter from the route.',
  ControllerBase:
    'The base class of API controllers: Ok(), NotFound(), BadRequest(), CreatedAtAction(), …',
  Ok: '200 OK, with the value as the JSON body.',
  NotFound: '404 Not Found.',
  BadRequest: '400 Bad Request, with the error details as the body.',
  Conflict: '409 Conflict: the request conflicts with the current state (e.g. a duplicate).',
  CreatedAtAction:
    "201 Created with the value as body and a Location header built from another action's route.",
  Created: '201 Created with the given Location and the value as body.',
  NoContent: '204 No Content.',
  StatusCode: 'Any status code, with an optional body.',
  IActionResult: 'Any action result (status, headers, body).',
  ActionResult: 'Either a value (200) or another result such as NotFound().',
  Dictionary: 'Keys to values; written as a JSON object.',
  StatusCodes: 'Named status codes: StatusCodes.Status409Conflict, …',
};

const PYTHON: Readonly<Record<string, string>> = {
  APIView: 'A DRF view class: define get, post, put, patch or delete methods.',
  Response: 'A DRF response: data rendered as JSON, with an optional status and headers.',
  status: 'Named HTTP status codes: status.HTTP_201_CREATED, status.HTTP_409_CONFLICT, …',
  serializers: 'DRF serializers and fields: validate input and turn objects into JSON.',
  ValidationError: 'Raise it in a validate_<field> method to report a problem with that field.',
  get_object_or_404: 'The object matching the lookups, or an Http404 (answered with 404).',
  transaction: 'Database transactions: with transaction.atomic(): …',
  models: 'Django model classes, fields and query expressions.',
};

const DOCS: Readonly<Record<ProjectLanguage, Readonly<Record<string, string>>>> = {
  java: JAVA,
  csharp: CSHARP,
  python: PYTHON,
};

/** The explanation of `Type` or `Type.member`, if there is one. */
export function symbolDoc(language: ProjectLanguage, key: string): string | undefined {
  return DOCS[language][key];
}

/** The official documentation page for a type in a package or namespace. */
export function docUrl(
  language: ProjectLanguage,
  module: string,
  type: string,
): string | undefined {
  const outer = type.replace(/\.[A-Z].*$/, '');
  const page = `${module.replace(/\./g, '/')}/${type}`;
  if (language === 'java') {
    if (module.startsWith('org.springframework.boot'))
      return `https://docs.spring.io/spring-boot/api/java/${page}.html`;
    if (module.startsWith('org.springframework'))
      return `https://docs.spring.io/spring-framework/docs/current/javadoc-api/${page}.html`;
    if (module.startsWith('java.') || module.startsWith('javax.')) {
      const mod = module.startsWith('java.net.http') ? 'java.net.http' : 'java.base';
      return `https://docs.oracle.com/en/java/javase/21/docs/api/${mod}/${page}.html`;
    }
    if (module.startsWith('jakarta.validation'))
      return `https://jakarta.ee/specifications/bean-validation/3.1/apidocs/${page}.html`;
    return undefined;
  }
  if (language === 'csharp') {
    const name = outer.endsWith('Attribute') ? outer : outer;
    return `https://learn.microsoft.com/en-us/dotnet/api/${`${module}.${name}`.toLowerCase()}`;
  }
  if (module.startsWith('rest_framework'))
    return 'https://www.django-rest-framework.org/api-guide/';
  if (module.startsWith('django')) return 'https://docs.djangoproject.com/en/5.2/';
  return `https://docs.python.org/3/library/${module.split('.')[0]}.html`;
}
