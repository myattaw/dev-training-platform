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
  {
    skillId: 'aws-api-data',
    version: 1,
    versions:
      'Amazon API Gateway (HTTP and REST APIs), DynamoDB and S3 as of 2026 (samples in TypeScript for Node.js 22)',
    summary:
      'The serverless API stack most AWS teams build on: API Gateway in front of Lambda, DynamoDB tables designed from their access patterns, and S3 buckets that stay private while still serving and accepting files.',
    objectives: [
      'Choose between a Lambda function URL, an HTTP API and a REST API from the features a requirement needs.',
      'Tell from a status code and its body whether the browser, API Gateway, an authorizer or the integration produced an error.',
      'Design DynamoDB partition and sort keys from access patterns, and use Query and secondary indexes instead of Scan.',
      'Protect writes with condition expressions, including uniqueness and optimistic locking, and use TTL correctly.',
      'Keep S3 buckets private and grant exactly the access needed with presigned URLs and CloudFront.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A typical serverless backend has three layers. API Gateway receives HTTPS requests, authenticates and throttles them, and invokes a Lambda function. The function reads and writes DynamoDB, a key-value and document database that answers in single-digit milliseconds at any size, as long as every request names a key. Files (uploads, exports, images) live in S3, which is private unless something explicitly grants access.',
      },
      {
        kind: 'paragraph',
        text: 'There are three ways to put HTTPS in front of a function, from lightest to richest:',
      },
      {
        kind: 'list',
        items: [
          'A Lambda function URL: one endpoint for one function, with IAM auth or none (the function then checks the caller itself, as with signed webhooks). No routing, authorizers or throttling plans.',
          'An HTTP API: routes, a built-in JWT authorizer, Lambda and IAM authorizers, CORS configuration, stage throttling and custom domains. Lower latency and price; the default for new Lambda-backed APIs.',
          'A REST API: everything above plus API keys with usage plans (per-client quotas), request validation, response caching, AWS WAF integration and private endpoints. Choose it when you need one of those features.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'DynamoDB design works the other way round from relational design. Instead of normalizing first and writing queries later, you list the access patterns ("a member’s loans, newest first", "a loan by id") and choose keys so that each pattern is one `GetItem` or one `Query`. Every item has a partition key, which decides where it is stored, and optionally a sort key, which orders the items that share a partition key.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'When an API "works in curl but not in the browser", think CORS. When it returns 429 and your function logged nothing, think API Gateway throttling. When it returns 502 with "Internal server error", read the API execution log: the integration answered with something API Gateway could not use.',
      },
    ],
    concepts: [
      {
        term: 'Authorizers',
        text: 'A JWT authorizer (HTTP APIs) validates a token’s signature against the issuer’s published keys, then checks issuer, expiry and that `aud` (or `client_id`) is one of the configured audiences; any failure is a 401 before your function runs. A Lambda authorizer runs your own code and returns allow or deny. IAM authorization requires SigV4-signed requests from AWS principals.',
      },
      {
        term: 'Throttling and 429',
        text: 'API Gateway applies account, stage and route limits with a steady rate and a burst bucket. Requests above them get `429 Too Many Requests` without reaching the integration. Clients should retry with exponential backoff and jitter; immediate retries only add load.',
      },
      {
        term: 'CORS',
        text: 'Browsers enforce CORS, servers do not. A cross-origin request with an `Authorization` header or a JSON content type is preceded by an `OPTIONS` preflight, and the browser blocks the call unless the reply names the origin, method and headers. An HTTP API answers preflights from its CORS configuration; REST APIs and proxy integrations must send the headers themselves.',
      },
      {
        term: 'Lambda proxy responses',
        text: 'With a REST API proxy integration (and payload format 1.0), the function returns `{ statusCode, headers, body }` and `body` must be a string: serialize JSON with `JSON.stringify`, and set `isBase64Encoded` for binary. A malformed result becomes a 502 for the client.',
      },
      {
        term: 'Query versus Scan',
        text: 'A Query needs equality on the partition key and may narrow the sort key with `=`, `<`, `<=`, `>`, `>=`, `BETWEEN` or `begins_with`. It reads only matching items, in sort-key order (or reversed with `ScanIndexForward: false`). A Scan reads the whole table; a `FilterExpression` trims what is returned after the read, so you pay for everything scanned.',
      },
      {
        term: 'Secondary indexes',
        text: 'A global secondary index (GSI) has its own partition and sort key, can be added to an existing table, and is updated asynchronously from the table. A local secondary index (LSI) keeps the table’s partition key with a different sort key and can only be defined when the table is created. Every write that touches an indexed attribute also writes to the index, so a GSI key with few distinct values becomes a hot partition.',
      },
      {
        term: 'Condition expressions and TTL',
        text: 'A condition is evaluated atomically with the write; if it is false the write fails with `ConditionalCheckFailedException` and nothing changes. TTL deletes items whose TTL attribute, a Number in Unix epoch seconds, is in the past. Deletion is a background process that can lag by up to a few days, and items with a non-number attribute are never expired.',
      },
      {
        term: 'Private S3 by default',
        text: 'New buckets have Block Public Access on and ACLs disabled, and nothing grants anonymous reads. Public content goes through CloudFront with origin access control (OAC) reading the private bucket. Temporary access to one object goes through a presigned URL, which is valid until its expiry or until the credentials that signed it expire, whichever is first.',
      },
    ],
    examples: [
      {
        title: 'A proxy response helper',
        goal: 'Return JSON from a Lambda function behind API Gateway with the right status codes, and never an unserialized body.',
        code: ts(
          `interface ProxyResult {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

function jsonResponse(statusCode: number, payload: unknown): ProxyResult {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  };
}

const loans = new Map([['ln-77', { id: 'ln-77', title: 'Emma', due: '2026-03-30' }]]);

function getLoan(id: string | undefined): ProxyResult {
  if (!id) return jsonResponse(400, { error: 'missing loan id' });
  const loan = loans.get(id);
  return loan ? jsonResponse(200, loan) : jsonResponse(404, { error: 'loan not found' });
}

export const handler = async (event: { pathParameters?: { id?: string } }) =>
  getLoan(event.pathParameters?.id);

for (const id of ['ln-77', 'ln-99', undefined]) {
  const res = getLoan(id);
  console.log(res.statusCode, typeof res.body, res.body);
}`,
          `200 string {"id":"ln-77","title":"Emma","due":"2026-03-30"}
404 string {"error":"loan not found"}
400 string {"error":"missing loan id"}`,
        ),
        steps: [
          'Every path goes through one helper, so `body` is always a string and the content type is always set.',
          'Client mistakes (missing id) are 400, missing data is 404. Unexpected exceptions should be caught at the top of the handler, logged with the request id, and returned as 500 without internal details.',
          'If a browser app calls this API from another origin, configure CORS on the HTTP API, or add `Access-Control-Allow-Origin` to these headers for a REST proxy integration.',
        ],
      },
      {
        title: 'Keys from access patterns',
        goal: 'Serve "a member’s loans in a given month, newest first" with a single Query, simulated in memory.',
        code: ts(
          `interface Item { pk: string; sk: string; title: string }

const table: Item[] = [
  { pk: 'MEMBER#m-310', sk: 'PROFILE', title: 'Rosa Diaz' },
  { pk: 'MEMBER#m-310', sk: 'LOAN#2026-02-20#bk-14', title: 'Dune' },
  { pk: 'MEMBER#m-310', sk: 'LOAN#2026-03-02#bk-77', title: 'Emma' },
  { pk: 'MEMBER#m-310', sk: 'LOAN#2026-03-18#bk-90', title: 'Kindred' },
  { pk: 'MEMBER#m-512', sk: 'LOAN#2026-03-05#bk-14', title: 'Dune' },
];

const byKey = (a: Item, b: Item) => (a.sk < b.sk ? -1 : a.sk > b.sk ? 1 : 0);

// Like Query: equality on pk, begins_with on sk, results in sort-key order.
function query(pk: string, skPrefix: string, newestFirst: boolean, limit: number): Item[] {
  const hits = table.filter((i) => i.pk === pk && i.sk.startsWith(skPrefix)).sort(byKey);
  if (newestFirst) hits.reverse();
  return hits.slice(0, limit);
}

for (const item of query('MEMBER#m-310', 'LOAN#2026-03', true, 25)) {
  console.log(item.sk, item.title);
}`,
          `LOAN#2026-03-18#bk-90 Kindred
LOAN#2026-03-02#bk-77 Emma`,
        ),
        steps: [
          'All of a member’s data shares one partition key, so the profile and the loans can be fetched together or separately.',
          'The sort key starts with the item type, then an ISO date, then the book id. ISO dates sort correctly as strings, so "loans in March" is a prefix and "newest first" is a reversed Query (`ScanIndexForward: false`) with a `Limit`.',
          'The real call is `KeyConditionExpression: "pk = :pk AND begins_with(sk, :prefix)"`. The other member’s loan is never read, so cost depends on the result size, not the table size.',
          'A second pattern, "who has borrowed book bk-14", would get a GSI keyed on the book id instead of a Scan.',
        ],
      },
      {
        title: 'Optimistic locking with a version attribute',
        goal: 'Save an edited record only if nobody else saved it since it was loaded.',
        code: fragment(
          'typescript',
          `import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { UpdateCommand } from '@aws-sdk/lib-dynamodb';

try {
  await docClient.send(
    new UpdateCommand({
      TableName: process.env.CATALOG_TABLE,
      Key: { pk: \`BOOK#\${book.id}\` },
      UpdateExpression: 'SET shelf = :shelf, revision = :next',
      ConditionExpression: 'revision = :loaded',
      ExpressionAttributeValues: { ':shelf': shelf, ':loaded': book.revision, ':next': book.revision + 1 },
    }),
  );
} catch (err) {
  if (err instanceof ConditionalCheckFailedException) return conflict(); // 409: reload and retry
  throw err;
}`,
        ),
        steps: [
          'The client sends back the revision it loaded. The condition and the update are one atomic operation, so of two concurrent saves based on the same revision exactly one succeeds.',
          'The losing save gets `ConditionalCheckFailedException`; the API answers 409 and the user reloads, instead of silently overwriting the other edit.',
          'The same idea enforces uniqueness on create: a `PutCommand` with `ConditionExpression: "attribute_not_exists(pk)"` fails if an item with that key already exists, which a read-then-write cannot guarantee.',
        ],
      },
      {
        title: 'Direct browser uploads with a presigned URL',
        goal: 'Let signed-in users upload a document straight to a private bucket without the backend handling the bytes.',
        code: fragment(
          'typescript',
          `import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const s3 = new S3Client({});

// Called by an authenticated API route.
export async function uploadUrl(userId: string, fileName: string): Promise<string> {
  const key = \`uploads/\${userId}/\${crypto.randomUUID()}-\${fileName}\`;
  const command = new PutObjectCommand({
    Bucket: process.env.UPLOAD_BUCKET,
    Key: key,
    ContentType: 'application/pdf',
  });
  return getSignedUrl(s3, command, { expiresIn: 300 }); // five minutes
}`,
        ),
        steps: [
          'The API checks who the user is, then signs a URL for one operation (PUT) on one key it chose, valid for five minutes.',
          'The browser uploads with `fetch(url, { method: "PUT", body: file, headers: { "Content-Type": "application/pdf" } })`. It never sees AWS credentials, and the bucket stays private with Block Public Access on.',
          'The signature uses the function’s role credentials, which are temporary. That is fine for minutes-long upload links; links meant to last days need to be issued fresh on demand instead.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Scanning with a filter for a frequent lookup',
        text: 'A filter expression looks like a WHERE clause, but it is applied after the items are read, so a Scan costs the whole table every time and gets slower as data grows. If a lookup is a real access pattern, put its attribute in the table key or a GSI and Query it.',
      },
      {
        title: 'An index key with a handful of values',
        text: 'Indexing a status or type attribute directly puts most index writes on a few partitions. Index throttling then pushes back on table writes even though the table has capacity. Use a higher-cardinality key (for example a branch or tenant id combined with the status) or spread a hot value over several suffixed keys and query them all.',
      },
      {
        title: 'Read-then-write to enforce uniqueness',
        text: 'Calling GetItem and then PutItem leaves a gap in which a second request also sees nothing. PutItem replaces an existing item with the same key by default, so one user’s data is lost. Put the rule in a condition expression on the write itself.',
      },
      {
        title: 'Storing the TTL attribute as a date string',
        text: 'A readable ISO timestamp is the natural choice, but TTL ignores anything that is not a Number of epoch seconds (not milliseconds). Store `Math.floor(Date.now() / 1000) + lifetimeSeconds`, and filter out expired items in queries, because deletion is not immediate.',
      },
      {
        title: 'Turning off Block Public Access to serve a website',
        text: 'Disabling Block Public Access and adding a public bucket policy works, but every future mistake in that bucket is then public as well. Keep the bucket private and serve it through CloudFront with origin access control, which also adds HTTPS on your domain and caching.',
      },
    ],
    api: [
      {
        name: 'Query',
        signature: 'KeyConditionExpression: "pk = :pk AND begins_with(sk, :p)"',
        summary:
          'Reads items under one partition key, optionally narrowed and ordered by the sort key.',
      },
      {
        name: 'ConditionExpression',
        signature: 'attribute_not_exists(pk) | revision = :loaded',
        summary: 'Makes a put, update or delete conditional; failure changes nothing.',
      },
      {
        name: 'TransactWriteItems',
        summary: 'Up to 100 conditional writes that succeed or fail together.',
      },
      {
        name: 'getSignedUrl',
        signature: 'getSignedUrl(client, command, { expiresIn })',
        summary: 'Creates a presigned URL for one S3 operation on one key.',
      },
      {
        name: 'JWT authorizer',
        signature: 'issuer + audience list',
        summary: 'HTTP API authorizer that validates signature, issuer, audience and expiry.',
      },
    ],
    patterns: [
      {
        title: 'Single-table design for one service',
        text: 'Teams often store all entity types of one service in one table with generic `pk` and `sk` attributes and type prefixes (`MEMBER#`, `LOAN#`). Related items that are read together share a partition, and GSIs (often with generic names such as `gsi1pk`) serve the secondary patterns. It is a tool for well-known access patterns; a new, ad hoc reporting need is better served by exporting to S3 and querying with Athena.',
      },
      {
        title: 'Defense at the edge',
        text: 'Validate tokens in the authorizer, set route-level throttling for expensive operations, and use a REST API with usage plans when partners need individual quotas. The function then only checks authorization rules that depend on the data, such as "may this member see that loan".',
      },
    ],
    docs: [
      doc(
        'API Gateway: Choose between REST APIs and HTTP APIs',
        'https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-vs-rest.html',
      ),
      doc(
        'DynamoDB: Best practices for designing partition keys',
        'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html',
      ),
      doc(
        'DynamoDB: Condition expressions',
        'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Expressions.ConditionExpressions.html',
      ),
      doc(
        'Amazon S3: Download and upload objects with presigned URLs',
        'https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html',
      ),
    ],
  },
  {
    skillId: 'aws-messaging-events',
    version: 1,
    versions: 'Amazon SQS, SNS, EventBridge and Step Functions as of 2026',
    summary:
      'How AWS services talk without calling each other directly: queues that buffer work, topics and buses that fan events out, consumers that survive duplicates, and workflows that coordinate steps that must happen in order.',
    objectives: [
      'Choose between SQS standard and FIFO queues, and use message groups and deduplication correctly.',
      'Size the visibility timeout, `maxReceiveCount` and dead-letter queue retention so failures are retried and then kept for inspection.',
      'Fan messages out with SNS and filter policies, and route events with EventBridge patterns.',
      'Make consumers idempotent with a producer-controlled id and an atomic conditional write.',
      'Decide between orchestration with Step Functions and choreography with events, and predict how Retry and Catch behave.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Messaging decouples a producer from its consumers in time and in failure: the producer hands off a message and moves on, and the consumer processes it when it can, retrying if it fails. AWS offers three building blocks, each with a different shape:',
      },
      {
        kind: 'list',
        items: [
          'SQS is a queue: consumers poll it, and each message is processed by one consumer. It buffers spikes and retries failures.',
          'SNS is a topic: it pushes a copy of every message to every subscription (SQS queues, Lambda functions, HTTPS endpoints, email), optionally filtered per subscription.',
          'EventBridge is an event bus: rules match events by their content and route them to targets. It suits events shared between teams or coming from AWS services and SaaS partners.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Whatever the service, delivery is at least once. Networks fail between "processed" and "acknowledged", producers retry sends, and consumers crash halfway. Designing for a second delivery of the same message is not optional.',
      },
      {
        kind: 'paragraph',
        text: 'When one business process spans several steps that depend on each other, such as reserving, charging and shipping, Step Functions runs it as a state machine with declared retries and error handling, and keeps a visible history of each execution.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Polling one SQS queue from several services does not give each service a copy. Consumers of one queue compete for messages. For copies, put SNS or EventBridge in front of one queue per consumer.',
      },
    ],
    concepts: [
      {
        term: 'Standard and FIFO queues',
        text: 'Standard queues have nearly unlimited throughput, deliver at least once and order on a best-effort basis. FIFO queues preserve order within a message group (`MessageGroupId`): different groups are processed in parallel, one group strictly in sequence. FIFO send deduplication, by `MessageDeduplicationId` or a body hash, only covers a 5-minute interval.',
      },
      {
        term: 'Visibility timeout',
        text: 'A received message is hidden from other consumers for the visibility timeout (30 seconds by default, up to 12 hours). The consumer deletes it when done; otherwise it becomes visible again and its receive count increases. Set the timeout above the worst-case processing time, or extend it with `ChangeMessageVisibility`. For a Lambda trigger, AWS recommends at least six times the function timeout.',
      },
      {
        term: 'Dead-letter queues',
        text: 'A redrive policy names a dead-letter queue (DLQ) and a `maxReceiveCount`. When a message has been received more than that many times without being deleted, SQS moves it to the DLQ. On standard queues, the message keeps its original enqueue time, so give the DLQ a longer retention period than the source. Alarm on DLQ depth and redrive messages back once fixed.',
      },
      {
        term: 'SNS filter policies',
        text: 'A subscription’s filter policy matches message attributes (or the message body, with the filter policy scope set to `MessageBody`). Different keys must all match (AND); the values listed for one key are alternatives (OR). Unmatched messages are simply not delivered to that subscription.',
      },
      {
        term: 'EventBridge event patterns',
        text: 'A pattern lists the fields that must match; fields it does not mention are ignored. Values in an array are alternatives, and when the event’s field is itself an array, it matches if any element matches. Operators include `prefix`, `suffix`, `anything-but`, `numeric` ranges, `exists` and `equals-ignore-case`. Matching is case-sensitive by default, and an operator such as `anything-but` still requires the field to be present.',
      },
      {
        term: 'Orchestration and choreography',
        text: 'Orchestration puts one coordinator (a Step Functions state machine) in charge of steps that must run in order with compensation on failure. Choreography publishes facts ("a loan became overdue") and lets independent consumers react, so new consumers can join without changing the producer.',
      },
    ],
    syntax: [
      {
        title: 'An EventBridge rule pattern',
        code: json(`{
  "source": ["com.example.library"],
  "detail-type": ["LoanOverdue"],
  "detail": {
    "daysOverdue": [{ "numeric": [">", 14] }],
    "branch": [{ "prefix": "north-" }],
    "memberEmail": [{ "exists": true }]
  }
}`),
        text: 'Matches overdue-loan events from the library service for northern branches, more than 14 days late, where the event carries an email address.',
      },
      {
        title: 'An SNS subscription filter policy',
        code: json(`{
  "plan": ["premium", "family"],
  "eventType": [{ "prefix": "subscription." }]
}`),
        text: 'Delivers messages whose `plan` attribute is premium or family and whose `eventType` starts with `subscription.`.',
      },
    ],
    examples: [
      {
        title: 'A queue with a dead-letter queue',
        goal: 'Declare a work queue in CloudFormation that retries a few times, then parks poison messages long enough to inspect them.',
        code: yaml(`Resources:
  ReminderDeadLetters:
    Type: AWS::SQS::Queue
    Properties:
      MessageRetentionPeriod: 1209600 # 14 days, the maximum
  ReminderQueue:
    Type: AWS::SQS::Queue
    Properties:
      VisibilityTimeout: 360 # the consumer function times out after 60 seconds
      MessageRetentionPeriod: 345600 # 4 days
      RedrivePolicy:
        deadLetterTargetArn: !GetAtt ReminderDeadLetters.Arn
        maxReceiveCount: 4`),
        steps: [
          'The visibility timeout is six times the consumer’s timeout, so a message is never handed to a second consumer while the first is still working, even with throttling retries.',
          'Four receives give transient failures (a throttled downstream call, a brief outage) room to succeed. A count of 1 would send valid messages to the DLQ after a single hiccup.',
          'The DLQ keeps messages for 14 days, longer than the source’s 4, because a message’s age counts from when it was first sent.',
        ],
      },
      {
        title: 'An idempotent consumer',
        goal: 'Apply each "points earned" event once, even when it is delivered twice, simulated in memory.',
        code: ts(
          `interface PointsEvent { eventId: string; memberId: string; points: number }

const processedIds = new Set<string>();
const balances = new Map<string, number>();

// Stands in for TransactWriteItems: a conditional put of the event id plus the update.
function applyOnce(e: PointsEvent): boolean {
  if (processedIds.has(e.eventId)) return false; // condition fails, nothing changes
  processedIds.add(e.eventId);
  balances.set(e.memberId, (balances.get(e.memberId) ?? 0) + e.points);
  return true;
}

const earned: PointsEvent = { eventId: 'loan-5531#returned', memberId: 'm-310', points: 40 };
console.log(applyOnce(earned)); // first delivery
console.log(applyOnce(earned)); // redelivery after a timeout
console.log(applyOnce({ eventId: 'loan-5532#returned', memberId: 'm-310', points: 25 }));
console.log('balance', balances.get('m-310'));`,
          `true
false
true
balance 65`,
        ),
        steps: [
          'The event id is chosen by the producer from business data (the loan and what happened to it), so a producer that retries `PutEvents` or `SendMessage` sends the same id again. The id EventBridge or SQS assigns is new on every accepted send and would miss those duplicates.',
          'In DynamoDB, the marker and the balance update go in one `TransactWriteItems` call: a `Put` of the event id with `attribute_not_exists` and an `Update` of the balance. A redelivery fails the condition and the whole transaction changes nothing.',
          'Checking a processed-ids table first and updating in a second call leaves a race window and a crash point between the two.',
        ],
      },
      {
        title: 'Retry and Catch in a Step Functions task',
        goal: 'Retry transient failures with backoff, and send everything else to a compensation step.',
        code: json(`{
  "ReserveCopy": {
    "Type": "Task",
    "Resource": "arn:aws:states:::lambda:invoke",
    "Parameters": { "FunctionName": "reserve-copy", "Payload.$": "$" },
    "Retry": [
      {
        "ErrorEquals": ["Lambda.TooManyRequestsException", "CatalogUnavailable"],
        "IntervalSeconds": 3,
        "MaxAttempts": 4,
        "BackoffRate": 1.5
      }
    ],
    "Catch": [
      { "ErrorEquals": ["States.ALL"], "ResultPath": "$.error", "Next": "NotifyUnavailable" }
    ],
    "Next": "ConfirmHold"
  }
}`),
        steps: [
          'Errors are matched against `Retry` first. Only the listed error names are retried; a permanent error such as `CopyLost` is not.',
          '`MaxAttempts` counts retries after the first attempt. Waits start at `IntervalSeconds` and are multiplied by `BackoffRate`: about 3, 4.5, 6.75 and 10.1 seconds here.',
          'When retries are exhausted, or the error was never retryable, `Catch` is checked. `States.ALL` matches any error, `ResultPath` keeps the input and adds the error under `$.error`, and the execution continues at `NotifyUnavailable` instead of `ConfirmHold`.',
          'Without a matching `Catch`, the execution would fail at this state.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'One message group for everything',
        text: 'Putting the same `MessageGroupId` on every FIFO message keeps a global order but processes one message at a time across the whole queue. Use the entity whose order matters (an account, an order, a device) as the group id, so independent entities run in parallel.',
      },
      {
        title: 'Treating FIFO deduplication as a uniqueness guarantee',
        text: 'Deduplication only suppresses identical sends within 5 minutes. A duplicate sent later, or a redelivery after a consumer failure, still arrives. Consumers of FIFO queues need the same idempotency as consumers of standard queues.',
      },
      {
        title: 'A visibility timeout shorter than the work',
        text: 'If processing can take longer than the visibility timeout, the message reappears and a second consumer processes it while the first is still busy. Measure the worst case and set the timeout above it, rather than lowering timeouts to "go faster".',
      },
      {
        title: 'Expecting anything-but to match missing fields',
        text: 'A pattern with `anything-but` reads like "not this value", so events without the field seem to qualify. EventBridge requires the field to exist for the operator to match. Add a separate rule with `"exists": false` if absent fields matter, and remember that values compare case-sensitively.',
      },
      {
        title: 'Orchestrating independent reactions',
        text: 'A central workflow that calls every interested team in turn must change whenever a team is added, and one slow team delays the rest. When consumers do not depend on each other, publish an event and let each team own a rule.',
      },
    ],
    api: [
      {
        name: 'SendMessage',
        signature: 'MessageGroupId, MessageDeduplicationId (FIFO only)',
        summary: 'Sends one message; FIFO queues require a group id.',
      },
      {
        name: 'ChangeMessageVisibility',
        summary: 'Extends or shortens the visibility timeout of a received message.',
      },
      {
        name: 'RedrivePolicy',
        signature: '{ deadLetterTargetArn, maxReceiveCount }',
        summary: 'Moves messages to a DLQ after too many receives.',
      },
      {
        name: 'PutEvents',
        summary: 'Publishes up to 10 events to an EventBridge bus; check `FailedEntryCount`.',
      },
      {
        name: 'Retry / Catch',
        signature: 'ErrorEquals, IntervalSeconds, MaxAttempts, BackoffRate / Next',
        summary: 'Step Functions error handling, evaluated in that order.',
      },
    ],
    patterns: [
      {
        title: 'Topic plus queue per consumer',
        text: 'The classic fan-out: one SNS topic (or EventBridge rule per consumer) delivering into one SQS queue per consuming service. Each service gets its own buffer, its own retries and DLQ, and its own scaling, and can be down for maintenance without losing messages.',
      },
      {
        title: 'Saga with compensation',
        text: 'A multi-step business transaction across services is a Step Functions workflow where each step has a matching undo (release the hold, refund the charge). Catch routes failures to the undo steps in reverse order, and the execution history shows support staff exactly where each request stopped.',
      },
    ],
    docs: [
      doc(
        'Amazon SQS: Visibility timeout',
        'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html',
      ),
      doc(
        'Amazon SQS: Dead-letter queues',
        'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html',
      ),
      doc(
        'Amazon EventBridge: Event patterns',
        'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-event-patterns.html',
      ),
      doc(
        'AWS Step Functions: Handling errors in workflows',
        'https://docs.aws.amazon.com/step-functions/latest/dg/concepts-error-handling.html',
      ),
    ],
  },
  {
    skillId: 'aws-iac-delivery',
    version: 1,
    versions:
      'AWS CloudFormation, AWS CDK v2 (TypeScript), GitHub Actions and AWS CodeDeploy as of 2026',
    summary:
      'How AWS teams change infrastructure and code safely: templates and CDK apps reviewed before they deploy, stateful resources protected from accidental replacement, deployments from CI with short-lived credentials, gradual releases that roll back on alarms, and budgets that warn before money is spent.',
    objectives: [
      'Preview stack changes with change sets and `cdk diff`, detect drift, and recover from failed updates and rollbacks.',
      'Use the CDK v2 workflow (bootstrap, synth, diff, deploy) and reach L1 properties through escape hatches.',
      'Predict when a change replaces a resource, and protect stateful resources with stable logical ids and removal policies.',
      'Deploy from GitHub Actions through OIDC with a least-privilege role in a separate account per environment.',
      'Release Lambda code through aliases with canary traffic shifting and alarm-based rollback, keeping data changes backward compatible.',
      'Set up budgets and cost allocation tags, and know what they do and do not stop.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'CloudFormation deploys a template as a stack: it compares the desired resources with what it deployed last time, then creates, updates or deletes resources to match. Each resource has a logical id in the template and a physical id in the account (a table name, a function ARN). The AWS CDK is a layer on top: you write TypeScript (or another language) with constructs, `cdk synth` turns it into CloudFormation templates, and `cdk deploy` hands them to CloudFormation.',
      },
      {
        kind: 'paragraph',
        text: 'Some property changes update a resource in place; others, like a DynamoDB key schema or a resource’s logical id, make CloudFormation replace it: create a new one, point references at it, delete the old one. For a stateless function that is harmless. For a table or bucket, replacement means a new, empty resource. Reviewing the plan before every deployment is how teams catch that.',
      },
      {
        kind: 'code',
        caption: 'The everyday CDK v2 workflow.',
        code: text(`cdk bootstrap aws://ACCOUNT-ID/REGION   # once per account and Region
cdk synth                              # build the CloudFormation templates into cdk.out
cdk diff                               # compare with the deployed stacks
cdk deploy LibraryApiStack             # create a change set and execute it`),
      },
      {
        kind: 'paragraph',
        text: 'Bootstrapping creates the CDKToolkit stack in an environment: an S3 bucket and an ECR repository for assets, and IAM roles that deployments assume (deploy, file publishing, image publishing, lookup) plus the execution role CloudFormation uses. A deploy into an environment that was never bootstrapped fails with a message pointing at a missing bootstrap version parameter.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'A rollback reverts infrastructure and code, never data. Whatever a failed release wrote to a table or a bucket stays there.',
      },
    ],
    concepts: [
      {
        term: 'Change sets and drift',
        text: 'A change set compares a new template with the stack’s current template and lists each action, flagging modifications that require replacement; nothing happens until you execute it. Drift detection compares the stack’s expectations with the live resources, so it finds console edits that a change set cannot see. Fix drift by moving the change into the template or reverting it.',
      },
      {
        term: 'Rollback states',
        text: 'If any resource in an update fails, CloudFormation rolls the stack back by default and ends in `UPDATE_ROLLBACK_COMPLETE`; the first failed event in the stack events is the root cause. If the rollback itself fails (for example because something was deleted by hand), the stack sits in `UPDATE_ROLLBACK_FAILED` and refuses updates until you continue the rollback, optionally skipping resources that cannot be restored.',
      },
      {
        term: 'Construct levels and escape hatches',
        text: 'L1 constructs (`CfnTable`, `CfnBucket`) map one-to-one to CloudFormation resources. L2 constructs (`Table`, `Bucket`) add defaults and helper methods such as `grantReadData`. When an L2 does not expose a property yet, reach the L1 through `construct.node.defaultChild` and set it there or with `addPropertyOverride`, so the setting stays in code.',
      },
      {
        term: 'Logical ids',
        text: 'CDK derives each logical id from the construct path plus a hash. Renaming a construct id or moving it into another construct changes the logical id, which CloudFormation treats as removing one resource and adding another. For stateful resources, treat ids as permanent; `overrideLogicalId` can pin the old id after a refactor.',
      },
      {
        term: 'Removal policies',
        text: 'The removal policy decides what happens to the physical resource when it leaves the stack or is replaced. Stateful L2 constructs such as `Table` default to `RETAIN`; `DESTROY` deletes the resource with its data. Use DESTROY only for disposable stages, and in production add deletion protection and point-in-time recovery.',
      },
      {
        term: 'Aliases and traffic shifting',
        text: 'A published Lambda version is immutable; an alias is a named pointer to a version and can split traffic between two. CodeDeploy (for example through AWS SAM’s `DeploymentPreference`) shifts an alias gradually, in canary or linear steps, and rolls it back automatically if a configured CloudWatch alarm fires.',
      },
    ],
    examples: [
      {
        title: 'A stage-aware table in CDK',
        goal: 'Make production data hard to lose while keeping test stages easy to tear down.',
        code: fragment(
          'typescript',
          `import { RemovalPolicy, Stack, StackProps } from 'aws-cdk-lib';
import { AttributeType, BillingMode, Table } from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';

interface LibraryDataProps extends StackProps { stage: 'dev' | 'test' | 'prod' }

export class LibraryDataStack extends Stack {
  constructor(scope: Construct, id: string, props: LibraryDataProps) {
    super(scope, id, props);
    const isProd = props.stage === 'prod';

    // The construct id 'Loans' is part of the logical id: never rename it.
    new Table(this, 'Loans', {
      partitionKey: { name: 'pk', type: AttributeType.STRING },
      sortKey: { name: 'sk', type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      removalPolicy: isProd ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
      deletionProtection: isProd,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: isProd },
    });
  }
}`,
        ),
        steps: [
          'No `tableName` is set, so CloudFormation generates a physical name. A fixed name would block any replacement with a "custom-named resource" error.',
          'Production keeps the table if it ever leaves the stack, refuses deletes through deletion protection, and can be restored to any second of the last 35 days.',
          'Changing the key schema would still require a new table. The safe path is a second table alongside, a data migration, then switching readers and writers.',
          'Run `cdk diff` before deploying and stop at any line that removes or replaces this table.',
        ],
      },
      {
        title: 'Deploying from GitHub Actions with OIDC',
        goal: 'Let one workflow job deploy to the staging account without stored AWS keys.',
        code: yaml(`name: deploy-staging
on:
  push:
    branches: [main]

permissions:
  id-token: write
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: staging
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::444455556666:role/library-ci-staging
          aws-region: us-west-2
      - run: npx cdk deploy --all --require-approval never`),
        steps: [
          '`id-token: write` lets the job ask GitHub for an OIDC token; `configure-aws-credentials` exchanges it with STS for temporary credentials. Declaring any permission sets the rest to none, so `contents: read` is listed for checkout.',
          'The role’s trust policy only accepts tokens for this repository and the `staging` environment, and the staging account is separate from production, so a mistake here cannot touch production resources.',
          'The role itself needs little more than `sts:AssumeRole` on the bootstrap roles. CDK assumes those to publish assets and start the deployment, and CloudFormation creates resources with its own execution role.',
        ],
      },
      {
        title: 'A canary release with automatic rollback',
        goal: 'Send a small share of traffic to a new function version and roll back on errors, using AWS SAM.',
        code: yaml(`LoansFunction:
  Type: AWS::Serverless::Function
  Properties:
    Handler: loans.handler
    Runtime: nodejs22.x
    AutoPublishAlias: live
    DeploymentPreference:
      Type: Canary10Percent5Minutes
      Alarms:
        - !Ref LoansErrorAlarm

LoansErrorAlarm:
  Type: AWS::CloudWatch::Alarm
  Properties:
    Namespace: AWS/Lambda
    MetricName: Errors
    Dimensions:
      - Name: FunctionName
        Value: !Ref LoansFunction
    Statistic: Sum
    Period: 60
    EvaluationPeriods: 1
    Threshold: 1
    ComparisonOperator: GreaterThanOrEqualToThreshold
    TreatMissingData: notBreaching`),
        steps: [
          '`AutoPublishAlias` publishes a new version on every code change and points the `live` alias at it; callers such as API Gateway invoke the alias, never `$LATEST`.',
          'CodeDeploy sends 10% of `live` traffic to the new version for five minutes, then the rest. If the alarm fires during that window, the alias moves back to the previous version.',
          'The alarm must reflect the new version’s health. A production setup alarms on the alias or version dimension (or a business metric) so errors in old traffic do not mask or trigger the decision.',
          'Code goes back on rollback, data does not: any change in what the new version stores must be readable by the old version (expand, migrate, then contract).',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Renaming constructs as a harmless refactor',
        text: 'Construct ids look like variable names, but they feed the logical id. Renaming a table’s construct swaps the deployed table for a new empty one (the old one is retained but orphaned). Read `cdk diff` for `[-]` and `[+]` pairs on stateful resources before every deploy.',
      },
      {
        title: 'Fixing production in the console',
        text: 'A console edit during an incident is drift: the next deployment may silently revert it, or fail. Put the fix in the template or CDK code as soon as possible, and run drift detection to find edits you did not know about.',
      },
      {
        title: 'Editing the synthesized template',
        text: 'Changes to files in `cdk.out` disappear on the next synth. Missing properties belong in an escape hatch (`node.defaultChild`, `addPropertyOverride`) in the CDK code itself.',
      },
      {
        title: 'Giving the CI role AdministratorAccess',
        text: 'It feels necessary because deployments create IAM roles, but with modern CDK bootstrap the CI role only needs to assume the bootstrap roles. Narrow the CloudFormation execution policy at bootstrap time too, and keep a separate role and account per environment.',
      },
      {
        title: 'Expecting a budget to stop spending',
        text: 'AWS Budgets alerts on actual or forecasted cost; it does not stop anything by itself. Decide in advance what should happen: a person on call, budget actions that apply a restrictive policy, or automation subscribed to the SNS notification. Activate cost allocation tags (such as `team`) so spend can be attributed at all.',
      },
    ],
    api: [
      {
        name: 'cdk diff',
        summary: 'Synthesizes the app and shows resource, IAM and security group changes.',
      },
      {
        name: 'cdk bootstrap',
        signature: 'cdk bootstrap aws://ACCOUNT-ID/REGION',
        summary: 'Creates the CDKToolkit stack with asset storage and deployment roles.',
      },
      {
        name: 'Escape hatch',
        signature: '(table.node.defaultChild as CfnTable).addPropertyOverride(path, value)',
        summary: 'Sets a CloudFormation property the L2 construct does not expose.',
      },
      {
        name: 'RemovalPolicy',
        signature: 'RETAIN | DESTROY | SNAPSHOT | RETAIN_ON_UPDATE_OR_DELETE',
        summary: 'What happens to the physical resource when it leaves the stack.',
      },
      {
        name: 'ContinueUpdateRollback',
        signature: 'aws cloudformation continue-update-rollback --resources-to-skip ...',
        summary: 'Gets a stack out of `UPDATE_ROLLBACK_FAILED`.',
      },
      {
        name: 'Tags.of',
        signature: "Tags.of(scope).add('team', 'circulation')",
        summary: 'Applies a tag to every taggable resource under a construct.',
      },
    ],
    patterns: [
      {
        title: 'One account per environment, one pipeline for all',
        text: 'Development, staging and production live in separate accounts in an AWS Organization, with service control policies as guardrails. The same CDK app is deployed to each in turn by CI, with each stage assuming its own role and a manual approval (a GitHub environment rule) before production.',
      },
      {
        title: 'Review the plan in the pull request',
        text: 'Many teams run `cdk diff` (or create a change set) in the pull request build and post the result, so reviewers see replacements and IAM changes next to the code that causes them, before anything is deployed.',
      },
    ],
    docs: [
      doc(
        'CloudFormation: Update stacks using change sets',
        'https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-updating-stacks-changesets.html',
      ),
      doc(
        'AWS CDK: Bootstrapping your environment',
        'https://docs.aws.amazon.com/cdk/v2/guide/bootstrapping.html',
      ),
      doc(
        'AWS CDK: Customize constructs with escape hatches',
        'https://docs.aws.amazon.com/cdk/v2/guide/cfn-layer.html',
      ),
      doc(
        'AWS SAM: Deploying serverless applications gradually',
        'https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/automating-updates-to-serverless-apps.html',
      ),
    ],
  },
];
