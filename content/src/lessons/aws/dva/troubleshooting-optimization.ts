import type { LessonSource } from '@pracstack/content-model';
import { doc, json, text, yaml } from '../../helpers';

const VERSIONS = 'AWS services and exam guide DVA-C03 as of December 2026';

export const troubleshootingOptimizationLessons: readonly LessonSource[] = [
  {
    skillId: 'awsd-root-cause-analysis',
    version: 1,
    versions: VERSIONS,
    summary:
      'How to get from a symptom to its cause on AWS: read the status code, the metrics, the logs and the trace, query the logs for the events that matter, and read deployment output from the first failure onward.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Root cause analysis is a search, and the fastest search starts by deciding which component to look at. Three kinds of telemetry help. Metrics are numbers over time (how many, how slow) and tell you when something changed and how much. Logs are the events a component wrote down and tell you what happened in one invocation. Traces follow one request across components and tell you where its time went. Use them in that order: metrics to find the time and the component, logs or traces to find the reason.',
      },
      {
        kind: 'paragraph',
        text: 'Most integration failures between AWS services fall into five groups, and each leaves a recognizable mark:',
      },
      {
        kind: 'list',
        items: [
          'Timeouts. Someone stopped waiting. A Lambda function that reaches its timeout logs `Task timed out`. Amazon API Gateway answers 504 when its integration timeout passes, even if the function behind it later finishes normally.',
          'Permission errors. The message names the caller, the action, the resource and the type of policy that failed to allow it. Retrying never helps; a policy has to change.',
          'Throttling. The request was refused before any code ran: status 429 and, for Lambda, `TooManyRequestsException`. The `Throttles` metric rises while `Errors` stays flat.',
          'Malformed payloads. The data arrived, but not in the shape the receiver expects: a Lambda proxy response without `statusCode` and a string `body` makes API Gateway answer 502; an SQS record body is a string that still has to be parsed; a queue subscribed to an SNS topic receives an envelope with the published text inside `Message`.',
          'Misconfigured triggers. Nothing runs and nothing fails, because the source never sent the event (a filter did not match) or was not allowed to (a missing resource-based policy), or because an event source mapping is disabled.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Two ways of delivering events explain most trigger problems. Services such as Amazon S3, Amazon SNS and Amazon EventBridge push: they call the function, so the function needs a resource-based policy that lets them. Queues and streams are polled: Lambda reads them through an event source mapping, so the mapping must be enabled and the execution role must be allowed to read the source.',
      },
      {
        kind: 'paragraph',
        text: 'CloudWatch Logs Insights is the query tool for logs. A query is a pipeline of commands separated by `|`. `fields` chooses what to show, `filter` keeps matching events, `parse` extracts values from text, `stats` aggregates (often `by bin(5m)` for a time series), `sort` orders and `limit` cuts the result. JSON events get their properties discovered as fields automatically; plain text needs `parse` first. A metric filter is the standing version of a query: it turns matching events into a metric as they are ingested, so an alarm can watch it.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'For deployments, the rule is the same in every tool: find the first thing that failed. Later failures are usually consequences.',
      },
      {
        kind: 'paragraph',
        text: 'AWS also offers AI assistance for this work: CloudWatch can generate a Logs Insights query from a sentence, and CloudWatch investigations collects related metrics, logs and deployment events around an incident and proposes hypotheses. These tools shorten the search. They do not replace the check: a hypothesis has to fit the evidence, and a proposed fix has to be as narrow as the problem.',
      },
    ],
    concepts: [
      {
        term: 'Errors, throttles and duration',
        text: 'For a Lambda function, `Errors` counts invocations that ran and failed, `Throttles` counts requests that were refused, and `Duration` says how long the code ran. A maximum duration equal to the timeout means invocations were cut off. Compare percentiles: if p50 is steady and p99 explodes, only some requests are affected, which points at one dependency or one code path.',
      },
      {
        term: 'Trace, segment, subsegment',
        text: 'A trace is everything recorded for one request. Each service contributes a segment, and subsegments inside it time the individual downstream calls. AWS X-Ray labels problems as errors (400 range, the caller did something wrong), faults (500 range, the service failed) and throttles (429).',
      },
      {
        term: 'Iterator age',
        text: 'For stream sources, `IteratorAge` is how old the newest processed record is. A value that keeps rising means the consumer is behind: either it is too slow, or one batch keeps failing and, because a shard is read in order, blocks everything behind it.',
      },
      {
        term: 'Logs Insights commands',
        text: '`filter` before `stats` restricts what is aggregated; after `stats`, only the aggregated columns exist. `pct(field, 99)` gives a percentile, `count(*)` a count, `avg` an average. `parse @message "user=* took=*ms" as user, took` creates one field per `*`.',
      },
      {
        term: 'Metric filters',
        text: 'A metric filter counts matching log events from the moment it is created; it does not go back in time, so past incidents are analyzed with a query. A JSON pattern such as `{ $.outcome = "FAILED" }` matches events whose property has exactly that value: the comparison is case sensitive and a plain-text line never matches a JSON pattern.',
      },
      {
        term: 'CloudFormation stack events and states',
        text: 'Events are listed newest first, each with a status and a reason. The earliest failure holds the cause; resources cancelled afterwards are consequences. A stack whose first creation failed ends in `ROLLBACK_COMPLETE` and can only be deleted. `UPDATE_ROLLBACK_COMPLETE` means a failed update was undone and the stack works as before. `UPDATE_ROLLBACK_FAILED` means the undo itself got stuck: fix the obstacle and continue the update rollback.',
      },
      {
        term: 'Build and deployment logs',
        text: 'An AWS CodeBuild log shows each command and the phase it belongs to; a command with a non-zero exit status fails its phase. AWS CodeDeploy on instances runs lifecycle events in order (for example `BeforeInstall`, `ApplicationStart`, `ValidateService`) and records the output of the hook scripts in the deployment log on the instance. Amazon ECS reports why a task stopped (image could not be pulled, a container exited, health checks failed) in the stopped reason and in service events.',
      },
      {
        term: 'Lambda deployment errors',
        text: 'A function that deploys but fails on every invocation before your code runs usually has a packaging problem: the handler setting (`file.function`, resolved from the root of the package) does not match the files, or a dependency is missing from the package.',
      },
    ],
    examples: [
      {
        title: 'From a symptom to the component',
        goal: 'A seat-booking endpoint returns errors for a few percent of requests. Decide where the problem is before reading any code.',
        code: text(`Function book-seat, 15:00-15:05           timeout: 6 s
  Invocations 900    Errors 41    Throttles 0
  Duration  p50 210 ms   p99 6,000 ms   max 6,000 ms

Log (one of the 41):
  2026-12-02T15:03:11.402Z 77ab... Task timed out after 6.00 seconds

Trace of a slow request:
  book-seat                        6.00 s   fault
    DynamoDB  UpdateItem  Seats    0.02 s
    HTTP GET  seatmap.internal     5.97 s   (no response)`),
        steps: [
          'Throttles are 0, so nothing was refused: this is not a concurrency problem. Errors are 41 of 900, so the code ran and failed.',
          'The median is 210 ms but p99 and the maximum sit exactly at the 6-second timeout. A few requests hang; the rest are fine.',
          'The log confirms it: those invocations were stopped by the function timeout.',
          'The trace shows where the six seconds went: the database call took 20 ms, the HTTP call to the seat map never answered. The component to investigate is that dependency, and the code needs a client timeout shorter than the function timeout so it can fail with a useful message.',
        ],
      },
      {
        title: 'Building a log query step by step',
        goal: 'Find out which operation of a JSON-logging service produces the most errors, and when, then do the same for a service that logs plain text.',
        code: text(`# JSON events: {"outcome":"FAILED","operation":"refund","durationMs":733}
filter outcome = "FAILED"
| stats count(*) as failures, pct(durationMs, 95) as p95 by operation
| sort failures desc
| limit 5

# Text events: 15:03:11 WARN refund rejected tenant=north code=E42
parse @message "tenant=* code=*" as tenant, code
| filter code like /E4/
| stats count(*) as rejections by tenant, bin(15m)`),
        steps: [
          'In the first query the properties of the JSON event are already fields, so `filter` can use `outcome` directly.',
          '`stats ... by operation` replaces the events with one row per operation. `sort` and `limit` then work on those rows, not on events.',
          'In the second query nothing is a field yet. `parse` creates `tenant` and `code` from the text, one alias for each `*`.',
          'Grouping by `bin(15m)` as well gives a time series per tenant, which shows when the rejections started.',
        ],
      },
      {
        title: 'Reading the events of a failed stack update',
        goal: 'An update of a stack failed and rolled back. Find what to fix.',
        code: text(`11:48:20  billing-stack    UPDATE_ROLLBACK_COMPLETE
11:48:02  InvoiceFunction  UPDATE_COMPLETE     (rollback to previous version)
11:47:51  billing-stack    UPDATE_ROLLBACK_IN_PROGRESS  The following resource(s)
                                               failed to update: [InvoiceFunction].
11:47:50  InvoiceFunction  UPDATE_FAILED       The role defined for the function
                                               cannot be assumed by Lambda.
11:47:44  InvoiceRole      UPDATE_COMPLETE`),
        steps: [
          'Read from the bottom, the oldest event, upward. The role was updated, then the function update failed.',
          'The reason on the `UPDATE_FAILED` event is the cause: Lambda may not assume the role. The change to `InvoiceRole` removed or broke its trust policy.',
          'Everything above that line is the rollback doing its job. The final state `UPDATE_ROLLBACK_COMPLETE` means the stack runs the previous configuration and accepts a new update.',
          'Fix the trust policy in the template (the principal must be the Lambda service) and deploy again.',
        ],
      },
      {
        title: 'Checking an AI-generated hypothesis',
        goal: 'An AI investigation proposes a cause for a latency alarm. Decide whether to act on it.',
        code: text(`Hypothesis (suggested):  "Latency rose because the cache cluster was resized."

Evidence collected:
  Latency p99        normal until 09:12, high from 09:13
  Cache resize       started 09:40, finished 09:52
  Table throttling   ReadThrottleEvents above 0 from 09:12

Verdict: discard the hypothesis, keep the evidence, look at the table.`),
        steps: [
          'Check the order of events first. The latency rose at 09:13; the resize began 27 minutes later, so it cannot be the cause.',
          'Use what the tool gathered. The throttling on the table starts one minute before the latency does, which fits.',
          'Confirm with a second signal, for example the application log showing retried reads, before changing capacity.',
          'If the tool also proposes a change, review it like any other change: least privilege, smallest scope, tested.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Starting with the code instead of the evidence',
        text: 'Reading the handler line by line is slow when the function was never invoked or was throttled. Look at invocations, errors and throttles first: they say whether the code ran at all.',
      },
      {
        title: 'Blaming the last failure in a list',
        text: 'In stack events and pipeline logs the most recent failures are the easiest to see, but they are usually cancellations caused by an earlier one. Scroll to the first failure and read its reason.',
      },
      {
        title: 'Retrying a permission error',
        text: 'An access denial is not transient. The message says which action on which resource was not allowed and by which kind of policy; change that policy, or the caller will be denied for ever.',
      },
      {
        title: 'Confusing the two sides of a timeout',
        text: 'When a caller times out, the callee may still finish. A payment can succeed after the caller has reported failure. Check the logs of both sides with a shared correlation id before concluding that the work did not happen.',
      },
      {
        title: 'Expecting a new metric filter to show the past',
        text: 'A metric filter only produces data from its creation onward. For an incident that already happened, query the stored log events with Logs Insights.',
      },
    ],
    docs: [
      doc(
        'CloudWatch Logs Insights query syntax',
        'https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CWL_QuerySyntax.html',
      ),
      doc(
        'Creating metrics from log events using filters',
        'https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/MonitoringLogData.html',
      ),
      doc(
        'Troubleshooting invocation issues in Lambda',
        'https://docs.aws.amazon.com/lambda/latest/dg/troubleshooting-invocation.html',
      ),
      doc(
        'Troubleshooting CloudFormation',
        'https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/troubleshooting.html',
      ),
      doc(
        'Troubleshoot CodeDeploy deployment issues',
        'https://docs.aws.amazon.com/codedeploy/latest/userguide/troubleshooting-deployments.html',
      ),
      doc(
        'AWS X-Ray concepts',
        'https://docs.aws.amazon.com/xray/latest/devguide/xray-concepts.html',
      ),
      doc(
        'CloudWatch investigations',
        'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/Investigations.html',
      ),
    ],
  },
  {
    skillId: 'awsd-observability',
    version: 1,
    versions: VERSIONS,
    summary:
      'How to build observability into an application: logs that can be queried, metrics emitted from code, alarms that notify the right people, traces across services, and health checks that tell a platform when to restart or stop routing.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Observability is decided when the code is written. If an application logs sentences, emits no metrics of its own and passes no identifiers along, no tool can reconstruct what happened later. This lesson covers the five things a developer builds in: logging, custom metrics, alerts, tracing and health checks.',
      },
      {
        kind: 'paragraph',
        text: 'Logging. Write one JSON object per event. Each property becomes a field that CloudWatch Logs Insights can filter and aggregate, and that a metric filter can match. Every event should say when, how severe (a level such as DEBUG, INFO, WARN, ERROR), what happened, and which request it belongs to. That last part is the correlation id: one value created where a request enters the system, passed along in headers, message attributes or event fields, and written into every log event by every component. With it, one query shows the whole path of a request, including the hop across a queue.',
      },
      {
        kind: 'paragraph',
        text: 'Lambda can produce JSON logs itself: with the log format set to JSON, it writes the timestamp, level, message and request id as properties and can drop application messages below a chosen level before they reach CloudWatch Logs. A new log group keeps its events indefinitely, so set a retention period per log group. And decide what never goes into a log: passwords, tokens, keys, full card numbers and personal data that is not needed to operate the system.',
      },
      {
        kind: 'paragraph',
        text: 'Custom metrics. Infrastructure metrics say that a function is slow; only the application knows how many orders failed. There are two ways to emit a metric from code. `PutMetricData` is an API call: simple, but it adds a call to the request path, and the API has a request rate quota, so values should be batched into few calls at high volume. The embedded metric format (EMF) is a JSON log event with an `_aws` block that names a namespace, dimension keys and metric names; CloudWatch extracts the metric from the log asynchronously, and everything else in the event stays searchable.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Every distinct combination of dimension values is a separate metric, billed separately. A dimension with thousands of values (a user id, a request id) multiplies the number of metrics. Keep such values as log fields.',
      },
      {
        kind: 'paragraph',
        text: 'Alerts. A CloudWatch alarm watches one metric or one metric math expression and is in one of three states: `OK`, `ALARM` or `INSUFFICIENT_DATA`. It evaluates the most recent N periods and fires when M of them breach the threshold. An action on the state change, usually an Amazon SNS topic, delivers the notification to email, chat or a paging tool. Events that are not metrics, such as "a deployment finished", arrive through Amazon EventBridge: a rule matches the event and sends it to a target such as the same SNS topic.',
      },
      {
        kind: 'paragraph',
        text: 'Tracing. A trace records the path of one request. In AWS X-Ray each service adds a segment, and subsegments time its downstream calls; the trace map draws the services and the calls between them. For a trace to stay in one piece, each hop must pass the trace context on in a header, which instrumented HTTP and SDK clients do automatically. To create the trace data, AWS now recommends OpenTelemetry-based instrumentation, for example the AWS Distro for OpenTelemetry (ADOT), with a collector or the CloudWatch agent forwarding to X-Ray. The older X-Ray SDKs and daemon have been in maintenance mode since 25 February 2026: they still work and receive security fixes, but no new features.',
      },
      {
        kind: 'paragraph',
        text: 'Health. A health check is a question a platform asks an application over and over, and the answer has consequences. A load balancer stops routing to a target that fails. Amazon ECS replaces a task whose essential container is unhealthy. Kubernetes distinguishes two questions: a liveness probe ("is this process stuck?") leads to a restart, a readiness probe ("can it take traffic now?") only removes the pod from the service until it passes again. Amazon Route 53 health checks watch whole endpoints from outside, and DNS routing can use them to fail over.',
      },
    ],
    concepts: [
      {
        term: 'Structured logging',
        text: 'One JSON object per event with stable property names. Log application events (order placed, payment declined) and user actions (who did what to which resource) with identifiers, not with the sensitive content itself.',
      },
      {
        term: 'Embedded metric format',
        text: 'A log event whose `_aws.CloudWatchMetrics` block lists a `Namespace`, `Dimensions` (arrays of property names) and `Metrics` (name, unit, optional `StorageResolution`). The names refer to top-level properties of the same event, case sensitively. A dimension property must be a string, a metric property a number.',
      },
      {
        term: 'Dimensions and resolution',
        text: 'A custom metric exists only for the exact dimension combinations that were published; CloudWatch does not add them up across dimensions for you. To get both a per-operation metric and a total, publish both dimension sets. Standard resolution stores one-minute data; a storage resolution of 1 makes a metric high resolution, down to one second, for cases where short spikes matter.',
      },
      {
        term: 'Missing data',
        text: 'When no data point arrives in a period, an alarm follows its missing-data treatment: `missing` (the default), `notBreaching`, `breaching` or `ignore`. For a metric emitted only on failure, treat missing as not breaching. For a heartbeat, where silence is the failure, treat missing as breaching.',
      },
      {
        term: 'Metric math and composite alarms',
        text: 'A metric math alarm watches an expression, for example errors divided by requests, so the threshold is a rate that means the same at any traffic level. A composite alarm watches other alarms with a rule of AND, OR and NOT, so one notification can stand for a combination and brief single-signal spikes stay quiet.',
      },
      {
        term: 'Quota alerts',
        text: 'CloudWatch publishes usage metrics for many service quotas. The metric math function `SERVICE_QUOTA()` returns the quota that belongs to a usage metric, so `usage / SERVICE_QUOTA(usage) * 100` is the percentage used, and an alarm on it keeps working after the quota is raised.',
      },
      {
        term: 'Annotations, metadata and sampling',
        text: 'Annotations are indexed key-value pairs: use them for values you will search traces by. Metadata holds any value, is not indexed and is read once a trace is found. With OpenTelemetry, span attributes arrive in X-Ray as metadata unless their keys are listed in the `aws.xray.annotations` attribute. Sampling records only part of the traffic: by default the first request each second and five percent of the rest.',
      },
      {
        term: 'Liveness and readiness',
        text: 'Liveness answers "restart me?", so it should test only the process itself. Readiness answers "send me traffic?", so it may include dependencies and start-up work. An ECS container health check is a command run inside the container; a target group health check is an HTTP request from the load balancer with thresholds for becoming healthy and unhealthy.',
      },
    ],
    examples: [
      {
        title: 'One event that is both a log line and a metric',
        goal: 'Record every checkout with enough context to search for it, and get a latency metric per payment method without an extra API call.',
        code: json(`{
  "_aws": {
    "Timestamp": 1796200000000,
    "CloudWatchMetrics": [
      {
        "Namespace": "Bookstore/Checkout",
        "Dimensions": [["Method"], []],
        "Metrics": [{ "Name": "CheckoutMs", "Unit": "Milliseconds" }]
      }
    ]
  },
  "level": "INFO",
  "message": "checkout completed",
  "correlationId": "req-9b41",
  "Method": "card",
  "CheckoutMs": 184,
  "basketItems": 3
}`),
        steps: [
          'The event is ordinary structured logging: a level, a message and a correlation id that every component of this request also writes.',
          'The `_aws` block turns the property `CheckoutMs` into a metric in the namespace `Bookstore/Checkout`.',
          'Two dimension sets are listed: `["Method"]` gives a metric per payment method, and the empty set gives a total without dimensions. Neither is derived from the other, so both are named.',
          '`correlationId` and `basketItems` are not dimensions. They cost nothing as metrics and can still be used in a log query.',
        ],
      },
      {
        title: 'An alarm that pages for a rate, not a count',
        goal: 'Notify the on-call channel when more than 2 percent of requests fail for a sustained period, without flapping on a single bad minute.',
        code: text(`Alarm:      checkout-failure-rate
Expression: 100 * failures / requests          (metric math)
Threshold:  greater than 2
Period:     60 seconds
Evaluate:   4 out of the last 6 data points
Missing:    notBreaching       (no requests at night means no failures)
Action:     SNS topic "oncall-checkout" on ALARM and on OK

Minute        1     2     3     4     5     6
Rate (%)     0.4   3.1   2.6   1.0   2.9   3.3   -> 4 of 6 breach: ALARM`),
        steps: [
          'The expression makes the threshold independent of traffic: 2 percent is 2 percent at noon and at midnight.',
          'Four of six means the alarm ignores one or two odd minutes but fires when failures persist. The breaching minutes need not be next to each other.',
          'At night there may be no requests, so no data point. Treating missing data as not breaching keeps the alarm in `OK` instead of `INSUFFICIENT_DATA`.',
          'The SNS topic fans the notification out to whoever subscribed. Sending the `OK` transition too tells people when the incident is over.',
        ],
      },
      {
        title: 'Making traces searchable by business values',
        goal: 'Support wants to pull up the traces of one store. Record the store so it can be used in a filter expression.',
        code: text(`Span attributes set by the code (OpenTelemetry):
  store.id            "store-204"
  basket.contents     [{"sku":"B-1","qty":2},{"sku":"B-9","qty":1}]
  aws.xray.annotations ["store.id"]

In X-Ray:
  annotation  store.id = "store-204"        (indexed, usable in filters and groups)
  metadata    basket.contents = [...]       (stored, not indexed)

Trace  POST /checkout  0.61 s
  checkout-api                 0.61 s
    inventory-service  HTTP    0.12 s
    payments-service   HTTP    0.44 s`),
        steps: [
          'The instrumentation library creates the spans and passes the trace context to the two downstream services, so all three appear in one trace.',
          'By default both attributes would become metadata. Listing `store.id` in `aws.xray.annotations` makes it an annotation.',
          'The basket is an object that nobody searches by, so metadata is the right place.',
          'With default sampling not every request has a trace. For questions about one specific request, the correlation id in the logs is the reliable route.',
        ],
      },
      {
        title: 'Two probes with two different jobs',
        goal: 'A service loads a large model at start-up and depends on a database. Restart it only when it is stuck; stop traffic whenever it cannot serve.',
        code: yaml(`containers:
  - name: recommender
    image: 123456789012.dkr.ecr.eu-west-1.amazonaws.com/recommender:7
    livenessProbe:
      httpGet: { path: /livez, port: 8080 } # process responds at all
      periodSeconds: 10
      failureThreshold: 3
    readinessProbe:
      httpGet: { path: /readyz, port: 8080 } # model loaded and database reachable
      periodSeconds: 5
      failureThreshold: 2`),
        steps: [
          '`/livez` does no work beyond answering. If it fails three times, the process is hung and a restart is the right cure.',
          '`/readyz` reports ready only once the model is loaded and the database answers. Until then the pod gets no traffic but is left alone.',
          'If the database goes away for a minute, readiness fails and traffic stops; liveness still passes, so nothing is restarted, and the pods return to service by themselves.',
          'The same split applies outside Kubernetes: a load balancer health check should say "can serve", and an ECS container health check should say "is alive".',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Logging the whole request',
        text: 'Dumping headers and bodies into the log is the quickest way to store tokens and personal data where many people can read them. Log identifiers and outcomes; mask or leave out the rest.',
      },
      {
        title: 'Using an identifier as a dimension',
        text: 'A customer id or request id as a metric dimension creates a metric per value. Dimensions are for a small, fixed set of values such as service, operation or region.',
      },
      {
        title: 'Alarming on a metric that is silent when healthy',
        text: 'A failure counter that is only written on failure leaves its alarm in `INSUFFICIENT_DATA` most of the time. Choose the missing-data treatment on purpose, or emit a zero on success.',
      },
      {
        title: 'Starting new work on the X-Ray SDKs',
        text: 'X-Ray remains the tracing service, but its own SDKs and daemon are in maintenance mode. New instrumentation should use OpenTelemetry, which also covers more libraries and languages.',
      },
      {
        title: 'Checking dependencies in a liveness probe',
        text: 'If liveness fails whenever the database is down, every instance is restarted during a database blip, and recovery takes longer than the outage. Dependencies belong in readiness.',
      },
    ],
    docs: [
      doc(
        'Embedded metric format specification',
        'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Embedded_Metric_Format_Specification.html',
      ),
      doc(
        'Configuring JSON and plain text log formats for Lambda',
        'https://docs.aws.amazon.com/lambda/latest/dg/monitoring-cloudwatchlogs-logformat.html',
      ),
      doc(
        'How CloudWatch alarms are evaluated',
        'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/alarm-evaluation.html',
      ),
      doc(
        'Visualizing your service quotas and setting alarms',
        'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch-Quotas-Visualize-Alarms.html',
      ),
      doc(
        'Migrating from X-Ray instrumentation to OpenTelemetry instrumentation',
        'https://docs.aws.amazon.com/xray/latest/devguide/xray-sdk-migration.html',
      ),
      doc(
        'Health checks for Application Load Balancer target groups',
        'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html',
      ),
      doc(
        'Determine Amazon ECS task health using container health checks',
        'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/healthcheck.html',
      ),
    ],
  },
  {
    skillId: 'awsd-concurrency-compute',
    version: 1,
    versions: VERSIONS,
    summary:
      'How many things run at once and how much power each one gets: Lambda concurrency and its limits, protecting a database from too many connections, thread pools and backpressure, EC2 Auto Scaling policies, and sizing memory and CPU from measurements.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Concurrency is the number of requests being worked on at the same instant. For AWS Lambda it follows from two numbers: concurrency = requests per second x average duration in seconds. A function that receives 40 requests per second and takes half a second needs 20 execution environments, because each environment handles one request at a time. This has a consequence that surprises people: if a dependency slows down and the duration triples, the concurrency triples too, with no change in traffic.',
      },
      {
        kind: 'paragraph',
        text: 'Three limits apply to that number:',
      },
      {
        kind: 'list',
        items: [
          'The account limit: a quota on concurrent executions per Region, shared by all functions (1,000 by default; new accounts may start lower).',
          'The scaling rate: each function can add at most 1,000 execution environments every 10 seconds. A jump from nothing to several thousand takes several intervals.',
          'The request rate: for synchronous invocations, each unit of concurrency serves at most 10 requests per second, which matters for very short functions.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'A request beyond a limit is throttled: refused with status 429 before any code runs. What happens next depends on the caller. A synchronous caller receives the error and must retry with backoff. For asynchronous invocations Lambda keeps the event and retries. For a queue read through an event source mapping, the messages stay in the queue and reappear after their visibility timeout.',
      },
      {
        kind: 'paragraph',
        text: 'Two settings shape concurrency per function. Reserved concurrency sets a number aside for one function and caps the function at that number; it costs nothing, but what is reserved is unavailable to every other function even when idle. Provisioned concurrency keeps a number of environments initialized so requests served by them skip the cold start; it is billed while configured, applies to a version or alias (not to `$LATEST`), and is not a cap: demand above it spills over to ordinary on-demand environments.',
      },
      {
        kind: 'paragraph',
        text: 'Scaling out compute moves the pressure to whatever is behind it, most often a relational database with a fixed number of connections. The rules: create the connection outside the handler so an environment reuses it; keep one connection per environment, since an environment serves one request at a time; cap the function with reserved concurrency if the database needs protection; and put Amazon RDS Proxy in between when many environments come and go, because it pools connections and shares them among clients.',
      },
      {
        kind: 'paragraph',
        text: 'On servers and containers the same ideas appear as thread pools. A pool of N threads where each request blocks for t seconds completes at most N / t requests per second. Beyond that, requests queue. An unbounded queue turns overload into rising latency and finally an out-of-memory failure; a bounded queue that rejects when full is backpressure: callers are told early to slow down. For EC2 fleets, Auto Scaling adjusts the number of instances with target tracking (hold a metric at a value), step scaling (bigger breaches, bigger steps) or scheduled actions (known peaks).',
      },
      {
        kind: 'paragraph',
        text: 'Finally, sizing. A Lambda function has one dial, memory, from 128 MB to 10,240 MB, and CPU power is allocated in proportion to it. The charge is proportional to memory x duration, so more memory is not automatically more expensive: if doubling memory halves the duration, the cost is unchanged and the function is twice as fast. Whether it does is a question for measurement, not for intuition.',
      },
    ],
    concepts: [
      {
        term: 'Reserved concurrency',
        text: 'A guaranteed share and a ceiling in one setting. Use it to protect a downstream system or to keep one function from starving others. Setting it to 0 pauses a function. Reserve from measurements of `ConcurrentExecutions`, not "to be safe".',
      },
      {
        term: 'Provisioned concurrency',
        text: 'Pre-initialized environments for latency-sensitive paths. Watch `ProvisionedConcurrencyUtilization` and `ProvisionedConcurrencySpilloverInvocations`: spillover means demand exceeded what was provisioned and some requests started cold. It can follow a schedule or track utilization through Application Auto Scaling.',
      },
      {
        term: 'Throttling symptoms',
        text: '`Throttles` above zero, `ConcurrentExecutions` flat at a limit, `Errors` unchanged. The error reason distinguishes the function limit (`ReservedFunctionConcurrentInvocationLimitExceeded`) from the account limit (`ConcurrentInvocationLimitExceeded`).',
      },
      {
        term: 'Connection pooling',
        text: 'Opening a database connection is slow and each one uses memory on the database. A pool keeps connections open for reuse. On Lambda the pool lives per environment, so total connections = environments x pool size; RDS Proxy moves the pool to a shared place.',
      },
      {
        term: 'Backpressure',
        text: 'A system under overload should refuse quickly rather than accept everything slowly. Bounded queues, limits on in-flight requests and timeouts that discard work nobody is waiting for keep the service answering the requests it can handle.',
      },
      {
        term: 'Choosing a scaling metric',
        text: 'A good metric rises with load and falls when capacity is added. Average CPU fits CPU-bound work. Requests per target fits an I/O-bound web tier. For queue workers, use backlog per instance: visible messages divided by running instances, with a target of acceptable wait divided by time per message.',
      },
      {
        term: 'Power tuning and right-sizing',
        text: 'Run the function at several memory settings with realistic input and compare duration and memory x duration; the open-source AWS Lambda Power Tuning tool automates this with a state machine. AWS Compute Optimizer suggests memory sizes for functions from recent utilization. For instances, look at CPU and memory peaks over a representative period.',
      },
      {
        term: 'Processor architecture',
        text: 'Lambda functions can run on x86_64 or on arm64 (AWS Graviton), which AWS positions as offering better price performance. Whether it wins for a given function is a measurement: duration on each, multiplied by the price of each. Compiled dependencies must be built for the architecture chosen.',
      },
    ],
    examples: [
      {
        title: 'Sizing reserved and provisioned concurrency',
        goal: 'A search function gets 80 requests per second at peak, each taking 300 ms. Choose a reserved value with a third of headroom and decide how much to provision for a lunchtime peak.',
        code: text(`Peak concurrency   = 80 requests/s x 0.3 s        = 24
With 1/3 headroom  = 24 x 4/3                     = 32  -> reserved concurrency 32

Request-rate check = 32 x 10 requests/s           = 320 requests/s allowed (80 needed)

If the search backend slows to 0.5 s:
  concurrency      = 80 x 0.5                     = 40  -> above 32: throttling

Provisioned on alias "live", 11:30-14:00: 24      (the measured peak)`),
        steps: [
          'Multiply rate by duration to get the concurrency in use, then add headroom for variation.',
          'Check the request-rate limit as well; here it is far away because the function is not extremely short.',
          'Notice how sensitive the result is to duration. A slower backend pushes the need to 40, and the cap of 32 starts refusing requests. That may be exactly the protection the backend needs, or a reason to raise the cap: decide deliberately.',
          'Provisioned concurrency is sized to the peak that should never start cold and scheduled for the hours of that peak; outside them the function runs on demand.',
        ],
      },
      {
        title: 'A connection budget for a relational database',
        goal: 'A database accepts 150 connections. Two Lambda functions and a small container service share it. Make sure the total can never exceed the limit.',
        code: text(`Database limit                                   150 connections

Container service   3 tasks x pool of 10       =  30
Function "orders"   reserved 60 x 1 per env    =  60
Function "reports"  reserved 20 x 1 per env    =  20
Headroom for migrations and admin tools        =  40
                                                 ----
Total                                            150

Without the reservations, "orders" alone could scale to hundreds
of environments and take every connection.`),
        steps: [
          'Each consumer of the database gets a fixed share. For the containers that is tasks x pool size; for functions it is the reserved concurrency x connections per environment.',
          'One connection per environment is enough for a function, created outside the handler so it survives between invocations.',
          'Reserved concurrency is what makes the budget enforceable: the function cannot open a 61st connection because it cannot have a 61st environment.',
          'If the functions need more concurrency than the budget allows, add RDS Proxy so that many environments share fewer database connections, rather than raising the limit on the database.',
        ],
      },
      {
        title: 'Reading a power tuning result',
        goal: 'A PDF-rendering function was measured at five memory settings. Choose the setting with the lowest cost that is still close to the best speed.',
        code: text(`Memory      Duration     Memory x duration (GB-seconds)
  512 MB    3,900 ms     0.5 x 3.9  = 1.95
1,024 MB    1,900 ms     1.0 x 1.9  = 1.90
2,048 MB      980 ms     2.0 x 0.98 = 1.96
3,008 MB      940 ms     2.94 x 0.94 = 2.76
4,096 MB      930 ms     4.0 x 0.93 = 3.72`),
        steps: [
          'From 512 to 2,048 MB the duration halves each time memory doubles: the function is CPU-bound, and the product stays near 1.9.',
          'Above 2,048 MB the duration barely moves, so each further step only adds cost.',
          'The three cheapest settings cost about the same. Among them 2,048 MB is four times faster than 512 MB, so it is the sensible choice.',
          'A function that mostly waits on a network call would look different: the same duration in every row, and the smallest setting with safe memory headroom would win.',
        ],
      },
      {
        title: 'A scaling target for queue workers',
        goal: 'Image workers on EC2 take 2 seconds per message, and a message should wait no more than 5 minutes. Derive the scaling target and the capacity for a backlog of 9,000 messages.',
        code: text(`Acceptable wait                 300 s
Time per message                2 s
Target backlog per instance   = 300 / 2             = 150 messages

Backlog now                     9,000 visible messages
Instances needed              = 9,000 / 150         = 60

Policy: target tracking on (visible messages / instances in service) = 150`),
        steps: [
          'The target is the number of messages one instance can clear within the acceptable wait.',
          'Dividing the backlog by that target gives the fleet size that meets the wait.',
          'The metric is custom, built with metric math from the queue length and the number of instances in service. Unlike raw queue length, it falls as instances are added, so the policy settles.',
          'CPU would be a poor choice here if the workers spend their time on I/O: it could stay low while the queue grows.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Treating reserved concurrency as a warm-up',
        text: 'Reserved concurrency creates nothing in advance; it only reserves and caps. Cold starts are addressed with provisioned concurrency.',
      },
      {
        title: 'Treating provisioned concurrency as a limit',
        text: 'Provisioned concurrency does not stop a function from scaling further. Requests above it are served on demand and may start cold. To limit a function, use reserved concurrency.',
      },
      {
        title: 'Judging memory by "Max Memory Used"',
        text: 'A function that uses 90 MB of 1,024 MB may still need the larger setting for its CPU. Lower the memory only if a measurement shows the duration does not suffer.',
      },
      {
        title: 'Adding threads to fix a slow dependency',
        text: 'More threads only help while the dependency has capacity. If the database pool or the database itself is the limit, extra threads just wait, and the queue moves from the request queue to the connection pool.',
      },
      {
        title: 'Scaling an I/O-bound fleet on CPU',
        text: 'When work waits on other services, CPU stays low however busy the fleet is, and a CPU policy never scales out. Use a metric that follows the load, such as requests per target or backlog per instance.',
      },
    ],
    docs: [
      doc(
        'Understanding Lambda function scaling',
        'https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html',
      ),
      doc(
        'Lambda scaling behavior',
        'https://docs.aws.amazon.com/lambda/latest/dg/scaling-behavior.html',
      ),
      doc(
        'Configuring provisioned concurrency for a function',
        'https://docs.aws.amazon.com/lambda/latest/dg/provisioned-concurrency.html',
      ),
      doc(
        'Configure Lambda function memory',
        'https://docs.aws.amazon.com/lambda/latest/dg/configuration-memory.html',
      ),
      doc(
        'Amazon RDS Proxy concepts and terminology',
        'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.howitworks.html',
      ),
      doc(
        'Target tracking scaling policies for Amazon EC2 Auto Scaling',
        'https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scaling-target-tracking.html',
      ),
      doc(
        'Scaling policy based on Amazon SQS',
        'https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-using-sqs-queue.html',
      ),
    ],
  },
  {
    skillId: 'awsd-caching-messaging-performance',
    version: 1,
    versions: VERSIONS,
    summary:
      'How to make an application faster and cheaper without changing what it does: tune queue consumers and fan-out, put a cache where it removes the most work and keep it correct, and find the real bottleneck from CloudWatch metrics before changing anything.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Optimization starts with a measurement and ends with one. In between there are three families of tools in this lesson: messaging settings that decide how efficiently work moves through queues and topics, caches that avoid doing the same work twice, and metrics that show where a system is actually held up.',
      },
      {
        kind: 'paragraph',
        text: 'Messaging. An Amazon SQS consumer asks for messages with `ReceiveMessage`. With short polling an empty queue answers immediately with nothing, and a busy loop of such calls costs money and achieves nothing. Long polling lets the call wait up to 20 seconds for a message to arrive. Batching does the same for volume: sending, receiving and deleting accept up to 10 messages per call. When a message is received it becomes invisible for the visibility timeout; if the consumer has not deleted it by then, it reappears and is delivered again. So the timeout must cover the longest realistic processing time including retries. When Lambda consumes a queue, the recommendation is at least six times the function timeout, plus the batching window if one is set.',
      },
      {
        kind: 'paragraph',
        text: 'A FIFO queue adds ordering, per message group: messages with the same `MessageGroupId` are delivered one after another, and different groups proceed in parallel. That makes the choice of group id the main throughput decision. A FIFO queue without high throughput mode accepts 300 calls per second for each action, so batching raises the ceiling to 3,000 messages per second. A message that fails repeatedly goes to a dead-letter queue when a redrive policy says so; once the cause is fixed, a redrive moves the messages back to the source queue.',
      },
      {
        kind: 'paragraph',
        text: 'Amazon SNS fan-out gives several consumers their own copy of each message: one topic, one SQS queue per consumer. The queue policy must allow the topic to send. A filter policy on a subscription keeps unwanted messages out; it is compared either with the message attributes or with the message body, depending on its scope. Raw message delivery removes the SNS envelope so the queue receives exactly what was published.',
      },
      {
        kind: 'paragraph',
        text: 'Caching. A cache trades freshness for speed, and each AWS cache sits at a different distance from the user:',
      },
      {
        kind: 'list',
        items: [
          'Amazon CloudFront, at the edge: caches HTTP responses and static files close to users around the world.',
          'An Amazon API Gateway stage cache, in front of a backend: stores responses of `GET` methods for a time to live (300 seconds by default, at most 3,600).',
          'DynamoDB Accelerator (DAX), in front of a table: an in-memory cache that speaks the DynamoDB API, so code changes are small.',
          'Amazon ElastiCache, next to the application: a general in-memory store (Valkey, Redis OSS or Memcached) where the application decides what to cache and when.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Two strategies fill a cache. Lazy loading reads the cache first and, on a miss, loads from the source and stores the result: only requested data is cached, but the first read is slow and an entry can be stale until it expires. Write-through updates the cache whenever the source is written: reads are fresh, but every write does extra work and data that is never read is cached too. A time to live (TTL) on entries bounds staleness in both cases. Most real systems combine them.',
      },
      {
        kind: 'paragraph',
        text: 'Bottlenecks. A system is as fast as its slowest stage, and metrics identify that stage: compare what arrives with what completes at each step, and look for refusals. Averages hide slow requests, so read percentiles. AI-based tools help here as well: a profiler such as Amazon CodeGuru Profiler shows which code uses the most CPU, and AWS Compute Optimizer recommends memory sizes for functions from recent utilization. Their output is a lead to verify with your own measurement.',
      },
    ],
    concepts: [
      {
        term: 'Batch size, batching window and partial failures',
        text: 'An event source mapping can hand a function many messages at once and wait a short window to fill the batch. By default one failing message makes the whole batch return to the queue; reporting batch item failures lets the function name just the failed ones.',
      },
      {
        term: 'Message groups',
        text: 'Order is guaranteed inside a group only. One group for everything means no parallelism; a group per customer, account or device keeps each one in order and lets them run side by side. A poison message blocks its own group until it is deleted or moved to a dead-letter queue.',
      },
      {
        term: 'Cache key',
        text: 'The identity of a cached entry. Two requests share an entry only if their keys are equal. In CloudFront the default key is the domain name and the path; a cache policy can add query strings, headers or cookies, and each value added splits the cache further. An origin request policy forwards values to the origin without putting them in the key. In an API Gateway cache, parameters must be marked as cache keys, or all their values share one entry.',
      },
      {
        term: 'CloudFront TTLs and invalidation',
        text: 'The origin can state a lifetime with `Cache-Control: max-age` (or `s-maxage` for shared caches); the cache policy clamps it between its minimum and maximum TTL and supplies a default when the origin says nothing. An invalidation removes paths (such as `/*`) from the edge caches before they expire, but not from browsers. For files that change with each release, versioned file names are the recommended approach.',
      },
      {
        term: 'DAX item cache and query cache',
        text: 'DAX keeps single items (from `GetItem`) and result sets (from `Query` and `Scan`) in separate caches. Writes through DAX update the item cache but not cached result sets. Strongly consistent reads go straight to the table and are not cached. Writes that bypass DAX are invisible to it until entries expire.',
      },
      {
        term: 'Queue and stream health metrics',
        text: 'For SQS, `ApproximateNumberOfMessagesVisible` is the backlog and `ApproximateAgeOfOldestMessage` is how long the oldest message has waited; both rising means consumers are behind. `NumberOfEmptyReceives` high means consumers poll an empty queue. For streams, a rising iterator age means the same as a rising queue age.',
      },
      {
        term: 'Capacity metrics',
        text: 'For a DynamoDB table with provisioned capacity, compare `ConsumedReadCapacityUnits` with `ProvisionedReadCapacityUnits` and watch `ReadThrottleEvents`. The consumed metric is a sum over its period, so divide a one-minute sum by 60 to get units per second before comparing. Consumption near the provisioned value with throttle events means the table is the limit; the remedies are more capacity, fewer or cheaper reads, or a cache.',
      },
      {
        term: 'Percentiles',
        text: 'p99 is the value 99 percent of requests stay under. A fine average with a bad p99 means a minority of requests is very slow. Alarm on percentiles for anything a user waits for.',
      },
    ],
    examples: [
      {
        title: 'A queue consumer configured for throughput',
        goal: 'A function processes shipment updates from a queue. Configure the mapping so that it works in batches, retries only what failed, and cannot overwhelm the carrier API.',
        code: yaml(`ShipmentWorker:
  Type: AWS::Serverless::Function
  Properties:
    Handler: worker.handler
    Runtime: nodejs22.x
    Timeout: 40
    Events:
      Updates:
        Type: SQS
        Properties:
          Queue: !GetAtt ShipmentQueue.Arn
          BatchSize: 50
          MaximumBatchingWindowInSeconds: 10
          FunctionResponseTypes: [ReportBatchItemFailures]
          ScalingConfig:
            MaximumConcurrency: 8

ShipmentQueue:
  Type: AWS::SQS::Queue
  Properties:
    VisibilityTimeout: 250 # 6 x 40 s + 10 s
    ReceiveMessageWaitTimeSeconds: 20
    RedrivePolicy:
      deadLetterTargetArn: !GetAtt ShipmentDlq.Arn
      maxReceiveCount: 4`),
        steps: [
          'Up to 50 messages reach one invocation, and Lambda waits up to 10 seconds to fill a batch, so far fewer invocations are needed than with single messages.',
          'With `ReportBatchItemFailures` the handler returns the ids of messages that failed; the others are deleted, so one bad message does not cause 49 good ones to be processed again.',
          'The maximum concurrency of 8 limits how many batches run at once, which protects the carrier API. The price is a backlog during peaks, which the queue absorbs.',
          'The visibility timeout follows the recommendation: six times the function timeout plus the batching window, 6 x 40 + 10 = 250 seconds. After four failed receives a message moves to the dead-letter queue.',
        ],
      },
      {
        title: 'Combining lazy loading, write-through and a TTL',
        goal: 'A catalog service reads product descriptions far more often than it changes them. Cache them so that edits show at once and the cache repairs itself.',
        code: text(`read(productId):
    entry = cache.get("product:" + productId)
    if entry exists: return entry                     # hit
    row = database.load(productId)                    # miss: lazy loading
    cache.set("product:" + productId, row, ttl=900)   # 15 minutes
    return row

update(productId, changes):
    row = database.save(productId, changes)
    cache.set("product:" + productId, row, ttl=900)   # write-through
    return row

Load estimate: 2,000 hot products, TTL 900 s
    reloads per second = 2,000 / 900 = about 2.2 database reads per second`),
        steps: [
          'Reads use lazy loading, so only products that people look at occupy memory, and an empty cache after a restart fills itself.',
          'Updates write the new row to the cache as well, so an edit is visible on the next read instead of after the TTL.',
          'The TTL is a safety net: if some other program changes the database directly, the entry is wrong for at most 15 minutes.',
          'The TTL also sets the load on the database: each hot key is reloaded about once per TTL, so 2,000 keys / 900 s is roughly 2.2 reads per second. A shorter TTL means fresher data and more reads.',
        ],
      },
      {
        title: 'A cache key that fits the content',
        goal: 'A CloudFront distribution serves a product listing API whose response depends only on the `page` and `lang` query strings. Marketing links add tracking parameters. Get a high hit rate.',
        code: text(`Requests that should share one cached response:
  /list?page=2&lang=de
  /list?page=2&lang=de&utm_source=mail&utm_campaign=spring
  /list?page=2&lang=de&utm_source=social

Cache policy
  Query strings in cache key:  page, lang
  Headers in cache key:        none
  Cookies in cache key:        none
  Minimum TTL 0   Default TTL 60   Maximum TTL 300

Origin request policy
  Forward to origin:           all query strings, header X-Request-Id`),
        steps: [
          'Only values that change the response belong in the key. Tracking parameters differ per campaign and per user but do not change the list.',
          'With an allow list of `page` and `lang`, all three requests map to one entry, so two of them are hits.',
          'The origin still receives the tracking parameters and the request id, through the origin request policy, without those values splitting the cache.',
          'The TTLs bound what the origin may ask for: if it sends `max-age=3600`, CloudFront still returns to the origin after 300 seconds.',
        ],
      },
      {
        title: 'Finding the stage that holds everything up',
        goal: 'An order pipeline (API, queue, worker function, DynamoDB table) is slow at peak. Decide what to change from the metrics.',
        code: text(`Stage               Metric                              Peak value
API function        Duration p99                        140 ms
                    Throttles                           0
Queue               ApproximateAgeOfOldestMessage       1,260 s and rising
                    ApproximateNumberOfMessagesVisible  52,000 and rising
Worker function     Duration (Average)                  4,800 ms per batch
                    Errors / Throttles                  0 / 0
                    ConcurrentExecutions                40 (limit 200)
Orders table        ConsumedWriteCapacityUnits          395 of 400 provisioned
                    WriteThrottleEvents                 above 0 all hour`),
        steps: [
          'The API is healthy: fast at p99 and never throttled. Orders enter the queue without trouble.',
          'The queue shows the symptom: backlog and age both rise, so the worker is slower than the arrivals.',
          'The worker is not failing and is far below its concurrency limit, but each batch takes 4.8 seconds. Something inside the batch is slow.',
          'The table explains it: writes consume almost all provisioned capacity and are throttled, and every throttled write has to be attempted again, which is where the batch time goes. Raising worker concurrency would add more throttled writers. The change to make is on the table: more write capacity (or on-demand mode), or fewer writes per order.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Polling an empty queue as fast as possible',
        text: 'A loop of short-polling receive calls pays for thousands of empty responses. Set a wait time so calls block until a message arrives; delivery is not delayed by it.',
      },
      {
        title: 'One message group for a whole FIFO queue',
        text: 'A constant group id serializes all work, however many consumers run. Choose the group id from what really needs ordering.',
      },
      {
        title: 'Caching without deciding how stale is acceptable',
        text: 'Every cache serves old data for some time. Decide the tolerated staleness first, then choose the TTL and whether writes must update or invalidate the entry.',
      },
      {
        title: 'Putting everything into the cache key',
        text: 'Forwarding all headers, cookies and query strings as part of the key makes nearly every request unique, and the cache stops working. Key on what changes the response only.',
      },
      {
        title: 'Scaling the stage that looks busy instead of the one that is full',
        text: 'A growing queue invites adding consumers, but if the consumers are waiting on a throttled table or a slow API, more of them make it worse. Follow the pipeline to the stage where something is refused or saturated.',
      },
      {
        title: 'Raising table capacity for a hot key',
        text: 'A table can throttle while its total consumption is far below what is provisioned, when most requests go to one partition key value: a single partition can only serve so much. Key range throttle events with low overall consumption point at the key design, and more table capacity does not help.',
      },
    ],
    docs: [
      doc(
        'Amazon SQS short and long polling',
        'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-short-and-long-polling.html',
      ),
      doc(
        'Creating and configuring an Amazon SQS event source mapping',
        'https://docs.aws.amazon.com/lambda/latest/dg/services-sqs-configure.html',
      ),
      doc(
        'Amazon SNS message filtering',
        'https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html',
      ),
      doc(
        'Caching strategies',
        'https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html',
      ),
      doc(
        'DAX and DynamoDB consistency models',
        'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.consistency.html',
      ),
      doc(
        'Understand the cache key',
        'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/understanding-the-cache-key.html',
      ),
      doc(
        'Cache settings for REST APIs in API Gateway',
        'https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-caching.html',
      ),
      doc(
        'Viewing Lambda function recommendations in Compute Optimizer',
        'https://docs.aws.amazon.com/compute-optimizer/latest/ug/view-lambda-recommendations.html',
      ),
    ],
  },
];
