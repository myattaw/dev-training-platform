import type { QuestionSource, TrackSource } from '@pracstack/content-model';
import { billingSupportQuestions } from './billing-support';
import { cloudConceptsQuestions } from './cloud-concepts';
import { securityComplianceQuestions } from './security-compliance';
import { technologyCoreQuestions } from './technology-core';
import { technologyServicesQuestions } from './technology-services';

const BANK: Readonly<Record<string, readonly QuestionSource[]>> = {
  ...cloudConceptsQuestions,
  ...securityComplianceQuestions,
  ...technologyCoreQuestions,
  ...technologyServicesQuestions,
  ...billingSupportQuestions,
};

const questions = (skillId: string): readonly QuestionSource[] => BANK[skillId] ?? [];

/**
 * AWS Cloud Foundations: what the AWS Cloud is, how it is secured, which
 * service does what, and how it is paid for. Written for someone with no cloud
 * background. One skill per task statement of the AWS Certified Cloud
 * Practitioner exam guide (content/src/certifications/aws-clf-c02.ts maps
 * them), but the track is useful on its own as a first cloud course.
 *
 * Questions are original recognition and scenario items; nothing runs against
 * AWS, so every answer key is reviewed by hand.
 */
export const awsFoundationsTrack: TrackSource = {
  id: 'aws-foundations',
  name: 'AWS Cloud Foundations',
  category: 'cloud',
  description:
    'A first course in the AWS Cloud for people with no cloud background: why organizations use the cloud, how security responsibilities are divided, what the core compute, storage, database, network and AI services are for, and how pricing, billing and support work. Covers every task statement of the AWS Certified Cloud Practitioner exam; no AWS account is needed.',
  topics: [
    {
      id: 'awsf-cloud-concepts',
      name: 'Cloud concepts',
      description:
        'Why the cloud exists, how well-designed cloud systems are judged, how organizations move to the cloud, and why it changes what computing costs.',
      skills: [
        {
          id: 'awsf-cloud-benefits',
          name: 'Benefits of the AWS Cloud',
          description:
            'What cloud computing is and the value it offers: on-demand resources, global reach, speed of deployment, high availability, elasticity and agility.',
          objectives: [
            'Explain what cloud computing is and how it differs from running your own data center.',
            'Tell high availability, elasticity, scalability and agility apart, and recognize each in a scenario.',
            'Describe how a global infrastructure gives speed of deployment and global reach.',
          ],
          questions: questions('awsf-cloud-benefits'),
        },
        {
          id: 'awsf-well-architected',
          prerequisites: ['awsf-cloud-benefits'],
          name: 'The Well-Architected Framework',
          description:
            'The six pillars of the AWS Well-Architected Framework (operational excellence, security, reliability, performance efficiency, cost optimization, sustainability) and the design principles behind them.',
          objectives: [
            'Name the six pillars and say what each one is about.',
            'Assign a design decision or a problem to the pillar it belongs to.',
            'Tell apart pillars that are easily confused, such as reliability and performance efficiency.',
          ],
          questions: questions('awsf-well-architected'),
        },
        {
          id: 'awsf-migration-caf',
          prerequisites: ['awsf-cloud-benefits'],
          name: 'Cloud adoption and migration',
          description:
            'The AWS Cloud Adoption Framework (its perspectives and the business outcomes it targets), migration strategies such as rehost, replatform and refactor, and the AWS services and programs that support a migration.',
          objectives: [
            'Describe the six perspectives of the AWS Cloud Adoption Framework and the outcomes it aims for.',
            'Choose a migration strategy (retire, retain, rehost, relocate, repurchase, replatform, refactor) for a workload.',
            'Recognize the services that help discover, plan and carry out a migration.',
          ],
          questions: questions('awsf-migration-caf'),
        },
        {
          id: 'awsf-cloud-economics',
          prerequisites: ['awsf-cloud-benefits'],
          name: 'Cloud economics',
          description:
            'Fixed versus variable costs, what on-premises computing really costs, licensing choices, rightsizing, automation and economies of scale.',
          objectives: [
            'Compare capital expense and fixed costs with operating expense and variable costs.',
            'List the costs of an on-premises environment that a server price does not show.',
            'Explain rightsizing, bring-your-own-license versus included licenses, and economies of scale.',
          ],
          questions: questions('awsf-cloud-economics'),
        },
      ],
    },
    {
      id: 'awsf-security-compliance',
      name: 'Security and compliance',
      description:
        'Who secures what, how access is controlled, which services protect and audit an AWS environment, and where compliance evidence comes from.',
      skills: [
        {
          id: 'awsf-shared-responsibility',
          prerequisites: ['awsf-cloud-benefits'],
          name: 'The shared responsibility model',
          description:
            'Which security tasks belong to AWS, which to the customer, which are shared, and how the line moves between Amazon EC2, Amazon RDS, AWS Lambda and other services.',
          objectives: [
            'State what AWS is responsible for and what the customer is responsible for.',
            'Identify controls that are shared, such as patch management and configuration management.',
            'Say how responsibilities shift between infrastructure, managed and serverless services.',
          ],
          questions: questions('awsf-shared-responsibility'),
        },
        {
          id: 'awsf-security-governance',
          prerequisites: ['awsf-shared-responsibility'],
          name: 'Security, governance and compliance concepts',
          description:
            'Compliance reports in AWS Artifact, encryption in transit and at rest, logging and auditing with Amazon CloudWatch, AWS CloudTrail and AWS Config, and how compliance needs vary by region, industry and service.',
          objectives: [
            'Find AWS compliance reports and agreements, and explain why requirements differ by location and industry.',
            'Distinguish encryption in transit from encryption at rest and name the services involved.',
            'Choose between CloudWatch, CloudTrail and AWS Config for monitoring, API auditing and configuration history.',
          ],
          questions: questions('awsf-security-governance'),
        },
        {
          id: 'awsf-access-management',
          prerequisites: ['awsf-shared-responsibility'],
          name: 'Identity and access management',
          description:
            'IAM users, groups, roles and policies, the root user and how to protect it, least privilege, multi-factor authentication, IAM Identity Center, federation, access keys and where to store credentials.',
          objectives: [
            'Explain users, groups, roles, managed policies and custom policies, and apply least privilege.',
            'List tasks that only the root user can perform and the ways to protect the root user.',
            'Choose an authentication method: MFA, IAM Identity Center, federation or a cross-account role.',
            'Recognize safe handling of access keys, passwords and secrets.',
          ],
          questions: questions('awsf-access-management'),
        },
        {
          id: 'awsf-security-services',
          prerequisites: ['awsf-security-governance'],
          name: 'Security services and resources',
          description:
            'What AWS WAF, AWS Shield, AWS Firewall Manager, Amazon GuardDuty, Amazon Inspector, AWS Security Hub, Amazon Macie and AWS Trusted Advisor do, plus third-party products in AWS Marketplace and where AWS publishes security information.',
          objectives: [
            'Match a security need to the AWS service built for it.',
            'Know that third-party security products are available in AWS Marketplace.',
            'Find AWS security guidance: the Knowledge Center, the Security Center and the Security Blog.',
          ],
          questions: questions('awsf-security-services'),
        },
      ],
    },
    {
      id: 'awsf-technology-core',
      name: 'Core technology',
      description:
        'How AWS is reached and operated, how its global infrastructure is laid out, and the core compute and database services.',
      skills: [
        {
          id: 'awsf-deploying-operating',
          prerequisites: ['awsf-cloud-benefits'],
          name: 'Deploying and operating in the cloud',
          description:
            'The AWS Management Console, the AWS CLI, SDKs and APIs, infrastructure as code with AWS CloudFormation, one-time versus repeatable operations, and the cloud, hybrid and on-premises deployment models.',
          objectives: [
            'Choose between the console, programmatic access and infrastructure as code for a task.',
            'Decide when an operation should be a repeatable, automated process.',
            'Tell cloud, hybrid and on-premises (private cloud) deployment models apart.',
          ],
          questions: questions('awsf-deploying-operating'),
        },
        {
          id: 'awsf-global-infrastructure',
          prerequisites: ['awsf-cloud-benefits'],
          name: 'AWS global infrastructure',
          description:
            'Regions, Availability Zones and edge locations, how they relate, how multiple Availability Zones give high availability, and when to use more than one Region.',
          objectives: [
            'Describe how Regions, Availability Zones and edge locations relate to each other.',
            'Design for high availability with multiple Availability Zones.',
            'Give the reasons for using several Regions: disaster recovery, low latency and data sovereignty.',
          ],
          questions: questions('awsf-global-infrastructure'),
        },
        {
          id: 'awsf-compute',
          prerequisites: ['awsf-global-infrastructure'],
          name: 'Compute services',
          description:
            'Amazon EC2 instance families, containers on Amazon ECS and Amazon EKS, serverless compute with AWS Fargate and AWS Lambda, auto scaling for elasticity, and what load balancers are for.',
          objectives: [
            'Pick an EC2 instance family for a workload.',
            'Choose between virtual machines, containers and serverless compute.',
            'Explain how auto scaling and load balancers give elasticity and availability.',
          ],
          questions: questions('awsf-compute'),
        },
        {
          id: 'awsf-databases',
          prerequisites: ['awsf-compute'],
          name: 'Database services',
          description:
            'Managed databases versus databases on Amazon EC2, relational databases (Amazon RDS, Amazon Aurora), NoSQL (Amazon DynamoDB), in-memory (Amazon ElastiCache), other purpose-built databases, and migration with AWS DMS and AWS SCT.',
          objectives: [
            'Decide between a managed database service and a database installed on EC2.',
            'Match relational, key-value, document, graph, in-memory and data warehouse needs to a service.',
            'Say what AWS DMS and AWS SCT each do in a database migration.',
          ],
          questions: questions('awsf-databases'),
        },
      ],
    },
    {
      id: 'awsf-technology-services',
      name: 'Networking, storage and other services',
      description:
        'Networks and connectivity, storage, AI, machine learning and analytics, and the other service categories a cloud practitioner should recognize.',
      skills: [
        {
          id: 'awsf-networking',
          prerequisites: ['awsf-global-infrastructure'],
          name: 'Network services',
          description:
            'Amazon VPC and its parts (subnets, route tables, internet and NAT gateways), security groups and network ACLs, Amazon Route 53, Amazon CloudFront, and connecting to AWS with AWS VPN and AWS Direct Connect.',
          objectives: [
            'Name the components of a VPC and what each one does.',
            'Compare security groups with network ACLs.',
            'Explain what Route 53 and CloudFront are for.',
            'Choose between AWS VPN and AWS Direct Connect to link a data center to AWS.',
          ],
          questions: questions('awsf-networking'),
        },
        {
          id: 'awsf-storage',
          prerequisites: ['awsf-global-infrastructure'],
          name: 'Storage services',
          description:
            'Object storage in Amazon S3 and its storage classes, block storage (Amazon EBS and instance store), file storage (Amazon EFS and Amazon FSx), AWS Storage Gateway, lifecycle policies and AWS Backup.',
          objectives: [
            'Choose between object, block and file storage for a workload.',
            'Pick an S3 storage class from how often and how quickly data is needed.',
            'Explain lifecycle policies, hybrid storage with Storage Gateway and central backups with AWS Backup.',
          ],
          questions: questions('awsf-storage'),
        },
        {
          id: 'awsf-ai-analytics',
          prerequisites: ['awsf-compute'],
          name: 'AI, machine learning and analytics services',
          description:
            'What the AWS AI and machine learning services do (Amazon SageMaker AI, Amazon Lex, Amazon Polly, Amazon Rekognition and others) and the analytics services (Amazon Athena, Amazon Kinesis, AWS Glue, Amazon Redshift, Amazon Quick and others).',
          objectives: [
            'Match a task such as speech, text, image or chatbot processing to an AI service.',
            'Tell building custom models with SageMaker AI from using a ready-made AI service.',
            'Match querying, streaming, transformation, warehousing and dashboards to an analytics service.',
          ],
          questions: questions('awsf-ai-analytics'),
        },
        {
          id: 'awsf-other-services',
          prerequisites: ['awsf-compute'],
          name: 'Application integration and other services',
          description:
            'Messaging and events (Amazon SQS, Amazon SNS, Amazon EventBridge), business applications (Amazon Connect, Amazon SES), developer tools (AWS CodeBuild, AWS CodePipeline, AWS X-Ray), end-user computing (Amazon WorkSpaces, Amazon AppStream 2.0), AWS Amplify and AWS IoT Core.',
          objectives: [
            'Choose between a queue, a notification topic and an event bus.',
            'Recognize the services for contact centers, email, virtual desktops, web and mobile front ends and IoT devices.',
            'Identify the developer tools that build, deliver and trace applications.',
          ],
          questions: questions('awsf-other-services'),
        },
      ],
    },
    {
      id: 'awsf-billing-support',
      name: 'Billing, pricing and support',
      description:
        'How AWS services are priced, the tools that track and control spending, and where to get help.',
      skills: [
        {
          id: 'awsf-pricing-models',
          prerequisites: ['awsf-compute', 'awsf-storage'],
          name: 'Pricing models',
          description:
            'Compute purchasing options (On-Demand, Reserved Instances, Savings Plans, Spot, Dedicated Hosts, Dedicated Instances, Capacity Reservations), Reserved Instance flexibility and sharing in AWS Organizations, data transfer charges, and storage pricing.',
          objectives: [
            'Choose a compute purchasing option for a workload.',
            'Describe Reserved Instance flexibility and how discounts are shared in an organization.',
            'Explain which data transfers cost money and how storage tiers are priced.',
          ],
          questions: questions('awsf-pricing-models'),
        },
        {
          id: 'awsf-billing-cost-management',
          prerequisites: ['awsf-pricing-models'],
          name: 'Billing, budgets and cost management',
          description:
            'AWS Budgets, AWS Cost Explorer, AWS Pricing Calculator, the AWS Cost and Usage Report, consolidated billing in AWS Organizations and cost allocation tags.',
          objectives: [
            'Choose between Budgets, Cost Explorer, Pricing Calculator and the Cost and Usage Report.',
            'Explain consolidated billing and its benefits.',
            'Use cost allocation tags to attribute spending.',
          ],
          questions: questions('awsf-billing-cost-management'),
        },
        {
          id: 'awsf-support-resources',
          prerequisites: ['awsf-billing-cost-management'],
          name: 'Support plans and technical resources',
          description:
            'AWS Support plans and what each includes, AWS Trusted Advisor, the AWS Health Dashboard, the AWS Partner Network and AWS Marketplace, AWS Professional Services, and official sources such as AWS re:Post, the Knowledge Center and Prescriptive Guidance.',
          objectives: [
            'Choose an AWS Support plan from what a business needs.',
            'Explain what Trusted Advisor and the AWS Health Dashboard report.',
            'Describe the roles of AWS Partners, AWS Marketplace, Professional Services and the Trust and Safety team.',
            'Find official AWS documentation, guidance and community answers.',
          ],
          questions: questions('awsf-support-resources'),
        },
      ],
    },
  ],
};
