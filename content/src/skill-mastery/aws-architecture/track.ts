import type { QuestionSource, TrackSource } from '@pracstack/content-model';
import { costQuestions } from './cost';
import { networkQuestions } from './network';
import { performanceQuestions } from './performance';
import { resilienceQuestions } from './resilience';
import { securityAccessQuestions } from './security-access';

const BANK: Readonly<Record<string, readonly QuestionSource[]>> = {
  ...securityAccessQuestions,
  ...networkQuestions,
  ...resilienceQuestions,
  ...performanceQuestions,
  ...costQuestions,
};

const questions = (skillId: string): readonly QuestionSource[] => BANK[skillId] ?? [];

/**
 * AWS Solutions Architecture: designing systems on AWS that are secure,
 * resilient, fast and no more expensive than they need to be. Organized by the
 * four domains of the AWS Certified Solutions Architect - Associate exam guide
 * (SAA-C03); each skill's comment names the task statement it covers
 * (content/src/certifications/aws-saa-c03.ts maps them).
 *
 * Questions are design scenarios: requirements and constraints in, a design
 * decision out. Nothing runs against AWS, so keys are reviewed by hand.
 */
export const awsArchitectureTrack: TrackSource = {
  id: 'aws-architecture',
  name: 'AWS Solutions Architecture',
  category: 'cloud',
  description:
    'Designing architectures on AWS from requirements: secure access and networks, data protection, loosely coupled and highly available systems, disaster recovery, high-performing storage, compute, databases and networks, and cost-optimized choices for each. Covers every task statement of the AWS Certified Solutions Architect - Associate exam (SAA-C03). Start with AWS Cloud Foundations if the services are new to you.',
  topics: [
    {
      id: 'awsa-secure-architectures',
      name: 'Secure architectures',
      description:
        'Who can reach what: access across accounts, network boundaries, application protection, and the controls that keep data confidential and recoverable.',
      skills: [
        {
          // SAA-C03 1.1 (IAM users, groups, roles, policies; root and MFA; resource policies)
          id: 'awsa-access-design',
          name: 'Designing access with IAM',
          description:
            'Authorization models built from IAM users, groups, roles and policies: least privilege, protecting the root user and requiring MFA, roles for workloads, and when a resource policy is the right tool.',
          objectives: [
            'Design a least-privilege authorization model from users, groups, roles and policies.',
            'Decide between an identity policy and a resource policy for an access requirement.',
            'Apply the practices that protect the root user and human sign-in.',
          ],
          questions: questions('awsa-access-design'),
        },
        {
          // SAA-C03 1.1 (multiple accounts, federation, STS, Control Tower, SCPs)
          id: 'awsa-multi-account-security',
          prerequisites: ['awsa-access-design'],
          name: 'Multi-account security and federation',
          description:
            'Security across many accounts: AWS Organizations and service control policies, AWS Control Tower, cross-account roles with AWS STS, AWS IAM Identity Center, and when to federate a directory with IAM roles.',
          objectives: [
            'Design guardrails for an organization with service control policies and Control Tower.',
            'Give people and workloads cross-account access with roles instead of shared credentials.',
            'Choose between IAM Identity Center and direct federation for workforce access.',
          ],
          questions: questions('awsa-multi-account-security'),
        },
        {
          // SAA-C03 1.2 (VPC security components, segmentation, external connections, endpoints)
          id: 'awsa-vpc-security',
          name: 'Secure VPC design',
          description:
            'VPC architectures with security components: public and private subnets, route tables, security groups and network ACLs, NAT gateways, VPC endpoints, and securing connections to and from AWS with VPN and AWS Direct Connect.',
          objectives: [
            'Segment a workload into public and private subnets and route each correctly.',
            'Combine security groups and network ACLs to allow exactly the traffic a tier needs.',
            'Keep traffic to AWS services and to on-premises networks private.',
          ],
          questions: questions('awsa-vpc-security'),
        },
        {
          // SAA-C03 1.2 (application credentials, threat vectors, Shield, WAF, Cognito, GuardDuty, Macie, Secrets Manager)
          id: 'awsa-application-protection',
          prerequisites: ['awsa-vpc-security'],
          name: 'Protecting applications',
          description:
            'Securing workloads and applications: credentials and configuration with AWS Secrets Manager, user sign-in with Amazon Cognito, protection against DDoS and web attacks with AWS Shield and AWS WAF, and detection with Amazon GuardDuty and Amazon Macie.',
          objectives: [
            'Match an external threat to the service and the layer that mitigates it.',
            'Design how an application gets its credentials and how its users sign in.',
            'Place protection at the edge, the load balancer and the application.',
          ],
          questions: questions('awsa-application-protection'),
        },
        {
          // SAA-C03 1.3 (encryption at rest and in transit, key policies, rotation, certificates)
          id: 'awsa-data-encryption',
          prerequisites: ['awsa-access-design'],
          name: 'Encryption and key management',
          description:
            'Data security controls for confidentiality: encrypting data at rest with AWS KMS, encrypting data in transit with TLS and AWS Certificate Manager, access policies for encryption keys, key rotation and certificate renewal, and when AWS CloudHSM is required.',
          objectives: [
            'Choose a key type and encryption option that meets a compliance requirement.',
            'Design who can use and who can administer an encryption key.',
            'Plan key rotation and certificate renewal so nothing expires unnoticed.',
          ],
          questions: questions('awsa-data-encryption'),
        },
        {
          // SAA-C03 1.3 (data access and governance, recovery, retention, classification, backups, replication, lifecycle)
          id: 'awsa-data-protection',
          prerequisites: ['awsa-data-encryption'],
          name: 'Data governance, retention and protection',
          description:
            'Controls that keep data governed and recoverable: access policies for data, classification, retention and lifecycle policies, S3 Versioning and Object Lock, backups with AWS Backup, replication, and aligning AWS technologies with compliance requirements.',
          objectives: [
            'Design access, retention and lifecycle policies for data with a compliance requirement.',
            'Protect data against deletion and corruption with versioning, locks, backups and replication.',
            'Choose the services that provide evidence of compliance.',
          ],
          questions: questions('awsa-data-protection'),
        },
      ],
    },
    {
      id: 'awsa-resilient-architectures',
      name: 'Resilient architectures',
      description:
        'Systems that scale, that keep working when a component fails, and that can be recovered after a disaster.',
      skills: [
        {
          // SAA-C03 2.1 (loose coupling, event-driven, queues, pub/sub, API Gateway, Step Functions)
          id: 'awsa-loose-coupling',
          name: 'Loosely coupled and event-driven design',
          description:
            'Decoupling the parts of a system: queues and publish/subscribe with Amazon SQS and Amazon SNS, events with Amazon EventBridge, APIs with Amazon API Gateway, workflow orchestration with AWS Step Functions, and managed services that remove undifferentiated work.',
          objectives: [
            'Choose the integration service that decouples two components for a stated requirement.',
            'Design an event-driven or multi-tier architecture from requirements.',
            'Decide between orchestration and choreography for a workflow.',
          ],
          questions: questions('awsa-loose-coupling'),
        },
        {
          // SAA-C03 2.1 (scaling strategies, stateless design, load balancing, caching, read replicas, multi-tier)
          id: 'awsa-scaling-design',
          prerequisites: ['awsa-loose-coupling'],
          name: 'Scalable application design',
          description:
            'Scaling the components of a design: horizontal and vertical scaling, stateless and stateful workloads, load balancing, caching strategies, edge acceleration with a content delivery network, and read replicas.',
          objectives: [
            'Determine a scaling strategy for each component of a design.',
            'Remove state from a tier so it can scale horizontally.',
            'Decide where caching and read replicas relieve load.',
          ],
          questions: questions('awsa-scaling-design'),
        },
        {
          // SAA-C03 2.1 (containers, serverless, migrating applications into containers, purpose-built services)
          id: 'awsa-containers-serverless',
          prerequisites: ['awsa-loose-coupling'],
          name: 'Choosing containers, serverless and purpose-built services',
          description:
            'When to use containers and when to use serverless: Amazon ECS and Amazon EKS, AWS Fargate, AWS Lambda, migrating applications into containers, and recommending compute, storage, networking and database technologies, including purpose-built services, from requirements.',
          objectives: [
            'Decide between virtual machines, containers and serverless for a workload.',
            'Choose a container orchestrator and launch type from operational requirements.',
            'Recommend a purpose-built service instead of building one.',
          ],
          questions: questions('awsa-containers-serverless'),
        },
        {
          // SAA-C03 2.2 (multi-AZ and multi-Region availability, single points of failure, Route 53, load balancing, immutable infrastructure, quotas)
          id: 'awsa-high-availability',
          prerequisites: ['awsa-scaling-design'],
          name: 'High availability and fault tolerance',
          description:
            'Architectures that survive failure: removing single points of failure across Availability Zones and Regions, load balancing and health checks, Amazon Route 53 routing and failover, immutable infrastructure and automation, Amazon RDS Proxy, service quotas, and improving the reliability of applications that cannot be changed.',
          objectives: [
            'Find the single points of failure in a design and remove them.',
            'Choose between Multi-AZ and multi-Region designs from an availability requirement.',
            'Select a Route 53 routing policy and a failover strategy.',
          ],
          questions: questions('awsa-high-availability'),
        },
        {
          // SAA-C03 2.2 (disaster recovery strategies, RPO and RTO, backups, durability and replication)
          id: 'awsa-disaster-recovery',
          prerequisites: ['awsa-high-availability'],
          name: 'Disaster recovery',
          description:
            'Recovering from the loss of a Region or of data: recovery point and recovery time objectives, the backup and restore, pilot light, warm standby and multi-site active-active strategies, and data durability through backups and replication.',
          objectives: [
            'Translate a business requirement into a recovery point and a recovery time objective.',
            'Select the disaster recovery strategy that meets both at the lowest cost.',
            'Design backups and replication that meet a durability requirement.',
          ],
          questions: questions('awsa-disaster-recovery'),
        },
      ],
    },
    {
      id: 'awsa-high-performing-architectures',
      name: 'High-performing architectures',
      description:
        'Choosing and configuring storage, compute, databases, networks and data pipelines to meet a performance requirement.',
      skills: [
        {
          // SAA-C03 3.1
          id: 'awsa-storage-performance',
          name: 'High-performing storage',
          description:
            'Storage services and configurations that meet performance demands and scale: Amazon S3, Amazon EBS volume types, Amazon EFS and Amazon FSx, object, file and block characteristics, and hybrid storage.',
          objectives: [
            'Choose object, file or block storage, and the service, for a performance requirement.',
            'Select a volume type or file system configuration for throughput, IOPS and latency.',
            'Design storage that scales with future demand.',
          ],
          questions: questions('awsa-storage-performance'),
        },
        {
          // SAA-C03 3.2
          id: 'awsa-compute-performance',
          name: 'High-performing and elastic compute',
          description:
            'Compute that performs and scales: EC2 instance types, Amazon EC2 Auto Scaling and the metrics that trigger it, AWS Batch, Amazon EMR, AWS Fargate and AWS Lambda sizing, and decoupling workloads so components scale independently.',
          objectives: [
            'Select a compute option, instance type and size for a workload.',
            'Identify the metric and policy that should trigger scaling.',
            'Decouple components so each scales on its own load.',
          ],
          questions: questions('awsa-compute-performance'),
        },
        {
          // SAA-C03 3.3
          id: 'awsa-database-performance',
          name: 'High-performing databases',
          description:
            'Database designs that meet performance requirements: relational and non-relational types, Amazon Aurora and Amazon DynamoDB, engines, read replicas, caching with Amazon ElastiCache, capacity planning, and connections and proxies.',
          objectives: [
            'Determine the database type and engine from access patterns.',
            'Configure read replicas and caching for a read-intensive workload.',
            'Plan capacity and connections for a database under load.',
          ],
          questions: questions('awsa-database-performance'),
        },
        {
          // SAA-C03 3.4
          id: 'awsa-network-performance',
          prerequisites: ['awsa-vpc-security'],
          name: 'High-performing network architectures',
          description:
            'Network designs that perform and scale: subnet tiers, routing and IP addressing, load balancing strategies, edge services (Amazon CloudFront and AWS Global Accelerator), and connectivity with AWS VPN, AWS Direct Connect, AWS PrivateLink, VPC peering and AWS Transit Gateway.',
          objectives: [
            'Create a network topology for a global, hybrid or multi-tier architecture.',
            'Select a load balancer type and an edge service for a requirement.',
            'Plan IP addressing and connectivity that scale with future needs.',
          ],
          questions: questions('awsa-network-performance'),
        },
        {
          // SAA-C03 3.5
          id: 'awsa-data-analytics',
          name: 'Data ingestion, transformation and analytics',
          description:
            'Data pipelines that perform: ingestion patterns and streaming with Amazon Kinesis, data transfer with AWS DataSync and AWS Storage Gateway, transformation with AWS Glue, data lakes with AWS Lake Formation, querying with Amazon Athena, processing with Amazon EMR, data formats, and visualization.',
          objectives: [
            'Design a streaming or batch ingestion architecture from frequency, size and speed.',
            'Build and secure a data lake, and choose how to query it.',
            'Choose a transfer service and a data format for an analytics workload.',
          ],
          questions: questions('awsa-data-analytics'),
        },
      ],
    },
    {
      id: 'awsa-cost-optimized-architectures',
      name: 'Cost-optimized architectures',
      description:
        'Meeting the requirement at the lowest cost: storage, compute, database and network choices, and the tools that show where money goes.',
      skills: [
        {
          // SAA-C03 4.1
          id: 'awsa-storage-cost',
          prerequisites: ['awsa-storage-performance'],
          name: 'Cost-optimized storage',
          description:
            'Storage at the lowest cost that meets the requirement: S3 storage classes and lifecycle management, EBS volume types, backup and archival choices, storage tiering, Requester Pays, hybrid options, the cheapest way to transfer data to AWS, and the cost management tools.',
          objectives: [
            'Select the storage service, tier and lifecycle with the lowest cost for an access pattern.',
            'Choose the most cost-effective backup, archival and data transfer method.',
            'Use Cost Explorer, Budgets, cost allocation tags and the Cost and Usage Report to attribute storage cost.',
          ],
          questions: questions('awsa-storage-cost'),
        },
        {
          // SAA-C03 4.2
          id: 'awsa-compute-cost',
          prerequisites: ['awsa-compute-performance'],
          name: 'Cost-optimized compute',
          description:
            'Compute at the lowest cost: purchasing options (On-Demand, Spot, Reserved Instances, Savings Plans), instance families and sizes, load balancer choice, scaling and hibernation, the cost of AWS Lambda, Amazon EC2 and AWS Fargate, and availability by workload class.',
          objectives: [
            'Combine purchasing options for a workload’s usage pattern and tolerance for interruption.',
            'Select an instance family, size and scaling method that avoids paying for idle capacity.',
            'Decide the availability a production or non-production workload should pay for.',
          ],
          questions: questions('awsa-compute-cost'),
        },
        {
          // SAA-C03 4.3
          id: 'awsa-database-cost',
          prerequisites: ['awsa-database-performance'],
          name: 'Cost-optimized databases',
          description:
            'Databases at the lowest cost: Amazon DynamoDB compared with Amazon RDS, serverless options, capacity planning, backup and retention policies, read replicas and caching, columnar and time-series storage, and migrating schemas and data between engines.',
          objectives: [
            'Determine the most cost-effective database service and capacity mode for a workload.',
            'Design backup and retention policies that meet a requirement without overspending.',
            'Choose a migration approach between locations and engines.',
          ],
          questions: questions('awsa-database-cost'),
        },
        {
          // SAA-C03 4.4
          id: 'awsa-network-cost',
          prerequisites: ['awsa-network-performance'],
          name: 'Cost-optimized networks',
          description:
            'Network designs that minimize cost: NAT gateway placement and alternatives, AWS Direct Connect compared with VPN and the internet, routing that reduces data transfer charges, VPC endpoints, VPC peering and AWS Transit Gateway, content delivery and edge caching, throttling, and bandwidth.',
          objectives: [
            'Configure NAT gateways and VPC endpoints for the lowest cost that meets availability needs.',
            'Route traffic to minimize data transfer charges between Regions, Availability Zones and the internet.',
            'Select connectivity and bandwidth for a hybrid network from cost and performance needs.',
          ],
          questions: questions('awsa-network-cost'),
        },
      ],
    },
  ],
};
