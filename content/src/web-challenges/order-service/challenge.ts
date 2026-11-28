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
 * Implement an Order Service: validation with per-line errors, stock checks
 * across the whole order, exact decimal arithmetic, a discount rule with
 * half-up rounding, and all-or-nothing stock updates. Products 5, 7 and 8 have
 * small, dedicated stock levels so tests can check stock without depending on
 * each other: product 6 is used only by the visible order test, product 7 is
 * never ordered successfully, product 5 never has enough stock, and product 8
 * is used only by the same-product test.
 */
const dir = challengeDir(import.meta.url);

const HTTP_REFERENCES: readonly WebReferenceTopic[] = [
  HTTP_TOPICS.created,
  HTTP_TOPICS.badRequest,
  HTTP_TOPICS.notFound,
  HTTP_TOPICS.conflict,
];

const order = (customerId: string, lines: readonly [number, number][]) => ({
  customerId,
  lines: lines.map(([productId, quantity]) => ({ productId, quantity })),
});

/**
 * Task tests (all frameworks): they call one piece of the order code through
 * test-only probe endpoints (<framework>/probes): validation, the discount, and
 * placing an order, so each task can be checked before POST /api/orders is
 * written. They use the Cable Tie (2), Notebook (3) and USB-C Cable (1), whose
 * stock no other visible test checks, and product 5 only for a short order
 * that must not change it.
 */
const TASK_TESTS: readonly WebTest[] = [
  test(
    'task-validate-order',
    'task',
    'Validation reports customerId and per-line problems, and nothing for a valid order',
    [
      http.post(
        '/__probe/validate',
        order('', [
          [1, 2],
          [1, 0],
        ]),
        {
          status: 200,
          json: [
            json.exists('errors.customerId'),
            json.exists('errors.lines.1.quantity'),
            json.absent('errors.lines.0.quantity'),
          ],
        },
      ),
      http.post('/__probe/validate', order('C-9001', [[999999, 1]]), {
        status: 200,
        json: [json.exists('errors.lines.0.productId'), json.absent('errors.customerId')],
      }),
      http.post('/__probe/validate', order('C-9002', [[3, 1]]), {
        status: 200,
        json: [json.equals('errors', {})],
      }),
    ],
  ),
  test(
    'task-compute-discount',
    'task',
    'The discount is 10% rounded half-up to cents from 200.00, else 0',
    [
      http.post(
        '/__probe/discount',
        { subtotal: '219.98' },
        { status: 200, json: [json.equals('discount', 22)] },
      ),
      http.post(
        '/__probe/discount',
        { subtotal: '199.99' },
        { status: 200, json: [json.equals('discount', 0)] },
      ),
      http.post(
        '/__probe/discount',
        { subtotal: '200.05' },
        { status: 200, json: [json.equals('discount', 20.01)] },
      ),
    ],
  ),
  test(
    'task-check-stock',
    'task',
    'Placing an order needing more than the stock reports that product',
    [
      http.post('/__probe/place', order('C-9101', [[5, 4]]), {
        status: 200,
        json: [json.equals('result', 'insufficient-stock'), json.equals('productId', 5)],
      }),
    ],
  ),
  test(
    'task-compute-amounts',
    'task',
    'Placing an order computes line totals, subtotal, discount and total',
    [
      http.post(
        '/__probe/place',
        order('C-9201', [
          [3, 2],
          [1, 1],
        ]),
        {
          status: 200,
          json: [
            json.equals('result', 'created'),
            json.equals('order.lines.0.lineTotal', 100),
            json.equals('order.subtotal', 119.99),
            json.equals('order.discount', 0),
            json.equals('order.total', 119.99),
          ],
        },
      ),
      http.post('/__probe/place', order('C-9202', [[3, 4]]), {
        status: 200,
        json: [
          json.equals('order.subtotal', 200),
          json.equals('order.discount', 20),
          json.equals('order.total', 180),
        ],
      }),
    ],
  ),
  test(
    'task-store-order',
    'task',
    'A placed order lowers the stock; a short order changes nothing',
    [
      http.post('/__probe/place', order('C-9301', [[2, 7]]), {
        status: 200,
        json: [json.equals('result', 'created'), json.type('order.id', 'number')],
      }),
      http.get('/api/products/2', { status: 200, json: [json.equals('stock', 993)] }),
      http.post(
        '/__probe/place',
        order('C-9302', [
          [2, 5],
          [5, 4],
        ]),
        { status: 200, json: [json.equals('result', 'insufficient-stock')] },
      ),
      http.get('/api/products/2', { status: 200, json: [json.equals('stock', 993)] }),
    ],
  ),
];

export const source: WebChallengeSource = {
  challenge: {
    id: 'order-service',
    version: 2,
    title: 'Implement an Order Service',
    summary:
      'Take orders for an office-supplies shop: validate every line, check stock, compute exact totals with a volume discount, and update stock all or nothing.',
    difficulty: 'medium',
    category: 'business-logic',
    estimatedMinutes: 45,
    access: 'free',
    competencies: ['business-logic', 'rest-apis', 'input-validation'],
    prerequisiteSkills: [],
    learning: {
      primary: [
        'Validating an order with errors per field and per line, reported all at once.',
        'Checking stock for the whole order, with quantities of the same product added up.',
        'Exact money arithmetic: line totals, subtotal, a threshold discount rounded half-up, total.',
        'Changing stock all or nothing, as one atomic step.',
        'Answering 201 with Location, 400, 404 and 409 with the documented bodies.',
      ],
      supporting: [
        'Decimal types and explicit rounding modes.',
        'Locks or database transactions.',
        'Nested error objects (maps of lists, lists of maps).',
      ],
      provided: [
        'Project setup, dependencies and startup; the product catalog endpoints.',
        'The in-memory store (with its lock) or the database models, and the request, order and result types.',
        'JSON serialization of amounts as numbers with 2 decimal places.',
        'Answering 400 for a body that is not valid JSON (the framework does it).',
      ],
      extensions: [
        'Cancelling orders, payments and per-customer limits are not part of this assignment.',
      ],
    },
    objectives: [
      'Validate a nested request body and report errors per line.',
      'Compute money amounts with exact decimal arithmetic and an explicit rounding rule.',
      'Apply a business rule at its exact boundary.',
      'Change several records atomically: a failed order changes nothing.',
      'Choose between 400 (invalid input) and 409 (a valid request that conflicts with the current state).',
    ],
    instructions: [
      {
        kind: 'paragraph',
        text: 'An office-supplies shop is moving its order intake to a new service. The product catalog is ready and can be read through the API. Your job is to implement placing an order and reading it back, with the rules the finance and warehouse teams agreed on.',
      },
      { kind: 'heading', text: 'Placing an order' },
      {
        kind: 'list',
        items: [
          '`POST /api/orders` with a JSON body `{ "customerId": "C-1001", "lines": [{ "productId": 6, "quantity": 3 }] }`.',
          '`customerId` is required: it is trimmed and must then contain 1 to 50 characters.',
          '`lines` must contain at least one line. Every line needs the `productId` of an existing product and a whole-number `quantity` from 1 to 100.',
          'Invalid input returns 400 with `{ "errors": { ... } }` and changes nothing. Report every problem at once: `errors.customerId` is a list of messages; errors for a line are under `errors.lines`, one object per submitted line in the same order (an empty object for a valid line), for example `{ "errors": { "lines": [ {}, { "productId": ["Unknown product."] } ] } }` when the second line names an unknown product. When `lines` is missing or empty, the response has an `errors.lines` entry.',
          'Stock is checked only for valid input. If the same product appears in several lines, their quantities add up. When a product does not have enough stock, return 409 Conflict with `{ "message": "...", "productId": <id> }` naming the first such product in line order.',
          'A failed order (400 or 409) changes no stock at all. A successful order reduces the stock of every product it contains in one step.',
          'A successful order returns 201 Created, a `Location` header ending in `/api/orders/{id}`, and the order.',
        ],
      },
      { kind: 'heading', text: 'Amounts' },
      {
        kind: 'list',
        items: [
          'Each line has `unitPrice` (the product price) and `lineTotal` = `unitPrice` × `quantity`.',
          '`subtotal` is the sum of the line totals.',
          'Volume discount: when the subtotal is 200.00 or more, `discount` is 10% of the subtotal, rounded half-up to 2 decimal places (20.025 becomes 20.03). Otherwise `discount` is 0.',
          '`total` = `subtotal` − `discount`.',
          'All amounts are exact: use a decimal type, never binary floating point (0.10 × 3 must be 0.30, not 0.30000000000000004). They are JSON numbers with 2 decimal places.',
        ],
      },
      { kind: 'heading', text: 'Reading' },
      {
        kind: 'list',
        items: [
          'An order is `{ "id", "customerId", "lines": [{ "productId", "productName", "quantity", "unitPrice", "lineTotal" }], "subtotal", "discount", "total" }`, with lines in the order they were submitted.',
          '`GET /api/orders/{id}` returns 200 with the order, or 404.',
          '`GET /api/products` and `GET /api/products/{id}` (already implemented) return products as `{ "id", "name", "unitPrice", "stock" }`; `stock` shows what is left after orders.',
        ],
      },
      { kind: 'heading', text: 'What is provided' },
      {
        kind: 'list',
        items: [
          'You only write code inside the highlighted editable regions; everything else is provided and read-only. The Tasks tab lists the steps with hints; the Reference tab explains the APIs.',
          'The service has three parts with fixed signatures: `validate` (every input problem, in the error shape above), `discountFor` / `discount_for` (the discount of a subtotal) and `place` / `place_order` (stock, amounts, storing).',
          "The store / database keeps products and orders. Spring Boot and ASP.NET Core: hold the store's lock around the whole check-and-change step (see the store's documentation). Django: use `transaction.atomic()`.",
          'Error messages are free text; only the keys and the shape are checked. A body that is not valid JSON is answered with 400 by the framework.',
        ],
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance. Visible tests show their requests and expectations; hidden tests check other amounts, boundaries and failure cases and report only their category. JSON is compared by value: numbers compare numerically and property order does not matter.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/products',
        summary: 'All products with their current stock (already implemented).',
        responses: ['200 OK with an array of products'],
      },
      {
        method: 'GET',
        path: '/api/products/6',
        summary: 'One product with its current stock (already implemented).',
        responses: ['200 OK with the product', '404 Not Found'],
      },
      {
        method: 'POST',
        path: '/api/orders',
        summary: 'Place an order.',
        exampleBody: JSON.stringify(
          order('C-1001', [
            [6, 3],
            [2, 10],
          ]),
          null,
          2,
        ),
        responses: [
          '201 Created with Location and the order',
          '400 Bad Request with { "errors": { ... } }',
          '409 Conflict with { "message", "productId" } when stock is insufficient',
        ],
      },
      {
        method: 'GET',
        path: '/api/orders/1',
        summary: 'One order.',
        responses: ['200 OK with the order', '404 Not Found'],
      },
    ],
    hints: [
      'Validate first and collect every error; only then look at stock. Nothing may change before every check has passed.',
      'Add up the quantities per product before checking stock: two lines of 3 need 6 in stock.',
      'Use `decimal` (C#), `BigDecimal` (Java) or `Decimal` (Python) for every amount, and round only the discount, with an explicit half-up rounding mode. The default rounding in .NET and Python is half-even (banker’s rounding).',
      'Check stock and reduce it inside one lock or database transaction so that two orders cannot both take the last item.',
      'Compare the subtotal with 200.00 using "or more", not "more than".',
    ],
    visibleTests: [
      test('lists-products', 'reading', 'Products can be listed and read one by one (provided)', [
        http.get('/api/products', {
          status: 200,
          json: [
            json.type('', 'array'),
            json.contains('', { id: 1, name: 'USB-C Cable', unitPrice: 19.99 }),
            json.contains('', { id: 2, name: 'Cable Tie', unitPrice: 0.1 }),
          ],
        }),
        http.get('/api/products/5', {
          status: 200,
          json: [
            json.equals('name', 'Limited Edition Mouse'),
            json.equals('unitPrice', 35),
            json.equals('stock', 3),
          ],
        }),
        http.get('/api/products/999999', { status: 404 }),
      ]),
      test(
        'creates-order',
        'creating',
        'Placing a valid order returns HTTP 201 with Location; it can be read back and the stock goes down',
        [
          http.post('/api/orders', order('C-1001', [[6, 3]]), {
            status: 201,
            json: [
              json.type('id', 'number'),
              json.equals('customerId', 'C-1001'),
              json.equals('lines.length', 1),
              json.equals('lines.0.productId', 6),
              json.equals('lines.0.productName', 'Webcam'),
              json.equals('lines.0.quantity', 3),
              json.equals('lines.0.unitPrice', 64.95),
              json.equals('lines.0.lineTotal', 194.85),
              json.equals('subtotal', 194.85),
              json.equals('discount', 0),
              json.equals('total', 194.85),
            ],
            headers: [{ name: 'Location', matches: '/api/orders/\\d+$' }],
            capture: { id: 'id' },
          }),
          http.get('/api/orders/{{id}}', {
            status: 200,
            json: [json.equals('customerId', 'C-1001'), json.equals('total', 194.85)],
          }),
          http.get('/api/products/6', { status: 200, json: [json.equals('stock', 37)] }),
        ],
      ),
      test('applies-discount', 'business-rules', 'A subtotal of 200.00 or more gets 10% off', [
        http.post(
          '/api/orders',
          order('C-1002', [
            [4, 1],
            [1, 1],
          ]),
          {
            status: 201,
            json: [
              json.equals('subtotal', 219.98),
              json.equals('discount', 22),
              json.equals('total', 197.98),
            ],
          },
        ),
      ]),
      test(
        'rejects-invalid-order',
        'validation',
        'Invalid input returns HTTP 400 with customerId errors and one error object per line',
        [
          http.post(
            '/api/orders',
            order('', [
              [1, 2],
              [1, 0],
            ]),
            {
              status: 400,
              json: [
                json.exists('errors.customerId'),
                json.exists('errors.lines.1.quantity'),
                json.absent('errors.lines.0.quantity'),
              ],
            },
          ),
        ],
      ),
      test(
        'insufficient-stock',
        'stock',
        'An order needing more than the stock returns HTTP 409 naming the product',
        [
          http.post('/api/orders', order('C-1003', [[5, 4]]), {
            status: 409,
            json: [json.equals('productId', 5)],
          }),
          http.get('/api/products/5', { status: 200, json: [json.equals('stock', 3)] }),
        ],
      ),
      test('unknown-order', 'not-found', 'Reading an unknown order returns HTTP 404', [
        http.get('/api/orders/999999', { status: 404 }),
      ]),
    ],
  },
  hiddenTests: [
    test(
      'exact-decimal-arithmetic',
      'arithmetic',
      'computes amounts without floating-point errors',
      [
        http.post('/api/orders', order('C-2001', [[2, 3]]), {
          status: 201,
          json: [
            json.equals('lines.0.lineTotal', 0.3),
            json.equals('subtotal', 0.3),
            json.equals('discount', 0),
            json.equals('total', 0.3),
          ],
        }),
        http.post(
          '/api/orders',
          order('C-2002', [
            [1, 3],
            [2, 7],
          ]),
          {
            status: 201,
            json: [
              json.equals('lines.0.lineTotal', 59.97),
              json.equals('lines.1.lineTotal', 0.7),
              json.equals('subtotal', 60.67),
              json.equals('total', 60.67),
            ],
          },
        ),
      ],
    ),
    test('discount-boundary', 'business-rules', 'applies the discount from exactly 200.00', [
      http.post('/api/orders', order('C-2101', [[3, 4]]), {
        status: 201,
        json: [
          json.equals('subtotal', 200),
          json.equals('discount', 20),
          json.equals('total', 180),
        ],
      }),
      http.post('/api/orders', order('C-2102', [[4, 1]]), {
        status: 201,
        json: [
          json.equals('subtotal', 199.99),
          json.equals('discount', 0),
          json.equals('total', 199.99),
        ],
      }),
    ]),
    test('discount-rounding', 'business-rules', 'rounds the discount half-up to 2 places', [
      http.post(
        '/api/orders',
        order('C-2201', [
          [1, 5],
          [3, 2],
          [2, 3],
        ]),
        {
          status: 201,
          json: [
            json.equals('subtotal', 200.25),
            json.equals('discount', 20.03),
            json.equals('total', 180.22),
          ],
        },
      ),
    ]),
    test(
      'failed-order-changes-nothing',
      'atomicity',
      'a rejected order leaves every stock level unchanged',
      [
        http.get('/api/products/7', { status: 200, json: [json.equals('stock', 10)] }),
        http.post(
          '/api/orders',
          order('C-2301', [
            [7, 2],
            [5, 50],
          ]),
          { status: 409, json: [json.equals('productId', 5)] },
        ),
        http.get('/api/products/7', { status: 200, json: [json.equals('stock', 10)] }),
        http.get('/api/products/5', { status: 200, json: [json.equals('stock', 3)] }),
      ],
    ),
    test('same-product-lines', 'stock', 'adds up quantities of the same product across lines', [
      http.get('/api/products/8', { status: 200, json: [json.equals('stock', 5)] }),
      http.post(
        '/api/orders',
        order('C-2401', [
          [8, 3],
          [8, 3],
        ]),
        { status: 409, json: [json.equals('productId', 8)] },
      ),
      http.get('/api/products/8', { status: 200, json: [json.equals('stock', 5)] }),
      http.post(
        '/api/orders',
        order('C-2402', [
          [8, 2],
          [8, 3],
        ]),
        {
          status: 201,
          json: [json.equals('lines.length', 2), json.equals('subtotal', 124.95)],
        },
      ),
      http.get('/api/products/8', { status: 200, json: [json.equals('stock', 0)] }),
      http.post('/api/orders', order('C-2403', [[8, 1]]), {
        status: 409,
        json: [json.equals('productId', 8)],
      }),
    ]),
    test('line-validation', 'validation', 'validates the list of lines and every line', [
      http.post(
        '/api/orders',
        { customerId: 'C-2501' },
        { status: 400, json: [json.exists('errors.lines'), json.absent('errors.customerId')] },
      ),
      http.post(
        '/api/orders',
        { customerId: 'C-2501', lines: [] },
        { status: 400, json: [json.exists('errors.lines')] },
      ),
      http.post(
        '/api/orders',
        order('C-2501', [
          [1, 1],
          [999999, 1],
        ]),
        {
          status: 400,
          json: [json.exists('errors.lines.1.productId'), json.absent('errors.lines.0.productId')],
        },
      ),
      http.post(
        '/api/orders',
        { customerId: 'C-2501', lines: [{ productId: 1 }] },
        { status: 400, json: [json.exists('errors.lines.0.quantity')] },
      ),
      http.post(
        '/api/orders',
        { customerId: 'C-2501', lines: [{ quantity: 1 }] },
        { status: 400, json: [json.exists('errors.lines.0.productId')] },
      ),
      http.post('/api/orders', order('C-2501', [[2, 101]]), {
        status: 400,
        json: [json.exists('errors.lines.0.quantity')],
      }),
    ]),
    test('quantity-bounds', 'validation', 'accepts quantities from 1 to 100', [
      http.post('/api/orders', order('C-2601', [[2, 100]]), {
        status: 201,
        json: [json.equals('subtotal', 10), json.equals('total', 10)],
      }),
      http.post('/api/orders', order('C-2602', [[2, 1]]), {
        status: 201,
        json: [json.equals('total', 0.1)],
      }),
    ]),
    test(
      'customer-validation',
      'validation',
      'trims the customer id and requires 1 to 50 characters',
      [
        http.post(
          '/api/orders',
          { lines: [{ productId: 1, quantity: 1 }] },
          { status: 400, json: [json.exists('errors.customerId')] },
        ),
        http.post('/api/orders', order('   ', [[1, 1]]), {
          status: 400,
          json: [json.exists('errors.customerId')],
        }),
        http.post('/api/orders', order('C'.repeat(51), [[1, 1]]), {
          status: 400,
          json: [json.exists('errors.customerId')],
        }),
        http.post('/api/orders', order('  C-2701 ', [[1, 1]]), {
          status: 201,
          json: [json.equals('customerId', 'C-2701')],
        }),
      ],
    ),
    test('invalid-order-changes-nothing', 'validation', 'an invalid order leaves stock unchanged', [
      http.post(
        '/api/orders',
        order('C-2801', [
          [7, 1],
          [7, 0],
        ]),
        { status: 400 },
      ),
      http.post('/api/orders', order('', [[7, 1]]), { status: 400 }),
      http.get('/api/products/7', { status: 200, json: [json.equals('stock', 10)] }),
    ]),
    test('order-readback', 'reading', 'stores the order with its lines in order', [
      http.post(
        '/api/orders',
        order('C-2901', [
          [3, 1],
          [1, 2],
        ]),
        { status: 201, capture: { id: 'id' } },
      ),
      http.get('/api/orders/{{id}}', {
        status: 200,
        json: [
          json.equals('customerId', 'C-2901'),
          json.equals('lines.length', 2),
          json.equals('lines.0.productId', 3),
          json.equals('lines.0.productName', 'Notebook'),
          json.equals('lines.1.productId', 1),
          json.equals('lines.1.quantity', 2),
          json.equals('lines.1.unitPrice', 19.99),
          json.equals('lines.1.lineTotal', 39.98),
          json.equals('subtotal', 89.98),
          json.equals('discount', 0),
          json.equals('total', 89.98),
        ],
      }),
    ]),
    test('more-not-found', 'not-found', 'answers 404 for unknown orders and products', [
      http.get('/api/orders/0', { status: 404 }),
      http.get('/api/products/0', { status: 404 }),
    ]),
    test('invalid-json', 'validation', 'rejects a body that is not JSON', [
      http.post('/api/orders', '{"customerId": "C-3001"', { status: 400 }),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'aspnetcore',
      status: 'available',
      runtime: '.NET 10 · ASP.NET Core 10 (controllers)',
      database: 'in-memory',
      editable: ['Controllers/OrdersController.cs', 'Services/OrderService.cs'],
      configuration: ['OrderApi.csproj', 'Program.cs'],
      entryFile: 'Services/OrderService.cs',
      taskTests: TASK_TESTS,
      guide: guide('csharp', {
        controller: 'Controllers/OrdersController.cs',
        service: 'Services/OrderService.cs',
        references: [
          ASPNET_TOPICS.routing,
          ASPNET_TOPICS.binding,
          ASPNET_TOPICS.results,
          ASPNET_TOPICS.created,
          ASPNET_TOPICS.anonymousBodies,
          ASPNET_TOPICS.dictionary,
          ASPNET_TOPICS.decimal,
          ASPNET_TOPICS.switchExpression,
          ASPNET_TOPICS.linq,
          {
            id: 'project-shop-store',
            title: 'ShopStore (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'Products and orders in memory. Each method locks `Gate`; hold `lock (store.Gate) { ... }` around checking and changing several products so the whole step is atomic (the lock is re-entrant).',
            signatures: [
              'Product? FindProduct(int id)',
              'void SetStock(int productId, int stock)',
              'Order AddOrder(string customerId, List<OrderLine> lines, decimal subtotal, decimal discount, decimal total)',
              'Order? FindOrder(int id)',
              'object Gate { get; }',
            ],
          },
          {
            id: 'project-order-result',
            title: 'OrderResult and the models (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`Place` returns `Created(Order)`, `Invalid(errors)` or `InsufficientStock(productId)`. `Invalid` errors: "customerId" → string[]; "lines" → string[] (no lines) or a list with one dictionary per line ({} when valid).',
            signatures: [
              'record OrderLineRequest(int? ProductId, int? Quantity)',
              'record OrderLine(int ProductId, string ProductName, int Quantity, decimal UnitPrice, decimal LineTotal)',
              'record Product(int Id, string Name, decimal UnitPrice, int Stock)',
            ],
          },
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
        'src/main/java/com/pracstack/orders/web/OrderController.java',
        'src/main/java/com/pracstack/orders/service/OrderService.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/orders/OrderApplication.java',
      ],
      entryFile: 'src/main/java/com/pracstack/orders/service/OrderService.java',
      spring: { mainClass: 'com.pracstack.orders.OrderApplication', librarySet: 'core' },
      taskTests: TASK_TESTS,
      guide: guide('java', {
        controller: 'src/main/java/com/pracstack/orders/web/OrderController.java',
        service: 'src/main/java/com/pracstack/orders/service/OrderService.java',
        references: [
          SPRING_TOPICS.mappings,
          SPRING_TOPICS.pathVariable,
          SPRING_TOPICS.requestBody,
          SPRING_TOPICS.responseEntity,
          SPRING_TOPICS.responseEntityOf,
          SPRING_TOPICS.created,
          SPRING_TOPICS.httpStatus,
          SPRING_TOPICS.errorBody,
          SPRING_TOPICS.switchPatterns,
          SPRING_TOPICS.maps,
          SPRING_TOPICS.bigDecimal,
          {
            id: 'project-shop-store',
            title: 'ShopStore (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              'Products and orders in memory. Every method is synchronized on the store; hold `synchronized (store) { ... }` around checking and changing several products so the whole step is atomic (the lock is re-entrant).',
            signatures: [
              'Optional<Product> findProduct(long id)',
              'void setStock(long productId, int stock)',
              'Order addOrder(String customerId, List<OrderLine> lines, BigDecimal subtotal, BigDecimal discount, BigDecimal total)',
              'Optional<Order> findOrder(long id)',
            ],
          },
          {
            id: 'project-order-result',
            title: 'OrderResult and the models (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`place` returns `Created(order)`, `Invalid(errors)` or `InsufficientStock(productId)`. `Invalid` errors: "customerId" → List<String>; "lines" → List<String> (no lines) or a list with one map per line ({} when valid).',
            signatures: [
              'record OrderLineRequest(Long productId, Integer quantity)',
              'record OrderLine(long productId, String productName, int quantity, BigDecimal unitPrice, BigDecimal lineTotal)',
              'record Product(long id, String name, BigDecimal unitPrice, int stock)',
            ],
          },
          ...HTTP_REFERENCES,
        ],
      }),
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'sqlite',
      editable: ['shop/views.py', 'shop/serializers.py', 'shop/services.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'shop/__init__.py',
        'shop/apps.py',
        'shop/urls.py',
        'shop/migrations/__init__.py',
        'shop/migrations/0001_initial.py',
        'fixtures/seed.json',
      ],
      entryFile: 'shop/services.py',
      taskTests: TASK_TESTS,
      guide: {
        modes: ['guided', 'interview'],
        tasks: [
          {
            id: 'validate-order',
            title: 'Validate the order',
            description:
              'Write `OrderInputSerializer` (and a serializer for one line) in `shop/serializers.py`: `customerId` trimmed, 1–50 characters; at least one line; each line with a known `productId` and a `quantity` from 1 to 100.',
            file: 'shop/serializers.py',
            region: 'input-serializers',
            acceptance: [
              'Every problem is reported at once: `errors.customerId`, and `errors.lines` as one object per submitted line ({} for a valid line).',
              'A missing or empty `lines` gives an `errors.lines` entry.',
            ],
            concepts: ['Nested serializers', 'Field validation', 'Per-line errors'],
            hints: [
              'Describe one line with its own serializer, then use it for the list: DRF then reports errors per line, in order, with {} for valid lines.',
              '`serializers.CharField(max_length=50)` trims and rejects blank values; `serializers.IntegerField(min_value=1, max_value=100)`; a `validate_productId` method can check `Product.objects.filter(pk=value).exists()`; `LineSerializer(many=True, allow_empty=False)` for the list.',
              '`class OrderLineInputSerializer(serializers.Serializer): productId = ...; quantity = ...; def validate_productId(...)`, then `class OrderInputSerializer(serializers.Serializer): customerId = ...; lines = OrderLineInputSerializer(many=True, allow_empty=False)`.',
            ],
            references: [
              'drf-serializer-validation',
              'drf-field-validation',
              'drf-char-field',
              'http-400',
            ],
            verifiedBy: ['task-validate-order', 'hidden:validation'],
          },
          {
            id: 'compute-discount',
            title: 'Compute the discount',
            description:
              'Implement `discount_for(subtotal)`: 10% of the subtotal, rounded half-up to 2 decimal places, when the subtotal is 200.00 or more; otherwise 0.00.',
            file: 'shop/services.py',
            region: 'discount',
            acceptance: ['200.00 → 20.00; 199.99 → 0.00; 200.25 → 20.03 (20.025 rounded half-up).'],
            concepts: ['Decimal', 'Rounding modes', 'Boundary conditions'],
            hints: [
              '"Or more" includes the threshold itself, and the rounding must be half-up, not the default.',
              '`DISCOUNT_THRESHOLD`, `DISCOUNT_RATE` and `CENT` are provided. `Decimal.quantize(CENT, rounding=ROUND_HALF_UP)` rounds to cents half-up (Python rounds half-even by default).',
              '`if subtotal >= DISCOUNT_THRESHOLD: return (subtotal * DISCOUNT_RATE).quantize(CENT, rounding=ROUND_HALF_UP)`, else `Decimal("0.00")`.',
            ],
            references: ['python-decimal'],
            verifiedBy: ['task-compute-discount', 'hidden:business-rules'],
          },
          {
            id: 'check-stock',
            title: 'Check stock for the whole order',
            description:
              'In `place_order`, add up the quantities per product and raise `InsufficientStock(product_id)` for the first product (in line order) that has less stock than needed.',
            file: 'shop/services.py',
            region: 'place',
            acceptance: [
              'Two lines of 3 for a product with 5 in stock are rejected (6 needed).',
              'The 409 names the first short product in line order.',
            ],
            concepts: ['Aggregating per key', 'Business rules'],
            hints: [
              'Check the totals per product, not each line on its own, and do it before changing anything.',
              'A dict of product id → needed quantity; `Product.objects.in_bulk(ids)` (or `select_for_update()` first) loads the products by id.',
              '`needed[pid] = needed.get(pid, 0) + qty` for every line; then for each line in order: `if products[pid].stock < needed[pid]: raise InsufficientStock(pid)`.',
            ],
            references: ['django-querysets', 'django-transactions', 'http-409'],
            verifiedBy: ['task-check-stock', 'hidden:stock'],
          },
          {
            id: 'compute-amounts',
            title: 'Compute the amounts',
            description:
              'Build the order lines (unit price × quantity), the subtotal, the discount (`discount_for`) and the total, with exact decimals.',
            file: 'shop/services.py',
            region: 'place',
            acceptance: ['0.10 × 3 is 0.30 exactly; total = subtotal − discount.'],
            concepts: ['Decimal arithmetic'],
            hints: [
              'Multiply and add decimals only; round nothing but the discount.',
              'Model prices are already `Decimal`; `OrderLine(product=..., product_name=..., quantity=..., unit_price=..., line_total=...)` builds a line before it is saved.',
              '`line_total = product.unit_price * quantity`, `subtotal += line_total`, `discount = discount_for(subtotal)`, `total = subtotal - discount`.',
            ],
            references: ['python-decimal'],
            verifiedBy: ['task-compute-amounts', 'hidden:arithmetic'],
            // Its test places orders: the stock check and the discount must work.
            requires: ['check-stock', 'compute-discount'],
          },
          {
            id: 'store-order',
            title: 'Store the order, all or nothing',
            description:
              'Reduce the stock of every product and store the order with its lines, inside one `transaction.atomic()` block, only after every check passed.',
            file: 'shop/services.py',
            region: 'place',
            acceptance: [
              'A rejected order (409) changes no stock.',
              'A successful order reduces each product once by its total quantity, and its lines are read back in order.',
            ],
            concepts: ['Transactions', 'Atomic updates'],
            hints: [
              'Change nothing until every check has passed, and make the whole step one transaction.',
              '`with transaction.atomic():` around everything; `Product.objects.filter(pk=pid).update(stock=F("stock") - qty)`; `Order.objects.create(...)` then `OrderLine.objects.bulk_create(lines)` after setting each line\'s `order`.',
              'After the amounts: update stock per product from your `needed` dict, create the `Order`, set `line.order = order` on each line, `bulk_create`, and return the order.',
            ],
            references: ['django-transactions', 'django-querysets'],
            verifiedBy: ['task-store-order', 'hidden:atomicity', 'hidden:reading'],
            // Its test places a short order: the stock check must work.
            requires: ['check-stock'],
          },
          {
            id: 'answer-post',
            title: 'Answer POST /api/orders',
            description:
              'Implement `OrderListView.post`: validate with `OrderInputSerializer`, call `services.place_order`, and answer 400, 409 or 201.',
            file: 'shop/views.py',
            region: 'create',
            acceptance: [
              'Invalid input: 400 with `{"errors": ...}` (the serializer errors).',
              'Not enough stock: 409 with `{"message", "productId"}`.',
              'Success: 201, a `Location` header `/api/orders/<id>`, and the order (OrderSerializer).',
            ],
            concepts: ['Serializer validation', 'Exceptions as outcomes', '201 Created'],
            hints: [
              'Three outcomes: invalid input, a business rule that fails (an exception from the service), or success.',
              '`serializer.validated_data` holds `customerId` and `lines`; `except services.InsufficientStock as short:` gives `short.product_id`; `Response(..., status=..., headers={"Location": ...})`.',
              'Validate → `services.place_order(data["customerId"], [{"productId": ..., "quantity": ...} for each line])` → catch InsufficientStock → 409; otherwise 201 with `OrderSerializer(order).data`.',
            ],
            references: ['drf-serializer-validation', 'drf-response', 'http-201', 'http-409'],
            verifiedBy: ['creates-order', 'rejects-invalid-order', 'insufficient-stock'],
            // The POST tests go through validation and placing the order.
            requires: ['validate-order', 'check-stock', 'compute-amounts', 'store-order'],
          },
          {
            id: 'read-one',
            title: 'Read one order',
            description: 'Implement `OrderDetailView.get`: 200 with the order, or 404.',
            file: 'shop/views.py',
            region: 'get-by-id',
            acceptance: ['An unknown order id returns 404.'],
            concepts: ['Querying by primary key'],
            hints: [
              'Look the order up by its primary key; no order means 404.',
              '`Order.objects.filter(pk=pk).first()`; the provided `not_found()` builds the 404.',
              'If the lookup is None return `not_found()`, else `Response(OrderSerializer(order).data)`.',
            ],
            references: ['django-querysets', 'http-404'],
            verifiedBy: ['unknown-order', 'hidden:not-found'],
          },
        ],
        references: [
          DJANGO_TOPICS.apiView,
          DJANGO_TOPICS.response,
          DJANGO_TOPICS.serializerValidation,
          DJANGO_TOPICS.fieldValidation,
          DJANGO_TOPICS.charField,
          DJANGO_TOPICS.querysets,
          DJANGO_TOPICS.transactions,
          DJANGO_TOPICS.decimal,
          {
            id: 'project-shop-models',
            title: 'Models, OrderSerializer and InsufficientStock (provided)',
            source: 'project',
            section: 'Project code',
            summary:
              '`Product(name, unit_price, stock)`, `Order(customer_id, subtotal, discount, total)` and `OrderLine(order, product, product_name, quantity, unit_price, line_total)`; `OrderSerializer` writes an order with its lines in the API shape. `InsufficientStock(product_id)` is the exception for a short product.',
          },
          ...HTTP_REFERENCES,
        ],
      },
    }),
  ],
};

/** Tasks of the controller/service frameworks (Spring Boot and ASP.NET Core). */
function guide(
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
        id: 'validate-order',
        title: 'Validate the order',
        description: java
          ? 'Implement `validate(customerId, lines)`: one entry per problem, in the shape of `OrderResult.Invalid` (see its documentation). `customerId` is already trimmed.'
          : 'Implement `Validate(customerId, lines)`: one entry per problem, in the shape of `OrderResult.Invalid` (see its documentation). `customerId` is already trimmed.',
        file: files.service,
        region: 'validate',
        acceptance: [
          'An empty or longer than 50 characters `customerId` is reported under `customerId`.',
          'No lines: `lines` holds messages. Otherwise, if any line is invalid, `lines` holds one error object per submitted line, in order ({} for a valid line), with `productId` (unknown or missing) and `quantity` (missing or outside 1–100).',
          'Every problem is reported at once.',
        ],
        concepts: ['Input validation', 'Nested error objects'],
        hints: [
          'Build the per-line errors for every line, even valid ones (as empty objects), and only attach the list when at least one line has a problem.',
          java
            ? "`store.findProduct(id).isEmpty()` tells an unknown product; `MAX_CUSTOMER_ID_LENGTH`, `MIN_QUANTITY`, `MAX_QUANTITY`; a line or its fields may be null. Use `LinkedHashMap` for each line's errors."
            : '`store.FindProduct(id) is null` tells an unknown product; `MaxCustomerIdLength`, `MinQuantity`, `MaxQuantity`; a line or its fields may be null. Use a `Dictionary<string, string[]>` per line.',
          java
            ? 'For each line: `Map<String, List<String>> lineError = new LinkedHashMap<>(); if (unknown) lineError.put("productId", List.of("Unknown product.")); …; lineErrors.add(lineError);` then `if (any line invalid) errors.put("lines", lineErrors);`.'
            : 'For each line: `var lineError = new Dictionary<string, string[]>(); if (unknown) lineError["productId"] = ["Unknown product."]; …; lineErrors.Add(lineError);` then `if (lineErrors.Any(e => e.Count > 0)) errors["lines"] = lineErrors;`.',
        ],
        references: java
          ? ['project-order-result', 'project-shop-store', 'java-collecting-errors', 'http-400']
          : ['project-order-result', 'project-shop-store', 'csharp-collecting-errors', 'http-400'],
        verifiedBy: ['task-validate-order', 'hidden:validation'],
      },
      {
        id: 'compute-discount',
        title: 'Compute the discount',
        description: java
          ? 'Implement `discountFor(subtotal)`: 10% of the subtotal, rounded half-up to 2 decimal places, when the subtotal is 200.00 or more; otherwise 0.00.'
          : 'Implement `DiscountFor(subtotal)`: 10% of the subtotal, rounded half-up to 2 decimal places, when the subtotal is 200.00 or more; otherwise 0.00.',
        file: files.service,
        region: 'discount',
        acceptance: ['200.00 → 20.00; 199.99 → 0.00; 200.25 → 20.03 (20.025 rounded half-up).'],
        concepts: java
          ? ['BigDecimal', 'RoundingMode.HALF_UP', 'Boundaries']
          : ['decimal', 'MidpointRounding', 'Boundaries'],
        hints: [
          '"Or more" includes the threshold itself, and the rounding must be half-up.',
          java
            ? 'Compare with `subtotal.compareTo(DISCOUNT_THRESHOLD) >= 0` (not `equals`); `multiply(DISCOUNT_RATE).setScale(2, RoundingMode.HALF_UP)` rounds to cents.'
            : '`subtotal >= DiscountThreshold`; `Math.Round(value, 2, MidpointRounding.AwayFromZero)` rounds half-up (the default rounds half-even, "banker\'s rounding").',
          java
            ? '`return subtotal.compareTo(DISCOUNT_THRESHOLD) >= 0 ? subtotal.multiply(DISCOUNT_RATE).setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO.setScale(2);`'
            : '`return subtotal >= DiscountThreshold ? Math.Round(subtotal * DiscountRate, 2, MidpointRounding.AwayFromZero) : 0.00m;`',
        ],
        references: java ? ['java-big-decimal'] : ['csharp-decimal'],
        verifiedBy: ['task-compute-discount', 'hidden:business-rules'],
      },
      {
        id: 'check-stock',
        title: 'Check stock for the whole order',
        description: java
          ? 'In `place`, after validation: add up the quantities per product and return `InsufficientStock(productId)` for the first product (in line order) that has less stock than needed.'
          : 'In `Place`, after validation: add up the quantities per product and return `InsufficientStock(productId)` for the first product (in line order) that has less stock than needed.',
        file: files.service,
        region: 'place',
        acceptance: [
          'Two lines of 3 for a product with 5 in stock are rejected (6 needed).',
          'The 409 names the first short product in line order.',
        ],
        concepts: ['Aggregating per key', 'Locks'],
        hints: [
          "Check the totals per product, not each line on its own, and hold the store's lock from the check until stock is changed.",
          java
            ? 'A `Map<Long, Integer>` with `needed.merge(id, quantity, Integer::sum)`; `synchronized (store) { ... }` around the whole step.'
            : 'A `Dictionary<int, int>` with `needed[id] = needed.GetValueOrDefault(id) + quantity`; `lock (store.Gate) { ... }` around the whole step.',
          "Fill `needed` from every line; then for each line, in order: if the product's stock is below `needed[productId]`, return `InsufficientStock(productId)`.",
        ],
        references: ['project-shop-store', 'http-409'],
        verifiedBy: ['task-check-stock', 'hidden:stock'],
      },
      {
        id: 'compute-amounts',
        title: 'Compute the amounts',
        description:
          'Build the order lines (unit price × quantity), the subtotal, the discount (with your discount method) and the total, with exact decimals.',
        file: files.service,
        region: 'place',
        acceptance: ['0.10 × 3 is 0.30 exactly; total = subtotal − discount.'],
        concepts: java ? ['BigDecimal arithmetic'] : ['decimal arithmetic'],
        hints: [
          'Multiply and add decimals only; round nothing but the discount.',
          java
            ? '`unitPrice.multiply(BigDecimal.valueOf(quantity))`, `subtotal.add(lineTotal)`; never go through `double`. `new OrderLine(id, name, quantity, unitPrice, lineTotal)`.'
            : '`product.UnitPrice * quantity` stays `decimal`; `lines.Sum(l => l.LineTotal)`. `new OrderLine(id, name, quantity, unitPrice, lineTotal)`.',
          java
            ? 'Start with `BigDecimal.ZERO.setScale(2)`, add each line total, then `discount = discountFor(subtotal)` and `total = subtotal.subtract(discount)`.'
            : 'Build the lines, `var subtotal = lines.Sum(...)`, `var discount = DiscountFor(subtotal)`, `var total = subtotal - discount`.',
        ],
        references: java
          ? ['java-big-decimal', 'project-order-result']
          : ['csharp-decimal', 'project-order-result'],
        verifiedBy: ['task-compute-amounts', 'hidden:arithmetic'],
        // Its test places orders: the stock check and the discount must work.
        requires: ['check-stock', 'compute-discount'],
      },
      {
        id: 'store-order',
        title: 'Store the order, all or nothing',
        description:
          'Still inside the lock and only after every check passed: reduce the stock of each product by its total quantity and store the order.',
        file: files.service,
        region: 'place',
        acceptance: [
          'A rejected order (409) changes no stock.',
          'A successful order reduces each product once by its total quantity, and the order is read back with its lines in order.',
        ],
        concepts: ['Atomic updates'],
        hints: [
          'Change nothing until every check has passed; then apply all changes inside the same lock.',
          java
            ? '`store.setStock(productId, current - quantity)` for each entry of `needed`; `store.addOrder(customerId, lines, subtotal, discount, total)` returns the stored order.'
            : '`store.SetStock(productId, current - quantity)` for each entry of `needed`; `store.AddOrder(customerId, lines, subtotal, discount, total)` returns the stored order.',
          java
            ? '`needed.forEach((id, quantity) -> store.setStock(id, store.findProduct(id).orElseThrow().stock() - quantity));` then `return new OrderResult.Created(store.addOrder(...));`'
            : '`foreach (var (id, quantity) in needed) store.SetStock(id, store.FindProduct(id)!.Stock - quantity);` then `return new OrderResult.Created(store.AddOrder(...));`',
        ],
        references: ['project-shop-store'],
        verifiedBy: ['task-store-order', 'hidden:atomicity', 'hidden:reading'],
        // Its test places a short order: the stock check must work.
        requires: ['check-stock'],
      },
      {
        id: 'answer-post',
        title: 'Answer POST /api/orders',
        description: java
          ? 'Add a controller method for `POST /api/orders` that reads the JSON body, calls `orders.place(request)` and turns each result into a response.'
          : 'Add an action for `POST /api/orders` that takes the body, calls `orders.Place(request)` and turns each result into a response.',
        file: files.controller,
        region: 'create',
        acceptance: [
          '`Created`: 201, a `Location` header ending in `/api/orders/{id}`, and the order.',
          '`Invalid`: 400 with `{ "errors": { ... } }`.',
          '`InsufficientStock`: 409 with `{ "message": "...", "productId": <id> }`.',
        ],
        concepts: java
          ? ['@PostMapping and @RequestBody', 'ResponseEntity.created']
          : ['[HttpPost]', 'CreatedAtAction', 'Conflict'],
        hints: [
          'Three outcomes, three responses; only the 201 has a Location header.',
          java
            ? '`ResponseEntity.created(URI.create(...)).body(order)`, `ResponseEntity.badRequest().body(Map.of("errors", ...))`, `ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", ..., "productId", ...))`.'
            : '`CreatedAtAction(nameof(GetById), new { id = ... }, order)`, `BadRequest(new { errors = ... })`, `Conflict(new { message = ..., productId = ... })`.',
          java
            ? '`return switch (orders.place(request)) { case OrderResult.Created created -> ...; case OrderResult.Invalid invalid -> ...; case OrderResult.InsufficientStock stock -> ...; };`'
            : '`return orders.Place(request) switch { OrderResult.Created created => ..., OrderResult.Invalid invalid => ..., OrderResult.InsufficientStock stock => ..., _ => throw new InvalidOperationException() };`',
        ],
        references: java
          ? [
              'spring-method-mappings',
              'spring-request-body',
              'spring-created',
              'spring-http-status',
              'spring-json-error-body',
              'java-switch-patterns',
              'http-201',
              'http-409',
            ]
          : [
              'aspnet-attribute-routing',
              'aspnet-model-binding',
              'aspnet-created-at-action',
              'aspnet-action-results',
              'aspnet-anonymous-bodies',
              'csharp-switch-expression',
              'http-201',
              'http-409',
            ],
        verifiedBy: ['creates-order', 'rejects-invalid-order', 'insufficient-stock'],
        // The POST tests go through validation and placing the order.
        requires: ['validate-order', 'check-stock', 'compute-amounts', 'store-order'],
      },
      {
        id: 'read-one',
        title: 'Read one order',
        description: 'Add `GET /api/orders/{id}`: 200 with the order, or 404.',
        file: files.controller,
        region: 'get-by-id',
        acceptance: ['An unknown order id returns 404.'],
        concepts: java
          ? ['@GetMapping with @PathVariable', 'ResponseEntity.of']
          : ['[HttpGet("{id:int}")]', 'ActionResult<T>'],
        hints: [
          'A route with the id as a variable; found → 200, not found → 404.',
          java
            ? '`@GetMapping("/{id}")` with `@PathVariable long id`; `orders.findById(id)` is an `Optional<Order>`; `ResponseEntity.of(optional)`.'
            : '`[HttpGet("{id:int}")]` on a method taking `int id`; `orders.Find(id)` returns the order or null.',
          java
            ? '`public ResponseEntity<Order> getById(@PathVariable long id) { return ResponseEntity.of(orders.findById(id)); }`'
            : '`public ActionResult<Order> GetById(int id) => orders.Find(id) is { } order ? order : NotFound();`',
        ],
        references: java
          ? [
              'spring-method-mappings',
              'spring-path-variable',
              'spring-response-entity-of',
              'http-404',
            ]
          : ['aspnet-attribute-routing', 'aspnet-action-results', 'http-404'],
        verifiedBy: ['unknown-order', 'hidden:not-found'],
      },
    ] satisfies WebTask[],
  };
}

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'aspnetcore'),
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
