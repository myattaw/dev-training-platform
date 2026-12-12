import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from '../engineering/builders';

/*
 * Scaling the web tier: horizontal scaling and statelessness, load balancers,
 * CDNs, autoscaling, API gateways and multiple regions. Reviewed by hand.
 */

export const webTierFamilies: readonly QuestionSource[] = [
  // ------------------------------------------------------- Scaling out
  ...scenarioFamily(
    'sd-scale-out',
    2,
    'Horizontal scaling only works when any server can handle any request.',
    [
      {
        key: 'horizontal',
        difficulty: 1,
        question: 'Which change is horizontal scaling?',
        correct: 'Running 6 application servers behind a load balancer instead of 2',
        wrong: [
          'Moving the application server to a machine with twice the CPU and memory',
          'Rewriting a slow endpoint so it uses less CPU',
          'Adding an index to the busiest database table',
        ],
        why: 'Horizontal scaling (scaling out) adds more machines that share the load. A bigger machine is vertical scaling (scaling up). Optimizing code or queries reduces the load itself, which is valuable but is not scaling.',
      },
      {
        key: 'why-scale-out',
        question:
          'Why do large systems prefer scaling out over scaling up for their application servers?',
        correct:
          'A single machine has a hard size limit and is a single point of failure; many smaller servers keep growing and survive the loss of one',
        wrong: [
          'Scaling up requires rewriting the application, scaling out does not',
          'A bigger machine is always more expensive than several small ones of the same total size',
          'Scaling out never requires any change to the application',
        ],
        why: 'There is a largest machine you can buy, and one machine going down takes the service with it. Scaling out has no such ceiling and adds redundancy. It does require the application to be stateless (or to share state), which is exactly the change scaling up avoids.',
      },
      {
        key: 'sessions-in-memory',
        question:
          'After a second application server is added, users are logged out at random. Sessions are stored in each server’s memory. What is the best fix?',
        correct:
          'Keep session state outside the servers, in a shared store such as Redis or in signed tokens, so any server can handle any request',
        wrong: [
          'Give each server more memory so sessions are kept longer',
          'Go back to a single server',
          'Store sessions in a file on each server’s local disk',
        ],
        why: 'The load balancer sends a user’s requests to either server, and only one of them knows the session. Moving state to a shared store (or into a signed token the client presents) makes the servers stateless and interchangeable. More memory or local files keep the state on one server, so the problem stays.',
      },
    ],
  ),
  ...selectFamily(
    'sd-stateless-select',
    3,
    'Anything kept on one server’s memory or disk is lost, or invisible to the other servers, when requests land elsewhere.',
    [
      {
        key: 'stateless-changes',
        question:
          'Which changes make application servers stateless, so instances can be added and removed freely?',
        right: [
          'Store sessions in a shared cache or database',
          'Save uploaded files to object storage (such as Amazon S3 or Azure Blob Storage) instead of local disk',
          'Run scheduled jobs through a scheduler or queue instead of on one specific server',
        ],
        wrong: [
          'Keep each user’s shopping cart in the server’s memory',
          'Write uploaded files to a folder on the server that received them',
        ],
        why: 'Sessions, uploads and "this server runs the nightly job" all tie work to one machine. Shared stores, object storage and a scheduler or queue move that state and responsibility off the servers, so the load balancer and autoscaling can treat them as identical and disposable.',
      },
    ],
  ),

  // ---------------------------------------------------- Load balancing
  ...scenarioFamily(
    'sd-load-balancing',
    3,
    'A load balancer only knows what its health checks and its layer of the network tell it.',
    [
      {
        key: 'purpose',
        difficulty: 1,
        question: 'What is the main job of a load balancer?',
        correct: 'Distribute incoming requests across a pool of healthy servers',
        wrong: [
          'Cache database query results',
          'Store user sessions durably',
          'Compress data before it is written to the database',
        ],
        why: 'A load balancer sits in front of a pool of servers and spreads requests over the ones that pass health checks. Removing failed servers from rotation and letting you add servers without clients noticing are what make horizontal scaling work.',
      },
      {
        key: 'health-checks',
        difficulty: 2,
        question:
          'On one of four servers the application process has crashed, but the virtual machine is still running. The load balancer keeps sending it a quarter of the traffic, which fails. What is missing?',
        correct:
          'An application-level health check, such as `GET /health` expecting `200`, so the load balancer stops routing to failing servers',
        wrong: [
          'More servers, so the failing one gets a smaller share',
          'A longer request timeout on the load balancer',
          'Switching from round robin to random routing',
        ],
        why: 'If the load balancer only checks that the machine or port responds, a crashed application still looks healthy. An HTTP health check that exercises the application takes the server out of rotation after a few failures and puts it back when it recovers.',
      },
      {
        key: 'l4-vs-l7',
        question:
          'Requests to `/api/*` must go to the API servers, and requests to `/assets/*` to a separate pool. Which load balancer can do this?',
        correct:
          'A layer 7 (HTTP) load balancer, which reads the request path; a layer 4 load balancer only sees IP addresses and ports',
        wrong: [
          'A layer 4 load balancer, because it is faster',
          'DNS round robin across both pools',
          'Either works, since both see the full URL',
        ],
        why: 'Layer 4 balancing works on TCP or UDP connections and never parses HTTP, so it cannot see paths, headers or cookies. Layer 7 balancers (such as AWS Application Load Balancer or Azure Application Gateway) terminate HTTP and can route by path or host. DNS knows only the host name.',
      },
      {
        key: 'least-outstanding',
        question:
          'Most requests take 10 ms, but report exports take up to 30 seconds. With round robin, some servers pile up exports and slow down while others are idle. Which routing algorithm helps?',
        correct: 'Least outstanding requests (least connections)',
        wrong: [
          'Round robin with more servers',
          'Hashing the client IP address to pick a server',
          'Weighted round robin by instance size, with all instances the same size',
        ],
        why: 'Round robin hands out requests evenly by count, ignoring how long each one takes. Routing to the server with the fewest requests in progress sends new work away from servers busy with slow exports. IP hashing pins clients to servers regardless of load, and equal weights are just round robin.',
      },
      {
        key: 'sticky-sessions',
        difficulty: 4,
        question:
          'A team turned on sticky sessions to fix a bug where shopping carts kept in server memory disappeared. What new problems does this bring?',
        correct:
          'Load can become uneven, and when a server fails or is removed during scale-in, its users still lose their carts',
        wrong: [
          'The load balancer can no longer terminate TLS',
          'Health checks stop working while sticky sessions are on',
          'Every request becomes much slower because the cookie must be decrypted',
        ],
        why: 'Sticky sessions keep sending a user to the same server, which hides the stateful design rather than fixing it. Busy users stay pinned to the same servers, and the state still dies with its server. Moving the cart to a shared store fixes the real problem.',
      },
      {
        key: 'lb-redundancy',
        difficulty: 4,
        question:
          'A reviewer asks: "Isn’t the load balancer now your single point of failure?" What is the right answer?',
        correct:
          'It must be redundant too: managed load balancers run across several availability zones, and self-managed ones run as a pair or group with automatic failover',
        wrong: [
          'Yes, and nothing can be done about it, which is why it must be a large machine',
          'No: clients retry the same load balancer address, which fixes failures',
          'Put a cache in front of the load balancer so it is not needed when it fails',
        ],
        why: 'Every component on the request path needs redundancy. Cloud load balancers (AWS Elastic Load Balancing, Azure Load Balancer) are built from many nodes in several zones. Self-managed ones (HAProxy, NGINX) run at least two instances with a floating IP or DNS failover between them.',
      },
      {
        key: 'connection-draining',
        difficulty: 4,
        question:
          'Every deployment causes a burst of `502` errors: instances are removed from the load balancer and shut down while they are still handling requests. What fixes this?',
        correct:
          'Connection draining (a deregistration delay): the load balancer stops sending new requests to the instance and lets requests in progress finish before it shuts down',
        wrong: [
          'Make clients retry every failed request three times',
          'Check health less often during deployments',
          'Turn on sticky sessions during deployments',
        ],
        why: 'Draining separates "stop receiving new work" from "stop running". The instance finishes what it is doing, then exits, so a deployment or scale-in loses no requests. Client retries hide some errors but can repeat non-idempotent requests.',
      },
    ],
  ),

  // ------------------------------------------------------- CDN and edge
  ...scenarioFamily(
    'sd-cdn',
    2,
    'A CDN keeps copies of responses in edge locations close to users, for as long as the cache headers allow.',
    [
      {
        key: 'far-users',
        question:
          'Users in Australia wait several seconds for 3 MB of JavaScript and images served from a single region in the United States. What is the best first improvement?',
        correct:
          'Serve static files through a CDN, so they are cached at edge locations near the users',
        wrong: [
          'Use bigger application servers in the United States',
          'Add a database read replica in Australia',
          'Add more servers behind the load balancer in the United States',
        ],
        why: 'The delay comes from distance: every round trip crosses the Pacific. A CDN caches the files close to users, so most requests never leave the region. More or bigger servers in the United States do not shorten the distance, and the database is not involved in serving static files.',
      },
      {
        key: 'cache-busting',
        difficulty: 3,
        question:
          'Static files are served through a CDN with a one-year cache lifetime. After a deployment, users keep getting the old `app.js`. What is the standard fix?',
        correct:
          'Put a content hash in asset file names (such as `app.3f9a1c.js`) and keep the long lifetime for them, while `index.html`, which references them, is revalidated on each request',
        wrong: [
          'Set a cache lifetime of zero on every file, including images and scripts',
          'Ask users to clear their browser cache after each release',
          'Rename the CDN distribution on every deployment',
        ],
        why: 'A new file name is a new URL, so caches fetch it immediately, while unchanged files keep their names and stay cached for a year. Only the small HTML page that points at the current names must be fresh. Disabling caching gives up the CDN’s benefit, and users cannot be relied on to clear caches.',
      },
    ],
  ),
  ...selectFamily(
    'sd-cdn-select',
    4,
    'A shared cache must never hand one user’s personal data to another user.',
    [
      {
        key: 'cacheable',
        question: 'Which responses can a CDN safely cache and serve to many users?',
        right: [
          'Versioned JavaScript and CSS bundles',
          'Product images',
          'A public pricing page that is the same for every visitor, with a short lifetime',
        ],
        wrong: [
          'The response of `GET /api/me/orders`, which lists the signed-in user’s orders',
          'A login response that sets the session cookie',
        ],
        why: 'Content that is identical for everyone is ideal for a CDN. Per-user responses and responses that set cookies must not be stored by shared caches, or one user could receive another’s data or session; mark them `Cache-Control: private` or `no-store`.',
      },
    ],
  ),

  // ------------------------------------- Autoscaling, gateways and regions
  ...scenarioFamily(
    'sd-scaling-operations',
    5,
    'Scaling reacts to signals and takes time; it only helps when the signal reflects the real bottleneck and the reaction is fast enough.',
    [
      {
        key: 'autoscale-metric',
        difficulty: 4,
        question:
          'A service autoscales when CPU goes above 70%. It mostly waits on a slow downstream API, so latency spikes under load while CPU stays at 20%, and no instances are added. What should change?',
        correct:
          'Scale on a signal that tracks the load, such as requests per instance or requests in progress, and look at the downstream bottleneck itself',
        wrong: [
          'Lower the CPU threshold to 10%',
          'Scale on memory use instead',
          'Turn autoscaling off and always run the maximum number of instances',
        ],
        why: 'An I/O-bound service saturates its connections or threads long before its CPU. Request rate or concurrency rises with the actual load. A 10% CPU threshold would fire at random, and running at maximum all the time wastes money. If the downstream API is the limit, more instances may just push it harder, so it needs attention too.',
      },
      {
        key: 'flash-sale',
        question:
          'New instances take 4 minutes to start and warm up. A flash sale at 12:00 doubles traffic within 30 seconds, and the site slows down until about 12:05. What fixes this?',
        correct:
          'Scale before the known event (scheduled or predictive scaling) and keep headroom; reactive scaling cannot be faster than instance start-up',
        wrong: [
          'Lower the CPU threshold so scaling starts sooner',
          'Run health checks more often',
          'Use a bigger instance type for each new instance',
        ],
        why: 'Reactive scaling only starts after the load arrives, and then needs the full start-up time. For a scheduled event, add capacity in advance. Faster start-up (smaller images, pre-warmed pools) also helps. Tweaking the threshold still waits 4 minutes for each new instance.',
      },
      {
        key: 'gateway',
        question: 'What belongs in an API gateway in front of several services?',
        correct:
          'Edge concerns shared by all services: routing, TLS termination, validating access tokens, rate limiting and request logging; business rules stay in the services',
        wrong: [
          'The business rules of every service, so the services can stay simple',
          'The data of all services, so they share one gateway database',
          'Nothing: an API gateway is just another name for a CDN',
        ],
        why: 'A gateway gives clients one entry point and handles cross-cutting work once. Putting business logic in it couples every service to the gateway and turns it into a bottleneck that every team must change. It is not a CDN: it routes dynamic API calls to services.',
      },
      {
        key: 'second-region',
        question:
          'The application runs in one US region. Static files already come from a CDN, but users in Europe see about 150 ms extra on every API call. What reduces that latency?',
        correct:
          'Run the application in a European region as well, route users to the nearest region (latency-based DNS or a global load balancer), and decide how data is replicated between regions',
        wrong: [
          'Use bigger servers in the US region',
          'Cache every API response in the CDN, including per-user responses',
          'Add more nodes to the US load balancer',
        ],
        why: 'The extra time is the network distance to the United States, so only serving requests from closer to the user removes it. The hard part is the data: which region owns writes, how replicas are kept in sync, and what users see during replication lag.',
      },
    ],
  ),
];
