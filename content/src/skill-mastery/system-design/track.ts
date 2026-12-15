import type { TrackSource } from '@pracstack/content-model';
import { cachingFamilies } from './caching';
import { consistencyFamilies } from './consistency';
import { dataStorageFamilies } from './data-storage';
import { interviewMethodFamilies } from './interview-method';
import { messagingFamilies } from './messaging';
import { reliabilityFamilies } from './reliability';
import { webTierFamilies } from './web-tier';

/**
 * System design: the architecture round of modern software interviews.
 * Scenario questions built around requirements, capacity numbers and design
 * trade-offs. Nothing here runs code, so every question is reviewed by hand and
 * every option must be clearly right or wrong (see ../engineering/builders.ts).
 */
export const systemDesignTrack: TrackSource = {
  id: 'system-design',
  name: 'System design',
  category: 'enterprise',
  description:
    'Design scalable systems the way design interviews expect: clarify requirements, estimate capacity, scale the web tier, cache, partition and replicate data, choose consistency, go asynchronous, and keep it all running.',
  topics: [
    {
      id: 'sd-fundamentals',
      name: 'Design interview fundamentals',
      description:
        'Turn a vague prompt into requirements, numbers and an API before drawing boxes.',
      skills: [
        {
          id: 'sd-interview-method',
          name: 'The design interview method',
          description:
            'Functional and non-functional requirements, read and write patterns, back-of-the-envelope estimates (QPS, storage, bandwidth, servers), API design and how to run a 45-minute design round.',
          objectives: [
            'Clarify functional and non-functional requirements before proposing a design.',
            'Estimate requests per second, storage, bandwidth and server counts from a few given numbers.',
            'Design a clear API for the core use cases, including pagination, redirects and idempotent retries.',
            'Plan the time in a design round and defend a choice by stating its trade-offs.',
          ],
          questions: interviewMethodFamilies,
        },
      ],
    },
    {
      id: 'sd-scaling',
      name: 'Scaling and performance',
      description:
        'Serve more traffic, faster: stateless servers, load balancers, CDNs and caches.',
      skills: [
        {
          id: 'sd-web-tier',
          prerequisites: ['sd-interview-method'],
          name: 'Scaling the web tier',
          description:
            'Vertical and horizontal scaling, stateless services, load balancers (layer 4 and 7, algorithms, health checks, draining), CDNs, API gateways, autoscaling and serving several regions.',
          objectives: [
            'Make application servers stateless so they can be added and removed freely.',
            'Choose a load balancer type and algorithm, and configure health checks and connection draining.',
            'Use a CDN for static content and version assets so deployments reach users.',
            'Pick autoscaling signals that track real load, and plan for spikes that outrun scaling.',
          ],
          questions: webTierFamilies,
        },
        {
          id: 'sd-caching',
          prerequisites: ['sd-web-tier'],
          name: 'Caching',
          description:
            'Cache-aside, write-through and write-back, TTLs and invalidation, cache keys, eviction, local versus distributed caches, stampedes, hot keys and HTTP caching.',
          objectives: [
            'Decide what to cache, where, and for how long, given how fresh the data must be.',
            'Implement cache-aside reads and invalidate entries correctly on writes.',
            'Protect the database from stampedes, hot keys, cold caches and lookups for missing data.',
            'Use HTTP caching headers so browsers and CDNs cache the right responses.',
          ],
          questions: cachingFamilies,
        },
      ],
    },
    {
      id: 'sd-data',
      name: 'Data at scale',
      description:
        'Store more data than one machine holds, and decide what every reader is allowed to see.',
      skills: [
        {
          id: 'sd-data-storage',
          prerequisites: ['sd-caching'],
          name: 'Data storage at scale',
          description:
            'SQL versus NoSQL stores, indexing, read replicas and replication lag, vertical and horizontal partitioning, shard keys and hot partitions, consistent hashing and resharding, cross-shard queries, denormalization, object storage for files, and data retention and tiering.',
          objectives: [
            'Choose a relational, key-value, document, wide-column, search or object store from the access pattern and required guarantees.',
            'Scale reads with indexes and read replicas, and handle replication lag with read-your-writes.',
            'Pick a shard key that spreads load evenly and keeps common queries on one shard, and plan for hot keys and resharding.',
            'Keep large files in object storage and old data on cheaper tiers, with retention applied automatically.',
          ],
          questions: dataStorageFamilies,
        },
        {
          id: 'sd-consistency',
          prerequisites: ['sd-data-storage'],
          name: 'Consistency and distributed systems',
          description:
            'CAP and PACELC, consistency models, leader-based and leaderless replication, quorums, conflict resolution, leader election and fencing, two-phase commit, sagas and the outbox, idempotency, distributed locks, unique IDs and clock skew.',
          objectives: [
            'Choose the consistency each feature needs, and explain what CAP and PACELC say about the cost.',
            'Reason about replication and quorums, and resolve conflicting writes without losing data.',
            'Keep data correct across services with sagas, the outbox pattern and idempotent operations instead of distributed transactions.',
            'Avoid split brain, unsafe locks and clock-based ordering bugs, and generate unique IDs at scale.',
          ],
          questions: consistencyFamilies,
        },
      ],
    },
    {
      id: 'sd-async-reliability',
      name: 'Messaging and reliability',
      description:
        'Move slow work off the request path, and keep the system up when its parts fail.',
      skills: [
        {
          id: 'sd-messaging',
          prerequisites: ['sd-web-tier'],
          name: 'Asynchronous messaging',
          description:
            'Queues, pub/sub and event streams (partitions, consumer groups, offsets and replay), delivery guarantees and idempotent consumers, ordering and partition keys, acknowledgements, retries, dead-letter queues, consumer lag, feed fan-out, event sourcing, CQRS, webhooks, delayed jobs and large payloads.',
          objectives: [
            'Decide when work should leave the request path, and choose between a queue, pub/sub and an event stream.',
            'Design consumers for at-least-once delivery with idempotency, correct acknowledgements and visibility timeouts.',
            'Choose partition keys that keep the required ordering without creating hot partitions, and size consumer groups to the partition count.',
            'Handle failures and backlogs with retries and backoff, dead-letter queues, lag monitoring, the outbox and claim-check patterns, and scheduled delivery.',
          ],
          questions: messagingFamilies,
        },
        {
          id: 'sd-reliability',
          prerequisites: ['sd-web-tier'],
          name: 'Reliability and operations',
          description:
            'SLIs, SLOs and error budgets, availability math, redundancy and disaster recovery (RPO, RTO, backups), timeouts, retries with backoff, circuit breakers, bulkheads and load shedding, rate limiting, observability and safe deployments.',
          objectives: [
            'Define SLIs and SLOs for a service and use its error budget to decide how much risk to take.',
            'Calculate the availability of serial and redundant components, and remove single points of failure with redundancy, backups and RPO/RTO targets.',
            'Contain failures with timeouts, retries with backoff and jitter, circuit breakers, bulkheads, rate limits and load shedding.',
            'Monitor services with percentiles and the golden signals, alert on user-facing symptoms, and deploy changes safely with canaries, feature flags and expand-and-contract migrations.',
          ],
          questions: reliabilityFamilies,
        },
      ],
    },
  ],
};
