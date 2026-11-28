import type {
  WebChallengeSource,
  WebImplementationGuide,
  WebReferenceTopic,
  WebTask,
  WebTest,
} from '@pracstack/content-model';
import {
  challengeDir,
  http,
  implementation,
  json,
  readMutants,
  test,
  type Mutant,
} from '../helpers';
import { ASPNET_TOPICS } from '../references/aspnetcore';
import { DJANGO_TOPICS } from '../references/django';
import { HTTP_TOPICS } from '../references/http';
import { SPRING_TOPICS } from '../references/spring-boot';

/**
 * Product Search API: a read-only catalog searched with optional query
 * parameters. One HTTP contract, three framework implementations.
 */
const dir = challengeDir(import.meta.url);

/** Task test of the price parsing, through a test-only probe endpoint (<framework>/probes). */
const PARSE_PRICE_TASK_TEST: WebTest = test(
  'task-parse-price',
  'task',
  'Reading a price parameter accepts a trimmed number, ignores a blank value and rejects text and negatives',
  [
    http.post(
      '/__probe/parse-price',
      { name: 'minPrice', raw: ' 15.00 ' },
      { status: 200, json: [json.equals('price', 15), json.equals('errors', {})] },
    ),
    http.post(
      '/__probe/parse-price',
      { name: 'minPrice', raw: '   ' },
      { status: 200, json: [json.equals('price', null), json.equals('errors', {})] },
    ),
    http.post(
      '/__probe/parse-price',
      { name: 'maxPrice', raw: 'ten' },
      { status: 200, json: [json.equals('price', null), json.exists('errors.maxPrice')] },
    ),
    http.post(
      '/__probe/parse-price',
      { name: 'minPrice', raw: '-1' },
      { status: 200, json: [json.equals('price', null), json.exists('errors.minPrice')] },
    ),
  ],
);

/**
 * Task tests of the service-based implementations (Spring Boot, ASP.NET Core):
 * they call ProductSearchService through probe endpoints, so price parsing, the
 * range check and filtering can each be checked before the controller passes
 * the query parameters on.
 */
const SERVICE_TASK_TESTS: readonly WebTest[] = [
  PARSE_PRICE_TASK_TEST,
  test(
    'task-validate-range',
    'task',
    'search(…) is Invalid when minPrice is above maxPrice or a price is not a number',
    [
      http.post(
        '/__probe/search',
        { minPrice: '60', maxPrice: '20' },
        { status: 200, json: [json.equals('result', 'invalid'), json.exists('errors.maxPrice')] },
      ),
      http.post(
        '/__probe/search',
        { minPrice: 'abc' },
        { status: 200, json: [json.equals('result', 'invalid'), json.exists('errors.minPrice')] },
      ),
    ],
  ),
  test(
    'task-filter-catalog',
    'task',
    'search(…) filters by name, exact category and price, in id order',
    [
      http.post(
        '/__probe/search',
        { q: '  BOTTLE ' },
        { status: 200, json: [json.equals('result', 'found'), json.equals('ids', [14])] },
      ),
      http.post(
        '/__probe/search',
        { category: 'Outdoor', maxPrice: '20' },
        { status: 200, json: [json.equals('ids', [14, 15])] },
      ),
      http.post(
        '/__probe/search',
        { category: 'outdoor' },
        { status: 200, json: [json.equals('ids', [])] },
      ),
    ],
  ),
];

/** Task tests of the Django implementation: price parsing through a probe, the range check over HTTP. */
const DJANGO_TASK_TESTS: readonly WebTest[] = [
  PARSE_PRICE_TASK_TEST,
  test(
    'task-validate-range',
    'task',
    'A minPrice above maxPrice returns HTTP 400 with an error for maxPrice',
    [
      http.get('/api/products?minPrice=60&maxPrice=20', {
        status: 400,
        json: [json.exists('errors.maxPrice')],
      }),
    ],
  ),
];

const HTTP_REFERENCES: readonly WebReferenceTopic[] = [
  HTTP_TOPICS.ok,
  HTTP_TOPICS.badRequest,
  HTTP_TOPICS.notFound,
];

/** `length` and the ids, in order, of a product list. */
const ids = (...expected: number[]) => [
  json.equals('length', expected.length),
  ...expected.map((id, i) => json.equals(`${i}.id`, id)),
];

export const source: WebChallengeSource = {
  challenge: {
    id: 'product-search-api',
    version: 2,
    title: 'Product Search API',
    summary:
      'Add search to a product catalog: optional query parameters for name, category and price range, validated input and predictable results.',
    difficulty: 'easy',
    category: 'rest-apis',
    estimatedMinutes: 30,
    access: 'free',
    competencies: ['rest-apis', 'query-parameters', 'input-validation'],
    prerequisiteSkills: [],
    objectives: [
      'Read optional query parameters and treat missing or blank ones as "no filter".',
      'Combine several filters so a product must match all of them.',
      'Validate numeric query parameters and report every invalid one with 400.',
      'Return deterministic results: the same request always gives the same list in the same order.',
    ],
    learning: {
      primary: [
        'Reading optional query parameters as text and passing them on.',
        'Treating missing or blank parameters as "no filter", and combining filters.',
        'Validating price parameters (negative, min greater than max) and reporting every invalid one at once.',
        'Answering 200 with the matches, 400 with the errors, and 404 for an unknown product.',
      ],
      supporting: [
        'Case-insensitive and exact text comparison.',
        'Comparing exact decimal values (no floating point).',
        'Filtering a list (streams, LINQ, QuerySets).',
      ],
      provided: [
        'Project setup, startup and URL configuration.',
        'The read-only catalog of fifteen products, the product model and its JSON form.',
        'The number format of price parameters (DecimalText / parse_decimal): the assignment is not about regular expressions.',
        'Trimming a parameter and treating a blank one as missing (clean / Clean).',
        'The result type of the search operation (Spring Boot, ASP.NET Core).',
      ],
      extensions: [
        'Sorting options and pagination are a separate challenge (Pagination and Sorting).',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'An online store shows its catalog on a search page. The catalog service already lists all fifteen products, but the search page needs to narrow the list by name, category and price. Your job is to add the search parameters and the single-product endpoint. The catalog is read-only: nothing in this challenge creates or changes products.',
      },
      {
        kind: 'paragraph',
        text: 'A product is returned as `{ "id", "name", "category", "price", "inStock" }`. `price` is a JSON number with at most two decimal places, for example `19.99`. The categories are `Electronics`, `Office`, `Kitchen` and `Outdoor`.',
      },
      { kind: 'heading', text: 'Requirements' },
      {
        kind: 'list',
        items: [
          '`GET /api/products` returns 200 with an array of the products that match every given filter, ordered by id. No match is an empty array, not an error.',
          'All four query parameters are optional. Leading and trailing spaces are ignored, and a parameter that is missing or blank (for example `?q=`) means no filter.',
          '`q`: the product name contains this text, ignoring upper and lower case (`lamp` matches `Desk Lamp`).',
          '`category`: the category is exactly this value, including case (`kitchen` matches nothing).',
          '`minPrice` and `maxPrice`: the price is at least `minPrice` and at most `maxPrice` (both bounds are inclusive).',
          'A price parameter must be a decimal number: an optional minus sign, digits, and optionally a dot followed by digits (`20`, `19.99`). Anything else returns 400. A negative price returns 400. When both are valid and `minPrice` is greater than `maxPrice`, return 400 with the error under `maxPrice`.',
          'Errors use the format `{ "errors": { "<parameter>": ["message", ...] } }` and list every invalid parameter (`minPrice`, `maxPrice`) at once.',
          '`GET /api/products/{id}` returns 200 with the product, or 404 when there is none.',
        ],
      },
      { kind: 'heading', text: 'What is provided' },
      {
        kind: 'paragraph',
        text: 'You only write code inside the highlighted editable regions of the assignment files. The number format of prices is provided (`DecimalText` / `parse_decimal`: it returns the exact decimal value, or nothing when the text is not a decimal number), and so is `clean` (trims a value; a missing or blank value counts as missing). You decide what is invalid beyond the format (negative prices, a range that is upside down) and how to filter. The Tasks tab lists each step with hints; the Reference tab explains the APIs.',
      },
      { kind: 'heading', text: 'Validation contract' },
      {
        kind: 'list',
        items: [
          'Only `minPrice` and `maxPrice` can be invalid; `q` and `category` are never errors (an unknown category matches nothing).',
          'Order of checks per price: missing or blank → no filter; not a decimal number → "must be a number"; negative → "must not be negative".',
          'Only when both prices are valid: `minPrice` greater than `maxPrice` adds an error under `maxPrice`. Equal values are allowed.',
          'Report every invalid parameter together in one 400 response, as `{ "errors": { "<parameter>": ["message", ...] } }`; the wording is up to you. Invalid input never returns a filtered list.',
          'Read the price parameters as text: let the framework convert them and it would answer its own 400 (or ignore the value) instead of yours.',
        ],
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance. Visible tests show their requests and expectations; hidden tests check edge cases and report only their category. JSON is compared by value: property order does not matter, and `89.00` equals `89`.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/products',
        summary: 'All products, ordered by id.',
        responses: ['200 OK with an array of products'],
      },
      {
        method: 'GET',
        path: '/api/products?q=lamp',
        summary: 'Products whose name contains "lamp", ignoring case.',
        responses: ['200 OK with an array of products'],
      },
      {
        method: 'GET',
        path: '/api/products?category=Electronics&minPrice=20&maxPrice=50',
        summary: 'Combine filters: a product must match all of them.',
        responses: [
          '200 OK with an array of products',
          '400 Bad Request with { "errors": { ... } }',
        ],
      },
      {
        method: 'GET',
        path: '/api/products/7',
        summary: 'One product.',
        responses: ['200 OK with the product', '404 Not Found'],
      },
    ],
    hints: [
      'Read every parameter as text first, so you decide what counts as invalid instead of the framework.',
      'Validate both prices before you filter, collect the messages in a dictionary or map keyed by parameter name, and return them all at once.',
      'Start from the full list and apply one filter per given parameter; skip a filter when its parameter is missing or blank.',
      'Compare prices as decimals, not floating-point numbers, so `19.99` is exactly `19.99`.',
    ],
    visibleTests: [
      test(
        'lists-all-products',
        'reading',
        'Listing products without parameters returns HTTP 200 with all fifteen, ordered by id',
        [
          http.get('/api/products', {
            status: 200,
            json: [
              json.type('', 'array'),
              json.equals('length', 15),
              json.equals('0.id', 1),
              json.contains('', {
                id: 1,
                name: 'Wireless Mouse',
                category: 'Electronics',
                price: 24.99,
                inStock: true,
              }),
            ],
          }),
        ],
      ),
      test(
        'searches-by-name',
        'search',
        'Searching with q=lamp returns the products whose name contains "lamp"',
        [
          http.get('/api/products?q=lamp', {
            status: 200,
            json: [
              ...ids(5, 15),
              json.contains('', { id: 5, name: 'Desk Lamp' }),
              json.contains('', { id: 15, name: 'Lamp Oil Refill' }),
            ],
          }),
        ],
      ),
      test(
        'filters-by-category-and-price',
        'search',
        'Combining category and maxPrice returns only the products that match both',
        [
          http.get('/api/products?category=Electronics&maxPrice=50', {
            status: 200,
            json: ids(1, 3),
          }),
        ],
      ),
      test('gets-one-product', 'reading', 'Reading product 7 returns HTTP 200 with that product', [
        http.get('/api/products/7', {
          status: 200,
          json: [
            json.equals('id', 7),
            json.equals('name', 'Standing Desk Mat'),
            json.equals('category', 'Office'),
            json.equals('price', 19.99),
            json.equals('inStock', true),
          ],
        }),
      ]),
      test('unknown-product', 'not-found', 'Reading an unknown product returns HTTP 404', [
        http.get('/api/products/999', { status: 404 }),
      ]),
      test(
        'rejects-invalid-price',
        'validation',
        'A minPrice that is not a number returns HTTP 400 with an error under minPrice only',
        [
          http.get('/api/products?minPrice=cheap', {
            status: 400,
            json: [json.exists('errors.minPrice'), json.absent('errors.maxPrice')],
          }),
        ],
      ),
    ],
  },
  hiddenTests: [
    test('name-search-ignores-case', 'search', 'matches names regardless of case', [
      http.get('/api/products?q=LAMP', { status: 200, json: ids(5, 15) }),
      http.get('/api/products?q=sKiLLeT', { status: 200, json: ids(10) }),
      http.get('/api/products?q=zzz', { status: 200, json: [json.equals('length', 0)] }),
    ]),
    test('category-is-exact', 'search', 'matches the category exactly, including case', [
      http.get('/api/products?category=Kitchen', { status: 200, json: ids(9, 10, 11) }),
      http.get('/api/products?category=kitchen', {
        status: 200,
        json: [json.equals('length', 0)],
      }),
      http.get('/api/products?category=Kitch', { status: 200, json: [json.equals('length', 0)] }),
    ]),
    test('price-bounds-inclusive', 'search', 'includes products priced exactly at a bound', [
      http.get('/api/products?minPrice=19.99&maxPrice=19.99', {
        status: 200,
        json: ids(7, 11),
      }),
      http.get('/api/products?minPrice=199.99', { status: 200, json: ids(4, 6) }),
      http.get('/api/products?maxPrice=12.50', { status: 200, json: ids(8, 15) }),
    ]),
    test('combined-filters', 'search', 'requires every filter to match', [
      http.get('/api/products?q=desk&category=Office', { status: 200, json: ids(5, 7) }),
      http.get('/api/products?q=e&category=Outdoor&minPrice=15&maxPrice=30', {
        status: 200,
        json: ids(12, 14),
      }),
      http.get('/api/products?minPrice=100', { status: 200, json: ids(4, 6, 13) }),
    ]),
    test(
      'blank-parameters-ignored',
      'edge-cases',
      'treats blank parameters as missing and trims values',
      [
        http.get('/api/products?q=&category=&minPrice=&maxPrice=', {
          status: 200,
          json: [json.equals('length', 15)],
        }),
        http.get('/api/products?q=%20desk%20&category=%20Office%20', {
          status: 200,
          json: ids(5, 7),
        }),
        http.get('/api/products?minPrice=%2089%20&maxPrice=89', { status: 200, json: ids(2) }),
      ],
    ),
    test('price-values', 'edge-cases', 'returns prices as numbers with their exact value', [
      http.get('/api/products/8', {
        status: 200,
        json: [json.equals('price', 12.5), json.equals('inStock', true)],
      }),
      http.get('/api/products/2', { status: 200, json: [json.equals('price', 89)] }),
      http.get('/api/products/3', {
        status: 200,
        json: [json.equals('price', 39.5), json.equals('inStock', false)],
      }),
    ]),
    test('negative-prices', 'validation', 'rejects negative prices', [
      http.get('/api/products?maxPrice=-5', {
        status: 400,
        json: [json.exists('errors.maxPrice'), json.absent('errors.minPrice')],
      }),
      http.get('/api/products?minPrice=-0.01', {
        status: 400,
        json: [json.exists('errors.minPrice')],
      }),
    ]),
    test('not-a-number', 'validation', 'rejects malformed numbers and reports every one', [
      http.get('/api/products?minPrice=12abc', {
        status: 400,
        json: [json.exists('errors.minPrice')],
      }),
      http.get('/api/products?maxPrice=1.2.3', {
        status: 400,
        json: [json.exists('errors.maxPrice')],
      }),
      http.get('/api/products?minPrice=five&maxPrice=ten', {
        status: 400,
        json: [json.exists('errors.minPrice'), json.exists('errors.maxPrice')],
      }),
    ]),
    test('min-greater-than-max', 'validation', 'rejects a price range that is upside down', [
      http.get('/api/products?minPrice=50&maxPrice=20', {
        status: 400,
        json: [json.exists('errors.maxPrice')],
      }),
      http.get('/api/products?minPrice=20&maxPrice=50', {
        status: 200,
        json: ids(1, 3, 5, 10, 12),
      }),
    ]),
    test('more-not-found', 'not-found', 'answers 404 for ids that do not exist', [
      http.get('/api/products/0', { status: 404 }),
      http.get('/api/products/16', { status: 404 }),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'aspnetcore',
      status: 'available',
      runtime: '.NET 10 · ASP.NET Core 10 (controllers)',
      database: 'in-memory',
      editable: ['Controllers/ProductsController.cs', 'Services/ProductSearchService.cs'],
      configuration: ['ProductCatalog.csproj', 'Program.cs'],
      entryFile: 'Controllers/ProductsController.cs',
      taskTests: SERVICE_TASK_TESTS,
      guide: serviceGuide('csharp', {
        controller: 'Controllers/ProductsController.cs',
        service: 'Services/ProductSearchService.cs',
        references: [
          ASPNET_TOPICS.routing,
          ASPNET_TOPICS.binding,
          ASPNET_TOPICS.results,
          ASPNET_TOPICS.anonymousBodies,
          ASPNET_TOPICS.switchExpression,
          ASPNET_TOPICS.linq,
          ASPNET_TOPICS.dictionary,
          ASPNET_TOPICS.decimal,
          ASPNET_TOPICS.strings,
          ...[
            {
              id: 'project-decimal-text',
              title: 'DecimalText.TryParse (provided)',
              source: 'project' as const,
              section: 'Project code',
              summary:
                'The number format of price parameters: an optional minus sign, digits, and optionally a dot and digits (`20`, `19.99`, `-5`). Returns `true` with the exact `decimal` (invariant culture), or `false` when the text is not in that format.',
              signatures: ['static bool DecimalText.TryParse(string? text, out decimal value)'],
            },
            {
              id: 'project-clean',
              title: 'Clean (provided)',
              source: 'project' as const,
              section: 'Project code',
              summary:
                'Trims a parameter value; a missing or blank value becomes `null`, meaning "no filter".',
              signatures: ['static string? Clean(string? value)'],
            },
            {
              id: 'project-search-result',
              title: 'SearchResult and the product repository (provided)',
              source: 'project' as const,
              section: 'Project code',
              summary:
                '`Search` returns `Found(Products)` or `Invalid(Errors)`. `repository.All()` gives every product ordered by id; `Product.Price` is a `decimal`.',
              signatures: [
                'record SearchResult.Found(IReadOnlyList<Product> Products)',
                'record SearchResult.Invalid(IDictionary<string, string[]> Errors)',
                'IReadOnlyList<Product> IProductRepository.All()',
              ],
            },
          ],
          ...HTTP_REFERENCES,
        ],
      }),
    }),
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 (Spring MVC)',
      database: 'in-memory',
      editable: [
        'src/main/java/com/pracstack/products/web/ProductController.java',
        'src/main/java/com/pracstack/products/service/ProductSearchService.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/products/ProductApplication.java',
      ],
      entryFile: 'src/main/java/com/pracstack/products/web/ProductController.java',
      taskTests: SERVICE_TASK_TESTS,
      spring: { mainClass: 'com.pracstack.products.ProductApplication', librarySet: 'core' },
      guide: serviceGuide('java', {
        controller: 'src/main/java/com/pracstack/products/web/ProductController.java',
        service: 'src/main/java/com/pracstack/products/service/ProductSearchService.java',
        references: [
          SPRING_TOPICS.mappings,
          SPRING_TOPICS.requestParam,
          SPRING_TOPICS.pathVariable,
          SPRING_TOPICS.responseEntity,
          SPRING_TOPICS.responseEntityOf,
          SPRING_TOPICS.errorBody,
          SPRING_TOPICS.switchPatterns,
          SPRING_TOPICS.streams,
          SPRING_TOPICS.bigDecimal,
          SPRING_TOPICS.strings,
          SPRING_TOPICS.maps,
          ...[
            {
              id: 'project-decimal-text',
              title: 'DecimalText.parse (provided)',
              source: 'project' as const,
              section: 'Project code',
              summary:
                'The number format of price parameters: an optional minus sign, digits, and optionally a dot and digits (`20`, `19.99`, `-5`). Returns the exact `BigDecimal`, or `null` when the text is not in that format.',
              signatures: ['static BigDecimal DecimalText.parse(String text)'],
            },
            {
              id: 'project-clean',
              title: 'clean (provided)',
              source: 'project' as const,
              section: 'Project code',
              summary:
                'Trims a parameter value; a missing or blank value becomes `null`, meaning "no filter".',
              signatures: ['static String clean(String value)'],
            },
            {
              id: 'project-search-result',
              title: 'SearchResult and the product repository (provided)',
              source: 'project' as const,
              section: 'Project code',
              summary:
                '`search` returns `Found(products)` or `Invalid(errors)`. `repository.findAll()` gives every product ordered by id; `Product.price()` is a `BigDecimal`.',
              signatures: [
                'record SearchResult.Found(List<Product> products)',
                'record SearchResult.Invalid(Map<String, List<String>> errors)',
                'List<Product> ProductRepository.findAll()',
              ],
            },
          ],
          ...HTTP_REFERENCES,
        ],
      }),
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'sqlite',
      editable: ['products/views.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'products/__init__.py',
        'products/apps.py',
        'products/urls.py',
        'products/migrations/__init__.py',
        'products/migrations/0001_initial.py',
        'fixtures/seed.json',
      ],
      entryFile: 'products/views.py',
      taskTests: DJANGO_TASK_TESTS,
      guide: {
        modes: ['guided', 'interview'],
        tasks: [
          {
            id: 'parse-price',
            title: 'Read a price parameter',
            description:
              'Implement `parse_price(name, raw, errors)`: no value for a missing or blank parameter, an error for text that is not a decimal number or a negative price, otherwise the `Decimal`.',
            file: 'products/views.py',
            region: 'parse-price',
            acceptance: [
              '`None`, `""` and `"  "` give `None` and no error; `" 89 "` gives `Decimal("89")`.',
              '`"cheap"`, `"12abc"`, `"1.2.3"` add an error under `name`; so do `"-5"` and `"-0.01"`.',
            ],
            concepts: ['Validating query parameters', 'Exact decimals'],
            hints: [
              'Three outcomes: nothing to filter on, an invalid value (record why), or a valid price. Check the format before the sign.',
              'The provided `clean(raw)` trims and turns blank into `None`; `parse_decimal(text)` returns a `Decimal` or `None` for text that is not a number. Record an error with `errors[name] = ["message"]`.',
              '`text = clean(raw)`; if it is `None` return `None`; `value = parse_decimal(text)`; if `value is None` add "must be a number" and return `None`; if `value < 0` add "must not be negative" and return `None`; else return `value`.',
            ],
            references: ['project-parse-decimal', 'python-decimal', 'http-400'],
            verifiedBy: ['task-parse-price', 'hidden:validation'],
          },
          {
            id: 'validate-range',
            title: 'Validate the price range',
            description:
              'In `ProductListView.get`, read both prices with `parse_price`, add an error under `maxPrice` when both are valid and `minPrice` is greater, and answer 400 with every error.',
            file: 'products/views.py',
            region: 'search',
            acceptance: [
              '`?minPrice=five&maxPrice=ten` reports both parameters in one 400.',
              '`?minPrice=50&maxPrice=20` is 400 under `maxPrice`; `?minPrice=20&maxPrice=50` is 200.',
            ],
            concepts: ['Collecting errors', 'Cross-parameter rules', '400 Bad Request'],
            hints: [
              'Validate everything before filtering, and only compare the two prices when both are valid.',
              '`request.query_params.get("minPrice")` reads a parameter (or `None`); one `errors = {}` dictionary is shared by both `parse_price` calls.',
              'After both calls: `if min_price is not None and max_price is not None and min_price > max_price: errors["maxPrice"] = [...]`, then `if errors: return Response({"errors": errors}, status=status.HTTP_400_BAD_REQUEST)`.',
            ],
            references: ['drf-api-view', 'drf-response', 'http-400'],
            verifiedBy: ['task-validate-range', 'rejects-invalid-price', 'hidden:validation'],
            // The range check reads the prices with parse_price.
            requires: ['parse-price'],
          },
          {
            id: 'filter-catalog',
            title: 'Filter the catalog',
            description:
              'Return only the products that match every given filter, ordered by id: `q` (name contains, ignoring case), `category` (exact), and the inclusive price bounds.',
            file: 'products/views.py',
            region: 'search',
            acceptance: [
              '`?q=LAMP` and `?q=lamp` both return products 5 and 15; `?category=kitchen` returns nothing.',
              '`?minPrice=19.99&maxPrice=19.99` returns products 7 and 11 (bounds included).',
              'Blank parameters (`?q=&category=`) are ignored; values are trimmed.',
            ],
            concepts: ['Optional filters', 'QuerySet lookups', 'Deterministic order'],
            hints: [
              'Start from all products and add one filter per parameter that has a value.',
              '`clean(params.get("q"))`; lookups `name__icontains`, `category=`, `price__gte`, `price__lte`; `order_by("id")`; `ProductSerializer(products, many=True).data`.',
              '`products = Product.objects.all()`, then `if text is not None: products = products.filter(name__icontains=text)` and the same shape for the others, then return the serialized list ordered by id.',
            ],
            references: ['django-querysets', 'project-parse-decimal', 'drf-response'],
            verifiedBy: [
              'lists-all-products',
              'searches-by-name',
              'filters-by-category-and-price',
              'hidden:search',
              'hidden:edge-cases',
            ],
            // Filtering by price reads the prices with parse_price.
            requires: ['parse-price'],
          },
          {
            id: 'read-one',
            title: 'Read one product',
            description:
              'Implement `ProductDetailView.get`: 200 with the product, or 404 when there is none.',
            file: 'products/views.py',
            region: 'get-by-id',
            acceptance: [
              '`/api/products/7` returns the Standing Desk Mat; `/api/products/0` and `/16` return 404.',
            ],
            concepts: ['Lookup by primary key', '404 Not Found'],
            hints: [
              'Look the product up by its primary key; when there is none, answer 404.',
              '`Product.objects.filter(pk=pk).first()` returns the product or `None`; `ProductSerializer(product).data` serializes it.',
              '`if product is None: return Response(status=status.HTTP_404_NOT_FOUND)`, otherwise `return Response(ProductSerializer(product).data)`.',
            ],
            references: ['django-querysets', 'drf-response', 'http-404'],
            verifiedBy: [
              'gets-one-product',
              'unknown-product',
              'hidden:not-found',
              'hidden:edge-cases',
            ],
          },
        ],
        references: [
          DJANGO_TOPICS.apiView,
          DJANGO_TOPICS.response,
          DJANGO_TOPICS.querysets,
          DJANGO_TOPICS.decimal,
          DJANGO_TOPICS.pythonStrings,
          {
            id: 'project-parse-decimal',
            title: 'parse_decimal and clean (provided)',
            source: 'project' as const,
            section: 'Project code',
            summary:
              'In `products/validation.py`. `clean(value)` trims a value and turns a missing or blank one into `None` ("no filter"). `parse_decimal(text)` returns the exact `Decimal` of a decimal number (optional minus, digits, optionally a dot and digits), or `None` for anything else.',
            signatures: [
              'def clean(value) -> str | None',
              'def parse_decimal(text) -> Decimal | None',
            ],
          },
          ...HTTP_REFERENCES,
        ],
      },
    }),
  ],
};

/** Tasks of the controller/service frameworks (Spring Boot and ASP.NET Core). */
function serviceGuide(
  language: 'java' | 'csharp',
  files: {
    readonly controller: string;
    readonly service: string;
    readonly references: readonly WebReferenceTopic[];
  },
): WebImplementationGuide {
  const java = language === 'java';
  return {
    modes: ['guided', 'interview'],
    references: files.references,
    tasks: [
      {
        id: 'read-params',
        title: 'Read the query parameters',
        description: java
          ? 'Make `GET /api/products` take the optional query parameters `q`, `category`, `minPrice` and `maxPrice` as text, pass them to `products.search(...)`, and answer 400 with `{ "errors": ... }` for `Invalid`.'
          : 'Make `GET /api/products` take the optional query parameters `q`, `category`, `minPrice` and `maxPrice` as text, pass them to `products.Search(...)`, and answer 400 with `{ "errors": ... }` for `Invalid`.',
        file: files.controller,
        region: 'search',
        acceptance: [
          'Every parameter is optional: `/api/products` still lists all products.',
          '`Found` → 200 with the list; `Invalid` → 400 with `{ "errors": { ... } }`.',
        ],
        concepts: java
          ? ['@RequestParam', 'ResponseEntity']
          : ['[FromQuery] binding', 'BadRequest'],
        hints: [
          'Take the prices as text, not numbers: then your service decides what is invalid, not the framework.',
          java
            ? '`@RequestParam(required = false) String minPrice` (one per parameter); `ResponseEntity.badRequest().body(Map.of("errors", invalid.errors()))`.'
            : '`[FromQuery] string? minPrice` (one per parameter); `BadRequest(new { errors = invalid.Errors })`.',
          java
            ? 'Add the four parameters to `search(...)`, call `products.search(q, category, minPrice, maxPrice)`, and replace the `internalServerError()` branch.'
            : 'Add the four parameters to `Search(...)`, call `products.Search(q, category, minPrice, maxPrice)`, and add a `SearchResult.Invalid invalid => BadRequest(...)` arm.',
        ],
        references: java
          ? [
              'spring-request-param',
              'spring-response-entity',
              'spring-json-error-body',
              'java-switch-patterns',
            ]
          : [
              'aspnet-model-binding',
              'aspnet-action-results',
              'aspnet-anonymous-bodies',
              'csharp-switch-expression',
            ],
        verifiedBy: [
          'lists-all-products',
          'searches-by-name',
          'filters-by-category-and-price',
          'rejects-invalid-price',
        ],
        // These tests go through the service's search.
        requires: ['parse-price', 'validate-range', 'filter-catalog'],
      },
      {
        id: 'parse-price',
        title: 'Read a price parameter',
        description: java
          ? 'Implement `parsePrice(name, raw, errors)`: `null` for a missing or blank parameter, an error for text that is not a decimal number or a negative price, otherwise the `BigDecimal`.'
          : 'Implement `ParsePrice(name, raw, errors)`: `null` for a missing or blank parameter, an error for text that is not a decimal number or a negative price, otherwise the `decimal`.',
        file: files.service,
        region: 'parse-price',
        acceptance: [
          'Missing, empty and blank values give no price and no error; `" 89 "` gives 89.',
          '`cheap`, `12abc`, `1.2.3` add an error under the parameter name; so do `-5` and `-0.01`.',
        ],
        concepts: ['Validating query parameters', 'Exact decimals'],
        hints: [
          'Three outcomes: nothing to filter on, an invalid value (record why), or a valid price. Check the format before the sign.',
          java
            ? 'The provided `clean(raw)` trims and turns blank into `null`; `DecimalText.parse(text)` returns a `BigDecimal` or `null`; `value.signum() < 0` tests for a negative; `errors.put(name, List.of("..."))`.'
            : 'The provided `Clean(raw)` trims and turns blank into `null`; `DecimalText.TryParse(text, out var value)` parses; `errors[name] = ["..."]`.',
          java
            ? '`String text = clean(raw); if (text == null) return null; BigDecimal value = DecimalText.parse(text); if (value == null) { errors.put(...); return null; }` then the same for a negative value.'
            : '`var text = Clean(raw); if (text is null) return null; if (!DecimalText.TryParse(text, out var value)) { errors[name] = [...]; return null; }` then the same for a negative value.',
        ],
        references: java
          ? ['project-decimal-text', 'project-clean', 'java-big-decimal', 'java-collecting-errors']
          : ['project-decimal-text', 'project-clean', 'csharp-decimal', 'csharp-collecting-errors'],
        verifiedBy: ['task-parse-price', 'hidden:validation'],
      },
      {
        id: 'validate-range',
        title: 'Validate the price range',
        description: java
          ? 'In `search`, read both prices with `parsePrice`, add an error under `maxPrice` when both are valid and `minPrice` is greater, and return `Invalid` with every error.'
          : 'In `Search`, read both prices with `ParsePrice`, add an error under `maxPrice` when both are valid and `minPrice` is greater, and return `Invalid` with every error.',
        file: files.service,
        region: 'search',
        acceptance: [
          '`?minPrice=five&maxPrice=ten` reports both parameters at once.',
          '`?minPrice=50&maxPrice=20` is invalid under `maxPrice`; `?minPrice=20&maxPrice=50` is fine.',
        ],
        concepts: ['Collecting errors', 'Cross-parameter rules'],
        hints: [
          'Validate everything before filtering, and only compare the two prices when both are valid.',
          java
            ? 'One `Map<String, List<String>> errors = new LinkedHashMap<>()` shared by both `parsePrice` calls; compare with `min.compareTo(max) > 0` (not `equals`).'
            : 'One `Dictionary<string, string[]> errors` shared by both `ParsePrice` calls; `decimal?` values compare with `>`.',
          java
            ? '`if (min != null && max != null && min.compareTo(max) > 0) errors.put("maxPrice", ...);` then `if (!errors.isEmpty()) return new SearchResult.Invalid(errors);`'
            : '`if (min is not null && max is not null && min > max) errors["maxPrice"] = [...];` then `if (errors.Count > 0) return new SearchResult.Invalid(errors);`',
        ],
        references: java
          ? ['java-big-decimal', 'java-collecting-errors', 'http-400']
          : ['csharp-decimal', 'csharp-collecting-errors', 'http-400'],
        verifiedBy: ['task-validate-range', 'hidden:validation'],
        // The range check reads the prices with parsePrice.
        requires: ['parse-price'],
      },
      {
        id: 'filter-catalog',
        title: 'Filter the catalog',
        description:
          'Return only the products that match every given filter, ordered by id: `q` (name contains, ignoring case), `category` (exact, including case) and the inclusive price bounds.',
        file: files.service,
        region: 'search',
        acceptance: [
          '`?q=LAMP` and `?q=lamp` both return products 5 and 15; `?category=kitchen` returns nothing.',
          '`?minPrice=19.99&maxPrice=19.99` returns products 7 and 11 (bounds included).',
          'Blank parameters (`?q=&category=`) are ignored; values are trimmed.',
        ],
        concepts: ['Optional filters', java ? 'Streams' : 'LINQ', 'Deterministic order'],
        hints: [
          'Start from all products and apply one filter per parameter that has a value; a product must pass all of them.',
          java
            ? '`repository.findAll().stream()`, `filter(...)`, `clean(q)`, `toLowerCase(Locale.ROOT)` and `contains` for the name, `equals` for the category, `compareTo` for prices; finish with `sorted(Comparator.comparingLong(Product::id)).toList()`.'
            : '`IEnumerable<Product> results = repository.All();`, `Where(...)`, `Clean(q)`, `Name.Contains(text, StringComparison.OrdinalIgnoreCase)`, `==` for the category, `>=` / `<=` for prices; finish with `OrderBy(p => p.Id).ToList()`.',
          java
            ? '`if (text != null) results = results.filter(p -> p.name().toLowerCase(Locale.ROOT).contains(needle));` and the same shape for the others, then `return new SearchResult.Found(...)`.'
            : '`if (text is not null) results = results.Where(p => p.Name.Contains(text, StringComparison.OrdinalIgnoreCase));` and the same shape for the others, then `return new SearchResult.Found(...)`.',
        ],
        references: java
          ? ['java-streams', 'java-strings', 'java-big-decimal', 'project-search-result']
          : ['csharp-linq', 'csharp-strings', 'project-search-result'],
        verifiedBy: ['task-filter-catalog', 'hidden:search', 'hidden:edge-cases'],
        // Filtering by price reads the prices with parsePrice.
        requires: ['parse-price'],
      },
      {
        id: 'read-one',
        title: 'Read one product',
        description: java
          ? 'Add a controller method for `GET /api/products/{id}`: 200 with the product, or 404.'
          : 'Add an action for `GET /api/products/{id}`: 200 with the product, or 404.',
        file: files.controller,
        region: 'get-by-id',
        acceptance: [
          '`/api/products/7` returns the Standing Desk Mat; `/api/products/0` and `/16` return 404.',
        ],
        concepts: java
          ? ['@GetMapping with a path variable', 'Optional']
          : ['[HttpGet] with a route parameter', 'ActionResult<T>'],
        hints: [
          'A route with a variable for the id, and two outcomes: found (200) or not (404).',
          java
            ? '`@GetMapping("/{id}")` with `@PathVariable long id`; `products.findById(id)` returns an `Optional<Product>`; `ResponseEntity.of(...)` maps it to 200 or 404.'
            : '`[HttpGet("{id:int}")]` on a method taking `int id`; `products.Find(id)` returns the product or `null`.',
          java
            ? '`public ResponseEntity<Product> getById(@PathVariable long id) { return ResponseEntity.of(...); }`'
            : '`public ActionResult<Product> GetById(int id) => products.Find(id) is { } p ? p : NotFound();`',
        ],
        references: java
          ? [
              'spring-method-mappings',
              'spring-path-variable',
              'spring-response-entity-of',
              'http-404',
            ]
          : ['aspnet-attribute-routing', 'aspnet-action-results', 'http-404'],
        verifiedBy: [
          'gets-one-product',
          'unknown-product',
          'hidden:not-found',
          'hidden:edge-cases',
        ],
      },
    ] satisfies WebTask[],
  };
}

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'aspnetcore'),
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
