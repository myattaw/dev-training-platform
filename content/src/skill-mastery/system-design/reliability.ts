import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from '../engineering/builders';

/*
 * Reliability and operations: SLIs, SLOs and error budgets, availability
 * math, disaster recovery, resilience patterns (timeouts, retries, circuit
 * breakers, bulkheads, load shedding), rate limiting, observability and safe
 * deployments. Reviewed by hand.
 */

export const reliabilityFamilies: readonly QuestionSource[] = [
  // ------------------------------------------------- SLOs and budgets
  ...scenarioFamily(
    'sd-slo',
    2,
    'An SLI is a measurement, an SLO is the target for it, and an SLA is a contract with consequences.',
    [
      {
        key: 'sli-slo-sla',
        difficulty: 1,
        question: 'Which of these is a service level objective (SLO)?',
        correct:
          '99.9% of checkout requests over a rolling 30 days succeed in under 400 ms',
        wrong: [
          'The share of checkout requests that succeed in under 400 ms',
          'If monthly availability falls below 99.5%, customers receive a 10% service credit',
          'The checkout service runs on three servers in two zones',
        ],
        why: 'An SLO sets a target for a measured indicator over a time window. The share of fast, successful requests is the indicator itself (the SLI). A promise with a penalty attached is an SLA, a contract with customers. The server count describes the design, not a level of service.',
      },
      {
        key: 'error-budget',
        question:
          'A service has an SLO of 99.9% successful requests over 30 days and serves 40 million requests in that window. A bad deployment has caused 25,000 failed requests, and nothing else has failed. How many more requests can fail in this window before the SLO is missed?',
        correct: '15,000',
        wrong: ['40,000', '25,000', '65,000'],
        why: 'The error budget is the 0.1% the SLO allows to fail: 0.001 × 40,000,000 = 40,000 failed requests. The deployment spent 25,000 of them, leaving 40,000 − 25,000 = 15,000.',
      },
    ],
  ),

  // ------------------------------------------------- Availability math
  ...scenarioFamily(
    'sd-availability-math',
    3,
    'Components that must all work multiply their availabilities; redundant copies fail only when every copy fails at once.',
    [
      {
        key: 'serial',
        difficulty: 2,
        question:
          'Every request needs the load balancer (99.99% available), the application tier (99.95%) and the database (99.9%). Failures are independent. What is the availability of the whole path?',
        correct: 'About 99.84%',
        wrong: ['99.99%', '99.9%', '99.95%'],
        why: 'When every component is required, all must be up at once, so the availabilities multiply: 0.9999 × 0.9995 × 0.999 ≈ 0.9984. The whole path is always less available than its weakest part (99.9%), never as good as its best one.',
      },
      {
        key: 'parallel',
        question:
          'A service runs on two independent instances, each available 99% of the time. Either instance alone can handle all the traffic. What is the availability of the service?',
        correct: '99.99%',
        wrong: ['98.01%', '99.5%', '99%'],
        why: 'The service is down only when both instances are down at the same time: 0.01 × 0.01 = 0.0001, so it is up 1 − 0.0001 = 99.99% of the time. 98.01% (0.99 × 0.99) would be the answer if both instances were required.',
      },
      {
        key: 'many-dependencies',
        difficulty: 4,
        question:
          'A team wants a 99.9% SLO for an API. Each request calls 10 internal services in turn, every one of them 99.9% available and required. What availability can the API expect, and what follows?',
        correct:
          'About 99.0% (roughly 7 hours of failures per 30 days), so the 99.9% target needs some calls to become optional, cached or redundant',
        wrong: [
          'About 99.9%, the same as each service',
          'About 99.99%, because more services add redundancy',
          'About 90%, because each service subtracts 1%',
        ],
        why: '0.999^10 ≈ 0.990: each required dependency adds its failures to the API’s. 1% of 30 days is about 7.2 hours. To reach 99.9%, the API must stop depending on all ten at once: degrade when a non-essential call fails, serve cached data, or make dependencies redundant.',
      },
      {
        key: 'correlated',
        difficulty: 5,
        question:
          'Two database replicas are each 99.9% available, so a team calculated 1 − 0.001² = 99.9999% for the pair. Last year both failed together three times: a configuration change pushed to both, a power failure in the zone both ran in, and a software bug triggered by the same query. Why was the estimate wrong?',
        correct:
          'The formula assumes independent failures; a shared zone, shared configuration and identical software make failures correlated, so spread replicas over zones and roll out changes to one replica at a time',
        wrong: [
          'The formula should add the availabilities instead of multiplying the failure rates',
          'Two replicas are too few; with three, the formula would have been right',
          '99.9% replicas cannot be combined; only 99.99% components can',
        ],
        why: 'Redundancy multiplies failure probabilities only when the copies fail independently. Anything they share (a zone, a deployment, a configuration push, the same bug) can take all of them down at once. A third replica in the same zone with the same rollout process would fail with the others.',
      },
    ],
  ),

  // ------------------------------------------------- Disaster recovery
  ...scenarioFamily(
    'sd-disaster-recovery',
    4,
    'RPO is how much data you can lose, RTO is how long you can be down; replicas and backups protect against different failures.',
    [
      {
        key: 'rpo-rto',
        difficulty: 3,
        question:
          'A database is backed up every 6 hours, and restoring a backup takes 2 hours. There is no replica. If the database is lost, what are the worst-case recovery point objective (RPO) and recovery time objective (RTO) this design can meet?',
        correct: 'RPO: up to 6 hours of lost data. RTO: at least 2 hours of downtime.',
        wrong: [
          'RPO: 2 hours. RTO: 6 hours.',
          'RPO: zero, because backups prevent data loss. RTO: 2 hours.',
          'RPO: 8 hours. RTO: 8 hours.',
        ],
        why: 'RPO measures data loss: a failure just before the next backup loses everything written since the last one, up to 6 hours. RTO measures downtime: the restore alone takes 2 hours, before detecting the failure and redirecting traffic. Tighter targets need more frequent backups, continuous log shipping or a standby replica.',
      },
      {
        key: 'active-active',
        question:
          'A team compares running two regions active-active with active-passive. Which statement is true?',
        correct:
          'In active-active, both regions serve traffic, so losing one only shifts load to the other, but data written in both regions must be replicated and conflicting writes handled',
        wrong: [
          'Active-active needs no data replication, because each region has its own users',
          'Active-passive has no downtime when a region fails, because the standby is always running',
          'Active-active costs half as much, because each region needs only half the capacity it would need in active-passive',
        ],
        why: 'Active-active spreads traffic over both regions all the time, which avoids a failover step but makes data hard: two regions accepting writes must replicate them and resolve conflicts. Active-passive keeps one region on standby; failing over takes time (detecting the failure, promoting the database, moving traffic). In both, each region must be able to take the full load when the other is lost.',
      },
      {
        key: 'replica-not-backup',
        difficulty: 5,
        question:
          'An engineer runs `DELETE FROM customers` without a `WHERE` clause on the primary database. Two synchronous replicas in other zones delete the rows too, within milliseconds. What would have allowed recovery?',
        correct:
          'Point-in-time recovery from backups (snapshots plus transaction logs), restoring to the moment before the statement ran',
        wrong: [
          'Failing over to one of the replicas',
          'A third replica in another region',
          'Switching replication from asynchronous to synchronous',
        ],
        why: 'Replication copies every change, mistakes included, so replicas protect against losing a machine or a zone, not against bad writes. Backups with transaction logs keep the history, so the database can be restored to just before the delete. Replication was already synchronous here, which is why the replicas lost the rows immediately.',
      },
    ],
  ),

  // ------------------------------------------------ Resilience patterns
  ...scenarioFamily(
    'sd-resilience-patterns',
    3,
    'A slow or failing dependency should cost a bounded amount of time and capacity, and retries must not multiply the load on something that is already struggling.',
    [
      {
        key: 'timeout',
        difficulty: 2,
        question:
          'The checkout service calls a fraud-check API with no timeout. One day the API accepts connections but never answers, and within minutes checkout itself stops responding. What happened, and what is the first fix?',
        correct:
          'Every checkout request waits forever, holding a thread or connection, until none are left; set a timeout on every remote call',
        wrong: [
          'The fraud-check API sent too much data; compress its responses',
          'Checkout ran out of disk space; add storage',
          'The load balancer stopped routing to checkout; restart the load balancer',
        ],
        why: 'Without a timeout, a dependency that hangs holds each caller’s resources indefinitely, and the caller’s pools fill up, so one hung service takes down the services that call it. A timeout, set shorter than the caller’s own deadline, turns a hang into a fast, handleable error.',
      },
      {
        key: 'backoff-jitter',
        question:
          'A cache cluster comes back after a 2-minute outage. 20,000 clients that had been retrying every 2 seconds reconnect at the same moment and knock it over again, several times in a row. What should the clients do?',
        correct:
          'Retry with exponential backoff, add random jitter to each delay, and cap the number of attempts',
        wrong: [
          'Retry every 500 ms, so they reconnect sooner',
          'Keep retrying every 2 seconds, with no limit on attempts',
          'Use exponential backoff with exactly the same delays on every client',
        ],
        why: 'Fixed intervals keep the clients synchronized, so the recovering cluster receives all of them at once. Exponential backoff lowers the total retry rate, and jitter spreads clients out in time; without jitter, clients that failed together keep retrying together. A cap stops retries from going on forever.',
      },
      {
        key: 'circuit-breaker',
        question:
          'Calls to a payment provider are wrapped in a circuit breaker. After half the calls fail within 10 seconds, the breaker opens. What happens next?',
        correct:
          'Calls fail immediately without reaching the provider for a cool-down period; then a few trial calls are let through (half-open), and the breaker closes again if they succeed',
        wrong: [
          'Calls are queued and all sent once the provider recovers',
          'Calls are retried in a tight loop until one succeeds',
          'The breaker restarts the payment provider',
        ],
        why: 'An open breaker fails fast: callers get an immediate error or fallback instead of waiting on timeouts, and the provider gets room to recover. After the cool-down, the half-open state tests the provider with limited traffic and closes the breaker only if it is healthy again.',
      },
      {
        key: 'bulkhead',
        difficulty: 4,
        question:
          'A product page service shares one pool of 200 connections for calls to pricing, inventory and reviews. The reviews service slows to 20-second responses, its calls take all 200 connections, and pricing and inventory calls fail too. Which pattern prevents this?',
        correct:
          'Bulkheads: give each dependency its own limited pool (for example 50 connections for reviews), with timeouts, so a slow reviews service can exhaust only its own share',
        wrong: [
          'Increase the shared pool to 2,000 connections',
          'Retry failed pricing calls three times',
          'Cache the reviews service’s error responses',
        ],
        why: 'A bulkhead isolates resources the way a ship’s compartments contain a leak: when one dependency is slow, only its pool fills, and calls to the others still get connections. A bigger shared pool only delays the moment slow calls take all of it, and retries add load without freeing anything.',
      },
      {
        key: 'retry-amplification',
        difficulty: 5,
        question:
          'A mobile app calls an API gateway, which calls the order service, which calls the inventory service. The app, the gateway and the order service each make up to 3 attempts when the call below them fails. The inventory service is down. How many calls reach it for one tap in the app, and what should change?',
        correct:
          '27 calls; retry at only one layer, and limit retries with a retry budget',
        wrong: [
          '9 calls, which is harmless',
          '3 calls, because only the order service calls inventory',
          '6 calls, because retries add up across layers',
        ],
        why: 'Retries multiply across layers: 3 app attempts × 3 gateway attempts × 3 order-service attempts = 27 calls to inventory, which hits a struggling service hardest exactly when it fails. Retrying at a single layer, and capping retries at a small share of traffic, keeps the extra load bounded.',
      },
      {
        key: 'load-shedding',
        difficulty: 5,
        question:
          'A service can handle 1,000 requests per second. During a spike, 1,500 arrive each second, and it queues the excess without limit. Clients give up after 5 seconds. Soon almost every request times out, although the service is busy the whole time. What fixes this?',
        correct:
          'Bound the queue and reject excess requests immediately (for example `503` with `Retry-After`), dropping low-priority work first, so the requests it accepts finish in time',
        wrong: [
          'Make the queue bigger so no request is rejected',
          'Raise the client timeout to 60 seconds',
          'Retry timed-out requests from the client right away',
        ],
        why: 'The queue grows by 500 requests every second, so requests soon wait longer than the 5-second client timeout: the service spends all its capacity on answers nobody receives. Shedding the excess keeps the wait short, so it serves its full 1,000 requests per second usefully. A bigger queue or longer timeout only stretches the delay, and immediate retries add load.',
      },
    ],
  ),
  ...selectFamily(
    'sd-degradation-select',
    3,
    'Graceful degradation keeps the core of a feature working when a non-essential part fails.',
    [
      {
        key: 'recommendations-down',
        question:
          'The recommendations service behind an online store’s product pages is down, and traffic is high. Which responses are good examples of graceful degradation or load shedding?',
        right: [
          'Show the product page without the recommendations panel',
          'Show a cached list of best sellers instead of personalized recommendations',
          'Reject low-priority requests, such as analytics events, with `503` while overloaded so checkout keeps working',
        ],
        wrong: [
          'Return `500` for the whole product page until recommendations recover',
          'Wait for recommendations in a retry loop before rendering the page',
        ],
        why: 'Recommendations are optional, so the page should render without them or with a static fallback, and low-value traffic should be dropped before checkout suffers. Failing the whole page, or holding it until the dependency answers, turns a minor outage into a full one.',
      },
    ],
  ),

  // ------------------------------------------------------ Rate limiting
  ...scenarioFamily(
    'sd-rate-limiting',
    4,
    'A token bucket allows bursts up to its size and a steady rate after that; a limit is only as global as the counter behind it.',
    [
      {
        key: 'token-bucket',
        difficulty: 3,
        question:
          'A client is limited by a token bucket that holds 20 tokens and refills at 10 tokens per second. The bucket is full when the client sends 50 requests at the same instant. How many are accepted?',
        correct: '20',
        wrong: ['10', '50', '30'],
        why: 'Each request takes one token, and the bucket holds at most 20, so a burst can use 20 and the other 30 are rejected (or delayed). After that, the refill rate allows about 10 requests per second. The bucket size sets the largest burst; the refill rate sets the sustained rate.',
      },
      {
        key: 'fixed-window',
        question:
          'An API allows 100 requests per minute per client, counted in fixed windows that start on the minute. A client sends 100 requests at 12:00:59 and 100 more at 12:01:00. How many are accepted, and what would limit this better?',
        correct:
          'All 200, because each minute has its own counter; a sliding window, which counts requests over the 60 seconds before each request, would reject most of the second batch',
        wrong: [
          '100, because the limiter sees 200 requests within one second',
          'None, because the client exceeded the limit',
          'All 200, and nothing can prevent bursts at window boundaries',
        ],
        why: 'Fixed windows reset their counters on the boundary, so a client can send up to twice the limit within a moment by straddling it. A sliding window (a log of timestamps, or a weighted blend of the current and previous counters) measures any 60-second span, so the second batch still counts the first.',
      },
      {
        key: 'distributed',
        question:
          'Eight API servers sit behind a round-robin load balancer, and each enforces "100 requests per minute per API key" with an in-memory counter. Partners report that they can send about 800 requests per minute. What fixes this?',
        correct:
          'Keep the counters in one shared store, such as Redis with atomic increments, or enforce the limit at the API gateway in front of all servers',
        wrong: [
          'Turn on sticky sessions so each key always reaches the same server',
          'Lower each server’s limit to 100 per hour',
          'Count requests per client IP address instead of per API key',
        ],
        why: 'Each server sees only its share of a key’s traffic, so eight independent counters allow eight times the limit. One shared counter, or a single enforcement point, gives one limit per key. Stickiness breaks when servers come and go, dividing the limit by eight breaks when traffic is uneven, and IP addresses are a different identity from the one being limited.',
      },
    ],
  ),

  // ------------------------------------------------------ Observability
  ...scenarioFamily(
    'sd-observability',
    2,
    'Measure what users experience: rates of errors, the slowest requests, and how close the system is to its limits.',
    [
      {
        key: 'golden-signals',
        difficulty: 1,
        question: 'What are the four golden signals of monitoring described in Google’s SRE book?',
        correct: 'Latency, traffic, errors and saturation',
        wrong: [
          'CPU, memory, disk and network',
          'Logs, metrics, traces and dashboards',
          'Uptime, deployments, incidents and tickets',
        ],
        why: 'Latency is how long requests take, traffic how much demand there is, errors how many requests fail, and saturation how full the most constrained resource is. They describe the service as its users experience it; CPU and memory are causes to investigate, and logs, metrics and traces are kinds of telemetry.',
      },
      {
        key: 'p99',
        question:
          'Average latency for an endpoint is 80 ms, yet users complain that it is sometimes very slow. About 1 request in 100 takes over 3 seconds. Which metric shows this?',
        correct: 'The 99th percentile (p99) latency',
        wrong: ['The average latency', 'The median (p50) latency', 'The minimum latency'],
        why: 'The 99th percentile is the value that 99% of requests are faster than, so it exposes the slowest 1%. An average mixes a few very slow requests with many fast ones and hides them, and the median shows only the typical request.',
      },
      {
        key: 'symptom-alerts',
        difficulty: 3,
        question:
          'A team pages its on-call engineer whenever any server’s CPU goes above 80%. They are woken most nights with no user impact, and last week a bad configuration made 20% of logins fail for an hour without any page. What should change?',
        correct:
          'Page on symptoms users feel, such as error rate and latency against the SLO, and keep CPU and other causes on dashboards for diagnosis',
        wrong: [
          'Raise the CPU threshold to 95%',
          'Add alerts for memory and disk at 80% as well',
          'Page only during business hours',
        ],
        why: 'High CPU is not a problem in itself, and many failures (a bad configuration, a broken dependency) never raise it. Alerting on user-visible symptoms pages exactly when users suffer, whatever the cause. Raising the threshold or adding more cause-based alerts keeps both problems.',
      },
    ],
  ),

  // --------------------------------------------------- Safe deployments
  ...scenarioFamily(
    'sd-safe-deployments',
    3,
    'Separate deploying code from releasing a feature, and keep every schema change compatible with the version still running.',
    [
      {
        key: 'feature-flag',
        difficulty: 2,
        question:
          'A new search feature must ship this week, but be turned on only for internal users first, and be switched off within seconds if it misbehaves, without a deployment. What fits?',
        correct: 'Deploy it behind a feature flag that is checked at runtime',
        wrong: [
          'A blue-green deployment',
          'A long-lived feature branch that is merged when the feature is ready',
          'A nightly build that includes the feature',
        ],
        why: 'A feature flag separates deployment (the code is in production) from release (who sees it). The flag can target internal users first and acts as a kill switch. Blue-green switches every user to a new version at once, and a branch or nightly build keeps the code out of production.',
      },
      {
        key: 'expand-contract',
        difficulty: 4,
        question:
          'The `orders` table needs a new, required `currency` column. Deployments are rolling, so old and new application versions run side by side, and there must be no downtime. Which sequence is safe?',
        correct:
          'Add `currency` as nullable, deploy code that writes it, backfill existing rows, then add the NOT NULL constraint in a later release',
        wrong: [
          'Add `currency` as NOT NULL with no default, then deploy the code that writes it',
          'Deploy the code that writes `currency` first, then add the column',
          'Stop all instances, add the column and the code together, then start them again',
        ],
        why: 'This is expand and contract: each step works with both the old and the new code. Adding a NOT NULL column without a default fails on a table that has rows, and old instances would not supply it on insert. New code that writes a column that does not exist fails until it does. Stopping everything works, but it is downtime.',
      },
    ],
  ),
];
