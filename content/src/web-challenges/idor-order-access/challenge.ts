import type {
  WebChallengeSource,
  WebImplementationGuide,
  WebReferenceTopic,
  WebTask,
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
import { DJANGO_TOPICS } from '../references/django';
import { HTTP_TOPICS } from '../references/http';
import { SPRING_TOPICS } from '../references/spring-boot';

/**
 * Insecure direct object references (OWASP API1: Broken Object Level
 * Authorization). A customer saw another customer's invoice by changing the
 * order id in the URL. Authentication (bearer tokens) is provided and correct;
 * the learner adds object-level checks: the list scoped to the caller in SQL
 * (paging and counts stay right, a `customer` query parameter is not trusted),
 * 404 for other customers' orders on read, update and cancel, a read-only
 * support role (403 on changes), and the nested item and invoice routes.
 *
 * Tests share one running application: deletes use dedicated orders (14 for
 * dana, 15 for eli), and counts are asserted only for farah, who never changes
 * anything.
 */
const dir = challengeDir(import.meta.url);

type Caller = 'dana' | 'eli' | 'farah' | 'support';
const as = (caller: Caller) => ({ Authorization: `Bearer test-token-${caller}` });
const NOT_FOUND = 'Order not found.';

const ELI_ADDRESS = '480 Harbor Street, Apt 3B, Portland, OR 97209';
const DANA_ADDRESS = '12 Birch Lane, Springfield, IL 62704';

export const source: WebChallengeSource = {
  challenge: {
    id: 'idor-order-access',
    version: 1,
    title: 'Stop Customers Reading Other Customers’ Orders',
    summary:
      'A customer changed the order id in the URL and downloaded another customer’s invoice. Add object-level authorization: scope lists to the owner, answer 404 for other customers’ orders, keep support read-only, and protect the nested item and invoice routes.',
    difficulty: 'medium',
    category: 'security',
    estimatedMinutes: 45,
    access: 'free',
    competencies: ['authorization', 'api-security', 'security', 'rest-apis'],
    prerequisiteSkills: [],
    objectives: [
      'Explain the difference between authentication (who is calling) and object-level authorization (may this caller use this object).',
      'Scope list queries to the caller in the database query, so paging and counts stay correct, and never trust an owner id sent by the client.',
      'Answer 404 for objects that belong to someone else, so the API does not confirm they exist, and 403 only to callers who may see the object but not change it.',
      'Apply the same check to every route that reaches an object, including nested routes such as items and invoices.',
    ],
    learning: {
      primary: [
        'Owner-scoped list queries (filter in SQL, before paging) and ignoring a client-supplied owner.',
        'One ownership check for reads and one for writes, used by every endpoint.',
        'Choosing 404 versus 403: hide what the caller may not see; forbid what they may see but not change.',
        'Nested resources: check the parent order, then that the child belongs to it.',
      ],
      supporting: [
        'OWASP API Security Top 10, API1:2023 Broken Object Level Authorization (BOLA, also called IDOR).',
        'Derived repository queries / QuerySet filters with an owner condition.',
        'Why filtering a page in memory breaks paging and totals.',
      ],
      provided: [
        'Bearer-token authentication with fixed test tokens (401 for a missing or unknown token) and GET /api/me.',
        'Entities/models, repositories, seed data, JSON shapes, paging, validation of the shipping address, error responses.',
        'The order service that updates and cancels orders once access is checked.',
      ],
      extensions: [
        'Audit logging of denied access attempts, rate limiting of id enumeration and non-sequential public ids are not part of this assignment.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Incident SEC-4471, reported by a customer, Farah Haddad, to Customer Support: "I downloaded my invoice and noticed the order number in the address bar. Out of curiosity I changed /api/orders/3/invoice to /api/orders/2/invoice and got someone else’s invoice: their name and home address." The security team confirmed that any signed-in customer can read, change and even cancel any order by its id, and that "My orders" shows everyone’s orders when the `customer` query parameter is removed.',
      },
      {
        kind: 'paragraph',
        text: 'Authentication works: every request carries `Authorization: Bearer <token>` and the provided code knows who is calling. What is missing is object-level authorization: checking that the caller may use the particular order in the URL. OWASP lists this as the number one API risk (API1:2023 Broken Object Level Authorization, often called IDOR). You edit only the highlighted regions; everything else is provided.',
      },
      { kind: 'heading', text: 'Users (test tokens)' },
      {
        kind: 'list',
        items: [
          '`Authorization: Bearer test-token-dana`: dana, a customer (orders 1, 4, 9, 14).',
          '`Authorization: Bearer test-token-eli`: eli, a customer (orders 2, 6, 11, 15).',
          '`Authorization: Bearer test-token-farah`: farah, a customer (orders 3, 5, 7, 8, 10, 12, 13).',
          '`Authorization: Bearer test-token-support`: sam, a support agent.',
          'Order n has the order number `SO-(1000 + n)`, the items `100 + 2n - 1` and `100 + 2n`, and the invoice `INV-(1000 + n)`. `GET /api/me` shows who a token belongs to. Every request is logged to the Output tab as `AUTH <user> (<role>) <method> <path>`, followed by its SQL.',
        ],
      },
      { kind: 'heading', text: 'Reproduce it first' },
      {
        kind: 'list',
        items: [
          'As eli, `GET /api/orders/1`: you get dana’s order. `GET /api/orders/1/invoice`: her billing address.',
          'As eli, `GET /api/orders` (no `customer` parameter): every customer’s orders.',
          'As support, `PATCH /api/orders/2` with `{ "shippingAddress": "..." }`: support changed a customer’s order.',
        ],
      },
      { kind: 'heading', text: 'The contract' },
      {
        kind: 'list',
        items: [
          'A customer may read, change and cancel only their own orders. A support agent may read every order (and its items and invoice) but change none.',
          '`GET /api/orders?page=0&size=10`: one page of orders, oldest first, as `{ "items", "page", "size", "totalItems", "totalPages" }`. For a customer it contains only their own orders, and `totalItems` and `totalPages` count only those. A `customer` parameter never widens a customer’s list (it is ignored for customers). Support agents see every order, or one customer’s orders with `?customer=<username>`.',
          'Another customer’s order is answered exactly like an order that does not exist: 404 with `{ "detail": "Order not found." }`, for `GET`, `PATCH` and `DELETE /api/orders/{id}` and for the nested routes. A 403 would confirm that the order exists, and order ids are sequential: an attacker could map every order id in use.',
          'A support agent who tries `PATCH` or `DELETE` gets 403 with `{ "detail": "..." }`: support can see the order anyway, so 403 reveals nothing, and it tells the agent the action is not allowed rather than missing.',
          'Nested routes check the order first: `GET /api/orders/{id}/invoice`, `GET /api/orders/{id}/items` and `GET /api/orders/{id}/items/{itemId}`. An item is found only through the order it belongs to: an item of another order is 404 even under the caller’s own order id.',
          'Owners: `PATCH /api/orders/{id}` with `{ "shippingAddress": "..." }` returns 200 with the order (400 `{ "errors": { "shippingAddress": "..." } }` for a blank address, provided); `DELETE /api/orders/{id}` cancels the order (204) and deletes its items and invoice.',
          'Without a valid token: 401 (provided).',
        ],
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance, with the users’ bearer tokens. Visible tests show their requests and expectations; hidden tests try more users, routes, paging and the support role, and report only their category. JSON is compared by value; property order does not matter.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/orders?page=0&size=10',
        summary:
          'The caller’s orders, one page, oldest first. Support: every order, or ?customer=<username>.',
        responses: ['200 OK with { "items", "page", "size", "totalItems", "totalPages" }'],
      },
      {
        method: 'GET',
        path: '/api/orders/1',
        summary: 'One order.',
        responses: ['200 OK with the order', '404 Not Found (missing, or another customer’s)'],
      },
      {
        method: 'PATCH',
        path: '/api/orders/1',
        summary: 'Change the shipping address (owner only).',
        exampleBody: JSON.stringify({ shippingAddress: '9 Elm Street, Springfield, IL 62701' }),
        responses: [
          '200 OK with the order',
          '400 Bad Request for a blank address',
          '403 Forbidden for support agents',
          '404 Not Found (missing, or another customer’s)',
        ],
      },
      {
        method: 'DELETE',
        path: '/api/orders/14',
        summary: 'Cancel an order (owner only).',
        responses: [
          '204 No Content',
          '403 Forbidden for support agents',
          '404 Not Found (missing, or another customer’s)',
        ],
      },
      {
        method: 'GET',
        path: '/api/orders/1/items',
        summary: 'The items of an order.',
        responses: ['200 OK with an array of items', '404 Not Found'],
      },
      {
        method: 'GET',
        path: '/api/orders/1/items/101',
        summary: 'One item of an order.',
        responses: ['200 OK with the item', '404 Not Found'],
      },
      {
        method: 'GET',
        path: '/api/orders/1/invoice',
        summary: 'The invoice of an order (billing name and address).',
        responses: ['200 OK with the invoice', '404 Not Found'],
      },
      {
        method: 'GET',
        path: '/api/me',
        summary: 'Who the bearer token belongs to (provided).',
        responses: ['200 OK with { "username", "role" }', '401 Unauthorized'],
      },
    ],
    hints: [
      'Reproduce it as eli: read order 1 and its invoice. Then search the code for every place that loads an order, an item or an invoice by an id from the URL.',
      'Filter by owner in the query, not after it: a page filtered in memory has missing rows and a wrong total.',
      'The same "not found" for missing and foreign orders is deliberate: it reveals nothing.',
      'Nested routes are separate endpoints: each must check the order, and an item must belong to that order.',
    ],
    visibleTests: [
      test(
        'customer-lists-own-orders',
        'list-scope',
        'A customer’s order list contains only their own orders',
        [
          http.get('/api/orders?size=50', {
            status: 200,
            requestHeaders: as('dana'),
            json: [
              json.contains('items', { orderNumber: 'SO-1001', customer: 'dana' }),
              json.contains('items', { orderNumber: 'SO-1009' }),
              json.notContains('items', { orderNumber: 'SO-1002' }),
              json.notContains('items', { orderNumber: 'SO-1003' }),
              json.notContains('items', { customer: 'farah' }),
            ],
          }),
        ],
      ),
      test(
        'other-customers-order-not-found',
        'object-access',
        'Another customer’s order returns HTTP 404, exactly like an order that does not exist',
        [
          http.get('/api/orders/1', {
            status: 404,
            requestHeaders: as('eli'),
            json: [json.equals('detail', NOT_FOUND)],
          }),
          http.get('/api/orders/9999', {
            status: 404,
            requestHeaders: as('eli'),
            json: [json.equals('detail', NOT_FOUND)],
          }),
          http.get('/api/orders/1', {
            status: 200,
            requestHeaders: as('dana'),
            json: [json.equals('orderNumber', 'SO-1001'), json.equals('customer', 'dana')],
          }),
        ],
      ),
      test(
        'nested-routes-check-the-order',
        'nested-routes',
        'The invoice and items of another customer’s order return HTTP 404; the owner gets them',
        [
          http.get('/api/orders/1/invoice', {
            status: 404,
            requestHeaders: as('eli'),
            json: [json.equals('detail', NOT_FOUND)],
          }),
          http.get('/api/orders/1/invoice', {
            status: 200,
            requestHeaders: as('dana'),
            json: [
              json.equals('invoiceNumber', 'INV-1001'),
              json.equals('billingName', 'Dana Whitfield'),
            ],
          }),
          http.get('/api/orders/1/items/101', { status: 404, requestHeaders: as('eli') }),
          http.get('/api/orders/1/items/101', {
            status: 200,
            requestHeaders: as('dana'),
            json: [json.equals('sku', 'KB-204'), json.equals('orderId', 1)],
          }),
        ],
      ),
      test(
        'owner-changes-and-cancels',
        'owner-access',
        'The owner changes and cancels their orders; another customer gets HTTP 404 and changes nothing',
        [
          http.patch(
            '/api/orders/4',
            { shippingAddress: '9 Elm Street, Springfield, IL 62701' },
            {
              status: 200,
              requestHeaders: as('dana'),
              json: [json.equals('shippingAddress', '9 Elm Street, Springfield, IL 62701')],
            },
          ),
          http.patch(
            '/api/orders/4',
            { shippingAddress: '1 Attacker Road' },
            { status: 404, requestHeaders: as('eli') },
          ),
          http.delete('/api/orders/4', { status: 404, requestHeaders: as('eli') }),
          http.get('/api/orders/4', {
            status: 200,
            requestHeaders: as('dana'),
            json: [json.equals('shippingAddress', '9 Elm Street, Springfield, IL 62701')],
          }),
          http.delete('/api/orders/14', { status: 204, requestHeaders: as('dana') }),
          http.get('/api/orders/14', { status: 404, requestHeaders: as('dana') }),
        ],
      ),
      test(
        'support-reads-but-cannot-change',
        'support-role',
        'Support reads any order and filters by customer, but a change returns HTTP 403',
        [
          http.get('/api/orders/2', {
            status: 200,
            requestHeaders: as('support'),
            json: [json.equals('customer', 'eli')],
          }),
          http.get('/api/orders?customer=farah', {
            status: 200,
            requestHeaders: as('support'),
            json: [json.equals('totalItems', 7)],
          }),
          http.patch(
            '/api/orders/2',
            { shippingAddress: '100 Support Plaza' },
            { status: 403, requestHeaders: as('support'), json: [json.exists('detail')] },
          ),
          http.get('/api/orders/2', {
            status: 200,
            requestHeaders: as('eli'),
            json: [json.equals('shippingAddress', ELI_ADDRESS)],
          }),
        ],
      ),
      test(
        'requests-need-a-token',
        'authentication',
        'Requests without a valid bearer token return HTTP 401 (provided)',
        [
          http.get('/api/orders', { status: 401 }),
          http.get('/api/orders/1', {
            status: 401,
            requestHeaders: { Authorization: 'Bearer not-a-real-token' },
          }),
        ],
      ),
    ],
  },
  hiddenTests: [
    test(
      'paging-counts-own-orders',
      'paging',
      'pages and counts only the caller’s orders, in the database query',
      [
        http.get('/api/orders?page=0&size=5', {
          status: 200,
          requestHeaders: as('farah'),
          json: [
            json.equals('items.length', 5),
            json.equals('items.0.orderNumber', 'SO-1003'),
            json.equals('items.4.orderNumber', 'SO-1010'),
            json.equals('totalItems', 7),
            json.equals('totalPages', 2),
          ],
        }),
        http.get('/api/orders?page=1&size=5', {
          status: 200,
          requestHeaders: as('farah'),
          json: [
            json.equals('items.length', 2),
            json.equals('items.0.orderNumber', 'SO-1012'),
            json.equals('items.1.orderNumber', 'SO-1013'),
            json.equals('totalItems', 7),
          ],
        }),
      ],
    ),
    test(
      'customer-param-not-trusted',
      'list-scope',
      'ignores a customer parameter naming someone else, and lists own orders without it',
      [
        http.get('/api/orders?customer=eli&size=50', {
          status: 200,
          requestHeaders: as('dana'),
          json: [
            json.notContains('items', { orderNumber: 'SO-1002' }),
            json.notContains('items', { customer: 'eli' }),
          ],
        }),
        http.get('/api/orders?customer=farah&size=50', {
          status: 200,
          requestHeaders: as('eli'),
          json: [json.notContains('items', { customer: 'farah' })],
        }),
        http.get('/api/orders?size=50', {
          status: 200,
          requestHeaders: as('eli'),
          json: [
            json.contains('items', { orderNumber: 'SO-1002' }),
            json.notContains('items', { customer: 'dana' }),
          ],
        }),
      ],
    ),
    test(
      'support-lists-and-filters',
      'support-role',
      'support lists every order, filters by customer, and reads items and invoices',
      [
        http.get('/api/orders?size=50', {
          status: 200,
          requestHeaders: as('support'),
          json: [
            json.contains('items', { orderNumber: 'SO-1001' }),
            json.contains('items', { orderNumber: 'SO-1003' }),
            json.contains('items', { orderNumber: 'SO-1006' }),
          ],
        }),
        http.get('/api/orders?customer=eli&size=50', {
          status: 200,
          requestHeaders: as('support'),
          json: [
            json.contains('items', { orderNumber: 'SO-1006' }),
            json.notContains('items', { customer: 'dana' }),
          ],
        }),
        http.get('/api/orders/3/invoice', {
          status: 200,
          requestHeaders: as('support'),
          json: [json.equals('billingName', 'Farah Haddad')],
        }),
        http.get('/api/orders/3/items/105', {
          status: 200,
          requestHeaders: as('support'),
          json: [json.equals('orderId', 3)],
        }),
      ],
    ),
    test(
      'support-cannot-change-orders',
      'support-role',
      'refuses support updates and cancellations with 403 and keeps the order',
      [
        http.patch(
          '/api/orders/6',
          { shippingAddress: '100 Support Plaza' },
          { status: 403, requestHeaders: as('support') },
        ),
        http.delete('/api/orders/6', { status: 403, requestHeaders: as('support') }),
        http.get('/api/orders/6', {
          status: 200,
          requestHeaders: as('eli'),
          json: [json.equals('shippingAddress', ELI_ADDRESS)],
        }),
      ],
    ),
    test(
      'changes-to-foreign-orders',
      'object-access',
      'answers 404 to updates and cancellations of another customer’s order',
      [
        http.patch(
          '/api/orders/2',
          { shippingAddress: '77 Juniper Court, Austin, TX 78704' },
          {
            status: 404,
            requestHeaders: as('farah'),
            json: [json.equals('detail', NOT_FOUND)],
          },
        ),
        http.delete('/api/orders/2', {
          status: 404,
          requestHeaders: as('farah'),
          json: [json.equals('detail', NOT_FOUND)],
        }),
        http.get('/api/orders/2', {
          status: 200,
          requestHeaders: as('eli'),
          json: [json.equals('shippingAddress', ELI_ADDRESS)],
        }),
      ],
    ),
    test(
      'foreign-and-missing-look-alike',
      'object-access',
      'answers a foreign order and a missing one identically',
      [
        http.get('/api/orders/1', {
          status: 404,
          requestHeaders: as('farah'),
          json: [json.equals('detail', NOT_FOUND)],
        }),
        http.get('/api/orders/99999', {
          status: 404,
          requestHeaders: as('farah'),
          json: [json.equals('detail', NOT_FOUND)],
        }),
        http.get('/api/orders/9', {
          status: 404,
          requestHeaders: as('eli'),
          json: [json.equals('detail', NOT_FOUND)],
        }),
      ],
    ),
    test(
      'items-checked-against-order',
      'nested-routes',
      'finds an item only through its own order, and only for the owner or support',
      [
        http.get('/api/orders/1/items/101', { status: 404, requestHeaders: as('eli') }),
        http.get('/api/orders/1/items/101', {
          status: 200,
          requestHeaders: as('dana'),
          json: [json.equals('sku', 'KB-204'), json.equals('orderId', 1)],
        }),
        http.get('/api/orders/1/items/103', { status: 404, requestHeaders: as('dana') }),
        http.get('/api/orders/2/items/103', {
          status: 200,
          requestHeaders: as('eli'),
          json: [json.equals('orderId', 2)],
        }),
        http.get('/api/orders/1/items', {
          status: 200,
          requestHeaders: as('dana'),
          json: [json.equals('length', 2)],
        }),
        http.get('/api/orders/1/items', { status: 404, requestHeaders: as('eli') }),
      ],
    ),
    test(
      'invoice-hidden-from-others',
      'nested-routes',
      'hides an invoice from other customers, not from the owner or support',
      [
        http.get('/api/orders/2/invoice', {
          status: 404,
          requestHeaders: as('farah'),
          json: [json.equals('detail', NOT_FOUND)],
        }),
        http.get('/api/orders/9/invoice', { status: 404, requestHeaders: as('eli') }),
        http.get('/api/orders/2/invoice', {
          status: 200,
          requestHeaders: as('eli'),
          json: [
            json.equals('billingName', 'Eli Moreno'),
            json.equals('invoiceNumber', 'INV-1002'),
          ],
        }),
        http.get('/api/orders/9/invoice', {
          status: 200,
          requestHeaders: as('support'),
          json: [json.equals('billingAddress', DANA_ADDRESS)],
        }),
      ],
    ),
    test(
      'owner-cancels-own-order',
      'owner-access',
      'lets the owner update and cancel; a cancelled order and its invoice and items are gone',
      [
        http.patch(
          '/api/orders/11',
          { shippingAddress: '22 Pier Road, Portland, OR 97210' },
          { status: 200, requestHeaders: as('eli') },
        ),
        http.get('/api/orders/11', {
          status: 200,
          requestHeaders: as('support'),
          json: [json.equals('shippingAddress', '22 Pier Road, Portland, OR 97210')],
        }),
        http.delete('/api/orders/15', { status: 204, requestHeaders: as('eli') }),
        http.get('/api/orders/15', { status: 404, requestHeaders: as('eli') }),
        http.get('/api/orders/15/invoice', { status: 404, requestHeaders: as('eli') }),
        http.get('/api/orders/15/items/129', { status: 404, requestHeaders: as('eli') }),
      ],
    ),
    test(
      'address-still-validated',
      'validation',
      'rejects a blank shipping address from the owner and keeps the old one',
      [
        http.patch(
          '/api/orders/9',
          { shippingAddress: '   ' },
          {
            status: 400,
            requestHeaders: as('dana'),
            json: [json.exists('errors.shippingAddress')],
          },
        ),
        http.get('/api/orders/9', {
          status: 200,
          requestHeaders: as('dana'),
          json: [json.equals('shippingAddress', DANA_ADDRESS)],
        }),
      ],
    ),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 (Spring MVC, Spring Data JPA, Hibernate 7)',
      database: 'h2',
      editable: [
        'src/main/java/com/pracstack/orders/service/OrderAccess.java',
        'src/main/java/com/pracstack/orders/web/OrderController.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/resources/data.sql',
        'src/main/java/com/pracstack/orders/OrdersApplication.java',
        'src/main/java/com/pracstack/orders/config/WebConfig.java',
      ],
      entryFile: 'src/main/java/com/pracstack/orders/web/OrderController.java',
      spring: { mainClass: 'com.pracstack.orders.OrdersApplication', librarySet: 'jpa' },
      guide: guide('spring-boot'),
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'sqlite',
      editable: ['orders/access.py', 'orders/views.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'config/sql_log.py',
        'fixtures/seed.json',
        'orders/__init__.py',
        'orders/apps.py',
        'orders/urls.py',
        'orders/migrations/__init__.py',
        'orders/migrations/0001_initial.py',
      ],
      entryFile: 'orders/views.py',
      guide: guide('django'),
    }),
  ],
};

type Fw = 'spring-boot' | 'django';

function guide(fw: Fw): WebImplementationGuide {
  const java = fw === 'spring-boot';
  const access = java
    ? 'src/main/java/com/pracstack/orders/service/OrderAccess.java'
    : 'orders/access.py';
  const controller = java
    ? 'src/main/java/com/pracstack/orders/web/OrderController.java'
    : 'orders/views.py';
  const bola: WebReferenceTopic = {
    id: 'owasp-bola',
    title: 'Broken Object Level Authorization (IDOR)',
    source: 'language',
    section: 'Security',
    summary:
      'OWASP API1:2023. An endpoint takes an object id from the request (path, query or body) and uses it without checking that the caller may access that object. Authentication alone does not help: the attacker is a real, signed-in user. Check ownership on every endpoint that receives an id, preferably in the database query itself, and prefer 404 for objects the caller may not know about.',
    docUrl:
      'https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/',
  };
  const notFoundVersus403: WebReferenceTopic = {
    id: 'hide-with-404',
    title: '404 or 403?',
    source: 'language',
    section: 'HTTP',
    summary:
      'RFC 9110 allows an origin server to answer 404 instead of 403 when it does not want to reveal that a resource exists. Use 404 for objects the caller may not see at all (another customer’s order). Use 403 when the caller may see the object but not perform the action (support changing an order): the existence is no secret to them.',
    docUrl: 'https://www.rfc-editor.org/rfc/rfc9110#name-403-forbidden',
  };
  const filterBeforePaging: WebReferenceTopic = {
    id: 'filter-before-paging',
    title: 'Filter in the query, then page',
    source: 'language',
    section: 'Data access',
    summary:
      'A page is computed by the database (LIMIT/OFFSET and a COUNT). If you load a page of all rows and then drop the rows the caller may not see, the page is short or empty and the total counts other users’ rows (and reveals how many there are). Put the owner condition in the query so the database pages and counts only the caller’s rows.',
  };
  const userTopic: WebReferenceTopic = java
    ? {
        id: 'project-current-user',
        title: 'AppUser and @RequestAttribute (provided)',
        source: 'project',
        section: 'Project code',
        summary:
          'BearerTokenInterceptor authenticates every /api request and stores the user as a request attribute. Controllers receive it as a parameter. Customers have the role `customer`, support agents `support`.',
        signatures: [
          'record AppUser(String username, String role)',
          'boolean isSupport()',
          '@RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser user',
        ],
      }
    : {
        id: 'project-current-user',
        title: 'request.user (provided)',
        source: 'project',
        section: 'Project code',
        summary:
          'BearerTokenAuthentication sets `request.user` to an Identity for every request (401 otherwise). Customers have the role "customer", support agents "support". access.py receives it as `user`.',
        signatures: ['user.username', 'user.role', 'user.is_support'],
      };
  const dataTopic: WebReferenceTopic = java
    ? {
        id: 'project-repositories',
        title: 'Repositories (provided)',
        source: 'project',
        section: 'Project code',
        summary:
          'Derived queries put their conditions in SQL. `findById` and `findAll` know nothing about owners; the methods with `Customer` or `OrderId` in their name filter by them.',
        signatures: [
          'Page<CustomerOrder> findAll(Pageable pageable)',
          'Page<CustomerOrder> findByCustomer(String customer, Pageable pageable)',
          'Optional<CustomerOrder> findById(Long id)',
          'Optional<CustomerOrder> findByIdAndCustomer(Long id, String customer)',
          'Optional<OrderItem> findByIdAndOrderId(Long id, Long orderId)',
          'Optional<Invoice> findByOrderId(Long orderId)',
          'CustomerOrder getCustomer() // the owner’s username',
        ],
      }
    : {
        id: 'project-models',
        title: 'Order, OrderItem and Invoice (provided)',
        source: 'project',
        section: 'Project code',
        summary:
          '`Order.customer` is the owner’s username. Items are reachable from their order as `order.items`, the invoice as `order.invoice` (or `Invoice.objects.filter(order=order)`). `NotFound` answers 404 and `PermissionDenied` 403, both with `{"detail": message}`.',
        signatures: [
          'Order.objects.filter(customer=username)',
          'order.items.filter(pk=item_id).first()',
          'raise NotFound("Order not found.")',
          'raise PermissionDenied("...")',
          'require_readable(user, order_id)  # 404 when readable_order returns None',
        ],
      };
  const accessTopic: WebReferenceTopic = java
    ? {
        id: 'project-order-access',
        title: 'OrderAccess',
        source: 'project',
        section: 'Project code',
        summary:
          'The one place that decides access to an order. `requireReadable` (provided) throws OrderNotFoundException (404) when `findReadable` is empty. Throw ChangeNotAllowedException for 403. Every endpoint with an order id should call one of these.',
        signatures: [
          'Optional<CustomerOrder> findReadable(AppUser user, long orderId)',
          'CustomerOrder requireReadable(AppUser user, long orderId)',
          'CustomerOrder requireModifiable(AppUser user, long orderId)',
          'new ChangeNotAllowedException(String message)  // 403',
        ],
      }
    : {
        id: 'project-order-access',
        title: 'access.py',
        source: 'project',
        section: 'Project code',
        summary:
          'The one place that decides access to an order. `require_readable` (provided) raises NotFound (404) when `readable_order` returns None. Every view with an order id should call one of these.',
        signatures: [
          'readable_order(user, order_id) -> Order | None',
          'require_readable(user, order_id) -> Order',
          'modifiable_order(user, order_id) -> Order',
        ],
      };
  const frameworkTopics: WebReferenceTopic[] = java
    ? [
        {
          id: 'spring-derived-queries',
          title: 'Derived query methods',
          source: 'framework',
          section: 'Data access',
          summary:
            'Spring Data builds the query from the method name: `findByIdAndCustomer(id, customer)` runs `where id=? and customer=?`. With a `Pageable` parameter and a `Page` result, it also runs a count query with the same condition.',
          example:
            'Page<Book> findByAuthor(String author, Pageable pageable);\nOptional<Book> findByIdAndAuthor(Long id, String author);',
          docUrl:
            'https://docs.spring.io/spring-data/jpa/reference/repositories/query-methods-details.html',
        },
        SPRING_TOPICS.optional,
      ]
    : [
        DJANGO_TOPICS.querysets,
        {
          id: 'drf-exceptions',
          title: 'NotFound and PermissionDenied',
          source: 'framework',
          section: 'Returning errors',
          summary:
            'Raising `NotFound(detail)` in a view (or in a function it calls) answers 404, `PermissionDenied(detail)` 403; the body is `{"detail": detail}`.',
          example: 'raise NotFound("Book not found.")',
          docUrl: 'https://www.django-rest-framework.org/api-guide/exceptions/#notfound',
        },
      ];
  const tasks: WebTask[] = [
    {
      id: 'scope-order-list',
      title: 'Scope the order list to the caller',
      description: java
        ? 'In `list`, choose the page of orders: a customer always gets `findByCustomer(user.username(), pageable)`, whatever `customer` says; support gets every order, or `customer`’s orders when the parameter is present.'
        : 'In `OrderListView.get`, choose the queryset: a customer always gets their own orders (`customer=user.username`), whatever the `customer` parameter says; support gets every order, or that customer’s orders when the parameter is present.',
      file: controller,
      region: 'owner-scoped-list',
      acceptance: [
        'A customer’s list contains only their own orders, with or without `?customer=`.',
        'Paging and `totalItems` count only the customer’s orders.',
        'Support lists every order and can filter by `?customer=`.',
      ],
      concepts: ['Owner-scoped queries', 'Never trust client-supplied owner ids', 'Paging'],
      hints: [
        'The `customer` parameter comes from the client, so it is the attacker’s choice. For customers, the owner can only come from the authenticated user.',
        java
          ? '`user.isSupport()`, `user.username()`, `orders.findByCustomer(username, pageable)`, `orders.findAll(pageable)`. Filtering `result.getContent()` afterwards breaks the page and the total.'
          : '`user.is_support`, `user.username`, `Order.objects.filter(customer=...)`, `Order.objects.all()`. The provided `paginate` counts and slices the queryset in SQL.',
        java
          ? '`if (!user.isSupport()) result = orders.findByCustomer(user.username(), pageable); else if (customer != null) ... else ...`'
          : '`if not user.is_support: orders = Order.objects.filter(customer=user.username)` then the support cases.',
      ],
      references: [
        'owasp-bola',
        'filter-before-paging',
        'project-current-user',
        java ? 'project-repositories' : 'project-models',
        java ? 'spring-derived-queries' : 'django-querysets',
      ],
      verifiedBy: [
        'customer-lists-own-orders',
        'support-reads-but-cannot-change',
        'hidden:list-scope',
        'hidden:paging',
      ],
    },
    {
      id: 'check-read-access',
      title: 'Check ownership when reading an order',
      description: java
        ? 'In `findReadable`, return the order only if the user owns it or is a support agent; otherwise empty, exactly as for an id that does not exist.'
        : 'In `readable_order`, return the order only if the user owns it or is a support agent; otherwise None, exactly as for an id that does not exist.',
      file: access,
      region: 'read-access-check',
      acceptance: [
        'Another customer’s order: 404 with `{ "detail": "Order not found." }`, the same as a missing id.',
        'The owner and support agents get 200.',
      ],
      concepts: ['Object-level authorization', '404 versus 403'],
      hints: [
        'Being signed in proves who the caller is, not that order 1 is theirs. Compare the order’s owner with the caller, and hide the difference between "not yours" and "does not exist".',
        java
          ? '`order.getCustomer()` is the owner’s username. `Optional.filter(predicate)` keeps the value only when the predicate is true; `orders.findByIdAndCustomer(id, username)` puts the owner in SQL.'
          : '`order.customer` is the owner’s username. `Order.objects.filter(pk=order_id, customer=user.username).first()` returns None for someone else’s order.',
        java
          ? '`return orders.findById(orderId).filter(order -> user.isSupport() || ...);`'
          : 'Pick the queryset by role (`Order.objects.all()` for support, filtered by `customer` otherwise), then `.filter(pk=order_id).first()`.',
      ],
      references: [
        'owasp-bola',
        'hide-with-404',
        'project-order-access',
        'project-current-user',
        'http-404',
      ],
      verifiedBy: ['other-customers-order-not-found', 'hidden:object-access'],
    },
    {
      id: 'check-write-access',
      title: 'Check ownership when changing an order',
      description: java
        ? 'In `requireModifiable` (used by `PATCH` and `DELETE`), answer 404 when the user may not read the order, and 403 (`ChangeNotAllowedException`) when the user is a support agent.'
        : 'In `modifiable_order` (used by `PATCH` and `DELETE`), raise NotFound when the user may not read the order, and PermissionDenied (403) when the user is a support agent.',
      file: access,
      region: 'write-access-check',
      acceptance: [
        'Another customer’s `PATCH` or `DELETE`: 404, nothing changes.',
        'Support’s `PATCH` or `DELETE`: 403, nothing changes.',
        'The owner can change and cancel the order.',
      ],
      concepts: ['Separate read and write permissions', 'Order of checks'],
      hints: [
        'A write is allowed for fewer people than a read: start from "may this user see it?" (404 if not), then ask "may they change it?" (403 if not).',
        java
          ? 'Reuse `requireReadable(user, orderId)` for the 404, then `user.isSupport()` and `throw new ChangeNotAllowedException("...")`.'
          : 'Reuse `require_readable(user, order_id)` for the 404, then `user.is_support` and `raise PermissionDenied("...")`.',
        java
          ? '`CustomerOrder order = requireReadable(user, orderId); if (user.isSupport()) throw ...; return order;`'
          : '`order = require_readable(user, order_id)`; `if user.is_support: raise PermissionDenied(...)`; `return order`',
      ],
      references: ['hide-with-404', 'project-order-access', 'http-403', 'http-404'],
      verifiedBy: [
        'owner-changes-and-cancels',
        'support-reads-but-cannot-change',
        'hidden:object-access',
        'hidden:support-role',
      ],
      requires: ['check-read-access'],
    },
    {
      id: 'protect-item-route',
      title: 'Protect the item route',
      description:
        '`GET /api/orders/{orderId}/items/{itemId}` loads the item by its id only. Check that the caller may read the order, then find the item only among that order’s items.',
      file: controller,
      region: 'item-route-check',
      acceptance: [
        'An item of another customer’s order: 404.',
        'An item of another order, requested under the caller’s own order id: 404.',
        'The owner and support read the item.',
      ],
      concepts: ['Nested resources', 'Parent-child consistency'],
      hints: [
        'Two ids arrive in the URL. Checking the order alone is not enough: `/orders/<mine>/items/<someone else’s item>` must not work either.',
        java
          ? '`access.requireReadable(user, orderId)` and `items.findByIdAndOrderId(itemId, order.getId())`; `ItemNotFoundException` answers 404.'
          : '`require_readable(request.user, order_id)` and `order.items.filter(pk=item_id).first()`; `raise NotFound("Item not found.")`.',
        java
          ? '`CustomerOrder order = access.requireReadable(user, orderId); OrderItem item = items.findByIdAndOrderId(...).orElseThrow(ItemNotFoundException::new);`'
          : '`order = require_readable(...)`, then look the item up through `order.items` and raise NotFound when it is None.',
      ],
      references: [
        'owasp-bola',
        'project-order-access',
        java ? 'project-repositories' : 'project-models',
      ],
      verifiedBy: ['nested-routes-check-the-order', 'hidden:nested-routes'],
      requires: ['check-read-access'],
    },
    {
      id: 'protect-invoice-route',
      title: 'Protect the invoice route',
      description:
        '`GET /api/orders/{orderId}/invoice` (the route from the incident) loads the invoice of any order. Check that the caller may read the order first.',
      file: controller,
      region: 'invoice-route-check',
      acceptance: [
        'The invoice of another customer’s order: 404 with `{ "detail": "Order not found." }`.',
        'The owner and support get the invoice.',
      ],
      concepts: ['Nested resources', 'Consistent checks on every route'],
      hints: [
        'This endpoint was added later than the others and skipped the check they share. The order id in the URL needs the same check as `GET /api/orders/{id}`.',
        java
          ? '`access.requireReadable(user, orderId)` returns the order or answers 404; then `invoices.findByOrderId(order.getId())`.'
          : '`require_readable(request.user, order_id)` returns the order or raises NotFound; then the invoice of that order.',
        java
          ? 'Two lines: `CustomerOrder order = access.requireReadable(user, orderId);` then the existing lookup with `order.getId()`.'
          : 'Two steps: `order = require_readable(request.user, order_id)`, then `Invoice.objects.filter(order=order).first()`.',
      ],
      references: ['owasp-bola', 'project-order-access', 'http-404'],
      verifiedBy: ['nested-routes-check-the-order', 'hidden:nested-routes'],
      requires: ['check-read-access'],
    },
  ];
  return {
    modes: ['guided', 'interview'],
    tasks,
    references: [
      bola,
      notFoundVersus403,
      filterBeforePaging,
      userTopic,
      dataTopic,
      accessTopic,
      ...frameworkTopics,
      HTTP_TOPICS.unauthorized,
      HTTP_TOPICS.forbidden,
      HTTP_TOPICS.notFound,
    ],
  };
}

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
