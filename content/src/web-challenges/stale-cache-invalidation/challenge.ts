import type {
  WebChallengeSource,
  WebImplementationGuide,
  WebReferenceTopic,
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
import { CACHING_TOPICS } from '../references/caching';
import { HTTP_TOPICS } from '../references/http';

/**
 * Enterprise incident: the storefront caches product pages, category listings
 * and search results (cache-aside, 60-minute TTL on a fake clock), and admin
 * price changes stay invisible for up to an hour. Bugs: the detail key ignores
 * the currency (one currency served to everybody), the update evicts one key
 * only (no other currencies, no listings, no search results), and it evicts
 * inside the transaction, so a concurrent reader re-caches the old row.
 *
 * The provided cache records every hit, miss and eviction per request
 * (GET /api/_diagnostics/cache/last-request). The race is graded
 * deterministically: a request that sends `X-Simulate-Concurrent-Reader: true`
 * makes every eviction of a cached entry trigger a read of that entry on another
 * thread (through its last loader), which the evicting thread waits for. Evicted
 * before the commit, that read caches the old row; after the commit, the new one.
 *
 * Tests share one running application, so each uses its own products and
 * categories: 1 (desks, never listed), 5 (lamps) and 20 (lighting) visible;
 * 3, 4 (chairs), 8 (storage → shelving, 13), 14 (decor), 10 and 12
 * (accessories), 16 (ergonomics), 17, 18 hidden.
 */
const dir = challengeDir(import.meta.url);

const CONCURRENT_READER = { 'X-Simulate-Concurrent-Reader': 'true' };

const product = (id: number, currency: string, price: number) =>
  http.get(`/api/products/${id}?currency=${currency}`, {
    status: 200,
    json: [json.equals('id', id), json.equals('price', price), json.equals('currency', currency)],
  });

const update = (
  id: number,
  name: string,
  category: string,
  priceUsd: number,
  requestHeaders?: Readonly<Record<string, string>>,
) =>
  http.put(
    `/api/admin/products/${id}`,
    { name, category, priceUsd },
    {
      status: 200,
      json: [json.equals('id', id), json.equals('price', priceUsd), json.equals('currency', 'USD')],
      ...(requestHeaders ? { requestHeaders } : {}),
    },
  );

const lastRequest = (hits: number, misses: number) =>
  http.get('/api/_diagnostics/cache/last-request', {
    status: 200,
    json: [
      json.equals('hits', hits),
      json.equals('misses', misses),
      json.equals('servedFromCache', hits > 0 && misses === 0),
    ],
  });

const DIAGNOSTICS_SUMMARY =
  '`GET /api/_diagnostics/cache/last-request` reports the cache operations of the previous request: `{ "method", "path", "hits", "misses", "evictions", "concurrentReads", "servedFromCache", "operations": [{ "key", "kind" }] }`. `GET /api/_diagnostics/cache` lists the cached keys with the minutes until they expire, and the clock. `POST /api/_diagnostics/clock/advance?minutes=61` moves the cache clock forward (entries live 60 minutes). A request that sends the header `X-Simulate-Concurrent-Reader: true` turns on the concurrent storefront reader for that request: every eviction of a cached entry is immediately followed by a storefront read of that entry on another thread, which misses, loads it from the database and caches it. The Output tab shows every HIT, MISS and EVICT, the reader, and every SQL statement.';

const HTTP_REFERENCES: readonly WebReferenceTopic[] = [
  HTTP_TOPICS.ok,
  HTTP_TOPICS.badRequest,
  HTTP_TOPICS.notFound,
];

type Framework = 'spring-boot' | 'django';

function guide(framework: Framework): WebImplementationGuide {
  const spring = framework === 'spring-boot';
  const file = spring
    ? 'src/main/java/com/pracstack/storefront/catalog/StorefrontService.java'
    : 'catalog/services.py';
  return {
    modes: ['guided', 'interview'],
    tasks: [
      {
        id: 'currency-in-cache-key',
        title: 'Give every currency its own cache entry',
        description: spring
          ? '`productKey(id, currency)` ignores the currency, so whichever currency is read first after a miss is cached under `product:{id}` and served to everybody. Make the key contain every input that changes the cached value. The listing and search keys already do; the reads themselves are fine.'
          : '`product_key(product_id, currency)` ignores the currency, so whichever currency is read first after a miss is cached under `product:{id}` and served to everybody. Make the key contain every input that changes the cached value. The listing and search keys already do; the reads themselves are fine.',
        file,
        region: 'cached-storefront-reads',
        acceptance: [
          '`GET /api/products/1?currency=USD` and then `?currency=EUR` return different prices, each with its own currency.',
          'Reading the same product in the same currency twice is served from the cache the second time (`servedFromCache: true`).',
        ],
        concepts: ['Cache keys', 'Cache-aside'],
        hints: [
          'Read product 1 in USD, then in EUR, and look at `operations` in `GET /api/_diagnostics/cache/last-request`: was the EUR read a hit? Under which key?',
          'A cache key must name everything the cached value depends on: here the product id and the currency. Keep the format consistent with the other keys (`kind:id:currency`), because the eviction will build the same keys.',
          spring
            ? '`return "product:" + id + ":" + currency;`'
            : '`return f"product:{product_id}:{currency}"`',
        ],
        references: ['cache-invalidation', 'cache-aside', 'project-catalog-cache'],
        verifiedBy: ['detail-cached-per-currency', 'hidden:currencies', 'hidden:hit-rate'],
      },
      {
        id: 'evict-every-affected-entry',
        title: 'Evict every cached view of the changed product',
        description: spring
          ? '`updateProduct` evicts one key: the US dollar product page. Evict everything the change makes stale: the product page in every currency, the listing of its old and of its new category in every currency, and the search results (any of them may contain the product under its old or new name).'
          : '`update_product` evicts one key: the US dollar product page. Evict everything the change makes stale: the product page in every currency, the listing of its old and of its new category in every currency, and the search results (any of them may contain the product under its old or new name).',
        file,
        region: 'catalog-update-eviction',
        acceptance: [
          'After a price change, the product page in USD, EUR and GBP, its category listing and matching search results all show the new price on the next request.',
          'A product moved to another category disappears from the old listing and appears in the new one.',
          'Reads are still cached: the second identical read is a hit.',
        ],
        concepts: ['Cache invalidation', 'Key prefixes'],
        hints: [
          'Prime the caches (product page in two currencies, its category, a search that finds it), change the price, and read them again: which ones are still old? `GET /api/_diagnostics/cache` lists the cached keys.',
          spring
            ? 'Loop over `Currencies.SUPPORTED` and `cache.evict(...)` the keys built with `productKey` and `categoryKey`. Read the old category before calling `product.update(...)`. You cannot list every search text that matches, so evict them all with `cache.evictByPrefix("search:")`.'
            : 'Loop over `SUPPORTED` and `cache.evict(...)` the keys built with `product_key` and `category_key`. Remember the old category before changing the product. You cannot list every search text that matches, so evict them all with `cache.evict_prefix("search:")`.',
          spring
            ? '`String oldCategory = product.getCategory();` then, for each currency: `cache.evict(productKey(id, currency)); cache.evict(categoryKey(oldCategory, currency)); cache.evict(categoryKey(update.category(), currency));` and finally `cache.evictByPrefix("search:");`.'
            : '`old_category = product.category`, then `for currency in SUPPORTED:` evict `product_key(product_id, currency)`, `category_key(old_category, currency)` and `category_key(category, currency)`; finally `cache.evict_prefix("search:")`.',
        ],
        references: ['cache-invalidation', 'project-catalog-cache', 'project-diagnostics'],
        verifiedBy: [
          'price-change-visible-everywhere',
          'hidden:listings',
          'hidden:search',
          'hidden:currencies',
        ],
        requires: ['currency-in-cache-key'],
      },
      {
        id: 'evict-after-commit',
        title: 'Evict after the commit, not before',
        description: spring
          ? 'The evictions run inside the `@Transactional` method, before the commit. A storefront request that arrives in between misses the cache, reads the old row (the new one is not committed yet) and caches it for another hour. Run the evictions after the transaction commits. Send the update with the header `X-Simulate-Concurrent-Reader: true` to reproduce it.'
          : 'The evictions run inside the `@transaction.atomic` function, before the commit. A storefront request that arrives in between misses the cache, reads the old row (the new one is not committed yet) and caches it for another hour. Run the evictions after the transaction commits. Send the update with the header `X-Simulate-Concurrent-Reader: true` to reproduce it.',
        file,
        region: 'catalog-update-eviction',
        acceptance: [
          'An update sent with `X-Simulate-Concurrent-Reader: true` is visible on the next read of every view (product page, listing, search).',
          'A rejected update (validation, unknown product) changes nothing.',
        ],
        concepts: ['Transaction commit', 'Race conditions', 'After-commit callbacks'],
        hints: [
          'Prime product 20, then send the update with `X-Simulate-Concurrent-Reader: true` and read the Output tab: what did the concurrent reader load, and when did the commit happen?',
          spring
            ? 'Register the evictions on the transaction: `TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() { @Override public void afterCommit() { ... } })`. `afterCommit` runs on the same thread right after the commit, and never after a rollback. (A non-transactional method that saves first and evicts afterwards works too.)'
            : '`transaction.on_commit(func)` runs `func()` right after the outermost atomic block commits, and never after a rollback. (Evicting after the `with transaction.atomic():` block, in a function that is not atomic itself, works too.)',
          spring
            ? 'Keep the update in the transaction, collect the evictions in an `afterCommit()` callback (the variables it uses must be effectively final: `id`, `oldCategory`, `update`), and register it before returning.'
            : 'Wrap the evictions in a nested function `def evict_changed_entries(): ...` and call `transaction.on_commit(evict_changed_entries)` inside `update_product`.',
        ],
        references: [
          'eviction-before-commit',
          spring ? 'spring-after-commit' : 'django-on-commit',
          'project-diagnostics',
        ],
        verifiedBy: ['update-during-concurrent-read', 'hidden:race'],
        requires: ['evict-every-affected-entry'],
      },
    ],
    references: [
      CACHING_TOPICS.cacheAside,
      CACHING_TOPICS.invalidation,
      CACHING_TOPICS.evictionRace,
      spring ? CACHING_TOPICS.springAfterCommit : CACHING_TOPICS.djangoOnCommit,
      {
        id: 'project-catalog-cache',
        title: spring
          ? 'CatalogCache and Currencies (provided)'
          : 'catalog/cache.py and currencies (provided)',
        source: 'project',
        section: 'Project code',
        summary: spring
          ? '`cache.getOrLoad(key, loader)`: a hit returns the cached value; a miss calls the loader (a database read), caches the result for 60 minutes and returns it; a loader that throws caches nothing. `cache.evict(key)` removes one key, `cache.evictByPrefix(prefix)` every key starting with the prefix. Nothing else removes an entry before it expires. `Currencies.SUPPORTED` is `["USD", "EUR", "GBP"]`; `ProductView.of(product, currency)` converts the price.'
          : '`cache.get_or_load(key, loader)`: a hit returns the cached value; a miss calls `loader()` (a database read), caches the result for 60 minutes and returns it; a loader that raises caches nothing. `cache.evict(key)` removes one key, `cache.evict_prefix(prefix)` every key starting with the prefix. Nothing else removes an entry before it expires. `SUPPORTED` is `("USD", "EUR", "GBP")`; `product_json(product, currency)` converts the price.',
        signatures: spring
          ? [
              '<T> T getOrLoad(String key, Supplier<T> loader)',
              'void evict(String key)',
              'void evictByPrefix(String prefix)',
              'static final List<String> Currencies.SUPPORTED',
            ]
          : [
              'cache.get_or_load(key, loader)',
              'cache.evict(key)',
              'cache.evict_prefix(prefix)',
              'SUPPORTED = ("USD", "EUR", "GBP")',
            ],
      },
      {
        id: 'project-diagnostics',
        title: 'Cache diagnostics (provided)',
        source: 'project',
        section: 'Project code',
        summary: DIAGNOSTICS_SUMMARY,
        example:
          '# HTTP client, one run:\nGET /api/products/1?currency=EUR\nGET /api/products/1?currency=EUR\nGET /api/_diagnostics/cache/last-request\n# → { "hits": 1, "misses": 0, "servedFromCache": true, ... }',
      },
      ...HTTP_REFERENCES,
    ],
  };
}

export const source: WebChallengeSource = {
  challenge: {
    id: 'stale-cache-invalidation',
    version: 1,
    title: 'Fix Stale Prices in the Product Cache',
    summary:
      'An admin changed prices, but the storefront kept showing the old ones for an hour, and some shoppers saw prices in the wrong currency. Fix the cache keys and evict every stale view after the commit, without giving up the cache.',
    difficulty: 'medium',
    category: 'performance',
    estimatedMinutes: 40,
    access: 'free',
    competencies: ['caching', 'spring-boot', 'django', 'production-support', 'troubleshooting'],
    prerequisiteSkills: [],
    objectives: [
      'Explain how cache-aside works and why the TTL bounds staleness but does not make writes visible.',
      'Design cache keys that contain every input of the cached value (here, the currency).',
      'Find every cached view a write makes stale (detail variants, listings, search results) and evict them.',
      'Explain the race between an eviction and an uncommitted write, and evict after the commit.',
    ],
    learning: {
      primary: [
        'Cache keys that include every parameter of the cached value.',
        'Invalidating every affected entry on a write: all variants of the detail, old and new listings, search results.',
        'Evicting after the commit instead of inside the transaction.',
      ],
      supporting: [
        'Reading hit and miss counters to confirm that caching still works after a fix.',
        'After-commit callbacks: `TransactionSynchronization.afterCommit` (Spring Boot) and `transaction.on_commit` (Django).',
        'Key prefixes to evict a family of keys.',
      ],
      provided: [
        'The project setup, the database (H2 or SQLite) with 20 products, and the currency conversion.',
        'The in-process cache (cache-aside, 60-minute TTL, a fake clock), with hit, miss and eviction logging.',
        'The storefront and admin endpoints with their validation; the diagnostics endpoints and the concurrent-reader simulation.',
      ],
      extensions: [
        'Distributed caches (Redis), cache versioning, write-through caching and HTTP caching (Cache-Control, ETag) are not part of this assignment.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Incident INC-5172, reported by the merchandising team on Monday morning: "We cut prices for the Cyber Monday sale at 08:00 through the admin API. The product pages showed the new prices, but the category pages and search kept the old ones until about 09:00, so customers complained at checkout. A few product pages even went back to the old price after we updated them. And a customer in Germany says the lamp page showed dollars, not euros." The storefront caches every read for 60 minutes. Your job is to make every admin change visible on the very next storefront read, while the storefront keeps serving repeated reads from the cache.',
      },
      { kind: 'heading', text: 'The contract' },
      {
        kind: 'list',
        items: [
          '`GET /api/products/{id}?currency=EUR` returns `{ "id", "name", "category", "price", "currency" }` with the price converted from US dollars (`USD`, `EUR` or `GBP`; default `USD`; anything else is 400 with `{ "errors": { "currency": [...] } }`). An unknown product is 404.',
          '`GET /api/categories/{category}/products?currency=...` and `GET /api/products/search?q=...&currency=...` return lists of products, by id. Search matches a part of the name, ignoring case (at least 2 characters).',
          '`PUT /api/admin/products/{id}` with `{ "name", "category", "priceUsd" }` changes the product and returns it in USD. Validation is provided (400 with `{ "errors": { ... } }`); an unknown product is 404.',
          'Every read is cached for 60 minutes (the TTL is provided and read-only). Repeated identical reads are served from the cache.',
          'After an admin update returns, the next read of every view shows the change: the product page in every currency, the listings of its old and new category, and every search result.',
          'This also holds when storefront requests arrive while the update is running (see the concurrent reader below).',
        ],
      },
      { kind: 'heading', text: 'Reproducing the incident' },
      {
        kind: 'list',
        items: [
          'Read a product in two currencies, then `GET /api/_diagnostics/cache/last-request`: it lists the hits, misses and evictions of the previous request and the keys involved. `GET /api/_diagnostics/cache` lists every cached key.',
          'Read a category listing, change a price with the admin API, and read the listing again.',
          'Send the update with the header `X-Simulate-Concurrent-Reader: true`. On a busy storefront, a popular entry is read again within milliseconds of being evicted; this header makes that happen every time: each eviction of a cached entry is immediately followed by a storefront read of that entry on another thread, which misses and caches what the database returns at that moment. The Output tab shows the order of events.',
          '`POST /api/_diagnostics/clock/advance?minutes=61` moves the cache clock past the TTL, like waiting an hour.',
        ],
      },
      { kind: 'heading', text: 'What is provided' },
      {
        kind: 'paragraph',
        text: 'You only change code inside the highlighted editable regions: the cache keys with the cached reads, and the admin update. The cache, the currency conversion, the endpoints and the diagnostics are provided and read-only, and making the TTL shorter or turning the cache off is not a fix: the tests check that repeated reads are still hits. The Tasks tab lists the steps with hints; the Reference tab explains the APIs.',
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox with a fresh database, and tests send it real HTTP requests, in order, against one running instance. Visible tests show their requests and expectations; hidden tests check other products and currencies, category moves, renamed products in search results, updates during concurrent reads, hit rates, expiry and validation, and report only their category.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/products/1?currency=EUR',
        summary: 'One product, its price in the currency (cached).',
        responses: ['200 OK with the product', '400 Bad Request (currency)', '404 Not Found'],
      },
      {
        method: 'GET',
        path: '/api/categories/lamps/products?currency=USD',
        summary: 'The products of a category, by id (cached).',
        responses: ['200 OK with a list of products'],
      },
      {
        method: 'GET',
        path: '/api/products/search?q=lamp&currency=GBP',
        summary: 'Products whose name contains the text, by id (cached).',
        responses: ['200 OK with a list of products', '400 Bad Request (q too short)'],
      },
      {
        method: 'PUT',
        path: '/api/admin/products/5',
        summary: 'Change a product (admin). Returns it in USD.',
        exampleBody: JSON.stringify(
          { name: 'Brass Desk Lamp', category: 'lamps', priceUsd: 59.0 },
          null,
          2,
        ),
        responses: [
          '200 OK with the product in USD',
          '400 Bad Request with { "errors": { ... } }',
          '404 Not Found',
        ],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/cache/last-request',
        summary: 'The cache operations of the previous request.',
        responses: ['200 OK with { "hits", "misses", "evictions", "servedFromCache", ... }'],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/cache',
        summary: 'The cached keys and the cache clock.',
        responses: ['200 OK with { "clock", "timeToLiveMinutes", "keys" }'],
      },
      {
        method: 'POST',
        path: '/api/_diagnostics/clock/advance?minutes=61',
        summary: 'Moves the cache clock forward.',
        responses: ['200 OK with { "clock" }'],
      },
    ],
    hints: [
      'Reproduce each symptom first, with the diagnostics: which key did each read use, and was it a hit?',
      'A cache key names everything the value depends on; an update evicts every key whose value it changed.',
      'An eviction inside the transaction can be undone by a reader that arrives before the commit: evict after it.',
    ],
    visibleTests: [
      test(
        'detail-cached-per-currency',
        'currencies',
        'A product read in USD and then in EUR returns each currency, and the repeated EUR read is a cache hit',
        [
          product(1, 'USD', 299),
          product(1, 'EUR', 275.08),
          lastRequest(0, 1),
          product(1, 'EUR', 275.08),
          lastRequest(1, 0),
        ],
      ),
      test(
        'price-change-visible-everywhere',
        'freshness',
        'After a price change, the product page in USD and GBP, the category listing and a search show the new price, and are cached again',
        [
          product(5, 'USD', 49),
          product(5, 'GBP', 38.71),
          http.get('/api/categories/lamps/products?currency=USD', {
            status: 200,
            json: [json.contains('', { id: 5, price: 49 })],
          }),
          http.get('/api/products/search?q=brass&currency=USD', {
            status: 200,
            json: [json.equals('length', 1), json.contains('', { id: 5, price: 49 })],
          }),
          update(5, 'Brass Desk Lamp', 'lamps', 59),
          product(5, 'USD', 59),
          product(5, 'GBP', 46.61),
          http.get('/api/categories/lamps/products?currency=USD', {
            status: 200,
            json: [
              json.contains('', { id: 5, price: 59 }),
              json.contains('', { id: 6, price: 129 }),
            ],
          }),
          http.get('/api/products/search?q=brass&currency=USD', {
            status: 200,
            json: [json.contains('', { id: 5, price: 59 })],
          }),
          product(5, 'USD', 59),
          lastRequest(1, 0),
        ],
      ),
      test(
        'update-during-concurrent-read',
        'race',
        'An update sent with X-Simulate-Concurrent-Reader: true is still visible on the next read of the product and its listing',
        [
          product(20, 'USD', 159),
          http.get('/api/categories/lighting/products?currency=USD', {
            status: 200,
            json: [json.contains('', { id: 20, price: 159 })],
          }),
          update(20, 'Pendant Light', 'lighting', 179, CONCURRENT_READER),
          product(20, 'USD', 179),
          http.get('/api/categories/lighting/products?currency=USD', {
            status: 200,
            json: [json.contains('', { id: 20, price: 179 })],
          }),
        ],
      ),
    ],
  },
  hiddenTests: [
    test(
      'every-currency-refreshed',
      'currencies',
      'refreshes the product page in every currency after a price change',
      [
        product(3, 'USD', 189),
        product(3, 'EUR', 173.88),
        product(3, 'GBP', 149.31),
        update(3, 'Mesh Task Chair', 'chairs', 199),
        product(3, 'GBP', 157.21),
        product(3, 'EUR', 183.08),
        product(3, 'USD', 199),
      ],
    ),
    test(
      'category-move-refreshes-both-listings',
      'listings',
      'removes a moved product from its old category listing and shows it in the new one',
      [
        http.get('/api/categories/storage/products?currency=USD', {
          status: 200,
          json: [json.equals('length', 2), json.contains('', { id: 8 })],
        }),
        http.get('/api/categories/shelving/products?currency=EUR', {
          status: 200,
          json: [json.equals('length', 1), json.notContains('', { id: 8 })],
        }),
        update(8, 'Oak Bookshelf', 'shelving', 149),
        http.get('/api/categories/storage/products?currency=USD', {
          status: 200,
          json: [
            json.equals('length', 1),
            json.notContains('', { id: 8 }),
            json.contains('', { id: 9 }),
          ],
        }),
        http.get('/api/categories/shelving/products?currency=EUR', {
          status: 200,
          json: [
            json.equals('length', 2),
            json.contains('', { id: 8, category: 'shelving', price: 137.08 }),
          ],
        }),
        product(8, 'USD', 149),
      ],
    ),
    test(
      'rename-refreshes-search',
      'search',
      'shows a renamed product in search results cached before the rename',
      [
        http.get('/api/products/search?q=ergonomic&currency=USD', {
          status: 200,
          json: [json.equals('length', 0)],
        }),
        http.get('/api/products/search?q=lounge&currency=EUR', {
          status: 200,
          json: [json.contains('', { id: 4, name: 'Lounge Chair', price: 321.08 })],
        }),
        update(4, 'Ergonomic Lounge Chair', 'chairs', 349),
        http.get('/api/products/search?q=ergonomic&currency=USD', {
          status: 200,
          json: [json.equals('length', 1), json.contains('', { id: 4, price: 349 })],
        }),
        http.get('/api/products/search?q=lounge&currency=EUR', {
          status: 200,
          json: [json.contains('', { id: 4, name: 'Ergonomic Lounge Chair' })],
        }),
      ],
    ),
    test(
      'concurrent-reader-every-view',
      'race',
      'keeps the product page, listing and search fresh when they are read during the update',
      [
        product(14, 'EUR', 41.4),
        http.get('/api/categories/decor/products?currency=EUR', {
          status: 200,
          json: [json.contains('', { id: 14, price: 41.4 })],
        }),
        http.get('/api/products/search?q=plant&currency=EUR', {
          status: 200,
          json: [json.contains('', { id: 14, price: 41.4 })],
        }),
        update(14, 'Plant Stand', 'decor', 55, CONCURRENT_READER),
        http.get('/api/_diagnostics/cache/last-request', {
          status: 200,
          json: [json.equals('method', 'PUT')],
        }),
        product(14, 'EUR', 50.6),
        http.get('/api/categories/decor/products?currency=EUR', {
          status: 200,
          json: [json.contains('', { id: 14, price: 50.6 }), json.contains('', { id: 15 })],
        }),
        http.get('/api/products/search?q=plant&currency=EUR', {
          status: 200,
          json: [json.contains('', { id: 14, price: 50.6 })],
        }),
      ],
    ),
    test(
      'reads-are-cache-hits',
      'hit-rate',
      'serves repeated product, listing and search reads from the cache',
      [
        product(10, 'GBP', 30.81),
        lastRequest(0, 1),
        product(10, 'GBP', 30.81),
        lastRequest(1, 0),
        http.get('/api/categories/accessories/products?currency=GBP', { status: 200 }),
        http.get('/api/categories/accessories/products?currency=GBP', {
          status: 200,
          json: [json.equals('length', 3), json.contains('', { id: 12, price: 15.01 })],
        }),
        lastRequest(1, 0),
        http.get('/api/products/search?q=desk&currency=GBP', { status: 200 }),
        http.get('/api/products/search?q=desk&currency=GBP', { status: 200 }),
        lastRequest(1, 0),
      ],
    ),
    test(
      'cached-again-after-update',
      'hit-rate',
      'caches the product and its listing again after an update (one miss, then hits)',
      [
        product(16, 'USD', 35),
        http.get('/api/categories/ergonomics/products?currency=USD', { status: 200 }),
        update(16, 'Footrest', 'ergonomics', 39),
        product(16, 'USD', 39),
        lastRequest(0, 1),
        product(16, 'USD', 39),
        lastRequest(1, 0),
        http.get('/api/categories/ergonomics/products?currency=USD', {
          status: 200,
          json: [json.contains('', { id: 16, price: 39 })],
        }),
        lastRequest(0, 1),
        http.get('/api/categories/ergonomics/products?currency=USD', { status: 200 }),
        lastRequest(1, 0),
      ],
    ),
    test(
      'rejected-update-changes-nothing',
      'validation',
      'rejects invalid updates, unknown products and currencies without changing the price',
      [
        product(17, 'USD', 15),
        http.put(
          '/api/admin/products/17',
          { name: 'Wrist Rest', category: 'ergonomics', priceUsd: -1 },
          { status: 400, json: [json.exists('errors.priceUsd')] },
        ),
        http.put(
          '/api/admin/products/999999',
          { name: 'Ghost', category: 'decor', priceUsd: 10 },
          { status: 404 },
        ),
        http.get('/api/products/17?currency=JPY', {
          status: 400,
          json: [json.exists('errors.currency')],
        }),
        http.get('/api/products/999999?currency=USD', { status: 404 }),
        product(17, 'USD', 15),
        lastRequest(1, 0),
      ],
    ),
    test('entries-expire-after-ttl', 'expiry', 'reloads an entry once its 60 minutes are over', [
      product(18, 'EUR', 69),
      product(18, 'EUR', 69),
      lastRequest(1, 0),
      http.post('/api/_diagnostics/clock/advance?minutes=61', undefined, { status: 200 }),
      product(18, 'EUR', 69),
      lastRequest(0, 1),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 · Spring Data JPA (Hibernate 7)',
      database: 'h2',
      editable: ['src/main/java/com/pracstack/storefront/catalog/StorefrontService.java'],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/storefront/StorefrontApplication.java',
        'src/main/java/com/pracstack/storefront/cache/CatalogCache.java',
        'src/main/java/com/pracstack/storefront/cache/CacheActivity.java',
        'src/main/java/com/pracstack/storefront/cache/FakeClock.java',
        'src/main/java/com/pracstack/storefront/diagnostics/CacheDiagnosticsController.java',
        'src/main/java/com/pracstack/storefront/diagnostics/CacheDiagnosticsFilter.java',
      ],
      entryFile: 'src/main/java/com/pracstack/storefront/catalog/StorefrontService.java',
      spring: { mainClass: 'com.pracstack.storefront.StorefrontApplication', librarySet: 'jpa' },
      guide: guide('spring-boot'),
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'sqlite',
      editable: ['catalog/services.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'catalog/__init__.py',
        'catalog/apps.py',
        'catalog/cache.py',
        'catalog/diagnostics.py',
        'catalog/urls.py',
        'catalog/migrations/__init__.py',
        'catalog/migrations/0001_initial.py',
        'fixtures/seed.json',
      ],
      entryFile: 'catalog/services.py',
      guide: guide('django'),
    }),
  ],
};

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
