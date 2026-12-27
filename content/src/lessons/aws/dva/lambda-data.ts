import type { LessonSource } from '@pracstack/content-model';
import { doc, json, text, yaml } from '../../helpers';

const VERSIONS = 'AWS services and exam guide DVA-C03 as of December 2026';

const lambdaConfigurationLesson: LessonSource = {
  skillId: 'awsd-lambda-configuration',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to configure a Lambda function (memory, timeout, storage, concurrency, runtime, handler, environment variables, layers and extensions) and how to attach it to an existing VPC without losing access to the AWS services and internet endpoints it calls.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A Lambda function is code plus configuration. The code is your handler; the configuration tells Lambda how to run it: which language runtime, which function to call, how much memory and time each invocation gets, which settings the code can read, which extra files are mounted next to it, and which network it runs in. (The AWS documentation now also calls these functions Lambda Event Functions; the exam guide and most tools still say Lambda function.) Almost every production problem with a function that “works on my machine” is a configuration problem, so it pays to know each setting, its default and its limit.',
    },
    {
      kind: 'paragraph',
      text: 'Lambda runs your code in execution environments. Each environment handles one invocation at a time, is reused for later invocations, and is created from the function’s configuration. The settings that size an environment are:',
    },
    {
      kind: 'list',
      items: [
        'Memory: 128 MB to 10,240 MB. There is no CPU setting; CPU power and network throughput are allocated in proportion to memory, so memory is the one performance dial.',
        'Timeout: 3 seconds by default, up to 1,800 seconds (30 minutes). When it is reached, Lambda stops the invocation.',
        'Ephemeral storage: the `/tmp` directory, 512 MB by default and configurable up to 10,240 MB. It is separate from memory.',
        'Runtime and architecture: a runtime identifier such as `python3.14`, `nodejs24.x` or `java25`, and `x86_64` or `arm64`.',
        'Handler: the entry point, written as `file.function` for Python and Node.js (for example `app.handle` means the function `handle` in `app.py` or `app.mjs`).',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Configuration is versioned together with code. The editable copy is called `$LATEST`. Publishing a version freezes code and configuration, environment variables and layers included, under a number; an alias such as `prod` is a named pointer to a version. A change to `$LATEST` therefore does not reach callers of an alias until a new version is published and the alias is moved.',
    },
    {
      kind: 'paragraph',
      text: 'Networking is the last part. By default a function runs in a network owned by Lambda with access to the public internet, which is how it reaches public AWS service endpoints. It cannot reach resources that only have private addresses in your VPC, such as an Amazon RDS database or an ElastiCache cluster. To reach those you attach the function to the VPC by listing subnets and security groups. Lambda then sends the function’s outbound traffic through network interfaces it creates in those subnets. From that moment the function follows the VPC’s rules: its security groups, the route tables of its subnets, and no public IP address, so no internet access unless the VPC provides a path.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'Attaching a function to a VPC changes only where its outbound connections come from. How the function is invoked does not change, and network reachability never replaces IAM permissions: the execution role still has to allow every AWS API call the code makes.',
    },
    {
      kind: 'paragraph',
      text: 'As a developer you normally receive subnet and security group IDs from the team that owns the VPC; your job is to configure the function correctly and to recognize from a symptom what is missing. A connection that hangs until the timeout is a network path problem (route, endpoint or security group). An immediate AccessDenied is a permissions problem.',
    },
  ],
  concepts: [
    {
      term: 'VPC attachment and the execution role',
      text: 'A `VpcConfig` lists `SubnetIds` and `SecurityGroupIds`. Lambda creates and manages the network interfaces with the function’s execution role, which therefore needs EC2 network interface permissions; the managed policy `AWSLambdaVPCAccessExecutionRole` contains them (plus logging). List subnets in at least two Availability Zones so the function keeps running when one zone has a problem.',
    },
    {
      term: 'Security groups for a function',
      text: 'The function starts the connection, so its security group needs an outbound rule (the default allows all) and the target’s security group needs an inbound rule that allows the target’s port from the function’s security group. Security groups are stateful: replies are allowed automatically, so the function needs no inbound rule.',
    },
    {
      term: 'Reaching AWS services and the internet from a VPC',
      text: 'For AWS services, use VPC endpoints: gateway endpoints (Amazon S3 and DynamoDB only) add a route to the subnet’s route table, and interface endpoints (most other services, such as Secrets Manager, SQS or Systems Manager) place a network interface in the subnet. For anything on the public internet, the subnets need a default route to a NAT gateway that sits in a public subnet. Putting the function itself in a public subnet does not help, because its interfaces have no public address.',
    },
    {
      term: 'Environment variables',
      text: 'Key-value pairs in the configuration that the code reads from its process environment: table names, queue URLs, log levels, feature flags. All variables together may be at most 4 KB. Lambda encrypts them at rest with a KMS key (an AWS managed key by default). Keys that Lambda sets itself, such as `AWS_REGION`, are reserved. Larger or frequently edited configuration belongs in Parameter Store, AWS AppConfig or S3, with only its name in a variable; secrets belong in Secrets Manager or a SecureString parameter.',
    },
    {
      term: 'Layers',
      text: 'A layer is a versioned .zip archive of supporting files (libraries, a custom runtime, an extension) that Lambda extracts into `/opt`. Each runtime searches fixed folders there, for example `/opt/python` and `/opt/nodejs/node_modules`, so the archive must use those folder names. A function references up to five exact layer versions; a layer version never changes, so picking up a fix means referencing the new version. The unzipped function package and its layers together may not exceed 250 MB. Beyond that, package the function as a container image (up to 10 GB), which carries its own dependencies.',
    },
    {
      term: 'Extensions',
      text: 'Code that runs inside the execution environment next to the handler, typically delivered as a layer. An external extension is a separate process (in any language) that can keep working after the handler returns: telemetry agents and the AWS Parameters and Secrets Lambda Extension, which fetches and caches parameters and secrets and serves them over a local HTTP endpoint. An internal extension runs inside the runtime process. Time used by extensions is billed.',
    },
    {
      term: 'Reserved and provisioned concurrency',
      text: 'Concurrency is the number of invocations running at the same moment. An account has a regional quota (1,000 by default) shared by all functions. Reserved concurrency sets aside part of it for one function and is also that function’s ceiling; zero stops the function, and 100 units must always remain unreserved for the other functions. Provisioned concurrency keeps a number of environments initialized to avoid cold starts; it is configured on a published version or an alias, never on `$LATEST`, and costs extra.',
    },
    {
      term: 'Runtimes',
      text: 'A managed runtime is selected by its identifier. Lambda patches it, but moving to a new major language version is your change: update the identifier and test. Deprecated runtimes are eventually blocked for creating and updating functions. Languages that compile to a native binary (Go, Rust) use the OS-only runtime `provided.al2023`, and the binary must be built for Linux and for the function’s architecture.',
    },
  ],
  examples: [
    {
      title: 'Attaching a function to a VPC',
      goal: 'A function must read from a PostgreSQL database in private subnets. Configure the attachment and check the three things that have to line up.',
      code: yaml(`StatementFunction:
  Type: AWS::Serverless::Function
  Properties:
    Handler: statement.build
    Runtime: python3.14
    MemorySize: 512
    Timeout: 20
    VpcConfig:
      SubnetIds:
        - subnet-0aa1priv   # eu-central-1a
        - subnet-0bb2priv   # eu-central-1b
      SecurityGroupIds:
        - sg-0statementfn
    Policies:
      - AWSLambdaVPCAccessExecutionRole`),
      steps: [
        'Permissions: the managed policy lets Lambda create and remove network interfaces with the execution role. Without it the deployment is rejected, because the role may not create network interfaces.',
        'Placement: two private subnets in different Availability Zones. Private subnets are the right place even when the function later needs the internet.',
        'Firewall: the database’s security group must allow inbound TCP 5432 from `sg-0statementfn`. Referencing the group instead of an IP range keeps working when Lambda replaces interfaces.',
        'The function’s own security group needs no inbound rule: nothing connects to the function over the VPC, and invocations still arrive through the Lambda service.',
      ],
    },
    {
      title: 'Planning outbound access for a VPC function',
      goal: 'The same function also calls Amazon S3, AWS Systems Manager Parameter Store and a currency API on the internet. Decide which path each call needs.',
      code: text(`Destination                 Lives where          Path from the private subnets
PostgreSQL database         in the VPC           local route + security group rule
Amazon S3                   AWS service          gateway endpoint (route table entry)
Parameter Store (ssm)       AWS service          interface endpoint (allows 443 from the function)
api.rates.example           public internet      0.0.0.0/0 -> NAT gateway in a public subnet

Symptom of a missing path:  the call hangs, then "Task timed out"
Symptom of a missing permission:  immediate AccessDenied`),
      steps: [
        'Sort the destinations: inside the VPC, AWS services, everything else.',
        'S3 and DynamoDB are the two services with gateway endpoints; other services use interface endpoints, which have their own security group that must admit HTTPS from the function.',
        'A third-party API has no VPC endpoint, so it needs the NAT gateway route. With the endpoints in place, only that traffic uses the NAT gateway.',
        'A NAT gateway alone would also reach the AWS services through their public endpoints. Endpoints are chosen when traffic to AWS must stay off the internet, or to reduce NAT data charges.',
      ],
    },
    {
      title: 'Reading a function’s sizing from its report line',
      goal: 'Decide which setting to change for a function that converts spreadsheets.',
      code: text(`REPORT RequestId: 77d0...  Duration: 14890.12 ms  Billed Duration: 14891 ms
       Memory Size: 256 MB  Max Memory Used: 101 MB

Configuration:  Timeout 15 s   EphemeralStorage 512 MB   Runtime python3.14`),
      steps: [
        'Duration is 14.9 seconds against a 15-second timeout: slightly larger files will be cut off with “Task timed out”.',
        'Memory use is far below the limit, but the work is CPU-bound, and CPU follows the memory setting. Raising memory to 1,024 MB gives roughly four times the CPU and usually a much shorter duration, often at similar cost because billing is memory multiplied by time.',
        'Raise the timeout as well, to leave headroom, but keep it tied to the real work: a timeout is a safety limit, not a performance setting.',
        'If the function fails with “No space left on device” while writing to `/tmp`, that is the third dial, ephemeral storage, and neither memory nor timeout affects it.',
      ],
    },
    {
      title: 'Sharing a library through a layer',
      goal: 'Two Python functions use the same validation package. Publish it once and reference it.',
      code: text(`validation-layer.zip
└── python/
    └── fieldrules/
        ├── __init__.py
        └── rules.py

aws lambda publish-layer-version --layer-name fieldrules --zip-file fileb://validation-layer.zip
  -> arn:aws:lambda:eu-central-1:123456789012:layer:fieldrules:3

Function configuration:  Layers: [ arn:aws:lambda:eu-central-1:123456789012:layer:fieldrules:3 ]`),
      steps: [
        'The top-level folder is `python/` because the Python runtime adds `/opt/python` to its search path. For Node.js the folder would be `nodejs/node_modules/`.',
        'Publishing returns an ARN that ends in a version number. Functions reference that exact version.',
        'When the package is fixed, publishing creates version 4. Each function keeps using version 3 until its configuration is updated, so a layer change is rolled out deliberately, function by function.',
        'The layer counts toward the 250 MB unzipped limit of every function that uses it.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Moving a function to a public subnet to get internet access',
      text: 'A public subnet routes to an internet gateway, but an internet gateway only serves resources with a public IP address, and Lambda’s network interfaces never have one. The function keeps timing out. Use private subnets with a route to a NAT gateway, or VPC endpoints for AWS services.',
    },
    {
      title: 'Treating a timeout as a permission problem',
      text: 'After a VPC attachment, a call to an AWS service that hangs until the function times out is missing a network path. Adding IAM permissions changes nothing, because the request never reaches the service. A permission problem answers at once with AccessDenied.',
    },
    {
      title: 'Editing $LATEST and expecting production to change',
      text: 'Production usually invokes an alias that points to a published version. A new environment variable or memory setting on `$LATEST` is invisible there until a version is published and the alias is updated. The same snapshot rule is why provisioned concurrency cannot be set on `$LATEST`.',
    },
    {
      title: 'Using reserved concurrency to make a function faster',
      text: 'Reserved concurrency does not initialize anything; it guarantees and caps capacity, and takes that capacity away from every other function in the account. Use provisioned concurrency against cold starts, and remember that a reserved value of 0 switches the function off.',
    },
    {
      title: 'Working around size limits by rearranging',
      text: 'The 4 KB limit covers all environment variables together, and the 250 MB limit covers the function and all layers together, so splitting a value over several variables or moving files into another layer does not help. Externalize large configuration, and use a container image for large dependencies.',
    },
  ],
  docs: [
    doc(
      'Giving Lambda functions access to resources in an Amazon VPC',
      'https://docs.aws.amazon.com/lambda/latest/dg/configuration-vpc.html',
    ),
    doc(
      'Enable internet access for VPC-connected Lambda functions',
      'https://docs.aws.amazon.com/lambda/latest/dg/configuration-vpc-internet.html',
    ),
    doc(
      'Working with Lambda environment variables',
      'https://docs.aws.amazon.com/lambda/latest/dg/configuration-envvars.html',
    ),
    doc(
      'Managing Lambda dependencies with layers',
      'https://docs.aws.amazon.com/lambda/latest/dg/chapter-layers.html',
    ),
    doc(
      'Augment Lambda functions using Lambda extensions',
      'https://docs.aws.amazon.com/lambda/latest/dg/lambda-extensions.html',
    ),
    doc(
      'Configuring reserved concurrency for a function',
      'https://docs.aws.amazon.com/lambda/latest/dg/configuration-concurrency.html',
    ),
    doc('Lambda quotas', 'https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html'),
    doc('Lambda runtimes', 'https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html'),
  ],
};

const lambdaIntegrationLesson: LessonSource = {
  skillId: 'awsd-lambda-integration',
  version: 1,
  versions: VERSIONS,
  summary:
    'How events reach a Lambda function (synchronously, asynchronously or through an event source mapping), what Lambda does when the function fails in each case, and how to keep failed events with destinations, dead-letter queues, retry limits and partial batch responses.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'The same handler can be invoked in three different ways, and what happens after an error depends entirely on which one is in use. Before reasoning about retries, find out who called the function and whether that caller is waiting for the answer.',
    },
    {
      kind: 'list',
      items: [
        'Synchronous: the caller invokes the function and waits for the result. API Gateway, an Application Load Balancer and an SDK `Invoke` call with the default type `RequestResponse` work this way. Lambda does not retry; the caller receives the error and decides.',
        'Asynchronous: the caller hands the event to Lambda and gets HTTP 202 back at once. Lambda puts the event on an internal queue and invokes the function later. Amazon S3 notifications, Amazon SNS and Amazon EventBridge work this way, as does `Invoke` with the type `Event`. Lambda retries for you.',
        'Poll-based: Lambda itself reads a queue or stream through an event source mapping and invokes the function with batches of records. Amazon SQS, Kinesis Data Streams and DynamoDB Streams work this way. The source keeps the records, so retry behavior follows the source and the mapping.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'For an asynchronous event, a function error (an exception or a timeout) is retried twice by default, about one minute and then two minutes after the previous attempt, so a failing function runs three times in total. `MaximumRetryAttempts` can lower that to 1 or 0. Separately, an event may wait in Lambda’s queue for at most the maximum event age, six hours by default and configurable down to 60 seconds. Throttling and service errors do not use up retry attempts: such events go back to the queue and are tried again with growing intervals until they run or become too old. When an event has failed its last attempt or expired, Lambda discards it, unless you told it where to send it.',
    },
    {
      kind: 'paragraph',
      text: 'There are two places to send it. A dead-letter queue (DLQ) is the older mechanism: a standard SQS queue or SNS topic configured on the function that receives the event itself with a few error attributes. A destination is the newer, richer one: Lambda sends a JSON invocation record containing the event, the response and the reason. An on-failure destination can be an SQS queue, an SNS topic, a Lambda function, an EventBridge event bus or an S3 bucket; an on-success destination can be any of those except S3. Both mechanisms are written with the function’s execution role, and both exist only for asynchronous invocations.',
    },
    {
      kind: 'paragraph',
      text: 'An event source mapping is a Lambda resource with its own settings. `BatchSize` is the most records per invocation, and `MaximumBatchingWindowInSeconds` (0 to 300) is how long Lambda may wait to fill a batch; the function is invoked when the batch is full, the window ends or the payload reaches 6 MB, whichever happens first. By default the batch succeeds or fails as a unit: if the handler throws, every record is retried. What “retried” means differs by source.',
    },
    {
      kind: 'list',
      items: [
        'SQS: the messages of a failed batch become visible in the queue again after the visibility timeout and are received again. A message that keeps failing is moved to a dead-letter queue only if the source queue has a redrive policy with a `maxReceiveCount`.',
        'Kinesis and DynamoDB Streams: records in a shard are processed in order, so Lambda retries the failed batch until it succeeds or the records expire from the stream, and nothing behind it in that shard is processed. One bad record can block a shard for as long as the stream retains it.',
      ],
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Every one of these paths can deliver an event more than once: asynchronous retries, messages that become visible again, stream batches that are retried from a checkpoint. Write handlers so that processing the same event twice is harmless.',
    },
  ],
  concepts: [
    {
      term: 'Synchronous errors',
      text: 'When the code throws during a synchronous invocation, the Invoke API still answers with HTTP status 200 and marks the failure in the `X-Amz-Function-Error` header (the `FunctionError` field in SDKs), with the error details as the payload. Callers that only look at the status code lose errors. A synchronous caller also has its own time limit: an API Gateway HTTP API waits at most 30 seconds for an integration, however long the function’s timeout is.',
    },
    {
      term: 'Asynchronous configuration',
      text: 'Retry attempts (0 to 2), maximum event age (60 seconds to 6 hours) and destinations are set in the function’s event invoke configuration, on `$LATEST`, a version or an alias. The DLQ is set in the function configuration itself. Prefer destinations for new work: more targets, and the record includes the response.',
    },
    {
      term: 'Who needs which permission',
      text: 'A service that pushes events (API Gateway, S3, SNS, EventBridge) must be allowed to invoke the function in the function’s resource-based policy. For an event source mapping nothing is pushed: Lambda polls with the function’s execution role, which needs the read actions of the queue or stream (managed policies such as `AWSLambdaSQSQueueExecutionRole` and `AWSLambdaDynamoDBExecutionRole` contain them). Writing to a destination or DLQ also uses the execution role, for example `sqs:SendMessage`.',
    },
    {
      term: 'Partial batch responses',
      text: 'With `ReportBatchItemFailures` in the mapping’s `FunctionResponseTypes`, the handler returns `batchItemFailures`, a list of `itemIdentifier` values, instead of throwing. For SQS the identifiers are message IDs and only those messages return to the queue. For streams the identifier is a sequence number: Lambda takes the lowest one reported as the new checkpoint and retries everything from that record onward, including later records that succeeded.',
    },
    {
      term: 'Stream error settings',
      text: 'On a Kinesis or DynamoDB Streams mapping, `MaximumRetryAttempts` and `MaximumRecordAgeInSeconds` (both unlimited by default) tell Lambda when to give up on a batch, `BisectBatchOnFunctionError` splits a failed batch in two to isolate a bad record, and an on-failure destination in the mapping’s `DestinationConfig` records what was skipped. For SQS and SNS destinations that record is metadata (stream, shard, sequence numbers), not the data.',
    },
    {
      term: 'SQS mapping settings',
      text: 'A standard queue allows batch sizes up to 10,000, but anything above 10 needs a batching window of at least one second. Set the queue’s visibility timeout to at least six times the function timeout so a batch is not redelivered while it is still being processed. A maximum concurrency on the mapping (2 to 1,000) limits how many invocations that queue may drive, without throttling the function’s other callers.',
    },
    {
      term: 'Event filtering',
      text: 'Filter criteria on a mapping (up to five patterns by default, combined with OR) make Lambda invoke the function only for matching records. Inside one pattern all fields must match. Records that do not match are dropped: for SQS the message is deleted from the queue; for streams the iterator moves past it. Filtering is therefore not a way to share one queue between two consumers.',
    },
    {
      term: 'DynamoDB Streams as a source',
      text: 'The table’s stream view type decides what each record carries: `KEYS_ONLY`, `NEW_IMAGE`, `OLD_IMAGE` or `NEW_AND_OLD_IMAGES`. A stream keeps records for 24 hours. A new mapping starts at `LATEST` (only changes from now on) or `TRIM_HORIZON` (the oldest record still in the stream).',
    },
  ],
  examples: [
    {
      title: 'Asynchronous error handling for an S3-triggered function',
      goal: 'Thumbnails are generated when images are uploaded. A corrupt image should be tried once more, not twice, and failures must be kept with the error.',
      code: yaml(`ThumbnailAsyncConfig:
  Type: AWS::Lambda::EventInvokeConfig
  Properties:
    FunctionName: !Ref ThumbnailFunction
    Qualifier: live
    MaximumRetryAttempts: 1
    MaximumEventAgeInSeconds: 1800
    DestinationConfig:
      OnFailure:
        Destination: !GetAtt ThumbnailFailures.Arn   # SQS queue`),
      steps: [
        'S3 invokes asynchronously, so these settings apply. They would do nothing for a function behind API Gateway.',
        'One retry means two attempts. If both fail, Lambda sends an invocation record to the queue with the condition `RetriesExhausted`, the S3 event and the error the function returned.',
        'If the function is throttled for a long time, events wait in Lambda’s queue. After 30 minutes an event expires and a record of it goes to the same queue, even though the function never ran for it.',
        'The execution role must allow `sqs:SendMessage` on the queue. If it does not, the records are lost and only the `DestinationDeliveryFailures` metric shows it.',
      ],
    },
    {
      title: 'A partial batch response for SQS',
      goal: 'Process a batch of queue messages so that one bad message does not cause the good ones to be processed again.',
      code: text(`def handler(event, context):
    failures = []
    for record in event["Records"]:
        try:
            apply_refund(json.loads(record["body"]))
        except Exception:
            failures.append({"itemIdentifier": record["messageId"]})
    return {"batchItemFailures": failures}

# Event source mapping:  FunctionResponseTypes: [ReportBatchItemFailures]
# Source queue:          RedrivePolicy { deadLetterTargetArn: ..., maxReceiveCount: 4 }`),
      steps: [
        'Each record is handled in its own try block, and the handler returns normally with the IDs of the messages that failed.',
        'Lambda deletes the other messages and leaves the reported ones in the queue; they become visible again after the visibility timeout.',
        'The mapping must list `ReportBatchItemFailures`. Without it, the returned object is ignored and a normal return counts as “all succeeded”.',
        'The dead-letter queue belongs to the source queue: after four receives SQS moves the message there. The function’s own DLQ setting is not used on this path.',
        'An empty list means the whole batch succeeded. For a FIFO queue, stop at the first failure and report it and every message after it, to preserve order.',
      ],
    },
    {
      title: 'Keeping a stream moving past a bad record',
      goal: 'Configure a Kinesis mapping so that a record the code cannot process is isolated and recorded instead of blocking its shard.',
      code: yaml(`OrdersStreamMapping:
  Type: AWS::Lambda::EventSourceMapping
  Properties:
    EventSourceArn: !GetAtt OrdersStream.Arn
    FunctionName: !Ref FulfilmentFunction
    StartingPosition: TRIM_HORIZON
    BatchSize: 50
    MaximumBatchingWindowInSeconds: 5
    BisectBatchOnFunctionError: true
    MaximumRetryAttempts: 5
    FunctionResponseTypes:
      - ReportBatchItemFailures
    DestinationConfig:
      OnFailure:
        Destination: !Ref StreamFailuresTopic   # SNS topic`),
      steps: [
        'With the defaults (unlimited retries, no bisecting) a failing batch is retried until its records leave the stream, and the shard waits behind it.',
        'Bisecting halves a failed batch on each retry, so the healthy records get through and the bad one ends up alone.',
        'After five retries Lambda gives up on what is left, publishes a record describing the shard and sequence number range to the topic, and continues with the shard.',
        'The topic receives metadata only. To inspect the payload, read the stream at that sequence number before the retention period ends, or use an S3 bucket as the destination, which receives the full invocation record.',
        'With partial batch responses, the handler reports the sequence number of the first record that failed; Lambda restarts from there, so earlier records are not repeated.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Expecting retries or a DLQ behind an API',
      text: 'A function behind API Gateway is invoked synchronously. Lambda’s retry attempts, event age, destinations and DLQ are never involved; the client gets the error. If work must survive failures, accept the request, put it on a queue and process it asynchronously.',
    },
    {
      title: 'Configuring the function’s DLQ for an SQS trigger',
      text: 'With a queue as the source, failed messages go back to that queue. The function’s dead-letter setting is ignored. Give the source queue a redrive policy, otherwise a poison message circulates until its retention period ends.',
    },
    {
      title: 'Returning batchItemFailures without enabling it',
      text: 'If the mapping does not include `ReportBatchItemFailures`, Lambda only looks at whether the handler threw. A normal return then marks every record as done, including the ones the code reported, and they are lost.',
    },
    {
      title: 'Assuming a stream retries only the reported records',
      text: 'Streams keep order by checkpointing. Reporting two failed records makes Lambda restart at the earlier one, and every record after it is delivered again, also those that had succeeded. Make stream handlers idempotent or stop at the first failure.',
    },
    {
      title: 'Putting the permission on the wrong side',
      text: 'Adding `lambda:InvokeFunction` to the execution role does not let S3 or API Gateway call the function; that needs a statement in the function’s resource-based policy. Conversely, a resource-based policy does not let an event source mapping read a stream; that needs the execution role.',
    },
  ],
  docs: [
    doc(
      'How Lambda handles errors and retries with asynchronous invocation',
      'https://docs.aws.amazon.com/lambda/latest/dg/invocation-async-error-handling.html',
    ),
    doc(
      'Capturing records of Lambda asynchronous invocations',
      'https://docs.aws.amazon.com/lambda/latest/dg/invocation-async-retain-records.html',
    ),
    doc(
      'How Lambda processes records from stream and queue-based event sources',
      'https://docs.aws.amazon.com/lambda/latest/dg/invocation-eventsourcemapping.html',
    ),
    doc(
      'Handling errors for an SQS event source in Lambda',
      'https://docs.aws.amazon.com/lambda/latest/dg/services-sqs-errorhandling.html',
    ),
    doc(
      'Retain discarded batch records for a Kinesis Data Streams event source',
      'https://docs.aws.amazon.com/lambda/latest/dg/kinesis-on-failure-destination.html',
    ),
    doc(
      'Control which events Lambda sends to your function',
      'https://docs.aws.amazon.com/lambda/latest/dg/invocation-eventfiltering.html',
    ),
    doc(
      'Invoking a Lambda function using an Amazon API Gateway endpoint',
      'https://docs.aws.amazon.com/lambda/latest/dg/services-apigateway.html',
    ),
    doc(
      'Using AWS Lambda with Amazon DynamoDB',
      'https://docs.aws.amazon.com/lambda/latest/dg/with-ddb.html',
    ),
  ],
};

const dataStoresLesson: LessonSource = {
  skillId: 'awsd-data-stores',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to choose between Amazon S3, DynamoDB, Amazon RDS and Amazon ElastiCache from the way data is read and written, which cache and caching strategy go with each store, and how to let the stores expire, archive and retain data on their own.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Choosing a data store starts from access patterns: the concrete list of reads and writes the application performs. For each one, note what the request knows (an id, a key, a range, an arbitrary condition), how large the data is, how fast the answer must be, how often it happens and whether the data may be lost. Stores differ in which of those questions they answer cheaply, so the list usually decides.',
    },
    {
      kind: 'list',
      items: [
        'Amazon S3 is an object store. It keeps whole objects (files of any type, from bytes to terabytes) under a key, durably and at low cost, and serves them over HTTPS. An object is replaced as a whole; there are no partial updates and no queries over content. Use it for uploads, images, documents, logs, backups and exports.',
        'Amazon DynamoDB is a key-value and document database. It reads and writes small items (up to 400 KB) by primary key in single-digit milliseconds at any scale, with nothing to manage. It is efficient only for access patterns designed into its keys and indexes; it has no joins and no ad hoc queries.',
        'Amazon RDS is a managed relational database (PostgreSQL, MySQL and others). It answers SQL: joins across tables, filters on any column, aggregation, multi-row transactions. It scales by instance size and read replicas and uses connections, which need pooling.',
        'Amazon ElastiCache is an in-memory store (Valkey, Redis OSS or Memcached). It answers in well under a millisecond and offers structures such as counters, sets and sorted sets. Memory is expensive and contents can be lost or evicted, so it holds copies and short-lived data, not the system of record.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Many applications combine them: a large file in S3 with a DynamoDB item that holds its metadata and object key; a relational database for orders with a cache in front of its slowest queries. Combining is not indecision, it is giving each access pattern to the store that serves it.',
    },
    {
      kind: 'paragraph',
      text: 'A cache is a faster copy of data placed in front of a slower or more expensive store. Which cache to use follows from the store: ElastiCache in front of RDS (or any computed result), DynamoDB Accelerator (DAX) in front of DynamoDB, and Amazon CloudFront in front of S3. Every cache raises the same two questions: when is an entry put in, and how does it stop being wrong?',
    },
    {
      kind: 'list',
      items: [
        'Lazy loading (cache-aside): read the cache; on a miss read the store, put the result in the cache, return it. Only requested data is cached and an empty cache is harmless, but the first read is slow and entries can be stale.',
        'Write-through: whenever the application writes the store, it also writes the cache. Reads are fresh, but data nobody reads fills the cache, and a new or replaced node has nothing until data is written again.',
        'Time to live (TTL): give each entry an expiry. It bounds how long a stale or unused entry can survive, whichever strategy filled it.',
        'Invalidation: delete (or overwrite) an entry at the moment the underlying data changes, so the next read reloads it.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'In practice the strategies are combined: lazy loading on a miss so the cache can always be rebuilt, write-through or invalidation on writes for freshness, and a TTL as the safety net.',
    },
    {
      kind: 'paragraph',
      text: 'The third topic is the data lifecycle: most data loses value over time, and each store has a way to act on age without application code. S3 has Lifecycle rules, DynamoDB has TTL, and queues, streams and log groups have retention periods. Knowing the defaults matters, because some keep data forever and some delete it sooner than expected.',
    },
  ],
  concepts: [
    {
      term: 'S3 Lifecycle rules',
      text: 'A bucket’s lifecycle configuration is a list of rules. Each rule has a filter (a key prefix, tags, object size, or none for the whole bucket) and actions counted in days from the object’s creation: transition actions move objects to a cheaper storage class (for example `STANDARD_IA`, then `GLACIER`, which is S3 Glacier Flexible Retrieval), and expiration actions delete them. `AbortIncompleteMultipartUpload` removes the parts of uploads that were started and never finished, which are billed but invisible in listings.',
    },
    {
      term: 'Lifecycle in versioned buckets',
      text: 'With versioning enabled, `Expiration` does not remove data: S3 adds a delete marker, and the previous data stays as a noncurrent version. `NoncurrentVersionExpiration` (and `NoncurrentVersionTransition`) act on those older versions after a number of days as noncurrent. A complete cleanup rule for a versioned bucket needs both.',
    },
    {
      term: 'S3 Object Lock',
      text: 'Retention in the other sense: preventing deletion. Object Lock (which requires versioning) protects an object version until a retain-until date. In governance mode, principals with a special permission can still remove the protection; in compliance mode nobody can, not even the root user. A legal hold protects a version with no end date until it is removed.',
    },
    {
      term: 'DynamoDB TTL',
      text: 'Enable TTL on a table and name an attribute; each item stores its expiry in that attribute as a Number in Unix epoch seconds. DynamoDB deletes expired items in the background, typically within a few days of expiry, without consuming write capacity. Until then they are still returned, so reads that must be exact also check the timestamp.',
    },
    {
      term: 'Retention periods elsewhere',
      text: 'An SQS queue keeps a message for 4 days by default (configurable up to 14 days) and then deletes it, consumed or not. A Kinesis data stream keeps records for 24 hours by default (extendable up to 365 days). CloudWatch Logs keeps log events indefinitely until a retention period is set on the log group. Automated RDS backups are kept for a configurable number of days, up to 35.',
    },
    {
      term: 'DynamoDB Accelerator (DAX)',
      text: 'An in-memory cache for DynamoDB with a DynamoDB-compatible client, so adopting it is mostly a client swap. It has an item cache (for `GetItem`) and a query cache, with a default TTL of five minutes, and it is write-through for writes made through it. It serves only eventually consistent reads from memory; strongly consistent reads are passed to DynamoDB. It helps read-heavy workloads that repeat keys and does little for write-heavy ones.',
    },
    {
      term: 'CloudFront in front of S3',
      text: 'CloudFront caches objects at edge locations near users for a lifetime taken from the `Cache-Control` header or the cache policy. A changed object under the same URL is not seen until the cached copy expires, unless you create an invalidation. The more robust approach is versioned file names: content that changes gets a new name, so it can be cached for a long time, while the one file with a stable name (the entry page) gets a short lifetime.',
    },
  ],
  examples: [
    {
      title: 'Choosing stores from an access pattern list',
      goal: 'A podcast application needs storage for audio files, episode metadata, listener statistics and “now playing” counters. Give each access pattern to a store.',
      code: text(`Access pattern                                         Store
Upload and stream an episode's audio (80-200 MB)       S3 (object by key), CloudFront in front
Get episode metadata by episodeId; list by showId      DynamoDB (key lookup, query by key)
Finance: revenue per advertiser per month, ad hoc      RDS (SQL joins and GROUP BY)
Listeners right now per episode, updated every second  ElastiCache (in-memory counters)`),
      steps: [
        'Audio is large, written once and read whole: an object. A DynamoDB item could not hold it (400 KB limit), and a database column would be costly.',
        'Episode metadata is small and always addressed by a known key, with predictable queries, at any request rate: DynamoDB. The item stores the S3 key of the audio.',
        'Finance questions change from week to week and combine several entities. Only a relational database answers arbitrary joins and aggregates without a redesign.',
        'A per-second counter is tiny, extremely hot and can be recomputed; an in-memory store handles it without loading the durable stores.',
      ],
    },
    {
      title: 'Lazy loading with a TTL, plus invalidation on write',
      goal: 'Cache customer records from a relational database so that reads are fast, an empty cache is safe, and an update is visible immediately.',
      code: text(`def get_customer(customer_id):
    key = f"customer:{customer_id}"
    hit = cache.get(key)
    if hit is not None:
        return json.loads(hit)                 # cache hit
    record = db.fetch_customer(customer_id)    # cache miss: go to the database
    cache.set(key, json.dumps(record), ex=900) # store for 15 minutes
    return record

def update_customer(customer_id, changes):
    db.update_customer(customer_id, changes)   # database first: source of truth
    cache.delete(f"customer:{customer_id}")    # next read reloads the record`),
      steps: [
        'The read path is lazy loading: a miss costs three steps (cache, database, cache write), a hit costs one.',
        'The 15-minute TTL bounds staleness for anything that changes without passing through `update_customer`, and lets unused entries leave the cache.',
        'The write path invalidates the entry, so readers never wait for the TTL after a normal update. Writing the new value to the cache instead of deleting it would be write-through.',
        'If the cache is emptied or a node is replaced, nothing breaks: every read falls back to the database and refills the cache.',
      ],
    },
    {
      title: 'A lifecycle configuration for a versioned bucket',
      goal: 'Keep reports cheap as they age, delete them after three years, keep overwritten versions for 60 days, and clean up abandoned uploads.',
      code: json(`{
  "Rules": [
    {
      "ID": "reports-aging",
      "Status": "Enabled",
      "Filter": { "Prefix": "reports/" },
      "Transitions": [
        { "Days": 60, "StorageClass": "STANDARD_IA" },
        { "Days": 365, "StorageClass": "DEEP_ARCHIVE" }
      ],
      "Expiration": { "Days": 1095 },
      "NoncurrentVersionExpiration": { "NoncurrentDays": 60 },
      "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 7 }
    }
  ]
}`),
      steps: [
        'The filter limits the rule to keys under `reports/`; other objects in the bucket are untouched.',
        'Transitions follow object age: infrequent access after two months, deep archive after a year.',
        'At 1,095 days the current version expires. Because the bucket is versioned, that adds a delete marker and makes the data a noncurrent version.',
        'Noncurrent versions, whether created by that expiration or by an overwrite, are permanently deleted 60 days later. Without this action the bucket would never shrink.',
        'Parts of multipart uploads that were not completed within a week are removed.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Choosing the store before listing the access patterns',
      text: 'Picking DynamoDB because it is serverless, and then needing reports that filter on arbitrary attributes, leads to table scans; picking a relational database for simple key lookups at huge scale leads to capacity and connection work. Write the reads and writes down first.',
    },
    {
      title: 'Using a cache as the only copy',
      text: 'An in-memory cache can lose data on node failure, eviction or expiry. Anything that must survive lives in a durable store, with the cache in front of it and a read path that can rebuild the cache from that store.',
    },
    {
      title: 'Caching without an expiry or invalidation',
      text: 'An entry that is written once and never expires is wrong forever after the first change that bypasses the cache. Decide how stale each kind of data may be, set a TTL to match, and invalidate on writes where staleness is not acceptable.',
    },
    {
      title: 'Expecting DAX to speed up strongly consistent reads',
      text: 'DAX answers eventually consistent reads from memory and forwards strongly consistent ones to DynamoDB. Code that sets `ConsistentRead` on every call gets no benefit from the cluster it pays for.',
    },
    {
      title: 'Treating TTL and expiration as precise timers',
      text: 'DynamoDB TTL removes items some time after they expire, and S3 Lifecycle actions run in the background as well. If an expired item must not be used, check its timestamp when reading. And store the TTL in seconds: a value in milliseconds is a date in the far future.',
    },
  ],
  docs: [
    doc(
      'Managing the lifecycle of objects in Amazon S3',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html',
    ),
    doc(
      'Locking objects with S3 Object Lock',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html',
    ),
    doc(
      'Using time to live (TTL) in DynamoDB',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html',
    ),
    doc(
      'Caching strategies for Amazon ElastiCache',
      'https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html',
    ),
    doc(
      'In-memory acceleration with DynamoDB Accelerator (DAX)',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.html',
    ),
    doc(
      'Invalidate files to remove content from CloudFront',
      'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Invalidation.html',
    ),
    doc(
      'Amazon SQS message quotas',
      'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/quotas-messages.html',
    ),
  ],
};

const dynamodbLesson: LessonSource = {
  skillId: 'awsd-dynamodb',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to configure and use a DynamoDB table from application code: choosing partition and sort keys, adding local and global secondary indexes, reading with the right consistency, querying and paginating instead of scanning, writing conditionally, and avoiding hot partitions and throttling.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A DynamoDB table stores items, and an item is a set of attributes. The only structure the table enforces is the primary key, which identifies each item. It is either a partition key alone, or a partition key together with a sort key (a composite key); in the second case many items can share a partition key value as long as their sort keys differ. Every other attribute is free-form: items in one table may have different attributes, and nothing but key attributes is declared in the table definition.',
    },
    {
      kind: 'paragraph',
      text: 'The partition key decides where an item lives. DynamoDB hashes its value and stores the item on the partition that owns that hash range; all items with the same partition key value sit together, ordered by sort key. This one fact explains most of the service:',
    },
    {
      kind: 'list',
      items: [
        'Reading by full key (`GetItem`) goes straight to one item on one partition.',
        '`Query` reads the items of one partition key value, in sort key order, optionally narrowed by a condition on the sort key. It needs the partition key value.',
        '`Scan` reads every item of the table or index, partition by partition. Its cost grows with the table, not with the result.',
        'Throughput is spread over partitions, and one partition can deliver only a limited amount (about 3,000 read units and 1,000 write units per second). Traffic concentrated on one key value is throttled even when the table as a whole is idle: a hot partition.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'A good partition key therefore has high cardinality (many distinct values) and receives evenly spread traffic: a user id, an order id, a device id. A status, a country or a date has few values and concentrates items and requests. When a naturally good key still has a few extremely busy values, write sharding spreads one value over several by appending a suffix, at the price of reading all suffixes.',
    },
    {
      kind: 'paragraph',
      text: 'Access patterns that the primary key cannot serve get a secondary index, a copy of selected attributes organized under a different key. A local secondary index (LSI) keeps the table’s partition key and offers another sort key. A global secondary index (GSI) has its own partition key (and optional sort key). They differ in ways that matter when choosing:',
    },
    {
      kind: 'list',
      items: [
        'LSI: defined only when the table is created; up to 5 per table; shares the table’s capacity; supports strongly consistent reads; limits all items with the same partition key value to 10 GB in total.',
        'GSI: can be added or removed at any time; 20 per table by default; has its own capacity in provisioned mode; is updated asynchronously, so it supports only eventually consistent reads; contains only items that have its key attributes (a sparse index).',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Reads are eventually consistent by default: a read shortly after a write may not show it yet. Setting `ConsistentRead` to true on `GetItem`, `Query` or `Scan` requests a strongly consistent read, which reflects every acknowledged write and costs twice as much. It is available on tables and LSIs, and is rejected on GSIs.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Capacity arithmetic: one read unit is one strongly consistent read per second of an item up to 4 KB, or two eventually consistent reads; one write unit is one write per second of an item up to 1 KB. Sizes round up to the next step, and transactional operations cost double.',
    },
  ],
  concepts: [
    {
      term: 'Projections',
      text: 'An index always contains its own key and the table’s key. The projection adds more: `KEYS_ONLY` (nothing else), `INCLUDE` (a named list of attributes) or `ALL`. A query on a GSI can return only projected attributes. A query on an LSI can ask for others, and DynamoDB fetches them from the table at the cost of reading each full item. Project what the query displays: small entries are cheap to read, and an update to an attribute that is not projected causes no index write.',
    },
    {
      term: 'Filter expressions and Limit',
      text: 'A `FilterExpression` removes items after they have been read. It does not reduce the capacity consumed and it is applied after `Limit`, so a page can contain fewer items than the limit, or none. The response shows both numbers: `ScannedCount` (read) and `Count` (returned). A filter is fine for trimming a small result; it is not a substitute for a key or an index.',
    },
    {
      term: 'Pagination',
      text: 'A `Query` or `Scan` call returns at most 1 MB of data. If more remains, the response includes `LastEvaluatedKey`; pass it as `ExclusiveStartKey` to continue. The result is complete only when a response has no `LastEvaluatedKey`. An empty page is not the end.',
    },
    {
      term: 'Conditional writes',
      text: 'A `ConditionExpression` on `PutItem`, `UpdateItem` or `DeleteItem` is evaluated against the current item atomically with the write. If it is false, the write is rejected with `ConditionalCheckFailedException`, which is an answer and not a transient error: SDKs do not retry it. Conditions replace read-then-write sequences, which race under concurrency. Without a condition, `PutItem` silently replaces an item with the same key.',
    },
    {
      term: 'Capacity modes and throttling',
      text: 'In on-demand mode you pay per request and the table adapts to traffic; it can serve up to about double its previous peak immediately, so an extreme sudden jump may be throttled unless the table was pre-warmed. In provisioned mode you set read and write units (usually with auto scaling), which is cheaper for steady traffic; requests above them fail with `ProvisionedThroughputExceededException`. The SDKs retry throttling errors with backoff. Batch operations report throttled parts in `UnprocessedItems` or `UnprocessedKeys` of a successful response, and the code must resend them.',
    },
    {
      term: 'Index capacity',
      text: 'Every table write that changes an indexed attribute is also a write to the index. In provisioned mode a GSI with too little write capacity throttles writes to the base table, so give it at least as much as the table’s write load on indexed items. A GSI keyed on a low-cardinality attribute can be a hot partition of its own.',
    },
    {
      term: 'Time to Live (TTL)',
      text: 'With TTL enabled on an attribute, DynamoDB deletes items some time after the epoch-seconds timestamp stored there, at no write cost. The deletions appear in the table’s stream as `REMOVE` records whose `userIdentity` names the service principal `dynamodb.amazonaws.com`, which distinguishes them from deletes made by applications.',
    },
  ],
  examples: [
    {
      title: 'Keys and indexes from access patterns',
      goal: 'A helpdesk application needs: a ticket by id; a customer’s tickets by creation time; an agent’s open tickets by due date. Define the table.',
      code: yaml(`TicketsTable:
  Type: AWS::DynamoDB::Table
  Properties:
    BillingMode: PAY_PER_REQUEST
    AttributeDefinitions:
      - { AttributeName: customerId, AttributeType: S }
      - { AttributeName: createdAt, AttributeType: S }
      - { AttributeName: openAgentId, AttributeType: S }
      - { AttributeName: dueAt, AttributeType: S }
    KeySchema:
      - { AttributeName: customerId, KeyType: HASH }
      - { AttributeName: createdAt, KeyType: RANGE }
    GlobalSecondaryIndexes:
      - IndexName: OpenByAgent
        KeySchema:
          - { AttributeName: openAgentId, KeyType: HASH }
          - { AttributeName: dueAt, KeyType: RANGE }
        Projection:
          ProjectionType: INCLUDE
          NonKeyAttributes: [subject, priority]`),
      steps: [
        '`HASH` marks a partition key and `RANGE` a sort key. The table key serves “a customer’s tickets by creation time” with one Query, and a single ticket with customer id plus timestamp.',
        'Only the four key attributes are listed in `AttributeDefinitions`; `subject`, `priority` and the rest are just written on items.',
        'The index is sparse by design: `openAgentId` is set only while a ticket is open and removed when it closes, so the index holds exactly the open tickets, and no filter on status is needed.',
        'The projection includes the two attributes the agent’s list shows. The list is read from small index entries, and edits to a ticket’s long description never write to the index.',
        'Agent ids have high cardinality. An index keyed on the status itself would put all open tickets under one key value.',
      ],
    },
    {
      title: 'Querying with pagination',
      goal: 'Read all of one customer’s tickets from 2026, however many there are.',
      code: text(`items, start_key = [], None
while True:
    params = {
        "KeyConditionExpression": Key("customerId").eq("C-880")
                                  & Key("createdAt").begins_with("2026"),
        "ConsistentRead": True,
    }
    if start_key:
        params["ExclusiveStartKey"] = start_key
    page = table.query(**params)
    items.extend(page["Items"])
    start_key = page.get("LastEvaluatedKey")
    if start_key is None:
        break`),
      steps: [
        'The key condition has an equality on the partition key and a `begins_with` on the sort key, so DynamoDB reads only this customer’s 2026 tickets.',
        'The read is on the base table, so `ConsistentRead` is allowed and includes tickets written a moment ago, for double the read cost.',
        'Each call returns up to 1 MB. The loop ends only when `LastEvaluatedKey` is absent; it never looks at whether a page happened to be empty.',
        'Adding `ScanIndexForward=False` would return the newest tickets first, and with `Limit=1` just the latest one.',
      ],
    },
    {
      title: 'A conditional update instead of read-then-write',
      goal: 'Let an agent claim a ticket only if nobody else has claimed it, without a race between two agents.',
      code: text(`table.update_item(
    Key={"customerId": "C-880", "createdAt": "2026-12-04T09:31:55Z"},
    UpdateExpression="SET openAgentId = :me, claimedAt = :now",
    ConditionExpression="attribute_not_exists(openAgentId)",
    ExpressionAttributeValues={":me": "A-12", ":now": "2026-12-04T10:02:11Z"},
)

# Second agent, same moment:
# botocore.exceptions.ClientError: ConditionalCheckFailedException`),
      steps: [
        'DynamoDB checks the condition and applies the update as one atomic step, so exactly one of two simultaneous claims succeeds.',
        'The loser receives `ConditionalCheckFailedException`. The application reports “already claimed”; retrying the same request would fail again.',
        'A version that first reads the ticket and then writes has a gap between the two calls in which both agents see an unclaimed ticket.',
        'Because the update sets `openAgentId`, the ticket also appears in the `OpenByAgent` index shortly afterwards (the index is eventually consistent).',
      ],
    },
    {
      title: 'Estimating provisioned capacity',
      goal: 'Work out the read and write units for a table whose items are about 2.5 KB.',
      code: text(`Item size 2.5 KB
Reads:   600 per second, eventually consistent
         2.5 KB rounds up to 4 KB  -> 1 unit per strongly consistent read
         eventually consistent     -> 0.5 unit per read
         600 x 0.5                  = 300 RCU

Writes:  80 per second
         2.5 KB rounds up to 3 KB  -> 3 units per write
         80 x 3                     = 240 WCU`),
      steps: [
        'Reads are measured in 4 KB steps and writes in 1 KB steps, each rounded up per item.',
        'Eventually consistent reads cost half; asking for strong consistency here would double the read requirement to 600.',
        'A GSI in provisioned mode needs its own figures, based on the size of its projected entries and on how many writes touch indexed attributes.',
        'These totals assume evenly spread keys. If one key value takes most of the traffic, it is throttled at the partition’s limit long before the table’s total is reached.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'A low-cardinality partition key',
      text: 'Keys such as status, type or date put most items on a few partitions. The table throttles while its metrics show spare capacity. Choose a key with many evenly used values, and move low-cardinality attributes into the sort key or into a composite key value.',
    },
    {
      title: 'Using Scan with a filter as a query',
      text: 'A Scan reads, and charges for, the whole table and then discards what the filter rejects. It gets slower and more expensive as data grows. If the application needs to find items by an attribute, that attribute belongs in a key or an index.',
    },
    {
      title: 'Stopping at the first page',
      text: 'Code that uses the items of a single `Query` or `Scan` response works in tests with little data and silently loses results in production. Always loop on `LastEvaluatedKey`, and do not treat an empty page as the end.',
    },
    {
      title: 'Asking a GSI for strong consistency',
      text: 'A GSI lags the table slightly and rejects `ConsistentRead`. If a screen must show a write immediately, read the base table or an LSI with a consistent read, or design the flow so that a short delay is acceptable.',
    },
    {
      title: 'Ignoring unprocessed items in batches',
      text: '`BatchWriteItem` and `BatchGetItem` succeed even when part of the batch was throttled, returning the remainder in `UnprocessedItems` or `UnprocessedKeys`. Resend that remainder with exponential backoff until it is empty.',
    },
  ],
  docs: [
    doc(
      'Core components of Amazon DynamoDB',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.CoreComponents.html',
    ),
    doc(
      'Best practices for designing and using partition keys effectively',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html',
    ),
    doc(
      'Using global secondary indexes in DynamoDB',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html',
    ),
    doc(
      'Local secondary indexes',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/LSI.html',
    ),
    doc(
      'DynamoDB read consistency',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadConsistency.html',
    ),
    doc(
      'Paginating table query results in DynamoDB',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Query.Pagination.html',
    ),
    doc(
      'DynamoDB condition expressions',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Expressions.ConditionExpressions.html',
    ),
    doc(
      'DynamoDB on-demand capacity mode',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/on-demand-capacity-mode.html',
    ),
  ],
};

export const lambdaDataLessons: readonly LessonSource[] = [
  lambdaConfigurationLesson,
  lambdaIntegrationLesson,
  dataStoresLesson,
  dynamodbLesson,
];
