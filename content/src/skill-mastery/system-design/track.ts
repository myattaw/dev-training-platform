import type { TrackSource } from '@pracstack/content-model';
import { cachingFamilies } from './caching';
import { interviewMethodFamilies } from './interview-method';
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
    'Design scalable systems the way design interviews expect: clarify requirements, estimate capacity, then scale the web tier and add caching with clear trade-offs.',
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
  ],
};
