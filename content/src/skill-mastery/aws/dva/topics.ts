import type { QuestionSource, TopicSource } from '@pracstack/content-model';
import { developmentPatternsQuestions } from './development-patterns';
import { identityEncryptionQuestions } from './identity-encryption';
import { lambdaDataQuestions } from './lambda-data';
import { aiDevelopmentSecurityQuestions } from './ai-development-security';
import { testingDeploymentQuestions } from './testing-deployment';
import { troubleshootingOptimizationQuestions } from './troubleshooting-optimization';

const BANK: Readonly<Record<string, readonly QuestionSource[]>> = {
  ...developmentPatternsQuestions,
  ...lambdaDataQuestions,
  ...identityEncryptionQuestions,
  ...aiDevelopmentSecurityQuestions,
  ...testingDeploymentQuestions,
  ...troubleshootingOptimizationQuestions,
};

const questions = (skillId: string): readonly QuestionSource[] => BANK[skillId] ?? [];

/**
 * Developing on AWS, organized by the task statements of the AWS Certified
 * Developer - Associate exam guide (DVA-C03): each skill covers a group of the
 * guide's skill statements, noted in its comment. They extend the five
 * original "AWS for developers" skills, which stay as they were.
 *
 * Questions are scenario reasoning over artifacts (SDK code, policies,
 * templates, logs); nothing runs against AWS, so keys are reviewed by hand.
 */
export const awsDeveloperTopics: readonly TopicSource[] = [
  {
    id: 'awsd-application-development',
    name: 'Developing applications on AWS',
    description:
      'Application code that is decoupled, resilient and event-driven, and that calls AWS services, APIs, streams and AI services correctly.',
    skills: [
      {
        // DVA-C03 1.1.1, 1.1.2, 1.1.8
        id: 'awsd-decoupling-patterns',
        name: 'Decoupling and event-driven patterns',
        description:
          'Tightly and loosely coupled designs, synchronous and asynchronous communication, and event-driven patterns with Amazon EventBridge, Amazon S3 Event Notifications, Amazon SQS and Amazon SNS.',
        objectives: [
          'Recognize tight coupling and remove it with a queue, a topic or an event bus.',
          'Choose between a synchronous call and asynchronous processing for an interaction.',
          'Wire an event-driven flow from S3 notifications, EventBridge rules, SNS topics and SQS queues.',
        ],
        questions: questions('awsd-decoupling-patterns'),
      },
      {
        // DVA-C03 1.1.3
        id: 'awsd-resilient-code',
        prerequisites: ['awsd-decoupling-patterns'],
        name: 'Fault-tolerant and resilient code',
        description:
          'Retries with exponential backoff and jitter, idempotency, timeouts, throttling errors, circuit breaking and graceful degradation in code that calls AWS services and other dependencies.',
        objectives: [
          'Tell retryable errors from errors that must not be retried.',
          'Apply exponential backoff with jitter and make repeated requests safe with idempotency.',
          'Degrade gracefully when a dependency is slow or unavailable.',
        ],
        questions: questions('awsd-resilient-code'),
      },
      {
        // DVA-C03 1.1.4
        id: 'awsd-api-development',
        prerequisites: ['awsd-decoupling-patterns'],
        name: 'Building APIs with API Gateway',
        description:
          'Creating, extending and maintaining APIs in Amazon API Gateway: integrations, request and response transformations with mapping templates, request validation with models, and error responses.',
        objectives: [
          'Choose an integration type and understand what proxy integration passes through.',
          'Transform requests and responses, and reject invalid requests before they reach the backend.',
          'Map backend errors to the status codes clients should see.',
        ],
        questions: questions('awsd-api-development'),
      },
      {
        // DVA-C03 1.1.5, 1.1.7
        id: 'awsd-sdk-apis',
        name: 'AWS SDKs, APIs and data serialization',
        description:
          'Calling AWS services from code with the AWS SDKs: clients, credentials and Regions, pagination, waiters, error handling, and serializing and deserializing data for services such as DynamoDB, SQS and Lambda.',
        objectives: [
          'Read SDK code and say which request it makes and with which credentials.',
          'Handle paginated results, service errors and eventual consistency in SDK calls.',
          'Serialize and deserialize payloads correctly between application code and AWS services.',
        ],
        questions: questions('awsd-sdk-apis'),
      },
      {
        // DVA-C03 1.1.6
        id: 'awsd-streaming-data',
        prerequisites: ['awsd-decoupling-patterns'],
        name: 'Streaming data',
        description:
          'Producing and consuming streams with Amazon Kinesis Data Streams and delivering them with Amazon Data Firehose: shards and partition keys, ordering, consumers, checkpoints, and when a stream fits better than a queue.',
        objectives: [
          'Choose between a stream, a queue and a delivery stream for a workload.',
          'Pick a partition key and reason about ordering and shard capacity.',
          'Explain how consumers track progress and what happens when one falls behind.',
        ],
        questions: questions('awsd-streaming-data'),
      },
      {
        // DVA-C03 1.1.9, 1.1.10
        id: 'awsd-ai-assisted-development',
        name: 'AI-assisted development and managed AI services',
        description:
          'Using AI-assisted development tools to generate, review and optimize code (spec-driven generation, code review, completion, refactoring suggestions, security scanning), and integrating managed AWS AI services such as Amazon Bedrock into applications.',
        objectives: [
          'Choose the AI-assisted workflow that fits a development task, and say what must still be reviewed by a person.',
          'Integrate a managed AI service into application code through its API.',
          'Recognize what the developer is responsible for when using generated code.',
        ],
        questions: questions('awsd-ai-assisted-development'),
      },
    ],
  },
  {
    id: 'awsd-lambda-data',
    name: 'Lambda and data stores in depth',
    description:
      'Configuring and integrating AWS Lambda functions, and choosing, caching and modeling the data stores an application uses.',
    skills: [
      {
        // DVA-C03 1.2.1, 1.2.2
        id: 'awsd-lambda-configuration',
        prerequisites: ['aws-lambda-serverless'],
        name: 'Lambda configuration and VPC access',
        description:
          'Configuring a Lambda function: memory, timeout, concurrency, runtime and handler, environment variables, layers and extensions, and giving a function access to private resources in a VPC.',
        objectives: [
          'Set memory, timeout, concurrency, runtime and handler for a workload.',
          'Share code and tools with layers and extensions, and configure with environment variables.',
          'Connect a function to a VPC and still reach the AWS services and internet it needs.',
        ],
        questions: questions('awsd-lambda-configuration'),
      },
      {
        // DVA-C03 1.2.3, 1.2.4
        id: 'awsd-lambda-integration',
        prerequisites: ['awsd-lambda-configuration'],
        name: 'Lambda events, errors and integrations',
        description:
          'How Lambda is invoked and what happens when it fails: synchronous and asynchronous invocation, event source mappings, retries, destinations and dead-letter queues, partial batch responses, and integrations with API Gateway and DynamoDB.',
        objectives: [
          'Predict retry behavior for synchronous, asynchronous and poll-based invocations.',
          'Route failed events with destinations and dead-letter queues.',
          'Configure an event source mapping and handle a batch that partly fails.',
        ],
        questions: questions('awsd-lambda-integration'),
      },
      {
        // DVA-C03 1.3.1, 1.3.2, 1.3.3
        id: 'awsd-data-stores',
        name: 'Choosing data stores, caching and data lifecycles',
        description:
          'Choosing between Amazon S3, DynamoDB, Amazon RDS and Amazon ElastiCache from access patterns, choosing a caching approach for the chosen store, and managing data lifecycles with S3 Lifecycle rules, TTL and retention periods.',
        objectives: [
          'Choose a data store from how the data is read and written.',
          'Pick a caching strategy (lazy loading, write-through, TTL) and a cache for a data store.',
          'Expire, archive and retain data with lifecycle rules and TTL.',
        ],
        questions: questions('awsd-data-stores'),
      },
      {
        // DVA-C03 1.3.4
        id: 'awsd-dynamodb',
        prerequisites: ['awsd-data-stores'],
        name: 'DynamoDB for applications',
        description:
          'Configuring and using DynamoDB from application code: high-cardinality partition keys, sort keys and attributes, local and global secondary indexes, eventually and strongly consistent reads, Query versus Scan, and capacity and throttling.',
        objectives: [
          'Design a primary key and indexes from the queries an application needs.',
          'Choose between Query and Scan, and between eventually and strongly consistent reads.',
          'Explain hot partitions and throttling, and how to avoid them.',
        ],
        questions: questions('awsd-dynamodb'),
      },
    ],
  },
  {
    id: 'awsd-security',
    name: 'Application security',
    description:
      'Authentication and authorization for applications and AWS services, encryption and sensitive data, and the security of AI integrations.',
    skills: [
      {
        // DVA-C03 2.1.1, 2.1.2
        id: 'awsd-authentication',
        name: 'Application authentication and federation',
        description:
          'Signing users in and controlling what they can do: identity federation, Amazon Cognito user pools and identity pools, ID, access and refresh tokens, fine-grained access control and multi-factor authentication.',
        objectives: [
          'Choose between a user pool and an identity pool, and combine them.',
          'Say what each token is for and how an API verifies it.',
          'Federate with an external identity provider and apply fine-grained permissions.',
        ],
        questions: questions('awsd-authentication'),
      },
      {
        // DVA-C03 2.1.3, 2.1.4, 2.1.5, 2.1.6, 2.1.7
        id: 'awsd-iam-access',
        prerequisites: ['aws-iam-security'],
        name: 'Programmatic access, roles and presigned URLs',
        description:
          'Giving code access to AWS: the credential provider chain, signed requests, permissions for principals and resources, assuming roles with AWS STS, and time-limited access with presigned URLs for Amazon S3 and signed URLs for Amazon CloudFront.',
        objectives: [
          'Configure programmatic access without long-lived keys and predict which credentials code uses.',
          'Write the identity and resource policies a call needs, and assume a role across accounts.',
          'Issue presigned and signed URLs with the right expiry and permissions.',
        ],
        questions: questions('awsd-iam-access'),
      },
      {
        // DVA-C03 2.2.1, 2.2.3, 2.2.4
        id: 'awsd-encryption',
        prerequisites: ['aws-iam-security'],
        name: 'Encryption and keys',
        description:
          'Encrypting data at rest and in transit, choosing client-side or server-side encryption, and using AWS KMS keys in code: envelope encryption, data keys, key policies and grants, and S3 encryption options.',
        objectives: [
          'Choose client-side or server-side encryption, and an S3 encryption option, for a requirement.',
          'Explain envelope encryption and use KMS operations to encrypt and decrypt data.',
          'Give a principal exactly the key permissions it needs.',
        ],
        questions: questions('awsd-encryption'),
      },
      {
        // DVA-C03 2.2.2, 2.2.5, 2.2.6, 2.2.7
        id: 'awsd-secrets-sensitive-data',
        prerequisites: ['awsd-encryption'],
        name: 'Certificates, secrets and sensitive data',
        description:
          'Managing certificates with AWS Certificate Manager and AWS Private CA, generating certificates and SSH keys for development, storing and rotating secrets with AWS Secrets Manager and Parameter Store, and identifying, masking and limiting access to personal and health data.',
        objectives: [
          'Choose between ACM, AWS Private CA and a development certificate.',
          'Store, retrieve, cache and rotate secrets without putting them in code or logs.',
          'Find and mask personal and health data, and limit who can read it.',
        ],
        questions: questions('awsd-secrets-sensitive-data'),
      },
      {
        // DVA-C03 2.3.1, 2.3.2, 2.3.5
        id: 'awsd-ai-data-protection',
        name: 'Access and data privacy for AI services',
        description:
          'Requesting and managing access to AI services, keeping data private when it is sent to them (private connectivity with VPC endpoints, and inputs and outputs that are not used to train models), and protecting sensitive content in the logs of AI interactions.',
        objectives: [
          'Grant an application least-privilege access to an AI service and its models.',
          'Keep prompts and responses on private network paths and out of model training.',
          'Log AI interactions for operations without exposing sensitive content.',
        ],
        questions: questions('awsd-ai-data-protection'),
      },
      {
        // DVA-C03 2.3.3, 2.3.4
        id: 'awsd-ai-guardrails-agents',
        prerequisites: ['awsd-ai-data-protection'],
        name: 'Controlling AI inputs, outputs and agents',
        description:
          'Filtering and controlling what goes into and comes out of a model (content filters, sensitive information detection and redaction, denied topics, protection against prompt injection), and securing AI agents with tool-use authorization, session isolation and human approval for sensitive actions.',
        objectives: [
          'Match a risk in model input or output to the control that reduces it.',
          'Recognize prompt injection and limit what it can reach.',
          'Constrain an agent: which tools it may call, whose data it sees, and when a person must approve.',
        ],
        questions: questions('awsd-ai-guardrails-agents'),
      },
    ],
  },
  {
    id: 'awsd-testing-deployment',
    name: 'Testing and deployment',
    description:
      'Preparing artifacts and configuration, testing applications in AWS environments, and deploying them with infrastructure as code and CI/CD services.',
    skills: [
      {
        // DVA-C03 3.1.1, 3.1.2, 3.1.3
        id: 'awsd-artifacts-containers',
        name: 'Application artifacts and container images',
        description:
          'Preparing what gets deployed: dependencies, configuration files and environment variables in a package, building container images from Dockerfiles, storing them in Amazon ECR with tags and lifecycle policies, and using code repositories as the source of deployments.',
        objectives: [
          'Package an application with its dependencies and keep configuration out of the artifact.',
          'Read a Dockerfile, and tag, push and expire images in Amazon ECR.',
          'Connect a repository to a build and deployment.',
        ],
        questions: questions('awsd-artifacts-containers'),
      },
      {
        // DVA-C03 3.1.4, 3.1.5
        id: 'awsd-configuration-stages',
        prerequisites: ['awsd-artifacts-containers'],
        name: 'Environment configuration and API Gateway stages',
        description:
          'Managing configuration per environment with AWS AppConfig, Systems Manager Parameter Store and AWS Secrets Manager, Lambda and API Gateway settings, and API Gateway stages, stage variables, stage-specific URLs and endpoint types.',
        objectives: [
          'Choose between AppConfig, Parameter Store and Secrets Manager for a setting.',
          'Change configuration safely without redeploying code.',
          'Use API Gateway stages, stage variables and endpoint types for several environments.',
        ],
        questions: questions('awsd-configuration-stages'),
      },
      {
        // DVA-C03 3.2.1, 3.2.2, 3.2.3, 3.2.4, 3.2.5
        id: 'awsd-testing',
        name: 'Testing applications in AWS environments',
        description:
          'Developing and validating tests for applications defined with AWS SAM, the AWS CDK and CloudFormation, mock APIs for external dependencies, test events for Lambda and API Gateway, test environments with Lambda aliases, image tags and branches, and AWS AI tools that generate and automate tests.',
        objectives: [
          'Test a function locally and in the cloud with events that match its real triggers.',
          'Isolate a dependency with a mock integration, and separate environments with aliases, stages and tags.',
          'Use AI tools to generate and run tests, and judge what the results do and do not show.',
        ],
        questions: questions('awsd-testing'),
      },
      {
        // DVA-C03 3.3.1, 3.3.2, 3.3.3
        id: 'awsd-packaging-iac',
        prerequisites: ['aws-iac-delivery'],
        name: 'Packaging and infrastructure as code deployments',
        description:
          'Lambda packaging with .zip files, container images and layers, deploying containerized applications with Amazon ECS task definitions, Amazon EKS manifests and AWS Fargate, rolling updates, and CloudFormation and AWS SAM templates.',
        objectives: [
          'Choose a Lambda packaging method and know its limits.',
          'Read an ECS task definition and a rolling update configuration.',
          'Read and correct a CloudFormation or SAM template.',
        ],
        questions: questions('awsd-packaging-iac'),
      },
      {
        // DVA-C03 3.3.4, 3.3.5, 3.3.6, 3.3.7, 3.3.8, 3.3.9
        id: 'awsd-cicd',
        prerequisites: ['awsd-packaging-iac'],
        name: 'CI/CD pipelines, deployment strategies and rollback',
        description:
          'Deploying revisions with AWS CodeDeploy, orchestrating pipelines with AWS CodePipeline across environments, blue/green, canary and rolling strategies, automatic and manual rollback with CloudFormation and CodeDeploy, source control branches and labels, and AWS AI tools in CI/CD.',
        objectives: [
          'Read a CodeDeploy configuration and predict how traffic shifts and when it rolls back.',
          'Order the stages of a pipeline that promotes a build through environments.',
          'Choose a deployment strategy from the risk, speed and cost a release can accept.',
        ],
        questions: questions('awsd-cicd'),
      },
    ],
  },
  {
    id: 'awsd-troubleshooting-optimization',
    name: 'Troubleshooting and optimization',
    description:
      'Finding the cause of a failure from logs, metrics and traces, building observability into applications, and making them faster and cheaper.',
    skills: [
      {
        // DVA-C03 4.1.1, 4.1.2, 4.1.3, 4.1.4, 4.1.5
        id: 'awsd-root-cause-analysis',
        name: 'Root cause analysis',
        description:
          'Debugging application code and service integrations from evidence: interpreting metrics, logs and traces, querying logs with CloudWatch Logs Insights, reading deployment failure output, and using AWS AI tools to analyze errors.',
        objectives: [
          'Read a log excerpt, a metric or a trace and name the failing component.',
          'Write or read a log query that isolates the relevant events.',
          'Find why a deployment failed from its events and output.',
        ],
        questions: questions('awsd-root-cause-analysis'),
      },
      {
        // DVA-C03 4.2.1, 4.2.2, 4.2.3, 4.2.4, 4.2.5
        id: 'awsd-observability',
        name: 'Logging, monitoring and observability',
        description:
          'Structured logging, custom metrics emitted from code, alarms and notifications, tracing with AWS X-Ray and OpenTelemetry-based tooling, and monitoring workload health with health checks and liveness and readiness probes.',
        objectives: [
          'Write logs and metrics that can be searched, aggregated and alarmed on.',
          'Add tracing to follow a request across services.',
          'Choose between liveness and readiness checks and set up alerts that matter.',
        ],
        questions: questions('awsd-observability'),
      },
      {
        // DVA-C03 4.3.1, 4.3.2
        id: 'awsd-concurrency-compute',
        prerequisites: ['awsd-lambda-configuration'],
        name: 'Concurrency and compute optimization',
        description:
          'Concurrency in practice: Lambda reserved and provisioned concurrency, Amazon EC2 Auto Scaling, thread pools and connection pooling, and tuning memory and compute for performance and cost.',
        objectives: [
          'Choose between reserved and provisioned concurrency, and protect a database from too many connections.',
          'Tune memory and compute from measurements.',
          'Scale a fleet on the metric that reflects its load.',
        ],
        questions: questions('awsd-concurrency-compute'),
      },
      {
        // DVA-C03 4.3.3, 4.3.4, 4.3.5, 4.3.6
        id: 'awsd-caching-messaging-performance',
        prerequisites: ['awsd-data-stores'],
        name: 'Caching, messaging and bottleneck detection',
        description:
          'Optimizing messaging with SQS batching, long polling and visibility timeouts and SNS fan-out, caching with Amazon ElastiCache, DynamoDB Accelerator (DAX) and Amazon CloudFront, detecting bottlenecks with Amazon CloudWatch, and AWS AI tools that find optimization opportunities.',
        objectives: [
          'Tune a queue consumer and fan out a message to several consumers.',
          'Place a cache where it removes the most load, and keep it correct.',
          'Find a bottleneck from metrics before changing anything.',
        ],
        questions: questions('awsd-caching-messaging-performance'),
      },
    ],
  },
];
