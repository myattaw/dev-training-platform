import type { CertificationSource, ObjectiveDepth } from '@pracstack/content-model';
import { CHECKED_AT, objective, skill } from './helpers';

const task = (n: string): string => `Task Statement ${n}`;
/*
 * The existing "AWS for developers" skills were written before this exam
 * version and have not been reviewed against its task statements one by one.
 * They are mapped one level below the required depth, so the syllabus shows
 * them as related material and the objective as not yet covered.
 */
const related = (...skillIds: string[]) => skillIds.map((id) => skill(id, 'explain'));
/** Skills written for this exam version, from the guide's skill statements (aws/dva/topics.ts). */
const teaches = (depth: ObjectiveDepth, ...skillIds: string[]) =>
  skillIds.map((id) => skill(id, depth));

/**
 * AWS Certified Developer - Associate (DVA-C03), in use since 1 December 2026
 * (DVA-C02 could be taken until 30 November 2026). Domains, weights and task
 * statements follow the official exam guide; summaries are in our own words.
 */
export const awsDvaC03: CertificationSource = {
  id: 'aws-dva-c03',
  version: 1,
  provider: 'aws',
  title: 'AWS Certified Developer - Associate',
  examCode: 'DVA-C03',
  level: 'associate',
  examStatus: 'active',
  availability: 'available',
  summary:
    'Developing, testing, deploying and debugging applications on AWS, including the use of AI-assisted development tools and the secure use of AI services.',
  audience:
    'Developers with a year or more of hands-on experience building and maintaining applications on AWS, proficient in at least one high-level programming language.',
  prerequisites: [
    'Programming experience in at least one high-level language.',
    'The AWS Cloud Foundations track, or equivalent knowledge of core AWS services.',
    'The first five AWS for developers skills (IAM, Lambda, API Gateway and data, messaging, infrastructure as code) are a good warm-up.',
  ],
  source: {
    guideUrl:
      'https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html',
    certificationUrl: 'https://aws.amazon.com/certification/certified-developer-associate/',
    checkedAt: CHECKED_AT,
    statusNote:
      'DVA-C03 replaced DVA-C02 on December 1, 2026. It rebalances the domains (30/26/22/22) and adds tasks on AI-assisted development and on securing AI service integrations. The guide shows no version number or date.',
  },
  examFormat: {
    scoredQuestions: 50,
    unscoredQuestions: 15,
    durationMinutes: 130,
    questionTypes: [
      'Multiple choice: one correct answer out of four',
      'Multiple response: two or more correct answers out of five or more',
    ],
    passingScore: { score: 720, scaleMin: 100, scaleMax: 1000 },
    notes: [
      'Unanswered questions count as incorrect and there is no penalty for guessing.',
      'Scoring is compensatory and scaled: it is not a percentage of questions answered correctly.',
      'Taken at a Pearson VUE test center or online with a proctor. The certification is valid for three years.',
    ],
  },
  mockExam: { questionCount: 65, durationMinutes: 130, benchmarkPercent: 75 },
  domains: [
    {
      id: 'dva-development',
      title: 'Development with AWS Services',
      officialWeightPercent: 30,
      objectives: [
        objective(
          'dva-1-1',
          task('1.1'),
          'Develop code for applications that are hosted on AWS',
          'Decoupled, event-driven and fault-tolerant application code: synchronous and asynchronous patterns, APIs and SDK calls, streaming data, AI-assisted coding tools and managed AI services.',
          'apply',
          [
            ...teaches(
              'apply',
              'awsd-decoupling-patterns',
              'awsd-resilient-code',
              'awsd-api-development',
              'awsd-sdk-apis',
              'awsd-streaming-data',
              'awsd-ai-assisted-development',
            ),
            ...related('aws-messaging-events', 'aws-api-data'),
          ],
        ),
        objective(
          'dva-1-2',
          task('1.2'),
          'Develop code for AWS Lambda',
          'Lambda configuration (environment variables, memory, timeout, layers), VPC access, error handling with destinations and dead-letter queues, and event source integrations.',
          'apply',
          [
            ...teaches('apply', 'awsd-lambda-configuration', 'awsd-lambda-integration'),
            ...related('aws-lambda-serverless'),
          ],
        ),
        objective(
          'dva-1-3',
          task('1.3'),
          'Use data stores during application development',
          'Choosing data stores by access pattern, DynamoDB keys, indexes, consistency and queries, caching, and data lifecycle (S3 lifecycle rules, TTL, retention).',
          'apply',
          [...teaches('apply', 'awsd-data-stores', 'awsd-dynamodb'), ...related('aws-api-data')],
        ),
      ],
    },
    {
      id: 'dva-security',
      title: 'Security',
      officialWeightPercent: 26,
      objectives: [
        objective(
          'dva-2-1',
          task('2.1'),
          'Implement authentication and authorization mechanisms for applications and AWS services',
          'Identity federation, IAM permissions for principals and resources, assuming roles, programmatic access, presigned URLs and authenticated calls.',
          'apply',
          [
            ...teaches('apply', 'awsd-authentication', 'awsd-iam-access'),
            ...related('aws-iam-security'),
          ],
        ),
        objective(
          'dva-2-2',
          task('2.2'),
          'Implement encryption and manage sensitive data by using AWS services',
          'Encryption at rest and in transit, client-side and server-side encryption, key use, certificates, masking of personal and health data, and secrets management.',
          'apply',
          [
            ...teaches('apply', 'awsd-encryption', 'awsd-secrets-sensitive-data'),
            ...related('aws-iam-security'),
          ],
        ),
        objective(
          'dva-2-3',
          task('2.3'),
          'Identify and mitigate security risks associated with using and integrating AI services into application development',
          'Access to AI services, data privacy, filtering and redaction of inputs and outputs, securing AI agent interactions, and keeping sensitive data out of logs.',
          'apply',
          teaches('apply', 'awsd-ai-data-protection', 'awsd-ai-guardrails-agents'),
        ),
      ],
    },
    {
      id: 'dva-testing-deployment',
      title: 'Testing and Deployment',
      officialWeightPercent: 22,
      objectives: [
        objective(
          'dva-3-1',
          task('3.1'),
          'Prepare application artifacts to be deployed to AWS',
          'Dependencies and configuration, container images (Dockerfiles, Amazon ECR, tagging), configuration services, and API Gateway stages and endpoints.',
          'apply',
          [
            ...teaches('apply', 'awsd-artifacts-containers', 'awsd-configuration-stages'),
            ...related('aws-iac-delivery'),
          ],
        ),
        objective(
          'dva-3-2',
          task('3.2'),
          'Implement and automate application testing in AWS environments',
          'Tests for infrastructure-as-code applications, mock APIs and test events, environments such as Lambda aliases and image tags, and AI tools for generating and automating tests.',
          'apply',
          teaches('apply', 'awsd-testing'),
        ),
        objective(
          'dva-3-3',
          task('3.3'),
          'Deploy code by using AWS continuous integration and continuous delivery (CI/CD) services',
          'Lambda packaging and container deployments, CloudFormation and SAM, CodeDeploy and CodePipeline, blue/green, canary and rolling strategies, and rollback.',
          'apply',
          [...teaches('apply', 'awsd-packaging-iac', 'awsd-cicd'), ...related('aws-iac-delivery')],
        ),
      ],
    },
    {
      id: 'dva-troubleshooting',
      title: 'Troubleshooting and Optimization',
      officialWeightPercent: 22,
      objectives: [
        objective(
          'dva-4-1',
          task('4.1'),
          'Assist in a root cause analysis',
          'Debugging code and integrations from metrics, logs and traces, querying logs, reading deployment failures, and using AI tools for error analysis.',
          'troubleshoot',
          [
            ...teaches('troubleshoot', 'awsd-root-cause-analysis'),
            ...related('aws-lambda-serverless'),
          ],
        ),
        objective(
          'dva-4-2',
          task('4.2'),
          'Apply logging, monitoring, and observability best practices',
          'Structured logging, custom metrics, alerts, tracing, health checks and liveness and readiness probes.',
          'apply',
          teaches('apply', 'awsd-observability'),
        ),
        objective(
          'dva-4-3',
          task('4.3'),
          'Optimize applications by using AWS services and features',
          'Concurrency and scaling, memory and compute tuning, messaging optimization, caching, and finding bottlenecks.',
          'apply',
          teaches('apply', 'awsd-concurrency-compute', 'awsd-caching-messaging-performance'),
        ),
      ],
    },
  ],
};
