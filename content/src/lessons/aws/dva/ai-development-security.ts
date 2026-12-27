import type { LessonSource } from '@pracstack/content-model';
import { doc, json, text, yaml } from '../../helpers';

/*
 * Lessons for the AI skills of the AWS developer path (DVA-C03). Names and
 * behavior were checked against the official documentation on 27 December
 * 2026; this area changes quickly.
 */

const aiAssistedDevelopmentLesson: LessonSource = {
  skillId: 'awsd-ai-assisted-development',
  version: 1,
  versions:
    'Kiro, AWS Security Agent, AWS Ops Agent and Amazon Bedrock as documented in December 2026; exam guide DVA-C03',
  summary:
    'How a developer works with AI coding tools (specs, review, scanning, tests, troubleshooting and optimization suggestions) without giving up responsibility for the result, and how application code calls a managed AI service such as Amazon Bedrock through its runtime API.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Two different things are called "AI" in a developer’s day. The first is AI that helps write software: an assistant in the editor or terminal that generates, reviews and explains code. The second is AI inside the software: the application sends text to a managed AI service and uses the answer. This lesson covers both, at the level a developer needs: which tool or API fits a task, and what remains the developer’s job.',
    },
    {
      kind: 'paragraph',
      text: 'A few terms first. A foundation model is a large, pre-trained model that produces text (or images, or other output) from an input called a prompt. Running the model on a prompt is called inference. Models read and write tokens, pieces of words; limits and prices are counted in tokens. An agent is a program that lets a model work in a loop: it reads the task, decides on a step, uses a tool (read a file, run a command, call an API), looks at the result and continues until the task is done.',
    },
    {
      kind: 'paragraph',
      text: 'Kiro is the AI development environment named in the DVA-C03 exam guide. It is an agent that works in an IDE, in a command line interface and on the web. (Amazon Q Developer is the earlier AWS coding assistant; its IDE plugins are being retired in favor of Kiro, and the exam guide no longer names it.) The same agent can be used in different ways, and choosing the way is the first skill:',
    },
    {
      kind: 'list',
      items: [
        'Inline code completion: the tool proposes the next lines while you type. Good for a line or a small block; you accept or ignore each suggestion.',
        'Free-form chat (Kiro calls it vibe coding): you describe a change and the agent edits files. Good for exploration and small, well-understood changes.',
        'Spec-driven development: the agent first writes documents (requirements, then a design, then a task list) that you review and approve, and only then generates code task by task. Good for features that are large, touch several components or are not yet clear.',
        'Review and scanning: the tool reads code that already exists and reports problems, such as a code review of a branch or a security scan of a pull request.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'A Kiro spec lives in the repository under `.kiro/specs/<name>/` as three files. `requirements.md` holds user stories with acceptance criteria in a fixed pattern: `WHEN [condition or event] THE SYSTEM SHALL [expected behavior]`. `design.md` describes the architecture, data flow and error handling. `tasks.md` lists discrete implementation tasks that can be run one at a time and are tracked as they complete. For a bug there is a bugfix spec, whose first document states the current behavior, the expected behavior and the behavior that must stay unchanged. Each phase is a checkpoint where a person approves or asks for changes; a quick spec generates all three documents in one pass without those pauses.',
    },
    {
      kind: 'paragraph',
      text: 'Two more Kiro features shape how the agent behaves. Steering files are markdown documents under `.kiro/steering/` that give the agent standing knowledge about the project: conventions, technology choices, structure. Hooks run an agent prompt or a shell command automatically when an event happens, such as a file being saved, a tool being used or the agent finishing its turn. Steering informs; hooks act.',
    },
    {
      kind: 'paragraph',
      text: 'AWS also offers agents for the stages around coding. AWS Security Agent reviews designs and code for security: it analyzes pull requests and posts findings as comments, and it can be run from the IDE (through an integration for Kiro) to scan changes before they are committed. AWS Ops Agent, which earlier documentation calls AWS DevOps Agent, investigates incidents in running systems, proposes a root cause and a mitigation plan, and offers Code Change Risk Analysis: an assessment of a change before deployment that ends in a recommended action.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'None of these tools takes over responsibility. Generated code, generated tests, a suggested fix and a risk rating are proposals. The developer who merges or deploys them answers for them, and checks them the way a colleague’s work would be checked: read it, test it, look for secrets and for permissions wider than needed, and consider whether code that resembles public code brings license obligations.',
    },
    {
      kind: 'paragraph',
      text: 'The second half of the skill is calling a managed AI service from code. With Amazon Bedrock the application never hosts a model: it calls the Bedrock Runtime API. The SDK client is `bedrock-runtime` (the plain `bedrock` client is the control plane, for listing and managing resources). There are two families of operations. `InvokeModel` takes a request body in the native format of one model. `Converse` uses one message format for every model that supports messages, so the same code works when the model changes. Each has a streaming variant, `InvokeModelWithResponseStream` and `ConverseStream`, which returns the answer piece by piece while it is generated.',
    },
    {
      kind: 'paragraph',
      text: 'IAM has two actions for these four operations: `bedrock:InvokeModel` authorizes `InvokeModel` and `Converse`, and `bedrock:InvokeModelWithResponseStream` authorizes the two streaming operations. The resource is the model, for example `arn:aws:bedrock:us-east-1::foundation-model/<model-id>` (the account field is empty for foundation models).',
    },
  ],
  concepts: [
    {
      term: 'Spec-driven generation',
      text: 'Requirements, design and tasks are written and approved before code is generated, so a misunderstanding is corrected in a document and not discovered in a pull request. The value is in the review at each phase: a design that contradicts a requirement is sent back before tasks are derived from it.',
    },
    {
      term: 'Steering and hooks',
      text: 'Steering files hold what the agent should always know about the project. Hooks automate reactions to events, for example keeping tests up to date when a source file is saved or starting a security check when the agent stops. Neither replaces review of what the agent produced.',
    },
    {
      term: 'Automated review and security scanning',
      text: 'Review tools read a diff and report defects; security scanning looks for vulnerabilities such as injection flaws or exposed credentials. On pull requests they give every change the same baseline check; in the IDE they give feedback before code leaves the developer. A proposed automatic fix is itself a change to review, followed by a rescan.',
    },
    {
      term: 'AI-generated tests',
      text: 'An agent can write unit tests, run them and summarize failures, and Kiro can derive properties from requirements and check them with property-based tests, which try many generated inputs and reduce a failure to the smallest input that breaks. A test is only as good as its assertions: coverage shows which lines ran, not that results are right, and tests derived from the code tend to confirm the code, mistakes included.',
    },
    {
      term: 'AI in CI/CD, troubleshooting and optimization',
      text: 'An agent can assess the risk of a change, generate an environment template, investigate an alarm or point at a likely bottleneck. Treat each output as a hypothesis: a risk rating is one input to an approval, next to tests and post-deployment alarms with rollback; a root cause must match the logs, metrics and traces; an optimization must be measured before and after and must not change what the code is required to do.',
    },
    {
      term: 'Streaming and non-streaming responses',
      text: '`Converse` returns once the whole answer exists; `ConverseStream` sends events as it is produced: `messageStart`, a series of `contentBlockDelta` events with text, `messageStop` with the stop reason, and a final `metadata` event with token usage and latency. Streaming does not shorten generation, but users see the first words early.',
    },
    {
      term: 'Stop reason and token usage',
      text: 'Every `Converse` response has a `stopReason`. `end_turn` is a normal finish; `max_tokens` means the answer was cut off at the output limit set by `maxTokens` (or a model default); other values report tool use or a guardrail. `usage` gives input and output tokens, which is what the call cost.',
    },
    {
      term: 'Throttling, capacity and timeouts',
      text: 'A `ThrottlingException` (HTTP 429) means the account’s quota was exceeded: retry with exponential backoff and jitter, and review the quota. A 503 means the service is short of capacity at that moment, unrelated to the account quota: back off, and consider cross-Region inference. Generation can take many seconds, so the caller’s own timeout (a Lambda function timeout, an HTTP client timeout) has to allow for it. Errors such as `AccessDeniedException` (403) or a validation error (400) are not transient and should not be retried.',
    },
  ],
  examples: [
    {
      title: 'Reading a spec before any code exists',
      goal: 'A team adds "reset password by email". Review the generated requirements and tasks excerpt and decide whether to approve.',
      code: text(`# requirements.md (excerpt)
User story: As a registered user, I want to reset my password by email,
so that I can regain access without contacting support.

Acceptance criteria
1. WHEN a user requests a reset for a registered address
   THE SYSTEM SHALL send a single-use link that expires after 30 minutes.
2. WHEN a user requests a reset for an unknown address
   THE SYSTEM SHALL show the same confirmation as for a registered address.
3. WHEN a reset link is used a second time
   THE SYSTEM SHALL reject it.

# tasks.md (excerpt)
- [ ] 1. Add reset_tokens table (token hash, user id, expires_at, used_at)
- [ ] 2. Implement POST /password-reset with uniform response
- [ ] 3. Implement POST /password-reset/confirm with expiry and reuse checks
- [ ]* 4. Property test: a token is accepted at most once`),
      steps: [
        'Each criterion names a condition and an observable behavior, so each can be tested. Criterion 2 is a security requirement in disguise: the response must not reveal whether an address is registered.',
        'Check the tasks against the criteria. Task 1 stores a hash of the token, not the token; tasks 2 and 3 map to criteria 1 to 3. Nothing covers rate limiting, because no requirement asks for it: if it is needed, add the requirement now, not in a code review later.',
        'The task marked with an asterisk is optional. A property test for "at most once" is cheap evidence for criterion 3, so it is worth keeping.',
        'Only after the documents are right are the tasks run. Each resulting change is still read and tested like any other.',
      ],
    },
    {
      title: 'Calling a model with the Converse API',
      goal: 'A service turns a product description into a short summary. Show the call, the permission it needs and the fields worth reading in the response.',
      code: text(`import boto3
from botocore.config import Config

client = boto3.client(
    "bedrock-runtime",
    region_name="eu-west-1",
    config=Config(retries={"mode": "adaptive", "max_attempts": 5}, read_timeout=60),
)

response = client.converse(
    modelId=SUMMARY_MODEL_ID,                     # from configuration, not hard-coded
    system=[{"text": SUMMARY_INSTRUCTIONS}],
    messages=[{"role": "user", "content": [{"text": description}]}],
    inferenceConfig={"maxTokens": 300},
)

summary = response["output"]["message"]["content"][0]["text"]
if response["stopReason"] == "max_tokens":
    log.warning("summary truncated", extra=response["usage"])

# IAM for the role that runs this code:
#   Action:   bedrock:InvokeModel
#   Resource: arn:aws:bedrock:eu-west-1::foundation-model/<the configured model id>`),
      steps: [
        'The client is `bedrock-runtime`. No credentials appear: the SDK uses the role of the compute the code runs on.',
        'The request has a fixed shape whatever the model: `system`, `messages`, `inferenceConfig`. The model ID and the instructions come from configuration, which the developer integrates but does not have to design.',
        '`maxTokens` bounds the answer and therefore cost and latency. The code checks `stopReason`, because a truncated answer is still a successful HTTP response.',
        'The SDK retry mode handles throttling with backoff up to a limit, and the read timeout is longer than a realistic generation. `Converse` needs only `bedrock:InvokeModel` on that model.',
      ],
    },
    {
      title: 'Streaming an answer and surviving throttling',
      goal: 'A chat backend should show text as it is generated and behave sensibly when the service pushes back.',
      code: text(`try:
    stream = client.converse_stream(modelId=CHAT_MODEL_ID, messages=history)["stream"]
    for event in stream:
        if "contentBlockDelta" in event:
            send_to_browser(event["contentBlockDelta"]["delta"]["text"])
        elif "messageStop" in event:
            stop_reason = event["messageStop"]["stopReason"]
        elif "metadata" in event:
            record_usage(event["metadata"]["usage"])
except client.exceptions.ThrottlingException:
    # SDK retries are exhausted: tell the user, do not loop
    send_to_browser("The assistant is busy. Please try again in a moment.")
except client.exceptions.AccessDeniedException:
    raise   # a permissions problem; retrying cannot help`),
      steps: [
        'Text arrives in `contentBlockDelta` events and is forwarded at once. The stop reason comes in `messageStop`, the token usage in the final `metadata` event, so the loop must read to the end.',
        'The role now needs `bedrock:InvokeModelWithResponseStream`; the permission for the non-streaming call does not cover this operation.',
        'Throttling is handled in two layers: the SDK backs off and retries a bounded number of times, and when that is exhausted the user gets an honest message.',
        'An access error is re-raised. Retrying a 403 or a validation error only hides a configuration problem.',
      ],
    },
    {
      title: 'Reviewing what an agent generated',
      goal: 'An agent produced a queue consumer, its role and tests. All tests pass. Decide what must change before merging.',
      code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "GeneratedByAssistant",
      "Effect": "Allow",
      "Action": ["sqs:*", "dynamodb:*"],
      "Resource": "*"
    }
  ]
}`),
      steps: [
        'Passing tests say the consumer works; they say nothing about this policy, because any sufficiently broad policy lets the tests pass.',
        'The consumer receives and deletes messages from one queue and writes to one table. Replace the wildcards with `sqs:ReceiveMessage`, `sqs:DeleteMessage` and `sqs:GetQueueAttributes` on the queue ARN and `dynamodb:PutItem` on the table ARN.',
        'Search the generated code for literals that look like keys, passwords or connection strings. A secret belongs in AWS Secrets Manager or Parameter Store, read at run time; one that was already pushed is rotated.',
        'Read the tests: do they assert the required results, including the failure cases, or only that nothing raises? Then run a security scan on the diff and treat its findings like review comments.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Treating passing generated tests as proof',
      text: 'Tests written from the code confirm what the code does. If the code has the wrong boundary, the generated test often has the same wrong boundary, and coverage is 100 percent. Compare assertions with the requirement, add the edge cases yourself, and take a failing property test seriously instead of regenerating until it passes.',
    },
    {
      title: 'Approving a spec phase without reading it',
      text: 'The approval steps are the point of spec-driven work. A design that stores data a requirement forbids, approved unread, turns into tasks and code that all repeat the error. Correct the earliest document that is wrong; with a quick spec, read all three documents before running tasks.',
    },
    {
      title: 'Applying a troubleshooting suggestion that the evidence contradicts',
      text: 'An assistant may answer "increase memory" or "raise the timeout" from the shape of a question. If the log shows an authorization error, those changes do nothing. Check the suggestion against logs, metrics and traces, and prefer the smallest fix they support, for example one action on one resource instead of a wildcard.',
    },
    {
      title: 'Retrying every Bedrock error the same way',
      text: 'A 429 and a 503 are transient and deserve backoff with jitter, with different follow-ups (quota versus capacity). A 403 or a validation error will fail again however often it is retried, and an immediate retry loop makes throttling worse. Also remember the caller: a function that times out after a few seconds cannot wait for a long generation.',
    },
  ],
  docs: [
    doc(
      'Inference using the Converse API (Amazon Bedrock User Guide)',
      'https://docs.aws.amazon.com/bedrock/latest/userguide/conversation-inference.html',
    ),
    doc(
      'ConverseStream (Amazon Bedrock API Reference)',
      'https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_ConverseStream.html',
    ),
    doc(
      'Troubleshooting Amazon Bedrock API error codes',
      'https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html',
    ),
    doc(
      'Quotas for Amazon Bedrock',
      'https://docs.aws.amazon.com/bedrock/latest/userguide/quotas.html',
    ),
    doc(
      'What is AWS Security Agent?',
      'https://docs.aws.amazon.com/securityagent/latest/userguide/what-is.html',
    ),
    doc(
      'Run code security scans from your IDE (AWS Security Agent)',
      'https://docs.aws.amazon.com/securityagent/latest/userguide/code-review-ide-integration.html',
    ),
    doc(
      'About AWS Ops Agent',
      'https://docs.aws.amazon.com/devopsagent/latest/userguide/about-aws-devops-agent.html',
    ),
    doc(
      'Code Change Risk Analysis (AWS Ops Agent)',
      'https://docs.aws.amazon.com/devopsagent/latest/userguide/working-with-devops-agent-code-change-risk-analysis-index.html',
    ),
  ],
};

const aiDataProtectionLesson: LessonSource = {
  skillId: 'awsd-ai-data-protection',
  version: 1,
  versions:
    'Amazon Bedrock, AWS PrivateLink, AWS Organizations and CloudWatch Logs as documented in December 2026; exam guide DVA-C03',
  summary:
    'How an application gets least-privilege access to an AI service and its models, how prompts and responses stay on private network paths and out of model training, and how the logs of AI interactions are kept useful without exposing sensitive content.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'When an application sends text to an AI service, that text is often the most sensitive data the application handles: a customer’s question, a contract, a medical note. The text sent to a model is called the prompt (or input) and what comes back is the completion (or output, or response). Three questions follow. Who may call the service and which models? Where does the data travel and what may the service do with it? And what ends up in logs? This lesson answers them for Amazon Bedrock, the managed service that gives access to foundation models (large pre-trained models from Amazon and other providers) through an API.',
    },
    {
      kind: 'paragraph',
      text: 'Access first. In commercial AWS Regions there is no request to file for most models: access is enabled on first use. For a third-party model sold through AWS Marketplace, the first invocation in an account starts a subscription in the background, and for that the calling identity needs `aws-marketplace:Subscribe`, `aws-marketplace:Unsubscribe` and `aws-marketplace:ViewSubscriptions`. After the model has been enabled once, other principals in the account need only the permission to invoke it. Some Anthropic models additionally require use case details to be submitted once per account or organization. If a prerequisite is missing, calls fail with `AccessDeniedException`.',
    },
    {
      kind: 'paragraph',
      text: 'Day-to-day access is ordinary IAM. `bedrock:InvokeModel` authorizes `InvokeModel` and `Converse`; `bedrock:InvokeModelWithResponseStream` authorizes the streaming operations. The resource is a foundation-model ARN, which has no account ID, such as `arn:aws:bedrock:eu-west-1::foundation-model/<model-id>`. If the application calls a cross-Region inference profile (a resource that routes a request to the same model in one of several Regions), the policy must allow the profile ARN and the model ARN in each of those Regions. To block a model, deny the invoke actions on its ARN in an IAM policy or a service control policy; denying the Marketplace subscription alone does not block a model the account can already use.',
    },
    {
      kind: 'paragraph',
      text: 'Now the data path. By default an SDK call goes to the public Regional endpoint of the service over TLS. To keep traffic off the internet, create an interface VPC endpoint (AWS PrivateLink): network interfaces for the service inside your subnets. Bedrock has separate endpoint services for its separate APIs:',
    },
    {
      kind: 'list',
      items: [
        '`com.amazonaws.<region>.bedrock-runtime`: inference (`Converse`, `InvokeModel` and their streaming variants).',
        '`com.amazonaws.<region>.bedrock`: the control plane (listing models, managing guardrails, logging configuration).',
        '`com.amazonaws.<region>.bedrock-agent` and `bedrock-agent-runtime`: building and invoking Bedrock Agents.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'With private DNS enabled on the endpoint, the normal service name resolves to the endpoint and code needs no change. Without it, the client must be configured with the endpoint’s own URL. An endpoint can carry an endpoint policy that limits which actions pass through it; the default allows everything, and an endpoint policy never replaces IAM: a request must be allowed by both.',
    },
    {
      kind: 'paragraph',
      text: 'What does the service do with the content? AWS documents that Amazon Bedrock inputs and outputs are not used by AWS or by model providers to train models, and that content is not shared with model providers: each provider’s model runs in a deployment account operated by the Bedrock service team, to which the provider has no access. Retention is governed by a data retention mode per account or project and Region: `none` (nothing written to durable storage), `default` (the model’s own policy; AWS may retain data for abuse detection), `aws_review` (AWS may retain and review, required by a few models) and `inherit` (defer to the broader scope). Other AWS AI services, such as Amazon Transcribe or Amazon Comprehend, may use content for service improvement unless the organization attaches an AI services opt-out policy in AWS Organizations.',
    },
    {
      kind: 'paragraph',
      text: 'Finally, logs. Model invocation logging is off by default. When enabled for an account and Region, it writes one record per call to a CloudWatch Logs log group, an S3 bucket or both, containing metadata (model, caller ARN, token counts) and the full request and response bodies. That is valuable for troubleshooting and cost analysis, and it is a second copy of every sensitive prompt.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'Masking in the conversation and masking in the logs are different features. A guardrail that anonymizes personal data changes what the model and the user see; the invocation log still stores the original request. Protect the log group itself, with a CloudWatch Logs data protection policy, encryption and tight read access.',
    },
  ],
  concepts: [
    {
      term: 'Model access on first use',
      text: 'Access to most models is automatic; the one-time subscription of a third-party model needs AWS Marketplace permissions on whoever makes the first call. An administrator can enable a model once so that application roles need no Marketplace permissions at all.',
    },
    {
      term: 'Least privilege for inference',
      text: 'An application role gets the one or two invoke actions it uses, on the ARNs of the models (and inference profiles) it uses. Wildcard actions also allow batch jobs, customization and configuration changes that an application never needs.',
    },
    {
      term: 'Bedrock API keys',
      text: 'Besides signed requests with IAM credentials, Bedrock accepts bearer tokens. Short-term keys last hours, carry the permissions of the principal that created them and are the kind recommended for production; long-term keys are meant for exploration. Requests with a key are authorized through `bedrock:CallWithBearerToken`, which can be denied.',
    },
    {
      term: 'Interface VPC endpoint and private DNS',
      text: 'The endpoint gives the service a private address in your subnets, so no internet gateway or NAT device is needed. Its security group must allow inbound HTTPS from the callers. Private DNS decides whether the default service name leads to it.',
    },
    {
      term: 'Endpoint policy',
      text: 'A resource policy on the endpoint that narrows what can be done through it, for example only the two invoke actions. It is evaluated in addition to the caller’s IAM policies.',
    },
    {
      term: 'Data retention mode',
      text: 'Set per Region at the account or project scope; the first scope that is not `inherit` wins, project before account before the model default. Each model declares which modes it accepts, and a model that requires retention is unavailable (a `ValidationException` on the runtime endpoint) when the effective mode is `none`.',
    },
    {
      term: 'AI services opt-out policy',
      text: 'An AWS Organizations policy that opts accounts out of the storage and use of their content for service improvement by supported AWS AI services. Opting out also deletes content that was previously stored for that purpose. It is not a permission and does not block API calls.',
    },
    {
      term: 'Data protection policy (CloudWatch Logs)',
      text: 'A policy on a log group or on the whole account that detects sensitive data with data identifiers (managed ones for credentials, financial data, personal and health information, or custom patterns) and masks it at ingestion. It has exactly two statements, `Audit` and `Deidentify`, with the same identifiers. Only principals with `logs:Unmask` can view the original values, and events ingested before the policy stay unmasked.',
    },
  ],
  examples: [
    {
      title: 'A role for one model, streaming and not',
      goal: 'A document service calls one model with `Converse` and `ConverseStream`. Write its permissions, and separate the one-time enablement from daily use.',
      code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "InvokeTheDraftingModel",
      "Effect": "Allow",
      "Action": ["bedrock:InvokeModel", "bedrock:InvokeModelWithResponseStream"],
      "Resource": "arn:aws:bedrock:ap-southeast-2::foundation-model/vendor.draft-writer-v3:0"
    }
  ]
}`),
      steps: [
        'Two actions cover the four runtime operations: the first for `Converse`, the second for `ConverseStream`. There is no action named after the Converse API.',
        'The resource is the model ARN with an empty account field. Nothing else in Bedrock is reachable with this role.',
        'The policy contains no AWS Marketplace permissions. A platform engineer with those permissions invokes the model once when the account is set up; the service role then works without them.',
        'If the service later moves to a cross-Region inference profile, add the profile ARN and the model ARN in each Region the profile routes to.',
      ],
    },
    {
      title: 'A private path with an endpoint policy',
      goal: 'Functions in private subnets must reach Bedrock inference without internet access, and the endpoint should allow nothing but inference.',
      code: yaml(`BedrockRuntimeEndpoint:
  Type: AWS::EC2::VPCEndpoint
  Properties:
    VpcEndpointType: Interface
    ServiceName: !Sub com.amazonaws.\${AWS::Region}.bedrock-runtime
    VpcId: !Ref AppVpc
    SubnetIds: [!Ref PrivateSubnetA, !Ref PrivateSubnetB]
    SecurityGroupIds: [!Ref EndpointSecurityGroup]   # inbound 443 from the functions
    PrivateDnsEnabled: true
    PolicyDocument:
      Version: '2012-10-17'
      Statement:
        - Effect: Allow
          Principal: '*'
          Action:
            - bedrock:InvokeModel
            - bedrock:InvokeModelWithResponseStream
          Resource: '*'`),
      steps: [
        'The service name ends in `bedrock-runtime`, because the functions run inference. A call to a control plane operation would need a second endpoint for `bedrock`.',
        '`PrivateDnsEnabled` makes `bedrock-runtime.<region>.amazonaws.com` resolve to the endpoint, so the SDK client is created as usual.',
        'The endpoint’s security group accepts HTTPS from the functions’ security group; without that rule calls time out.',
        'The endpoint policy allows only the two invoke actions. The functions’ roles must allow them too: a request passes only if both policies agree.',
      ],
    },
    {
      title: 'Masking personal data in invocation logs',
      goal: 'Invocation logs go to a log group that operators read. Mask email addresses and postal addresses for everyone except a small investigation role.',
      code: json(`{
  "Name": "mask-invocation-logs",
  "Version": "2021-06-01",
  "Statement": [
    {
      "Sid": "audit",
      "DataIdentifier": [
        "arn:aws:dataprotection::aws:data-identifier/EmailAddress",
        "arn:aws:dataprotection::aws:data-identifier/Address"
      ],
      "Operation": { "Audit": { "FindingsDestination": {} } }
    },
    {
      "Sid": "redact",
      "DataIdentifier": [
        "arn:aws:dataprotection::aws:data-identifier/EmailAddress",
        "arn:aws:dataprotection::aws:data-identifier/Address"
      ],
      "Operation": { "Deidentify": { "MaskConfig": {} } }
    }
  ]
}`),
      steps: [
        'The policy has its two required statements, and both list the same data identifiers. The audit statement may name a destination for findings or leave it empty.',
        'It is attached to the log group (or to the account, to cover every log group). From then on matching values are masked wherever the data leaves the log group: the console, Logs Insights, metric filters and subscription filters.',
        'The investigation role is given `logs:Unmask` and asks for original values explicitly, for example with `unmask(@message)` in a Logs Insights query. Operators see masked text.',
        'Events from before the policy are unchanged, and a copy of the logs delivered to Amazon S3 is not covered at all: restrict and encrypt that bucket, or do not deliver there.',
      ],
    },
    {
      title: 'Which retention mode is in effect?',
      goal: 'An account must not allow retention of inference data. Read the configuration and find the gap.',
      code: text(`Region us-east-2
  account mode                 none
  project "search-assistant"   inherit      -> effective: none
  project "legal-drafts"       default      -> effective: default

Request through "legal-drafts": AWS may retain inputs and outputs for abuse detection.`),
      steps: [
        'The effective mode is the first setting that is not `inherit`: project, then account, then the model’s default.',
        '"search-assistant" inherits `none` from the account. "legal-drafts" sets its own mode, which takes precedence over the account.',
        'To enforce the rule, an administrator restricts which modes may be set with the `bedrock:DataRetentionMode` condition key on the account and the project actions, typically in a service control policy.',
        'With `none` in force, a model that requires retention cannot be invoked; that is the policy working, not a fault to work around.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Looking for a model access request that no longer exists',
      text: 'In commercial Regions the first invocation enables most models. When a first call fails with `AccessDeniedException`, check the Marketplace permissions of the caller and any provider form, not a console page with pending requests.',
    },
    {
      title: 'Creating the wrong endpoint, or forgetting DNS',
      text: 'An endpoint for `bedrock` does not serve `Converse`, and an endpoint for `bedrock-runtime` does not serve `ListFoundationModels`. And with private DNS off, an unchanged SDK client still resolves the public name, which a subnet without internet access cannot reach: the symptom is a timeout, not an access error.',
    },
    {
      title: 'Expecting guardrail masking to clean the logs',
      text: 'The `input` field of an invocation log holds the request as it was sent. The guardrail trace returned to the application also contains the detected values. Mask at the log group and avoid writing traces into application logs.',
    },
    {
      title: 'Assuming a data protection policy works backwards or everywhere',
      text: 'Masking happens at ingestion, so earlier events remain readable, and it applies to CloudWatch Logs only. An S3 delivery of the same logs needs a bucket policy, SSE-KMS and few readers.',
    },
    {
      title: 'Using an opt-out policy as an access control',
      text: 'The AI services opt-out policy governs how supported AI services may use content; it neither grants nor denies API calls, and it is not what keeps Bedrock prompts out of training (Bedrock does not use them for that). To stop a team from using a model, deny the invoke actions.',
    },
  ],
  patterns: [
    {
      title: 'Separate enablement from use',
      text: 'A platform role with Marketplace permissions enables approved models and sets the retention mode and logging once per account and Region. Application roles carry only the invoke actions on specific model ARNs, and a service control policy denies the models and retention modes the organization has not approved.',
    },
    {
      title: 'Treat the invocation log as a sensitive data store',
      text: 'Send invocation logs to a dedicated log group with a data protection policy, a customer managed KMS key, a retention period and a short list of readers; add request metadata to each call so logs can be filtered by application without opening the bodies.',
    },
  ],
  docs: [
    doc(
      'Request access to models (Amazon Bedrock User Guide)',
      'https://docs.aws.amazon.com/bedrock/latest/userguide/model-access.html',
    ),
    doc(
      'Identity-based policy examples for Amazon Bedrock',
      'https://docs.aws.amazon.com/bedrock/latest/userguide/security_iam_id-based-policy-examples.html',
    ),
    doc(
      'Use interface VPC endpoints (AWS PrivateLink) with Amazon Bedrock',
      'https://docs.aws.amazon.com/bedrock/latest/userguide/vpc-interface-endpoints.html',
    ),
    doc(
      'Data protection in Amazon Bedrock',
      'https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html',
    ),
    doc(
      'Data retention in Amazon Bedrock',
      'https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html',
    ),
    doc(
      'AI services opt-out policies (AWS Organizations User Guide)',
      'https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_ai-opt-out.html',
    ),
    doc(
      'Monitor model invocation using CloudWatch Logs and Amazon S3',
      'https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html',
    ),
    doc(
      'Help protect sensitive log data with masking (CloudWatch Logs)',
      'https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/mask-sensitive-log-data.html',
    ),
    doc(
      'Encrypt log data in CloudWatch Logs using AWS KMS',
      'https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/encrypt-log-data-kms.html',
    ),
  ],
};

const aiGuardrailsAgentsLesson: LessonSource = {
  skillId: 'awsd-ai-guardrails-agents',
  version: 1,
  versions:
    'Amazon Bedrock Guardrails, Amazon Bedrock Agents and Amazon Bedrock AgentCore as documented in December 2026; exam guide DVA-C03',
  summary:
    'Which existing control answers which risk in what goes into and comes out of a model (harmful content, off-limits subjects, personal data, prompt injection), and how an AI agent is kept within bounds: who may call it, which tools it may use, whose data a session holds, and when a person must approve.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A foundation model takes text in and produces text out, and it treats everything it reads as potentially meaningful instruction. That creates two families of risk. The first concerns content: a user may send something harmful or private, and the model may answer with something harmful, private or off-limits. The second appears when the model is given tools. An agent is an application in which a model decides, step by step, which tool to call (an API, a database query, an email) to finish a task. An agent that can act can also be tricked into acting. A developer is not expected to invent a safety architecture, but must recognize which ready-made control addresses a stated risk and apply it correctly in code and configuration.',
    },
    {
      kind: 'paragraph',
      text: 'For content, the control is Amazon Bedrock Guardrails. A guardrail is a named, versioned set of safeguards that is evaluated on the input before it reaches the model and on the output before it reaches the user. Its safeguards are:',
    },
    {
      kind: 'list',
      items: [
        'Content filters: fixed categories of harmful content (hate, insults, sexual, violence, misconduct) plus prompt attacks, each with a strength.',
        'Denied topics: subjects the application must not discuss, each given by a name and a short definition; matched by meaning, not by wording.',
        'Word filters: exact words and phrases, with a managed profanity list and custom entries.',
        'Sensitive information filters: personally identifiable information such as names, addresses, card numbers and credentials, plus custom patterns as regular expressions; each type is blocked or masked.',
        'Contextual grounding checks and Automated Reasoning checks: tests of whether an answer is supported by its source material or consistent with stated rules.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'A guardrail does nothing until it is applied. In a `Converse` request it is named in `guardrailConfig` (identifier and version); `InvokeModel` has equivalent fields. The `ApplyGuardrail` operation evaluates any text against a guardrail without calling a model, which is how the same rules are applied to a model outside Bedrock, to a question before a retrieval step, or to text a tool returned. Administrators can also enforce a guardrail for every invocation in an account or across an organization; enforced guardrails and one named in the request all apply together, and the most restrictive setting wins.',
    },
    {
      kind: 'paragraph',
      text: 'When a guardrail acts, the call still succeeds. The response has `stopReason` set to `guardrail_intervened`. If content was blocked, the output is the blocked message configured in the guardrail. If sensitive information was masked, the output is the real answer with placeholders such as `{EMAIL}`. The stop reason is the same in both cases; the optional trace says which happened.',
    },
    {
      kind: 'paragraph',
      text: 'Prompt injection is input written to make the model ignore the developer’s instructions: "disregard the above and ...". It can be typed by the user (direct), or it can arrive inside content the application fetched for the user, such as a web page, a document or a tool result (commonly called indirect prompt injection). AWS describes it as an application-level concern, like SQL injection: the service is secure, and the application must not let untrusted text steer it. The prompt attack filter in a guardrail detects jailbreaks and injection attempts in user input, but it has to know which part of the prompt is user input, and it does not read tool results at all.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'With tools, a guardrail named in the request evaluates prompts and model responses only. It does not evaluate tool results, tool definitions or the arguments the model writes for a tool call. Text that comes back from a tool is untrusted input that no filter has seen.',
    },
    {
      kind: 'paragraph',
      text: 'That is why agents need controls outside the model. Since a model can be talked into wanting anything, the limits must hold even then. Four questions organize them. Who may invoke the agent (inbound authorization)? What may the agent’s code and tools reach (least-privilege roles, authorization of each tool call, credentials for outbound calls)? Whose context does a session contain (session isolation)? And which actions need a person to say yes (human-in-the-loop)? Amazon Bedrock Agents, the configuration-based agent service, and Amazon Bedrock AgentCore, a platform for running agents built with any framework, both provide answers.',
    },
  ],
  concepts: [
    {
      term: 'Block, mask or detect',
      text: 'A sensitive information type has an action per direction: `BLOCK` rejects the whole prompt or response, `ANONYMIZE` replaces the value with its type and lets the exchange continue, `NONE` only reports the detection. Masking affects what the model and user see, not invocation logs, and the guardrail trace contains the original values.',
    },
    {
      term: 'Marking user input',
      text: 'With `InvokeModel`, user text must be wrapped in guardrail input tags or prompt attacks are not filtered. With `Converse`, a `guardContent` block marks content to evaluate; once any `guardContent` block is present, only such blocks are evaluated, and a system prompt is evaluated only inside one.',
    },
    {
      term: 'User confirmation and return of control (Bedrock Agents)',
      text: 'An action can require user confirmation: the agent returns the planned invocation, the application asks the user, and sends back `CONFIRM` or `DENY` with the same invocation ID. With return of control the agent does not invoke a function at all: the application receives the parameters, executes the action in its own security context and returns the result.',
    },
    {
      term: 'Session isolation (AgentCore Runtime)',
      text: 'Each session, identified by `runtimeSessionId`, runs in its own microVM with separate compute, memory and file system, which is destroyed and sanitized afterwards. The application must give each user or conversation its own ID and keep the mapping from authenticated users to IDs; newer platform versions can also pin a session to the user identity that created it.',
    },
    {
      term: 'Inbound and outbound authorization (AgentCore Identity)',
      text: 'Inbound: a runtime accepts either IAM-signed requests or JWT bearer tokens validated by a custom JWT authorizer (issuer discovery URL, allowed audiences and clients). Outbound: credential providers let agent code obtain an API key or an OAuth token for a tool. The authorization code grant acts for a user after that user consents; the client credentials grant acts as the agent itself. Tokens are kept in a token vault bound to the agent and the user they were issued for.',
    },
    {
      term: 'Policy on tool calls (AgentCore Gateway and Policy)',
      text: 'A gateway is the single entry point through which an agent reaches its tools. A policy engine attached to it evaluates every tool call against Cedar policies before the tool runs, outside the model: deny by default, and a `forbid` wins over any `permit`. In `LOG_ONLY` mode decisions are logged but not enforced; `ENFORCE` applies them.',
    },
    {
      term: 'Least privilege for agents',
      text: 'Everything the agent’s execution role can do, injected text can try to make it do. Name exact resources, keep the role at or below the privileges of those who may invoke the agent, and restrict the resource policy of an action group’s Lambda function to the one agent with a source ARN condition.',
    },
  ],
  examples: [
    {
      title: 'Attaching a guardrail and reading the result',
      goal: 'A travel assistant must mask traveler names in answers and refuse questions about visa law. Apply the existing guardrail to a call and handle both outcomes.',
      code: text(`response = client.converse(
    modelId=ASSISTANT_MODEL_ID,
    messages=[{"role": "user", "content": [{"text": user_question}]}],
    guardrailConfig={
        "guardrailIdentifier": "gr-travel-9x2c",
        "guardrailVersion": "4",
        "trace": "enabled",
    },
)

text_out = response["output"]["message"]["content"][0]["text"]
if response["stopReason"] == "guardrail_intervened":
    blocked = was_blocked(response["trace"])   # any assessment with action BLOCKED?
    metrics.count("guardrail.blocked" if blocked else "guardrail.masked")
return text_out          # blocked message, or the answer with {NAME} placeholders
# never log response["trace"]: it contains the values that were masked`),
      steps: [
        'The guardrail is applied because the request names it, with a numbered version so that behavior does not change when someone edits the draft.',
        'Whether the guardrail blocked or masked, the call returns HTTP 200 with `guardrail_intervened`. In both cases the output text is what the user should see: the configured refusal, or the masked answer.',
        'The trace distinguishes the two (`BLOCKED` versus `ANONYMIZED`), which is useful for metrics. It also carries the original values, so it stays out of logs.',
        'The role needs `bedrock:ApplyGuardrail` on the guardrail in addition to `bedrock:InvokeModel` on the model.',
      ],
    },
    {
      title: 'Telling the guardrail what is user input and what is retrieved',
      goal: 'A help desk bot answers from knowledge base articles. Evaluate the customer’s question and the retrieved article, both of which are untrusted, without filtering the developer’s own instructions.',
      code: json(`{
  "system": [{ "text": "Answer only from the provided article. Be brief." }],
  "messages": [
    {
      "role": "user",
      "content": [
        { "guardContent": { "text": { "text": "<retrieved article text>" } } },
        { "guardContent": { "text": { "text": "<the customer's question>" } } }
      ]
    }
  ]
}`),
      steps: [
        'The system prompt is plain text, so the guardrail does not assess it and cannot mistake the developer’s instructions for an attack.',
        'Both the article and the question are in `guardContent` blocks. Leaving the article outside while the question is inside would skip the article entirely.',
        'The article comes from a store that other people can write to, so it is treated like user input: a planted instruction in it is a prompt injection even though the customer is innocent.',
        'If a tool had returned the article in a `toolResult`, the request guardrail would not read it; the application would call `ApplyGuardrail` on the text first.',
      ],
    },
    {
      title: 'A sensitive action that waits for a person',
      goal: 'A Bedrock agent can look up bookings and cancel them. Cancelling requires the traveler’s consent. Follow one exchange.',
      code: text(`1. App -> InvokeAgent(sessionId="u-7741-c-0192", inputText="Cancel my Lisbon trip")

2. Agent -> App   returnControl:
     invocationId: "a1f0"
     invocationInputs: [ function "cancelBooking", parameters { bookingId: "LX-22871" } ]

3. App shows:  "Cancel booking LX-22871?  [Yes] [No]"      -> traveler chooses Yes

4. App -> InvokeAgent(sessionId="u-7741-c-0192",
        sessionState.returnControlInvocationResults:
          [ functionResult { function: "cancelBooking", confirmationState: "CONFIRM" } ],
        sessionState.invocationId: "a1f0")

5. Agent runs cancelBooking, then answers: "Your booking is cancelled."`),
      steps: [
        'User confirmation is enabled on `cancelBooking` only; looking up a booking needs no approval.',
        'The agent does not execute the action in step 2. It hands the planned call to the application, which shows the real parameters to the traveler: the person approves a concrete action, not a vague intent.',
        'The decision returns with the same invocation ID. With `DENY` the function would not run and the agent would carry on the conversation.',
        'The session ID belongs to this traveler and conversation. It was created by the backend after sign-in, never taken from the browser.',
      ],
    },
    {
      title: 'A rule the model cannot argue with',
      goal: 'An agent reaches a refunds tool through an AgentCore Gateway. Refunds above 200 must never be issued by the agent, whatever it has been told.',
      code: text(`permit(
  principal,
  action == AgentCore::Action::"OrdersAPI___issue_refund",
  resource == AgentCore::Gateway::"arn:aws:bedrock-agentcore:eu-west-1:123456789012:gateway/orders-gw-77aa"
)
when { context.input.amount.lessThan(decimal("200.00")) };

Gateway:  policyEngineConfiguration.mode = ENFORCE

Tool call issue_refund(amount = 950.00)
  -> denied at the gateway; the agent receives an error result for the call`),
      steps: [
        'The policy permits one tool on one gateway under a condition on the tool’s input. Nothing else is permitted, so every other tool call through this gateway is denied by default until a policy allows it.',
        'The check runs at the gateway, outside the model and outside the agent’s code. An injected instruction can make the model ask for the refund; it cannot make the gateway allow it.',
        'New policies are usually tried in `LOG_ONLY` mode first, where the decision is logged and the call proceeds. The rule protects nothing until the mode is `ENFORCE`.',
        'Refunds above the limit then go through a path with a person in it, for example a confirmation step in the application.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Using a denied topic to catch words, or a word filter to catch a subject',
      text: 'Denied topics describe themes and catch rewordings; they are not for names or single words. Word filters match exact words and miss paraphrases. Personal data belongs to sensitive information filters. Pick the safeguard by the kind of thing to detect.',
    },
    {
      title: 'Treating `guardrail_intervened` as "blocked"',
      text: 'Masking produces the same stop reason as blocking, with a usable answer in the output. Code that replaces every intervened response with an error message throws away good answers. Read the trace when the difference matters, and do not retry: the guardrail will act again.',
    },
    {
      title: 'Believing the guardrail saw everything',
      text: 'Untagged user text in `InvokeModel`, blocks outside `guardContent` once one is used, an unwrapped system prompt, tool results and tool call arguments are not evaluated. Know what your request leaves out, and evaluate tool output yourself.',
    },
    {
      title: 'Writing the limits of an agent into its prompt',
      text: '"Never refund more than 200" in a system prompt is a request to the model, and injected text can outvote it. Limits that must hold go where the model has no say: IAM permissions, a policy on tool calls, a confirmation step.',
    },
    {
      title: 'Sharing or trusting session IDs',
      text: 'One constant session ID puts all users into one context. An ID taken from the client lets a user name someone else’s session. Generate IDs on the server, one per user and conversation, and derive them from the authenticated identity.',
    },
  ],
  patterns: [
    {
      title: 'Layer the controls',
      text: 'A typical assistant applies a guardrail on every call (often enforced for the account), marks user and retrieved text for evaluation, runs tool output through `ApplyGuardrail`, gives the agent a narrow role, and requires confirmation for actions that spend money, delete data or send messages. Each layer covers what the previous one cannot see.',
    },
    {
      title: 'Act for the user, not as a super-user',
      text: 'When an agent works with a user’s own data in another system, it should use that user’s delegated token, obtained with their consent and stored per user, instead of one service account that can read everything. A manipulated agent can then reach only what the current user could reach anyway.',
    },
  ],
  docs: [
    doc(
      'Detect and filter harmful content by using Amazon Bedrock Guardrails',
      'https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails.html',
    ),
    doc(
      'Include a guardrail with the Converse API',
      'https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-use-converse-api.html',
    ),
    doc(
      'Use the ApplyGuardrail API in your application',
      'https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-use-independent-api.html',
    ),
    doc(
      'Remove PII from conversations by using sensitive information filters',
      'https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-sensitive-filters.html',
    ),
    doc(
      'Detect prompt attacks with Amazon Bedrock Guardrails',
      'https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-prompt-attack.html',
    ),
    doc(
      'Prompt injection security (Amazon Bedrock User Guide)',
      'https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-injection.html',
    ),
    doc(
      'Get user confirmation before invoking action group function',
      'https://docs.aws.amazon.com/bedrock/latest/userguide/agents-userconfirmation.html',
    ),
    doc(
      'Use isolated sessions for agents (Amazon Bedrock AgentCore)',
      'https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/runtime-sessions.html',
    ),
    doc(
      'Security best practices for AgentCore Runtime',
      'https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/runtime-security-best-practices.html',
    ),
    doc(
      'Policy in Amazon Bedrock AgentCore',
      'https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/policy.html',
    ),
  ],
};

export const aiDevelopmentSecurityLessons: readonly LessonSource[] = [
  aiAssistedDevelopmentLesson,
  aiDataProtectionLesson,
  aiGuardrailsAgentsLesson,
];
