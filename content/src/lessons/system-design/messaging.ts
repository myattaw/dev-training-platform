import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

/**
 * Asynchronous messaging lesson. Its examples (a photo-printing shop, parcel
 * tracking, a loyalty-points service, a fitness app's activity feed) are its
 * own, never the questions' scenarios or answers.
 */
export const messagingLesson: LessonSource = {
  skillId: 'sd-messaging',
  version: 1,
  versions:
    'Technology-neutral; Apache Kafka 4, Amazon SQS and SNS, and Azure Service Bus named as of 2026',
  summary:
    'Passing work between services through a broker instead of direct calls: choosing queues, pub/sub or event streams, and handling duplicates, ordering, failures and backlogs so the system stays correct when parts of it are slow or down.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'In a synchronous design, a service calls another and waits. Every dependency on that path adds its latency to the response, and if any one of them is down, the whole request fails. Messaging breaks that chain: the producer writes a message to a broker and moves on, and a consumer picks it up when it can. The producer no longer needs to know who consumes the message, how many consumers there are, or whether they are running right now.',
    },
    {
      kind: 'list',
      items: [
        'Decoupling: producers and consumers are deployed, scaled and fail independently.',
        'Smoothing load: the broker buffers bursts, so consumers can be sized for the average rate instead of the peak.',
        'Shorter responses: slow work (rendering, notifications, calls to partners) happens after the user gets an answer.',
        'The cost: results arrive later, failures surface away from the user, and you must design for duplicates, reordering and backlogs.',
      ],
    },
    {
      kind: 'code',
      caption:
        'A photo-printing shop: the order request returns quickly; printing work flows through a queue.',
      code: text(`Customer --POST /prints--> API --(save order)--> database
                             |
                             '-- message "render order 5521" --> queue
                                                                  |
                            render workers (competing consumers) <-'
                                  |                 |
                          lab printer API     after 5 failed attempts
                                                    '--> dead-letter queue`),
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Ask one question before adding a queue: does the caller need the result to continue? If yes, the call stays synchronous. If no, it is a candidate for a message.',
    },
  ],
  concepts: [
    {
      term: 'Queues, pub/sub and event streams',
      text: 'A queue holds messages until one consumer handles and deletes each of them; several workers on one queue share the work (Amazon SQS, Azure Service Bus queues). Pub/sub delivers a copy of each message to every subscription, so several independent services react to the same event (Amazon SNS, Service Bus topics). An event stream is an append-only log split into partitions (Apache Kafka, Amazon Kinesis, Azure Event Hubs): records stay for a retention period, and each reader tracks its own position.',
    },
    {
      term: 'Partitions, consumer groups and offsets',
      text: 'A Kafka topic is divided into partitions, and a record with a key always lands in the partition its key hashes to. A consumer group reads a topic together: each partition is assigned to one member, which records its progress as a committed offset. Different groups keep separate offsets, so a new group can start from the oldest retained record and replay the history.',
    },
    {
      term: 'Delivery guarantees',
      text: 'At-most-once: a message is never redelivered, so a crash can lose it. At-least-once: a message is redelivered until it is acknowledged, so a crash can duplicate it. Most systems choose at-least-once and make consumers idempotent, which gives effectively-once results: each message may be delivered more than once, but its effect is applied once.',
    },
    {
      term: 'Acknowledgements and visibility timeouts',
      text: 'A consumer tells the broker a message is done by acknowledging it (deleting it in SQS, completing it in Service Bus, committing the offset in Kafka). In SQS, a received message is only hidden for its visibility timeout; if it is not deleted in time, it reappears for another consumer. Long tasks should extend the timeout while they work.',
    },
    {
      term: 'Ordering',
      text: 'Global ordering across a busy system is expensive, and usually unnecessary. What matters is the order of events about the same thing: one parcel, one account, one document. Use that thing’s id as the partition key (or the message group id in SQS FIFO queues, or the session id in Service Bus) and order is kept where it matters while unrelated keys are processed in parallel.',
    },
    {
      term: 'Retries, dead-letter queues and poison messages',
      text: 'Temporary errors deserve retries, spaced out with exponential backoff and jitter so retries do not arrive in waves. Some messages can never succeed, such as one with a missing field; these are poison messages. After a set number of attempts, the broker moves them to a dead-letter queue, where someone inspects them and, once the cause is fixed, sends them back for processing.',
    },
    {
      term: 'Back pressure and consumer lag',
      text: 'When producers write faster than consumers read, the backlog grows. Consumer lag (in a stream) and queue depth or age of the oldest message (in a queue) measure it. They are the right metrics for alerts and consumer autoscaling. When consumers cannot keep up at all, slow the producers down or reject work at the edge instead of letting the backlog grow without limit.',
    },
    {
      term: 'Event-driven architecture, event sourcing and CQRS',
      text: 'In an event-driven architecture, services announce facts ("parcel delivered") and other services decide how to react, instead of being told what to do. Event sourcing goes further: the stored list of events is the system’s record, and current state is computed from it. CQRS separates the model that accepts changes from read models shaped for queries; the read models are usually updated from events and lag slightly behind.',
    },
  ],
  syntax: [
    {
      title: 'An idempotent consumer',
      text: 'The pattern behind effectively-once processing. The record of handled messages lives in the same database, and the same transaction, as the effect.',
      code: text(`on message m:                     // m.id is unique per event
    begin transaction
        if exists(select 1 from handled where id = m.id):
            commit; ack(m); return        // a redelivery: already applied
        apply the effect of m             // e.g. add loyalty points
        insert into handled (id) values (m.id)
    commit
    ack(m)                                // a crash before this line
                                          // only causes a harmless repeat`),
    },
  ],
  examples: [
    {
      title: 'Configuring the photo-printing queue',
      goal: 'Render jobs take 20 to 90 seconds and call the lab printer’s API, which is sometimes unavailable for a few minutes. Set up the queue so jobs are neither lost nor stuck.',
      code: text(`Queue: print-render
  visibility timeout     5 minutes   (well above the 90 s worst case)
  max receive count      5           (then move to print-render-dlq)
  message body           { "orderId": "5521", "files": "s3://prints/5521/" }

Worker
  on lab API 503 or timeout -> leave unacknowledged; next attempt after
                               backoff: 30 s, 1 min, 2 min, 4 min (+ jitter)
  on invalid order data     -> fails every attempt and ends in the DLQ
  render is keyed by orderId, so a repeat overwrites the same output

Alarms
  print-render: age of oldest message > 10 minutes
  print-render-dlq: any message`),
      steps: [
        'The visibility timeout comfortably exceeds the slowest job, so a healthy worker is not raced by a second one.',
        'A lab outage is temporary, so the message is retried with growing gaps instead of failing at once.',
        'Bad order data will never succeed; after five receives it moves to the dead-letter queue instead of occupying workers.',
        'The photos themselves stay in object storage. The message only points to them (the claim-check pattern), so it stays small.',
        'Writing output under the order id makes a repeated render harmless, and the alarms catch both a growing backlog and any dead-lettered order.',
      ],
    },
    {
      title: 'Choosing a key for parcel tracking',
      goal: 'Scanners publish about 20,000 parcel scans per second. Each parcel’s scans must be processed in order; there is no ordering requirement between parcels.',
      code: text(`Topic: parcel-scans      partitions: 48      retention: 7 days
Key:   parcelId          (not depotId, not null)

Consumer groups
  tracking-page      reads every scan, updates "where is my parcel"
  billing            reads every scan, charges per delivered parcel
  ml-training (new)  starts from the earliest offset to read 7 days of history

Each group can run up to 48 consumers. A 49th would receive no partition.`),
      steps: [
        'The parcel id is exactly as fine as the ordering requirement: each parcel’s scans share one partition, and millions of parcels spread evenly over all 48.',
        'A depot id would also keep order, but a large depot would turn its partition into a bottleneck.',
        'The tracking page and billing are separate consumer groups, so each sees every scan and keeps its own offsets.',
        'Because the log is retained, a new team can replay a week of scans without asking producers to resend anything.',
        'The partition count is chosen with headroom, because adding partitions later changes which partition each key maps to.',
      ],
    },
    {
      title: 'Feeds in a fitness app',
      goal: 'When a user records a run, their friends should see it in their activity feeds. Most users have under 100 friends; a few coaches have 2 million followers.',
      code: text(`Run recorded --> event "activity-created" --> fan-out workers
    ordinary user: write the activity id into each friend's feed list
    coach:         write nothing; store it in the coach's own list

Feed read = precomputed feed list
          + recent activities of the coaches this user follows
          merged by time, top 50`),
      steps: [
        'Fan-out on write does the work once per activity, so reading a feed is a single lookup.',
        'For a coach, writing 2 million copies per run is wasteful and slow, so those activities are pulled in at read time instead (fan-out on read).',
        'The fan-out runs from an event, so recording a run returns at once even when a feed update takes a few seconds.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Assuming each message arrives once',
      text: 'Brokers redeliver after crashes, timeouts and rebalances, and producers resend after lost acknowledgements. Any consumer with side effects needs a deduplication key or an operation that is naturally idempotent, such as setting a status rather than incrementing a counter.',
    },
    {
      title: 'Saving data and publishing as two separate steps',
      text: 'A database commit and a broker publish cannot succeed or fail together. A crash between them leaves one without the other. Write the event to an outbox table inside the database transaction and let a relay publish it, so data and events never disagree for long.',
    },
    {
      title: 'A dead-letter queue nobody watches',
      text: 'Dead-lettering hides failures from the main flow, which is the point, but it also hides them from people. Alarm on any message arriving there, assign an owner, and keep a tested way to send messages back once fixed.',
    },
    {
      title: 'Putting whole files in messages',
      text: 'Brokers have message size limits and are tuned for small messages. Put images, documents and exports in object storage and send their location; the message stays small and consumers download only what they need.',
    },
    {
      title: 'Using a queue as a calendar',
      text: 'Broker delays are short: SQS allows at most 15 minutes. Work due hours or days later belongs in a table with a due time and a scheduler (such as Amazon EventBridge Scheduler), or in a broker feature built for it, such as scheduled messages in Azure Service Bus.',
    },
  ],
  patterns: [
    {
      title: 'Queue-based load leveling',
      text: 'Put a queue in front of a resource with fixed capacity, such as a partner API or a legacy database, and let a bounded number of consumers feed it at a safe rate. Bursts become a temporary backlog instead of errors.',
    },
    {
      title: 'Sending webhooks reliably',
      text: 'When your system notifies customers’ endpoints, treat each delivery as a message: sign the payload, include a unique event id, retry failures with backoff for a limited period, and expose failed deliveries so customers can replay them. Receivers should acknowledge quickly and process later.',
    },
    {
      title: 'Choose the simplest model that fits',
      text: 'One producer and one kind of worker: a queue. Several independent reactions to the same fact: pub/sub. High volume, replay, or many readers at their own pace: an event stream. Event sourcing and CQRS add real complexity and pay off mainly where history and audit are requirements.',
    },
  ],
  docs: [
    doc(
      'Queue-Based Load Leveling pattern (Azure Architecture Center)',
      'https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling',
    ),
    doc(
      'Publisher-Subscriber pattern (Azure Architecture Center)',
      'https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber',
    ),
    doc(
      'Event-driven architecture style (Azure Architecture Center)',
      'https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/event-driven',
    ),
    doc(
      'Claim-Check pattern (Azure Architecture Center)',
      'https://learn.microsoft.com/en-us/azure/architecture/patterns/claim-check',
    ),
    doc(
      'Event Sourcing pattern (Azure Architecture Center)',
      'https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing',
    ),
    doc(
      'Amazon SQS visibility timeout',
      'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html',
    ),
    doc(
      'Amazon SQS dead-letter queues',
      'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html',
    ),
  ],
};
