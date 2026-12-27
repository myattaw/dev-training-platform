import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

const VERSIONS = 'AWS services and exam guide SAA-C03 (version 1.1) as of December 2026';

export const resilienceLessons: readonly LessonSource[] = [
  {
    skillId: 'awsa-loose-coupling',
    version: 1,
    versions: VERSIONS,
    summary:
      'How to connect the parts of a system so that each can fail, scale and change without dragging the others along: queues, topics, event buses, streams, APIs and workflows, and how to choose among them from requirements.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Two components are tightly coupled when one cannot do its job unless the other is reachable, fast and unchanged at that very moment. A web server that calls a billing service and waits for the answer is coupled to it in three ways: in availability (billing down means the web request fails), in speed (billing slow means the web request is slow) and in knowledge (the web server knows billing’s address and interface). Loose coupling removes as many of these ties as the requirements allow. It is the basis of everything else in resilient design, because a part that does not depend on its neighbor’s uptime can be scaled, replaced and repaired on its own.',
      },
      {
        kind: 'paragraph',
        text: 'The main tool is asynchronous messaging: instead of calling the other component, you hand a message to a managed service that stores or routes it, and you continue. AWS offers several such services, and the design skill is telling them apart by what happens to one message:',
      },
      {
        kind: 'list',
        items: [
          'Queue (Amazon SQS): messages wait until a consumer takes them. Each message is processed by one consumer and then deleted. The queue is a buffer between a producer and a pool of workers.',
          'Topic (Amazon SNS): publish/subscribe. A message published once is pushed to every subscription. The publisher does not know the subscribers.',
          'Event bus (Amazon EventBridge): also publish/subscribe, but routing is done by rules that look inside the event. Sources include AWS services, your own applications and partner SaaS products.',
          'Stream (Amazon Kinesis Data Streams): an ordered log that keeps records for a retention period. Reading does not remove anything, so several applications read the same records and can read them again.',
          'Workflow (AWS Step Functions): a coordinator that calls steps in order, branches, retries and remembers where each run is.',
          'API (Amazon API Gateway): the managed front door for synchronous requests, for the cases where the caller really needs an answer now.',
        ],
      },
      {
        kind: 'diagram',
        mermaid: `flowchart LR
  P["Parcel scan service"] -->|"publishes once"| T["SNS topic: parcel-scanned"]
  T --> Q1["SQS queue: notifications"]
  T --> Q2["SQS queue: invoicing"]
  T --> Q3["SQS queue: arrival estimates"]
  Q1 --> C1["Notification workers"]
  Q2 --> C2["Invoicing workers"]
  Q3 --> C3["Estimate workers"]
  Q2 -. "after repeated failures" .-> D["Dead-letter queue"]`,
        caption:
          'Fan-out: the scan service publishes one message to an SNS topic; each consumer has its own SQS queue subscribed to the topic and reads at its own pace, and a message that keeps failing is moved to a dead-letter queue.',
      },
      {
        kind: 'paragraph',
        text: 'The picture shows the most common decoupling pattern on AWS, called fan-out. The topic gives every consumer its own copy; the queue in front of each consumer holds that copy until the consumer is ready. If invoicing is down for a morning, its queue simply grows, and the other two consumers never notice. Compare that with the two designs it replaces: a publisher that calls three services in turn (coupled to all three), and a single queue polled by three services (each message would reach only one of them, because consumers of one queue compete).',
      },
      {
        kind: 'paragraph',
        text: 'Loose coupling also applies between the layers of a classic multi-tier application. A web tier, an application tier and a data tier each get their own scaling group and their own subnets, and they reach each other through a stable address such as a load balancer, never through a list of server addresses. A microservice architecture pushes the idea further: each service owns its data and exposes it only through its API or through events it publishes, so a team can change its schema without breaking anyone.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'A reliable first question for any integration: does the caller need the result to continue? If not, the call can become a message, and the two sides stop sharing each other’s outages.',
      },
    ],
    concepts: [
      {
        term: 'Amazon SQS: standard and FIFO queues',
        text: 'A standard queue has nearly unlimited throughput, delivers each message at least once (so a duplicate is possible) and keeps order only on a best-effort basis; consumers must tolerate a repeated message. A FIFO queue preserves the order of messages that share a message group ID and removes duplicates, at the price of a throughput quota (by default 300 API calls per second per action, more with batching or high throughput mode). Choose FIFO only when the business needs order or exactly-once processing, and choose the group ID so that unrelated things (different customers, different accounts) are in different groups and can be processed in parallel. Messages are kept for 4 days by default and for up to 14 days.',
      },
      {
        term: 'Visibility timeout and dead-letter queues',
        text: 'When a consumer receives a message, SQS hides it from other consumers for the visibility timeout (30 seconds by default). The consumer deletes the message when the work is done; if it does not, the message reappears and is delivered again. The timeout must therefore be longer than the work takes. A redrive policy with a maximum receive count moves a message that has been received that many times without being deleted to a dead-letter queue, where it can be inspected instead of being retried forever. Put an alarm on the dead-letter queue: a message there means something needs attention.',
      },
      {
        term: 'Amazon SNS and fan-out',
        text: 'A topic pushes each published message to all of its subscriptions: SQS queues, Lambda functions, HTTPS endpoints, email and others. A subscription can carry a filter policy, so that a subscriber receives only the messages whose attributes match and the publisher stays unaware of who wants what. SNS is not a store: when an endpoint is unreachable it retries according to a delivery policy and then gives up (for an HTTPS endpoint the retries span at most an hour). That is why durable consumers subscribe a queue rather than an endpoint.',
      },
      {
        term: 'Amazon EventBridge',
        text: 'An event bus receives events and rules decide where they go by matching patterns against the event content. Its strengths are the sources (many AWS services emit events to the default bus, partner SaaS products can deliver to a partner bus, and applications put custom events) and content-based routing to many kinds of targets. EventBridge Scheduler is the managed way to start something at a time or on a recurring schedule, replacing the cron job on a server that is itself a single point of failure.',
      },
      {
        term: 'Queue or stream',
        text: 'Use a queue when each unit of work is handled once by one worker and is then finished. Use Amazon Kinesis Data Streams when several applications must each see all records, when records of one key must stay in order at high volume, or when data must be re-read later: a stream keeps records for its retention period (24 hours by default, extendable up to 365 days) whether or not they have been read. A stream needs capacity thinking (shards or on-demand mode) and consumers that track their position; a queue needs neither.',
      },
      {
        term: 'Amazon MQ',
        text: 'A managed message broker service for Apache ActiveMQ and RabbitMQ. Its purpose is migration: an existing application that talks to a broker through industry-standard protocols and APIs (for example JMS, AMQP or MQTT) keeps its messaging code and connects to a broker that AWS operates. A broker runs on instances with a size and a failover design, so for a new application without such a dependency, SQS and SNS are the simpler and more scalable choice.',
      },
      {
        term: 'AWS Step Functions: orchestration',
        text: 'When a process has an order, branches, retries and a need to see where each run stands, put that knowledge in a state machine instead of spreading it over functions that call each other. Standard workflows run for up to one year, execute each step exactly once and keep an execution history; they are the choice for long-running and non-idempotent work such as payments and human approvals. Express workflows run for up to five minutes, are built for very high volumes of short runs, and (in their asynchronous form) may run a step more than once, so their steps must be idempotent. The opposite style, choreography, has no coordinator: services react to each other’s events. It keeps services independent but makes the overall process hard to follow and to undo.',
      },
      {
        term: 'Amazon API Gateway',
        text: 'A managed service for creating, publishing and protecting APIs (REST, HTTP and WebSocket) in front of Lambda functions, containers, HTTP backends and AWS services. It handles authorization, throttling, stages and monitoring so the backends do not have to. For REST APIs, a usage plan with API keys gives each client its own throttling limit and quota, and stage caching answers repeated requests without calling the backend. API keys identify a client for metering; they are not a substitute for authentication.',
      },
      {
        term: 'Managed services that remove undifferentiated work',
        text: 'Part of loose coupling is not building plumbing yourself. AWS Transfer Family provides managed SFTP, FTPS, FTP and AS2 endpoints that store files in Amazon S3 or Amazon EFS, so partners keep their file-transfer clients and you run no file server. AWS Secrets Manager stores credentials outside the application, hands them out at run time and can rotate them automatically, which decouples a password change from a deployment.',
      },
    ],
    examples: [
      {
        title: 'From a chain of calls to fan-out',
        goal: 'A parcel company records a scan at each depot. Three things must follow from a scan; design the integration so that none of the three can hold up scanning.',
        code: text(`Requirements
- a scan must be accepted in under 100 ms, even if downstream systems are down
- customer notification, invoicing and arrival estimates each need every scan
- invoicing is taken offline for maintenance for several hours each month
- a fourth consumer (fraud analysis) is planned for next year

Design
  scan service -> SNS topic "parcel-scanned"
  SNS topic    -> one SQS queue per consumer (three today)
  each consumer polls only its own queue; each queue has a dead-letter queue`),
        steps: [
          'The scan service needs nothing back from the three consumers, so the calls can become messages. That removes the availability and speed coupling at once.',
          'Three receivers that each need every scan means publish/subscribe, so the scan service publishes to a topic and knows nothing about receivers.',
          'Invoicing is offline for hours. A topic alone would retry for a limited time and then drop the message, so each consumer gets a queue, which keeps messages for days.',
          'Rejected: one shared queue for all three consumers. Consumers of a queue compete, so each scan would reach only one of them.',
          'The fourth consumer next year is one more queue and one more subscription. The scan service is not touched, which is the practical test of loose coupling.',
        ],
      },
      {
        title: 'Choosing the integration service from the requirement',
        goal: 'Build a small decision table that maps a stated requirement to the service, and use it on a new case.',
        code: text(`Requirement in the scenario                               Service
one worker per job, finished jobs disappear                SQS standard queue
strict order per customer, no duplicates                   SQS FIFO queue (group ID = customer)
several receivers, each gets a copy                        SNS topic (+ a queue per receiver)
route by event content; events from AWS or SaaS products   EventBridge event bus and rules
several readers of the same data, replay, order per key    Kinesis Data Streams
existing application speaks JMS/AMQP, no rewrite           Amazon MQ
ordered steps, retries, waiting, visible state             Step Functions
caller needs the answer now                                API Gateway (synchronous)

New case: van sensors send temperature readings; a cold-chain alarm and a monthly
quality report both need all readings, and the report job re-reads the last 48 hours.
-> Kinesis Data Streams, retention raised to cover 48 hours`),
        steps: [
          'Read the scenario for the phrase that decides. Here there are two: both applications need all readings, and one of them re-reads older data.',
          'A queue fails the first phrase: a reading consumed by the alarm would be gone for the report.',
          'A topic with two queues would give both applications a copy, but nothing could be read again once it had been consumed, so it fails the second phrase.',
          'A stream keeps records regardless of readers. The default retention is one day, so the design must say that retention is extended to cover the 48 hours.',
        ],
      },
      {
        title: 'Orchestrating a refund',
        goal: 'A refund has four steps, one of which waits for a person. Decide between choreography and orchestration, and between the two workflow types.',
        code: text(`Refund process
  1. validate the request
  2. if the amount is above the limit: wait for a supervisor (hours to days)
  3. return the money through the payment provider (must happen once)
  4. restock the item; if restocking fails, alert the warehouse team

Decision
  orchestration with AWS Step Functions, Standard workflow
  step 2: the workflow pauses until the approval arrives
  step 3: retry with backoff on provider errors, never run again after success`),
        steps: [
          'The process has a fixed order, a branch, a long wait and a step that must not be repeated. Somebody has to know the whole process, which points to an orchestrator.',
          'Rejected: choreography, where each service reacts to the previous one’s event. It would work, but no single place could answer "where is refund 4711 and why is it stuck".',
          'Standard or Express: the wait can last days and the payment must be made exactly once. Express workflows end after five minutes and may repeat a step, so Standard is the only fit.',
          'If the same company also had a high-volume, sub-second transformation of click events, that second workflow would be the place for Express.',
        ],
      },
      {
        title: 'A front door for external callers',
        goal: 'Open an internal rate-lookup service to resellers without letting one reseller exhaust it.',
        code: text(`Requirements
- resellers call a REST API; each reseller has a contractual request limit
- the same rate tables are requested thousands of times per hour and change daily
- the lookup service itself must not be modified

Design
  Amazon API Gateway REST API -> integration with the lookup service
  usage plan per contract tier, one API key per reseller (throttle + quota)
  stage cache for GET /rates, time to live of a few minutes`),
        steps: [
          'The callers need an answer in the same request, so this stays synchronous; a queue would be the wrong tool.',
          'Limits per reseller are a property of the client, not of the backend, so they belong at the front door: a usage plan attached to each reseller’s API key.',
          'Identical requests for slowly changing data are answered from the stage cache, which protects the backend further and needs no code.',
          'Rejected: a single account-wide throttle. It would protect the backend but let one reseller use up the allowance of all the others.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Letting several services poll one queue to "share" messages',
        text: 'A queue delivers each message to one consumer. If billing and shipping poll the same queue, each order reaches only one of them. When several services each need every message, publish to a topic and give each service its own queue.',
      },
      {
        title: 'Choosing FIFO by reflex',
        text: 'FIFO queues sound safer, but ordering and deduplication cost throughput and force a decision about message groups. If the work is idempotent and order does not matter, a standard queue is simpler and scales further. A single message group for everything is the worst of both: strict order and no parallelism.',
      },
      {
        title: 'A visibility timeout shorter than the work',
        text: 'If a job takes two minutes and the queue hides a message for 30 seconds, a second worker receives the same message while the first is still busy. The result is duplicate work and, with a low maximum receive count, healthy messages landing in the dead-letter queue. Set the timeout above the longest processing time.',
      },
      {
        title: 'Treating a topic as storage',
        text: 'SNS delivers; it does not keep messages for a subscriber that is away. A subscriber that must not miss anything during an outage needs a queue subscribed to the topic, because the queue retains messages for days.',
      },
      {
        title: 'Picking Amazon MQ for a new design',
        text: 'A managed broker is the right answer when existing code depends on a broker protocol. For a new application it adds an instance to size and a failover to design, where SQS and SNS would have had neither.',
      },
    ],
    docs: [
      doc(
        'Amazon SQS queue types',
        'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-queue-types.html',
      ),
      doc(
        'Amazon SNS message delivery retries',
        'https://docs.aws.amazon.com/sns/latest/dg/sns-message-delivery-retries.html',
      ),
      doc(
        'What is Amazon EventBridge?',
        'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html',
      ),
      doc(
        'Choosing workflow type in Step Functions',
        'https://docs.aws.amazon.com/step-functions/latest/dg/choosing-workflow-type.html',
      ),
      doc(
        'Usage plans and API keys for REST APIs in API Gateway',
        'https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-api-usage-plans.html',
      ),
      doc(
        'What is Amazon MQ?',
        'https://docs.aws.amazon.com/amazon-mq/latest/developer-guide/welcome.html',
      ),
      doc(
        'What is AWS Transfer Family?',
        'https://docs.aws.amazon.com/transfer/latest/userguide/what-is-aws-transfer-family.html',
      ),
    ],
  },
  {
    skillId: 'awsa-scaling-design',
    version: 1,
    versions: VERSIONS,
    summary:
      'How to decide, component by component, the way a design grows with load: scaling out or up, removing state from a tier, balancing load, caching, serving from the edge, choosing the storage type, and relieving a database with read replicas.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A system does not scale as a whole; its components do, and each has its own limit. The web tier may run out of CPU while the database runs out of write capacity and the file storage cannot be shared at all. Scaling design means going through the components one at a time and asking three questions: can this run as several copies, what exactly is the limit it hits, and what is the cheapest change that relieves that limit.',
      },
      {
        kind: 'paragraph',
        text: 'There are two directions. Vertical scaling (scaling up) replaces a machine with a bigger one: simple, no change to the software, but it usually needs a restart, it ends at the largest available size, and one machine remains one point of failure. Horizontal scaling (scaling out) adds more machines of the same kind behind something that distributes the work: it has no practical ceiling, it can shrink again when load falls, and the copies cover for each other. Horizontal scaling is preferred wherever the component allows it, and what decides whether it allows it is state.',
      },
      {
        kind: 'paragraph',
        text: 'A component is stateful when an instance keeps something that later requests depend on: a login session in memory, an uploaded file on its disk. Such an instance cannot be removed without loss, and a new instance does not have what the old one knew. A stateless component keeps that data in a shared place outside the instances, so every instance can serve every request. Making a tier stateless is the step that turns "one big server" into "as many small servers as the moment needs".',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart TB
  U["Users worldwide"] --> CF["CloudFront: caches static files at the edge"]
  CF --> ALB["Application Load Balancer"]
  subgraph WEB["Stateless web tier: Auto Scaling group across Availability Zones"]
    direction LR
    I1["Instance"]
    I2["Instance"]
    I3["Instance added at peak"]
  end
  ALB --> I1
  ALB --> I2
  ALB --> I3
  WEB --> S["ElastiCache: sessions and cached query results"]
  WEB --> F["S3 or EFS: uploaded files"]
  WEB -->|"writes"| W["Aurora writer"]
  WEB -->|"reads"| R["Aurora Replicas behind the reader endpoint"]
  W -. "replication" .-> R`,
        caption:
          'A scalable design: CloudFront serves cached static files from the edge, an Application Load Balancer spreads requests over a stateless web tier in an Auto Scaling group, and the state lives outside the instances in ElastiCache, in S3 or EFS, and in an Aurora cluster whose replicas take the read queries.',
      },
      {
        kind: 'paragraph',
        text: 'Read the diagram from the top as a list of scaling decisions. The content delivery network removes requests before they reach the Region. The load balancer makes the number of instances invisible to users. The web tier holds no state, so the Auto Scaling group may add and remove instances freely. Sessions, files and data each sit in a store that all instances share, and the database separates reads, which replicas can take over, from writes, which only the single writer accepts.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Sticky sessions are not a way to make a stateful tier scalable. They pin a user to one instance: new instances receive only new users, so load stays uneven after a scale-out, and when the pinned instance is terminated the session is gone.',
      },
    ],
    concepts: [
      {
        term: 'Load balancing with an Application Load Balancer',
        text: 'A load balancer gives clients one stable name, checks the health of its targets and sends requests only to healthy ones in the Availability Zones it is enabled for. An Application Load Balancer works at the HTTP level: listener rules can forward by host name or URL path to different target groups, so one load balancer can front several services that scale separately. It can also issue a stickiness cookie (duration-based or tied to an application cookie) that returns a client to the same target, with the drawbacks described above.',
      },
      {
        term: 'Externalizing session state',
        text: 'Move sessions out of instance memory into a store every instance can reach. Amazon ElastiCache (Valkey, Redis OSS or Memcached) is an in-memory store with sub-millisecond reads; with Valkey or Redis OSS it can keep a replica in another Availability Zone and fail over to it, which a node-based Memcached cluster cannot. Amazon DynamoDB is the durable alternative: single-digit millisecond access, no nodes to size, and a time-to-live attribute that removes expired sessions. After that the load balancer no longer needs stickiness.',
      },
      {
        term: 'Scaling policies for an Auto Scaling group',
        text: 'Dynamic scaling reacts to a metric. Target tracking is the recommended form: you name a metric and a target value, such as 50 percent average CPU or a request count per target, and Auto Scaling does the rest. Step scaling and simple scaling add or remove fixed amounts when alarms you define are breached. Scheduled scaling changes capacity at times you set, for load you know in advance. Predictive scaling forecasts a recurring pattern from history and launches capacity ahead of it, which matters when instances take minutes to become useful. Policies can be combined, for example predictive scaling for the daily curve and target tracking for surprises.',
      },
      {
        term: 'Caching strategies',
        text: 'A cache keeps the result of expensive work close to where it is needed. With lazy loading (cache-aside) the application looks in the cache first and, on a miss, reads the database and stores the result: only requested data is cached, but the first read is slow and an entry can be stale. With write-through the application updates the cache whenever it writes to the database: reads are always current, but data nobody reads is cached too. A time to live on each entry bounds staleness and memory use, and the two strategies are often used together.',
      },
      {
        term: 'Edge acceleration with a content delivery network',
        text: 'Amazon CloudFront keeps copies of content at edge locations around the world and answers repeat requests from there. It helps in two ways: users far from the Region get faster responses, and the origin (an S3 bucket or a load balancer) receives fewer requests, so the tier behind it needs less capacity. It is the cheapest scaling step for content that is the same for many users, such as images, style sheets and scripts.',
      },
      {
        term: 'Storage types: block, file and object',
        text: 'Block storage (Amazon EBS) is a disk for one instance: low latency, formatted with a file system by the operating system, and by default stored in one Availability Zone. File storage is a shared directory tree that many clients mount at once: Amazon EFS for Linux clients over NFS, reachable from every Availability Zone of the Region and growing automatically, and Amazon FSx for Windows File Server for SMB shares with Active Directory permissions. Object storage (Amazon S3) keeps whole objects reached through an API or over HTTP, with no capacity to provision. A scaled-out tier that needs a common directory uses file storage; one that can call an API uses S3.',
      },
      {
        term: 'Read replicas and scaling the data tier',
        text: 'A read replica is a copy of a database that is kept up to date by asynchronous replication and answers read-only queries. Use replicas when reads dominate: reporting, search pages, dashboards. They do nothing for write load, which still runs on the single primary, and a read that follows a write by milliseconds may not see it yet. Amazon Aurora supports up to 15 Aurora Replicas behind one reader endpoint and can add and remove them automatically. For key-value access at any scale, Amazon DynamoDB scales horizontally by design; its on-demand mode needs no capacity settings and suits unpredictable load.',
      },
    ],
    examples: [
      {
        title: 'Making a web tier stateless',
        goal: 'An online school runs its course site on one large instance. Prepare it for an Auto Scaling group across two Availability Zones.',
        code: text(`What the instance keeps today            Where it goes
login sessions (in process memory)        ElastiCache, replica in a second AZ
uploaded homework (local /data/uploads)   Amazon S3 (application already has an S3 option)
generated certificates (local disk)       Amazon S3
course database (MySQL on the instance)   Amazon RDS, outside the web instances
application code and configuration        machine image and launch template`),
        steps: [
          'List everything the instance holds that a later request needs. Each item is a reason an instance could not be removed.',
          'Sessions are read on every request, so they go to an in-memory store, with a replica so that losing a cache node does not log everyone out.',
          'Files that are written once and read back are objects, and the application can use S3 directly. Had it been limited to a local directory, an EFS file system mounted at that path would have been the choice.',
          'Rejected: keeping the state on the instance and enabling sticky sessions. Scale-in and instance failures would still lose sessions, and uploads would exist on one instance only.',
          'With nothing left on the instance but code, the tier can scale horizontally and any instance can be replaced.',
        ],
      },
      {
        title: 'A scaling strategy per component',
        goal: 'A recipe site expects four times its normal traffic in December. Decide how each component grows.',
        code: text(`Component        Limit observed at peak                 Strategy
web tier         CPU; stateless                          scale out; target tracking on CPU
images, CSS      80 % of all requests                    CloudFront in front, long cache time
search queries   repeated identical queries              lazy loading into ElastiCache, 10 min TTL
database         95 % reads; writer CPU high             Aurora Replicas, reads via reader endpoint
import job       single-threaded vendor tool, one copy   scale up to a faster instance type`),
        steps: [
          'Treat the components separately; one answer for the whole system is almost always wrong.',
          'The web tier is stateless and CPU-bound, the textbook case for scaling out with a target tracking policy.',
          'Most requests are for unchanging files. A CDN removes them from the origin, which is cheaper than serving them from four times as many instances.',
          'The database is read-heavy, so replicas help. If it had been write-heavy, replicas would not have helped and a larger writer would have been the answer.',
          'The import tool supports one copy and one thread, so only vertical scaling applies. Recognizing where horizontal scaling is impossible is part of the skill.',
        ],
      },
      {
        title: 'Choosing how the cache is filled',
        goal: 'A ticket portal caches two kinds of data. Pick a strategy for each from how stale it may be.',
        code: text(`Data                 Read/write pattern             May be stale?       Strategy
event descriptions   read constantly, edited rarely  yes, a few minutes  lazy loading + TTL 5 min
seats remaining      read constantly, changes often  no                  write-through on every sale + TTL`),
        steps: [
          'Event descriptions tolerate a few minutes of staleness, so they can be loaded on first use and expire on their own. Only events people look at occupy memory.',
          'A seat count that is wrong sells a seat twice, so the cache entry must change in the same operation as the database.',
          'The time to live stays on the seat counts too. It cleans up entries for past events and repairs an entry if a cache update was ever missed.',
          'Rejected: no cache and a bigger database. It would work until the next peak and costs more than a small cache.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Adding read replicas to a write-bound database',
        text: 'Replicas only answer reads. If the primary is busy with inserts and updates, more replicas change nothing; the primary needs more capacity or less write work. Check the split between reads and writes before recommending replicas.',
      },
      {
        title: 'Reading your own write from a replica',
        text: 'Replication to a read replica is asynchronous, so a page that reads immediately after saving can show the old value. Send reads that must reflect the latest write to the writer and everything else to the replicas.',
      },
      {
        title: 'Expecting to read from a Multi-AZ standby',
        text: 'The standby of a Multi-AZ DB instance deployment exists for failover and does not serve queries. Read capacity comes from read replicas (or from the readable instances of a Multi-AZ DB cluster); availability and read scaling are separate decisions.',
      },
      {
        title: 'Sharing an EBS volume between instances in different Availability Zones',
        text: 'By default a volume is stored in one Availability Zone, and it is, in general, attached to one instance. A directory that several instances in several zones must share needs a file system service such as Amazon EFS.',
      },
      {
        title: 'Scaling out a tier that still holds state',
        text: 'An Auto Scaling group around instances that keep sessions or files locally loses data on every scale-in. Move the state out first, then scale.',
      },
    ],
    docs: [
      doc(
        'Dynamic scaling for Amazon EC2 Auto Scaling',
        'https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scale-based-on-demand.html',
      ),
      doc(
        'What is an Application Load Balancer?',
        'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html',
      ),
      doc(
        'Caching strategies for Amazon ElastiCache',
        'https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html',
      ),
      doc(
        'Working with DB instance read replicas',
        'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.html',
      ),
      doc(
        'What is Amazon CloudFront?',
        'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html',
      ),
      doc(
        'What is Amazon Elastic File System?',
        'https://docs.aws.amazon.com/efs/latest/ug/whatisefs.html',
      ),
    ],
  },
  {
    skillId: 'awsa-containers-serverless',
    version: 1,
    versions: VERSIONS,
    summary:
      'How to choose where code runs (virtual machines, containers or serverless), which orchestrator and capacity to use for containers, how an application moves into containers, and when a purpose-built AWS service should replace something you would otherwise build and operate.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Every compute choice on AWS is a trade between control and operational work. With Amazon EC2 you control the whole machine and operate all of it: operating system, patches, scaling, placement. With containers you package an application together with its dependencies and let an orchestrator place and supervise it. With serverless services you hand over the machines entirely and are billed for what runs. An architect’s job is to pick the option with the least operational work that still satisfies the requirements, and to recognize the requirement that rules an option out.',
      },
      {
        kind: 'paragraph',
        text: 'A container image holds an application, its runtime and its libraries; a container is a running instance of an image. Because the image carries its dependencies, the same artifact behaves the same on a laptop, in testing and in production, and because containers share the kernel of their host, many fit on one machine. Running more than a handful needs an orchestrator, which decides where each container runs, keeps the desired number alive, replaces failed ones and rolls out new versions. AWS has two: Amazon ECS, its own, simpler orchestrator, and Amazon EKS, managed Kubernetes.',
      },
      {
        kind: 'paragraph',
        text: 'Separately from the orchestrator, you choose the capacity the containers run on. AWS Fargate is serverless capacity: each task or pod gets its own compute, and there are no hosts to choose or patch. EC2 capacity means instances in your account that you size and maintain, which you need for GPUs, privileged containers or a particular instance type. (ECS also offers Managed Instances, where AWS operates EC2 instances for you, as a middle path.)',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart TD
  Q1{"Short, event-driven work that fits within Lambda limits?"}
  Q1 -->|"yes"| L["AWS Lambda"]
  Q1 -->|"no"| Q2{"A queue of jobs that each run to completion?"}
  Q2 -->|"yes"| B["AWS Batch"]
  Q2 -->|"no"| Q3{"Long-running service packaged as a container"}
  Q3 --> Q4{"Kubernetes skills, tooling or portability required?"}
  Q4 -->|"yes"| EKS["Amazon EKS"]
  Q4 -->|"no"| ECS["Amazon ECS"]
  EKS --> Q5{"Needs GPUs, privileged containers or specific hosts?"}
  ECS --> Q5
  Q5 -->|"yes"| EC2["EC2 capacity"]
  Q5 -->|"no"| F["AWS Fargate"]`,
        caption:
          'A decision path for compute: short event-driven work goes to AWS Lambda, queued jobs that run to completion go to AWS Batch, and long-running containerized services go to Amazon EKS when Kubernetes is required or to Amazon ECS otherwise, on EC2 capacity when the containers need something from the host and on AWS Fargate when they do not.',
      },
      {
        kind: 'paragraph',
        text: 'AWS Lambda runs a function in response to an event: a request through an API, a message on a queue, an object arriving in a bucket. It scales by running more copies at once and costs nothing while idle. Its limits are what decide its fit: one invocation can run for at most 30 minutes (1,800 seconds), the function keeps no state between invocations, and it is started by events rather than running continuously. Work that is short and event-driven belongs in Lambda; a process that holds connections open for hours or runs for half a day does not.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'You will still meet the older figure of 15 minutes for the longest Lambda run. The current maximum timeout is 30 minutes; check the Lambda quotas page when a design depends on the exact number.',
      },
    ],
    concepts: [
      {
        term: 'Amazon ECS or Amazon EKS',
        text: 'Both orchestrate containers and both integrate with load balancers, IAM and Fargate. ECS is specific to AWS and has few concepts (task definition, service, cluster), so it is the least to learn and operate. EKS provides a managed Kubernetes control plane; choose it when the team already works with Kubernetes, when existing manifests and tools should be reused, or when workloads must stay portable to other Kubernetes environments. Team skills and portability decide, not the size of the workload.',
      },
      {
        term: 'Fargate or EC2 capacity',
        text: 'Fargate removes the hosts: you state CPU and memory per task and pay while the task runs, which suits variable load and small teams. Fargate tasks cannot use GPUs or run privileged containers, and you cannot choose the instance type. EC2 capacity gives that control back at the price of patching and scaling a fleet. Start from Fargate and move to EC2 only when a requirement names something Fargate cannot do or a specific host is needed.',
      },
      {
        term: 'Serverless patterns',
        text: 'Serverless means there are no servers for you to provision or patch, capacity follows demand automatically, and you pay for use. The standard pattern for an API is Amazon API Gateway in front of Lambda functions with Amazon DynamoDB as the data store; for background work it is a queue or an event that invokes a function. For containers, Fargate plays the same role. The pattern fits spiky and unpredictable load especially well, because idle time costs little or nothing.',
      },
      {
        term: 'Migrating an application into containers',
        text: 'The steps are: describe how to build an image that contains the application and its runtime, push the image to a registry (Amazon ECR), write a task definition (ECS) or manifest (EKS) that says how to run it, and create a service that keeps the desired number running behind a load balancer. The design work is state: a container can be stopped and replaced at any time, and each has its own memory and local disk, so sessions must move to a shared store and files to Amazon S3 or a mounted Amazon EFS file system. AWS App2Container, a tool that generated images from running Java and .NET applications, is no longer open to new customers.',
      },
      {
        term: 'AWS Batch',
        text: 'A managed service for batch computing: you submit containerized jobs to queues, and Batch provisions compute, runs each job to completion, retries failures and scales the capacity down again. It runs on top of ECS or EKS with Fargate or EC2 capacity, including Spot Instances for interruptible work. Choose it for many jobs that take minutes to hours, such as simulations, rendering and nightly processing, where a function would time out and an always-on service would sit idle.',
      },
      {
        term: 'AWS Elastic Beanstalk',
        text: 'A service for developers who have a web application and do not want to design infrastructure: you upload code (or a container), and it creates and manages instances, load balancing, scaling and health monitoring. The resources are created in your own account: EC2 instances in its standard mode, while a newer cluster mode runs applications on Amazon EKS.',
      },
      {
        term: 'Containers outside AWS Regions',
        text: 'Three offerings appear in hybrid scenarios. Amazon ECS Anywhere registers servers you own as external instances of an ECS cluster, so the control plane in AWS manages containers on your hardware; it suits workloads that process data or make outbound calls, since load balancing for external instances is not provided. Amazon EKS Anywhere runs Kubernetes clusters on your own infrastructure. AWS Outposts is different in kind: AWS installs and maintains its own hardware in your facility and offers AWS services and APIs on it, for data that must stay on site or latency that must be very low.',
      },
      {
        term: 'Purpose-built services',
        text: 'Before designing a component, ask whether AWS already runs it as a service. Databases are chosen by access pattern: Amazon Aurora or Amazon RDS for relational data, DynamoDB for key-value access, Amazon ElastiCache for in-memory data, Amazon Neptune for graphs, Amazon OpenSearch Service for search and log analytics, Amazon Redshift for analytics over large histories. The same holds for capabilities such as Amazon Comprehend (finding sentiment, entities and language in text), Amazon Polly (turning text into speech), Amazon Textract (reading documents) and Amazon Transcribe (speech to text). A managed service replaces servers, patching and failover design with an API call.',
      },
    ],
    examples: [
      {
        title: 'Three workloads, three compute choices',
        goal: 'A logistics company brings three workloads to AWS. Choose the compute for each with the least operational work.',
        code: text(`Workload            Facts                                              Choice
label printing      triggered per shipment; 1 second; idle at night    AWS Lambda
route optimizer     300 jobs each evening; 25 to 90 minutes per job;   AWS Batch on Spot capacity
                    a job can be restarted                             with retries
dispatcher service  long-running process; WebSocket connections        Amazon ECS on AWS Fargate
                    from drivers' phones for a whole shift`),
        steps: [
          'Label printing is short, event-driven and often idle: the Lambda profile. Nothing runs, and nothing is billed, at night.',
          'The optimizer is a queue of jobs. Some run for 90 minutes, which is beyond a function’s maximum run time, so Lambda is out; Batch queues the jobs and creates compute only while they run.',
          'The jobs can be restarted, so interruptible Spot capacity lowers the cost, and a retry setting covers interruptions.',
          'The dispatcher holds connections for hours, so it needs a long-running container. The team has no Kubernetes background and wants no hosts, which gives ECS on Fargate.',
          'Rejected for the dispatcher: Lambda (connections outlive an invocation) and ECS on EC2 (instances to patch without a requirement that needs them).',
        ],
      },
      {
        title: 'ECS or EKS, Fargate or EC2',
        goal: 'Two teams ask for a container platform. Apply the two decisions separately.',
        code: text(`Team A                                      Team B
8 services, AWS only                        40 services, also deployed at two customer sites
no Kubernetes experience                    Kubernetes manifests and operators in use today
no special hardware                         one service needs a GPU

-> Amazon ECS, AWS Fargate                  -> Amazon EKS; Fargate for most services,
                                               EC2 nodes with GPUs for the one that needs them`),
        steps: [
          'Orchestrator first. Team A has no reason for Kubernetes, so the simpler ECS wins. Team B has the skills, the existing tooling and a portability requirement, so EKS.',
          'Capacity second. Neither team wants to manage hosts, so both start with Fargate.',
          'One of Team B’s services needs a GPU, which Fargate does not offer. That service, and only that one, runs on EC2 nodes.',
          'The rejected shortcut is giving both teams the same platform for uniformity: it would cost Team A a Kubernetes learning curve, or cost Team B its portability.',
        ],
      },
      {
        title: 'Containerizing a stateful legacy application',
        goal: 'A document-approval application runs on one virtual machine. It should run as several containers behind a load balancer.',
        code: text(`Finding in the current application           Change for containers
keeps logged-in users in memory               sessions in a shared store (ElastiCache)
writes scans to /var/app/inbox                Amazon EFS volume mounted at /var/app/inbox
reads database password from a local file     secret from AWS Secrets Manager, injected at start
listens on port 8080                          unchanged: container port 8080 behind the load balancer
runtime and libraries installed by hand       written into the image build file`),
        steps: [
          'Start with the image: everything that was installed by hand becomes a line in the build file, which is what makes the result reproducible.',
          'Then look for state. Memory and local disk belong to one container and vanish with it, so sessions and the inbox directory must move outside.',
          'The application expects a directory, and its code is not to be changed, so a shared file system mounted at the same path is used instead of S3.',
          'Rejected: running a single container to avoid the problem. It would keep the application unavailable during every replacement and give up scaling.',
        ],
      },
      {
        title: 'Replacing self-managed components',
        goal: 'An inherited platform runs several components on EC2. Decide which to replace with purpose-built services.',
        code: text(`Self-managed today                         Replace with                    Why
PostgreSQL on two instances, manual failover  Amazon RDS or Amazon Aurora   same engine, managed failover and backups
search cluster on six instances            Amazon OpenSearch Service        managed upgrades and node replacement
script that scores review sentiment        Amazon Comprehend                an API call instead of a model to host
text-to-speech server for phone prompts    Amazon Polly                     an API call instead of a server
cron host that starts nightly jobs         Amazon EventBridge Scheduler     no host that can fail or be forgotten`),
        steps: [
          'For each component, ask what the company gains by operating it. For none of these is running the software a competitive advantage.',
          'Prefer the replacement that keeps the interface: the same database engine, a compatible search API. The application changes little while the operations disappear.',
          'For capabilities such as language analysis and speech, the managed service also removes a single server that was a point of failure.',
          'A component stays self-managed only when a requirement demands something the service cannot do, and that requirement should be written down.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Putting long-running work in Lambda',
        text: 'A function has a maximum run time and no continuous process. Jobs of several hours and services that hold connections open need containers (a Fargate task, an ECS or EKS service) or AWS Batch. Raising memory does not remove the time limit.',
      },
      {
        title: 'Thinking Fargate replaces the orchestrator',
        text: 'Fargate is capacity, not orchestration. You still choose ECS or EKS to define and supervise the containers; Fargate only answers the question of what machines they run on.',
      },
      {
        title: 'Choosing EKS because the system is large',
        text: 'Size is not the criterion. ECS runs very large fleets. Choose EKS for Kubernetes skills, existing Kubernetes tooling or portability; without one of these it adds concepts and upgrades for no benefit.',
      },
      {
        title: 'Containerizing without moving the state',
        text: 'An application that keeps sessions in memory or files on local disk breaks as soon as there are two containers or one is replaced. Externalizing state is part of the migration, not an optional improvement.',
      },
      {
        title: 'Confusing ECS Anywhere, EKS Anywhere and Outposts',
        text: 'The first two run containers on hardware you own and maintain. Outposts is AWS-owned hardware in your building that provides AWS services themselves. If the requirement is "AWS maintains the hardware" or "EC2 and EBS on site", it is Outposts.',
      },
    ],
    docs: [
      doc(
        'Architect your solution for Amazon ECS',
        'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/launch_types.html',
      ),
      doc(
        'What is Amazon EKS?',
        'https://docs.aws.amazon.com/eks/latest/userguide/what-is-eks.html',
      ),
      doc(
        'Lambda quotas',
        'https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html',
      ),
      doc(
        'What is AWS Batch?',
        'https://docs.aws.amazon.com/batch/latest/userguide/what-is-batch.html',
      ),
      doc(
        'What is AWS Elastic Beanstalk?',
        'https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/Welcome.html',
      ),
      doc(
        'Amazon ECS clusters for external instances (ECS Anywhere)',
        'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/ecs-anywhere.html',
      ),
      doc(
        'What is AWS Outposts?',
        'https://docs.aws.amazon.com/outposts/latest/userguide/what-is-outposts.html',
      ),
    ],
  },
  {
    skillId: 'awsa-high-availability',
    version: 1,
    versions: VERSIONS,
    summary:
      'How to design systems that keep working when a server, a data center or a Region fails: finding and removing single points of failure, failing over databases and traffic, building infrastructure that can be recreated exactly, and measuring availability the way users experience it.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Everything fails eventually: disks, servers, network links, occasionally a whole data center. A highly available system is one that keeps serving through such failures with at most a short interruption; a fault-tolerant system is the stricter case in which users notice nothing at all. Both are built from the same idea, redundancy that is used automatically. Any component that exists only once and whose failure stops the system is a single point of failure, and most of this skill is finding those and deciding how much it is worth to remove each one.',
      },
      {
        kind: 'paragraph',
        text: 'AWS gives you failure boundaries of three sizes. An instance or a disk is the smallest. An Availability Zone is one or more data centers with their own power and networking; the zones of a Region are far enough apart that a fire or flood affects one, and close enough for fast synchronous replication. A Region is a separate geographic area, isolated from the others. The standard for production is a Multi-AZ design: every tier runs in at least two zones of one Region. A multi-Region design protects against the rare loss of a Region and serves users on distant continents, at considerably higher cost and complexity, so it needs a requirement that justifies it.',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart TB
  U["Users"] --> R53["Amazon Route 53"]
  R53 --> ALB["Application Load Balancer: nodes in both zones, health checks"]
  subgraph REGION["One Region"]
    direction LR
    subgraph AZA["Availability Zone A"]
      A1["App instance"]
      NA["NAT gateway A"]
      DBP["Database primary"]
    end
    subgraph AZB["Availability Zone B"]
      B1["App instance"]
      NB["NAT gateway B"]
      DBS["Database standby"]
    end
  end
  ALB --> A1
  ALB --> B1
  A1 --> DBP
  B1 --> DBP
  DBP -. "synchronous replication, automatic failover" .-> DBS
  A1 -. "outbound" .-> NA
  B1 -. "outbound" .-> NB`,
        caption:
          'A Multi-AZ design: Route 53 points at an Application Load Balancer with nodes in two Availability Zones, application instances from one Auto Scaling group run in both zones, each zone has its own NAT gateway for outbound traffic, and the database primary replicates synchronously to a standby in the other zone that takes over automatically.',
      },
      {
        kind: 'paragraph',
        text: 'Check the diagram by removing Availability Zone A in your mind. The load balancer still has a node in B and stops sending requests to A. The Auto Scaling group notices the missing instances and launches replacements in B. The database fails over to its standby. Instances in B still reach the internet, because their route table points at the NAT gateway in their own zone. If any one of these four had existed only in zone A, the whole application would have gone down with it, however redundant the rest was.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'To find single points of failure, follow one request from the user to the data and back, and at every hop ask: if this one thing disappears, what takes over, and does it happen without a person?',
      },
    ],
    concepts: [
      {
        term: 'Load balancing, health checks and Auto Scaling',
        text: 'A load balancer runs in several Availability Zones and sends requests only to targets that pass its health check. An Auto Scaling group spread over the same zones replaces failed instances and, when a zone is lost, launches in the remaining ones. By default the group judges an instance by its EC2 status checks, which only show that the machine runs; turn on Elastic Load Balancing health checks so that an instance whose application has stopped answering is replaced too. When recovery must not depend on launching anything at the worst moment, keep enough instances that the remaining zones carry the full load on their own: this is called static stability.',
      },
      {
        term: 'Amazon RDS Multi-AZ deployments',
        text: 'A Multi-AZ DB instance deployment keeps one standby in another Availability Zone, replicated synchronously; if the primary fails, RDS fails over to it automatically and the endpoint stays the same. The standby does not serve reads. A Multi-AZ DB cluster deployment has a writer and two reader instances in three zones; the readers are failover targets and also serve read traffic. A read replica is something else: it is asynchronous, exists to scale reads, and becomes a primary only when someone promotes it.',
      },
      {
        term: 'Amazon Aurora failover',
        text: 'Aurora keeps its data on a storage volume that spans several Availability Zones, independent of how many DB instances the cluster has. If the writer fails and the cluster has an Aurora Replica, the replica is promoted, typically within a minute; with no replica, Aurora must create a new instance, which takes considerably longer. Place at least one replica in a different zone, and connect through the cluster endpoint, which always leads to the current writer.',
      },
      {
        term: 'Amazon Route 53 routing and failover',
        text: 'Route 53 can answer a DNS query differently depending on a routing policy, and it can check the health of endpoints and leave unhealthy ones out of its answers. Failover routing is active-passive: a primary record while it is healthy, a secondary otherwise. Latency routing sends each user to the Region that answers fastest, weighted routing splits traffic in proportions you set (useful for shifting gradually to a new stack), and geolocation routing decides by where the user is. DNS answers are cached by clients and resolvers for the record’s time to live, so a DNS failover is not instantaneous.',
      },
      {
        term: 'AWS Global Accelerator',
        text: 'A service that gives an application two static anycast IP addresses and routes each connection over the AWS network to a healthy endpoint (a load balancer, an instance or an Elastic IP address) in one or more Regions. Because the addresses never change, failover does not wait for DNS caches, and clients that allow-list addresses keep working. It handles TCP and UDP, so it also suits applications that are not HTTP; for caching HTTP content the tool is CloudFront.',
      },
      {
        term: 'Data across Regions',
        text: 'Amazon DynamoDB global tables replicate a table to several Regions, and every replica accepts reads and writes (multi-active), which fits applications that are active in several Regions. Amazon Aurora Global Database has one primary Region that accepts writes and read-only secondary Regions, replicated by the storage layer with a typical lag under a second; a secondary can be promoted when the primary Region is lost. The choice follows the data model and where writes must happen.',
      },
      {
        term: 'Route tables and zonal dependencies',
        text: 'A route table decides where a subnet’s traffic goes. High availability depends on details there: if the private subnets of every zone send internet-bound traffic to a NAT gateway in one zone, that zone has become a dependency of all the others. Give each zone its own NAT gateway and point each zone’s route table at it (a regional NAT gateway, which spans zones by itself, is the newer alternative). The same check applies to anything created in a single subnet.',
      },
      {
        term: 'Distributed design patterns',
        text: 'Besides redundancy, resilient systems rely on a few recurring patterns: health checks that take a failing component out of rotation; timeouts and retries with increasing delays, so that a brief fault is retried without flooding a struggling service; queues that absorb bursts; graceful degradation, where a page still loads when a non-essential feature is unavailable; and isolating components so that one failure does not spread.',
      },
      {
        term: 'Immutable infrastructure and automation',
        text: 'Servers that are patched and adjusted by hand drift apart and cannot be recreated reliably. With immutable infrastructure a change produces a new machine image (a golden image, built for example by EC2 Image Builder), new instances are launched from it and old ones are retired; rolling back means returning to the previous image. Infrastructure as code with AWS CloudFormation describes networks, load balancers, scaling groups and databases in templates, so the same environment can be created again, in another account or another Region, without relying on memory.',
      },
      {
        term: 'Amazon RDS Proxy',
        text: 'A managed proxy between applications and an RDS or Aurora database. It pools connections and shares them among clients, which protects the database from being exhausted by many short-lived connections, for example from Lambda functions. During a failover it keeps accepting connections at the same address and directs them to the new primary without relying on the client’s DNS cache, which shortens the interruption and helps applications that handle reconnects badly.',
      },
      {
        term: 'Service quotas and throttling',
        text: 'Each account has quotas per Region, such as the number of vCPUs for running instances or the number of concurrent Lambda executions, and services throttle requests above their limits. A quota increase in one Region does not apply to another. A standby environment must therefore have its quotas raised to production levels ahead of time; otherwise a failover stops halfway because the standby Region refuses to launch the capacity.',
      },
      {
        term: 'Visibility: metrics and AWS X-Ray',
        text: 'Availability targets come from the business ("99.9 percent of requests succeed", "99 percent answered within one second") and must be measured where users enter: the share of failed requests and the response-time percentiles at the load balancer or API. Resource metrics such as CPU explain problems but do not define availability. AWS X-Ray traces individual requests through the services they touch and draws a map with the time spent in each, which shows which component of a distributed application is slow or failing.',
      },
      {
        term: 'Reliability for applications that cannot be changed',
        text: 'A legacy application that supports only one running copy can still recover automatically: run it in an Auto Scaling group with a minimum and maximum of one across two zones, so a failed instance is relaunched, and keep its files on storage that both zones can reach, such as Amazon EFS. Put RDS Proxy in front of its database if it copes badly with failovers. Where a self-built function sits on a single server, a managed service often removes the weak point altogether: Amazon Polly for text to speech or Amazon Comprehend for text analysis are operated redundantly by AWS and reached through an API.',
      },
    ],
    examples: [
      {
        title: 'Removing single points of failure from a two-tier application',
        goal: 'A clinic-booking application must survive the loss of one Availability Zone without manual work and without losing confirmed bookings.',
        code: text(`Hop in the request path    Today                              After
DNS                        record -> Elastic IP               alias record -> load balancer
entry point                one instance, zone A               load balancer in zones A and B
application                same instance                      Auto Scaling group, 2 per zone, ELB health checks
outbound calls (SMS API)   NAT gateway in zone A              NAT gateway per zone, route table per zone
database                   RDS, Single-AZ, zone A             RDS Multi-AZ DB instance deployment
uploaded referrals         local disk                         Amazon S3`),
        steps: [
          'Walk the path hop by hop. Five of the six rows exist only in zone A, so each is fixed separately.',
          'Two instances per zone, not one: after losing a zone, two remain and still carry the load while replacements start.',
          'The database needs automatic failover without data loss, which is a Multi-AZ deployment. A read replica was considered and rejected: it is asynchronous and needs manual promotion.',
          'The NAT gateway is easy to overlook. With a single one in zone A, instances in zone B would lose the SMS provider exactly when zone A fails.',
          'A second Region was also rejected: the requirement names the loss of a zone, and a multi-Region design would multiply cost for a failure nobody asked to cover.',
        ],
      },
      {
        title: 'Choosing how traffic moves between two Regions',
        goal: 'Three applications each run in two Regions. Pick the traffic-routing mechanism for each from its requirement.',
        code: text(`Application          Requirement                                         Mechanism
public website       second Region only shows a static fallback page      Route 53 failover routing + health check
video API            both Regions active; users go to the faster one      Route 53 latency routing + health checks
telemetry ingest     UDP; device firmware has fixed IP addresses;         AWS Global Accelerator
                     switch Regions within seconds`),
        steps: [
          'Active-passive with a fallback is what failover routing is for: primary while healthy, secondary otherwise.',
          'Two active Regions and "fastest for each user" is latency routing; with health checks, an unhealthy Region simply stops being returned.',
          'The third case has two phrases that exclude DNS: fixed addresses in firmware, and a switch within seconds. Static anycast addresses that do not change during failover are what Global Accelerator provides, and it carries UDP.',
          'Weighted routing fits none of the three; it would be the choice for moving a small percentage of users to a new version.',
        ],
      },
      {
        title: 'Translating an availability requirement into metrics and a database choice',
        goal: 'A subscription service states its requirement in business terms. Turn it into things that can be measured and designed.',
        code: text(`Business requirement
  "Sign-in works 99.95 % of the time; 99 % of sign-ins complete within 1 second;
   a database failure must not interrupt sign-in for more than about a minute;
   sign-in history queries must not slow sign-in down."

Metrics (measured at the load balancer)
  failed requests / all requests      -> availability
  99th percentile of response time    -> latency objective

Database
  Aurora with two Aurora Replicas in other zones; writes through the cluster
  endpoint, history queries through the reader endpoint`),
        steps: [
          'Each sentence becomes a metric or a design decision. "Works 99.95 percent" is a ratio of successful requests, not a CPU threshold.',
          '"99 percent within 1 second" is a percentile. An average would hide the slowest sign-ins, which are exactly the ones the sentence is about.',
          'A failover of about a minute needs a ready failover target. Aurora with a replica in another zone promotes it quickly; a cluster without a replica would have to create a new instance.',
          'The replicas also take the history queries, so one decision serves both availability and the read load.',
        ],
      },
      {
        title: 'Making a standby environment trustworthy',
        goal: 'A company keeps a second Region for failover. Decide what must be automated so that the standby is known to match production.',
        code: text(`Risk found in review                               Countermeasure
standby built by hand a year ago, since drifted     one CloudFormation template set for both Regions
instances patched in place in production only       golden image per release, copied to both Regions
vCPU quota in standby Region still at default       quota increase requested now, matched to production
Lambda concurrency raised only in primary Region    same increase in standby Region
nobody knows which hop fails in a test              tracing with AWS X-Ray enabled in both Regions`),
        steps: [
          'An environment that was built by hand cannot be trusted to equal production. Templates make the standby a second deployment of the same definition.',
          'Images built once per release and launched everywhere remove the difference between "patched here" and "not patched there".',
          'Quotas are per Region. Without the increases, the first real failover would stop when the standby refuses to launch instances or throttles functions.',
          'Tracing is included because a failover test that fails is only useful if the failing component can be identified.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Treating a read replica as a standby',
        text: 'A read replica lags behind the primary and is promoted by hand. For automatic failover without losing committed transactions, use a Multi-AZ deployment; add replicas when you also need read capacity.',
      },
      {
        title: 'Redundant instances behind a single-zone dependency',
        text: 'Instances in two zones are not highly available if they all depend on one NAT gateway, one self-managed proxy or one database instance in a single zone. Follow every dependency, not only the web tier.',
      },
      {
        title: 'Leaving the Auto Scaling group on EC2 status checks only',
        text: 'An instance whose application has hung still passes the EC2 checks. Without load balancer health checks on the group, it stays in service forever, taking no traffic and reducing capacity.',
      },
      {
        title: 'Reaching for a second Region when a second zone is what was asked for',
        text: 'The loss of a data center is covered by Multi-AZ. A second Region costs far more to build, replicate and operate, and is justified by a requirement about a Regional outage or about users far apart.',
      },
      {
        title: 'Assuming DNS failover is immediate',
        text: 'Clients and resolvers keep a DNS answer for its time to live, and some keep it longer. When clients must switch within seconds or hold fixed IP addresses, static addresses from Global Accelerator avoid the wait.',
      },
    ],
    docs: [
      doc(
        'Configuring and managing a Multi-AZ deployment for Amazon RDS',
        'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.html',
      ),
      doc(
        'High availability for Amazon Aurora',
        'https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Concepts.AuroraHighAvailability.html',
      ),
      doc(
        'Choosing a Route 53 routing policy',
        'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy.html',
      ),
      doc(
        'What is AWS Global Accelerator?',
        'https://docs.aws.amazon.com/global-accelerator/latest/dg/what-is-global-accelerator.html',
      ),
      doc(
        'Amazon RDS Proxy',
        'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html',
      ),
      doc(
        'DynamoDB global tables',
        'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html',
      ),
      doc(
        'Health checks for instances in an Auto Scaling group',
        'https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-health-checks.html',
      ),
    ],
  },
  {
    skillId: 'awsa-disaster-recovery',
    version: 1,
    versions: VERSIONS,
    summary:
      'How to plan for the loss of a Region or of data: expressing the business need as a recovery point and a recovery time, choosing the cheapest of the four disaster recovery strategies that meets both, and protecting data with backups and replication.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'High availability deals with failures that happen often and are small: an instance, a disk, one data center. Disaster recovery (DR) deals with the rare and large ones: a whole Region unavailable, or data destroyed by a faulty release, a mistake or an attacker. The two are designed differently. Availability is built in and automatic; disaster recovery is a plan with objectives, a cost, and a need for regular rehearsal.',
      },
      {
        kind: 'paragraph',
        text: 'The objectives come from the business and there are two. The recovery point objective (RPO) is how much data may be lost, expressed as time: an RPO of 15 minutes means that after recovery the data may be at most 15 minutes old. The recovery time objective (RTO) is how long the service may be unavailable: an RTO of 2 hours means it must be serving again within 2 hours of the disruption. RPO is decided by how data is copied (how often, or how continuously). RTO is decided by how much is already running in the recovery location and how automated the switch is.',
      },
      {
        kind: 'paragraph',
        text: 'AWS describes four strategies, ordered from cheap and slow to expensive and fast. Each keeps more in the recovery Region than the one before:',
      },
      {
        kind: 'list',
        items: [
          'Backup and restore: only backups (and templates and machine images) are in the recovery Region. In a disaster, infrastructure is created and data restored. Recovery point and recovery time are measured in hours.',
          'Pilot light: data is replicated continuously to live data stores, but application servers are switched off or not deployed. In a disaster they are started and scaled. Recovery point of seconds to minutes; recovery time of tens of minutes.',
          'Warm standby: a complete but scaled-down copy of the workload runs all the time and can take requests immediately at reduced capacity; in a disaster it is scaled up. Recovery time of minutes.',
          'Multi-site active-active: the workload serves users from more than one Region at once. Losing a Region means its users are routed to the others; recovery time is near zero. The most expensive and most complex option.',
        ],
      },
      {
        kind: 'diagram',
        mermaid: `flowchart LR
  subgraph BR["Backup and restore"]
    B1["Backups, templates, images"]
  end
  subgraph PL["Pilot light"]
    P1["Live replicated data"]
    P2["Servers off"]
  end
  subgraph WS["Warm standby"]
    W1["Live replicated data"]
    W2["Small running fleet"]
  end
  subgraph AA["Multi-site active-active"]
    A1["Live data in each Region"]
    A2["Full fleet serving users"]
  end
  BR -->|"lower RPO and RTO, higher cost"| PL
  PL -->|"lower RTO, higher cost"| WS
  WS -->|"near-zero RTO, highest cost"| AA`,
        caption:
          'The four disaster recovery strategies by what exists in the recovery Region: backup and restore keeps only backups, templates and images; pilot light adds live replicated data with servers switched off; warm standby adds a small running fleet; multi-site active-active runs a full fleet that serves users. Each step lowers recovery point and recovery time and raises cost.',
      },
      {
        kind: 'paragraph',
        text: 'The selection rule is simple to state: choose the cheapest strategy whose recovery point and recovery time are both within the objectives. A design that recovers faster than required is not better, it is more expensive. The line that is hardest to see is between pilot light and warm standby: a pilot light cannot process a request until servers have been started, whereas a warm standby can answer immediately and only needs to grow.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Replication is not a backup. A replica faithfully receives every change, including a deleted table or corrupted rows, usually within a second. Recovering from bad data needs something that can go back in time: backups, point-in-time recovery or object versions.',
      },
    ],
    concepts: [
      {
        term: 'Backups and the recovery point',
        text: 'With periodic backups, the worst-case data loss is the interval between backups: a nightly backup gives a recovery point of up to 24 hours, however fast the restore is. Amazon RDS automated backups add point-in-time recovery: within the retention period you can restore to a chosen moment. A restore always creates a new DB instance with a new endpoint, so it also serves to retrieve data from before a mistake without touching the running database. Manual snapshots are kept until you delete them and can be copied to another Region.',
      },
      {
        term: 'AWS Backup',
        text: 'A central service for backups across services, including Amazon EBS volumes, EC2 instances, RDS and Aurora databases, DynamoDB tables, EFS and FSx file systems. A backup plan defines schedule and retention, resources are assigned to plans, and recovery points are stored in backup vaults. A plan can copy backups to another Region for disaster recovery and to another account, which protects them if the production account is compromised; AWS Backup Vault Lock prevents recovery points from being deleted before their retention ends.',
      },
      {
        term: 'Storage durability and replication',
        text: 'Know where each store keeps its copies. Amazon S3 (apart from its One Zone classes) and Amazon DynamoDB store data redundantly across several Availability Zones of a Region. An EBS volume is by default stored in a single zone (volumes replicated across two zones are an option); its snapshots are stored regionally. Instance store data lives on one host and is lost when the instance stops. None of this protects against the loss of the Region itself: for that, data must be copied to another Region.',
      },
      {
        term: 'Amazon S3 Cross-Region Replication',
        text: 'A replication rule on a bucket copies new objects asynchronously to a bucket in another Region. Versioning must be enabled on both buckets. Objects that existed before the rule was created are not replicated by it; S3 Batch Replication handles those. By default a delete in the source does not remove the replica’s data, which helps against accidental or malicious deletion, and versioning lets you return to an earlier version of an object. S3 Replication Time Control adds a monitored time bound for replication when the recovery point must be provable.',
      },
      {
        term: 'Database replication across Regions',
        text: 'An Amazon RDS cross-Region read replica is kept up to date asynchronously and can be promoted to a standalone, writable database in a disaster; this gives a recovery point of seconds to minutes at the cost of a running instance. Amazon Aurora Global Database replicates at the storage layer with a typical lag under a second and offers a managed failover to a secondary Region. Amazon DynamoDB global tables keep writable replicas in several Regions. When the objectives are relaxed, copying backups to the other Region is far cheaper than any running replica.',
      },
      {
        term: 'AWS Elastic Disaster Recovery',
        text: 'A service for workloads that consist of servers: on-premises machines, servers in other clouds, or EC2 instances with self-managed software. It replicates their disks continuously at block level into a low-cost staging area in AWS and launches full recovery instances only for a drill or a real failover. In effect it is a managed pilot light for servers, with a recovery point of seconds and a recovery time of minutes, without paying for duplicate servers that run all year.',
      },
      {
        term: 'Readiness of the recovery Region',
        text: 'A recovery plan fails on prerequisites more often than on its main steps. Service quotas are per Region, so the recovery Region needs its limits raised to production levels beforehand. Machine images, container images, templates and secrets must already be there, because they cannot be fetched from a Region that is down. Infrastructure as code (AWS CloudFormation) turns "create the environment" into one reliable operation instead of hours of manual work.',
      },
      {
        term: 'Redirecting traffic',
        text: 'Failover ends with users reaching the recovery Region. Amazon Route 53 failover records with health checks switch automatically. Automatic switching is fast, but a failover costs some data and availability, so many organizations want a person to decide; Amazon Application Recovery Controller provides routing controls, switches that a script or operator flips through a highly available data plane. AWS Global Accelerator can also shift traffic between Regions without waiting for DNS caches.',
      },
      {
        term: 'Testing the plan',
        text: 'An untested recovery plan is a guess. Run recovery exercises regularly, actually restoring backups and actually failing over, and measure the achieved recovery point and recovery time against the objectives. Restoring a backup is the only proof that it is usable. Exercises also reveal the missing quota, the image that was never copied and the step that only one person knows.',
      },
    ],
    examples: [
      {
        title: 'From business statements to a strategy',
        goal: 'A company has three systems with different tolerance for loss. Derive the objectives and choose the cheapest strategy for each.',
        code: text(`System            Business statement                                 RPO      RTO      Strategy
intranet wiki     "A day of edits lost is acceptable; back within     24 h     72 h     backup and restore
                   three days."
order management  "At most ten minutes of orders lost; running        10 min   2 h      pilot light
                   again within two hours."
card payments     "Practically no lost payments; must accept          ~1 min   10 min   warm standby
                   payments again within ten minutes."`),
        steps: [
          'Translate each statement: data that may be lost is the recovery point; time without service is the recovery time.',
          'The wiki tolerates a day and three days. Daily backups copied to another Region and templates to rebuild from are enough, and nothing needs to run in the recovery Region.',
          'Ten minutes of data rules out periodic backups, so order management needs continuous replication. Two hours leaves time to start servers, so they can stay off: pilot light.',
          'Payments must be accepted within ten minutes. Starting an environment from nothing is too risky for that, so a small copy runs all the time: warm standby.',
          'Active-active was rejected for payments: it would meet the objectives, but at about the cost of a second full production environment, and no requirement asks for zero downtime or for serving two continents.',
        ],
      },
      {
        title: 'Comparing candidate designs against the objectives',
        goal: 'For a workload with an RPO of 1 hour and an RTO of 4 hours, compare designs by what they achieve and what they cost. The cost column is illustrative.',
        code: text(`Design                                        Achieved RPO   Achieved RTO   Relative cost   Meets both?
weekly backups, manual rebuild                 up to 7 days   2 days         1               no
hourly backups copied across Regions,          up to 1 hour   3 hours        2               yes
  environment created from templates
continuous replication, servers off            seconds        45 minutes     4               yes
continuous replication, small fleet running    seconds        10 minutes     7               yes`),
        steps: [
          'First remove every design that misses either objective. Weekly backups fail on both.',
          'Three designs remain. All of them meet the objectives, so the comparison is now only about cost.',
          'The hourly-backup design is the cheapest that qualifies. It only just meets the recovery point, so the backup interval must really be an hour or less, and the three-hour rebuild must have been measured in an exercise.',
          'The two faster designs are not wrong, they answer a question nobody asked. If the business later tightens the recovery point to minutes, the choice moves to the third row.',
        ],
      },
      {
        title: 'Protecting data against a Regional outage and against bad changes',
        goal: 'A document service stores files in Amazon S3 and metadata in Amazon RDS. Design data protection for both kinds of disaster.',
        code: text(`Threat                         Files (S3)                          Metadata (RDS)
loss of an Availability Zone   covered: stored across zones        Multi-AZ deployment
loss of the Region             Cross-Region Replication            cross-Region read replica, promoted in a disaster
  (RPO 5 minutes)                (versioning on both buckets)
deleted or corrupted data      object versions                     automated backups, point-in-time recovery
compromised account            AWS Backup copy to another account, vault lock`),
        steps: [
          'List the threats first, because one mechanism rarely covers two. Replication covers the Region; it does not cover a bad change.',
          'For the Region with a five-minute recovery point, both stores need continuous replication: a replication rule for the bucket and a read replica for the database.',
          'For bad changes, both need a way back in time: versions for objects, point-in-time recovery for the database. The replica is of no help, since it has received the same bad change.',
          'Backups that an attacker with production credentials could delete are not safe, so one copy goes to a separate account and is locked for its retention period.',
          'If the bucket already contains years of files, the replication rule alone will not copy them; a batch replication job is part of the rollout.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Swapping RPO and RTO',
        text: 'RPO looks backward: how old may the recovered data be. RTO looks forward: how long until service is back. A fast restore does not improve a recovery point, and frequent backups do not shorten a recovery time.',
      },
      {
        title: 'Choosing the fastest strategy instead of the cheapest sufficient one',
        text: 'Active-active meets almost any objective, which is why it is tempting. If a pilot light meets the stated recovery point and recovery time, everything beyond it is cost without a requirement.',
      },
      {
        title: 'Relying on a replica or a standby to undo a mistake',
        text: 'A Multi-AZ standby, a read replica and a replicated bucket all receive a deletion or corruption moments after the source. Only backups, point-in-time recovery and versioning can return to the state before it.',
      },
      {
        title: 'Keeping the backups where the disaster is',
        text: 'Backups stored only in the primary Region are unavailable in a Regional disaster, and backups stored only in the production account can be deleted by whoever controls that account. Copy them to another Region and, for the second risk, to another account.',
      },
      {
        title: 'Discovering quotas and missing images during the failover',
        text: 'The recovery Region has default quotas and none of your images unless you put them there. Raise quotas and copy images in advance, and prove it with an exercise.',
      },
    ],
    docs: [
      doc(
        'Disaster recovery options in the cloud',
        'https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html',
      ),
      doc(
        'What is AWS Backup?',
        'https://docs.aws.amazon.com/aws-backup/latest/devguide/whatisbackup.html',
      ),
      doc(
        'Replicating objects within and across Regions',
        'https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication.html',
      ),
      doc(
        'Introduction to backups in Amazon RDS',
        'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.html',
      ),
      doc(
        'What is AWS Elastic Disaster Recovery?',
        'https://docs.aws.amazon.com/drs/latest/userguide/what-is-drs.html',
      ),
      doc(
        'Using Amazon Aurora Global Database',
        'https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database.html',
      ),
    ],
  },
];
