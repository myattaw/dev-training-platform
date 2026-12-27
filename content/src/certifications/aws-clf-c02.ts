import type { CertificationSource } from '@pracstack/content-model';
import { CHECKED_AT, objective, skill } from './helpers';

const task = (n: string): string => `Task Statement ${n}`;
/** Every objective is taught by one AWS Cloud Foundations skill, at the exam's depth. */
const explain = (skillId: string) => [skill(skillId, 'explain')];

/**
 * AWS Certified Cloud Practitioner (CLF-C02). Domains, weights and task
 * statements follow the official exam guide (revision 1.3, 29 October 2026);
 * summaries are in our own words. See docs/certification-expansion/objective-sources.md.
 */
export const awsClfC02: CertificationSource = {
  id: 'aws-clf-c02',
  version: 1,
  provider: 'aws',
  title: 'AWS Certified Cloud Practitioner',
  examCode: 'CLF-C02',
  level: 'foundational',
  examStatus: 'active',
  availability: 'available',
  summary:
    'The entry-level AWS certification: what the AWS Cloud is, how it is secured, what the core services are for, and how pricing, billing and support work. No hands-on experience is assumed.',
  audience:
    'People new to the cloud, or who work with cloud teams: the exam guide describes a candidate with up to six months of exposure to AWS, in any job role. Coding, architecture design, implementation and troubleshooting are out of scope.',
  prerequisites: [
    'No cloud experience is needed: the path starts from what cloud computing is.',
    'General familiarity with computers and the internet (what a server, a database and a network are) helps.',
  ],
  source: {
    guideUrl:
      'https://docs.aws.amazon.com/aws-certification/latest/cloud-practitioner-02/cloud-practitioner-02.html',
    certificationUrl: 'https://aws.amazon.com/certification/certified-cloud-practitioner/',
    guideVersion: '1.3',
    guidePublishedAt: '2026-10-29',
    checkedAt: CHECKED_AT,
    statusNote:
      'CLF-C02 is the current exam; no replacement is announced. The Italian and German versions of the exam retire after December 31, 2026.',
  },
  examFormat: {
    scoredQuestions: 50,
    unscoredQuestions: 15,
    durationMinutes: 90,
    questionTypes: [
      'Multiple choice: one correct answer out of four',
      'Multiple response: two or more correct answers out of five or more',
    ],
    passingScore: { score: 700, scaleMin: 100, scaleMax: 1000 },
    notes: [
      'The 15 unscored questions are not marked, so all 65 questions should be treated as scored.',
      'Unanswered questions count as incorrect and there is no penalty for guessing.',
      'Scoring is compensatory: only the overall score must reach the passing mark, not each domain.',
      'The score is scaled, so it is not a percentage of questions answered correctly.',
      'Taken at a Pearson VUE test center or online with a proctor. The certification is valid for three years.',
    ],
  },
  mockExam: { questionCount: 65, durationMinutes: 90, benchmarkPercent: 75 },
  domains: [
    {
      id: 'clf-cloud-concepts',
      title: 'Cloud Concepts',
      officialWeightPercent: 24,
      objectives: [
        objective(
          'clf-1-1',
          task('1.1'),
          'Define the benefits of the AWS Cloud',
          'The value the AWS Cloud offers: a global infrastructure that gives speed of deployment and global reach, and the advantages of high availability, elasticity and agility.',
          'explain',
          explain('awsf-cloud-benefits'),
        ),
        objective(
          'clf-1-2',
          task('1.2'),
          'Identify design principles of the AWS Cloud',
          'The six pillars of the AWS Well-Architected Framework and how they differ.',
          'explain',
          explain('awsf-well-architected'),
        ),
        objective(
          'clf-1-3',
          task('1.3'),
          'Understand the benefits of and strategies for migration to the AWS Cloud',
          'Cloud adoption strategies, the AWS Cloud Adoption Framework and the outcomes it targets, migration strategies, and the resources that support a migration.',
          'explain',
          explain('awsf-migration-caf'),
        ),
        objective(
          'clf-1-4',
          task('1.4'),
          'Understand concepts of cloud economics',
          'Fixed and variable costs, the costs of on-premises environments, licensing strategies, rightsizing, the benefits of automation and economies of scale.',
          'explain',
          explain('awsf-cloud-economics'),
        ),
      ],
    },
    {
      id: 'clf-security-compliance',
      title: 'Security and Compliance',
      officialWeightPercent: 30,
      objectives: [
        objective(
          'clf-2-1',
          task('2.1'),
          'Understand the AWS shared responsibility model',
          'What AWS secures, what the customer secures, what both share, and how the split changes with the service used.',
          'explain',
          explain('awsf-shared-responsibility'),
        ),
        objective(
          'clf-2-2',
          task('2.2'),
          'Understand AWS Cloud security, governance, and compliance concepts',
          'Where compliance information is found, how requirements differ by location and industry, encryption in transit and at rest, and the services that monitor, audit and report.',
          'explain',
          explain('awsf-security-governance'),
        ),
        objective(
          'clf-2-3',
          task('2.3'),
          'Identify AWS access management capabilities',
          'IAM users, groups, roles and policies, least privilege, protecting the root user and the tasks only it can perform, authentication methods, IAM Identity Center, federation and credential storage.',
          'explain',
          explain('awsf-access-management'),
        ),
        objective(
          'clf-2-4',
          task('2.4'),
          'Identify components and resources for security',
          'The AWS security services and what each is for, third-party security products in AWS Marketplace, where AWS publishes security information, and services that identify security issues.',
          'explain',
          explain('awsf-security-services'),
        ),
      ],
    },
    {
      id: 'clf-technology-services',
      title: 'Cloud Technology and Services',
      officialWeightPercent: 34,
      objectives: [
        objective(
          'clf-3-1',
          task('3.1'),
          'Define methods of deploying and operating in the AWS Cloud',
          'Choosing between the console, programmatic access and infrastructure as code, one-time operations and repeatable processes, and the cloud, hybrid and on-premises deployment models.',
          'explain',
          explain('awsf-deploying-operating'),
        ),
        objective(
          'clf-3-2',
          task('3.2'),
          'Define the AWS global infrastructure',
          'Regions, Availability Zones and edge locations, high availability across Availability Zones, and when to use several Regions.',
          'explain',
          explain('awsf-global-infrastructure'),
        ),
        objective(
          'clf-3-3',
          task('3.3'),
          'Identify AWS compute services',
          'EC2 instance types, container and serverless options, auto scaling for elasticity, and the purpose of load balancers.',
          'explain',
          explain('awsf-compute'),
        ),
        objective(
          'clf-3-4',
          task('3.4'),
          'Identify AWS database services',
          'Managed databases versus databases on EC2, relational, NoSQL and in-memory services, and database migration tools.',
          'explain',
          explain('awsf-databases'),
        ),
        objective(
          'clf-3-5',
          task('3.5'),
          'Identify AWS network services',
          'The components of a VPC, VPC security, the purpose of Amazon Route 53, and the options for connecting to AWS.',
          'explain',
          explain('awsf-networking'),
        ),
        objective(
          'clf-3-6',
          task('3.6'),
          'Identify AWS storage services',
          'Object, block and file storage, S3 storage classes, hybrid storage, lifecycle policies and AWS Backup.',
          'explain',
          explain('awsf-storage'),
        ),
        objective(
          'clf-3-7',
          task('3.7'),
          'Identify AWS artificial intelligence and machine learning (AI/ML) services and analytics services',
          'The AI and machine learning services and the tasks they perform, and the data analytics services.',
          'awareness',
          explain('awsf-ai-analytics'),
        ),
        objective(
          'clf-3-8',
          task('3.8'),
          'Identify services from other in-scope AWS service categories',
          'Application integration, business applications, customer enablement, developer tools, end-user computing, front-end web and mobile, and IoT services.',
          'awareness',
          explain('awsf-other-services'),
        ),
      ],
    },
    {
      id: 'clf-billing-support',
      title: 'Billing, Pricing, and Support',
      officialWeightPercent: 12,
      objectives: [
        objective(
          'clf-4-1',
          task('4.1'),
          'Compare AWS pricing models',
          'Compute purchasing options and when to use each, Reserved Instance flexibility and behavior in AWS Organizations, data transfer charges, and storage pricing.',
          'explain',
          explain('awsf-pricing-models'),
        ),
        objective(
          'clf-4-2',
          task('4.2'),
          'Understand resources for billing, budget, and cost management',
          'AWS Budgets, AWS Cost Explorer, AWS Pricing Calculator, consolidated billing in AWS Organizations, and cost allocation tags and reports.',
          'explain',
          explain('awsf-billing-cost-management'),
        ),
        objective(
          'clf-4-3',
          task('4.3'),
          'Identify AWS technical resources and AWS Support options',
          'Official documentation and technical resources, AWS Support options, Trusted Advisor and the AWS Health Dashboard, the Trust and Safety team, AWS Partners and AWS Marketplace, and technical assistance options.',
          'explain',
          explain('awsf-support-resources'),
        ),
      ],
    },
  ],
};
