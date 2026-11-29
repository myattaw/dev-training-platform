import type { WebChallengeSource, WebImplementationGuide, WebTest } from '@pracstack/content-model';
import { angularImplementation } from '../angular';
import { challengeDir, readMutants, type Mutant } from '../helpers';
import { topics } from '../references/angular';
import { button, click, items, role, see, step, text, uiTest, waitForApi } from '../ui';

/**
 * Product Catalog (Angular, medium): HttpClient in an injectable service, and
 * the loading / error / data states of a request kept in signals, with a retry.
 * The mock API answers after 600 ms, so the loading state is observable.
 */
const dir = challengeDir(import.meta.url);

const PRODUCTS = items('Products');
const LOADING = text('Loading products…');
const ALERT = role('alert');
const ERROR_TEXT = 'Products could not be loaded. Please try again.';
const TRY_AGAIN = button('Try again');
const EMPTY = text('No products available.');
const PRODUCTS_GET = { method: 'GET', path: '/api/products' } as const;
const fails = (times: number) => ({
  behaviors: [{ method: 'GET' as const, path: '/api/products', status: 500, times }],
});

const product = (
  id: number,
  name: string,
  category: string,
  priceCents: number,
  inStock: boolean,
) => ({ id, name, category, priceCents, inStock });

const CATALOG = [
  product(1, 'Trailhead 2 Tent', 'Camping', 24900, true),
  product(2, 'Summit Down Jacket', 'Clothing', 18950, true),
  product(3, 'Alpine Trekking Poles', 'Hiking', 7999, false),
  product(4, 'Ridge 45L Backpack', 'Hiking', 13900, true),
  product(5, 'Canyon Water Filter', 'Camping', 4495, true),
  product(6, 'Glacier Sleeping Bag', 'Camping', 15900, false),
  product(7, 'Coastal Rain Shell', 'Clothing', 12000, true),
  product(8, 'Basecamp Stove', 'Camping', 6450, true),
];

const visibleTests: readonly WebTest[] = [
  uiTest(
    'shows-loading',
    'loading',
    'A loading message shows while the products load, and goes away after',
    [
      step(
        undefined,
        see.visible(role('status'), 'a status element is shown while loading'),
        see.text(role('status'), { contains: 'Loading products…' }),
      ),
      step(waitForApi(), see.hidden(LOADING, 'the loading message is gone')),
    ],
  ),
  uiTest('shows-products', 'products', 'The catalog lists every product with its price', [
    step(
      waitForApi(),
      see.count(PRODUCTS, 8, 'eight products are listed'),
      see.texts(PRODUCTS, {
        includes: ['Trailhead 2 Tent', 'Camping', '$249.00', 'Alpine Trekking Poles', '$79.99'],
      }),
      see.texts(PRODUCTS, {
        someMatch: ['Trailhead 2 Tent.*In stock', 'Alpine Trekking Poles.*Out of stock'],
        says: 'each product says “In stock” or “Out of stock”',
      }),
    ),
  ]),
  uiTest(
    'shows-error',
    'errors',
    'When the API fails, an alert explains it and offers Try again',
    [
      step(
        waitForApi(),
        see.text(ALERT, { contains: ERROR_TEXT }),
        see.visible(TRY_AGAIN),
        see.count(PRODUCTS, 0, 'no products are listed'),
      ),
    ],
    { api: fails(1) },
  ),
  uiTest(
    'try-again',
    'retry',
    'Try again sends a new request and shows the products',
    [
      step(waitForApi(), see.visible(TRY_AGAIN)),
      step(click(TRY_AGAIN)),
      step(
        waitForApi(),
        see.count(PRODUCTS, 8),
        see.hidden(ALERT, 'the alert is gone'),
        see.requests({ where: PRODUCTS_GET, times: 2, says: 'two GET /api/products requests' }),
      ),
    ],
    { api: fails(1) },
  ),
  uiTest('one-request', 'requests', 'Opening the page sends exactly one request', [
    step(
      waitForApi(),
      see.requests({ where: PRODUCTS_GET, times: 1, says: 'exactly one GET /api/products' }),
      see.count(PRODUCTS, 8),
    ),
  ]),
];

const OTHER = [
  product(11, 'Kayak Paddle', 'Water', 123456, true),
  product(12, 'Dry Bag 20L', 'Water', 2999, false),
  product(13, 'Headlamp 400', 'Camping', 3500, true),
];

const hiddenTests: readonly WebTest[] = [
  uiTest(
    'other-products',
    'products',
    'The list shows what the API returns, with formatted prices and stock',
    [
      step(
        waitForApi(),
        see.count(PRODUCTS, 3),
        see.texts(PRODUCTS, {
          inOrder: ['Kayak Paddle', 'Dry Bag 20L', 'Headlamp 400'],
        }),
        see.texts(PRODUCTS, {
          someMatch: [
            'Kayak Paddle.*\\$1,234\\.56.*In stock',
            'Dry Bag 20L.*\\$29\\.99.*Out of stock',
          ],
        }),
        see.texts(PRODUCTS, { notContains: 'Trailhead' }),
      ),
    ],
    { api: { collections: { products: OTHER } } },
  ),
  uiTest(
    'empty-catalog',
    'empty',
    'An empty catalog says so, but only once it has loaded',
    [
      step(
        undefined,
        see.visible(LOADING),
        see.hidden(EMPTY, '“No products available.” is not shown while loading'),
      ),
      step(waitForApi(), see.visible(EMPTY), see.count(PRODUCTS, 0), see.hidden(LOADING)),
    ],
    { api: { collections: { products: [] } } },
  ),
  uiTest(
    'error-ends-loading',
    'errors',
    'After a failure the loading message goes away and no list is shown',
    [
      step(
        waitForApi(),
        see.hidden(LOADING, 'the loading message is gone after the failure'),
        see.text(ALERT, { contains: ERROR_TEXT }),
        see.hidden(EMPTY),
      ),
    ],
    { api: fails(1) },
  ),
  uiTest(
    'retry-clears-error',
    'retry',
    'Try again shows the loading state, then the products without the alert',
    [
      step(waitForApi(), see.visible(TRY_AGAIN)),
      step(click(TRY_AGAIN), see.visible(LOADING), see.hidden(ALERT)),
      step(
        waitForApi(),
        see.hidden(ALERT, 'the alert is gone after a successful retry'),
        see.count(PRODUCTS, 8),
        see.hidden(LOADING),
      ),
    ],
    { api: fails(1) },
  ),
  uiTest(
    'retry-fails-again',
    'retry',
    'A retry that fails again shows the alert again',
    [
      step(waitForApi()),
      step(click(TRY_AGAIN)),
      step(
        waitForApi(),
        see.text(ALERT, { contains: ERROR_TEXT }),
        see.hidden(LOADING),
        see.requests({ where: PRODUCTS_GET, times: 2 }),
      ),
    ],
    { api: fails(2) },
  ),
  uiTest(
    'one-request-each',
    'requests',
    'Each load sends exactly one request',
    [step(waitForApi(), see.requests({ where: PRODUCTS_GET, times: 1 }), see.count(PRODUCTS, 3))],
    { api: { collections: { products: OTHER } } },
  ),
];

const guide: WebImplementationGuide = {
  modes: ['guided', 'interview', 'open'],
  tasks: [
    {
      id: 'fetch-products',
      title: 'Fetch the products',
      description:
        'Implement `ProductService.list()`: send `GET /api/products` with the injected `HttpClient` and return the typed observable.',
      file: 'src/app/products/product.service.ts',
      region: 'list',
      acceptance: [
        'Opening the page sends one `GET /api/products`.',
        'The observable emits the API’s `Product[]`.',
      ],
      concepts: ['HttpClient', 'injectable services', 'typed responses'],
      hints: [
        'A service hides where data comes from: the component asks for products, and the service knows the URL.',
        '`this.http.get<T>(url)` returns a cold `Observable<T>`: nothing is sent until someone subscribes.',
        '`return this.http.get<Product[]>(…);` with the path from the instructions.',
      ],
      references: ['ng-injectable', 'ng-http-get'],
      verifiedBy: ['shows-products', 'one-request', 'hidden:products'],
    },
    {
      id: 'request-state',
      title: 'Keep the request state in signals',
      description:
        'The component keeps three signals: the loaded `products`, `loading` (a request is in flight) and `failed` (the last request failed).',
      file: 'src/app/products/product-catalog.ts',
      region: 'state',
      acceptance: [
        'The template reads every state from a signal, so the page updates when they change.',
      ],
      concepts: ['signal', 'UI state'],
      hints: [
        'A request has three things the page shows: the data, whether it is still coming, and whether it went wrong.',
        '`signal<readonly Product[]>([])` and `signal(false)` are writable signals; `set` changes them.',
        'The provided declarations work as they are: the work is in `load()` and the template.',
      ],
      references: ['ng-signal'],
      verifiedBy: ['shows-loading', 'shows-products'],
    },
    {
      id: 'load-products',
      title: 'Load the products',
      description:
        'In `load()`, turn `loading` on, subscribe once to `productService.list()`, store the products when they arrive, and turn `loading` off.',
      file: 'src/app/products/product-catalog.ts',
      region: 'load',
      acceptance: [
        'The products appear once the response arrives.',
        'Exactly one request is sent per load.',
      ],
      concepts: ['subscribe', 'signal set', 'cold observables'],
      hints: [
        'Set the state before the request starts and again when its answer arrives; subscribe only once, because every subscription sends its own request.',
        '`observable.subscribe({ next: (value) => …, error: (err) => … })` handles both outcomes in one subscription.',
        '`this.loading.set(true); this.productService.list().subscribe({ next: (products) => { … }, error: … });`',
      ],
      references: ['rx-subscribe', 'ng-signal'],
      verifiedBy: ['shows-products', 'one-request', 'hidden:requests'],
      requires: ['fetch-products'],
    },
    {
      id: 'show-loading',
      title: 'Show the loading state',
      description:
        'While `loading()` is true, show a `<p role="status">` with “Loading products…”.',
      file: 'src/app/products/product-catalog.html',
      region: 'loading',
      acceptance: [
        'The message shows right after the page opens.',
        'It goes away when the response (or the failure) arrives.',
      ],
      concepts: ['@if', 'status role'],
      hints: [
        'The page reads the `loading` signal; the element exists only while it is true.',
        '`@if (loading()) { … }`; `role="status"` lets screen readers announce the message.',
        '`@if (loading()) { <p role="status">…</p> }` with the exact text from the instructions.',
      ],
      references: ['ng-if'],
      verifiedBy: ['shows-loading', 'hidden:empty'],
      requires: ['load-products'],
    },
    {
      id: 'handle-errors',
      title: 'Handle a failed request',
      description:
        'When the request fails, set `failed` and turn `loading` off, so the page can show the alert instead of a list.',
      file: 'src/app/products/product-catalog.ts',
      region: 'load',
      acceptance: ['A 500 response shows the alert and no loading message.'],
      concepts: ['error callback', 'HttpErrorResponse'],
      hints: [
        'An HTTP error ends the observable with an error notification instead of a value: handle it in the same subscription.',
        'The `error` callback of `subscribe({ … })` receives an `HttpErrorResponse`; you only need to know it failed.',
        '`error: () => { this.failed.set(true); … }` — and remember the loading state.',
      ],
      references: ['ng-http-error', 'rx-subscribe'],
      verifiedBy: ['shows-error', 'hidden:errors'],
      requires: ['load-products'],
    },
    {
      id: 'show-error',
      title: 'Show the error',
      description:
        'When the last request failed, show a `<div role="alert">` with “Products could not be loaded. Please try again.” and a “Try again” button that calls `load()`.',
      file: 'src/app/products/product-catalog.html',
      region: 'error',
      acceptance: ['The alert and its button show after a failure, and only then.'],
      concepts: ['@if', 'alert role', 'event binding'],
      hints: [
        'Show the alert from the `failed` signal; the button starts a new load.',
        '`role="alert"` announces the message; `(click)="load()"` calls the component method.',
        '`@if (failed()) { <div role="alert"> … <button type="button" (click)="load()">Try again</button></div> }`.',
      ],
      references: ['ng-if', 'ng-event-binding'],
      verifiedBy: ['shows-error', 'try-again', 'hidden:errors'],
      requires: ['handle-errors'],
    },
    {
      id: 'retry',
      title: 'Try again',
      description:
        'Make `load()` start from a clean state: a retry clears the previous failure, shows the loading message, and shows the products when the new request succeeds.',
      file: 'src/app/products/product-catalog.ts',
      region: 'load',
      acceptance: [
        'Try again sends a second request.',
        'While it runs the alert is gone; after it succeeds the products show.',
      ],
      concepts: ['resetting state', 'retry by user action'],
      hints: [
        'A retry is just another load: whatever the previous one left behind must be reset when the next one starts.',
        'Reset `failed` with `set(false)` at the start of `load()`, next to `loading.set(true)`.',
        '`this.loading.set(true); this.failed.set(false); …`',
      ],
      references: ['ng-signal', 'rx-retry'],
      verifiedBy: ['try-again', 'hidden:retry'],
      requires: ['load-products', 'show-error'],
    },
    {
      id: 'show-products',
      title: 'Show the products',
      description:
        'Once loaded (not while loading, not after a failure), show `<ul aria-label="Products">` with one item per product: name, category, formatted price and “In stock” or “Out of stock”. An empty list shows “No products available.” instead.',
      file: 'src/app/products/product-catalog.html',
      region: 'product-list',
      acceptance: [
        'Each product reads like “Trailhead 2 Tent Camping $249.00 In stock”.',
        '“No products available.” shows only for a loaded, empty list.',
      ],
      concepts: ['@for and track', '@if / @else', 'formatting'],
      hints: [
        'Three states share this spot: show the list only when the products are really loaded, and the empty message only when that list is empty.',
        '`@for (product of products(); track product.id)`; `{{ formatPrice(product.priceCents) }}`; `@if (product.inStock) { … } @else { … }`.',
        'Wrap everything in `@if (!loading() && !failed()) { <ul aria-label="Products"> … </ul> @if (products().length === 0) { … } }`.',
      ],
      references: ['ng-for', 'ng-if', 'project-format-price'],
      verifiedBy: ['shows-products', 'hidden:products', 'hidden:empty'],
      requires: ['load-products'],
    },
  ],
  references: topics(
    'ng-injectable',
    'ng-http-get',
    'ng-http-error',
    'rx-subscribe',
    'rx-retry',
    'ng-signal',
    'ng-if',
    'ng-for',
    'ng-event-binding',
  ).concat([
    {
      id: 'project-format-price',
      title: 'formatPrice(cents)',
      source: 'project',
      section: 'Provided code',
      summary:
        'Formats a price in cents as US dollars, with thousands separators. The component exposes it to the template as `formatPrice`.',
      signatures: ['formatPrice(cents: number): string'],
      example: "formatPrice(123456) // '$1,234.56'",
    },
  ]),
};

export const source: WebChallengeSource = {
  challenge: {
    id: 'product-catalog',
    version: 1,
    title: 'Build a Product Catalog',
    summary:
      'Load products over HTTP from an injectable service, and show the loading, error and data states with signals, including a Try again button.',
    difficulty: 'medium',
    category: 'frontend',
    stack: 'frontend',
    frontend: {
      mockApi: {
        basePath: '/api',
        latencyMs: 600,
        collections: [{ name: 'products', items: CATALOG }],
      },
    },
    estimatedMinutes: 45,
    access: 'free',
    competencies: ['angular', 'angular-http', 'rest-apis', 'frontend-state', 'accessibility'],
    prerequisiteSkills: [
      'angular/ng-signals',
      'angular/ng-services-inject',
      'angular/ng-if-switch',
      'angular/ng-for-track',
    ],
    objectives: [
      'Call a REST API with HttpClient from an injectable service, with a typed response.',
      'Model a request’s loading, error and data states with signals.',
      'Show a user-facing error with a retry, and subscribe exactly once per load.',
    ],
    learning: {
      primary: [
        'HttpClient GET in a service',
        'loading / error / data states',
        'error handling and retry',
        'one subscription per request',
      ],
      supporting: ['@if / @for in templates', 'status and alert roles'],
      provided: [
        'The Product model and price formatting (formatPrice)',
        'The page, the component’s constructor and its styles',
        'Angular workspace, bootstrap and build configuration',
        'A mock product API (600 ms latency)',
      ],
      extensions: [
        'Rewrite the component with `httpResource` or `toSignal`',
        'Retry automatically once with `retry(1)` before showing the alert',
        'Filter the catalog by category',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Fieldline Outdoor Gear is moving its catalog page to a REST API. The page, the model and the styles are ready; you fetch the products in `src/app/products/product.service.ts` and handle the request’s states in `src/app/products/product-catalog.ts` and its template `product-catalog.html`.',
      },
      {
        kind: 'list',
        items: [
          '`ProductService.list()` sends `GET /api/products` and returns the `Product[]` it answers. Opening the page sends exactly one request.',
          'While the products load, show a status element (`role="status"`) with “Loading products…”.',
          'Once loaded, show a list named “Products” (`<ul aria-label="Products">`) with one item per product: its name, category, price formatted with `formatPrice` (e.g. “$1,234.56”) and “In stock” or “Out of stock”.',
          'A loaded but empty list shows “No products available.” (never while loading or after a failure).',
          'When the request fails, show an alert (`role="alert"`) with “Products could not be loaded. Please try again.” and a button “Try again” that loads the products again.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'The mock API answers after 600 ms, so you can see the loading state in the preview. Run the tests to build the app and check your work. The styles are provided and are not graded.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/products',
        summary: 'Every product of the catalog.',
        responses: ['200 OK with an array of products', '500 when the catalog service fails'],
      },
    ],
    hints: [
      'Every `subscribe` to an `HttpClient` observable sends a request: subscribe once per load.',
      'A retry is just another load: reset what the previous one left behind.',
    ],
    visibleTests,
  },
  hiddenTests,
  implementations: [
    angularImplementation(dir, {
      status: 'available',
      database: 'none',
      editable: [
        'src/app/products/product.service.ts',
        'src/app/products/product-catalog.ts',
        'src/app/products/product-catalog.html',
      ],
      entryFile: 'src/app/products/product-catalog.ts',
      guide,
    }),
  ],
};

export const mutants: readonly Mutant[] = readMutants(dir, 'angular');
