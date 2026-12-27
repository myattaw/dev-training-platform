import type { QuestionSource } from '@pracstack/content-model';
import { json, plain } from '../../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * DVA-C03 Domain 4, Troubleshooting and Optimization: root cause analysis
 * (4.1), observability (4.2), concurrency and compute (4.3.1, 4.3.2), and
 * messaging, caching and bottleneck detection (4.3.3 to 4.3.6). Every number
 * in a calculation is invented for the exercise; none is a real price.
 */

const rootCauseAnalysis: readonly QuestionSource[] = [
  // 4.1.1 service integration issues
  ...scenarioFamily(
    'awsd-root-cause-analysis-api-integration',
    2,
    'The status code tells you which side gave up or misbehaved. Compare what the function logged with what the client received.',
    [
      {
        key: 'malformed-proxy-response',
        question:
          'A REST API uses Lambda proxy integration with the handler below. The function logs show every invocation finishing without an error, yet every client receives `502 Bad Gateway`. What is the cause?',
        code: plain(`export const handler = async (event) => {
  const order = await loadOrder(event.pathParameters.id);
  return { status: 200, data: order };
};`),
        correct:
          'The return value is not in the shape proxy integration expects (`statusCode` and a string `body`), so API Gateway cannot build a response',
        wrong: [
          'The function is being throttled, and API Gateway reports throttling as status 502',
          'The execution role is not allowed to return data to API Gateway, so the response is dropped',
          'The function runs longer than the integration timeout, which API Gateway reports as status 502',
        ],
        why: 'With proxy integration the function must return an object with `statusCode`, optional headers, and `body` as a string. Anything else makes API Gateway answer 502, even though the function itself succeeded, which is why its logs are clean. Throttling surfaces as 429 and an integration timeout as 504, and an execution role governs what the function may call, not what it may return.',
      },
      {
        key: 'integration-timeout',
        difficulty: 3,
        question:
          'Clients of a report endpoint receive the response below. The evidence from the API and the function is shown. What explains the failure?',
        code: plain(`Client:    HTTP/1.1 504   {"message": "Endpoint request timed out"}   after 29.1 s
Lambda:    REPORT RequestId: 5d0e41aa  Duration: 41230.77 ms  Billed Duration: 41231 ms
           Memory Size: 1024 MB  Max Memory Used: 301 MB
Settings:  function timeout 60 s, REST API integration timeout 29 s`),
        correct:
          'API Gateway stopped waiting at its integration timeout while the function kept running and finished 12 seconds later',
        wrong: [
          'The function reached its own timeout, and Lambda reported that to API Gateway as status 504',
          'The function ran out of memory part of the way through and returned an incomplete response',
          'Lambda throttled the invocation, and API Gateway retried it until 29 seconds had passed',
        ],
        why: 'The REPORT line shows a normal completion after 41 seconds, under the 60-second function timeout and well under the memory size, so the function did not fail. API Gateway gives up at the integration timeout (29 s here) and returns 504. The fix is to make the work shorter or asynchronous: start the report, return at once, and let the client fetch the result later.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-root-cause-analysis-permission-errors',
    4,
    'Read the denial to its end: it names the action, the resource and the kind of policy that did not allow it.',
    [
      {
        key: 'kms-decrypt',
        question:
          'A function reads objects from a bucket. Its role allows `s3:GetObject` on the bucket, and the key policy of the KMS key delegates access to IAM policies in the account. The call fails with the message shown. Which statements are correct?',
        code: plain(`AccessDenied: User: arn:aws:sts::123456789012:assumed-role/thumbnail-fn-role/thumbnail-fn
is not authorized to perform: kms:Decrypt on resource:
arn:aws:kms:eu-west-1:123456789012:key/1a2b3c4d-0000-4111-8222-333344445555
because no identity-based policy allows the kms:Decrypt action`),
        right: [
          'The object is encrypted with a KMS key that the role is not allowed to use for decryption',
          'Allowing `kms:Decrypt` on that key in the role policy addresses the denial that the message names',
        ],
        wrong: [
          'The bucket policy must change, because the message blames a resource-based policy',
          'The call should be retried with backoff, because an access denial is a transient error',
          'The role needs `s3:*` on the bucket, because `s3:GetObject` excludes encrypted objects',
        ],
        why: 'Reading an object encrypted with a KMS key needs two permissions: `s3:GetObject` and `kms:Decrypt` on the key. The message names the missing action, the key ARN and the policy type (no identity-based policy allows it), so the role policy is the place to fix. Permission errors are not transient, so retrying changes nothing, and a broader S3 permission does not grant a KMS action.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-root-cause-analysis-throttling-evidence',
    3,
    'A throttled request never runs your code. Which metrics count requests that ran, and which count requests that were refused?',
    [
      {
        key: 'reserved-limit',
        question:
          'Callers of a function sometimes receive the error below. The metrics for the same five minutes are shown. Which conclusions does the evidence support?',
        code: plain(`TooManyRequestsException: Rate Exceeded.
Reason: ReservedFunctionConcurrentInvocationLimitExceeded

Metric (5 minutes)                 Value
Invocations (Sum)                  2,410
Errors (Sum)                       0
Throttles (Sum)                    388
ConcurrentExecutions (Maximum)     25
Reserved concurrency (setting)     25`),
        right: [
          'The function reached its own reserved concurrency of 25, and Lambda refused the requests above it',
          'The handler code did not fail: refused requests never started, which is why `Errors` is 0',
        ],
        wrong: [
          'Other functions used up the account concurrency of the Region, so this one was refused',
          'The callers lack the permission to invoke the function, so Lambda rejects their requests',
          'The function ran out of memory under load, and Lambda restarted its environments',
        ],
        why: 'The reason names the function-level limit, and the maximum concurrency equals the reserved value, so the function hit its own ceiling. `Throttles` counts refused requests and `Errors` counts failed runs, so 388 throttles with 0 errors means the code is healthy. An account-level limit would give the reason `ConcurrentInvocationLimitExceeded`, a permission problem an access denial, and a memory problem function errors.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-root-cause-analysis-trigger-misconfiguration',
    2,
    'When nothing runs and nothing fails, follow the event from its source: did the source decide to send it, and was it allowed to?',
    [
      {
        key: 's3-filter-suffix',
        question:
          'A bucket has the notification configuration below. A user uploads `uploads/2026/beach.jpeg`. The function has no invocations and no errors for that time. Why?',
        code: json(`{
  "LambdaFunctionConfigurations": [
    {
      "LambdaFunctionArn": "arn:aws:lambda:us-east-1:123456789012:function:make-thumbnail",
      "Events": ["s3:ObjectCreated:*"],
      "Filter": {
        "Key": {
          "FilterRules": [
            { "Name": "prefix", "Value": "uploads/" },
            { "Name": "suffix", "Value": ".jpg" }
          ]
        }
      }
    }
  ]
}`),
        correct:
          'The key ends in `.jpeg`, which does not match the `.jpg` suffix rule, so Amazon S3 never sends the event',
        wrong: [
          'The key has a second folder level, which a `prefix` rule of `uploads/` does not cover',
          'Lambda discarded the event, because a new object needs the `s3:ObjectCreated:Put` event name',
          'The function was throttled, and Amazon S3 does not retry events that are throttled',
        ],
        why: 'Both filter rules must match the object key. The prefix matches, since a prefix covers everything under `uploads/`, but the key does not end in `.jpg`. S3 therefore sends nothing, which is why the function shows neither invocations nor errors. `s3:ObjectCreated:*` already includes every way of creating an object, and throttling would appear in the `Throttles` metric.',
      },
      {
        key: 'missing-invoke-permission',
        difficulty: 4,
        question:
          'A developer creates an EventBridge rule and adds a Lambda function as its target with the commands below. The rule metrics show 40 matched events and 40 failed invocations; the function shows no invocations and no throttles. What is missing?',
        code: plain(`aws events put-rule --name order-placed \\
  --event-pattern '{"source":["shop.orders"],"detail-type":["OrderPlaced"]}'

aws events put-targets --rule order-placed \\
  --targets 'Id=1,Arn=arn:aws:lambda:us-east-1:123456789012:function:send-receipt'`),
        correct:
          'A statement in the function resource-based policy that lets EventBridge invoke it for this rule',
        wrong: [
          'A statement in the function execution role that lets the function be invoked by EventBridge',
          'A matching event pattern, because the rule does not select the `OrderPlaced` events yet',
          'An event source mapping that makes Lambda poll the event bus for the matched events',
        ],
        why: 'EventBridge pushes events, so it must be allowed to call the function: that permission lives in the function resource-based policy (added with `aws lambda add-permission`). The console adds it for you; these two commands do not. The pattern is fine, because 40 events matched. An execution role says what the function may do, not who may invoke it, and event source mappings are for sources that Lambda polls, such as queues and streams.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-root-cause-analysis-malformed-payloads',
    4,
    'Print the exact value the code received before deciding the sender is wrong. How many layers of wrapping are there?',
    [
      {
        key: 'sns-envelope',
        question:
          'A queue is subscribed to an SNS topic. The consumer logs `undefined` for the order id of every message. One record body and the consumer code are shown. What is the cause?',
        code: plain(`Records[0].body =
{"Type":"Notification","MessageId":"7c0d0d6e","TopicArn":"arn:aws:sns:us-east-1:123456789012:order-events","Message":"{\\"orderId\\":\\"o-311\\",\\"total\\":42.5}","Timestamp":"2026-11-20T08:01:44.000Z"}

const order = JSON.parse(record.body);
console.log(order.orderId);   // undefined`),
        correct:
          'The body is the SNS envelope: the order is a JSON string inside `Message`, so it needs a second parse (or raw message delivery)',
        wrong: [
          'The publisher sent an order without an id, so the field is missing from the original message',
          'The queue truncated the message, because a body with nested JSON exceeds the size limit',
          'The record body is base64 encoded, so it has to be decoded before it is parsed as JSON',
        ],
        why: 'Without raw message delivery, SNS wraps what was published in a JSON envelope and puts the original text in `Message`. The first parse yields the envelope, which has no `orderId`. Parse `Message` as well, or enable raw message delivery on the subscription so the queue receives the published text as is. The order id is visible inside `Message`, so the publisher is not at fault.',
      },
    ],
  ),
  // 4.1.2 metrics, logs and traces
  ...selectFamily(
    'awsd-root-cause-analysis-metric-reading',
    3,
    'Compare the typical request with the slowest ones, and compare each row with the row before it.',
    [
      {
        key: 'tail-and-timeout',
        question:
          'A function has a timeout of 10 seconds. Its metrics around an incident are shown. Which conclusions does the table support?',
        code: plain(`Time   Invocations  Errors  Throttles  Duration p50  Duration p99  Duration max
14:00  1,200        2       0          180 ms        420 ms        900 ms
14:05  1,180        3       0          185 ms        9,800 ms      10,000 ms
14:10  1,210        61      0          190 ms        10,000 ms     10,000 ms`),
        right: [
          'A small share of requests became very slow while the typical request stayed fast',
          'The errors at 14:10 are consistent with invocations that were stopped at the timeout',
        ],
        wrong: [
          'Every request slowed down by a similar amount, which points at a shortage of CPU',
          'Lambda refused requests because the function had no concurrency left to use',
          'The traffic to the function roughly doubled between 14:00 and 14:10',
        ],
        why: 'The median barely moves (180 to 190 ms) while p99 and the maximum climb to the 10-second timeout, so only the tail is affected: typically one slow dependency or code path. A maximum equal to the timeout with rising errors means invocations were cut off there. Throttles stay at 0 and invocations stay near 1,200, which rules out a concurrency limit and a traffic surge.',
      },
      {
        key: 'iterator-age',
        difficulty: 4,
        question:
          'A function reads a Kinesis data stream through an event source mapping with default retry settings. The evidence for the last ten minutes is shown. Which statements explain it?',
        code: plain(`IteratorAge (Maximum)    climbs steadily from 2 s to 540 s
Invocations              steady
Errors                   equal to Invocations
Log line, repeating:
  ERROR SyntaxError: Unexpected token < in JSON at position 0
        sequenceNumber=49621100000000000000000007714`),
        right: [
          'The same batch is retried again and again, because it holds a record the code cannot parse',
          'Newer records of that shard wait behind the failing batch, so the age keeps growing',
        ],
        wrong: [
          'Producers write faster than before, so the stream needs more shards to keep up',
          'Lambda drops a failing batch after one attempt, so no record is delayed by it',
          'The function is throttled by reserved concurrency, so it cannot read the stream',
        ],
        why: 'A stream is read in order per shard. With default settings a batch that fails is retried until it succeeds or its records expire, and nothing behind it is processed, so the iterator age rises while every invocation fails on the same sequence number. Steady invocations and a parse error rule out a traffic surge and throttling. The fix is to handle the bad record: validate it, and configure a retry limit, batch bisection and a failure destination.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-root-cause-analysis-trace-reading',
    2,
    'A trace splits one request into timed pieces. Which piece accounts for most of the total?',
    [
      {
        key: 'fault-category',
        difficulty: 1,
        question:
          'On an X-Ray trace map a node is marked as having faults. Which kind of response does X-Ray classify as a fault?',
        correct: 'A server-side failure: a response with a status in the 500 range',
        wrong: [
          'A client-side mistake: a response with a status in the 400 range',
          'A refused request: a response with status 429 from a rate limit',
          'A slow request: a response that took longer than the sampling rule allows',
        ],
        why: 'X-Ray sorts problems into three categories: errors are client errors (400 range), faults are server failures (500 range), and throttles are 429 responses. Knowing the category tells you where to look first: a fault means the service itself failed, while an error usually means the caller sent something wrong. Latency is shown separately and is not a category.',
      },
      {
        key: 'slow-subsegment',
        question:
          'Users report that fetching a quote is slow. A typical trace is summarized below. Where should the developer look first?',
        code: plain(`Trace 1-6741a2c0-5f3e9d1b7a2c4e6f8a0b1c2d   GET /quotes/881   2.48 s   200
  quotes-api (Lambda function)             2.46 s
    DynamoDB  GetItem      Quotes          0.03 s
    HTTP POST rates.partner.example        2.31 s
    SQS       SendMessage  quote-events    0.04 s`),
        correct: 'The HTTP call to the partner rate service, which takes 2.31 of the 2.48 seconds',
        wrong: [
          'The DynamoDB read, because database calls are the usual cause of slow endpoints',
          'The function memory setting, because 2.46 seconds in the function means it lacks CPU',
          'The SQS call, because sending a message waits until a consumer has processed it',
        ],
        why: 'The subsegments show where the function spent its time: 0.03 s in DynamoDB, 0.04 s in SQS and 2.31 s waiting for the partner. The function segment is long only because it contains that wait, so more memory would not help. The next steps are a client timeout, caching the rates, or calling the partner outside the request path. Sending to SQS returns as soon as the message is stored.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-root-cause-analysis-correlated-logs',
    4,
    'Line the entries up by time for one correlation id. Who stopped waiting, and when did the other side finish?',
    [
      {
        key: 'caller-timeout',
        question:
          'Customers are charged, but their orders are shown as failed. The log entries for one request, from two services, are below. What happened?',
        code: plain(`orders-api  {"ts":"10:15:02.110","cid":"c-71f","msg":"calling payments","timeoutMs":3000}
payments    {"ts":"10:15:02.140","cid":"c-71f","msg":"charge started"}
orders-api  {"ts":"10:15:05.112","cid":"c-71f","level":"ERROR","msg":"payments call failed","error":"timeout"}
orders-api  {"ts":"10:15:05.130","cid":"c-71f","msg":"responded","status":502}
payments    {"ts":"10:15:05.560","cid":"c-71f","msg":"charge completed","status":200,"tookMs":3420}`),
        correct:
          'The charge succeeded after 3.4 seconds, but the caller had given up at its 3-second timeout and recorded a failure',
        wrong: [
          'The payments service declined the charge, and the orders service reported that decline correctly',
          'The request never reached the payments service, so the charge came from an earlier request',
          'The two services logged different requests, so the entries cannot be compared with each other',
        ],
        why: 'All five entries share the correlation id `c-71f`, so they belong to one request. The payments service started 30 ms after the call and completed with status 200 after 3,420 ms; the caller timed out at 3,000 ms and answered 502. The timeout does not cancel the charge. The remedy is a time budget that fits the dependency, plus an idempotent way to learn the real outcome instead of assuming failure.',
      },
    ],
  ),
  // 4.1.3 querying logs
  ...scenarioFamily(
    'awsd-root-cause-analysis-logs-insights',
    2,
    'Read a query as a pipeline: each command works on what the command before it produced.',
    [
      {
        key: 'read-query',
        question:
          'An application writes JSON log events with the fields `level` and `service`. What does this CloudWatch Logs Insights query return?',
        code: plain(`fields @timestamp, @message
| filter level = "ERROR" and service = "checkout"
| stats count(*) as errors by bin(5m)`),
        correct:
          'The number of error events from the checkout service in each five-minute interval',
        wrong: [
          'The five most recent error events from the checkout service, newest first',
          'Every checkout event, with the errors of the last five minutes listed first',
          'The average number of errors per service over the whole time range',
        ],
        why: '`filter` keeps only events where both conditions hold. `stats count(*) ... by bin(5m)` then replaces the events with one row per five-minute bucket holding a count. The result is a time series of checkout errors, which shows when a problem started. Returning recent events would need `sort @timestamp desc` and `limit`, and an average would need `avg`.',
      },
      {
        key: 'parse-text',
        difficulty: 4,
        question:
          'A legacy service writes plain-text lines such as the one shown. The developer wants the average export time per user. Which query produces it?',
        code: plain(`2026-11-03T10:15:02Z INFO export finished user=dana rows=18200 took=842ms

Query A   stats avg(took) by user

Query B   parse @message "user=* rows=* took=*ms" as user, rows, took
          | stats avg(took) by user

Query C   filter @message like /took/
          | stats avg(@message) by user

Query D   fields user, took
          | sort took desc
          | limit 20`),
        correct: 'Query B',
        wrong: ['Query A', 'Query C', 'Query D'],
        why: 'Fields are discovered automatically only in JSON events. In a plain-text line, `user` and `took` do not exist until `parse` extracts them, with one alias for each `*` in the pattern; then `stats avg(took) by user` can aggregate. Query A and Query D use fields that were never extracted, and Query C averages the whole message text, which is not a number.',
      },
      {
        key: 'percentile-by-route',
        difficulty: 5,
        question:
          'JSON log events hold `route`, `status` and `latencyMs`. The developer wants, for server errors only (status 500 or above), the 99th percentile latency of each route, worst route first. Which query is correct?',
        code: plain(`Query A   filter status >= 500
          | stats avg(latencyMs) as p99 by route
          | sort p99 desc

Query B   stats pct(latencyMs, 99) as p99 by route
          | filter status >= 500
          | sort p99 desc

Query C   filter status >= 500
          | stats pct(latencyMs, 99) as p99, count(*) as errors by route
          | sort p99 desc

Query D   filter status >= 500
          | sort latencyMs desc
          | limit 99`),
        correct: 'Query C',
        wrong: ['Query A', 'Query B', 'Query D'],
        why: 'Query C filters first, then computes `pct(latencyMs, 99)` per route and sorts the result. Query A computes an average and only names it p99; an average hides the slow tail. Query B aggregates before filtering: after `stats` only `p99` and `route` remain, so there is no `status` left to filter on, and the percentile already includes successful requests. Query D lists the 99 slowest events, which is not a percentile per route.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-root-cause-analysis-metric-filters',
    3,
    'A metric filter turns matching log events into metric data points as they arrive. What does that imply for events that arrived earlier?',
    [
      {
        key: 'not-retroactive',
        question:
          'After an incident on Monday, a developer creates a metric filter on Tuesday that counts log events containing `PaymentDeclined`. The new metric shows no data for Monday. Why, and how can Monday be analyzed?',
        correct:
          'A metric filter only counts events ingested after it was created; query the stored Monday events with Logs Insights instead',
        wrong: [
          'A metric filter needs a day to backfill older events; the Monday data points appear by Wednesday',
          'The filter pattern is wrong, because a pattern that matches on Tuesday always matches older events',
          'The Monday events were deleted when the filter was created; they can be restored from an export',
        ],
        why: 'Metric filters are applied while log events are ingested, so they produce data points only from the moment they exist; nothing is backfilled. The log events themselves are still stored for as long as the retention setting keeps them, so a Logs Insights query over Monday answers the question. Creating a filter never deletes events.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-root-cause-analysis-filter-patterns',
    3,
    'A JSON pattern compares one property with one value, exactly as written.',
    [
      {
        key: 'json-level',
        question:
          'A metric filter uses the pattern `{ $.level = "ERROR" }`. Which of these log events does it count?',
        right: [
          '`{"level":"ERROR","msg":"payment declined","orderId":"o-88"}`',
          '`{"level":"ERROR","service":"billing","attempt":2}`',
        ],
        wrong: [
          '`{"level":"error","msg":"payment declined","orderId":"o-88"}`',
          '`{"severity":"ERROR","msg":"payment declined","orderId":"o-88"}`',
          '`ERROR payment declined orderId=o-88 service=billing`',
        ],
        why: 'The pattern selects JSON events whose `level` property equals the string `ERROR`. The comparison is case sensitive, so `error` does not match, and it looks at the named property only, so `severity` does not match. A plain-text line is not a JSON event, so a JSON pattern cannot match it even though the word appears. Other properties in the event do not matter.',
      },
    ],
  ),
  // 4.1.4 deployment failures
  ...scenarioFamily(
    'awsd-root-cause-analysis-cloudformation-events',
    3,
    'Stack events are listed newest first. Which failure happened first, and which ones are only consequences of it?',
    [
      {
        key: 'first-failure',
        question:
          'A stack creation rolled back. Its events are shown, newest first. Which resource should the developer fix?',
        code: plain(`10:02:41  order-stack        ROLLBACK_IN_PROGRESS  The following resource(s) failed to create:
                                                   [OrdersQueuePolicy, ApiFunction, OrdersTable]
10:02:40  OrdersTable        CREATE_FAILED         Resource creation cancelled
10:02:40  ApiFunction        CREATE_FAILED         Resource creation cancelled
10:02:39  OrdersQueuePolicy  CREATE_FAILED         Invalid value for the parameter Policy.
                                                   (Service: Sqs, Status Code: 400)
10:02:31  OrdersQueue        CREATE_COMPLETE`),
        correct:
          '`OrdersQueuePolicy`: its policy document was rejected, and the other two were cancelled as a result',
        wrong: [
          '`OrdersTable`: it is the last resource that failed, so it stopped the stack creation',
          '`ApiFunction`: a function is the usual cause when several resources fail together',
          '`OrdersQueue`: it completed just before the failures, so it triggered all of them',
        ],
        why: 'The earliest failure carries the real reason: at 10:02:39 the queue policy was rejected with a specific service error. CloudFormation then cancelled the resources that were still being created, which is what `Resource creation cancelled` means: those are consequences, not causes. Fix the policy document and deploy again; a resource that completed is not involved.',
      },
      {
        key: 'rollback-complete',
        question:
          'The first deployment of a new stack failed yesterday. Today the developer fixes the template and deploys again, with the result below. What must be done?',
        code: plain(`$ aws cloudformation deploy --stack-name report-api --template-file template.yaml

An error occurred (ValidationError) when calling the CreateChangeSet operation:
Stack:arn:aws:cloudformation:us-east-1:123456789012:stack/report-api/5c1e77d0
is in ROLLBACK_COMPLETE state and can not be updated.`),
        correct: 'Delete the stack, then deploy the corrected template as a new stack',
        wrong: [
          'Continue the rollback of the stack, then deploy the corrected template again',
          'Wait until the stack returns to a stable state, then deploy the template again',
          'Deploy the template under a change set name that has not been used before',
        ],
        why: '`ROLLBACK_COMPLETE` is where a stack ends up when its creation failed and everything was removed. Only the empty shell with its event history is left, and the only operation allowed on it is a delete. After deleting it, the same stack name can be created again. Continuing a rollback applies to a failed update rollback, and this state does not change by waiting.',
      },
      {
        key: 'update-rollback-failed',
        difficulty: 5,
        question:
          'A stack that also contains a production DynamoDB table is in the state shown, because someone deleted the bucket by hand before the update. The table must not be lost. What is the right way forward?',
        code: plain(`Stack status:  UPDATE_ROLLBACK_FAILED

11:20:14  ImageBucket  UPDATE_FAILED  The specified bucket does not exist
                                      (Service: S3, Status Code: 404)`),
        correct:
          'Continue the update rollback and skip the missing bucket (or recreate it first), then bring template and reality back in line',
        wrong: [
          'Delete the stack and create it again from the last template that is known to be good',
          'Run the update a second time, because CloudFormation retries a failed update from this state',
          'Leave the stack alone, because CloudFormation retries the rollback by itself until it works',
        ],
        why: 'In `UPDATE_ROLLBACK_FAILED` a resource could not return to its previous state, and the stack accepts no new update. The way out is to remove the obstacle and continue the update rollback, here by recreating the bucket or by skipping that resource, which brings the stack to a stable state. Deleting the stack would delete the table, and neither a new update nor waiting is possible from this state.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-root-cause-analysis-build-deploy-logs',
    3,
    'Find the first step that failed and the exact command or check it ran. Everything before it worked.',
    [
      {
        key: 'codebuild-test-failure',
        difficulty: 2,
        question:
          'A pipeline stops in its CodeBuild action. The end of the build log is shown. What is the cause?',
        code: plain(`[Container] 2026/11/18 09:41:12 Running command npm test
 FAIL  src/cart.test.js
  cart total > applies the discount once
[Container] 2026/11/18 09:41:30 Command did not exit successfully npm test exit status 1
[Container] 2026/11/18 09:41:30 Phase complete: BUILD State: FAILED
[Container] 2026/11/18 09:41:30 Phase context status code: COMMAND_EXECUTION_ERROR
            Message: Error while executing command: npm test. Reason: exit status 1`),
        correct:
          'A unit test failed, so the `npm test` command exited with status 1 and the build phase failed',
        wrong: [
          'The build role may not read the source, so the build stopped before it ran any command',
          'The build container ran out of memory, so the test command was killed by the service',
          'The deployment target rejected the artifact, so the build was marked as failed afterwards',
        ],
        why: 'The log names the failing command (`npm test`), its exit status and the test that failed. A buildspec command that exits with a non-zero status fails its phase, and the status code `COMMAND_EXECUTION_ERROR` says exactly that. Source access would fail earlier, in the phase that downloads the source, and nothing was deployed yet. The fix is in the code or the test.',
      },
      {
        key: 'codedeploy-validate',
        difficulty: 4,
        question:
          'A CodeDeploy deployment to EC2 instances fails. The lifecycle events of one instance and the related evidence are shown. What is the cause?',
        code: plain(`ApplicationStop    Succeeded
BeforeInstall      Succeeded
AfterInstall       Succeeded
ApplicationStart   Succeeded
ValidateService    Failed

[stderr] curl: (7) Failed to connect to localhost port 8080: Connection refused
Script at specified location: scripts/validate.sh failed with exit code 7

scripts/start.sh:     PORT=3000 node server.js &
scripts/validate.sh:  curl --fail http://localhost:8080/health`),
        correct:
          'The validation script checks port 8080 while the application was started on port 3000',
        wrong: [
          'The CodeDeploy agent is not running on the instance, so no script could be executed',
          'The instance profile may not download the revision, so the files were never installed',
          'The start script exceeded its timeout, so the application was stopped again by the agent',
        ],
        why: 'Every event up to `ApplicationStart` succeeded, so the agent runs, the revision was downloaded and installed, and the start script returned normally. `ValidateService` failed because `curl` was refused on port 8080, and the start script shows the server listening on 3000. Either script can be changed, as long as both use the same port. The deployment log on the instance holds this output.',
      },
      {
        key: 'lambda-handler-path',
        question:
          'Right after a deployment, every invocation of a Node.js function fails with the error below. The settings and the package contents are shown. What is wrong?',
        code: plain(`Runtime.ImportModuleError: Error: Cannot find module 'app'

Handler setting:   app.handler
Deployment package:
  package.json
  node_modules/
  src/app.js
  src/lib/pricing.js`),
        correct:
          'The handler setting points at `app.js` in the package root, but the file is in `src/`',
        wrong: [
          'The function needs more memory, because the runtime could not load a large module',
          'The execution role may not read the deployment package, so the module was not found',
          'The package is missing the `node_modules` folder, so the import of the SDK failed',
        ],
        why: 'The handler setting is `file.function`, resolved from the root of the package. `app.handler` asks for `app.js` at the root, but the build put it under `src/`, so the runtime cannot find the module. Set the handler to `src/app.handler` or change the packaging so the file is at the root. The error comes before any of the function code runs, so memory and the execution role play no part.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-root-cause-analysis-ecs-deployments',
    5,
    'Compare how long the application needs before it can answer with how soon the first health checks count against it.',
    [
      {
        key: 'health-check-grace',
        question:
          'A new version of an ECS service behind an Application Load Balancer never becomes stable, and the deployment circuit breaker rolls it back. The evidence is shown. Once a task is in service, a failed task must still be detected quickly. Which change fixes the deployment?',
        code: plain(`Service event (repeating):
  (service web) (task 9f2c1a) failed ELB health checks in (target-group web-tg)

Application log of a stopped task:
  10:31:02 Loading price catalog ...
  10:32:37 Server listening on 8080        (stopped a few seconds later)

Target group:  interval 30 s, unhealthy threshold 2
Service:       healthCheckGracePeriodSeconds = 0`),
        correct:
          'Set a health check grace period longer than the 95-second start-up, so early failures are ignored',
        wrong: [
          'Raise the unhealthy threshold to 3, so a task has 90 seconds before it is replaced',
          'Turn off the deployment circuit breaker, so the service keeps starting new tasks',
          'Double the task memory, so the load balancer gets a faster answer from each task',
        ],
        why: 'The task needs 95 seconds to load its catalog, but with no grace period two failed checks, 60 seconds, are enough for ECS to replace it. A grace period tells the service to ignore load balancer health checks for a while after a task starts and leaves normal detection untouched afterwards. A threshold of 3 gives 90 seconds, still too short, and slows detection for good. The circuit breaker only reports the problem.',
      },
    ],
  ),
  // 4.1.5 AI tools for error analysis
  ...scenarioFamily(
    'awsd-root-cause-analysis-ai-investigation',
    1,
    'An AI assistant proposes; the evidence decides. What does the timeline say?',
    [
      {
        key: 'what-it-does',
        question:
          'Amazon CloudWatch investigations is a generative AI assistant for incidents. What does a feature of this kind do for a developer?',
        correct:
          'It gathers related metrics, logs and deployment events and proposes root-cause hypotheses to accept or discard',
        wrong: [
          'It applies the fix to the production account by itself as soon as it has found a cause',
          'It replaces alarms, because it predicts each failure before any metric has changed',
          'It stores the application logs, so that log groups and retention are no longer needed',
        ],
        why: 'Such a feature saves the search: it collects the telemetry around an alarm or a resource, such as metrics, logs and deployment events, and suggests likely causes. The developer reviews each suggestion and accepts or discards it; nothing is changed automatically. It works on top of the alarms and logs that already exist and depends on them being there.',
      },
      {
        key: 'check-the-timeline',
        difficulty: 4,
        question:
          'During an incident, an AI investigation ranks this hypothesis first: "The deployment at 14:02 caused the errors." The developer looks at the evidence below. What is the right response?',
        code: plain(`5XXError (Sum, 5 minutes)
13:35     2
13:40    94
13:45   120
14:00   131
14:05   128

Deployment of orders-api completed: 14:02
Configuration change to the database parameter group: 13:38`),
        correct:
          'Treat it as unproven: the errors began at 13:40, before the deployment, so examine the change at 13:38 first',
        wrong: [
          'Accept it and roll back the deployment, because the tool ranked that hypothesis first',
          'Discard everything the tool collected, because one of its hypotheses does not fit',
          'Ask the tool again until it names another cause, then apply the fix that it proposes',
        ],
        why: 'A cause has to come before its effect. The error count jumped at 13:40, 22 minutes before the deployment finished, and did not change afterwards, so the deployment does not explain it; the configuration change at 13:38 fits the timeline. A ranked hypothesis is a suggestion to test against the evidence. The collected metrics and events are still useful, which is why discarding them all would be a loss.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-root-cause-analysis-ai-suggestions',
    2,
    'Separate two questions: is the diagnosis supported by the error, and is the proposed fix as narrow as the problem?',
    [
      {
        key: 'verify-before-applying',
        question:
          'A developer pastes a failed deployment message into an AI assistant. It answers that the function role lacks S3 access and proposes the statement shown. What should the developer do before using it?',
        code: json(`{
  "Effect": "Allow",
  "Action": "s3:*",
  "Resource": "*"
}`),
        right: [
          'Check the suggestion against the actual error: which action on which resource was denied',
          'Narrow the statement to the denied action and the one bucket that the function uses',
        ],
        wrong: [
          'Apply the statement as proposed, because a generated policy has already been validated',
          'Add the access keys of the role to the prompt, so that the assistant can test the fix',
          'Skip the review by a colleague, because the statement was produced by an AWS tool',
        ],
        why: 'An assistant explains an error quickly, but the developer stays responsible for the change. The diagnosis must match the real denial, and the fix must be least privilege: the one action on the one bucket, not every S3 action on every resource. Generated output is not validated for your account, credentials never belong in a prompt, and a change to permissions gets the same review as any other.',
      },
    ],
  ),
];

const observability: readonly QuestionSource[] = [
  // 4.2.1 logging
  ...scenarioFamily(
    'awsd-observability-structured-logging',
    1,
    'Think about the person who has to search these logs at night. What can a query tool do with each format?',
    [
      {
        key: 'json-over-text',
        question:
          'A team changes its log output from free-text sentences to one JSON object per event. What is the main benefit in CloudWatch Logs?',
        correct:
          'Each property becomes a field that queries and metric filters can select and aggregate without text parsing',
        wrong: [
          'The events take less storage, because JSON is compressed more strongly than free text',
          'The events are encrypted with a stronger algorithm, because JSON is a structured format',
          'The events are kept for a longer time, because structured events never expire',
        ],
        why: 'A structured event has named properties, so Logs Insights discovers them as fields and a query can filter on `level` or group by `route` directly, and a metric filter can match one property. Free text needs a parse step for every question. The format changes nothing about encryption, retention or compression; JSON is usually a little larger.',
      },
      {
        key: 'application-log-level',
        difficulty: 3,
        question:
          'A Lambda function uses the logging configuration below. The code calls `logger.info("order saved")` and `logger.error("payment failed")`. Only the second message appears in CloudWatch Logs. Why?',
        code: json(`{
  "LoggingConfig": {
    "LogFormat": "JSON",
    "ApplicationLogLevel": "WARN",
    "SystemLogLevel": "INFO",
    "LogGroup": "/aws/lambda/save-order"
  }
}`),
        correct:
          'The application log level is `WARN`, so Lambda sends only messages at that level or a more severe one',
        wrong: [
          'The JSON log format accepts only error messages; other levels need the text format',
          'The system log level is `INFO`, so Lambda treats `info` messages as system messages',
          'The log group has reached its quota, so less important messages are dropped first',
        ],
        why: 'With the JSON log format, Lambda can filter application logs by level before they reach CloudWatch Logs. At `WARN`, messages logged as INFO, DEBUG or TRACE are not sent, while WARN, ERROR and FATAL are. That saves cost in production, and the level can be lowered when detail is needed. The system log level only applies to the lines Lambda itself writes, such as the start and report of an invocation.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-observability-correlation',
    3,
    'To follow one request through several components, every log entry it causes needs something in common.',
    [
      {
        key: 'across-a-queue',
        question:
          'An order passes through an API function, an SQS queue and a worker function. When an order fails, nobody can tell which worker log entries belong to which API request. Which changes fix that?',
        right: [
          'Send a correlation id with the message, for example as a message attribute, and read it in the worker',
          'Write that correlation id as a field in every log entry of both functions',
        ],
        wrong: [
          'Raise the log level of both functions to `DEBUG`, so that more detail is written',
          'Put both functions in one log group, so that their entries are stored in time order',
          'Log the complete request body in both functions, so that entries can be compared',
        ],
        why: 'A correlation id is created once, at the edge, travels with the work (headers, message attributes, event fields) and is logged by every component. One query on that id then returns the whole path of a request, even across a queue where the Lambda request ids differ. More detail or a shared log group does not connect entries, and logging whole bodies leaks personal data.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-observability-log-hygiene',
    2,
    'A log group is read by more people, and kept for longer, than the request that produced an entry.',
    [
      {
        key: 'never-log',
        question:
          'A checkout service is adding structured logs for its payment step. Which of these values must be kept out of the log events?',
        right: [
          'The bearer token from the `Authorization` header of the request',
          'The full card number that the customer typed in',
        ],
        wrong: [
          'The correlation id of the request',
          'The duration of the payment call in milliseconds',
          'The error type that the payment provider returned',
        ],
        why: 'Credentials and payment data never belong in logs: anyone with read access to the log group could reuse a token or a card number, and the events may be kept and copied for a long time. Identifiers, timings and error types are what make a log useful and carry no secret. If a value is needed for support, log a masked or shortened form.',
      },
      {
        key: 'retention',
        difficulty: 3,
        question:
          'A team creates log groups for its services without changing any setting, and its log storage cost keeps growing. Which statements about retention in CloudWatch Logs are correct?',
        right: [
          'By default the events of a log group are kept indefinitely until a retention period is set',
          'A retention period is a setting of a log group, so each group can keep its events for a different time',
        ],
        wrong: [
          'By default the events of a log group are deleted when its function is redeployed',
          'A retention period shortens queries, because it reduces the fields in every event',
          'A retention period can only be chosen at the moment a log group is created',
        ],
        why: 'A new log group keeps its events for ever, so storage grows until someone sets a retention period. Retention is set per log group and can be changed at any time: for example a short period for debug output and a longer one where audits need it. It deletes old events; it does not change the content of events or how a redeployment behaves.',
      },
    ],
  ),
  // 4.2.2 custom metrics
  ...scenarioFamily(
    'awsd-observability-embedded-metrics',
    2,
    'In the embedded metric format, the `_aws` block describes the metric; the values themselves are ordinary properties at the top level of the event.',
    [
      {
        key: 'read-emf',
        question:
          'A function writes the log event below. Which metric does CloudWatch create from it?',
        code: json(`{
  "_aws": {
    "Timestamp": 1795000000000,
    "CloudWatchMetrics": [
      {
        "Namespace": "Shop/Checkout",
        "Dimensions": [["Service"]],
        "Metrics": [{ "Name": "PaymentLatency", "Unit": "Milliseconds" }]
      }
    ]
  },
  "Service": "payments",
  "PaymentLatency": 212,
  "orderId": "o-5521"
}`),
        correct:
          '`PaymentLatency` in the namespace `Shop/Checkout` with the dimension `Service=payments` and the value 212',
        wrong: [
          '`PaymentLatency` in the namespace `Shop/Checkout` with the dimensions `Service` and `orderId`',
          '`orderId` in the namespace `Shop/Checkout` with the dimension `Service=payments`',
          '`Service` in the namespace `payments` with the dimension `PaymentLatency=212`',
        ],
        why: 'The directive names the namespace, the dimension keys and the metric names; each name refers to a property at the top level of the event. So `PaymentLatency` takes its value from the property of the same name and `Service` supplies the dimension value. `orderId` is not listed anywhere in the directive: it stays an ordinary log field that can be searched, without creating a metric.',
      },
      {
        key: 'dimension-reference',
        difficulty: 4,
        question:
          'The event below is written on every request, and it can be found in the log group, but no metric appears in CloudWatch. What is wrong with it?',
        code: json(`{
  "_aws": {
    "Timestamp": 1795000000000,
    "CloudWatchMetrics": [
      {
        "Namespace": "Shop/Search",
        "Dimensions": [["Service"]],
        "Metrics": [{ "Name": "ResultCount", "Unit": "Count" }]
      }
    ]
  },
  "service": "search",
  "ResultCount": 37
}`),
        correct:
          'The dimension key `Service` has no matching top-level property: the event has `service`, and names are case sensitive',
        wrong: [
          'The metric value 37 must be written as a string, because metric targets are text values',
          'The namespace contains a slash, which is not allowed in the name of a custom namespace',
          'The event needs a call to `PutMetricData` as well, because the format only describes metrics',
        ],
        why: 'Every key in a dimension set must exist as a top-level property with a string value, and member names are case sensitive. `Service` is declared but the event has `service`, so CloudWatch does not publish the metric for that dimension set, and the event remains only a log line. Metric values must be numbers, slashes are allowed in namespaces, and no API call is needed with this format.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-observability-metric-publishing',
    3,
    'One way makes an API call for the metric during the request; the other writes a log line and lets CloudWatch extract the metric afterwards.',
    [
      {
        key: 'emf-or-api',
        question:
          'A busy Lambda function calls `PutMetricData` once per invocation to record a latency value. The calls add time to every request, and at peak the function comes close to the request rate quota of that API. Which statements describe the embedded metric format as an alternative?',
        right: [
          'The function only writes a structured log event; CloudWatch extracts the metric from it asynchronously',
          'The same event keeps high-cardinality context, such as a request id, as searchable log fields',
        ],
        wrong: [
          'The function still calls `PutMetricData`, but the calls are batched by the Lambda service',
          'The metrics are free of charge, because they are created from log events and not by an API',
          'The metrics cannot be used in alarms, because they exist only inside the log group',
        ],
        why: 'With the embedded metric format the code prints a JSON event and returns; the metric is extracted from the log by CloudWatch, so there is no extra API call in the request path and no `PutMetricData` request to count against its rate quota. Properties that are not declared as dimensions stay in the log for queries. The resulting metrics are ordinary custom metrics: they are billed as such and work in alarms and dashboards.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-observability-metric-dimensions',
    4,
    'Every distinct combination of dimension values is its own metric. Multiply before you add a dimension.',
    [
      {
        key: 'cardinality',
        question:
          'A team publishes a latency metric with the dimensions `Service` (3 values), `Operation` (8 values) and `CustomerId` (20,000 values). The bill for custom metrics jumps. How many metrics can this create, and what should change?',
        correct:
          'Up to 480,000 metrics; remove `CustomerId` from the dimensions and keep it as a log field',
        wrong: [
          'Up to 20,011 metrics; remove `Operation` from the dimensions and keep it as a log field',
          'Up to 24 metrics; the cost comes from the resolution, so publish the values less often',
          'Up to 480,000 metrics; keep the dimensions and shorten the retention of the log group',
        ],
        why: 'Each unique combination of dimension values is a separate metric: 3 services x 8 operations x 20,000 customers = 480,000 possible metrics. Without the customer the same data needs 3 x 8 = 24. An identifier with many values belongs in the log event, where a query can still find one customer, not in a dimension. Log retention does not change how many metrics exist.',
      },
      {
        key: 'dimension-sets',
        difficulty: 5,
        question:
          'A service emits `Latency` with the directive shown. An alarm on `Latency` with only the dimension `Service=orders` stays in `INSUFFICIENT_DATA`, although graphs per operation look fine. The team wants this alarm with the smallest change. What should it do?',
        code: json(`{
  "Namespace": "Shop/Orders",
  "Dimensions": [["Service", "Operation"]],
  "Metrics": [{ "Name": "Latency", "Unit": "Milliseconds" }]
}`),
        correct:
          'Add a second dimension set, `["Service"]`, so that a metric with only that dimension is published as well',
        wrong: [
          'Remove `Operation` from the event, so that CloudWatch sums the operations of the service',
          'Change the alarm to treat missing data as not breaching, so that it leaves the insufficient state',
          'Lower the alarm period to ten seconds, so that the alarm finds enough data points',
        ],
        why: 'A custom metric exists only for the exact dimension combinations that were published: `Service` plus `Operation` here. CloudWatch does not derive a `Service`-only metric from them, so the alarm watches a metric with no data. Listing a second dimension set publishes that roll-up too, at the cost of one more metric per service. Dropping `Operation` loses the detail the graphs use, and the other two options only hide the missing data.',
      },
    ],
  ),
  // 4.2.3 alerts
  ...scenarioFamily(
    'awsd-observability-alarm-evaluation',
    3,
    'An alarm looks at the most recent N data points and counts how many breach the threshold. What happens to a period with no data point at all?',
    [
      {
        key: 'm-out-of-n',
        question:
          'An alarm on `Errors` uses a period of 1 minute, the threshold "greater than 10", 5 evaluation periods and 3 datapoints to alarm. The last five values are shown, oldest first. Which state does the alarm have after the fifth value?',
        code: plain(`Minute   1    2    3    4    5
Errors   4   12    9   15   11`),
        correct: '`ALARM`, because three of the last five data points are above the threshold',
        wrong: [
          '`OK`, because the data points above the threshold do not follow one another',
          '`OK`, because the average of the five data points is not far above the threshold',
          '`ALARM`, because the most recent data point alone is above the threshold',
        ],
        why: 'With 3 out of 5, the alarm fires when any three of the five most recent data points breach; they need not be consecutive. Minutes 2, 4 and 5 (12, 15 and 11) are above 10, so the state is `ALARM`. The alarm does not average the points, and one breaching point would not be enough. This setting tolerates a single odd minute but still reacts to a sustained problem.',
      },
      {
        key: 'missing-not-breaching',
        difficulty: 4,
        question:
          'An application writes the custom metric `OrderFailures` only when an order fails. The alarm "OrderFailures >= 1 for 1 of 1 periods" sits in `INSUFFICIENT_DATA` most of the day, and the on-call dashboard shows it as unknown. Which change gives a correct `OK` while nothing fails?',
        correct:
          'Treat missing data as not breaching, since a period without a data point means that no order failed',
        wrong: [
          'Treat missing data as breaching, since a period without a data point may hide a failure',
          'Raise the evaluation periods to 60, so that the alarm always finds at least one data point',
          'Change the comparison to "lower than 1", so that a period without a data point counts as zero',
        ],
        why: 'The default treatment, `missing`, leaves the alarm without enough information when no data arrives. For a metric that is emitted only on failure, silence means health, so `notBreaching` is the right treatment: the alarm stays `OK` and still fires on the first failure. `breaching` would alarm all day, and changing the comparison would alarm on every healthy value. Emitting a zero on success is another valid design.',
      },
      {
        key: 'missing-breaching',
        difficulty: 5,
        question:
          'A nightly export job writes the metric `ExportSucceeded` with the value 1 when it finishes. Last week the job did not start at all for two nights, and nobody noticed. The team wants one alarm that covers both a failed run and a run that never happens. Which configuration does that?',
        correct:
          'Alarm when `ExportSucceeded` is lower than 1 over a one-day period, and treat missing data as breaching',
        wrong: [
          'Alarm when `ExportSucceeded` is lower than 1 over a one-day period, and treat missing data as not breaching',
          'Alarm when `ExportSucceeded` is greater than 0 over a one-day period, and treat missing data as missing',
          'Alarm when `ExportSucceeded` is lower than 1 over a one-minute period, and ignore missing data',
        ],
        why: 'For a heartbeat, the absence of data is the failure. Treating missing data as breaching makes a day without a data point count against the threshold, so a job that never ran raises the alarm, and a value below 1 covers a run that reported failure. With `notBreaching` or `ignore` the silent nights stay green. A one-minute period would breach all day, since the job reports only once a night.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-observability-alarm-types',
    2,
    'One alarm watches one metric or expression. What combines several alarms, and what combines several metrics?',
    [
      {
        key: 'composite',
        question:
          'An on-call engineer is paged separately for a latency alarm and an error alarm of the same API, often for brief spikes of one of them. The team wants a single page only when both are in alarm at once. Which CloudWatch feature fits?',
        correct:
          'A composite alarm whose rule requires both alarms to be in the `ALARM` state, with the notification on it',
        wrong: [
          'A metric filter that counts the log events in which both alarms were mentioned',
          'A dashboard that shows both alarms in one widget, with the notification on it',
          'A second SNS topic that receives both alarms and removes the duplicates',
        ],
        why: 'A composite alarm evaluates a rule over the states of other alarms, combined with AND, OR and NOT, and can carry the notification action itself. With an AND rule the page goes out only when latency and errors are both in alarm, which reduces noise. Dashboards do not notify, a metric filter works on log events, and an SNS topic delivers every message it receives.',
      },
      {
        key: 'error-rate-math',
        difficulty: 3,
        question:
          'An alarm on the `Errors` metric of a function with the threshold "more than 50 per minute" fires every day at peak traffic, when 50 errors are a tiny share, and stays silent at night, when 20 errors are half of all requests. What should the alarm watch instead?',
        correct:
          'A metric math expression that divides `Errors` by `Invocations`, with a threshold on the resulting percentage',
        wrong: [
          'The `Invocations` metric alone, with a threshold that is high enough for peak traffic',
          'The `Errors` metric with the `Maximum` statistic, with the same threshold as before',
          'The `Duration` metric at p99, because failing invocations take longer than successful ones',
        ],
        why: 'An absolute count means different things at different traffic levels. An alarm can be based on a metric math expression, here errors divided by invocations times 100, so the threshold is a rate such as 5 percent that is meaningful at peak and at night. Watching invocations or duration measures something else, and another statistic of the same count has the same weakness.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-observability-event-notifications',
    2,
    'Decide what produces the signal (a metric crossing a line, or an event that something happened) and what delivers it to people.',
    [
      {
        key: 'deployment-finished',
        question:
          'A team wants a message in its chat channel each time a CodeDeploy deployment succeeds or fails, without polling for the status. Which setup does that?',
        correct:
          'An EventBridge rule that matches the deployment state-change events, with an SNS topic as its target',
        wrong: [
          'A CloudWatch alarm on the CPU utilization of the instances, with an SNS topic as its action',
          'A metric filter on the deployment log of the agent, with an SNS topic as its action',
          'A scheduled Lambda function that lists the deployments every minute and compares them',
        ],
        why: 'CodeDeploy emits an event when a deployment changes state, including success and failure. A rule with a pattern for those states forwards each event to a target, and an SNS topic then delivers it to subscribers such as email or a chat integration. This is push, so no polling is needed. A CPU alarm says nothing about a deployment, and a metric filter cannot notify by itself.',
      },
      {
        key: 'quota-alarm',
        difficulty: 4,
        question:
          'A team wants a warning before its account reaches the quota for concurrent Lambda executions in a Region, and the alarm should stay correct if the quota is raised later. How should the alarm be defined?',
        correct:
          'On a metric math expression that divides the usage metric by `SERVICE_QUOTA()` of it, with a threshold such as 80 percent',
        wrong: [
          'On the usage metric alone, with the current quota value typed in as a fixed threshold',
          'On the `Throttles` metric of every function, with a threshold of one throttled request',
          'On the `Errors` metric of every function, with a threshold that matches the quota value',
        ],
        why: 'CloudWatch publishes usage metrics for many quotas, and the metric math function `SERVICE_QUOTA()` returns the current quota for such a metric. Usage divided by quota, times 100, gives a percentage that follows a later quota increase, and an alarm at 80 percent warns while there is still room. A fixed number goes stale, and throttles or errors only appear once the limit has already been hit.',
      },
    ],
  ),
  // 4.2.4 tracing
  ...scenarioFamily(
    'awsd-observability-trace-concepts',
    1,
    'A trace is everything recorded for one request; its parts describe who did the work and which calls they made.',
    [
      {
        key: 'subsegment',
        question:
          'In AWS X-Ray, a service records its work on a request as a segment. What is the name for the timed record of one downstream call, such as a DynamoDB query, inside that segment?',
        correct: 'A subsegment',
        wrong: ['A sampling rule', 'An annotation', 'A trace group'],
        why: 'A trace collects the segments of one request. Each service that works on the request sends a segment, and inside it subsegments give the timing and details of individual downstream calls or of code blocks the developer marks. Annotations are key-value pairs attached to these records, sampling rules decide which requests are traced, and groups collect traces that match a filter.',
      },
      {
        key: 'annotation-or-metadata',
        difficulty: 2,
        question:
          'A developer wants to find all traces of one tenant with a filter expression, and also wants to store the full pricing response on each trace for later inspection. How should the two values be recorded?',
        correct:
          'The tenant id as an annotation, which is indexed for filtering, and the pricing response as metadata',
        wrong: [
          'The tenant id as metadata, which is indexed for filtering, and the pricing response as an annotation',
          'Both values as metadata, because filter expressions search every value stored on a trace',
          'Both values as annotations, because objects and lists are indexed in the same way as text',
        ],
        why: 'Annotations are simple key-value pairs that X-Ray indexes, so filter expressions and groups can use them: the right place for a tenant id, an order type or a plan name. Metadata can hold any value, including objects and lists, but is not indexed; it is there to read once a trace has been found. There is a limit on indexed annotations per trace, so keep them few and meaningful.',
      },
      {
        key: 'sampling',
        difficulty: 3,
        question:
          'A service receives about 200 requests per second and uses the default X-Ray sampling. A developer looks for the trace of one specific request and finds none, although other requests of the same second have traces. What explains this?',
        correct:
          'By default only the first request each second and a small percentage of the others are traced',
        wrong: [
          'Traces are only recorded for requests that end with a fault or with a throttle',
          'Traces are deleted when no filter expression has matched them within one minute',
          'Tracing stops for a service once it receives more than 100 requests per second',
        ],
        why: 'Sampling keeps tracing cheap and still representative: by default the first request in each second is recorded and five percent of the additional ones. At 200 requests per second most requests therefore have no trace, by design. Sampling rules can raise the rate for important paths. To investigate a single request reliably, log its correlation id; logs are not sampled.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-observability-opentelemetry',
    3,
    'Separate two things: the library that creates trace data inside the application, and the service that stores and displays it.',
    [
      {
        key: 'instrumentation-path',
        question:
          'In December 2026 a team starts a new service and wants its traces in AWS X-Ray. Which statements about instrumenting it are correct?',
        right: [
          'AWS recommends OpenTelemetry-based instrumentation, such as the AWS Distro for OpenTelemetry, for new work',
          'The X-Ray SDKs and daemon are in maintenance mode: they receive security fixes but no new features',
        ],
        wrong: [
          'OpenTelemetry traces cannot be shown in X-Ray, so a separate tracing backend is required',
          'The X-Ray SDKs are the only supported way to create segments for the X-Ray service',
          'OpenTelemetry replaces the X-Ray service, so its trace map is no longer available',
        ],
        why: 'X-Ray remains the service that stores traces and draws the trace map. What changed is the recommended instrumentation: AWS points new and existing applications to OpenTelemetry, for example its own distribution, with a collector or the CloudWatch agent forwarding the data to X-Ray. The X-Ray SDKs and daemon entered maintenance mode on 25 February 2026 and now get security fixes only.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-observability-trace-propagation',
    4,
    'A trace stays in one piece only if each hop passes the trace context on to the next one.',
    [
      {
        key: 'broken-trace',
        question:
          'Service A calls service B over HTTP. Both are instrumented and both send data, but the trace map shows two unconnected services, and every request appears as two separate traces. Service A makes the call with a hand-written HTTP client. What is the most likely cause?',
        correct:
          'The hand-written client is not instrumented, so it does not send the trace context header to service B',
        wrong: [
          'The sampling rate of service B is lower than that of service A, so half of each trace is lost',
          'The two services write to different log groups, so their trace data cannot be joined',
          'The role of service B may not write trace data, so its part of each trace is rejected',
        ],
        why: 'A downstream service joins an existing trace only if the request carries the trace context, the trace id and the parent id, in a header. Instrumented HTTP clients add it automatically; a custom client must be instrumented or must set the header itself. Without it, service B starts a new trace. Sampling decisions travel in the same header, log groups have nothing to do with traces, and missing permissions would mean no data from B at all.',
      },
      {
        key: 'otel-annotations',
        difficulty: 5,
        question:
          'After a migration from the X-Ray SDK to OpenTelemetry, the code sets the span attribute `tenant` on every request, and the value is visible in the details of each trace. The saved filter expression `annotation.tenant = "acme"` now returns nothing. What needs to change?',
        correct:
          'Mark `tenant` as an annotation by listing its key in the `aws.xray.annotations` attribute; span attributes become metadata by default',
        wrong: [
          'Rename the attribute to `annotation.tenant`; span attributes are indexed when the name has that prefix',
          'Raise the sampling rate to 100 percent; filter expressions only search traces that were fully sampled',
          'Move the attribute to the resource of the service; span attributes are dropped when traces are exported',
        ],
        why: 'When OpenTelemetry spans are converted for X-Ray, their attributes arrive as metadata, which is stored but not indexed, so a filter on an annotation finds nothing even though the value is visible. Listing the key in the `aws.xray.annotations` attribute tells the exporter to write it as an annotation. The value is present on the traces, which rules out both sampling and dropped attributes.',
      },
    ],
  ),
  // 4.2.5 workload health
  ...scenarioFamily(
    'awsd-observability-probes',
    2,
    'One check answers "should this instance be restarted?", the other "should this instance get traffic right now?".',
    [
      {
        key: 'readiness',
        question:
          'A container on Kubernetes needs about 40 seconds to load reference data after it starts. During that time it must not receive requests, and it must not be restarted either. Which probe expresses this?',
        correct:
          'A readiness probe, which keeps the pod out of the service endpoints until it reports ready',
        wrong: [
          'A liveness probe, which keeps the pod out of the service endpoints until it reports alive',
          'A liveness probe, which delays the first request until the container has been restarted once',
          'A readiness probe, which restarts the container every time the check does not succeed',
        ],
        why: 'A failing readiness probe means "not now": the pod receives no traffic from the service, but it keeps running. A failing liveness probe means "broken": the container is terminated and recreated. A slow start is a readiness matter (or a startup probe, which holds back the other probes until it succeeds). Using liveness for it would kill the container while it is still loading.',
      },
      {
        key: 'liveness-with-dependency',
        difficulty: 5,
        question:
          'The liveness probe of an API calls `/health`, which runs a query against the database. During a short database failover every pod is restarted repeatedly, and after the database is back the API needs minutes to recover. Traffic must still stop flowing to pods that cannot reach the database. What is the best change?',
        correct:
          'Make the liveness probe check only the process itself, and move the database check to the readiness probe',
        wrong: [
          'Keep the database check in the liveness probe, and raise its failure threshold to a few minutes',
          'Remove the database check from both probes, and let failing requests show the problem',
          'Make the readiness probe check only the process itself, and keep the database check in liveness',
        ],
        why: 'Restarting a pod does not repair a database, so a dependency does not belong in a liveness check: it turns a short outage into a restart storm and a slow recovery. Liveness should answer whether the process is stuck. Readiness is the place for "can I serve now?": while the database is unreachable the pods are taken out of rotation, and they return by themselves once it is back. A long threshold delays detection of real hangs.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-observability-health-checks',
    3,
    'Ask who runs the check, from where, and what happens to the target when it fails.',
    [
      {
        key: 'health-endpoint-design',
        question:
          'A developer writes the `/health` endpoint that an Application Load Balancer target group will call on every instance of a web service. Which statements describe a good design?',
        right: [
          'It answers with status 200 only when this instance can actually serve requests',
          'It responds quickly and without heavy work, because it is called every few seconds on every target',
        ],
        wrong: [
          'It always answers with status 200, so that the load balancer never removes an instance',
          'It requires the same sign-in as user requests, so that the health data stays private',
          'It runs the complete test suite of the service, so that every code path is verified',
        ],
        why: 'A load balancer sends traffic only to targets whose health check succeeds, so the endpoint must reflect whether this instance can do its job, and it must be cheap, since it runs constantly. An endpoint that always succeeds hides broken instances. The check is made by the load balancer itself, without user credentials, and a slow or expensive check can fail under load and take healthy instances out.',
      },
      {
        key: 'alb-and-container',
        difficulty: 4,
        question:
          'An ECS service behind an Application Load Balancer uses the two checks shown. Which statements are correct?',
        code: plain(`Target group health check
  Path /ready   Interval 30 s   Timeout 5 s
  Healthy threshold 5   Unhealthy threshold 2   Success codes 200

Container definition
  "healthCheck": {
    "command": ["CMD-SHELL", "curl -f http://localhost:8080/live || exit 1"],
    "interval": 15, "timeout": 5, "retries": 3, "startPeriod": 60
  }`),
        right: [
          'After two failed checks in a row the load balancer stops routing requests to that target',
          'The container check runs inside the container, so the image has to contain `curl`',
        ],
        wrong: [
          'A new target receives requests after its first successful check from the load balancer',
          'The container check is run by the load balancer, so it needs an open listener port',
          'A `HEALTHCHECK` line in the Dockerfile would be monitored by ECS in the same way',
        ],
        why: 'The target group marks a target unhealthy after 2 consecutive failures and healthy only after 5 consecutive successes, so a new target waits for five. The container health check is a command that runs inside the container: if the image lacks `curl`, the command fails and the task is reported unhealthy. ECS only monitors the check in the container definition, not one embedded in the image, and `startPeriod` gives the application time to start.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-observability-health-check-layers',
    2,
    'Each layer can only route around what it can see: a target in a group, a task in a service, or a whole endpoint.',
    [
      {
        key: 'route53-failover',
        question:
          'An application runs behind a load balancer in two Regions. If the whole endpoint of the primary Region stops answering, users should be sent to the other Region. Which health check makes that decision?',
        correct:
          'A Route 53 health check on the primary endpoint, used by a failover routing policy',
        wrong: [
          'The target group health check of the primary load balancer, which moves users to the other Region',
          'The container health check of each task, which redirects requests to the other Region',
          'A CloudWatch alarm on the primary load balancer, which rewrites the DNS records',
        ],
        why: 'A target group health check chooses among the targets of one load balancer; it cannot send traffic to another Region. Route 53 health checks watch an endpoint from outside, and DNS routing policies such as failover use their result to answer with a healthy endpoint. Container health checks act on single tasks. An alarm can feed a Route 53 health check, but it does not change records by itself.',
      },
      {
        key: 'container-check-tool-missing',
        difficulty: 4,
        question:
          'After switching to a smaller base image, every task of an ECS service is reported `UNHEALTHY` and replaced, although the application answers requests correctly while it runs. The container health check is shown. What is the most likely cause?',
        code: json(`{
  "healthCheck": {
    "command": ["CMD-SHELL", "wget -q -O /dev/null http://localhost:3000/live || exit 1"],
    "interval": 20,
    "timeout": 5,
    "retries": 3,
    "startPeriod": 30
  }
}`),
        correct:
          'The new image does not contain `wget`, so the command fails every time even though the application is fine',
        wrong: [
          'The check uses `localhost`, which a container cannot reach; it needs the address of the task',
          'The interval of 20 seconds is too short, so the checks overlap and cancel each other',
          'The load balancer blocks the request, because health checks must come from a public address',
        ],
        why: 'A container health check is a command executed inside the container. Minimal base images often leave out tools such as `wget` or `curl`; the shell then reports "command not found", the exit code is not zero, and after the retries the task is unhealthy. The application itself is healthy. Use a tool that exists in the image or a small check program shipped with the application. `localhost` is correct here, and no load balancer is involved.',
      },
    ],
  ),
];

const concurrencyCompute: readonly QuestionSource[] = [
  // 4.3.1 concurrency
  ...scenarioFamily(
    'awsd-concurrency-compute-lambda-concurrency-math',
    2,
    'Concurrency is the number of requests in flight at the same moment: how many arrive per second, times how long each one stays.',
    [
      {
        key: 'estimate',
        question:
          'A function behind an API receives 120 requests per second on average, and each invocation takes 250 ms. About how many execution environments are busy at the same time?',
        correct: 'About 30',
        wrong: ['About 120', 'About 480', 'About 4'],
        why: 'Concurrency = requests per second x average duration in seconds = 120 x 0.25 s = 30 concurrent executions. Each environment handles one request at a time, so about 30 are busy. 120 would be right only if every request took a full second, and 480 divides by the duration where it should multiply.',
      },
      {
        key: 'duration-regression',
        difficulty: 4,
        question:
          'A function has a reserved concurrency of 60. Nothing was deployed, yet it starts to throttle. The metrics before and during the incident are shown. What explains the throttling?',
        code: plain(`                     Before      During
Requests per second  50          50
Duration (Average)   200 ms      1,500 ms
Throttles (Sum)      0           rising
Errors (Sum)         0           0`),
        correct:
          'Slower invocations raised the concurrency needed from about 10 to about 75, above the reserved 60',
        wrong: [
          'The traffic grew beyond what 60 environments can serve at 200 ms per request',
          'The function code fails on some requests, and Lambda counts those failures as throttles',
          'The reserved concurrency was used up by other functions in the same account',
        ],
        why: 'Before: 50 requests/s x 0.2 s = 10 concurrent executions. During: 50 requests/s x 1.5 s = 75, which is more than the 60 the function may use, so the excess is throttled. Traffic did not change; the duration did, usually because a dependency slowed down. Reserved concurrency belongs to this function alone, and `Errors` is 0, so the code is not failing.',
      },
      {
        key: 'requests-per-environment',
        difficulty: 5,
        question:
          'A very fast function (20 ms per request) has a reserved concurrency of 20 and is invoked synchronously 400 times per second. It is throttled, although `ConcurrentExecutions` never exceeds 9 and the rest of the account is idle. What is the cause, and what fixes it?',
        correct:
          'Each unit of concurrency serves at most 10 requests per second, so 20 allows 200 per second; reserve at least 40',
        wrong: [
          'The function needs 400 concurrent executions for 400 requests per second; reserve at least 400',
          'The account concurrency for the Region is exhausted; request an increase of the account quota',
          'The function scales up too slowly for 400 requests per second; raise its memory setting',
        ],
        why: 'By duration alone the function needs 400 x 0.02 s = 8 concurrent executions, which matches the metric. But for synchronous invocations Lambda also limits requests per second to 10 times the concurrency available to the function: 20 x 10 = 200 requests per second, half of the traffic. Reserving 40 allows 40 x 10 = 400. The account is idle, and more memory does not lift a request-rate limit.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-concurrency-compute-reserved-and-provisioned',
    3,
    'One setting decides how much concurrency a function may use; the other decides how much of it is already initialized.',
    [
      {
        key: 'reserved-definition',
        difficulty: 1,
        question:
          'Which Lambda setting both guarantees a function a share of the account concurrency and stops it from ever using more than that share, at no extra charge?',
        correct: 'Reserved concurrency',
        wrong: ['Provisioned concurrency', 'The function timeout', 'The memory setting'],
        why: 'Reserved concurrency sets aside part of the account concurrency for one function and is at the same time its upper limit; configuring it costs nothing. Provisioned concurrency keeps a number of environments initialized to avoid cold starts and is billed for the time it is configured. Timeout and memory shape a single invocation, not how many run at once.',
      },
      {
        key: 'reserved-starves-others',
        question:
          'An account has a concurrency limit of 1,000 in a Region. A developer sets a reserved concurrency of 900 on a nightly import function "to be safe". The next day, API functions without reserved concurrency are throttled at 150 concurrent requests while the import function is idle. Why?',
        correct:
          'Reserved concurrency is taken out of the shared pool even while unused, which leaves 100 for all other functions',
        wrong: [
          'Reserved concurrency keeps 900 environments running, which uses up the memory of the account',
          'Reserved concurrency of one function lowers the timeout of the other functions in the account',
          'Reserved concurrency is shared, so the API functions are limited to 900 concurrent requests',
        ],
        why: 'What one function reserves is no longer available to any other, whether it is used or not: 1,000 - 900 = 100 units remain for all functions without a reservation, so 150 concurrent requests cannot be served. Reserve what the function needs according to its metrics. Reserved concurrency starts no environments; that is provisioned concurrency.',
      },
      {
        key: 'spillover',
        difficulty: 4,
        question:
          'An alias has a provisioned concurrency of 50 to remove cold starts. At peak, the slowest requests still show an initialization delay. The peak metrics are shown. What is happening, and what should change?',
        code: plain(`ConcurrentExecutions (Maximum)                        80
ProvisionedConcurrencyUtilization (Maximum)           1.0
ProvisionedConcurrencySpilloverInvocations (Sum)      3,150`),
        correct:
          'Demand above 50 is served by on-demand environments that start cold; raise the provisioned amount, by schedule or by auto scaling',
        wrong: [
          'Provisioned environments are recycled after each request; raise the function timeout',
          'Provisioned concurrency limits the function to 50 concurrent requests; remove it again',
          'Provisioned environments are cold on their first request; send warm-up requests to them',
        ],
        why: 'Provisioned concurrency is not a limit. When all 50 initialized environments are busy (utilization 1.0), further requests spill over to ordinary on-demand environments, which may need a cold start: 3,150 invocations did. With a peak of 80, provision for the peak, on a schedule or with target tracking on the utilization metric. Provisioned environments are initialized ahead of time, so they need no warm-up.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-concurrency-compute-scaling-rate',
    5,
    'A quota says how high a function may go. A different limit says how fast it may get there.',
    [
      {
        key: 'sudden-burst',
        question:
          'A ticket sale opens at 10:00 sharp. Within one second, a function with no traffic before must handle about 4,000 concurrent synchronous requests. The account concurrency limit is 10,000. In a rehearsal, requests are throttled for roughly the first half minute and succeed afterwards. Requests must not fail during the real sale. What is the cause, and which change addresses it?',
        correct:
          'A function can add about 1,000 environments every 10 seconds; configure provisioned concurrency for the sale window',
        wrong: [
          'The account limit is too low for the sale; request a higher concurrency quota for the Region',
          'The function is not protected from other functions; set a reserved concurrency of 4,000',
          'The environments start too slowly for the sale; double the memory of the function',
        ],
        why: 'Apart from the account limit there is a scaling rate: each function can gain at most 1,000 execution environments per 10 seconds, so going from 0 to 4,000 takes a few of those intervals, and requests beyond the current capacity get a throttling error meanwhile. Provisioned concurrency, scheduled for the sale, has the environments ready in advance. The quota of 10,000 is not the obstacle, and reserved concurrency creates nothing ahead of time.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-concurrency-compute-throttling-symptoms',
    2,
    'A throttled request is refused before any code runs. Where would that show up, and what does each kind of caller do next?',
    [
      {
        key: 'confirming-metrics',
        question:
          'A developer suspects that a function is being throttled because it runs out of concurrency. Which observations would confirm that?',
        right: [
          'The `Throttles` metric of the function is above zero during the incident',
          '`ConcurrentExecutions` is flat at the reserved value or at the account limit',
        ],
        wrong: [
          'The `Errors` metric rises, and the log shows a stack trace from the handler',
          'The maximum of `Duration` equals the configured timeout of the function',
          'Some REPORT lines in the log contain an `Init Duration` value',
        ],
        why: 'Throttling has its own metric, and it happens when concurrency sits at a ceiling: the function reservation or the account limit. Errors with a stack trace mean the code ran and failed. A duration equal to the timeout means invocations were cut off, and `Init Duration` marks cold starts. None of those three involves a refused request.',
      },
      {
        key: 'sync-and-queue-callers',
        difficulty: 3,
        question:
          'A function with a reserved concurrency of 5 is invoked synchronously by an API and is also the consumer of an SQS queue through an event source mapping. During an overload, which statements are correct?',
        right: [
          'A synchronous invocation above the limit is refused with a throttling error (status 429) instead of waiting',
          'Queue messages that could not be handed to the function become visible again after the visibility timeout',
        ],
        wrong: [
          'A synchronous invocation above the limit waits inside Lambda until an environment is free',
          'Queue messages that could not be handed to the function are deleted from the queue by Lambda',
          'The reserved value does not apply to invocations that come from an event source mapping',
        ],
        why: 'Reserved concurrency limits every kind of invocation. A synchronous caller gets the throttling error at once and must retry with backoff. For a queue, the messages of a throttled batch are not deleted: they return to the queue when their visibility timeout ends and are received again, which also raises their receive count, so a low `maxReceiveCount` can send healthy messages to a dead-letter queue during an overload.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-concurrency-compute-database-connections',
    2,
    'Count connections, not requests: how many does one execution environment hold, and how many environments can exist?',
    [
      {
        key: 'connect-in-handler',
        question:
          'Under load, a relational database reports that it has too many connections, and the function below is slow even on warm invocations. What should change?',
        code: plain(`export const handler = async (event) => {
  const db = await mysql.createConnection(config);
  const [rows] = await db.query('SELECT * FROM invoices WHERE id = ?', [event.id]);
  return rows[0];
};`),
        correct:
          'Create the connection once outside the handler, so each execution environment reuses it across invocations',
        wrong: [
          'Create a second connection inside the handler, so each query has a spare one to fall back on',
          'Raise the function timeout, so each invocation can wait until the database accepts a connection',
          'Raise the reserved concurrency, so more execution environments share the connections',
        ],
        why: 'The handler opens a new connection on every invocation and never closes it: each request pays for the connection handshake, and abandoned connections pile up on the database. Code outside the handler runs once per execution environment, so a connection created there is reused by later invocations. More environments or longer waits would add to the number of connections.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-concurrency-compute-connection-pooling',
    4,
    'Multiply the pool size by the number of environments, then compare the result with what the database accepts.',
    [
      {
        key: 'pool-per-environment',
        question:
          'Each execution environment of a function creates a pool of 10 database connections at start-up. At peak the function runs 60 concurrent executions, and the database, which accepts 200 connections, refuses new ones. Which changes reduce the number of database connections?',
        right: [
          'Use one connection per environment, since an environment handles a single request at a time',
          'Connect through Amazon RDS Proxy, so many environments share a smaller set of database connections',
        ],
        wrong: [
          'Enable provisioned concurrency, so the environments stay warm and stop opening connections',
          'Raise the function timeout, so each request can wait until a connection becomes free',
          'Raise the memory setting, so each environment can open its connections more quickly',
        ],
        why: '60 environments x 10 connections = 600 connections against a limit of 200. A Lambda environment processes one request at a time, so a pool of 10 is never used: one connection each gives 60. RDS Proxy pools on the database side and multiplexes many client connections over fewer real ones, which also absorbs scale-out. Provisioned concurrency, timeout and memory do not lower the count.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-concurrency-compute-thread-pools',
    3,
    'A thread that is waiting for I/O is busy. How many requests per second can a fixed number of such threads finish?',
    [
      {
        key: 'throughput-limit',
        question:
          'A service on ECS handles requests with a pool of 10 worker threads. Each request spends about 500 ms blocked on a database call. Requests arrive at 50 per second. What happens?',
        correct:
          'The pool completes about 20 requests per second, so the queue grows by about 30 requests every second',
        wrong: [
          'The pool completes about 50 requests per second, because blocked threads can take other requests',
          'The pool completes about 10 requests per second, so the queue grows by about 5 requests every second',
          'The pool completes about 5 requests per second, because 10 threads share one 500 ms database call',
        ],
        why: 'A blocked thread cannot take another request. Each thread finishes 1 / 0.5 s = 2 requests per second, so 10 threads finish 10 x 2 = 20 per second. With 50 arriving, 50 - 20 = 30 requests per second are added to the queue, and waiting time grows without limit. The service needs more capacity (threads within what the database allows, or more tasks), faster calls, or it must shed load.',
      },
      {
        key: 'threads-versus-connections',
        difficulty: 5,
        question:
          'A service shows the figures below. A colleague proposes raising the connection pool to 25 per instance to fix the latency. Which assessment is correct?',
        code: plain(`Instances                        8
Request threads per instance     200
Connection pool per instance     10
Database connection limit        100
CPU utilization (Average)        22 %
Latency p99                      6.1 s
WARN  Connection is not available, request timed out after 5000 ms`),
        correct:
          'Threads are queuing for 10 connections, but 8 x 25 would need 200 connections, twice what the database accepts',
        wrong: [
          'Threads are short of CPU, so adding instances with the same settings is the safest fix',
          'Threads are too few, so raising them to 400 per instance lets more requests reach the database',
          'Threads are queuing for 10 connections, and 25 per instance is safe because it is below 100',
        ],
        why: 'CPU is low and the warning shows requests waiting for a connection, so the connection pool is the bottleneck: 200 threads compete for 10 connections. But the limit is on the database: 8 instances x 10 = 80 connections today, and 8 x 25 = 200 would exceed 100. The room is 12 per instance (8 x 12 = 96). Beyond that, shorten the queries, cache, or limit the threads so requests fail fast instead of queuing.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-concurrency-compute-backpressure',
    4,
    'When work arrives faster than it can be done, something has to give: memory, latency, or the newest requests.',
    [
      {
        key: 'unbounded-queue',
        question:
          'A service puts incoming requests in an unbounded in-memory queue in front of 20 worker threads. During a traffic spike its latency grows to minutes, callers time out and retry, and finally the task is killed for using too much memory. Which changes give the service backpressure?',
        right: [
          'Bound the queue and reject new requests with a "try again later" status when it is full',
          'Drop queued requests that have waited longer than the caller timeout before working on them',
        ],
        wrong: [
          'Raise the worker threads to 2,000, so that no request has to wait in the queue',
          'Double the task memory, so that the queue can hold twice as many requests',
          'Lengthen the caller timeout to ten minutes, so that queued requests still get an answer',
        ],
        why: 'An unbounded queue hides overload until memory runs out, and it spends effort on requests whose callers have already given up. A bounded queue with a fast rejection tells callers to back off while the service keeps answering what it can; discarding expired work avoids wasted effort. Thousands of threads overload the dependencies and the scheduler, and more memory or longer timeouts only postpone the collapse.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-concurrency-compute-auto-scaling-policies',
    2,
    'Is the load something you can keep at a set level, or something you can predict from the calendar?',
    [
      {
        key: 'target-tracking',
        question:
          'A fleet of EC2 instances runs a CPU-bound API. The team wants the Auto Scaling group to keep average CPU near 50 percent with as little configuration as possible. Which policy fits?',
        correct:
          'A target tracking policy on the predefined average CPU utilization metric with a target of 50',
        wrong: [
          'A scheduled action that sets the desired capacity to a fixed number every hour',
          'A step policy with one alarm per instance and a fixed adjustment for each alarm',
          'A manual change of the desired capacity each time a CPU alarm sends a notification',
        ],
        why: 'Target tracking works like a thermostat: you name a metric and a target value, and the group adds or removes instances to hold it, creating the alarms it needs by itself. Average CPU utilization is a predefined metric for it. A schedule does not react to load, and step scaling needs alarms and adjustment sizes to be defined by hand.',
      },
      {
        key: 'scheduled',
        question:
          'Every weekday at 09:00 the load on an internal application triples within a minute. New instances need about five minutes before they can serve requests, so reactive scaling is always late. Which addition helps most?',
        correct:
          'A scheduled action that raises the capacity of the group shortly before 09:00 on weekdays',
        wrong: [
          'A target tracking policy with a lower CPU target, which reacts in under a minute',
          'A larger maximum size for the group, which makes new instances start faster',
          'A step policy on network traffic, which starts instances before the load arrives',
        ],
        why: 'When a peak is known in advance and instances take minutes to become useful, capacity should be there before the load: a scheduled action changes the desired or minimum capacity at a set time. Any policy that reacts to a metric starts instances only after the load has arrived, five minutes too late here. The maximum size limits growth; it does not speed up a start.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-concurrency-compute-scaling-metric',
    3,
    'Pick the metric that moves in step with the work to be done. Does CPU do that for this workload?',
    [
      {
        key: 'requests-per-target',
        question:
          'A web tier behind an Application Load Balancer mostly waits for a downstream service. During the day the requests per instance double and latency climbs, while average CPU stays near 20 percent, so the CPU-based policy never adds instances. Which metric should the target tracking policy use?',
        correct:
          'The request count per target of the load balancer, which follows the load each instance carries',
        wrong: [
          'The average CPU utilization with a target of 10 percent, which is below the current value',
          'The number of healthy hosts in the target group, which rises when instances are added',
          'The network bytes sent by the load balancer, which follow the size of the responses',
        ],
        why: 'A scaling metric must rise with load and fall when capacity is added. For an I/O-bound tier CPU does neither, so the group never reacts. Requests per target is a predefined target tracking metric that measures the load per instance directly. A lower CPU target would be a guess that breaks with the next change in the code, and the healthy host count is a result of scaling, not a measure of load.',
      },
      {
        key: 'backlog-per-instance',
        difficulty: 4,
        question:
          'Workers on EC2 take jobs from an SQS queue. A job takes 0.4 seconds, and a job should wait at most 120 seconds. Right now 4,500 messages are visible, 5 instances are in service, and CPU is at 15 percent. Which scaling metric and target fit, and what do they call for now?',
        correct:
          'Backlog per instance (visible messages / instances in service) with a target of 300: 15 instances',
        wrong: [
          'Backlog per instance (visible messages / instances in service) with a target of 900: 5 instances',
          'Average CPU utilization with a target of 50 percent: fewer than the 5 instances of today',
          'Visible messages in the queue with a target of 4,500: the same 5 instances as today',
        ],
        why: 'One instance clears 120 s / 0.4 s = 300 jobs within the acceptable wait, so the target backlog per instance is 300. Today it is 4,500 / 5 = 900, three times too high; 4,500 / 300 = 15 instances are needed. CPU is low because the work is not CPU-bound, so a CPU target would even scale in. The raw queue length is a poor target, because it does not fall per instance as the fleet grows.',
      },
    ],
  ),
  // 4.3.2 memory and compute
  ...scenarioFamily(
    'awsd-concurrency-compute-memory-and-cost',
    3,
    'The charge for an invocation is memory multiplied by time. If more memory shortens the time, compare the products.',
    [
      {
        key: 'memory-sets-cpu',
        difficulty: 1,
        question:
          'A Lambda function has one main performance setting, its memory size. What else changes when a developer raises it?',
        correct: 'The CPU power available to the function rises in proportion to the memory',
        wrong: [
          'The maximum number of concurrent executions rises in proportion to the memory',
          'The timeout of the function is extended in proportion to the memory',
          'The size limit of the deployment package grows in proportion to the memory',
        ],
        why: 'Lambda allocates CPU power in proportion to the configured memory, so the memory setting is also the CPU setting. That is why a CPU-bound function often gets faster with more memory even when it uses little of it. Concurrency, the timeout and package limits are separate settings and quotas that do not depend on memory.',
      },
      {
        key: 'compare-configurations',
        question:
          'A function was measured at two settings: 512 MB with an average duration of 800 ms, and 1,024 MB with an average duration of 350 ms. With a charge proportional to memory x duration, which setting is the better choice?',
        correct:
          '1,024 MB: 0.35 GB-seconds per invocation against 0.40, so it is both cheaper and faster',
        wrong: [
          '512 MB: half the memory always means half the charge, whatever the duration is',
          '512 MB: 0.40 GB-seconds per invocation against 0.70, so it is cheaper although slower',
          '1,024 MB: it costs twice as much per invocation, but the lower latency is worth it',
        ],
        why: '512 MB = 0.5 GB x 0.8 s = 0.40 GB-seconds. 1,024 MB = 1.0 GB x 0.35 s = 0.35 GB-seconds. Doubling the memory more than halved the duration, so the larger setting costs less per invocation and answers faster. The price per GB-second is the same for both, so the comparison does not need it. This only holds when measured: for a function that waits on I/O the duration would not fall.',
      },
      {
        key: 'io-bound-function',
        difficulty: 4,
        question:
          'A function spends its time waiting for a partner API. It was measured at four memory settings, as shown. It must not risk running out of memory on larger payloads. Which setting gives the lowest cost under that constraint?',
        code: plain(`Memory     Duration (Average)   Max memory used
128 MB     910 ms               119 MB
256 MB     905 ms               121 MB
512 MB     900 ms               122 MB
1,024 MB   902 ms               122 MB`),
        correct:
          '256 MB: the duration does not improve with memory, and 128 MB leaves almost no headroom',
        wrong: [
          '128 MB: the duration does not improve with memory, so the smallest setting is always right',
          '1,024 MB: more memory gives more CPU, so the function will be faster under real load',
          '512 MB: it has the lowest average duration, so it also has the lowest cost per invocation',
        ],
        why: 'The duration is flat at about 0.9 s, so the function is waiting, not computing, and extra memory only raises the charge: 0.25 GB x 0.905 s = 0.23 GB-seconds at 256 MB against 0.5 GB x 0.9 s = 0.45 at 512 MB. 128 MB would be cheapest (0.125 x 0.91 = 0.11), but it uses 119 of 128 MB, and a larger payload could end the invocation. 256 MB is the cheapest safe choice.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-concurrency-compute-right-sizing',
    3,
    'Let the measurements speak: where does the improvement stop, and what do the peaks, not only the averages, say?',
    [
      {
        key: 'power-tuning-table',
        difficulty: 4,
        question:
          'A function was run at four memory settings with the same input. The results are shown; the relative cost is memory in MB x duration in ms / 1,024. Which conclusions are correct?',
        code: plain(`Memory     Duration (Average)   Relative cost per invocation
256 MB     2,400 ms             600
512 MB     1,150 ms             575
1,024 MB   560 ms               560
2,048 MB   540 ms               1,080`),
        right: [
          '1,024 MB is the cheapest setting and close to the fastest one',
          'Above 1,024 MB the duration hardly improves, so the cost roughly doubles',
        ],
        wrong: [
          '256 MB is the cheapest setting, because it has the lowest memory size',
          'The function waits on I/O, because its duration falls as the memory rises',
          '2,048 MB is the right choice when the lowest cost is the goal',
        ],
        why: 'Up to 1,024 MB each doubling of memory roughly halves the duration, the sign of a CPU-bound function, so the cost stays level and even falls slightly: 1,024 x 560 / 1,024 = 560. From 1,024 to 2,048 MB the duration only drops from 560 to 540 ms while memory doubles: 2,048 x 540 / 1,024 = 1,080. The smallest setting is the slowest and not the cheapest. An I/O-bound function would show a flat duration.',
      },
      {
        key: 'fleet-utilization',
        question:
          'A fleet of EC2 instances reports these values over two representative weeks, with memory collected by the CloudWatch agent: CPU average 9 percent and maximum 24 percent, memory average 38 percent and maximum 52 percent. Which statements are sound?',
        right: [
          'The instances are larger than this load needs, so a smaller size is worth testing',
          'The decision should rest on the peaks of a representative period, not on averages alone',
        ],
        wrong: [
          'A CPU average below 10 percent means that the group should add more instances',
          'The memory figures must be ignored, because only CPU matters for the instance size',
          'A larger instance type should be chosen, so that the CPU percentage falls further',
        ],
        why: 'Even at its peaks the fleet uses a quarter of its CPU and half of its memory, so a smaller size (or fewer instances) is a reasonable candidate, to be confirmed by a test under real load. Peaks matter because an instance sized for the average fails at the busiest hour. Low utilization calls for less capacity, not more, and memory is as much a sizing constraint as CPU.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-concurrency-compute-architecture',
    3,
    'A different processor architecture changes two things: how long the code runs and what a second of it costs. It also changes which binaries can run.',
    [
      {
        key: 'measured-arm',
        question:
          'A function is measured on both architectures. On x86_64 it takes 400 ms at an illustrative price index of 100 per GB-second; on arm64 (Graviton) it takes 420 ms at an index of 80. Memory is the same, and the latency budget is 600 ms. Which architecture meets the budget at the lower cost?',
        correct:
          'arm64: 420 x 80 = 33,600 against 400 x 100 = 40,000, so it costs 16 percent less and stays within 600 ms',
        wrong: [
          'x86_64: it is faster, and a faster function is always the cheaper one per invocation',
          'x86_64: 400 x 100 = 40,000 against 420 x 80 = 33,600, and the lower number is the cost of arm64',
          'arm64: it costs 20 percent less per invocation, because its duration is the same on both',
        ],
        why: 'Cost per invocation is duration x price per unit of time. x86_64: 400 ms x 100 = 40,000. arm64: 420 ms x 80 = 33,600, which is 16 percent lower even though the function runs 5 percent longer, and 420 ms is inside the 600 ms budget. The answer depends on the measurement: a workload that ran much slower on arm64 could lose the price advantage.',
      },
      {
        key: 'native-dependency',
        difficulty: 4,
        question:
          'A developer changes only the `Architectures` setting of a Python function from `x86_64` to `arm64`. Every invocation now fails with the error below. What has to change?',
        code: plain(`Runtime.ImportModuleError: Unable to import module 'app':
/var/task/PIL/_imaging.cpython-312-x86_64-linux-gnu.so:
cannot open shared object file: No such file or directory`),
        correct:
          'The package contains a native library built for x86_64; build or install the dependencies for arm64',
        wrong: [
          'The function has too little memory to load the library; raise the memory setting',
          'The handler name is wrong for arm64; change the handler setting of the function',
          'The execution role may not read the package; add the missing permission to the role',
        ],
        why: 'Pure Python code runs on either architecture, but compiled extensions are built for one. The file name in the error shows an x86_64 binary, which the arm64 runtime cannot load. Rebuild the deployment package or layer with dependencies for arm64, for example by building in an arm64 environment. The handler name does not depend on the architecture, and nothing points at memory or permissions.',
      },
    ],
  ),
];

const cachingMessagingPerformance: readonly QuestionSource[] = [
  // 4.3.3 messaging
  ...scenarioFamily(
    'awsd-caching-messaging-performance-polling',
    1,
    'What does a receive call do when the queue is empty at that moment: answer at once, or wait a little?',
    [
      {
        key: 'long-polling',
        question:
          'A worker calls `ReceiveMessage` in a tight loop on a queue that is empty most of the time, and almost every call returns nothing. Which setting reduces these empty calls without delaying messages?',
        correct:
          'Long polling: a wait time of up to 20 seconds, so a call returns when a message arrives or the wait ends',
        wrong: [
          'A delay queue: a delay of up to 15 minutes, so each message is hidden before it is delivered',
          'A longer visibility timeout: received messages stay hidden, so fewer calls are needed',
          'A larger retention period: messages stay in the queue, so fewer calls are needed',
        ],
        why: 'With long polling (`WaitTimeSeconds` on the call or `ReceiveMessageWaitTimeSeconds` on the queue, at most 20 seconds) a receive call waits for a message instead of returning empty at once. That removes most empty responses and their cost, and a message is still delivered as soon as it arrives. A delay queue postpones delivery; visibility timeout and retention are about messages that exist, not about empty calls.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-caching-messaging-performance-batching',
    2,
    'Count the API calls, not the messages. How many messages can travel in one call?',
    [
      {
        key: 'send-batch',
        question:
          'A job sends 6,000 messages to a standard queue with one `SendMessage` call each. The developer switches to `SendMessageBatch` with full batches. How many send calls does the job make now?',
        correct: '600 calls, since one batch request carries up to 10 messages',
        wrong: [
          '6,000 calls, since batching changes the size of a call but not the count',
          '60 calls, since one batch request carries up to 100 messages',
          '1 call, since one batch request carries all messages of a job',
        ],
        why: 'A batch request holds at most 10 messages, so 6,000 messages / 10 = 600 calls instead of 6,000. Fewer calls mean fewer round trips, higher throughput and a lower request charge. The same limit of 10 applies when receiving and deleting. Each entry in a batch succeeds or fails separately, so the code must check the response for failed entries.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-caching-messaging-performance-lambda-batches',
    4,
    'A bigger batch means fewer invocations, and more messages that share the fate of one invocation.',
    [
      {
        key: 'batch-size-and-window',
        question:
          'An event source mapping delivers a busy standard queue to a function with a batch size of 1. The function is invoked about 50 times per second for a few milliseconds of work each. The team moves to larger batches. Which changes belong to a correct setup?',
        right: [
          'Raise the batch size and set a batching window, so one invocation handles many messages',
          'Report batch item failures from the function, so only the failed messages are retried',
        ],
        wrong: [
          'Set the visibility timeout to one second, so that failed messages come back quickly',
          'Set `maxReceiveCount` to 1, so that a failed batch goes to the dead-letter queue at once',
          'Turn off long polling on the queue, so that Lambda receives the messages sooner',
        ],
        why: 'A larger batch size with a batching window lets Lambda collect messages for a short time and pass them to one invocation, which cuts the number of invocations sharply. Because a failing batch is otherwise retried as a whole, the function should return the ids of the messages that failed (partial batch response). A very short visibility timeout causes duplicates, and a receive count of 1 sends good messages to the dead-letter queue after one transient error.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-caching-messaging-performance-visibility',
    4,
    'A message must stay hidden for as long as it can possibly still be in progress, retries included.',
    [
      {
        key: 'timeout-with-window',
        question:
          'A queue feeds a function through an event source mapping. The function timeout is 90 seconds, the batching window is 30 seconds, and the visibility timeout of the queue is 120 seconds. Under load some messages are processed twice. Which visibility timeout follows the Lambda recommendation?',
        correct: 'At least 570 seconds: six times the function timeout plus the batching window',
        wrong: [
          'At least 120 seconds: the function timeout plus the batching window',
          'At least 90 seconds: the same value as the function timeout',
          'At most 30 seconds: the same value as the batching window',
        ],
        why: 'The recommendation is a visibility timeout of at least six times the function timeout, plus the batching window when one is set: 6 x 90 s + 30 s = 570 s. The margin leaves room for retries when invocations are throttled. With 120 seconds, a message can become visible again while an earlier attempt is still running or waiting, and a second invocation processes it too.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-caching-messaging-performance-fifo',
    3,
    'A FIFO queue keeps order within a message group. What does that mean for work that could run side by side?',
    [
      {
        key: 'single-group',
        question:
          'Producers send every message to a FIFO queue with the same `MessageGroupId`, `orders`. Ten consumers are running, but only one of them is ever busy and the backlog grows. Orders only need to be in sequence per customer. What should change?',
        correct:
          'Use the customer id as the message group id, so different customers are processed in parallel',
        wrong: [
          'Use a unique deduplication id per message, so several consumers can receive at once',
          'Use twenty consumers instead of ten, so the single group is drained twice as fast',
          'Use a shorter visibility timeout, so the next message of the group is released sooner',
        ],
        why: 'Within one message group, messages are delivered strictly in order: while some are in flight, the rest of that group waits. One group for everything therefore means one stream of work, whatever the number of consumers. A group per customer keeps each customer in order and lets different customers be handled side by side. Deduplication ids prevent duplicates; they do not create parallelism.',
      },
      {
        key: 'batching-throughput',
        difficulty: 4,
        question:
          'A FIFO queue without high throughput mode accepts 300 API calls per second for each action. A producer must send 2,000 messages per second and currently sends them one by one, so it is throttled. Which change makes the load fit?',
        correct:
          'Send in batches of 10: 200 calls per second carry 2,000 messages, under the limit of 300',
        wrong: [
          'Send from 7 threads in parallel: each thread gets its own limit of 300 calls per second',
          'Send with a longer wait time: long polling raises the limit for the send action',
          'Send to one message group only: a single group is not subject to the call limit',
        ],
        why: 'The limit counts API calls, not messages. One by one, 2,000 messages need 2,000 calls per second, far above 300. With `SendMessageBatch`, 2,000 / 10 = 200 calls per second are enough; batching allows up to 300 x 10 = 3,000 messages per second. The limit applies to the queue, not to each thread, long polling concerns receiving, and high throughput mode is the further step when batching is not enough.',
      },
      {
        key: 'blocked-group',
        difficulty: 5,
        question:
          'A FIFO queue uses one message group per account and has no dead-letter queue. For account `A-17` nothing has been processed for hours, while other accounts flow normally. The consumer log shows the same message of `A-17` failing on every attempt with a validation error. Operations must be able to inspect the bad message. What unblocks the account?',
        correct:
          'Add a redrive policy with a dead-letter queue, so the failing message is moved aside after a few attempts',
        wrong: [
          'Add more consumers for the queue, so that another consumer takes the later messages of `A-17`',
          'Add a longer visibility timeout, so that the failing message is retried less often',
          'Add a content-based deduplication setting, so that the repeated message is recognized and dropped',
        ],
        why: 'In a FIFO queue a message that keeps failing blocks the messages behind it in the same group, because order must be kept; other groups are unaffected. A dead-letter queue with a `maxReceiveCount` moves the poison message away after that many receives, the group continues, and the message is kept for inspection. The price is a gap in the order of that account. More consumers cannot skip ahead within a group.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-caching-messaging-performance-dlq-redrive',
    3,
    'The messages in the dead-letter queue were fine; the consumer was not. What is the least error-prone way to give them a second chance?',
    [
      {
        key: 'redrive-after-fix',
        question:
          'A bug in a consumer sent 4,000 valid messages to a dead-letter queue. The fix is deployed and verified. How should the messages be processed now?',
        correct:
          'Start a redrive of the dead-letter queue back to its source queue, so the fixed consumer receives them',
        wrong: [
          'Raise `maxReceiveCount` on the source queue, so the messages return from the dead-letter queue',
          'Purge the dead-letter queue, so the producers notice the loss and send the messages again',
          'Point the consumer at the dead-letter queue for good, so it reads from both queues',
        ],
        why: 'SQS has a redrive for dead-letter queues: a message move task sends the messages back to the source queue (or to another queue of the same type), where the normal consumer picks them up. It needs no custom script. Changing `maxReceiveCount` affects future failures only, purging deletes the messages, and a consumer bound to the dead-letter queue turns an exception path into a second main path.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-caching-messaging-performance-fan-out',
    3,
    'Two things must be true for a queue to receive from a topic, and one setting decides what the body looks like.',
    [
      {
        key: 'topic-to-queue',
        question:
          'A developer subscribes a new SQS queue to an SNS topic so that a second service gets its own copy of each event. The consumer expects the published JSON as the message body. Which settings are needed?',
        right: [
          'A queue policy that allows the topic to send messages to the queue',
          'Raw message delivery on the subscription, so the body is the published text',
        ],
        wrong: [
          'A FIFO queue, because a standard queue cannot be subscribed to a topic',
          'A dead-letter queue on the topic, because a topic stores messages until they are read',
          'A larger visibility timeout, because SNS needs time to copy each message',
        ],
        why: 'SNS pushes into the queue, so the queue policy must allow the topic to call `sqs:SendMessage`; without it the subscription exists but nothing arrives. By default the queue receives an SNS envelope with the text inside `Message`; raw message delivery passes the published text through unchanged. Standard queues are the usual subscribers, and a topic does not store messages for later reading.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-caching-messaging-performance-filter-policies',
    4,
    'A filter policy is compared with one part of the message. Which part, and where did the publisher put the value?',
    [
      {
        key: 'filter-scope',
        question:
          'A subscription with the attributes below receives nothing, although matching events are published. One published message is shown. What is the cause?',
        code: plain(`Subscription attributes
  FilterPolicyScope   MessageAttributes
  FilterPolicy        {"eventType": ["OrderShipped"]}

Published message
  Message             {"eventType":"OrderShipped","orderId":"o-90"}
  MessageAttributes   (none)`),
        correct:
          'The policy is evaluated against message attributes, but the publisher put `eventType` in the body',
        wrong: [
          'The policy must list every property of the message, and `orderId` is missing from it',
          'The policy is evaluated in the consumer, and the consumer has not been deployed yet',
          'The policy value must be a plain string, and it was written as a list of strings',
        ],
        why: 'A filter policy applies either to the message attributes or to the message body, according to its scope. Here the scope is `MessageAttributes`, and the message has none, so nothing matches and SNS delivers nothing to this subscription. Either publish `eventType` as a message attribute or set the scope to `MessageBody`. Values are written as lists, and a policy only names the keys it filters on.',
      },
    ],
  ),
  // 4.3.4 caching
  ...scenarioFamily(
    'awsd-caching-messaging-performance-cache-placement',
    2,
    'Put the cache as close to the reader as the data allows, in front of the thing that is slow or expensive.',
    [
      {
        key: 'api-stage-cache',
        difficulty: 1,
        question: 'What does enabling the cache on a stage of an Amazon API Gateway REST API do?',
        correct:
          'API Gateway stores responses of the integration for a time to live and answers matching requests itself',
        wrong: [
          'API Gateway stores the deployment package of the integration, so cold starts become shorter',
          'API Gateway stores database rows for the integration, so its queries are answered faster',
          'API Gateway stores the access tokens of the callers, so that sign-in is skipped next time',
        ],
        why: 'A stage cache keeps the responses of the backend for a configured time to live. A later request with the same cache key is answered by API Gateway without calling the integration, which lowers latency and backend load. By default only `GET` methods are cached. It is a response cache in front of the backend, not a cache for code, rows or credentials.',
      },
      {
        key: 'static-assets',
        question:
          'A single-page application serves its JavaScript, CSS and images from an S3 bucket in one Region to users on several continents, and pages load slowly far from that Region. Which cache addresses this?',
        correct: 'Amazon CloudFront, which caches the files at edge locations close to the users',
        wrong: [
          'Amazon ElastiCache, which caches the files in memory next to the application',
          'DynamoDB Accelerator (DAX), which caches the files in front of the bucket',
          'An API Gateway stage cache, which caches the files for each API method',
        ],
        why: 'Static files for a worldwide audience belong in a content delivery network: CloudFront keeps copies at edge locations and serves each user from a nearby one, going back to the bucket only when a copy is missing or expired. ElastiCache is an in-memory store that application code reads, DAX is a cache for DynamoDB only, and an API cache holds API responses.',
      },
      {
        key: 'dax-fit',
        difficulty: 3,
        question:
          'A product page reads the same few thousand items from a DynamoDB table with `GetItem` many times per second. Eventually consistent reads are acceptable, and the team wants lower read latency with as little code change as possible. Which cache fits best?',
        correct:
          'DynamoDB Accelerator (DAX): the application calls the same operations through the DAX client',
        wrong: [
          'Amazon ElastiCache: the application adds its own cache keys, reads and invalidation',
          'Amazon CloudFront: the application sends its DynamoDB calls through an edge location',
          'An API Gateway stage cache: the application caches the table behind a REST stage',
        ],
        why: 'DAX is an in-memory cache built for DynamoDB. It understands the DynamoDB operations, so the code keeps calling `GetItem` and `Query` through the DAX client, and repeated eventually consistent reads are served from memory. ElastiCache would also work, but the application has to write the caching logic itself. CloudFront and an API cache sit in front of HTTP responses, not in front of table reads.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-caching-messaging-performance-cache-strategy',
    3,
    'When is the cache filled, and what tells it that the source has changed?',
    [
      {
        key: 'lazy-loading-stale',
        question:
          'A service reads prices with the code below. After a price is updated in the database, customers still see the old price for up to an hour. Which change shows new prices immediately and keeps the cache?',
        code: plain(`async function getPrice(sku) {
  const cached = await cache.get('price:' + sku);
  if (cached) return JSON.parse(cached);

  const price = await db.loadPrice(sku);
  await cache.set('price:' + sku, JSON.stringify(price), { EX: 3600 });
  return price;
}`),
        correct:
          'In the code that updates a price, also write the new value to the cache key (or delete the key)',
        wrong: [
          'In the code that reads a price, skip the cache whenever the cached value is older than a second',
          'In the code that reads a price, raise the expiry from 3,600 to 86,400 seconds',
          'In the code that updates a price, wait an hour before the write to the database is committed',
        ],
        why: 'This is lazy loading: the cache is filled on a miss and trusted until the entry expires, so an update is invisible for up to the time to live of 3,600 seconds. Updating or deleting the cache entry in the write path (write-through or invalidation) removes that window, while the expiry stays as a safety net. A longer expiry makes staleness worse, and ignoring entries after a second gives up nearly all of the benefit.',
      },
      {
        key: 'choose-ttl',
        difficulty: 5,
        question:
          'An endpoint is called 3,000 times per second, spread evenly over 600 distinct keys. Each cache miss runs one database query, the database can spare 40 queries per second for this endpoint, and data may be at most 120 seconds old. With lazy loading and no invalidation, which time to live meets both limits?',
        correct: '30 seconds: about 20 queries per second, and data at most 30 seconds old',
        wrong: [
          '5 seconds: about 120 queries per second, and data at most 5 seconds old',
          '300 seconds: about 2 queries per second, and data at most 300 seconds old',
          'No expiry: no queries after the first load, and data that never changes',
        ],
        why: 'With hot keys, each key is reloaded about once per time to live, so the miss rate is roughly keys / TTL. 600 / 5 s = 120 queries per second, above the 40 the database can spare. 600 / 30 s = 20 queries per second, within the limit, and data is at most 30 seconds old. 600 / 300 s = 2 queries per second, but data may be 300 seconds old, beyond the 120 allowed. Without an expiry, changes never become visible.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-caching-messaging-performance-dax-consistency',
    4,
    'DAX only knows about reads and writes that pass through it, and it keeps two separate caches.',
    [
      {
        key: 'what-dax-returns',
        question:
          'An application reads and writes a DynamoDB table through a DAX cluster. A nightly job writes to the same table with the plain DynamoDB client. Which statements are correct?',
        right: [
          'A strongly consistent read is passed through to DynamoDB, and its result is not cached',
          'An item changed by the nightly job can be served in its old form until its cache entry expires',
        ],
        wrong: [
          'A strongly consistent read is answered from the item cache, which is always up to date',
          'An item changed by the nightly job is refreshed in the cache through DynamoDB Streams',
          'A write through DAX is stored in the cache first and reaches the table some time later',
        ],
        why: 'DAX serves eventually consistent reads from memory. A read with `ConsistentRead` set to true goes to DynamoDB and is not cached. Writes made through DAX go to DynamoDB first and then update the item cache (write-through). A write that bypasses DAX is unknown to it, so the cached item stays as it was until its time to live ends. Jobs that write around the cache must accept that, or write through DAX.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-caching-messaging-performance-dax-query-cache',
    5,
    'A single-item read and a query are remembered in different places. Which of them does a write update?',
    [
      {
        key: 'query-after-put',
        question:
          'Through a DAX client, an application runs a `Query` for all orders of a customer, then adds an order with `PutItem`, then repeats the same `Query` a few seconds later. A `GetItem` for the new order returns it, but the repeated `Query` does not include it. Reads are eventually consistent. Why?',
        correct:
          'The write updated the item cache only; the query cache keeps the earlier result set until it expires',
        wrong: [
          'The write was buffered by DAX and has not reached the table yet, so no query can see it',
          'The write went to a different cluster node, and the nodes of a cluster never share data',
          'The write was rejected by DynamoDB, and DAX returned the item from its negative cache',
        ],
        why: 'DAX has an item cache for `GetItem` and `BatchGetItem` and a separate query cache for the result sets of `Query` and `Scan`. A write through DAX updates the item cache, which is why `GetItem` sees the new order, but it does not change or invalidate cached result sets, so the same query returns the old list until the time to live of the query cache ends. Choose that time to live by how stale a list may be.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-caching-messaging-performance-cloudfront-cache-key',
    4,
    'Two requests share a cached copy only if their cache keys are identical. What in the key differs although the response is the same?',
    [
      {
        key: 'low-hit-ratio',
        question:
          'A CloudFront distribution serves product images. Its cache policy puts all request headers, all cookies and all query strings into the cache key, and the cache hit rate is very low. The origin returns the same image whatever these values are, but it needs the `Authorization` header for access logging. Which changes raise the hit rate?',
        right: [
          'Include in the cache key only the values that change the response; here, none of them',
          'Send `Authorization` to the origin with an origin request policy, outside the cache key',
        ],
        wrong: [
          'Add the `User-Agent` header to the cache key a second time, so that browsers share copies',
          'Lower the maximum TTL to one second, so that copies are refreshed before they differ',
          'Create an invalidation for `/*` every hour, so that the cache starts again with fresh copies',
        ],
        why: 'Every distinct combination of cache key values is stored separately. Headers such as `User-Agent`, session cookies and tracking parameters differ on almost every request, so almost every request is a miss even though the image is the same. Keep the key to what changes the response, and forward what the origin merely needs with an origin request policy. Short TTLs and invalidations empty the cache; they lower the hit rate.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-caching-messaging-performance-cloudfront-freshness',
    3,
    'A cached copy is used until it expires or is removed. Which is cheaper to plan for: removing copies, or never reusing a name?',
    [
      {
        key: 'versioned-names',
        question:
          'After each release of a web application, some users run the old `app.js` for up to a day, because CloudFront and browsers have cached it. Which approach makes every release visible at once and keeps long caching for the files?',
        correct:
          'Give each build a new file name such as `app.3f9c1e.js`, and cache the HTML page that refers to it only briefly',
        wrong: [
          'Keep the name `app.js`, and set the cache time of every file in the distribution to zero',
          'Keep the name `app.js`, and ask users to clear their browser cache after each release',
          'Keep the name `app.js`, and raise the cache time, so that the old file expires on a set day',
        ],
        why: 'A file whose name contains a version or content hash never changes, so it can be cached for a long time everywhere; a new release simply refers to new names. Only the small HTML entry page needs a short cache time. This is the approach AWS recommends for files that change often. An invalidation such as `/*` clears CloudFront as an emergency measure but cannot clear browsers, and a cache time of zero gives up caching.',
      },
      {
        key: 'ttl-clamp',
        difficulty: 5,
        question:
          'An origin sends `Cache-Control: max-age=3600` with a JSON document. The cache policy of the CloudFront behavior has a minimum TTL of 0, a default TTL of 86,400 and a maximum TTL of 600 seconds. How long is the document cached?',
        correct:
          'CloudFront keeps it for 600 seconds, the maximum TTL; a browser may keep it for 3,600 seconds',
        wrong: [
          'CloudFront keeps it for 3,600 seconds, since a header from the origin always wins over the policy',
          'CloudFront keeps it for 86,400 seconds, since the default TTL replaces the header of the origin',
          'CloudFront does not keep it at all, since a minimum TTL of 0 turns caching off',
        ],
        why: 'The value from the origin is used within the limits of the cache policy: a `max-age` above the maximum TTL is cut down to it, so CloudFront serves its copy for 600 seconds and then asks the origin again. The default TTL only applies when the origin sends no caching header. The browser sees the header itself and may keep its own copy for an hour; `s-maxage` is the directive for a different time in shared caches.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-caching-messaging-performance-api-cache-key',
    3,
    'Which parts of the request did the cache use to decide that two requests are the same?',
    [
      {
        key: 'missing-query-parameter',
        question:
          'After the cache is enabled on an API Gateway stage, `GET /products?category=shoes` returns the list of books that an earlier `GET /products?category=books` produced. After five minutes the answer is right again for one request, then wrong for others. What is missing?',
        correct:
          'The `category` query string parameter is not part of the cache key, so both requests share one entry',
        wrong: [
          'The cache capacity of the stage is too small, so entries of one category overwrite the others',
          'The time to live of the stage is too long, so the first response is served for every category',
          'The backend ignores the `category` parameter, so it returns books for every request it gets',
        ],
        why: 'A stage cache uses the resource path plus the parameters that are marked as cache keys. If `category` is not marked, `/products` is one cache entry regardless of the query string, and whichever category is requested first after an expiry is served to everyone for the time to live. Marking the parameter as a cache key gives each category its own entry. The backend is fine: uncached, it answered correctly.',
      },
    ],
  ),
  // 4.3.5 bottlenecks
  ...scenarioFamily(
    'awsd-caching-messaging-performance-bottleneck-metrics',
    2,
    'Compare the rate at which work arrives with the rate at which it is completed, and check whether anything was refused or failed.',
    [
      {
        key: 'percentiles',
        question:
          'A dashboard shows an average `Duration` of 120 ms for a function, yet users regularly complain about waits of several seconds. The p99 of the same metric is 4,100 ms. What does this tell the developer?',
        correct:
          'About one request in a hundred takes four seconds or more; the average hides this slow tail',
        wrong: [
          'About ninety-nine requests in a hundred take four seconds; the average is calculated wrongly',
          'The metric is unreliable, because an average and a percentile of one metric must be equal',
          'The slow requests are throttled ones, because throttling is included in the duration',
        ],
        why: 'The p99 is the value that 99 percent of requests stay below, so 1 percent are slower than 4.1 seconds. Many fast requests pull the average down, which is why it looks healthy. For user-facing latency, watch and alarm on percentiles such as p95 or p99, then find what the slow requests have in common. Throttled requests never run, so they have no duration.',
      },
      {
        key: 'stream-consumer',
        difficulty: 4,
        question:
          'A function consumes a Kinesis data stream with 2 shards. The evidence for the last hour is shown. What is the bottleneck?',
        code: plain(`IteratorAge (Maximum)     rising from 40 s to 900 s
Errors                    0
Throttles                 0
Duration (Average)        940 ms for a batch of 100 records
Incoming records          about 400 per second across both shards`),
        correct:
          'Each shard receives about 200 records per second but is processed at about 106; speed up the batch or add parallelism',
        wrong: [
          'A record fails on every attempt and blocks its shard; add a destination for failed records',
          'The function has no concurrency left for the stream; raise its reserved concurrency',
          'The stream keeps records for too short a time; raise the retention period of the stream',
        ],
        why: 'Arrival: 400 records/s / 2 shards = 200 per shard. Processing: 100 records / 0.94 s = about 106 per shard, since each shard is read by one invocation at a time. The consumer falls further behind every second, which is what a steadily rising iterator age means. With no errors and no throttles, the remedy is throughput: a faster handler (more memory, bulk writes) or more parallelism, such as more shards. Retention only delays data loss.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-caching-messaging-performance-queue-metrics',
    2,
    'One metric counts what is waiting; another says how long the oldest of it has waited.',
    [
      {
        key: 'falling-behind',
        question:
          'Which observations about an SQS queue show that its consumers are not keeping up with the producers?',
        right: [
          '`ApproximateAgeOfOldestMessage` keeps rising',
          '`ApproximateNumberOfMessagesVisible` keeps rising',
        ],
        wrong: [
          '`NumberOfEmptyReceives` keeps rising',
          '`NumberOfMessagesDeleted` equals `NumberOfMessagesSent`',
          '`ApproximateNumberOfMessagesVisible` stays near zero',
        ],
        why: 'A growing backlog (visible messages) and a growing age of the oldest message both mean that messages arrive faster than they are processed. Empty receives mean the opposite: consumers poll and find nothing. Deleted equal to sent means everything is processed as fast as it arrives, and a visible count near zero means there is no backlog.',
      },
      {
        key: 'capped-consumer',
        difficulty: 3,
        question:
          'A queue is consumed by a Lambda function through an event source mapping. The evidence at peak is shown. Which conclusions does it support?',
        code: plain(`ApproximateAgeOfOldestMessage    rising, now 1,900 s
NumberOfMessagesSent (per min)   6,000
NumberOfMessagesDeleted (per min) 3,100
Function Errors                  0
Function Throttles               0
Function ConcurrentExecutions    5 (flat)
Event source mapping             MaximumConcurrency = 5`),
        right: [
          'Messages arrive about twice as fast as they are processed, so the backlog grows',
          'The consumer is held at 5 concurrent invocations by the event source mapping setting',
        ],
        wrong: [
          'The function fails on about half of the messages, so they are retried again and again',
          'The producers are throttled by the queue, so only half of the messages are accepted',
          'The visibility timeout is too short, so each message is processed twice by the function',
        ],
        why: '6,000 messages per minute are sent and 3,100 are deleted, so about half are left behind each minute and the oldest message ages. Concurrency is flat at 5, exactly the maximum concurrency of the mapping, with no errors and no throttles: the consumer is capped by configuration. If the downstream systems allow, raise that maximum or make each invocation handle more messages. Duplicates would show as deletes without a growing backlog.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-caching-messaging-performance-capacity-metrics',
    3,
    'Bring both numbers to the same unit, per second, before comparing them. Then ask whether the load is spread evenly.',
    [
      {
        key: 'consumed-near-provisioned',
        question:
          'A DynamoDB table in provisioned mode has 500 read capacity units. Readers see occasional slow requests at peak. The peak metrics are shown. What do they say?',
        code: plain(`ConsumedReadCapacityUnits (Sum, 1 minute)     28,800
ProvisionedReadCapacityUnits                  500
ReadThrottleEvents (Sum, 1 minute)            35`),
        correct:
          'The table uses about 480 of its 500 read units per second, so short bursts go over and are throttled',
        wrong: [
          'The table uses 28,800 read units per second, so it needs about 58 times its capacity',
          'The table uses about 480 of its 500 read units per second, so it has room and throttles for another reason',
          'The table uses about 8 read units per second, so the provisioned capacity can be cut sharply',
        ],
        why: 'The consumed metric is a sum per period, so divide by the seconds in it: 28,800 / 60 s = 480 units per second, 96 percent of the 500 provisioned. An average that close to the limit means that seconds above the average exceed it, which is what the 35 throttle events show. The remedies are more read capacity (or auto scaling or on-demand mode), cheaper reads, or a cache for repeated reads.',
      },
      {
        key: 'hot-key-below-provisioned',
        difficulty: 5,
        question:
          'A DynamoDB table in provisioned mode has 1,000 write capacity units. Writes are throttled every minute, and a colleague proposes doubling the capacity. The evidence is shown. Which assessment is correct?',
        code: plain(`ConsumedWriteCapacityUnits (Sum, 1 minute)                 9,000
ProvisionedWriteCapacityUnits                              1,000
WriteKeyRangeThroughputThrottleEvents (Sum, 1 minute)      410
Partition key of the table:   tenantId
Share of writes by tenantId:  "shared" 72 %, all others below 1 % each`),
        correct:
          'The table uses about 150 of 1,000 units per second; one hot key exceeds what a partition can take, so spread that key',
        wrong: [
          'The table uses about 9,000 of 1,000 units per second; the capacity is far too low, so raise it ninefold',
          'The table uses about 150 of 1,000 units per second; the throttle metric is wrong, so no change is needed',
          'The table uses about 150 of 1,000 units per second; doubling the capacity removes the throttling for the hot key',
        ],
        why: '9,000 / 60 s = 150 write units per second, 15 percent of the provisioned 1,000, so the table as a whole has plenty of room. The throttle events are key range events: 72 percent of the writes go to one partition key value, and that traffic exceeds the throughput a single partition can serve. More table capacity does not lift that per-partition limit. The fix is in the key design: spread the hot value over several key values.',
      },
    ],
  ),
  // 4.3.6 AI tools for optimization
  ...scenarioFamily(
    'awsd-caching-messaging-performance-ai-optimization-tools',
    1,
    'A recommendation is drawn from the data the tool saw. What period and what load did that data cover?',
    [
      {
        key: 'profiler',
        question:
          'Amazon CodeGuru Profiler is an example of a tool that analyzes a running application. What does a profiler of this kind give a developer?',
        correct:
          'The code paths that use the most CPU time in the running application, with suggestions to make them cheaper',
        wrong: [
          'The log events of the running application, grouped by request id and by severity',
          'The network path of each request through the services of the running application',
          'The unit tests that are missing for the most complex functions of the application',
        ],
        why: 'A profiler samples what the application is executing and shows where the time goes, down to methods and lines, so the most expensive code stands out; this one adds recommendations for common inefficiencies. That is different from logs (what happened), traces (the path of a request across services) and test tools. The suggestion still has to be checked with a measurement before and after the change.',
      },
      {
        key: 'recommendation-window',
        difficulty: 4,
        question:
          'AWS Compute Optimizer reports a function as "Not optimized: memory over-provisioned" and recommends 512 MB instead of 2,048 MB. Its analysis covers the last 14 days. The function also runs a month-end job with much larger inputs, most recently 20 days ago. What should the developer do?',
        correct:
          'Test the recommended setting with month-end inputs before applying it, since that load is outside the analyzed period',
        wrong: [
          'Apply the recommended setting now, since a recommendation from metrics already covers every workload',
          'Ignore the recommendation for good, since the tool cannot know anything about this function',
          'Apply half of the recommended setting, since tools of this kind leave a wide safety margin',
        ],
        why: 'The recommendation is derived from the utilization metrics of a recent period, 14 days here, so it is only as good as that period is representative. The month-end run, the heaviest load, is not in it, and at 512 MB that run could be slow or run out of memory. The finding is still a useful lead: measure the function at the suggested size with the largest real inputs, then decide.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-caching-messaging-performance-ai-suggestions',
    3,
    'Treat the suggestion as a hypothesis about performance. What would prove it right or wrong?',
    [
      {
        key: 'verify-optimization',
        question:
          'An AI assistant reviews a handler and suggests caching the result of a pricing call in a module-level variable "to cut latency by half". Which steps should the developer take before shipping the change?',
        right: [
          'Measure latency before and after under a realistic load, and compare percentiles',
          'Check how stale a cached price may be, and add an expiry that respects it',
        ],
        wrong: [
          'Ship the change at once, because the assistant has already estimated the gain',
          'Remove the existing tests for the handler, because the generated code replaces them',
          'Paste the production database password into the prompt, so the assistant can test it',
        ],
        why: 'A suggested optimization is a claim to test. The estimated gain has to be confirmed by measurement, and a cache changes behavior: a module-level value lives as long as the execution environment, so without an expiry customers could see old prices. Correctness comes first, then speed. Tests stay, secrets never go into a prompt, and the developer remains responsible for the code that ships.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const troubleshootingOptimizationQuestions: Readonly<
  Record<string, readonly QuestionSource[]>
> = {
  'awsd-root-cause-analysis': rootCauseAnalysis,
  'awsd-observability': observability,
  'awsd-concurrency-compute': concurrencyCompute,
  'awsd-caching-messaging-performance': cachingMessagingPerformance,
};
