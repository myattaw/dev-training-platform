import type { QuestionSource, TrackSource } from '@pracstack/content-model';
import { monitoringQuestions } from './monitoring';
import { reliabilityQuestions } from './reliability';
import { deploymentQuestions } from './deployment';
import { securityQuestions } from './security';
import { networkingQuestions } from './networking';

const BANK: Readonly<Record<string, readonly QuestionSource[]>> = {
  ...monitoringQuestions,
  ...reliabilityQuestions,
  ...deploymentQuestions,
  ...securityQuestions,
  ...networkingQuestions,
};

const questions = (skillId: string): readonly QuestionSource[] => BANK[skillId] ?? [];

/**
 * AWS Cloud Operations: deploying, operating, monitoring and troubleshooting
 * workloads on AWS. Organized by the five domains of the AWS Certified CloudOps
 * Engineer - Associate exam guide (SOA-C03, formerly SysOps Administrator);
 * each skill's comment names the guide skills it covers
 * (content/src/certifications/aws-soa-c03.ts maps them).
 *
 * Questions are operations scenarios: evidence (a metric, an alarm, a log, an
 * error, a template) in, a configuration or the next step out. Nothing runs
 * against AWS, so keys are reviewed by hand.
 */
export const awsOperationsTrack: TrackSource = {
  id: 'aws-operations',
  name: 'AWS Cloud Operations',
  category: 'cloud',
  description:
    'Operating workloads on AWS: monitoring, logging and alarms, automated remediation, performance tuning, scaling and high availability, backup and disaster recovery, provisioning with images, CloudFormation and the CDK, deployment and automation with Systems Manager, security and compliance operations, and VPC, DNS and content delivery configuration and troubleshooting. Covers every task of the AWS Certified CloudOps Engineer - Associate exam (SOA-C03, formerly SysOps Administrator). Start with AWS Cloud Foundations if the services are new to you.',
  topics: [
    {
      id: 'awso-monitoring',
      name: 'Monitoring, logging, remediation and performance',
      description:
        'Seeing what a workload is doing, being told when it goes wrong, fixing it automatically, and making it faster.',
      skills: [
        {
          // SOA-C03 1.1.1, 1.1.2
          id: 'awso-monitoring-logging',
          name: 'Metrics, logs and the CloudWatch agent',
          description:
            'Collecting metrics and logs with Amazon CloudWatch, AWS CloudTrail and Amazon Managed Service for Prometheus for compute, container, serverless and AI workloads: namespaces, dimensions, resolution and retention, log groups, metric filters and Logs Insights, and installing and configuring the CloudWatch agent on EC2, ECS and EKS.',
          objectives: [
            'Configure metric and log collection for a workload and say which metrics need the agent.',
            'Create a metric filter or a Logs Insights query for a requirement.',
            'Find out why an instance or container is not sending metrics or logs.',
          ],
          questions: questions('awso-monitoring-logging'),
        },
        {
          // SOA-C03 1.1.3, 1.1.4, 1.1.5
          id: 'awso-alarms-dashboards',
          prerequisites: ['awso-monitoring-logging'],
          name: 'Alarms, notifications and dashboards',
          description:
            'CloudWatch alarms: period, evaluation periods, datapoints to alarm, statistics, missing-data treatment, composite alarms, alarm actions that call services directly or through Amazon EventBridge, notifications through Amazon SNS and its access policies, and dashboards shared across accounts and Regions.',
          objectives: [
            'Configure an alarm that fires when and only when a condition holds.',
            'Find out why an alarm did not fire, stays in INSUFFICIENT_DATA or did not notify.',
            'Build and share a dashboard across accounts and Regions.',
          ],
          questions: questions('awso-alarms-dashboards'),
        },
        {
          // SOA-C03 1.2.1, 1.2.2, 1.2.3
          id: 'awso-remediation-automation',
          prerequisites: ['awso-alarms-dashboards'],
          name: 'Automated remediation with EventBridge and Systems Manager',
          description:
            'Analyzing metrics and events to remediate automatically: EventBridge rules, event patterns, targets, input transformation and event bus policies, troubleshooting rules that do not match or deliver, Systems Manager Automation runbooks (predefined and custom), Lambda as a remediation target, and the AI-assisted operations tools the guide names at recognition level.',
          objectives: [
            'Write an event pattern and wire it to a remediation target.',
            'Find out why an EventBridge rule did not run its target.',
            'Choose or write a Systems Manager Automation runbook for a recurring fix.',
          ],
          questions: questions('awso-remediation-automation'),
        },
        {
          // SOA-C03 1.3.1, 1.3.6
          id: 'awso-compute-performance',
          prerequisites: ['awso-monitoring-logging'],
          name: 'Compute performance',
          description:
            'Optimizing compute from evidence: EC2 metrics and what they do not show, AWS Compute Optimizer and Trusted Advisor, instance families and burstable credits, resource tags for analysis, placement groups, enhanced networking, and EC2 storage and network performance settings.',
          objectives: [
            'Read EC2 metrics and choose a change of instance type or size.',
            'Choose a placement group and network setting for a workload.',
            'Use Compute Optimizer and tags to find over- and under-provisioned resources.',
          ],
          questions: questions('awso-compute-performance'),
        },
        {
          // SOA-C03 1.3.2, 1.3.3, 1.3.4, 1.3.5
          id: 'awso-storage-db-performance',
          prerequisites: ['awso-monitoring-logging'],
          name: 'Storage and database performance',
          description:
            'Amazon EBS volume types and their metrics, Amazon S3 performance (multipart upload, Transfer Acceleration, AWS DataSync, lifecycle policies), choosing and tuning shared storage (Amazon EFS, Amazon FSx and S3 file access), and Amazon RDS performance with Performance Insights, alarms, parameter changes and RDS Proxy.',
          objectives: [
            'Read EBS metrics and choose a volume type or setting for performance and cost.',
            'Speed up S3 transfers and choose shared file storage for a workload.',
            'Find an RDS bottleneck with Performance Insights and choose the fix.',
          ],
          questions: questions('awso-storage-db-performance'),
        },
      ],
    },
    {
      id: 'awso-reliability',
      name: 'Reliability and business continuity',
      description:
        'Keeping a workload up as load changes and parts fail, and getting it back when something is lost.',
      skills: [
        {
          // SOA-C03 2.1.1, 2.1.2, 2.1.3
          id: 'awso-scaling',
          name: 'Scaling and caching',
          description:
            'Configuring scaling for compute (EC2 Auto Scaling policies, launch templates, lifecycle hooks, cooldowns and warm-up, scheduled and predictive scaling, Application Auto Scaling for ECS and Lambda concurrency), caching with Amazon CloudFront and Amazon ElastiCache, and scaling managed databases (RDS read replicas and storage autoscaling, Aurora, DynamoDB capacity modes and auto scaling).',
          objectives: [
            'Configure a scaling policy and predict how a group responds to a metric.',
            'Find out why an Auto Scaling group does not scale or keeps replacing instances.',
            'Add caching or database scaling for a stated load pattern.',
          ],
          questions: questions('awso-scaling'),
        },
        {
          // SOA-C03 2.2.1, 2.2.2
          id: 'awso-high-availability',
          prerequisites: ['awso-scaling'],
          name: 'Health checks and fault tolerance',
          description:
            'Elastic Load Balancing health checks and target health, Amazon Route 53 health checks and failover, Multi-AZ deployments for EC2, RDS, Aurora, EFS and ElastiCache, cross-zone load balancing, and troubleshooting unhealthy targets and failed failovers.',
          objectives: [
            'Configure load balancer and Route 53 health checks for a workload.',
            'Find out why targets are unhealthy or traffic did not fail over.',
            'Make a single-instance workload fault tolerant across Availability Zones.',
          ],
          questions: questions('awso-high-availability'),
        },
        {
          // SOA-C03 2.3.1, 2.3.2, 2.3.3
          id: 'awso-backup-restore',
          name: 'Backups, restores and versioning',
          description:
            'Automating snapshots and backups with AWS Backup (plans, vaults, cross-Region and cross-account copies, Vault Lock), Amazon Data Lifecycle Manager, RDS automated backups and point-in-time restore, DynamoDB point-in-time recovery, restoring to meet recovery time and recovery point objectives, and versioning in Amazon S3 and Amazon FSx.',
          objectives: [
            'Automate backups for EC2, EBS, RDS, S3 and DynamoDB with a retention requirement.',
            'Restore a database or volume to a point in time and say what the restore creates.',
            'Use versioning to recover deleted or overwritten data.',
          ],
          questions: questions('awso-backup-restore'),
        },
        {
          // SOA-C03 2.3.4
          id: 'awso-disaster-recovery',
          prerequisites: ['awso-backup-restore', 'awso-high-availability'],
          name: 'Disaster recovery procedures',
          description:
            'Following disaster recovery procedures: recovery time and recovery point objectives, backup and restore, pilot light, warm standby and multi-site active/active, what each costs and how fast it recovers, cross-Region replication of data, and running and testing a failover.',
          objectives: [
            'Match a recovery strategy to stated recovery time and recovery point objectives.',
            'Carry out the steps of a failover for a given strategy.',
            'Say what must already exist in the recovery Region for each strategy.',
          ],
          questions: questions('awso-disaster-recovery'),
        },
      ],
    },
    {
      id: 'awso-deployment',
      name: 'Deployment, provisioning and automation',
      description:
        'Creating resources repeatably, rolling out changes, and automating the work of running them.',
      skills: [
        {
          // SOA-C03 3.1.1, 3.1.4, 3.1.6
          id: 'awso-images-provisioning',
          name: 'Images, shared resources and third-party tools',
          description:
            'Creating and managing AMIs and container images (EC2 Image Builder pipelines, copying and sharing AMIs, encrypted AMIs, Amazon ECR), provisioning and sharing resources across accounts and Regions with AWS Resource Access Manager, and using third-party tools such as Terraform and Git to automate deployment.',
          objectives: [
            'Build, copy and share an AMI or container image, including an encrypted one.',
            'Share a resource across accounts with AWS RAM.',
            'Describe where Terraform and Git fit in automating deployments on AWS.',
          ],
          questions: questions('awso-images-provisioning'),
        },
        {
          // SOA-C03 3.1.2, 3.1.3, 3.1.4
          id: 'awso-cloudformation',
          prerequisites: ['awso-images-provisioning'],
          name: 'CloudFormation, the CDK and deployment errors',
          description:
            'Creating and managing resources with AWS CloudFormation (template sections, parameters, mappings, conditions, outputs and exports, change sets, drift detection, DeletionPolicy and UpdateReplacePolicy, stack policies, nested stacks, StackSets across accounts and Regions) and the AWS CDK, and finding and fixing deployment problems: rollback states, permissions, quota and subnet sizing errors.',
          objectives: [
            'Read a template and predict what a stack update will do.',
            'Find the cause of a failed or rolled-back stack operation and fix it.',
            'Deploy the same stack to many accounts and Regions with StackSets.',
          ],
          questions: questions('awso-cloudformation'),
        },
        {
          // SOA-C03 3.1.5
          id: 'awso-deployment-strategies',
          prerequisites: ['awso-cloudformation'],
          name: 'Deployment strategies',
          description:
            'Implementing deployment strategies and the services that provide them: all at once, rolling, rolling with an additional batch, immutable, blue/green and canary, with Auto Scaling instance refresh, load balancer target groups, Route 53 weighted records, AWS CodeDeploy and Elastic Beanstalk policies, and rolling back.',
          objectives: [
            'Choose a deployment strategy for stated downtime, risk and cost limits.',
            'Configure a rolling or blue/green deployment and its rollback.',
            'Predict capacity and availability during each strategy.',
          ],
          questions: questions('awso-deployment-strategies'),
        },
        {
          // SOA-C03 3.2.1, 3.2.2
          id: 'awso-operations-automation',
          name: 'Operations automation with Systems Manager and events',
          description:
            'Automating operational processes with AWS Systems Manager (managed nodes and their prerequisites, Run Command, Patch Manager, State Manager, Session Manager, Parameter Store, Maintenance Windows, Inventory) and event-driven automation with AWS Lambda, Amazon S3 Event Notifications and Amazon EventBridge schedules and rules.',
          objectives: [
            'Patch, configure and run commands on a fleet with Systems Manager.',
            'Find out why an instance is not a managed node.',
            'Automate a task in response to an event or on a schedule.',
          ],
          questions: questions('awso-operations-automation'),
        },
      ],
    },
    {
      id: 'awso-security',
      name: 'Security and compliance',
      description:
        'Running access control, compliance checks and data protection day to day, and acting on what the security services find.',
      skills: [
        {
          // SOA-C03 4.1.1, 4.1.2
          id: 'awso-iam-access',
          name: 'IAM in operation and access troubleshooting',
          description:
            'Implementing IAM features (password policies, MFA, roles, federation, resource-based policies, policy conditions, permissions boundaries) and troubleshooting and auditing access with AWS CloudTrail, IAM Access Analyzer and the IAM policy simulator, including reading access-denied errors and policy evaluation.',
          objectives: [
            'Implement an access requirement with roles, policies and conditions.',
            'Find out why a request was denied or allowed from policies and an error message.',
            'Audit who did what and which resources are shared outside the account.',
          ],
          questions: questions('awso-iam-access'),
        },
        {
          // SOA-C03 4.1.3, 4.1.4, 4.1.5
          id: 'awso-governance-compliance',
          prerequisites: ['awso-iam-access'],
          name: 'Multi-account governance and compliance monitoring',
          description:
            'Multi-account strategies with AWS Organizations, service control policies, AWS Control Tower and AWS IAM Identity Center; remediating AWS Trusted Advisor security checks; and enforcing compliance with Region and service restrictions, AWS Config rules, remediation actions, aggregators and conformance packs.',
          objectives: [
            'Apply a service control policy and predict its effect on an account.',
            'Detect and remediate noncompliant resources with AWS Config.',
            'Act on Trusted Advisor security findings.',
          ],
          questions: questions('awso-governance-compliance'),
        },
        {
          // SOA-C03 4.2.1, 4.2.2, 4.2.3, 4.2.4
          id: 'awso-data-protection',
          prerequisites: ['awso-iam-access'],
          name: 'Encryption, certificates and secrets',
          description:
            'Implementing a data classification scheme (tags, Amazon Macie), encryption at rest with AWS KMS (key types, key policies and grants, rotation, encrypting EBS, S3 and RDS, sharing encrypted resources) and troubleshooting it, encryption in transit with AWS Certificate Manager, and storing secrets in AWS Secrets Manager and Parameter Store.',
          objectives: [
            'Encrypt existing and new resources at rest and fix a KMS access error.',
            'Issue, attach and renew a certificate for encryption in transit.',
            'Store and rotate a secret and give a workload access to it.',
          ],
          questions: questions('awso-data-protection'),
        },
        {
          // SOA-C03 4.2.5
          id: 'awso-security-findings',
          prerequisites: ['awso-governance-compliance'],
          name: 'Security findings and remediation',
          description:
            'Configuring reports and remediating findings from AWS Security Hub, Amazon GuardDuty, AWS Config and Amazon Inspector (and the AI-assisted security tools the guide names at recognition level): what each service detects, enabling them across an organization, routing findings through EventBridge, and responding to common finding types.',
          objectives: [
            'Say which service detects a given kind of problem.',
            'Route a finding to a notification or an automated remediation.',
            'Choose the response to a common GuardDuty or Inspector finding.',
          ],
          questions: questions('awso-security-findings'),
        },
      ],
    },
    {
      id: 'awso-networking',
      name: 'Networking and content delivery',
      description:
        'Configuring VPCs, private connectivity, DNS and content delivery, and finding out why traffic does not arrive.',
      skills: [
        {
          // SOA-C03 5.1.1, 5.1.2, 5.1.3, 5.1.4
          id: 'awso-vpc-connectivity',
          name: 'VPC configuration, private connectivity and network protection',
          description:
            'Configuring a VPC (subnets, route tables, network ACLs, security groups, NAT gateways, internet and egress-only internet gateways, IPv6), private connectivity (gateway and interface VPC endpoints, AWS PrivateLink, VPC peering), auditing network protection (Route 53 Resolver DNS Firewall, AWS WAF, AWS Shield, AWS Network Firewall), and reducing network cost.',
          objectives: [
            'Configure subnets, routes and filters so that stated traffic flows and no other.',
            'Give private subnets access to AWS services and other VPCs without the internet.',
            'Choose a network protection service and a cheaper network path for a requirement.',
          ],
          questions: questions('awso-vpc-connectivity'),
        },
        {
          // SOA-C03 5.2.1, 5.2.2, 5.2.3
          id: 'awso-dns-content-delivery',
          prerequisites: ['awso-vpc-connectivity'],
          name: 'Route 53, CloudFront and Global Accelerator',
          description:
            'Configuring DNS with Amazon Route 53 (public and private hosted zones, record types and alias records, Resolver endpoints and rules, routing policies, query logging) and distributing content and services with Amazon CloudFront (origins, behaviors, origin access control, certificates) and AWS Global Accelerator.',
          objectives: [
            'Choose and configure a Route 53 routing policy and record.',
            'Resolve names between a VPC and an on-premises network with Route 53 Resolver.',
            'Configure a CloudFront distribution or Global Accelerator for a workload.',
          ],
          questions: questions('awso-dns-content-delivery'),
        },
        {
          // SOA-C03 5.3.1, 5.3.2, 5.3.3, 5.3.4, 5.3.5
          id: 'awso-network-troubleshooting',
          prerequisites: ['awso-vpc-connectivity', 'awso-dns-content-delivery'],
          name: 'Troubleshooting network connectivity',
          description:
            'Finding why traffic fails: VPC configuration including transit gateways and NAT gateways, VPC Reachability Analyzer, reading VPC Flow Logs, load balancer access logs, AWS WAF logs and CloudFront logs, CloudFront caching problems and invalidation, hybrid and private connectivity (Site-to-Site VPN, Client VPN), and CloudWatch network monitoring.',
          objectives: [
            'Read a flow log record and say which rule or route dropped the traffic.',
            'Find and fix a CloudFront caching problem.',
            'Trace a connectivity failure across a transit gateway, NAT gateway or VPN.',
          ],
          questions: questions('awso-network-troubleshooting'),
        },
      ],
    },
  ],
};
