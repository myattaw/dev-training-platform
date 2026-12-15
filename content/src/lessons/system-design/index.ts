import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';
import { consistencyLesson } from './consistency';
import { dataStorageLesson } from './data-storage';
import { messagingLesson } from './messaging';
import { reliabilityLesson } from './reliability';

/**
 * System design lessons. They teach the method and the building blocks the
 * questions test, with their own examples (a ticketing service, a news site, a
 * recipe app), never the questions' scenarios or answers.
 */
export const systemDesignLessons: readonly LessonSource[] = [
  // ------------------------------------------------------------------
  {
    skillId: 'sd-interview-method',
    version: 1,
    versions: 'Technology-neutral; numbers reflect typical cloud hardware as of 2026',
    summary:
      'A repeatable way to answer "design X": agree on what the system must do and how well, size it with quick arithmetic, define its API, then design and refine while stating trade-offs.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A system design interview is a conversation about an under-specified problem. There is no single right architecture. Interviewers watch how you narrow the problem, whether your choices follow from numbers and requirements, and whether you can explain what each choice costs. A fixed sequence of steps keeps you from skipping the parts they grade.',
      },
      {
        kind: 'list',
        items: [
          'Requirements: which features are in scope, who the users are, and the targets for scale, latency, availability and consistency.',
          'Estimates: requests per second (average and peak), storage growth, bandwidth, and the read-to-write ratio.',
          'API: the few calls that serve the core use cases, with their inputs and outputs.',
          'High-level design: clients, load balancer, services, data stores, caches and queues, connected by the main request flows.',
          'Deep dives: the two or three hardest parts, such as the data model, a hot path or a failure scenario.',
          'Wrap-up: bottlenecks, what breaks first as load grows, and what you would do next.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Say your assumptions out loud and write them down: "I will assume 10 million daily users and a 20:1 read ratio." The interviewer can correct a stated assumption; they cannot correct one you kept in your head.',
      },
    ],
    concepts: [
      {
        term: 'Functional and non-functional requirements',
        text: 'Functional requirements describe behavior: "a user can buy a ticket", "organizers can cancel an event". Non-functional requirements describe qualities: how many users, how fast, how available, how consistent, how durable, at what cost. The non-functional ones usually decide the architecture.',
      },
      {
        term: 'Read-to-write ratio',
        text: 'How many reads happen for every write. Read-heavy systems (most consumer apps) lean on caches, replicas and CDNs. Write-heavy systems (logging, metrics, chat) lean on partitioning, append-only storage and queues.',
      },
      {
        term: 'Back-of-the-envelope estimation',
        text: 'Rough arithmetic with round numbers to find the order of magnitude. Use 10^5 seconds per day and about 2.5 million seconds per month. Multiply the average by a peak factor (often 2 to 5). Precision does not matter; whether a number is 1,000 or 100,000 does.',
      },
      {
        term: 'Availability targets',
        text: 'Availability is often written in "nines". 99.9% allows about 8.8 hours of downtime a year, 99.99% about 53 minutes. Each extra nine usually means more redundancy: several instances, several zones, then several regions.',
      },
      {
        term: 'Consistency needs',
        text: 'Strong consistency means every read sees the latest write. Eventual consistency means replicas catch up after a short delay. Decide per feature: a like counter can lag, but a payment or a booking cannot.',
      },
      {
        term: 'Trade-offs',
        text: 'Every choice costs something: a cache adds staleness, a queue adds delay, partitioning complicates queries, replication adds lag. A strong answer names the cost and why it is acceptable here.',
      },
    ],
    syntax: [
      {
        title: 'Numbers worth knowing',
        text: 'Approximate, and enough for estimates. What matters is the gap between the rows.',
        code: text(`Memory read (in process)            ~100 ns
Read from Redis, same zone           ~0.5 ms
SSD random read                      ~0.1 ms
Round trip within a region           ~1 ms
Round trip US east <-> Europe       ~80 ms
Round trip US <-> Australia        ~150-200 ms

1 KB x 1 million   = 1 GB
1 MB x 1 million   = 1 TB
1 million / day    ~ 12 per second
1 billion / day    ~ 12,000 per second`),
      },
    ],
    examples: [
      {
        title: 'Sizing a ticketing service',
        goal: 'An event ticketing site sells 2 million tickets a day; the event pages are viewed 200 times for every ticket sold. Estimate the load.',
        code: text(`Writes (ticket sales)
  2,000,000 / 100,000 s     ~ 20 per second on average
  Big on-sales: 50x peak    ~ 1,000 per second

Reads (event pages)
  2,000,000 x 200           = 400 million views per day
  400,000,000 / 100,000 s   ~ 4,000 per second on average
  3x peak                   ~ 12,000 per second

Storage (orders)
  2,000,000 x 1 KB          = 2 GB per day
  x 365 x 3 years           ~ 2.2 TB, before replicas and indexes`),
        steps: [
          'Start from the given daily volume and divide by 100,000 to get a per-second rate.',
          'Apply a peak factor that fits the domain. Ticket on-sales are extreme, so the write peak is many times the average.',
          'Reads outnumber writes 200 to 1, so the page views are the volume problem: they call for caching and a CDN. Sales are the correctness problem: they must never sell the same seat twice.',
          'Storage is modest. One well-indexed database can hold years of orders, which keeps the design simple.',
        ],
      },
      {
        title: 'An API for the core use case',
        goal: 'Define the calls a buyer needs to reserve and pay for seats.',
        code: text(`GET  /v1/events/{eventId}/seats?section=A
  -> 200 { "seats": [ { "id": "A-12", "status": "free" } ] }

POST /v1/reservations
  Idempotency-Key: 7d1c...
  { "eventId": "e-881", "seatIds": ["A-12", "A-13"] }
  -> 201 { "reservationId": "r-42", "expiresAt": "2026-12-12T18:10:00Z" }

POST /v1/reservations/r-42/payment
  Idempotency-Key: 2b9e...
  { "paymentToken": "tok_..." }
  -> 200 { "status": "confirmed" }`),
        steps: [
          'Resources are nouns (events, seats, reservations), and the HTTP method says what happens to them.',
          'A reservation that expires holds seats briefly without locking them forever if the buyer leaves.',
          'Both state-changing calls carry an idempotency key, so a client can safely retry after a network error.',
          'The API is small on purpose: in an interview, cover the core flow first, then extend it if time allows.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Designing before asking',
        text: 'Drawing boxes in the first minute means designing for an imagined problem. Spend the first few minutes agreeing on features and scale. It is part of the evaluation, not a delay.',
      },
      {
        title: 'Naming technologies instead of reasons',
        text: 'Saying "Kafka, Cassandra and Kubernetes" proves nothing. Say what a component does and why it is needed here ("a durable queue so sales survive a payment-provider outage"), then name a product as an example.',
      },
      {
        title: 'Sizing for the average',
        text: 'Traffic is uneven. A system sized for the daily average fails at the daily peak, and events such as sales or launches can be far above the normal peak.',
      },
      {
        title: 'Getting lost in precision',
        text: 'Working out 86,400 × 1.7 to three decimals wastes minutes. Round aggressively, keep powers of ten, and check that the result is plausible.',
      },
    ],
    patterns: [
      {
        title: 'Start simple, then evolve',
        text: 'Present a design that works for the stated scale (often a load-balanced service and one database), then show how it changes as load grows by 10 or 100 times. This shows judgment better than starting with every component at once.',
      },
      {
        title: 'Drive the deep dives',
        text: 'Pick the hardest part yourself ("the interesting problem here is not selling a seat twice") and go deep on it. Interviewers usually follow, and you spend the time where you can show the most.',
      },
    ],
    docs: [
      doc(
        'Azure Well-Architected Framework',
        'https://learn.microsoft.com/en-us/azure/well-architected/',
      ),
      doc(
        'AWS Well-Architected Framework',
        'https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html',
      ),
      doc(
        'Web API design best practices (Azure Architecture Center)',
        'https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design',
      ),
    ],
  },

  // ------------------------------------------------------------------
  {
    skillId: 'sd-web-tier',
    version: 1,
    versions: 'Technology-neutral; AWS and Azure services named as of 2026',
    summary:
      'How the front of a system grows: stateless application servers behind load balancers, static content on a CDN, autoscaling on the right signals, and more regions when distance is the problem.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Most designs start with clients calling one application server. Scaling up (a bigger machine) is the quickest fix, but it has a ceiling and leaves a single point of failure. Scaling out (more machines) has neither problem, provided each machine is interchangeable. The rest of the web tier exists to make many interchangeable machines look like one service.',
      },
      {
        kind: 'code',
        caption: 'A typical scaled-out web tier.',
        code: text(`Users
  |-- static files --> CDN edge --(miss)--> object storage
  |
  '-- API calls ----> DNS --> load balancer (spread over 3 zones)
                                |      |      |
                              app    app    app    (stateless, autoscaled)
                                \\     |     /
                          shared cache + database`),
      },
      {
        kind: 'paragraph',
        text: 'A request reaches the nearest CDN edge for static files, or the load balancer for API calls. The load balancer picks a healthy application server. The server reads any state it needs from shared stores, so it does not matter which server answered the previous request.',
      },
    ],
    concepts: [
      {
        term: 'Stateless servers',
        text: 'A stateless server keeps nothing between requests that another server would need: sessions, carts, uploads and job ownership live in shared stores. Stateless servers can be added, replaced and removed at any time, which is what load balancing and autoscaling depend on.',
      },
      {
        term: 'Layer 4 and layer 7 load balancing',
        text: 'A layer 4 balancer forwards TCP or UDP connections by address and port. It is very fast and protocol-agnostic, but blind to HTTP. A layer 7 balancer understands HTTP: it can route by host, path or header, terminate TLS, and add headers. Examples: AWS Network Load Balancer (layer 4) and Application Load Balancer (layer 7).',
      },
      {
        term: 'Balancing algorithms',
        text: 'Round robin takes turns, which suits similar requests on similar servers. Weighted round robin favors bigger servers. Least connections (least outstanding requests) favors whichever server is least busy, which suits uneven request durations. Hashing (by client or key) sends the same client or key to the same server, which helps local caches but can spread load unevenly.',
      },
      {
        term: 'Health checks and draining',
        text: 'The balancer probes each target, ideally through an endpoint that exercises the application and its essential dependencies. Failing targets leave the rotation. When a target is removed on purpose, draining lets its in-flight requests finish first.',
      },
      {
        term: 'Content delivery network (CDN)',
        text: 'A CDN is a network of caches close to users. It serves static and public content from the nearest edge, cutting latency and taking load off the origin. Cache lifetimes come from `Cache-Control` headers, and versioned file names make long lifetimes safe.',
      },
      {
        term: 'Autoscaling',
        text: 'Autoscaling adds or removes instances when a metric crosses a target, such as average CPU or requests per instance. It reacts within minutes, bounded by how fast instances start. Scheduled scaling covers known peaks, and minimum and maximum limits protect against runaway costs.',
      },
      {
        term: 'API gateway',
        text: 'A single entry point in front of several services. It handles routing, authentication, rate limits and request logging once, so each service does not have to.',
      },
    ],
    examples: [
      {
        title: 'Making a news site scale out',
        goal: 'A news site runs on one server that keeps logged-in sessions in memory and saves editors’ image uploads to local disk. Prepare it to run on many servers.',
        code: text(`Before                          After
------                          -----
sessions in process memory  ->  sessions in Redis (or signed tokens)
uploads in /var/www/images  ->  uploads in object storage, served by the CDN
cron job on the server      ->  scheduled task that puts work on a queue
health: "port 80 open"      ->  GET /healthz checks the app and its database
deploy: stop, copy, start   ->  rolling deploy with connection draining`),
        steps: [
          'Sessions move to a shared store, so a reader stays logged in whichever server answers.',
          'Uploads go to object storage, so every server, and the CDN, can serve them.',
          'Background work no longer depends on one specific machine existing.',
          'A real health check lets the load balancer drop broken instances automatically.',
          'Draining during rolling deployments means releases no longer cut off requests in progress.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Sticky sessions as the scaling strategy',
        text: 'Pinning users to servers makes a stateful application appear to work behind a load balancer, but state still disappears with its server and load spreads unevenly. Treat stickiness as a temporary workaround while state moves to shared stores.',
      },
      {
        title: 'Health checks that only test the port',
        text: 'A server whose application is broken still accepts connections. Check an endpoint that runs application code. Avoid checks so strict that one slow dependency marks every server unhealthy at once.',
      },
      {
        title: 'Autoscaling on a metric that does not move',
        text: 'CPU is a poor signal for services that mostly wait on I/O. Choose a metric that rises with user load, such as request rate, concurrency or queue depth, and test that scaling actually triggers.',
      },
      {
        title: 'Forgetting the single points of failure',
        text: 'Ten application servers behind one load balancer instance, or in one zone, still fail together. Look along the whole request path for components with only one copy.',
      },
    ],
    patterns: [
      {
        title: 'Spread across availability zones',
        text: 'Run instances in at least two (usually three) zones of a region and size each zone so the others can absorb its loss. Managed load balancers span zones for you.',
      },
      {
        title: 'Go multi-region for distance or disaster recovery',
        text: 'A second region removes long network round trips for far-away users and survives the loss of a whole region. It is far more complex than multiple zones, mainly because of data replication, so add it only when latency or availability targets demand it.',
      },
    ],
    docs: [
      doc(
        'Load-balancing options (Azure Architecture Center)',
        'https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/load-balancing-overview',
      ),
      doc(
        'How Elastic Load Balancing works',
        'https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html',
      ),
      doc(
        'Design to scale out (Azure Architecture Center)',
        'https://learn.microsoft.com/en-us/azure/architecture/guide/design-principles/scale-out',
      ),
      doc(
        'What is Amazon CloudFront?',
        'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html',
      ),
    ],
  },

  // ------------------------------------------------------------------
  {
    skillId: 'sd-caching',
    version: 1,
    versions: 'Technology-neutral; Redis 7 and HTTP caching (RFC 9111) as of 2026',
    summary:
      'Keeping copies of frequently read data in fast storage: choosing what to cache, keeping copies fresh enough, and preventing the failure modes that turn a cache problem into a database outage.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Caches exist at every layer: the browser, the CDN, the application process, a shared cache such as Redis or Memcached, and the database’s own buffer pool. Each copy saves work for the layers behind it. Each one can also be out of date. Caching well means deciding, per piece of data, how stale it may be and who must never see someone else’s copy.',
      },
      {
        kind: 'code',
        caption: 'Cache-aside: the application reads through the cache and fills it on a miss.',
        code: text(`function getRecipe(id):
    key = "recipe:v2:" + id
    value = cache.get(key)
    if value is not null:
        return value                          // hit
    value = db.query("SELECT ... WHERE id = ?", id)
    cache.set(key, value, ttl = 300 + random(0, 30))
    return value                              // miss, now cached

function updateRecipe(id, changes):
    db.update(id, changes)
    cache.delete("recipe:v2:" + id)           // next read reloads`),
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'A cache is not a database. Entries can be evicted or lost at any moment, so the system must still be correct, if slower, with an empty cache.',
      },
    ],
    concepts: [
      {
        term: 'Hit ratio',
        text: 'The share of reads the cache answers. The misses are what still reach the database. Going from 95% to 99% cuts database reads by a factor of five, which is why small hit-ratio gains matter at scale.',
      },
      {
        term: 'Read strategies',
        text: 'Cache-aside (lazy loading): the application checks the cache and loads from the database on a miss. Read-through: the cache itself loads missing entries. Refresh-ahead: popular entries are reloaded before they expire, so readers never wait.',
      },
      {
        term: 'Write strategies',
        text: 'Write-through: every write goes to the cache and the database together, so the cache stays fresh but writes are slower. Write-back (write-behind): writes land in the cache and are saved later, which is fast but loses data if the cache fails first. Invalidate-on-write: update the database and delete the cache entry.',
      },
      {
        term: 'TTL and invalidation',
        text: 'A time to live caps how old an entry can get, with no extra code. Explicit invalidation removes entries as soon as data changes, but it must cover every code path that writes. Most systems use both: invalidate on known writes, and keep a TTL for anything missed.',
      },
      {
        term: 'Eviction policies',
        text: 'When memory is full, the cache removes entries. LRU removes the least recently used, LFU the least frequently used, and FIFO the oldest. Redis can evict among all keys or only among keys that have a TTL, depending on its `maxmemory-policy`.',
      },
      {
        term: 'Local and distributed caches',
        text: 'An in-process cache costs nanoseconds but is separate on every server, so copies drift apart. A distributed cache costs a network round trip (well under a millisecond) but is shared and much larger. Many systems use a small local cache with short TTLs in front of a distributed one.',
      },
      {
        term: 'HTTP caching',
        text: '`Cache-Control: max-age` sets how long a response is fresh. `public` and `private` say whether shared caches may store it. `no-cache` means revalidate before use, and `no-store` means never store it. `ETag` with `If-None-Match` lets a client revalidate cheaply, receiving `304 Not Modified` when nothing changed.',
      },
    ],
    examples: [
      {
        title: 'Caching a recipe app',
        goal: 'A recipe app has 2 million recipes. The 50,000 most viewed get most of the traffic, recipes are edited rarely, and ratings change constantly.',
        code: text(`Data                    Where         Lifetime        On change
----                    -----         --------        ---------
Recipe text + photos    Redis         5 min + jitter  delete key on edit
Photo files             CDN           1 year          new file name per version
Average rating          Redis         60 s            none (TTL only)
"Recipe not found"      Redis         30 s            delete key on create
Signed-in user's saves  not cached    -               -`),
        steps: [
          'Recipes are read often and edited rarely: cache-aside with invalidation on edit and a TTL as backup. Jitter stops a batch of entries loaded together from expiring together.',
          'Photos are static once uploaded, so the CDN serves them, and each new version gets a new file name.',
          'Ratings change constantly, but a minute-old average is fine, so a short TTL is enough and no invalidation is needed.',
          'Caching misses for a short time stops repeated lookups of ids that do not exist from reaching the database.',
          'Per-user data that is cheap to query and read once is not worth caching.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Keys that leave out part of the request',
        text: 'If the response depends on language, currency, user role or a query parameter, the key must include it. Otherwise the first visitor’s version is served to everyone. Versioning keys (`recipe:v2:`) also lets a deployment change the cached format safely.',
      },
      {
        title: 'Everything expiring at once',
        text: 'Entries loaded together with the same TTL expire together, and the misses arrive together. Add random jitter to TTLs, and coalesce concurrent misses for the same key so only one request reloads it.',
      },
      {
        title: 'Trusting the cache for decisions',
        text: 'A cached value is fine for display, but decisions that must be exact, such as remaining stock or a balance, need the source of truth and an atomic operation there.',
      },
      {
        title: 'No plan for an empty cache',
        text: 'After a restart or failover, every read misses. If the database cannot handle the full read load, warm the cache first, ramp traffic up gradually, or shed load until the hit ratio recovers.',
      },
    ],
    patterns: [
      {
        title: 'Two-level caching',
        text: 'A small in-process cache with a TTL of a few seconds absorbs the hottest keys, and a shared Redis cluster holds the working set. This spreads very popular keys across all servers and keeps the shared cache from becoming a bottleneck.',
      },
    ],
    docs: [
      doc(
        'Cache-Aside pattern (Azure Architecture Center)',
        'https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside',
      ),
      doc(
        'Caching guidance (Azure Architecture Center)',
        'https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching',
      ),
      doc('HTTP caching (MDN)', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching'),
      doc(
        'Caching strategies for Amazon ElastiCache',
        'https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html',
      ),
    ],
  },
  dataStorageLesson,
  consistencyLesson,
  messagingLesson,
  reliabilityLesson,
];
