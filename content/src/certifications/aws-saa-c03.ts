import type { CertificationSource } from '@pracstack/content-model';
import { CHECKED_AT, objective, skill } from './helpers';

const task = (n: string): string => `Task Statement ${n}`;
/** Foundations skills introduce these services but do not teach designing with them. */
const intro = (...skillIds: string[]) => skillIds.map((id) => skill(id, 'awareness'));
/** Skills written for this exam, at the depth it asks for (aws-architecture/track.ts). */
const designs = (...skillIds: string[]) => skillIds.map((id) => skill(id, 'apply'));

/**
 * AWS Certified Solutions Architect - Associate (SAA-C03). Domains, weights and
 * task statements follow the official exam guide (version 1.1, 29 October
 * 2026); summaries are in our own words.
 */
export const awsSaaC03: CertificationSource = {
  id: 'aws-saa-c03',
  version: 1,
  provider: 'aws',
  title: 'AWS Certified Solutions Architect - Associate',
  examCode: 'SAA-C03',
  level: 'associate',
  examStatus: 'active',
  availability: 'available',
  summary:
    'Designing secure, resilient, high-performing and cost-optimized architectures on AWS, following the AWS Well-Architected Framework.',
  audience:
    'People in a solutions architect role with at least a year of hands-on experience designing cloud solutions that use AWS services.',
  prerequisites: [
    'The AWS Cloud Foundations track, or equivalent knowledge of core AWS services.',
    'Basic networking: IP addresses, subnets, routing, DNS and load balancing.',
  ],
  source: {
    guideUrl:
      'https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.html',
    certificationUrl:
      'https://aws.amazon.com/certification/certified-solutions-architect-associate/',
    guideVersion: '1.1',
    guidePublishedAt: '2026-10-29',
    checkedAt: CHECKED_AT,
    statusNote:
      'SAA-C03 is the current exam; no replacement is announced. The Italian version of the exam retires after December 31, 2026.',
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
      id: 'saa-secure',
      title: 'Design Secure Architectures',
      officialWeightPercent: 30,
      objectives: [
        objective(
          'saa-1-1',
          task('1.1'),
          'Design secure access to AWS resources',
          'Access control across accounts, federation and IAM Identity Center, least privilege, cross-account roles, service control policies, resource policies and MFA.',
          'apply',
          [
            ...designs('awsa-access-design', 'awsa-multi-account-security'),
            ...intro('awsf-access-management'),
            skill('aws-iam-security', 'explain'),
          ],
        ),
        objective(
          'saa-1-2',
          task('1.2'),
          'Design secure workloads and applications',
          'VPC design with security groups, network ACLs, route tables and NAT, public and private subnets, protection against external threats, application credentials, and VPN and Direct Connect.',
          'apply',
          [
            ...designs('awsa-vpc-security', 'awsa-application-protection'),
            ...intro('awsf-networking', 'awsf-security-services'),
          ],
        ),
        objective(
          'saa-1-3',
          task('1.3'),
          'Determine appropriate data security controls',
          'Data governance, classification and retention, encryption and key management, key policies and rotation, certificates, backups and replication.',
          'apply',
          [
            ...designs('awsa-data-encryption', 'awsa-data-protection'),
            ...intro('awsf-security-governance'),
          ],
        ),
      ],
    },
    {
      id: 'saa-resilient',
      title: 'Design Resilient Architectures',
      officialWeightPercent: 26,
      objectives: [
        objective(
          'saa-2-1',
          task('2.1'),
          'Design scalable and loosely coupled architectures',
          'APIs, queues and publish/subscribe, event-driven and multi-tier designs, microservices, containers and serverless, caching, load balancing, read replicas and workflow orchestration.',
          'apply',
          [
            ...designs('awsa-loose-coupling', 'awsa-scaling-design', 'awsa-containers-serverless'),
            ...intro('awsf-compute', 'awsf-other-services'),
          ],
        ),
        objective(
          'saa-2-2',
          task('2.2'),
          'Design highly available and/or fault-tolerant architectures',
          'Regions and Availability Zones, DNS routing, disaster recovery strategies with recovery point and time objectives, failover, immutable infrastructure, quotas and throttling, and durable storage.',
          'apply',
          [
            ...designs('awsa-high-availability', 'awsa-disaster-recovery'),
            ...intro('awsf-global-infrastructure'),
          ],
        ),
      ],
    },
    {
      id: 'saa-performing',
      title: 'Design High-Performing Architectures',
      officialWeightPercent: 24,
      objectives: [
        objective(
          'saa-3-1',
          task('3.1'),
          'Determine high-performing and/or scalable storage solutions',
          'Object, file and block storage, hybrid storage, and choosing storage for performance and future scale.',
          'apply',
          [...designs('awsa-storage-performance'), ...intro('awsf-storage')],
        ),
        objective(
          'saa-3-2',
          task('3.2'),
          'Design high-performing and elastic compute solutions',
          'Compute services, auto scaling and its metrics, serverless and containers, decoupling, and sizing instances and functions.',
          'apply',
          [...designs('awsa-compute-performance'), ...intro('awsf-compute')],
        ),
        objective(
          'saa-3-3',
          task('3.3'),
          'Determine high-performing database solutions',
          'Database engines and types, access patterns, capacity planning, caching, read replicas, connection proxies and migration.',
          'apply',
          [...designs('awsa-database-performance'), ...intro('awsf-databases')],
        ),
        objective(
          'saa-3-4',
          task('3.4'),
          'Determine high-performing and/or scalable network architectures',
          'Edge networking, subnets, routing and addressing, load balancing strategies and private connectivity.',
          'apply',
          [...designs('awsa-network-performance'), ...intro('awsf-networking')],
        ),
        objective(
          'saa-3-5',
          task('3.5'),
          'Determine high-performing data ingestion and transformation solutions',
          'Data transfer, streaming ingestion, transformation, data lakes, analytics and visualization, and data formats.',
          'apply',
          [...designs('awsa-data-analytics'), ...intro('awsf-ai-analytics')],
        ),
      ],
    },
    {
      id: 'saa-cost',
      title: 'Design Cost-Optimized Architectures',
      officialWeightPercent: 20,
      objectives: [
        objective(
          'saa-4-1',
          task('4.1'),
          'Design cost-optimized storage solutions',
          'Storage classes and tiers, lifecycle management, volume types, backup strategies, hybrid storage and data migration choices.',
          'apply',
          [
            ...designs('awsa-storage-cost'),
            ...intro('awsf-storage', 'awsf-billing-cost-management'),
          ],
        ),
        objective(
          'saa-4-2',
          task('4.2'),
          'Design cost-optimized compute solutions',
          'Purchasing options, instance families and sizes, scaling, load balancer choice, and the cost of serverless and container options.',
          'apply',
          [...designs('awsa-compute-cost'), ...intro('awsf-pricing-models')],
        ),
        objective(
          'saa-4-3',
          task('4.3'),
          'Design cost-optimized database solutions',
          'Engine choice, capacity planning, caching, replication, and backup and retention policies.',
          'apply',
          [...designs('awsa-database-cost'), ...intro('awsf-databases')],
        ),
        objective(
          'saa-4-4',
          task('4.4'),
          'Design cost-optimized network architectures',
          'NAT gateway choices, connectivity costs, routing that minimizes data transfer charges, peering and transit, and content delivery.',
          'apply',
          [...designs('awsa-network-cost'), ...intro('awsf-networking')],
        ),
      ],
    },
  ],
};
