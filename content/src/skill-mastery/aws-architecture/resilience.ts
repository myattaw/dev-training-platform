import type { QuestionSource } from '@pracstack/content-model';
import { json, plain } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * AWS Solutions Architecture, resilient architectures (SAA-C03 domain 2):
 * loose coupling, scaling, containers and serverless (task 2.1), high
 * availability and disaster recovery (task 2.2). Design scenarios: the stem
 * gives requirements and constraints and says what "best" is measured by.
 * Nothing runs against AWS, so every key is reviewed by hand.
 */

// ---------------------------------------------------------------------------
// awsa-loose-coupling (2.1: event-driven, queues, pub/sub, APIs, workflows)
// ---------------------------------------------------------------------------

const looseCoupling: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsa-loose-coupling-terms',
    1,
    'Ask what each component has to know about the others, and whether they must be available at the same moment.',
    [
      {
        key: 'publish-subscribe',
        question:
          'A design note says: "The pricing service announces every price change once. It does not know which systems receive the announcement, and new receivers can be added without touching it." Which messaging model does the note describe?',
        correct: 'Publish/subscribe: a message sent to a topic is delivered to every subscriber',
        wrong: [
          'Point-to-point queuing: each message is taken from a queue by exactly one consumer',
          'Request/response: the caller waits for the answer of the component it addressed',
          'Workflow orchestration: a coordinator calls each step in turn and tracks the state',
        ],
        why: 'In publish/subscribe the producer sends to a topic and every subscription gets its own copy, so the producer needs no knowledge of the receivers. A queue hands each message to one consumer, request/response ties the caller to one known callee, and an orchestrator knows every step by name, which is the opposite of not knowing the receivers.',
      },
      {
        key: 'multi-tier',
        question:
          'An architect describes an application as "three-tier". Which description matches a multi-tier architecture?',
        correct:
          'Presentation, application logic and data are separate layers that scale and are secured separately',
        wrong: [
          'The application is deployed in three AWS Regions and users are routed to the nearest one',
          'The same server image runs in three environments: development, testing and production',
          'Data is kept in three storage classes and moves between them as it becomes older',
        ],
        why: 'A tier is a layer of responsibility: a web or presentation tier, an application tier with the business logic, and a data tier. Each tier talks only to its neighbor, so it can be scaled, secured and replaced on its own. Regions, environments and storage classes are other ways of dividing a system and are not tiers.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-loose-coupling-managed-service-match',
    2,
    'Name the undifferentiated work in the scenario (running a file server, storing a password) and look for the managed service that does exactly that work.',
    [
      {
        key: 'partner-sftp',
        question:
          'Forty suppliers upload price files every night with their existing SFTP clients to a server the company runs on one EC2 instance. The files must end up in Amazon S3, the suppliers cannot change their tooling, and the company wants the least operational overhead. Which design fits?',
        correct: 'An AWS Transfer Family SFTP endpoint that stores the uploads in the S3 bucket',
        wrong: [
          'An Amazon API Gateway REST API through which suppliers upload the files to the S3 bucket',
          'Two EC2 instances running an SFTP server behind a Network Load Balancer, synced to S3',
          'An Amazon SQS queue to which each supplier sends the content of its file as messages',
        ],
        why: 'AWS Transfer Family is a managed file-transfer endpoint that speaks SFTP and writes directly to Amazon S3, so suppliers keep their clients and there is no server to patch. A REST API or a queue would force every supplier to change tooling, and a self-managed pair of SFTP servers works but is exactly the overhead the company wants to remove.',
      },
      {
        key: 'database-password',
        question:
          'An application tier of twenty instances reads the database password from a configuration file baked into the machine image. Security requires the password to be rotated every 30 days without building a new image or redeploying. Which design meets the requirement with the least custom work?',
        correct:
          'Store the credentials in AWS Secrets Manager with automatic rotation and read them at run time',
        wrong: [
          'Store the credentials in an encrypted Amazon S3 object and bake its URL into the image',
          'Store the credentials in the user data of the launch template and edit it every 30 days',
          'Store the credentials in an Amazon SQS queue that every instance polls when it starts',
        ],
        why: 'Secrets Manager holds the secret outside the image, rotates it on a schedule and returns the current value when the application asks, so rotation needs no deployment. An S3 object has no rotation and someone must coordinate the change with the database, user data is only read at launch, and a queue is not a store: a message is gone once one instance has consumed it.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-loose-coupling-queue-type',
    3,
    'Decide first whether order and duplicates matter to the business, then how much throughput is needed.',
    [
      {
        key: 'ledger-order',
        question:
          'A brokerage sends account transactions to a settlement service. Transactions of one account must be applied in the order they were sent and never twice; different accounts are independent. Volume is about 200 messages per second. Which queue design fits?',
        correct: 'An Amazon SQS FIFO queue that uses the account number as the message group ID',
        wrong: [
          'An Amazon SQS standard queue with a sequence number added to each message body',
          'An Amazon SQS FIFO queue that uses one fixed message group ID for all messages',
          'An Amazon SNS standard topic with the settlement service as an HTTPS subscriber',
        ],
        why: 'A FIFO queue preserves order within a message group and removes duplicates, and one group per account keeps accounts independent so they can be processed in parallel. A standard queue is at-least-once with best-effort order, which leaves reordering and deduplication to the consumer. A single group serializes every account behind the slowest one, and a standard topic gives neither ordering nor a durable buffer.',
      },
      {
        key: 'thumbnail-volume',
        question:
          'A media site queues one message per uploaded photo for a fleet that creates thumbnails. Creating a thumbnail twice is harmless, order is irrelevant, and campaigns produce bursts of many thousands of uploads per second. The team wants the highest throughput with the least to configure. Which queue fits?',
        correct: 'An Amazon SQS standard queue, with workers that tolerate a repeated message',
        wrong: [
          'An Amazon SQS FIFO queue with one message group per photo to keep throughput high',
          'An Amazon SQS FIFO queue with content-based deduplication to stop repeated work',
          'An Amazon MQ broker with one queue, sized for the largest expected campaign burst',
        ],
        why: 'Standard queues offer nearly unlimited throughput and need no ordering or deduplication settings; their at-least-once delivery is acceptable because the work is idempotent. FIFO queues add guarantees this workload does not need and have throughput quotas to plan around. A broker has to be sized, patched and scaled, which is more to operate than a queue service.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-loose-coupling-fan-out',
    3,
    'Count the receivers, then ask whether each one needs its own copy and its own pace.',
    [
      {
        key: 'three-consumers',
        question:
          'When an order is placed, billing, shipping and analytics must each process it. Each service works at its own pace, an outage of one must not delay the others, and no order may be lost while a service is down for several hours. Which design fits?',
        correct:
          'Publish each order to an Amazon SNS topic that has one Amazon SQS queue per service subscribed',
        wrong: [
          'Send each order to one Amazon SQS queue that all three services poll for new messages',
          'Publish each order to an Amazon SNS topic that calls the HTTPS endpoint of each service',
          'Have the order service call billing, shipping and analytics in turn and retry on failure',
        ],
        why: 'The topic gives every service its own copy, and a queue per service stores that copy until the service is ready, so services are isolated in pace and in failure. Consumers of one shared queue compete, so each order would reach only one of them. Pushing to HTTPS endpoints has no buffer for an outage of several hours, and calling the services in turn couples the order service to all three.',
      },
      {
        key: 'filter',
        question:
          'An SNS topic receives every order event; several queues subscribe. A new fraud-screening service must receive only orders above a value threshold, which is carried as a message attribute. The publisher must not change, and the fraud service should not pay to receive and discard the rest. Which design fits?',
        correct:
          'Subscribe a queue for the fraud service with a subscription filter policy on the attribute',
        wrong: [
          'Create a second topic for large orders and make the publisher choose the topic per order',
          'Subscribe a queue for the fraud service and let its consumer delete the small orders',
          'Replace the topic with an SQS FIFO queue whose message group ID is the order value',
        ],
        why: 'A filter policy is set on the subscription, so SNS delivers only matching messages to that subscriber and the publisher stays unaware. A second topic moves routing logic into the publisher, discarding in the consumer still pays for delivery and processing of every message, and a single queue would remove the fan-out the other subscribers depend on.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-loose-coupling-buffer',
    2,
    'Compare the rate at which work arrives with the rate at which the receiver can take it, and look for the place to hold the difference.',
    [
      {
        key: 'flash-sale',
        question:
          'A web tier calls an order-processing tier synchronously. During flash sales the processing tier is overloaded, calls time out and orders are lost. Orders may be processed a few minutes late, but none may be lost. Which change meets the requirement?',
        correct:
          'Put an Amazon SQS queue between the tiers and let the processing tier poll it at its own rate',
        wrong: [
          'Put a second Application Load Balancer between the tiers so that calls are spread evenly',
          'Put an Amazon CloudFront distribution in front of the web tier so that pages are cached',
          'Put the processing tier on larger instances so that each call returns in less time',
        ],
        why: 'A queue stores the burst durably and the processing tier drains it as fast as it can, so a spike becomes a longer queue instead of lost orders. A load balancer only distributes calls that still must be answered immediately, a CDN caches responses and does not accept orders, and larger instances raise the ceiling but still drop work above it.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-loose-coupling-rate-limited-backend',
    4,
    'One requirement is about not losing work, the other about how fast the backend may be fed. Find one decision for each.',
    [
      {
        key: 'inventory-system',
        question:
          'An architect reviews the requirements below for the path from a public API to a legacy inventory system. Which design decisions meet them?',
        code: plain(`Requirements
- The API must accept up to 2,000 stock updates per second during imports.
- The inventory system fails when it receives more than 50 writes per second.
- Every accepted update must eventually be applied; minutes of delay are fine.
- The inventory system cannot be changed or replaced this year.`),
        right: [
          'Have the API write each update to an Amazon SQS queue and answer the caller at once',
          'Cap the number of concurrent consumers so that they write at most 50 updates per second',
        ],
        wrong: [
          'Publish each update to an Amazon SNS topic that pushes it to the inventory system',
          'Scale the consumer fleet on queue depth with no upper limit so the backlog stays small',
          'Reject API calls above 50 per second with a throttling error that tells callers to retry',
          'Call the inventory system from the API directly and retry failed writes immediately',
        ],
        why: 'The queue absorbs 2,000 updates per second durably, and a bounded consumer drains it at a rate the inventory system survives, so the backlog grows during imports and empties afterwards. SNS pushes at the arrival rate, unbounded scaling on backlog recreates the overload, throttling the API at 50 breaks the first requirement, and immediate retries add load to a system that is already failing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-loose-coupling-stream-or-queue',
    4,
    'Ask how many independent readers need the same data, and whether data must still be there after it has been read.',
    [
      {
        key: 'clickstream-replay',
        question:
          'A retailer ingests click events. Three applications (fraud scoring, recommendations, a dashboard) must each read every event, events of one device must stay in order, and after a bug fix an application must be able to reprocess the previous two days. Which service fits the ingestion layer?',
        correct: 'Amazon Kinesis Data Streams, with the device ID as the partition key',
        wrong: [
          'An Amazon SQS standard queue polled by the three applications in parallel',
          'An Amazon SQS FIFO queue with the device ID as the message group ID',
          'An Amazon SNS standard topic with one Lambda subscription per application',
        ],
        why: 'A stream keeps records for its retention period regardless of who has read them, so several applications read independently and can re-read older data; records with the same partition key stay in order. In a queue a message is consumed by one reader and deleted, so three applications would split the events and nothing can be replayed. A standard topic neither orders nor stores events for reprocessing.',
      },
      {
        key: 'job-queue',
        question:
          'A document service creates one conversion job per upload. Each job must be handled by exactly one worker, a failed job must be retried on its own without holding up later jobs, and finished jobs should disappear. There is no need to read a job twice. Which service fits with the least to operate?',
        correct: 'An Amazon SQS standard queue from which workers receive and delete jobs',
        wrong: [
          'An Amazon Kinesis data stream with one shard per worker and a checkpoint table',
          'An Amazon SNS standard topic to which every worker subscribes with an endpoint',
          'An Amazon EventBridge event bus with one rule that targets all of the workers',
        ],
        why: 'A queue gives per-message handling: one worker receives a job, deletes it on success, and a failed job becomes visible again while others proceed. A stream is read in order per shard with checkpoints, so one bad record holds up the records behind it and capacity has to be planned. A topic or an event bus rule delivers each job to every target, not to exactly one worker.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-loose-coupling-eventbridge',
    3,
    'Look at where the events come from and how they must be routed: by who subscribed, or by what is inside the event.',
    [
      {
        key: 'saas-and-services',
        question:
          'A company wants to react to events from its SaaS help desk product, from AWS services (for example an EC2 instance changing state) and from its own applications. Each event must be routed to different targets depending on fields inside the event, and new routes are added often. Which service fits with the least custom code?',
        correct: 'Amazon EventBridge: event buses with rules that match event patterns',
        wrong: [
          'Amazon SQS: one queue per source, polled by a router the company writes',
          'AWS Step Functions: one state machine with a choice state per event type',
          'Amazon Kinesis Data Streams: one stream with a consumer for each route',
        ],
        why: 'EventBridge receives events from AWS services, partner SaaS products and custom applications on event buses, and rules route them to targets by matching the event content, so a new route is a new rule. Queues and streams would need a self-written router or consumer per route, and a state machine coordinates the steps of one process; it is not an event router.',
      },
      {
        key: 'nightly-schedule',
        question:
          'A reconciliation workflow in AWS Step Functions must start every night at 02:00. Today a cron job on a single EC2 instance starts it, and the run is missed whenever that instance is down. The company wants no server to maintain for this. Which design fits?',
        correct: 'A schedule in Amazon EventBridge Scheduler that starts the state machine',
        wrong: [
          'A second EC2 instance in another Availability Zone running the same cron job',
          'An Amazon SQS queue with a delay so that a message becomes visible at 02:00',
          'An Amazon SNS topic that the state machine subscribes to for a nightly message',
        ],
        why: 'EventBridge Scheduler is a managed, highly available scheduler that invokes a target such as a state machine at the configured time, which removes the instance and its single point of failure. A second cron instance doubles the servers and starts the workflow twice, a queue delay is a short per-message postponement and not a calendar, and a topic delivers what is published but does not create a nightly message by itself.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-loose-coupling-amazon-mq',
    3,
    'Check whether the application already speaks a broker protocol that must be kept, or whether the design is free to use cloud-native APIs.',
    [
      {
        key: 'jms-migration',
        question:
          'An on-premises Java application exchanges messages through an Apache ActiveMQ broker using JMS. The company is moving it to AWS in three months, cannot rewrite the messaging code in that time, and does not want to patch broker servers. Which service fits?',
        correct: 'Amazon MQ, running a managed ActiveMQ broker that the application connects to',
        wrong: [
          'Amazon SQS, with the JMS calls redirected to queue URLs by a DNS record',
          'Amazon SNS, with one topic for each JMS destination the application uses',
          'Amazon Kinesis Data Streams, with one shard for each existing JMS queue',
        ],
        why: 'Amazon MQ is a managed broker service for ActiveMQ and RabbitMQ that keeps the industry-standard protocols and APIs an existing application already uses, so the code stays as it is while AWS operates the broker. SQS, SNS and Kinesis have their own APIs: moving to them means rewriting the messaging code, which the schedule rules out, and DNS cannot translate one protocol into another.',
      },
      {
        key: 'new-service',
        difficulty: 4,
        question:
          'A team designs a new order pipeline on AWS. There is no existing messaging code, load varies between zero and several thousand messages per second, and the team wants nothing to size, patch or fail over. One engineer proposes Amazon MQ "because it is a real message broker". Which recommendation fits the requirements?',
        correct:
          'Use Amazon SQS and Amazon SNS: they scale without capacity planning and have no broker to run',
        wrong: [
          'Use Amazon MQ: a broker is required whenever several services exchange messages',
          'Use Amazon MQ with the largest broker instance so that peaks never need attention',
          'Use a self-managed RabbitMQ cluster on EC2 so that the team controls the scaling',
        ],
        why: 'Amazon MQ exists to host applications that depend on broker protocols; its brokers run on instances that have a size and a failover design. A new application with no such dependency gets queues and topics from SQS and SNS with no capacity to plan and nothing to patch. Oversizing a broker pays for the peak all day, and self-managing RabbitMQ is the most operational work of all.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-loose-coupling-api-front-door',
    2,
    'List what the callers need from the entry point besides reaching the backend: identity, limits, versions, protection.',
    [
      {
        key: 'partner-api',
        question:
          'A company wants to expose several backend services, some on AWS Lambda and some on containers, to external developers as one REST API with authentication, request throttling and deployment stages, without running proxy servers. Which service fits?',
        correct: 'Amazon API Gateway, with the backend services configured as integrations',
        wrong: [
          'Amazon SQS, with one queue per backend service and an access policy for callers',
          'AWS Step Functions, with one state machine that calls the right backend service',
          'AWS Transfer Family, with one endpoint through which developers send requests',
        ],
        why: 'API Gateway is the managed front door for APIs: it publishes REST endpoints, authorizes and throttles callers, manages stages and forwards requests to Lambda functions, HTTP backends and other integrations. A queue is asynchronous and has no request/response contract, a state machine coordinates steps behind an API, and Transfer Family is for file-transfer protocols.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-loose-coupling-api-protection',
    4,
    'One requirement is about each caller separately, the other about repeated identical requests. Match a feature to each.',
    [
      {
        key: 'per-partner-limits',
        question:
          'A REST API in Amazon API Gateway fronts a pricing service for 30 partners. A single partner recently sent a burst that slowed the service for everyone, and most requests ask for the same few price lists, which change hourly. Which API Gateway features address these problems with the least change to the backend?',
        right: [
          'Usage plans with an API key per partner, each with its own throttling limit and quota',
          'Stage caching of responses with a time to live that is shorter than the hourly change',
        ],
        wrong: [
          'A private endpoint type, so that the API can only be reached from inside one VPC',
          'A second deployment stage, so that half of the partners can be moved to another URL',
          'A WebSocket API, so that partners keep one connection open instead of sending bursts',
          'A larger integration timeout, so that slow backend responses are no longer cut off',
        ],
        why: 'A usage plan ties throttling and quotas to an API key, so one partner hits its own limit instead of the shared backend, and a stage cache answers repeated requests without calling the backend at all. A private endpoint would cut the partners off, a second stage only moves the problem, WebSocket changes the protocol for every partner, and a longer timeout makes callers wait longer for an overloaded service.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-loose-coupling-workflow',
    3,
    'Ask where the knowledge of "what happens next" should live, and how long one run of the process can take.',
    [
      {
        key: 'claims-process',
        question:
          'An insurance claim passes through validation, a fraud check, a manual approval that can take several days, and payment. Steps need retries with backoff, different paths for approved and rejected claims, and an audit trail of each run. Today Lambda functions invoke each other and failures are hard to trace. Which design fits?',
        correct:
          'An AWS Step Functions Standard workflow that calls each step and waits for the approval',
        wrong: [
          'An Amazon SQS queue between each pair of functions, with the state kept in the messages',
          'An AWS Step Functions Express workflow that calls each step and waits for the approval',
          'One larger Lambda function that runs all of the steps and sleeps until the approval',
        ],
        why: 'Step Functions holds the sequence, branching, retries and state of each run outside the functions and records the history; Standard workflows can run for up to a year, which covers a multi-day approval. Queues between functions spread the process logic over many places, Express workflows end after five minutes, and a function cannot sleep for days.',
      },
      {
        key: 'two-workflows',
        difficulty: 5,
        question:
          'A company builds the two workflows below with AWS Step Functions and wants the lowest cost that still meets the requirements of each. Which workflow types fit?',
        code: plain(`Workflow A: payout
- charges a bank account (the call must never be made twice by the workflow)
- waits for a compliance officer, sometimes for two days
- about 4,000 runs per day

Workflow B: sensor normalization
- converts one reading and writes it with an idempotent put
- finishes in under 3 seconds
- about 40 million runs per day`),
        correct: 'A as a Standard workflow, B as an Express workflow',
        wrong: [
          'A as an Express workflow, B as a Standard workflow',
          'A and B as Standard workflows, for exactly-once runs',
          'A and B as Express workflows, for the lower cost per run',
        ],
        why: 'A needs what Standard provides: exactly-once execution of each step and runs that last for days. B is short, idempotent and extremely frequent, the case Express is built and priced for (per run and duration instead of per state transition), and at-least-once execution is harmless for an idempotent write. Express cannot wait two days or protect the charge; Standard for B pays per transition 40 million times a day without need.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-loose-coupling-orchestration-or-choreography',
    4,
    'For each requirement ask whether somebody must know the whole process, or whether components should stay unaware of each other.',
    [
      {
        key: 'booking',
        question:
          'A travel company decides, per process, between orchestration with AWS Step Functions and choreography in which services react to each other’s events on Amazon EventBridge. Which requirements point to orchestration?',
        right: [
          'When payment fails, the seat and hotel reservations made earlier must be undone in a defined order',
          'Support staff must be able to see, for any booking, which step it is in and where it failed',
        ],
        wrong: [
          'Teams add new reactions to a completed booking every month without telling the booking team',
          'The loyalty, email and analytics services must not know about each other or about the sender',
          'A completed booking triggers several unrelated follow-up actions that may run in any order',
        ],
        why: 'Compensation in a defined order and a single place that shows the state of each run require a coordinator that knows the whole process, which is what an orchestrator is. Adding reactions without touching the sender, services that are unaware of each other, and independent follow-up actions are the strengths of choreography: the sender emits an event and whoever is interested subscribes.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-loose-coupling-dead-letter',
    3,
    'Think about what happens to a message that can never be processed, and how anyone would find out.',
    [
      {
        key: 'poison-message',
        question:
          'A queue feeds an invoice worker. Occasionally a malformed message makes the worker fail; the message becomes visible again and fails again, for days, wasting capacity. The team wants such messages set aside for inspection and wants to be told when it happens. Which design decisions achieve this?',
        right: [
          'Give the queue a dead-letter queue with a redrive policy that limits the receive count',
          'Create a CloudWatch alarm on the number of visible messages in the dead-letter queue',
        ],
        wrong: [
          'Shorten the message retention period of the queue so that failing messages expire sooner',
          'Raise the visibility timeout of the queue so that a failing message is retried less often',
          'Convert the queue to a FIFO queue so that a malformed message is rejected when it is sent',
          'Add a second worker fleet on the same queue that only handles the messages that failed',
        ],
        why: 'A redrive policy moves a message to the dead-letter queue after it has been received a set number of times without being deleted, which isolates it for analysis, and an alarm on that queue tells the team. Shorter retention deletes good and bad messages alike, a longer visibility timeout only slows the loop, FIFO queues do not validate content, and a second fleet on the same queue receives the same messages.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-loose-coupling-visibility-design',
    5,
    'Compare how long one job takes with how long the queue hides a message from other workers, then follow one message through its receives.',
    [
      {
        key: 'premature-dlq',
        question:
          'Workers on the queue below finish every job successfully, yet many jobs are processed twice and some end up in the dead-letter queue. Which change fixes the design?',
        code: plain(`Queue: render-jobs (standard)
  VisibilityTimeout:        30 seconds
  RedrivePolicy:            maxReceiveCount = 2, dead-letter queue = render-jobs-dlq
Workers: 12 instances, each deletes the message after the job is done
Job duration: 60 to 150 seconds`),
        correct:
          'Set the visibility timeout above the longest job duration, so a job in progress stays hidden',
        wrong: [
          'Raise maxReceiveCount to 10, so a job can be received more often before it is moved',
          'Switch to a FIFO queue, so every job is delivered to the workers exactly one time',
          'Reduce the fleet to one worker, so no second worker can receive a job in progress',
        ],
        why: 'After 30 seconds a message reappears while the first worker is still busy, so another worker receives it: that is the duplicate, and two such receives exhaust `maxReceiveCount` and send a healthy job to the dead-letter queue. A timeout longer than the job removes the cause. A higher receive count hides the symptom and keeps the duplicates, a FIFO queue also redelivers after the timeout, and one worker would still receive its own message again and cannot keep up.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-loose-coupling-pub-sub-services',
    2,
    'For each service ask what happens to one message when there are several receivers.',
    [
      {
        key: 'many-receivers',
        question:
          'An architect needs a service that delivers each published message or event to several independent receivers. Which services provide this publish/subscribe behavior?',
        right: [
          'Amazon SNS, where every subscription of a topic receives the message',
          'Amazon EventBridge, where every rule that matches an event sends it to its targets',
        ],
        wrong: [
          'Amazon SQS, where every consumer that polls a queue receives the message',
          'AWS Step Functions, where every state of a workflow receives the message',
          'AWS Secrets Manager, where every application that asks receives the message',
        ],
        why: 'SNS topics and EventBridge buses are publish/subscribe: one publication reaches all subscriptions or all matching rules. An SQS queue is point-to-point: consumers compete and a message goes to one of them. Step Functions passes state from step to step inside one workflow, and Secrets Manager stores secrets; neither distributes messages.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-loose-coupling-tier-design',
    3,
    'Check each decision against the requirements: can a tier grow, fail and change without its neighbors noticing?',
    [
      {
        key: 'three-tier',
        question:
          'A company rebuilds a web application as three tiers. The web tier and the application tier must scale independently, the failure of one application instance must be invisible to the web tier, and the database must not be reachable from the internet. Which design decisions meet the requirements?',
        right: [
          'Put an internal Application Load Balancer between the web tier and the application tier',
          'Run each tier in its own Auto Scaling group and place the database in private subnets',
        ],
        wrong: [
          'Run the web server and the application server on the same instances to save network hops',
          'Give the web tier a list of the private IP addresses of the application instances',
          'Place the database in a public subnet and protect it with a restrictive security group',
        ],
        why: 'A load balancer between the tiers gives the web tier one stable address and hides instances that fail or are added, and separate Auto Scaling groups let each tier follow its own load; private subnets have no route from the internet. Sharing instances ties the tiers’ scaling together, a list of addresses breaks whenever an instance is replaced, and a public subnet makes the database reachable in principle.',
      },
      {
        key: 'microservice-data',
        difficulty: 4,
        question:
          'A retailer splits a monolith into catalog, order and customer services owned by three teams. Teams must deploy independently, and a schema change in one service must never break another. The order service needs the customer’s current shipping address. Which design decisions meet the requirements?',
        right: [
          'Give each service its own data store that only the service itself reads and writes',
          'Have the customer service publish an event when an address changes, for others to consume',
        ],
        wrong: [
          'Keep one shared relational schema so that the order service can join the customer tables',
          'Give the order service a read-only database user on the tables of the customer service',
          'Deploy the three services as one unit so that all schema versions always match',
        ],
        why: 'A service that owns its data can change its schema freely because nobody else reads the tables; other services get what they need through its API or through events it publishes. A shared schema or a read-only user makes the tables a hidden interface that every schema change can break, and deploying everything together removes the independent deployments the teams asked for.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-loose-coupling-dependency-review',
    5,
    'Find out whether the caller needs anything back, then check how long each option keeps a message that cannot be delivered.',
    [
      {
        key: 'recommendation-feed',
        question:
          'An architect reviews the checkout path below. Which change meets all three requirements?',
        code: plain(`Current design
  checkout service --HTTPS POST /purchases--> recommendation service (one instance)
  The response body is ignored; checkout fails when the POST fails.

Requirements
  1. Checkout must succeed and stay fast while the recommendation service is down.
  2. The recommendation service is taken offline for a full day twice a year.
  3. Every purchase must reach the recommendation service eventually.`),
        correct:
          'Checkout sends each purchase to an Amazon SQS queue that the recommendation service polls',
        wrong: [
          'Checkout calls the recommendation service through a load balancer over three instances',
          'Checkout publishes each purchase to an Amazon SNS topic with the service as HTTPS subscriber',
          'Checkout keeps the POST but uses a short timeout and ignores an error from the service',
        ],
        why: 'Checkout needs no answer, so it can hand the purchase to a queue and continue; the queue keeps messages for days, which covers the planned outage, and the service catches up afterwards. More instances behind a load balancer keep the synchronous dependency and do not help when the whole service is offline. A topic that pushes to an endpoint retries for a limited time and does not hold a day of messages, and ignoring errors loses purchases.',
      },
    ],
  ),
];

// ---------------------------------------------------------------------------
// awsa-scaling-design (2.1: scaling strategies, state, load balancing, caching,
// edge acceleration, storage types, read replicas)
// ---------------------------------------------------------------------------

const scalingDesign: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsa-scaling-design-terms',
    1,
    'Picture what changes when capacity is added: the size of one machine, or the number of machines.',
    [
      {
        key: 'horizontal',
        question:
          'A web tier grows from four instances to nine during a campaign and shrinks back to four afterwards. The instance type never changes. Which kind of scaling is this?',
        correct: 'Horizontal scaling: capacity changes by adding and removing instances',
        wrong: [
          'Vertical scaling: capacity changes by moving to a larger or smaller instance',
          'Diagonal scaling: capacity changes by moving instances to another Region',
          'Storage scaling: capacity changes by attaching and detaching volumes',
        ],
        why: 'Scaling horizontally (out and in) changes the number of identical instances; scaling vertically (up and down) changes the size of one instance. Nine instances of the same type is more machines, not a bigger machine. Moving to another Region or attaching volumes does not describe how compute capacity followed the load here.',
      },
      {
        key: 'stateless',
        question:
          'An architect asks that every service in a design be "stateless". Which description matches a stateless component?',
        correct:
          'Any instance can serve any request, because nothing a later request needs is kept on the instance',
        wrong: [
          'Every instance keeps its users’ sessions in memory, so repeated requests are served faster',
          'Only one instance may run at a time, because the component must not be scaled out',
          'The component stores no data anywhere, so it cannot be used for orders or logins',
        ],
        why: 'A stateless component keeps what must survive a request (sessions, uploads, results) in a shared store outside the instance, so instances are interchangeable and can be added, removed or replaced freely. Keeping sessions in memory is the definition of stateful. Stateless does not mean single-instance, and it does not mean the application has no data.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-scaling-design-storage-type',
    2,
    'Ask how the data is addressed: as raw disk blocks by one server, as files in a shared directory tree, or as whole objects through an API.',
    [
      {
        key: 'database-volume',
        question:
          'A self-managed database engine runs on one EC2 instance. It needs a low-latency disk that the operating system formats with a file system and that keeps its data when the instance is stopped. Which storage type and service fit?',
        correct: 'Block storage: an Amazon EBS volume attached to the instance',
        wrong: [
          'Object storage: an Amazon S3 bucket that the engine uses as its data directory',
          'File storage: an Amazon EFS file system that the engine mounts over the network',
          'Block storage: the instance store volumes that come with the instance type',
        ],
        why: 'A database engine writes and rewrites small blocks and expects a local disk; EBS provides persistent block volumes for one instance. S3 stores whole objects through an API and is not a disk, a network file system adds latency and semantics a database engine does not want for its data files, and instance store data does not survive a stop.',
      },
      {
        key: 'media-library',
        question:
          'A site stores millions of user-uploaded images and videos. They are written once, read over HTTP by browsers, never edited in place, and the total size is unpredictable. The company wants storage that needs no capacity planning. Which storage type and service fit?',
        correct: 'Object storage: an Amazon S3 bucket',
        wrong: [
          'Block storage: one large Amazon EBS volume',
          'File storage: an Amazon EFS file system',
          'Block storage: instance store volumes',
        ],
        why: 'Whole files that are written once and fetched over HTTP are objects, and S3 stores any amount of them without provisioning. An EBS volume is a disk of a provisioned size that is attached to an instance and not served to browsers, a shared file system is for applications that need directories and file operations, and instance store volumes lose their data when the instance stops.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-scaling-design-shared-files',
    3,
    'Several instances in several Availability Zones need the same directory at the same time. Which storage can be mounted by all of them, with the protocol the application uses?',
    [
      {
        key: 'linux-cms',
        question:
          'A content management system on Linux writes uploaded files to a local directory. The company moves it to an Auto Scaling group across three Availability Zones. Every instance must see every upload immediately, and the application code that reads and writes the directory cannot be changed. Which storage design fits?',
        correct: 'An Amazon EFS file system mounted at that directory on every instance',
        wrong: [
          'An Amazon S3 bucket, with the application changed later to call the S3 API',
          'An Amazon EBS volume per instance, copied to the others by a scheduled job',
          'One Amazon EBS volume with Multi-Attach, attached to every instance at once',
        ],
        why: 'EFS is a managed NFS file system that instances in every Availability Zone of the Region mount at the same time, so the unchanged application sees one shared directory. S3 is not a file system and needs code changes that are ruled out, copying between volumes is neither immediate nor reliable, and Multi-Attach works only within one Availability Zone and needs a cluster-aware file system.',
      },
      {
        key: 'windows-share',
        question:
          'A Windows application runs on several instances that must share a folder over SMB, with permissions based on the company’s Active Directory groups. The company wants a managed service rather than file servers to patch. Which storage design fits?',
        correct: 'An Amazon FSx for Windows File Server file system joined to the directory',
        wrong: [
          'An Amazon EFS file system mounted on every Windows instance over NFS',
          'An Amazon S3 bucket mapped as a network drive by a script on each instance',
          'An Amazon EBS volume shared from one instance that acts as the file server',
        ],
        why: 'FSx for Windows File Server is a managed Windows file system that offers SMB shares and integrates with Active Directory for access control. EFS speaks NFS and is meant for Linux clients, S3 is object storage without SMB or Windows permissions, and sharing a volume from one instance creates a file server to patch that is also a single point of failure.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-scaling-design-session-state',
    3,
    'Find where the session lives today, then ask what happens to it when that place disappears.',
    [
      {
        key: 'lost-carts',
        question:
          'A shop keeps each visitor’s cart in the memory of the web instance that served the visitor. Since the web tier moved to an Auto Scaling group, carts vanish whenever the group scales in. The company wants to keep scaling in and out freely. Which change fixes the design?',
        correct: 'Keep the carts in a shared store such as Amazon ElastiCache or Amazon DynamoDB',
        wrong: [
          'Keep the carts in memory and turn off scale-in so that instances are never removed',
          'Keep the carts on an Amazon EBS volume attached to each of the web instances',
          'Keep the carts in memory and move the web tier to instances with more memory',
        ],
        why: 'When the session state is in a store that every instance reads, any instance can serve any visitor and removing an instance loses nothing. Turning off scale-in gives up elasticity and still loses carts when an instance fails, a volume per instance is as local as memory, and more memory does not make the cart visible to other instances.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-scaling-design-session-store-design',
    4,
    'One decision is about where sessions are kept so that a node failure does not lose them; the other is about how the load balancer may then distribute requests.',
    [
      {
        key: 'replicated-cache',
        question:
          'A booking site uses sticky sessions on its Application Load Balancer because sessions live on the web instances. The summary below shows the result. Sessions are read on every request and must be returned in about a millisecond, and the loss of one cache node or one instance must not log users out. Which design decisions meet the requirements?',
        code: plain(`Web tier, Friday 18:00 (after a scale-out from 4 to 8 instances)
  instances 1-4 (old):  CPU 85-92 %   sessions per instance: about 9,000
  instances 5-8 (new):  CPU  8-15 %   sessions per instance: about   400
  users logged out by yesterday's instance replacement: about 8,700`),
        right: [
          'Store sessions in Amazon ElastiCache with a primary and a replica in different Availability Zones',
          'Turn off stickiness on the target group so that each request can go to any instance',
        ],
        wrong: [
          'Store sessions in Amazon ElastiCache for Memcached on a single large node',
          'Raise the stickiness duration so that users stay on their instance for longer',
          'Store sessions on an Amazon EFS file system that every web instance mounts',
          'Replace the Application Load Balancer with a Network Load Balancer',
        ],
        why: 'An in-memory store with a replica in another Availability Zone answers in about a millisecond and fails over without losing sessions; once sessions are outside the instances, stickiness is no longer needed and the load balancer can use the new instances fully. A single cache node is a single point of failure, longer stickiness worsens the imbalance, a file system is too slow for a read on every request, and the load balancer type does not move the state.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-scaling-design-sticky-cost',
    3,
    'Follow a user who is pinned to one instance through a scale-out and through the loss of that instance.',
    [
      {
        key: 'consequences',
        question:
          'A team leaves session data on its web instances and enables sticky sessions on the Application Load Balancer instead of externalizing the state. Which consequences should the architect point out?',
        right: [
          'After a scale-out, existing users stay on the old instances, so load is spread unevenly',
          'When an instance is terminated or fails, the sessions of the users pinned to it are lost',
        ],
        wrong: [
          'The load balancer stops performing health checks on targets that have pinned users',
          'The Auto Scaling group can no longer span more than one Availability Zone',
          'Sticky sessions require a dedicated load balancer for every Availability Zone',
        ],
        why: 'Stickiness routes a user to the same target while the cookie is valid, so new instances receive only new users, and the session exists only on that target, so it dies with it. Health checks continue, and a failed target’s users are simply sent elsewhere without their session. Stickiness puts no restriction on Availability Zones or on the number of load balancers.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-scaling-design-scaling-policy',
    3,
    'Decide whether the group should react to a measurement, follow the clock, or act on a forecast.',
    [
      {
        key: 'keep-cpu',
        question:
          'A stateless API tier runs in an Auto Scaling group. Load changes unpredictably during the day. The team wants average CPU utilization to stay near 50 percent and wants to define as little as possible: no alarms and no step sizes. Which scaling policy fits?',
        correct: 'A target tracking policy on average CPU utilization with a target of 50 percent',
        wrong: [
          'A step scaling policy with alarms at 40, 60 and 80 percent CPU utilization',
          'A scheduled action that sets the desired capacity every morning and evening',
          'A simple scaling policy that adds one instance when CPU utilization passes 50 percent',
        ],
        why: 'With target tracking the team names a metric and a target value, and Auto Scaling creates the alarms and calculates how many instances to add or remove. Step and simple scaling work but require the alarms and adjustments to be designed by hand, which the team wants to avoid, and a schedule cannot follow load that is unpredictable.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-scaling-design-proactive-scaling',
    4,
    'Compare how fast the load rises with how long a new instance needs before it is useful, and note who would have to maintain a timetable.',
    [
      {
        key: 'morning-ramp',
        question:
          'An application tier takes about six minutes from launch until an instance serves traffic. Every weekday the load triples within ten minutes at the start of business, but the exact start drifts with the season and with promotions, and users see errors until dynamic scaling catches up. The team does not want to maintain a timetable by hand. Which scaling decisions meet the requirements?',
        right: [
          'Add a predictive scaling policy, which forecasts the daily pattern and launches capacity ahead of it',
          'Keep a target tracking policy on the group to handle load that the forecast did not expect',
        ],
        wrong: [
          'Add scheduled actions for 08:00 and 18:00 and edit them whenever the pattern drifts',
          'Replace dynamic scaling with a simple scaling policy that has a ten-minute cooldown',
          'Move the tier to a larger instance type so that six minutes of launch time matters less',
          'Lower the minimum size of the group so that scaling starts from a smaller base',
        ],
        why: 'Predictive scaling learns the recurring pattern from history and has capacity ready before the ramp, which solves the six-minute launch time, and target tracking covers what a forecast cannot know. Scheduled actions also act ahead of time but are exactly the timetable the team refuses to maintain. A cooldown slows scaling, a larger type still pays for the peak or still falls short, and a smaller minimum makes the ramp worse.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-scaling-design-direction',
    2,
    'Check whether the component can run as several copies. If it can, more copies also bring availability; if it cannot, only a bigger machine is left.',
    [
      {
        key: 'stateless-web',
        question:
          'A stateless web application runs on one large instance that reaches 95 percent CPU at peak. The company also wants the application to survive the failure of an instance. Which scaling strategy meets both needs?',
        correct:
          'Scale out: several smaller instances in an Auto Scaling group behind a load balancer',
        wrong: [
          'Scale up: move the application to the largest instance type of the same family',
          'Scale up: add a second, larger volume to the instance and move the application to it',
          'Scale out: start a second instance and send users to it by email when the first is slow',
        ],
        why: 'A stateless tier can run as many identical copies, which adds capacity in small steps and removes the single point of failure at the same time. A bigger instance raises the ceiling but is still one instance, storage is not the bottleneck, and a second instance without a load balancer and health checks neither shares load automatically nor covers a failure.',
      },
      {
        key: 'licensed-engine',
        difficulty: 4,
        question:
          'A vendor’s planning engine runs on one EC2 instance and is CPU-bound for two hours each night. The vendor supports exactly one running copy, the license is per instance, and data lives on the instance’s EBS volume. A short restart in a maintenance window is acceptable. The company wants the job to finish sooner at the lowest effort. Which strategy fits?',
        correct:
          'Scale vertically: change the instance to a type with more vCPUs during a maintenance window',
        wrong: [
          'Scale horizontally: put three copies of the instance in an Auto Scaling group',
          'Scale horizontally: add a read replica of the instance and send the job to it',
          'Scale vertically: replace the EBS volume with one that has more provisioned IOPS',
        ],
        why: 'The engine cannot run as several copies, by vendor support and by license, so the only way to add CPU is a larger instance; stopping, changing the type and starting fits the maintenance window, and the EBS volume keeps the data. Copies in an Auto Scaling group would each have their own diverging data and break the license, read replicas are a database feature, and faster storage does not help a CPU-bound job.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-scaling-design-read-replicas',
    3,
    'Separate reads from writes, and remember that a replica receives changes a moment after the primary has made them.',
    [
      {
        key: 'reporting',
        question:
          'An order database on Amazon RDS for MySQL serves the shop. Analysts run long read-only reports during the day, and while a report runs the shop’s queries slow down. The reports may be a few seconds behind. Which design removes the interference with the least change?',
        correct: 'Create a read replica and point the reporting tool at the replica’s endpoint',
        wrong: [
          'Enable a Multi-AZ DB instance deployment and point the reporting tool at the standby',
          'Create a second database from last night’s snapshot each morning for the reports',
          'Move the database to a larger instance class so reports and shop share more CPU',
        ],
        why: 'A read replica is a separate, continuously updated copy that serves read-only queries, so reports no longer compete with the shop. The standby of a Multi-AZ DB instance deployment cannot be read. A daily snapshot copy is up to a day behind instead of seconds, and a larger instance still lets one heavy report take resources from the shop.',
      },
      {
        key: 'write-bottleneck',
        difficulty: 4,
        question:
          'A team proposes two more read replicas for the database described below. The goal is to bring the primary’s CPU under 60 percent at the lowest cost. Which recommendation is correct?',
        code: plain(`Amazon RDS for PostgreSQL, one primary, two read replicas
  primary:   CPU 93 %   statements: 88 % INSERT/UPDATE, 12 % SELECT
  replica 1: CPU 11 %
  replica 2: CPU  9 %
  application: already sends its read-only queries to the replicas`),
        correct:
          'Move the primary to a larger instance class; more replicas cannot take over write load',
        wrong: [
          'Add the two replicas; each replica takes over an equal share of the statements',
          'Add the two replicas and enable Multi-AZ so that the standby also accepts writes',
          'Remove one replica; replication to the replicas is what loads the primary’s CPU',
        ],
        why: 'Replicas only serve reads, and the reads have already moved: the replicas are idle while the primary is busy writing. Every write still has to run on the single primary, so it needs more capacity (or the write volume must be reduced or partitioned). A Multi-AZ standby does not accept writes, and the cost of feeding two replicas is small next to an 88 percent write workload.',
      },
      {
        key: 'stale-read',
        difficulty: 5,
        question:
          'An application writes to an Amazon Aurora cluster through the cluster endpoint and reads through the reader endpoint to spread load over three Aurora Replicas. Users who save their profile and are redirected to the profile page sometimes see the old values for a moment. Read capacity must stay as it is, and the profile page must always show the user’s own latest change. Which design change fits?',
        correct:
          'Read the profile right after a save from the cluster endpoint; keep other reads on the reader endpoint',
        wrong: [
          'Send all reads to the cluster endpoint, and keep the replicas only as failover targets',
          'Add two more Aurora Replicas so that the reader endpoint has fresher copies to choose from',
          'Enable Multi-AZ on the cluster so that changes reach the replicas synchronously',
        ],
        why: 'Aurora Replicas are updated asynchronously, so a read that follows a write within moments can reach a replica that has not applied it yet. Reading your own write from the writer guarantees the latest value for that one case while the replicas keep serving everything else. Moving all reads to the writer gives up the read capacity, more replicas lag in the same way, and no setting makes replicas synchronous.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-scaling-design-caching-strategy',
    3,
    'Ask how stale a cached value may be, and whether the cache should be filled when data is read or when it is written.',
    [
      {
        key: 'catalog-lazy',
        question:
          'A product catalog is read thousands of times per second and edited a few times per day. Showing a description that is up to five minutes old is acceptable. Only a small part of the catalog is popular, and the company does not want to fill the cache with products nobody views. Which caching strategy fits?',
        correct:
          'Lazy loading: read the cache first, load from the database on a miss, and expire entries after five minutes',
        wrong: [
          'Write-through: write every product to the cache whenever it changes, and never expire entries',
          'No expiry: load every product into the cache at startup and keep it until the next deployment',
          'Database only: add an index on the product ID so that a cache is not needed',
        ],
        why: 'Lazy loading caches only what is actually requested, and a time to live bounds staleness to the accepted five minutes. Write-through without expiry keeps every product in memory, including those never viewed. Preloading everything has the same waste and serves stale data until a deployment, and an index speeds up a lookup but leaves thousands of reads per second on the database.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-scaling-design-cache-freshness',
    4,
    'One decision keeps the cache correct when data changes; the other keeps it from growing forever and repairs entries that were missed.',
    [
      {
        key: 'balance',
        question:
          'An account service caches balances in Amazon ElastiCache in front of a relational database. Balances are read far more often than they change, but after a change a read must never return the old balance. Memory use must stay bounded. Which design decisions meet the requirements?',
        right: [
          'Update the cache entry in the same operation that writes the new balance to the database',
          'Give entries a time to live, so that unused balances expire and missed updates heal',
        ],
        wrong: [
          'Fill the cache only on a miss and let entries live until the node is restarted',
          'Add a read replica and fill the cache from the replica right after each write',
          'Cache the balances in the memory of each application instance instead',
          'Remove the time to live so that entries are never loaded from the database twice',
        ],
        why: 'Write-through keeps the cached value in step with the database at the moment of the change, and a time to live removes entries nobody reads and corrects any that a failed update left behind. Lazy loading alone serves the old value until expiry, a replica can lag behind the write, per-instance memory gives every instance a different answer, and entries without expiry grow without bound.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-scaling-design-edge',
    2,
    'Look at where the users are, where the content is, and whether the same bytes are requested again and again.',
    [
      {
        key: 'global-assets',
        question:
          'A company serves product images and script files from an Amazon S3 bucket in one Region. Customers on other continents complain that pages load slowly. The files change rarely. Which design improves load times for these customers with the least operational effort?',
        correct: 'An Amazon CloudFront distribution with the bucket as its origin',
        wrong: [
          'An Application Load Balancer in front of the bucket in the same Region',
          'A larger Amazon EBS volume that holds a copy of all images and scripts',
          'An Amazon ElastiCache cluster in the same Region that stores the files',
        ],
        why: 'CloudFront is a content delivery network: it caches the files at edge locations near the users and serves repeat requests from there instead of from the distant Region. A load balancer or a cache in the same Region leaves the distance unchanged, and a volume is storage for one instance, not a way to deliver files to browsers.',
      },
      {
        key: 'origin-offload',
        difficulty: 4,
        question:
          'During campaigns the Auto Scaling group behind an Application Load Balancer doubles in size. The summary below shows what the instances serve. The company wants the lowest-cost change that reduces the load on the instances without changing application code. Which design fits?',
        code: plain(`Requests reaching the instances during a campaign
  78 %  GET /static/*   images, CSS, JavaScript (identical for all users, change weekly)
  19 %  GET /products/* rendered pages (personalized)
   3 %  POST /cart, /checkout`),
        correct:
          'Put Amazon CloudFront in front of the load balancer and cache `/static/*` with a long time to live',
        wrong: [
          'Put AWS Global Accelerator in front of the load balancer to bring requests in faster',
          'Put Amazon ElastiCache behind the instances and store the static files in the cache',
          'Raise the maximum size of the Auto Scaling group and use a larger instance type',
        ],
        why: 'Most requests are for identical, rarely changing files; a CDN serves them from its edge caches, so about three quarters of the requests never reach the instances and the group needs to scale far less. Global Accelerator routes requests over the AWS network to the load balancer, so every one of them still reaches the instances, a cache behind the instances needs code changes and still makes the instances answer each request, and more or larger instances is the cost the company wants to avoid.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-scaling-design-data-tier',
    4,
    'Identify the shape of the data access first (relational reads, simple key lookups), then how predictable the load is and who should manage capacity.',
    [
      {
        key: 'aurora-readers',
        question:
          'A news site on Amazon Aurora has read traffic that varies tenfold over a day and spikes with breaking news. Writes are light. The team wants readers to be added and removed automatically and wants the application to use one connection string for reads regardless of how many readers exist. Which design fits?',
        correct:
          'Aurora Auto Scaling for Aurora Replicas, with the application reading through the reader endpoint',
        wrong: [
          'A fixed set of Aurora Replicas sized for breaking news, with one connection string per replica',
          'A larger writer instance, with the application sending reads and writes to the cluster endpoint',
          'An EC2 Auto Scaling group of self-managed database servers behind a Network Load Balancer',
        ],
        why: 'Aurora Auto Scaling adds and removes Aurora Replicas according to a metric, and the reader endpoint distributes connections over whatever replicas exist, so the application keeps one address. A fixed set pays for the peak all day and hard-codes the replicas, a bigger writer is the most expensive way to serve reads, and self-managed database servers give up the managed service entirely.',
      },
      {
        key: 'spiky-key-value',
        difficulty: 5,
        question:
          'A voting feature for live TV shows must store one item per vote and read tallies by show ID. Traffic is near zero for days and then rises within minutes to several thousand writes per second when a show airs, a level earlier shows have already reached; air times are announced at short notice. The team wants single-digit millisecond responses and no capacity settings to maintain. Which data tier fits?',
        correct: 'An Amazon DynamoDB table in on-demand capacity mode',
        wrong: [
          'An Amazon DynamoDB table in provisioned capacity mode with auto scaling',
          'An Amazon Aurora cluster with Aurora Auto Scaling for its replicas',
          'An Amazon RDS for MySQL instance with five read replicas',
        ],
        why: 'Simple key access at high write rates suits DynamoDB, and on-demand mode needs no capacity settings and immediately serves any traffic level the table has reached before. Provisioned mode with auto scaling is nearly right, but it has targets and limits to maintain, and it raises capacity only minutes after consumption has passed the target, so the start of each show is throttled. (A first peak far above anything seen before would call for pre-warming the table.) Aurora Replicas and RDS read replicas scale reads only, and this spike is writes on a single writer.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-scaling-design-load-balancing',
    2,
    'Ask at which level the traffic must be understood: just connections, or HTTP requests with hosts and paths.',
    [
      {
        key: 'http-tier',
        question:
          'A web application runs on instances in three Availability Zones. Users should reach it through one address, requests should go only to instances that pass a health check, and instances are added and removed during the day. Which component provides this for HTTP and HTTPS traffic?',
        correct: 'An Application Load Balancer with the instances registered in a target group',
        wrong: [
          'An Amazon Route 53 record that lists the public IP address of every instance',
          'An internet gateway with a route to each of the three Availability Zones',
          'An Elastic IP address that is moved to the instance with the lowest load',
        ],
        why: 'An Application Load Balancer gives clients a single DNS name, checks the health of its targets and distributes HTTP and HTTPS requests over the healthy ones in all enabled Availability Zones; an Auto Scaling group registers and deregisters instances for it. A DNS record with instance addresses goes stale as instances change, an internet gateway only connects the VPC to the internet, and one Elastic IP address serves one instance.',
      },
      {
        key: 'path-routing',
        difficulty: 3,
        question:
          'Under `shop.example.com`, requests for `/api/*` must go to a fleet of API containers and requests for `/media/*` to a separate fleet of media servers. Each fleet scales on its own. The company wants one entry point and the fewest components. Which design fits?',
        correct:
          'One Application Load Balancer with path-based listener rules that forward to two target groups',
        wrong: [
          'One Network Load Balancer with two listeners on the same port, one for each fleet',
          'Two Application Load Balancers and a Route 53 weighted record that splits requests',
          'One Application Load Balancer with both fleets registered in a single target group',
        ],
        why: 'An Application Load Balancer reads the HTTP request and can forward by path or host to different target groups, so one load balancer fronts both fleets and each target group scales separately. A Network Load Balancer works at the connection level and cannot see a path, weighted DNS splits by percentage and not by URL, and a single target group would send API requests to media servers.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-scaling-design-stateless-steps',
    2,
    'For each change ask: after it, could an instance be terminated at any moment without anybody losing anything?',
    [
      {
        key: 'make-stateless',
        question:
          'A web tier is to be moved into an Auto Scaling group. Today each instance keeps user sessions in memory and stores uploaded documents on its local disk. Which changes make the tier stateless?',
        right: [
          'Store the sessions in a shared in-memory store or database outside the instances',
          'Store the uploaded documents in Amazon S3 or on a shared file system',
        ],
        wrong: [
          'Enable sticky sessions so that each user always returns to the same instance',
          'Attach a larger local disk to each instance so that uploads never fill it',
          'Take a snapshot of each instance every night to preserve its sessions',
        ],
        why: 'State that lives outside the instances is available to every instance and survives the loss of any of them, which is what stateless means for a tier. Sticky sessions leave the state on the instance and only hide the problem until that instance goes away, a larger disk is still local, and a nightly snapshot neither shares state between instances nor preserves anything created during the day.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-scaling-design-component-strategy',
    4,
    'Take the components one at a time: can it run as copies, what limits it, and what would relieve exactly that limit?',
    [
      {
        key: 'three-components',
        question:
          'An architect assigns a scaling strategy to each component of the design below. The goal is to handle a fivefold peak at the lowest cost. Which strategies are appropriate?',
        code: plain(`Component        Facts
web tier         stateless containers; CPU-bound at peak
image resizer    reads jobs from an SQS queue; jobs arrive in bursts
database         Amazon Aurora; 90 % of statements are SELECTs; writer CPU 85 % at peak`),
        right: [
          'Image resizer: scale the number of workers on the queue backlog instead of on CPU',
          'Database: add Aurora Replicas and send the read-only queries to the reader endpoint',
        ],
        wrong: [
          'Web tier: move to one very large instance that is sized for the fivefold peak',
          'Image resizer: keep a fixed fleet that is sized for the largest burst ever seen',
          'Database: enable a Multi-AZ standby so that the standby takes half of the queries',
          'Web tier: enable sticky sessions so that fewer containers are needed at peak',
        ],
        why: 'Workers behind a queue should follow the amount of waiting work, which CPU does not show, and a read-heavy relational database is relieved by replicas that take the reads off the writer. A single huge instance and a fleet fixed at the peak both pay for the peak all the time, a standby serves no queries, and stickiness changes where requests go, not how much capacity they need.',
      },
      {
        key: 'constraints',
        difficulty: 5,
        question:
          'An architect must scale the system below for a threefold increase in users. The reporting module cannot be modified, and the company wants the least operational overhead. Which decisions are appropriate?',
        code: plain(`Component          Facts
storefront         stateless; Auto Scaling group; target tracking on CPU; works well
session data       ElastiCache, one node; memory 92 % used; evictions log users out
reporting module   vendor binary on one instance; writes reports to /var/reports;
                   single-threaded; supports one running copy only
order database     RDS for MySQL; 70 % writes; primary CPU 88 %; one idle read replica`),
        right: [
          'Session data: move to a replicated cluster with more memory, with nodes in two Availability Zones',
          'Order database: move the primary to a larger instance class',
          'Reporting module: move to an instance type with faster cores and keep a single copy',
        ],
        wrong: [
          'Order database: add two more read replicas and send the writes to all replicas in turn',
          'Reporting module: run four copies in an Auto Scaling group that share `/var/reports` on EFS',
          'Session data: shorten the session time to live to one minute so that memory is never full',
        ],
        why: 'The cache is short of memory and is a single node, so it needs more capacity and a replica. The database is write-bound, which only a larger primary relieves here; the idle replica shows that reads are not the problem. The reporting binary allows one copy and uses one thread, so only faster cores help. Replicas cannot take writes, four copies violate the one-copy limit, and a one-minute session logs users out constantly.',
      },
    ],
  ),
];

// ---------------------------------------------------------------------------
// awsa-containers-serverless (2.1: containers, serverless, migrating into
// containers, purpose-built services)
// ---------------------------------------------------------------------------

const containersServerless: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsa-containers-serverless-terms',
    1,
    'Separate two questions: what decides where and how many containers run, and what machines they run on.',
    [
      {
        key: 'fargate',
        question:
          'A design document says the containers will "run on AWS Fargate". Which statement describes AWS Fargate?',
        correct:
          'A serverless compute engine for containers: AWS runs the hosts, and you define the containers',
        wrong: [
          'A container orchestrator: it replaces Amazon ECS and Amazon EKS in new designs',
          'A container registry: it stores the images that Amazon ECS and Amazon EKS pull',
          'A function service: it runs code in response to events without a container image',
        ],
        why: 'Fargate supplies the compute for containers that Amazon ECS or Amazon EKS schedules, so there are no instances to choose, patch or scale. It works with an orchestrator and does not replace it, images are stored in a registry such as Amazon ECR, and running event-driven functions is what AWS Lambda does.',
      },
      {
        key: 'orchestration',
        question:
          'A team runs twelve containers by hand on three servers and wants a container orchestrator. Which description matches what an orchestrator such as Amazon ECS or Amazon EKS does?',
        correct:
          'It places containers on available capacity, keeps the desired number running and replaces failed ones',
        wrong: [
          'It converts the source code of an application into a container image and stores it',
          'It translates requests from the internet into function invocations and scales them',
          'It copies the virtual machines of a data center to AWS and starts them as instances',
        ],
        why: 'Orchestration is scheduling and upkeep: deciding where each container runs, holding a service at its desired count, restarting what fails and rolling out new versions. Building images is a build step, turning requests into function invocations describes a function service behind an API, and copying virtual machines is a server migration.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-containers-serverless-orchestrator',
    3,
    'Look at what the team already knows and at whether the workloads must be able to run somewhere other than AWS.',
    [
      {
        key: 'kubernetes-skills',
        question:
          'A company runs 60 services on Kubernetes in its own data center, deployed with Helm charts and operated by a team that knows Kubernetes well. It moves to AWS, wants to keep its manifests and tooling, and wants the same services to stay deployable on premises. It does not want to operate the Kubernetes control plane. Which service fits?',
        correct: 'Amazon EKS, which provides a managed Kubernetes control plane',
        wrong: [
          'Amazon ECS, which provides AWS’s own orchestrator and task definitions',
          'AWS Lambda, with each of the 60 services rewritten as a set of functions',
          'Amazon EC2, with Kubernetes installed and upgraded by the team itself',
        ],
        why: 'EKS runs certified conformant Kubernetes with the control plane managed by AWS, so existing manifests, Helm charts and skills carry over and the workloads remain portable to any other Kubernetes cluster. ECS has its own concepts, which means converting every deployment and losing that portability. Rewriting as functions is a redesign, and self-managed Kubernetes keeps the control-plane work the company wants to drop.',
      },
      {
        key: 'small-team',
        question:
          'A team of four developers has six containerized services, no Kubernetes experience and no plan to run anywhere but AWS. They want the simplest path to running the containers with the least to learn and operate. Which choice fits?',
        correct: 'Amazon ECS with AWS Fargate',
        wrong: [
          'Amazon EKS with self-managed nodes',
          'Amazon EKS with AWS Fargate',
          'Amazon EC2 with Docker on each instance',
        ],
        why: 'ECS is the simpler orchestrator: a task definition and a service, integrated with the rest of AWS, with no Kubernetes to learn, and Fargate removes the hosts as well. Either EKS option adds Kubernetes concepts and upgrades the team has no need for, since portability is not required, and Docker on plain instances leaves placement, restarts and scaling to the developers.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-containers-serverless-launch-type',
    3,
    'Ask whether the containers need anything from the host itself. If they do not, ask who should look after the hosts.',
    [
      {
        key: 'no-hosts',
        question:
          'An ECS service of small web containers has load that changes through the day. The team does not want to choose instance types, patch an operating system or keep spare instances for scaling. Which capacity option fits?',
        correct: 'AWS Fargate: each task gets its own compute, sized by the task definition',
        wrong: [
          'Amazon EC2 instances in an Auto Scaling group that the team sizes for the peak',
          'Amazon EC2 Dedicated Hosts, so that the containers never share hardware',
          'External instances registered through Amazon ECS Anywhere in the data center',
        ],
        why: 'With Fargate there are no container instances: capacity is requested per task and AWS operates what is underneath, so there is nothing to patch or keep in reserve. An EC2-based cluster hands exactly those jobs to the team, Dedicated Hosts add cost and management for an isolation nobody asked for, and external instances are servers the team would own.',
      },
      {
        key: 'needs-host',
        difficulty: 4,
        question:
          'A machine-learning inference service runs on Amazon ECS. Its task definition requests a GPU, and a monitoring sidecar must run as a privileged container. The team would prefer not to manage servers, but the service must run as specified. Which capacity option fits?',
        code: json(`{
  "family": "inference",
  "containerDefinitions": [
    { "name": "model", "resourceRequirements": [{ "type": "GPU", "value": "1" }] },
    { "name": "probe", "privileged": true }
  ]
}`),
        correct: 'Amazon EC2 instances with GPUs, registered to the cluster as container instances',
        wrong: [
          'AWS Fargate, with the task size raised to the largest CPU and memory setting',
          'AWS Fargate Spot, so that the tasks are placed on hosts that have a GPU',
          'AWS Lambda, with the model packaged as a container image for the function',
        ],
        why: 'GPU requirements and privileged containers are not available to Fargate tasks, whatever their size or purchase option, so this task definition needs EC2 capacity where the team picks a GPU instance type and controls the host. That is the trade: more control for more to manage. Lambda functions have no GPU either and do not run a privileged sidecar.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-containers-serverless-lambda-fit',
    2,
    'Check three things: what starts the work, how long one run lasts, and what happens between runs.',
    [
      {
        key: 'upload-trigger',
        question:
          'When a customer uploads a scanned form to Amazon S3, a small piece of code must read the file and write a record to a database. A run takes about four seconds, and uploads arrive at irregular intervals, sometimes none for hours. The company wants to pay nothing while no uploads arrive. Which compute option fits?',
        correct: 'An AWS Lambda function invoked by the S3 event',
        wrong: [
          'An Amazon EC2 instance that polls the bucket every minute',
          'An Amazon ECS service on EC2 with a minimum of two tasks',
          'An AWS Elastic Beanstalk environment with one instance',
        ],
        why: 'Short, event-triggered work with idle periods is the classic fit for Lambda: the event invokes the function, concurrency follows the arrival rate, and there is no charge while nothing runs. A polling instance, an always-on service and a Beanstalk environment all keep compute running through the idle hours.',
      },
      {
        key: 'three-hours',
        difficulty: 3,
        question:
          'A nightly job reads a large export, enriches it and writes the result. One run takes about three hours and cannot be split into smaller pieces. The team wants no servers to manage and no charge between runs, and first proposes AWS Lambda. Which recommendation is correct?',
        correct:
          'Run the job as a container task on AWS Fargate, started by a schedule; it exceeds Lambda’s maximum run time',
        wrong: [
          'Run the job in Lambda and raise the function timeout to four hours for this function',
          'Run the job in Lambda with the maximum memory setting so that it finishes much sooner',
          'Run the job on an EC2 instance that stays on all day, because serverless cannot run it',
        ],
        why: 'The maximum timeout of a Lambda function is 30 minutes (1,800 seconds), and even the longer limit for functions on Lambda Managed Instances is far below three hours; more memory does not close that gap. A Fargate task has no such limit, starts on a schedule and is billed only while it runs, which keeps the job serverless. An always-on instance works but pays for 21 idle hours a day.',
      },
      {
        key: 'twenty-minutes',
        difficulty: 4,
        question:
          'A reconciliation script runs once a day, takes 18 to 22 minutes, needs 4 GB of memory and has no state between runs. A colleague says it cannot run on AWS Lambda "because functions stop after 15 minutes". The company wants the least to operate and no cost between runs. Which recommendation is correct?',
        correct:
          'Use a Lambda function with a schedule: the maximum timeout is 30 minutes, which covers the run',
        wrong: [
          'Use an EC2 instance with cron, stopped by hand after the run, because the job is too long',
          'Use an Express workflow in AWS Step Functions that runs the script as a single step',
          'Use an Amazon EMR cluster that is created each day and terminated after the run',
        ],
        why: 'The current maximum function timeout is 1,800 seconds (30 minutes), and a function can be given far more than 4 GB of memory, so a stateless 22-minute run fits and costs nothing between runs. The 15-minute figure is an older limit. A hand-managed instance is more to operate, Express workflows end after five minutes, and a cluster for one script is the most machinery of all.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-containers-serverless-serverless-pattern',
    2,
    'Find every component that would sit idle between requests, and ask which service would not exist, or not charge, while idle.',
    [
      {
        key: 'idle-api',
        question:
          'A startup builds an HTTP API that stores and reads small records by ID. Traffic is unpredictable: nothing for hours, then a burst of thousands of requests. The founders want no servers to manage and want cost to follow usage as closely as possible. Which architecture fits?',
        correct: 'Amazon API Gateway, AWS Lambda functions and an Amazon DynamoDB on-demand table',
        wrong: [
          'An Application Load Balancer, an Auto Scaling group of instances and Amazon RDS',
          'Amazon API Gateway, one large EC2 instance and a database installed on that instance',
          'An Application Load Balancer, an Amazon EKS cluster with fixed nodes and Amazon RDS',
        ],
        why: 'All three services are serverless: nothing to provision, each scales with requests, and each bills for what is used, so quiet hours cost almost nothing and bursts are absorbed. The other designs keep instances, nodes or a database instance running whether or not requests arrive, and they leave servers or a cluster to manage.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-containers-serverless-serverless-traits',
    3,
    'Ask what the team no longer does, and what the bill follows.',
    [
      {
        key: 'when-serverless',
        question:
          'An architect explains to a product team why a serverless design suits their new, spiky workload. Which statements describe serverless services such as AWS Lambda and AWS Fargate?',
        right: [
          'The team does not provision, patch or scale servers; AWS operates the underlying hosts',
          'Charges follow the resources used while the code or container runs, not idle capacity',
        ],
        wrong: [
          'The code runs without any servers at all, so hardware failures cannot affect it',
          'The team chooses the instance family, and AWS chooses the size of each instance',
          'Capacity is reserved for a one-year or three-year term in return for a lower rate',
        ],
        why: 'Serverless means the servers are not the customer’s concern: no provisioning or patching, automatic scaling, and billing for what runs. Servers still exist and can fail; the service replaces them. Choosing instance families is what you do with EC2, and term commitments are a purchasing option, not a property of serverless services.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-containers-serverless-when-containers',
    3,
    'Compare the shape of the application (a long-lived process with its own dependencies) with what a function or a plain virtual machine offers.',
    [
      {
        key: 'packaging',
        question:
          'A service is a long-lived process that listens on a port and depends on specific operating system libraries. It behaves differently on developer laptops, test servers and production, and each virtual machine runs only one copy although it is mostly idle. The company wants identical behavior everywhere and denser use of its capacity. Which approach fits?',
        correct:
          'Package the service and its dependencies as a container image and run several containers per host',
        wrong: [
          'Rewrite the service as short event-driven functions that are invoked for each request',
          'Give every environment a larger virtual machine with the same amount of memory',
          'Install the service by hand in each environment from a carefully written runbook',
        ],
        why: 'A container image carries the application with its libraries, so the same artifact runs on a laptop, in test and in production, and containers share a host’s kernel, so many fit on one machine. Rewriting as functions is a redesign that the requirement does not ask for, bigger machines waste more, and manual installation is the source of the differences.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-containers-serverless-container-signals',
    4,
    'Hold each requirement against the limits of a function: run time, how it is started, and what it may keep open.',
    [
      {
        key: 'not-lambda',
        question:
          'A team decides between AWS Lambda and containers on Amazon ECS for several new components. Which requirements point to containers rather than Lambda?',
        right: [
          'A component holds client connections open for hours and pushes updates over them',
          'A component is an existing server process that the team wants to run unchanged, also on premises',
        ],
        wrong: [
          'A component runs for two seconds whenever a file arrives and is idle most of the day',
          'A component must scale from zero to hundreds of copies with no scaling configuration',
          'A component consists of a few lines of code that react to messages on a queue',
        ],
        why: 'A function invocation has a maximum duration, so connections that stay open for hours need a long-running process, and an existing server process runs unchanged in a container, which is also portable to other environments. Short event-triggered work, scaling from zero without configuration and small queue consumers are what Lambda is designed for.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-containers-serverless-migration',
    3,
    'Think about what a container is at run time: an instance of an image that can be stopped and replaced at any moment.',
    [
      {
        key: 'steps',
        question:
          'A Java web application runs on a virtual machine. The company wants to run it on Amazon ECS without changing its code. Which sequence describes the migration into containers?',
        correct:
          'Build an image with the application and its runtime, push it to Amazon ECR, then define a task and a service',
        wrong: [
          'Export the virtual machine as a machine image, then register that image as an ECS task',
          'Upload the application archive to Amazon S3, then point an ECS cluster at the bucket',
          'Create an ECS cluster, then install the application on its hosts with a shell script',
        ],
        why: 'A container runs from an image that holds the application and everything it needs; the image lives in a registry such as Amazon ECR, a task definition says how to run it, and a service keeps the desired number of tasks running. A machine image is a whole virtual machine and not a container, ECS does not run archives from a bucket, and installing software on the hosts bypasses containers altogether.',
      },
      {
        key: 'local-state',
        difficulty: 4,
        question:
          'A legacy application is containerized and should run as four tasks on AWS Fargate behind a load balancer. It keeps user sessions in memory and writes generated invoices to a local directory that other requests read later. In a test, users are logged out at random and invoices go missing. Which change makes the design work?',
        correct:
          'Move sessions to a shared store and mount an Amazon EFS file system for the invoice directory',
        wrong: [
          'Run a single task with more memory so that sessions and invoices stay in one place',
          'Enable sticky sessions on the load balancer so that each user keeps the same task',
          'Increase the ephemeral storage of each task so that the invoices are never deleted',
        ],
        why: 'Each task has its own memory and its own local disk, and a task can be replaced at any time, so state must live outside the tasks: sessions in a shared store, files on shared storage that every task mounts. One task removes scaling and availability and still loses everything when it is replaced, stickiness does not share invoices or survive a task replacement, and more ephemeral storage is still local to one task.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-containers-serverless-batch',
    3,
    'The work is a queue of jobs, each of which runs to completion. Ask who should queue them, start compute for them and retry them.',
    [
      {
        key: 'job-queue',
        question:
          'A research group submits thousands of containerized simulation jobs. Each runs from 40 minutes to several hours, jobs have priorities, and compute should exist only while jobs are waiting or running. The group does not want to write its own scheduler. Which service fits?',
        correct: 'AWS Batch, with job queues and a managed compute environment',
        wrong: [
          'AWS Lambda, with one function invocation for each simulation job',
          'AWS Step Functions, with one Express workflow for each simulation job',
          'Amazon ECS, with a service that keeps a fixed number of tasks running',
        ],
        why: 'AWS Batch is a managed batch scheduler: jobs wait in prioritized queues, and Batch provisions compute for them, runs each container to completion and scales the capacity back down. Lambda invocations and Express workflows are far too short for hours-long jobs, and an ECS service is for long-running tasks at a steady count, not for a queue of jobs that finish.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-containers-serverless-batch-cost',
    4,
    'One decision lowers the price of the compute; the other deals with what that cheaper compute can do to a running job.',
    [
      {
        key: 'spot-batch',
        question:
          'A rendering pipeline on AWS Batch runs jobs of 20 to 50 minutes. A job can be restarted from the beginning without harm, and results are needed by the next morning, not at a fixed minute. The company wants the lowest compute cost. Which design decisions fit?',
        right: [
          'Use a compute environment that launches Amazon EC2 Spot Instances',
          'Configure a retry strategy so that an interrupted job is run again automatically',
        ],
        wrong: [
          'Use a compute environment of On-Demand Instances that stays at its maximum size',
          'Split each job into pieces and run the pieces as Express workflows in Step Functions',
          'Buy Dedicated Hosts so that the rendering jobs are never moved or interrupted',
          'Disable retries so that an interrupted job does not use compute a second time',
        ],
        why: 'Spot Instances are spare capacity at a large discount that AWS can reclaim, which suits restartable jobs with a loose deadline, and automatic retries turn an interruption into a delay instead of a failure. A full-size On-Demand fleet and Dedicated Hosts are the expensive ends of the range, Express workflows last five minutes, and without retries an interrupted job simply never finishes.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-containers-serverless-beanstalk',
    2,
    'The developers have application code and no wish to design infrastructure, yet the infrastructure should be ordinary and visible.',
    [
      {
        key: 'upload-code',
        question:
          'A team of developers has a standard web application and wants to upload the code and get a load-balanced, auto-scaled, monitored environment without designing it. The EC2 instances and the load balancer should be created in the team’s own account, where the team can see them. Which service fits?',
        correct: 'AWS Elastic Beanstalk',
        wrong: ['AWS Batch', 'AWS Step Functions', 'AWS Transfer Family'],
        why: 'Elastic Beanstalk takes application code and creates and manages the environment around it (instances, load balancing, scaling, health monitoring) and the resources it creates are in the team’s own account. Batch schedules jobs, Step Functions coordinates workflow steps, and Transfer Family provides file-transfer endpoints.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-containers-serverless-hybrid',
    3,
    'Ask whose hardware runs the workload, where the control plane lives, and whether the need is for containers only or for AWS services on site.',
    [
      {
        key: 'ecs-anywhere',
        question:
          'A manufacturer runs Amazon ECS in AWS. A set of data-processing containers must run on servers the company already owns inside its plant, because the raw data may not leave the site. The operators want to deploy and monitor those containers with the same ECS tooling they use in the cloud. Which option fits?',
        correct:
          'Amazon ECS Anywhere: register the plant’s servers as external instances of an ECS cluster',
        wrong: [
          'AWS Fargate: run the tasks serverless and send the raw data to them over a VPN',
          'Amazon EKS Anywhere: create a Kubernetes cluster on the plant’s servers',
          'AWS Elastic Beanstalk: create an environment whose instances are the plant’s servers',
        ],
        why: 'ECS Anywhere lets customer-owned servers join an ECS cluster as external instances, so the same task definitions and tooling manage containers that run on site while the control plane stays in AWS. Fargate runs in AWS, which means the data would leave the plant, EKS Anywhere brings Kubernetes instead of the ECS tooling the operators know, and Beanstalk does not manage on-premises servers.',
      },
      {
        key: 'outposts',
        difficulty: 4,
        question:
          'A hospital must keep patient records inside its own building and needs single-digit millisecond latency to imaging devices there. It wants to use the same AWS APIs on site as in the Region (EC2 instances, EBS volumes, containers) and wants AWS, not hospital staff, to maintain the hardware. Which option fits?',
        correct: 'AWS Outposts: AWS-managed infrastructure installed in the hospital’s data center',
        wrong: [
          'Amazon ECS Anywhere: the hospital’s own servers registered as external instances',
          'Amazon EKS Anywhere: a Kubernetes cluster on servers the hospital buys and maintains',
          'An AWS Local Zone: AWS infrastructure in a nearby city, outside the building',
        ],
        why: 'Outposts brings AWS-owned and AWS-maintained hardware into the customer’s facility and exposes AWS services and APIs on it, which meets the residency, latency and maintenance requirements together. ECS Anywhere and EKS Anywhere run containers on hardware the hospital must own and maintain and do not provide EC2 or EBS, and a Local Zone is not inside the building.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-containers-serverless-purpose-built-data',
    2,
    'Describe the questions the application asks of its data, then look for the database designed for that kind of question.',
    [
      {
        key: 'graph',
        question:
          'A professional network must answer questions such as "who are the colleagues of my colleagues who know someone at this company". The team’s relational prototype needs many self-joins and slows down as relationships grow. The company prefers a managed database built for this kind of query. Which service fits?',
        correct: 'Amazon Neptune, a graph database',
        wrong: [
          'Amazon Redshift, a data warehouse',
          'Amazon DynamoDB, a key-value database',
          'Amazon ElastiCache, an in-memory cache',
        ],
        why: 'Questions that walk relationships across several hops are graph queries, and a graph database stores and traverses relationships directly. A data warehouse is for analytical queries over large histories, a key-value database retrieves items by key and does not traverse connections, and a cache speeds up reads of data that lives elsewhere.',
      },
      {
        key: 'search-cluster',
        difficulty: 4,
        question:
          'A company runs a self-managed search cluster on nine EC2 instances for full-text search over product descriptions and for log analytics. Two engineers spend much of their time on version upgrades, failed nodes and capacity. The application’s search API calls should keep working. The goal is the least operational overhead. Which recommendation fits?',
        correct:
          'Move to Amazon OpenSearch Service, which operates the search cluster as a managed service',
        wrong: [
          'Move to Amazon RDS and replace the search calls with SQL `LIKE` queries',
          'Move the nine instances into an Auto Scaling group so failed nodes are replaced',
          'Move to Amazon DynamoDB and scan the product table for each search term',
        ],
        why: 'OpenSearch Service is the purpose-built managed service for search and log analytics: it handles provisioning, patching, node replacement and scaling while applications keep using a search API. SQL pattern matching and table scans are not full-text search and get slow and costly as data grows, and an Auto Scaling group replaces instances but leaves upgrades, shards and recovery to the two engineers.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-containers-serverless-purpose-built-ai',
    2,
    'Name the task in plain words (understand text, speak text, read documents) and match it to the service built for that task.',
    [
      {
        key: 'review-sentiment',
        question:
          'A retailer wants to know whether each of 200,000 customer reviews is positive or negative and which products and places the reviews mention. It has no machine-learning specialists and does not want to train or host a model. Which service fits?',
        correct: 'Amazon Comprehend, which analyzes text for sentiment and entities',
        wrong: [
          'Amazon Polly, which turns written text into lifelike speech',
          'Amazon Textract, which extracts text and data from scanned documents',
          'Amazon Transcribe, which converts recorded speech into text',
        ],
        why: 'Comprehend is the natural-language service: given text, it returns sentiment, entities such as products and places, key phrases and language, through an API call with no model to manage. Polly goes from text to speech, Textract reads documents and forms into text, and Transcribe goes from speech to text; none of them judges what a review says.',
      },
      {
        key: 'spoken-articles',
        question:
          'A news application wants every article to be available as an audio clip in several languages, created automatically when the article is published. The company does not want to record speakers or run speech software on its own servers. Which service fits?',
        correct: 'Amazon Polly, which turns written text into lifelike speech',
        wrong: [
          'Amazon Comprehend, which analyzes text for sentiment and entities',
          'Amazon Transcribe, which converts recorded speech into text',
          'Amazon Rekognition, which analyzes images and videos',
        ],
        why: 'Polly is the text-to-speech service: the application sends text and receives audio in a chosen voice and language. Comprehend analyzes the meaning of text, Transcribe works in the opposite direction from speech to text, and Rekognition deals with images and video, not with speech.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-containers-serverless-managed-replacements',
    3,
    'Look for the changes that hand the same engine to AWS to operate, so that the application keeps talking to it in the same way.',
    [
      {
        key: 'same-interface',
        question:
          'A company wants to reduce operational overhead by replacing self-managed software on EC2 with managed services, without changing how its applications talk to that software. Which changes achieve this?',
        right: [
          'Replace a self-managed MySQL server with Amazon RDS for MySQL',
          'Replace a self-managed RabbitMQ cluster with Amazon MQ for RabbitMQ',
        ],
        wrong: [
          'Replace a self-managed MySQL server with a MySQL container on Amazon ECS',
          'Replace a self-managed RabbitMQ cluster with Amazon Kinesis Data Streams',
          'Replace a self-managed MySQL server with a larger EC2 instance type',
        ],
        why: 'RDS for MySQL and Amazon MQ for RabbitMQ run the same engines, so applications keep their drivers and protocols while AWS takes over provisioning, patching, backups and failover. MySQL in a container is still self-managed, Kinesis has a different API and a different model than a broker, and a larger instance changes capacity but not who operates the database.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-containers-serverless-compute-choice',
    5,
    'Go through the constraints one at a time and strike out each option at the first constraint it breaks; exactly one survives.',
    [
      {
        key: 'chat-backend',
        question:
          'An architect chooses the compute for the service described below. Which option meets every requirement?',
        code: plain(`Service: chat backend
- container image of 6 GB, existing server process, listens on port 8443
- clients keep one connection open for up to 8 hours
- steady traffic around the clock, moderate peaks
- team: no Kubernetes experience; AWS only
- no servers or cluster nodes to patch`),
        correct: 'Amazon ECS on AWS Fargate behind a load balancer',
        wrong: [
          'AWS Lambda with the container image as the function package',
          'Amazon EKS on AWS Fargate behind a load balancer',
          'Amazon ECS on EC2 instances behind a load balancer',
        ],
        why: 'A long-lived server process with connections open for hours needs long-running containers; ECS matches a team without Kubernetes skills, and Fargate leaves no hosts to patch. Lambda accepts an image of this size but ends each invocation after at most 30 minutes, so the connections would be cut. EKS on Fargate also has no nodes to patch but requires Kubernetes knowledge, and ECS on EC2 brings back instances to patch.',
      },
      {
        key: 'burst-processor',
        question:
          'An architect chooses the compute for the processor described below. The measure is the lowest cost that meets every requirement. Which option fits?',
        code: plain(`Component: receipt processor
- reads messages from an SQS queue; one message takes about 2 seconds
- bursts of 30,000 messages within minutes, then nothing for most of the night
- stateless; 512 MB of memory is enough
- team wants no scaling rules to tune`),
        correct: 'An AWS Lambda function with the queue as its event source',
        wrong: [
          'An Amazon ECS service on AWS Fargate that scales on queue depth, minimum one task',
          'An Auto Scaling group of EC2 instances that scales on queue depth, minimum one instance',
          'An AWS Batch job queue that submits one job for each message on the queue',
        ],
        why: 'Lambda polls the queue, raises its concurrency while a backlog exists and costs nothing when the queue is empty, with no scaling policy to maintain. The Fargate service is close, but it keeps at least one task running all night and needs a scaling rule on queue depth. Instances have the same idle cost and slower scaling, and Batch is built for long jobs: scheduling a container for each two-second message is mostly overhead.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-containers-serverless-recommend-stack',
    4,
    'Treat each layer separately (compute, storage, database) and match it to the requirement that concerns that layer.',
    [
      {
        key: 'document-portal',
        question:
          'A company designs a document portal from the requirements below. The measure is the least operational overhead. Which recommendations fit?',
        code: plain(`Requirements
- customers upload PDF files of up to 2 GB; files are kept for years and downloaded rarely
- an upload must be scanned once by a containerized tool; a scan takes about two hours
- customer records are relational and need transactions; traffic is light and irregular
- nobody on the team should patch servers or databases`),
        right: [
          'Storage: keep the PDF files as objects in Amazon S3',
          'Compute: run each scan as a task on AWS Fargate, started when a file arrives',
        ],
        wrong: [
          'Storage: keep the PDF files on an Amazon EBS volume attached to a file server',
          'Compute: run each scan in an AWS Lambda function with the maximum timeout',
          'Database: install PostgreSQL on an EC2 instance and schedule backups with cron',
          'Compute: run the scans on a fixed fleet of EC2 instances sized for the busiest day',
        ],
        why: 'Large files that are written once, kept for years and rarely read are objects, and S3 needs no capacity planning. A two-hour containerized scan is far beyond the maximum run time of a Lambda function but runs as a Fargate task with nothing to patch and no cost between scans. A volume behind a file server, a database installed on an instance and a fixed fleet all bring back servers to patch and capacity to plan.',
      },
      {
        key: 'event-platform',
        difficulty: 5,
        question:
          'An architect recommends technologies for a ticketing platform from the requirements below. The measure is the least operational overhead that still meets every requirement. Which recommendations fit?',
        code: plain(`Requirements
- seat inventory: relational, strict transactions; read load multiplies when a sale opens
- waiting room: every visitor's position is read each second; losing it on a rare
  failure is acceptable; answers must come in about a millisecond
- ticket PDFs: generated once, downloaded by customers worldwide over HTTPS
- order pipeline: payment, seat release on failure, email; a failed payment must
  undo the reservation; operations staff need to see where an order stopped`),
        right: [
          'Seat inventory: Amazon Aurora with Aurora Replicas for the read load',
          'Waiting room: Amazon ElastiCache as an in-memory store for the positions',
          'Order pipeline: an AWS Step Functions Standard workflow with a compensation step',
        ],
        wrong: [
          'Seat inventory: Amazon DynamoDB global tables that accept writes in several Regions',
          'Ticket PDFs: an Amazon EFS file system mounted by the web servers in one Region',
          'Order pipeline: Lambda functions that invoke each other and log their progress',
        ],
        why: 'Strict relational transactions with a read surge suit Aurora with replicas; millisecond reads of data that may be lost suit an in-memory store; a pipeline with compensation and a visible state per order is orchestration. Multi-Region writes that are reconciled afterwards are the wrong model for selling each seat once, a file system in one Region is not how files reach customers worldwide (objects behind a CDN are), and chained functions hide the state of an order.',
      },
    ],
  ),
];

// ---------------------------------------------------------------------------
// awsa-high-availability (2.2: Availability Zones and Regions, single points of
// failure, failover, Route 53, immutable infrastructure, proxies, quotas)
// ---------------------------------------------------------------------------

const highAvailability: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsa-high-availability-terms',
    1,
    'Think about what stops working when one thing fails, and about how far apart the copies of a system are.',
    [
      {
        key: 'single-point-of-failure',
        question:
          'A review report says that a component is a "single point of failure". Which description matches the term?',
        correct: 'A component with no redundant counterpart, whose failure stops the whole system',
        wrong: [
          'A component that fails more often than the other components of the system',
          'A component that was installed by hand instead of from a template',
          'A component that every request passes through, such as a load balancer',
        ],
        why: 'A single point of failure is defined by the absence of redundancy: when it fails, nothing takes over and the system is down. How often it fails or how it was installed does not matter. A managed load balancer sits in every request path but runs redundantly across Availability Zones, so being in the path is not what makes something a single point of failure.',
      },
      {
        key: 'availability-zone',
        question:
          'A design states that the application is "deployed across two Availability Zones". What does this protect against?',
        correct:
          'The failure of a data center: each Availability Zone is one or more separate data centers in the Region',
        wrong: [
          'The failure of a whole Region: each Availability Zone is located in a different Region',
          'A faulty software release: each Availability Zone runs a different version of the application',
          'A lost database table: each Availability Zone keeps an hourly backup of the other one',
        ],
        why: 'Availability Zones are physically separate groups of data centers inside one Region, with independent power and networking, so a design across two of them survives the loss of one site. They do not span Regions, so a Region-wide event needs a second Region. They are not versions of the software and not backups: a deleted table is deleted in every zone.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-high-availability-spof',
    2,
    'Walk the request path from the user to the data and ask at each hop: if this one thing fails, is there another that takes over?',
    [
      {
        key: 'one-instance',
        question:
          'A booking site runs as described below. The company wants it to survive the loss of an instance or of an Availability Zone without manual work. Which change removes the single point of failure?',
        code: plain(`Users --> Elastic IP address --> one EC2 instance (web server and application), AZ a
Data: Amazon DynamoDB table`),
        correct:
          'Run instances in an Auto Scaling group across two Availability Zones behind a load balancer',
        wrong: [
          'Move the instance to a larger type with more memory and faster network performance',
          'Create an hourly snapshot of the instance’s volume and keep the last 24 snapshots',
          'Attach a second Elastic IP address to the instance and add it to the DNS record',
        ],
        why: 'The single instance in a single Availability Zone is the weak point; several instances in two zones behind a load balancer keep serving when one instance or one zone is lost, and the Auto Scaling group replaces what failed. A larger instance is still one instance, snapshots help to rebuild but do not keep the site up, and two addresses on the same instance fail together.',
      },
      {
        key: 'database',
        difficulty: 3,
        question:
          'An architect reviews the design below for single points of failure. The requirement is that the loss of one Availability Zone must not stop the application. Which component violates the requirement?',
        code: plain(`Application Load Balancer: subnets in AZ a and AZ b
Web tier:  Auto Scaling group, min 4, spread over AZ a and AZ b
Database:  Amazon RDS for PostgreSQL, Single-AZ DB instance in AZ a, daily snapshots
Sessions:  Amazon DynamoDB table`),
        correct:
          'The database: one DB instance in one Availability Zone, with nothing to fail over to',
        wrong: [
          'The load balancer: one load balancer serves both Availability Zones',
          'The web tier: all instances belong to one Auto Scaling group',
          'The sessions: one DynamoDB table holds the sessions of all users',
        ],
        why: 'If AZ a is lost, the only DB instance is gone and restoring a snapshot takes time and loses recent data; a Multi-AZ deployment would fail over automatically. An Application Load Balancer runs nodes in each enabled zone, one Auto Scaling group can span zones and relaunch in the remaining one, and DynamoDB replicates a table across the Availability Zones of its Region.',
      },
      {
        key: 'nat-route',
        difficulty: 4,
        question:
          'Application instances in both private subnets call an external payment API. The route tables are shown below. The requirement is that the failure of either Availability Zone must not affect instances in the other. Which change meets it?',
        code: plain(`Route table rt-private-a  (subnet private-a, AZ a)
  10.20.0.0/16   local
  0.0.0.0/0      nat-0aa1   (NAT gateway in subnet public-a, AZ a)

Route table rt-private-b  (subnet private-b, AZ b)
  10.20.0.0/16   local
  0.0.0.0/0      nat-0aa1   (NAT gateway in subnet public-a, AZ a)`),
        correct:
          'Create a NAT gateway in a public subnet in AZ b and point the default route of `rt-private-b` to it',
        wrong: [
          'Point the default route of both route tables to the internet gateway of the VPC',
          'Associate both private subnets with `rt-private-a` so that only one route table exists',
          'Add a second `0.0.0.0/0` route to `nat-0aa1` in `rt-private-b` as a backup route',
        ],
        why: 'Both subnets send internet-bound traffic through one NAT gateway in AZ a, so losing AZ a cuts off the healthy instances in AZ b. A NAT gateway per zone, each used by the route table of its own zone, removes that dependency. A route to the internet gateway does not work for instances without public addresses and exposes the subnets, one shared route table keeps the same dependency, and a duplicate route to the same gateway adds nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-high-availability-rds-deployment',
    3,
    'Separate two needs: surviving a failure automatically, and serving more read queries. Then check which deployment gives which.',
    [
      {
        key: 'instance-deployment',
        question:
          'A payroll database on Amazon RDS for MySQL must fail over automatically, without losing committed transactions, if its instance or its Availability Zone fails. The workload is small and needs no extra read capacity. The company wants the lowest cost that meets this. Which deployment fits?',
        correct:
          'A Multi-AZ DB instance deployment: one synchronous standby in another Availability Zone',
        wrong: [
          'A Single-AZ DB instance with a read replica in another Availability Zone',
          'A Multi-AZ DB cluster deployment: a writer and two readable standby instances',
          'A Single-AZ DB instance with automated backups and a longer retention period',
        ],
        why: 'A Multi-AZ DB instance deployment keeps a synchronous standby in a second zone and fails over to it automatically; the standby serves no reads, which this workload does not need. A read replica is asynchronous and must be promoted by hand, the DB cluster deployment adds two readable instances the workload would pay for without using, and backups restore data but do not fail over.',
      },
      {
        key: 'cluster-deployment',
        difficulty: 4,
        question:
          'An order database on Amazon RDS for PostgreSQL must survive the loss of an Availability Zone with automatic failover. The team also wants to send read-only queries to the standby capacity instead of paying for instances that sit idle, and wants to stay on RDS for PostgreSQL. Which deployment fits?',
        correct:
          'A Multi-AZ DB cluster deployment: a writer and two readable instances in three Availability Zones',
        wrong: [
          'A Multi-AZ DB instance deployment, with read-only queries sent to the standby instance',
          'A Single-AZ DB instance with two read replicas that are promoted automatically on failure',
          'A Multi-AZ DB instance deployment in each of two Regions, with DNS failover between them',
        ],
        why: 'A Multi-AZ DB cluster has one writer and two reader instances in three zones; the readers are failover targets and also serve read traffic through a reader endpoint. The standby of a DB instance deployment cannot be read. Read replicas of a Single-AZ instance are not promoted automatically, and a second Region answers a requirement nobody stated at twice the cost.',
      },
      {
        key: 'replica-is-not-standby',
        question:
          'To make a Single-AZ RDS database highly available, a team added a read replica in another Availability Zone. When the primary’s host failed, the application stayed down until an engineer promoted the replica, and the last few transactions were missing. The team wants failover without manual steps and without losing committed data. Which change fits?',
        correct: 'Convert the database to a Multi-AZ deployment, which fails over automatically',
        wrong: [
          'Add a second read replica so that one of the two replicas takes over automatically',
          'Move the read replica into the same Availability Zone to shorten the replication lag',
          'Raise the backup retention period so that the missing transactions can be restored',
        ],
        why: 'Read replicas exist to scale reads: replication is asynchronous, so the latest changes may be missing, and promotion is a manual operation. A Multi-AZ deployment replicates to its standby before a commit is acknowledged and fails over by itself. More replicas behave the same way, a replica in the same zone fails with it, and backups do not contain transactions that were lost in flight.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-high-availability-aurora-failover',
    3,
    'One decision gives Aurora something to fail over to; the other makes sure the application follows the failover.',
    [
      {
        key: 'replica-and-endpoint',
        question:
          'An Amazon Aurora cluster has a single DB instance. After that instance failed last month, the database was unavailable for several minutes while a new instance was created, and afterwards the application still pointed at the old instance’s endpoint. Which design decisions shorten the outage and remove the manual step?',
        right: [
          'Add an Aurora Replica in a different Availability Zone as a failover target',
          'Connect the application for writes through the cluster endpoint',
        ],
        wrong: [
          'Connect the application for writes through the endpoint of the current instance',
          'Add an Aurora Replica in the same Availability Zone as the writer instance',
          'Increase the backup retention period of the cluster to the maximum',
          'Move the single DB instance to a larger instance class',
        ],
        why: 'With a replica available, Aurora promotes it, which is much faster than creating a new instance, and a replica in another zone also covers the loss of a zone. The cluster endpoint always points at the current writer, so the application follows the failover without a change. An instance endpoint stays with one instance, a replica in the same zone shares its fate, and backups or a larger class do not provide a failover target.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-high-availability-auto-scaling-health',
    3,
    'Ask what the Auto Scaling group looks at when it decides that an instance is healthy, and what the load balancer looks at.',
    [
      {
        key: 'elb-health-check',
        question:
          'Instances in an Auto Scaling group sit behind an Application Load Balancer. When the application process on an instance hangs, the load balancer stops sending it requests, but the instance stays in the group for days and capacity is reduced. The team wants such instances replaced automatically. Which change fits?',
        correct: 'Enable Elastic Load Balancing health checks for the Auto Scaling group',
        wrong: [
          'Enable detailed monitoring so that CPU metrics are reported every minute',
          'Enable termination protection on the instances in the Auto Scaling group',
          'Enable cross-zone load balancing so that requests reach the hung instance',
        ],
        why: 'By default the group judges health by the EC2 status checks, which pass as long as the machine runs, even when the application hangs. With load balancer health checks enabled, an instance that fails the target group’s check is marked unhealthy and replaced. More frequent CPU metrics do not define health, termination protection prevents replacement, and routing does not repair a hung process.',
      },
      {
        key: 'static-stability',
        difficulty: 5,
        question:
          'A service needs six instances to carry its peak load. The Region has three Availability Zones. After the loss of any one zone, the remaining instances must carry the peak immediately, without depending on new launches, which may be slow or fail during such an event. The company wants the lowest cost that meets this. Which design fits?',
        correct: 'Nine instances spread evenly over three Availability Zones',
        wrong: [
          'Twelve instances spread evenly over two Availability Zones',
          'Six instances spread evenly over three Availability Zones',
          'Eight instances spread evenly over two Availability Zones',
        ],
        why: 'With three zones of three instances, losing one zone leaves six, exactly the peak need, with no launch required. Two zones of six also leave six but cost twelve instances instead of nine. Six over three zones leaves four and eight over two leaves four; both depend on launching replacements at the moment when launches are least reliable, which the requirement rules out.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-high-availability-route53-policy',
    2,
    'Decide what the DNS answer should depend on: the health of a primary, the location of the user, or a percentage.',
    [
      {
        key: 'active-passive',
        question:
          'A website runs in one Region. A static "we will be back soon" page is hosted in another Region. DNS should answer with the website while it is healthy and with the static page when it is not, without anyone changing records. Which Amazon Route 53 configuration fits?',
        correct: 'Failover routing: a primary record with a health check and a secondary record',
        wrong: [
          'Weighted routing: two records with weights of 50 and 50 and no health checks',
          'Latency routing: two records, one for each Region, and no health checks',
          'Simple routing: one record that contains both addresses in its value',
        ],
        why: 'Failover routing is the active-passive policy: Route 53 answers with the primary record while its health check passes and with the secondary when it fails. Even weights would send half of the visitors to the maintenance page all the time, latency routing would send nearby users to it, and a simple record returns both values with no notion of health.',
      },
      {
        key: 'nearest-region',
        difficulty: 3,
        question:
          'An application runs actively in a European and an Asian Region behind a load balancer in each. Users should be sent to the Region that answers them fastest, and if one Region’s load balancer becomes unhealthy, its users should be sent to the other Region. Which Amazon Route 53 configuration fits?',
        correct: 'Latency routing records for both Regions, with health evaluation for each record',
        wrong: [
          'Failover routing with Europe as the primary and Asia as the secondary record',
          'Weighted routing with a weight of 50 for the record of each of the Regions',
          'Geolocation routing with one record for Europe and no default record',
        ],
        why: 'Latency routing answers with the Region that gives the user the lowest latency, and when a record is unhealthy Route 53 stops returning it, so users move to the remaining Region. Failover routing sends everyone to Europe while it is healthy, even weights ignore where the user is, and geolocation without a default record leaves users outside Europe with no answer.',
      },
      {
        key: 'gradual-shift',
        difficulty: 3,
        question:
          'A company has built a new version of its application stack beside the current one, each behind its own load balancer. It wants to send about 5 percent of users to the new stack, watch the error rate, and raise the share step by step, returning to 0 percent quickly if needed. Which Amazon Route 53 configuration fits?',
        correct:
          'Weighted routing: two records for the name, with weights that are adjusted over time',
        wrong: [
          'Failover routing: the new stack as primary record and the current one as secondary',
          'Latency routing: one record per stack, so that the faster stack receives the users',
          'Multivalue answer routing: both stacks returned, so that clients choose at random',
        ],
        why: 'Weighted routing splits DNS answers in the proportion of the record weights, so 95 and 5 sends about a twentieth of users to the new stack and the weights can be moved in steps or set to zero. Failover routing would send all users to the new stack at once, latency routing decides by network speed and not by a chosen share, and multivalue answers split roughly evenly.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-high-availability-global-accelerator',
    4,
    'Note the protocol, what the clients have stored about the service, and how quickly clients must follow a failover.',
    [
      {
        key: 'static-addresses',
        question:
          'A trading gateway uses a custom TCP protocol and runs behind Network Load Balancers in two Regions. Institutional clients allow-list the service by IP address in their firewalls, so the addresses must never change, and after a Regional failure clients must reach the other Region within seconds, regardless of DNS caching on their side. Which service fits?',
        correct: 'AWS Global Accelerator, with the two load balancers as endpoints',
        wrong: [
          'Amazon Route 53 failover routing, with a low TTL on the records',
          'Amazon CloudFront, with the two load balancers as an origin group',
          'An Elastic IP address that is remapped to the other Region on failure',
        ],
        why: 'Global Accelerator provides static anycast IP addresses that stay the same while it routes each connection over the AWS network to a healthy endpoint, so failover does not wait for DNS. With Route 53 the addresses change on failover and clients that cache answers keep the old ones, CloudFront is built for HTTP and HTTPS content, and an Elastic IP address belongs to one Region and cannot move to another.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-high-availability-multi-region-data',
    4,
    'Ask where writes must be accepted (one Region or several) and what shape the data has; then compare how each option replicates and fails over.',
    [
      {
        key: 'multi-active',
        question:
          'A mobile game stores player profiles as items looked up by player ID. Players are on three continents, and the application in each Region must read and write profiles locally with low latency. If one Region fails, the others must keep accepting writes with no promotion step. Which data store fits?',
        correct: 'Amazon DynamoDB global tables with a replica in each of the three Regions',
        wrong: [
          'Amazon Aurora Global Database with a secondary cluster in two of the Regions',
          'Amazon RDS for MySQL with a cross-Region read replica in two of the Regions',
          'Amazon ElastiCache with one cluster in each Region and no replication',
        ],
        why: 'Global tables are multi-active: every replica accepts reads and writes and changes are replicated to the others, so each Region works locally and the loss of one needs no promotion. An Aurora global database and cross-Region read replicas accept writes in one Region only, so two continents write remotely and a failure needs a promotion. Unconnected caches are neither durable nor a shared data set.',
      },
      {
        key: 'relational-global',
        difficulty: 5,
        question:
          'A booking system uses PostgreSQL with complex transactions; all writes come from one Region. Agents in Asia need fast read-only queries near them. If the primary Region is lost, another Region must take over writes within minutes, losing at most a few seconds of data, and replication must not take capacity from the writer. The measure is the least operational effort. Which design fits?',
        correct: 'Amazon Aurora Global Database with a secondary cluster in the Asian Region',
        wrong: [
          'Amazon RDS for PostgreSQL with a cross-Region read replica in the Asian Region',
          'Amazon RDS for PostgreSQL as a Multi-AZ DB cluster with two readable instances',
          'Amazon DynamoDB global tables with a replica in the Asian Region',
        ],
        why: 'An Aurora global database replicates at the storage layer on dedicated infrastructure, typically with a lag under a second, serves local reads from the secondary Region and offers a managed failover to it. A cross-Region read replica is nearly right, but it uses engine replication that loads the primary and its promotion is a slower manual procedure. A Multi-AZ DB cluster stays in one Region, and DynamoDB is not a relational engine.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-high-availability-rds-proxy',
    3,
    'Look at what sits between the application and the database: how many connections are opened, and what happens to them when the database fails over.',
    [
      {
        key: 'connection-storm',
        question:
          'Hundreds of concurrent AWS Lambda invocations each open their own connection to an Amazon RDS for MySQL database. During traffic peaks the database refuses new connections and requests fail, although its CPU is low. The functions’ query logic should stay as it is. Which change fits?',
        correct: 'Put Amazon RDS Proxy between the functions and the database to pool connections',
        wrong: [
          'Put an Amazon SQS queue between the functions and the database to pool connections',
          'Put a read replica behind the database and send every function’s writes to it',
          'Put the database on a larger instance class so that its CPU has more headroom',
        ],
        why: 'RDS Proxy keeps a pool of database connections and shares them among many client connections, so a burst of functions no longer exhausts the database’s connection limit. A queue does not speak the database protocol and would change the request flow, a replica cannot take writes, and CPU is not the constraint: the limit being hit is connections.',
      },
      {
        key: 'legacy-failover',
        difficulty: 4,
        question:
          'A vendor application that cannot be modified connects to a Multi-AZ RDS database. After each failover the database is back within about a minute, but the application keeps using stale connections and a cached address and stays broken for up to twenty minutes until it is restarted. Only the host name in its configuration file can be changed. Which design improves this?',
        correct:
          'Point the application at an Amazon RDS Proxy endpoint, which routes to the current primary',
        wrong: [
          'Point the application at the IP address of the primary to avoid DNS lookups',
          'Point the application at a read replica, which is unaffected by a failover',
          'Point the application at a second database that is restored from a snapshot',
        ],
        why: 'The proxy keeps accepting connections at the same address and directs them to the new primary, without depending on the client’s DNS cache, so the application sees a short pause instead of a broken state. A fixed IP address is wrong after every failover, a read replica is read-only, and a database restored from a snapshot holds old data and is no failover mechanism.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-high-availability-immutable',
    3,
    'Compare changing a running server with replacing it by a new one built from a known definition.',
    [
      {
        key: 'drift',
        question:
          'Administrators patch and reconfigure forty long-lived web servers by logging in to them. Over time the servers have drifted apart, a faulty patch last month could not be rolled back, and nobody can say exactly what is installed where. Which approach addresses these problems?',
        correct:
          'Immutable infrastructure: build a new machine image for each change and replace the instances',
        wrong: [
          'Mutable infrastructure: apply each patch to one server per day and observe the effect',
          'Larger instances: reduce the fleet to ten servers so that fewer need to be patched',
          'Longer lifetimes: protect the servers from termination so that settings are kept',
        ],
        why: 'With immutable infrastructure, servers are never changed in place: a change produces a new versioned image, new instances are launched from it and the old ones are retired, so every server is identical and a rollback is a return to the previous image. Patching more slowly or patching fewer servers keeps the drift, and protecting servers from termination makes them even more unique.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-high-availability-automation',
    4,
    'Ask which practices make the environment reproducible from a definition, so that a rebuilt copy is guaranteed to match.',
    [
      {
        key: 'integrity',
        question:
          'After an outage, a company found that its production environment could not be rebuilt quickly: instances had been configured by hand and nobody knew all the settings. The company wants every environment, including one in a second Region, to be reproducible and identical. Which automation strategies achieve this?',
        right: [
          'Define the infrastructure in AWS CloudFormation templates kept in version control',
          'Build golden machine images in a pipeline and launch every instance from them',
        ],
        wrong: [
          'Record every console change in a shared document that administrators follow',
          'Keep the existing instances running and copy their disks to the second Region nightly',
          'Give every administrator SSH access so that fixes can be applied on all servers at once',
          'Schedule a script on each instance that installs the newest packages every night',
        ],
        why: 'Templates describe the resources and their settings exactly, so the same stack can be created in any account or Region, and images built by a pipeline give every instance the same tested content. A document depends on people following it, copied disks reproduce the drift along with the data, shared SSH access is how the drift arose, and nightly unattended updates make each instance’s content depend on the day it last ran.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-high-availability-quotas',
    3,
    'Service quotas belong to an account in a Region. Compare what was raised where with where the capacity is needed during a failover.',
    [
      {
        key: 'standby-region',
        question:
          'In a failover exercise, the Auto Scaling group in the standby Region reached only a quarter of its desired capacity; the remaining launches failed with an error saying that a vCPU limit was exceeded. In the primary Region the same fleet has run for years. Which action prevents this in a real failover?',
        correct:
          'Request the same quota increases in the standby Region now, to match the primary Region',
        wrong: [
          'Request the quota increases from AWS Support at the moment a failover begins',
          'Copy the machine image to the standby Region again so that launches succeed',
          'Lower the health check grace period of the Auto Scaling group in the standby Region',
        ],
        why: 'Quotas apply per Region: an increase granted in the primary Region does not exist in the standby Region, which still has the default. A standby environment needs its quotas raised to production levels before the event, because an increase requested during an outage may arrive too late. The image and the grace period are unrelated to a vCPU limit.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-high-availability-legacy',
    3,
    'The application cannot be changed and supports one running copy. Ask what can be automated around it: its replacement and the survival of its data.',
    [
      {
        key: 'one-copy',
        question:
          'A legacy application supports only one running copy and stores its working files in a local directory. Its code cannot be changed. If its instance or its Availability Zone fails, it must be running again within about ten minutes without manual work and without losing the files. The company wants the lowest cost. Which design decisions meet the requirements?',
        right: [
          'Run the instance in an Auto Scaling group with a minimum and maximum of one, spanning two Availability Zones',
          'Keep the working files on an Amazon EFS file system that a replacement instance mounts at the same path',
        ],
        wrong: [
          'Run two instances of the application behind a load balancer in two Availability Zones',
          'Keep the working files on the instance’s EBS volume and create a snapshot every night',
          'Enable termination protection on the instance so that it cannot be removed',
          'Move the instance to a Dedicated Host so that it does not share hardware',
        ],
        why: 'An Auto Scaling group of exactly one keeps a single copy but relaunches it automatically, in the other zone if necessary, and a Regional file system is reachable from either zone, so the new instance finds the files. Two copies are not supported, a volume with default settings stays in the failed zone and a nightly snapshot loses a day, and neither termination protection nor a Dedicated Host recovers from a failure.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-high-availability-metrics',
    3,
    'Start from what the business promised its users and look for the measurement that is closest to what a user experiences.',
    [
      {
        key: 'success-rate',
        question:
          'A service level objective says: "99.9 percent of requests to the public API are answered successfully." The API runs behind an Application Load Balancer. Which measurement should the availability alarm be based on?',
        correct: 'The share of requests at the load balancer that end in an HTTP 5xx response',
        wrong: [
          'The average CPU utilization of the instances behind the load balancer',
          'The number of instances that are in service in the Auto Scaling group',
          'The amount of free storage space on the database of the application',
        ],
        why: 'The objective is expressed in successful requests, so the metric must count requests and their outcome; the load balancer sees every request and reports error responses against the total. CPU, instance count and free storage are causes that may or may not lead to failed requests: the API can fail with low CPU and can be healthy with high CPU.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-high-availability-metric-selection',
    4,
    'Translate each sentence of the requirement into something that can be measured at the point where users enter the system.',
    [
      {
        key: 'checkout-objective',
        question:
          'The business requirement for a checkout service reads: "Checkout must be available 99.95 percent of the time, and 99 percent of checkout requests must be answered within 800 milliseconds." Which metrics should the architect choose to show whether the requirement is met?',
        right: [
          'The ratio of failed requests to all requests, measured at the load balancer',
          'The 99th percentile of the response time, measured at the load balancer',
        ],
        wrong: [
          'The average response time over a day, measured at the load balancer',
          'The average CPU utilization of the checkout instances over five minutes',
          'The number of scale-out activities of the Auto Scaling group per day',
          'The network bytes received by the checkout instances per minute',
        ],
        why: 'Availability is the share of requests that succeed, and "99 percent within 800 milliseconds" is a percentile of response time; both are measured where user requests arrive. A daily average hides the slow tail that the requirement is about. CPU, scaling activity and network bytes describe resources and can look normal while users see errors.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-high-availability-tracing',
    2,
    'The question is which hop of a request is slow or failing, across several services. Which tool follows one request from end to end?',
    [
      {
        key: 'slow-hop',
        question:
          'A request to an order API passes through Amazon API Gateway, two Lambda functions, a DynamoDB table and an external payment service. Some requests take eight seconds, and the team cannot tell which part is slow. Which service shows the path of individual requests and the time spent in each component?',
        correct: 'AWS X-Ray, which records traces and draws a map of the services a request passes',
        wrong: [
          'AWS CloudTrail, which records the API calls that were made in the account',
          'AWS Config, which records the configuration history of the resources',
          'VPC Flow Logs, which record the IP traffic of the network interfaces',
        ],
        why: 'X-Ray collects trace data for requests as they travel through the components of an application and shows a service map and per-segment timings, which reveals the slow hop. CloudTrail is an audit log of management and data API calls, Config tracks how resource configurations change, and flow logs show network connections without any notion of a request.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-high-availability-purpose-built',
    2,
    'A self-built component on one server is both work to operate and a single point of failure. Is there a managed service whose whole job is that function?',
    [
      {
        key: 'spoken-status',
        question:
          'A telephone status line reads delivery updates to callers. The text is turned into audio by speech software on a single EC2 instance, and the line is silent whenever that instance fails. The company wants this function to be highly available without running speech servers in several Availability Zones. Which design fits?',
        correct: 'Call Amazon Polly, a managed text-to-speech service, to create the audio',
        wrong: [
          'Call Amazon Comprehend, a managed text analysis service, to create the audio',
          'Run the speech software on a larger instance with a second network interface',
          'Run the speech software on the same instance and snapshot its volume hourly',
        ],
        why: 'Polly is a managed service that converts text to speech through an API; AWS operates it redundantly, so the single instance and its upkeep disappear. Comprehend analyzes text for meaning and produces no audio. A larger instance is still one instance, and snapshots help to rebuild the server but do not keep the line speaking while it is down.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-high-availability-design',
    4,
    'Take the requirements one by one and find the decision that covers each; discard decisions that keep everything in one Availability Zone or need a person to act.',
    [
      {
        key: 'multi-az',
        question:
          'A company wants the application below to survive the loss of one Availability Zone without manual action and without losing committed database transactions. Which design decisions meet the requirements?',
        code: plain(`Current design (everything in AZ a)
  web/application: 2 EC2 instances, registered by hand with a load balancer
  database:        Amazon RDS for MySQL, Single-AZ DB instance
  uploads:         Amazon S3 bucket`),
        right: [
          'Run the instances in an Auto Scaling group across two Availability Zones behind the load balancer',
          'Convert the database to a Multi-AZ deployment with a standby in another Availability Zone',
        ],
        wrong: [
          'Add a read replica of the database in AZ a and promote it when the primary fails',
          'Add two more instances in AZ a so that the web tier has spare capacity',
          'Copy the S3 bucket to a second bucket in the same Region every hour',
          'Create a snapshot of the database every hour and restore it when needed',
        ],
        why: 'Instances in two zones behind a load balancer keep serving when one zone is lost, the Auto Scaling group restores capacity, and a Multi-AZ database fails over automatically to a synchronous standby. A replica in the same zone fails with it and needs manual promotion, more instances in AZ a share its fate, S3 already stores objects across zones, and restoring a snapshot is manual and loses up to an hour.',
      },
      {
        key: 'multi-region',
        difficulty: 5,
        question:
          'An architect designs an active-active deployment in two Regions from the requirements below. Which design decisions meet them?',
        code: plain(`Requirements
- users are served by the Region that answers them fastest
- an unhealthy Region stops receiving users automatically
- user profiles (items read and written by user ID) are written in both Regions
- inside each Region, the loss of one Availability Zone must not cause an outage`),
        right: [
          'Amazon Route 53 latency records for the two Regional load balancers, with health checks',
          'An Amazon DynamoDB global table with a replica in each of the two Regions',
          'In each Region, an Auto Scaling group across several Availability Zones behind a load balancer',
        ],
        wrong: [
          'An Amazon Aurora cluster in one Region with a cross-Region read replica in the other',
          'One Application Load Balancer with subnets in both Regions as the single entry point',
          'An Amazon Route 53 failover record with one Region as primary and the other as secondary',
        ],
        why: 'Latency records with health checks send each user to the fastest healthy Region; a global table accepts writes in both Regions; and a multi-AZ group behind a load balancer covers a zone failure inside each Region. A cross-Region read replica accepts writes in one Region only, a load balancer cannot span Regions, and failover routing is active-passive: it keeps the second Region idle.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-high-availability-zone-or-region',
    4,
    'Ask how large the failure is that the requirement names, and where the users are. A second Region costs much more than a second Availability Zone.',
    [
      {
        key: 'justify-region',
        question:
          'A company weighs a Multi-AZ design in one Region against a multi-Region design, which costs considerably more to build and run. Which requirements justify the multi-Region design?',
        right: [
          'A regulator requires the service to keep running if an entire Region becomes unavailable',
          'Customers on two continents must each be served from infrastructure close to them',
        ],
        wrong: [
          'The service must keep running when a single data center loses power',
          'The database must fail over automatically when its host fails',
          'Instances that fail a health check must be replaced without manual work',
        ],
        why: 'Only a failure the size of a Region, or users so far apart that one Region is too distant for some of them, needs a second Region. The loss of a data center is covered by a second Availability Zone, automatic database failover by a Multi-AZ deployment, and replacement of unhealthy instances by an Auto Scaling group; all three stay within one Region at far lower cost.',
      },
    ],
  ),
];

// ---------------------------------------------------------------------------
// awsa-disaster-recovery (2.2: DR strategies, RPO and RTO, backups, durability
// and replication)
// ---------------------------------------------------------------------------

const disasterRecovery: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsa-disaster-recovery-terms',
    1,
    'One objective looks backward from the disaster (how much data), the other looks forward (how much time).',
    [
      {
        key: 'rpo',
        question:
          'A recovery plan states: "RPO: 30 minutes." What does this recovery point objective mean?',
        correct: 'After a disaster, at most the last 30 minutes of data may be lost',
        wrong: [
          'After a disaster, the service must be running again within 30 minutes',
          'After a disaster, backups must be kept for at least another 30 minutes',
          'After a disaster, the failover must be tested within the next 30 minutes',
        ],
        why: 'The recovery point objective is the maximum acceptable amount of data loss, expressed as time: the recovered data may be at most that old. How long the service may be down is the recovery time objective. Neither says anything about how long backups are retained or when tests take place.',
      },
      {
        key: 'rto',
        question:
          'A recovery plan states: "RTO: 2 hours." What does this recovery time objective mean?',
        correct: 'The service must be restored within 2 hours of the disruption',
        wrong: [
          'The service may lose the data written in the last 2 hours',
          'The service must create a backup of its data every 2 hours',
          'The service must fail over to another Region every 2 hours',
        ],
        why: 'The recovery time objective is the maximum acceptable time between the disruption and the restoration of service. The acceptable data loss is the recovery point objective. A backup interval is a means of reaching a recovery point, not an objective, and nothing in an objective schedules failovers.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-disaster-recovery-objectives',
    2,
    'Sort each statement: is it about data that would be missing, or about time without service?',
    [
      {
        key: 'from-business',
        question:
          'The head of an online shop says: "If the worst happens, I can live with re-entering a quarter of an hour of orders by hand, but the shop has to take orders again within one hour." Which objectives does this statement define?',
        correct: 'RPO 15 minutes and RTO 1 hour',
        wrong: [
          'RPO 1 hour and RTO 15 minutes',
          'RPO 15 minutes and RTO 15 minutes',
          'RPO 1 hour and RTO 1 hour',
        ],
        why: 'Re-entering a quarter of an hour of orders is tolerated data loss, so the recovery point objective is 15 minutes; taking orders again within one hour is tolerated downtime, so the recovery time objective is 1 hour. The other answers swap the two or apply one number to both.',
      },
      {
        key: 'achieved',
        question:
          'A database is backed up once a day at 01:00, and restoring it into a new environment takes about 3 hours. The database is destroyed at 17:00. Which outcome does this design deliver in that case?',
        correct: 'About 16 hours of data are lost, and service returns after about 3 hours',
        wrong: [
          'About 3 hours of data are lost, and service returns after about 16 hours',
          'No data is lost, and service returns after about 3 hours',
          'About 24 hours of data are lost, and service returns at once',
        ],
        why: 'The newest backup is from 01:00, so everything written between 01:00 and 17:00 is gone: a recovery point 16 hours back. Recovery takes as long as the restore, about 3 hours. With daily backups the loss can reach almost 24 hours in the worst case, and a restore is never immediate.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-disaster-recovery-strategy-recognition',
    2,
    'Look at what is already running in the recovery Region before the disaster: nothing, only the data layer, a small working copy, or everything.',
    [
      {
        key: 'warm-standby',
        question:
          'A company keeps a complete but scaled-down copy of its application running in a second Region: a database that is continuously replicated and a small fleet of application servers that could serve requests right now. In a disaster the fleet is scaled up and traffic is redirected. Which disaster recovery strategy is this?',
        correct: 'Warm standby',
        wrong: ['Pilot light', 'Backup and restore', 'Multi-site active-active'],
        why: 'Warm standby is a fully functional, smaller copy that is always running and only has to be scaled up. In a pilot light design the data is replicated but application servers are not running and must be started first. Backup and restore keeps only backups in the second Region, and in an active-active design both Regions serve users all the time.',
      },
      {
        key: 'pilot-light',
        question:
          'A company replicates its database continuously to a second Region and keeps machine images and templates there, but no application servers are running in that Region. In a disaster the servers are created from the templates and traffic is redirected. Which disaster recovery strategy is this?',
        correct: 'Pilot light',
        wrong: ['Warm standby', 'Backup and restore', 'Multi-site active-active'],
        why: 'In a pilot light design the core, above all the live replicated data, is always on, while the application servers are switched off or not deployed until they are needed. Warm standby would already have a small fleet serving. Backup and restore would have no live database, only backups to restore, and active-active serves from both Regions.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-disaster-recovery-strategy-selection',
    3,
    'Find the cheapest strategy whose recovery point and recovery time are both within the objectives; anything faster costs more than necessary.',
    [
      {
        key: 'relaxed',
        question:
          'An internal reporting system has the objectives below for the loss of its Region. The company wants the lowest-cost disaster recovery strategy that meets both. Which strategy fits?',
        code: plain(`RPO: 24 hours
RTO: 48 hours`),
        correct: 'Backup and restore: copy backups to another Region and rebuild there when needed',
        wrong: [
          'Pilot light: replicate the database continuously and keep the servers switched off',
          'Warm standby: run a scaled-down copy of the whole system in another Region',
          'Multi-site active-active: serve users from two Regions at all times',
        ],
        why: 'Daily backups in another Region meet a 24-hour recovery point, and two days is enough to create the infrastructure from templates and restore the data, so the cheapest strategy suffices. The other three also meet the objectives but keep replication, servers or a whole second site running, which is cost without a requirement behind it.',
      },
      {
        key: 'moderate',
        question:
          'An order system has the objectives below for the loss of its Region. Nothing needs to serve requests in the recovery Region before a disaster. The company wants the lowest-cost disaster recovery strategy that meets both objectives. Which strategy fits?',
        code: plain(`RPO: 5 minutes
RTO: 1 hour`),
        correct: 'Pilot light: replicate the data continuously and start the servers at failover',
        wrong: [
          'Backup and restore: copy hourly backups to another Region and rebuild there',
          'Warm standby: run a scaled-down copy of the whole system in another Region',
          'Multi-site active-active: serve users from two Regions at all times',
        ],
        why: 'A five-minute recovery point needs continuous replication, which backups taken every hour cannot give, and an hour is enough to start servers from prepared images and templates. That is pilot light. Warm standby and active-active meet the objectives as well but pay for servers that run all the time, which the stated objectives do not require.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-disaster-recovery-strategy-tight',
    4,
    'When the recovery time shrinks to minutes, ask what must already be running, and whether users may be served from more than one Region at once.',
    [
      {
        key: 'serve-immediately',
        question:
          'A payment API has an RPO of 1 minute and an RTO of 10 minutes for the loss of its Region. During a recovery it may run at reduced capacity for a short time, but it must be able to accept requests as soon as traffic is redirected. Users are in one country. The company wants the lowest cost that meets this. Which strategy fits?',
        correct:
          'Warm standby: a small running copy in another Region that is scaled up at failover',
        wrong: [
          'Pilot light: replicated data, with application servers created at failover',
          'Multi-site active-active: full capacity serving users in two Regions',
          'Backup and restore: backups every minute, restored at failover',
        ],
        why: 'Ten minutes with requests accepted at once requires an application that is already running in the recovery Region; a scaled-down copy does that and grows afterwards. A pilot light must first create and start servers, which risks the ten minutes and cannot serve immediately. Active-active meets the objectives at roughly double the running cost with no need for it, and restoring from backups takes far longer.',
      },
      {
        key: 'near-zero',
        question:
          'A global trading platform must have no noticeable downtime and lose practically no data if a Region fails. Its users are spread over three continents and should always be served from a nearby Region. Cost is secondary to these requirements. Which strategy fits?',
        correct: 'Multi-site active-active: the workload serves users from several Regions at once',
        wrong: [
          'Warm standby: a scaled-down copy in one other Region, scaled up at failover',
          'Pilot light: replicated data in one other Region, servers started at failover',
          'Backup and restore: backups copied to two other Regions every five minutes',
        ],
        why: 'When every Region already serves traffic, the loss of one means its users are routed to the others: there is no failover to wait for, and serving each continent locally is part of the design. Warm standby and pilot light both have a recovery period, and both leave distant users on one active Region. Backups, however frequent, must be restored before anything runs.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-disaster-recovery-strategy-cost-table',
    5,
    'Strike out every row that misses either objective, then take the cheapest row that is left.',
    [
      {
        key: 'four-options',
        question:
          'A workload has an RPO of 15 minutes and an RTO of 1 hour. An architect has measured four candidate designs in recovery exercises; the costs are illustrative multiples of the cheapest design. Which design should be chosen?',
        code: plain(`Design  What exists in the recovery Region                 Recovery point  Recovery time  Cost
A       nightly backup copies; templates                   up to 24 h      8 h            1x
B       continuous database replication; servers off       1 min           40 min         3x
C       continuous replication; small fleet running        1 min           10 min         6x
D       full fleet serving users in both Regions           about 0         about 0        14x`),
        correct: 'Design B',
        wrong: ['Design A', 'Design C', 'Design D'],
        why: 'A misses both objectives: up to a day of data and eight hours of downtime. B, C and D all meet 15 minutes and 1 hour; B does so at the lowest cost, so the extra spend on C and D buys speed that the business has not asked for. If the objective were ten minutes, C would be the answer, which is why the objectives must be fixed before the design.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-disaster-recovery-aws-backup',
    3,
    'Many resource types, one policy, copies in another Region: look for the service that manages backups centrally instead of one mechanism per service.',
    [
      {
        key: 'central-policy',
        question:
          'A company has EBS volumes, RDS databases, DynamoDB tables and EFS file systems. Each team has scripted its own backups, and an audit found gaps. The company wants one place that defines schedule and retention for all of them and keeps a copy of every backup in a second Region, with the least custom code. Which design fits?',
        correct: 'AWS Backup: backup plans that include a copy to a vault in the second Region',
        wrong: [
          'Amazon S3 Cross-Region Replication: a rule that replicates each resource to a bucket',
          'AWS Elastic Disaster Recovery: continuous replication of each of the resources',
          'A Lambda function for each team that calls the snapshot API of its own service',
        ],
        why: 'AWS Backup centralizes backups across services: a plan sets schedule, retention and copies to another Region, and resources are assigned to it. S3 replication copies objects between buckets and does not back up databases or volumes, Elastic Disaster Recovery replicates servers and is not a backup policy for managed databases and file systems, and per-team functions are the custom code that produced the gaps.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-disaster-recovery-backup-protection',
    4,
    'Assume the attacker holds administrator credentials of the production account. Which copies are still out of reach?',
    [
      {
        key: 'compromised-account',
        question:
          'A security review asks what happens if an attacker gains administrator access to the production account and tries to delete the data and every backup. The backups are taken with AWS Backup into a vault in that account. Which measures keep recoverable backups out of the attacker’s reach?',
        right: [
          'Copy the backups to a vault in a separate AWS account that production administrators cannot access',
          'Apply AWS Backup Vault Lock so that backups cannot be deleted before their retention ends',
        ],
        wrong: [
          'Copy the backups to a second vault in the production account in the same Region',
          'Increase the backup frequency of every backup plan from daily to hourly',
          'Enable Multi-AZ on the databases so that the standby keeps a second copy',
          'Tag the backup vault so that deletions appear in the cost allocation report',
        ],
        why: 'A copy in another account is outside the reach of credentials from the production account, and a vault lock makes recovery points undeletable for their retention period, even by administrators. A second vault in the same account falls to the same credentials, more frequent backups are deleted just as easily, a standby replicates deletions, and tags protect nothing.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-disaster-recovery-s3-replication',
    3,
    'Replication between buckets is a configuration on the buckets themselves. What does it need to be turned on, and where must the second bucket be?',
    [
      {
        key: 'crr-setup',
        question:
          'Contract documents are stored in an Amazon S3 bucket in one Region. A disaster recovery requirement says that every new document must also exist in another Region shortly after it is uploaded, without any application change. Which configuration steps achieve this?',
        right: [
          'Enable versioning on the source bucket and on a destination bucket in the other Region',
          'Add a replication rule on the source bucket that names the destination bucket',
        ],
        wrong: [
          'Move the documents to the S3 Standard-IA storage class to add a second Region',
          'Enable S3 Transfer Acceleration on the source bucket to copy uploads elsewhere',
          'Create an Amazon CloudFront distribution with the source bucket as its origin',
        ],
        why: 'Cross-Region Replication copies new objects asynchronously to a bucket in another Region; it requires versioning on both buckets and a replication rule on the source. A storage class changes cost and retrieval characteristics within one Region, Transfer Acceleration speeds up uploads into one bucket, and CloudFront caches copies for delivery, which is not a durable second copy.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-disaster-recovery-existing-objects',
    4,
    'Ask what a replication rule acts on: everything in the bucket, or what arrives after the rule exists.',
    [
      {
        key: 'older-objects',
        question:
          'A bucket holds eight years of medical images. Last week the team enabled Cross-Region Replication to a bucket in a recovery Region. A check shows that the destination contains only the images uploaded since then. The requirement is that all images exist in both Regions. Which action completes the design with the least effort?',
        correct:
          'Run S3 Batch Replication to replicate the objects that existed before the rule was created',
        wrong: [
          'Wait: replication works through the older objects in the background over the coming weeks',
          'Disable and re-enable versioning on the source bucket to start replication from the beginning',
          'Delete the replication rule and create it again with a priority higher than before',
        ],
        why: 'A replication rule applies to objects written after it is in place; objects that were already in the bucket are not picked up on their own. S3 Batch Replication is the managed way to replicate those existing objects. Waiting changes nothing, versioning cannot be switched off once enabled (only suspended) and does not restart replication, and recreating the rule again covers only new objects.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-disaster-recovery-replication-is-not-backup',
    4,
    'Follow the unwanted change through the system: where has it arrived by the time someone notices?',
    [
      {
        key: 'corruption',
        question:
          'A faulty release overwrote customer addresses at 10:02; the error was noticed at 11:30. The database is Amazon RDS for PostgreSQL with a Multi-AZ standby, a cross-Region read replica, and automated backups with a seven-day retention. The goal is to get the addresses back as they were just before the release. Which recovery fits?',
        correct:
          'Restore the database to 10:01 with point-in-time recovery and take the addresses from the restored copy',
        wrong: [
          'Fail over to the Multi-AZ standby, which holds the data from before the release',
          'Promote the cross-Region read replica, which holds the data from before the release',
          'Reboot the primary instance so that the changes of the release are rolled back',
        ],
        why: 'Replication copies every change, wanted or not: the standby and the replica received the overwritten addresses moments after the primary. Only a backup can return to an earlier moment, and automated backups allow a restore to a chosen time, creating a new DB instance with the data as of 10:01. A reboot does not undo committed transactions.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-disaster-recovery-rds-region',
    3,
    'Match the recovery point to the mechanism: a live replica is seconds behind and costs an instance; a copied backup is hours behind and costs storage.',
    [
      {
        key: 'low-rpo',
        question:
          'An Amazon RDS for MySQL database must be recoverable in another Region with at most a few minutes of data loss, and the database there must be usable within about half an hour. Which design meets these objectives?',
        correct:
          'A cross-Region read replica that is promoted to a standalone database in a disaster',
        wrong: [
          'A Multi-AZ DB instance deployment with the standby in a second Availability Zone',
          'A daily snapshot that is copied to the other Region and restored in a disaster',
          'A larger DB instance class in the primary Region with more storage',
        ],
        why: 'A read replica in another Region is continuously updated by asynchronous replication, so it is normally seconds behind, and promoting it yields a writable database within minutes. Multi-AZ protects against the loss of a zone, not of the Region. A daily snapshot can be a day old and must first be restored, and instance size does nothing for a Regional disaster.',
      },
      {
        key: 'lowest-cost',
        difficulty: 4,
        question:
          'An archive database on Amazon RDS has an RPO of 24 hours and an RTO of 12 hours for the loss of its Region. The company wants the lowest ongoing cost that meets these objectives. Which design fits?',
        correct:
          'Copy the database’s daily backups to the recovery Region and restore from them in a disaster',
        wrong: [
          'Keep a cross-Region read replica running and promote it in a disaster',
          'Keep a second, empty DB instance running in the recovery Region for restores',
          'Keep the backups in the primary Region and raise the retention to 35 days',
        ],
        why: 'A day of acceptable data loss and half a day to recover are met by a daily backup copy in the other Region, which costs only storage. A running replica meets far tighter objectives than required and is billed as an instance all year, an idle instance is cost without benefit because a restore creates its own instance, and backups that stay in the primary Region are lost with it.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-disaster-recovery-point-in-time',
    3,
    'The data was fine a short while ago and the database itself is healthy. Which feature can return to a moment in the past?',
    [
      {
        key: 'dropped-table',
        question:
          'Twenty minutes ago an administrator dropped a table in an Amazon RDS database by mistake. The database has a Multi-AZ standby, a read replica and automated backups; last night’s manual snapshot also exists. The company wants the table back with the least data loss. Which approach fits?',
        correct:
          'Restore to a point in time just before the mistake, which creates a new DB instance to copy the table from',
        wrong: [
          'Fail over to the Multi-AZ standby and continue to work on the standby instance',
          'Promote the read replica and continue to work on the promoted instance',
          'Restore last night’s manual snapshot and copy the table from that instance',
        ],
        why: 'Automated backups allow a restore to a specific time, here a moment before the table was dropped, and the restore produces a separate DB instance from which the table can be copied back. The standby and the replica have replicated the drop. The nightly snapshot would also bring the table back, but without everything written to it since last night.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-disaster-recovery-elastic-disaster-recovery',
    2,
    'The workload is servers, not managed services, and nobody wants to pay for a duplicate set of running servers.',
    [
      {
        key: 'on-premises-servers',
        question:
          'A company runs 60 physical and virtual servers in its own data center, including self-managed databases. It wants AWS as its disaster recovery site with a recovery point of seconds and a recovery time of minutes, but without paying for 60 duplicate servers that run all year. Which service fits?',
        correct:
          'AWS Elastic Disaster Recovery, which replicates the servers continuously and launches them on demand',
        wrong: [
          'AWS Backup, which stores a backup of each server once a day and restores it on demand',
          'Amazon S3 Cross-Region Replication, which copies the servers’ files to another Region',
          'AWS Transfer Family, which uploads the servers’ disks to Amazon S3 over SFTP each night',
        ],
        why: 'Elastic Disaster Recovery continuously replicates the disks of source servers at block level into a low-cost staging area in AWS and launches full recovery instances only for a drill or a disaster. Daily backups cannot reach a recovery point of seconds, S3 replication works between buckets and not from servers, and nightly file uploads are neither continuous nor bootable.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-disaster-recovery-standby-readiness',
    4,
    'In a pilot light design the servers are created at failover. Ask what could stop them from being created quickly, and prepare exactly that.',
    [
      {
        key: 'pilot-light-readiness',
        question:
          'A pilot light design must reach an RTO of 45 minutes: the database is replicated to the recovery Region, and 200 application instances are created there at failover. Which preparations in the recovery Region are needed for the application tier to come up in time?',
        right: [
          'Raise the service quotas, such as the vCPU limit for instances, to production levels in advance',
          'Keep current machine images and infrastructure templates available in the recovery Region',
        ],
        wrong: [
          'Keep all 200 application instances running in the recovery Region at all times',
          'Keep a runbook of console steps that an engineer follows to create each instance',
          'Keep the machine images only in the primary Region and copy them at failover',
          'Keep the quotas at their defaults and request increases when the failover starts',
        ],
        why: 'Launching 200 instances fails if the Region’s quotas are still at their defaults, and it is slow or impossible if images and templates have to be fetched from a Region that is down. Running the full fleet all the time is a different, far costlier strategy, manual console work for 200 instances will not finish in 45 minutes, and quota increases requested during a disaster may come too late.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-disaster-recovery-testing',
    3,
    'A plan is a claim about the future. Ask which activities produce evidence that the claim is true.',
    [
      {
        key: 'confidence',
        question:
          'A company has a written disaster recovery plan with an RTO of 2 hours, but it has never been carried out. Management asks how it can be confident that the objective will be met. Which practices provide that confidence?',
        right: [
          'Carry out a full recovery exercise regularly and measure how long it actually takes',
          'Restore backups to a test environment on a schedule and check that the data is usable',
        ],
        wrong: [
          'Review the written plan once a year and have every team lead sign it',
          'Check each morning that the nightly backup jobs reported success',
          'Add a second copy of the written plan to a bucket in another Region',
        ],
        why: 'Only an exercise that performs the recovery shows whether the steps work and how long they take, and only a restore proves that a backup can be turned back into working data. A signed document proves agreement, not ability. A successful backup job says a backup was written, not that it restores, and a copy of the plan protects the paper, not the service.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-disaster-recovery-durability',
    3,
    'For each store ask where its copies physically are: on one host, in one Availability Zone, or across several zones of the Region.',
    [
      {
        key: 'zone-loss',
        question:
          'An architect lists where a workload keeps data and asks which of it would survive the permanent loss of one Availability Zone without any additional configuration. Which stores keep the data in that case?',
        right: [
          'Objects in an Amazon S3 bucket in the S3 Standard storage class',
          'Items in an Amazon DynamoDB table',
        ],
        wrong: [
          'Files on an Amazon EBS volume with default settings and no snapshots',
          'Files on the instance store volume of an EC2 instance',
          'Rows in an Amazon RDS Single-AZ DB instance with backups turned off',
        ],
        why: 'S3 Standard and DynamoDB store data redundantly across several Availability Zones of the Region, so losing one zone loses no data. An EBS volume is by default stored in a single zone, instance store data lives on one physical host, and a Single-AZ database without backups exists in one zone only; each of these needs snapshots, backups or a second zone to be durable against that event.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-disaster-recovery-region-durability',
    2,
    'High durability inside a Region and survival of the Region itself are two separate questions.',
    [
      {
        key: 's3-region',
        question:
          'A team argues: "Our documents are in Amazon S3 Standard, which is designed for extremely high durability, so we need nothing more for disaster recovery." The requirement is that the documents remain available if the entire Region is unavailable. Which response is correct?',
        correct:
          'The bucket lives in one Region; replicate the objects to a bucket in another Region',
        wrong: [
          'The bucket spans all Regions; no further action is needed for this requirement',
          'The bucket lives in one Availability Zone; enable Multi-AZ on the bucket',
          'The bucket spans two Regions; add a third Region for this requirement',
        ],
        why: 'S3 Standard protects against the loss of devices and of an Availability Zone by keeping copies across zones, but a bucket belongs to one Region. To remain available through a Regional outage, the objects must also exist in another Region, which Cross-Region Replication provides. Buckets do not span Regions by themselves, and there is no Multi-AZ switch on a bucket.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-disaster-recovery-failover-initiation',
    5,
    'Two things are being decided: who starts the failover (a health check or a person), and whether the mechanism still works while the primary Region is impaired.',
    [
      {
        key: 'deliberate-switch',
        question:
          'A bank runs a warm standby in a second Region. A failover costs some data and some availability, so the bank wants it to start only on a decision by the incident manager, never on a health check alone. Once decided, it must be a single scripted action that does not depend on changing DNS configuration through a control plane that may be impaired. Which traffic-switching design fits?',
        correct:
          'Routing controls in Amazon Application Recovery Controller that the script switches over',
        wrong: [
          'Route 53 failover records with a health check on the primary Region’s endpoint',
          'Route 53 weighted records whose weights an engineer edits to 0 and 100',
          'Route 53 simple records with a short TTL that an engineer points at the standby',
        ],
        why: 'Routing controls act as on/off switches for traffic that a person or script operates through a highly available data plane, which gives a deliberate, one-step failover. Failover records with a health check are almost right, but they switch automatically, including on a false alarm. Editing weights or records is manual as required, but both are changes to DNS configuration through the control plane, the dependency the bank wants to avoid.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-disaster-recovery-design',
    4,
    'Fix the strategy from the objectives first, then pick only the building blocks that strategy needs.',
    [
      {
        key: 'backup-restore-design',
        question:
          'A workload on EC2 instances with an Amazon RDS database must be recoverable in another Region with an RPO of 24 hours and an RTO of 8 hours. The company wants the lowest cost. Which design decisions fit?',
        right: [
          'Copy the daily backups of the database to the recovery Region with AWS Backup',
          'Keep machine images and CloudFormation templates ready so the environment can be created there',
        ],
        wrong: [
          'Run a scaled-down fleet of application instances in the recovery Region',
          'Keep a cross-Region read replica of the database running in the recovery Region',
          'Keep all backups in the primary Region with the longest possible retention',
          'Document the console steps to rebuild the environment by hand in the recovery Region',
        ],
        why: 'The objectives allow backup and restore: a daily backup copy in the other Region meets 24 hours, and templates with prepared images recreate the environment well within 8 hours. A running fleet or replica buys recovery speed nobody asked for, backups that stay in the primary Region are lost with it, and rebuilding by hand is slow, error-prone and unlikely to fit the recovery time.',
      },
      {
        key: 'warm-standby-design',
        difficulty: 5,
        question:
          'An architect designs disaster recovery for the workload below. The measure is the lowest cost that meets every requirement. Which design decisions fit?',
        code: plain(`Workload: web application on EC2 (Auto Scaling group), Amazon Aurora, one Region
Requirements for the loss of the Region
- RPO 1 minute, RTO 15 minutes
- the recovery Region must answer requests as soon as traffic arrives, at reduced capacity
- traffic must be redirected automatically when the primary Region is unhealthy
- within 30 minutes the recovery Region must carry the full production load`),
        right: [
          'An Aurora global database with a secondary cluster in the recovery Region',
          'A small running Auto Scaling group in the recovery Region, with quotas raised to production levels',
          'Route 53 failover records with a health check on the primary Region’s endpoint',
        ],
        wrong: [
          'A full-size fleet in the recovery Region that serves half of the users at all times',
          'Templates for the application tier that are deployed in the recovery Region at failover',
          'Hourly Aurora snapshots that are copied to the recovery Region and restored at failover',
        ],
        why: 'The requirements describe a warm standby: continuously replicated data, a small fleet that already runs and can grow to full size (which needs the quotas in place), and automatic redirection by health check. A full-size active fleet also meets them at much higher cost. Deploying the application tier only at failover is a pilot light and cannot answer at once, and hourly snapshots miss a one-minute recovery point.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-disaster-recovery-backup-frequency',
    3,
    'The oldest that recovered data can be is the time since the last backup. Compare that with the objective.',
    [
      {
        key: 'interval',
        question:
          'A file system is backed up once a day at midnight. The business now sets an RPO of 1 hour for it and an RTO of 6 hours, and asks whether the current backups are sufficient. Restores have been tested and take 2 hours. Which assessment is correct?',
        correct:
          'The recovery time is met, but the recovery point is not: backups must run at least hourly',
        wrong: [
          'Both objectives are met, because a tested restore takes only 2 hours',
          'The recovery point is met, but the recovery time is not: restores must be faster',
          'Neither objective is met, because daily backups cannot be restored in 6 hours',
        ],
        why: 'A restore of 2 hours is within the 6-hour recovery time. The recovery point depends on the backup interval: with one backup a day, up to 24 hours of changes can be lost, far more than 1 hour, so the interval must shrink to an hour or less (or replication must be added). The restore duration says nothing about how old the restored data is.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const resilienceQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awsa-loose-coupling': looseCoupling,
  'awsa-scaling-design': scalingDesign,
  'awsa-containers-serverless': containersServerless,
  'awsa-high-availability': highAvailability,
  'awsa-disaster-recovery': disasterRecovery,
};
