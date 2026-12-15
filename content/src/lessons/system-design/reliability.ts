import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

/**
 * Reliability and operations. Its own examples (a photo-sharing API, a
 * ride-booking path, a weather API, a parcel-tracking service), never the
 * questions' scenarios or answers.
 */
export const reliabilityLesson: LessonSource = {
  skillId: 'sd-reliability',
  version: 1,
  versions: 'Technology-neutral; Kubernetes probes, AWS and Azure guidance as of 2026',
  summary:
    'Keeping a system useful when parts of it fail: agreeing on how reliable it must be, adding redundancy where the numbers say it matters, containing failures with timeouts, retries and limits, seeing problems through good telemetry, and changing the system without breaking it.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Every component eventually fails: disks die, zones lose power, dependencies slow down, deployments ship bugs. A reliable design does not assume failures away. It decides how much failure users can tolerate, then makes sure each failure stays small, is noticed quickly and can be undone. In a design interview, the reliability discussion usually starts with "what happens when this box goes down?" and is judged on whether your answer follows from numbers.',
    },
    {
      kind: 'list',
      items: [
        'Targets: which user journeys matter, how they are measured, and how much failure is acceptable.',
        'Redundancy: which components have only one copy, and what losing a zone, a region or some data would cost.',
        'Containment: timeouts, careful retries, circuit breakers, isolated resources, rate limits and load shedding.',
        'Visibility: metrics, logs and traces, with alerts that fire when users are affected.',
        'Change: deployments that expose new code gradually and can be reversed quickly.',
      ],
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Most outages are caused by changes: deployments, configuration pushes, migrations. Investing in safe rollouts and fast rollback often buys more reliability than adding another replica.',
    },
  ],
  concepts: [
    {
      term: 'SLI, SLO and SLA',
      text: 'A service level indicator is a measured ratio, such as the share of image uploads that complete within 2 seconds. A service level objective is the internal target for it over a window, such as 99.5% over 28 days. A service level agreement is a promise to customers with consequences, such as credits, and is normally looser than the SLO so the team has warning before the contract is at risk.',
    },
    {
      term: 'Error budget',
      text: 'The failures an SLO permits: with a 99.5% objective, 0.5% of requests may fail. While budget remains, the team can ship quickly and take risks. When it is spent, an agreed policy usually shifts work to reliability, for example by pausing feature releases. No useful service targets 100%: users cannot tell the difference beyond a point, and the cost rises steeply with each nine.',
    },
    {
      term: 'Availability in series and in parallel',
      text: 'If a request needs components A and B, availability is A × B, so every required hop lowers it. If either of two copies can serve, the service fails only when both fail, so unavailability is (1 − A) × (1 − B). The parallel formula only holds when failures are independent; copies that share a zone, a configuration or a release fail together.',
    },
    {
      term: 'RPO and RTO',
      text: 'The recovery point objective is the most data, measured in time, the business accepts losing. The recovery time objective is how long restoring service may take. AWS describes four disaster recovery strategies of rising cost and falling RPO and RTO: backup and restore, pilot light, warm standby, and multi-site active/active.',
    },
    {
      term: 'Replicas versus backups',
      text: 'Replicas keep a live copy so the loss of a machine or zone does not stop service. They faithfully copy mistakes and corruption too. Backups, ideally with continuous transaction logs for point-in-time recovery, preserve history. A backup that has never been restored is only a hope: restore it regularly into a separate environment and time how long it takes.',
    },
    {
      term: 'Timeouts and retries',
      text: 'Every network call needs a timeout, or a hung dependency ties up the caller’s threads and connections. Retries help with brief, transient faults, but only for idempotent operations, with exponential backoff between attempts, random jitter so clients do not retry in step, a maximum number of attempts, and ideally at a single layer of the call chain.',
    },
    {
      term: 'Circuit breakers and bulkheads',
      text: 'A circuit breaker watches calls to a dependency; when failures pass a threshold it opens and fails calls immediately, then after a pause lets a few test calls through (half-open) before closing again. A bulkhead gives each dependency or workload its own limited pool of threads, connections or instances, so one slow neighbor cannot consume everything.',
    },
    {
      term: 'Load shedding and graceful degradation',
      text: 'An overloaded service does better rejecting some work quickly than accepting all of it slowly. Shedding drops the least important requests first and answers with `429` or `503`, often with a `Retry-After` header. Degradation keeps the core of a feature alive without its optional parts: a page without its personalized panel, or a slightly stale answer from a cache.',
    },
    {
      term: 'Rate limiting algorithms',
      text: 'A token bucket refills at a steady rate up to a maximum, and each request spends a token, so it allows short bursts. A leaky bucket queues requests and releases them at a constant rate, which smooths bursts out. A fixed window counts requests per calendar interval and can let twice the limit through around a boundary. A sliding window counts over the most recent interval. Limits that must hold across many servers need a shared counter or a single enforcement point such as an API gateway.',
    },
    {
      term: 'Liveness, readiness and startup checks',
      text: 'A liveness check asks whether a process is stuck beyond repair, so the platform should restart it. A readiness check asks whether it should receive traffic right now, for example after warming up or while a required dependency is unavailable. Kubernetes also has a startup probe, which holds off liveness checks while a slow-starting container initializes. Keep external dependencies out of liveness checks, or one outage restarts every instance at once.',
    },
    {
      term: 'Metrics, logs and traces',
      text: 'Metrics are cheap numeric time series for dashboards and alerts. Logs are detailed records of individual events. Distributed traces follow one request across services through a propagated trace id and show where its time went. Google’s SRE book suggests four golden signals for any user-facing service: latency, traffic, errors and saturation.',
    },
    {
      term: 'Percentiles',
      text: 'Latency is skewed: a few very slow requests hide inside a healthy-looking mean. Track percentiles such as p50, p95 and p99. Percentiles cannot be averaged across servers; compute them from combined histograms. Users who make many calls per page meet the tail often, so it matters more than it seems.',
    },
  ],
  syntax: [
    {
      title: 'Nines as downtime',
      text: 'Allowed downtime for common targets. Every extra nine divides the allowance by ten.',
      code: text(`Target      per 28 days     per year
99%         ~6.7 hours      ~3.65 days
99.5%       ~3.4 hours      ~43.8 hours
99.9%       ~40 minutes     ~8.8 hours
99.95%      ~20 minutes     ~4.4 hours
99.99%      ~4 minutes      ~53 minutes`),
    },
  ],
  examples: [
    {
      title: 'An SLO for a photo-sharing API',
      goal: 'Define an objective for photo uploads, work out the error budget, and decide when to page.',
      code: text(`SLI     good uploads / all uploads
        good = response not 5xx and completed within 2 s
SLO     99.5% over a rolling 28 days
Volume  about 10 million uploads per 28 days

Budget  0.005 x 10,000,000 = 50,000 bad uploads per 28 days

Paging  error rate 7.2% (14.4 x the allowed 0.5%) for 1 hour
        -> about 2% of the 28-day budget gone in one hour: page
Ticket  error rate 1% (2 x the allowed rate) for 1 day
        -> budget runs out in 14 days at this pace: fix this week`),
      steps: [
        'The indicator counts what users experience: an upload that eventually succeeds after 9 seconds still counts as bad.',
        'The objective leaves room for releases and experiments. A target of 99.99% would allow only 1,000 bad uploads, a few minutes of a typical incident.',
        'The budget is a number the team and the product owner can reason about together, instead of arguing about whether a release is risky.',
        'Alerts fire on burn rate, how fast the budget is being spent. A fast burn pages someone now; a slow burn becomes a ticket.',
      ],
    },
    {
      title: 'Availability of a ride-booking path',
      goal: 'A booking passes through an API gateway, the booking service and a database. Estimate the availability and find the weak spot.',
      code: text(`Gateway                 99.95%
Booking service         99.9%     (3 instances, but one shared release)
Database, single node   99.5%

In series:  0.9995 x 0.999 x 0.995              ~ 99.35%

Database as a primary + standby in another zone, each 99.5%:
  pair:     1 - (0.005 x 0.005)                 = 99.9975%
  total:    0.9995 x 0.999 x 0.999975           ~ 99.85%`),
      steps: [
        'Multiply the required components: the single database node dominates and drags the path to about 99.35%.',
        'A standby in a different zone makes the database fail only when both nodes fail, so it stops being the limiting factor.',
        'The booking service has three instances, but they share one release process: a bad deployment hits all three. Its 99.9% already reflects that shared risk, so canary releases help it more than a fourth instance.',
        'The new weakest link is the booking service itself, which is where the next improvement should go.',
      ],
    },
    {
      title: 'A careful retry policy',
      goal: 'A parcel-tracking service calls a carrier API that occasionally times out. Retry without making a carrier outage worse.',
      code: text(`maxAttempts   = 4
baseDelay     = 100 ms
maxDelay      = 2 s
timeout       = 800 ms per attempt, 3 s for the whole call

for attempt in 0 .. maxAttempts - 1:
    result = callCarrier(timeout)
    if result is success:          return result
    if result is not retryable:    return result      // 400, 404, ...
    if breaker.isOpen():           return fallback()
    ceiling = min(maxDelay, baseDelay * 2^attempt)
    sleep(random(0, ceiling))                         // full jitter
return fallback()                                     // last known status`),
      steps: [
        'Only transient errors (timeouts, `503`, connection resets) are retried; a `404` will not get better.',
        'Delays grow exponentially up to a cap, and full jitter picks a random delay below the ceiling, so thousands of clients spread out instead of retrying together.',
        'A deadline for the whole call keeps retries from exceeding what the caller will wait for.',
        'A circuit breaker stops retries entirely during a real outage, and the fallback shows the last known parcel status instead of an error.',
      ],
    },
    {
      title: 'Rate limits for a public weather API',
      goal: 'Free keys get 60 requests per minute with short bursts allowed; the limit must hold across all API servers.',
      code: text(`Algorithm   token bucket per API key
            capacity 20, refill 1 token per second

Storage     Redis hash per key: { tokens, lastRefill }
            updated in one atomic script per request

On reject   429 Too Many Requests
            Retry-After: 3

Where       API gateway, before any backend work is done`),
      steps: [
        'The refill rate gives the sustained limit of 60 per minute, and the capacity lets a dashboard load 20 tiles at once.',
        'The state lives in one shared store and is updated atomically, so concurrent requests on different servers cannot both spend the last token.',
        'Enforcing at the gateway rejects excess traffic before it costs any backend capacity.',
        '`429` with `Retry-After` tells well-behaved clients exactly when to come back.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Counting nines that are not independent',
      text: 'Two copies in the same rack, zone, or deployment pipeline are not two independent chances. Look for what the copies share: power, network, configuration, release process, and even the same software bug.',
    },
    {
      title: 'Retrying everything, everywhere',
      text: 'Retries at every layer multiply, non-idempotent retries duplicate side effects, and retries without backoff turn a short blip into sustained overload. Retry transient errors, once per call chain, with backoff, jitter and a limit.',
    },
    {
      title: 'Alerting on causes instead of symptoms',
      text: 'Alerts on CPU, memory or a single host page people for things users never notice, and miss failures that do not move those numbers. Page on error rate, latency and SLO burn; use resource metrics to diagnose.',
    },
    {
      title: 'Backups nobody has restored',
      text: 'Backups fail silently: missing permissions, expired encryption keys, incomplete files, or a restore that takes far longer than the RTO. Schedule restore drills and treat a failed drill like an incident.',
    },
    {
      title: 'Schema changes the previous version cannot survive',
      text: 'During a rolling deployment or a rollback, old and new code run against the same database. Make changes in compatible steps (expand, migrate, contract) so either version works at every moment.',
    },
  ],
  patterns: [
    {
      title: 'Progressive delivery',
      text: 'Release to a small share of traffic first and compare its error rate and latency with the current version before widening. Keep risky features behind flags that can be switched off without a deployment, and make rollback a single, practiced action.',
    },
    {
      title: 'Game days and chaos experiments',
      text: 'Deliberately fail a dependency, an instance or a zone in a controlled way, with the team watching. Exercises like these find missing timeouts, wrong alerts and broken runbooks before a real outage does.',
    },
    {
      title: 'Blameless postmortems',
      text: 'After an incident, write down the timeline, impact, causes and follow-up actions, focusing on how the system allowed the failure rather than who made a mistake. Track the actions to completion.',
    },
  ],
  docs: [
    doc(
      'Reliability (Azure Well-Architected Framework)',
      'https://learn.microsoft.com/en-us/azure/well-architected/reliability/',
    ),
    doc(
      'Reliability Pillar (AWS Well-Architected Framework)',
      'https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/welcome.html',
    ),
    doc(
      'Disaster recovery of workloads on AWS',
      'https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-workloads-on-aws.html',
    ),
    doc(
      'Circuit Breaker pattern (Azure Architecture Center)',
      'https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker',
    ),
    doc(
      'Retry pattern (Azure Architecture Center)',
      'https://learn.microsoft.com/en-us/azure/architecture/patterns/retry',
    ),
    doc(
      'Bulkhead pattern (Azure Architecture Center)',
      'https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead',
    ),
    doc(
      'Health Endpoint Monitoring pattern (Azure Architecture Center)',
      'https://learn.microsoft.com/en-us/azure/architecture/patterns/health-endpoint-monitoring',
    ),
  ],
};
