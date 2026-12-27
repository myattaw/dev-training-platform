import type { QuestionSource } from '@pracstack/content-model';
import { json, plain } from '../../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Developing applications on AWS (DVA-C03 task 1.1): decoupling and
 * event-driven patterns, resilient code, API Gateway APIs, the AWS SDKs and
 * data serialization, and streaming data. Scenario reasoning over artifacts
 * (handlers, SDK calls, API Gateway configuration, event payloads, logs);
 * nothing runs against AWS, so every key is reviewed by hand.
 */

// ---------------------------------------------------------------------------
// awsd-decoupling-patterns (1.1.1, 1.1.2, 1.1.8)
// ---------------------------------------------------------------------------

const decouplingPatterns: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsd-decoupling-patterns-coupling-recognition',
    1,
    'Ask what the caller needs from the other component at the moment of the call: an answer right now, or only that the work gets done.',
    [
      {
        key: 'direct-http-chain',
        question:
          'The checkout handler below runs for every order. When the analytics service is down, customers cannot check out. Which statement describes the design?',
        code: plain(`def checkout(order):
    http.post("https://inventory.internal/reserve", json=order)
    http.post("https://mailer.internal/receipt", json=order)
    http.post("https://analytics.internal/track", json=order)
    return {"status": "confirmed"}`),
        correct:
          'It is tightly coupled: checkout only succeeds when every downstream service answers at that moment',
        wrong: [
          'It is loosely coupled: each service has its own URL, so their failures are isolated',
          'It is event-driven: every HTTP POST is an event that the receiver can process later',
          'It is asynchronous: the handler does not use the responses, so it does not wait for them',
        ],
        why: 'Each `http.post` is a synchronous call: the handler blocks until the service answers and fails when it does not, so the availability and latency of checkout depend on all three services. Separate URLs do not isolate failures, a request that must be answered now is not an event, and ignoring a response body does not make the call asynchronous.',
      },
      {
        key: 'queue-between',
        difficulty: 2,
        question:
          'An API handler puts each resize job on an Amazon SQS queue, and a worker fleet polls the queue. The workers are stopped for a ten-minute deployment while jobs keep arriving. What happens to those jobs?',
        code: plain(
          `API handler  --SendMessage-->  [ resize-jobs queue ]  <--ReceiveMessage--  workers`,
        ),
        correct: 'They wait in the queue and are processed when the workers poll again',
        wrong: [
          'They are rejected, because SQS only accepts messages while a consumer is polling',
          'They are pushed to the workers and lost, because nothing is listening',
          'They are returned to the API handler, which has to send them again later',
        ],
        why: 'A queue decouples the producer from the consumer in time: `SendMessage` succeeds whether or not anything is polling, and messages are stored for the retention period until a consumer receives and deletes them. SQS is pull-based, so nothing is pushed to stopped workers, and the producer is not told to resend.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-decoupling-patterns-coupling-signs',
    2,
    'For each statement ask: does one component have to know about, wait for, or be up at the same time as another?',
    [
      {
        key: 'signs',
        question:
          'A team reviews how its services talk to each other. Which observations are signs of tight coupling?',
        right: [
          'A slow response from a downstream service makes the upstream request slow',
          'The producer has to be redeployed with a new URL when a consumer is added',
        ],
        wrong: [
          'The producer publishes to a topic and does not know who subscribes',
          'A burst of requests makes a queue longer while the workers keep their pace',
          'A consumer can be offline for an hour and then catch up on what it missed',
        ],
        why: 'Tight coupling shows as shared fate and shared knowledge: the caller waits for the callee, and the producer must know each consumer. Publishing to a topic hides the consumers from the producer, a queue absorbs a burst so the workers are not overloaded, and catching up after downtime is exactly what decoupling in time gives you.',
      },
      {
        key: 'queue-consequences',
        difficulty: 3,
        question:
          'A team changes the handler below from calling the invoice service directly to sending a message to a standard SQS queue that the invoice worker polls. Which consequences follow from the change?',
        code: plain(`def create_invoice(event, context):
    sqs.send_message(QueueUrl=INVOICE_QUEUE_URL, MessageBody=event["body"])
    return {"statusCode": 202, "body": '{"status": "accepted"}'}`),
        right: [
          'A traffic spike makes the queue longer instead of overloading the invoice worker',
          'The HTTP response can no longer contain the finished invoice',
        ],
        wrong: [
          'Every message is processed exactly once, because the queue removes duplicates',
          'A crash in the worker now returns a 5xx status to the client that sent the request',
          'Each worker that polls the queue receives its own copy of every message',
        ],
        why: 'The queue buffers work, so the worker drains it at its own pace, and the client only learns that the request was accepted (202): the result must be delivered another way. Standard queues deliver at least once, so duplicates are possible. The client is gone by the time the worker runs, and consumers of one queue compete for messages rather than each getting a copy.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-decoupling-patterns-sync-or-async',
    2,
    'Does the caller need the result to continue, and how long does the work take compared with how long a caller can reasonably wait?',
    [
      {
        key: 'price-lookup',
        question:
          'A mobile app shows a product page and needs the current price before it can render. The lookup takes about 40 ms. Which interaction fits?',
        correct: 'A synchronous request through API Gateway that returns the price in the response',
        wrong: [
          'A message on an SQS queue, with the app polling a status endpoint for the price',
          'An event on an EventBridge bus, with a rule that emails the price to the user',
          'An S3 Event Notification that fires when the product page is requested',
        ],
        why: 'The caller cannot continue without the answer and the work is fast, which is the case for a synchronous request and response. Queuing a 40 ms lookup adds delay and a polling protocol for no benefit, an event bus does not return a result to the publisher, and S3 notifications report object changes, not page views.',
      },
      {
        key: 'video-transcode',
        difficulty: 3,
        question:
          'Clients call `POST /videos/{id}/transcode`. Transcoding takes four to nine minutes. The client only needs to know that the job was accepted and to find out later when it is finished. Which design fits?',
        correct:
          'Put the job on an SQS queue, return 202 with a job id, and let the client query the job status',
        wrong: [
          'Keep the HTTP request open until transcoding ends and return 200 with the result',
          'Run the transcoding inside the API handler and raise the client timeout to ten minutes',
          'Return 200 immediately and start the transcoding only when the client asks for the status',
        ],
        why: 'Long work that the caller does not need to wait for belongs behind a queue: the API stores the job durably, answers 202 Accepted with an id, and a worker processes it. Holding a connection open for minutes exceeds what API Gateway integrations and clients tolerate and loses the job when the connection drops; starting on the status call just moves the wait.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-decoupling-patterns-api-timeout-async',
    4,
    'Compare how long the backend takes with how long the API in front of it is willing to wait, then decide what the client really needs in the first response.',
    [
      {
        key: 'report-504',
        question:
          'An edge-optimized REST API with the default integration timeout invokes a Lambda function for `POST /reports`. Clients see the exchange below, while the function log shows that each invocation finishes successfully after about 75 seconds. Which change fixes this?',
        code: plain(`POST /prod/reports HTTP/1.1
Content-Type: application/json

{"month": "2026-11"}

HTTP/1.1 504 Gateway Timeout   (after 29 s)
{"message": "Endpoint request timed out"}`),
        correct:
          'Have the API enqueue the report request and return 202 with an id; a worker builds the report and clients fetch it later',
        wrong: [
          'Raise the Lambda function timeout to 120 seconds, so the invocation is not cut off',
          'Enable API caching on the stage, so that the POST response is served from the cache',
          'Add a retry in the client, so the second attempt reuses the result of the first one',
        ],
        why: 'The function is not failing: API Gateway stops waiting after its integration timeout (29 seconds by default, and not adjustable for edge-optimized APIs) and returns 504 while the function carries on. Work that takes longer than the synchronous limit has to be accepted and processed asynchronously. A longer function timeout changes nothing, caching does not apply to this POST, and a retry starts a second 75-second run.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-decoupling-patterns-service-choice',
    3,
    'Queue: one consumer group works through a backlog. Topic: every subscriber gets a copy. Event bus: rules route by the content of events.',
    [
      {
        key: 'content-routing',
        question:
          'An application publishes business events, and the company also wants to react to events from AWS services and a SaaS partner. Several teams should be able to add their own routing, based on fields inside the events, without any change to the publishers. Which service fits best?',
        correct: 'An Amazon EventBridge event bus, with each team owning its rules and targets',
        wrong: [
          'One Amazon SQS queue that all teams poll, each skipping the messages it does not need',
          'One Amazon SNS topic per team, with the publishers sending to every topic in turn',
          'An Amazon Data Firehose stream that delivers the events to each team in batches',
        ],
        why: 'EventBridge receives events from your code, AWS services and SaaS partners on a bus, and rules match on event content to route to targets, so teams add rules without touching publishers. Consumers of one queue compete for messages, so a skipped message is lost to the team that needed it. A topic per team makes the publisher know every consumer, and Firehose delivers to storage and analytics destinations.',
      },
      {
        key: 'durable-subscriber',
        difficulty: 4,
        question:
          'An SNS topic has the subscriptions below. For two hours the database used by `audit-writer` is down, so the function throws on every event, and afterwards those audit events are missing. The publisher must not change, and audit events should be kept and retried for days. What should the developer change?',
        code: plain(`Topic: order-events
  Subscription 1   protocol: sqs      endpoint: arn:aws:sqs:eu-west-1:123456789012:shipping-queue
  Subscription 2   protocol: lambda   endpoint: arn:aws:lambda:eu-west-1:123456789012:function:audit-writer`),
        correct:
          'Subscribe an SQS queue to the topic for auditing and have `audit-writer` consume from that queue',
        wrong: [
          'Convert `order-events` to a FIFO topic, so that failed deliveries are replayed in order',
          'Raise the timeout of `audit-writer`, so each invocation can wait for the database',
          'Point the existing `shipping-queue` at `audit-writer` as a second consumer',
        ],
        why: 'SNS delivered each event by invoking the function asynchronously; when the function fails, Lambda retries twice and then discards the event, so two hours of failures lose data. A queue between the topic and the function keeps messages for its retention period and redelivers them until they are processed. FIFO ordering does not add durability, a longer timeout does not outlast the outage, and a second consumer on the shipping queue would steal messages from shipping.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-decoupling-patterns-s3-notifications',
    3,
    'S3 publishes an event when an object changes. Check where the event may go, who must allow S3 to send it, and whether two rules could match the same object.',
    [
      {
        key: 'trigger-on-upload',
        difficulty: 1,
        question:
          'Code should run whenever a new object appears under the `uploads/` prefix of a bucket, without anything polling the bucket. Which S3 feature provides this?',
        correct: 'S3 Event Notifications with a Lambda function destination and a prefix filter',
        wrong: [
          'An S3 Lifecycle rule that transitions objects under the prefix',
          'S3 Replication to a second bucket that the code reads',
          'S3 Versioning, which reports each new version to subscribers',
        ],
        why: 'S3 Event Notifications publish events such as object created to a Lambda function, an SQS queue, an SNS topic or EventBridge, and a prefix or suffix filter limits which keys qualify. Lifecycle rules move or expire objects, Replication copies them, and Versioning keeps old versions; none of them invokes code.',
      },
      {
        key: 'queue-policy-missing',
        question:
          'A developer adds a notification configuration that sends `s3:ObjectCreated:*` events from bucket `acme-scans` to an SQS queue. The call is rejected with an error saying that the destination configuration could not be validated. The queue policy is below. What is the cause?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::123456789012:role/scan-worker" },
      "Action": ["sqs:ReceiveMessage", "sqs:DeleteMessage"],
      "Resource": "arn:aws:sqs:eu-west-1:123456789012:scan-jobs"
    }
  ]
}`),
        correct:
          'The queue policy does not allow the S3 service principal to call `sqs:SendMessage` on the queue',
        wrong: [
          'The bucket needs an IAM role that S3 assumes in order to write to the queue',
          'The `scan-worker` role is missing the `s3:PutBucketNotification` permission',
          'S3 can only notify Lambda functions; queues must be fed by a function',
        ],
        why: 'S3 sends the notification itself, as the service principal `s3.amazonaws.com`, so the destination has to trust it: the queue policy needs a statement allowing `sqs:SendMessage` for that principal, normally limited to the bucket with `aws:SourceArn`. S3 checks this when the configuration is saved. No role is assumed for queue destinations, the worker role only reads, and SQS queues are a supported destination.',
      },
      {
        key: 'fifo-destination',
        difficulty: 4,
        question:
          'Object-created events from a bucket must end up in an existing SQS FIFO queue. Configuring the FIFO queue as the destination of an S3 Event Notification is refused. Which approach delivers the events to that queue without custom code?',
        correct:
          'Turn on EventBridge delivery for the bucket and add a rule whose target is the FIFO queue',
        wrong: [
          'Add a suffix filter of `.fifo` to the notification, so S3 accepts the queue name',
          'Enable content-based deduplication on the queue, which S3 requires for FIFO',
          'Send the notification to a standard queue and rename that queue to end in `.fifo`',
        ],
        why: 'S3 Event Notifications cannot target FIFO queues directly. When EventBridge is enabled on the bucket, S3 sends its events to the event bus, and an EventBridge rule can target a FIFO queue. The suffix filter matches object keys, not queue names, deduplication settings do not make the destination valid, and a queue cannot change its type by being renamed.',
      },
      {
        key: 'overlapping-prefixes',
        difficulty: 4,
        question:
          'A developer saves the notification configuration below on a bucket, and S3 rejects it. Why?',
        code: json(`{
  "LambdaFunctionConfigurations": [
    {
      "LambdaFunctionArn": "arn:aws:lambda:eu-west-1:123456789012:function:index-image",
      "Events": ["s3:ObjectCreated:*"],
      "Filter": { "Key": { "FilterRules": [{ "Name": "prefix", "Value": "images/" }] } }
    },
    {
      "LambdaFunctionArn": "arn:aws:lambda:eu-west-1:123456789012:function:make-thumbnail",
      "Events": ["s3:ObjectCreated:*"],
      "Filter": { "Key": { "FilterRules": [{ "Name": "prefix", "Value": "images/raw/" }] } }
    }
  ]
}`),
        correct:
          'Both rules are for the same event type and their prefixes overlap: a key under `images/raw/` matches both',
        wrong: [
          'A bucket can send notifications to only one Lambda function at a time',
          'The wildcard in `s3:ObjectCreated:*` is not allowed together with a filter',
          'Prefix values must not end with a slash, so `images/` is not a valid filter',
        ],
        why: 'For one event type, S3 does not accept filter rules that can match the same key, and every key that starts with `images/raw/` also starts with `images/`. Non-overlapping prefixes, or the same prefix with suffixes that cannot both match, are fine. To fan one event out to several consumers, send it to an SNS topic or to EventBridge. Several functions per bucket, the wildcard event and a trailing slash are all valid.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-decoupling-patterns-s3-event-handling',
    4,
    'Read the event the way S3 documents it: what the record contains, how the key is written, and what delivery guarantees apply.',
    [
      {
        key: 'handler-assumptions',
        question:
          'The function below is the destination of an S3 Event Notification for object-created events. Which statements about it are correct?',
        code: plain(`def handler(event, context):
    for record in event["Records"]:
        bucket = record["s3"]["bucket"]["name"]
        key = record["s3"]["object"]["key"]
        body = s3.get_object(Bucket=bucket, Key=key)["Body"].read()
        table.update_item(
            Key={"pk": "stats"},
            UpdateExpression="ADD uploads :one",
            ExpressionAttributeValues={":one": 1},
        )`),
        right: [
          'A key such as `summer photo.jpg` arrives URL-encoded, so `get_object` needs the decoded key',
          'The same event can be delivered more than once, so the counter can be incremented twice',
        ],
        wrong: [
          'The event already contains the object bytes, so the `get_object` call is redundant',
          'Events for one key always arrive in the order of the writes, so no ordering logic is ever needed',
          'If the function throws, the upload that triggered it fails and the object is removed',
        ],
        why: 'The key in the event is URL-encoded (a space becomes `+`), so it must be decoded before use, and notifications are delivered at least once, so an unconditional increment over-counts. The event carries metadata only, never the content. Order is not guaranteed, which is why records include a `sequencer` value. The upload has already succeeded when the event is sent; a failing consumer does not undo it.',
      },
      {
        key: 'eventbridge-or-direct',
        difficulty: 3,
        question:
          'A team considers sending S3 events to Amazon EventBridge instead of configuring SNS, SQS or Lambda destinations on the bucket. Which statements are correct?',
        right: [
          'Once EventBridge is enabled for the bucket, filtering happens in EventBridge rules, not in the bucket configuration',
          'Several rules can match the same object event and route it to different targets',
        ],
        wrong: [
          'The bucket configuration must still list each event type that EventBridge should receive',
          'EventBridge delivers each S3 event exactly once, so consumers need no duplicate handling',
          'Enabling EventBridge switches off the direct destinations that the bucket already has',
        ],
        why: 'With EventBridge enabled, S3 sends all of the bucket’s supported events to the event bus and you select what you need with rule patterns; several rules may match one event, which avoids the overlapping-filter restriction of direct notifications. You do not pick event types on the bucket, delivery is still at least once, and direct destinations keep working alongside EventBridge.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-decoupling-patterns-s3-loop',
    3,
    'Follow the event: what does the function write, and can that write produce the same kind of event again?',
    [
      {
        key: 'thumbnail-same-bucket',
        question:
          'A function is invoked for every `s3:ObjectCreated:*` event in bucket `acme-media` and writes a thumbnail back to the same bucket. Shortly after deployment the invocation count climbs without end. Which change stops this while keeping the feature?',
        code: plain(`def handler(event, context):
    for record in event["Records"]:
        key = unquote_plus(record["s3"]["object"]["key"])
        image = s3.get_object(Bucket="acme-media", Key=key)["Body"].read()
        s3.put_object(Bucket="acme-media", Key="thumb-" + key, Body=shrink(image))`),
        correct:
          'Write thumbnails to another bucket, or limit the notification to a prefix that thumbnails are not written to',
        wrong: [
          'Enable versioning on the bucket, so that thumbnails become versions of the original',
          'Send the events to an SQS queue first, so that the function is invoked from the queue',
          'Set the function’s reserved concurrency to 1, so that events are processed one at a time',
        ],
        why: 'Each thumbnail is itself a new object in the notified bucket, so it triggers the function again, which writes another object, and so on. The loop ends only when the output cannot match the trigger: a separate output bucket or a prefix filter such as `incoming/`. Versioning still emits object-created events, a queue only adds a hop to the same loop, and a concurrency of 1 slows the loop without ending it.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-decoupling-patterns-eventbridge-flow',
    3,
    'Follow one event from `PutEvents` to the target, and at each step ask what happens when that step fails.',
    [
      {
        key: 'putevents-partial',
        question:
          'A producer sends two events in one `PutEvents` call and ignores the response, which is shown below with HTTP status 200. What is the consequence?',
        code: json(`{
  "FailedEntryCount": 1,
  "Entries": [
    { "EventId": "7c2f0e1a-5b1d-4c0e-9d0a-2f6f3a1b9e44" },
    { "ErrorCode": "ThrottlingException", "ErrorMessage": "Rate exceeded" }
  ]
}`),
        correct:
          'The second event never reached the bus; the code must check `FailedEntryCount` and send failed entries again',
        wrong: [
          'Nothing: status 200 means EventBridge accepted both events and will retry the second itself',
          'Both events were rejected, because one failed entry cancels the whole `PutEvents` request',
          'The second event is on the bus, but the rules that match it are throttled for a while',
        ],
        why: '`PutEvents` is not all-or-nothing: the call can succeed with HTTP 200 while individual entries fail. The response lists one result per entry in request order, with an `EventId` for accepted events and an error code for rejected ones. EventBridge does not retry an entry it did not accept, so the producer has to resend it, ideally with backoff.',
      },
      {
        key: 'target-without-dlq',
        difficulty: 4,
        question:
          'A rule sends `OrderPlaced` events to a queue with the target settings below. For one hour the queue rejected EventBridge because its access policy had been overwritten. Producers saw no errors. What happened to the events of that hour?',
        code: json(`{
  "Id": "billing-queue",
  "Arn": "arn:aws:sqs:eu-west-1:123456789012:billing-events",
  "RetryPolicy": { "MaximumRetryAttempts": 2, "MaximumEventAgeInSeconds": 300 }
}`),
        correct:
          'They were dropped: delivery failed and the target has no dead-letter queue to keep undelivered events',
        wrong: [
          'They were held on the event bus and delivered once the queue policy was restored',
          'They were written to an archive automatically and replayed after the hour',
          'They were returned to the producers as failed entries of later `PutEvents` calls',
        ],
        why: 'Publishing and delivery are separate: `PutEvents` succeeded, and the rule then failed to deliver. EventBridge retries only within the target’s retry policy (here at most 2 attempts within 5 minutes), and when delivery still fails the event is discarded unless the target has a dead-letter queue. A bus does not store events for later, archives exist only if you create them, and producers are never told about target failures.',
      },
      {
        key: 'sync-decision-then-event',
        difficulty: 5,
        question:
          'An order API must (1) tell the customer in the same response whether the items are in stock, and (2) let four other teams react to accepted orders. Those teams change often, and the order service must not know them or wait for them. Which design meets all of these requirements?',
        correct:
          'Call the inventory service synchronously; if the order is accepted, publish `OrderAccepted` to an event bus on which each team owns its rules',
        wrong: [
          'Publish `OrderRequested` to an event bus and keep the HTTP request open until inventory publishes an `OrderChecked` reply event',
          'Call the inventory service and the four team services one after another, and answer when all five have responded',
          'Call the inventory service synchronously, then send the order to one SQS queue that all four teams poll',
        ],
        why: 'The stock decision is needed in the response, so it is a synchronous call; the reactions are not, so they are events that teams subscribe to through their own rules. Waiting for a reply event rebuilds a synchronous call out of asynchronous parts, with timeouts and correlation to manage. Calling every team couples the order service to all of them, and four teams polling one queue each receive only some of the orders.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-decoupling-patterns-event-wiring',
    3,
    'List what has to exist between the source and the consumer: something that subscribes or routes, and a permission that lets the source deliver.',
    [
      {
        key: 'sns-to-sqs',
        question:
          'Messages published to an SNS topic should arrive in an SQS queue in the same account, but the queue stays empty. Which pieces must be in place for delivery to work?',
        right: [
          'A subscription on the topic with protocol `sqs` and the queue ARN as its endpoint',
          'A queue policy that allows the SNS service to send messages from that topic',
        ],
        wrong: [
          'An event source mapping that connects the topic to the queue',
          'An IAM role on the queue that SNS assumes for each delivery',
          'A FIFO queue, because standard queues cannot subscribe to topics',
          'A consumer that calls `sns:Receive` to pull messages into the queue',
        ],
        why: 'Fan-out from SNS to SQS needs two things: the subscription, which tells the topic where to deliver, and a resource policy on the queue that lets `sns.amazonaws.com` call `sqs:SendMessage`, scoped to the topic ARN. Event source mappings connect Lambda to pollable sources, SNS does not assume a role for queue deliveries, standard queues subscribe to standard topics, and SNS pushes: there is no receive call.',
      },
      {
        key: 'new-consumer-with-history',
        difficulty: 5,
        question:
          'Order events flow through a custom EventBridge bus that has had an archive of all events since launch. A new fraud service must receive every future order event in its own SQS queue and must also process last week’s events. Producers and existing consumers must not change. Which steps achieve this?',
        right: [
          'Add a rule on the bus that matches order events and targets the fraud queue',
          'Start a replay from the archive for last week’s time range, limited to the new rule',
        ],
        wrong: [
          'Ask the producers to publish last week’s orders again under a new `source` value',
          'Let the fraud service poll the shipping team’s queue, so that both read each event',
          'Raise the retention period of the event bus to seven days and re-read the bus',
          'Subscribe the fraud queue to the archive, which pushes stored events to subscribers',
        ],
        why: 'A new consumer is a new rule with its own target, and history comes from the archive: a replay sends the archived events of a time range back to the source bus and can be restricted to specific rules, so existing consumers do not see them again. Republishing changes producers, sharing a queue splits messages between the two services, a bus has no retention to read from, and an archive has no subscribers.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-decoupling-patterns-lambda-invocation-mode',
    2,
    'The invocation type decides whether the caller waits for the function’s result or only for Lambda to accept the event.',
    [
      {
        key: 'event-invoke-202',
        question:
          'A service calls another function as shown, and the SDK reports status code 202. What does the caller know at that point?',
        code: plain(`response = lambda_client.invoke(
    FunctionName="send-welcome-email",
    InvocationType="Event",
    Payload=json.dumps({"userId": "u-381"}),
)
print(response["StatusCode"])   # 202`),
        correct:
          'Lambda has accepted the event and queued it; the function’s result is not returned to the caller',
        wrong: [
          'The function has run and succeeded; 202 is the status code that the function returned',
          'The function has started, and the SDK will deliver its result through a callback later',
          'The payload was valid, but nothing runs until the caller confirms with a second call',
        ],
        why: '`InvocationType="Event"` is an asynchronous invocation: Lambda places the event on an internal queue, answers 202 and invokes the function afterwards, retrying on errors. The caller gets no result and does not learn about failures unless a destination or dead-letter queue is configured. A synchronous `RequestResponse` invocation is the one that waits and returns 200 with the result.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-decoupling-patterns-invocation-sources',
    3,
    'Separate the sources that hand an event to Lambda and move on from those that wait for the function’s response or poll on its behalf.',
    [
      {
        key: 'asynchronous-sources',
        question:
          'Which of these invoke a Lambda function asynchronously, so that the source does not wait for the function’s result?',
        right: [
          'An S3 Event Notification with the function as its destination',
          'An SNS topic with the function as a subscriber',
        ],
        wrong: [
          'An API Gateway route with a Lambda proxy integration',
          'An SQS queue connected by an event source mapping',
          'A Kinesis data stream connected by an event source mapping',
        ],
        why: 'S3 and SNS hand the event to Lambda and are done: Lambda queues it and retries failed invocations itself. API Gateway invokes synchronously, because it needs the response for the HTTP client. For SQS and Kinesis, Lambda polls the source and invokes the function synchronously with a batch, and the outcome decides whether messages are deleted or the stream position advances.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-decoupling-patterns-backpressure',
    4,
    'A buffer only protects a slow dependency if the consumer is prevented from draining it faster than the dependency can cope with.',
    [
      {
        key: 'downstream-rate-limit',
        question:
          'A function consumes an SQS queue and calls a partner API that allows 10 concurrent requests. During sales, hundreds of concurrent invocations hit the partner API, which answers with errors. Messages must not be lost, and some delay is acceptable. What should the developer do?',
        correct:
          'Cap the concurrency with which the function consumes the queue, so that the backlog waits in SQS',
        wrong: [
          'Replace the queue with an SNS topic, so that messages are pushed to the function at once',
          'Have the producer call the partner API directly and drop the queue from the design',
          'Raise the batch size, so that each invocation sends more requests to the partner at once',
        ],
        why: 'The queue already absorbs the burst; the problem is that Lambda scales the consumers up to drain it. Limiting the consumer’s concurrency (a maximum concurrency on the event source mapping, or reserved concurrency) keeps the call rate within the partner’s limit while messages wait safely in the queue. A topic or a direct call removes the buffer, and bigger batches increase the pressure per invocation.',
      },
      {
        key: 'checkout-split',
        difficulty: 5,
        question:
          'The trace below shows one checkout request. The customer must learn in the response whether the card was charged. The receipt email must eventually be sent even if the mail provider is down for an hour, and recommendations may lag behind. Which change meets these requirements with the least coupling?',
        code: plain(`POST /checkout                                   2,460 ms total
  validate cart            (in process)             20 ms
  charge card              (payment API)           310 ms
  send receipt email       (mail provider)         930 ms   fails ~1% of calls
  update recommendations   (internal service)    1,200 ms   fails ~2% of calls
A failure in any step returns 500 to the customer.`),
        correct:
          'Keep validation and the charge in the request; then publish to an SNS topic that feeds one SQS queue for email and one for recommendations',
        wrong: [
          'Keep validation and the charge in the request; then invoke the email and recommendation functions with `InvocationType="Event"`',
          'Put the whole checkout, including the charge, on an SQS queue and return 202 to the customer',
          'Run all four steps in parallel inside the request and return 500 only if the charge fails',
        ],
        why: 'Only validation and the charge are needed for the response; the rest is follow-up work. A topic with a queue per consumer stores each message until its consumer succeeds, so an hour-long mail outage only delays receipts. Asynchronous Lambda invocation retries a failing function just twice within minutes and then drops the event, which would lose receipts. Queuing the charge hides the result the customer needs, and parallel calls keep the request tied to both slow services.',
      },
    ],
  ),
];

// ---------------------------------------------------------------------------
// awsd-resilient-code (1.1.3)
// ---------------------------------------------------------------------------

const resilientCode: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsd-resilient-code-retryable-errors',
    2,
    'Would sending exactly the same request again a moment later have a chance of a different outcome?',
    [
      {
        key: 'throttling',
        difficulty: 1,
        question:
          'A call to an AWS service fails with the error below. The request itself is correct. What is the appropriate reaction?',
        code: plain(`ThrottlingException (HTTP 400): Rate exceeded`),
        correct: 'Retry the same request after a short, growing delay',
        wrong: [
          'Change the request parameters, because a 400 status always means a bad request',
          'Treat the error as permanent and report a failure to the user at once',
          'Create new credentials, because the service has rejected the caller',
        ],
        why: 'Throttling means the service is protecting itself from too many requests at this moment; the identical request will usually succeed shortly afterwards, so it is retried with backoff. Some AWS services report throttling with status 400, so the error code decides, not the status class. Nothing is wrong with the parameters or the credentials.',
      },
      {
        key: 'validation',
        question:
          'A write fails with the error below, and the code retries it five times with backoff. Each attempt fails the same way. What should the code do instead?',
        code: plain(
          `ValidationException (HTTP 400): One or more parameter values were invalid:
Missing the key orderId in the item`,
        ),
        correct: 'Not retry: the request is wrong and has to be corrected before it is sent again',
        wrong: [
          'Retry more often, because validation errors clear once the table has caught up',
          'Retry with a longer maximum delay, so that the service has time to recover',
          'Retry from a different Region, where the validation rules are less strict',
        ],
        why: 'A validation error says that this request can never succeed as written: here the item lacks its key attribute. Retrying only wastes time and capacity and delays the error report. Retries are for conditions that pass on their own, such as throttling, timeouts and 5xx responses; client errors such as validation failures and access denied need a change to the request or to the configuration.',
      },
      {
        key: 'conditional-check',
        difficulty: 3,
        question:
          'The function below registers a user name and retries on any error. When a name is already taken, it makes four pointless calls and then raises. How should the `ConditionalCheckFailedException` be handled?',
        code: plain(`for attempt in range(4):
    try:
        table.put_item(
            Item={"pk": "USERNAME#" + name, "owner": user_id},
            ConditionExpression="attribute_not_exists(pk)",
        )
        return "registered"
    except ClientError:
        time.sleep(2 ** attempt)
raise RuntimeError("could not register")`),
        correct: 'As a final answer: stop immediately and report that the name is taken',
        wrong: [
          'As throttling: keep retrying, but add jitter to the delay between attempts',
          'As a transient fault: retry once with a strongly consistent read in between',
          'As a signal to drop the condition and repeat the write without it',
        ],
        why: 'A failed condition is the database answering the question you asked: the item already exists. The answer will be the same on every attempt, so it is a business outcome, not a fault, and the code should branch on the error code and return. Retrying with jitter still retries a certain failure, a read in between changes nothing, and removing the condition overwrites the existing owner.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-resilient-code-error-classification',
    2,
    'Sort the errors into those caused by a passing condition on the service side and those caused by the request or its permissions.',
    [
      {
        key: 'which-retry',
        question:
          'A client library decides which failed calls to repeat automatically. Which of these failures are worth retrying?',
        right: [
          'HTTP 503 Service Unavailable from the service endpoint',
          '`ProvisionedThroughputExceededException` from DynamoDB',
        ],
        wrong: [
          '`AccessDeniedException`, because the role lacks a permission',
          '`ValidationException`, because a required parameter is missing',
          '`ResourceNotFoundException`, because the table name is misspelled',
        ],
        why: 'A 503 and a throughput-exceeded error describe the state of the service right now, which changes within moments, so the same request can succeed on a later attempt. Missing permissions, an invalid request and a wrong resource name stay wrong however often the call is repeated; they need a fix to the policy, the code or the configuration.',
      },
      {
        key: 'log-triage',
        difficulty: 3,
        question:
          'A nightly job logged the five failures below. Which of them could succeed on an automatic retry, with no change to code or configuration?',
        code: plain(`02:00:07 ERROR s3.PutObject        SlowDown (503): Please reduce your request rate
02:00:09 ERROR s3.GetObject        NoSuchKey (404): The specified key does not exist
02:00:11 ERROR kms.Decrypt         AccessDeniedException (400): not authorized to perform kms:Decrypt
02:00:12 ERROR sqs.SendMessage     RequestTimeout: connection timed out after 2000 ms
02:00:15 ERROR lambda.Invoke       InvalidParameterValueException (400): invalid function name`),
        right: ['The `SlowDown` error from `s3.PutObject`', 'The timeout from `sqs.SendMessage`'],
        wrong: [
          'The `NoSuchKey` error from `s3.GetObject`',
          'The `AccessDeniedException` from `kms.Decrypt`',
          'The `InvalidParameterValueException` from `lambda.Invoke`',
        ],
        why: '`SlowDown` is S3 throttling and a timeout is a transient network or service condition, so both may pass on a later attempt, ideally after a backoff. A missing key, a missing permission and an invalid parameter are properties of the request and the environment: repeating the call returns the same error until someone uploads the object, fixes the policy or corrects the name.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-resilient-code-backoff',
    3,
    'Apply the formula one retry at a time and remember the upper bound.',
    [
      {
        key: 'compute-delay',
        question:
          'A client waits according to the function below, where `retries_done` is the number of retries already made (0 before the first retry). How long does it wait before the sixth retry?',
        code: plain(`BASE_MS = 200
CAP_MS = 5000

def delay_ms(retries_done):
    return min(CAP_MS, BASE_MS * 2 ** retries_done)`),
        correct: '5,000 ms',
        wrong: ['6,400 ms', '3,200 ms', '1,200 ms'],
        why: 'The delay doubles with every retry: 200, 400, 800, 1,600 and 3,200 ms before the first five retries. Before the sixth, `retries_done` is 5, so the formula gives 200 x 32 = 6,400 ms, which the cap reduces to 5,000 ms. The cap keeps exponential backoff from growing into waits that are longer than anyone is willing to accept.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-resilient-code-jitter',
    3,
    'Think about many clients that failed at the same instant and all follow the same retry schedule.',
    [
      {
        key: 'thundering-herd',
        question:
          'After a brief outage of an internal API, its request graph shows sharp spikes exactly 1, 2 and 4 seconds after the outage, and each spike makes the API fail again. All 600 clients use the retry code below. Which change addresses this?',
        code: plain(`def call_with_retry(request):
    for attempt in range(5):
        try:
            return send(request)
        except TransientError:
            time.sleep(2 ** attempt)   # 1 s, 2 s, 4 s, 8 s, 16 s
    raise`),
        correct: 'Add a random component to each delay, so that clients spread their retries out',
        wrong: [
          'Remove the delay, so that the clients finish their retries before the API is busy again',
          'Use the same fixed delay of 4 seconds for every attempt instead of doubling it',
          'Raise the number of attempts from 5 to 10, so that more retries can succeed',
        ],
        why: 'The clients failed together and use the same deterministic schedule, so they all come back together: a retry storm. Jitter randomizes each wait (for example a random value between zero and the exponential delay), which turns the spikes into an even trickle the API can absorb. No delay or a fixed delay keeps the clients synchronized, and more attempts add load.',
      },
      {
        key: 'full-jitter-range',
        difficulty: 4,
        question:
          'A client uses the delay function below, where `retry` is 0 for the first retry. Which wait is possible before the retry with `retry = 3`?',
        code: plain(`BASE_MS = 100
CAP_MS = 2000

def delay_ms(retry):
    ceiling = min(CAP_MS, BASE_MS * 2 ** retry)
    return random.uniform(0, ceiling)`),
        correct: 'Any value between 0 and 800 ms',
        wrong: [
          'Exactly 800 ms every time',
          'Any value between 800 and 1,600 ms',
          'Any value between 0 and 2,000 ms',
        ],
        why: 'For `retry = 3` the exponential term is 100 x 8 = 800 ms, which is below the 2,000 ms cap, so the ceiling is 800 ms and the wait is drawn uniformly between 0 and 800 ms. This is full jitter: the exponential value is only an upper bound. Individual waits can be short, but on average they still grow, and no two clients share a schedule.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-resilient-code-idempotency',
    3,
    'A timeout tells the client nothing about whether the server did the work. What lets the server recognize a repeat of the same operation?',
    [
      {
        key: 'timeout-then-retry-charge',
        question:
          'A mobile client calls `POST /charges`. The charge succeeds on the server, but the response is lost and the client times out and retries. The customer is charged twice. Which change prevents this while keeping the retry?',
        correct:
          'The client sends the same idempotency key on every attempt, and the server returns the stored result for a key it has seen',
        wrong: [
          'The client waits twice as long before it retries, so that the first response can still arrive',
          'The server rejects any charge that arrives within five seconds of the previous one',
          'The client switches from POST to PUT, which makes the server apply the request only once',
        ],
        why: 'After a timeout the client cannot know whether the charge happened, so the retry must be safe to repeat. An idempotency key identifies the operation: the server records it atomically with the charge and answers a repeat with the original result. A longer wait only narrows the window, a time-based rule blocks legitimate charges, and an HTTP method has no effect unless the server implements idempotency.',
      },
      {
        key: 'key-choice',
        difficulty: 4,
        question:
          'An order API accepts an `Idempotency-Key` header and stores it with a conditional write. Customers still get duplicate orders when their app retries after a timeout. The client code is below. What is wrong?',
        code: plain(`async function placeOrder(cart) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await http.post("/orders", cart, {
        headers: { "Idempotency-Key": crypto.randomUUID() },
        timeout: 3000,
      });
    } catch (err) {
      await sleep(backoffWithJitter(attempt));
    }
  }
}`),
        correct:
          'A new key is generated for each attempt; the key must be created once per order and reused on retries',
        wrong: [
          'The key is random; it must be derived from the current time, so that the server can sort attempts',
          'The key is sent as a header; conditional writes only work when the key is in the body',
          'The timeout is too short; with a timeout of 30 seconds the retries would not be needed',
        ],
        why: 'The key has to name the operation, not the HTTP attempt. Because `randomUUID()` runs inside the loop, every retry looks like a new order to the server, and the conditional write never finds an existing key. Generating the key once before the loop makes all attempts carry the same key. A timestamp differs between attempts too, the header is as good as the body, and a longer timeout does not remove lost responses.',
      },
      {
        key: 'token-window',
        difficulty: 5,
        question:
          'A worker adds loyalty credits with the transaction below. The first call times out on the client although DynamoDB applied it. The worker is then paused by a deployment and sends the identical request, with the same token, 25 minutes later. What is the result?',
        code: json(`{
  "ClientRequestToken": "credit-order-88213",
  "TransactItems": [
    {
      "Update": {
        "TableName": "accounts",
        "Key": { "pk": { "S": "ACCOUNT#4410" } },
        "UpdateExpression": "ADD credits :c",
        "ExpressionAttributeValues": { ":c": { "N": "50" } }
      }
    }
  ]
}`),
        correct:
          'The credits are added a second time: the token is honored only for 10 minutes after the first request completes',
        wrong: [
          'Nothing changes: DynamoDB remembers a client request token for as long as the table exists',
          'The call fails with `IdempotentParameterMismatchException`, because the token was used before',
          'The call fails with `TransactionInProgressException`, because the first request never returned',
        ],
        why: '`ClientRequestToken` makes repeated `TransactWriteItems` calls idempotent only within a 10-minute window; after that the same token is treated as a new request, and an unconditional `ADD` is applied again. The mismatch error is for a reused token with different parameters inside the window, and the in-progress error is for a transaction that is still running. For longer gaps, record the operation id in the table with a condition in the same transaction.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-resilient-code-idempotency-design',
    3,
    'Imagine each operation being carried out twice. Is the final state the same as after once?',
    [
      {
        key: 'naturally-idempotent',
        question:
          'A function may run twice for the same input. Which of its operations are safe to repeat without any extra protection?',
        right: [
          '`PutItem` that writes the same complete item again',
          '`UpdateItem` with `SET orderStatus = :shipped`',
        ],
        wrong: [
          '`UpdateItem` with `ADD loyaltyPoints :earned`',
          '`SendMessage` to a standard SQS queue',
          '`Publish` to a standard SNS topic',
        ],
        why: 'Writing the same item again or setting an attribute to a fixed value leaves the same state however often it runs, so both are idempotent by nature. Adding to a counter changes the state on every run, and sending or publishing a message again creates a second message for consumers. Those need an idempotency key, a conditional write or deduplication.',
      },
      {
        key: 'consumer-redelivery',
        difficulty: 4,
        question:
          'A function reads payment requests from a standard SQS queue and calls a payment provider. Sometimes it crashes after the provider has charged the card but before the message is deleted, so the message is delivered again. Which measures make the redelivery harmless?',
        right: [
          'Send the provider the same idempotency key, taken from the payment request, on every attempt',
          'Record the payment id with a conditional write, and skip the charge when the id already exists',
        ],
        wrong: [
          'Enable long polling on the queue, so that each message is received only once',
          'Set the batch size to 1, so that a crash cannot affect more than one message',
          'Shorten the visibility timeout, so that the retry happens before the charge settles',
          'Increase the message retention period, so that the original delivery cannot expire',
        ],
        why: 'A standard queue delivers at least once, so the consumer has to make its effect repeatable: an idempotency key lets the provider return the original charge, and a conditional write on a business id lets the function detect work it has already done. Long polling changes how receives wait, a batch size of 1 still redelivers that one message, and timeouts and retention do not remove duplicates.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-resilient-code-timeouts',
    2,
    'Every wait needs a limit, and the limit of an inner call has to fit inside the limit of whatever is waiting for it.',
    [
      {
        key: 'no-timeout-hang',
        question:
          'A Lambda function with a 30-second timeout calls a partner API as shown. When the partner stops answering, every invocation runs for 30 seconds and ends with `Task timed out`. Which change lets the function fail quickly and answer with a useful error?',
        code: plain(`def handler(event, context):
    rates = requests.get("https://partner.example.com/rates").json()
    return {"statusCode": 200, "body": json.dumps(quote(event, rates))}`),
        correct:
          'Set a timeout of a few seconds on the HTTP call and handle the timeout error in the function',
        wrong: [
          'Raise the function timeout to the maximum, so that the partner has more time to answer',
          'Give the function more memory, so that the partner’s response is processed faster',
          'Wrap the call in a loop that repeats it until the partner API answers',
        ],
        why: 'Without a client timeout the call waits as long as the connection stays open, and the only limit left is the function timeout, which kills the invocation with no chance to respond. A short timeout on the call returns control to the code, which can retry once, fall back or return a clear error. A longer function timeout or a loop makes invocations hang longer, and memory does not help a call that never answers.',
      },
      {
        key: 'timeout-budget',
        difficulty: 4,
        question:
          'A REST API (integration timeout 29 seconds) invokes a Lambda function that calls DynamoDB through an SDK client. Which set of settings ensures that the function can always return its own error response before API Gateway gives up?',
        correct:
          'SDK: 3 s per attempt, 3 attempts. Function timeout: 15 s. Integration timeout: 29 s',
        wrong: [
          'SDK: 60 s per attempt, 3 attempts. Function timeout: 29 s. Integration timeout: 29 s',
          'SDK: 10 s per attempt, 3 attempts. Function timeout: 20 s. Integration timeout: 29 s',
          'SDK: 3 s per attempt, 3 attempts. Function timeout: 60 s. Integration timeout: 29 s',
        ],
        why: 'Timeouts must shrink from the outside in: all SDK attempts together (about 9 seconds plus short backoff waits) fit inside the 15-second function timeout, which fits inside the 29-second integration timeout. With 60-second attempts the function is killed in the middle of the first call; three 10-second attempts can exceed a 20-second function timeout; and a 60-second function can outlive API Gateway, so the client gets a 504 while the function keeps working.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-resilient-code-sdk-retry-config',
    3,
    'Read the settings literally: what counts as an attempt, and what each retry mode adds on top of plain retries.',
    [
      {
        key: 'max-attempts-meaning',
        question:
          'A service runs with the environment below. One of its SDK calls is throttled every time. How many requests does the SDK send for that call before it raises the error?',
        code: plain(`AWS_RETRY_MODE=standard
AWS_MAX_ATTEMPTS=3`),
        correct: 'Three: the initial request and up to two retries',
        wrong: [
          'Four: the initial request and up to three retries',
          'One: `standard` mode retries only network errors, not throttling',
          'An unlimited number, until the calling function runs out of time',
        ],
        why: '`AWS_MAX_ATTEMPTS` is the total number of attempts including the first request, so 3 means one request plus at most two retries, with exponential backoff and jitter in between. Throttling errors are among the errors that `standard` mode retries. A value of 1 switches retries off. After the last attempt the SDK raises the error to the application.',
      },
      {
        key: 'adaptive-when',
        difficulty: 4,
        question:
          'A team wants to try `AWS_RETRY_MODE=adaptive`, which adds a client-side rate limiter that slows a client down when the service throttles it. For which workload is this mode the better fit?',
        correct:
          'A nightly batch job whose client writes to one DynamoDB table and is throttled often',
        wrong: [
          'A multi-tenant API whose shared client calls many tables and queues for different tenants',
          'A checkout handler that must send its first request without any added delay',
          'A function that fails with `AccessDeniedException` on some of its calls',
        ],
        why: 'The adaptive rate limiter works per client and can delay even the first attempt of a call, slowing every request that goes through that client. That suits a latency-tolerant job that hammers a single resource. With a shared client, throttling on one tenant’s resource would slow all the others, a latency-sensitive path should not have its first request delayed, and access errors are not retried in any mode.',
      },
      {
        key: 'retry-quota',
        difficulty: 5,
        question:
          'During an impairment of a downstream AWS service, a busy service configured as shown first logs errors with `RetryAttempts: 2` for several minutes, and then mostly errors with `RetryAttempts: 0` that return almost immediately. Nothing was redeployed. What explains the change?',
        code: plain(`AWS_RETRY_MODE=standard
AWS_MAX_ATTEMPTS=3`),
        correct:
          'The client’s retry quota is used up, so the SDK returns errors without retrying until calls succeed again',
        wrong: [
          'The earlier failed calls consumed the three attempts, which are shared by all calls of the client',
          'The SDK has switched itself to `adaptive` mode, which blocks requests while a service is throttling',
          'The service now returns validation errors, which the SDK never retries in `standard` mode',
        ],
        why: 'In `standard` mode each client has a retry quota: a token bucket that every retry draws from and that successful calls refill. When most calls keep failing, the bucket empties and the SDK stops retrying, so the application fails fast and the struggling service gets less traffic; a simple form of circuit breaking. Maximum attempts apply to each call separately, the mode never changes by itself, and nothing in the evidence points to validation errors.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-resilient-code-circuit-breaker',
    2,
    'What should a caller do with the next request when the last twenty calls to a dependency have all failed?',
    [
      {
        key: 'open-state',
        question:
          'A client wrapper counts failures of a dependency. After five consecutive failures it stops calling the dependency for 30 seconds and returns an error or a fallback at once. What is this pattern called, and which state is it in during those 30 seconds?',
        correct: 'A circuit breaker in the open state',
        wrong: [
          'Exponential backoff in its capped state',
          'A dead-letter queue in the redrive state',
          'A bulkhead in the saturated state',
        ],
        why: 'A circuit breaker watches calls to a dependency and, after too many failures, opens: calls fail fast without touching the dependency, which protects the caller’s threads and gives the dependency room to recover. After the cool-down it lets a trial call through (half-open) and closes again on success. Backoff spaces out the retries of a single call, a dead-letter queue stores failed messages, and a bulkhead limits concurrency.',
      },
      {
        key: 'retry-vs-breaker',
        difficulty: 4,
        question:
          'A web service calls a pricing dependency with a 10-second timeout and 4 retries per request. The dependency goes down for ten minutes. All worker threads of the web service end up waiting on pricing, and even pages that do not need prices stop responding. Which change protects the web service best?',
        correct:
          'Add a circuit breaker around the pricing calls that fails fast while pricing is down, with a fallback for the price',
        wrong: [
          'Raise the retries to 8 per request, so that more requests survive the outage',
          'Remove the jitter from the retry delays, so that the retries finish sooner',
          'Raise the timeout to 30 seconds, so that slow answers are not counted as failures',
        ],
        why: 'Retries help with brief faults; during a long outage every request spends close to a minute holding a thread, which starves unrelated pages. A circuit breaker notices the failure rate and rejects pricing calls immediately, so threads are freed and the page can render with a fallback. More retries or longer timeouts hold threads longer, and removing jitter synchronizes the load on a dependency that is trying to recover.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-resilient-code-graceful-degradation',
    3,
    'Which parts of the response can the user do without, and which parts must never be guessed?',
    [
      {
        key: 'recommendations-fallback',
        difficulty: 1,
        question:
          'A product page shows the product, its price and a “You may also like” list from a recommendations service. The recommendations service is down. Which behavior is graceful degradation?',
        correct:
          'Show the product and price, and leave out the recommendations or show a default list',
        wrong: [
          'Return an error page, because the page could not be built completely',
          'Keep the request waiting until the recommendations service is back',
          'Show the recommendations of another, randomly chosen customer',
        ],
        why: 'Graceful degradation keeps the core function working when an optional dependency fails: the customer can still see and buy the product, with a reduced or generic extra. Failing the whole page turns a small outage into a large one, waiting ties up resources and the user, and showing another customer’s data is a privacy problem rather than a fallback.',
      },
      {
        key: 'critical-dependency',
        difficulty: 4,
        question:
          'A developer adds the fallback below, so that checkout “degrades gracefully” when the payment gateway is slow. What is wrong with it?',
        code: plain(`def authorize(order):
    try:
        return gateway.authorize(order, timeout=3)
    except GatewayTimeout:
        log.warning("gateway slow, using fallback")
        return {"approved": True, "authorizationId": None}`),
        correct:
          'A fallback must not invent a successful result for a critical step; the order should fail clearly or be held as pending',
        wrong: [
          'A fallback must retry the gateway at least three times before it returns the approval',
          'A fallback must not log a warning, because the log hides the failure from monitoring',
          'A fallback must use a timeout of at least 30 seconds, so that slow approvals are not missed',
        ],
        why: 'Degrading means doing less, not pretending. An approval that was never given ships goods that were not paid for. For a step whose result must be true, the safe choices are an honest error or an explicit pending state that is resolved later, for example through a queue. Retries or a longer timeout do not make an invented approval real, and the log line is not the problem.',
      },
      {
        key: 'degrade-under-constraints',
        difficulty: 5,
        question:
          'An order API writes the order to DynamoDB, gets tax rates from a tax service, and fetches recommendations for the confirmation page. Finance accepts tax rates that are up to 24 hours old, and the code keeps the rates it last fetched with their fetch time. The tax service starts timing out. Which behavior is correct?',
        correct:
          'Use the stored rates if they are less than 24 hours old and mark the order; otherwise reject the order with a clear error',
        wrong: [
          'Reject every order with HTTP 503 until the tax service answers again',
          'Accept the order with zero tax and correct the amount when the service is back',
          'Keep retrying the tax service inside the request until it answers, however long that takes',
        ],
        why: 'The business rule defines the fallback: rates up to a day old are acceptable, so serving them (and flagging the order) keeps sales going without breaking the rule, and once they are too old an honest failure is the only correct answer. Rejecting everything ignores a fallback that finance has approved, zero tax produces wrong totals that must be collected later, and unbounded retries hang every request.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-resilient-code-degradation-techniques',
    3,
    'For each option ask whether the user still gets something correct and useful, and whether the failing dependency gets relief.',
    [
      {
        key: 'fallback-options',
        question:
          'A dashboard depends on a statistics service that is failing. Which responses are examples of graceful degradation?',
        right: [
          'Serve the last cached statistics, labeled with the time they were computed',
          'Turn the statistics panel off with a feature flag and render the rest of the dashboard',
        ],
        wrong: [
          'Retry the statistics call until it succeeds while the dashboard request waits',
          'Return HTTP 200 with an empty page, so that monitoring does not report errors',
          'Let the exception propagate, so that the whole dashboard answers with HTTP 500',
        ],
        why: 'Stale but labeled data and a disabled optional feature both keep the dashboard useful and tell the truth about what is missing. Retrying without limit blocks the user and adds load to a failing service, an empty 200 hides the failure from users and operators alike, and a 500 for the whole page lets one optional dependency take everything down.',
      },
      {
        key: 'partial-batch',
        difficulty: 4,
        question:
          'A loader writes 25 items with `BatchWriteItem`. The call returns HTTP 200 with the response below. How should the code continue?',
        code: json(`{
  "UnprocessedItems": {
    "readings": [
      { "PutRequest": { "Item": { "pk": { "S": "SENSOR#19" }, "ts": { "N": "1798230000" } } } },
      { "PutRequest": { "Item": { "pk": { "S": "SENSOR#22" }, "ts": { "N": "1798230000" } } } }
    ]
  }
}`),
        right: [
          'Send only the two unprocessed items again',
          'Wait with exponential backoff before each resend',
        ],
        wrong: [
          'Treat the batch as written, because the status code is 200',
          'Resend all 25 items at once in a tight loop until the list is empty',
          'Catch `ClientError`, which the SDK raises for unprocessed items',
          'Delete the 23 written items, so that the batch can be repeated as a whole',
        ],
        why: 'A batch write is not atomic: DynamoDB writes what it can and returns the rest in `UnprocessedItems`, usually because of throttling, without raising an error. The caller has to resend just those items, and backing off first gives the table time to recover capacity. Ignoring the list loses data, hammering the table prolongs the throttling, and nothing needs to be rolled back.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-resilient-code-throttling-response',
    3,
    'The server is asking the client to slow down. Which reactions actually reduce the pressure?',
    [
      {
        key: 'client-429',
        question:
          'A partner’s client receives the response below from an API. Which client behaviors are appropriate?',
        code: plain(`HTTP/1.1 429 Too Many Requests
Retry-After: 2
Content-Type: application/json

{"message": "Too Many Requests"}`),
        right: [
          'Wait at least as long as the `Retry-After` header says before the next attempt',
          'Increase the wait exponentially, with jitter, if further attempts are throttled too',
        ],
        wrong: [
          'Open more parallel connections, so that some of the requests get through',
          'Retry immediately, because a 4xx status means the next call starts with a clean slate',
          'Stop retrying altogether, because a 429 marks the request as invalid',
        ],
        why: 'A 429 is a request to slow down, and it is retryable: honoring `Retry-After` and backing off with jitter lowers the request rate until the limit is no longer exceeded. More connections and immediate retries increase the rate and prolong the throttling. The request is not invalid; unlike other 4xx errors, throttling passes without any change to the request.',
      },
    ],
  ),
];

// ---------------------------------------------------------------------------
// awsd-api-development (1.1.4)
// ---------------------------------------------------------------------------

const orderModel = json(`{
  "$schema": "http://json-schema.org/draft-04/schema#",
  "title": "NewOrderLine",
  "type": "object",
  "required": ["sku", "qty"],
  "properties": {
    "sku": { "type": "string" },
    "qty": { "type": "integer", "minimum": 1 }
  }
}`);

const apiDevelopment: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsd-api-development-rest-or-http',
    2,
    'List the gateway features the requirement names, then check which API type offers each of them.',
    [
      {
        key: 'needs-validation-keys',
        question:
          'A partner API must give each partner its own API key with a request quota, and must reject malformed request bodies before any backend code runs. Which API Gateway API type provides both features?',
        correct: 'A REST API',
        wrong: ['An HTTP API', 'A WebSocket API', 'Either a REST API or an HTTP API'],
        why: 'API keys with usage plans and request validation against models are features of REST APIs. HTTP APIs are the lighter and cheaper type and leave both out, so with an HTTP API the keys and the body checks would have to be implemented in backend code. WebSocket APIs are for two-way connections, not for request and response APIs.',
      },
      {
        key: 'simple-proxy',
        question:
          'A new API only has to check a JWT from the company’s identity provider and pass each request to a Lambda function, which does all validation itself. No API keys, caching or body transformations are needed, and cost should be as low as possible. Which API type fits?',
        correct: 'An HTTP API, which covers these needs at a lower price than a REST API',
        wrong: [
          'A REST API, because only REST APIs can invoke Lambda functions',
          'A REST API, because only REST APIs can be deployed to stages',
          'A WebSocket API, because Lambda needs a connection that stays open',
        ],
        why: 'HTTP APIs support Lambda proxy integrations, JWT authorizers and stages, and they are designed with fewer features so that they cost less. A REST API would also work, but its additional features (API keys, request validation, mapping templates, caching) are not needed here, so the cost requirement decides. Lambda needs no persistent connection.',
      },
      {
        key: 'body-transform',
        difficulty: 3,
        question:
          'A public API must accept a modern JSON body and forward it to a legacy HTTP backend in a different JSON shape. The backend cannot change, and the team does not want to run code just to reshape the body. What should the developer use?',
        correct: 'A REST API with a mapping template on the integration request',
        wrong: [
          'An HTTP API with parameter mapping on the route’s integration',
          'An HTTP API with a request validator and a model for the new shape',
          'A REST API with HTTP proxy integration, which converts bodies automatically',
        ],
        why: 'Transforming a request body in the gateway is done with a mapping template, which only REST APIs with a non-proxy integration support. Parameter mapping in HTTP APIs can change headers, query strings and paths, but not the body, and HTTP APIs have no request validators. A proxy integration passes the body through unchanged; that is what “proxy” means.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-api-development-api-type-features',
    3,
    'Some features exist in both API types; others were left out of HTTP APIs to keep them simple and cheap.',
    [
      {
        key: 'rest-only',
        question: 'Which of these features are available in REST APIs but not in HTTP APIs?',
        right: [
          'Validating the request body against a model',
          'Transforming the request body with a mapping template',
        ],
        wrong: [
          'Lambda proxy integrations',
          'Authorizers that verify a JSON Web Token',
          'Custom domain names',
          'A CORS configuration for the API',
        ],
        why: 'Request validation and body transformation with mapping templates belong to REST APIs only, together with API keys, usage plans and caching. Both API types integrate with Lambda as a proxy, can verify JWTs with an authorizer, can be served under a custom domain name and have a way to configure CORS.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-api-development-proxy-or-custom',
    3,
    'With a proxy integration API Gateway forwards the request as it is; with a non-proxy integration you decide what the backend sees.',
    [
      {
        key: 'what-proxy-passes',
        difficulty: 1,
        question:
          'A REST API method uses Lambda proxy integration. What does the function receive when a client calls the method?',
        correct:
          'One event object that describes the whole request: method, path, headers, query string and the body as a string',
        wrong: [
          'Only the parsed request body; headers and query string are dropped by API Gateway',
          'Only the fields that a mapping template has selected from the request',
          'Nothing until the function calls API Gateway back to fetch the request',
        ],
        why: 'A proxy integration hands the complete request to the function in a fixed event format and expects a response object with `statusCode`, headers and `body` in return. Nothing is selected or transformed in between, so the function does the routing, parsing and validation. Selecting fields with a mapping template is how a non-proxy integration works.',
      },
      {
        key: 'custom-passthrough',
        question:
          'A REST API method uses a Lambda non-proxy (custom) integration with no mapping templates and the default passthrough behavior. A client sends the request below. What is the event that the function receives?',
        code: plain(`POST /prod/items?debug=1 HTTP/1.1
Content-Type: application/json
X-Trace: 7f3a

{"qty": 2}`),
        correct: 'Only the body: `{"qty": 2}`',
        wrong: [
          'An object with `headers`, `queryStringParameters` and a `body` string',
          'The body plus a `params` object that holds the query string and headers',
          'An empty object, because nothing passes without a mapping template',
        ],
        why: 'Without a mapping template a non-proxy integration passes the request payload through unchanged, and the payload is just the body. The query string parameter and the header are not part of it; to give them to the function, a mapping template must copy them in, for example with `$input.params`. The object with `headers` and `queryStringParameters` is the event of a proxy integration.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-api-development-proxy-response',
    4,
    'Check which API type and payload format version the integration uses: they decide how a function’s return value is turned into an HTTP response.',
    [
      {
        key: 'http-api-inferred',
        question:
          'An HTTP API route uses a Lambda integration with payload format version 2.0. For `POST /orders` the function returns the value below. What does the client receive?',
        code: plain(`def handler(event, context):
    order = create_order(json.loads(event["body"]))
    return {"orderId": order.id, "state": "created"}`),
        correct: 'Status 200 with the returned object as a JSON body',
        wrong: [
          'Status 502, because the response has no `statusCode` and `body`',
          'Status 201, because API Gateway maps a successful POST to Created',
          'Status 204 with an empty body, because no `body` field was returned',
        ],
        why: 'With format 2.0, when the function returns valid JSON without a `statusCode`, API Gateway infers the response: status 200, content type `application/json`, and the returned value as the body. To send 201 the function has to return the full form with `statusCode: 201` and a string `body`. A REST API proxy integration, by contrast, treats a response without `statusCode` as malformed and answers 502.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-api-development-mapping-templates',
    3,
    'Evaluate the template piece by piece: where each value comes from, and whether it is inserted as text or as JSON.',
    [
      {
        key: 'what-is',
        difficulty: 1,
        question: 'In an API Gateway REST API, what is a mapping template?',
        correct:
          'A script in Velocity Template Language that transforms a request or response payload between the client and the backend',
        wrong: [
          'A JSON Schema document that describes which request bodies the method accepts',
          'A list of API keys and the request quota that applies to each of them',
          'A CloudFormation snippet that creates the resources and methods of an API',
        ],
        why: 'Mapping templates are written in Velocity Template Language (VTL) and run inside API Gateway: on the integration request they build the payload the backend receives, and on the integration response they build what the client receives. A JSON Schema document describing bodies is a model, keys with quotas belong to usage plans, and templates that create resources are infrastructure as code.',
      },
      {
        key: 'read-template',
        question:
          'The method `POST /orders/{id}` has the integration request template below. A client sends `POST /orders/42?notify=true` with the body `{"items": [{"sku": "A1"}], "note": "gift"}`. What does the backend receive?',
        code: plain(`{
  "orderId": "$input.params('id')",
  "items": $input.json('$.items'),
  "requestId": "$context.requestId"
}`),
        correct:
          'An object with `orderId` "42", the `items` array and a request id; `note` and `notify` are not included',
        wrong: [
          'The original body with `orderId` and `requestId` added to it, so `note` is kept',
          'An object with `orderId` "42" and `items` as a string of escaped JSON; `note` is not included',
          'The original body unchanged, because templates apply only to query strings and headers',
        ],
        why: "A mapping template replaces the payload with exactly what it produces. `$input.params('id')` reads the path parameter, `$input.json('$.items')` inserts that part of the body as JSON, and `$context.requestId` adds the request id. Nothing refers to `note` or to the `notify` parameter, so the backend never sees them. Because `$input.json` is not wrapped in quotes, `items` stays an array.",
      },
      {
        key: 'json-in-quotes',
        difficulty: 4,
        question:
          'With the template below and the request body `{"name": "Ada"}`, the backend rejects the payload as invalid JSON. What is the fix?',
        code: plain(`{
  "customer": "$input.json('$.name')"
}`),
        correct:
          'Remove the quotation marks around the expression: `$input.json` returns the value as JSON, with its own quotes',
        wrong: [
          'Replace `$input.json` with `$input.body`, which returns only the field that is named',
          'Escape the dollar sign of `$.name`, because VTL reads it as an undefined variable',
          'Register the template under a second content type, so that it is applied twice',
        ],
        why: '`$input.json(\'$.name\')` evaluates to the JSON text `"Ada"`, including the quotation marks, so wrapping it in quotes produces `""Ada""`, which is not valid JSON. Either drop the outer quotes or use `$input.path(\'$.name\')`, which returns the bare value, inside quotes. `$input.body` is the whole raw payload, and the JSONPath inside the string is not a VTL variable.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-api-development-passthrough',
    4,
    'Look up three things: which content types have a template, which content type the request states, and what the passthrough setting says about the rest.',
    [
      {
        key: 'never-415',
        question:
          'A non-proxy integration is configured as shown. A client sends a request with the header `Content-Type: text/xml` and an XML body. What happens?',
        code: plain(`Integration request
  Mapping templates:      application/json
  passthroughBehavior:    NEVER`),
        correct: 'API Gateway rejects the request with 415 Unsupported Media Type',
        wrong: [
          'The XML body is passed to the backend unchanged',
          'The XML body is converted to JSON and then transformed by the template',
          'API Gateway rejects the request with 400 Bad Request, as for a failed validation',
        ],
        why: 'With `NEVER`, a request whose content type has no mapping template is not passed through: API Gateway answers 415 and the backend is not called. Passing the body on unchanged is the behavior of `WHEN_NO_MATCH`. API Gateway does not convert between formats by itself, and 400 is the status of a request validator, which is a separate feature.',
      },
      {
        key: 'no-content-type',
        difficulty: 5,
        question:
          'A non-proxy integration has one mapping template, for `application/json`, and `passthroughBehavior` is `NEVER`. A script sends the request below, without a `Content-Type` header. What happens?',
        code: plain(`POST /prod/readings HTTP/1.1
Host: api.example.com

{"sensor": "s-19", "value": 21.4}`),
        correct:
          'The body is transformed with the `application/json` template, because that content type is assumed when the header is missing',
        wrong: [
          'The request is rejected with 415, because a missing content type matches no template under `NEVER`',
          'The body is passed through unchanged, because without a content type no template can be selected',
          'The request is rejected with 400, because API Gateway requires a `Content-Type` header on POST requests',
        ],
        why: 'When a request has no `Content-Type` header, API Gateway treats the payload as `application/json`. A template exists for that type, so it is applied, whatever the passthrough setting is. The 415 would occur under `NEVER` if the assumed or stated type had no template, for example if the only template were for `application/xml`. A missing header alone does not cause a 400.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-api-development-validation',
    3,
    'A request validator has two switches (parameters and body), checks parameters only for presence, and picks the model by content type.',
    [
      {
        key: 'where-rejected',
        difficulty: 2,
        question:
          'A REST API method has a request validator and a model that requires `sku`. A client sees the exchange below, and the Lambda function behind the method has no log entry for the request. What produced the response?',
        code: plain(`POST /prod/orders HTTP/1.1
Content-Type: application/json

{}

HTTP/1.1 400 Bad Request
{"message": "Invalid request body"}`),
        correct: 'API Gateway: the validator rejected the body before the integration was called',
        wrong: [
          'The Lambda function: it returned 400, and its log entry is delayed',
          'The Lambda service: it refuses to invoke functions with an empty event',
          'The client SDK: it validated the body locally and never sent the request',
        ],
        why: 'Request validation happens in API Gateway before the integration request. When the body does not match the model, API Gateway answers 400 itself and the backend is never invoked, which is why the function has no log entry. That saves backend invocations and lets the function concentrate on business rules. An empty JSON object is a valid Lambda event, and the response shown came from the server.',
      },
      {
        key: 'body-not-validated',
        question:
          'The method `POST /transfers` requires the query string parameter `from` and has a model in which `amount` is a number. Its validator is shown below. A client sends `POST /transfers?from=acc-1` with the body `{"amount": "ten"}`. What happens?',
        code: json(`{
  "name": "params-only",
  "validateRequestParameters": true,
  "validateRequestBody": false
}`),
        correct: 'The request reaches the backend: this validator does not check the body',
        wrong: [
          'API Gateway returns 400, because `amount` is not a number',
          'API Gateway returns 400, because a model always validates the body',
          'API Gateway returns 415, because the body does not match the model',
        ],
        why: 'A validator checks only what it is switched on for. Here it verifies that required parameters are present (`from` is), and `validateRequestBody` is false, so the model is not applied even though it is attached to the method. To reject the body, the method needs a validator with `validateRequestBody` set to true. A 415 is about content types without a mapping template, not about models.',
      },
      {
        key: 'existence-only',
        difficulty: 4,
        question:
          'A method declares the query string parameter `limit` as required and uses a validator that validates request parameters. The backend expects an integer. A client calls `GET /orders?limit=abc`. What does API Gateway do?',
        correct:
          'It forwards the request: parameter validation checks that `limit` is present and not blank, not its type',
        wrong: [
          'It returns 400, because parameter validation checks each value against the type the backend expects',
          'It returns 400, because query string values must be numeric unless a model says otherwise',
          'It forwards the request after converting `abc` to 0, the default for an invalid integer',
        ],
        why: 'For request parameters, API Gateway only checks that required ones are included and not blank. It has no type or format rules for them, so `limit=abc` passes and the backend must validate the value. Type and range rules exist only for bodies, through a model’s JSON Schema. API Gateway never rewrites parameter values.',
      },
      {
        key: 'content-type-skip',
        difficulty: 5,
        question:
          'A method has a validator with `validateRequestBody` set to true and the request models below, and it uses Lambda proxy integration. A client sends an invalid body with the header `Content-Type: text/plain`, and the function is invoked with it. Why?',
        code: json(`{
  "requestModels": {
    "application/json": "TransferRequest"
  }
}`),
        correct:
          'No model is registered for `text/plain`, so API Gateway performed no body validation for this request',
        wrong: [
          'Request validators are skipped for proxy integrations and apply to non-proxy integrations only',
          'The model is evaluated after the integration returns, so the function always runs first',
          'A validator that validates the body ignores it unless parameters are validated as well',
        ],
        why: 'The model used for validation is chosen by the content type of the request. When no model matches that content type, validation is simply not performed and the request goes on to the integration. Registering the model under the key `$default` makes it apply whatever the content type is. Validators work the same for proxy and non-proxy integrations and always run before the integration.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-api-development-validation-model',
    3,
    'A model is a JSON Schema: check each body against the required list and the rule for each property, and nothing else.',
    [
      {
        key: 'model-schema',
        question:
          'A method validates request bodies against the model below. Which request bodies does API Gateway reject with status 400?',
        code: orderModel,
        right: ['`{"sku": "A1", "qty": 0}`', '`{"sku": "A1"}`'],
        wrong: [
          '`{"sku": "A1", "qty": 3}`',
          '`{"qty": 2, "sku": "B7"}`',
          '`{"sku": "A1", "qty": 1, "note": "gift"}`',
        ],
        why: 'The schema requires both `sku` and `qty`, and `qty` must be an integer of at least 1. A quantity of 0 breaks the minimum, and a body without `qty` breaks the required list. The order of properties does not matter, and because the schema does not set `additionalProperties` to false, an extra `note` property is allowed.',
      },
      {
        key: 'setup-steps',
        difficulty: 4,
        question:
          'A developer wants a REST API to reject invalid bodies on `POST /orders` before the backend is called. Which pieces of configuration are needed for that?',
        right: [
          'A model with the JSON Schema, set as the request model of the method for its content type',
          'A request validator that validates the body, assigned to the method',
        ],
        wrong: [
          'A mapping template on the integration request that copies the body',
          'A customized `BAD_REQUEST_BODY` gateway response for the API',
          'A usage plan that is associated with the stage of the API',
          'A Lambda authorizer that inspects the body of each request',
        ],
        why: 'Body validation needs the rule and the switch: a model that holds the JSON Schema, attached to the method for a content type, and a request validator with body validation on, assigned to that method. A mapping template transforms and does not reject, a customized gateway response only changes how the 400 looks, a usage plan limits request rates, and authorizers decide about identity, not payloads.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-api-development-gateway-responses',
    3,
    'Which component writes the response when the backend was never reached?',
    [
      {
        key: 'customize-400',
        question:
          'When request validation fails, clients of a REST API receive `{"message": "Invalid request body"}`. The team wants every validation failure to return its own error format, such as `{"code": "INVALID_BODY"}`. Where is this configured?',
        correct: 'In the `BAD_REQUEST_BODY` gateway response of the API',
        wrong: [
          'In the integration response of each method, with a template for status 400',
          'In the Lambda function, by catching the validation error and formatting it',
          'In the model, by adding the error format next to the schema of the body',
        ],
        why: 'Errors that API Gateway produces by itself, before or instead of calling the integration, are gateway responses, and each type can be customized with its own status code, headers and body template. `BAD_REQUEST_BODY` is the type for a failed body validation. The integration response and the function are never involved, because the integration is not called, and a model only describes valid bodies.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-api-development-status-mapping',
    3,
    'First establish the integration type. A proxy integration takes the status from the function’s response; a non-proxy integration takes it from the integration responses configured in API Gateway.',
    [
      {
        key: 'proxy-status',
        difficulty: 2,
        question:
          'A function behind a Lambda proxy integration looks up an order. When the order does not exist, the client should receive HTTP 404 with a JSON message. What should the function do?',
        correct:
          'Return a response object with `statusCode` 404 and the message as a string `body`',
        wrong: [
          'Raise an exception whose name is `NotFound`, which API Gateway turns into a 404',
          'Return `None`, which API Gateway turns into a 404 for the requested resource',
          'Set a `status` attribute on the `context` object before the function returns',
        ],
        why: 'With a proxy integration the function’s return value is the HTTP response: API Gateway sends whatever `statusCode`, headers and `body` it contains. An expected outcome such as “not found” is therefore returned, not thrown. An unhandled exception or a `None` result is not a valid proxy response and reaches the client as a 502, and the context object has no way to set a status.',
      },
      {
        key: 'error-200',
        question:
          'A method uses a Lambda non-proxy (custom) integration with only the default integration response. The function raises `Exception("NotFound: order 9")`. The client receives the response below. Why is the status 200?',
        code: plain(`HTTP/1.1 200 OK
Content-Type: application/json

{"errorMessage": "NotFound: order 9", "errorType": "Exception", "stackTrace": ["..."]}`),
        correct:
          'No integration response matches the error, so the default one, which is mapped to status 200, is used',
        wrong: [
          'Lambda functions always answer 200 to API Gateway, and nothing in the API can change the status',
          'The function succeeded and returned the error object as its normal result on purpose',
          'The client cached an earlier 200 response for the same URL and received it again',
        ],
        why: 'In a non-proxy integration the function’s error comes back to API Gateway as a JSON object, and the status code is chosen by the integration responses. With only the default response, every result, errors included, is sent as 200. Adding an integration response with a selection pattern (the “Lambda error regex”) for a status such as 404, and declaring that status as a method response, makes errors visible to clients.',
      },
      {
        key: 'selection-pattern',
        difficulty: 4,
        question:
          'A Lambda non-proxy integration has the integration responses below, and each status code is declared as a method response. The function raises `Exception("NotFound: order 9 does not exist")`. Which status does the client receive?',
        code: plain(`Integration responses
  selectionPattern: (default)       statusCode: 200
  selectionPattern: NotFound.*      statusCode: 404
  selectionPattern: Invalid.*       statusCode: 400`),
        correct: '404',
        wrong: ['200', '400', '502'],
        why: 'API Gateway matches each selection pattern, a regular expression, against the `errorMessage` of the Lambda error. The message starts with `NotFound`, so `NotFound.*` matches and its integration response, with status 404, is used. The default response applies when no pattern matches, `Invalid.*` does not match this message, and a 502 would point to a malformed proxy response, which does not exist in a non-proxy integration.',
      },
      {
        key: 'proxy-thrown-error',
        difficulty: 5,
        question:
          'A REST API method uses Lambda proxy integration. For invalid input the function raises `ValueError("Invalid quantity")`, and clients receive `502 {"message": "Internal server error"}`. The team added an integration response with the selection pattern `Invalid.*` and status 400, but clients still get 502. What makes clients receive a 400?',
        correct:
          'Catch the error in the function and return a response with `statusCode` 400; proxy integrations do not use integration response mappings',
        wrong: [
          'Declare 400 as a method response, which activates the selection pattern for a proxy integration',
          'Change the selection pattern to `.*`, so that it also matches the stack trace in the error object',
          'Set the status code of the `DEFAULT_5XX` gateway response to 400, so that function errors become client errors',
        ],
        why: 'Selection patterns belong to non-proxy integrations. With a proxy integration API Gateway expects the function to return the response itself; an unhandled exception yields an error object instead of that format, which API Gateway reports as 502. The function has to catch expected errors and return `statusCode: 400`. Changing `DEFAULT_5XX` would relabel every server-side failure, including real outages, as a client error.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-api-development-gateway-errors',
    4,
    'Separate the status codes a function chooses from the ones API Gateway has to make up because it did not get a usable response.',
    [
      {
        key: 'gateway-5xx',
        question:
          'A REST API uses Lambda proxy integration. In which situations does API Gateway itself generate a 5xx response, instead of passing on a status code chosen by the function?',
        right: [
          'The function returns `{"message": "ok"}`, without a `statusCode`',
          'The function is still running when the integration timeout expires',
        ],
        wrong: [
          'The function returns `statusCode` 500 with an error message as its body',
          'A request validator finds that a required header is missing',
          'The caller has used up the quota of its usage plan',
        ],
        why: 'A REST API proxy integration requires the response format with `statusCode` and a string `body`; anything else is a malformed response, reported as 502. When the function does not answer within the integration timeout, API Gateway returns 504. A 500 that the function returns is the function’s own choice, a failed validation is a 400, and an exhausted quota is a 429; both of those are 4xx gateway responses.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-api-development-transformations',
    3,
    'Which integration types let API Gateway change what passes through, and which parts of a request can each API type change?',
    [
      {
        key: 'gateway-only',
        question:
          'Which of these transformations can be configured in API Gateway itself, without changing backend code?',
        right: [
          'Renaming a field of the JSON request body in a REST API non-proxy integration',
          'Copying a query string parameter into a header of the integration request',
        ],
        wrong: [
          'Rewriting the response body of a Lambda proxy integration with a mapping template',
          'Reshaping the JSON request body of an HTTP API route with a mapping template',
          'Decrypting an encrypted field of the request body before the backend sees it',
        ],
        why: 'In a REST API non-proxy integration, mapping templates reshape bodies, and parameter mappings move values between path, query string and headers; HTTP APIs offer parameter mapping too. A proxy integration passes responses through, so there is no place for a response template. HTTP APIs have no body mapping templates, and API Gateway templates cannot call AWS KMS to decrypt data.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-api-development-proxy-event',
    3,
    'Picture the event of a proxy integration as a description of the raw HTTP request, before any parsing.',
    [
      {
        key: 'event-fields',
        question:
          'A function receives events from a REST API through Lambda proxy integration. Which statements about the event are correct?',
        right: [
          'The request body arrives as a string, which the function has to parse itself',
          'Query string parameters arrive in `queryStringParameters`, which is null when there are none',
        ],
        wrong: [
          'A JSON request body arrives already parsed into an object',
          'Path parameters are merged into the body under their names',
          'Request headers are left out unless a mapping template adds them',
        ],
        why: 'The proxy event describes the request without interpreting it: `body` is always a string (Base64 when `isBase64Encoded` is true), and `queryStringParameters`, `pathParameters` and `headers` are separate fields, with null where nothing was sent. Code that reads `event["queryStringParameters"]["page"]` without a null check fails for requests without a query string. No mapping template is involved in a proxy integration.',
      },
    ],
  ),
];

// ---------------------------------------------------------------------------
// awsd-sdk-apis (1.1.5, 1.1.7)
// ---------------------------------------------------------------------------

const sdkApis: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsd-sdk-apis-region-resolution',
    2,
    'A client sends requests to one Region. Work out where that Region came from: the code, the environment or the shared configuration.',
    [
      {
        key: 'explicit-wins',
        question:
          'A script runs with the environment variable `AWS_DEFAULT_REGION=us-east-1` and creates the client below. Which Region receives its requests?',
        code: plain(`s3 = boto3.client("s3", region_name="eu-west-1")
s3.list_buckets()`),
        correct: '`eu-west-1`: a Region set in code takes precedence over the environment',
        wrong: [
          '`us-east-1`: environment variables take precedence over values in code',
          'Both Regions: the SDK sends the request to each configured Region in turn',
          'Neither: the SDK refuses to create a client when two Regions are configured',
        ],
        why: 'SDK settings are resolved in a fixed order: a value given explicitly in code wins, then environment variables, then the shared config file. The client is therefore bound to `eu-west-1`, and every request it makes goes to that Region’s endpoint. A client never fans a request out to several Regions, and conflicting sources are not an error.',
      },
      {
        key: 'wrong-region-not-found',
        difficulty: 3,
        question:
          'A Lambda function deployed in `us-east-1` runs the code below and fails with the error shown. The table `invoices` exists, in `eu-central-1`, and the execution role allows reading it. What is the cause?',
        code: plain(`dynamodb = boto3.client("dynamodb")
dynamodb.get_item(TableName="invoices", Key={"pk": {"S": "INV#2026-0412"}})

ResourceNotFoundException: Requested resource not found`),
        correct:
          'The client uses the function’s own Region, `us-east-1`, where no table with that name exists',
        wrong: [
          'The execution role lacks `dynamodb:DescribeTable`, which is reported as not found',
          'The key must be passed as a plain string, so DynamoDB could not locate the item',
          'DynamoDB tables are global, so the table must still be in the `CREATING` state',
        ],
        why: 'Without an explicit Region the SDK takes it from the environment, and in Lambda that is the Region the function runs in. Table names are resolved per Region, so the request went to `us-east-1` and found nothing. Creating the client with `region_name="eu-central-1"` fixes it. A missing permission is reported as access denied, and a missing item is an empty result, not this error.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-sdk-apis-credential-resolution',
    3,
    'The SDK walks through its credential sources in order and stops at the first one that has credentials.',
    [
      {
        key: 'lambda-role',
        difficulty: 1,
        question:
          'Code in a Lambda function creates an SDK client without passing any credentials and calls Amazon S3. Whose credentials sign the request?',
        correct: 'Temporary credentials of the function’s execution role',
        wrong: [
          'The credentials of the developer who deployed the function',
          'The root user credentials of the account that owns the function',
          'None: the request is sent unsigned and S3 treats it as anonymous',
        ],
        why: 'Lambda assumes the function’s execution role and makes its temporary credentials available to the code, where the SDK’s default credential chain finds them. The permissions of the call are therefore those of the execution role. Whoever deployed the function plays no part at run time, root credentials are never handed to code, and SDK requests are signed by default.',
      },
      {
        key: 'env-over-profile',
        question:
          'On a laptop, a script creates a client with no explicit credentials. The settings below both exist. The script fails with `AccessDenied` for user `ci-deployer`, although the default profile belongs to an administrator. Why?',
        code: plain(`# shell environment
AWS_ACCESS_KEY_ID=...                          (access key of user ci-deployer)
AWS_SECRET_ACCESS_KEY=...

# ~/.aws/credentials
[default]
aws_access_key_id = ...                        (access key of an administrator)`),
        correct:
          'Credentials in environment variables are found before the shared credentials file, so the script runs as `ci-deployer`',
        wrong: [
          'The SDK merges both sources and applies the permissions that the two identities have in common',
          'The shared credentials file is only read by the AWS CLI; SDKs need credentials in the environment',
          'The SDK picks the key that was created most recently, which is the key of `ci-deployer`',
        ],
        why: 'The default credential chain checks its sources in a fixed order and uses the first that provides credentials. Environment variables come before the shared credentials and config files, so a leftover export silently overrides the profile. The identity in the error message shows which source won. Removing the variables, or naming a profile explicitly, fixes it; credentials are never merged or compared by age.',
      },
      {
        key: 'task-role-arn',
        difficulty: 4,
        question:
          'A container in an Amazon ECS task on an EC2 container instance calls DynamoDB with a client that has no explicit credentials, and gets the error below. A developer then adds `dynamodb:PutItem` to the instance role of the container instance, but the error stays. Which change fixes it?',
        code: plain(`AccessDeniedException: User: arn:aws:sts::123456789012:assumed-role/orders-task-role/5f0b1c
is not authorized to perform: dynamodb:PutItem on resource:
arn:aws:dynamodb:eu-west-1:123456789012:table/orders`),
        correct: 'Add the permission to `orders-task-role`, the role the SDK is using',
        wrong: [
          'Restart the container instance, so that the SDK picks up the updated instance role',
          'Pass the instance role’s access key to the container in environment variables',
          'Add a resource policy to the `orders` table that names the container instance',
        ],
        why: 'The error names the principal that made the call: an assumed-role session of `orders-task-role`. In a task with a task role, the SDK’s container credential provider supplies that role’s credentials, and it comes before the EC2 instance metadata provider in the chain, so the instance role is never consulted. The permission belongs on the task role. Injecting long-lived keys is the practice roles exist to avoid.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-sdk-apis-pagination',
    2,
    'One response is one page. What in the response tells you whether another page exists?',
    [
      {
        key: 'missing-items',
        question:
          'A bucket contains 4,200 objects under `exports/`. The code below reports 1,000. What is the reason?',
        code: plain(`response = s3.list_objects_v2(Bucket="acme-exports", Prefix="exports/")
print(len(response["Contents"]))   # 1000`),
        correct:
          'The result is paginated: one call returns one page, and the rest must be fetched with the continuation token',
        wrong: [
          'The role may list only 1,000 objects per day, and further objects are hidden',
          'Listing is eventually consistent, so the other objects will appear after a while',
          'The `Prefix` parameter limits a listing to the first 1,000 matching keys',
        ],
        why: 'List operations return a limited page (at most 1,000 keys for `ListObjectsV2`) together with a marker for the next one, here `IsTruncated` and `NextContinuationToken`. Code has to keep calling with the token, or use the SDK’s paginator, which does that loop for you. Nothing is hidden by permissions, S3 listings are not lagging behind, and a prefix only filters which keys qualify.',
      },
      {
        key: 'empty-page-filter',
        difficulty: 5,
        question:
          'The loop below should collect all overdue invoices of a customer, but it sometimes returns fewer invoices than exist. The customer has thousands of invoices, of which only a few are overdue. What is the bug?',
        code: plain(`items, start_key = [], None
while True:
    kwargs = {"ExclusiveStartKey": start_key} if start_key else {}
    page = table.query(
        KeyConditionExpression=Key("pk").eq("CUSTOMER#8841"),
        FilterExpression=Attr("status").eq("OVERDUE"),
        **kwargs,
    )
    if not page["Items"]:
        break
    items.extend(page["Items"])
    start_key = page.get("LastEvaluatedKey")
    if not start_key:
        break`),
        correct:
          'It stops at the first page without matches; a page can be empty and still have a `LastEvaluatedKey` that leads to more',
        wrong: [
          'It passes `ExclusiveStartKey` only from the second call on; the first call needs the key of the first item',
          'It filters with `FilterExpression`; a filter makes DynamoDB return only the first page of a query',
          'It reads `LastEvaluatedKey` with `get`; the key is returned only when `Limit` is set on the query',
        ],
        why: 'A query reads up to 1 MB of items per page and applies the filter afterwards, so a page may contain no overdue invoices while more pages follow. The only end marker is a response without `LastEvaluatedKey`; an empty `Items` list means nothing. Removing the first `break` fixes the loop. The first call correctly has no start key, and filters do not stop pagination.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-sdk-apis-pagination-facts',
    3,
    'Think about what the service returns with each page and what the SDK’s paginator does with it.',
    [
      {
        key: 'statements',
        question: 'Which statements about paginated AWS API results are correct?',
        right: [
          'A response without a continuation token or `LastEvaluatedKey` is the last page',
          'A paginator repeats the call and passes the token of each response into the next request',
        ],
        wrong: [
          'A page with zero items always means that nothing more can be fetched',
          'A DynamoDB `Query` without `Limit` returns all matching items in one response',
          'A token from one response can be used with a different query to skip ahead',
        ],
        why: 'The marker in the response (a next token, a continuation token or `LastEvaluatedKey`) is the only reliable sign of more data, and its absence marks the end. SDK paginators wrap exactly that loop. An empty page can still be followed by others, a query page is capped at 1 MB whether or not `Limit` is set, and a token is valid only for the request parameters it was issued for.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-sdk-apis-waiters',
    3,
    'Creating a resource and the resource being ready for use are two different moments.',
    [
      {
        key: 'waiter-what',
        difficulty: 1,
        question: 'In the AWS SDKs, what does a waiter do?',
        correct:
          'It polls a describe-style operation until a resource reaches a given state or a maximum number of attempts is used up',
        wrong: [
          'It retries a failed write with exponential backoff until the write succeeds',
          'It pauses the program for a fixed time that the service recommends',
          'It opens a connection over which the service pushes a ready notification',
        ],
        why: 'A waiter is a ready-made polling loop: it calls an operation such as `DescribeTable` or `HeadBucket` at intervals and returns when the resource reports the wanted state, or raises an error after its maximum attempts. Retrying failed calls is the job of the retry strategy, a fixed sleep either wastes time or is too short, and AWS APIs do not push readiness notifications to SDK clients.',
      },
      {
        key: 'create-then-put',
        question:
          'A setup script runs the calls below and fails on the second one with `ResourceNotFoundException`. Running the script again a minute later works. Which change makes the first run reliable?',
        code: plain(`dynamodb.create_table(TableName="sessions", ...)
dynamodb.put_item(TableName="sessions", Item={"pk": {"S": "bootstrap"}})`),
        correct:
          'Use the `table_exists` waiter between the two calls, so that the write happens once the table is active',
        wrong: [
          'Use a strongly consistent read between the two calls, so that the table is visible',
          'Use a second client for the write, because a client caches the tables it knows',
          'Use `batch_write_item` for the write, because single writes need a warmed-up table',
        ],
        why: '`CreateTable` returns as soon as the request is accepted, while the table is still in the `CREATING` state; writes fail until it is `ACTIVE`. A waiter polls `DescribeTable` until then, which is more reliable than a fixed sleep. Read consistency concerns items, not table creation, clients do not cache table lists, and a batch write needs an active table just the same.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-sdk-apis-hidden-failures',
    4,
    'An HTTP 200 tells you the call was processed. Read the response body to find out what happened to each part of it.',
    [
      {
        key: 'batch-failed-200',
        question:
          'A producer sends ten messages with `send_message_batch`, receives the response below with HTTP status 200 and no exception, and moves on. What is the consequence?',
        code: json(`{
  "Successful": [
    { "Id": "m0", "MessageId": "0b6f2d8e-5a41-4f0c-9d1e-3c7a5b2e8f10" }
  ],
  "Failed": [
    { "Id": "m7", "SenderFault": false, "Code": "InternalError", "Message": "internal error" }
  ]
}`),
        correct:
          'Message `m7` is not in the queue; the code must inspect `Failed` and send those entries again',
        wrong: [
          'All ten messages are in the queue; `Failed` lists entries that SQS will deliver later',
          'No message is in the queue, because one failed entry rolls back the whole batch',
          'Message `m7` is in the dead-letter queue, where the consumer will find it',
        ],
        why: 'Batch operations report a result per entry. The call itself succeeded, so no exception is raised, but each entry is either in `Successful` or in `Failed`, and a failed entry was not stored. `SenderFault: false` means the fault was on the service side, so resending that entry makes sense. Batches are not atomic, and a dead-letter queue only receives messages that consumers failed to process.',
      },
      {
        key: 'function-error-200',
        question:
          'A service invokes a function synchronously and treats the call as successful when `StatusCode` is 200. The response of one call is shown below. What does it mean?',
        code: plain(`StatusCode: 200
FunctionError: Unhandled
Payload: {"errorMessage": "division by zero", "errorType": "ZeroDivisionError"}`),
        correct:
          'Lambda ran the function, but the function raised an error; the caller must check `FunctionError`',
        wrong: [
          'The function succeeded, and `FunctionError` reports a warning from an earlier invocation',
          'Lambda could not start the function, so the payload is the error from the Lambda service',
          'The call was throttled, and the SDK will repeat it until `FunctionError` is empty',
        ],
        why: 'For a synchronous `Invoke`, the status code describes the API call: 200 means Lambda invoked the function and returned its output. Whether the function’s code succeeded is reported separately in `FunctionError`, with the error details in the payload. Problems that stop Lambda from running the function, such as throttling or missing permissions, are the ones that surface as error status codes and SDK exceptions.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-sdk-apis-client-error-facts',
    3,
    'Separate errors that the service sent back from errors the SDK raised before anything was sent.',
    [
      {
        key: 'boto3-client-error',
        question:
          'A Python service catches `botocore.exceptions.ClientError` around its AWS calls. Which statements about this exception are correct?',
        code: plain(`try:
    s3.get_object(Bucket="acme-reports", Key=key)
except ClientError as err:
    ...`),
        right: [
          '`err.response["Error"]["Code"]` holds the service’s error code, such as `NoSuchKey`',
          '`err.response["ResponseMetadata"]["HTTPStatusCode"]` holds the HTTP status of the response',
        ],
        wrong: [
          'It is raised when a required parameter is missing, before any request is sent',
          'Its message text is the stable identifier that code should compare against',
          'It is raised only for errors that the SDK did not attempt to retry',
        ],
        why: 'A `ClientError` wraps an error response from the service: the error code and message are under `Error`, and the request id, HTTP status and number of retry attempts are under `ResponseMetadata`. Code should branch on the error code, because message texts can change. A missing parameter is caught locally as a different exception, and a retryable error still ends as a `ClientError` once the attempts are used up.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-sdk-apis-eventual-consistency',
    3,
    'After a successful write, which reads are guaranteed to see it, and which may briefly return the old state?',
    [
      {
        key: 'read-after-write',
        question:
          'A handler saves a profile and reads it straight back, as shown. Occasionally `Item` is missing from the read although the write succeeded. Which change guarantees that the read sees the write?',
        code: plain(`table.put_item(Item={"pk": "USER#77", "plan": "pro"})
profile = table.get_item(Key={"pk": "USER#77"}).get("Item")`),
        correct: 'Pass `ConsistentRead=True` to `get_item`',
        wrong: [
          'Pass `ReturnValues="ALL_NEW"` to `put_item`',
          'Create the client with the retry mode `adaptive`',
          'Call `get_item` through a paginator',
        ],
        why: 'DynamoDB reads are eventually consistent by default: a read just after a write may not reflect it yet. A strongly consistent read (`ConsistentRead=True`) returns the latest committed data, at a higher read cost. `PutItem` cannot return the new item, a retry mode only reacts to errors and a stale read is not an error, and `GetItem` returns a single item and is not paginated.',
      },
      {
        key: 'read-your-write-gsi',
        difficulty: 5,
        question:
          'An API creates an order with `PutItem` (key `orderId`) and must return the stored order in the same response. Existing code looks orders up through a global secondary index on `customerEmail`, and right after the write that lookup sometimes finds nothing. The table is large and read costs matter. What should the handler do?',
        correct:
          'Read the order from the base table by `orderId` with a strongly consistent `GetItem`',
        wrong: [
          'Query the index with `ConsistentRead=True`, so that the index returns the new order',
          'Scan the base table with `ConsistentRead=True` and filter by `customerEmail`',
          'Wait one second after the write and query the index again, which is then up to date',
        ],
        why: 'Global secondary indexes are updated asynchronously and support only eventually consistent reads, so asking the index for a consistent read is not possible. The handler knows the primary key of the item it just wrote, so a consistent `GetItem` on the table is exact and cheap. A consistent scan would also find the order but reads the whole table, and a fixed wait gives no guarantee.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-sdk-apis-ddb-marshalling',
    2,
    'The low-level DynamoDB API wraps every value in an object whose single key names the data type.',
    [
      {
        key: 'number-as-string',
        question:
          'Code that uses the low-level DynamoDB client must store the price 19.99 as a number attribute. Which attribute value is correct?',
        correct: '`{"N": "19.99"}`',
        wrong: ['`{"N": 19.99}`', '`{"S": "19.99"}`', '`{"Number": 19.99}`'],
        why: 'In the low-level format each value is tagged with its type, and numbers use the tag `N` with the value written as a string, which preserves precision across languages and the network. A bare JSON number is not accepted for `N`, the tag `S` would store a string that sorts and compares as text, and `Number` is not a type tag.',
      },
      {
        key: 'unmarshal-read',
        difficulty: 3,
        question:
          'The low-level client returns the item below. The code then runs `total = item["qty"] + 1` and fails with a type error. What is `item["qty"]`?',
        code: json(`{
  "Item": {
    "sku": { "S": "A1" },
    "qty": { "N": "3" },
    "tags": { "SS": ["new", "sale"] },
    "active": { "BOOL": true }
  }
}`),
        correct: 'A dictionary, `{"N": "3"}`, that still has to be converted to a number',
        wrong: [
          'The string `"3"`, because the client removes the type tags but keeps the text',
          'The integer 3, but as a read-only value that cannot be used in arithmetic',
          'A list, `["N", "3"]`, with the type first and the value second',
        ],
        why: 'The low-level client returns items exactly as the service sends them: every attribute is a one-key object with the type tag and the value, and numbers are strings inside it. The code has to unwrap and convert (`int(item["qty"]["N"])`) or use a higher-level interface, such as the document client or the Table resource, that unmarshals items into native values.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-sdk-apis-attribute-values',
    3,
    'Check each value for the right type tag and for the form that tag requires.',
    [
      {
        key: 'valid-values',
        question:
          'Which of these are valid attribute values in the low-level DynamoDB JSON format?',
        right: ['`{"L": [{"S": "a"}, {"N": "1"}]}`', '`{"M": {"zip": {"S": "10115"}}}`'],
        wrong: ['`{"N": 7}`', '`{"SS": []}`', '`{"BOOL": "true"}`'],
        why: 'A list (`L`) holds attribute values that may have different types, and a map (`M`) holds named attribute values; both nest the tagged format. A number must be written as a string (`{"N": "7"}`), a set must contain at least one element, and `BOOL` takes a JSON boolean, not a string.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-sdk-apis-json-payloads',
    3,
    'For each hop, ask whether the field holds structured data or a string that contains serialized data.',
    [
      {
        key: 'sqs-body-string',
        difficulty: 2,
        question:
          'A function is invoked with the SQS record below. The line `order_id = record["body"]["orderId"]` fails with `TypeError: string indices must be integers`. What is the fix?',
        code: json(`{
  "messageId": "2f1d6c0a-7e55-4b0f-8a3c-9d2e4f6a1b70",
  "body": "{\\"orderId\\": \\"o-512\\", \\"total\\": 59.9}",
  "eventSource": "aws:sqs"
}`),
        correct: 'Parse the body first: `json.loads(record["body"])["orderId"]`',
        wrong: [
          'Read the id from `record["messageId"]`, which is the order id that SQS extracted',
          'Decode the body from Base64 first, because SQS encodes message bodies',
          'Enable JSON parsing on the queue, so that Lambda delivers objects',
        ],
        why: 'An SQS message body is text. When the producer puts JSON in it, the consumer receives that JSON as a string and has to deserialize it before reading fields. The message id is an identifier assigned by SQS and has nothing to do with the content, bodies are not Base64-encoded in the Lambda event, and a queue has no setting that parses bodies.',
      },
      {
        key: 'putevents-detail',
        question:
          'The call below fails parameter validation because of the `Detail` value. How must the event detail be passed?',
        code: plain(`events.put_events(Entries=[{
    "Source": "acme.orders",
    "DetailType": "OrderPlaced",
    "Detail": {"orderId": "o-512", "total": 59.9},
    "EventBusName": "orders-bus",
}])`),
        correct:
          'As a string that contains JSON: `json.dumps({"orderId": "o-512", "total": 59.9})`',
        wrong: [
          'As attribute values: `{"orderId": {"S": "o-512"}, "total": {"N": "59.9"}}`',
          'As Base64 text of the JSON, because event details are binary data',
          'As a list of key and value pairs, one entry per field of the detail',
        ],
        why: 'In `PutEvents`, `Detail` is a string whose content must be a valid JSON object, so the producer serializes the detail. EventBridge parses it, matches rules against its fields and delivers it to targets as a nested object under `detail`, so consumers do not parse it again. The tagged attribute format belongs to DynamoDB, and no Base64 is involved.',
      },
      {
        key: 'raw-delivery',
        question:
          'An SQS queue is subscribed to an SNS topic. Its consumers were written to read the publisher’s JSON directly from the message body, but they receive a JSON envelope with fields such as `Type`, `TopicArn` and `Message`. Which change gives them the published payload as the message body?',
        correct: 'Enable raw message delivery on the queue’s subscription',
        wrong: [
          'Publish with `MessageStructure` set to `json` on every call',
          'Add a filter policy with the scope `MessageBody` to the subscription',
          'Replace the topic with a FIFO topic and the queue with a FIFO queue',
        ],
        why: 'By default SNS wraps each message in a JSON envelope with metadata and puts the published text in its `Message` field. With raw message delivery enabled on an SQS (or HTTP/S or Firehose) subscription, SNS delivers the published message as it is. `MessageStructure` lets a publisher send different text per protocol, a filter policy decides which messages are delivered, and FIFO changes ordering, not the format.',
      },
      {
        key: 'sns-envelope',
        difficulty: 4,
        question:
          'A function consumes an SQS queue that is subscribed to an SNS topic, without raw message delivery. The body of one record is shown below. Which expression returns the order id?',
        code: json(`{
  "Type": "Notification",
  "MessageId": "c4b1a9f2-6d3e-5f70-8a21-0b9c7d6e5f43",
  "TopicArn": "arn:aws:sns:eu-west-1:123456789012:order-events",
  "Message": "{\\"orderId\\": \\"o-512\\", \\"total\\": 59.9}",
  "Timestamp": "2026-12-03T09:14:07.120Z"
}`),
        correct: '`json.loads(json.loads(record["body"])["Message"])["orderId"]`',
        wrong: [
          '`json.loads(record["body"])["Message"]["orderId"]`',
          '`json.loads(record["body"])["orderId"]`',
          '`record["body"]["Message"]["orderId"]`',
        ],
        why: 'There are two layers of serialization. The SQS body is a string holding the SNS envelope, so it is parsed once; inside the envelope, `Message` is again a string holding the publisher’s JSON, so it is parsed a second time. Parsing only once leaves `Message` as a string, and indexing the unparsed body fails immediately.',
      },
      {
        key: 'double-encoded',
        difficulty: 5,
        question:
          'An API handler behind a Lambda proxy integration forwards orders to SQS, and a worker consumes them. The worker fails with `TypeError: string indices must be integers` on its second line, although it parses the body. The queue receives messages only from this handler. What is the cause?',
        code: plain(`# API handler
def handler(event, context):
    sqs.send_message(QueueUrl=QUEUE_URL, MessageBody=json.dumps(event["body"]))
    return {"statusCode": 202, "body": ""}

# worker
order = json.loads(record["body"])
process(order["orderId"])

# worker log: record["body"]
"{\\"orderId\\": \\"o-512\\", \\"total\\": 59.9}"`),
        correct:
          'The handler serialized a value that was already a JSON string, so the message is a JSON string inside a JSON string',
        wrong: [
          'SQS escapes quotation marks in message bodies, so the worker must remove the backslashes before parsing',
          'Lambda delivers SQS bodies Base64-encoded, so the worker parsed encoded text instead of the order',
          'The message passed through an SNS envelope, so the order is in the `Message` field of the body',
        ],
        why: 'In a proxy event, `body` is already a string of JSON. Calling `json.dumps` on a string wraps it in quotes and escapes it, so the queue holds a JSON-encoded string; the worker’s single `json.loads` returns that inner string, not a dictionary. The handler should send `event["body"]` unchanged, or parse it and serialize the object once. SQS stores bodies as sent, with no escaping or envelope of its own.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-sdk-apis-base64',
    3,
    'Some services carry payloads as bytes. Inside a JSON event, bytes have to be written as text.',
    [
      {
        key: 'kinesis-data-lambda',
        question:
          'A producer writes JSON documents to a Kinesis data stream. A function consuming the stream receives records like the one below and fails when it calls `json.loads(record["kinesis"]["data"])`. What must the function do first?',
        code: json(`{
  "kinesis": {
    "partitionKey": "device-17",
    "sequenceNumber": "49590338271490256608559692538361571095921575989136588898",
    "data": "eyJkZXZpY2UiOiAiZGV2aWNlLTE3IiwgInRlbXAiOiAyMS40fQ=="
  },
  "eventSource": "aws:kinesis"
}`),
        correct: 'Decode `data` from Base64, and then parse the resulting bytes as JSON',
        wrong: [
          'Decrypt `data` with the KMS key of the stream, and then parse it as JSON',
          'Fetch the payload with `GetRecords`, using the sequence number of the record',
          'Unwrap `data` from the DynamoDB attribute format, and then read its fields',
        ],
        why: 'The data of a Kinesis record is a blob of bytes. A Lambda event is JSON, which cannot carry raw bytes, so the blob arrives Base64-encoded and must be decoded before the producer’s JSON can be parsed. Server-side encryption is transparent to consumers, the payload is already in the event, and the attribute-value format is specific to DynamoDB.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-sdk-apis-string-json-fields',
    4,
    'Which services treat your payload as opaque text and hand it back as a string, and which ones parse it and deliver structure?',
    [
      {
        key: 'needs-parsing',
        question:
          'Producers put JSON documents into several services. In which of these places does a consuming Lambda function receive the document as a string that it must parse?',
        right: [
          'The `body` of a record in an SQS event',
          'The `Message` field of a record in an SNS event',
        ],
        wrong: [
          'The `detail` field of an EventBridge event',
          'The `Item` returned by a DynamoDB `GetItem` call',
          'The `Records` field of an S3 event notification',
        ],
        why: 'SQS and SNS carry message text without interpreting it, so JSON arrives as a string in `body` or `Message`. EventBridge parses the detail when the event is published and delivers `detail` as a nested object. A DynamoDB item is a map of typed attribute values, which is unmarshalled rather than parsed from a string, and the S3 notification is a structured document that S3 itself produced.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-sdk-apis-client-practices',
    2,
    'What does creating a client cost, and where should its credentials come from?',
    [
      {
        key: 'lambda-clients',
        question: 'Which practices are recommended for SDK clients in a Lambda function?',
        right: [
          'Create the client once, outside the handler, so that warm invocations reuse it',
          'Let the SDK find the credentials of the execution role by itself',
        ],
        wrong: [
          'Create a new client for every record, so that credentials are always fresh',
          'Store an access key and a secret key for the SDK in environment variables',
          'Switch retries off in the client, so that invocations stay short',
        ],
        why: 'Code outside the handler runs once per execution environment, so a client created there keeps its connections and configuration across invocations. The default credential chain picks up the execution role’s temporary credentials and refreshes them. Clients per record waste time on setup, long-lived keys in configuration are a security risk that roles remove, and without retries every brief throttle becomes a failure.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-sdk-apis-per-entry-failures',
    4,
    'Which operations process several independent entries in one call, and which are single or all-or-nothing?',
    [
      {
        key: 'partial-success-apis',
        question:
          'For which of these operations can a response with HTTP status 200 still report that some of the submitted entries were not written?',
        right: ['DynamoDB `BatchWriteItem`', 'Kinesis Data Streams `PutRecords`'],
        wrong: ['DynamoDB `PutItem`', 'DynamoDB `TransactWriteItems`', 'Amazon S3 `PutObject`'],
        why: '`BatchWriteItem` returns entries it could not write in `UnprocessedItems`, and `PutRecords` reports a `FailedRecordCount` with an error code per failed record; in both cases the call succeeds and the caller must resend the leftovers. `PutItem` and `PutObject` write one thing and either succeed or raise an error, and a transaction is all-or-nothing by definition.',
      },
    ],
  ),
];

// ---------------------------------------------------------------------------
// awsd-streaming-data (1.1.6)
// ---------------------------------------------------------------------------

const streamingData: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsd-streaming-data-stream-queue-firehose',
    2,
    'Ask three questions: how many independent readers need every record, does anyone need to read old records again, and is there any consumer code at all?',
    [
      {
        key: 'multiple-readers-replay',
        question:
          'A website emits click events. Three separate applications must each read every event, in order per visitor, and a new application should be able to start from events of the last day. Which service fits?',
        correct: 'Amazon Kinesis Data Streams',
        wrong: ['Amazon SQS with a standard queue', 'Amazon Data Firehose', 'AWS Step Functions'],
        why: 'A Kinesis data stream stores records for its retention period and lets any number of consumers read them independently, each at its own position, with order kept per partition key. In an SQS queue a message is consumed once and deleted, so three applications would compete for it. Firehose delivers to destinations and cannot be read by applications, and Step Functions coordinates workflows.',
      },
      {
        key: 'deliver-to-s3',
        question:
          'Application servers produce JSON log records that should end up in an Amazon S3 bucket as batched files. Nobody needs to process the records on the way, and the team does not want to write or operate a consumer. Which service fits?',
        correct: 'Amazon Data Firehose with the bucket as its destination',
        wrong: [
          'Amazon Kinesis Data Streams with a consumer on Amazon EC2',
          'Amazon SQS with a Lambda function that writes each message',
          'Amazon SNS with the bucket as a subscriber of the topic',
        ],
        why: 'Firehose (formerly Kinesis Data Firehose) is a managed delivery service: producers send records, and it buffers, optionally transforms and writes them to destinations such as S3, with no consumer to build. A data stream or a queue would work only with consumer code that the team wants to avoid, and an S3 bucket cannot subscribe to an SNS topic.',
      },
      {
        key: 'independent-jobs',
        difficulty: 3,
        question:
          'An application produces thumbnail jobs. Each job is independent, must be handled by exactly one of many workers, should be retried on its own if it fails, and is of no interest once it is done. Order does not matter. Which service fits best?',
        correct: 'An Amazon SQS queue: workers receive, process and delete individual messages',
        wrong: [
          'A Kinesis data stream: each worker reads the shards and skips the jobs taken by others',
          'A Firehose stream: it distributes the buffered jobs evenly across the workers',
          'A Kinesis data stream with enhanced fan-out: each worker gets its own copy of every job',
        ],
        why: 'Independent tasks with per-message acknowledgment, retry and a dead-letter queue are what a queue is for: a message is hidden while one worker handles it and deleted when done, and adding workers needs no coordination. Stream consumers track a position per shard rather than per record, so one failing record holds up those behind it. Firehose only delivers to destinations, and copies for every worker are the opposite of the requirement.',
      },
      {
        key: 'ordered-replay-per-device',
        difficulty: 4,
        question:
          'Sensors send readings that must be processed in order per device by an alerting application within seconds. An analytics application reads the same data, and after a bug fix it must be possible to reprocess the readings of the last three days. Which setup meets all of this?',
        correct:
          'A Kinesis data stream with the device id as partition key and a retention period of at least three days',
        wrong: [
          'An SQS FIFO queue with the device id as message group id and a retention period of three days',
          'A Firehose stream that delivers to S3, with both applications reading the delivered objects',
          'A Kinesis data stream with a random partition key and the default retention period',
        ],
        why: 'The partition key sends all readings of a device to one shard, where they stay in order; both applications read the stream independently, and a retention period above the default 24 hours keeps three days of records available to read again. A FIFO queue orders per group, but a consumed message is deleted, so nothing can be replayed and two applications cannot each get everything. Firehose delivery is buffered, and a random key breaks per-device order.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-streaming-data-records-shards',
    1,
    'A stream is made of shards. Think about what a shard holds and what decides where a record goes.',
    [
      {
        key: 'what-is-shard',
        question: 'In Amazon Kinesis Data Streams, what is a shard?',
        correct:
          'An ordered sequence of records within a stream, which also provides a fixed unit of read and write capacity',
        wrong: [
          'A copy of the whole stream in another Availability Zone, kept for durability',
          'A consumer application that has registered to read the stream',
          'A batch of records that a producer sends in one `PutRecords` request',
        ],
        why: 'A stream consists of one or more shards. Each shard is an append-only, ordered sequence of records and has fixed capacity: up to 1 MB or 1,000 records per second for writes and 2 MB per second for reads. The capacity of a stream is the sum of its shards. Replication across Availability Zones is handled by the service and is not something a developer addresses.',
      },
      {
        key: 'partition-key-routing',
        question:
          'A producer calls `PutRecord` on a stream that has four shards. What decides which shard stores the record?',
        correct: 'A hash of the partition key that the producer supplies with the record',
        wrong: [
          'The shard that currently holds the fewest records',
          'The Availability Zone in which the producer is running',
          'The size of the data blob in the record',
        ],
        why: 'Every record carries a partition key. Kinesis hashes the key, and each shard owns a range of hash values, so the hash decides the shard. The same key therefore always lands in the same shard, which is what preserves the order of related records. There is no balancing by load, location or record size.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-streaming-data-partition-key-choice',
    3,
    'The key has two jobs: keep records that must stay in order together, and spread everything else across the shards.',
    [
      {
        key: 'hot-shard',
        question:
          'A provisioned stream has eight shards. The producer below is throttled with `ProvisionedThroughputExceededException` at a volume that is only a fraction of the stream’s total capacity. What should change?',
        code: plain(`kinesis.put_record(
    StreamName="orders",
    PartitionKey="orders",
    Data=json.dumps(order).encode(),
)`),
        correct:
          'Use a partition key with many distinct values, such as the order id or the customer id',
        wrong: [
          'Double the number of shards to sixteen, so that the constant key has more room',
          'Send the records with `PutRecords`, so that the key applies once per batch',
          'Extend the retention period, so that throttled records can be written later',
        ],
        why: 'A constant partition key hashes to one value, so every record goes to the same shard and the other seven stay empty: the limit that is hit is that of a single shard. A key with many values spreads the records over all shards. More shards do not help while one key takes all the traffic, `PutRecords` routes each record by its own key, and retention has no effect on writes.',
      },
      {
        key: 'skewed-key',
        difficulty: 5,
        question:
          'A multi-tenant stream uses the tenant id as partition key. One tenant now produces 60% of all records, and writes for that tenant are throttled. Doubling the shard count did not help. Consumers only need the readings of each device, within a tenant, in order. Which change fixes the throttling without breaking that requirement?',
        correct:
          'Use the tenant id combined with the device id as partition key, so that the big tenant spreads over many shards',
        wrong: [
          'Append a random number to the tenant id for each record, so that the big tenant spreads over many shards',
          'Double the shard count once more, so that the big tenant’s shard has to take fewer other tenants',
          'Switch the stream to on-demand capacity mode, so that the big tenant’s shard scales without limit',
        ],
        why: 'All records with one partition key go to one shard, so a single hot key is capped at one shard’s capacity however many shards exist, in either capacity mode. Making the key finer spreads the tenant’s traffic; a key of tenant plus device still sends each device’s readings to one shard, so they stay in order. A random suffix spreads the load too but scatters a device’s readings across shards, losing their order.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-streaming-data-ordering',
    3,
    'Ordering in a stream is a property of a shard, and the partition key decides the shard.',
    [
      {
        key: 'guarantees',
        question: 'Which statements about record ordering in a Kinesis data stream are correct?',
        right: [
          'Records with the same partition key are read in the order in which they were stored',
          'There is no ordering guarantee between records that are in different shards',
        ],
        wrong: [
          'A stream with several shards delivers all of its records in global arrival order',
          '`PutRecords` guarantees that the records of one request are stored in request order',
          'Consumers receive the records of each batch sorted by their partition keys',
        ],
        why: 'Each shard is an ordered sequence, and records with the same partition key share a shard, so their order is preserved. Across shards nothing relates the sequences to each other. `PutRecords` processes its entries independently, some may fail and be resent, so it does not guarantee order; a producer that needs strict order for a key writes those records one at a time.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-streaming-data-capacity-throttling',
    3,
    'Check both write limits of a shard, bytes and records per second, and read the response of a batch call entry by entry.',
    [
      {
        key: 'write-limit-math',
        question:
          'A provisioned stream has 2 shards. Producers send 3,000 records per second of 0.5 KB each, spread evenly over the shards, which is 1.5 MB per second in total. Some writes are throttled. Why, and how many shards are needed?',
        correct:
          'Each shard accepts 1,000 records per second, and each receives 1,500; at least 3 shards are needed',
        wrong: [
          'Each shard accepts 0.5 MB per second, and each receives 0.75 MB; at least 3 shards are needed',
          'Each shard accepts 500 records per second, and each receives 1,500; at least 6 shards are needed',
          'The limits are not exceeded; the throttling must come from the consumers reading too slowly',
        ],
        why: 'A shard takes up to 1 MB per second and up to 1,000 records per second, whichever is reached first. The byte rate here is fine (0.75 MB per shard), but 1,500 small records per second per shard exceed the record limit. Three shards bring it down to 1,000 per shard. Consumers do not affect write limits; reads have their own.',
      },
      {
        key: 'putrecords-partial',
        difficulty: 4,
        question:
          'A producer sends three records with `PutRecords`, receives the response below without any exception, and discards its local copies. What is wrong with that?',
        code: json(`{
  "FailedRecordCount": 1,
  "Records": [
    { "SequenceNumber": "49590338271490256608559692538361571095921575989136588898", "ShardId": "shardId-000000000000" },
    { "ErrorCode": "ProvisionedThroughputExceededException", "ErrorMessage": "Rate exceeded for shard shardId-000000000001" },
    { "SequenceNumber": "49590338271512557353758223161501289868569937494642753554", "ShardId": "shardId-000000000002" }
  ]
}`),
        correct:
          'The second record was not stored; the producer must resend the failed entries, with backoff',
        wrong: [
          'Nothing: Kinesis writes the throttled record itself as soon as the shard has capacity',
          'No record of the request was stored, because one failure cancels all of them',
          'The second record was stored without a sequence number and cannot be read',
        ],
        why: '`PutRecords` is not atomic. The response has one entry per request record, in the same order: stored records get a shard id and sequence number, failed ones an error code. A throttled record is simply not in the stream, and nothing retries it for you, so the producer has to check `FailedRecordCount` and send those entries again after a short wait.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-streaming-data-throttle-causes',
    3,
    'Capacity is per shard, not per stream, and a shard has more than one limit.',
    [
      {
        key: 'under-total-capacity',
        question:
          'Producers receive `ProvisionedThroughputExceededException` from a provisioned stream although the total volume is well below the combined capacity of its shards. Which causes are plausible?',
        right: [
          'A few partition key values carry most of the records, so one shard is overloaded',
          'One shard receives more than 1,000 records per second, although the records are small',
        ],
        wrong: [
          'The retention period is too short for the volume of data',
          'Too many consumers are registered for enhanced fan-out',
          'A consumer has stopped checkpointing its position',
        ],
        why: 'Write limits apply to each shard separately, so an uneven key distribution overloads one shard while others idle, and a shard limits the number of records per second as well as the bytes. Retention only determines how long stored records stay readable, and consumers, however many there are and whatever they checkpoint, do not consume write capacity.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-streaming-data-retention-replay',
    2,
    'Records stay in a stream for the retention period whether or not they have been read, and a consumer chooses where it starts.',
    [
      {
        key: 'default-retention',
        question:
          'A stream uses the default retention period. Its only consumer is down for 30 hours and then resumes from where it stopped. What has happened to the oldest records it had not read?',
        correct:
          'They have expired: by default a record can be read for 24 hours after it was written',
        wrong: [
          'They are still there: records stay in a stream until a consumer has read them',
          'They were moved to a dead-letter queue when the consumer stopped reading',
          'They were delivered to Amazon S3 automatically before they left the stream',
        ],
        why: 'A stream keeps records for its retention period, 24 hours by default, regardless of whether anyone has read them, and then they are gone. A consumer that is away for longer loses the oldest part. The retention period can be raised, up to 365 days, when consumers need more time or replays. Streams have no dead-letter queue, and nothing is archived unless you set up a delivery.',
      },
      {
        key: 'iterator-type',
        difficulty: 3,
        question:
          'A new consumer must process every record that is still stored in a shard, beginning with the oldest. It does not know any sequence numbers. Which `ShardIteratorType` should it request?',
        correct: '`TRIM_HORIZON`',
        wrong: ['`LATEST`', '`AFTER_SEQUENCE_NUMBER`', '`AT_SEQUENCE_NUMBER`'],
        why: '`TRIM_HORIZON` starts at the oldest record that has not yet expired. `LATEST` starts just after the newest record, so the consumer would only see records written from now on. The two sequence-number types need a known sequence number, which is how a consumer resumes after its last processed record. `AT_TIMESTAMP` would start at a chosen point in time.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-streaming-data-checkpoints',
    3,
    'A consumer’s progress is a stored position per shard. Ask where it is stored, when it was last saved, and who shares it.',
    [
      {
        key: 'kcl-restart',
        question:
          'A consumer built with the Kinesis Client Library checkpoints after every 1,000 records. A worker crashes after it has processed 600 records since its last checkpoint. Another worker takes over the shard. What happens to those 600 records?',
        correct: 'They are processed again, because the new worker starts from the last checkpoint',
        wrong: [
          'They are skipped, because the stream remembers what each worker has read',
          'They are lost, because a shard can be read only once by an application',
          'They are sent to the crashed worker again when it comes back',
        ],
        why: 'The stream does not track consumers; the application stores its position, and the Kinesis Client Library keeps that checkpoint in a DynamoDB lease table. A worker that takes over a shard resumes at the last saved checkpoint, so everything after it is read again. Stream processing is therefore at least once, and the record handling has to be idempotent.',
      },
      {
        key: 'iterator-expired',
        difficulty: 4,
        question:
          'A custom consumer runs the loop below. Processing a batch takes six to eight minutes, and the next `get_records` call fails with `ExpiredIteratorException`. What should the consumer do?',
        code: plain(`iterator = kinesis.get_shard_iterator(
    StreamName="readings", ShardId=shard_id, ShardIteratorType="TRIM_HORIZON"
)["ShardIterator"]
while True:
    page = kinesis.get_records(ShardIterator=iterator, Limit=500)
    process(page["Records"])              # six to eight minutes
    iterator = page["NextShardIterator"]`),
        correct:
          'Remember the sequence number of the last processed record and request a new iterator with `AFTER_SEQUENCE_NUMBER`',
        wrong: [
          'Request a new iterator with `TRIM_HORIZON` after each batch and continue reading from there',
          'Request a new iterator with `LATEST` after each batch, which is always valid for the next call',
          'Raise the retention period of the stream, so that shard iterators stay valid for longer',
        ],
        why: 'A shard iterator is a short-lived handle that expires five minutes after it is issued, so it cannot be kept across a long processing step. The durable position is the sequence number of the last record handled; a fresh iterator of type `AFTER_SEQUENCE_NUMBER` continues exactly after it. `TRIM_HORIZON` would start over from the oldest record, `LATEST` would skip unread records, and retention applies to records, not to iterators.',
      },
      {
        key: 'same-app-name',
        difficulty: 5,
        question:
          'Two different applications, alerting and billing, are built with the Kinesis Client Library and must each process every record of a four-shard stream. In production each of them processes records from only two shards. Their configuration is below. What is the cause?',
        code: plain(`# alerting service
applicationName = "stream-consumer"
streamName      = "payments"

# billing service
applicationName = "stream-consumer"
streamName      = "payments"`),
        correct:
          'Both use the same application name, so they share one lease table and divide the shards between them',
        wrong: [
          'Both use shared-throughput reads, so each application receives only half of each shard’s capacity',
          'Both checkpoint to the stream, so each one skips the records that the other has confirmed',
          'Both read with the same partition key, so the stream assigns each of them two of the four shards',
        ],
        why: 'The Kinesis Client Library coordinates workers through a DynamoDB lease table named after the application, where each shard is leased to one worker and its checkpoint is stored. With the same name, the two services look like workers of one application and split the shards. Giving each application its own name gives each its own leases and checkpoints. Shared throughput affects speed, not which records are seen.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-streaming-data-consumers',
    3,
    'Compare who fetches the records, who keeps the position, and what happens to a shard when processing fails.',
    [
      {
        key: 'efo-facts',
        question:
          'Which statements about enhanced fan-out consumers of a Kinesis data stream are correct?',
        right: [
          'Each registered consumer gets its own read throughput of up to 2 MB per second per shard',
          'Records are pushed to the consumer over HTTP/2 instead of being polled',
        ],
        wrong: [
          'It raises the write capacity of each shard for producers',
          'It removes the need to choose a partition key for records',
          'It is included in the price of a shard, at no additional charge',
        ],
        why: 'Without enhanced fan-out, all consumers of a shard share 2 MB per second and poll with `GetRecords`, so each added consumer slows the others. A consumer registered for enhanced fan-out receives a dedicated 2 MB per second per shard, pushed over an HTTP/2 connection. It affects reading only, records still need partition keys, and it is billed in addition to the shards.',
      },
      {
        key: 'lambda-esm-facts',
        difficulty: 4,
        question:
          'A Lambda function reads a Kinesis data stream through an event source mapping with default settings. Which statements are correct?',
        right: [
          'Lambda keeps track of the position in each shard; the function does not checkpoint',
          'A batch that keeps failing is retried and holds up its shard until the records expire',
        ],
        wrong: [
          'A batch that fails is skipped after the first error, and the next batch is delivered',
          'Records of one shard are spread over several concurrent invocations',
          'The function calls `GetRecords` to fetch the payload of each record',
        ],
        why: 'The event source mapping polls the shards, invokes the function with batches and advances the position only when a batch succeeds. By default there is no retry limit, so a batch that always fails is retried until its records leave the stream, and the shard makes no progress meanwhile. Also by default one batch per shard is processed at a time, and the event already contains the record data.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-streaming-data-lambda-consumer',
    4,
    'Read the event source mapping settings: how batches are formed, what happens when one fails, and how much of a shard is processed in parallel.',
    [
      {
        key: 'iterator-age-meaning',
        difficulty: 2,
        question:
          'A function consumes a Kinesis data stream. Its `IteratorAge` metric has been rising steadily for an hour. What does that tell you?',
        correct:
          'The function is falling behind: records wait longer and longer in the stream before they are processed',
        wrong: [
          'The function is getting faster: each batch is completed sooner than the one before',
          'The stream is deleting records earlier, because its retention period is shrinking',
          'The producers have stopped writing, so the newest record is getting older',
        ],
        why: 'Iterator age is the age of the last record in a batch at the moment Lambda reads it, so it measures how far the consumer lags behind the tip of the stream. A steady rise means records arrive faster than they are processed, or a failing batch is blocking a shard. If it reaches the retention period, unprocessed records start to expire.',
      },
      {
        key: 'poison-record',
        question:
          'A function consumes a stream with the event source mapping below. One malformed record makes the function raise an error every time, the iterator age of that shard has been climbing for hours, and the other shards are fine. Which change lets the shard move on while keeping a trace of the bad record?',
        code: json(`{
  "EventSourceArn": "arn:aws:kinesis:eu-west-1:123456789012:stream/payments",
  "FunctionName": "settle-payment",
  "StartingPosition": "LATEST",
  "BatchSize": 100,
  "MaximumRetryAttempts": -1,
  "BisectBatchOnFunctionError": false
}`),
        correct:
          'Enable `BisectBatchOnFunctionError`, set a small `MaximumRetryAttempts` and add an on-failure destination',
        wrong: [
          'Raise `BatchSize` to 1,000, so that the bad record is a smaller share of each batch',
          'Add shards to the stream, so that the bad record is moved to a shard of its own',
          'Set `StartingPosition` to `TRIM_HORIZON`, so that the mapping starts again from the oldest record',
        ],
        why: 'With `MaximumRetryAttempts` at -1 a failing batch is retried until its records expire, blocking the shard. Bisecting splits a failed batch to isolate the bad record, a retry limit lets Lambda give up on it, and an on-failure destination receives details of the discarded batch so the record can be found. A bigger batch still fails, existing records do not move when shards are added, and the starting position is used only when a mapping is created.',
      },
      {
        key: 'falling-behind',
        question:
          'A function consumes a one-shard stream that receives 300 records per second with many different partition keys. Each record needs one downstream call of about 8 ms, made one after another, so a batch of 100 takes 800 ms. There are no errors, but the iterator age keeps growing. Order must be kept per partition key. Which change helps?',
        correct:
          'Raise `ParallelizationFactor`, so that several batches from the shard are processed at the same time',
        wrong: [
          'Raise `BatchSize` to 1,000, so that each invocation takes ten times as many records',
          'Set a batching window of 60 seconds, so that Lambda gathers fuller batches',
          'Recreate the mapping with the starting position `LATEST`, so that the backlog is skipped',
        ],
        why: 'One invocation at a time handles about 125 records per second (100 records in 0.8 s), less than the 300 that arrive. A parallelization factor above 1 lets Lambda run several batches from the same shard concurrently while still delivering the records of each partition key in order. A bigger batch takes proportionally longer, a batching window only adds waiting, and skipping the backlog loses data.',
      },
      {
        key: 'partial-batch',
        difficulty: 5,
        question:
          'An event source mapping for a Kinesis stream has `ReportBatchItemFailures` enabled. The function receives six records from one shard, labeled 1 to 6 in sequence order, fails only on record 4, and returns the response below. Which records does Lambda send in the retry?',
        code: json(`{
  "batchItemFailures": [
    { "itemIdentifier": "<sequence number of record 4>" }
  ]
}`),
        correct: 'Records 4, 5 and 6: the checkpoint is placed just before the first failed record',
        wrong: [
          'Only record 4: records that were processed without error are never sent again',
          'Records 1 to 6: a batch with any failure is always retried as a whole',
          'None: record 4 goes straight to the on-failure destination and the shard moves on',
        ],
        why: 'A shard has a single position, so for streams a partial batch response moves the checkpoint up to the lowest failed sequence number, and Lambda retries everything from that record onward. Records 1 to 3 are done; 5 and 6 are sent again even though they succeeded, so processing has to be idempotent. Retrying only the failed item is how the same feature works for SQS, where messages are deleted individually.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-streaming-data-firehose',
    3,
    'Firehose collects records in a buffer and delivers the buffer as one unit. Look at what triggers a delivery and at the contract of a transformation function.',
    [
      {
        key: 'buffering-delay',
        question:
          'A Firehose stream delivers to Amazon S3 with the buffering hints below. The producers send about 1 MB per minute, and a new object appears roughly every five minutes. The team wants data in S3 within about a minute. Which change achieves that?',
        code: plain(`Buffering hints
  Buffer size:      64 MB
  Buffer interval:  300 seconds`),
        correct: 'Lower the buffer interval to 60 seconds',
        wrong: [
          'Raise the buffer size to 128 MB',
          'Add a Lambda transformation to the stream',
          'Send larger records from the producers',
        ],
        why: 'Firehose delivers when either the buffer size or the buffer interval is reached, whichever comes first. At 1 MB per minute the 64 MB size is never reached, so the 300-second interval decides. A shorter interval delivers sooner, as smaller objects. A larger buffer changes nothing, a transformation adds a step, and larger records do not fill 64 MB any faster at the same volume.',
      },
      {
        key: 'transform-response',
        difficulty: 4,
        question:
          'A Firehose stream invokes a Lambda function to rewrite each record before delivery. Firehose reports the transformation as failed for every record. Which shape must each returned record have?',
        correct:
          'The `recordId` it came with, a `result` of `Ok`, and `data` as Base64 text of the new payload',
        wrong: [
          'A new unique `recordId`, a `result` of `Ok`, and `data` as Base64 text of the new payload',
          'The `recordId` it came with, a `result` of `Ok`, and `data` as a JSON object with the new fields',
          'The `recordId` it came with, a `status` of 200, and `body` as a string with the new payload',
        ],
        why: 'Firehose matches returned records to the ones it sent by `recordId`, so the id must be passed back unchanged. `result` must be `Ok`, `Dropped` (left out on purpose, counted as success) or `ProcessingFailed`, and `data` must be the transformed payload encoded as Base64, just as the input was. A record that is missing a field or carries another id is treated as a transformation failure.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-streaming-data-firehose-facts',
    3,
    'Firehose is a delivery service: think about what it does to records on the way and what it leaves to other services.',
    [
      {
        key: 'statements',
        question: 'Which statements about Amazon Data Firehose are correct?',
        right: [
          'It buffers records and delivers when a size or a time threshold is reached, whichever comes first',
          'It can invoke a Lambda function to transform records before they are delivered',
        ],
        wrong: [
          'Applications can read its records back with `GetRecords` and a shard iterator',
          'Developers manage its shards and choose a partition key for every record',
          'It needs workers built with the Kinesis Client Library to write to destinations',
        ],
        why: 'Firehose takes records from producers or from a Kinesis data stream, buffers them by size and time, optionally transforms them with a Lambda function, and writes them to a destination such as S3, Amazon Redshift or OpenSearch Service. It has no shards or partition keys to manage, cannot be consumed by your applications, and needs no consumer code. When custom consumers or replay are needed, a data stream is the right tool.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-streaming-data-pipeline',
    4,
    'Match each requirement to the capability that provides it: custom real-time consumers, replay, and delivery without code.',
    [
      {
        key: 'alert-archive-replay',
        question:
          'Payment events must (1) reach an alerting Lambda function within seconds, (2) be stored in an S3 bucket as batched files without consumer code, and (3) be available to read again for seven days. Which two components together meet all three requirements?',
        right: [
          'A Kinesis data stream with a seven-day retention period, read by the alerting function through an event source mapping',
          'A Firehose stream that uses the data stream as its source and delivers to the S3 bucket',
        ],
        wrong: [
          'A standard SQS queue that the alerting function and an archiving function both poll',
          'A Firehose stream with direct puts that the alerting function reads with `GetRecords`',
          'An S3 Event Notification that invokes the alerting function for each batched file',
        ],
        why: 'The data stream gives the function records within seconds and keeps them for seven days so they can be read again; Firehose, with the stream as its source, is an independent reader that batches everything into S3 without code. Two functions polling one queue would each get only some of the messages, and nothing could be replayed. Firehose cannot be read by a function, and alerting on delivered files would wait for the buffer.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const developmentPatternsQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awsd-decoupling-patterns': decouplingPatterns,
  'awsd-resilient-code': resilientCode,
  'awsd-api-development': apiDevelopment,
  'awsd-sdk-apis': sdkApis,
  'awsd-streaming-data': streamingData,
};
