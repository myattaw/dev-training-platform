import type { WebReferenceTopic } from '@pracstack/content-model';

/**
 * Spring Boot (Spring MVC, Java 21) reference topics for the in-IDE panel:
 * original, short explanations with generic examples (a "book" resource, never
 * a challenge's solution) and links to the official documentation.
 */
const SPRING = 'https://docs.spring.io/spring-framework';
const mvc = (path: string) => `${SPRING}/reference/web/webmvc/mvc-controller/${path}`;
const javadoc = (type: string) =>
  `${SPRING}/docs/current/javadoc-api/${type.replace(/\./g, '/')}.html`;
const jdk = (type: string) =>
  `https://docs.oracle.com/en/java/javase/21/docs/api/java.base/${type.replace(/\./g, '/')}.html`;

const t = (topic: WebReferenceTopic): WebReferenceTopic => topic;

export const SPRING_TOPICS = {
  restController: t({
    id: 'spring-rest-controller',
    title: '@RestController and @RequestMapping',
    source: 'framework',
    section: 'Mapping requests',
    summary:
      '`@RestController` marks a class whose methods answer HTTP requests; their return values are written as JSON. `@RequestMapping("/api/books")` on the class is the common path prefix of its methods.',
    signatures: ['@RestController', '@RequestMapping("/path")'],
    example:
      '@RestController\n@RequestMapping("/api/books")\npublic class BookController {\n    @GetMapping\n    public List<Book> all() { ... }\n}',
    docUrl: mvc('ann-requestmapping.html'),
  }),
  mappings: t({
    id: 'spring-method-mappings',
    title: '@GetMapping, @PostMapping, @PutMapping, @PatchMapping, @DeleteMapping',
    source: 'framework',
    section: 'Mapping requests',
    summary:
      'Map one HTTP method (and an optional path below the class prefix) to a controller method. `{name}` in the path is a variable read with `@PathVariable`.',
    signatures: [
      '@GetMapping("/{id}")',
      '@PostMapping',
      '@PutMapping("/{id}")',
      '@PatchMapping("/{id}")',
      '@DeleteMapping("/{id}")',
    ],
    example: '@GetMapping("/{id}")\npublic Book one(@PathVariable long id) { ... }',
    docUrl: mvc('ann-requestmapping.html'),
  }),
  pathVariable: t({
    id: 'spring-path-variable',
    title: '@PathVariable',
    source: 'framework',
    section: 'Reading the request',
    summary:
      'Binds a `{name}` segment of the URL to a parameter (converted to its type: `long`, `String`, …). The parameter name must match the variable, or name it: `@PathVariable("id") long bookId`.',
    signatures: ['@PathVariable long id'],
    docUrl: mvc('ann-requestmapping.html#mvc-ann-requestmapping-uri-templates'),
  }),
  requestParam: t({
    id: 'spring-request-param',
    title: '@RequestParam',
    source: 'framework',
    section: 'Reading the request',
    summary:
      'Reads a query parameter (`?q=lamp`). Use `required = false` (or a `String` you check for `null`) when it is optional; parse numbers yourself when invalid values must give your own 400.',
    signatures: [
      '@RequestParam(required = false) String q',
      '@RequestParam(defaultValue = "1") int page',
    ],
    docUrl: mvc('ann-methods/requestparam.html'),
  }),
  requestBody: t({
    id: 'spring-request-body',
    title: '@RequestBody',
    source: 'framework',
    section: 'Reading the request',
    summary:
      'Reads the JSON body into an object (a record works well). Missing JSON properties become `null`. A body that is not valid JSON is answered with 400 by Spring before your method runs.',
    signatures: ['@RequestBody CreateBookRequest request'],
    example:
      '@PostMapping\npublic ResponseEntity<Book> add(@RequestBody CreateBookRequest request) { ... }',
    docUrl: mvc('ann-methods/requestbody.html'),
  }),
  responseEntity: t({
    id: 'spring-response-entity',
    title: 'ResponseEntity: status, headers and body',
    source: 'framework',
    section: 'Returning HTTP responses',
    summary:
      'Return a `ResponseEntity` to choose the status code and headers yourself. The static methods start a builder: `ok`, `notFound`, `badRequest`, `status(…)`, `created(uri)`. Finish with `.body(value)` or `.build()` (no body).',
    signatures: [
      'static ResponseEntity.BodyBuilder ok()',
      'static <T> ResponseEntity<T> ok(T body)',
      'static ResponseEntity.HeadersBuilder<?> notFound()',
      'static ResponseEntity.BodyBuilder badRequest()',
      'static ResponseEntity.BodyBuilder status(HttpStatusCode status)',
      '<T> ResponseEntity<T> body(T body)',
      '<T> ResponseEntity<T> build()',
    ],
    example:
      'return ResponseEntity.status(HttpStatus.ACCEPTED).body(job);\nreturn ResponseEntity.notFound().build();',
    docUrl: mvc('ann-methods/responseentity.html'),
  }),
  responseEntityOf: t({
    id: 'spring-response-entity-of',
    title: 'ResponseEntity.of(Optional)',
    source: 'framework',
    section: 'Returning HTTP responses',
    summary:
      '200 with the value when the `Optional` has one, 404 Not Found when it is empty: a one-line answer for "find by id".',
    signatures: ['static <T> ResponseEntity<T> of(Optional<T> body)'],
    example: 'return ResponseEntity.of(books.findById(id));',
    docUrl: javadoc('org.springframework.http.ResponseEntity'),
  }),
  created: t({
    id: 'spring-created',
    title: 'ResponseEntity.created(URI): 201 with Location',
    source: 'framework',
    section: 'Returning HTTP responses',
    summary:
      'Starts a 201 Created response whose `Location` header is the given URI (relative URIs are fine). It returns a `BodyBuilder`: add the created resource with `.body(…)`.',
    signatures: [
      'static ResponseEntity.BodyBuilder created(URI location)',
      'static URI URI.create(String str)',
    ],
    example:
      'URI location = URI.create("/api/books/" + book.id());\nreturn ResponseEntity.created(location).body(book);',
    docUrl: javadoc('org.springframework.http.ResponseEntity'),
  }),
  httpStatus: t({
    id: 'spring-http-status',
    title: 'HttpStatus',
    source: 'framework',
    section: 'Returning HTTP responses',
    summary:
      'Named status codes for `ResponseEntity.status(…)` and `@ResponseStatus`: `HttpStatus.CREATED`, `BAD_REQUEST`, `NOT_FOUND`, `CONFLICT`, ….',
    signatures: ['HttpStatus.CONFLICT', 'HttpStatus.UNPROCESSABLE_ENTITY'],
    docUrl: javadoc('org.springframework.http.HttpStatus'),
  }),
  errorBody: t({
    id: 'spring-json-error-body',
    title: 'Error bodies with Map.of',
    source: 'language',
    section: 'Returning HTTP responses',
    summary:
      'A `Map` is written as a JSON object, so nested maps and lists build any error shape: `Map.of("errors", Map.of("title", List.of("Required.")))` → `{"errors":{"title":["Required."]}}`. `Map.of` keeps no order and rejects `null`; use a `LinkedHashMap` to keep insertion order.',
    signatures: [
      'static <K, V> Map<K, V> Map.of(K k1, V v1, …)',
      'static <E> List<E> List.of(E… elements)',
    ],
    docUrl: jdk('java.util.Map'),
  }),
  exceptionHandler: t({
    id: 'spring-exception-handler',
    title: '@RestControllerAdvice and @ExceptionHandler',
    source: 'framework',
    section: 'Errors',
    summary:
      'A `@RestControllerAdvice` class handles exceptions thrown by every controller. Each `@ExceptionHandler(SomeException.class)` method turns one exception type (and its subclasses) into a response; the most specific handler wins.',
    signatures: [
      '@RestControllerAdvice',
      '@ExceptionHandler(NotFoundException.class)',
      'ResponseEntity<Object> handle(NotFoundException e)',
    ],
    example:
      '@ExceptionHandler(BookMissingException.class)\npublic ResponseEntity<Map<String, Object>> missing(BookMissingException e) {\n    return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "not_found"));\n}',
    docUrl: mvc('ann-exceptionhandler.html'),
  }),
  constructorInjection: t({
    id: 'spring-constructor-injection',
    title: 'Constructor injection',
    source: 'framework',
    section: 'Dependency injection',
    summary:
      'Spring creates beans (`@Service`, `@Component`, `@Repository`, `@Bean` methods) and passes them to constructors. A class with one constructor needs no `@Autowired`. Beans are singletons unless another scope is set.',
    signatures: ['@Service', '@Component', 'public BookService(BookRepository repository)'],
    docUrl: `${SPRING}/reference/core/beans/dependencies/factory-collaborators.html`,
  }),
  primaryQualifier: t({
    id: 'spring-primary-qualifier',
    title: '@Primary and @Qualifier',
    source: 'framework',
    section: 'Dependency injection',
    summary:
      'When several beans implement one interface, injection is ambiguous. `@Primary` marks the default one; `@Qualifier("name")` on the injection point picks a specific bean.',
    signatures: ['@Primary', '@Qualifier("name")'],
    docUrl: `${SPRING}/reference/core/beans/annotation-config/autowired-primary.html`,
  }),
  scopes: t({
    id: 'spring-scopes',
    title: 'Bean scopes and ObjectProvider',
    source: 'framework',
    section: 'Dependency injection',
    summary:
      '`@Scope(ConfigurableBeanFactory.SCOPE_PROTOTYPE)` makes a new instance per injection point, not per use: a singleton that keeps one prototype keeps it forever. Inject `ObjectProvider<T>` and call `getObject()` when you need a fresh one each time.',
    signatures: ['@Scope(ConfigurableBeanFactory.SCOPE_PROTOTYPE)', 'T ObjectProvider.getObject()'],
    docUrl: `${SPRING}/reference/core/beans/factory-scopes.html`,
  }),
  interceptor: t({
    id: 'spring-handler-interceptor',
    title: 'HandlerInterceptor',
    source: 'framework',
    section: 'Requests before the controller',
    summary:
      '`preHandle` runs before the controller method. Return `true` to continue; to stop, write the response (status, headers, body) and return `false`. Request attributes (`request.setAttribute`) pass values on to `@RequestAttribute` parameters.',
    signatures: [
      'boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)',
      'void HttpServletResponse.setStatus(int sc)',
      'void HttpServletResponse.setHeader(String name, String value)',
      'String HttpServletRequest.getHeader(String name)',
    ],
    docUrl: `${SPRING}/reference/web/webmvc/mvc-servlet/handlermapping-interceptor.html`,
  }),
  optional: t({
    id: 'java-optional',
    title: 'Optional',
    source: 'language',
    section: 'Java',
    summary:
      'A value that may be absent. `isPresent()` / `isEmpty()` test it, `get()` or `orElseThrow()` read it, `orElse(x)` gives a default, `map(f)` transforms it when present.',
    signatures: [
      'boolean isPresent()',
      'boolean isEmpty()',
      'T orElseThrow()',
      'T orElse(T other)',
      '<U> Optional<U> map(Function<? super T, ? extends U> mapper)',
    ],
    docUrl: jdk('java.util.Optional'),
  }),
  strings: t({
    id: 'java-strings',
    title: 'Normalizing strings',
    source: 'language',
    section: 'Java',
    summary:
      '`trim()` removes surrounding whitespace; `toLowerCase(Locale.ROOT)` lower-cases the same way in every locale; `isEmpty()` / `isBlank()` test for no characters / only whitespace. Check for `null` first: calling a method on `null` throws.',
    signatures: [
      'String trim()',
      'String toLowerCase(Locale locale)',
      'boolean isEmpty()',
      'boolean isBlank()',
      'int length()',
      'boolean equalsIgnoreCase(String other)',
    ],
    example: 'String title = raw == null ? "" : raw.trim();',
    docUrl: jdk('java.lang.String'),
  }),
  maps: t({
    id: 'java-collecting-errors',
    title: 'Collecting errors in a Map',
    source: 'language',
    section: 'Java',
    summary:
      'Keep one entry per invalid field: `errors.put("title", List.of("Title is required."))`. A `LinkedHashMap` keeps insertion order; `isEmpty()` tells whether anything was wrong.',
    signatures: ['V put(K key, V value)', 'boolean isEmpty()', 'boolean containsKey(Object key)'],
    docUrl: jdk('java.util.LinkedHashMap'),
  }),
  switchPatterns: t({
    id: 'java-switch-patterns',
    title: 'switch on a sealed result',
    source: 'language',
    section: 'Java',
    summary:
      'A `switch` expression can match each implementation of a sealed interface and bind it to a variable; the compiler checks every case is covered.',
    example:
      'return switch (result) {\n    case Loaded loaded -> use(loaded.value());\n    case Missing missing -> fallback();\n};',
    docUrl: 'https://openjdk.org/jeps/441',
  }),
  bigDecimal: t({
    id: 'java-big-decimal',
    title: 'BigDecimal for money',
    source: 'language',
    section: 'Java',
    summary:
      'Exact decimal arithmetic: `add`, `subtract`, `multiply`, then `setScale(2, RoundingMode.HALF_UP)` to round to cents. Compare with `compareTo`, not `equals` (which also compares the scale).',
    signatures: [
      'BigDecimal multiply(BigDecimal multiplicand)',
      'BigDecimal setScale(int newScale, RoundingMode roundingMode)',
      'int compareTo(BigDecimal val)',
      'static BigDecimal valueOf(long val)',
    ],
    docUrl: jdk('java.math.BigDecimal'),
  }),
  streams: t({
    id: 'java-streams',
    title: 'Streams: filter, sort, page',
    source: 'language',
    section: 'Java',
    summary:
      '`list.stream().filter(...).sorted(comparator).skip(n).limit(size).toList()` filters, orders and pages a list without changing it. `Comparator.comparing(Book::title)` builds a comparator; `.thenComparing(...)` breaks ties; `.reversed()` flips it.',
    signatures: [
      'Stream<T> filter(Predicate<? super T> predicate)',
      'Stream<T> sorted(Comparator<? super T> comparator)',
      'Stream<T> skip(long n)',
      'Stream<T> limit(long maxSize)',
      'List<T> toList()',
    ],
    docUrl:
      'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/stream/Stream.html',
  }),
} as const;
