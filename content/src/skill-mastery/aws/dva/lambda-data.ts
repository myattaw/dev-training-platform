import type { QuestionSource } from '@pracstack/content-model';
import { json, plain, yaml } from '../../helpers';
import { configBlankFamily, scenarioFamily, selectFamily } from './builders';

/*
 * DVA-C03 tasks 1.2 and 1.3: configuring Lambda functions and attaching them
 * to a VPC (1.2.1, 1.2.2), event lifecycles, errors and integrations (1.2.3,
 * 1.2.4), choosing data stores, caches and data lifecycles (1.3.1 to 1.3.3),
 * and configuring DynamoDB for applications (1.3.4). Limits and defaults were
 * checked against docs.aws.amazon.com in December 2026.
 */

const lambdaConfiguration: readonly QuestionSource[] = [
  // 1.2.1
  ...scenarioFamily(
    'awsd-lambda-configuration-vpc-attach',
    3,
    'A function reaches a private resource through network interfaces in the subnets you list, and security groups decide which connections are allowed.',
    [
      {
        key: 'missing-vpc-config',
        difficulty: 2,
        question:
          'The function below must query an Amazon RDS database that has no public endpoint and lives in private subnets of the company VPC. Every connection attempt times out. What is missing from the template?',
        code: yaml(`ReportFunction:
  Type: AWS::Serverless::Function
  Properties:
    Handler: report.handler
    Runtime: python3.14
    Timeout: 30
    Environment:
      Variables:
        DB_HOST: reports.cluster-c9x2.eu-west-1.rds.amazonaws.com
    Policies:
      - AWSLambdaVPCAccessExecutionRole`),
        correct:
          'A `VpcConfig` with subnet IDs and security group IDs, so the function is attached to the VPC',
        wrong: [
          'A `FunctionUrlConfig`, so the database can open a connection back to the function',
          'A larger `MemorySize`, because database drivers need more network bandwidth',
          'A `DB_PORT` environment variable, because Lambda blocks database ports without one',
        ],
        why: 'By default a function runs outside your VPC and can only reach public endpoints. To reach a private database it must be attached to the VPC with `VpcConfig`, which lists the subnets and security groups for its network interfaces. The managed policy alone grants permissions but attaches nothing. A function URL is for calling the function, and memory or an extra variable does not create a network path.',
      },
      {
        key: 'eni-permissions',
        question:
          'A developer adds a `VpcConfig` to an existing function with the AWS CLI. The update is rejected, as summarized below. What fixes it?',
        code: plain(`$ aws lambda update-function-configuration --function-name ledger-sync \\
    --vpc-config SubnetIds=subnet-0a11,subnet-0b22,SecurityGroupIds=sg-0f00fn

Result: rejected. The error says that the function's execution role is not
allowed to create network interfaces in Amazon EC2.`),
        correct:
          'Attach the `AWSLambdaVPCAccessExecutionRole` managed policy (or equivalent EC2 network interface permissions) to the execution role',
        wrong: [
          'Add an inbound rule for the Lambda service to the security group named in the configuration',
          'Give the developer’s own IAM user the `ec2:CreateNetworkInterface` permission and run the command again',
          'Create the elastic network interface by hand in each subnet before updating the function',
        ],
        why: 'Lambda creates and manages the network interfaces of a VPC-attached function by using the function’s execution role, so that role needs the EC2 network interface permissions that `AWSLambdaVPCAccessExecutionRole` contains. The developer’s own permissions are not what the message names, security group rules do not grant API permissions, and the interfaces are managed by Lambda, not created by hand.',
      },
      {
        key: 'db-security-group',
        difficulty: 4,
        question:
          'A function is attached to the same private subnets as a PostgreSQL database. Connections from the function time out, while the application servers connect normally. Given the configuration below, what should change?',
        code: plain(`Function VpcConfig
  SubnetIds:        subnet-0a11 (private), subnet-0b22 (private)
  SecurityGroupIds: sg-0f00fn

Security group sg-0f00fn (function)
  Inbound:  none
  Outbound: all traffic to 0.0.0.0/0

Security group sg-0d00db (database)
  Inbound:  TCP 5432 from sg-0a00app
  Outbound: all traffic to 0.0.0.0/0`),
        correct: 'Add an inbound rule to `sg-0d00db` that allows TCP 5432 from `sg-0f00fn`',
        wrong: [
          'Add an inbound rule to `sg-0f00fn` that allows TCP 5432 from `sg-0d00db`',
          'Move the function to public subnets so that it receives a routable address',
          'Add an outbound rule to `sg-0d00db` that allows TCP 5432 to `sg-0f00fn`',
        ],
        why: 'The function opens the connection, so the database’s security group must allow inbound traffic on the database port from the function’s security group; today it only trusts the application servers. The function’s outbound rule already allows the traffic, and security groups are stateful, so no inbound rule on the function and no outbound rule on the database is needed. Subnet placement is not the problem: both are in the same VPC.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-lambda-configuration-vpc-outbound',
    4,
    'After a function is attached to a VPC, every outbound call follows the route tables of its subnets. Ask where each destination lives and which route leads there.',
    [
      {
        key: 'partner-api-nat',
        difficulty: 3,
        question:
          'A function was attached to private subnets to reach a cache cluster. Since then its HTTPS call to a shipping company’s public API ends as shown. The route table of the subnets has only the local VPC route. What gives the function access to that API?',
        code: plain(`2026-12-02T08:41:13.220Z  a41c...  INFO  cache hit ratio 0.93
2026-12-02T08:41:23.224Z  a41c...  ERROR connect ETIMEDOUT 203.0.113.40:443
REPORT RequestId: a41c...  Duration: 10012.77 ms  Billed Duration: 10013 ms`),
        correct:
          'A route from the private subnets to a NAT gateway that sits in a public subnet of the VPC',
        wrong: [
          'A gateway VPC endpoint for the shipping company’s API, added to the same route table',
          'An inbound rule on the function’s security group that allows HTTPS from 203.0.113.40',
          'An execution role statement that allows `execute-api:Invoke` on the shipping API',
        ],
        why: 'A VPC-attached function has no internet access unless the VPC provides it. For a public third-party endpoint that means a default route from the private subnets to a NAT gateway in a public subnet. VPC endpoints exist for AWS services (and PrivateLink services), not for an arbitrary public API. The function initiates the call, so an inbound rule is irrelevant, and a timeout is a routing symptom, not a permission error.',
      },
      {
        key: 'public-subnet',
        question:
          'To give a VPC-attached function internet access, a developer changed its `VpcConfig` to the two public subnets, whose route table sends 0.0.0.0/0 to the internet gateway. Calls to a public API still time out. Why?',
        code: yaml(`VpcConfig:
  SubnetIds:
    - subnet-0c33pub   # route: 0.0.0.0/0 -> igw-07aa
    - subnet-0d44pub   # route: 0.0.0.0/0 -> igw-07aa
  SecurityGroupIds:
    - sg-0f00fn        # outbound: all traffic`),
        correct:
          'The function’s network interfaces have only private addresses, so an internet gateway cannot route for them; use private subnets that route to a NAT gateway',
        wrong: [
          'The security group needs an inbound rule for HTTPS before responses from the internet are accepted',
          'Functions in public subnets must also enable `Ipv6AllowedForDualStack` to use an internet gateway',
          'The execution role needs `ec2:AssociateAddress` so Lambda can attach an Elastic IP address at invoke time',
        ],
        why: 'An internet gateway only serves resources that have a public IP address, and the network interfaces Lambda creates never get one, whichever subnet they are in. The supported setup is private subnets whose default route points to a NAT gateway in a public subnet. Security groups are stateful, so replies need no inbound rule, and Lambda does not attach Elastic IP addresses to functions.',
      },
      {
        key: 'sqs-endpoint',
        difficulty: 5,
        question:
          'A VPC-attached function writes to DynamoDB and then sends a message to Amazon SQS. Company policy forbids any route to the internet from these subnets. The DynamoDB write succeeds; the SQS call hangs until the function times out. Given the route table, which change fixes it within the policy?',
        code: plain(`Route table rtb-0e55 (function subnets)
  Destination        Target
  10.20.0.0/16       local
  pl-6ea54007        vpce-0aa1 (gateway endpoint, com.amazonaws.eu-west-1.dynamodb)

Execution role: dynamodb:PutItem on table Shipments, sqs:SendMessage on queue shipment-events`),
        correct:
          'Create an interface VPC endpoint for SQS in the function’s subnets, with a security group that allows HTTPS from the function',
        wrong: [
          'Create a gateway VPC endpoint for SQS and associate it with route table `rtb-0e55`',
          'Add a route for 0.0.0.0/0 to a NAT gateway so that the SQS public endpoint becomes reachable',
          'Add `sqs:GetQueueUrl` to the execution role, because the missing permission makes the call hang',
        ],
        why: 'DynamoDB works because its gateway endpoint adds a route; nothing leads to SQS, so the connection hangs. Gateway endpoints exist only for Amazon S3 and DynamoDB; SQS is reached privately through an interface endpoint, which places a network interface in the subnets and needs a security group that admits HTTPS. A NAT gateway would work technically but breaks the no-internet policy, and a missing permission fails fast with AccessDenied instead of hanging.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-lambda-configuration-vpc-facts',
    2,
    'Separate what attaching to a VPC changes (the network path) from what it does not change (how the function is invoked and what its role may do).',
    [
      {
        key: 'true-statements',
        question:
          'A team is about to attach a function to their VPC for the first time. Which statements about a VPC-attached function are correct?',
        right: [
          'Its outbound traffic leaves through network interfaces in the subnets listed in its configuration',
          'It can no longer reach the public internet unless the VPC provides a path such as a NAT gateway',
        ],
        wrong: [
          'It receives a public IP address when one of the listed subnets is a public subnet',
          'It can only be invoked by callers that are themselves inside the same VPC',
          'It no longer needs IAM permissions for AWS services that it reaches through VPC endpoints',
        ],
        why: 'Attaching a function changes where its outbound connections come from: interfaces in your subnets, governed by your security groups and route tables, with no public address and therefore no internet access by default. Invocation is unchanged: API Gateway, event sources and the Invoke API still reach the function through the Lambda service. Network reachability and authorization are separate, so the execution role still needs its permissions.',
      },
      {
        key: 'cache-access',
        difficulty: 4,
        question:
          'A function must read from an Amazon ElastiCache cluster in an existing VPC and should keep working if one Availability Zone fails. The network team has shared the subnet and security group IDs. Which configuration choices achieve this?',
        code: plain(`Cache cluster:  port 6379, security group sg-0c0cache, subnets in eu-west-1a and eu-west-1b
Available private subnets: subnet-0a11 (eu-west-1a), subnet-0b22 (eu-west-1b)
Function security group:   sg-0f00fn`),
        right: [
          'List both `subnet-0a11` and `subnet-0b22` in the function’s `SubnetIds`',
          'Allow TCP 6379 from `sg-0f00fn` as an inbound rule of `sg-0c0cache`',
        ],
        wrong: [
          'List only `subnet-0a11`, because a function can be attached to a single subnet at most',
          'Allow TCP 6379 from `sg-0c0cache` as an inbound rule of `sg-0f00fn`',
          'Enable provisioned concurrency, which keeps one environment in each Availability Zone',
          'Create an interface VPC endpoint for ElastiCache so the function can stay outside the VPC',
        ],
        why: 'Listing subnets in more than one Availability Zone lets Lambda run the function in whichever zones are healthy. The function initiates the connection, so the cache’s security group must admit the cache port from the function’s group; the reverse rule does nothing. Provisioned concurrency is about initialized environments, not zones, and cache nodes are reached by attaching the function to the VPC, not through a service endpoint.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-lambda-configuration-vpc-plan',
    5,
    'Sort the destinations into AWS services and everything else, then match each group to the kind of path that can carry it.',
    [
      {
        key: 'three-destinations',
        question:
          'A VPC-attached function in private subnets calls AWS Secrets Manager, Amazon S3 and a public tax-rate API run by another company. The requirement: traffic to AWS services must not cross the internet, and the tax-rate API must be reachable. The subnets currently have only the local route. Which additions together meet the requirement?',
        right: [
          'An interface endpoint for Secrets Manager and a gateway endpoint for S3',
          'A default route from the private subnets to a NAT gateway in a public subnet',
        ],
        wrong: [
          'A gateway endpoint for Secrets Manager and an interface endpoint for the tax-rate API',
          'A default route from the private subnets directly to the VPC’s internet gateway',
          'A Lambda function URL with IAM authentication for the outbound calls',
          'A second security group on the function that allows inbound HTTPS from anywhere',
        ],
        why: 'VPC endpoints keep AWS service traffic on the AWS network: Secrets Manager uses an interface endpoint, and S3 offers a gateway endpoint. A third-party public API has no endpoint, so it needs the NAT gateway route; with the endpoints in place, only that traffic uses it. An internet gateway cannot serve interfaces without public addresses, function URLs are for inbound calls, and inbound security group rules do not affect calls the function starts.',
      },
    ],
  ),
  // 1.2.2
  ...scenarioFamily(
    'awsd-lambda-configuration-memory-storage',
    1,
    'Each resource has its own setting: memory (which also sets CPU), time, and temporary disk space. Which one does the evidence point at?',
    [
      {
        key: 'cpu-dial',
        question:
          'A function’s configuration has no setting named CPU. Which setting determines how much CPU power an invocation gets?',
        correct: 'The memory setting: CPU is allocated in proportion to configured memory',
        wrong: [
          'The timeout setting: a longer timeout is given a faster processor',
          'The reserved concurrency setting: each reserved unit adds one vCPU',
          'The ephemeral storage setting: CPU scales with the size of `/tmp`',
        ],
        why: 'Lambda has a single performance dial. Raising the memory setting raises the CPU share (and network throughput) of every invocation, which is why a CPU-bound function can get faster with more memory even if it never uses that memory. Timeout only limits how long an invocation may run, concurrency is about how many run at once, and ephemeral storage is disk space.',
      },
      {
        key: 'tmp-storage',
        difficulty: 3,
        question:
          'A function downloads a video archive to `/tmp`, extracts it and uploads the pieces. With archives above a few hundred megabytes it fails as shown. The function has default settings except for memory. Which change addresses the failure?',
        code: plain(`Memory Size: 3008 MB   Max Memory Used: 412 MB   Duration: 18840.31 ms
[ERROR] OSError: [Errno 28] No space left on device: '/tmp/archive-7731/part-0041.ts'`),
        correct:
          'Increase the function’s ephemeral storage, which is 512 MB by default and can be raised to 10,240 MB',
        wrong: [
          'Increase the memory setting further, because `/tmp` is carved out of the configured memory',
          'Increase the timeout, because the device is released when a slow upload finishes',
          'Attach a layer, because files written to `/opt` do not count toward the storage limit',
        ],
        why: 'The error is about disk space, and memory use is far below its limit. The `/tmp` directory has its own setting, ephemeral storage, which defaults to 512 MB and is configurable up to 10,240 MB. It is independent of memory, so more memory does not enlarge it. A longer timeout gives no space, and `/opt` holds the read-only content of layers; a function cannot write there.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-lambda-configuration-env-vars',
    4,
    'Environment variables are part of the function’s configuration: think about which version of the configuration is running and how much it can hold.',
    [
      {
        key: 'version-snapshot',
        question:
          'Production traffic uses the alias `live`. To get more detail during an incident, a developer runs the command below. Ten minutes later production still logs at `info` level. Why?',
        code: plain(`$ aws lambda get-alias --function-name invoice-api --name live
{ "Name": "live", "FunctionVersion": "12" }

$ aws lambda update-function-configuration --function-name invoice-api \\
    --environment "Variables={LOG_LEVEL=debug,TABLE_NAME=invoices-prod}"`),
        correct:
          'The command changed `$LATEST`; version 12 keeps the variables it was published with until a new version is published and `live` points to it',
        wrong: [
          'Environment variables are read once per account and are refreshed only when the function is deleted and recreated',
          'Warm execution environments of version 12 keep the old values until they are idle for a full day',
          'The alias caches configuration for its routing weight period, which has to elapse before changes apply',
        ],
        why: 'A published version is an immutable snapshot of code and configuration, environment variables included. `update-function-configuration` without a qualifier edits the unpublished `$LATEST` version, so traffic routed by the alias to version 12 never sees the change. Publishing a new version and updating the alias applies it. Aliases cache nothing, and environments are replaced whenever the configuration they run actually changes.',
      },
      {
        key: 'config-too-large',
        difficulty: 5,
        question:
          'A function reads a JSON routing table from one environment variable. The table has grown to about 6 KB and the deployment now fails with a validation error about the size of the environment variables. Operations wants to edit the table several times a week without deploying code or layers. What should the developer do?',
        correct:
          'Store the table in AWS AppConfig or an S3 object, keep only its name in a variable and load it during initialization',
        wrong: [
          'Split the table over several environment variables, each of which stays under the per-variable size limit',
          'Ship the table as a file in a Lambda layer and publish a new layer version for each edit',
          'Compress and Base64-encode the table so the single variable shrinks below the limit again',
        ],
        why: 'The limit is 4 KB for all of a function’s environment variables together, so splitting the value changes nothing, and compression only postpones the failure as the table grows. A layer file works technically, but every edit would mean publishing a layer version and updating the function, which the requirement rules out. Externalizing the document and keeping a pointer in the environment separates configuration changes from deployments.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-lambda-configuration-handler',
    1,
    'The handler setting is an address: which file (or class), and which function inside it, should Lambda call?',
    [
      {
        key: 'python-handler',
        question:
          'A Python function is configured with the handler setting `billing.process_event`. What does Lambda call for each invocation?',
        correct: 'The function `process_event` defined in the file `billing.py`',
        wrong: [
          'The function `billing` defined in the file `process_event.py`',
          'The method `process_event` of a class that must be named `Handler`',
          'The file `billing.process_event`, run from top to bottom as a script',
        ],
        why: 'For Python (and Node.js) the handler setting has the form `file.function`: the module name without its extension, a dot, and the name of the function in it. Lambda imports the module once per execution environment and then calls that function with the event and the context for every invocation. It does not run the file as a script each time and does not require a class.',
      },
      {
        key: 'handler-not-found',
        difficulty: 2,
        question:
          'A Node.js function fails on every invocation, as summarized below. The deployment package contains the file shown. What is the simplest fix?',
        code: plain(`// index.mjs
export const main = async (event) => {
  return { statusCode: 200, body: JSON.stringify({ ok: true }) };
};

// Function configuration:  Runtime nodejs24.x   Handler index.handler

Every invocation: the runtime reports that it loaded the module "index" but found
no exported function named "handler" in it.`),
        correct: 'Change the handler setting to `index.main` so it names the exported function',
        wrong: [
          'Change the runtime to an older Node.js version that still accepts `.mjs` files',
          'Move `index.mjs` into a layer so the runtime can find it under `/opt`',
          'Increase the timeout so the module has time to finish exporting `handler`',
        ],
        why: 'The setting `index.handler` tells the runtime to load `index` and call its export named `handler`, but the file exports `main`. Pointing the setting at `index.main` (or renaming the export) fixes it. The message says the file was found and the export was not, so the runtime version, the location of the file and the time allowed for initialization are not the cause.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-lambda-configuration-runtime',
    3,
    'A managed runtime is identified by a string in the configuration. Think about what Lambda updates for you and what stays your decision.',
    [
      {
        key: 'runtime-facts',
        question:
          'A function deployed as a .zip archive runs on the managed runtime `nodejs22.x`, and the team wants to move to Node.js 24. Which statements are correct?',
        right: [
          'The team changes the function’s runtime identifier to `nodejs24.x` and tests the code against it',
          'Lambda keeps a managed runtime patched, but does not move a function to a new major version',
        ],
        wrong: [
          'Lambda switches the function to `nodejs24.x` automatically on the deprecation date of `nodejs22.x`',
          'The runtime of an existing function is fixed, so the function has to be deleted and created again',
          'The runtime identifier is read from the `engines` field of `package.json` at deploy time',
        ],
        why: 'Each major language version is a separate runtime with its own identifier. Lambda applies patches and minor updates to a managed runtime, but a new major version can break code, so moving is a configuration change you make and test. For a .zip function the runtime can be updated in place; no recreation is needed. After deprecation Lambda eventually blocks creating and updating functions on the old runtime; it does not migrate them, and it ignores `package.json`.',
      },
      {
        key: 'compiled-language',
        difficulty: 4,
        question:
          'A team writes a new function in Rust, which compiles to a native binary, and will deploy it as a .zip archive on the `arm64` architecture. Which configuration choices are correct?',
        right: [
          'Use the OS-only runtime `provided.al2023`, because no language runtime is needed',
          'Compile the binary for Linux on `arm64`, matching the function’s architecture setting',
        ],
        wrong: [
          'Use the `nodejs24.x` runtime, because it can execute any binary named in the handler',
          'Compile the binary for the developer’s own operating system and architecture',
          'Put the Rust compiler in a layer so that Lambda builds the source during initialization',
        ],
        why: 'Languages that compile ahead of time need only an operating system, which is what the OS-only runtime family provides; the binary includes a runtime interface client that fetches events. It must be built for Linux and for the instruction set chosen in the function’s architecture setting, or it cannot start. A language runtime such as Node.js adds nothing, and Lambda never compiles source code for you.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-lambda-configuration-layers',
    4,
    'A layer is a versioned archive that Lambda unpacks under `/opt`. Check which version the function references, where the runtime looks, and what counts toward the size limit.',
    [
      {
        key: 'layer-path',
        difficulty: 3,
        question:
          'A team moves a shared Node.js library into a layer. The function that uses the layer now fails during initialization, as summarized below. The layer archive has the structure shown. What is wrong?',
        code: plain(`shared-utils-layer.zip
└── node_modules/
    └── @acme/pricing/
        ├── package.json
        └── index.js

Initialization: the runtime reports an import error, because the module
'@acme/pricing' cannot be found.`),
        correct:
          'The archive must place the library under `nodejs/node_modules/`, the folder the Node.js runtime searches inside `/opt`',
        wrong: [
          'The library must be listed in the function’s handler setting before the runtime will load it',
          'Layers can hold only native binaries, so JavaScript libraries have to stay in the function package',
          'The function needs an environment variable named `LAYER_PATH` that points to the archive',
        ],
        why: 'Lambda extracts a layer into `/opt`, and each runtime looks for libraries in specific folders there: for Node.js that is `/opt/nodejs/node_modules`, for Python `/opt/python`. An archive with `node_modules` at its root ends up in `/opt/node_modules`, which is not searched. Layers can hold any files, the handler setting names only the entry point, and no such environment variable exists.',
      },
      {
        key: 'layer-version',
        question:
          'A platform team fixed a bug in a shared layer and published it. A week later the function below still shows the bug, although it has been redeployed twice with new code. Why?',
        code: yaml(`CheckoutFunction:
  Type: AWS::Serverless::Function
  Properties:
    Handler: checkout.handler
    Runtime: python3.14
    Layers:
      - arn:aws:lambda:eu-west-1:123456789012:layer:shared-validation:6

# aws lambda list-layer-versions --layer-name shared-validation
#   Version 7  (created 2026-11-30)   Version 6  (created 2026-09-14)`),
        correct:
          'The function references layer version 6 by its ARN; layer versions are immutable, so it must be updated to reference version 7',
        wrong: [
          'Layer content is copied into the function package once, when the function is first created',
          'Execution environments cache layers for 14 days before downloading a newer version',
          'The layer must be listed last in `Layers` for the newest version to take precedence',
        ],
        why: 'A function’s configuration names an exact layer version. Publishing a fix creates a new version (7) and leaves version 6 unchanged, so every function keeps what it referenced until its configuration is updated to the new ARN. That is deliberate: a layer update cannot silently change a running function. Lambda assembles layers for each new environment from the configured versions; there is no cache period to wait for.',
      },
      {
        key: 'size-limit',
        difficulty: 5,
        question:
          'A Python function with machine learning libraries uses five layers. After adding one more library, the deployment is rejected because the unzipped size of the function and its layers exceeds 250 MB. The libraries cannot be made smaller. Which option lets the function deploy?',
        correct:
          'Package the function as a container image, which may be up to 10 GB, with the libraries built into the image',
        wrong: [
          'Upload the deployment archive through Amazon S3, which lifts the size limit for .zip functions',
          'Move the new library into a sixth layer so that it is counted separately from the others',
          'Raise the function’s ephemeral storage so that the archive has room to be unpacked',
        ],
        why: 'The 250 MB limit applies to the unzipped function package and all of its layers together, and a function can have at most five layers, so rearranging content between them cannot help. Uploading through S3 only removes the 50 MB limit on a zipped upload through the API; the unzipped limit stays. A container image can be up to 10 GB and carries its dependencies itself. Ephemeral storage is `/tmp` space at run time, not package space.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-lambda-configuration-extensions',
    2,
    'An extension is code that runs in the execution environment next to your handler. What can it do there that your handler would otherwise have to do itself?',
    [
      {
        key: 'telemetry-agent',
        question:
          'A monitoring vendor offers a companion process that runs beside each function, collects its telemetry and ships it to the vendor, without changes to the handler code. The vendor publishes it as a layer. Which Lambda feature is this?',
        correct: 'A Lambda extension, here an external one that runs as its own process',
        wrong: [
          'A Lambda destination, which forwards the result of each invocation',
          'A Lambda alias, which routes a share of invocations to the vendor',
          'A Lambda event source mapping, which polls the function for telemetry',
        ],
        why: 'Extensions plug tools for monitoring, security and configuration into the execution environment. An external extension runs as a separate process alongside the runtime, can be written in another language than the function, and is usually delivered as a layer. Destinations receive records of asynchronous invocations, aliases point to versions, and event source mappings read from queues and streams; none of them runs code beside the handler.',
      },
      {
        key: 'secrets-cache',
        difficulty: 4,
        question:
          'The handler below runs about 400 times per second. Latency is high and Secrets Manager has started to throttle the calls. The secret rotates monthly. The team wants cached values with an expiry, without writing and testing its own cache. What should it configure?',
        code: plain(`def handler(event, context):
    secret = secrets_client.get_secret_value(SecretId="prod/partner-api-key")
    api_key = json.loads(secret["SecretString"])["key"]
    return call_partner(api_key, event)`),
        correct:
          'Add the AWS Parameters and Secrets Lambda Extension as a layer and read the secret from its local HTTP endpoint',
        wrong: [
          'Copy the secret’s value into an environment variable at deploy time and read it from there',
          'Enable provisioned concurrency so that each environment fetches the secret before traffic arrives',
          'Raise the memory setting so that the SDK client completes each call to Secrets Manager faster',
        ],
        why: 'The AWS Parameters and Secrets Lambda Extension runs beside the function, fetches secrets and parameters on first use and serves later requests from a local cache until a configurable time to live expires, so most invocations make no call to Secrets Manager. An environment variable would expose the secret in the configuration and go stale at rotation. Provisioned concurrency and memory do not remove the call that is made on every invocation.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-lambda-configuration-concurrency',
    4,
    'Reserved concurrency is both a ceiling for one function and capacity taken out of the shared account pool; provisioned concurrency belongs to a version or alias.',
    [
      {
        key: 'reserved-zero',
        difficulty: 3,
        question:
          'After a deployment of the template below, every synchronous call to the function fails with `TooManyRequestsException` (HTTP 429), although the account is using almost none of its concurrency. What is the cause?',
        code: yaml(`ThumbnailFunction:
  Type: AWS::Serverless::Function
  Properties:
    Handler: thumbs.handler
    Runtime: python3.14
    MemorySize: 1024
    ReservedConcurrentExecutions: 0`),
        correct:
          'Reserved concurrency of 0 caps the function at zero concurrent executions, so every invocation is throttled',
        wrong: [
          'Reserved concurrency of 0 means unlimited, so the function exhausted the account’s whole pool',
          'A memory setting of 1024 MB needs a matching amount of reserved concurrency to start',
          'The function has no provisioned concurrency, which synchronous invocations require',
        ],
        why: 'Reserved concurrency is the maximum number of concurrent executions for the function, and zero is a valid value that deliberately stops it: each synchronous invoke returns a throttling error. Removing the property (not setting it to zero) returns the function to the shared unreserved pool. Memory has no relation to concurrency, and provisioned concurrency is optional for every invocation type.',
      },
      {
        key: 'provisioned-latest',
        question:
          'A developer tries to keep 20 execution environments initialized for a latency-sensitive function with the command below, and it is rejected. What must change?',
        code: plain(`$ aws lambda put-provisioned-concurrency-config \\
    --function-name quote-api --qualifier '$LATEST' \\
    --provisioned-concurrent-executions 20

Result: rejected with a validation error about the qualifier of the request.`),
        correct:
          'Publish a version (or create an alias that points to one) and apply provisioned concurrency to that qualifier',
        wrong: [
          'Set reserved concurrency to 20 first, because that is what initializes the environments',
          'Attach the function to a VPC, because provisioned environments need a fixed network interface',
          'Lower the request to 10, the largest value that the unpublished version supports',
        ],
        why: 'Provisioned concurrency is configured on a published version or on an alias, never on `$LATEST`, because the environments must be initialized from a fixed snapshot of code and configuration. Callers then invoke that version or alias to use the warm environments. Reserved concurrency only sets a limit and initializes nothing, and neither networking nor a smaller number changes the rule.',
      },
      {
        key: 'unreserved-floor',
        difficulty: 5,
        question:
          'An account has the default concurrency quota shown. A developer wants to reserve 100 concurrent executions for a new function `audit-writer`, and the request is rejected. No function is being throttled at the moment. Why is it rejected?',
        code: plain(`Account concurrency quota (Region): 1,000

Function          Reserved concurrency
order-intake      400
payment-capture   500
(all others)      none`),
        correct:
          'Lambda keeps 100 units unreserved for functions without a reservation, and the existing reservations already leave only that minimum',
        wrong: [
          'Reserved concurrency can be set on at most two functions per Region in one account',
          'A reservation is only accepted once the function has reached that concurrency under real load',
          'The two existing reservations are unused, and Lambda requires them to be consumed first',
        ],
        why: 'Reserving concurrency removes it from the shared pool whether or not it is used. With a quota of 1,000 and 900 already reserved, 100 units remain, and Lambda requires at least 100 to stay unreserved for all other functions, so nothing more can be reserved. The developer can lower another reservation or request a quota increase. There is no limit of two functions and no requirement to demonstrate load first.',
      },
    ],
  ),
  ...configBlankFamily(
    'awsd-lambda-configuration-template-keys',
    3,
    'Name the property by what it holds: the list that decides which connections are allowed, or the map of names to values that the code reads at run time.',
    [
      {
        key: 'security-groups',
        prompt:
          'Complete the SAM template so the function is attached to the two private subnets and uses the security group that the database trusts. Fill in the property name.',
        template: yaml(`LedgerFunction:
  Type: AWS::Serverless::Function
  Properties:
    Handler: ledger.handler
    Runtime: python3.14
    VpcConfig:
      SubnetIds:
        - subnet-0a11
        - subnet-0b22
      {{blank:property}}:
        - sg-0f00fn`),
        blanks: { property: ['SecurityGroupIds'] },
        why: 'A `VpcConfig` has two lists: `SubnetIds`, the subnets in which Lambda places the function’s network interfaces, and `SecurityGroupIds`, the security groups applied to those interfaces. Other resources, such as a database, then allow traffic from that security group. Both lists are required to attach a function to a VPC.',
      },
      {
        key: 'variables',
        prompt:
          'Complete the SAM template so the handler can read the queue URL from `QUEUE_URL` in its process environment. Fill in the property name.',
        template: yaml(`NotifierFunction:
  Type: AWS::Serverless::Function
  Properties:
    Handler: notifier.handler
    Runtime: nodejs24.x
    Environment:
      {{blank:property}}:
        QUEUE_URL: !Ref NotificationQueue
        LOG_LEVEL: warn`),
        blanks: { property: ['Variables'] },
        why: 'Environment variables are declared as a map of names to values under `Environment`, in its `Variables` property. Lambda makes each entry available to the code as an ordinary environment variable, here `QUEUE_URL`, so the same code can run against different resources in each stage without being changed or rebuilt.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-lambda-configuration-settings',
    3,
    'Check each statement or value against what the setting is for and the range it accepts.',
    [
      {
        key: 'layer-uses',
        difficulty: 2,
        question:
          'A team wants to keep its deployment packages small and its functions consistent. Which are appropriate uses of a Lambda layer?',
        right: [
          'Library dependencies that several functions share',
          'An extension or a custom runtime used by the functions',
        ],
        wrong: [
          'Database passwords that the functions read at start-up',
          'Counters that functions update on every invocation',
          'Per-stage settings such as the name of the table to use',
        ],
        why: 'A layer is a read-only archive of files added to the execution environment: shared libraries, custom runtimes, extensions and similar supporting content. It is not a secrets store (anyone who can read the layer can read its files), it cannot be written at run time, and per-stage settings belong in environment variables or a configuration service, since a layer version is the same wherever it is attached.',
      },
      {
        key: 'env-facts',
        question:
          'A developer is reviewing how a function uses environment variables. Which statements are correct?',
        right: [
          'Lambda encrypts environment variables at rest, by default with an AWS managed KMS key',
          'Some keys, such as `AWS_REGION`, are reserved and cannot be set in the configuration',
        ],
        wrong: [
          'Each variable may hold up to 4 KB, and there is no limit on their combined size',
          'A change to a variable reaches invocations that are already running',
          'Variables of a published version can be edited as long as an alias points to it',
        ],
        why: 'Environment variables are encrypted at rest with a KMS key (an AWS managed key unless you choose your own), and Lambda reserves keys it sets itself, such as `AWS_REGION`. The 4 KB limit is for all variables of the function together. A change creates new execution environments for later invocations and does not alter one in progress, and a published version’s configuration is immutable.',
      },
      {
        key: 'invalid-values',
        difficulty: 4,
        question:
          'A developer writes the template below for a long-running report function. The deployment fails validation. Which properties have values outside what Lambda accepts?',
        code: yaml(`ReportFunction:
  Type: AWS::Serverless::Function
  Properties:
    Handler: report.handler
    Runtime: python3.14
    MemorySize: 12288
    Timeout: 2400
    EphemeralStorage:
      Size: 4096
    ReservedConcurrentExecutions: 25
    Layers:
      - !Ref PandasLayer
      - !Ref ReportingLayer`),
        right: [
          '`MemorySize: 12288`, because memory can be at most 10,240 MB',
          '`Timeout: 2400`, because the timeout can be at most 1,800 seconds',
        ],
        wrong: [
          '`EphemeralStorage` of 4096, because `/tmp` is fixed at 512 MB',
          '`ReservedConcurrentExecutions: 25`, because the minimum is 100',
          '`Layers` with two entries, because only one layer is allowed',
        ],
        why: 'Memory ranges from 128 MB to 10,240 MB, and the timeout from 1 second to 1,800 seconds (30 minutes), so both values are too high. Ephemeral storage is configurable between 512 MB and 10,240 MB, reserved concurrency accepts any value the account’s pool allows (the figure of 100 is what must stay unreserved in the account), and a function can use up to five layers.',
      },
    ],
  ),
];

const lambdaIntegration: readonly QuestionSource[] = [
  // 1.2.3
  ...scenarioFamily(
    'awsd-lambda-integration-invocation-types',
    1,
    'Ask whether the caller waits for the function’s result. If it does, the caller owns the error; if it does not, Lambda queues the event.',
    [
      {
        key: 'async-accepted',
        question:
          'An application invokes a function with the SDK call below and immediately receives the response shown, before the function has finished. Which kind of invocation is this?',
        code: plain(`lambda.invoke(
    FunctionName="resize-image",
    InvocationType="Event",
    Payload=json.dumps({"key": "uploads/7731.png"}),
)

# Response: { "StatusCode": 202, "Payload": "" }`),
        correct:
          'Asynchronous: Lambda queued the event and will run the function later, so no result is returned',
        wrong: [
          'Synchronous: the 202 status is the value that the function itself returned',
          'Poll-based: Lambda will now poll the application for the rest of the payload',
          'A dry run: Lambda validated the permissions and discarded the event',
        ],
        why: 'The invocation type `Event` asks for asynchronous invocation. Lambda places the event on its internal queue, answers 202 Accepted at once and runs the function afterwards, so the caller gets no result and no function error. The default type, `RequestResponse`, waits and returns the result with status 200. A dry run has its own type, `DryRun`, and polling is what event source mappings do with queues and streams.',
      },
      {
        key: 'sync-function-error',
        difficulty: 3,
        question:
          'A service calls a function synchronously and treats any HTTP 200 as success. Orders are silently lost when the function throws. The raw response of a failed call is shown. What must the service do?',
        code: plain(`HTTP/1.1 200 OK
X-Amz-Function-Error: Unhandled
X-Amz-Executed-Version: 14

{"errorType":"ValidationError","errorMessage":"currency is required"}`),
        correct:
          'Check the function error field of the response and handle or retry the failure itself, because Lambda does not retry synchronous invocations',
        wrong: [
          'Configure an on-failure destination, which receives the events of failed synchronous invocations',
          'Wait for Lambda’s two automatic retries to finish before reading the response body',
          'Attach a dead-letter queue to the function so that the lost orders can be replayed from it',
        ],
        why: 'For a synchronous invocation the status 200 only says that Lambda ran the function; an error raised by the code is reported in the `X-Amz-Function-Error` header (`FunctionError` in the SDKs) with the details in the payload. The caller is waiting, so the caller decides whether to retry. Automatic retries, on-failure destinations and dead-letter queues belong to asynchronous invocation and never see a synchronous failure.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-lambda-integration-async-retries',
    4,
    'Asynchronous events have two independent limits: how many times a failing function is tried again, and how long an event may wait in Lambda’s queue.',
    [
      {
        key: 'three-runs',
        difficulty: 3,
        question:
          'An SNS topic invokes a function that sends a welcome email and then fails while updating a table. Customers receive three identical emails, and the log shows the pattern below. Which setting stops the repeated runs?',
        code: plain(`09:00:02  START RequestId: 5d0e7a1c   email sent to kim@example.com   ERROR table update failed
09:01:04  START RequestId: 5d0e7a1c   email sent to kim@example.com   ERROR table update failed
09:03:07  START RequestId: 5d0e7a1c   email sent to kim@example.com   ERROR table update failed`),
        correct:
          '`MaximumRetryAttempts: 0` in the function’s asynchronous invocation configuration',
        wrong: [
          '`ReservedConcurrentExecutions: 1` on the function, so that it runs once per event',
          '`MaximumBatchingWindowInSeconds: 0` on the SNS subscription of the function',
          '`Timeout: 3` on the function, so that the second and third runs are cut short',
        ],
        why: 'SNS invokes Lambda asynchronously, and by default a function error is retried twice, about one and then two minutes later: three runs with the same request id. The number of retries is configurable from 0 to 2 in the asynchronous invocation settings. Concurrency limits how many run at once, not how often an event is retried, batching windows belong to event source mappings, and a short timeout only makes each run fail sooner.',
      },
      {
        key: 'event-age',
        question:
          'A function receives price-change events asynchronously with the configuration below. During a long outage of a dependency the function is throttled, and one event waits 25 minutes in Lambda’s queue. What happens to that event?',
        code: yaml(`PriceEventsConfig:
  Type: AWS::Lambda::EventInvokeConfig
  Properties:
    FunctionName: !Ref PriceFunction
    Qualifier: $LATEST
    MaximumEventAgeInSeconds: 900
    MaximumRetryAttempts: 2
    DestinationConfig:
      OnFailure:
        Destination: !GetAtt StalePriceQueue.Arn`),
        correct:
          'It expires after 15 minutes without being processed, and a record of it is sent to `StalePriceQueue`',
        wrong: [
          'It stays queued for the default six hours, because the age limit only counts after the first run',
          'It is processed after 25 minutes, and then a copy is also sent to `StalePriceQueue`',
          'It is deleted after 15 minutes, and nothing is recorded because no retry was ever made',
        ],
        why: 'The maximum event age (here 900 seconds) is how long Lambda keeps an asynchronous event in its queue, whatever the reason it has not been processed. When the age is exceeded the event is discarded, and because an on-failure destination is configured, an invocation record goes there. The six-hour value is only the default, and expiry needs no failed run: an event that was never attempted is handled the same way.',
      },
      {
        key: 'throttle-versus-error',
        difficulty: 5,
        question:
          'A function is invoked asynchronously and has reserved concurrency of 1, `MaximumRetryAttempts: 0`, the default maximum event age and no destination. Fifty events arrive within one second, and each run takes about two seconds and succeeds. A developer expects 49 events to be lost. What actually happens?',
        correct:
          'The throttled events return to Lambda’s queue and are tried again with backoff until they run or exceed the event age, so all fifty can be processed',
        wrong: [
          'Forty-nine events are discarded at once, because a throttled attempt uses up the single allowed attempt',
          'Forty-nine events are processed in parallel, because asynchronous events ignore reserved concurrency',
          'The whole burst is rejected with HTTP 429 to the event sources, which must send the events again',
        ],
        why: '`MaximumRetryAttempts` counts retries after the function itself returned an error. Throttling (and service errors) is handled separately: Lambda puts the event back on its queue and tries again with increasing intervals for up to the maximum event age, six hours by default. One unit of concurrency drains fifty two-second events well within that time. Reserved concurrency does apply, and the sources already received 202 when the events were accepted.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-lambda-integration-destinations',
    4,
    'A destination receives a record about an asynchronous invocation, sent by Lambda with the function’s own role. Check the invocation type first, then the permissions.',
    [
      {
        key: 'need-response',
        difficulty: 3,
        question:
          'A function processes S3 event notifications. When an event finally fails, the team wants the original event together with the error the function returned, delivered to an Amazon EventBridge event bus. What should they configure?',
        correct: 'An on-failure destination that points to the event bus',
        wrong: [
          'A dead-letter queue on the function that points to the event bus',
          'A redrive policy on the S3 bucket that points to the event bus',
          'An event source mapping from the event bus to the function',
        ],
        why: 'An on-failure destination receives an invocation record that contains the request payload and the response, including the error, and it supports EventBridge, SQS, SNS, Lambda and S3 as targets. A dead-letter queue can only be an SQS queue or an SNS topic and carries just the event with a few error attributes. S3 buckets have no redrive policy, and event source mappings read from queues and streams, not from an event bus.',
      },
      {
        key: 'sync-no-record',
        question:
          'A function has the configuration below. It is called through an API Gateway HTTP API, and the team expects a record in `AuditQueue` for every successful request, but the queue stays empty. Why?',
        code: yaml(`RefundFunction:
  Type: AWS::Serverless::Function
  Properties:
    Handler: refund.handler
    Runtime: nodejs24.x
    EventInvokeConfig:
      DestinationConfig:
        OnSuccess:
          Type: SQS
          Destination: !GetAtt AuditQueue.Arn
    Events:
      Api:
        Type: HttpApi
        Properties: { Path: /refunds, Method: POST }`),
        correct:
          'API Gateway invokes the function synchronously, and destinations only receive records of asynchronous invocations',
        wrong: [
          'An on-success destination must be an SNS topic; queues are accepted only for failures',
          'Destinations deliver records in hourly batches, so the queue fills after a delay',
          'The destination applies only to published versions, and the API invokes `$LATEST`',
        ],
        why: 'Destinations are part of the asynchronous invocation model: Lambda sends a record when an event from its internal queue succeeds or finally fails. API Gateway waits for the function’s answer, which is a synchronous invocation, so no record is produced. To audit synchronous requests the handler has to send the message itself. SQS is a valid on-success target, delivery is not batched hourly, and destinations can be set on `$LATEST`.',
      },
      {
        key: 'missing-permission',
        difficulty: 5,
        question:
          'A function invoked by Amazon SNS has an on-failure destination that points to an SQS queue in the same account. Events fail, but the queue stays empty and the `DestinationDeliveryFailures` metric rises. The execution role’s policy is shown. What is the fix?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["logs:CreateLogGroup", "logs:CreateLogStream", "logs:PutLogEvents"],
      "Resource": "*"
    },
    {
      "Effect": "Allow",
      "Action": "dynamodb:UpdateItem",
      "Resource": "arn:aws:dynamodb:eu-west-1:123456789012:table/Subscriptions"
    }
  ]
}`),
        correct: 'Allow `sqs:SendMessage` on the queue in the function’s execution role',
        wrong: [
          'Allow `sns:Publish` on the topic in the function’s execution role',
          'Allow `lambda:InvokeFunction` for `sqs.amazonaws.com` in the function’s resource-based policy',
          'Allow `sqs:ReceiveMessage` on the queue in the function’s execution role',
        ],
        why: 'Lambda delivers invocation records to a destination by using the function’s execution role, so the role must be allowed the write action of the target: `sqs:SendMessage` for a queue. Without it delivery fails and only the `DestinationDeliveryFailures` metric shows it. Publishing to the source topic is not involved, the resource-based policy governs who may invoke the function, and receiving messages is what a consumer of the queue needs.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-lambda-integration-failure-routing',
    3,
    'Compare what each mechanism can target, what it delivers, and to which kind of invocation it applies.',
    [
      {
        key: 'dlq-versus-destination',
        question:
          'A team is choosing between a dead-letter queue and an on-failure destination for an asynchronously invoked function. Which statements are correct?',
        right: [
          'An on-failure destination record includes details of the function’s response; a dead-letter queue message carries only the event',
          'A dead-letter queue can be an SQS queue or an SNS topic; a destination can also be a Lambda function, an event bus or an S3 bucket',
        ],
        wrong: [
          'A dead-letter queue receives the event after the first failed attempt; a destination only after all retries',
          'An on-failure destination works for synchronous invocations too; a dead-letter queue does not',
          'A dead-letter queue is delivered with the caller’s permissions; a destination with the execution role',
        ],
        why: 'Both mechanisms act when an asynchronous event has failed all attempts or expired, and both are written with the function’s execution role. They differ in content and targets: a destination gets a JSON record with request and response details and supports more target types, while a dead-letter queue gets the event itself with a few attributes and supports standard SQS queues and SNS topics. Neither applies to synchronous invocations.',
      },
      {
        key: 'poison-record-settings',
        difficulty: 4,
        question:
          'A function reads a Kinesis data stream through an event source mapping with default settings. One malformed record makes the handler throw, and processing of that shard has been stuck for hours. Which settings on the event source mapping let the shard move on while keeping a trace of the failed batch?',
        right: [
          'A limit on retries with `MaximumRetryAttempts` (or on record age with `MaximumRecordAgeInSeconds`)',
          'An on-failure destination in the mapping’s `DestinationConfig`',
        ],
        wrong: [
          'A dead-letter queue in the function’s `DeadLetterConfig`',
          'A larger `BatchSize`, so that the malformed record is outvoted',
          'A `MaximumEventAgeInSeconds` value in the function’s event invoke configuration',
          'A `StartingPosition` of `LATEST` on the existing mapping',
        ],
        why: 'For streams the default is to retry a failing batch until it succeeds or the records expire, which blocks the shard. Limiting retries or record age on the event source mapping lets Lambda give up on the batch, and the mapping’s on-failure destination records which batch was skipped. The function’s dead-letter queue and event age belong to asynchronous invocation and are ignored here, a larger batch still fails, and the starting position is only used when a mapping is created.',
      },
    ],
  ),
  // 1.2.4
  ...selectFamily(
    'awsd-lambda-integration-sources',
    2,
    'Sort each source by how the event reaches the function: the source waits for the answer, the source hands the event to Lambda’s queue, or Lambda reads from the source.',
    [
      {
        key: 'mapping-basics',
        difficulty: 1,
        question:
          'A developer connects an Amazon SQS queue to a function with an event source mapping. Which statements describe what the mapping does?',
        right: [
          'Lambda polls the queue on the function’s behalf',
          'Lambda invokes the function with batches of messages',
        ],
        wrong: [
          'The queue pushes each message to the function’s URL',
          'The function must call `ReceiveMessage` in its handler',
          'Lambda copies the messages to its asynchronous event queue',
        ],
        why: 'An event source mapping is a Lambda resource that reads from a queue or stream and invokes the function synchronously with the records it collected, up to the configured batch size. The handler receives the batch in the event and does not poll. SQS does not push to functions, and the asynchronous event queue with its retries and destinations is a different path, used by services such as S3 and SNS.',
      },
      {
        key: 'async-sources',
        question:
          'A team needs to know where Lambda’s asynchronous settings (retry attempts, maximum event age, destinations) apply. Which of these triggers invoke a function asynchronously?',
        right: ['An Amazon S3 event notification', 'An Amazon SNS topic subscription'],
        wrong: [
          'An API Gateway HTTP API route',
          'An Amazon SQS event source mapping',
          'A DynamoDB Streams event source mapping',
        ],
        why: 'S3 and SNS hand the event to Lambda and do not wait: Lambda queues it and applies the asynchronous retry and destination settings. API Gateway invokes synchronously and returns the result to the client. With SQS and DynamoDB Streams, Lambda polls through an event source mapping, and failures are governed by the queue’s or the mapping’s own settings.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-lambda-integration-sqs-mapping',
    3,
    'With a queue as the source, the queue keeps the message until the batch succeeds. Failure handling and scaling are therefore set on the queue and on the mapping.',
    [
      {
        key: 'source-queue-dlq',
        question:
          'A function consumes an SQS queue. A malformed message makes the handler throw every time, and it has been received hundreds of times. The developer added the property below to the function, but nothing ever arrives in `FailedOrdersQueue`. What is the correct setup?',
        code: yaml(`OrdersConsumer:
  Type: AWS::Serverless::Function
  Properties:
    Handler: consumer.handler
    Runtime: python3.14
    DeadLetterQueue:
      Type: SQS
      TargetArn: !GetAtt FailedOrdersQueue.Arn
    Events:
      Orders:
        Type: SQS
        Properties:
          Queue: !GetAtt OrdersQueue.Arn`),
        correct:
          'A redrive policy on `OrdersQueue` with a `maxReceiveCount` that moves the message to a dead-letter queue',
        wrong: [
          'An on-success destination on the function that forwards each processed batch to `FailedOrdersQueue`',
          'A `MaximumRetryAttempts` value in the function’s asynchronous invocation configuration',
          'A larger visibility timeout on `FailedOrdersQueue`, so that it has time to accept the message',
        ],
        why: 'The function’s dead-letter queue and retry settings apply only to asynchronous invocations. With an SQS event source mapping the failed message simply becomes visible in the source queue again, so the dead-letter queue is configured there: a redrive policy that names the target queue and the number of receives after which SQS moves the message. Destinations for successful batches and a timeout on the target queue do not affect the failing message.',
      },
      {
        key: 'max-concurrency',
        difficulty: 5,
        question:
          'One function is invoked both by an API (synchronously) and by an SQS event source mapping. The SQS path calls a partner system that tolerates at most five parallel requests. The API path must keep scaling freely, and queue messages must not end up in the dead-letter queue because of throttling. Which setting meets these requirements?',
        correct:
          'A maximum concurrency of 5 in the scaling configuration of the event source mapping',
        wrong: [
          'A reserved concurrency of 5 on the function, shared by both invocation paths',
          'A batch size of 5 on the event source mapping, with the default batching window',
          'A provisioned concurrency of 5 on the alias that the event source mapping invokes',
        ],
        why: 'The mapping’s maximum concurrency limits how many concurrent invocations that one SQS source may drive, so Lambda stops reading more batches instead of invoking and being throttled. Reserved concurrency would also cap the API path, and throttled batches would return to the queue and could reach the dead-letter queue after enough receives. Batch size limits messages per invocation, not parallel invocations, and provisioned concurrency is not a ceiling.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-lambda-integration-batch-settings',
    3,
    'A batch is sent when the first of several conditions is met. Which conditions does the mapping define, and which combinations does Lambda accept?',
    [
      {
        key: 'window-trigger',
        question:
          'A function reads a quiet Kinesis data stream with the mapping below. Records arrive a few at a time, minutes apart. When does Lambda invoke the function?',
        code: yaml(`ClickstreamMapping:
  Type: AWS::Lambda::EventSourceMapping
  Properties:
    EventSourceArn: !GetAtt ClickStream.Arn
    FunctionName: !Ref AggregateFunction
    StartingPosition: LATEST
    BatchSize: 200
    MaximumBatchingWindowInSeconds: 45`),
        correct:
          'When 200 records are gathered, 45 seconds have passed since gathering began, or the payload reaches 6 MB, whichever comes first',
        wrong: [
          'Only when exactly 200 records are gathered, however long that takes on a quiet stream',
          'Every 45 seconds, with an empty batch when no new records have arrived in the shard',
          'After each record, because the batching window is ignored when a batch size is set',
        ],
        why: 'A batching window tells Lambda how long it may keep gathering records before invoking the function. The invocation happens as soon as the batch size is reached, the window ends or the payload limit of 6 MB is reached. On a quiet stream that means one invocation per 45 seconds of activity instead of one per record. Lambda does not invoke with empty batches, and without a window it invokes as soon as records are available.',
      },
      {
        key: 'large-batch',
        difficulty: 4,
        question:
          'To cut invocation costs, a developer raises the batch size of an SQS event source mapping on a standard queue, and the update is rejected. The requested configuration is shown. What makes it valid?',
        code: plain(`$ aws lambda update-event-source-mapping --uuid 3c9a41e0-... --batch-size 2000

Current mapping:  BatchSize 10   MaximumBatchingWindowInSeconds 0   Queue type: standard`),
        correct:
          'Also set `MaximumBatchingWindowInSeconds` to at least 1, which a batch size above 10 requires',
        wrong: [
          'Convert the queue to FIFO, because only FIFO queues accept batch sizes above 10',
          'Lower the batch size to 1,000, the largest value a standard queue supports',
          'Raise the function’s memory first, because batch size is capped by the memory setting',
        ],
        why: 'For a standard queue the batch size can be up to 10,000, but any value above 10 requires a batching window of at least one second, because Lambda has to gather messages over several polls. The requested 2,000 is within range once a window is set. FIFO queues are the more restricted case, with a maximum of 10 by default, and the memory setting plays no part in validating a mapping.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-lambda-integration-stream-errors',
    4,
    'A shard is processed in order, so a batch that keeps failing holds back everything behind it until the mapping is told when to give up and what to keep.',
    [
      {
        key: 'blocked-shard',
        difficulty: 3,
        question:
          'A function consumes a DynamoDB stream through an event source mapping with default settings. A code bug makes the handler throw for one particular record. What happens next?',
        correct:
          'Lambda retries the same batch until it succeeds or its records expire from the stream, and later records of that shard wait behind it',
        wrong: [
          'Lambda retries the batch twice, discards it, and continues with the next records of that shard',
          'Lambda skips the failing record, delivers the rest of the batch, and continues with the shard',
          'Lambda sends the failing record to the function’s dead-letter queue and continues with the shard',
        ],
        why: 'Stream event source mappings preserve order within a shard, so by default a failing batch is retried until it succeeds or the records age out of the stream (24 hours for DynamoDB Streams). Nothing behind it in the shard is processed meanwhile; other shards continue. Two retries and the function’s dead-letter queue are the asynchronous model, and Lambda cannot skip a single record on its own.',
      },
      {
        key: 'bisect',
        question:
          'After a shard was blocked by one bad record, a team changes the Kinesis mapping as shown. The next time a batch of 100 records contains one record that always fails, what does Lambda do?',
        code: yaml(`PaymentsMapping:
  Type: AWS::Lambda::EventSourceMapping
  Properties:
    EventSourceArn: !GetAtt PaymentsStream.Arn
    FunctionName: !Ref LedgerFunction
    StartingPosition: TRIM_HORIZON
    BatchSize: 100
    BisectBatchOnFunctionError: true
    MaximumRetryAttempts: 8
    DestinationConfig:
      OnFailure:
        Destination: !GetAtt SkippedBatchesQueue.Arn`),
        correct:
          'It splits the failed batch in two and retries each half, narrowing down to the bad record, which is finally reported to `SkippedBatchesQueue`',
        wrong: [
          'It retries the full batch of 100 eight times and then reports all 100 records to `SkippedBatchesQueue`',
          'It removes the bad record from the stream and retries the other 99 records as one batch',
          'It halves the `BatchSize` setting of the mapping permanently, down to 50 records per batch',
        ],
        why: 'With bisecting on, a batch that fails is divided into two smaller batches that are retried separately, so the healthy half succeeds and the failing half keeps shrinking until the bad record is isolated; when its retries are used up, the mapping records it at the on-failure destination and moves on. Records in a failing half can be delivered more than once, so the handler should be idempotent. Lambda cannot delete records from a stream, and the configured batch size is unchanged.',
      },
      {
        key: 'metadata-only',
        difficulty: 5,
        question:
          'A Kinesis event source mapping has `MaximumRetryAttempts: 3` and an SQS queue as its on-failure destination. A tool that replays failures reads the queue and expects the failed payment payloads, but the messages look like the one below. How should the tool obtain the payloads?',
        code: json(`{
  "requestContext": { "condition": "RetryAttemptsExhausted", "approximateInvokeCount": 4 },
  "KinesisBatchInfo": {
    "shardId": "shardId-000000000002",
    "startSequenceNumber": "49668899217531",
    "endSequenceNumber": "49668899217588",
    "batchSize": 12,
    "streamArn": "arn:aws:kinesis:eu-west-1:123456789012:stream/payments"
  }
}`),
        correct:
          'Read the records from the stream by shard and sequence numbers while they are still within the stream’s retention period',
        wrong: [
          'Read the payloads from the function’s dead-letter queue, where Lambda stores the bodies of the batch',
          'Read the payloads from a second message that Lambda sends to the queue after the retention period',
          'Set `FunctionResponseTypes` on the mapping, which adds the record bodies to these messages',
        ],
        why: 'For a stream source, the on-failure record sent to SQS or SNS describes the failed batch (shard, sequence number range, counts) and does not contain the data. The data is still in the stream, so a replay tool fetches it with a shard iterator at the start sequence number, before the retention period removes it. An S3 destination would receive the full invocation record. The function’s dead-letter queue is not used by event source mappings.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-lambda-integration-partial-batch',
    4,
    'A partial batch response names failed items. For a queue each message stands alone; for a stream, order decides where processing restarts.',
    [
      {
        key: 'kinesis-checkpoint',
        question:
          'A Kinesis mapping has `ReportBatchItemFailures` enabled. The handler processes a batch of ten records in order; the seventh fails, and the handler returns the response below. Which records does Lambda deliver again?',
        code: plain(`Batch (in shard order):  r1 r2 r3 r4 r5 r6 r7 r8 r9 r10
Handler result:          ok ok ok ok ok ok FAIL (stops processing here)

Returned: { "batchItemFailures": [ { "itemIdentifier": "<sequence number of r7>" } ] }`),
        correct: 'Records r7 to r10: Lambda restarts the shard at the reported sequence number',
        wrong: [
          'Record r7 only: the other nine records count as processed',
          'Records r1 to r10: a stream batch is always retried as a whole',
          'Records r8 to r10: the reported record itself is skipped as a bad record',
        ],
        why: 'For streams the reported sequence number becomes the checkpoint: everything before it is treated as done, and Lambda retries from that record onward, which keeps the shard in order. So r1 to r6 are not repeated, and r7 to r10 are delivered again. Only for SQS does a partial batch response return just the listed messages. Reporting never skips the failed record; skipping needs retry limits on the mapping.',
      },
      {
        key: 'two-failures',
        difficulty: 5,
        question:
          'A DynamoDB Streams mapping has `ReportBatchItemFailures` enabled. The handler processes all eight records of a batch independently and reports the two that failed, r3 and r6, in `batchItemFailures`. The developer assumes only those two will be retried. Which consequence must the handler be written for?',
        correct:
          'Records r3 to r8 are all delivered again, so r4, r5, r7 and r8 are processed a second time and need idempotent handling',
        wrong: [
          'Records r3 and r6 are delivered again as a batch of two, so no successful record is ever repeated',
          'Records r6 to r8 are delivered again, because Lambda restarts at the highest reported sequence number',
          'Records r1 to r8 are delivered again, because a response with more than one failure counts as a full failure',
        ],
        why: 'When several items are reported for a stream, Lambda uses the lowest sequence number among them as the checkpoint and retries everything from there: r3 through r8. Records after r3 that already succeeded are therefore processed again, which is why stream handlers must be idempotent, or should stop at the first failure. Retrying only the named items is the SQS behavior, and multiple failures do not turn the response into a full failure.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-lambda-integration-filtering',
    3,
    'Filter criteria are evaluated by the event source mapping before the function is invoked. What does the mapping do with a record that does not match?',
    [
      {
        key: 'stream-insert-filter',
        question:
          'A DynamoDB Streams mapping has the filter criteria below. The table receives inserts, updates and deletes of items of several types. For which changes is the function invoked?',
        code: json(`{
  "Filters": [
    {
      "Pattern": "{ \\"eventName\\": [\\"INSERT\\"], \\"dynamodb\\": { \\"NewImage\\": { \\"entity\\": { \\"S\\": [\\"INVOICE\\"] } } } }"
    }
  ]
}`),
        correct: 'Only for newly inserted items whose `entity` attribute is the string `INVOICE`',
        wrong: [
          'For every insert of any item, and also for every change to an `INVOICE` item',
          'For all changes, with the non-matching records removed from each batch afterwards',
          'Only for deleted items whose previous `entity` attribute was the string `INVOICE`',
        ],
        why: 'All conditions inside one pattern must match: the change must be an insert and the new image must have `entity` equal to `INVOICE`. Records that do not match are dropped by the mapping before invocation, so the function is neither invoked nor billed for them. Several entries in `Filters` would be combined with OR, but there is only one here, and a delete has no new image to match.',
      },
      {
        key: 'sqs-deleted',
        difficulty: 4,
        question:
          'Two functions each have an event source mapping on the same SQS queue. Function A filters on `{ "body": { "type": ["REFUND"] } }` and function B on `{ "body": { "type": ["CHARGE"] } }`. Many refunds and charges are never processed by either function. Why?',
        correct:
          'A mapping deletes messages that do not match its filter, so each function removes messages that were meant for the other',
        wrong: [
          'A queue supports one event source mapping at most, so the second mapping stays disabled',
          'A filter on the message body needs FIFO queues, so both filters are ignored on this queue',
          'A filtered message stays hidden for the retention period, so the other mapping cannot see it',
        ],
        why: 'A queue delivers each message to one consumer. When a mapping receives a message that fails its filter, Lambda removes it from the queue instead of leaving it for someone else, so a refund read by function B is deleted unprocessed. Filtering does not partition a queue: use one queue per consumer, for example behind an SNS topic with subscription filter policies. Several mappings on one queue are allowed, and body filters work on standard queues.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-lambda-integration-api-gateway',
    3,
    'API Gateway calls the function and waits. Check who is allowed to invoke it, and whose time limit ends first.',
    [
      {
        key: 'invoke-permission',
        question:
          'A developer creates a REST API method with a Lambda integration by using the AWS CLI. Test calls return HTTP 500, the function’s log group has no new entries, and the API’s execution log shows the entries summarized below. What is missing?',
        code: plain(`(7c1e0f42) Starting the Lambda integration request
(7c1e0f42) Execution failed: a configuration error, API Gateway is not permitted to invoke the function
(7c1e0f42) Method completed with status: 500`),
        correct:
          'A statement in the function’s resource-based policy that lets `apigateway.amazonaws.com` invoke it for this API',
        wrong: [
          'A statement in the function’s execution role that allows `apigateway:POST` on this API',
          'A statement in the caller’s IAM policy that allows `lambda:InvokeFunction` on the function',
          'A `VpcConfig` on the function, so that API Gateway can reach it over a private address',
        ],
        why: 'Services that push events to a function, such as API Gateway, S3 and SNS, need permission in the function’s resource-based policy (added with `aws lambda add-permission` or by the console and SAM automatically). Without it API Gateway cannot invoke the function, which is why the function logs nothing. The execution role is what the function’s own code may do, the API’s callers never invoke Lambda directly, and no VPC attachment is involved.',
      },
      {
        key: 'integration-timeout',
        difficulty: 4,
        question:
          'An HTTP API route invokes a report function whose timeout is 120 seconds. For large reports the client receives an error, yet the function’s log shows the invocation finishing successfully after 48 seconds, as in the timeline below. What explains this?',
        code: plain(`Client:    14:02:10  POST /reports sent
           14:02:40  error response received from API Gateway (no report)

Function:  14:02:10  START RequestId: 1b77...
           14:02:58  REPORT RequestId: 1b77...  Duration: 48211.90 ms  Status: success`),
        correct:
          'The API’s integration timeout, at most 30 seconds for an HTTP API, ended before the function did, so the function’s result was discarded',
        wrong: [
          'The function’s reserved concurrency was exhausted, so API Gateway returned an error for it',
          'The function returned a body that was too large, so Lambda replaced it with an error',
          'The function’s timeout applies per API route and must be configured again on the route',
        ],
        why: 'A synchronous caller has its own patience. An HTTP API waits at most 30 seconds for its integration; when that passes it answers the client with an error while the function carries on and completes, unseen. A function timeout longer than the caller’s limit does not help. For long work, accept the request, process it asynchronously and let the client fetch the result. Throttling or an oversized payload would not show a successful 48-second run.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-lambda-integration-dynamodb-stream',
    2,
    'A DynamoDB stream is configured on the table (what each record contains) and read through a mapping (where reading starts).',
    [
      {
        key: 'view-type',
        question:
          'A function must write an audit entry that shows the value of each changed attribute before and after an update. The stream records it receives look like the one below. What needs to change?',
        code: json(`{
  "eventName": "MODIFY",
  "dynamodb": {
    "Keys": { "pk": { "S": "ACCOUNT#5521" } },
    "SequenceNumber": "4421584500000000017450439091",
    "StreamViewType": "KEYS_ONLY"
  }
}`),
        correct: 'Set the table’s stream view type to `NEW_AND_OLD_IMAGES`',
        wrong: [
          'Set the mapping’s `StartingPosition` to `TRIM_HORIZON`',
          'Set the mapping’s `BatchSize` to 1 so that images fit in the event',
          'Set the function’s `FunctionResponseTypes` to include both images',
        ],
        why: 'What a stream record contains is decided by the stream view type of the table: only the keys, the new image, the old image, or both. An audit of before and after values needs `NEW_AND_OLD_IMAGES`. The starting position only chooses where a new mapping begins reading, the batch size does not change the content of a record, and function response types are for reporting batch item failures.',
      },
      {
        key: 'starting-position',
        difficulty: 4,
        question:
          'A team enables a stream on a busy table at 10:00 and creates the mapping below at 14:00. The new function should also process the changes made between 10:00 and 14:00, but it only ever sees later ones. Which change, applied when the mapping is created, gives the intended result?',
        code: yaml(`ProjectionMapping:
  Type: AWS::Lambda::EventSourceMapping
  Properties:
    EventSourceArn: !GetAtt AccountsTable.StreamArn
    FunctionName: !Ref ProjectionFunction
    StartingPosition: LATEST
    BatchSize: 100`),
        correct:
          '`StartingPosition: TRIM_HORIZON`, which starts with the oldest records still in the stream',
        wrong: [
          '`MaximumRecordAgeInSeconds: 14400`, which makes the mapping read four hours back',
          '`ParallelizationFactor: 4`, which replays the four hours in four concurrent batches',
          '`BisectBatchOnFunctionError: true`, which splits the missed interval into batches',
        ],
        why: '`LATEST` starts reading at records written after the mapping becomes active, so earlier changes are never delivered. `TRIM_HORIZON` begins at the oldest record the stream still holds; a DynamoDB stream keeps records for 24 hours, so the four hours are available. Maximum record age is a limit after which records are skipped, the parallelization factor is about concurrent batches per shard, and bisecting is error handling.',
      },
    ],
  ),
  ...configBlankFamily(
    'awsd-lambda-integration-mapping-keys',
    3,
    'The handler already returns the identifiers of the items that failed. Which value tells the mapping to read that response?',
    [
      {
        key: 'response-types',
        prompt:
          'The handler returns `batchItemFailures` for messages it could not process. Complete the event source mapping so Lambda returns only those messages to the queue. Fill in the value.',
        template: yaml(`InvoiceQueueMapping:
  Type: AWS::Lambda::EventSourceMapping
  Properties:
    EventSourceArn: !GetAtt InvoiceQueue.Arn
    FunctionName: !Ref InvoiceFunction
    BatchSize: 10
    FunctionResponseTypes:
      - {{blank:value}}`),
        blanks: { value: ['ReportBatchItemFailures'] },
        why: 'Partial batch responses are opt-in. Adding `ReportBatchItemFailures` to the mapping’s `FunctionResponseTypes` makes Lambda read the `batchItemFailures` list that the handler returns and keep only those items for another attempt. Without the value a normal return means the whole batch succeeded, and a thrown error means the whole batch failed.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-lambda-integration-permissions',
    4,
    'A service that pushes events must be allowed to invoke the function; anything Lambda does on the function’s behalf uses the execution role.',
    [
      {
        key: 'push-and-destination',
        question:
          'An S3 bucket should invoke a function for each uploaded object, and events that finally fail should be recorded in an SQS queue through an on-failure destination. The function’s code only reads the uploaded object. Which permissions does this setup need in addition to `s3:GetObject`?',
        right: [
          'A resource-based policy statement on the function that allows `s3.amazonaws.com` to invoke it for that bucket',
          'An execution role statement that allows `sqs:SendMessage` on the destination queue',
        ],
        wrong: [
          'An execution role statement that allows `lambda:InvokeFunction` on the function itself',
          'A bucket policy statement that allows the function’s execution role to call `s3:PutBucketNotification`',
          'An execution role statement that allows `sqs:ReceiveMessage` and `sqs:DeleteMessage` on the queue',
        ],
        why: 'S3 pushes events, so it needs permission to invoke the function in the function’s resource-based policy, ideally limited to the bucket’s ARN and account. Lambda writes the on-failure record with the execution role, which therefore needs `sqs:SendMessage`. A function does not invoke itself here, configuring the notification is done by whoever deploys, not by the function’s role, and receiving and deleting messages is what a queue consumer needs.',
      },
      {
        key: 'poll-stream',
        difficulty: 3,
        question:
          'A developer creates an event source mapping from a DynamoDB table’s stream to a function, but no records are ever delivered. Which conditions must hold for the mapping to read the stream?',
        right: [
          'The function’s execution role allows the stream read actions, such as `dynamodb:GetRecords` and `dynamodb:GetShardIterator`',
          'A stream is enabled on the table, and the mapping references the stream’s ARN',
        ],
        wrong: [
          'The function’s resource-based policy allows `dynamodb.amazonaws.com` to invoke the function',
          'The table’s resource policy allows the Lambda service to call `dynamodb:PutItem`',
          'The function is attached to a VPC that has a gateway endpoint for DynamoDB',
        ],
        why: 'With an event source mapping, Lambda reads the source by using the function’s execution role, so the role needs the stream’s read actions (the managed policy `AWSLambdaDynamoDBExecutionRole` contains them), and there must be a stream to read: it is enabled on the table and has its own ARN. DynamoDB does not push to the function, so no resource-based policy statement is needed, and neither write access to the table nor a VPC is involved.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-lambda-integration-async-config',
    3,
    'Read each property as a limit: on attempts, on waiting time, and on where a record goes for each outcome.',
    [
      {
        key: 'read-config',
        question:
          'A function that is invoked by Amazon EventBridge has the asynchronous configuration below. Which statements describe its behavior?',
        code: json(`{
  "FunctionArn": "arn:aws:lambda:eu-west-1:123456789012:function:sync-inventory:live",
  "MaximumRetryAttempts": 1,
  "MaximumEventAgeInSeconds": 3600,
  "DestinationConfig": {
    "OnSuccess": { "Destination": "arn:aws:events:eu-west-1:123456789012:event-bus/inventory" },
    "OnFailure": { "Destination": "arn:aws:sqs:eu-west-1:123456789012:inventory-failed" }
  }
}`),
        right: [
          'An event whose runs keep failing is attempted twice in total before a record goes to the queue',
          'An event that is processed successfully produces a record on the `inventory` event bus',
        ],
        wrong: [
          'An event that fails once is sent to the queue immediately and is also retried once',
          'An event may wait up to six hours in Lambda’s queue before it is discarded',
          'An event that succeeds on its retry produces records at both destinations',
        ],
        why: 'One retry means two attempts in total; only when the last attempt fails, or the event is older than the configured hour, does Lambda send a record to the on-failure destination. A success, on the first attempt or on the retry, produces a single record at the on-success destination. The configuration is attached to the alias `live`, so it applies to invocations of that alias.',
      },
    ],
  ),
];

const dataStores: readonly QuestionSource[] = [
  // 1.3.2
  ...scenarioFamily(
    'awsd-data-stores-choose-store',
    2,
    'Describe the data by how it is read: whole objects by name, items by key, rows combined by queries, or values that may be lost and rebuilt.',
    [
      {
        key: 'video-uploads',
        difficulty: 1,
        question:
          'An application lets users upload training videos of several gigabytes each. A video is always written once and later read as a whole by its identifier. Which data store fits?',
        correct: 'Amazon S3, which stores objects of any type and serves them by key',
        wrong: [
          'Amazon DynamoDB, which stores each video as one item of a table',
          'Amazon ElastiCache, which keeps the videos in memory for fast reads',
          'Amazon RDS, which stores each video in a column of a database row',
        ],
        why: 'Large files that are written once and fetched whole are objects, and S3 is the object store: virtually unlimited capacity, low cost per gigabyte and access by key over HTTPS. A DynamoDB item is limited to 400 KB, an in-memory cache is expensive and not meant as the durable copy, and a relational database handles large binary columns poorly and at a much higher storage cost.',
      },
      {
        key: 'reporting-joins',
        question:
          'A billing system stores customers, invoices and payments. Finance staff run new queries every week that combine the three, filter on arbitrary columns and total the amounts, and a payment must update two records atomically. Which data store fits?',
        correct: 'Amazon RDS, a relational database with SQL joins and transactions',
        wrong: [
          'Amazon DynamoDB, a key-value database queried by primary key',
          'Amazon S3, an object store that is read by object key',
          'Amazon ElastiCache, an in-memory store for short-lived values',
        ],
        why: 'Ad hoc queries that join several entities and aggregate over arbitrary columns are what a relational database and SQL are built for, together with multi-row transactions. DynamoDB is designed around access patterns known in advance; unplanned filters turn into table scans and it has no joins. S3 stores objects, not queryable rows, and a cache is neither durable nor queryable in that way.',
      },
      {
        key: 'profile-lookups',
        difficulty: 3,
        question:
          'A mobile backend reads and writes user profiles, always by user id. Traffic varies between a few hundred and tens of thousands of requests per second, responses must take single-digit milliseconds at any scale, the data must be durable, and the team does not want to manage servers or connection pools. Which data store fits best?',
        correct: 'Amazon DynamoDB, with the user id as the partition key',
        wrong: [
          'Amazon RDS, with the user id as the primary key of a table',
          'Amazon ElastiCache, with the user id as the cache key',
          'Amazon S3, with the user id as the object key',
        ],
        why: 'Lookups by a single key at very high and variable request rates, with consistent low latency and no servers to manage, are the core DynamoDB use case. RDS can serve key lookups, but it scales by instance size and replicas and needs connection management. ElastiCache is fast but is not the durable system of record, and S3 is not designed for small, frequently updated records at millisecond latency.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-data-stores-access-patterns',
    4,
    'List what the application asks of the data, including size, speed and ordering, and check each candidate store against every line of that list.',
    [
      {
        key: 'shopping-cart',
        difficulty: 3,
        question:
          'A team has written down the access patterns below for a shopping cart feature. Which choice satisfies all of them with the least custom code?',
        code: plain(`1. Get the cart of one user by user id            (very frequent)
2. Add, change or remove one line of that cart    (frequent)
3. Carts untouched for 14 days must disappear     (automatic)
4. Load is spiky and hard to predict; carts must survive restarts`),
        correct:
          'A DynamoDB table keyed by user id, with on-demand capacity and a TTL attribute set 14 days ahead',
        wrong: [
          'An ElastiCache cluster keyed by user id, with a 14-day expiry on each cart and no other store',
          'An S3 bucket with one object per cart and a lifecycle rule that expires objects after 14 days',
          'An RDS table of cart lines with a nightly job that deletes the rows of abandoned carts',
        ],
        why: 'Every pattern is a key lookup or a small update of one item, which DynamoDB serves durably; on-demand capacity absorbs unpredictable load, and TTL removes expired carts without code. A cache alone could lose carts when a node fails. S3 would need a whole-object rewrite for each changed line and its expiry counts from creation, not from the last change. RDS works but adds capacity planning and a cleanup job.',
      },
      {
        key: 'large-documents',
        question:
          'A service stores signed contracts as PDF files of 1 to 5 MB, each with a customer id, a signing date and a status. The application lists a customer’s contracts by date and then downloads one. The first design, shown below, fails on write. What is the appropriate design?',
        code: plain(`table.put_item(Item={
    "customerId": "C-2291",
    "signedAt": "2026-11-18",
    "status": "ACTIVE",
    "pdf": pdf_bytes,          # 3.4 MB
})

ValidationException: Item size has exceeded the maximum allowed size`),
        correct:
          'Store each PDF as an S3 object, and keep an item per contract in DynamoDB with the metadata and the object key',
        wrong: [
          'Split each PDF over several DynamoDB items and reassemble the parts on every download',
          'Compress each PDF before the write so that the item fits within the size limit',
          'Store each PDF in ElastiCache, and keep an item per contract in DynamoDB with the cache key',
        ],
        why: 'A DynamoDB item, including attribute names, can be at most 400 KB, so megabyte documents do not belong in it. The usual pattern stores the large object in S3 and a small item with the queryable attributes and a pointer in DynamoDB, so listing by customer and date stays a cheap query. Chunking adds complexity and read cost, PDFs barely compress, and a cache is not durable storage for contracts.',
      },
      {
        key: 'leaderboard',
        difficulty: 5,
        question:
          'A game keeps every player’s score durably in a DynamoDB table keyed by player id. A new screen must show the top 100 players and any player’s current rank, refreshed every second, while thousands of score updates arrive per second. Latency must stay within a few milliseconds. Which addition serves this access pattern best?',
        correct:
          'A sorted set in ElastiCache that is updated with each score change and read for ranks and the top 100',
        wrong: [
          'A global secondary index on the score attribute that is scanned each second for ranks and the top 100',
          'A Scan of the table every second whose results are sorted by score inside the application',
          'A nightly export of the table to S3 that is queried for ranks and the top 100',
        ],
        why: 'Ranking is an ordering over all players that changes constantly. An in-memory sorted set (Valkey or Redis OSS in ElastiCache) keeps members ordered by score and answers rank and top-N in very little time, while DynamoDB stays the durable record. An index on score does not give a player’s rank without reading everything above them, a Scan per second reads the whole table, and a nightly export is a day old.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-data-stores-store-traits',
    2,
    'For each option, ask whether the store can answer that request directly or would have to read far more data than it returns.',
    [
      {
        key: 's3-fit',
        question:
          'A team is deciding what to keep in Amazon S3. Which workloads suit an object store?',
        right: [
          'Images and stylesheets that a web application serves to browsers',
          'Application log files that are kept for later analysis',
        ],
        wrong: [
          'Counters that are incremented thousands of times per second',
          'Order rows that are joined with customer rows in reports',
          'Session tokens that must be read in under a millisecond',
        ],
        why: 'S3 stores whole objects durably and cheaply and serves them by key, which fits static assets and files such as logs, backups and exports. An object cannot be partly updated, so rapidly changing counters do not fit; joins need a relational database; and sub-millisecond lookups of small values are a job for an in-memory store.',
      },
      {
        key: 'hard-in-dynamodb',
        difficulty: 4,
        question:
          'A team plans to move the tables below from Amazon RDS to DynamoDB to remove database administration. They list what the application does today. Which of these requirements would be hard to meet in DynamoDB and should make them reconsider?',
        code: plain(`orders(order_id PK, customer_id, status, total, created_at)
order_lines(order_id, line_no, sku, quantity)

A. Load one order with its lines by order_id
B. List a customer's orders, newest first
C. Analysts filter orders by any combination of columns, decided on the day
D. Monthly report joining orders, order_lines and a products table with GROUP BY
E. Mark an order as shipped by order_id`),
        right: [
          'Requirement C, filtering by combinations of columns that are not known in advance',
          'Requirement D, a report that joins three tables and aggregates the result',
        ],
        wrong: [
          'Requirement A, loading an order and its lines by the order identifier',
          'Requirement B, listing the orders of one customer from newest to oldest',
          'Requirement E, updating the status of an order by its identifier',
        ],
        why: 'DynamoDB is efficient when the key of each request is known when the table is designed: an order with its lines under one partition key, a customer’s orders through an index sorted by date, an update by key. It has no joins or grouping, and filters on arbitrary attributes read whole tables. Unplanned analytical queries stay in a relational database (or run on exported data in an analytics service).',
      },
    ],
  ),
  // 1.3.3
  ...scenarioFamily(
    'awsd-data-stores-cache-choice',
    2,
    'A cache sits in front of a particular store. Which caching service was built for the store in the scenario, and does it apply to the reads being made?',
    [
      {
        key: 'dax-for-dynamodb',
        question:
          'A catalog service reads the same product items from DynamoDB many thousands of times per second with eventually consistent `GetItem` calls. The team wants microsecond read latency with as few code changes as possible. Which cache fits?',
        correct: 'DynamoDB Accelerator (DAX), used through its DynamoDB-compatible client',
        wrong: [
          'Amazon CloudFront, with the DynamoDB table configured as its origin',
          'Amazon RDS read replicas, with the table replicated to each of them',
          'S3 Transfer Acceleration, enabled for the Region of the table',
        ],
        why: 'DAX is an in-memory cache made for DynamoDB. Its client exposes the same operations as the DynamoDB API, so the application swaps the client and repeated reads are answered from memory. CloudFront caches HTTP responses from web origins, RDS replicas belong to relational databases, and Transfer Acceleration speeds up uploads to S3.',
      },
      {
        key: 'cloudfront-for-s3',
        question:
          'A website keeps its product images in an S3 bucket in one Region. Visitors on other continents see slow image loads, and the bucket receives the same GET requests over and over. Which caching solution fits?',
        correct: 'An Amazon CloudFront distribution with the bucket as its origin',
        wrong: [
          'A DynamoDB Accelerator (DAX) cluster with the bucket as its source',
          'An ElastiCache cluster that stores every image as a cached value',
          'An S3 Lifecycle rule that moves popular images to a faster class',
        ],
        why: 'CloudFront is a content delivery network: it caches objects at edge locations near viewers, so repeated requests are served without returning to the bucket. DAX only works with DynamoDB. Holding whole image libraries in an in-memory cache is costly and still leaves viewers far from the Region, and lifecycle rules change storage cost, not delivery latency.',
      },
      {
        key: 'elasticache-for-rds',
        difficulty: 3,
        question:
          'A dashboard runs the query below against Amazon RDS on every page view. It takes about 900 ms, the underlying data changes a few times per hour, and results that are a minute old are acceptable. The database CPU is the bottleneck. Which approach fits?',
        code: plain(`SELECT region, SUM(total) AS revenue
FROM orders
WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY region;`),
        correct:
          'Cache the query result in Amazon ElastiCache with a time to live of about a minute',
        wrong: [
          'Cache the query result in DynamoDB Accelerator (DAX) with its default settings',
          'Cache the query result in an environment variable of the application servers',
          'Cache the query result in an S3 Lifecycle rule with a one-minute expiration',
        ],
        why: 'An expensive, frequently repeated query whose result may be slightly stale is the classic case for an application cache: store the result in ElastiCache under a key and let a short time to live bound the staleness, so the database runs the query about once a minute instead of on every view. DAX only fronts DynamoDB, an environment variable is static configuration, and lifecycle rules manage objects, not query results.',
      },
      {
        key: 'dax-consistent-reads',
        difficulty: 4,
        question:
          'A team adds a DAX cluster in front of an inventory table and switches to the DAX client. Read latency and the table’s consumed read capacity do not change. The read path is shown. Why does DAX not help here?',
        code: plain(`response = dax_client.get_item(
    TableName="Inventory",
    Key={"sku": {"S": sku}},
    ConsistentRead=True,
)`),
        correct:
          'DAX passes strongly consistent reads through to DynamoDB and does not serve them from its cache',
        wrong: [
          'DAX caches only `Query` results, so single-item `GetItem` reads always go to DynamoDB',
          'DAX needs a warm-up of several days before it starts to answer any read from memory',
          'DAX serves only tables with on-demand capacity, and this table uses provisioned capacity',
        ],
        why: 'DAX cannot guarantee that its copy is the latest, so a request with `ConsistentRead` set to true is forwarded to DynamoDB and the answer is not cached. Only eventually consistent reads benefit. If the application really needs strongly consistent reads, DAX is the wrong tool for that path; if it does not, removing the flag lets the item cache work. DAX has an item cache for `GetItem` as well as a query cache, and no warm-up period or capacity-mode restriction.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-data-stores-cache-strategy',
    3,
    'Ask when an entry is put into the cache: when someone reads it, when someone writes it, or both. Then ask what a reader sees just after a change.',
    [
      {
        key: 'lazy-definition',
        difficulty: 1,
        question:
          'An application checks the cache first; on a miss it reads the database, stores the result in the cache and returns it. What is this caching strategy called?',
        correct: 'Lazy loading, also known as cache-aside',
        wrong: [
          'Write-through, also known as write-ahead',
          'Read replication, also known as fan-out',
          'Invalidation, also known as purge-on-read',
        ],
        why: 'Lazy loading (cache-aside) fills the cache only when data is requested and not found. Its strengths are that only data in demand is cached and that an empty cache is harmless; its costs are a slower first read and possibly stale entries. Write-through is the opposite direction: the cache is updated whenever the database is written.',
      },
      {
        key: 'stale-price',
        question:
          'A shop caches product records with the code below. After a price change in the admin screen, customers see the old price for up to an hour, which the business cannot accept. Reads vastly outnumber writes. Which change fixes this with the least load on the database?',
        code: plain(`def get_product(product_id):
    cached = cache.get(f"product:{product_id}")
    if cached:
        return json.loads(cached)
    row = db.query_one("SELECT * FROM products WHERE id = %s", product_id)
    cache.set(f"product:{product_id}", json.dumps(row), ex=3600)
    return row`),
        correct:
          'Update or delete the cache entry in the code path that writes a product (write-through or invalidation)',
        wrong: [
          'Lower the expiry from 3600 seconds to 1 second so that entries are reloaded all the time',
          'Remove the expiry so that entries stay in the cache until memory runs out',
          'Read from the database first and use the cache only when the database is unavailable',
        ],
        why: 'With lazy loading alone, an entry is only as fresh as its time to live. Changing the cache at the moment of the write keeps readers current while the cache still absorbs nearly all reads. A one-second expiry sends almost every read back to the database, removing the expiry makes entries stale forever, and reading the database first gives up the benefit of the cache entirely.',
      },
      {
        key: 'write-through-only',
        difficulty: 4,
        question:
          'A profile service uses the code below. After a cache node was replaced during maintenance, the service returned “profile not found” for most users, although every profile exists in the database. What is the flaw, and what fixes it?',
        code: plain(`def save_profile(user_id, profile):
    db.upsert("profiles", user_id, profile)
    cache.set(f"profile:{user_id}", json.dumps(profile))

def get_profile(user_id):
    cached = cache.get(f"profile:{user_id}")
    return json.loads(cached) if cached else None`),
        correct:
          'Reads rely on write-through alone; on a miss, `get_profile` should load from the database and store the result (lazy loading)',
        wrong: [
          'Writes go to the database first; `save_profile` should write the cache first and the database afterwards',
          'Entries have no expiry; `save_profile` should set a short time to live on every profile it stores',
          'Reads use one key per user; `get_profile` should fetch all profiles in one call after a node change',
        ],
        why: 'Write-through keeps the cache fresh but only for data written since the cache was last empty. A new or replaced node starts empty, and data that was never rewritten is missing. Combining the strategies solves it: write-through on updates, lazy loading on misses, with the database as the source of truth. Changing the write order or adding an expiry would create more misses, not fewer, as long as a miss returns nothing.',
      },
      {
        key: 'cache-churn',
        difficulty: 5,
        question:
          'A service writes every change of 40 million device records through to ElastiCache with no expiry, although only about 2% of devices are ever read. The cache is running out of memory and evicting entries, and one rarely written record was found to be wrong in the cache for weeks after a failed cache write. Lazy loading on a miss is already in place. Which change addresses both problems?',
        correct:
          'Set a time to live on the entries written to the cache, so that unread data expires and a wrong entry is eventually reloaded',
        wrong: [
          'Stop writing through and rely on lazy loading without any expiry, so that only data that is read gets cached',
          'Add nodes until all 40 million records fit in memory, so that nothing is evicted before it is read',
          'Write each record to the cache twice, so that a failed cache write is always followed by a second attempt',
        ],
        why: 'Write-through caches data nobody reads, and without an expiry an entry that missed an update stays wrong indefinitely. A time to live solves both: unread entries age out and free memory, and every entry is periodically refreshed from the database through the existing lazy-loading path. Dropping write-through while keeping no expiry would make stale entries permanent, more nodes pay to hold unused data, and a double write does not bound staleness.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-data-stores-edge-cache',
    4,
    'An edge cache keeps a file under its URL until its time to live ends. Which URLs change with each release, and which one must stay the same?',
    [
      {
        key: 'stale-bundle',
        question:
          'A single-page application is served from S3 through CloudFront. Each release overwrites `app.js`, but many users keep running the previous release for a day. The object’s metadata is shown. The team releases several times a day and wants users on the new code within minutes, without an extra step per release that can be forgotten. What should it do?',
        code: plain(`Key:            app.js
Cache-Control:  public, max-age=86400
Last-Modified:  Tue, 08 Dec 2026 10:14:09 GMT`),
        correct:
          'Give each build a versioned file name, such as `app.3f9c1e.js`, and reference that name from the page',
        wrong: [
          'Enable S3 Versioning on the bucket, so that CloudFront fetches the newest version each time',
          'Add an S3 Lifecycle rule that expires `app.js` after one day, so that the cached copy is dropped',
          'Raise `max-age` to one week, so that the edge locations refresh the file less often',
        ],
        why: 'CloudFront and browsers cache by URL for the stated lifetime, so overwriting an object under the same name is not seen until the cached copy expires. A name that changes with the content makes every release a new URL that is fetched at once, and old and new files can coexist with long lifetimes. An invalidation also works but is a step for every release. S3 Versioning and lifecycle rules do not touch the edge caches, and a longer `max-age` makes it worse.',
      },
      {
        key: 'index-html',
        difficulty: 5,
        question:
          'After switching to hashed asset names, a team uploads the files below with one cache policy for everything. Users still load the previous release for up to a year, although the new bundles are in the bucket. Which change makes new releases visible quickly while keeping the bundles cached as long as possible?',
        code: plain(`index.html            Cache-Control: public, max-age=31536000   (references app.9d2a71.js)
app.9d2a71.js         Cache-Control: public, max-age=31536000
app.3f9c1e.js         Cache-Control: public, max-age=31536000   (previous release)`),
        correct:
          'Serve `index.html` with a short or no-cache lifetime and keep the long lifetime for the hashed bundles',
        wrong: [
          'Serve the hashed bundles with a short lifetime and keep the long lifetime for `index.html`',
          'Delete `app.3f9c1e.js` from the bucket after each release so that the old bundle cannot load',
          'Give `index.html` a hashed name too, and keep the long lifetime for every file in the bucket',
        ],
        why: 'Hashed names only work if the file that points to them is fresh. `index.html` keeps its URL across releases, so it must be revalidated often (a short lifetime or `no-cache`), while the bundles, whose names change with their content, can be cached for a year. Shortening the bundles’ lifetime wastes the cache, deleting old bundles breaks users who still hold the old page, and an entry page with a changing name cannot be the address users open.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-data-stores-caching-facts',
    3,
    'Judge each statement by when the strategy or service touches the cache and which requests it can answer from memory.',
    [
      {
        key: 'lazy-facts',
        question:
          'A developer is documenting the trade-offs of lazy loading (cache-aside) for the team. Which statements are correct?',
        right: [
          'Only data that has been requested ends up in the cache',
          'A cache miss costs extra round trips before the data is returned',
        ],
        wrong: [
          'Cached data can never be stale, because every read checks the database',
          'An empty cache after a node failure makes the application return errors',
          'Every write to the database also writes the new value to the cache',
        ],
        why: 'With lazy loading the application fills the cache on a miss: a read of the cache, a read of the database and a write to the cache, which is why the first read is slower, and why only requested data is cached. A failed or new node just means more misses for a while. Entries are not refreshed when the database changes, so they can be stale until they expire or are invalidated; updating on every write is write-through.',
      },
      {
        key: 'dax-poor-fit',
        difficulty: 4,
        question:
          'A team is evaluating DynamoDB Accelerator (DAX) for four services that use DynamoDB. For which workloads is DAX a poor fit?',
        right: [
          'A ledger that reads balances with strongly consistent reads before every transfer',
          'An ingestion service that writes sensor readings and almost never reads them',
        ],
        wrong: [
          'A catalog that reads the same popular items repeatedly with eventually consistent reads',
          'A news feed that repeats the same eventually consistent queries for trending topics',
          'A game lobby that looks up the same player profiles many times per second',
        ],
        why: 'DAX speeds up repeated, eventually consistent reads from its item and query caches. Strongly consistent reads are passed through to DynamoDB uncached, so the ledger gains nothing, and a write-heavy workload with few reads only adds a hop and a cluster to pay for. Read-heavy services that tolerate slightly stale data and ask for the same keys or queries again and again are where DAX fits.',
      },
    ],
  ),
  // 1.3.1
  ...scenarioFamily(
    'awsd-data-stores-s3-lifecycle',
    3,
    'A lifecycle rule applies its actions to the objects selected by its filter, counted in days from each object’s creation.',
    [
      {
        key: 'log-archive',
        difficulty: 2,
        question:
          'An application writes log files to an S3 bucket. They are read often for a month, rarely afterwards, and must be deleted after two years. The team wants the lowest storage cost without running any code. What should it configure?',
        correct:
          'An S3 Lifecycle rule that transitions the objects to a colder storage class and expires them after two years',
        wrong: [
          'An S3 Event Notification that invokes a function to move and delete each log file',
          'An S3 Object Lock retention period of two years on every log file in the bucket',
          'An S3 Replication rule that copies the objects to a bucket with cheaper storage',
        ],
        why: 'S3 Lifecycle rules have two kinds of actions: transitions, which move objects to another storage class after a number of days, and expirations, which delete them. Both run inside S3 with nothing to operate. A function would be custom code to maintain, Object Lock prevents deletion instead of causing it, and replication creates additional copies and so adds cost.',
      },
      {
        key: 'read-rule',
        question:
          'A bucket without versioning has the lifecycle configuration below. Today is 100 days after both `exports/q3.csv` and `invoices/2026-0917.pdf` were uploaded. Where are the two objects?',
        code: json(`{
  "Rules": [
    {
      "ID": "archive-exports",
      "Status": "Enabled",
      "Filter": { "Prefix": "exports/" },
      "Transitions": [
        { "Days": 30, "StorageClass": "STANDARD_IA" },
        { "Days": 90, "StorageClass": "GLACIER" }
      ],
      "Expiration": { "Days": 180 }
    }
  ]
}`),
        correct:
          'The export is in S3 Glacier Flexible Retrieval, and the invoice is unchanged in its original storage class',
        wrong: [
          'The export is in S3 Standard-IA, and the invoice is in S3 Glacier Flexible Retrieval',
          'Both objects are in S3 Glacier Flexible Retrieval, and both expire at 180 days',
          'The export has been deleted, and the invoice is unchanged in its original storage class',
        ],
        why: 'The rule’s filter selects only keys that begin with `exports/`, so the invoice is not affected at all. For the export, the transitions apply in order of object age: Standard-IA after 30 days, then the `GLACIER` class (S3 Glacier Flexible Retrieval) after 90 days, which is where it is on day 100. Expiration removes it only once it is 180 days old.',
      },
      {
        key: 'multipart-leftovers',
        difficulty: 4,
        question:
          'A bucket’s storage bill is far higher than the total size of the objects that a listing shows. Clients upload large files with multipart upload over unreliable connections and often give up halfway. Which lifecycle action removes the hidden cost?',
        correct: '`AbortIncompleteMultipartUpload`, with a number of days after initiation',
        wrong: [
          '`Expiration`, with a number of days after object creation',
          '`NoncurrentVersionExpiration`, with a number of noncurrent days',
          '`Transition`, with a colder storage class for objects after one day',
        ],
        why: 'The parts of a multipart upload that was never completed or aborted stay in the bucket and are billed, but they are not objects, so a listing does not show them and object expiration does not remove them. The lifecycle action `AbortIncompleteMultipartUpload` deletes such parts a given number of days after the upload started. Noncurrent-version rules concern versioned objects, and a transition cannot move parts that are not yet an object.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-data-stores-versioned-lifecycle',
    4,
    'In a versioned bucket, deleting or expiring the current version does not remove data. Which versions does each lifecycle action act on?',
    [
      {
        key: 'delete-markers',
        question:
          'A versioning-enabled bucket holds daily database dumps. To keep only 30 days of dumps, the team added the rule below two months ago. Listings show no dumps older than 30 days, yet the bucket’s size keeps growing. Why, and what completes the rule?',
        code: json(`{
  "ID": "expire-dumps",
  "Status": "Enabled",
  "Filter": { "Prefix": "dumps/" },
  "Expiration": { "Days": 30 }
}`),
        correct:
          'Expiration only adds a delete marker and keeps the data as a noncurrent version; add `NoncurrentVersionExpiration` to remove those versions',
        wrong: [
          'Expiration is ignored in versioned buckets and nothing was deleted; suspend versioning so that the rule starts to apply',
          'Expiration needs a transition first and the dumps were never moved; add a transition to `GLACIER` before day 30',
          'Expiration runs once a year for versioned buckets and has not run yet; add a second rule with `Days` set to 1',
        ],
        why: 'In a versioning-enabled bucket, the `Expiration` action acts on the current version: S3 adds a delete marker, the object disappears from normal listings, and the data lives on as a noncurrent version that is still billed. To delete the data permanently, the rule also needs `NoncurrentVersionExpiration` with the number of days a version may remain noncurrent. Expiration is not ignored, needs no transition and does not run yearly.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-data-stores-retention',
    3,
    'Each service keeps data for a default period that the developer can change. What is the default for the store in the scenario, and which property sets it?',
    [
      {
        key: 'log-retention',
        difficulty: 2,
        question:
          'A team notices that the CloudWatch Logs bill of a two-year-old Lambda function grows every month, although the function’s traffic is flat. Nobody has changed any log settings. What explains the growth, and what fixes it?',
        correct:
          'Log groups keep log events indefinitely by default; set a retention period on the log group',
        wrong: [
          'Log groups double their storage every month by default; turn off log replication',
          'Log groups keep events for 30 days by default; the bill reflects more log streams',
          'Log groups expire only when the function is redeployed; redeploy the function monthly',
        ],
        why: 'By default CloudWatch Logs stores log data indefinitely, so a log group only ever grows. A retention setting on the log group (for example 30 or 90 days) makes CloudWatch delete older events automatically. Nothing in the default configuration removes events after 30 days, replication is not involved, and redeploying a function does not clear its log group.',
      },
      {
        key: 'queue-retention',
        question:
          'A consumer of the SQS queue below was switched off for six days during a migration. When it was started again, the messages of the first two days were gone, although nothing had received them and the queue has no dead-letter queue. What explains the loss?',
        code: json(`{
  "QueueUrl": "https://sqs.eu-west-1.amazonaws.com/123456789012/export-requests",
  "Attributes": {
    "VisibilityTimeout": "60",
    "MessageRetentionPeriod": "345600",
    "ReceiveMessageWaitTimeSeconds": "20"
  }
}`),
        correct:
          'The queue keeps a message for four days (345,600 seconds); older messages were deleted by SQS, and the retention period can be raised to 14 days',
        wrong: [
          'The visibility timeout of 60 seconds deletes a message that is not received within that time',
          'The long polling wait of 20 seconds discards a message when no consumer is connected',
          'The queue stops accepting new messages after four days without a consumer, so they were rejected',
        ],
        why: 'An SQS queue deletes messages that have been in it longer than its message retention period, which is four days by default and configurable up to 14 days. With the consumer away for six days, the oldest two days of messages aged out. The visibility timeout only hides a message after it has been received, long polling affects how a receive call waits, and a queue accepts messages whether or not anyone is consuming.',
      },
      {
        key: 'ttl-milliseconds',
        difficulty: 4,
        question:
          'TTL is enabled on a DynamoDB table with the attribute `expiresAt`. Items are written by the code below, and months later none has ever been deleted. An item is shown. What is wrong?',
        code: plain(`const expiresAt = Date.now() + 24 * 60 * 60 * 1000;   // one day from now
await doc.put({ TableName: "UploadTokens", Item: { token, userId, expiresAt } });

{ "token": "t-81c2", "userId": "u-417", "expiresAt": 1797422400000 }`),
        correct:
          'The value is in milliseconds; TTL expects epoch time in seconds, so these timestamps lie tens of thousands of years ahead',
        wrong: [
          'The value is a number; TTL expects an ISO 8601 date string, so these items are ignored by the TTL process',
          'The attribute is not a key; TTL expects the timestamp in the sort key, so these items are never examined',
          'The table has no stream; TTL expects DynamoDB Streams to be enabled, so the deletions cannot be issued',
        ],
        why: 'DynamoDB TTL compares the attribute, a Number in Unix epoch seconds, with the current time. `Date.now()` returns milliseconds, a value about a thousand times larger, which read as seconds is a date in the very distant future, so nothing ever expires. Dividing by 1,000 (and rounding down) fixes it. The attribute must be a number, not a string, need not be part of the key, and TTL does not depend on a stream.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-data-stores-object-lock',
    5,
    'Separate two needs: preventing deletion for a period, and deleting after a period. Then ask who, if anyone, may lift the protection early.',
    [
      {
        key: 'compliance-mode',
        question:
          'A regulation requires that trade confirmations stored in S3 cannot be deleted or overwritten by anyone, administrators included, for seven years, and that they are removed soon after that period. Which configuration meets both requirements?',
        correct:
          'S3 Object Lock in compliance mode with a seven-year retention period, plus lifecycle rules that remove the versions after seven years',
        wrong: [
          'S3 Object Lock in governance mode with a seven-year retention period, plus lifecycle rules that remove the versions after seven years',
          'A bucket policy that denies `s3:DeleteObject` to every principal, plus lifecycle rules that remove the versions after seven years',
          'S3 Versioning with MFA delete enabled on the bucket, plus lifecycle rules that remove the versions after seven years',
        ],
        why: 'Object Lock retention prevents an object version from being deleted or overwritten until the retention date. In compliance mode nobody can shorten the period or remove the lock, not even the root user; in governance mode, principals with a special permission can bypass it, which fails “administrators included”. A bucket policy can be edited by an administrator, and MFA delete still lets authorized people delete. Lifecycle rules (expiration of current and noncurrent versions) handle removal once the lock has ended.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-data-stores-lifecycle-facts',
    2,
    'Distinguish mechanisms that remove or move data on a schedule from those that copy, protect or merely describe it.',
    [
      {
        key: 'rule-actions',
        question:
          'A developer is writing an S3 Lifecycle configuration for a bucket. Which actions can a lifecycle rule perform?',
        right: [
          'Transition objects to another storage class after a number of days',
          'Expire objects so that they are deleted after a number of days',
        ],
        wrong: [
          'Replicate objects to a bucket in another Region after a number of days',
          'Encrypt objects with a different KMS key after a number of days',
          'Invoke a Lambda function for each object after a number of days',
        ],
        why: 'A lifecycle rule selects objects with a filter and applies transition actions (move to another storage class) and expiration actions (delete objects, noncurrent versions or incomplete multipart uploads). Replication is a separate bucket feature, encryption is set at upload or by bucket default, and lifecycle rules do not invoke functions; event notifications do.',
      },
      {
        key: 'automatic-removal',
        difficulty: 3,
        question:
          'An application must stop keeping personal data after 90 days, and the team wants the stores themselves to remove it, with no scheduled jobs. Which mechanisms delete data automatically once a configured time has passed?',
        right: [
          'A DynamoDB TTL attribute on each item',
          'An S3 Lifecycle expiration rule on the bucket',
        ],
        wrong: [
          'An S3 Object Lock retention period on each object',
          'An RDS automated backup retention period on the instance',
          'A DynamoDB global secondary index on a date attribute',
        ],
        why: 'DynamoDB TTL deletes items after the timestamp stored in the item, and an S3 Lifecycle expiration deletes objects after a number of days; both run inside the service. Object Lock does the opposite: it prevents deletion until a date. The RDS backup retention period controls how long backups are kept, not rows in tables, and an index only makes old items easier to find for a job that would still have to delete them.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-data-stores-ttl-facts',
    3,
    'TTL is a background process of the table. Consider when it acts, what it costs, and what a reader may still see in the meantime.',
    [
      {
        key: 'ttl-behavior',
        question:
          'A team enables TTL on a DynamoDB table of one-time passwords that are valid for five minutes. Which statements should shape their design?',
        right: [
          'An expired item can remain readable for some time, so the code must also compare the expiry time itself',
          'Deletions by TTL do not consume the table’s write capacity',
        ],
        wrong: [
          'An expired item is removed within one second, so a successful read proves that the password is valid',
          'Deletions by TTL require a scheduled Lambda function that the team deploys',
          'TTL can be enabled only on tables that use provisioned capacity',
        ],
        why: 'TTL is a background cleanup, not a precise timer: expired items are typically deleted within a few days of expiry and stay readable until then, so validity must be checked in the read (a condition, a filter or code). The deletions are performed by DynamoDB itself at no write-capacity cost, with no function to deploy, and TTL works in both capacity modes.',
      },
    ],
  ),
  ...configBlankFamily(
    'awsd-data-stores-ttl-specification',
    3,
    'The table has to be told which attribute of each item holds the expiry timestamp.',
    [
      {
        key: 'attribute-name',
        prompt:
          'Items in this table carry their expiry time in the attribute `purgeAt`. Complete the CloudFormation template so DynamoDB deletes expired items. Fill in the property name.',
        template: yaml(`DraftsTable:
  Type: AWS::DynamoDB::Table
  Properties:
    BillingMode: PAY_PER_REQUEST
    AttributeDefinitions:
      - AttributeName: draftId
        AttributeType: S
    KeySchema:
      - AttributeName: draftId
        KeyType: HASH
    TimeToLiveSpecification:
      {{blank:property}}: purgeAt
      Enabled: true`),
        blanks: { property: ['AttributeName'] },
        why: 'TTL is switched on per table with a `TimeToLiveSpecification` that has two properties: `Enabled` and `AttributeName`, the name of the attribute whose numeric value (epoch seconds) DynamoDB compares with the current time. The attribute does not have to appear in `AttributeDefinitions`, which lists only key attributes.',
      },
    ],
  ),
];

const ordersSchema = `Table Orders
  Partition key: customerId (S)     Sort key: orderDate (S)
  Other attributes: orderId, status, total, lines

Global secondary index StatusIndex
  Partition key: status (S)         Sort key: orderDate (S)`;

const dynamodb: readonly QuestionSource[] = [
  // 1.3.4
  ...scenarioFamily(
    'awsd-dynamodb-partition-key',
    3,
    'DynamoDB spreads items over partitions by partition key value. How many distinct values are there, and how evenly are requests spread over them?',
    [
      {
        key: 'session-key',
        difficulty: 1,
        question:
          'A table will hold one item per login session, and every request reads or writes one session. Which attribute is the best partition key?',
        correct: '`sessionId`, a unique identifier generated for each session',
        wrong: [
          '`country`, the country the user signed in from',
          '`isActive`, a flag that is true or false',
          '`loginDate`, the calendar day of the sign-in',
        ],
        why: 'A good partition key has many distinct values that requests are spread evenly across, and it is the value the application knows when it reads. A unique session id has the highest possible cardinality and matches the access pattern. A country, a flag or a date has few values, so most items and most traffic would land on a handful of partitions.',
      },
      {
        key: 'device-type',
        question:
          'A telemetry table uses the key schema below. Writes are throttled every evening, although the table’s consumed write capacity is well under what is provisioned. What is the most likely cause, and what key would avoid it?',
        code: plain(`Table Telemetry (provisioned: 4,000 WCU)
  Partition key: deviceType   (values: THERMOSTAT, CAMERA, LOCK, SENSOR, HUB)
  Sort key:      readingAt

CloudWatch, 19:00-21:00:  ConsumedWriteCapacityUnits  about 1,500/s
                          WriteThrottleEvents         thousands per minute
Most throttled key (Contributor Insights):  deviceType = CAMERA`),
        correct:
          'Five key values concentrate the writes on a few partitions; use the high-cardinality `deviceId` as the partition key',
        wrong: [
          'The sort key is a timestamp, which DynamoDB cannot index quickly; use a random sort key instead',
          'The table is provisioned too low overall; use 8,000 WCU with the same key schema',
          'The device types are strings, which hash unevenly; use numeric codes for the five types',
        ],
        why: 'All items with the same partition key value are stored together, and a single partition can only absorb a limited share of throughput, so with five values the cameras alone overload theirs while the table as a whole is underused: a hot partition. A key with many values, such as the device id, spreads the same writes over many partitions. More total capacity does not lift the per-partition ceiling, and the data type of the key is irrelevant.',
      },
      {
        key: 'popular-event',
        difficulty: 5,
        question:
          'A ticketing table uses `eventId` as its partition key; there are tens of thousands of events. When sales open for one very popular concert, writes for that event are throttled, while all other events are fine. The team must keep selling that concert at several thousand writes per second. Which change addresses the cause?',
        correct:
          'Spread the concert’s writes over several partition key values, such as `eventId#0` to `eventId#19`, and read across those shards',
        wrong: [
          'Switch the table to on-demand capacity mode, so that the single key is no longer limited',
          'Add a global secondary index on `eventId`, so that the writes are divided between table and index',
          'Enable strongly consistent reads for the concert, so that the writes are applied in order',
        ],
        why: 'The key has high cardinality, but one value receives a disproportionate share of traffic, and the throughput a single partition can deliver is bounded (about 1,000 write units per second) in either capacity mode. Write sharding adds a suffix so the hot key becomes many keys on many partitions; reads then query each suffix. On-demand mode removes capacity planning for the table, not the per-partition limit. An index adds write work, and read consistency does not affect write throttling.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-dynamodb-keys-attributes',
    2,
    'The primary key is the only part of an item that the table’s schema fixes. Ask what identifies an item, and what the table must be told in advance.',
    [
      {
        key: 'composite-unique',
        question:
          'A table has partition key `customerId` and sort key `addressLabel`. An application runs the three writes below in order, with no condition expressions. How many items does the table hold for this customer afterwards?',
        code: plain(`PutItem  { customerId: "C-17", addressLabel: "home",   city: "Leeds" }
PutItem  { customerId: "C-17", addressLabel: "office", city: "York"  }
PutItem  { customerId: "C-17", addressLabel: "home",   city: "Hull"  }`),
        correct: 'Two: “office”, and “home” with the city Hull',
        wrong: [
          'One: each write replaced the previous item of customer C-17',
          'Three: every PutItem call adds a new item',
          'Two: “office”, and “home” with the city Leeds',
        ],
        why: 'With a composite primary key, an item is identified by the combination of partition key and sort key. The first two writes have different sort keys, so both are stored under the same partition key. The third has the same combination as the first, and an unconditional `PutItem` replaces the existing item, so “home” now holds Hull. Only a condition expression would have rejected the overwrite.',
      },
      {
        key: 'attribute-definitions',
        difficulty: 3,
        question:
          'The template below fails to deploy with a validation error saying that the number of attributes in the key schema does not match the attributes defined. What should the developer change?',
        code: yaml(`MembersTable:
  Type: AWS::DynamoDB::Table
  Properties:
    BillingMode: PAY_PER_REQUEST
    AttributeDefinitions:
      - { AttributeName: memberId, AttributeType: S }
      - { AttributeName: email, AttributeType: S }
      - { AttributeName: joinedAt, AttributeType: N }
    KeySchema:
      - { AttributeName: memberId, KeyType: HASH }`),
        correct:
          'Remove `email` and `joinedAt` from `AttributeDefinitions`; only attributes used in a key of the table or an index are defined',
        wrong: [
          'Add `email` and `joinedAt` to `KeySchema`; every defined attribute must be part of the primary key',
          'Change `BillingMode` to `PROVISIONED`; on-demand tables cannot define more than one attribute',
          'Add a `NonKeyAttributes` list with `email` and `joinedAt`; other attributes are declared there',
        ],
        why: 'DynamoDB is schemaless apart from keys. `AttributeDefinitions` declares the name and type of exactly those attributes that appear in the table’s key schema or in the key schema of a secondary index; everything else is simply written on items. Defining attributes that no key uses is a validation error. A primary key has at most a partition key and a sort key, and `NonKeyAttributes` belongs to index projections.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-dynamodb-indexes',
    3,
    'A local secondary index lives inside each partition of the table; a global secondary index is a separate structure. What follows from that for consistency and limits?',
    [
      {
        key: 'lsi-strong',
        question:
          'A new table will store support tickets with partition key `customerId` and sort key `ticketId`. One screen must list a customer’s tickets ordered by `updatedAt`, and it must reflect a change immediately after it is saved. The table has not been created yet. Which index fits?',
        correct:
          'A local secondary index with sort key `updatedAt`, queried with strongly consistent reads',
        wrong: [
          'A global secondary index with partition key `updatedAt`, queried with strongly consistent reads',
          'A global secondary index with sort key `updatedAt`, which is always up to date',
          'A local secondary index with partition key `updatedAt`, added after the first tickets exist',
        ],
        why: 'The screen needs a different sort order within the same partition key, which is what a local secondary index provides, and local secondary indexes support strongly consistent reads. Global secondary indexes are updated asynchronously and can only be read with eventual consistency. A local secondary index always shares the table’s partition key and can only be defined when the table is created, which is possible here.',
      },
      {
        key: 'item-collection',
        difficulty: 4,
        question:
          'A table of audit events has partition key `tenantId`, sort key `eventId` and a local secondary index on `eventTime`. Writes for the largest tenant now fail with the error below, while other tenants are unaffected and the table has plenty of capacity. What is the cause?',
        code: plain(`ItemCollectionSizeLimitExceededException: Collection size exceeded.
  tenantId = "T-0042"`),
        correct:
          'With a local secondary index, all items that share one partition key value may total at most 10 GB, and this tenant has reached that',
        wrong: [
          'With a local secondary index, each item may be at most 10 KB, and this tenant writes larger events',
          'With a local secondary index, a table may hold at most 10 GB in total, and the table is full',
          'With a local secondary index, a partition key may have at most 10,000 items, and this tenant has more',
        ],
        why: 'A local secondary index is stored together with the table’s items for each partition key value, so such an item collection cannot be spread over several partitions and is limited to 10 GB (table items plus index entries). One very large tenant hits the limit while others do not. Tables without local secondary indexes have no such limit, which is one reason to prefer a global secondary index or a finer partition key for unbounded collections.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-dynamodb-projections',
    4,
    'An index holds a copy of only the attributes projected into it. What happens when a query asks for one that is not there depends on the kind of index.',
    [
      {
        key: 'missing-attribute',
        difficulty: 3,
        question:
          'A query on the global secondary index below returns the right orders, but the `total` attribute is missing from every item, although the table’s items all have it. Why?',
        code: plain(`Index StatusIndex:  partition key status, sort key orderDate, ProjectionType KEYS_ONLY

Query(IndexName="StatusIndex",
      KeyConditionExpression="#s = :s",
      ProjectionExpression="orderId, orderDate, #t",
      ExpressionAttributeNames={"#s": "status", "#t": "total"},
      ExpressionAttributeValues={":s": {"S": "PENDING"}})`),
        correct:
          'The index contains only key attributes, and a query on a global secondary index can return only attributes projected into it',
        wrong: [
          'The name `total` is a reserved word, and attributes with reserved names are dropped from index queries',
          'The index is eventually consistent, and non-key attributes arrive a few minutes after the keys',
          'The query lacks `Select="ALL_ATTRIBUTES"`, which makes an index query read the table as well',
        ],
        why: 'A global secondary index is a separate copy holding its own keys, the table’s keys and whatever the projection adds. With `KEYS_ONLY`, `total` is not in the index, and DynamoDB does not fetch missing attributes from the table for a global secondary index. Project the attribute (`INCLUDE`) or look the items up in the table. The placeholder already handles the name, and asking for all attributes is not allowed on such an index unless it projects them.',
      },
      {
        key: 'lsi-fetch',
        question:
          'A query on a local secondary index returns 40 small items, yet it consumes many times the read capacity the team calculated from the size of the index entries. The request is shown. What explains the extra consumption?',
        code: plain(`Index ByDueDate (local):  sort key dueDate, ProjectionType KEYS_ONLY
Table items:              about 9 KB each (include a large "notes" attribute)

Query(IndexName="ByDueDate",
      KeyConditionExpression="projectId = :p AND dueDate < :d",
      ProjectionExpression="taskId, dueDate, notes",
      ReturnConsumedCapacity="INDEXES")`),
        correct:
          'The attribute `notes` is not projected, so DynamoDB fetches each matching item from the table, reading the full items',
        wrong: [
          'The index is local, so every query on it scans the whole partition before the key condition is applied',
          'The parameter `ReturnConsumedCapacity` doubles the cost of a query, because the capacity is measured twice',
          'The comparison `dueDate < :d` cannot use the sort key, so it is evaluated as a filter on all items',
        ],
        why: 'For a local secondary index, DynamoDB will fetch attributes that are not projected from the base table automatically. Each fetch reads the entire table item, so 40 items of 9 KB cost far more than 40 small index entries. Projecting `notes` into the index, or not requesting it, removes the fetches. Sort key comparisons are valid key conditions, and asking for consumed capacity only reports it.',
      },
      {
        key: 'choose-projection',
        difficulty: 5,
        question:
          'A table stores documents of about 60 KB each (mostly one large `body` attribute) and receives many updates to `body`. A new list screen queries a global secondary index by `ownerId` and shows only `title`, `status` and `updatedAt` for up to 50 documents. Which projection gives the lowest total cost for this screen and for the writes?',
        correct:
          '`INCLUDE` with `title`, `status` and `updatedAt`, so the screen reads small index entries and `body` updates do not touch the index',
        wrong: [
          '`ALL`, so the screen never needs the table, and the index always holds the complete documents',
          '`KEYS_ONLY`, so the index stays minimal, and the screen fetches the 50 documents from the table',
          '`ALL`, restricted by a `ProjectionExpression` on each query, so that only three attributes are read',
        ],
        why: 'Read cost depends on the size of what is read from the index, and index write cost on whether a projected attribute changes. Including just the three displayed attributes keeps entries small and means an update to `body` causes no index write. `ALL` copies 60 KB per item, making queries expensive and every `body` update a second large write; a projection expression trims the response, not the capacity consumed. `KEYS_ONLY` forces 50 reads of 60 KB items from the table.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-dynamodb-consistency',
    3,
    'A read is eventually consistent unless the request asks otherwise, and a stronger read costs more and is not offered everywhere.',
    [
      {
        key: 'read-own-write',
        difficulty: 2,
        question:
          'A handler saves a user’s new display name and then immediately reads the item back to build its response. Occasionally the response contains the old name. The read is shown. What makes the read return the latest value?',
        code: plain(`await client.send(new GetItemCommand({
  TableName: "Users",
  Key: { userId: { S: userId } },
}));`),
        correct: 'Add `ConsistentRead: true` to the request',
        wrong: [
          'Add `ReturnConsumedCapacity: "TOTAL"` to the request',
          'Add `ProjectionExpression: "displayName"` to the request',
          'Add `ScanIndexForward: false` to the request',
        ],
        why: 'Reads are eventually consistent by default: a read made right after a write may be answered from a copy that has not received the write yet. Setting `ConsistentRead` to true requests a strongly consistent read, which reflects all writes acknowledged before it, at twice the read capacity. The other parameters report capacity, limit the returned attributes or set the sort order of a query; none affects consistency.',
      },
      {
        key: 'gsi-consistent',
        question:
          'After writing an order, a service queries a global secondary index to show the customer’s open orders and wants the new order to be included for certain. The request below is rejected with a validation error. What is true about this request?',
        code: plain(`Query(TableName="Orders", IndexName="StatusIndex",
      KeyConditionExpression="#s = :open",
      ConsistentRead=True, ...)

Result: ValidationException (the request combines ConsistentRead with a global secondary index)`),
        correct:
          'Global secondary indexes support only eventually consistent reads; for a guaranteed current result, read the table by its own key',
        wrong: [
          'Global secondary indexes support consistent reads only after the index’s capacity is raised to match the table',
          'Global secondary indexes support consistent reads with `Scan` operations only, not with `Query` operations',
          'Global secondary indexes support consistent reads once the index has been given the projection type `ALL`',
        ],
        why: 'A global secondary index is maintained asynchronously from the table, so DynamoDB cannot offer strongly consistent reads on it; the parameter is rejected. If the result must include a write that was just made, read the base table (or a local secondary index) with a consistent read, or design the screen to tolerate a short delay. Index capacity, the operation used and the projection do not change this.',
      },
      {
        key: 'rcu-math',
        difficulty: 4,
        question:
          'A provisioned table holds items of about 7 KB. A service will perform 100 `GetItem` calls per second on it with default settings. How many read capacity units does this workload need?',
        correct: '100, because each eventually consistent read of a 7 KB item costs one unit',
        wrong: [
          '200, because each read of a 7 KB item costs two units whatever its consistency',
          '50, because each eventually consistent read costs half a unit whatever the item size',
          '700, because each read costs one unit per kilobyte of the item that is returned',
        ],
        why: 'Read capacity is counted in 4 KB steps: a 7 KB item rounds up to 8 KB, or two units for a strongly consistent read. The default is an eventually consistent read, which costs half, so one unit per read and 100 units for 100 reads per second. The same workload with `ConsistentRead` set to true would need 200. One unit per kilobyte is how writes are counted, not reads.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-dynamodb-strong-reads',
    3,
    'Strong consistency needs the read to be answered from the data that the write itself updated. Which of these are separate, asynchronously maintained copies?',
    [
      {
        key: 'where-available',
        question:
          'A developer wants to know where a strongly consistent read can be requested in DynamoDB. Which of these support it?',
        right: ['A `GetItem` or `Query` on the base table', 'A `Query` on a local secondary index'],
        wrong: [
          'A `Query` on a global secondary index',
          'A read of the table’s DynamoDB stream',
          'A `Scan` on a global secondary index',
        ],
        why: 'Strongly consistent reads are available on tables and on local secondary indexes, which are stored with the table’s data, by setting `ConsistentRead` on `GetItem`, `Query` or `Scan`. Global secondary indexes and streams are updated asynchronously after the write, so reads from them are always eventually consistent, whichever operation is used.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-dynamodb-query-scan',
    4,
    'A Query reads items of one partition key in sort key order, at most 1 MB per call. Follow what is read, what is filtered afterwards, and what tells you there is more.',
    [
      {
        key: 'newest-first',
        difficulty: 2,
        question:
          'A table of sensor readings has partition key `sensorId` and sort key `readingAt` (an ISO 8601 timestamp). What does the request below return?',
        code: plain(`Query(TableName="Readings",
      KeyConditionExpression="sensorId = :s",
      ExpressionAttributeValues={":s": {"S": "S-204"}},
      ScanIndexForward=False,
      Limit=1)`),
        correct: 'The most recent reading of sensor S-204',
        wrong: [
          'The oldest reading of sensor S-204',
          'One arbitrary reading of sensor S-204',
          'The most recent reading of any sensor',
        ],
        why: 'A Query returns the items of one partition key value ordered by sort key. `ScanIndexForward` set to false reverses the order to descending, so the largest sort key, the latest timestamp, comes first, and `Limit=1` stops after one item. This reads a single item and is the standard way to get “the latest” without scanning. The key condition restricts the result to one sensor.',
      },
      {
        key: 'limit-filter',
        difficulty: 3,
        question:
          'A page should show a customer’s ten most recent open tickets. The request below returns only three items together with a `LastEvaluatedKey`, although the customer has dozens of open tickets. Why?',
        code: plain(`Query(TableName="Tickets",
      KeyConditionExpression="customerId = :c",
      FilterExpression="#st = :open",
      ScanIndexForward=False,
      Limit=10)

Response: Count 3, ScannedCount 10, LastEvaluatedKey { ... }`),
        correct:
          '`Limit` caps the items read before the filter is applied: ten tickets were read and only three of them were open',
        wrong: [
          '`Limit` is ignored when a filter is present: the query stopped because it reached the 1 MB page size',
          '`Limit` counts read capacity units: ten units were enough to read three tickets of this size',
          '`Limit` applies per partition: the customer’s tickets are stored on three separate partitions',
        ],
        why: 'DynamoDB applies `Limit` to the number of items it evaluates, then applies the filter to those items. `ScannedCount` of 10 with `Count` of 3 shows exactly that. To fill the page, keep querying from `LastEvaluatedKey` until ten matches are collected, or better, make the status part of a key (for example an index keyed for open tickets) so that no filtering is needed.',
      },
      {
        key: 'first-page-only',
        question:
          'A nightly export of one tenant’s invoices is incomplete for large tenants and complete for small ones. The export code is shown. What is wrong?',
        code: plain(`def export_invoices(tenant_id):
    response = table.query(KeyConditionExpression=Key("tenantId").eq(tenant_id))
    write_csv(response["Items"])`),
        correct:
          'A Query returns at most 1 MB per call; the code must repeat the query with `ExclusiveStartKey` set to `LastEvaluatedKey` until none is returned',
        wrong: [
          'A Query returns at most 100 items per call; the code must raise `Limit` to the number of invoices the tenant has',
          'A Query is eventually consistent; the code must set `ConsistentRead` so that the missing invoices are included',
          'A Query cannot read large partitions; the code must use a Scan with a filter on `tenantId` for large tenants',
        ],
        why: 'Query and Scan results are paginated: each call returns up to 1 MB of data and, if more items match, a `LastEvaluatedKey`. Passing that key as `ExclusiveStartKey` in the next call continues where the previous one stopped; the result is complete only when a response has no `LastEvaluatedKey`. Small tenants fit in one page, which hid the bug. There is no 100-item cap, consistency does not truncate results, and a Scan paginates the same way.',
      },
      {
        key: 'empty-page',
        difficulty: 5,
        question:
          'A job scans a large table for the few items with `flagged = true`. It ends after a few seconds having found nothing, although flagged items exist. The loop is shown. What is the bug?',
        code: plain(`start_key = None
while True:
    kwargs = {"FilterExpression": Attr("flagged").eq(True)}
    if start_key:
        kwargs["ExclusiveStartKey"] = start_key
    page = table.scan(**kwargs)
    if not page["Items"]:
        break                      # nothing left
    handle(page["Items"])
    start_key = page.get("LastEvaluatedKey")
    if not start_key:
        break`),
        correct:
          'A page can be empty because the filter removed everything that was read; only a missing `LastEvaluatedKey` means the scan is finished',
        wrong: [
          'A filter on a Boolean attribute never matches in a Scan; the attribute must be compared with the string "true"',
          'A Scan with a filter needs `ConsistentRead`; without it flagged items are skipped until they have been replicated',
          'A Scan returns the matching items only on its last page; the loop must collect the keys first and read the items afterwards',
        ],
        why: 'Each Scan call reads up to 1 MB of the table and then applies the filter, so a page in which no item matches comes back with an empty `Items` list and a `LastEvaluatedKey`. Treating the empty list as the end stops the job after the first megabyte. The only end-of-data signal is the absence of `LastEvaluatedKey`. Boolean comparisons work in filters, consistency does not hide items for long, and matches are returned on the page where they are read.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-dynamodb-query-facts',
    3,
    'For each request ask: is there a table or index whose partition key the request gives exactly? For each statement about filters ask: is it about what is read or what is returned?',
    [
      {
        key: 'filter-facts',
        question:
          'A developer adds a `FilterExpression` to a Query that already has a key condition. Which statements about the filter are correct?',
        right: [
          'It is applied after the items are read, before they are returned',
          'It does not reduce the read capacity that the Query consumes',
        ],
        wrong: [
          'It may test the partition key in place of a key condition',
          'It is applied before `Limit`, so pages are always full',
          'It raises the amount of data one call can read above 1 MB',
        ],
        why: 'A filter expression discards items after DynamoDB has read them, so the capacity consumed and the 1 MB page limit are determined by what the key condition selects, not by what survives the filter. `Limit` is likewise applied before the filter, so pages can be short or empty. Key attributes belong in the key condition; a Query always needs an equality on the partition key there.',
      },
      {
        key: 'served-by-query',
        difficulty: 4,
        question:
          'An application uses the table and index below. Which of the listed requests can be answered with a single Query, without a Scan or a filter on non-key attributes?',
        code: plain(ordersSchema),
        right: [
          'All orders of customer C-17 placed in November 2026',
          'All orders with status SHIPPED from the last seven days',
        ],
        wrong: [
          'All orders with a total above 500, for any customer',
          'The order with a given `orderId`, when the customer is unknown',
          'All orders placed on 3 December 2026, for any customer or status',
        ],
        why: 'A Query needs an equality on the partition key of the table or index it reads and may add a range on the sort key. Customer plus date range matches the table’s key; status plus date range matches `StatusIndex`. A total, an order id or a date alone is not a partition key anywhere in this schema, so those requests would need a Scan or a new index designed for them.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-dynamodb-conditional-writes',
    4,
    'A condition is checked and the write applied as one atomic step on the server. Compare that with code that reads first and writes afterwards.',
    [
      {
        key: 'not-retryable',
        difficulty: 3,
        question:
          'A seat-booking handler writes with the condition `attribute_not_exists(bookedBy)` and receives the error below. A colleague suggests retrying the same request with exponential backoff. What is the right way to treat this error?',
        code: plain(`ConditionalCheckFailedException: The conditional request failed
  HTTP status 400`),
        correct:
          'As a final answer for this request: the seat is already booked, so tell the user instead of retrying',
        wrong: [
          'As throttling: the table is short of write capacity, so retry with exponential backoff',
          'As a transient fault: the condition is evaluated eventually, so retry after a short pause',
          'As a syntax problem: the expression is invalid, so correct it and deploy the handler again',
        ],
        why: 'A failed condition means DynamoDB evaluated the expression against the current item and it was false: someone else holds the seat. Retrying the identical request will fail the same way, which is why the SDKs do not retry this error. The application turns it into a business outcome. Throttling has its own exceptions, conditions are evaluated at once and atomically, and an invalid expression would be a `ValidationException`.',
      },
      {
        key: 'stock-race',
        question:
          'Under load, the code below sometimes sells more units than are in stock. Which change makes overselling impossible?',
        code: plain(`item = table.get_item(Key={"sku": sku}, ConsistentRead=True)["Item"]
if item["stock"] >= quantity:
    table.update_item(
        Key={"sku": sku},
        UpdateExpression="SET stock = :new",
        ExpressionAttributeValues={":new": item["stock"] - quantity},
    )`),
        correct:
          'One `UpdateItem` with `SET stock = stock - :q` and the condition `stock >= :q`, handling the failed-condition error as “sold out”',
        wrong: [
          'A second strongly consistent `GetItem` just before the update, comparing its result with the first read',
          'A `BatchWriteItem` call in place of `UpdateItem`, so that concurrent updates are applied in one batch',
          'A longer SDK retry delay for `UpdateItem`, so that two handlers rarely write within the same millisecond',
        ],
        why: 'Between the read and the write another handler can sell the same units, and both then write a value computed from the same old stock. A conditional update moves the check into the write: DynamoDB evaluates `stock >= :q` and subtracts in one atomic operation, so only requests that still fit succeed. A second read just narrows the window, `BatchWriteItem` cannot update or use conditions, and timing tweaks are not correctness.',
      },
      {
        key: 'retry-ambiguity',
        difficulty: 5,
        question:
          'A payment handler stores each payment with `PutItem` and the condition `attribute_not_exists(paymentId)`. Sometimes the first attempt succeeds but its response is lost to a network timeout; the SDK retries, the retry fails the condition, and the handler tells the customer the payment failed although it was stored. How should the handler distinguish this case from a true duplicate?',
        correct:
          'Store a unique request token on the item and, when the condition fails, compare the existing item’s token with the request’s own',
        wrong: [
          'Remove the condition from `PutItem`, so that the retry overwrites the item and both attempts report success',
          'Disable SDK retries for `PutItem`, so that a lost response is reported once as a failure and never repeated',
          'Use `ConsistentRead` on the `PutItem` call, so that the retry can see the item the first attempt created',
        ],
        why: 'After a lost response the retry cannot know that the earlier attempt won, so “condition failed” has two meanings: my own earlier write, or someone else’s. Recording a token unique to the request makes them distinguishable: if the stored item carries this request’s token, the operation succeeded. `ReturnValuesOnConditionCheckFailure` returns the existing item with the error, saving a read. Dropping the condition allows real duplicates to overwrite, no retries leaves the outcome unknown, and writes have no consistency flag.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-dynamodb-capacity',
    4,
    'Provisioned capacity is a rate you set; on-demand follows traffic within what the table has handled before. A throttled or unprocessed request is a signal the code must act on.',
    [
      {
        key: 'mode-choice',
        difficulty: 2,
        question:
          'A team launches a new application whose traffic it cannot predict: quiet for hours, then sudden bursts. It wants to pay per request and not manage capacity settings. Which table configuration fits?',
        correct: 'On-demand capacity mode',
        wrong: [
          'Provisioned capacity mode with fixed read and write units',
          'Provisioned capacity mode with a local secondary index',
          'On-demand capacity mode with strongly consistent reads only',
        ],
        why: 'On-demand mode bills per read and write request and adapts to traffic without capacity planning, which suits new and unpredictable workloads. Provisioned mode, usually with auto scaling, is the cheaper choice once traffic is steady and predictable. Indexes and read consistency are separate decisions and do not make capacity elastic.',
      },
      {
        key: 'unprocessed-items',
        question:
          'An import job writes 2 million items with the loop below. It finishes without errors, yet about 3% of the items are missing from the table, which has modest provisioned write capacity. What is the cause?',
        code: plain(`for chunk in chunks(items, 25):
    client.batch_write_item(RequestItems={
        "Catalog": [{"PutRequest": {"Item": i}} for i in chunk]
    })`),
        correct:
          'Throttled writes are returned in `UnprocessedItems` of a successful response; the code must send those again, with backoff',
        wrong: [
          'A batch may hold at most 10 items; the other 15 items of each chunk are dropped without an error',
          'Items in a batch that share a partition key overwrite one another; the chunks must be grouped by key',
          'A batch write is eventually consistent; the missing items will appear once replication completes',
        ],
        why: '`BatchWriteItem` accepts up to 25 put or delete requests and does not fail as a whole when some of them are throttled: it returns HTTP 200 with the rejected requests in `UnprocessedItems`. Code that ignores the field loses them silently. The loop should resend unprocessed items with exponential backoff until none remain, or the table needs more write capacity for the import. Completed writes do not disappear later.',
      },
      {
        key: 'on-demand-burst',
        difficulty: 5,
        question:
          'A new on-demand table has so far handled at most a few hundred writes per second. At the start of a televised sale, traffic jumps to 30,000 writes per second within a minute and many writes are throttled, even though partition keys are random UUIDs and the table’s throughput quota is far higher. What explains the throttling, and what would have prevented it?',
        correct:
          'On-demand mode absorbs up to about double the table’s previous peak at once; pre-warming the table before the sale would have prepared it',
        wrong: [
          'On-demand mode throttles random keys, which defeat its caching; sequential keys before the sale would have prepared it',
          'On-demand mode has a fixed limit of 1,000 writes per second; provisioned mode at any setting would have removed it',
          'On-demand mode scales once per day; lowering the item size before the sale would have fitted the daily allowance',
        ],
        why: 'An on-demand table can immediately serve up to roughly twice its previous peak and then grows as traffic grows; a jump far beyond that within minutes can be throttled while DynamoDB adds capacity. For a known event the fix is to prepare the table in advance: raise its warm throughput (pre-warm it), or ramp traffic over a longer period. Random keys are ideal for distribution, and there is no fixed 1,000-write limit for a table.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-dynamodb-capacity-facts',
    3,
    'Capacity is counted per item in size steps, and a table’s capacity is shared out among partitions. Check each option against those two rules.',
    [
      {
        key: 'unit-facts',
        question:
          'A developer is estimating the capacity a provisioned table needs. Which statements about capacity units are correct?',
        right: [
          'One write unit covers one write per second of an item up to 1 KB',
          'An eventually consistent read costs half as much as a strongly consistent read',
        ],
        wrong: [
          'One read unit covers one strongly consistent read of an item up to 400 KB',
          'A filter expression lowers the read units that a Query consumes',
          'A transactional write costs the same as a standard write',
        ],
        why: 'Writes are counted in 1 KB steps and reads in 4 KB steps: one read unit is one strongly consistent read per second of up to 4 KB, or two eventually consistent reads. Larger items consume proportionally more. Filters are applied after reading and do not reduce consumption, and transactional reads and writes cost twice the standard amount.',
      },
      {
        key: 'hot-partition-remedies',
        difficulty: 4,
        question:
          'A table keyed by `tenantId` is throttled because two large tenants generate most of the traffic, while overall consumption is low. Which changes address the uneven distribution?',
        code: plain(`Throttled requests by partition key (last hour)
  tenantId = T-0001   61%
  tenantId = T-0007   33%
  all other tenants    6%`),
        right: [
          'Use a more granular partition key, such as `tenantId#userId`, for the items',
          'Append a calculated suffix to the keys of the large tenants to spread their items over shards',
        ],
        wrong: [
          'Add a local secondary index on `tenantId` to give the large tenants their own capacity',
          'Use strongly consistent reads so that requests are balanced across the partitions',
          'Enable TTL on the table so that the items of the large tenants take less capacity',
          'Increase the item size so that each tenant needs fewer write requests',
        ],
        why: 'A hot partition is a key-design problem: too much traffic for one partition key value. The remedies increase the number of key values that the traffic is spread over, either with a naturally more granular key or with write sharding (a suffix computed from the item or chosen from a range). A local secondary index shares the table’s partitions and capacity, read consistency does not move data, and TTL or item size do not change where requests land.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-dynamodb-ttl',
    1,
    'TTL is DynamoDB deleting items on your behalf, some time after a timestamp that each item carries.',
    [
      {
        key: 'what-ttl-does',
        question:
          'A table stores password-reset tokens that are useless after one hour. Which DynamoDB feature removes old tokens automatically, without the application issuing delete requests?',
        correct: 'Time to Live (TTL), with an attribute that holds each item’s expiry time',
        wrong: [
          'A global secondary index, with the expiry time as its sort key',
          'Point-in-time recovery, with a one-hour recovery window',
          'A conditional write, with a condition on the expiry time',
        ],
        why: 'With TTL enabled, DynamoDB compares a numeric attribute on each item (epoch seconds) with the current time and deletes expired items in the background at no write cost. An index only helps to find old items, point-in-time recovery restores a table to an earlier state, and a conditional write can refuse to use an expired token but does not delete anything.',
      },
      {
        key: 'stream-ttl-delete',
        difficulty: 4,
        question:
          'A Lambda function reads a table’s stream and must archive items that DynamoDB removed through TTL, but ignore items that users deleted themselves. Both arrive as `REMOVE` records. Which part of the record below identifies a TTL deletion?',
        code: json(`{
  "eventName": "REMOVE",
  "userIdentity": { "type": "Service", "principalId": "dynamodb.amazonaws.com" },
  "dynamodb": {
    "Keys": { "token": { "S": "t-5a90" } },
    "OldImage": { "token": { "S": "t-5a90" }, "expiresAt": { "N": "1797426000" } },
    "StreamViewType": "NEW_AND_OLD_IMAGES"
  }
}`),
        correct:
          'The `userIdentity` field: TTL deletions are made by the service principal `dynamodb.amazonaws.com`',
        wrong: [
          'The `eventName` field: TTL deletions are the only source of `REMOVE` records',
          'The `OldImage` field: only TTL deletions include the item’s previous attributes',
          'The `StreamViewType` field: TTL deletions use a view type of their own',
        ],
        why: 'A deletion by TTL appears in the stream as a service deletion: the record carries a `userIdentity` of type `Service` with the principal `dynamodb.amazonaws.com`, which records of deletes made by applications do not have. A function (or an event filter on the mapping) can test that field. `REMOVE` is used for every delete, and the old image depends on the stream’s view type, not on who deleted the item.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-dynamodb-index-facts',
    2,
    'Compare the two kinds of index on four points: which keys they may use, when they can be created, how they are kept up to date, and whose capacity they use.',
    [
      {
        key: 'lsi-versus-gsi',
        question:
          'A developer is choosing between a local and a global secondary index. Which statements are correct?',
        right: [
          'A local secondary index keeps the table’s partition key and must be created together with the table',
          'A global secondary index may use a different partition key and can be added to an existing table',
        ],
        wrong: [
          'A global secondary index supports strongly consistent reads, and a local secondary index does not',
          'A local secondary index has its own provisioned capacity, separate from the table’s capacity',
          'A table can have any number of local secondary indexes but only one global secondary index',
        ],
        why: 'A local secondary index offers another sort key under the same partition key, exists only if defined at table creation, shares the table’s capacity and supports strongly consistent reads. A global secondary index has its own key schema and, in provisioned mode, its own capacity; it can be added or removed at any time and is eventually consistent. A table may have up to 5 local and, by default, 20 global secondary indexes.',
      },
      {
        key: 'gsi-behavior',
        difficulty: 4,
        question:
          'A provisioned table has a global secondary index keyed on the optional attribute `assignedTo`. Which statements describe how this index behaves?',
        right: [
          'Items that have no `assignedTo` attribute do not appear in the index',
          'If the index has too little write capacity, writes to the table can be throttled',
        ],
        wrong: [
          'Two items with the same `assignedTo` value cannot both be stored in the index',
          'A write to the table returns only after the index has been updated as well',
          'A Query on the index consumes the read capacity of the table, not of the index',
        ],
        why: 'An item is written to a global secondary index only if it has the index’s key attributes, which makes such an index sparse. The index is updated asynchronously, but its write capacity still has to keep up: when it cannot, DynamoDB throttles writes on the base table. Index keys need not be unique, and in provisioned mode queries on the index use the index’s own read capacity.',
      },
    ],
  ),
  ...configBlankFamily(
    'awsd-dynamodb-index-template',
    3,
    'In a key schema, one keyword marks the partition key and another marks the sort key; a projection names how much of each item is copied.',
    [
      {
        key: 'sort-key-type',
        prompt:
          'Complete the global secondary index so that `dueDate` is its sort key. Fill in the key type.',
        template: yaml(`GlobalSecondaryIndexes:
  - IndexName: ByAssignee
    KeySchema:
      - AttributeName: assignedTo
        KeyType: HASH
      - AttributeName: dueDate
        KeyType: {{blank:type}}
    Projection:
      ProjectionType: KEYS_ONLY`),
        blanks: { type: ['RANGE'] },
        why: 'In a key schema the partition key has the key type `HASH`, because its value is hashed to choose a partition, and the sort key has the key type `RANGE`, because items with the same partition key are stored in sort key order and can be queried by range. The same two keywords are used for tables and for indexes.',
      },
      {
        key: 'projection-type',
        prompt:
          'Complete the index so that it contains the keys plus only the two listed attributes. Fill in the projection type.',
        template: yaml(`GlobalSecondaryIndexes:
  - IndexName: ByOwner
    KeySchema:
      - AttributeName: ownerId
        KeyType: HASH
    Projection:
      ProjectionType: {{blank:projection}}
      NonKeyAttributes:
        - title
        - updatedAt`),
        blanks: { projection: ['INCLUDE'] },
        why: 'There are three projection types: `KEYS_ONLY` copies only the index and table keys, `ALL` copies every attribute, and `INCLUDE` copies the keys plus the attributes named in `NonKeyAttributes`. Listing non-key attributes is only valid with `INCLUDE`, which keeps the index small while still serving the queries that need those attributes.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const lambdaDataQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awsd-lambda-configuration': lambdaConfiguration,
  'awsd-lambda-integration': lambdaIntegration,
  'awsd-data-stores': dataStores,
  'awsd-dynamodb': dynamodb,
};
