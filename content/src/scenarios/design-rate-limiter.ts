import type { ScenarioSource } from '@pracstack/content-model';
import { plain, text, yaml } from '../skill-mastery/helpers';
import { blanks, multiple, questionTask, single } from './builders';

const ID = 'design-rate-limiter';

export const designRateLimiter: ScenarioSource = {
  id: ID,
  version: 1,
  title: 'Design a Distributed Rate Limiter',
  summary:
    'A per-node limiter let customers send about 50 times their plan: design a shared, fast and failure-tolerant rate limiter for 50 gateway nodes at 500,000 requests per second.',
  difficulty: 'hard',
  estimatedMinutes: 45,
  technologies: ['System design', 'Redis', 'API gateway'],
  relatedSkillIds: [
    'sd-interview-method',
    'sd-web-tier',
    'sd-data-storage',
    'sd-consistency',
    'sd-reliability',
  ],
  context: [
    ...text(
      'Fernlight (a fictional weather and geocoding API company) sells API access by plan. Every request carries an API key; 2 million keys have been issued, and about 120,000 of them are active in a typical minute. Traffic peaks at 500,000 requests per second, spread by a round-robin load balancer across 50 API gateway nodes in one region (us-east). The gateways authenticate the key, apply the plan’s rate limit and route the request to about a dozen backend services.',
      'Plans are Free (100 requests per minute, bursts of up to 20), Pro (5,000 per minute, bursts of up to 500) and Enterprise (60,000 per minute by default, bursts of up to 5,000, often raised by contract). Today each gateway node keeps its own in-memory counters.',
      'Last Tuesday a handful of Free and Pro keys sent between 40 and 50 times their plan’s limit for 40 minutes. Every one of those requests was accepted, and the geocoding service, which is expensive per call, slowed down for every customer. You are asked to design the replacement: a rate limiter that is accurate across the fleet, adds almost no latency and behaves sensibly when its own parts fail.',
    ),
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  C["API clients"] --> LB["Load balancer (round robin)"]
  LB --> G1["Gateway node 1 (own counters)"]
  LB --> G2["Gateway node 2 (own counters)"]
  LB --> GN["Gateway node 50 (own counters)"]
  G1 --> S["Backend services (geocoding, forecasts, ...)"]
  G2 --> S
  GN --> S`,
      caption:
        'Current architecture: clients reach a round-robin load balancer, which spreads requests over 50 gateway nodes. Each gateway node keeps its own in-memory rate-limit counters and forwards accepted requests to the backend services.',
    },
    ...text(
      'Next quarter Fernlight opens a second region (eu-west) and will route each client to the nearest region, so some large customers will send traffic to both.',
    ),
  ],
  requirements: [
    {
      kind: 'list',
      items: [
        'Each API key gets its plan’s limit across the whole fleet, not per node; a short burst up to the plan’s burst allowance is allowed.',
        'The limit check adds less than 2 ms to the gateway’s p99 latency at 500,000 requests per second.',
        'If the rate-limit store fails, the API keeps serving customers and the backend services stay protected.',
        'Rejected requests get an HTTP response clients can act on: the right status code, when to retry, and how much quota is left.',
        'Limits, bursts, per-key overrides and per-route costs are configured as rules and can change without a redeploy.',
        'The design extends to a second region.',
      ],
    },
  ],
  acceptanceCriteria: [
    'A key sending its traffic through all 50 nodes gets its plan limit (plus burst) and no more, within a small, stated error.',
    'The limit check is a single atomic operation in a shared store, with no read-then-write race.',
    'Memory, throughput and latency of the store are estimated from the given numbers.',
    'A store outage or slowdown leads to a defined, bounded behavior rather than an API outage or no limits at all.',
    'Rejected requests receive 429 with Retry-After; every response carries the remaining quota.',
    'The multi-region approach states what it trades away.',
  ],
  artifacts: [
    {
      id: 'local-limiter',
      title: 'gateway/src/rate-limit.ts (simplified)',
      description: 'The limiter that runs inside each of the 50 gateway nodes today.',
      snippet: plain(`// One Map per gateway process. Nothing is shared between nodes.
const counters = new Map<string, { windowStart: number; count: number }>();

function checkLimit(apiKey: string, plan: Plan, nowMs: number): boolean {
  const windowStart = Math.floor(nowMs / 60_000) * 60_000;   // fixed one-minute window
  const entry = counters.get(apiKey);
  if (!entry || entry.windowStart !== windowStart) {
    counters.set(apiKey, { windowStart, count: 1 });
    return true;
  }
  if (entry.count >= plan.requestsPerMinute) {
    return false;                       // caller responds 403 {"error": "quota exceeded"}
  }
  entry.count++;
  return true;
}`),
    },
    {
      id: 'rate-limit-rules',
      title: 'config/rate-limits.yaml',
      description: 'The rules file, baked into the gateway image and read at startup.',
      snippet: yaml(`defaults:
  window: 60s

plans:
  free:
    requestsPerMinute: 100
    burst: 20
  pro:
    requestsPerMinute: 5000
    burst: 500
  enterprise:
    requestsPerMinute: 60000
    burst: 5000

overrides:
  - apiKey: key_4f1c            # partner migration, until 2027-01-31
    requestsPerMinute: 20000
    burst: 2000

routes:
  - match: POST /v1/geocode/batch
    cost: 10                    # one call counts as 10 requests
  - match: GET /v1/health
    cost: 0`),
    },
    {
      id: 'redis-draft',
      title: 'Draft: shared counters in Redis (not deployed)',
      description: 'A first attempt by the gateway team at moving the counters into Redis.',
      snippet: plain(`async function checkLimit(apiKey, plan, nowMs) {
  const minute = Math.floor(nowMs / 60000);
  const key = "rl:" + apiKey + ":" + minute;

  const count = Number((await redis.get(key)) ?? 0);      // round trip 1
  if (count >= plan.requestsPerMinute) return false;

  await redis.set(key, count + 1, "EX", 120);            // round trip 2
  return true;
}`),
    },
    {
      id: 'incident-metrics',
      title: 'Incident and load-test numbers',
      description: 'Metrics from last Tuesday’s incident and from a load test of Redis.',
      snippet: plain(`Incident INC-2291, Tuesday 14:00-14:40 UTC
Gateway fleet: 50 nodes behind a round-robin load balancer, peak 500,000 req/s

Top keys by accepted requests in the minute starting 14:12
  key        plan   limit/min   accepted/min   rejected/min
  key_9a2e   free         100          4,870              0
  key_1b77   free         100          4,410              0
  key_c03d   pro        5,000        212,300              0

Geocoding service: p99 latency 180 ms -> 2,400 ms, CPU 97%, 5xx rate 11%

Load test: token-bucket Lua script on one Redis primary (same zone as the gateways)
  throughput   about 80,000 script calls per second (single-threaded, CPU bound)
  round trip   p50 0.25 ms, p99 0.6 ms
  memory       about 100 bytes per bucket key (key name, two fields, overhead)

Network: us-east <-> eu-west round trip about 80 ms`),
    },
  ],
  tasks: [
    questionTask(
      'per-node-math',
      'Explain the incident with numbers',
      blanks({
        id: `${ID}-per-node-math`,
        difficulty: 2,
        prompt:
          'Each gateway node enforces the full plan limit with its own counter, and the load balancer spreads a key’s requests evenly over all nodes. Fill in the most requests a key can have accepted in one calendar minute (digits only), and the overshoot factor.',
        template: plain(`Gateway nodes (round robin):          50
Free plan:  100 requests per minute
Pro plan:   5,000 requests per minute

Most accepted for a Free key in one minute:   {{blank:free}}
Most accepted for a Pro key in one minute:    {{blank:pro}}
The fleet allows {{blank:factor}} times the plan limit`),
        accepted: {
          free: ['5000', '5,000'],
          pro: ['250000', '250,000'],
          factor: ['50', '50x'],
        },
        hint: 'Each node only sees its share of the key’s traffic, and each share is checked against the whole limit.',
        why: 'With round robin, every node sees about 1/50 of a key’s requests and lets through up to the full limit before rejecting, so the fleet accepts 50 × 100 = 5,000 requests per minute for a Free key and 50 × 5,000 = 250,000 for a Pro key: 50 times the plan. The incident numbers match: key_9a2e had 4,870 accepted (about 49 times its 100) and key_c03d 212,300 (about 42 times its 5,000). The limit is only as global as the counter behind it.',
      }),
    ),
    questionTask(
      'algorithm-trade-offs',
      'Compare rate-limiting algorithms',
      multiple({
        id: `${ID}-algorithm-trade-offs`,
        difficulty: 4,
        prompt:
          'The team is choosing an algorithm for the shared limiter. Which statements are correct for Fernlight’s plans? Select all that apply.',
        options: [
          {
            text: 'With a fixed one-minute window and a limit of 100, a Free key can get 200 requests accepted within about two seconds by sending 100 just before a minute boundary and 100 just after it',
            correct: true,
          },
          {
            text: 'A token bucket with room for 20 tokens that refills at 100 per minute never accepts more than 100 requests in any 60-second span',
            correct: false,
          },
          {
            text: 'A token bucket stores two numbers per key (tokens left and the time of the last refill), however many requests the key sends',
            correct: true,
          },
          {
            text: 'A sliding window log for a Pro key at its limit holds 5,000 timestamps, at least 40 KB per key even at 8 bytes per timestamp',
            correct: true,
          },
          {
            text: 'A sliding window counter with 80 requests in the previous minute and 30 in the current one, 15 seconds into the current minute, estimates 90 requests and allows the next request under a limit of 100',
            correct: true,
          },
          {
            text: 'A sliding window counter is exact, because it combines the counts of two whole windows',
            correct: false,
          },
        ],
        hint: 'Work out each number. For the bucket, remember that it refills while it is being drained.',
        why: [
          ...text(
            'Fixed windows reset at the boundary, so up to twice the limit fits in the moments around it. A token bucket that starts full can spend its 20 tokens at once and then the 100 that refill during the minute, so about 120 requests fit into the first 60 seconds: the burst allowance is on top of the steady rate, which is exactly what the plans intend. Its state is just the token count and a timestamp.',
            'A sliding window log is exact but stores one entry per accepted request: 5,000 × 8 bytes = 40,000 bytes (about 40 KB) for one busy Pro key, and a real sorted set costs several times that per entry. The sliding window counter weights the previous window by the part of it still inside the last 60 seconds: 45 of 60 seconds is 0.75, so 80 × 0.75 + 30 = 90, which is under 100. It is an approximation that assumes the previous minute’s requests were evenly spread, not an exact count.',
          ),
        ],
      }),
    ),
    questionTask(
      'where-to-enforce',
      'Decide where to enforce the limit',
      multiple({
        id: `${ID}-where-to-enforce`,
        difficulty: 3,
        prompt:
          'Where should the per-key plan limit be enforced, and what else belongs elsewhere? Select all that apply.',
        options: [
          {
            text: 'In the gateway tier, right after the API key is authenticated and before the request is routed, so a rejected request costs the backend nothing',
            correct: true,
          },
          {
            text: 'In each of the dozen backend services instead of the gateway, each counting the key’s plan limit on its own',
            correct: false,
          },
          {
            text: 'Only in Fernlight’s official client SDKs, which can slow themselves down before a request is even sent',
            correct: false,
          },
          {
            text: 'Services still keep their own coarse protection, such as concurrency limits and load shedding, for traffic that never passes the gateway',
            correct: true,
          },
          {
            text: 'The SDKs should honor Retry-After and back off, which reduces wasted traffic but is a courtesy, not enforcement',
            correct: true,
          },
        ],
        hint: 'Who controls the code at each point, and how many times would a key’s limit be counted?',
        why: 'The gateway is the single entry point that knows the key and its plan before any expensive work happens, so it is where a per-key plan limit belongs. Counting the plan limit separately in twelve services would let a key use it once per service and duplicate the rules everywhere; and anything in the client can be removed or bypassed by whoever runs it. Defense in depth still matters: services protect themselves from overload with their own limits, and well-behaved SDKs back off when told to.',
      }),
    ),
    questionTask(
      'race-condition',
      'Find the bug in the Redis draft',
      single({
        id: `${ID}-race-condition`,
        difficulty: 4,
        prompt:
          'Look at the Redis draft artifact. All 50 gateway nodes would run it concurrently. What goes wrong under load, and how should it be fixed?',
        correct:
          'Between one node’s GET and its SET, other nodes read the same count, so several requests pass the check and each writes the same value; increments are lost and the key exceeds its limit. Make the check one atomic operation, such as INCR and comparing the value it returns, or a Lua script that reads and updates together',
        wrong: [
          'Nothing: Redis executes commands on a single thread, so the GET and SET of one node cannot be interleaved with another node’s commands',
          'The `EX 120` keeps each counter for two minutes, so every key effectively gets twice its limit; it should be `EX 60`',
          'The GET should go to a read replica, which spreads the load and removes the race',
        ],
        hint: 'Imagine three nodes handling the same key at the same moment, when its count is 99.',
        why: [
          ...text(
            'Redis runs each command atomically, but a GET followed by a SET is two commands in two round trips, and other clients’ commands run in between. With a count of 99, three nodes can each read 99, each decide 99 < 100, and each write 100: three requests accepted, one counted. Under heavy traffic for one key this repeats constantly.',
            'INCR does the read and the write in one step and returns the new value, so the node can compare that to the limit (rejecting when it is above). Setting the expiry in a separate command leaves a gap where a crash leaves a key without a TTL, so a Lua script (or MULTI with INCR and EXPIRE) is cleaner; a script also fits algorithms such as a token bucket that need more than an increment. The key already contains the minute, so a longer TTL only keeps an old key around a little longer, and a replica lags the primary, which makes stale reads worse, not better.',
          ),
        ],
      }),
    ),
    questionTask(
      'store-sizing',
      'Size the Redis deployment',
      single({
        id: `${ID}-store-sizing`,
        difficulty: 3,
        prompt:
          'Use the load-test numbers: about 100 bytes per bucket key and about 80,000 script calls per second per Redis primary. Every gateway request runs one script call, at a peak of 500,000 requests per second, and up to 2 million keys can hold a bucket. Which sizing is right?',
        correct:
          'At most about 200 MB of bucket state, which one node could hold, but 500,000 calls per second needs at least 7 primaries at 80,000 each, so shard the buckets by API key across a Redis cluster',
        wrong: [
          'About 200 GB of bucket state, so the buckets must be sharded across many nodes for memory alone',
          'About 200 MB, so one primary with one replica covers both memory and throughput',
          'About 20 MB, and the 500,000 calls per second can be served by adding read replicas',
        ],
        hint: 'Do memory and throughput separately; then ask which one sets the number of nodes, and whether a rate-limit check only reads.',
        why: 'Memory: 2,000,000 × 100 bytes = 200,000,000 bytes, about 200 MB, an upper bound since idle buckets expire. Throughput: 500,000 / 80,000 = 6.25, so at least 7 primaries, and more for headroom. Throughput, not memory, sets the size. Every check also writes (it takes a token), so all calls go to primaries; replicas only add failover. Sharding by API key keeps each key’s bucket on one shard, so the script still runs atomically on one node.',
      }),
    ),
    questionTask(
      'latency-budget',
      'Stay inside the latency budget',
      multiple({
        id: `${ID}-latency-budget`,
        difficulty: 5,
        prompt:
          'The check may add at most 2 ms at p99. Someone suggests counting locally on each node and syncing with Redis in batches. Which statements are correct? Select all that apply.',
        options: [
          {
            text: 'A synchronous check fits the budget: with a same-zone p99 round trip of 0.6 ms, one script call per request over a pooled connection leaves room to spare',
            correct: true,
          },
          {
            text: 'Counting locally and flushing to Redis every 100 ms removes Redis from the request path, but nodes decide on totals up to 100 ms old, so a key can overshoot by what all 50 nodes accept in one interval',
            correct: true,
          },
          {
            text: 'Local batching costs no accuracy as long as the flush interval is shorter than the one-minute window',
            correct: false,
          },
          {
            text: 'Batching suits the large Enterprise limits much better than the Free plan, where a few stale decisions on each of 50 nodes are a large share of 100 requests',
            correct: true,
          },
          {
            text: 'Retrying a slow Redis call twice before deciding keeps both the accuracy and the 2 ms budget',
            correct: false,
          },
        ],
        hint: 'Compare the measured round trip with the budget, then think about what a node does not know between two flushes.',
        why: 'A same-zone round trip of 0.25 ms (p50) to 0.6 ms (p99) plus a few microseconds of script time stays well under 2 ms, so the simple synchronous design meets the requirement; batching is an optimization to reach for only if it does not. Batching trades accuracy for fewer calls: between flushes each node knows only its own count, so the overshoot grows with the number of nodes and the interval, whatever the window length. That error is negligible against 60,000 per minute and large against 100. Retries multiply the wait on exactly the calls that are already slow.',
      }),
    ),
    questionTask(
      'redis-outage',
      'Handle a Redis outage',
      single({
        id: `${ID}-redis-outage`,
        difficulty: 4,
        prompt:
          'The requirement says that if the rate-limit store fails, the API keeps serving customers and the backend services stay protected. What should a gateway node do when Redis stops answering?',
        correct:
          'Use a short timeout and a circuit breaker; while the breaker is open, each node applies a local limit of the plan rate divided by the number of nodes (2 per minute for a Free key) and periodically probes Redis, returning to the shared limiter when it answers',
        wrong: [
          'Fail closed: answer every request with 429 until Redis is back, because no request can be counted',
          'Fail open without any limit until Redis recovers, because outages are short',
          'Keep each check waiting in memory and replay the checks against Redis when it comes back',
        ],
        hint: 'Check each option against both halves of the requirement, and against the latency budget.',
        why: [
          ...text(
            'Failing closed turns a limiter outage into a full API outage (and 429 would wrongly blame the client). Failing open with no limit at all repeats Tuesday’s incident, exactly when the platform is already degraded. Holding requests until Redis returns breaks the latency budget and piles up memory.',
            'A degraded local limit keeps both promises: with round robin each node sees about 1/50 of a key’s traffic, so plan rate / 50 per node approximates the plan limit (round small values up, so Free keys are not cut off entirely). The timeout stops a slow Redis from becoming a slow API, the breaker stops every request from paying that timeout, and probes bring the shared limiter back automatically. Some teams fail closed only for abuse-prone endpoints such as sign-up; that is a per-rule choice, not the default.',
          ),
        ],
      }),
    ),
    questionTask(
      'multi-region',
      'Extend to a second region',
      single({
        id: `${ID}-multi-region`,
        difficulty: 5,
        prompt:
          'Fernlight adds eu-west. Most keys use one region, but some large customers send traffic to both. The round trip between regions is about 80 ms. How should limits work across regions?',
        correct:
          'Run a Redis cluster in each region and give each region a share of every key’s limit, adjusted every few seconds from the traffic each region reports; the global total is approximate while shares catch up, but every check stays in-region',
        wrong: [
          'Keep one Redis cluster in us-east for both regions, so the limit stays exact for every key',
          'Replicate each increment synchronously to the other region before answering, so both regions always agree',
          'Give each region the full limit; because most keys use one region, no key can ever exceed its plan',
        ],
        hint: 'Compare each option’s round trips with the 2 ms budget, and look for absolute words.',
        why: 'Any design that waits on the other region, whether by reading a remote store or by synchronous replication, adds about 80 ms to every eu-west request, 40 times the whole budget. Giving each region the full limit is simple but lets a key that uses both regions reach twice its plan, so "never" is false. Splitting each key’s limit by recent traffic keeps checks local and the total close to the plan; the cost is a brief error when a customer’s traffic shifts between regions, which is the usual availability-over-exactness trade-off for global limits.',
      }),
    ),
    questionTask(
      'client-response',
      'Reject requests the right way',
      blanks({
        id: `${ID}-client-response`,
        difficulty: 3,
        prompt:
          'Today a rejected request gets `403 {"error": "quota exceeded"}`. A Free key’s bucket is now empty, and the plan refills 100 tokens per minute. Complete the response; the retry value is in whole seconds, rounded up, until the next token is available.',
        template: plain(`HTTP/1.1 {{blank:status}} Too Many Requests
Content-Type: application/problem+json
{{blank:header}}: {{blank:seconds}}
RateLimit-Limit: 100
RateLimit-Remaining: 0

{"title": "Rate limit exceeded", "detail": "Free plan: 100 requests per minute"}`),
        accepted: {
          status: ['429'],
          header: ['Retry-After'],
          seconds: ['1'],
        },
        hint: 'One status code means "you, the client, are sending too much"; one standard header tells the client how long to wait.',
        why: '429 Too Many Requests is the status for rate limiting; 403 says the client is not allowed at all, so well-behaved clients give up instead of slowing down, and 503 would blame the server. Retry-After (in seconds or as an HTTP date) tells the client when to try again: 100 tokens per minute is one token every 0.6 seconds, which rounds up to 1. The RateLimit header fields, from an IETF draft whose exact format has changed between revisions, report the quota on every response, so clients can slow down before they are rejected.',
      }),
    ),
  ],
  modelAnswer: [
    { kind: 'heading', text: 'Requirements and numbers' },
    {
      kind: 'list',
      items: [
        'Functional: one limit per API key across the fleet, with a burst allowance; per-route costs and per-key overrides; clear responses when a request is rejected.',
        'Non-functional: under 2 ms added at p99, 500,000 checks per second at peak, no single point of failure, defined behavior when the store fails, a second region next quarter.',
        'Scale: up to 2 million buckets (about 120,000 keys active per minute); every request is one check, so the limiter must handle the full 500,000 per second.',
      ],
    },
    { kind: 'heading', text: 'Architecture' },
    ...text(
      'The limiter lives in the gateway as a library, not as a separate network service, so a check costs one hop to the store and nothing more. Bucket state lives in a Redis cluster sharded by API key. Rules come from a small configuration service and are cached in every gateway node.',
    ),
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  C["API clients"] --> LB["Load balancer"]
  LB --> G["50 gateway nodes: auth, limiter library, rules cache"]
  G -->|"one script call per request"| R[("Redis cluster: 10 primaries, 10 replicas")]
  RS["Rules service"] -->|"push changes"| G
  G -->|"accepted requests"| S["Backend services"]
  G -.->|"breaker open: local fallback limits"| G`,
      caption:
        'Target architecture: clients go through the load balancer to 50 gateway nodes. Each node authenticates the key, reads cached rules pushed by a rules service, and makes one script call per request to a Redis cluster of 10 primaries with replicas. Accepted requests go to the backend services. When Redis is unavailable, nodes fall back to local limits.',
    },
    { kind: 'heading', text: 'Algorithm: a token bucket per key' },
    ...text(
      'A token bucket matches how the plans are sold: its size is the burst allowance and its refill rate is the per-minute limit, so a Free key may spend 20 requests at once and then about 1.67 per second. It needs only a token count and a timestamp per key, it has no boundary effect, and a route cost of 10 simply takes 10 tokens. Fixed windows were ruled out because of the doubled traffic around each boundary, a log of timestamps because its memory grows with the limit, and a weighted two-window counter because it does not express a burst allowance.',
      'The check and the update run as one Lua script, so they are atomic on the shard that holds the key. The script takes the time from Redis itself, so clock differences between gateway nodes do not matter.',
    ),
    {
      kind: 'code',
      code: `-- KEYS[1] = "rl:{<api key>}"   ARGV: capacity, refill per ms, cost
local capacity, rate, cost = tonumber(ARGV[1]), tonumber(ARGV[2]), tonumber(ARGV[3])
local t = redis.call('TIME')
local now = t[1] * 1000 + math.floor(t[2] / 1000)

local b = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(b[1]) or capacity
local last = tonumber(b[2]) or now
tokens = math.min(capacity, tokens + math.max(0, now - last) * rate)

local allowed = tokens >= cost
if allowed then tokens = tokens - cost end
redis.call('HSET', KEYS[1], 'tokens', tokens, 'ts', now)
-- an untouched bucket is full again after capacity / rate ms: let it expire then
redis.call('PEXPIRE', KEYS[1], math.ceil(capacity / rate))

local wait_ms = 0
if not allowed then wait_ms = math.ceil((cost - tokens) / rate) end
return { allowed and 1 or 0, math.floor(tokens), wait_ms }`,
    },
    ...text(
      'For a Free key the refill rate is 100 / 60,000 tokens per millisecond, so an idle bucket expires after 20 / (100 / 60,000) = 12,000 ms. Deleting a full bucket loses nothing: a missing key is treated as full.',
    ),
    { kind: 'heading', text: 'A request being checked' },
    {
      kind: 'diagram',
      mermaid: `sequenceDiagram
  participant C as Client
  participant G as Gateway node
  participant R as Redis shard
  participant S as Backend service
  C->>G: GET /v1/forecast with API key
  G->>G: Authenticate key, look up plan and route cost in cached rules
  G->>R: EVALSHA token bucket script on rl:{key}
  R-->>G: allowed, tokens left, wait in ms
  alt allowed
    G->>S: Forward request
    S-->>G: Response
    G-->>C: 200 with RateLimit-Limit and RateLimit-Remaining
  else rejected
    G-->>C: 429 with Retry-After and RateLimit headers
  end`,
      caption:
        'Sequence of one request: the client calls the gateway, which authenticates the key and looks up the rules locally, then makes one script call to the Redis shard that owns the key. If a token was available the gateway forwards the request and returns the backend response with quota headers; otherwise it answers 429 with Retry-After.',
    },
    { kind: 'heading', text: 'Store design and capacity' },
    {
      kind: 'list',
      items: [
        'Key: `rl:{<api key>}`, a hash with the fields `tokens` and `ts`. The braces form a Redis Cluster hash tag, so if a key ever needs a second bucket (for example a per-route one) it lands on the same shard.',
        'Memory: 2 million buckets × about 100 bytes is roughly 200 MB as a ceiling. Because idle buckets expire within seconds, the working set is closer to the keys active in the last few seconds, about 12 MB even if all 120,000 active keys were present at once.',
        'Throughput: 500,000 calls per second at about 80,000 per primary needs at least 7 primaries. I would run 10 (about 50,000 per second each, under two thirds of measured capacity) with one replica each for failover. Replicas take no checks, because every check writes.',
        'Latency: one round trip of 0.25 ms typical and 0.6 ms at p99, plus microseconds of script time. The gateway uses pooled connections and EVALSHA so the script body is not sent each time.',
      ],
    },
    { kind: 'heading', text: 'Responses to clients' },
    ...text(
      'Every response carries RateLimit-Limit and RateLimit-Remaining, so clients can pace themselves. A rejected request gets 429 with a problem-details body and Retry-After set to the script’s wait time, rounded up to whole seconds. The SDKs read Retry-After and back off with jitter. Health checks have a cost of 0 so monitoring is never throttled.',
    ),
    { kind: 'heading', text: 'Failure handling' },
    ...text(
      'Each Redis call has a timeout of a few milliseconds. A circuit breaker per shard opens when errors or timeouts cross a threshold, so requests stop waiting on a broken shard. While it is open, the node enforces a local token bucket with the plan’s rate and burst divided by the current number of gateway nodes (taken from service discovery, rounded up to at least one token), and the backend keeps its own load shedding as a second line of defense.',
    ),
    {
      kind: 'diagram',
      mermaid: `stateDiagram-v2
  [*] --> Closed
  Closed --> Open: errors or timeouts above threshold
  Open --> HalfOpen: after a cool-down of a few seconds
  HalfOpen --> Closed: probe calls succeed
  HalfOpen --> Open: probe calls fail`,
      caption:
        'Circuit breaker states for the Redis connection: closed during normal operation, open after too many errors or timeouts, half-open after a short cool-down to send probe calls, then closed again if the probes succeed or open again if they fail.',
    },
    ...text(
      'When a primary fails, its replica is promoted within seconds; writes that had not replicated are lost, which at worst refills a few buckets early. That small, temporary leniency is accepted. Tuesday’s incident was 50 times the limit for 40 minutes, not a few extra requests for a few seconds.',
    ),
    { kind: 'heading', text: 'Rules and configuration' },
    ...text(
      'Rules (plans, overrides, route costs) move out of the gateway image into a rules service with an audit log. Gateways load the full set at startup and receive changes by push, with a periodic full refresh as a safety net; a key’s plan comes from the same cache as its authentication. New or tightened rules first run in shadow mode, logging what would have been rejected, before they enforce anything.',
    ),
    { kind: 'heading', text: 'Second region' },
    ...text(
      'eu-west gets its own gateways and Redis cluster, and checks never leave the region: a cross-region call would cost about 80 ms. Each region enforces a share of every key’s limit. A background job reads per-key usage from both regions every few seconds and moves the shares toward each region’s recent traffic (a key used in only one region gets the full limit there). The global total can drift above or below the plan while traffic moves between regions; that is the accepted price of local checks.',
    ),
    { kind: 'heading', text: 'Trade-offs and monitoring' },
    {
      kind: 'list',
      items: [
        'Accuracy versus latency: a synchronous check is exact within a region and fits the budget, so local batching is kept in reserve for the largest Enterprise keys only.',
        'Availability versus protection: during a store outage limits become approximate rather than absent or total.',
        'Hot keys: one very busy key lives on one shard; at 60,000 per minute that is only 1,000 calls per second, but a key with a far larger contract would get a dedicated limit split across several sub-buckets.',
        'Monitor: limiter p99 latency, breaker state per shard, rejections per plan and per key, Redis CPU per shard, and keys whose accepted traffic exceeds their plan (which should be zero).',
      ],
    },
  ],
  limitations:
    'Assessed by structured questions only: your answers about the incident, algorithms, store design, failure handling, regions and responses are graded, but your own end-to-end design is not. Write it down first, then compare it with the model answer and with the acceptance criteria.',
  designRound: {
    minutes: 45,
    prompt: text(
      'We sell API access by plan, and each plan allows a certain number of requests per minute per API key, with some room for short bursts. Requests reach a fleet of API gateway servers behind a load balancer.',
      'Design the rate limiter that enforces those limits. It has to hold across the whole fleet, it must not slow the API down noticeably, and we are planning a second region. How would you build it?',
    ),
    plan: [
      { phase: 'Requirements and scope', minutes: 5 },
      { phase: 'Estimates', minutes: 5 },
      { phase: 'Algorithm and where to enforce', minutes: 8 },
      { phase: 'High-level design and client responses', minutes: 9 },
      { phase: 'Deep dives: atomicity, failures, second region', minutes: 15 },
      { phase: 'Wrap-up: trade-offs and monitoring', minutes: 3 },
    ],
    rubric: [
      {
        criterion: 'Requirements and estimates',
        lookFor: [
          'Asks for the request rate, number of gateway nodes, number of keys and the plan limits',
          'Asks how much latency the check may add and what should happen if the limiter fails',
          'Estimates the store’s memory from the number of keys and its throughput from the peak request rate',
          'Notices that throughput, not memory, decides how many store nodes are needed',
        ],
      },
      {
        criterion: 'Why a shared limit',
        lookFor: [
          'Explains why per-node counters overshoot with N gateways behind round-robin balancing (up to N times the limit)',
          'Places the check in the gateway after authentication, before any backend work',
          'Keeps backend load shedding and client back-off as extra layers, not as the enforcement',
        ],
      },
      {
        criterion: 'Algorithm choice',
        lookFor: [
          'Compares fixed window, sliding log, sliding window counter and token bucket on accuracy and memory',
          'Names the boundary burst of fixed windows and the memory cost of a per-request log',
          'Maps burst allowance and per-minute rate onto the chosen algorithm’s parameters',
          'Supports per-route costs (one request consuming several units)',
        ],
      },
      {
        criterion: 'Atomic shared store',
        lookFor: [
          'Uses an atomic operation in the shared store (an increment or a server-side script), not a read followed by a write',
          'Shards bucket state by API key so each check runs on one node',
          'Takes time from the store or otherwise avoids depending on gateway clocks',
          'Expires idle state so memory stays bounded',
        ],
      },
      {
        criterion: 'Latency',
        lookFor: [
          'Checks that one same-zone round trip fits the latency budget at p99',
          'Treats local counting with periodic sync as an option that trades accuracy, worst for small limits',
          'Avoids retries or extra hops on the request path',
        ],
      },
      {
        criterion: 'Failure handling',
        lookFor: [
          'Uses short timeouts and a circuit breaker so a slow store does not slow the API',
          'Falls back to approximate local limits (for example the plan rate divided by the node count) instead of failing fully open or fully closed',
          'Accepts and explains the small leniency after a store failover',
        ],
      },
      {
        criterion: 'Client responses, rules and regions',
        lookFor: [
          'Rejects with 429 and Retry-After, and reports remaining quota on every response',
          'Moves limits and overrides into configuration that changes without a redeploy',
          'Keeps checks inside each region and splits or rebalances limits between regions, stating the accuracy cost',
        ],
      },
    ],
  },
};
