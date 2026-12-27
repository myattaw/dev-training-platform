import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from './builders';

/*
 * AWS Cloud Foundations, security and compliance: the shared responsibility
 * model, governance and compliance concepts, identity and access management,
 * and the security services and information sources. Recognition and
 * "choose the service" items; nothing is configured or troubleshot.
 */

const sharedResponsibility: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-shared-responsibility-model-split',
    1,
    'The model has two halves. One is about the infrastructure that runs the services; the other is about what is put on top of it.',
    [
      {
        key: 'of-the-cloud',
        question:
          'In the AWS shared responsibility model, which phrase describes the part that AWS is responsible for?',
        correct: 'Security of the cloud: the infrastructure that runs AWS services',
        wrong: [
          'Security in the cloud: the data and settings inside each account',
          'Security for the cloud: the internet connections of each customer',
          'Security by the cloud: every control, once a workload is migrated',
        ],
        why: 'AWS is responsible for security of the cloud, meaning the hardware, software, networking and facilities that run its services. Security in the cloud is the customer half: data, identities and configuration. The other two phrases are not part of the model, and migrating a workload never hands every control to AWS.',
      },
      {
        key: 'in-the-cloud',
        question:
          'A new customer asks what "security in the cloud" means in the shared responsibility model. Which answer is accurate?',
        correct: 'What the customer must secure: its data, identities and configuration',
        wrong: [
          'What AWS must secure: data centers, hardware and the global network',
          'What an AWS Partner must secure after a customer signs a contract',
          'What is secured automatically, with no action from AWS or the customer',
        ],
        why: 'Security in the cloud is the customer side: the content stored in AWS, who may access it, and how each service is configured. Data centers, hardware and the global network are security of the cloud, which is the AWS side. Partners can help, but responsibility stays with the customer, and nothing is secured with no one acting.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-shared-responsibility-aws-duties',
    2,
    'Ask whether a customer could physically or technically do the task at all. If only the provider can reach it, it belongs to the provider.',
    [
      {
        key: 'facilities-hosts',
        question:
          'Which tasks are the responsibility of AWS under the shared responsibility model?',
        right: [
          'Controlling physical access to the data centers',
          'Maintaining the virtualization layer that separates customers on shared hosts',
        ],
        wrong: [
          'Deciding which IAM users may read an Amazon S3 bucket',
          'Installing security updates on the operating system of an EC2 instance',
          'Choosing whether an Amazon EBS volume is encrypted',
        ],
        why: 'AWS operates the facilities and the host layer, including the hypervisor that isolates one customer from another. Access permissions, the guest operating system of an EC2 instance and the choice to encrypt a volume are all settings inside the account, which the customer controls and is therefore responsible for.',
      },
      {
        key: 'hardware-network',
        question:
          'A risk officer lists security tasks for a workload on AWS. Which of them can be assigned to AWS?',
        right: [
          'Destroying storage devices securely when they reach the end of their life',
          'Protecting the network that links Availability Zones and Regions',
        ],
        wrong: [
          'Classifying which of the stored records are confidential',
          'Removing the access of an employee who leaves the company',
          'Restricting the inbound ports in a security group',
        ],
        why: 'Hardware lifecycle and the global network are infrastructure that only AWS can touch, so AWS secures them. Classifying data, removing a former employee’s access and setting security group rules are decisions about the customer’s own content, identities and configuration, which stay with the customer for every service.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-shared-responsibility-customer-duties',
    2,
    'Who had the ability to choose that setting? Responsibility follows control.',
    [
      {
        key: 'public-bucket',
        question:
          'A marketing team changes an Amazon S3 bucket so that anyone on the internet can read it, and a customer list is downloaded by strangers. Under the shared responsibility model, who was responsible for preventing this?',
        correct: 'The customer, because bucket permissions are configuration it controls',
        wrong: [
          'AWS, because Amazon S3 is a managed service that AWS operates',
          'AWS, because it is responsible for all data stored in its data centers',
          'Nobody, because objects in Amazon S3 are always public by design',
        ],
        why: 'AWS runs the S3 infrastructure, but who may read a bucket is a setting the customer controls, so the customer is responsible for it. Managed does not mean AWS decides access to customer content, and AWS does not take responsibility for the data itself. Buckets are private unless the customer changes that.',
      },
      {
        key: 'stolen-password',
        question:
          'An administrator reuses a weak password for an IAM user and has no multi-factor authentication. An attacker signs in and deletes resources. Which part of the shared responsibility model failed?',
        correct: 'The customer part: managing identities and credentials in the account',
        wrong: [
          'The AWS part: protecting the sign-in pages of the AWS Management Console',
          'The AWS part: monitoring each customer account and blocking misuse',
          'The shared part: AWS and the customer jointly own every IAM password',
        ],
        why: 'Creating identities, choosing strong credentials and enabling MFA are customer tasks. AWS secures the sign-in service itself, which worked as designed here, and it does not police how a customer uses valid credentials. IAM passwords are not a jointly owned control: the customer sets and protects them.',
      },
      {
        key: 'data-encryption-choice',
        difficulty: 3,
        question:
          'A company stores medical images in Amazon S3. Its auditor asks who decides whether client-side encryption is applied to those images before upload. What is the correct answer?',
        correct: 'The company, because protecting its own data is a customer responsibility',
        wrong: [
          'AWS, because encryption is part of securing the storage hardware',
          'AWS, because health data is automatically handled under special rules',
          'The auditor, because compliance staff own all encryption decisions',
        ],
        why: 'The customer owns its data and decides how it is protected, including whether it is encrypted before it leaves the customer’s systems. AWS provides encryption features and secures the hardware, but it does not look at what the content is or apply industry rules to it. An auditor checks decisions; it does not make them.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-shared-responsibility-shared-controls',
    3,
    'A shared control is one that both parties perform, each for the layer it runs.',
    [
      {
        key: 'patching-split',
        question:
          'Patch management is called a shared control. For a workload on Amazon EC2, how is it divided?',
        correct:
          'AWS patches the underlying infrastructure; the customer patches the guest operating system and applications',
        wrong: [
          'AWS patches the guest operating system; the customer patches only its applications',
          'The customer patches the hosts and hypervisor; AWS patches the guest operating system',
          'AWS and the customer take turns patching the same guest operating system each month',
        ],
        why: 'A shared control applies to both parties, each in its own layer. AWS fixes flaws in the hosts, hypervisor and network equipment. On EC2 the customer has full control of the guest operating system and everything installed on it, so patching those is the customer’s work. Nobody alternates on the same layer.',
      },
      {
        key: 'training',
        question:
          'Awareness and training is listed as a shared control. What does that mean in practice?',
        correct: 'AWS trains AWS employees, and the customer trains its own employees',
        wrong: [
          'AWS trains the employees of every customer as part of each account',
          'The customer must train AWS data center staff who handle its hardware',
          'Training is optional for customers because AWS staff are already trained',
        ],
        why: 'Each organization is responsible for the security awareness of its own people. AWS trains its staff; the customer trains the people who operate the customer’s account. AWS offers optional courses, but it does not take over a customer’s duty, and a customer has no role in training AWS staff.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-shared-responsibility-control-types',
    3,
    'Sort each control: only AWS can do it, only the customer can do it, or each does it for its own layer.',
    [
      {
        key: 'which-are-shared',
        question:
          'Which controls does the shared responsibility model describe as shared between AWS and the customer?',
        right: ['Patch management', 'Configuration management', 'Awareness and training'],
        wrong: [
          'Physical security of data centers',
          'Classification of customer data',
          'Environmental controls such as cooling and power',
        ],
        why: 'Patching, configuration and training are done by both parties, each for what it runs: AWS for its infrastructure and staff, the customer for its operating systems, applications and staff. Physical and environmental controls are fully inherited from AWS, and classifying customer data is something only the customer can do.',
      },
      {
        key: 'configuration-split',
        question:
          'Which statements about configuration management as a shared control are correct?',
        right: [
          'AWS maintains the configuration of its infrastructure devices',
          'The customer configures its own guest operating systems, databases and applications',
        ],
        wrong: [
          'AWS reviews and corrects the security group rules that customers write',
          'The customer configures the hypervisors that host its EC2 instances',
          'Configuration is inherited entirely from AWS, like physical security',
        ],
        why: 'Configuration management is shared by layer: AWS configures the equipment that makes up the cloud, and the customer configures what it runs on top. AWS does not review a customer’s security group rules, customers have no access to the hypervisors, and configuration is not an inherited control in the way physical security is.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-shared-responsibility-ec2',
    2,
    'Amazon EC2 gives the customer a whole virtual machine. Everything from the operating system upward is inside it.',
    [
      {
        key: 'guest-os',
        question:
          'A company runs a web server on an Amazon EC2 instance. A critical flaw is announced in the Linux distribution installed on it. Who must apply the fix?',
        correct: 'The company, because it manages the guest operating system of the instance',
        wrong: [
          'AWS, because it manages every operating system that runs in its data centers',
          'AWS, but only after the company opens a case with AWS Support',
          'The Linux vendor, which installs fixes on EC2 instances directly',
        ],
        why: 'On EC2 the customer controls the guest operating system, so the customer applies its security updates. AWS patches the hosts and the hypervisor underneath, not the software inside an instance, and a support case does not change that. Vendors publish fixes; they have no access to install them.',
      },
      {
        key: 'instance-firewall',
        difficulty: 3,
        question:
          'An EC2 instance that hosts an internal tool can be reached on its remote administration port from any address on the internet. Which statement about responsibility is correct?',
        correct:
          'The customer must restrict it, because security group rules are its configuration',
        wrong: [
          'AWS must restrict it, because network security belongs to security of the cloud',
          'AWS must restrict it, because it owns the firewall hardware in the data center',
          'Neither must act, because EC2 instances cannot be reached from the internet',
        ],
        why: 'AWS secures its own network infrastructure, but the firewall rules around a customer’s instance are written by the customer in security groups and network ACLs. Leaving an administration port open to the world is a customer configuration choice. Instances can be reachable from the internet when the customer sets them up that way.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-shared-responsibility-rds',
    3,
    'With a managed database, think about which layers the customer can no longer log in to.',
    [
      {
        key: 'aws-takes-over',
        question:
          'A company uses Amazon RDS for its order database instead of installing a database on a virtual machine. Which task does AWS perform for the company as a result?',
        correct: 'Patching the operating system of the database host',
        wrong: [
          'Deciding which application users may query the tables',
          'Choosing which network addresses may connect to the database',
          'Removing personal data that the company no longer needs',
        ],
        why: 'Amazon RDS is a managed service: AWS operates the host, its operating system and the installation of database software. The customer still manages the database user accounts, the network access rules and the data itself, because those depend on the customer’s own business and cannot be decided by AWS.',
      },
      {
        key: 'customer-keeps',
        question:
          'A team assumes that because Amazon RDS is managed, AWS handles all database security. Which task remains with the team?',
        correct: 'Managing database user accounts and their permissions',
        wrong: [
          'Replacing failed disks in the database server',
          'Applying operating system updates to the database host',
          'Securing the building where the database hardware runs',
        ],
        why: 'A managed service moves the lower layers to AWS: hardware, the host operating system and the facility. Access to the data never moves. The team still creates database users, grants permissions, controls network access and decides on encryption, exactly because only the team knows who should see the data.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-shared-responsibility-lambda',
    3,
    'In a serverless service there is no server for the customer to manage. What is left that the customer wrote or decided?',
    [
      {
        key: 'customer-part',
        question:
          'A developer deploys a function to AWS Lambda. Which item is the developer’s organization responsible for securing?',
        correct: 'The function code and the permissions granted to the function',
        wrong: [
          'The operating system of the servers that run the function',
          'The physical hosts on which the function is placed',
          'The network equipment between Availability Zones',
        ],
        why: 'With Lambda, AWS manages the servers, their operating systems and the platform. The customer supplies the code, including any libraries packaged with it, and decides what the function is allowed to access through IAM. Those are the parts the customer creates, so they are the parts it must secure.',
      },
      {
        key: 'aws-part',
        question:
          'A security reviewer asks who keeps the operating system patched on the machines that execute a company’s AWS Lambda functions. What is the answer?',
        correct: 'AWS, because Lambda is serverless and AWS manages the execution environment',
        wrong: [
          'The company, because it owns every server that runs its code',
          'The company, through a patch schedule it must configure for Lambda',
          'Nobody, because serverless functions do not run on an operating system',
        ],
        why: 'Serverless means the customer does not manage servers, not that servers do not exist. Lambda functions run on machines with an operating system, and AWS patches and operates them. The company never has access to those machines and sets no patch schedule; its duties are its code, permissions and data.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-shared-responsibility-service-shift',
    4,
    'Place the services on a line from "customer manages most" to "AWS manages most", then see which layer changes hands.',
    [
      {
        key: 'ec2-to-rds',
        question:
          'A team moves a database it installed itself on Amazon EC2 to Amazon RDS. Which responsibility passes from the team to AWS because of this move?',
        correct: 'Installing updates to the database software and its operating system',
        wrong: [
          'Deciding which staff members may read customer records',
          'Deciding whether the stored data must be encrypted',
          'Limiting which networks are allowed to reach the database',
        ],
        why: 'On EC2 the team ran the operating system and the database software, so it patched both. On RDS, AWS operates those layers. Who may read the records, whether the data is encrypted and which networks may connect are decisions about the customer’s data and access, and they stay with the customer on any service.',
      },
      {
        key: 'always-customer',
        question:
          'A company uses Amazon EC2, Amazon RDS and AWS Lambda. Which security responsibility belongs to the company for all three services?',
        correct: 'Controlling who has permission to use the resources and the data',
        wrong: [
          'Patching the operating system that each service runs on',
          'Installing updates to the database engine or language runtime',
          'Replacing hardware when a component of a host fails',
        ],
        why: 'The amount of infrastructure the customer manages shrinks from EC2 to RDS to Lambda, but data and access management never transfer. The company patches the operating system only on EC2, AWS installs engine and managed runtime updates on RDS and Lambda, and hardware is always the responsibility of AWS.',
      },
      {
        key: 'most-customer-work',
        difficulty: 3,
        question:
          'With which of these services does the customer carry the largest share of the security responsibilities?',
        correct: 'Amazon EC2',
        wrong: ['AWS Lambda', 'Amazon RDS', 'Amazon S3'],
        why: 'EC2 is an infrastructure service: the customer secures the guest operating system, installed software and network rules as well as its data. With Lambda, RDS and S3, AWS operates the operating system and platform, and the customer is left with code, data, access and configuration.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-shared-responsibility-incident-attribution',
    4,
    'List each cause of the incident separately, then ask for each one who was able to prevent it.',
    [
      {
        key: 'rds-open-network',
        question:
          'A company’s Amazon RDS database is breached. The database software was fully up to date, but the database accepted connections from any internet address and its main account had a simple password. Which statement about responsibility is accurate?',
        correct: 'The customer: network access and database credentials remain its tasks on RDS',
        wrong: [
          'AWS: a managed database service includes deciding who may connect to it',
          'AWS: by patching the database software it answers for breaches of the database',
          'Shared: AWS and the customer write the network rules of a database together',
        ],
        why: 'On Amazon RDS, AWS operates the host and installs database software updates, and that part worked. Which networks may connect and how strong the database credentials are stay with the customer. Managed does not extend to access decisions, patching one layer does not make AWS answerable for another, and network rules are not written jointly.',
      },
      {
        key: 'lambda-library',
        difficulty: 5,
        question:
          'An AWS Lambda function uses a language runtime that AWS manages and keeps updated. The function’s deployment package includes an outdated third-party library, and its role allows deleting every table in the account. An attacker exploits the library and deletes data. Which statement assigns responsibility correctly?',
        correct: 'The customer, for both the bundled library and the excessive permissions',
        wrong: [
          'AWS for the library, as part of the runtime; the customer for the permissions',
          'The customer for the library; AWS for the permissions, as IAM is its service',
          'AWS, for both the bundled library and the permissions, as Lambda is serverless',
        ],
        why: 'AWS maintains the Lambda platform and the managed runtime, but a library that the customer packages with its code is part of the code, so keeping it current is customer work. The permissions on the role are customer configuration: AWS provides IAM but does not choose what a function may do. Serverless removes server management, not these two duties.',
      },
      {
        key: 'two-causes',
        difficulty: 5,
        question:
          'An investigation finds two causes of a data leak: an employee of the customer, who never had security training, gave away a password, and the guest operating system of an Amazon EC2 instance lacked a year of updates. The customer argues that patching and training are shared controls, so AWS shares the fault. Which reply is accurate?',
        correct:
          'Neither was for AWS to do: in a shared control each party covers its own layer and staff',
        wrong: [
          'Only the patching was for AWS to do, since patch management is a shared control',
          'Only the training was for AWS to do, since AWS runs the training for cloud users',
          'Both were partly for AWS to do, since shared controls split each task in half',
        ],
        why: 'A shared control is a category both parties perform separately. AWS patches its infrastructure and trains AWS employees; the customer patches the guest operating systems it controls and trains its own people. Both failures were in the customer’s part. No option that gives AWS a share of the customer’s instance or the customer’s staff matches the model.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-shared-responsibility-service-choice',
    4,
    'A constraint about what the customer must control, or cannot manage, decides how much of the stack it should take on.',
    [
      {
        key: 'no-patching-staff',
        question:
          'A two-person company needs a relational database and has nobody who can maintain an operating system. It wants the option where AWS takes on the most security work below the data. Which option fits best?',
        correct: 'Amazon RDS, where AWS maintains the host and the database software',
        wrong: [
          'A database on Amazon EC2, where AWS maintains the guest operating system',
          'A database on an EC2 Dedicated Host, where AWS maintains everything on the host',
          'A database on a larger EC2 instance, where bigger sizes include maintenance',
        ],
        why: 'With Amazon RDS the operating system and database software are operated by AWS, which matches a company with no one to patch them. On EC2 in any form, including Dedicated Hosts and larger sizes, the customer installs and updates the guest operating system and the database; dedicated hardware and instance size change nothing about that division.',
      },
      {
        key: 'kernel-agent',
        difficulty: 5,
        question:
          'A regulator requires an insurer to install a monitoring agent inside the operating system that runs its claims application. Apart from that, the insurer wants AWS to manage as much as possible. Which choice meets the requirement, and what does the insurer accept with it?',
        correct: 'Amazon EC2, accepting that it must patch the guest operating system itself',
        wrong: [
          'AWS Lambda, accepting that it must patch the function’s operating system itself',
          'Amazon EC2, expecting AWS to patch the guest operating system around the agent',
          'AWS Lambda, expecting AWS to install the agent in the operating system it manages',
        ],
        why: 'Installing software inside the operating system requires control of that operating system, which only Amazon EC2 gives; with that control comes the duty to patch it. On Lambda the customer has no access to the operating system, so it can neither install an agent there nor patch it, and AWS does not install customer software. On EC2, AWS never patches the guest system.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-shared-responsibility-mixed-architecture',
    4,
    'Take the services one at a time and decide where the line runs for each before judging the options.',
    [
      {
        key: 'patching-two-tiers',
        question:
          'A retailer runs its web tier on Amazon EC2 instances and its database on Amazon RDS. Which patching tasks belong to the retailer?',
        right: [
          'Operating system updates on the EC2 web servers',
          'Updates to the web application’s own code and libraries',
        ],
        wrong: [
          'Operating system updates on the RDS database hosts',
          'Firmware updates on the physical host machines',
          'Updates to the hypervisor under the EC2 instances',
        ],
        why: 'The retailer controls the guest operating system of its EC2 instances and the application it deploys, so it patches both. The hosts behind RDS are operated by AWS, as are the physical machines and the hypervisor everywhere. The same company therefore has different patching duties for its two tiers.',
      },
      {
        key: 'own-evidence',
        question:
          'A photo-sharing company uses AWS Lambda for its code, Amazon S3 for images and Amazon RDS for account data. An auditor asks which controls the company must demonstrate itself, because they are not on the AWS side of the model. Which are they?',
        right: [
          'Who is permitted to read the objects in the S3 buckets',
          'Which database users exist and what each may query',
        ],
        wrong: [
          'How the operating system under the Lambda functions is patched',
          'How retired storage hardware is destroyed',
          'How the buildings that house the RDS hosts are guarded',
        ],
        why: 'Access to data is a customer responsibility on every service, so bucket permissions and database users are for the company to demonstrate. The operating system under Lambda, the disposal of hardware and the physical protection of facilities are operated by AWS, and the company inherits those controls instead of performing them.',
      },
    ],
  ),
];

const securityGovernance: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-security-governance-artifact',
    2,
    'The need is a document about AWS itself, written by an independent auditor or offered as an agreement. Where does AWS publish those?',
    [
      {
        key: 'audit-report',
        difficulty: 1,
        question:
          'An external auditor asks a company for the SOC 2 report that covers the AWS infrastructure the company uses. Where can the company download it?',
        correct: 'AWS Artifact',
        wrong: ['AWS Config', 'AWS CloudTrail', 'AWS Audit Manager'],
        why: 'AWS Artifact is the self-service portal for AWS compliance reports, such as SOC and ISO reports written by independent auditors. AWS Config records the customer’s resource configurations, CloudTrail records account activity, and Audit Manager helps a customer collect evidence about its own use of AWS; none of them holds the reports about AWS.',
      },
      {
        key: 'agreement',
        question:
          'A clinic must have a Business Associate Addendum in place with AWS before it stores patient data. Which service lets the clinic review and accept that agreement?',
        correct: 'AWS Artifact',
        wrong: ['AWS Organizations', 'AWS Marketplace', 'AWS Trusted Advisor'],
        why: 'Besides audit reports, AWS Artifact offers agreements that a customer can review, accept and track for an account or an organization. AWS Organizations groups accounts, AWS Marketplace sells software, and Trusted Advisor checks an account against best practices; none of them is where legal agreements with AWS are accepted.',
      },
      {
        key: 'what-report-proves',
        difficulty: 3,
        question:
          'A company downloads an AWS audit report from AWS Artifact and gives it to its regulator. What does the report show?',
        correct: 'That AWS controls for its infrastructure were assessed by an auditor',
        wrong: [
          'That the applications the company built on AWS are compliant',
          'That the company’s IAM users and passwords were reviewed',
          'That AWS has taken over the company’s compliance duties',
        ],
        why: 'Compliance is shared like security. An AWS report is evidence for the AWS half: facilities, hardware and the operation of services. The company must still show that its own applications, access management and data handling meet the requirement. No report transfers the customer’s obligations to AWS.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-governance-compliance-variation',
    2,
    'Compliance rules come from where the data and the people are, from the industry, and from which services are used.',
    [
      {
        key: 'location',
        question:
          'A law requires an insurer to keep policyholder records inside one country. AWS has a Region in that country. How does the insurer meet the requirement?',
        correct: 'It stores the records in that Region; AWS does not move content out of it',
        wrong: [
          'It asks AWS Support to label the account so data is relocated for it',
          'It cannot, because AWS spreads all stored content across the world',
          'It needs no action, because AWS reads the law and places data to match',
        ],
        why: 'The customer chooses the Region where its content is stored, and AWS does not move that content to another Region unless the customer does so. Meeting a data residency law is therefore a customer decision. AWS does not relocate data on request through a label, does not spread content worldwide, and does not apply laws on a customer’s behalf.',
      },
      {
        key: 'industry',
        question:
          'An online shop starts to accept card payments on its website, which runs on AWS. Which standard applies to the shop specifically because it handles payment card data?',
        correct: 'PCI DSS',
        wrong: ['HIPAA', 'FedRAMP', 'SOC 1'],
        why: 'PCI DSS is the payment card industry’s security standard and applies to anyone who stores, processes or transmits card data. HIPAA concerns health information in the United States, FedRAMP concerns cloud services used by United States federal agencies, and SOC 1 is a report on controls relevant to financial reporting.',
      },
      {
        key: 'services-in-scope',
        difficulty: 3,
        question:
          'A hospital plans to process patient data with an AWS service that was launched recently. What should it check first from a compliance point of view?',
        correct: 'Whether that service is in scope for the compliance program it needs',
        wrong: [
          'Nothing, because every AWS service is covered by every program',
          'Whether the service is listed for sale in AWS Marketplace',
          'Whether the service has a check in AWS Trusted Advisor',
        ],
        why: 'Compliance coverage differs from service to service: AWS publishes which services are in scope for each program, and a new service may not be included yet. Assuming blanket coverage is the mistake to avoid. AWS Marketplace listings and Trusted Advisor checks say nothing about whether a service has been assessed.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-governance-encryption-states',
    2,
    'Is the data moving between two systems, or sitting in storage? Each state has its own protection.',
    [
      {
        key: 'in-transit',
        difficulty: 1,
        question:
          'A company wants to stop anyone who intercepts network traffic between visitors and its website from reading the passwords they type. Which protection addresses this risk?',
        correct: 'Encryption in transit, by serving the site over HTTPS (TLS)',
        wrong: [
          'Encryption at rest, by encrypting the web server’s disk',
          'Multi-factor authentication for the website administrators',
          'A longer minimum password length for visitors',
        ],
        why: 'Data moving over a network is protected by encryption in transit; TLS, seen as HTTPS, encrypts the connection so intercepted traffic is unreadable. Encrypting a disk protects stored data only. MFA and longer passwords make accounts harder to break into but do nothing about traffic being read on the way.',
      },
      {
        key: 'at-rest',
        question:
          'A policy says that archived payroll files must be unreadable to anyone who obtains the stored copies without authorization. Which protection does the policy describe?',
        correct: 'Encryption at rest, applied to the stored files',
        wrong: [
          'Encryption in transit, applied to the upload connection',
          'A TLS certificate installed on the payroll website',
          'A network firewall in front of the payroll system',
        ],
        why: 'Stored data is protected by encryption at rest: the files are kept in encrypted form and can be read only with access to the key. Encryption in transit and TLS certificates protect data while it travels, and a firewall limits network connections; none of them makes a stored copy unreadable.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-governance-encryption-services',
    2,
    'Three services, three jobs: managing encryption keys, issuing certificates for connections, and dedicated key hardware.',
    [
      {
        key: 'kms',
        question:
          'A company wants to create encryption keys, control which identities may use them, and have AWS storage services use those keys to encrypt data. Which service is built for this?',
        correct: 'AWS Key Management Service (AWS KMS)',
        wrong: ['AWS Certificate Manager (ACM)', 'AWS Artifact', 'Amazon Inspector'],
        why: 'AWS KMS creates and manages encryption keys and is integrated with many AWS services that encrypt data at rest. ACM provides TLS certificates for connections rather than keys for stored data, AWS Artifact holds compliance documents, and Amazon Inspector scans for software vulnerabilities.',
      },
      {
        key: 'acm',
        question:
          'A team needs a public TLS certificate so that its load balancer can serve a website over HTTPS, and it wants renewals handled for it. Which service should it use?',
        correct: 'AWS Certificate Manager (ACM)',
        wrong: ['AWS Key Management Service (AWS KMS)', 'AWS CloudHSM', 'AWS Secrets Manager'],
        why: 'ACM provisions and renews TLS certificates for use with integrated services such as load balancers, which is what encryption in transit for a website needs. AWS KMS manages keys mostly used to encrypt stored data, CloudHSM provides dedicated key hardware, and Secrets Manager stores secrets such as database passwords.',
      },
      {
        key: 'cloudhsm',
        difficulty: 3,
        question:
          'A bank’s regulator requires that its encryption keys are kept in dedicated, single-tenant hardware security modules that the bank itself controls. Which AWS service matches this requirement?',
        correct: 'AWS CloudHSM',
        wrong: [
          'AWS Key Management Service (AWS KMS)',
          'AWS Certificate Manager (ACM)',
          'AWS Systems Manager Parameter Store',
        ],
        why: 'AWS CloudHSM gives a customer hardware security modules dedicated to it, where the customer manages its own keys. AWS KMS is the usual choice for key management but is a managed, multi-tenant service. ACM issues certificates, and Parameter Store holds configuration values and secrets, not keys in dedicated hardware.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-governance-monitor-audit',
    2,
    'Decide what the question is really asking: how is it performing, who did what, or how was it set up?',
    [
      {
        key: 'who-did-it',
        question:
          'A production database was deleted on Tuesday night. The security team needs to know which identity made the request and from which IP address. Which service records this?',
        correct: 'AWS CloudTrail',
        wrong: ['Amazon CloudWatch', 'AWS Config', 'AWS Artifact'],
        why: 'CloudTrail records the API calls made in an account: who made each request, when, from where and against what. CloudWatch shows metrics and logs about how resources behave, AWS Config shows how resources were configured over time, and AWS Artifact holds AWS compliance documents.',
      },
      {
        key: 'configuration-history',
        difficulty: 4,
        question:
          'A compliance officer wants a continuous record of how each resource is configured, and an automatic flag whenever a storage volume is created without encryption. Which service provides both?',
        correct: 'AWS Config',
        wrong: ['AWS CloudTrail', 'Amazon CloudWatch', 'Amazon GuardDuty'],
        why: 'AWS Config records resource configurations and their changes, and its rules evaluate whether resources match the settings a company requires. CloudTrail records the API calls behind changes but does not judge configurations, CloudWatch monitors performance and logs, and GuardDuty detects threats rather than configuration drift.',
      },
      {
        key: 'performance-alarm',
        question:
          'An operations team wants a notification when the average CPU use of its web servers stays above 80 percent for ten minutes. Which service should it use?',
        correct: 'Amazon CloudWatch',
        wrong: ['AWS CloudTrail', 'AWS Config', 'AWS Trusted Advisor'],
        why: 'CloudWatch collects metrics such as CPU use and can raise an alarm when a metric crosses a threshold. CloudTrail audits API activity, AWS Config tracks how resources are configured, and Trusted Advisor gives periodic best-practice recommendations; none of them watches a live performance metric and alerts on it.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-security-governance-log-sources',
    3,
    'For each statement, ask what kind of record the service really produces: API activity, network traffic, application output, or none.',
    [
      {
        key: 'what-is-captured',
        question:
          'A security team is listing where security-relevant logs come from in AWS. Which statements are correct?',
        right: [
          'AWS CloudTrail records API calls made in the account, including console sign-ins',
          'VPC Flow Logs capture information about network traffic in a VPC',
        ],
        wrong: [
          'AWS Artifact stores the API activity log of each customer account',
          'AWS Shield records every API call made by the IAM users of an account',
          'AWS Certificate Manager captures the network traffic it encrypts',
        ],
        why: 'CloudTrail is the record of API activity, and VPC Flow Logs describe the traffic going to and from network interfaces. AWS Artifact holds compliance documents about AWS, Shield protects against DDoS attacks, and ACM issues certificates; none of those three is a log of the customer’s account activity or traffic.',
      },
      {
        key: 'where-stored',
        question:
          'A company must keep its audit logs for seven years and wants its applications’ log output in one searchable place. Which statements are correct?',
        right: [
          'A CloudTrail trail can deliver log files to an Amazon S3 bucket for long-term storage',
          'Applications and AWS services can send their logs to Amazon CloudWatch Logs',
        ],
        wrong: [
          'CloudTrail event history keeps every event permanently with no setup',
          'AWS Config stores the log files that applications write on EC2 instances',
          'AWS Artifact archives the CloudTrail logs of customer accounts',
        ],
        why: 'CloudTrail event history covers only the most recent 90 days of management events, so long retention needs a trail that writes to S3. CloudWatch Logs is the central store for application and service logs. AWS Config records resource configurations, not application logs, and AWS Artifact holds reports about AWS.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-governance-access-reports',
    3,
    'One report is an inventory of users and the state of their credentials; the other analyzes who outside can reach resources.',
    [
      {
        key: 'credential-report',
        question:
          'An auditor wants a single downloadable file that lists every IAM user in an account with the status of their password, access keys and MFA device. What should the administrator generate?',
        correct: 'An IAM credential report',
        wrong: [
          'An IAM Access Analyzer finding',
          'An AWS Artifact report',
          'A CloudWatch metric dashboard',
        ],
        why: 'The IAM credential report lists all users in the account and the state of their credentials, such as when a password or key was last used or rotated and whether MFA is enabled. Access Analyzer reports on resource access rather than credential status, AWS Artifact holds reports about AWS, and CloudWatch dashboards show metrics.',
      },
      {
        key: 'access-analyzer',
        question:
          'A security lead wants to find out which S3 buckets and IAM roles in the company’s accounts can be accessed by identities outside the company. Which feature answers this?',
        correct: 'IAM Access Analyzer',
        wrong: ['An IAM credential report', 'An IAM password policy', 'Amazon CloudWatch Logs'],
        why: 'IAM Access Analyzer examines resource policies and reports resources that are shared with an external account or the public. A credential report covers users and the state of their credentials, a password policy sets rules for IAM user passwords, and CloudWatch Logs stores log data without analyzing policies.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-security-governance-cloud-security-benefits',
    2,
    'A real benefit is something the customer gains without giving up its own duties. Be suspicious of any option where responsibility simply disappears.',
    [
      {
        key: 'encryption-inherited',
        question:
          'A manager asks how security can be better in the AWS Cloud than in the company’s own server room. Which statements are genuine benefits?',
        right: [
          'Data can be encrypted with managed services instead of self-built key systems',
          'The company inherits the physical security of AWS data centers',
        ],
        wrong: [
          'AWS becomes responsible for flaws in the company’s application code',
          'The company no longer needs to manage who can access its data',
          'AWS certifications make the company’s own applications compliant',
        ],
        why: 'Encryption features and the physical protection of facilities come with the platform, which a small server room rarely matches. The other statements describe responsibility vanishing, which never happens: the company still owns its code, its access management and the compliance of what it builds.',
      },
      {
        key: 'visibility-automation',
        question:
          'Which statements describe security advantages that a company gains by running workloads on AWS?',
        right: [
          'Activity in the account can be recorded automatically for later audit',
          'Security checks can be automated instead of carried out by hand',
        ],
        wrong: [
          'Every resource is safe by default, however the company configures it',
          'Security incidents become impossible once data is in the cloud',
          'The company can stop training its staff in security practices',
        ],
        why: 'Every action in AWS goes through an API, so it can be logged and checked by software, which gives visibility and automation that are hard to achieve on premises. Misconfiguration can still expose resources, incidents remain possible, and staff training is a shared control the company keeps.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-governance-organization-controls',
    3,
    'Both services are about many accounts. One groups accounts and applies central policies; the other sets up a whole governed environment using it.',
    [
      {
        key: 'organizations',
        question:
          'A company with 30 AWS accounts wants one central rule that stops every account from using Regions outside Europe, whatever permissions exist inside an account. Which service provides this?',
        correct: 'AWS Organizations, using a service control policy',
        wrong: [
          'AWS Config, using a configuration recorder',
          'AWS Artifact, using an agreement',
          'Amazon CloudWatch, using an alarm',
        ],
        why: 'AWS Organizations manages accounts as a group, and service control policies set the maximum permissions for the accounts they apply to, so no identity in those accounts can go beyond them. AWS Config can report resources that break a rule but does not block actions, AWS Artifact holds documents, and CloudWatch alarms only notify.',
      },
      {
        key: 'control-tower',
        question:
          'A company is starting on AWS and wants a ready-made multi-account environment with recommended governance controls already applied, without assembling it by hand. Which service is designed for this?',
        correct: 'AWS Control Tower',
        wrong: ['AWS Trusted Advisor', 'AWS CloudTrail', 'AWS Certificate Manager (ACM)'],
        why: 'AWS Control Tower sets up and governs a multi-account environment based on best practices, building on AWS Organizations and applying preconfigured controls. Trusted Advisor only recommends improvements, CloudTrail records API activity, and ACM issues TLS certificates.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-governance-protection-concepts',
    3,
    'Separate four ideas: finding weaknesses before an attack, noticing an attack in progress, absorbing a flood of traffic, and gathering results in one place.',
    [
      {
        key: 'weakness-versus-threat',
        question: 'Which statement correctly contrasts Amazon Inspector with Amazon GuardDuty?',
        correct:
          'Inspector looks for vulnerabilities in workloads; GuardDuty looks for signs of active threats',
        wrong: [
          'Inspector blocks DDoS traffic at the edge; GuardDuty encrypts data at rest',
          'Inspector provides AWS audit reports; GuardDuty records every API call',
          'Inspector detects threats in account activity; GuardDuty scans software for flaws',
        ],
        why: 'Amazon Inspector assesses workloads for weaknesses such as software with known vulnerabilities, so they can be fixed before anyone exploits them. Amazon GuardDuty analyzes activity to detect behavior that suggests an attack or a compromise. The last option swaps the two; the others describe Shield, encryption, Artifact and CloudTrail.',
      },
      {
        key: 'posture-overview',
        difficulty: 2,
        question:
          'A company runs several AWS security services and wants their findings gathered in one place and its accounts checked against security best-practice standards. Which service is meant for this?',
        correct: 'AWS Security Hub (with Security Hub CSPM)',
        wrong: ['AWS Shield', 'AWS Artifact', 'Amazon CloudWatch'],
        why: 'AWS Security Hub brings findings from services such as GuardDuty and Inspector together, and its Security Hub CSPM capability checks accounts against security standards, giving one view of security posture. Shield protects against DDoS attacks, AWS Artifact supplies compliance documents about AWS, and CloudWatch monitors metrics and logs.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-governance-investigation',
    4,
    'Split the request into its separate questions. Each kind of record answers only one kind of question.',
    [
      {
        key: 'who-and-what',
        question:
          'A firewall rule set in a company’s account was opened to the internet for two hours. The team needs the identity that made the change and a record of the rule set’s configuration before and after it. Which pair of services provides these?',
        correct: 'AWS CloudTrail for the identity; AWS Config for the configuration history',
        wrong: [
          'Amazon CloudWatch for the identity; AWS Config for the configuration history',
          'AWS CloudTrail for the identity; AWS Artifact for the configuration history',
          'Amazon CloudWatch for the identity; AWS CloudTrail for the configuration history',
        ],
        why: 'The change was an API call, and CloudTrail records who made each call. AWS Config keeps the configuration of a resource over time, so it shows the state before and after. CloudWatch holds metrics, logs and alarms rather than the caller of an API, and AWS Artifact contains documents about AWS, not about a customer’s resources.',
      },
      {
        key: 'outbound-data',
        difficulty: 5,
        question:
          'A server in a company’s VPC is suspected of sending data to an unknown address. No logging software is installed on the server. The team must learn which IP addresses the server exchanged traffic with, and which identity changed the server’s firewall rules that week. Which combination answers both?',
        correct: 'VPC Flow Logs for the traffic; AWS CloudTrail for the identity',
        wrong: [
          'VPC Flow Logs for the traffic; AWS Config for the identity',
          'AWS CloudTrail for the traffic; AWS CloudTrail for the identity',
          'Amazon CloudWatch Logs for the traffic; AWS CloudTrail for the identity',
        ],
        why: 'VPC Flow Logs describe network traffic to and from a network interface without anything installed on the server. The identity behind a change is in CloudTrail, which records API calls. AWS Config would show that the rules changed, not who called the API. CloudTrail does not record ordinary network connections, and CloudWatch Logs only holds what something sends to it, which this server does not do.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-governance-encryption-design',
    4,
    'Match each requirement to a state of the data and to the constraint on the keys, then check every part of each option.',
    [
      {
        key: 'hardware-and-certificates',
        question:
          'A payment company has two requirements: its encryption keys must live in single-tenant hardware that it controls, and its public website must offer HTTPS with certificates that renew without manual work. Which combination meets both?',
        correct: 'AWS CloudHSM for the keys; AWS Certificate Manager for the certificates',
        wrong: [
          'AWS KMS for the keys; AWS Certificate Manager for the certificates',
          'AWS CloudHSM for the keys; AWS KMS for the certificates',
          'AWS Certificate Manager for the keys; AWS CloudHSM for the certificates',
        ],
        why: 'Single-tenant key hardware under the customer’s control is what CloudHSM provides, and ACM issues and renews TLS certificates for HTTPS. AWS KMS manages keys well but is not dedicated hardware for one customer, so it fails the first requirement, and it does not issue website certificates. ACM does not store general encryption keys.',
      },
      {
        key: 'both-states',
        difficulty: 5,
        question:
          'Patients upload documents through a hospital website to storage on AWS. Policy says the documents must be unreadable if network traffic is intercepted and if stored copies are obtained. No rule demands dedicated key hardware, and the team wants the least operational effort. An engineer proposes only an HTTPS certificate from AWS Certificate Manager. Which assessment is correct?',
        correct: 'Incomplete: also encrypt the stored documents, with keys managed in AWS KMS',
        wrong: [
          'Incomplete: also encrypt the stored documents, with keys kept in AWS CloudHSM',
          'Complete: documents that arrive over HTTPS remain encrypted once they are stored',
          'Incomplete: replace the certificate with AWS KMS, which covers both requirements',
        ],
        why: 'HTTPS protects the documents only while they travel; once received they are stored in readable form unless encryption at rest is turned on. AWS KMS provides the keys for that with the least effort. CloudHSM would also work but adds hardware to manage that no rule requires. KMS does not replace the certificate needed for HTTPS.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-governance-preventive-guardrail',
    5,
    'Two things matter here: whether a control stops an action or only reports it, and whether someone inside the account can remove the control.',
    [
      {
        key: 'cannot-disable-logging',
        question:
          'A company has 50 accounts in AWS Organizations. Its policy says that nobody in a member account, including that account’s administrators, may be able to turn off audit logging, and that the action must be stopped, not just reported afterward. Which approach satisfies the policy?',
        correct: 'A service control policy in AWS Organizations that denies the action',
        wrong: [
          'An AWS Config rule in every account that checks whether logging is on',
          'An IAM policy in every account that denies the action to its users',
          'An Amazon CloudWatch alarm in every account that fires when logging stops',
        ],
        why: 'A service control policy limits what every identity in a member account can do and cannot be changed from inside that account, so it prevents the action even for administrators. An AWS Config rule and a CloudWatch alarm only report after the fact. An IAM policy inside the account does block users, but an administrator of that account can edit or detach it.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-security-governance-compliance-planning',
    4,
    'Which of these decisions belong to the customer under the shared model, and what does AWS never decide for it?',
    [
      {
        key: 'health-startup',
        question:
          'A health startup based in the European Union must keep patient data inside the EU and may use only AWS services that are covered by the compliance program its regulator names. Which actions are part of meeting these requirements?',
        right: [
          'Storing the data in a Region inside the EU, which the startup selects itself',
          'Confirming that each planned service is in scope for the named program',
        ],
        wrong: [
          'Asking AWS to certify that the startup’s application is compliant',
          'Relying on AWS to keep the data in the EU because the startup is registered there',
          'Assuming a service is in scope because other services in the same Region are',
        ],
        why: 'The customer picks the Region, and content stays there unless the customer moves it; the customer also checks program coverage service by service. AWS does not certify customer applications, does not place data according to where a company is registered, and program coverage is decided per service, not per Region.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-security-governance-access-review',
    4,
    'One tool reports on identities and the state of their credentials; the other reports on resources and who outside can reach them.',
    [
      {
        key: 'quarterly-review',
        question:
          'For a quarterly review, a company wants to spot IAM users with old access keys or no MFA, and to spot resources that are shared outside its organization. Which statements about the tools it can use are correct?',
        right: [
          'The IAM credential report lists each user’s password, access key and MFA status',
          'IAM Access Analyzer reports resources that are accessible from outside the organization',
        ],
        wrong: [
          'The IAM credential report lists which storage buckets other accounts can read',
          'IAM Access Analyzer enforces key rotation by deleting access keys that are old',
          'AWS Artifact lists the IAM users of the account and the age of their keys',
        ],
        why: 'The credential report is about users and credentials, so it serves the first goal; Access Analyzer examines resource policies, so it serves the second. The report says nothing about bucket sharing, Access Analyzer reports and does not delete credentials, and AWS Artifact holds compliance documents about AWS, not data about a customer’s users.',
      },
    ],
  ),
];

const accessManagement: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-access-management-identities',
    2,
    'A user is one person or application with long-term credentials, a group is a collection of users, and a role is assumed temporarily by whoever is trusted to use it.',
    [
      {
        key: 'group',
        difficulty: 1,
        question:
          'Twelve analysts each have an IAM user and need exactly the same permissions. What is the simplest way to grant and later change those permissions?',
        correct: 'Add the users to an IAM group and attach the policy to the group',
        wrong: [
          'Attach a separate copy of the policy to each of the twelve users',
          'Have all twelve analysts sign in with one shared IAM user',
          'Give the analysts the root user password for the account',
        ],
        why: 'A group lets permissions be managed once for many users: attach the policy to the group, and adding or removing a member is all it takes afterward. Per-user copies must be kept in step by hand, a shared user removes accountability, and the root user has unrestricted access that nobody should use for daily work.',
      },
      {
        key: 'role-for-service',
        question:
          'An application on an Amazon EC2 instance must read files from Amazon S3. Which IAM identity should supply its permissions?',
        correct: 'An IAM role attached to the instance, which provides temporary credentials',
        wrong: [
          'An IAM group that contains the instance as a member',
          'An IAM user whose access keys are saved in a file on the instance',
          'The root user, whose access keys are saved in the application code',
        ],
        why: 'A role is meant to be assumed by a trusted entity such as an AWS service, and it hands out temporary credentials that rotate automatically. Groups contain only IAM users, not instances. Long-term keys saved on an instance can be stolen and must be rotated by hand, and root keys expose the entire account.',
      },
      {
        key: 'user-versus-role',
        difficulty: 3,
        question:
          'Which statement correctly describes a difference between an IAM user and an IAM role?',
        correct:
          'A user has long-term credentials of its own; a role gives temporary credentials when assumed',
        wrong: [
          'A user can be given permissions by a policy; a role cannot have policies attached',
          'A user exists in one Region only; a role is copied to every Region on creation',
          'A user is for AWS services to assume; a role is for one named person to sign in',
        ],
        why: 'An IAM user belongs to one person or application and has a password or access keys that last until changed. A role has no long-term credentials: whoever is allowed to assume it receives temporary ones. Both get permissions from policies, IAM identities are global rather than regional, and the last option reverses the two.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-access-management-policies',
    2,
    'Who wrote and maintains the policy: AWS, for a common job, or the customer, for its exact needs?',
    [
      {
        key: 'custom-policy',
        difficulty: 3,
        question:
          'A reporting tool must read objects from one specific S3 bucket and nothing else. No policy provided by AWS is that narrow. What should the administrator do to follow least privilege?',
        correct: 'Create a customer managed policy that allows read access to that bucket only',
        wrong: [
          'Attach the AWS managed policy that grants full access to Amazon S3',
          'Attach the AWS managed policy that grants administrator access',
          'Attach no policy, because IAM identities can read S3 by default',
        ],
        why: 'When AWS managed policies are broader than the task, a customer managed (custom) policy can grant exactly the actions and resources required. Full S3 access and administrator access both give far more than the tool needs. A new identity has no permissions at all, so with no policy the tool could read nothing.',
      },
      {
        key: 'aws-managed',
        question: 'What is an AWS managed policy in IAM?',
        hint: 'The name says who manages it. What does that imply about who created it and who keeps it up to date?',
        correct: 'A policy created and maintained by AWS for common jobs, ready to attach',
        wrong: [
          'A policy that AWS writes for one customer after a support request',
          'A policy that applies to the root user of every account automatically',
          'A policy that can be attached only to IAM roles, never to users or groups',
        ],
        why: 'AWS managed policies are standalone policies that AWS creates and updates for common use cases, such as read-only access to a service. Customers can attach them to users, groups and roles but cannot edit them. They are not written per customer, and no IAM policy is applied to the root user.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-access-management-least-privilege',
    2,
    'Least privilege means the permissions needed for the task and no more. Compare each option with what the person actually has to do.',
    [
      {
        key: 'definition',
        difficulty: 1,
        question: 'Which statement describes the principle of least privilege?',
        correct: 'Grant each identity only the permissions it needs to do its tasks',
        wrong: [
          'Grant every identity full access, then remove what causes problems',
          'Grant permissions only to the root user and share its credentials',
          'Grant the fewest people access by having teams share one user',
        ],
        why: 'Least privilege limits each identity to what its work requires, which limits the damage a mistake or a stolen credential can cause. Starting from full access leaves the excess in place, concentrating work in the root user is the opposite of limiting privilege, and shared users hide who did what.',
      },
      {
        key: 'contractor',
        question:
          'A contractor will spend two weeks producing cost reports from billing data and needs nothing else in the account. Which access follows least privilege?',
        correct: 'Read-only access to the billing and cost data, removed after two weeks',
        wrong: [
          'Administrator access, because it avoids permission errors during the work',
          'Read-only access to every service, in case more data turns out to be useful',
          'The same permissions as the finance director, who also views cost data',
        ],
        why: 'The contractor needs to read cost data for a limited time, so that is all that should be granted, and it should end with the work. Administrator access and read access to everything exceed the task, and copying a director’s permissions grants whatever else that person holds.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-access-management-root-tasks',
    3,
    'Root-only tasks concern the account itself or recovering from a lockout. Everyday work on resources never needs the root user.',
    [
      {
        key: 'account-level',
        question:
          'A company has one standalone AWS account that is not part of an organization. Which tasks require signing in as the root user?',
        right: ['Closing the AWS account', 'Changing the email address of the root user'],
        wrong: [
          'Creating IAM users and groups',
          'Launching Amazon EC2 instances',
          'Creating an Amazon S3 bucket',
        ],
        why: 'Closing a standalone account and changing the root user’s own sign-in details are tasks reserved for the root user. Creating IAM identities, launching instances and creating buckets are ordinary operations that an identity with the right permissions can perform, which is why the root user is not needed day to day.',
      },
      {
        key: 'recovery-and-marketplace',
        question:
          'Which situations require the root user of an AWS account, because no IAM identity can do the task?',
        right: [
          'The only IAM administrator removed their own permissions and they must be restored',
          'The account must be registered as a seller in the Reserved Instance Marketplace',
        ],
        wrong: [
          'A managed policy must be attached to an IAM group',
          'An IAM role must be created for an EC2 instance',
          'A CloudTrail trail must be created for the account',
        ],
        why: 'The root user is the fallback when no administrator is left who can repair IAM permissions, and registering as a Reserved Instance Marketplace seller is one of the few tasks reserved for it. Attaching policies, creating roles and creating trails are normal administrative work for identities with suitable permissions.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-access-management-root-protection',
    2,
    'The root user cannot be limited by IAM policies, so protection means making its credentials hard to steal and rarely used.',
    [
      {
        key: 'credentials',
        question: 'Which actions help protect the root user of an AWS account?',
        right: [
          'Enabling multi-factor authentication for the root user',
          'Not creating access keys for the root user',
        ],
        wrong: [
          'Using the root user for daily administration so that its use is routine',
          'Posting the root password in a team channel so that it is not lost',
          'Attaching an IAM policy to the root user that removes risky permissions',
        ],
        why: 'MFA means a stolen password alone is not enough, and without access keys there is no long-term root credential that can leak from a script. Daily use and sharing both increase exposure. IAM policies cannot be attached to the root user, so its permissions inside the account cannot be reduced that way.',
      },
      {
        key: 'new-account',
        question:
          'A founder has just created an AWS account and signed in with the root user. Which steps are recommended next?',
        right: [
          'Create an administrative user for everyday work and stop using the root user',
          'Set a strong, unique root password and store the credentials securely',
        ],
        wrong: [
          'Create root access keys so that deployment scripts can use them',
          'Give each new employee the root sign-in details on their first day',
          'Use the root user for all work until the company has ten employees',
        ],
        why: 'The root user should be locked away after setup: a strong password, MFA, and a separate administrative identity for daily tasks. Root access keys in scripts are the most dangerous credential an account can have, and handing root sign-in details to employees or delaying the switch keeps unrestricted access in regular use.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-access-management-mfa',
    1,
    'Authentication factors come in kinds: something you know, something you have. What does the second one add?',
    [
      {
        key: 'what-it-is',
        question:
          'What does multi-factor authentication (MFA) add to signing in to the AWS Management Console?',
        correct: 'A second proof of identity, such as a code from a device, besides the password',
        wrong: [
          'A second password that must be longer than the first one',
          'A list of IP addresses from which the password is accepted',
          'A second person who must approve each sign-in by email',
        ],
        why: 'MFA combines something the person knows, the password, with something the person has, such as an authenticator app, a security key or a hardware device. A second password is the same kind of factor again, IP restrictions are a network condition rather than a factor, and no second approver is involved.',
      },
      {
        key: 'stolen-password',
        difficulty: 2,
        question:
          'A phishing email tricks an employee into revealing a console password. The company wants a stolen password alone to be useless for signing in. Which measure achieves this?',
        correct: 'Requiring multi-factor authentication at sign-in',
        wrong: [
          'Requiring longer passwords in the password policy',
          'Rotating the access keys of the user more often',
          'Adding the user to a group with fewer permissions',
        ],
        why: 'With MFA the attacker also needs the employee’s device, so the password alone does not open the account. A longer password that is phished is just as lost, access keys are separate credentials for programmatic access, and fewer permissions limit the damage but do not stop the sign-in.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-access-management-password-policy',
    2,
    'A password policy is an account-wide setting. Think about which credentials it covers and which it does not.',
    [
      {
        key: 'purpose',
        question:
          'A security standard requires that all IAM users in an account have passwords of at least 14 characters that expire after 90 days. Where is this enforced?',
        correct: 'In the IAM password policy of the account',
        wrong: [
          'In a customer managed policy attached to each user',
          'In AWS Secrets Manager, as a rotation schedule',
          'In an AWS Config rule that edits the passwords',
        ],
        why: 'The IAM password policy is an account setting that defines complexity and expiry rules for the passwords of IAM users. Permission policies control what identities may do, not what their passwords look like. Secrets Manager rotates stored secrets such as database credentials, and AWS Config evaluates configurations without changing passwords.',
      },
      {
        key: 'scope',
        difficulty: 3,
        question:
          'An administrator sets an IAM password policy with a 60-day expiry and expects the access keys of the same IAM users to expire every 60 days as well. Is this expectation correct?',
        correct: 'No: the policy covers IAM user passwords; access keys are rotated separately',
        wrong: [
          'Yes: access keys follow the same expiry as the password of their user',
          'Yes: but only for users who also have multi-factor authentication',
          'No: the policy covers only the root user password, not IAM users',
        ],
        why: 'A password policy applies to the console passwords of IAM users. It does not apply to access keys, which stay valid until someone rotates or deletes them, and it does not apply to the root user’s password. MFA has no influence on what the password policy covers.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-access-management-workforce-identity',
    3,
    'Who is signing in: the company’s own staff, who already have a corporate identity, or members of the public using an app the company built?',
    [
      {
        key: 'identity-center',
        question:
          'A company has 15 AWS accounts. It wants employees to sign in once and reach the accounts and permissions assigned to them, without a separate user in each account. Which service is recommended?',
        correct: 'AWS IAM Identity Center',
        wrong: ['Amazon Cognito', 'AWS Secrets Manager', 'AWS Artifact'],
        why: 'IAM Identity Center gives a workforce a single sign-on to multiple AWS accounts and applications, with access assigned centrally. Amazon Cognito manages the users of a company’s own web and mobile apps rather than its staff, Secrets Manager stores secrets, and AWS Artifact supplies compliance documents.',
      },
      {
        key: 'federation',
        question:
          'Employees already have accounts in the corporate directory. The company wants them to access AWS with those existing identities instead of creating new AWS passwords. What is this approach called?',
        correct: 'Federation: AWS trusts an external identity provider to authenticate users',
        wrong: [
          'Replication: the corporate passwords are copied into IAM users',
          'Root delegation: employees share the root user through the directory',
          'Key rotation: employees receive new access keys at each sign-in',
        ],
        why: 'With federated identity management, users authenticate with an external identity provider, such as the corporate directory, and AWS grants access based on that trust, typically through IAM Identity Center. No passwords are copied into IAM, the root user is not involved, and key rotation is a different practice.',
      },
      {
        key: 'cognito',
        difficulty: 2,
        question:
          'A company builds a mobile shopping app and needs its customers to sign up and sign in, including with existing social media accounts. Which service is designed for this?',
        correct: 'Amazon Cognito',
        wrong: ['AWS IAM Identity Center', 'IAM users and groups', 'AWS Organizations'],
        why: 'Amazon Cognito provides sign-up, sign-in and federation through social identity providers for the users of web and mobile applications. IAM Identity Center is for a workforce that accesses AWS accounts, IAM users are for people and software that work with AWS itself, and AWS Organizations manages accounts.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-access-management-cross-account-role',
    3,
    'Access from another account should be temporary and controlled by the account that owns the resources. Which IAM identity is designed to be assumed?',
    [
      {
        key: 'auditor',
        question:
          'An audit firm has its own AWS account and needs read-only access to a client’s account for a month. What is the recommended way for the client to grant it?',
        correct:
          'Create an IAM role in the client account that the audit firm’s account may assume',
        wrong: [
          'Create an IAM user in the client account and email its access keys',
          'Share the client root user password and change it after a month',
          'Copy all client data into an S3 bucket in the audit firm’s account',
        ],
        why: 'A cross-account role lets identities in a trusted account obtain temporary credentials for the client account, with exactly the permissions on the role, and the client can remove it at any time. Emailed access keys are long-term secrets outside the client’s control, sharing root is never appropriate, and copying data gives away the content itself.',
      },
      {
        key: 'own-accounts',
        difficulty: 4,
        question:
          'Developers sign in to a development account. Occasionally they must view logs in a separate production account. The company wants no long-term credentials in production and wants production to decide what the developers can see. Which approach fits?',
        correct: 'A role in the production account that the developers assume when needed',
        wrong: [
          'A second IAM user with access keys for each developer in production',
          'One shared IAM user in production whose password the team knows',
          'A group in the development account that has a production policy attached',
        ],
        why: 'Assuming a role in production gives short-lived credentials, and the role’s permissions and trust are defined in production, so that account stays in control. Extra users or a shared user create long-term credentials there. A group’s policy in one account cannot grant access to another account’s resources by itself.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-access-management-access-keys',
    2,
    'Access keys are long-term credentials for programs. Ask where they are needed at all, and where they must never end up.',
    [
      {
        key: 'purpose',
        question: 'What are IAM access keys used for in an AWS account?',
        hint: 'A password signs a person in to the console. What signs requests that come from a tool or a program?',
        correct: 'Signing programmatic requests to AWS from the CLI, SDKs or other tools',
        wrong: [
          'Signing in to the AWS Management Console in place of a password',
          'Encrypting data at rest in services such as Amazon S3',
          'Opening the network ports that an EC2 instance listens on',
        ],
        why: 'An access key, made of an access key ID and a secret access key, authenticates requests made through the command line, SDKs and APIs. Console sign-in uses a password and MFA, encryption at rest uses encryption keys managed in services such as AWS KMS, and network ports are controlled by security groups.',
      },
      {
        key: 'handling',
        difficulty: 3,
        question:
          'A developer is about to paste an IAM user’s access key into application source code so that the program can call AWS from an EC2 instance. What is the better practice?',
        correct: 'Use an IAM role for the instance, so that no long-term key is stored at all',
        wrong: [
          'Use the root user’s access key, because it never lacks permissions',
          'Keep the key in the code, but in a file with a name that hides its purpose',
          'Email the key to the team, so that everyone uses the same credential',
        ],
        why: 'Credentials in source code spread to every copy of the repository. A role gives the application temporary credentials that AWS rotates, so there is nothing to embed. Root access keys should not exist, an unusual file name hides nothing, and sharing one key removes accountability and widens exposure.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-access-management-secrets-storage',
    3,
    'Both services keep values out of code. One specializes in secrets and can change them on a schedule; the other is a store for configuration values.',
    [
      {
        key: 'rotation',
        question:
          'An application needs a database password. The company requires that the password is stored encrypted, read at run time, and replaced automatically every 30 days. Which service is built for this?',
        correct: 'AWS Secrets Manager',
        wrong: [
          'AWS Systems Manager Parameter Store',
          'AWS Certificate Manager (ACM)',
          'IAM password policy',
        ],
        why: 'Secrets Manager stores secrets such as database credentials and can rotate them automatically on a schedule. Parameter Store can hold encrypted values but has no built-in rotation, ACM manages TLS certificates, and an IAM password policy governs the console passwords of IAM users, not database passwords.',
      },
      {
        key: 'configuration',
        question:
          'A team wants a central place for application settings, such as a feature flag and a service URL, with a few values stored encrypted. Rotation is not needed and cost should be minimal. Which option fits?',
        correct: 'AWS Systems Manager Parameter Store',
        wrong: ['AWS Secrets Manager', 'AWS CloudHSM', 'IAM Access Analyzer'],
        why: 'Parameter Store holds configuration data and encrypted values in a simple hierarchy, which suits plain settings with the occasional secret. Secrets Manager adds rotation and secret lifecycle features that this team does not need. CloudHSM is dedicated key hardware, and Access Analyzer reports on resource access.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-access-management-access-design',
    4,
    'Check every requirement against every part of an option: who it is for, how long the credentials live, and how much is granted.',
    [
      {
        key: 'people-and-jobs',
        question:
          'A company has 8 AWS accounts and 60 engineers who already sign in to a corporate directory. A nightly job on an Amazon EC2 instance must also write files to Amazon S3. The company wants no long-term AWS credentials for either. Which combination fits?',
        correct: 'IAM Identity Center federated with the directory; an IAM role for the job',
        wrong: [
          'IAM Identity Center federated with the directory; an IAM user’s keys for the job',
          'IAM users in each of the 8 accounts for the engineers; an IAM role for the job',
          'Amazon Cognito connected to the directory for the engineers; an IAM role for the job',
        ],
        why: 'IAM Identity Center lets the engineers use their directory identities and receive temporary credentials for the accounts assigned to them, and a role gives the job temporary credentials too. An IAM user’s access keys and per-account IAM users are long-term credentials. Amazon Cognito is for the users of a customer-built application, not for staff reaching AWS accounts.',
      },
      {
        key: 'partner-application',
        difficulty: 5,
        question:
          'An application in a partner company’s AWS account must regularly read one storage bucket in your account. Your rules: no long-term credential of yours may be handed to another company, the partner may reach only that bucket, and you must be able to end the access immediately. Which approach meets all three rules?',
        correct:
          'A role in your account, limited to that bucket, that the partner’s account may assume',
        wrong: [
          'An IAM user in your account, limited to that bucket, whose access keys the partner stores',
          'A role in your account with administrator access that the partner’s account may assume',
          'An IAM Identity Center user in your organization, limited to that bucket, for the application',
        ],
        why: 'A cross-account role gives the partner temporary credentials, carries only the permissions you attach, and can be removed by you at once. An IAM user limited to the bucket is least privilege but hands over a long-term key. A role with administrator access breaks the one-bucket rule. IAM Identity Center signs in people from a workforce, not another company’s application.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-access-management-root-decisions',
    4,
    'The root user is for the few tasks nothing else can do. Ask of each task whether an administrator identity could do it.',
    [
      {
        key: 'mfa-is-not-enough',
        question:
          'A founder uses the root user for all daily work and argues that this is safe because MFA is enabled on it. Which response is correct?',
        correct:
          'Still unsafe: root permissions cannot be limited, so daily work needs a restricted identity',
        wrong: [
          'Safe: once MFA is enabled, the remaining risks of the root user are removed',
          'Still unsafe: the root user cannot use MFA, so the founder’s claim must be false',
          'Safe, provided root access keys are created so that scripts do not need the password',
        ],
        why: 'MFA makes the root user harder to take over, but it does nothing about least privilege: every action taken as root has unlimited permissions, so any mistake or hijacked session can affect the whole account. The root user does support MFA, and creating root access keys adds the most dangerous long-term credential there is.',
      },
      {
        key: 'which-task-needs-root',
        question:
          'A company with one standalone AWS account allows root sign-in only for tasks that no other identity can perform. Today it must attach a policy to a group, change the email address of the root user, and create a role for an auditor’s account. For which of these is root sign-in justified?',
        correct: 'Only for changing the email address of the root user',
        wrong: [
          'For changing the root email address and for creating the auditor’s role',
          'For all three, because each of them changes who can access the account',
          'For none, because an IAM administrator can perform all three tasks',
        ],
        why: 'In a standalone account, the root user’s own sign-in details can be changed only by the root user. Attaching policies and creating roles, including cross-account roles, are ordinary IAM administration that an identity with IAM permissions performs. Sensitivity alone does not make a task root-only, and an administrator cannot edit the root user’s email address.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-access-management-credential-design',
    5,
    'There are two credentials in this story: the one the application uses to reach AWS, and the secret it needs afterward. Each has its own requirement.',
    [
      {
        key: 'database-password',
        question:
          'An application on Amazon EC2 connects to a database with a password. Requirements: the password must not be in the code or in a file on the instance, it must be replaced automatically every 30 days, and the application must reach AWS without any stored access key. Which design meets all of them?',
        correct: 'AWS Secrets Manager with rotation for the password; an IAM role on the instance',
        wrong: [
          'Parameter Store with an encrypted value for the password; an IAM role on the instance',
          'AWS Secrets Manager with rotation for the password; an IAM user’s keys on the instance',
          'An IAM password policy with 30-day expiry for the password; an IAM role on the instance',
        ],
        why: 'Secrets Manager keeps the password outside the application and rotates it on a schedule, and the instance role lets the application fetch it with temporary credentials. Parameter Store keeps the value out of the code but does not rotate it by itself. An IAM user’s keys on the instance are a stored access key. An IAM password policy governs console passwords of IAM users, not database passwords.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-access-management-practice-review',
    4,
    'Name each problem in the current setup first, then look for the options that remove a problem instead of moving it.',
    [
      {
        key: 'shared-admin-user',
        question:
          'A review finds that five developers share one IAM user with administrator access, and that its access keys are written on a wiki page. Which changes address the problems in line with AWS recommendations?',
        right: [
          'Giving each developer an individual identity, so that actions can be traced',
          'Granting each identity only the permissions that its work requires',
        ],
        wrong: [
          'Changing the shared password every month and continuing to share the user',
          'Moving the access keys from the wiki page into the application source code',
          'Switching the developers to the root user, because it is protected by MFA',
        ],
        why: 'The setup has three faults: no accountability, far more permission than needed, and an exposed long-term credential. Individual identities and least privilege fix the first two and make shared keys unnecessary. Rotating a shared password keeps the sharing, source code is no safer a place for keys than a wiki, and the root user is the least restricted identity of all.',
      },
      {
        key: 'workforce-and-contractors',
        difficulty: 5,
        question:
          'A company with 12 AWS accounts sets these rules: employees sign in once with their corporate directory credentials and MFA, no IAM users are created for people, and a contractor firm that has its own AWS account gets temporary access to one of the accounts. Which measures together satisfy the rules?',
        right: [
          'IAM Identity Center connected to the corporate directory, with MFA required',
          'A cross-account role in that one account, which the contractor’s account may assume',
        ],
        wrong: [
          'An Amazon Cognito user pool connected to the corporate directory, with MFA required',
          'An IAM user for each contractor in that one account, with keys rotated monthly',
          'IAM groups in each of the 12 accounts that copy the corporate directory’s groups',
        ],
        why: 'IAM Identity Center is the workforce sign-in across accounts and can use the corporate directory and require MFA; a cross-account role gives the contractor temporary access without any user. Cognito also offers federation and MFA, but for the users of an application the company builds. IAM users for contractors break the no-users rule, and IAM groups only hold IAM users.',
      },
    ],
  ),
];

const securityServices: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-security-services-waf',
    2,
    'Look at what the attack is made of. Requests that are valid HTTP but carry malicious content need something that inspects web requests.',
    [
      {
        key: 'injection',
        question:
          'A web application receives requests that try SQL injection and cross-site scripting. The company wants to filter such requests before they reach the application. Which service does this?',
        correct: 'AWS WAF',
        wrong: ['AWS Shield Standard', 'Amazon GuardDuty', 'Amazon Inspector'],
        why: 'AWS WAF is a web application firewall: its rules inspect HTTP and HTTPS requests and block patterns such as SQL injection and cross-site scripting. Shield Standard defends against DDoS floods, GuardDuty detects threats from account and network activity, and Inspector finds vulnerabilities; none of them filters individual web requests.',
      },
      {
        key: 'request-rules',
        difficulty: 3,
        question:
          'An online store wants to block web requests that come from certain countries and to limit how many requests a single IP address can send in a short time. Which service provides rules for this?',
        correct: 'AWS WAF',
        wrong: ['Amazon Macie', 'AWS Firewall Manager', 'Amazon Detective'],
        why: 'AWS WAF rules can match on properties of a web request, such as its origin, and can rate-limit by IP address. Firewall Manager deploys such rules centrally across accounts but relies on AWS WAF to do the filtering. Macie finds sensitive data in Amazon S3, and Detective helps investigate findings.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-services-shield',
    2,
    'DDoS protection comes in two tiers. One needs no action or payment; the other is a subscription with extra help.',
    [
      {
        key: 'standard',
        question:
          'A small company has just launched a website on AWS and has not subscribed to any security service. What protection against common network-level DDoS attacks does it have?',
        correct: 'AWS Shield Standard, which is applied automatically at no extra charge',
        wrong: [
          'AWS Shield Advanced, which is included in every AWS account',
          'None, until the company creates rules in AWS WAF',
          'Amazon GuardDuty, which absorbs attack traffic automatically',
        ],
        why: 'Every AWS customer is protected by Shield Standard automatically and at no additional cost against common network and transport layer DDoS attacks. Shield Advanced is a paid subscription that must be chosen. AWS WAF filters web requests rather than network floods, and GuardDuty detects threats but does not absorb traffic.',
      },
      {
        key: 'advanced',
        difficulty: 3,
        question:
          'A gaming company is a frequent target of large DDoS attacks. It wants access to AWS DDoS specialists during an attack, detailed attack visibility, and protection against the scaling charges an attack causes. Which option provides this?',
        correct: 'AWS Shield Advanced',
        wrong: ['AWS Shield Standard', 'AWS Firewall Manager', 'Amazon Inspector'],
        why: 'Shield Advanced is the paid tier: it adds expanded protection, visibility into attacks, access to the Shield Response Team and cost protection for usage spikes caused by an attack. Shield Standard includes none of those extras, Firewall Manager centrally manages rules, and Inspector scans for vulnerabilities.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-services-firewall-manager',
    3,
    'The need is not a new kind of protection but the same protection everywhere, managed from one place.',
    [
      {
        key: 'central-rules',
        question:
          'A company has 40 accounts in AWS Organizations. It wants the same AWS WAF rules applied to every application in every account, including accounts created later, from one place. Which service is designed for this?',
        correct: 'AWS Firewall Manager',
        wrong: ['AWS WAF', 'Amazon GuardDuty', 'AWS Trusted Advisor'],
        why: 'Firewall Manager centrally configures and applies firewall rules across the accounts of an organization and extends them to new accounts and resources automatically. AWS WAF holds the rules but is set up resource by resource, GuardDuty detects threats, and Trusted Advisor only recommends improvements.',
      },
      {
        key: 'relationship',
        question:
          'Which statement correctly describes how AWS Firewall Manager relates to AWS WAF and AWS Shield Advanced?',
        correct: 'It manages their protections centrally across accounts; they do the protecting',
        wrong: [
          'It replaces them with a single firewall that inspects all traffic itself',
          'It is the free tier of both services for accounts without a subscription',
          'It stores their logs so that auditors can download compliance reports',
        ],
        why: 'Firewall Manager is an administration service: it deploys and maintains protections such as AWS WAF rules, Shield Advanced protections and security groups across an organization. The filtering and DDoS mitigation are still performed by those services. It is neither a free tier nor a store of reports.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-services-guardduty',
    2,
    'Nothing has been blocked or scanned here: something suspicious is happening and must be noticed. Which service watches activity for threats?',
    [
      {
        key: 'compromised-instance',
        question:
          'A company wants to be alerted if one of its EC2 instances starts communicating with servers known to be used for cryptocurrency mining. Which service detects this kind of behavior?',
        correct: 'Amazon GuardDuty',
        wrong: ['Amazon Inspector', 'AWS WAF', 'AWS Artifact'],
        why: 'GuardDuty is a threat detection service that continuously analyzes account and network activity and reports findings such as an instance contacting known malicious hosts. Inspector looks for vulnerabilities that could be exploited, AWS WAF filters incoming web requests, and AWS Artifact provides compliance documents.',
      },
      {
        key: 'unusual-credentials',
        difficulty: 3,
        question:
          'Credentials belonging to a developer are suddenly used from an unfamiliar country to list resources across the account. The company had no specific rule for this. Which service is designed to flag such activity?',
        correct: 'Amazon GuardDuty',
        wrong: ['AWS Config', 'Amazon Macie', 'AWS Shield Advanced'],
        why: 'GuardDuty uses threat intelligence and anomaly detection on account activity to find behavior that suggests compromised credentials, without the customer writing rules. AWS Config evaluates resource configurations, Macie discovers sensitive data in Amazon S3, and Shield Advanced mitigates DDoS attacks.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-services-assess-discover-investigate',
    2,
    'Three different jobs: finding software weaknesses, finding sensitive data, and digging into the cause of a finding.',
    [
      {
        key: 'inspector',
        question:
          'A company wants its EC2 instances and container images scanned automatically for software packages with known vulnerabilities. Which service does this?',
        correct: 'Amazon Inspector',
        wrong: ['Amazon GuardDuty', 'Amazon Macie', 'AWS Shield Standard'],
        why: 'Amazon Inspector is a vulnerability management service that scans workloads such as EC2 instances and container images for known software vulnerabilities. GuardDuty detects active threats rather than weaknesses, Macie looks for sensitive data, and Shield Standard protects against DDoS attacks.',
      },
      {
        key: 'macie',
        question:
          'A company suspects that files containing personal information, such as passport numbers, were uploaded to some of its S3 buckets. Which service can discover where such data is stored?',
        correct: 'Amazon Macie',
        wrong: ['Amazon Inspector', 'AWS Trusted Advisor', 'AWS Certificate Manager (ACM)'],
        why: 'Amazon Macie uses machine learning and pattern matching to discover and report sensitive data, such as personal information, in Amazon S3. Inspector scans software for vulnerabilities, Trusted Advisor checks bucket permissions but not the content of objects, and ACM issues TLS certificates.',
      },
      {
        key: 'detective',
        difficulty: 3,
        question:
          'A threat detection finding reports a possibly compromised IAM role. An analyst now wants to explore related activity over time to understand the cause and extent of the issue. Which service is designed for this investigation?',
        correct: 'Amazon Detective',
        wrong: ['Amazon Inspector', 'AWS Firewall Manager', 'AWS Artifact'],
        why: 'Amazon Detective collects and links log data so that an analyst can investigate a security finding and determine its root cause and scope. Inspector scans for vulnerabilities, Firewall Manager administers firewall rules across accounts, and AWS Artifact provides compliance reports.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-services-security-hub',
    3,
    'Several services already produce findings. What is missing is one place that collects and ranks them.',
    [
      {
        key: 'aggregate',
        question:
          'A security team receives findings from Amazon GuardDuty, Amazon Inspector and Amazon Macie in many accounts and is tired of checking each console. Which service gives a consolidated, prioritized view?',
        correct: 'AWS Security Hub',
        wrong: ['Amazon Detective', 'AWS CloudTrail', 'AWS Firewall Manager'],
        why: 'AWS Security Hub aggregates findings from AWS security services and partner products across accounts and helps prioritize them. Detective investigates an individual finding in depth, CloudTrail records API activity, and Firewall Manager manages firewall rules; none of them is the central view of findings.',
      },
      {
        key: 'standards',
        question:
          'A company wants automated checks of its AWS accounts against a set of security best-practice standards, with a score and a list of failed controls. Which service offers this?',
        correct: 'AWS Security Hub CSPM (part of AWS Security Hub)',
        wrong: ['AWS Artifact', 'Amazon GuardDuty', 'AWS Shield Advanced'],
        why: 'Security Hub runs automated security checks against standards and reports which controls pass or fail; this posture management capability of Security Hub is named Security Hub CSPM. AWS Artifact provides AWS audit reports rather than checks of a customer’s accounts, GuardDuty detects threats, and Shield Advanced handles DDoS attacks.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-security-services-service-matching',
    3,
    'Check each pairing separately: say in a few words what the service does, then compare with the description.',
    [
      {
        key: 'data-and-vulnerabilities',
        question: 'Which pairings of an AWS service with its purpose are correct?',
        right: [
          'Amazon Macie: discovering sensitive data stored in Amazon S3',
          'Amazon Inspector: scanning workloads for software vulnerabilities',
        ],
        wrong: [
          'Amazon GuardDuty: filtering malicious web requests to an application',
          'AWS WAF: detecting compromised credentials from account activity',
          'AWS Shield: storing and rotating database passwords',
        ],
        why: 'Macie finds sensitive data in S3 and Inspector finds software vulnerabilities. Filtering web requests is the job of AWS WAF, detecting compromised credentials is the job of GuardDuty, and storing and rotating passwords is done by AWS Secrets Manager; Shield is the DDoS protection service.',
      },
      {
        key: 'detect-and-investigate',
        question:
          'A new security engineer writes a summary of AWS security services. Which lines of the summary are correct?',
        right: [
          'Amazon GuardDuty: detecting threats by analyzing account and network activity',
          'Amazon Detective: investigating the root cause of a security finding',
        ],
        wrong: [
          'AWS Firewall Manager: scanning container images for vulnerabilities',
          'AWS Security Hub: absorbing DDoS attacks at the network edge',
          'Amazon Macie: issuing TLS certificates for load balancers',
        ],
        why: 'GuardDuty detects threats and Detective supports the investigation that follows. Scanning container images is done by Amazon Inspector, absorbing DDoS attacks by AWS Shield, and issuing TLS certificates by AWS Certificate Manager. Firewall Manager, Security Hub and Macie have other purposes: central rule management, aggregated findings and sensitive data discovery.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-services-marketplace',
    2,
    'The product comes from another vendor, not from AWS. Where does AWS let customers find, buy and deploy such software?',
    [
      {
        key: 'third-party-product',
        question:
          'A company already uses a particular vendor’s firewall appliance in its data center and wants the same vendor’s product for its AWS environment. Where can it find and deploy it?',
        correct: 'AWS Marketplace',
        wrong: ['AWS Artifact', 'AWS Security Hub', 'AWS Knowledge Center'],
        why: 'AWS Marketplace is a catalog of software from independent vendors, including many security products, that can be bought and deployed on AWS. AWS Artifact supplies compliance documents, Security Hub aggregates findings, and the Knowledge Center publishes answers to common questions; none of them sells third-party software.',
      },
      {
        key: 'billing',
        difficulty: 3,
        question:
          'A security manager prefers a third-party threat monitoring product to the AWS services but does not want a separate purchasing process and invoice. Which statement about AWS Marketplace applies?',
        correct: 'Products bought there are charged through the company’s AWS bill',
        wrong: [
          'Products listed there are free because AWS pays the vendors',
          'Products listed there are built and supported by AWS itself',
          'Products bought there make AWS responsible for configuring them',
        ],
        why: 'AWS Marketplace purchases appear on the AWS bill, which simplifies procurement. The products are not free as a rule, they are built and supported by their vendors rather than by AWS, and the customer remains responsible for configuring what it deploys, as the shared responsibility model says.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-services-information-sources',
    2,
    'AWS publishes security information in several places: answers to common questions, articles from its security experts, and official notices.',
    [
      {
        key: 'knowledge-center',
        difficulty: 1,
        question:
          'An administrator has a common question: how to find out why an S3 bucket policy denies access. Where does AWS publish articles that answer frequently asked questions like this?',
        correct: 'AWS Knowledge Center',
        wrong: ['AWS Artifact', 'AWS Marketplace', 'Amazon Detective'],
        why: 'The AWS Knowledge Center is a collection of articles and videos in which AWS answers the questions customers ask most often. AWS Artifact contains compliance reports and agreements, AWS Marketplace is a software catalog, and Amazon Detective is a service for investigating findings in an account.',
      },
      {
        key: 'security-blog',
        question:
          'A security architect wants to follow articles written by AWS security specialists about new security features and how to apply best practices. Which resource is intended for this?',
        correct: 'AWS Security Blog',
        wrong: ['AWS Trusted Advisor', 'AWS Health Dashboard', 'IAM credential report'],
        why: 'The AWS Security Blog publishes announcements, explanations and how-to articles from AWS security experts. Trusted Advisor checks an account against best practices, the AWS Health Dashboard reports events that affect services and accounts, and a credential report lists the IAM users of an account.',
      },
      {
        key: 'security-bulletins',
        question:
          'A widely reported software vulnerability is in the news. A company wants the official AWS statement on whether AWS services are affected. Where should it look?',
        correct: 'The security bulletins in the AWS Security Center',
        wrong: [
          'The findings list in Amazon Inspector',
          'The reports section of AWS Artifact',
          'The product listings in AWS Marketplace',
        ],
        why: 'The AWS Security Center, the AWS Cloud Security pages on the AWS website, publishes security bulletins: official notices about security events and vulnerabilities and their effect on AWS services. Inspector reports vulnerabilities in the customer’s own workloads, Artifact holds audit reports, and Marketplace lists software.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-services-trusted-advisor',
    2,
    'The need is a set of automatic checks of the account against AWS best practices, with recommendations, across more than security.',
    [
      {
        key: 'recommendations',
        question:
          'A small company wants an automatic review of its AWS account that points out security gaps, such as ports open to the whole internet, together with advice on cost and service quotas. Which service provides this?',
        correct: 'AWS Trusted Advisor',
        wrong: ['Amazon Macie', 'AWS Artifact', 'AWS Firewall Manager'],
        why: 'Trusted Advisor inspects an account and recommends improvements based on AWS best practices in categories that include security, cost optimization and service limits. Macie discovers sensitive data, AWS Artifact supplies compliance reports, and Firewall Manager administers firewall rules across accounts.',
      },
      {
        key: 'versus-inspector',
        difficulty: 4,
        question:
          'A team must choose a service that checks whether the root user has MFA and whether S3 buckets allow open access. It does not need software on its servers scanned. Which service fits this need?',
        correct: 'AWS Trusted Advisor',
        wrong: ['Amazon Inspector', 'AWS WAF', 'Amazon Detective'],
        why: 'Trusted Advisor’s security checks look at account-level settings such as MFA on the root user and bucket permissions. Amazon Inspector scans the software in workloads for vulnerabilities, which the team does not need, AWS WAF filters web requests, and Detective investigates findings.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-security-services-trusted-advisor-checks',
    3,
    'Trusted Advisor compares account settings with best practices. It does not look inside software, files or live activity.',
    [
      {
        key: 'categories',
        question: 'Which of these are categories of checks in AWS Trusted Advisor?',
        right: ['Security', 'Cost optimization', 'Fault tolerance'],
        wrong: ['Penetration testing', 'Malware removal', 'Source code review'],
        why: 'Trusted Advisor groups its checks into categories that include cost optimization, performance, security, fault tolerance, service limits and operational excellence. It reviews how an account is set up; it does not attack systems to test them, remove malware or read application source code.',
      },
      {
        key: 'security-findings',
        question: 'Which issues can AWS Trusted Advisor report through its security checks?',
        right: [
          'A security group allows unrestricted access to high-risk ports',
          'The root user of the account has no MFA enabled',
        ],
        wrong: [
          'A library on an EC2 instance has a known software vulnerability',
          'An object in Amazon S3 contains credit card numbers',
          'An IAM user is making API calls from an unusual location',
        ],
        why: 'Trusted Advisor checks configuration against best practices, such as open ports in security groups and MFA on the root user. Vulnerable software is found by Amazon Inspector, sensitive data inside S3 objects by Amazon Macie, and suspicious activity by Amazon GuardDuty.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-services-terms',
    1,
    'Recall the plain meaning of the term before looking at the options.',
    [
      {
        key: 'web-application-firewall',
        question: 'AWS WAF is a web application firewall. What does a web application firewall do?',
        correct: 'It inspects web requests and blocks those that match its rules',
        wrong: [
          'It scans the software on servers for known vulnerabilities',
          'It encrypts the data that a website stores in its database',
          'It records every API call that is made in an AWS account',
        ],
        why: 'A web application firewall examines HTTP and HTTPS requests on their way to an application and allows or blocks them according to rules. Scanning software for vulnerabilities is the job of Amazon Inspector, encrypting stored data is encryption at rest, and recording API calls is what AWS CloudTrail does.',
      },
      {
        key: 'ddos',
        question:
          'AWS Shield protects against distributed denial of service (DDoS) attacks. What is a DDoS attack?',
        correct: 'A flood of traffic from many sources meant to make a service unavailable',
        wrong: [
          'A request that carries database commands hidden in an input field',
          'A stolen password that is used to sign in from another country',
          'A program that searches stored files for personal information',
        ],
        why: 'In a DDoS attack many machines send traffic at once so that the target is overwhelmed and legitimate users cannot reach it. Database commands hidden in input describe SQL injection, a stolen password in use is a compromised credential, and searching files for personal information is what a data discovery tool does.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-services-layered-protection',
    4,
    'Separate the needs, match each to the service built for it, and check what each tier or service does not include.',
    [
      {
        key: 'flood-and-injection',
        question:
          'Before a product launch, a shop expects two kinds of attack on its website: floods of network traffic meant to knock it offline, and requests that carry SQL injection attempts. Which pairing of services addresses them?',
        correct: 'AWS Shield for the traffic floods; AWS WAF for the injection attempts',
        wrong: [
          'AWS WAF for the traffic floods; Amazon Inspector for the injection attempts',
          'AWS Shield for the traffic floods; Amazon GuardDuty for the injection attempts',
          'Amazon GuardDuty for the traffic floods; AWS WAF for the injection attempts',
        ],
        why: 'Shield is the DDoS protection service, and AWS WAF blocks web requests whose content matches rules such as SQL injection patterns. Amazon Inspector reports vulnerable software and GuardDuty reports signs of threats; both produce findings and neither stands in the path of traffic to stop a flood or filter a request.',
      },
      {
        key: 'request-flood-lowest-cost',
        difficulty: 5,
        question:
          'A ticket site behind a load balancer was slowed by huge numbers of ordinary-looking web requests from a few thousand IP addresses. It wants to limit how many requests each address may send. It does not need a DDoS response team or cost protection, and wants the lowest-cost option that meets the need. Which option is it?',
        correct:
          'AWS WAF with rate-based rules, keeping the Shield Standard protection it already has',
        wrong: [
          'A subscription to AWS Shield Advanced, which includes application layer protections',
          'AWS Shield Standard alone, which limits web requests per address automatically',
          'AWS Firewall Manager alone, which limits web requests per address across accounts',
        ],
        why: 'Limiting requests per address is a rule about web requests, which AWS WAF provides. Shield Advanced would also help against request floods, but it is a subscription whose extras the site has said it does not need. Shield Standard covers common network-level attacks, not per-address limits on web requests. Firewall Manager only distributes rules and inspects nothing itself.',
      },
      {
        key: 'vendor-and-response-team',
        difficulty: 5,
        question:
          'A bank’s policy requires the intrusion prevention product of the vendor it already uses on premises. Procurement wants the charge on the AWS bill. Separately, the bank wants DDoS protection from AWS that includes access to AWS DDoS specialists during an attack. Which combination satisfies all of this?',
        correct: 'The vendor’s product from AWS Marketplace, with AWS Shield Advanced',
        wrong: [
          'The vendor’s product from AWS Marketplace, with AWS Shield Standard',
          'AWS WAF in place of the vendor’s product, with AWS Shield Advanced',
          'The vendor’s product from AWS Artifact, with AWS Shield Advanced',
        ],
        why: 'Third-party security products are sold in AWS Marketplace and billed through AWS, and the Shield Response Team comes only with Shield Advanced. Shield Standard is automatic but includes no access to specialists. Replacing the vendor’s product with AWS WAF breaks the bank’s policy, and AWS Artifact offers compliance documents, not software.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-security-services-detection-design',
    5,
    'Decide what is still missing: a way to find weaknesses, a way to notice attacks, or a place where results come together.',
    [
      {
        key: 'add-what-is-missing',
        question:
          'A company already runs Amazon GuardDuty. An audit adds two requirements: servers must be checked continuously for software with known vulnerabilities, and those results must appear in one prioritized list together with the GuardDuty findings. Which addition meets both requirements?',
        correct: 'Amazon Inspector, with findings from both services viewed in AWS Security Hub',
        wrong: [
          'Amazon Inspector, with findings from both services viewed in Amazon Detective',
          'AWS Trusted Advisor, with findings from both services viewed in AWS Security Hub',
          'Amazon Macie, with findings from both services viewed in AWS Security Hub',
        ],
        why: 'Inspector is the service that scans workloads for known software vulnerabilities, and Security Hub is where findings from several services are gathered and ranked. Detective is used to investigate one finding in depth, not as the combined list. Trusted Advisor checks account settings and Macie looks for sensitive data; neither scans server software.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-security-services-combined-needs',
    4,
    'Write down one service for each stated need, then see which options are on your list.',
    [
      {
        key: 'organization-wide',
        question:
          'A company with 25 accounts in AWS Organizations has three needs: the same web request filtering rules in every account, including future ones; detection of credentials that are being misused; and one prioritized list of security findings for all accounts. Which services does it need?',
        right: ['AWS Firewall Manager', 'Amazon GuardDuty', 'AWS Security Hub'],
        wrong: ['Amazon Macie', 'AWS Artifact', 'Amazon Inspector'],
        why: 'Firewall Manager applies AWS WAF rules across an organization and to new accounts, GuardDuty detects misuse of credentials, and Security Hub gathers and ranks findings across accounts. Macie discovers sensitive data, AWS Artifact supplies compliance documents and Inspector scans for vulnerabilities; none of the three needs asks for those.',
      },
      {
        key: 'new-vulnerability',
        question:
          'A serious flaw in a widely used software library is announced. A team wants the official AWS statement on whether AWS services are affected, and wants to know which of its own servers contain the library. Which sources serve these two goals?',
        right: [
          'The AWS security bulletins, for the statement about AWS services',
          'Amazon Inspector findings, for the affected servers',
        ],
        wrong: [
          'AWS Artifact reports, for the statement about AWS services',
          'Amazon Macie findings, for the affected servers',
          'AWS Trusted Advisor checks, for the affected servers',
        ],
        why: 'AWS publishes its position on vulnerabilities in security bulletins, and Inspector scans the customer’s workloads for software with known vulnerabilities. Artifact reports are periodic audit documents, not notices about new flaws. Macie examines data in Amazon S3 and Trusted Advisor examines account settings, so neither can say what software a server contains.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const securityComplianceQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awsf-shared-responsibility': sharedResponsibility,
  'awsf-security-governance': securityGovernance,
  'awsf-access-management': accessManagement,
  'awsf-security-services': securityServices,
};
