import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from '../engineering/builders';

/*
 * Asynchronous messaging: why go async, queues, pub/sub and log-based event
 * streams, delivery guarantees and idempotent consumers, ordering and
 * partition keys, acknowledgements, retries, dead-letter queues, consumer lag,
 * feeds, event sourcing and CQRS, webhooks, delayed jobs and large payloads.
 * Reviewed by hand.
 */

export const messagingFamilies: readonly QuestionSource[] = [
  // ------------------------------------------------------------ Basics
  ...scenarioFamily(
    'sd-msg-basics',
    2,
    'A message broker lets the sender finish without waiting for the receiver, at the cost of the work happening later.',
    [
      {
        key: 'why-async',
        difficulty: 1,
        question:
          'When a user signs up, the API calls an email provider to send a welcome email before responding. The provider sometimes takes 8 seconds, and when it is down, sign-ups fail. What is the best change?',
        correct:
          'Save the account, put a "send welcome email" message on a queue, and respond; a worker sends the email from the queue',
        wrong: [
          'Raise the API timeout to 30 seconds so slow emails still succeed',
          'Retry the email provider in a loop until it answers, then respond',
          'Send the email from the browser after sign-up completes',
        ],
        why: 'The user does not need to wait for the email, so it should not be on the request path. A queue decouples sign-up from the provider: sign-ups stay fast and keep working during a provider outage, and the email is sent when the provider recovers. Longer timeouts and retry loops keep the user waiting on a dependency they do not care about.',
      },
      {
        key: 'queue-vs-pubsub',
        difficulty: 1,
        question:
          'When an order is placed, the billing, shipping and analytics services must each receive the event and process it independently. Which messaging model fits?',
        correct: 'Publish/subscribe: one topic, with a separate subscription for each service',
        wrong: [
          'One queue shared by all three services, so the first one to read a message processes it',
          'Three synchronous HTTP calls from the order service, one after another',
          'A single worker that reads the queue and runs all three services’ logic',
        ],
        why: 'With pub/sub every subscription gets its own copy of each message, so each service processes every order at its own pace. On a single shared queue each message goes to only one consumer, so a given order would reach billing or shipping, not both. Synchronous calls and a single combined worker couple the services back together.',
      },
      {
        key: 'competing-consumers',
        question:
          'Three identical workers read from the same queue. A message arrives. Which worker processes it?',
        correct:
          'Exactly one of them: the first to receive it, while the message is hidden from the others',
        wrong: [
          'All three, each processing its own copy',
          'Always the first worker started, while the other two stand by in case it fails',
          'None until all three workers acknowledge that they are ready',
        ],
        why: 'This is the competing consumers pattern: workers on one queue share the messages between them, which is how a queue spreads work and scales by adding workers. Every consumer getting a copy is pub/sub. Brokers do not keep idle standbys; all workers receive messages in parallel.',
      },
      {
        key: 'load-leveling',
        question:
          'Uploads arrive in bursts of up to 3,000 per second for a few minutes, then drop to about 100 per second. The image processing service can handle 400 per second. What does putting a queue between them achieve?',
        correct:
          'The queue absorbs the bursts and workers drain it at their own rate, so nothing is rejected, at the cost of results arriving later during a burst',
        wrong: [
          'The image processing service becomes able to handle 3,000 per second',
          'Results are always ready within the same time as before, but with fewer servers',
          'Nothing: a queue only helps when producers and consumers run at the same rate',
        ],
        why: 'Queue-based load leveling sizes the consumers for the average load rather than the peak. During a burst the backlog grows, and it shrinks again in the quiet period. The consumers are not faster; the work is spread over time, which adds delay. It only works if the average rate stays below what the consumers can handle.',
      },
    ],
  ),
  ...selectFamily(
    'sd-msg-async-select',
    3,
    'Move work to a queue when the user does not need its result to continue; keep it synchronous when they do.',
    [
      {
        key: 'candidates',
        question: 'Which tasks are good candidates to move off the request path onto a queue?',
        right: [
          'Transcoding a video after it has been uploaded',
          'Generating thumbnails for newly uploaded photos',
          'Sending the receipt email after an order is confirmed',
        ],
        wrong: [
          'Checking a password when the user signs in',
          'Returning the search results the user is waiting for',
        ],
        why: 'Transcoding, thumbnails and emails are slow or depend on other systems, and the user can continue before they finish, so they suit background workers. Sign-in and search are the answer the user is waiting for: putting them on a queue only adds delay and complexity, because the request must wait for the result anyway.',
      },
    ],
  ),

  // ----------------------------------------------- Delivery guarantees
  ...scenarioFamily(
    'sd-msg-delivery',
    3,
    'A message is redelivered unless the broker hears it was handled, so whether you acknowledge before or after the work decides what a crash costs.',
    [
      {
        key: 'duplicate-charge',
        question:
          'A worker receives "charge order 812", charges the card, then crashes before acknowledging the message. The broker delivers the message again and the customer is charged twice. What is the right fix?',
        correct:
          'Make the consumer idempotent: record the processed message or order id (or pass an idempotency key to the payment provider) and skip work that was already done',
        wrong: [
          'Acknowledge the message before charging the card',
          'Turn off redelivery on the queue',
          'Add more workers so crashes affect fewer messages',
        ],
        why: 'At-least-once delivery means a message can arrive more than once, typically after a crash between doing the work and acknowledging it. Since duplicates cannot be prevented, the consumer must make them harmless. Acknowledging first or disabling redelivery trades duplicates for lost charges, which is at-most-once delivery.',
      },
      {
        key: 'visibility-timeout',
        question:
          'Workers read from an Amazon SQS queue whose visibility timeout is 30 seconds. Each report takes about 2 minutes to generate, and many reports are generated two or three times. Why?',
        correct:
          'The message becomes visible again after 30 seconds while the first worker is still working, so another worker receives it; set the timeout above the processing time or extend it while working',
        wrong: [
          'SQS standard queues deliver every message to all consumers',
          'The 30-second timeout deletes the message, and the producer sends it again',
          'The workers acknowledge too early, before generating the report',
        ],
        why: 'Receiving a message only hides it for the visibility timeout. If the consumer has not deleted it by then, the queue assumes the consumer failed and hands it to someone else. The timeout must exceed the normal processing time (or be extended with a heartbeat), and the consumer should still be idempotent for the duplicates that remain.',
      },
      {
        key: 'commit-before',
        difficulty: 4,
        question:
          'A Kafka consumer reads a batch, commits the offsets immediately, then processes the records. It crashes halfway through a batch. What delivery guarantee does this give?',
        correct:
          'At-most-once: after a restart it continues from the committed offsets, so the unprocessed records of that batch are skipped',
        wrong: [
          'At-least-once: the records it did not process are delivered again',
          'Exactly-once, because each offset is committed only once',
          'None: Kafka deletes the records once their offsets are committed',
        ],
        why: 'The committed offset is where the group resumes. Committing before processing marks records as done that never were, so a crash loses them. Committing after processing gives at-least-once instead: a crash means some records are processed again. Committing an offset does not delete anything; records stay until retention removes them.',
      },
      {
        key: 'exactly-once',
        difficulty: 5,
        question:
          'A team wants each order confirmation email sent exactly once, even if workers crash at any point. Which design achieves this in practice?',
        correct:
          'At-least-once delivery with an idempotent consumer that records which confirmations were sent and skips repeats (effectively-once processing)',
        wrong: [
          'An SQS FIFO queue, because its exactly-once processing covers a worker that crashes after sending the email but before deleting the message',
          'At-most-once delivery, with the producer resending messages that might have been lost',
          'Acknowledging each message before sending the email, so it can never be delivered twice',
        ],
        why: 'No broker can know whether a side effect in another system happened before a consumer crashed, so it either redelivers (possible duplicates) or does not (possible loss). Effectively-once comes from at-least-once plus deduplication in the consumer. FIFO deduplication stops duplicate sends and parallel deliveries, but a message that was never deleted is delivered again. Producer resends and early acknowledgments reintroduce duplicates or loss.',
      },
    ],
  ),

  // ------------------------------------------- Streams, partitions, order
  ...scenarioFamily(
    'sd-msg-streams',
    4,
    'In a log-based stream, order exists only inside one partition, and a consumer group can use at most one consumer per partition.',
    [
      {
        key: 'partition-key',
        question:
          'Order events (`created`, `paid`, `shipped`) are written to a Kafka topic with 12 partitions, without a key. Consumers sometimes see `shipped` before `paid` for the same order. What fixes this?',
        correct:
          'Use the order id as the message key, so all events of one order go to the same partition and are read in the order they were written',
        wrong: [
          'Move the topic to a single partition, because Kafka cannot keep any ordering otherwise',
          'Sort events by timestamp in each consumer before processing',
          'Add more consumers to the consumer group',
        ],
        why: 'Kafka keeps order within a partition, not across partitions. Records with the same key go to the same partition, so keying by order id preserves the order that matters while orders are still spread over all 12 partitions. A single partition would work but caps throughput at one consumer, and sorting by timestamp cannot know whether an earlier event is still on its way.',
      },
      {
        key: 'more-consumers',
        question:
          'A topic has 6 partitions. To catch up on a backlog, the team scales its consumer group from 6 to 10 instances, but throughput does not change. Why?',
        correct:
          'Each partition is assigned to only one consumer in a group, so 4 instances sit idle; consumer parallelism is capped by the partition count',
        wrong: [
          'Kafka limits each consumer group to 6 consumers by default',
          'The new consumers receive copies of the same records, so they repeat work',
          'Consumers must be restarted in a fixed order before they join the group',
        ],
        why: 'Within a consumer group a partition is read by exactly one member, which is what preserves per-partition order. With 6 partitions, at most 6 consumers do useful work. To scale further, add partitions (planned ahead, since adding them changes which partition a key maps to) or make each consumer faster.',
      },
      {
        key: 'replay',
        difficulty: 3,
        question:
          'A new fraud-detection service needs every payment event from the last 14 days. The events are in a Kafka topic with 30 days of retention. How does it get them?',
        correct:
          'It starts a new consumer group that reads the topic from the earliest retained offset, without affecting existing consumers',
        wrong: [
          'It cannot: records are removed as soon as an existing consumer group has read them',
          'The producers must publish the last 14 days of events again',
          'It must join an existing consumer group so it receives that group’s old records',
        ],
        why: 'A log-based stream keeps records for the retention period regardless of who has read them. Each consumer group tracks its own offsets, so a new group can start at the beginning and replay history. A classic queue deletes a message once it is processed, so history is gone; joining an existing group would split that group’s partitions and steal its current work.',
      },
      {
        key: 'hot-partition',
        difficulty: 5,
        question:
          'Click events are keyed by country so that each country’s events stay in order. One country produces 60% of all traffic, and the consumer for its partition falls hours behind while others are idle. Order only matters per user session. What fixes this?',
        correct:
          'Key by session id instead, which spreads the load over all partitions while keeping each session’s events in order',
        wrong: [
          'Add more partitions; the busy country will then be spread over several of them',
          'Add more consumers to the consumer group',
          'Give the consumer of that partition a bigger machine and keep the country key',
        ],
        why: 'A key maps to exactly one partition, so a key that carries 60% of the traffic creates a hot partition that no amount of partitions or consumers can split. The key should be as fine-grained as the ordering requirement allows: if only per-session order matters, the session id gives many small keys that spread evenly. A bigger machine buys time but keeps the bottleneck.',
      },
    ],
  ),
  ...selectFamily(
    'sd-msg-models-select',
    3,
    'Queues hand each message to one consumer and remove it; logs keep records and let each consumer group track its own position.',
    [
      {
        key: 'statements',
        question: 'Which statements about queues and event streams are correct?',
        right: [
          'Kafka keeps records after they are consumed, until the retention time or size limit removes them',
          'On a queue, each message is processed by one of the competing consumers',
          'Kafka guarantees ordering within a partition, not across the whole topic',
        ],
        wrong: [
          'With at-least-once delivery, a consumer never sees the same message twice',
          'Adding partitions to a topic never changes which partition a given key maps to',
        ],
        why: 'Retention, not consumption, decides when Kafka removes records, which is what makes replay possible. A queue spreads messages over its consumers. Ordering is per partition. At-least-once explicitly allows duplicates, and the default partitioner hashes the key modulo the partition count, so adding partitions moves keys.',
      },
    ],
  ),

  // ------------------------------------------- Failures and back pressure
  ...scenarioFamily(
    'sd-msg-failures',
    4,
    'A failing message should be retried a few times with growing delays, then set aside, without holding up the rest.',
    [
      {
        key: 'poison-message',
        difficulty: 3,
        question:
          'One malformed message makes the consumer throw an exception every time. It is redelivered thousands of times an hour, wasting workers and filling the logs. What is the standard fix?',
        correct:
          'Move messages to a dead-letter queue after a maximum number of attempts, alert on it, and redrive them after fixing the cause',
        wrong: [
          'Retry it forever with no delay until it succeeds',
          'Delete the whole queue and ask producers to resend',
          'Catch the exception and acknowledge the message without logging anything',
        ],
        why: 'A poison message never succeeds, so endless retries only burn capacity. A dead-letter queue (for example an SQS redrive policy with `maxReceiveCount`) sets it aside after a few attempts, so it can be inspected and replayed once the bug is fixed. Silently acknowledging it loses data with no trace.',
      },
      {
        key: 'backoff',
        question:
          'Consumers call a partner API that starts returning `429 Too Many Requests`. Each failed message is retried immediately, the error rate climbs, and the partner blocks the account. What should the retry policy be?',
        correct:
          'Retry with exponential backoff and random jitter, with a limit on attempts, and lower the consumers’ concurrency while the partner is throttling',
        wrong: [
          'Retry immediately, but from more consumers so some calls get through',
          'Retry every failure exactly once per second, forever',
          'Never retry, and dead-letter every message that fails once',
        ],
        why: 'Immediate retries multiply the load on a service that is already asking for less. Exponential backoff spreads retries out, jitter keeps consumers from retrying in sync, and the attempt limit sends hopeless messages to the dead-letter queue. Dead-lettering on the first failure gives up on errors that are temporary by nature.',
      },
      {
        key: 'consumer-lag',
        question:
          'Consumer lag on a topic has grown steadily for six hours, and the oldest unprocessed event is now 40 minutes old. Producers are healthy. What does this mean, and what helps?',
        correct:
          'Consumers process more slowly than producers write; add consumers (up to the partition count), make processing faster or batched, and scale on lag',
        wrong: [
          'The broker is losing messages; increase the replication factor',
          'Producers are sending duplicates; turn on producer deduplication',
          'Retention is too short; increase it and the lag will go away',
        ],
        why: 'Lag is the gap between the newest offset and the consumer group’s committed offset. If it keeps growing, consumption is slower than production and will never catch up by itself. Lag (or queue depth, or age of the oldest message) is the right signal to scale consumers on. Longer retention only delays data loss if lag exceeds it.',
      },
      {
        key: 'outbox',
        difficulty: 5,
        question:
          'A service saves an order to its database, commits, then publishes an `OrderPlaced` event. If the process crashes between the two steps, the order exists but no other service ever hears of it. What is the standard fix?',
        correct:
          'A transactional outbox: write the event to an outbox table in the same database transaction as the order, and have a separate relay publish outbox rows to the broker',
        wrong: [
          'Publish the event first, then save the order',
          'Wrap both steps in a try/catch and log when publishing fails',
          'Retry the publish in memory until it succeeds',
        ],
        why: 'Writing to the database and to the broker are two separate operations that cannot commit together, so a crash between them leaves them inconsistent. The outbox puts the event in the same transaction as the data; the relay publishes it at least once, so consumers must be idempotent. Publishing first fails the other way (an event for an order that was never saved), and in-memory retries die with the process.',
      },
    ],
  ),

  // ------------------------------------------------------------ Patterns
  ...scenarioFamily(
    'sd-msg-patterns',
    4,
    'Pick the pattern from what the readers need and what the data looks like: who reads it, how big it is, and when it is due.',
    [
      {
        key: 'claim-check',
        difficulty: 3,
        question:
          'A service publishes scanned contracts of up to 25 MB as messages. The broker rejects large messages, and the ones that fit slow everything down. What is the standard approach?',
        correct:
          'Store the file in object storage and publish a small message with its location (the claim-check pattern)',
        wrong: [
          'Raise the broker’s maximum message size to 25 MB',
          'Split each file into many messages and reassemble them in the consumer',
          'Compress the files and keep sending them as messages',
        ],
        why: 'Brokers are built for many small messages; large ones hit size limits and slow down storage, replication and consumers. Object storage is built for large files. The message carries a reference, and consumers fetch the file only if they need it. Splitting and compressing add complexity and still push the bytes through the broker.',
      },
      {
        key: 'delayed-job',
        difficulty: 3,
        question:
          'A clinic app must send a reminder 3 days before each appointment. The team plans to put the reminder on an SQS queue with a delivery delay of 3 days. What is the problem, and what works?',
        correct:
          'SQS delays are at most 15 minutes; store reminders with their due time and let a scheduler enqueue them when due (or use a service with scheduled messages, such as Azure Service Bus)',
        wrong: [
          'Nothing; SQS can delay delivery by any amount of time',
          'Have the worker receive the message and sleep for 3 days before sending',
          'Put the reminder on the queue now and have the consumer drop it until the day arrives',
        ],
        why: 'SQS delay queues and message timers go up to 15 minutes, and messages are kept for at most 14 days anyway. Long delays belong in a store with a due time, scanned by a scheduler, or in a broker that supports scheduled delivery. A sleeping worker holds a message far beyond any visibility timeout, and dropping the message loses it.',
      },
      {
        key: 'fan-out-feed',
        question:
          'A social app builds home feeds by copying each new post into every follower’s feed when it is posted. Most users have about 200 followers, but a few have 30 million, and their posts back up the fan-out workers for hours. What is the usual design?',
        correct:
          'A hybrid: keep fan-out on write for ordinary accounts, and merge posts from the few huge accounts into the feed when it is read',
        wrong: [
          'Fan out on read for everyone, computing every feed from scratch on each request',
          'Add workers until 30 million copies can be written within a second',
          'Fan out on write for everyone, but only to followers who are online',
        ],
        why: 'Fan-out on write makes reads cheap but costs one write per follower, which is extreme for a huge account. Fan-out on read costs nothing at posting time but makes every feed read gather posts from everyone followed. Writing ordinary posts ahead and pulling in the few celebrity posts at read time keeps both costs bounded. Skipping offline followers leaves their feeds incomplete.',
      },
      {
        key: 'webhook',
        question:
          'A payment provider sends webhooks and retries any delivery that does not get a `2xx` response within 10 seconds. The endpoint does all the processing before responding, so it often times out, and orders are updated several times. What is the better design?',
        correct:
          'Verify the signature, store the event, respond `2xx` immediately, process it from a queue, and deduplicate by the provider’s event id',
        wrong: [
          'Respond `500` until processing finishes, so the provider waits longer',
          'Ask the provider to stop retrying deliveries',
          'Skip signature checks to save time on each request',
        ],
        why: 'Webhooks are delivered at least once, and timeouts trigger more retries, so the receiver must acknowledge quickly and handle duplicates. Moving processing behind a queue keeps the response fast, and the event id makes repeats harmless. Error responses cause more retries, and skipping signature checks lets anyone forge events.',
      },
      {
        key: 'event-sourcing',
        difficulty: 5,
        question:
          'An accounting system must show every change ever made to an account and rebuild any balance as of a past date. Reads vastly outnumber writes. Which design fits, and what does it cost?',
        correct:
          'Event sourcing: store each change as an immutable event and derive balances by replaying them (with snapshots), plus CQRS read models updated from the events, which lag slightly behind writes',
        wrong: [
          'Store only the current balance and keep nightly backups to reconstruct history',
          'CQRS with read models that are always updated in the same transaction as every write, so they never lag',
          'Update the balance row, then publish an event to a topic that is deleted after consumers read it',
        ],
        why: 'With event sourcing the event log is the source of truth, so history and past states come for free; snapshots keep replays short. CQRS builds read models suited to the queries from those events, usually asynchronously, so reads are eventually consistent: that is the cost. Nightly backups miss intraday changes, and events that are deleted after reading are notifications, not history.',
      },
    ],
  ),
];
