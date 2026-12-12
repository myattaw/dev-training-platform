import type { ScenarioSource } from '@pracstack/content-model';
import { plain, sql, text } from '../skill-mastery/helpers';
import { blanks, multiple, questionTask, single } from './builders';

const ID = 'design-url-shortener';

export const designUrlShortener: ScenarioSource = {
  id: ID,
  version: 1,
  title: 'Design a URL Shortener',
  summary:
    'Turn a naive one-server draft into a link shortener that serves 4,000 redirects a second on average: estimates, API, key generation, storage, caching, analytics, expiry and abuse.',
  difficulty: 'medium',
  estimatedMinutes: 45,
  technologies: ['System design', 'Caching', 'Key-value store', 'CDN', 'Event streaming'],
  relatedSkillIds: [
    'sd-interview-method',
    'sd-web-tier',
    'sd-caching',
    'sd-data-storage',
    'sd-consistency',
    'sd-messaging',
    'sd-reliability',
  ],
  context: [
    ...text(
      'Copperleaf Messaging (a fictional email and SMS marketing platform) puts links in every campaign it sends. Long tracking URLs break in SMS and look suspicious in email, so the company wants its own shortener on the domain `cpl.example`: `https://cpl.example/aZ3kP9q` should redirect to the customer’s long URL, and customers want to see how many people followed each link.',
      'Product expects 100 million new short links a month, and each link is followed about 100 times on average. Links are kept for 5 years. Some links point to private pages (invoices, password-free event tickets), so it must not be possible to discover other people’s links by guessing codes.',
      'A colleague started the design before going on leave. Their capacity worksheet, API draft and schema are below, and the architecture they sketched is a single application server in front of one PostgreSQL database. You are picking it up in a design review: work through it in the order you would in a system design interview.',
    ),
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  user["Browser or SMS app"] --> lb["Load balancer"]
  marketer["Campaign service"] --> lb
  lb --> app["App server (one instance)"]
  app -->|"create link, look up code, count visit"| db[("PostgreSQL (one primary)")]`,
      caption:
        'The draft architecture: browsers and the campaign service reach a single application server through a load balancer, and that server creates links, looks up codes and increments a visit counter in one PostgreSQL primary.',
    },
  ],
  requirements: [
    { kind: 'heading', text: 'Functional' },
    {
      kind: 'list',
      items: [
        'Create a short link for a long URL; the same request retried after a timeout must not create a second link.',
        'Optional custom alias (for example `cpl.example/spring-sale`), 4 to 30 characters, unique across all links.',
        'Optional expiry date; links expire after 5 years at the latest. An expired link stops redirecting.',
        'Redirect a short link to its long URL.',
        'Visit analytics per link: totals per day, by country and by referrer. Dashboards may lag by up to 5 minutes.',
        'Support can disable a link (for example a phishing report) and the change takes effect within a minute.',
      ],
    },
    { kind: 'heading', text: 'Non-functional' },
    {
      kind: 'list',
      items: [
        'Redirects: 99.99% availability, under 50 ms at the 99th percentile measured at the server.',
        'Link creation: 99.9% availability, under 300 ms at the 99th percentile.',
        'Traffic peaks at about 5 times the average when large campaigns go out.',
        'Generated codes are short (7 characters or fewer) and cannot be guessed in sequence.',
      ],
    },
  ],
  acceptanceCriteria: [
    'Estimates for request rates, total links and storage are correct, and the worksheet’s mistake is found.',
    'The API uses a redirect status that keeps analytics, expiry and disabling working, and link creation is safe to retry.',
    'Key generation produces unique, short, unguessable codes without a per-request bottleneck.',
    'The data store and partition key fit the access pattern of single-code lookups at multi-terabyte scale.',
    'The redirect path is cached, analytics are recorded asynchronously, expired links stop working promptly, and creation is protected against abuse.',
  ],
  artifacts: [
    {
      id: 'capacity-worksheet',
      title: 'Capacity worksheet (draft)',
      description: 'Back-of-the-envelope numbers your colleague started. One line is wrong.',
      snippet: plain(`Assumptions
  new links per month         100,000,000
  redirects per link          100 (read:write = 100:1)
  retention                   5 years
  bytes per link record       ~500 (code, long URL, owner, dates, flags)
  seconds per month           30 x 86,400 = 2,592,000

Request rates
  writes/s (average)          100,000,000 / 2,592,000 = ~39
  reads/s  (average)          ~39 x 100 = ~3,900
  peak (5x)                   ~200 writes/s, ~20,000 reads/s

Storage
  links over retention        100,000,000 x 12 = 1.2 billion
  link storage                1.2 billion x 500 B = 600 GB
  => fits on one PostgreSQL server, no sharding needed`),
    },
    {
      id: 'api-draft',
      title: 'API draft',
      description: 'The endpoints as the colleague sketched them.',
      snippet: plain(`POST /api/links
  Authorization: Bearer <customer API key>
  { "url": "https://shop.example/campaigns/2027/spring?utm_source=sms&utm_campaign=s1",
    "alias": "spring-sale",              (optional)
    "expiresAt": "2027-06-30T00:00:00Z"  (optional) }
  -> 200 OK { "shortUrl": "https://cpl.example/spring-sale" }
  (a retry after a timeout creates another link)

GET /{code}
  -> 301 Moved Permanently
     Location: <long URL>

GET /api/links/{code}/stats?from=2027-03-01&to=2027-03-31
  -> 200 OK { "total": 18234, "byDay": [...], "byCountry": {...}, "byReferrer": {...} }`),
    },
    {
      id: 'schema-draft',
      title: 'Schema draft (PostgreSQL)',
      description: 'The single table the draft stores everything in.',
      snippet: sql(`CREATE TABLE links (
  id          BIGSERIAL PRIMARY KEY,       -- code = base62(id)
  code        VARCHAR(30) UNIQUE NOT NULL,
  long_url    TEXT NOT NULL,
  owner_id    BIGINT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ,
  click_count BIGINT NOT NULL DEFAULT 0  -- UPDATE ... SET click_count = click_count + 1 on every redirect
);`),
    },
  ],
  tasks: [
    questionTask(
      'clarify-requirements',
      'Clarify the requirements',
      multiple({
        id: `${ID}-clarify-requirements`,
        difficulty: 2,
        prompt:
          'Before drawing any boxes, which questions are worth settling with the interviewer (or Product) because they change the design? Select all that apply.',
        options: [
          {
            text: 'How many links are created and followed, and how long are they kept?',
            correct: true,
          },
          {
            text: 'Can a link be changed, disabled or set to expire after it is created?',
            correct: true,
          },
          {
            text: 'Do analytics have to be exact and immediate, or can they lag by a few minutes?',
            correct: true,
          },
          {
            text: 'Which programming language and web framework will the redirect service be written in?',
            correct: false,
          },
          {
            text: 'How many partitions the message broker topic should have',
            correct: false,
          },
        ],
        hint: 'A good clarifying question has an answer that would make you choose a different architecture.',
        why: 'Volume and retention drive every estimate (request rates, storage, key length). Whether links can change or expire decides how long redirects may be cached and which redirect status to use. The freshness of analytics decides whether counting can happen asynchronously. The implementation language rarely changes the architecture, and a broker partition count is a tuning detail that follows from estimates you have not made yet; asking about it first is designing bottom-up.',
      }),
    ),
    questionTask(
      'capacity-estimates',
      'Check the capacity estimates',
      blanks({
        id: `${ID}-capacity-estimates`,
        difficulty: 3,
        prompt:
          'Redo the worksheet’s numbers from the stated assumptions (100 million new links a month, 5-year retention, about 500 bytes per link record, a 30-day month). Answer with plain numbers.',
        template: plain(`average link creations per second (nearest ten):  {{blank:writes}}
links stored over the retention period (billions): {{blank:links}}
link storage before replication (TB):              {{blank:storage}}
shortest base62 code length that can number them:  {{blank:length}} characters`),
        accepted: {
          writes: ['40', '~40', '40/s'],
          links: ['6', '6.0', '~6', '6 billion', '6b'],
          storage: ['3', '3.0', '~3', '3 tb', '3tb'],
          length: ['6'],
        },
        hint: 'Check every line of the worksheet against the assumptions above it, especially how the retention period is used. For the code length, find the smallest power of 62 that is large enough.',
        why: [
          {
            kind: 'list',
            items: [
              'Writes: 100,000,000 / (30 x 86,400 = 2,592,000 s) = 38.6, about 40 per second; reads are 100 times that, about 3,900 (call it 4,000) per second, and about 20,000 per second at a 5x peak.',
              'Links: 100 million x 12 months x 5 years = 6 billion. This is the worksheet’s mistake: it multiplied by 12 months only, as if links were kept for one year.',
              'Storage: 6 billion x 500 B = 3 x 10^12 B = 3 TB (9 TB with three replicas), not 600 GB. That changes the conclusion: it no longer fits comfortably on one server with room to grow, so plan to partition.',
              'Code length: 62^5 = 916 million is too few for 6 billion links; 62^6 = 56.8 billion is enough. Six characters is the minimum, but 7 (62^7, about 3.5 trillion) leaves room for growth and keeps random codes sparse enough to be hard to guess.',
            ],
          },
        ],
      }),
    ),
    questionTask(
      'api-design',
      'Review the API',
      multiple({
        id: `${ID}-api-design`,
        difficulty: 3,
        prompt: 'Which changes to the API draft are right? Select all that apply.',
        options: [
          {
            text: 'Answer redirects with 302 Found (or 307) instead of 301, because browsers cache a 301 indefinitely and repeat visits would then never reach the service',
            correct: true,
          },
          {
            text: 'Accept an `Idempotency-Key` header on `POST /api/links` and return the link created by the first request when the same key is sent again',
            correct: true,
          },
          {
            text: 'Return 409 Conflict when the requested custom alias is already taken, and 201 Created with a `Location` header for a new link',
            correct: true,
          },
          {
            text: 'Keep 301: it is faster for visitors, and analytics and disabling can be handled by the browser cache expiring after a day',
            correct: false,
          },
          {
            text: 'Make creation a `GET /api/create?url=...` request so that campaign tools can call it from a plain link',
            correct: false,
          },
        ],
        hint: 'Think about which requirements depend on every visit reaching Copperleaf, and about what a client does when its request times out.',
        why: 'A 301 is a permanent redirect: browsers and proxies may cache it with no expiry, so later visits skip the service entirely. That undercounts analytics and makes expiry and disabling (a phishing link) ineffective for anyone who visited before. 302 or 307 keeps every visit flowing through the service, at the cost of one extra round trip, which caching makes cheap. A client that times out cannot know whether the link was created; an idempotency key lets it retry safely and get the original link back instead of a duplicate. 409 and 201 with `Location` are the standard answers for a taken alias and a new resource. Creation changes state, so it must not be a GET: crawlers, link previews and prefetching would create links.',
      }),
    ),
    questionTask(
      'key-generation',
      'Choose a key generation strategy',
      single({
        id: `${ID}-key-generation`,
        difficulty: 5,
        prompt:
          'Generated codes must be unique, at most 7 base62 characters, not guessable in sequence, and creation must not depend on one database row for every request. Which strategy meets all of these?',
        correct:
          'App servers lease blocks of numbers (say 10,000 at a time) from a small allocator, run each number through a secret-keyed permutation of the 7-character code space, and base62-encode the result',
        wrong: [
          'Base62-encode the `BIGSERIAL` id from the draft schema: ids never repeat, so codes are unique and short',
          'Take the first 7 base62 characters of the MD5 hash of the long URL; collisions are impossible because MD5 is a cryptographic hash',
          'Generate 7 random base62 characters and insert without checking, since a space of 3.5 trillion codes never produces duplicates',
        ],
        hint: 'Test each option against all four constraints, and remember the birthday problem applies to anything random or hashed.',
        why: [
          ...text(
            'Leasing blocks of numbers makes uniqueness free (every number is handed out once) and needs the allocator only once per block: at a peak of 200 creations per second and 10,000 numbers per block, that is one allocator call every 50 seconds across the whole fleet. A keyed permutation (for example a small Feistel network, a kind of format-preserving encryption) maps each number to a different number in the same range, so codes stay unique and fit 7 characters, but consecutive numbers give unrelated-looking codes. Losing a lease when a server dies only wastes numbers, which 62^7, about 3.52 trillion, can afford.',
            'A plain auto-increment id is unique but sequential: anyone can step through codes and find other customers’ private links, and every insert goes through one primary. Truncating a hash to 7 characters (about 42 bits) does produce collisions, for different URLs, and once billions of links exist they happen regularly; you would need collision detection and a retry with a salt. Random codes also collide: with 6 billion links stored, about 1 in 590 new codes (6 billion / 3.52 trillion) is already taken, so random generation is fine only with a conditional insert and retry. A pre-generated key service (a table of unused random codes) is another valid design, at the cost of storing and handing out keys.',
          ),
        ],
      }),
    ),
    questionTask(
      'data-store',
      'Choose the data store and partitioning',
      single({
        id: `${ID}-data-store`,
        difficulty: 3,
        prompt:
          'The link mappings are 3 TB (before replication) and growing, nearly every read is "look up one code", and no query joins links to other tables on the redirect path. Which storage design fits best?',
        correct:
          'A distributed key-value or wide-column store (such as DynamoDB or Cassandra), partitioned by a hash of the short code, with replication across availability zones',
        wrong: [
          'PostgreSQL partitioned by creation month, so each month’s links sit together on one shard',
          'A sharded relational database partitioned by customer id, so all of a customer’s links are on one shard',
          'Keep the mappings only in a Redis cluster with persistence turned off, since redirects need in-memory speed',
        ],
        hint: 'A redirect arrives knowing only the code. Which partition key lets it go straight to one partition, and which spreads writes evenly?',
        why: 'The access pattern is a single-key lookup and a conditional insert, which key-value stores do at any scale with predictable latency. Hashing the code spreads both reads and writes evenly and lets a redirect go to exactly one partition. Partitioning by creation month sends every new write to the newest shard (a hot spot), and a redirect does not know the month. Partitioning by customer helps the dashboard but forces a redirect to search every shard (or keep a second index), and big customers become hot shards. A cache without persistence is not a system of record: a restart or failover loses links that are printed in messages for years, and holding 9 TB of replicas in memory is far more expensive than disk. A relational database can still hold customer accounts and billing, which are small.',
      }),
    ),
    questionTask(
      'cache-redirects',
      'Cache the redirect path',
      multiple({
        id: `${ID}-cache-redirects`,
        difficulty: 4,
        prompt:
          'Redirects average about 4,000 per second and peak around 20,000, and a campaign makes a few links extremely popular for a few hours. Which caching decisions are right? Select all that apply.',
        options: [
          {
            text: 'Cache code-to-URL mappings in a Redis cluster with LRU eviction, filled on a miss (cache-aside), with each entry’s TTL no longer than the time left before the link expires',
            correct: true,
          },
          {
            text: 'Also cache "code not found" for a short time, so floods of requests for nonexistent codes do not all reach the database',
            correct: true,
          },
          {
            text: 'Let the CDN cache 302 responses for hot links for about a minute, feeding the CDN’s request logs into analytics so cached visits are still counted',
            correct: true,
          },
          {
            text: 'Load all 6 billion mappings into the cache at startup so that the database is never read on the redirect path',
            correct: false,
          },
          {
            text: 'Cache mappings with no expiry, because a short link never changes after it is created',
            correct: false,
          },
        ],
        hint: 'Redirect popularity is very skewed. And check each option against the requirements on disabling and expiry.',
        why: 'A small fraction of links gets most visits, so caching the recently used mappings (say 100 million entries x 500 B = 50 GB) absorbs most reads, and LRU keeps the popular ones. Capping the TTL at the remaining lifetime means an expired link cannot outlive its expiry in the cache. Negative caching protects the store from scans and typos. A short CDN cache answers a viral link at the edge, close to the visitor, while the one-minute lifetime keeps the disable requirement; counting from CDN logs keeps analytics complete. Preloading 3 TB into memory is expensive and unnecessary for traffic this skewed. And links do change state: support can disable them and they expire, so entries need a bounded lifetime (or explicit invalidation).',
      }),
    ),
    questionTask(
      'record-analytics',
      'Record visit analytics',
      single({
        id: `${ID}-record-analytics`,
        difficulty: 3,
        prompt:
          'The draft schema increments `click_count` in the links table on every redirect. What should replace it?',
        correct:
          'The redirect service publishes a small visit event (code, time, country, referrer) to a durable stream such as Kafka or Kinesis without waiting for processing; consumers aggregate per link and minute into an analytics store',
        wrong: [
          'Keep the `UPDATE`, but run it inside the same transaction as the redirect lookup so the count is always exact',
          'Insert one row per visit into a `visits` table in the links database before sending the redirect',
          'Compute the statistics on demand by scanning the load balancer logs every time a customer opens the dashboard',
        ],
        hint: 'Requirements allow dashboards to lag by 5 minutes. What happens to the redirect when a single link receives thousands of visits per second?',
        why: 'An `UPDATE` per visit puts a database write on the latency-critical path and turns a viral link into one hot row that thousands of requests lock in turn; the redirect would also fail whenever the write fails. Inserting visit rows synchronously has the same latency and availability problem and adds about 10 billion rows a month to the primary store. Publishing an event is fast and decouples the two: the stream absorbs peaks, consumers aggregate at their own pace, and the 5-minute freshness budget allows it. Streams deliver at least once, so events carry an id and the aggregator deduplicates (or the counts tolerate rare duplicates). Scanning raw logs on every dashboard view is slow and repeats the same work for every customer.',
      }),
    ),
    questionTask(
      'expire-links',
      'Expire links and clean up',
      single({
        id: `${ID}-expire-links`,
        difficulty: 3,
        prompt:
          'Links have an expiry date, and must stop redirecting once it passes. How should expiry and cleanup work?',
        correct:
          'Check the expiry time on every redirect (and cap cache lifetimes at it), so an expired link stops at once; remove expired records later in the background, for example with the store’s per-item TTL, and never hand their codes out again',
        wrong: [
          'Run a nightly job that deletes expired links; the redirect path does not need to check expiry, because the job removes them',
          'Delete expired links in the nightly job and return their codes to the pool, so the code space is reused',
          'Keep expired links in the cache until LRU evicts them, since they will eventually be removed by the nightly job anyway',
        ],
        hint: 'Separate two questions: when does an expired link stop working, and when is its record removed?',
        why: 'Correctness and cleanup are different jobs. The read path already has the record (from the cache or the store), so comparing its expiry with the current time is free and makes expiry exact; capping the cache TTL ensures no stale entry outlives it. Physical deletion can then be lazy and cheap: DynamoDB and Cassandra both expire items by TTL in the background. A nightly job alone leaves links working for up to a day after expiry. Reusing codes is dangerous: old emails and printed QR codes still contain them, and a reused code would send those visitors to someone else’s page. With 3.5 trillion codes there is no need to recycle.',
      }),
    ),
    questionTask(
      'abuse-reliability',
      'Protect against abuse',
      multiple({
        id: `${ID}-abuse-reliability`,
        difficulty: 4,
        prompt:
          'Shorteners attract spammers and phishers, who hide malicious URLs behind a trusted domain. Which measures belong in the design? Select all that apply.',
        options: [
          {
            text: 'Rate-limit link creation per API key and per IP address with a token bucket, returning 429 Too Many Requests with `Retry-After`',
            correct: true,
          },
          {
            text: 'Check destination URLs against malware and phishing lists when a link is created, rescan existing links periodically, and let support disable a link',
            correct: true,
          },
          {
            text: 'Reject destinations on `cpl.example` itself, so short links cannot redirect to other short links in a loop',
            correct: true,
          },
          {
            text: 'Validate only that the destination is a syntactically valid URL; what it points to is the customer’s responsibility',
            correct: false,
          },
          {
            text: 'Rely on the codes being 7 characters long to stop attackers from enumerating links, so creation needs no rate limit',
            correct: false,
          },
        ],
        hint: 'Consider the abuser creating links as well as the visitor following one, and what the domain’s reputation is worth.',
        why: 'Rate limiting caps how fast one client can create links and protects the creation path from overload; 429 with `Retry-After` tells well-behaved clients when to come back. Malicious destinations are the main abuse: if `cpl.example` redirects to phishing pages, mail providers and browsers will block the whole domain and every customer’s campaigns with it. Scanning at creation catches known bad URLs, periodic rescans catch pages that turn bad later, and disabling works because redirects are not cached permanently. Redirect chains through the shortener itself can loop or hide the final destination. Code length limits guessing of existing links, but it does nothing about mass creation, which is a separate threat.',
      }),
    ),
  ],
  limitations:
    'This case study is assessed by the structured questions only: each checks one design decision against a fixed answer. Your own free-form design (diagrams, estimates, the trade-offs you would argue in an interview) is not graded. Sketch it first, then compare it with the model answer, which shows one good design among several reasonable ones.',
  modelAnswer: [
    { kind: 'heading', text: 'Scope' },
    ...text(
      'In scope: creating links (generated codes and custom aliases), redirecting, expiry, disabling, and per-link visit statistics that may lag a few minutes. Out of scope for this round: user accounts and billing (an existing relational database), link editing after creation, and the dashboard UI.',
      'The system is extremely read-heavy and latency-sensitive on one path (the redirect) and modest everywhere else. That shapes almost every decision below.',
    ),
    { kind: 'heading', text: 'Estimates' },
    {
      kind: 'list',
      items: [
        'Creation: 100 million a month over 2.59 million seconds is roughly 39 a second on average, around 200 a second during campaign peaks.',
        'Redirects: a hundred times as many, so close to 3,900 a second on average and around 20,000 a second at peak.',
        'Links kept: 100 million x 60 months = 6 billion. At about 500 bytes each that is 3 TB of mappings, or 9 TB with three replicas. The draft worksheet stopped at one year of links and so underestimated storage fivefold.',
        'Visit events: about 10 billion a month; at roughly 100 bytes each, about 1 TB of raw events a month before aggregation.',
        'Cache: the hottest 100 million mappings at 500 bytes each need about 50 GB of memory, a small Redis cluster.',
        'Code space: six base62 characters give 56.8 billion codes, enough for 6 billion links; I use seven (about 3.52 trillion) so that codes are sparse and growth is never a concern.',
      ],
    },
    { kind: 'heading', text: 'API' },
    {
      kind: 'code',
      code: `POST /api/links                       (API key; Idempotency-Key header)
  { url, alias?, expiresAt? }
  201 Created, Location: /api/links/{code}   { code, shortUrl, expiresAt }
  409 Conflict      alias already in use
  422 Unprocessable destination rejected by the safety check
  429 Too Many Requests, Retry-After

GET /{code}
  302 Found, Location: <long URL>
  404 Not Found     unknown, expired or disabled

GET /api/links/{code}/stats?from&to&granularity=day
DELETE /api/links/{code}              (owner or support: disables the link)`,
    },
    ...text(
      'Redirects use a temporary status. A permanent one would be remembered by browsers forever, and then the service could neither count repeat visits nor honor expiry or a takedown. The cost is one round trip per visit, which the CDN and cache make cheap.',
      'Creation is idempotent: the server stores the idempotency key with the customer id and the resulting code for 24 hours, and a repeated key returns the stored response rather than creating a second link.',
    ),
    { kind: 'heading', text: 'Key generation' },
    ...text(
      'An allocator (a single counter row with conditional updates, or a small replicated service) hands out ranges of 10,000 numbers. Each link API instance takes numbers from its range locally, so the allocator sees well under one request a second even at peak. If an instance dies, the rest of its range is simply never used.',
      'Before encoding, each number goes through a keyed Feistel permutation over the range 0 to 62^7 - 1. The mapping is one-to-one, so codes stay unique and exactly seven characters, while neighbors in the sequence look unrelated. The key lives in the secret store; anyone without it cannot predict the next code.',
      'Custom aliases share the namespace and are written with a conditional insert (put if absent), which returns 409 on a clash. Generated codes are always exactly seven letters and digits, so I reject aliases of exactly that shape; an alias can then never take a code the generator will hand out later.',
    ),
    { kind: 'heading', text: 'Data model and storage' },
    {
      kind: 'code',
      code: `links (key-value store, partition key = code)
  code          string   "aZ3kP9q" or "spring-sale"
  long_url      string
  owner_id      string
  created_at    timestamp
  expires_at    timestamp      (at most created_at + 5 years; also the item TTL)
  status        active | disabled

links_by_owner (secondary index or separate table, owner_id + created_at)
  used by the dashboard to list a customer's links

idempotency_keys (owner_id + key, TTL 24 hours) -> code`,
    },
    ...text(
      'A managed key-value store such as DynamoDB (or Cassandra if we run our own) fits: lookups by one key with single-digit millisecond latency, conditional writes for aliases, per-item TTL for cleanup, and partitions spread by a hash of the code so load is even no matter which links are popular. Data is replicated across three availability zones. Reads can be eventually consistent: a brand-new link is read by its creator moments later at most, and the cache-miss path can fall back to a strongly consistent read when an eventually consistent one finds nothing.',
    ),
    { kind: 'heading', text: 'Redirect path' },
    {
      kind: 'diagram',
      mermaid: `sequenceDiagram
  participant B as Browser
  participant R as Redirect service
  participant C as Redis cache
  participant K as Key-value store
  participant E as Event stream
  B->>R: GET /aZ3kP9q
  R->>C: get mapping for aZ3kP9q
  alt cache hit
    C-->>R: long URL, expiry, status
  else cache miss
    C-->>R: nothing
    R->>K: read item by code
    K-->>R: long URL, expiry, status
    R->>C: store mapping, TTL capped at expiry
  end
  R->>R: check status and expiry
  R-->>B: 302 Found with Location header
  R-)E: visit event, sent without waiting`,
      caption:
        'Sequence of a redirect: the redirect service asks Redis for the code; on a hit it uses the cached mapping, on a miss it reads the key-value store and fills the cache with a lifetime capped at the link expiry. It then checks status and expiry, answers 302 with the long URL, and publishes a visit event to the stream without waiting.',
    },
    ...text(
      'The redirect service is stateless and scaled horizontally behind the load balancer. Cache entries live for at most 10 minutes and never past the link expiry, and disabling a link deletes its cache entry; missing codes are cached as "not found" for 30 seconds. In front of everything, the CDN keeps 302 responses for at most 60 seconds (`Cache-Control: public, s-maxage=60`), which turns a viral link into an edge-only workload. With those bounds a takedown is effective everywhere within about a minute.',
      'If Redis is unavailable, the service reads the store directly with a circuit breaker and request coalescing per code, so a cold or failed cache cannot stampede the database.',
    ),
    { kind: 'heading', text: 'Analytics' },
    ...text(
      'Every redirect publishes an event with an event id, code, timestamp, country (from the IP address, which is then dropped) and referrer to a Kafka topic partitioned by code. The CDN streams its edge logs into the same pipeline so that visits answered at the edge are counted too. A stream processor deduplicates by event id, aggregates per code per minute, and writes the results to a columnar analytics store (ClickHouse, for example); the stats endpoint reads only aggregates. The pipeline runs a minute or two behind, inside the 5-minute budget, and a backlog delays dashboards but never redirects.',
    ),
    { kind: 'heading', text: 'Expiry and cleanup' },
    ...text(
      'Expiry is enforced on read, so it is exact to the second. Physical removal is the store’s TTL deletion, which runs in the background at no cost to the request path. Codes are never reissued, because old messages keep them forever.',
    ),
    { kind: 'heading', text: 'Abuse and reliability' },
    {
      kind: 'list',
      items: [
        'Token-bucket limits on creation per API key and per IP, enforced at the gateway with counters in Redis.',
        'A safety check on every new destination (Google Safe Browsing or a similar feed plus our own blocklist), a weekly rescan of active links, and a support tool that disables links in one step.',
        'No destinations on our own short domain, and only http and https schemes.',
        'Redirects and creation are separate deployments, so a creation incident or a deploy never takes redirects down.',
        'Multiple availability zones for every tier; the store and the stream are replicated, and the cache is disposable.',
      ],
    },
    { kind: 'heading', text: 'Final architecture' },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  visitor["Visitor browser"] --> cdn["CDN edge"]
  cdn --> lb["Load balancer"]
  customer["Campaign service"] --> gw["API gateway with rate limits"]
  lb --> redirect["Redirect service"]
  gw --> api["Link API"]
  redirect --> cache[("Redis cluster")]
  redirect --> kv[("Key-value store, partitioned by code")]
  api --> kv
  api --> alloc["Range allocator"]
  api --> safety["URL safety check"]
  redirect -->|"visit events"| stream["Kafka topic"]
  cdn -.->|"edge logs"| stream
  stream --> agg["Stream aggregator"]
  agg --> olap[("Analytics store")]
  api --> olap`,
      caption:
        'Final architecture: visitors reach the redirect service through a CDN and load balancer; it reads a Redis cache backed by a key-value store partitioned by code and publishes visit events to Kafka. Customers create links through a rate-limited gateway and the link API, which uses a range allocator, a URL safety check and the same store. CDN edge logs also flow into Kafka, a stream aggregator writes to an analytics store, and the link API serves statistics from it.',
    },
    { kind: 'heading', text: 'Trade-offs' },
    {
      kind: 'list',
      items: [
        'Temporary redirects cost a round trip per visit but keep analytics, expiry and takedowns working; edge caching wins most of the cost back.',
        'Allocated ranges plus a permutation avoid collision checks and coordination, at the price of a secret key to protect and a little wasted code space.',
        'A key-value store gives up ad hoc queries and joins; the dashboard gets its own index and the analytics store instead.',
        'Asynchronous counting means statistics are a minute or two behind and, with at-least-once delivery, need deduplication, in exchange for a redirect path that never waits on a write.',
        'Up to a minute of CDN caching delays a takedown by that long; a tighter requirement would mean purging the CDN by URL when a link is disabled.',
      ],
    },
    { kind: 'heading', text: 'What I would do at 10x' },
    ...text(
      'At a billion new links a month, creation averages about 390 a second and redirects about 39,000 a second, near 200,000 at peak; storage reaches 60 billion links and 30 TB before replication. Seven characters still suffice (60 billion is under 2% of the code space).',
    ),
    {
      kind: 'list',
      items: [
        'Serve redirects from several regions: a globally replicated store (DynamoDB global tables or multi-datacenter Cassandra), a cache per region, and latency-based DNS routing. Mappings never change after creation apart from status, so replication lag barely matters.',
        'Give each region a disjoint slice of the number space for the allocator, so creation needs no cross-region coordination.',
        'Lengthen CDN caching for the hottest links and purge on disable, since the edge would carry most traffic.',
        'Split the analytics pipeline into more partitions and pre-aggregate at the edge or in each region before shipping events centrally.',
        'Move links that have not been visited for a year to cheaper storage, keeping a tombstone so their codes stay reserved.',
      ],
    },
  ],
  designRound: {
    minutes: 45,
    prompt: text(
      'Design a URL shortener like the ones used in marketing emails and text messages: a customer submits a long URL and gets back a short link on our domain, and anyone who opens the short link is redirected to the original page.',
      'Customers also want to see how many people clicked each link. Assume this is a large platform sending a lot of campaigns. Walk me through your design.',
    ),
    plan: [
      { phase: 'Requirements and scope', minutes: 5 },
      { phase: 'Estimates', minutes: 5 },
      { phase: 'API and data model', minutes: 7 },
      { phase: 'High-level design', minutes: 10 },
      { phase: 'Deep dives: key generation, caching, analytics', minutes: 15 },
      { phase: 'Wrap-up: trade-offs and scaling further', minutes: 3 },
    ],
    rubric: [
      {
        criterion: 'Requirements and scope',
        lookFor: [
          'Asks about volume (links created and followed) and how long links are kept',
          'Asks whether links can expire, be disabled or use custom aliases',
          'Settles how fresh the click statistics must be before deciding how to count',
          'States what is out of scope (accounts, billing, dashboard UI)',
        ],
      },
      {
        criterion: 'Estimates',
        lookFor: [
          'Derives creation and redirect rates per second, including a peak',
          'Counts stored links over the whole retention period, not one year',
          'Turns the link count into storage in terabytes and uses it to decide on partitioning',
          'Works out how many base62 characters the code space needs',
        ],
      },
      {
        criterion: 'API',
        lookFor: [
          'Uses a temporary redirect and explains why a permanent one breaks analytics, expiry and takedowns',
          'Makes link creation safe to retry, for example with an idempotency key',
          'Uses sensible status codes for a new link, a taken alias and a rate-limited client',
        ],
      },
      {
        criterion: 'Key generation',
        lookFor: [
          'Produces unique codes without checking a central row on every request (for example leased number ranges)',
          'Makes codes hard to guess in sequence, not a plain base62 auto-increment',
          'Recognizes that truncated hashes and random codes collide at billions of links and need a conditional insert and retry',
          'Keeps custom aliases from clashing with generated codes',
        ],
      },
      {
        criterion: 'Storage and data model',
        lookFor: [
          'Picks a store that suits single-key lookups at multi-terabyte scale',
          'Partitions by a hash of the code so a redirect goes to exactly one partition and load stays even',
          'Explains why partitioning by creation time or by customer creates hot spots or scatter reads',
        ],
      },
      {
        criterion: 'Redirect path and caching',
        lookFor: [
          'Caches hot mappings with eviction, relying on skewed popularity rather than caching everything',
          'Bounds cache lifetimes by link expiry and the disable requirement',
          'Protects the store from misses on nonexistent codes and from a cache failure (negative caching, coalescing)',
          'Considers edge caching for viral links and how those visits are still counted',
        ],
      },
      {
        criterion: 'Analytics, expiry and abuse',
        lookFor: [
          'Records visits asynchronously through a stream instead of a database write on every redirect',
          'Handles at-least-once delivery of visit events (deduplication or tolerance)',
          'Enforces expiry on read and never reuses old codes',
          'Rate-limits creation and checks destinations for phishing and malware',
        ],
      },
    ],
  },
};
