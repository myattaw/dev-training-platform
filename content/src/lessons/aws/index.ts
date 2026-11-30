import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, json, text, ts, yaml } from '../helpers';

export const awsLessons: readonly LessonSource[] = [
  {
    skillId: 'aws-iam-security',
    version: 1,
    versions: 'AWS IAM, IAM Identity Center, STS, Secrets Manager and KMS as of 2026',
    summary:
      'How AWS decides whether a call is allowed: who is calling (a role with temporary credentials, ideally), which policies apply, how they combine, and how secrets and encryption keys fit into the same model.',
    objectives: [
      'Choose the right identity for people (IAM Identity Center) and for code (roles with temporary credentials).',
      'Evaluate a request against identity policies, resource policies, permissions boundaries and service control policies.',
      'Write least-privilege policies with exact actions and resource ARNs.',
      'Read an AccessDenied message to find which policy type blocked the call.',
      'Let a GitHub Actions workflow assume a role through OIDC with a tightly scoped trust policy.',
      'Store secrets in Secrets Manager or Parameter Store, cache them sensibly, and grant use of KMS keys.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Every AWS API call is signed with credentials that belong to a principal. For people, that principal should come from IAM Identity Center: developers sign in with the company identity provider and receive short-lived credentials for the accounts and permission sets assigned to their groups. For code, it should be an IAM role: Lambda functions get an execution role, ECS tasks a task role, EC2 instances an instance profile, and the SDK picks up the role’s temporary credentials automatically. Long-lived IAM user access keys are the exception, not the default, and the root user is reserved for a handful of account-level tasks.',
      },
      {
        kind: 'paragraph',
        text: 'Once AWS knows who is calling, it evaluates every policy that applies. The rules are short:',
      },
      {
        kind: 'list',
        items: [
          'Everything starts denied (implicit deny).',
          'An explicit `Deny` in any applicable policy ends the evaluation: denied, whatever else allows it.',
          'Guardrails must all permit the action: service control policies (from AWS Organizations), permissions boundaries and session policies only limit; they never grant.',
          'Then an `Allow` is needed from an identity policy or a resource policy. Within one account either is usually enough; across accounts both sides must allow.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'An identity policy is attached to a user, group or role. A resource policy is attached to a resource (an S3 bucket policy, an SQS queue policy, a KMS key policy) and names the principals it trusts. A role’s trust policy is a resource policy too: it decides who may assume the role, while the role’s permission policies decide what the role may then do.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'A secret that was ever committed to Git is exposed for good: it lives in every clone and in history. Rotate it first, then remove it and move it to a secrets store.',
      },
    ],
    concepts: [
      {
        term: 'Actions and resources come in pairs',
        text: 'Each action applies to specific resource types. `s3:GetObject` applies to object ARNs (`arn:aws:s3:::bucket/key`), `s3:ListBucket` to the bucket ARN (`arn:aws:s3:::bucket`). A DynamoDB index has its own ARN under the table (`table/Name/index/IndexName`), so access to the table does not cover its indexes.',
      },
      {
        term: 'Permissions boundary',
        text: 'A managed policy set as the maximum for a user or role. Effective permissions are the intersection of the identity policies and the boundary. Platform teams use boundaries so developers can create roles for their own functions without being able to create a role stronger than allowed.',
      },
      {
        term: 'Service control policies',
        text: 'Organization-level guardrails on member accounts, applying to every principal in them, administrators included (but not to the management account). A typical SCP denies all but approved Regions. No policy inside the account can override an SCP deny.',
      },
      {
        term: 'Temporary credentials and STS',
        text: '`sts:AssumeRole` (and its variants for web identities and SAML) returns an access key ID starting with `ASIA`, a secret access key, a session token and an expiry. All three parts are required on every call; the SDKs read `AWS_SESSION_TOKEN` together with the other two.',
      },
      {
        term: 'Secrets Manager versus Parameter Store',
        text: 'Secrets Manager stores secrets and rotates them on a schedule with a rotation function (managed rotation for supported databases). Parameter Store holds configuration and `SecureString` values encrypted with KMS, cheaply, but has no built-in rotation. Both are read at runtime through the caller’s IAM permissions.',
      },
      {
        term: 'KMS and envelope encryption',
        text: 'KMS keys never leave KMS in plaintext. Services ask KMS for a data key, encrypt the data locally with it and store the encrypted data key alongside. Reading an SSE-KMS object therefore needs `kms:Decrypt` as well as `s3:GetObject`, and the key policy must allow it: a key policy is required, and IAM policies only take effect if the key policy delegates to the account.',
      },
    ],
    syntax: [
      {
        title: 'The shape of a policy statement',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ShortReadableName",
      "Effect": "Allow",
      "Action": ["service:Action"],
      "Resource": ["arn:aws:service:region:account-id:resource"],
      "Condition": { "Operator": { "condition-key": "value" } }
    }
  ]
}`),
        text: 'Resource policies add a `Principal` element. Conditions in one block are combined with AND.',
      },
    ],
    examples: [
      {
        title: 'A least-privilege policy for one function',
        goal: 'A function reads invoices under `incoming/` in one bucket, lists that prefix, and sends results to one queue. Grant exactly that.',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ListIncomingPrefix",
      "Effect": "Allow",
      "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::example-invoices",
      "Condition": { "StringLike": { "s3:prefix": ["incoming/*"] } }
    },
    {
      "Sid": "ReadIncomingInvoices",
      "Effect": "Allow",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::example-invoices/incoming/*"
    },
    {
      "Sid": "SendResults",
      "Effect": "Allow",
      "Action": "sqs:SendMessage",
      "Resource": "arn:aws:sqs:us-east-1:111122223333:invoice-results"
    }
  ]
}`),
        steps: [
          'Listing is authorized on the bucket ARN, so it gets its own statement; the `s3:prefix` condition keeps the listing inside `incoming/`.',
          'Reading objects is authorized on object ARNs, so the resource ends in `incoming/*`.',
          'The queue is named by its full ARN. No wildcards in actions or resources: if a dependency of the function is compromised, the blast radius is these three operations.',
          'The function also needs to write logs. Attach the managed `AWSLambdaBasicExecutionRole` policy (or an equivalent statement scoped to its log group) alongside this one.',
        ],
      },
      {
        title: 'A role for GitHub Actions, without stored keys',
        goal: 'Let only production deployments of one repository assume a deploy role through OIDC.',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": "repo:example-org/billing-api:environment:production"
        }
      }
    }
  ]
}`),
        steps: [
          'This is the role’s trust policy. GitHub’s OIDC provider is registered once in the account, and each job requests a signed token that STS exchanges for temporary credentials.',
          'The `aud` condition only proves the token was minted for AWS. The `sub` condition is what pins the role to one repository and context.',
          'GitHub builds `sub` from the trigger: `repo:OWNER/REPO:ref:refs/heads/BRANCH` for branch pushes, `repo:OWNER/REPO:pull_request` for pull requests, and `repo:OWNER/REPO:environment:NAME` for jobs that use an environment.',
          'Pinning to the `production` environment means GitHub’s environment protection rules (required reviewers, branch restrictions) gate every use of this role. A failure to assume the role is always about this trust policy, never the role’s permission policies.',
        ],
      },
      {
        title: 'Reading AccessDenied messages',
        goal: 'Find which kind of policy to change by reading the end of the error.',
        code: text(`User: arn:aws:sts::111122223333:assumed-role/report-builder/report-builder is not
authorized to perform: sqs:SendMessage on resource:
arn:aws:sqs:us-east-1:111122223333:report-ready
because no identity-based policy allows the sqs:SendMessage action

User: arn:aws:sts::111122223333:assumed-role/report-builder/report-builder is not
authorized to perform: s3:PutObject on resource: arn:aws:s3:::example-reports/2026/11.csv
with an explicit deny in a permissions boundary`),
        steps: [
          'The caller is an assumed role (`assumed-role/ROLE/SESSION`), so the role’s policies are what matter, not a user’s.',
          'The first error is an implicit deny: nothing allows the action on that resource. Add `sqs:SendMessage` for exactly that queue ARN to the role’s identity policy.',
          'The second error is an explicit deny in the role’s permissions boundary. Adding allows to the identity policy changes nothing; the boundary itself (usually owned by a platform team) must permit the action.',
          'The same pattern appears for `in a service control policy` and `in a resource-based policy`: the phrase tells you who owns the fix.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Access keys in code or environment variables',
        text: 'Creating an IAM user for a function and putting its keys in environment variables leaves long-lived secrets in consoles, templates and logs. Every AWS compute service supplies role credentials instead: an execution role for Lambda, a task role for ECS, an instance profile for EC2.',
      },
      {
        title: 'Putting application permissions on the ECS task execution role',
        text: 'ECS uses the task execution role itself, to pull the image and ship logs. Your code runs with the task role. A task that pulls and logs fine can still get AccessDenied from S3 because the S3 permission was added to the wrong role.',
      },
      {
        title: 'Wildcards "for later"',
        text: '`dynamodb:*` on `*` because "we may need it" grants deletes, table drops and every other table in the account. Grant what the code calls today, on the resources it uses; AccessDenied messages make adding a missing permission quick.',
        wrong: json(`{ "Effect": "Allow", "Action": "dynamodb:*", "Resource": "*" }`),
        right: json(`{
  "Effect": "Allow",
  "Action": ["dynamodb:GetItem", "dynamodb:Query"],
  "Resource": [
    "arn:aws:dynamodb:us-east-1:111122223333:table/Members",
    "arn:aws:dynamodb:us-east-1:111122223333:table/Members/index/ByEmail"
  ]
}`),
      },
      {
        title: 'Trust conditions with a broad wildcard',
        text: 'A `sub` condition such as `repo:example-org/*` lets any workflow in any repository of the organization, on any branch, assume the role. Pin `sub` to the repository and to an environment or protected branch.',
      },
      {
        title: 'Forgetting the session token, or the key',
        text: 'Temporary credentials fail without `AWS_SESSION_TOKEN`. And an object encrypted with a customer managed KMS key fails to download unless the role may use the key (`kms:Decrypt`) and the key policy allows that, even when `s3:GetObject` is granted.',
      },
    ],
    api: [
      {
        name: 'aws sso login',
        signature: 'aws sso login --profile dev-account',
        summary:
          'Signs in through IAM Identity Center and caches short-lived credentials for the CLI and SDKs.',
      },
      {
        name: 'sts:AssumeRole',
        signature: 'aws sts assume-role --role-arn ARN --role-session-name NAME',
        summary:
          'Returns temporary credentials (key ID, secret, session token, expiry) for a role.',
      },
      {
        name: 'sts:AssumeRoleWithWebIdentity',
        summary:
          'Exchanges an OIDC token (from GitHub Actions or EKS, for example) for role credentials.',
      },
      {
        name: 'aws sts get-caller-identity',
        summary:
          'Shows which principal your current credentials belong to: the first check when debugging access.',
      },
      {
        name: 'secretsmanager:GetSecretValue',
        summary: 'Reads the current (or a staged) version of a secret.',
      },
      {
        name: 'kms:Decrypt / kms:GenerateDataKey',
        summary:
          'Needed to read and write data that a service encrypted with a KMS key on your behalf.',
      },
    ],
    patterns: [
      {
        title: 'Cache secrets in the execution environment',
        text: 'Calling Secrets Manager on every request multiplies API calls by traffic and can be throttled. Fetch once per environment and refresh after a time-to-live shorter than the rotation window (and again when authentication fails), or use the AWS Parameters and Secrets Lambda Extension, which caches for you.',
        code: fragment(
          'typescript',
          `import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';

const client = new SecretsManagerClient({});
const TTL_MS = 5 * 60 * 1000;
let cached: { value: string; fetchedAt: number } | undefined;

export async function databasePassword(): Promise<string> {
  if (cached && Date.now() - cached.fetchedAt < TTL_MS) return cached.value;
  const result = await client.send(
    new GetSecretValueCommand({ SecretId: process.env.DB_SECRET_ID }),
  );
  cached = { value: result.SecretString ?? '', fetchedAt: Date.now() };
  return cached.value;
}`,
        ),
      },
      {
        title: 'Boundaries for self-service roles',
        text: 'Platform teams allow developers `iam:CreateRole` only with a condition that the new role carries a specific permissions boundary. Teams create roles for their own functions, and no role they create can exceed the boundary.',
      },
    ],
    docs: [
      doc(
        'IAM: Policy evaluation logic',
        'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html',
      ),
      doc(
        'IAM: Security best practices',
        'https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html',
      ),
      doc(
        'IAM: Troubleshoot access denied error messages',
        'https://docs.aws.amazon.com/IAM/latest/UserGuide/troubleshoot_access-denied.html',
      ),
      doc(
        'IAM: Create an OpenID Connect (OIDC) identity provider',
        'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_create_oidc.html',
      ),
    ],
  },
  {
    skillId: 'aws-lambda-serverless',
    version: 1,
    versions: 'AWS Lambda as of 2026 (samples in TypeScript for the Node.js 22 runtime)',
    summary:
      'How Lambda runs your code: execution environments that are initialized once and reused, the limits and dials you configure, the three ways functions are invoked and how each one retries, and how to stay correct when events arrive more than once.',
    objectives: [
      'Separate initialization code from handler code, and predict what survives between invocations.',
      'Diagnose timeouts, out-of-memory errors and cold starts from the REPORT line, and size memory and timeout.',
      'Use reserved and provisioned concurrency for the problems each one solves.',
      'Predict retry behavior for synchronous, asynchronous and event source mapping invocations, including partial batch failures.',
      'Make handlers idempotent with a key taken from the event.',
      'Configure functions with environment variables, secrets, VPC access and observability.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A Lambda function is a handler plus configuration (runtime, memory, timeout, execution role, environment variables). When a request arrives and no idle execution environment exists, Lambda creates one: it starts the runtime and runs your module’s top-level code. That is the init phase, the cold start. The environment then calls your handler, and afterwards stays around to serve later requests, one at a time, until Lambda reclaims it.',
      },
      {
        kind: 'paragraph',
        text: 'Two consequences follow. Expensive setup (SDK clients, parsed configuration, database connections) belongs at module level, where it runs once per environment. And anything stored at module level is still there for the next invocation in that environment, so per-request data must live inside the handler. Each environment has its own copy of everything: nothing is shared between environments.',
      },
      {
        kind: 'code',
        caption: 'One environment serving three requests, simulated locally.',
        code: ts(
          `type GreetingEvent = { name: string };

// Init phase: runs once per execution environment.
let initRuns = 0;
const settings = loadSettings();

function loadSettings(): { greeting: string } {
  initRuns++;
  return { greeting: 'Hello' };
}

let invocations = 0; // module state survives between invocations

function respond(event: GreetingEvent): string {
  invocations++;
  const reply = \`\${settings.greeting}, \${event.name}\`; // per-request data stays local
  return \`\${reply} (invocation \${invocations} in this environment)\`;
}

export const handler = async (event: GreetingEvent): Promise<string> => respond(event);

// Simulate one environment receiving three requests in a row.
for (const name of ['Ana', 'Ben', 'Chloe']) console.log(respond({ name }));
console.log(\`init ran \${initRuns} time\`);`,
          `Hello, Ana (invocation 1 in this environment)
Hello, Ben (invocation 2 in this environment)
Hello, Chloe (invocation 3 in this environment)
init ran 1 time`,
        ),
      },
      {
        kind: 'paragraph',
        text: 'Every invocation ends with a REPORT line in CloudWatch Logs showing `Duration`, `Billed Duration`, `Memory Size` and `Max Memory Used`. When the invocation needed a new environment, the line also shows `Init Duration`: that is your cold start.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Memory is Lambda’s only performance dial: CPU and network bandwidth scale with it. A CPU-bound function that uses little memory can still run much faster, and often no more expensively, with more memory configured.',
      },
    ],
    concepts: [
      {
        term: 'Timeout and memory',
        text: 'The timeout defaults to 3 seconds and can be raised to 15 minutes; when reached, the log says `Task timed out after N seconds`. Memory ranges from 128 MB to 10,240 MB; when `Max Memory Used` reaches `Memory Size` the runtime is killed (`Runtime.ExitError`). Give outbound HTTP calls their own timeout below the function’s, so the code can fail with a clear error.',
      },
      {
        term: 'Concurrency',
        text: 'Each concurrent request needs its own environment. Reserved concurrency guarantees a function that many and caps it there (extra requests are throttled; `0` pauses the function). Provisioned concurrency keeps a number of environments initialized in advance, removing cold starts for the traffic they serve. Reserved concurrency does not pre-warm anything.',
      },
      {
        term: 'Synchronous invocation',
        text: 'API Gateway, function URLs and direct `Invoke` calls wait for the result. Errors go straight back to the caller; Lambda does not retry.',
      },
      {
        term: 'Asynchronous invocation',
        text: 'S3 notifications, SNS and EventBridge hand the event to Lambda’s internal queue and move on. Lambda retries function errors twice by default (configurable 0 to 2), retries throttles for up to the maximum event age (6 hours by default), then sends the event to an on-failure destination or dead-letter queue if configured, and otherwise drops it.',
      },
      {
        term: 'Event source mappings',
        text: 'For SQS, Kinesis, DynamoDB Streams and Kafka, Lambda polls the source and invokes the function with batches. A thrown error fails the whole batch, so every message returns to the queue. With `ReportBatchItemFailures` enabled on the mapping, the handler returns the ids of only the failed records.',
      },
      {
        term: 'Lambda in a VPC',
        text: 'Attaching a function to a VPC puts its traffic through your subnets, and Lambda’s network interfaces never get public IP addresses. To reach AWS APIs from private subnets, add VPC endpoints (gateway endpoints for S3 and DynamoDB, interface endpoints for most other services) or route through a NAT gateway; otherwise calls hang until the timeout.',
      },
    ],
    examples: [
      {
        title: 'Partial batch failures from SQS',
        goal: 'Process a batch of queue messages so that one bad message does not send the good ones back for reprocessing.',
        code: ts(
          `interface QueueRecord { messageId: string; body: string }
interface QueueEvent { Records: QueueRecord[] }
interface BatchResponse { batchItemFailures: { itemIdentifier: string }[] }

function parseInvoice(body: string): { id: string; total: number } {
  const invoice = JSON.parse(body) as { id: string; total: number };
  if (!(invoice.total > 0)) throw new Error(\`invoice \${invoice.id} has no total\`);
  return invoice;
}

function processBatch(event: QueueEvent): BatchResponse {
  const failures: { itemIdentifier: string }[] = [];
  for (const record of event.Records) {
    try {
      parseInvoice(record.body); // a real handler would also await the save here
    } catch {
      console.log(\`failed \${record.messageId}\`);
      failures.push({ itemIdentifier: record.messageId });
    }
  }
  return { batchItemFailures: failures };
}

export const handler = async (event: QueueEvent): Promise<BatchResponse> => processBatch(event);

const response = processBatch({
  Records: [
    { messageId: 'm1', body: '{"id":"INV-1","total":120}' },
    { messageId: 'm2', body: '{"id":"INV-2","total":0}' },
    { messageId: 'm3', body: 'not json' },
  ],
});
console.log(JSON.stringify(response));`,
          `failed m2
failed m3
{"batchItemFailures":[{"itemIdentifier":"m2"},{"itemIdentifier":"m3"}]}`,
        ),
        steps: [
          'Errors are caught per record, so one bad message does not abort the loop.',
          'The response lists only the failed message ids. Lambda deletes the successful messages and makes `m2` and `m3` visible again; after the queue’s `maxReceiveCount` they move to its dead-letter queue.',
          'This only works if the event source mapping has `FunctionResponseTypes: [ReportBatchItemFailures]` (see the next example). Without it, a normal return means "all succeeded" and the failed messages are deleted too.',
          'Do not swallow errors without reporting them: a message that is caught and forgotten never reaches the dead-letter queue.',
        ],
      },
      {
        title: 'Configuring the function and its trigger',
        goal: 'Declare memory, timeout, configuration and an SQS trigger with partial batch responses in an AWS SAM template.',
        code: yaml(`InvoiceWorker:
  Type: AWS::Serverless::Function
  Properties:
    Handler: worker.handler
    Runtime: nodejs22.x
    MemorySize: 1024
    Timeout: 30
    Environment:
      Variables:
        TABLE_NAME: !Ref InvoiceTable
        LOG_LEVEL: info
        DB_SECRET_ID: invoices/db
    Policies:
      - DynamoDBCrudPolicy:
          TableName: !Ref InvoiceTable
    Events:
      Invoices:
        Type: SQS
        Properties:
          Queue: !GetAtt InvoiceQueue.Arn
          BatchSize: 10
          FunctionResponseTypes:
            - ReportBatchItemFailures`),
        steps: [
          'Memory and timeout are set from measurements, not defaults. The queue’s visibility timeout should be at least six times the function timeout, so messages are not redelivered while a batch is still running.',
          'Environment variables carry non-secret configuration: resource names, log level, and the id (not the value) of a secret to fetch at runtime.',
          'The SAM policy template grants the execution role access to this one table only.',
          '`FunctionResponseTypes` turns on partial batch responses for the mapping.',
        ],
      },
      {
        title: 'An idempotent handler',
        goal: 'Notify a customer once per shipment event, even when the event is delivered twice.',
        code: ts(
          `// Stands in for a conditional write, such as a DynamoDB put with attribute_not_exists(pk).
const processed = new Set<string>();
function putIfAbsent(key: string): boolean {
  if (processed.has(key)) return false;
  processed.add(key);
  return true;
}

interface ShipmentEvent { shipmentId: string; type: 'Dispatched' | 'Delivered' }

function handleOnce(event: ShipmentEvent): void {
  const key = \`\${event.shipmentId}#\${event.type}\`;
  if (!putIfAbsent(key)) {
    console.log(\`skip duplicate \${key}\`);
    return;
  }
  console.log(\`notify customer: \${key}\`);
}

export const handler = async (event: ShipmentEvent): Promise<void> => handleOnce(event);

const dispatched: ShipmentEvent = { shipmentId: 'SH-301', type: 'Dispatched' };
handleOnce(dispatched);
handleOnce(dispatched); // the same event, delivered again
handleOnce({ shipmentId: 'SH-301', type: 'Delivered' });`,
          `notify customer: SH-301#Dispatched
skip duplicate SH-301#Dispatched
notify customer: SH-301#Delivered`,
        ),
        steps: [
          'The key comes from the event itself (business id plus event type), so every delivery of the same event produces the same key. A random UUID or the Lambda request id would differ on each delivery.',
          'The check and the record happen in one atomic conditional write in a real table, so two concurrent deliveries cannot both pass.',
          'Production versions also store a status (in progress, completed) and an expiry, so a run that crashed after recording the key can be retried. Powertools for AWS Lambda provides this as an idempotency utility.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Keeping request data at module level',
        text: 'A module-level array or object that collects per-request values leaks data between users who happen to be served by the same environment. It shows up only under load, which makes it easy to miss in tests. Keep request data in local variables.',
      },
      {
        title: 'Reading "low memory used" as "memory does not matter"',
        text: 'A function at 128 MB that uses 90 MB is not over-provisioned if it is CPU-bound: more memory brings more CPU. Measure duration at a few memory sizes before deciding.',
      },
      {
        title: 'Expecting reserved concurrency to remove cold starts',
        text: 'Reserved concurrency is a cap and a guarantee of capacity. Only provisioned concurrency (or SnapStart, where supported) prepares environments ahead of traffic. Use reserved concurrency to protect a downstream database, together with RDS Proxy for connection pooling.',
      },
      {
        title: 'Assuming every trigger retries the same way',
        text: 'An API Gateway request that fails is not retried by Lambda; the client sees the error. An S3 notification is retried twice and then dropped unless a destination exists. An SQS batch returns to the queue until it reaches the dead-letter queue. Configure failure handling per invocation type.',
      },
      {
        title: 'Plaintext secrets in environment variables',
        text: 'Anyone who can view the function configuration or the infrastructure template can read environment variables. Store secrets in Secrets Manager or Parameter Store, grant the execution role read access, and cache the value in the environment.',
      },
    ],
    api: [
      {
        name: 'handler',
        signature: 'export const handler = async (event, context) => result',
        summary:
          'The function Lambda calls per invocation; `context` carries the request id and remaining time.',
      },
      {
        name: 'Reserved concurrency',
        signature: 'aws lambda put-function-concurrency --reserved-concurrent-executions N',
        summary: 'Caps and guarantees concurrent environments for one function.',
      },
      {
        name: 'Provisioned concurrency',
        signature: 'aws lambda put-provisioned-concurrency-config --qualifier ALIAS ...',
        summary: 'Keeps N environments of a version or alias initialized ahead of time.',
      },
      {
        name: 'ReportBatchItemFailures',
        signature: '{ batchItemFailures: [{ itemIdentifier: messageId }] }',
        summary: 'Partial batch response for SQS and streams; must be enabled on the mapping.',
      },
      {
        name: 'Destinations',
        signature: 'OnSuccess / OnFailure',
        summary:
          'Where Lambda sends the result of asynchronous invocations, including failed events.',
      },
    ],
    patterns: [
      {
        title: 'Observability by default',
        text: 'Lambda sends stdout and stderr to the log group `/aws/lambda/FUNCTION-NAME` (the execution role needs log permissions). Log structured JSON with the request id, watch the `Errors`, `Throttles`, `Duration` and `ConcurrentExecutions` metrics, and enable X-Ray tracing to see how long each downstream call took within one request.',
      },
      {
        title: 'Queue in front, function behind',
        text: 'For work that does not need an immediate answer, have the API put a message on SQS and return `202`. The worker function then retries independently, scales within its reserved concurrency, and moves poison messages to a dead-letter queue for inspection.',
      },
    ],
    docs: [
      doc(
        'Lambda: Understanding the execution environment lifecycle',
        'https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtime-environment.html',
      ),
      doc(
        'Lambda: Configuring reserved and provisioned concurrency',
        'https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html',
      ),
      doc(
        'Lambda: Asynchronous invocation',
        'https://docs.aws.amazon.com/lambda/latest/dg/invocation-async.html',
      ),
      doc(
        'Lambda: Handling errors for an SQS event source',
        'https://docs.aws.amazon.com/lambda/latest/dg/services-sqs-errorhandling.html',
      ),
    ],
  },
];
