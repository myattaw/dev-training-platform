import type { LessonSource } from '@pracstack/content-model';
import { doc, json, text, yaml } from '../../helpers';

/*
 * Lessons for the AWS developer skills of DVA-C03 task 1.1: decoupling and
 * event-driven patterns, resilient code, API Gateway APIs, the AWS SDKs and
 * serialization, and streaming data. Artifacts are shown as text, JSON or
 * YAML; nothing is compiled.
 */

const CURRENT = 'AWS services and exam guide DVA-C03 as of December 2026';

const decouplingLesson: LessonSource = {
  skillId: 'awsd-decoupling-patterns',
  version: 1,
  versions: CURRENT,
  summary:
    'How to recognize components that depend on each other too closely, how to decide whether a caller should wait for an answer, and how to wire event-driven flows with Amazon SQS, Amazon SNS, Amazon EventBridge and Amazon S3 Event Notifications.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Two components are coupled when one cannot do its job without the other. Some coupling is unavoidable: a page that shows a balance needs the balance. The trouble starts when components are coupled in ways the work does not require. A booking service that calls a reminder service directly has to know its address (coupling in knowledge), has to wait for it (coupling in time) and fails when it fails (coupling in failure). That is tight coupling. In a loosely coupled design the booking service only states what happened, and something in between makes sure the interested parties hear about it, now or later.',
    },
    {
      kind: 'paragraph',
      text: 'The first design question is therefore whether the caller needs the result in order to continue. If it does, and the work is quick, use a synchronous call: the caller sends a request and waits for the response, typically through Amazon API Gateway to an AWS Lambda function. If it does not, or the work is slow, make the interaction asynchronous: the caller hands over the work or announces a fact and moves on. AWS offers four building blocks for the asynchronous side:',
    },
    {
      kind: 'list',
      items: [
        'Amazon SQS, a queue: messages wait until a consumer polls, processes and deletes them. One consumer group works through the backlog at its own pace.',
        'Amazon SNS, a topic: every message is pushed to every subscription, for example several queues or functions.',
        'Amazon EventBridge, an event bus: rules look at the content of each event and route matching events to targets. Events can come from your code, from AWS services and from SaaS partners.',
        'Amazon S3 Event Notifications: the bucket itself publishes an event when an object is created, removed or otherwise changed.',
      ],
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  Client -->|request, waits| Api[API Gateway + function]
  Api -->|answer| Client
  Api -->|publish fact| Topic[SNS topic or event bus]
  Topic --> Q1[Queue A] --> W1[Consumer A]
  Topic --> Q2[Queue B] --> W2[Consumer B]`,
      caption:
        'A client waits only for the API. The API publishes a fact to a topic or event bus, which copies it into one queue per consumer; each consumer drains its own queue at its own pace.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'Every asynchronous building block here delivers at least once, and none of them promises global order. A consumer must cope with seeing the same message twice.',
    },
  ],
  concepts: [
    {
      term: 'Tight and loose coupling',
      text: 'Signs of tight coupling: a slow dependency slows its callers, an outage spreads up the call chain, and adding a consumer means changing and redeploying the producer. Signs of loose coupling: the producer does not know its consumers, a burst makes a queue longer instead of overloading a worker, and a consumer can be stopped for a while and catch up afterwards.',
    },
    {
      term: 'Synchronous request and response',
      text: 'API Gateway invokes its integration and holds the client connection until the backend answers. The wait is limited: a REST API integration times out after 29 seconds by default (the limit can be raised for Regional and private REST APIs, not for edge-optimized ones), and an HTTP API allows at most 30 seconds. When the limit passes, the client gets a 504 even though the backend may still be working.',
    },
    {
      term: 'Asynchronous processing with a queue',
      text: 'For slow work, the API validates the request, stores it on a queue, and answers `202 Accepted` with an identifier. A worker processes the job later and records the outcome; the client asks a status endpoint or is notified. The price is that the first response cannot contain the result, so only use this where the caller can live without it.',
    },
    {
      term: 'How Lambda is invoked',
      text: 'A synchronous invocation (`RequestResponse`, used by API Gateway) waits for the result. An asynchronous invocation (`Event`, used by S3 notifications and SNS) is answered with 202 as soon as Lambda has queued the event; if the function fails, Lambda retries it twice and then discards the event unless a dead-letter queue or failure destination is configured. For queues and streams, an event source mapping polls on the function’s behalf and invokes it with batches.',
    },
    {
      term: 'SNS fan-out',
      text: 'A topic needs a subscription for each receiver, and a queue that subscribes needs a queue policy that lets the SNS service send to it from that topic. Subscribing a queue per consumer, rather than a function directly, gives each consumer a durable buffer: messages wait for days if the consumer is broken, instead of being dropped after Lambda’s few asynchronous retries.',
    },
    {
      term: 'EventBridge buses, rules and targets',
      text: 'Producers call `PutEvents` with up to 10 entries, naming the bus; without a bus name the event goes to the default bus. The call is not all-or-nothing: the response has a `FailedEntryCount` and one result per entry. Each rule has targets with a retry policy (by default up to 24 hours and 185 attempts) and an optional dead-letter queue; an event that still cannot be delivered is dropped. A bus does not store events, but an archive does, and a replay sends a time range of archived events back to the bus, optionally to selected rules only.',
    },
    {
      term: 'S3 Event Notifications',
      text: 'A bucket can notify an SNS topic, an SQS queue, a Lambda function or EventBridge. For the first three you choose event types and optional prefix and suffix filters; two rules for the same event type must not be able to match the same key. The destination must allow the S3 service principal to deliver (a queue or topic policy, or a function permission). FIFO queues are not accepted as direct destinations. With EventBridge enabled on the bucket, all events go to the event bus and rules do the filtering, so several rules may match one object and any EventBridge target, including a FIFO queue, can receive it.',
    },
    {
      term: 'What an S3 event contains',
      text: 'The event describes the change (bucket, key, size, event name); it never contains the object. The key is URL-encoded, so a space arrives as `+` and the key must be decoded before it is used. Events can arrive twice and out of order; for one key, the `sequencer` value tells which change is newer.',
    },
    {
      term: 'Backpressure',
      text: 'A queue protects a slow dependency only if consumers are kept from draining it too fast. Lambda scales queue consumers up automatically, so cap them with a maximum concurrency on the event source mapping or with reserved concurrency, and let the backlog wait in the queue.',
    },
  ],
  examples: [
    {
      title: 'Turning a slow endpoint into accept-and-process',
      goal: 'An appointment system exports a year of visits as a PDF, which takes minutes. Let the API answer immediately and deliver the file later.',
      code: text(`POST /exports                      -> API handler: SendMessage to export-jobs queue
HTTP/1.1 202 Accepted
{"exportId": "exp-7c1", "status": "QUEUED", "statusUrl": "/exports/exp-7c1"}

GET /exports/exp-7c1               (a minute later)
HTTP/1.1 200 OK
{"exportId": "exp-7c1", "status": "RUNNING"}

GET /exports/exp-7c1               (three minutes later)
HTTP/1.1 200 OK
{"exportId": "exp-7c1", "status": "DONE", "downloadUrl": "https://..."}`),
      steps: [
        'The client does not need the file to continue, and the work is far longer than an API integration may take, so the interaction is asynchronous.',
        'The handler only stores the job durably and returns 202 with an id. If the worker fleet is being deployed at that moment, the job simply waits in the queue.',
        'The worker writes progress to a table that the status endpoint reads. Raising timeouts instead would have kept the client and the API tied to a multi-minute job.',
      ],
    },
    {
      title: 'Sending S3 events to a queue',
      goal: 'Lab results are uploaded to a bucket under `incoming/`. Each new PDF should become a message on a queue.',
      code: json(`{
  "QueuePolicyStatement": {
    "Effect": "Allow",
    "Principal": { "Service": "s3.amazonaws.com" },
    "Action": "sqs:SendMessage",
    "Resource": "arn:aws:sqs:eu-north-1:123456789012:lab-result-ingest",
    "Condition": {
      "ArnLike": { "aws:SourceArn": "arn:aws:s3:::vet-lab-results" },
      "StringEquals": { "aws:SourceAccount": "123456789012" }
    }
  },
  "NotificationConfiguration": {
    "QueueConfigurations": [
      {
        "QueueArn": "arn:aws:sqs:eu-north-1:123456789012:lab-result-ingest",
        "Events": ["s3:ObjectCreated:*"],
        "Filter": {
          "Key": {
            "FilterRules": [
              { "Name": "prefix", "Value": "incoming/" },
              { "Name": "suffix", "Value": ".pdf" }
            ]
          }
        }
      }
    ]
  }
}`),
      steps: [
        'The queue policy comes first: S3 delivers as the service principal `s3.amazonaws.com`, and it validates the destination when the notification configuration is saved. Without the statement, saving fails.',
        'The conditions limit the permission to this bucket in this account, so no other bucket can write to the queue.',
        'The prefix keeps the trigger away from other parts of the bucket. If the consumer wrote its output under `incoming/` as PDF files, each output would trigger it again; write results to another prefix or bucket.',
        'A second rule for created objects under `incoming/urgent/` would be rejected, because both rules could match one key. To give two consumers the same event, notify an SNS topic or enable EventBridge.',
      ],
    },
    {
      title: 'Reading a PutEvents response',
      goal: 'A producer publishes three events in one call and must not lose any of them.',
      code: json(`{
  "FailedEntryCount": 1,
  "Entries": [
    { "EventId": "3a91c1de-0b7e-4c7a-9a55-6f2d81e0c4b2" },
    { "EventId": "b02f6e77-51a4-4d1c-8e0f-7c9a3d5e1f68" },
    { "ErrorCode": "InternalFailure", "ErrorMessage": "Unexpected error" }
  ]
}`),
      steps: [
        'The HTTP status was 200 and the SDK raised nothing, yet the third entry was not accepted.',
        'Results are in request order, so the producer knows which entry to resend: the one at index 2.',
        'It resends only that entry, after a short backoff. Resending all three would publish the first two twice.',
      ],
    },
    {
      title: 'A rule target that does not lose events',
      goal: 'Appointment events should reach the reminder queue, and events that cannot be delivered must be kept.',
      code: json(`{
  "Rule": "appointment-booked-to-reminders",
  "EventBusName": "clinic-bus",
  "Targets": [
    {
      "Id": "reminder-queue",
      "Arn": "arn:aws:sqs:eu-north-1:123456789012:reminder-events",
      "RetryPolicy": { "MaximumRetryAttempts": 20, "MaximumEventAgeInSeconds": 3600 },
      "DeadLetterConfig": { "Arn": "arn:aws:sqs:eu-north-1:123456789012:reminder-undelivered" }
    }
  ]
}`),
      steps: [
        'Publishing and delivery are separate steps. The producer’s `PutEvents` call succeeds as soon as the bus has the event; it never hears whether a target could be reached.',
        'If the reminder queue rejects or cannot take the event, EventBridge retries within the retry policy: here at most 20 times within one hour.',
        'After that, the event goes to the dead-letter queue instead of being dropped, with details of the failure, and can be inspected and sent again.',
        'The reminder service consumes its own queue, so it can be offline for maintenance without anyone noticing.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Calling a blocking call asynchronous',
      text: 'An HTTP call whose response is ignored still blocks until the other service answers and still fails when it is down. An interaction is asynchronous only when the caller hands the work to something durable, such as a queue, a topic or an event bus, and returns.',
    },
    {
      title: 'Making a decision asynchronous that the client is waiting for',
      text: 'Publishing a request event and holding the HTTP connection open until a reply event arrives rebuilds a synchronous call with more moving parts. If the response must contain the outcome (in stock or not, approved or not), call the deciding service synchronously and publish events only for the follow-up work.',
    },
    {
      title: 'Relying on asynchronous Lambda retries for durability',
      text: 'When a topic or a bucket invokes a function directly and the function keeps failing, Lambda retries twice and then discards the event. For work that must survive an outage of hours, put a queue between the source and the function, or at least configure a failure destination.',
    },
    {
      title: 'Treating the event as the object, exactly once and in order',
      text: 'An S3 event is a short description with an encoded key. Code that uses the key as it arrives fails for names with spaces, code that counts events over-counts on redelivery, and code that assumes arrival order applies an old change over a new one.',
    },
    {
      title: 'Ignoring the response of PutEvents',
      text: 'A successful call can contain failed entries. A producer that does not look at `FailedEntryCount` loses events without any error in its logs. The same habit applies to other batch calls.',
    },
  ],
  patterns: [
    {
      title: 'Synchronous core, asynchronous follow-up',
      text: 'Keep in the request only what the response needs, such as validation and the decision. Then publish one fact, for example “appointment booked”, to a topic or bus, and let reminders, billing and statistics each consume it from their own queue. A failure in follow-up work no longer fails the request.',
    },
  ],
  docs: [
    doc(
      'Amazon S3 Event Notifications',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/EventNotifications.html',
    ),
    doc(
      'Amazon S3: Granting permissions to publish event notification messages',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/grant-destinations-permissions-to-s3.html',
    ),
    doc(
      'Amazon S3: Using EventBridge',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/EventBridge.html',
    ),
    doc(
      'Amazon EventBridge: How EventBridge retries delivering events',
      'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-rule-retry-policy.html',
    ),
    doc(
      'Amazon EventBridge: Archiving and replaying events',
      'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-archive.html',
    ),
    doc(
      'AWS Lambda: Errors and retries with asynchronous invocation',
      'https://docs.aws.amazon.com/lambda/latest/dg/invocation-async-error-handling.html',
    ),
  ],
};

const resilientLesson: LessonSource = {
  skillId: 'awsd-resilient-code',
  version: 1,
  versions: CURRENT,
  summary:
    'How to write code that keeps working when the services it calls are slow, throttled or briefly unavailable: which errors to retry, how to wait between attempts, how to make repeats safe, and what to do when a dependency stays down.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'In a distributed application, calls fail for reasons that have nothing to do with your code: a network packet is lost, a service limits your request rate, a node behind a load balancer restarts. Most of these faults are transient, meaning they pass on their own within moments. Resilient code expects them. It does not treat the first error as final, and it does not make a struggling dependency worse.',
    },
    {
      kind: 'paragraph',
      text: 'The first thing to decide about an error is whether repeating the same request could end differently. If yes, retry, but politely. If no, stop and report it. The tools build on each other:',
    },
    {
      kind: 'list',
      items: [
        'A timeout on every call, so that a hanging dependency cannot hang you.',
        'Retries for transient errors, with exponential backoff (growing waits) and jitter (random waits).',
        'Idempotency, so that a request that is repeated has the same effect as one that is sent once.',
        'A circuit breaker, so that a dependency that is clearly down is left alone for a while.',
        'A fallback, so that users still get something useful: graceful degradation.',
      ],
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'The AWS SDKs already retry transient and throttling errors with backoff and jitter. You tune them; you write your own retry logic mainly for calls to other HTTP services and for leftovers of batch operations.',
    },
  ],
  concepts: [
    {
      term: 'Retryable and non-retryable errors',
      text: 'Retry: throttling (`ThrottlingException`, `TooManyRequestsException`, `ProvisionedThroughputExceededException`, S3 `SlowDown`, HTTP 429), server errors (HTTP 500, 502, 503, 504) and timeouts or connection failures. Do not retry: validation errors, access denied, resource not found, and a failed condition such as `ConditionalCheckFailedException`. Those describe the request or its permissions and will fail the same way every time. Judge by the error code, not by the status class: several AWS services report throttling with HTTP 400.',
    },
    {
      term: 'Exponential backoff',
      text: 'Wait longer after each failed attempt, usually doubling: a base delay times 2 to the power of the retry number, limited by a cap so waits do not grow without bound, and with a maximum number of attempts so the caller eventually gets an answer. Retrying at once, in a tight loop, hits a service that is already in trouble.',
    },
    {
      term: 'Jitter',
      text: 'When many clients fail at the same moment and follow the same schedule, they all return at the same moment, again and again. Jitter adds randomness. With full jitter, the exponential value is only a ceiling and the actual wait is a random time between zero and that ceiling, which spreads the retries evenly.',
    },
    {
      term: 'Timeouts',
      text: 'Set a connect and a read timeout on every outgoing call; some HTTP libraries wait forever by default. Timeouts must shrink from the outside in: the time for all attempts of an inner call, including the waits between them, has to fit inside the timeout of the function that makes it, which has to fit inside the timeout of whatever is waiting for the function. Otherwise the outer layer gives up while the inner work continues.',
    },
    {
      term: 'Idempotency',
      text: 'After a timeout a client cannot tell whether the server did the work, so its retry must be harmless. Some operations are idempotent by nature: writing the same item again, or setting an attribute to a fixed value. Others are not: adding to a counter, sending a message, charging a card. For those, the client creates one idempotency key per operation and sends it with every attempt; the server stores the key together with the effect, typically with a conditional write, and answers a repeat with the original result.',
    },
    {
      term: 'SDK retry modes',
      text: 'The setting `AWS_RETRY_MODE` (or `retry_mode` in the shared config file) selects the strategy, and `AWS_MAX_ATTEMPTS` the total number of attempts including the first; 1 turns retries off. `standard`, the default, retries transient and throttling errors with backoff and jitter, 3 attempts for most services, and keeps a retry quota per client: a token bucket that retries drain and successes refill. When it is empty the SDK stops retrying and fails fast. `adaptive` adds a client-side rate limiter that slows all requests of a client down, even first attempts, when it sees throttling; it suits a client that works on a single resource. `legacy` exists for older behavior.',
    },
    {
      term: 'Circuit breaker',
      text: 'A wrapper around calls to one dependency with three states. Closed: calls pass and failures are counted. Open: after too many failures, calls fail immediately for a cool-down period without touching the dependency. Half-open: after the cool-down one trial call is allowed; success closes the circuit, failure opens it again. It protects the caller’s threads and connections and gives the dependency room to recover.',
    },
    {
      term: 'Graceful degradation',
      text: 'When a dependency is unavailable, do less instead of failing completely: serve a cached value and say how old it is, show a default, or switch an optional feature off. The limit is honesty. A fallback may leave something out, but it must not invent a result for a step that has to be true, such as a payment approval; there the choices are a clear error or an explicit pending state that is completed later.',
    },
    {
      term: 'Partial failures',
      text: 'Batch operations can succeed as a call while some entries fail. DynamoDB `BatchWriteItem` returns what it could not write in `UnprocessedItems`. Resend only those entries, with backoff between the rounds.',
    },
  ],
  examples: [
    {
      title: 'A backoff schedule with full jitter',
      goal: 'Work out how long a client may wait before each retry with a base of 250 ms and a cap of 4 seconds.',
      code: text(`ceiling(retry) = min(4000, 250 * 2 ^ retry)     wait = random between 0 and ceiling

retry   ceiling     one possible wait
  0       250 ms         180 ms
  1       500 ms          45 ms
  2      1000 ms         730 ms
  3      2000 ms        1210 ms
  4      4000 ms        3300 ms
  5      4000 ms         900 ms     (8000 ms is cut down to the cap)`),
      steps: [
        'The ceiling doubles with each retry until it reaches the cap; from the fifth retry on it stays at 4 seconds.',
        'The wait is drawn at random below the ceiling, so it can be short even late in the sequence. What grows is the average.',
        'A thousand clients that failed together are spread over the whole interval instead of arriving in the same millisecond.',
        'With a maximum of 6 attempts the caller waits at most about 12 seconds in total before it gets a final error.',
      ],
    },
    {
      title: 'An idempotent reservation',
      goal: 'A seat reservation may be submitted twice after a timeout. The second submission must not reserve a second seat.',
      code: text(`def reserve(request_id, concert_id, user_id):
    try:
        table.put_item(
            Item={"pk": "REQ#" + request_id, "concert": concert_id, "user": user_id},
            ConditionExpression="attribute_not_exists(pk)",
        )
    except ClientError as err:
        if err.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return load_result(request_id)      # seen before: answer as the first time
        raise                                   # anything else is a real error
    seat = assign_seat(concert_id, user_id)
    save_result(request_id, seat)
    return seat`),
      steps: [
        'The client generates `request_id` once, when the user presses the button, and reuses it for every attempt of that reservation.',
        'The conditional write succeeds only for a request id that has not been stored. Checking and writing happen in one atomic operation, so two concurrent attempts cannot both pass.',
        'A failed condition is not a fault and is not retried: it means “already done”, and the stored result is returned.',
        'In production the marker and the seat assignment belong in one transaction, so a crash between them cannot leave a marker without a seat.',
      ],
    },
    {
      title: 'A timeout budget',
      goal: 'Choose timeouts for an API that calls a function, which calls DynamoDB and a partner API, so that the function always answers itself.',
      code: text(`Layer                              Limit       Worst case inside it
Browser                            35 s        waits for the API
API Gateway integration            29 s        waits for the function
Function timeout                   14 s        2 s x 3 SDK attempts + backoff  =  about 7 s
                                               partner call, 4 s timeout, once =        4 s
SDK call to DynamoDB               2 s per attempt, 3 attempts
HTTP call to the partner           4 s, no retry`),
      steps: [
        'Start from the inside: three 2-second attempts plus short backoff waits take about 7 seconds, and the partner call at most 4.',
        'The function gets 14 seconds, more than the 11 seconds its calls can take, so it can catch a failure and return a proper error response.',
        'The function’s 14 seconds are well below API Gateway’s 29, so the client never sees a gateway timeout while the function is still running.',
      ],
    },
    {
      title: 'A circuit breaker with a fallback',
      goal: 'A weather widget on a ticket page must not slow the page down when the weather service is failing.',
      code: text(`time      state       event
12:00:01  CLOSED      weather call failed (1 of 5)
12:00:03  CLOSED      weather call failed (5 of 5)  -> open for 30 s
12:00:04  OPEN        call skipped, served cached forecast from 11:40, marked as old
12:00:20  OPEN        call skipped, served cached forecast from 11:40, marked as old
12:00:33  HALF-OPEN   one trial call allowed -> succeeded
12:00:33  CLOSED      normal operation`),
      steps: [
        'While the circuit is closed, each failure costs the page a timeout. After the fifth, the breaker opens.',
        'While it is open, the page does not wait at all: it gets the fallback immediately, and the weather service receives no traffic from this caller.',
        'The fallback is honest: the forecast is labeled with its age. The ticket sale itself never depended on it.',
        'After the cool-down a single trial decides whether to resume. If it had failed, another 30 seconds of fast failures would follow.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Retrying every error',
      text: 'A loop that catches all exceptions repeats requests that can never succeed, such as a validation error or a missing permission, and delays the report of the real problem. It also retries a failed condition, which is an answer and not a fault. Decide per error code.',
    },
    {
      title: 'Retries stacked at every layer',
      text: 'If the client, the API function and the SDK each make three attempts, one user action can turn into 27 calls to the lowest service at the worst possible moment. Retry at one layer, usually the one closest to the failing call, and let the others fail fast.',
    },
    {
      title: 'A new idempotency key for each attempt',
      text: 'A key that is generated inside the retry loop names the HTTP attempt, not the operation, so the server sees every retry as new work. Create the key once per user action, before the first attempt.',
    },
    {
      title: 'Trusting an idempotency window for longer than it lasts',
      text: 'Built-in idempotency has limits. DynamoDB honors the `ClientRequestToken` of `TransactWriteItems` for 10 minutes; the same token sent later is treated as a new request. For repeats that can come hours later, such as redelivered messages, keep your own record of processed operation ids.',
    },
    {
      title: 'A fallback that pretends',
      text: 'Returning “approved” when the payment gateway times out, or zero tax when the tax service is down, is not degradation; it is a wrong result that someone has to correct later. Degrade optional parts, and for essential parts fail clearly or park the work as pending.',
    },
  ],
  patterns: [
    {
      title: 'Fallbacks defined by the business',
      text: 'How stale a cached value may be, and which features may be switched off, are business decisions. Write them down as rules (rates up to a day old are acceptable, recommendations are optional) and implement exactly those; beyond the rule, an honest error is the correct behavior.',
    },
  ],
  docs: [
    doc(
      'AWS SDKs and Tools: Retry behavior',
      'https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html',
    ),
    doc(
      'Amazon DynamoDB: Error handling',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Programming.Errors.html',
    ),
    doc(
      'Amazon DynamoDB API: TransactWriteItems',
      'https://docs.aws.amazon.com/amazondynamodb/latest/APIReference/API_TransactWriteItems.html',
    ),
  ],
};

const apiLesson: LessonSource = {
  skillId: 'awsd-api-development',
  version: 1,
  versions: CURRENT,
  summary:
    'How a request travels through Amazon API Gateway, and how a developer shapes it on the way: choosing an API type and an integration type, transforming payloads with mapping templates, rejecting invalid requests with models and validators, and controlling the status codes clients see.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Amazon API Gateway sits between HTTP clients and your backend. It offers two kinds of request and response API. A REST API is the full-featured type: API keys and usage plans, request validation, payload transformation, caching and more. An HTTP API is deliberately smaller and cheaper: it routes requests, authorizes them and passes them on. Both can call Lambda functions, HTTP endpoints and AWS services, and both support authorizers that verify JSON Web Tokens.',
    },
    {
      kind: 'paragraph',
      text: 'In a REST API, a request passes four stations, and each one is a place where you can configure behavior:',
    },
    {
      kind: 'list',
      items: [
        'Method request: what the client must send. Authorization, required parameters and request validation happen here.',
        'Integration request: what the backend receives. Mapping templates and parameter mappings transform the request here.',
        'Integration response: what the backend answered, matched to a status code and optionally transformed.',
        'Method response: the status codes and headers the method declares towards the client.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'How much of this you use depends on the integration type. With a proxy integration, API Gateway forwards the whole request and returns the backend’s response as it is; the two integration stations do nothing. With a non-proxy integration (also called a custom integration), you write the mapping between the client’s view and the backend’s view yourself.',
    },
  ],
  concepts: [
    {
      term: 'REST API or HTTP API',
      text: 'Choose a REST API when you need a feature only it has: API keys with usage plans, request validation, mapping templates for bodies, caching, private endpoints or customized gateway responses. Choose an HTTP API when routing, authorization and a proxy integration are enough and cost matters. HTTP APIs can still map parameters (headers, query strings, paths), but they cannot transform a body or validate a request.',
    },
    {
      term: 'Lambda proxy integration',
      text: 'The function receives one event with the HTTP method, path, `headers`, `queryStringParameters`, `pathParameters` (each null when empty) and the `body` as a string, Base64-encoded when `isBase64Encoded` is true. In a REST API it must return an object with `statusCode`, optional `headers` and a string `body`. Anything else, including an unhandled exception, is a malformed response, and the client gets a 502. An HTTP API with payload format version 2.0 is more lenient: if the function returns JSON without a `statusCode`, the response is 200 with that JSON as the body.',
    },
    {
      term: 'Non-proxy (custom) integration',
      text: 'API Gateway sends the backend a payload that you define. Without a mapping template, that is just the request body: headers, path and query string are not included unless a template copies them. In the other direction, integration responses decide which status code and body the client receives.',
    },
    {
      term: 'Mapping templates',
      text: "Scripts in Velocity Template Language (VTL), registered per content type. `$input.json('$.field')` inserts part of the body as JSON text (a string comes with its quotation marks), `$input.path('$.field')` returns the bare value, `$input.params('name')` reads a path, query string or header parameter, and `$context` gives request details such as `$context.requestId`. The template’s output replaces the payload completely: what it does not mention is gone.",
    },
    {
      term: 'Passthrough behavior',
      text: 'What happens to a body whose content type has no template. `WHEN_NO_MATCH` passes it through unchanged. `WHEN_NO_TEMPLATES` passes bodies through only if the integration has no templates at all, and otherwise rejects unmatched types. `NEVER` rejects everything without a template. A rejection is a 415 Unsupported Media Type. A request without a `Content-Type` header is treated as `application/json`.',
    },
    {
      term: 'Models and request validators',
      text: 'A model is a JSON Schema document (draft 4) that describes a body. A request validator is a switch with two settings: validate parameters, validate body. Parameter validation checks only that required parameters are present and not blank, never their type. Body validation applies the model registered for the request’s content type; if none matches, no validation happens, unless a model is registered under `$default`. A failed validation is answered by API Gateway with 400, and the backend is not called.',
    },
    {
      term: 'Gateway responses',
      text: 'Responses that API Gateway produces without the backend, each with a type you can customize in a REST API: `BAD_REQUEST_BODY` and `BAD_REQUEST_PARAMETERS` (400), `UNSUPPORTED_MEDIA_TYPE` (415), `THROTTLED` and `QUOTA_EXCEEDED` (429), `INTEGRATION_TIMEOUT` (504), and the catch-alls `DEFAULT_4XX` and `DEFAULT_5XX`. Customizing means setting the status code, headers and a body template for that type.',
    },
    {
      term: 'Status codes from the backend',
      text: 'With a proxy integration the function chooses the status by returning it. With a Lambda non-proxy integration, a function error arrives as a JSON object with `errorMessage`, and API Gateway picks an integration response by matching each response’s selection pattern (a regular expression, shown as “Lambda error regex”) against that message. If nothing matches, the default response is used, usually 200. Each status code must also be declared as a method response.',
    },
  ],
  examples: [
    {
      title: 'A model and a validator in CloudFormation',
      goal: 'Reject rental requests without a bike id or with a duration below one hour before any backend code runs.',
      code: yaml(`RentalModel:
  Type: AWS::ApiGateway::Model
  Properties:
    RestApiId: !Ref RentalApi
    Name: NewRental
    ContentType: application/json
    Schema:
      $schema: http://json-schema.org/draft-04/schema#
      type: object
      required: [bikeId, hours]
      properties:
        bikeId: { type: string }
        hours: { type: integer, minimum: 1, maximum: 72 }
BodyValidator:
  Type: AWS::ApiGateway::RequestValidator
  Properties:
    RestApiId: !Ref RentalApi
    Name: body-only
    ValidateRequestBody: true
    ValidateRequestParameters: false
CreateRental:
  Type: AWS::ApiGateway::Method
  Properties:
    RestApiId: !Ref RentalApi
    ResourceId: !Ref RentalsResource
    HttpMethod: POST
    AuthorizationType: NONE
    RequestValidatorId: !Ref BodyValidator
    RequestModels:
      application/json: !Ref RentalModel`),
      steps: [
        'The model holds the rule, the validator switches body validation on, and the method ties the two together for the content type `application/json`. All three are needed.',
        'A body of `{"bikeId": "b-204"}` is rejected with 400 because `hours` is required; `{"bikeId": "b-204", "hours": 0}` breaks the minimum. A body with an extra property is accepted, because the schema does not forbid additional properties.',
        'A request with another content type, such as `text/plain`, would not be validated at all. Registering the model under `$default` as well closes that gap.',
        'To change how the 400 looks, customize the `BAD_REQUEST_BODY` gateway response. The integration is never reached, so nothing there can format the error.',
      ],
    },
    {
      title: 'A request mapping template',
      goal: 'A legacy backend expects a flat document. Build it from the path, the query string and part of the body of `PUT /bikes/{bikeId}/status?source=app`.',
      code: text(`## integration request template for application/json
{
  "bike": "$input.params('bikeId')",
  "reportedBy": "$input.params('source')",
  "state": $input.json('$.status'),
  "location": $input.json('$.position'),
  "traceId": "$context.requestId"
}

## client body                                  ## payload the backend receives
{                                               {
  "status": "IN_REPAIR",                          "bike": "b-204",
  "position": {"lat": 59.33, "lon": 18.06},       "reportedBy": "app",
  "comment": "flat tire"                          "state": "IN_REPAIR",
}                                                 "location": {"lat": 59.33, "lon": 18.06},
                                                  "traceId": "c6af9ac6-7b61-11e6-9a41-93e8deadbeef"
                                                }`),
      steps: [
        '`$input.params` returns plain text, so it is written inside quotation marks. It finds `bikeId` in the path and `source` in the query string.',
        '`$input.json` returns JSON text. For the string `status` that text already includes the quotation marks, and for `position` it is a whole object, so neither is wrapped in quotes. Writing `"$input.json(\'$.status\')"` would produce doubled quotes and invalid JSON.',
        'The `comment` field is not mentioned in the template, so the backend never sees it.',
      ],
    },
    {
      title: 'Mapping function errors to status codes',
      goal: 'A Lambda non-proxy integration should answer 404 for unknown bikes and 409 for bikes that are already rented, instead of 200 with an error object.',
      code: text(`Method responses:        200, 404, 409

Integration responses
  selection pattern      status    body template
  (default)              200       (pass through)
  UnknownBike.*          404       {"error": "bike not found"}
  AlreadyRented.*        409       {"error": "bike is not available"}

Function raises                             Client receives
  Exception("UnknownBike: b-999")           404 {"error": "bike not found"}
  Exception("AlreadyRented: b-204")         409 {"error": "bike is not available"}
  Exception("database unreachable")         200 with the raw error object  (no pattern matches)`),
      steps: [
        'Each pattern is compared with the `errorMessage` of the function’s error, so the function and the API agree on message prefixes.',
        'The last line shows the trap: an error that matches no pattern falls through to the default response. Adding a catch-all pattern such as `.+` mapped to 500 closes it.',
        'With a proxy integration none of this applies. The function would catch its errors and return `statusCode` 404 or 409 itself.',
      ],
    },
    {
      title: 'Responses from a proxy function',
      goal: 'Return the right status codes from a function behind a REST API Lambda proxy integration.',
      code: text(`def handler(event, context):
    try:
        rental = json.loads(event["body"] or "{}")
    except ValueError:
        return respond(400, {"error": "body is not valid JSON"})
    bike = find_bike(rental.get("bikeId"))
    if bike is None:
        return respond(404, {"error": "bike not found"})
    return respond(201, start_rental(bike, rental))

def respond(status, payload):
    return {
        "statusCode": status,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps(payload),
    }`),
      steps: [
        'The body arrives as a string, or as null when the client sent none, so it is parsed with care.',
        'Expected outcomes are returned, not raised. An exception that escapes the handler would reach the client as a 502 from API Gateway.',
        'The helper always produces the required shape: a numeric `statusCode` and a string `body`.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'A model without a validator, or a validator with the body switch off',
      text: 'Attaching a model to a method documents the body but rejects nothing. Validation happens only when the method has a request validator with body validation turned on, and only for content types that have a model.',
    },
    {
      title: 'Expecting parameter validation to check values',
      text: 'A required query string parameter is checked for presence only. A page size of `abc` passes the gateway, and the backend still has to validate types and ranges.',
    },
    {
      title: 'Using integration responses with a proxy integration',
      text: 'Selection patterns and response templates are ignored by proxy integrations. If a proxy function throws, the client gets 502 whatever patterns exist. Catch expected errors in the function and return the status code.',
    },
    {
      title: 'Leaving non-proxy errors on the default response',
      text: 'With only a default integration response, a failed function call is delivered as 200 with an error object in the body, and clients treat it as a success. Map error patterns to 4xx and 5xx codes and declare those codes on the method.',
    },
    {
      title: 'Choosing an HTTP API and then needing gateway features',
      text: 'HTTP APIs have no request validators, no body mapping templates, no API keys and no customizable gateway responses. If the requirements name one of those, either use a REST API or implement the feature in backend code.',
    },
  ],
  docs: [
    doc(
      'Amazon API Gateway: Choose between REST APIs and HTTP APIs',
      'https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-vs-rest.html',
    ),
    doc(
      'Amazon API Gateway: Lambda proxy integrations',
      'https://docs.aws.amazon.com/apigateway/latest/developerguide/set-up-lambda-proxy-integrations.html',
    ),
    doc(
      'Amazon API Gateway: Request validation for REST APIs',
      'https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-method-request-validation.html',
    ),
    doc(
      'Amazon API Gateway: Variables for data transformations',
      'https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-mapping-template-reference.html',
    ),
    doc(
      'Amazon API Gateway: Behavior for payloads without mapping templates',
      'https://docs.aws.amazon.com/apigateway/latest/developerguide/integration-passthrough-behaviors.html',
    ),
    doc(
      'Amazon API Gateway: Gateway response types',
      'https://docs.aws.amazon.com/apigateway/latest/developerguide/supported-gateway-response-types.html',
    ),
    doc(
      'Amazon API Gateway: Handle Lambda errors',
      'https://docs.aws.amazon.com/apigateway/latest/developerguide/handle-errors-in-lambda-integration.html',
    ),
  ],
};

const sdkLesson: LessonSource = {
  skillId: 'awsd-sdk-apis',
  version: 1,
  versions: CURRENT,
  summary:
    'What happens when code calls an AWS service through an SDK: where the client gets its Region and credentials, how to read paged results and errors, why a read may lag behind a write, and how data is serialized on its way through DynamoDB, queues, topics, event buses and streams.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Every AWS service is an HTTPS API. An AWS SDK wraps that API for a programming language: you create a client for a service, call a method, and the SDK builds the request, signs it with credentials, sends it to the service endpoint of one Region, retries transient failures and turns the response into a native value or an exception. The examples here use Python (Boto3); the other SDKs follow the same model.',
    },
    {
      kind: 'paragraph',
      text: 'Most surprises come from four things the SDK does quietly or does not do at all:',
    },
    {
      kind: 'list',
      items: [
        'It decides which Region and which credentials to use by searching several places in a fixed order.',
        'It returns one page of a long result unless you ask for more.',
        'It reports success for a call even when the response says that parts of the work failed.',
        'It passes your payload along exactly as given, so you are responsible for serializing data into the form each service expects and for reversing every layer on the way out.',
      ],
    },
  ],
  concepts: [
    {
      term: 'Clients and Region',
      text: 'A client is bound to one Region. A setting is taken from the first place that has it: a value passed in code, then environment variables (such as `AWS_REGION` or `AWS_DEFAULT_REGION`), then the shared config file. In Lambda the environment names the function’s own Region. Resource names are resolved per Region, so a call for a table that lives elsewhere fails with a not-found error. Create clients once and reuse them; in Lambda, create them outside the handler.',
    },
    {
      term: 'The credential provider chain',
      text: 'When no credentials are passed in code, the SDK searches in order and stops at the first source that has some: environment variables, then profiles in the shared credentials and config files (including role and IAM Identity Center profiles), then the container credential provider (the task role on Amazon ECS), and last the instance metadata service (the instance role on Amazon EC2). In Lambda, the execution role’s temporary credentials are provided through the environment. The exact order differs slightly between SDKs. The identity named in an access-denied message tells you which source won.',
    },
    {
      term: 'Pagination',
      text: 'List and query operations return a page and a marker for the next one: `NextToken`, `NextContinuationToken` with `IsTruncated` for S3 listings (at most 1,000 keys a page), or `LastEvaluatedKey` for DynamoDB (at most 1 MB a page). The result is complete only when a response comes without the marker. A page can be empty and still have a marker, for example when a DynamoDB filter removed everything that was read. SDK paginators run the loop for you.',
    },
    {
      term: 'Waiters',
      text: 'Many create and delete operations return before the resource is ready: a new DynamoDB table is `CREATING` and rejects writes until it is `ACTIVE`. A waiter polls the matching describe operation at intervals until the wanted state is reached or its attempts run out. Prefer it to a fixed sleep.',
    },
    {
      term: 'Errors',
      text: 'A service error carries an error code, a message, the HTTP status and a request id. In Boto3 it surfaces as `ClientError`, with the code in `response["Error"]["Code"]`. Branch on the code; message texts can change. Mistakes the SDK can detect locally, such as a missing parameter, raise a different exception before anything is sent. Not every failure is an exception: batch operations report failed entries inside a successful response, and a synchronous Lambda `Invoke` returns status 200 with a `FunctionError` field when the function itself raised.',
    },
    {
      term: 'Eventual consistency',
      text: 'DynamoDB reads are eventually consistent by default: for a moment after a write, a read may return the previous state. Passing `ConsistentRead=True` to `GetItem`, `Query` or `Scan` on a table gives a strongly consistent read at twice the read cost. Global secondary indexes are updated asynchronously and only offer eventually consistent reads. Code that must see its own write reads the base table by key, or simply uses the data it just wrote.',
    },
    {
      term: 'DynamoDB attribute values',
      text: 'The low-level API tags every value with its type: `S` string, `N` number, `B` binary, `BOOL`, `NULL`, `L` list, `M` map, and the sets `SS`, `NS` and `BS`. Numbers travel as strings, so 42 is `{"N": "42"}`, and a set may not be empty. Converting native values to this form is called marshalling, and the reverse unmarshalling. Higher-level interfaces, such as the Boto3 Table resource or the document client of the SDK for JavaScript, do both for you; the Table resource returns numbers as `Decimal`.',
    },
    {
      term: 'JSON inside messages',
      text: 'SQS and SNS carry text and do not interpret it. JSON that you send arrives as a string: in the `body` of an SQS record and in the `Message` of an SNS notification. When a queue subscribes to a topic, the queue message is an SNS envelope whose `Message` field holds your JSON as a string, so there are two layers to parse, unless raw message delivery is enabled on the subscription. EventBridge is different: you pass `Detail` as a JSON string to `PutEvents`, and targets receive `detail` as an object. An API Gateway proxy event has `body` as a string too.',
    },
    {
      term: 'Base64',
      text: 'JSON cannot hold raw bytes, so binary payloads are written as Base64 text. The `data` of a Kinesis record in a Lambda event, the records a Firehose transformation function receives and returns, and the body of an API Gateway proxy event with `isBase64Encoded` set to true all need decoding before use.',
    },
  ],
  examples: [
    {
      title: 'Reading every page of a query',
      goal: 'Collect all bookings of one parking garage, however many pages DynamoDB needs.',
      code: text(`bookings, start_key = [], None
while True:
    params = {
        "KeyConditionExpression": Key("pk").eq("GARAGE#north"),
        "FilterExpression": Attr("state").eq("ACTIVE"),
    }
    if start_key:
        params["ExclusiveStartKey"] = start_key
    page = table.query(**params)
    bookings.extend(page["Items"])          # may be an empty list
    start_key = page.get("LastEvaluatedKey")
    if start_key is None:                   # the only reliable end marker
        break`),
      steps: [
        'Each call returns at most 1 MB of items read from the partition; the filter is applied afterwards.',
        'A page may therefore contain no active booking and still be followed by more pages. The loop does not look at the number of items.',
        'The loop ends when a response has no `LastEvaluatedKey`. Until then, the key is handed to the next call as `ExclusiveStartKey`.',
        'A paginator (`get_paginator("query")` on the low-level client) hides exactly this loop.',
      ],
    },
    {
      title: 'Branching on the error code',
      goal: 'Read a parking permit from S3 and treat a missing object as a normal case, but nothing else.',
      code: text(`try:
    permit = s3.get_object(Bucket="garage-permits", Key=f"permits/{plate}.json")
except ClientError as err:
    code = err.response["Error"]["Code"]
    status = err.response["ResponseMetadata"]["HTTPStatusCode"]
    if code == "NoSuchKey":
        return None                         # no permit for this plate
    log.error("get_object failed: %s (HTTP %s)", code, status)
    raise                                   # AccessDenied, SlowDown after retries, ...
document = json.loads(permit["Body"].read())`),
      steps: [
        'The SDK has already retried what is retryable. An exception that reaches this code is final for this call.',
        'Only the code `NoSuchKey` means “no permit”. An access-denied error must not be mistaken for it, so everything else is raised again.',
        'The object body is a stream of bytes; it is read and deserialized explicitly.',
      ],
    },
    {
      title: 'One item in two representations',
      goal: 'Recognize a DynamoDB item in the low-level format and know what the native form looks like.',
      code: json(`{
  "lowLevel": {
    "pk": { "S": "PLATE#KMS-204" },
    "spaces": { "N": "2" },
    "electric": { "BOOL": false },
    "levels": { "NS": ["1", "3"] },
    "owner": { "M": { "name": { "S": "R. Okafor" }, "phone": { "NULL": true } } },
    "visits": { "L": [{ "S": "2026-11-02" }, { "S": "2026-11-19" }] }
  },
  "native": {
    "pk": "PLATE#KMS-204",
    "spaces": 2,
    "electric": false,
    "levels": [1, 3],
    "owner": { "name": "R. Okafor", "phone": null },
    "visits": ["2026-11-02", "2026-11-19"]
  }
}`),
      steps: [
        'Every low-level value is an object with exactly one key, the type tag.',
        'Numbers are strings inside `N` and `NS`. Code that reads the low-level form converts them: `int(item["spaces"]["N"])`.',
        'Maps and lists nest tagged values. A number set is unordered and has no duplicates, unlike a list.',
        'With a document-style interface you write and read the native form and never see the tags.',
      ],
    },
    {
      title: 'Unwrapping a message that passed through SNS and SQS',
      goal: 'A function consumes a queue subscribed to a topic. Find the publisher’s JSON in the event.',
      code: text(`# What the publisher sent to the topic
sns.publish(TopicArn=TOPIC_ARN, Message=json.dumps({"plate": "KMS-204", "gate": "B"}))

# What the function finds in event["Records"][0]["body"]  (a string)
'{"Type": "Notification", "TopicArn": "arn:aws:sns:...:gate-events",
  "Message": "{\\"plate\\": \\"KMS-204\\", \\"gate\\": \\"B\\"}", "Timestamp": "..."}'

# Two layers, two parses
envelope = json.loads(record["body"])        # dict; envelope["Message"] is still a string
payload = json.loads(envelope["Message"])    # {"plate": "KMS-204", "gate": "B"}`),
      steps: [
        'The publisher serialized once. SNS wrapped that text in an envelope, and SQS delivered the envelope as text.',
        'Each layer is undone in reverse order. Stopping after the first parse leaves `Message` as a string, and indexing it by field name fails.',
        'With raw message delivery enabled on the subscription, the queue message would be the publisher’s text and one parse would do.',
        'The opposite mistake happens on the sending side: calling `json.dumps` on a value that is already a JSON string adds a layer nobody expects.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Access keys in code or configuration',
      text: 'Keys written into source or environment settings do not rotate, leak easily and override the role the code should be using. Leave credentials out and let the chain find the execution role, task role or instance role.',
    },
    {
      title: 'Assuming one call returns everything',
      text: 'The first page of a listing looks complete in tests with little data and silently drops results in production. Always follow the marker, or use a paginator, and never use an empty page as the end signal.',
    },
    {
      title: 'Treating status 200 as complete success',
      text: 'Batch sends and writes list failed entries in the response, and a synchronous function invocation reports a function error in a field. Code that checks only the status code or the absence of an exception loses data without a trace.',
    },
    {
      title: 'Reading immediately after writing',
      text: 'A default read right after a write, or a query on a global secondary index, can miss the new item. Use a consistent read on the table by key, or return the data you already have. Likewise, wait for a new table to become active instead of writing straight after creating it.',
    },
    {
      title: 'Serializing twice, or parsing once too few',
      text: 'A string field that already holds JSON must be passed on unchanged, not serialized again. On the receiving side, count the layers: queue body, topic envelope, Base64. Each one that was added has to be removed.',
    },
  ],
  docs: [
    doc(
      'AWS SDKs and Tools: Standardized credential providers',
      'https://docs.aws.amazon.com/sdkref/latest/guide/standardized-credentials.html',
    ),
    doc(
      'AWS SDK for Python (Boto3): Paginators',
      'https://docs.aws.amazon.com/boto3/latest/guide/paginators.html',
    ),
    doc(
      'AWS SDK for Python (Boto3): Error handling',
      'https://docs.aws.amazon.com/boto3/latest/guide/error-handling.html',
    ),
    doc(
      'Amazon DynamoDB: Read consistency',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadConsistency.html',
    ),
    doc(
      'Amazon DynamoDB: Paginating table query results',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Query.Pagination.html',
    ),
    doc(
      'Amazon SNS: Raw message delivery',
      'https://docs.aws.amazon.com/sns/latest/dg/sns-large-payload-raw-message-delivery.html',
    ),
  ],
};

const streamingLesson: LessonSource = {
  skillId: 'awsd-streaming-data',
  version: 1,
  versions: CURRENT,
  summary:
    'How to produce and consume continuous data with Amazon Kinesis Data Streams and deliver it with Amazon Data Firehose: shards and partition keys, ordering, retention, how consumers keep their place, and what a Lambda function needs when it reads a stream.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A stream is an append-only log. Producers add records at the end, the records stay for a retention period whether or not anyone has read them, and any number of consumers read the log independently, each keeping its own position. That is the difference from a queue, where a message is handed to one consumer and deleted when it is done. A stream fits data that several applications need, that must be processed in order per key, or that may have to be read again.',
    },
    {
      kind: 'paragraph',
      text: 'Two AWS services cover most streaming work, and a third option is always worth comparing:',
    },
    {
      kind: 'list',
      items: [
        'Amazon Kinesis Data Streams: the log itself. You write producers and consumers, and you can read old records again within the retention period.',
        'Amazon Data Firehose (formerly Kinesis Data Firehose): delivery without consumer code. It buffers records, optionally transforms them, and writes them to a destination such as Amazon S3, Amazon Redshift or Amazon OpenSearch Service. Applications cannot read from it.',
        'Amazon SQS: not a stream. Choose it for independent jobs that one worker should handle and delete, with retries and a dead-letter queue per message.',
      ],
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  P[Producers] -->|partition key| S1[Shard 1]
  P -->|partition key| S2[Shard 2]
  S1 --> A[Consumer app A]
  S2 --> A
  S1 --> B[Consumer app B]
  S2 --> B
  S1 --> F[Firehose]
  S2 --> F
  F --> D[(S3 bucket)]`,
      caption:
        'Producers write records to shards chosen by partition key. Two applications and a Firehose stream each read all shards independently; Firehose delivers batches to an S3 bucket.',
    },
  ],
  concepts: [
    {
      term: 'Shards and capacity',
      text: 'A stream consists of shards. A shard is an ordered sequence of records and a unit of capacity: up to 1 MB or 1,000 records per second for writes, whichever is reached first, and 2 MB per second for reads. In provisioned mode you choose the number of shards; in on-demand mode the service adjusts it. Limits apply per shard, so a stream can throttle one shard while the others are idle.',
    },
    {
      term: 'Partition keys and ordering',
      text: 'Each record has a partition key, a string chosen by the producer. Kinesis hashes it to pick the shard, so records with the same key always land in the same shard and keep their order there. There is no order across shards. A good key has many distinct values, to spread the load, and groups exactly the records that must stay in order, such as a device id. A constant key sends everything to one shard; a random key spreads perfectly and destroys per-entity order.',
    },
    {
      term: 'Records and retention',
      text: 'A record is a partition key, a data blob (up to 1 MB by default) and a sequence number that Kinesis assigns within the shard. Records can be read for the retention period: 24 hours by default, extendable up to 365 days. Reading does not remove them, and when the period ends they are gone even if nobody has read them.',
    },
    {
      term: 'Producing and throttling',
      text: '`PutRecord` writes one record; `PutRecords` writes up to 500 in one call and is not atomic. Its response contains `FailedRecordCount` and one result per record, with a sequence number for stored records and an error code, usually `ProvisionedThroughputExceededException`, for the others. The producer must resend the failed ones, with backoff. Because entries succeed or fail individually, `PutRecords` does not guarantee order within a request.',
    },
    {
      term: 'Consumer positions',
      text: 'The stream does not remember what a consumer has read; the consumer stores its position. With the plain API you request a shard iterator of a given type: `TRIM_HORIZON` (the oldest stored record), `LATEST` (only new records), `AT_TIMESTAMP`, or `AT_SEQUENCE_NUMBER` and `AFTER_SEQUENCE_NUMBER` to resume at a known record. An iterator expires after five minutes. The Kinesis Client Library (KCL) does this bookkeeping for you: it assigns each shard to one worker through a lease table in DynamoDB, named after the application, and saves checkpoints there. After a crash, processing resumes at the last checkpoint, so records after it are processed twice.',
    },
    {
      term: 'Shared throughput and enhanced fan-out',
      text: 'By default all consumers of a shard share its 2 MB per second and poll with `GetRecords`, limited to five calls per second per shard. The more consumers, the slower each gets. A consumer registered for enhanced fan-out receives its own 2 MB per second per shard, pushed over HTTP/2, for an additional charge.',
    },
    {
      term: 'Lambda as a stream consumer',
      text: 'An event source mapping polls each shard, invokes the function with a batch (100 records by default, optionally gathered for a batching window) and tracks the position. Record data arrives Base64-encoded. One batch per shard runs at a time unless `ParallelizationFactor` (up to 10) allows more, in which case order is still kept per partition key. If the function fails, the whole batch is retried, by default until the records expire, and the shard is blocked meanwhile. The remedies are settings on the mapping: `BisectBatchOnFunctionError`, `MaximumRetryAttempts`, `MaximumRecordAgeInSeconds`, an on-failure destination, and partial batch responses.',
    },
    {
      term: 'Iterator age',
      text: 'The `IteratorAge` metric of a consuming function is the age of the newest record in the batch it just received. A value that keeps rising means the consumer is falling behind, either because records arrive faster than they are processed or because a failing batch blocks a shard.',
    },
    {
      term: 'Amazon Data Firehose',
      text: 'A Firehose stream takes records sent to it directly or reads them from a Kinesis data stream. It collects them in a buffer and delivers when the buffer size or the buffer interval is reached, whichever happens first; for S3 the defaults are 5 MB and 300 seconds. An optional Lambda function can transform each batch: for every record it must return the same `recordId`, a `result` of `Ok`, `Dropped` or `ProcessingFailed`, and the new `data` as Base64 text.',
    },
  ],
  examples: [
    {
      title: 'Sizing a provisioned stream',
      goal: 'Delivery vans send position records. Work out how many shards the stream needs.',
      code: text(`Input
  9,000 vans, one record every 2 seconds        ->  4,500 records per second
  record size about 0.3 KB                      ->  1.35 MB per second
  partition key: van id (9,000 distinct values, even load)

Per-shard write limits:  1 MB per second  and  1,000 records per second

  by bytes:     1.35 MB / 1 MB        ->  2 shards
  by records:   4,500 / 1,000         ->  5 shards     <- the larger number decides

Result: at least 5 shards (900 records and 0.27 MB per second each)`),
      steps: [
        'Both write limits apply to every shard, so both are computed and the larger shard count wins. With small records, the record limit is usually the one that matters.',
        'The estimate assumes an even spread, which the van id provides: many values, none dominant.',
        'Each van’s records share a shard, so positions of one van stay in order, which is what a route display needs.',
        'Reads are a separate budget: 2 MB per second per shard, shared by all consumers that do not use enhanced fan-out.',
      ],
    },
    {
      title: 'An event source mapping that survives bad records',
      goal: 'Configure a function in an AWS SAM template so that one unreadable record cannot block a shard for a day.',
      code: yaml(`RouteUpdater:
  Type: AWS::Serverless::Function
  Properties:
    Handler: app.handler
    Runtime: python3.13
    Events:
      Positions:
        Type: Kinesis
        Properties:
          Stream: !GetAtt PositionStream.Arn
          StartingPosition: TRIM_HORIZON
          BatchSize: 200
          MaximumBatchingWindowInSeconds: 2
          ParallelizationFactor: 4
          BisectBatchOnFunctionError: true
          MaximumRetryAttempts: 3
          MaximumRecordAgeInSeconds: 3600
          FunctionResponseTypes:
            - ReportBatchItemFailures
          DestinationConfig:
            OnFailure:
              Destination: !GetAtt FailedPositions.Arn`),
      steps: [
        '`StartingPosition` is used when the mapping is created: `TRIM_HORIZON` begins with the oldest stored record, `LATEST` with records that arrive from then on.',
        'Lambda invokes the function when 200 records are gathered or 2 seconds have passed. Up to four batches per shard run at once, with each van’s records still in order.',
        'On an error the batch is split in half and retried, which isolates the bad record. After 3 retries, or when a record is older than an hour, Lambda gives up on it.',
        'Details of the discarded records (shard and sequence numbers) go to the on-failure queue, so they can be fetched from the stream and examined while they are still retained.',
      ],
    },
    {
      title: 'A handler with a partial batch response',
      goal: 'Process position records and tell Lambda exactly where a batch failed.',
      code: text(`def handler(event, context):
    for record in event["Records"]:
        sequence = record["kinesis"]["sequenceNumber"]
        try:
            raw = base64.b64decode(record["kinesis"]["data"])
            position = json.loads(raw)
            update_route(position["van"], position["lat"], position["lon"])
        except Exception:
            log.exception("failed at %s", sequence)
            return {"batchItemFailures": [{"itemIdentifier": sequence}]}
    return {"batchItemFailures": []}`),
      steps: [
        'The data is decoded from Base64 before the JSON is parsed.',
        'On the first failure the function stops and reports that record’s sequence number. Lambda moves the checkpoint to just before it.',
        'The retry therefore contains the failed record and every record after it in the batch, not the failed record alone: a shard has one position, not a status per record.',
        'Records before the failure are not sent again. Because later ones are, `update_route` has to be safe to repeat.',
      ],
    },
    {
      title: 'A Firehose transformation function',
      goal: 'Before delivery to S3, drop heartbeat records and add a newline to every other record.',
      code: text(`def handler(event, context):
    output = []
    for record in event["records"]:
        payload = json.loads(base64.b64decode(record["data"]))
        if payload.get("type") == "heartbeat":
            output.append({"recordId": record["recordId"], "result": "Dropped", "data": record["data"]})
            continue
        line = (json.dumps(payload) + "\\n").encode()
        output.append({
            "recordId": record["recordId"],
            "result": "Ok",
            "data": base64.b64encode(line).decode(),
        })
    return {"records": output}`),
      steps: [
        'Every incoming record gets exactly one entry in the answer, with the `recordId` it arrived with. A missing or altered id counts as a failed transformation.',
        '`Dropped` removes a record on purpose and counts as success. `ProcessingFailed` would mark a record the function could not handle, and Firehose would write it to its error output.',
        'The transformed payload goes back as Base64 text, the same encoding it came in.',
        'Delivery to S3 still follows the buffering hints: with 5 MB and 300 seconds, a quiet stream produces an object about every five minutes. Lower the interval when data must arrive sooner.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'A partition key with too few values',
      text: 'A constant key, or a key such as a country code where one value dominates, sends most records to one shard. Writes are throttled while the stream as a whole is nearly idle, and adding shards does not help, because one key never spans two shards. Use a finer key that still groups what must stay in order, for example tenant plus device.',
    },
    {
      title: 'A random key where order matters',
      text: 'Random keys balance the shards, but records of the same entity end up in different shards and are processed in no particular order. Spread the load with a key that has many values and still identifies the entity.',
    },
    {
      title: 'Treating a stream like a queue',
      text: 'Records are not deleted when they are read, and they are not kept until they are read. A consumer that is down for longer than the retention period loses data, and a consumer that restarts repeats work since its last checkpoint. Plan the retention period and make processing idempotent.',
    },
    {
      title: 'Leaving the event source mapping on its defaults',
      text: 'With unlimited retries and no bisecting, one record that always fails stops its shard until the record expires, while the iterator age climbs. Set a retry limit, a maximum record age, bisecting and a failure destination before the first bad record arrives.',
    },
    {
      title: 'Two applications sharing a KCL application name',
      text: 'The application name selects the lease table. Two different applications with the same name are treated as workers of one application, so each shard is processed by only one of them. Every application that needs all records needs its own name.',
    },
  ],
  docs: [
    doc(
      'Amazon Kinesis Data Streams: Terminology and concepts',
      'https://docs.aws.amazon.com/streams/latest/dev/key-concepts.html',
    ),
    doc(
      'Amazon Kinesis Data Streams: Quotas and limits',
      'https://docs.aws.amazon.com/streams/latest/dev/service-sizes-and-limits.html',
    ),
    doc(
      'Amazon Kinesis Data Streams: Enhanced fan-out consumers',
      'https://docs.aws.amazon.com/streams/latest/dev/enhanced-consumers.html',
    ),
    doc(
      'AWS Lambda: Process records from Kinesis Data Streams',
      'https://docs.aws.amazon.com/lambda/latest/dg/with-kinesis.html',
    ),
    doc(
      'AWS Lambda: Retain discarded batch records for a Kinesis event source',
      'https://docs.aws.amazon.com/lambda/latest/dg/kinesis-on-failure-destination.html',
    ),
    doc(
      'Amazon Data Firehose: Transform source data',
      'https://docs.aws.amazon.com/firehose/latest/dev/data-transformation.html',
    ),
    doc(
      'Amazon Data Firehose: Configure backup settings and buffering hints',
      'https://docs.aws.amazon.com/firehose/latest/dev/create-configure-backup.html',
    ),
  ],
};

/** One lesson per skill, in track order. */
export const developmentPatternsLessons: readonly LessonSource[] = [
  decouplingLesson,
  resilientLesson,
  apiLesson,
  sdkLesson,
  streamingLesson,
];
