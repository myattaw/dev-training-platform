import type { CertificationSource } from '@pracstack/content-model';
import { CHECKED_AT, objective, skill } from './helpers';

const task = (n: string): string => `Task ${n}`;
/** Skills written for this exam (aws-operations/track.ts): they configure and troubleshoot. */
const operates = (...skillIds: string[]) => skillIds.map((id) => skill(id, 'troubleshoot'));

/**
 * AWS Certified CloudOps Engineer - Associate (SOA-C03), formerly AWS
 * Certified SysOps Administrator - Associate (SOA-C02, last taken on
 * 29 September 2025). Domains, weights and tasks follow the official exam
 * guide (version 1.2, 29 October 2026); task titles are close to the guide's
 * and summaries are in our own words.
 */
export const awsSoaC03: CertificationSource = {
  id: 'aws-soa-c03',
  version: 1,
  provider: 'aws',
  title: 'AWS Certified CloudOps Engineer - Associate',
  examCode: 'SOA-C03',
  level: 'associate',
  examStatus: 'active',
  availability: 'available',
  summary:
    'Deploying, managing, operating and troubleshooting workloads on AWS: monitoring and remediation, reliability, provisioning and automation, security and compliance, and networking. Formerly the SysOps Administrator - Associate certification.',
  audience:
    'People with about a year of experience deploying, managing, troubleshooting, networking and securing workloads on AWS, in an operations role such as system administrator.',
  prerequisites: [
    'The AWS Cloud Foundations track, or equivalent knowledge of core AWS services.',
    'Basic networking (DNS, TCP/IP, firewalls), one operating system and one scripting language.',
  ],
  source: {
    guideUrl:
      'https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03.html',
    certificationUrl: 'https://aws.amazon.com/certification/certified-cloudops-engineer-associate/',
    guideVersion: '1.2',
    guidePublishedAt: '2026-10-29',
    checkedAt: CHECKED_AT,
    statusNote:
      'SOA-C03 is the current exam. It replaced SOA-C02 (AWS Certified SysOps Administrator - Associate), which could last be taken on September 29, 2025; the certification was renamed with the new exam.',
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
      id: 'soa-monitoring',
      title: 'Monitoring, Logging, Analysis, Remediation, and Performance Optimization',
      officialWeightPercent: 22,
      objectives: [
        objective(
          'soa-1-1',
          task('1.1'),
          'Implement metrics, alarms, and filters by using AWS monitoring and logging services',
          'Collecting metrics and logs, the CloudWatch agent, alarms and their actions, notifications and shared dashboards.',
          'apply',
          operates('awso-monitoring-logging', 'awso-alarms-dashboards'),
        ),
        objective(
          'soa-1-2',
          task('1.2'),
          'Identify and remediate issues by using monitoring and availability metrics',
          'Analyzing metrics and events and remediating automatically with EventBridge, Lambda and Systems Manager Automation.',
          'troubleshoot',
          operates('awso-remediation-automation'),
        ),
        objective(
          'soa-1-3',
          task('1.3'),
          'Implement performance optimization strategies for compute, storage, and database resources',
          'Tuning EC2, EBS, S3, shared file storage and RDS from their metrics.',
          'apply',
          operates('awso-compute-performance', 'awso-storage-db-performance'),
        ),
      ],
    },
    {
      id: 'soa-reliability',
      title: 'Reliability and Business Continuity',
      officialWeightPercent: 22,
      objectives: [
        objective(
          'soa-2-1',
          task('2.1'),
          'Implement scalability and elasticity',
          'Scaling compute, caching, and scaling managed databases.',
          'apply',
          operates('awso-scaling'),
        ),
        objective(
          'soa-2-2',
          task('2.2'),
          'Implement highly available and resilient environments',
          'Load balancer and Route 53 health checks, and fault tolerance across Availability Zones.',
          'apply',
          operates('awso-high-availability'),
        ),
        objective(
          'soa-2-3',
          task('2.3'),
          'Implement backup and restore strategies',
          'Automated backups and snapshots, restores to a point in time, versioning, and disaster recovery procedures.',
          'apply',
          operates('awso-backup-restore', 'awso-disaster-recovery'),
        ),
      ],
    },
    {
      id: 'soa-deployment',
      title: 'Deployment, Provisioning, and Automation',
      officialWeightPercent: 22,
      objectives: [
        objective(
          'soa-3-1',
          task('3.1'),
          'Provision and maintain cloud resources',
          'Images, CloudFormation and the CDK, deployment errors, sharing across accounts and Regions, deployment strategies and third-party tools.',
          'apply',
          operates('awso-images-provisioning', 'awso-cloudformation', 'awso-deployment-strategies'),
        ),
        objective(
          'soa-3-2',
          task('3.2'),
          'Automate the management of existing resources',
          'Systems Manager for operational work, and event-driven automation.',
          'apply',
          operates('awso-operations-automation'),
        ),
      ],
    },
    {
      id: 'soa-security',
      title: 'Security and Compliance',
      officialWeightPercent: 16,
      objectives: [
        objective(
          'soa-4-1',
          task('4.1'),
          'Implement and manage security and compliance tools and policies',
          'IAM features, auditing and troubleshooting access, multi-account governance, Trusted Advisor checks and compliance monitoring.',
          'apply',
          operates('awso-iam-access', 'awso-governance-compliance'),
        ),
        objective(
          'soa-4-2',
          task('4.2'),
          'Implement strategies to protect data and infrastructure',
          'Data classification, encryption at rest and in transit, secrets, and acting on security findings.',
          'apply',
          operates('awso-data-protection', 'awso-security-findings'),
        ),
      ],
    },
    {
      id: 'soa-networking',
      title: 'Networking and Content Delivery',
      officialWeightPercent: 18,
      objectives: [
        objective(
          'soa-5-1',
          task('5.1'),
          'Implement and optimize networking features and connectivity',
          'VPC configuration, private connectivity, network protection services and network cost.',
          'apply',
          operates('awso-vpc-connectivity'),
        ),
        objective(
          'soa-5-2',
          task('5.2'),
          'Configure domains, DNS services, and content delivery',
          'Route 53 records, routing policies and Resolver, CloudFront and Global Accelerator.',
          'apply',
          operates('awso-dns-content-delivery'),
        ),
        objective(
          'soa-5-3',
          task('5.3'),
          'Troubleshoot network connectivity issues',
          'VPC, transit gateway and NAT problems, network logs, CloudFront caching, hybrid connectivity and network monitoring.',
          'troubleshoot',
          operates('awso-network-troubleshooting'),
        ),
      ],
    },
  ],
};
