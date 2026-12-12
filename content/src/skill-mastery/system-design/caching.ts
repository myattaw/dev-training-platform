import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from '../engineering/builders';

/*
 * Caching: what and where to cache, read and write strategies, invalidation,
 * eviction, failure modes (stampedes, hot keys, cold caches, misses for
 * missing data) and HTTP caching. Reviewed by hand.
 */

export const cachingFamilies: readonly QuestionSource[] = [
  // ------------------------------------------------------------ Basics
  ...scenarioFamily(
    'sd-cache-basics',
    2,
    'A cache answers repeated reads from fast memory instead of the source of truth, and may be out of date.',
    [
      {
        key: 'trade-off',
        difficulty: 1,
        question: 'What does adding a cache in front of a database trade?',
        correct:
          'Faster repeated reads and less database load, in exchange for data that can be out of date',
        wrong: [
          'Slower reads, in exchange for data that is always up to date',
          'Durability: the cache replaces the database as the place data is stored',
          'Faster writes, at no cost to freshness',
        ],
        why: 'Reads served from memory are much faster and never reach the database. The price is staleness: the cached copy can lag behind the database until it expires or is invalidated. A cache is not durable storage; anything in it can disappear at any time.',
      },
      {
        key: 'hit-ratio',
        difficulty: 1,
        question:
          'Out of 10,000 reads, 9,000 are answered by the cache and 1,000 go to the database. What is the cache hit ratio?',
        correct: '90%',
        wrong: ['10%', '9%', '1,000'],
        why: 'Hit ratio = hits / total reads = 9,000 / 10,000 = 90%. The 10% misses are what the database still sees, so raising the hit ratio from 90% to 99% cuts database reads tenfold.',
      },
      {
        key: 'cache-aside-read',
        question: 'How does a read work with the cache-aside pattern?',
        correct:
          'The application checks the cache; on a miss it reads the database, stores the result in the cache with a lifetime, and returns it',
        wrong: [
          'The application always reads the database first, then updates the cache',
          'The database pushes every changed row into the cache, and the application only ever reads the cache',
          'The cache forwards every read to the database and keeps a copy of the answer',
        ],
        why: 'In cache-aside (lazy loading) the application owns the logic: the cache only holds what was actually requested, filled on the first miss. Reading the database first defeats the purpose. The other options describe different designs (a change feed, or a read-through cache that loads on misses itself).',
      },
      {
        key: 'ttl',
        question:
          'Product prices change a few times a day, and showing an old price for up to a minute is acceptable. What is the simplest way to bound staleness?',
        correct: 'Cache prices with a time to live (TTL) of about 60 seconds',
        wrong: [
          'Cache prices with no expiry',
          'Cache prices for a day',
          'Do not cache prices at all',
        ],
        why: 'A TTL turns the business rule ("up to a minute old is fine") directly into configuration: no entry outlives it, and no invalidation code is needed. No expiry or a day-long TTL breaks the rule, and not caching gives up the benefit for no reason.',
      },
      {
        key: 'local-vs-shared',
        question:
          'Each of 20 application servers keeps its own in-memory cache. After an administrator changes a setting, some servers show the old value for minutes. Why, and what helps?',
        correct:
          'Each server has its own copy that expires on its own schedule; use a shared cache such as Redis, or a short TTL, or broadcast an invalidation to all servers',
        wrong: [
          'The servers are short of memory; give each one more',
          'The database is replicating slowly; restart it',
          'The load balancer is caching responses; turn on sticky sessions',
        ],
        why: 'A local cache is fast but per-process: 20 servers means 20 copies, each refreshed at a different time. A shared cache has one copy for everyone. If local caches stay (they are faster), keep their TTL short or notify every server when the value changes.',
      },
      {
        key: 'cache-key',
        difficulty: 3,
        question:
          'The product listing is cached under the key `products:page:1`. The listing depends on the visitor’s currency and language, and users start seeing prices in the wrong currency. What is the fix?',
        correct:
          'Include every input that changes the response in the key, such as `products:page:1:EUR:de`',
        wrong: [
          'Lower the TTL so wrong entries expire sooner',
          'Clear the whole cache every few minutes',
          'Cache the listing in each user’s session instead of the shared cache',
        ],
        why: 'A cache key must identify exactly one response. When the response varies by currency and language but the key does not, the first visitor’s version is served to everyone. A shorter TTL or frequent clearing only shortens the time wrong data is served.',
      },
    ],
  ),
  ...selectFamily(
    'sd-cache-candidates',
    3,
    'Caching pays off when data is read far more often than it changes and slightly old data is harmless.',
    [
      {
        key: 'good-candidates',
        question: 'Which of these are good candidates for caching?',
        right: [
          'A product catalog read thousands of times a minute and updated hourly',
          'The rendered home page shown to visitors who are not signed in',
          'The result of an expensive report query that is recomputed once a day',
        ],
        wrong: [
          'The account balance used to approve a withdrawal',
          'Data that is written far more often than it is read',
        ],
        why: 'Frequently read, rarely changed and shared data gives high hit ratios at little risk. A balance that approves money leaving must come from the source of truth, and write-heavy data invalidates its cache entries before they are reused, so caching only adds work.',
      },
    ],
  ),

  // --------------------------------------------------- Write strategies
  ...scenarioFamily(
    'sd-cache-writes',
    3,
    'Each write strategy decides when the cache and the database hear about a change, and what happens if something fails in between.',
    [
      {
        key: 'write-through',
        question:
          'Every write updates the cache and the database together, and is acknowledged only after both succeed. Which strategy is this?',
        correct: 'Write-through',
        wrong: ['Write-back (write-behind)', 'Cache-aside', 'Refresh-ahead'],
        why: 'Write-through keeps the cache current on every write, at the cost of slower writes and caching data that may never be read. Write-back acknowledges after the cache alone and writes to the database later; cache-aside loads on read misses; refresh-ahead reloads popular entries before they expire.',
      },
      {
        key: 'write-back-risk',
        question:
          'A write-back cache acknowledges writes once they are in the cache and saves them to the database a few seconds later. What is the main risk?',
        correct: 'Acknowledged writes are lost if a cache node fails before saving them',
        wrong: [
          'Writes become much slower than writing to the database directly',
          'Reads return stale data more often than with cache-aside',
          'The cache cannot be scaled beyond one node',
        ],
        why: 'Write-back makes writes fast and lets the cache combine repeated updates, but until the data is saved, the cache holds the only copy. A crash loses writes the client was told succeeded, so it suits data where that is acceptable (such as counters) or needs a replicated, persistent cache.',
      },
      {
        key: 'delete-not-set',
        difficulty: 4,
        question:
          'On every update the application writes the database, then sets the new value in the cache. Under concurrent updates, the cache sometimes keeps an older value than the database. What is the usual fix?',
        correct:
          'Delete the cache entry after writing the database, so the next read loads the current value, and keep a TTL as a safety net',
        wrong: [
          'Set the cache before writing the database',
          'Increase the TTL so entries are replaced less often',
          'Add more cache nodes',
        ],
        why: 'Two updates can write the database in one order and the cache in the other, leaving the cache with the older value until it expires. Deleting the entry instead means the next read loads whatever the database holds then. A much rarer race remains (a slow read can put back an old value), which the TTL bounds. Setting the cache first is worse: if the database write fails, the cache holds a value that never existed.',
      },
    ],
  ),

  // ------------------------------------------------ Eviction and failure
  ...scenarioFamily(
    'sd-cache-failure-modes',
    4,
    'Caches fail in specific, well-known ways; each one sends a sudden burst of reads to the database.',
    [
      {
        key: 'lru',
        difficulty: 3,
        question: 'The cache is full and uses LRU eviction. Which entry is removed to make room?',
        correct: 'The entry that has gone unread for the longest time',
        wrong: [
          'The entry that was added first, however often it is read',
          'The largest entry',
          'The entry that is read most often',
        ],
        why: 'Least recently used evicts by last access, assuming recently read data will be read again. Removing the oldest insertion regardless of use is FIFO. LFU (least frequently used) evicts by how often entries are read.',
      },
      {
        key: 'stampede',
        question:
          'A very popular entry expires. Within a second, 5,000 requests miss the cache, all query the database for the same value, and the database falls over. What prevents this?',
        correct:
          'Let one request rebuild the entry while the others wait or get the old value (request coalescing or a lock), and add random jitter to TTLs',
        wrong: [
          'Use a shorter TTL so the entry is rebuilt more often',
          'Add more application servers',
          'Increase the database connection pool so all 5,000 queries fit',
        ],
        why: 'This is a cache stampede (thundering herd). Only one database query is needed to refill the entry, so coalescing the misses removes the burst. Jitter keeps many entries from expiring at the same moment. More servers or connections send even more queries to the struggling database.',
      },
      {
        key: 'hot-key',
        question:
          'A celebrity profile is read 200,000 times per second. Its key lives on a single cache node, which saturates while the other nodes are idle. What helps?',
        correct:
          'Spread the hot key: keep a short-lived copy in each application server’s memory, or store copies under several keys on different nodes and read a random one',
        wrong: [
          'Add more cache nodes, so the key is shared among them',
          'Increase the key’s TTL',
          'Read that profile from the database instead',
        ],
        why: 'Sharding spreads different keys over nodes, but one key always maps to one node, so adding nodes does not help. Replicating the hot value (a small local cache, or `profile:42#1` to `#8` on different nodes) divides its traffic. The database would fare far worse than the cache.',
      },
      {
        key: 'oversell',
        difficulty: 5,
        question:
          'During a flash sale, the stock count is cached for 30 seconds and checked before accepting an order. The shop sells more items than it has. What fixes this?',
        correct:
          'Decide orders against the source of truth with an atomic check-and-decrement (such as a conditional update in the database); use the cached count only for display',
        wrong: [
          'Lower the TTL to 1 second',
          'Use a write-through cache for the stock count',
          'Use a bigger cache so the count is never evicted',
        ],
        why: 'Any check on a copy that can lag, then a separate write, lets two orders both see "1 left". A short TTL or write-through shrinks the window but does not close it under concurrency. A conditional update (`... SET stock = stock - 1 WHERE id = ? AND stock > 0`) decides atomically, and the cache stays fine for showing approximate stock.',
      },
      {
        key: 'missing-ids',
        difficulty: 5,
        question:
          'A bot requests random product ids that do not exist. Each request misses the cache and queries the database, which slows down for everyone. What helps most?',
        correct:
          'Cache "not found" results for a short time (negative caching), check ids against a Bloom filter of existing ids, and rate-limit the client',
        wrong: [
          'Increase the TTL of products that do exist',
          'Add read replicas and change nothing else',
          'Switch the eviction policy from LRU to LFU',
        ],
        why: 'A cache that stores only hits gives no protection against lookups for missing data: every one reaches the database. Caching the miss, or rejecting ids that cannot exist before the database is asked, stops the flood; a rate limit stops the client. Replicas spread the load but keep paying for every bogus request.',
      },
      {
        key: 'cold-restart',
        difficulty: 5,
        question:
          'After an outage, the Redis cluster restarts empty. When traffic returns, nearly every read misses and the database is overwhelmed. What should the recovery plan include?',
        correct:
          'Warm the cache with the hottest keys or bring traffic back gradually, and protect the database with request coalescing and load shedding',
        wrong: [
          'Disable the cache until the database recovers',
          'Increase the TTL of every entry',
          'Restart the database so its connections are fresh',
        ],
        why: 'With a 0% hit ratio, the database receives the full read load it was never sized for. Preloading popular keys, ramping traffic up and limiting concurrent misses let the cache fill before the database is overwhelmed. Disabling the cache makes the overload permanent.',
      },
    ],
  ),
  ...selectFamily(
    'sd-http-caching',
    4,
    '`Cache-Control` tells browsers and shared caches whether to store a response, for how long, and for whom.',
    [
      {
        key: 'headers',
        question: 'Which uses of HTTP caching headers are correct?',
        right: [
          '`Cache-Control: max-age=31536000, immutable` on JavaScript files whose names contain a content hash',
          'An `ETag` on a response, so clients can revalidate with `If-None-Match` and get a `304 Not Modified` if nothing changed',
          '`Cache-Control: private` on a per-user response, so shared caches such as CDNs do not store it',
        ],
        wrong: [
          '`Cache-Control: no-store` on static images to make repeat visits faster',
          'An `Expires` date in the past to make caches keep a response longer',
        ],
        why: 'Hashed files never change, so they can be cached for a year. ETags make revalidation cheap: the server answers `304` with no body when nothing changed. `private` allows only the user’s own browser to cache. `no-store` forbids caching entirely, and an `Expires` date in the past marks a response as already stale.',
      },
    ],
  ),
];
