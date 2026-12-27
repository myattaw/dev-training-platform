import type { LessonSource } from '@pracstack/content-model';
import { doc, json, text } from '../helpers';

const VERSIONS = 'AWS services and exam guide CLF-C02 as of December 2026';

export const securityComplianceLessons: readonly LessonSource[] = [
  {
    skillId: 'awsf-shared-responsibility',
    version: 1,
    versions: VERSIONS,
    summary:
      'The shared responsibility model divides security work between AWS, which secures the infrastructure, and the customer, who secures what it builds and stores there; knowing where the line runs for each service tells you what is yours to do.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'When a company runs its own data center, every security task is its own: locks on the doors, fire suppression, disposing of old disks, updating server software, deciding who may log in. When the same company uses AWS, some of that work is done by AWS and some remains with the company. The shared responsibility model is the rule that says which is which. It matters because a task that each side assumes the other is doing is a task nobody does.',
      },
      {
        kind: 'paragraph',
        text: 'The model has two halves, and AWS describes them with two short phrases:',
      },
      {
        kind: 'list',
        items: [
          'Security OF the cloud is the responsibility of AWS. "The cloud" here means the infrastructure that all services run on: buildings, power and cooling, physical servers and storage devices, the network between data centers, and the virtualization software (the hypervisor) that lets many customers share one physical machine without seeing each other.',
          'Security IN the cloud is the responsibility of the customer. It covers whatever the customer puts into AWS and however the customer sets it up: its data, the identities and permissions in its account, the operating systems and applications it installs, its firewall rules, and its choices about encryption.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'A simple test works for almost every case: responsibility follows control. A customer cannot walk into an AWS data center or log in to a hypervisor, so those cannot be customer tasks. AWS does not know which of your files are confidential or which of your employees should see them, so those cannot be AWS tasks.',
      },
      {
        kind: 'paragraph',
        text: 'The line between the halves is not in the same place for every service. A virtual machine is a service where AWS hands over a lot of control, so the customer has a lot to secure. A managed database or a serverless function keeps more of the stack on the AWS side. The more AWS manages, the less the customer has to secure, but two things never cross the line: the customer always answers for its own data and for who has access to it.',
      },
      {
        kind: 'list',
        items: [
          'Amazon EC2 (virtual machines; an infrastructure service): AWS secures the facility, hardware and hypervisor. The customer secures the guest operating system (the operating system inside the virtual machine), the software installed on it, the firewall rules (security groups), and its data and access.',
          'Amazon RDS (managed relational databases): AWS additionally operates the database host, its operating system and the installation of database software updates. The customer manages database users and their permissions, the network rules that decide who may connect, encryption settings, and its data.',
          'AWS Lambda (serverless functions) and storage services such as Amazon S3: AWS operates everything up to and including the platform. The customer secures its code or content, the permissions it grants, and how it configures the service.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Some controls are neither purely AWS nor purely customer. The model calls them shared controls: both parties do the same kind of work, each for the layer it runs.',
      },
    ],
    concepts: [
      {
        term: 'Security of the cloud (AWS)',
        text: 'AWS protects the global infrastructure: Regions, Availability Zones and edge locations, the buildings and their physical access controls, the hardware and its lifecycle (including destroying retired storage devices), the network, and the software that runs the services themselves.',
      },
      {
        term: 'Security in the cloud (customer)',
        text: 'The customer protects its content and configuration: classifying and encrypting data, managing identities and credentials, setting permissions on resources, configuring network access, and maintaining any operating system or application it controls.',
      },
      {
        term: 'Shared controls',
        text: 'Controls that apply to both layers. Patch management: AWS patches the infrastructure, the customer patches guest operating systems and applications. Configuration management: AWS configures its infrastructure devices, the customer configures its own operating systems, databases and applications. Awareness and training: each organization trains its own employees.',
      },
      {
        term: 'Inherited controls',
        text: 'Controls a customer receives entirely from AWS without doing anything, because they exist only at the infrastructure level. Physical and environmental controls (guards, fences, fire suppression, power) are the standard example.',
      },
      {
        term: 'Customer-specific controls',
        text: 'Controls that depend only on what the customer builds, such as deciding how its applications separate one group of users from another or which data may leave a particular environment. AWS has no part in them.',
      },
      {
        term: 'Guest operating system',
        text: 'The operating system running inside a virtual machine, as opposed to the host system underneath. On Amazon EC2 the customer chooses it, administers it and updates it. On managed and serverless services the customer never sees an operating system, and AWS maintains it.',
      },
      {
        term: 'Managed service',
        text: 'A service where AWS operates more of the stack on the customer’s behalf. Managed does not mean "secured for you in every respect": access rules, encryption choices and the data itself stay with the customer.',
      },
    ],
    examples: [
      {
        title: 'Sorting a task list for a virtual machine',
        goal: 'A travel agency runs its booking site on one Amazon EC2 instance. Its new operations lead writes down every security task she can think of and marks who does each.',
        code: text(`Task                                              Who
------------------------------------------------  --------
Guard the building the server is in               AWS
Replace a failing disk in the physical host       AWS
Keep the hypervisor up to date                    AWS
Install updates for the instance's Linux system   Customer
Update the web server software on the instance    Customer
Allow only ports 80 and 443 in the security group Customer
Decide which staff may log in to the instance     Customer
Encrypt the booking records                       Customer`),
        steps: [
          'Start with what the agency cannot reach: the building, the physical host and the hypervisor. Those are security of the cloud.',
          'Everything inside the virtual machine is under the agency’s control, so the operating system and the web server software are the agency’s to update.',
          'The security group is a firewall that AWS provides but the agency configures. Providing the feature is the AWS part; choosing the rules is the customer part.',
          'Access and data are always on the customer side, whatever the service.',
        ],
      },
      {
        title: 'The same database on two services',
        goal: 'A school district compares running its student database on a virtual machine with running it on Amazon RDS, to see which tasks it would give up.',
        code: text(`Task                                   On Amazon EC2   On Amazon RDS
-------------------------------------  --------------  -------------
Physical hardware and facility         AWS             AWS
Host operating system updates          District        AWS
Database software installation         District        AWS
Database user accounts and privileges  District        District
Which networks may connect             District        District
Whether storage is encrypted           District        District
The student records themselves         District        District`),
        steps: [
          'The first row never changes: hardware and facilities are AWS for every service.',
          'The second and third rows are the ones that move. On a managed database service the district no longer administers a server, so AWS takes over the operating system and the database software.',
          'The last four rows do not move. They are decisions about who may see the records and how the records are protected, which only the district can make.',
          'The district still has work on RDS, but less of it, and what remains is the part that requires knowing the district’s own data.',
        ],
      },
      {
        title: 'What is left with a serverless function',
        goal: 'A florist replaces a small always-on server with one AWS Lambda function that resizes product photos. What does the florist still have to secure?',
        code: text(`AWS manages                         Florist manages
----------------------------------  -----------------------------------
Data centers and hardware           The function's code
Servers and their operating system  Libraries bundled with that code
The managed language runtime        Permissions the function is granted
Scaling and placement of the code   The photos and who may read them`),
        steps: [
          'Serverless does not mean there are no servers; it means the florist does not manage them. AWS runs and patches them.',
          'The florist wrote the code and chose its libraries, so flaws in either are the florist’s to fix.',
          'The function runs with permissions that the florist grants through IAM. Granting more than the function needs is a customer-side mistake.',
          'The photos are the florist’s data, and access to them is the florist’s decision, exactly as on any other service.',
        ],
      },
    ],
    mistakes: [
      {
        title: '"It is a managed service, so AWS secures it"',
        text: 'AWS secures the part of a managed service that it operates. Settings that the customer chooses, such as making a storage bucket readable by everyone or allowing any network to reach a database, remain the customer’s responsibility. Most cloud data leaks come from customer configuration, not from a failure of the infrastructure.',
      },
      {
        title: 'Expecting AWS to update the operating system of an EC2 instance',
        text: 'AWS patches the hosts under a virtual machine. It has no access to what runs inside the machine, so guest operating system and application updates are customer work. If nobody in the company schedules them, they do not happen.',
      },
      {
        title: 'Treating shared controls as joint work on the same thing',
        text: 'Shared does not mean that AWS and the customer cooperate on one system. It means the same category of control exists on both sides. AWS patches its layer and the customer patches its layer; AWS trains its staff and the customer trains its staff.',
      },
      {
        title: 'Thinking serverless removes all security duties',
        text: 'With serverless services the infrastructure work disappears from the customer’s list, but code, permissions and data do not. A function with a vulnerable library or excessive permissions is insecure no matter how well the platform is run.',
      },
      {
        title: 'Assuming AWS protects or classifies customer data by itself',
        text: 'AWS provides encryption and access control features but does not decide which data is sensitive or who should read it. The customer classifies its data, chooses the protections and manages the permissions on every service.',
      },
    ],
    patterns: [
      {
        title: 'Using the model when choosing a service',
        text: 'A team with little time for operations can reduce its security workload by preferring managed and serverless services, where AWS carries more of the stack. A team that needs full control of the operating system chooses virtual machines and accepts the extra duties that come with them.',
      },
    ],
    docs: [
      doc(
        'Shared responsibility (Security Pillar, AWS Well-Architected Framework)',
        'https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html',
      ),
      doc(
        'Security in Amazon EC2',
        'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-security.html',
      ),
      doc(
        'Security in Amazon RDS',
        'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.html',
      ),
      doc(
        'Security in AWS Lambda',
        'https://docs.aws.amazon.com/lambda/latest/dg/lambda-security.html',
      ),
    ],
  },
  {
    skillId: 'awsf-security-governance',
    version: 1,
    versions: VERSIONS,
    summary:
      'Governance and compliance on AWS rest on a few ideas: evidence that controls exist, encryption of data in transit and at rest, and records of what happened and how things are configured; this lesson shows where each comes from.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Three words come up constantly in cloud security. Security is protecting systems and data. Governance is the set of rules an organization gives itself about how its systems may be used, and the means of enforcing them. Compliance is being able to show that requirements set by someone else, such as a law, a regulator or an industry standard, are met. Showing is the important word: compliance runs on evidence, usually reports and logs.',
      },
      {
        kind: 'paragraph',
        text: 'Compliance follows the shared responsibility model. AWS has its infrastructure and services examined by independent auditors, and customers can use the resulting reports as evidence for the part AWS runs. The customer must separately show that what it built on top meets the requirement. Reports about AWS are downloaded from AWS Artifact, a free self-service portal in the console that also holds agreements a customer can accept with AWS.',
      },
      {
        kind: 'paragraph',
        text: 'Requirements are not the same for everyone. They vary in three ways:',
      },
      {
        kind: 'list',
        items: [
          'By location: privacy and data residency laws differ between countries. The customer chooses the AWS Region where its content is stored, and AWS does not move content out of that Region unless the customer does, so choosing the Region is how a location requirement is met.',
          'By industry: health care, payment cards and government work each have their own rules, for example HIPAA for health information in the United States, PCI DSS for payment card data, and FedRAMP for United States federal agencies. GDPR is a privacy regulation for personal data of people in the European Union.',
          'By service: each compliance program covers a list of AWS services, and the lists differ. AWS publishes which services are in scope for which program; a service that was launched recently may not have been assessed yet.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Encryption turns readable data into unreadable data that only someone with the right key can turn back. Data has two states that are protected separately. Data in transit is moving over a network, for example from a browser to a website, and is protected with TLS, the protocol behind HTTPS. Data at rest is stored, for example in a file, a disk volume or a database, and is protected by encrypting what is written to storage. Being able to switch on both with managed services, without building key systems, is one of the security benefits of the cloud. Others are inheriting the physical protection of AWS facilities, fine-grained access control, and the fact that every action passes through an API and can therefore be recorded and checked automatically.',
      },
      {
        kind: 'paragraph',
        text: 'Three services produce the records that governance depends on, and each answers a different question:',
      },
      {
        kind: 'list',
        items: [
          'Amazon CloudWatch answers "how is it behaving?". It collects metrics (numbers measured over time), logs and alarms.',
          'AWS CloudTrail answers "who did what?". It records the API calls made in an account: the identity, the time, the source address and the action.',
          'AWS Config answers "how is it set up, and how was it set up before?". It records the configuration of resources over time and evaluates it against rules.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'AWS also offers services that protect and watch an environment: Amazon Inspector looks for vulnerabilities, Amazon GuardDuty detects threats, AWS Shield protects against floods of traffic meant to overwhelm a site, and AWS Security Hub gathers findings in one place. The lesson on security services covers how to choose among them.',
      },
    ],
    concepts: [
      {
        term: 'AWS Artifact',
        text: 'The portal for compliance documents about AWS: audit reports from independent auditors, such as SOC reports and ISO certifications, and agreements, such as the Business Associate Addendum used with HIPAA. It shows what AWS does; it does not assess the customer’s own workloads.',
      },
      {
        term: 'Encryption in transit and at rest',
        text: 'In transit: the connection is encrypted with TLS so that intercepted traffic cannot be read. At rest: stored data is encrypted so that a copy of the storage cannot be read without the key. A system usually needs both, because each covers a risk the other does not.',
      },
      {
        term: 'AWS Key Management Service (AWS KMS)',
        text: 'A managed service for creating encryption keys and controlling who may use them. Many AWS services that store data use KMS keys to encrypt it at rest, and each use of a key can be recorded.',
      },
      {
        term: 'AWS Certificate Manager (ACM)',
        text: 'Provides and renews the TLS certificates that services such as load balancers and content delivery distributions need to offer HTTPS. ACM is about encryption in transit; KMS is mostly about encryption at rest.',
      },
      {
        term: 'AWS CloudHSM',
        text: 'Hardware security modules (tamper-resistant devices that hold keys) dedicated to one customer, who manages the keys in them. It is chosen when a rule demands single-tenant key hardware under the customer’s control; otherwise KMS is the simpler choice.',
      },
      {
        term: 'Where security logs are captured and kept',
        text: 'CloudTrail captures API activity; its event history shows the last 90 days of management events, and a trail delivers ongoing log files to an Amazon S3 bucket for long retention. VPC Flow Logs capture information about network traffic in a virtual network. Amazon CloudWatch Logs is the central store for logs from applications and from AWS services. Some services also write their own access logs to Amazon S3.',
      },
      {
        term: 'AWS Config',
        text: 'Keeps an inventory of resources with the history of their configuration, and rules that mark each resource as compliant or noncompliant with a required setting. It reports; it does not block the change that made a resource noncompliant. That makes it a detective control, like an alarm. A preventive control stops the action: a service control policy is one, and unlike an IAM policy inside an account it cannot be removed by that account’s administrators.',
      },
      {
        term: 'Access reports',
        text: 'The IAM credential report is a downloadable list of every IAM user in an account and the state of each credential: password and access key age and last use, and whether MFA is on. IAM Access Analyzer examines policies and reports resources, such as storage buckets and roles, that can be reached from outside the account or organization.',
      },
      {
        term: 'AWS Organizations and AWS Control Tower',
        text: 'AWS Organizations groups many accounts under central management; its service control policies set the upper limit of what the identities in member accounts may do. AWS Control Tower uses Organizations to set up a multi-account environment with recommended controls already in place.',
      },
    ],
    examples: [
      {
        title: 'Answering an audit questionnaire',
        goal: 'A payroll software company receives a questionnaire from a large prospect. For each question it notes where the evidence comes from.',
        code: text(`Question from the prospect                      Evidence
----------------------------------------------  ------------------------------
Are the data centers physically secured?        AWS audit report (AWS Artifact)
Is AWS certified against ISO 27001?             Certificate (AWS Artifact)
Who can administer your production account?     Our IAM credential report
Is payroll data encrypted where it is stored?   Our KMS and storage settings
Do you keep a record of administrative actions? Our CloudTrail logs in S3
Is anything shared outside your organization?   Our IAM Access Analyzer findings`),
        steps: [
          'The first two questions are about infrastructure that AWS operates, so the company answers with documents from AWS Artifact.',
          'The remaining questions are about the company’s own account. No AWS report can answer them; the evidence has to come from the company’s configuration and logs.',
          'This split is the shared responsibility model applied to compliance: AWS proves its half, the customer proves its own.',
        ],
      },
      {
        title: 'Three questions after a surprise change',
        goal: 'A storage bucket holding invoices was briefly readable by the public last week. The team wants to know what happened and prevent a repeat.',
        code: text(`Question                                         Service
-----------------------------------------------  -----------------
Which identity changed the bucket, and when?     AWS CloudTrail
What were the bucket's settings before and       AWS Config
after, and is it compliant with our rule now?
Did downloads from the bucket spike that day?    Amazon CloudWatch
Can anything else be reached from outside?       IAM Access Analyzer`),
        steps: [
          'An API call made the change, so the record of the call (who, when, from where) is in CloudTrail.',
          'The before-and-after settings are configuration history, which is what AWS Config records. A Config rule can also keep flagging any bucket that allows public reading.',
          'Request counts are a metric, which makes them a CloudWatch question.',
          'Access Analyzer answers the wider question of what else is exposed, by analyzing the policies on resources.',
        ],
      },
      {
        title: 'Encrypting one request path',
        goal: 'A clinic’s appointment site sends a patient’s details from the browser to a load balancer, then to an application that stores them in a database. Mark the protection for each stage.',
        code: json(`{
  "browserToLoadBalancer": {
    "state": "in transit",
    "protection": "HTTPS (TLS)",
    "awsService": "AWS Certificate Manager supplies the certificate"
  },
  "databaseStorage": {
    "state": "at rest",
    "protection": "storage encryption",
    "awsService": "AWS KMS manages the key"
  },
  "nightlyBackupFiles": {
    "state": "at rest",
    "protection": "storage encryption",
    "awsService": "AWS KMS manages the key"
  }
}`),
        steps: [
          'While the details travel across the internet they are in transit. TLS protects them, and the load balancer needs a certificate, which ACM provides and renews.',
          'Once written to the database they are at rest. The database storage is encrypted with a key managed in KMS.',
          'Backups are stored data too, so they need encryption at rest as much as the live database does.',
          'If the clinic’s regulator insisted on key hardware used by nobody else, CloudHSM would replace KMS as the place the keys live.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Treating AWS certifications as the customer’s own',
        text: 'An audit report about AWS covers the infrastructure and services, not the applications a customer builds. A company on AWS inherits evidence for the lower layers and must still demonstrate compliance for its own configuration, access and data handling.',
      },
      {
        title: 'Mixing up CloudTrail, CloudWatch and AWS Config',
        text: 'The names are similar and the jobs are not. CloudTrail is the audit trail of API calls. CloudWatch is monitoring: metrics, logs and alarms. Config is the record and evaluation of resource configuration. Ask whether the question is "who did it", "how is it performing" or "how is it configured".',
      },
      {
        title: 'Assuming every service is covered by every compliance program',
        text: 'Each program lists the services it covers. Before putting regulated data into a service, check that the service is in scope for the program that matters, especially for services that are new.',
      },
      {
        title: 'Encrypting only one state of the data',
        text: 'HTTPS protects data on the network but not the copy written to disk; storage encryption protects the disk but not the connection. Requirements usually name both, and they are provided by different services.',
      },
      {
        title: 'Expecting AWS to choose where data lives',
        text: 'AWS does not read a customer’s legal obligations and place data accordingly. The customer selects the Region, and with it the country, in which its content is stored.',
      },
    ],
    docs: [
      doc(
        'What is AWS Artifact?',
        'https://docs.aws.amazon.com/artifact/latest/ug/what-is-aws-artifact.html',
      ),
      doc(
        'What is AWS CloudTrail?',
        'https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html',
      ),
      doc(
        'What is AWS Config?',
        'https://docs.aws.amazon.com/config/latest/developerguide/WhatIsConfig.html',
      ),
      doc(
        'What is Amazon CloudWatch?',
        'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/WhatIsCloudWatch.html',
      ),
      doc(
        'AWS Key Management Service',
        'https://docs.aws.amazon.com/kms/latest/developerguide/overview.html',
      ),
      doc(
        'What is AWS Certificate Manager?',
        'https://docs.aws.amazon.com/acm/latest/userguide/acm-overview.html',
      ),
      doc(
        'What is AWS CloudHSM?',
        'https://docs.aws.amazon.com/cloudhsm/latest/userguide/introduction.html',
      ),
      doc(
        'IAM credential reports',
        'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_getting-report.html',
      ),
      doc(
        'IAM Access Analyzer',
        'https://docs.aws.amazon.com/IAM/latest/UserGuide/what-is-access-analyzer.html',
      ),
      doc(
        'What is AWS Organizations?',
        'https://docs.aws.amazon.com/organizations/latest/userguide/orgs_introduction.html',
      ),
      doc(
        'What is AWS Control Tower?',
        'https://docs.aws.amazon.com/controltower/latest/userguide/what-is-control-tower.html',
      ),
    ],
  },
  {
    skillId: 'awsf-access-management',
    version: 1,
    versions: VERSIONS,
    summary:
      'AWS Identity and Access Management decides who can sign in to an account and what they may do there; using it well means protecting the root user, granting least privilege, and preferring temporary credentials to long-lived ones.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Every request to AWS, whether a click in the console or a call from a program, raises two questions. Authentication asks who is making the request and whether they can prove it. Authorization asks whether that identity is allowed to do this. AWS Identity and Access Management (IAM) is the service that answers both for an AWS account. It is free, and it is global: identities are not tied to a Region.',
      },
      {
        kind: 'paragraph',
        text: 'An account starts with exactly one identity, the root user, which signs in with the email address and password used to create the account. The root user can do anything in the account, and its permissions cannot be reduced with IAM policies. That makes it both necessary and dangerous, so the rule is to protect it and then not use it for normal work.',
      },
      {
        kind: 'list',
        items: [
          'Turn on multi-factor authentication (MFA) for the root user and use a long, unique password.',
          'Do not create access keys for the root user; delete any that exist.',
          'Do not share the root credentials, and keep them somewhere safe for the rare occasions they are needed.',
          'Create a separate administrative identity for everyday work.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'A short list of tasks can be done only by the root user. Examples for an account that stands alone (not part of an organization): changing the root user’s email address or password, closing the account, restoring access when the only administrator has removed their own permissions, turning on IAM access to billing information, and registering as a seller in the Reserved Instance Marketplace. Creating users, launching servers and other daily work never needs it.',
      },
      {
        kind: 'paragraph',
        text: 'Everyone and everything else gets an IAM identity. An IAM user represents one person or application and has long-term credentials. An IAM group is a set of users that share permissions. An IAM role has no credentials of its own: an identity that is trusted to use it assumes the role and receives temporary credentials that expire. Roles are how AWS services, applications and people from other accounts get access.',
      },
      {
        kind: 'paragraph',
        text: 'Permissions are written in policies, documents that list allowed or denied actions on resources. A new identity can do nothing until a policy allows it. The guiding rule is least privilege: grant only what the task needs, so that a mistake or a stolen credential can do limited harm.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'For people, AWS recommends signing in through AWS IAM Identity Center with temporary credentials instead of creating an IAM user per person. IAM users remain for cases that cannot use it.',
      },
    ],
    concepts: [
      {
        term: 'Users, groups and roles',
        text: 'A user is a single identity with its own password or access keys. A group collects users so that a policy attached once applies to all members; groups cannot contain roles or other groups. A role is assumed for a limited time and is the right identity for an AWS service, such as a virtual machine that must read from storage, because no credential has to be stored.',
      },
      {
        term: 'Managed and custom policies',
        text: 'AWS managed policies are written and maintained by AWS for common jobs, such as read-only access to one service, and can be attached but not edited. Customer managed policies, also called custom policies, are written by the customer to grant exactly the actions and resources its situation requires. When no AWS managed policy is narrow enough, least privilege calls for a custom one.',
      },
      {
        term: 'Multi-factor authentication (MFA)',
        text: 'Signing in with two different kinds of proof: something you know (the password) and something you have (an authenticator app, a security key or a hardware device). A stolen password is then not enough. MFA should be enabled for the root user and for every person who signs in.',
      },
      {
        term: 'Passwords, password policy and access keys',
        text: 'A password signs a person in to the console. The account’s IAM password policy sets rules such as minimum length and expiry for IAM user passwords; it does not cover the root user or access keys. An access key (an access key ID plus a secret access key) signs requests from the command line and from programs. Access keys are long-term credentials: keep them out of source code, rotate them, and prefer roles so that none are needed.',
      },
      {
        term: 'AWS IAM Identity Center and federation',
        text: 'IAM Identity Center gives a workforce one sign-in to all the AWS accounts and applications assigned to them. Federation means trusting an external identity provider, such as a company directory, to authenticate people, so employees use their existing corporate identity instead of a new AWS password. Identity Center can hold the users itself or connect to such a provider.',
      },
      {
        term: 'Cross-account roles',
        text: 'To let an identity from account A work in account B, account B creates a role that trusts account A. The visitor assumes the role and gets temporary credentials limited to the role’s permissions. Account B keeps control and can withdraw access by changing or deleting the role.',
      },
      {
        term: 'Amazon Cognito',
        text: 'Identity for the users of an application the customer builds: sign-up, sign-in and sign-in through social or corporate identity providers for web and mobile apps. Cognito is for an app’s customers; IAM Identity Center is for the company’s own staff accessing AWS.',
      },
      {
        term: 'AWS Secrets Manager and Parameter Store',
        text: 'Places to keep secrets out of code. Secrets Manager stores secrets such as database passwords and API keys encrypted and can rotate them automatically. Parameter Store, a capability of AWS Systems Manager, stores configuration values and encrypted strings in a hierarchy; it suits settings and simple secrets but does not rotate them by itself.',
      },
    ],
    examples: [
      {
        title: 'Setting up access for a three-person team',
        goal: 'A design studio opens its first AWS account. The owner wants two designers to upload files and one bookkeeper to see costs, and wants the root user out of daily use.',
        code: text(`Identity          Kind        Permissions
----------------  ----------  ------------------------------------------
root user         root        everything; MFA on, no access keys, locked away
owner (admin)     person      administrator, with MFA
Designers         group       upload and read in the studio's file storage
  - Priya, Tomas  members     inherit the group's permissions
Bookkeeping       group       read-only access to billing and cost data
  - Wen           member      inherits the group's permissions`),
        steps: [
          'The root user is secured first and then set aside. The owner works with a separate administrative identity that has MFA.',
          'Permissions are attached to groups, not to individuals. When a third designer joins, adding them to the Designers group is the whole job.',
          'Each group gets only what its work needs: designers cannot see billing, and the bookkeeper cannot change files. That is least privilege.',
          'If the studio later has several accounts, IAM Identity Center would give each person one sign-in across all of them.',
        ],
      },
      {
        title: 'A custom policy when the managed one is too broad',
        goal: 'An intern must be able to view the objects in one storage bucket of scanned receipts. The AWS managed read-only policy for the storage service would expose every bucket in the account.',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:ListBucket"],
      "Resource": [
        "arn:aws:s3:::studio-scanned-receipts",
        "arn:aws:s3:::studio-scanned-receipts/*"
      ]
    }
  ]
}`),
        steps: [
          'A policy is a list of statements. This one has a single statement with the effect `Allow`.',
          '`Action` names what may be done: reading objects and listing the bucket. Nothing about deleting or uploading appears, so those stay denied.',
          '`Resource` names where: one bucket and the objects in it. Other buckets are not mentioned, so the intern cannot read them.',
          'You are not expected to write policies at this level, only to recognize that a customer managed policy can be narrower than an AWS managed one.',
        ],
      },
      {
        title: 'Choosing how each party gets in',
        goal: 'A logistics company lists everyone and everything that needs access and picks the mechanism for each.',
        code: text(`Who needs access                               Mechanism
---------------------------------------------  ---------------------------------
200 employees, 9 AWS accounts                  IAM Identity Center, federated
                                               with the company directory, MFA
Tracking app on virtual machines -> storage    IAM role attached to the machines
Consultant's AWS account -> our test account   Cross-account IAM role
Drivers signing in to the delivery mobile app  Amazon Cognito
Database password used by the tracking app     AWS Secrets Manager, rotated
App settings such as the map service address   Parameter Store`),
        steps: [
          'Employees already have corporate identities, so the company federates them through IAM Identity Center instead of creating hundreds of IAM users.',
          'The application runs on AWS compute, so a role supplies temporary credentials and no key is stored on the machines.',
          'The consultant keeps their own account and assumes a role in the company’s account; the company decides the permissions and can end the access.',
          'Drivers are users of an app, not of AWS, which is the job of Cognito. The password and the settings live in the two stores built for them, not in code.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using the root user for everyday work',
        text: 'The root user has unlimited power and cannot be restricted by IAM policies, so every sign-in is a risk. Secure it with MFA, create no access keys for it, and use it only for the few tasks that require it.',
      },
      {
        title: 'Sharing one user among several people',
        text: 'A shared user makes it impossible to tell who did what, and the password cannot be changed without disrupting everyone. Give each person an identity and use groups to share permissions instead.',
      },
      {
        title: 'Putting access keys in code or on servers',
        text: 'Keys written into source code travel to every copy of the code and are a frequent cause of account compromise. Applications on AWS should use roles; secrets that must exist belong in Secrets Manager or Parameter Store.',
      },
      {
        title: 'Granting broad permissions "to be safe"',
        text: 'Administrator access for a task that needs to read one bucket is convenient and dangerous. Start with the minimum and add permissions when a real need appears.',
      },
      {
        title: 'Confusing Cognito with IAM Identity Center',
        text: 'Both sign people in, but for different audiences. Identity Center is for employees who need access to AWS accounts and business applications. Cognito is for the end users of an application the company has built.',
      },
    ],
    docs: [
      doc('What is IAM?', 'https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html'),
      doc(
        'Security best practices in IAM',
        'https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html',
      ),
      doc(
        'AWS account root user and the tasks that require it',
        'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_root-user.html',
      ),
      doc(
        'Root user best practices',
        'https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html',
      ),
      doc(
        'What is IAM Identity Center?',
        'https://docs.aws.amazon.com/singlesignon/latest/userguide/what-is.html',
      ),
      doc(
        'What is AWS Secrets Manager?',
        'https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html',
      ),
      doc(
        'AWS Systems Manager Parameter Store',
        'https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html',
      ),
      doc(
        'What is Amazon Cognito?',
        'https://docs.aws.amazon.com/cognito/latest/developerguide/what-is-amazon-cognito.html',
      ),
    ],
  },
  {
    skillId: 'awsf-security-services',
    version: 1,
    versions: VERSIONS,
    summary:
      'AWS offers a family of security services, each built for one job: blocking bad web requests, absorbing traffic floods, detecting threats, finding vulnerabilities and sensitive data, and collecting the results; this lesson teaches how to pick the right one.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'The customer half of the shared responsibility model is a lot of work, and AWS sells services that help with it. Their names are easy to mix up, so the useful skill is matching a need to a service. It helps to sort them by what they do: some protect by blocking something harmful, some detect by noticing a problem, and some help respond or keep an overview.',
      },
      {
        kind: 'paragraph',
        text: 'Two terms first. A web application firewall inspects the individual requests sent to a website or API and blocks those that match a rule, for example a request carrying an attempt at SQL injection (smuggling database commands into an input field) or cross-site scripting (planting script code in a page). A distributed denial of service (DDoS) attack is different: many machines send a flood of traffic to make a site unavailable. The first is about the content of requests, the second about their volume.',
      },
      {
        kind: 'list',
        items: [
          'Protect: AWS WAF filters web requests with rules. AWS Shield defends against DDoS attacks. AWS Firewall Manager applies WAF rules, Shield Advanced protections and other firewall settings centrally across the accounts of an organization.',
          'Detect: Amazon GuardDuty watches activity for signs of a threat. Amazon Inspector scans workloads for software vulnerabilities. Amazon Macie finds sensitive data in Amazon S3. AWS Trusted Advisor compares account settings with best practices.',
          'Investigate and oversee: Amazon Detective helps analyze the cause of a finding. AWS Security Hub collects findings from the other services in one prioritized view.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'AWS Shield has two tiers. Shield Standard protects every AWS customer automatically, at no additional charge, against the most common network-level DDoS attacks. Shield Advanced is a paid subscription for those who need more: expanded protection for the resources they choose, detailed visibility into attacks, access to the AWS Shield Response Team, and protection against the extra usage charges an attack can cause.',
      },
      {
        kind: 'paragraph',
        text: 'AWS is not the only source of security tools. AWS Marketplace is a catalog where independent vendors sell software that runs on AWS, including firewalls, endpoint protection and monitoring products. A company that already relies on a vendor’s product elsewhere can buy the same product there, and the charge appears on its AWS bill.',
      },
      {
        kind: 'paragraph',
        text: 'Finally, AWS publishes security information in several places. The AWS Knowledge Center holds articles that answer the questions customers ask most often. The AWS Security Blog carries articles by AWS security specialists about new features and good practice. The AWS Security Center, the AWS Cloud Security area of the AWS website, links to security bulletins (official notices about vulnerabilities and security events), compliance resources and guidance.',
      },
    ],
    concepts: [
      {
        term: 'AWS WAF',
        text: 'A web application firewall. Rules inspect HTTP and HTTPS requests and allow, block or count them based on content, origin or request rate. It protects web-facing resources such as load balancers, API endpoints and content delivery distributions.',
      },
      {
        term: 'AWS Shield',
        text: 'DDoS protection. Standard is automatic and free of additional charge; Advanced is a subscription with expanded protection, attack visibility, the Shield Response Team and cost protection. Standard covers the common network-level floods; a flood made of ordinary-looking web requests is limited with rate-based rules in AWS WAF, or with the application layer protections of Shield Advanced.',
      },
      {
        term: 'AWS Firewall Manager',
        text: 'Central administration, not a firewall. It applies and maintains rules for AWS WAF, Shield Advanced, security groups and similar protections across all accounts in AWS Organizations, including accounts and resources added later.',
      },
      {
        term: 'Amazon GuardDuty',
        text: 'Threat detection. It continuously analyzes records of account and network activity, using threat intelligence and anomaly detection, and reports findings such as credentials used in an unusual way or a server talking to a known malicious address. There are no rules for the customer to write.',
      },
      {
        term: 'Amazon Inspector',
        text: 'Vulnerability management. It automatically scans workloads, such as virtual machines, container images and functions, for software with known vulnerabilities and for unintended network exposure, so that weaknesses can be fixed before they are exploited.',
      },
      {
        term: 'Amazon Macie',
        text: 'Sensitive data discovery. It examines objects in Amazon S3 with machine learning and pattern matching and reports where personal or financial information is stored. It looks at content, which permission checks do not.',
      },
      {
        term: 'Amazon Detective and AWS Security Hub',
        text: 'Detective links related log data so an analyst can trace a finding back to its cause and see how far a problem reaches. Security Hub brings the findings of GuardDuty, Inspector, Macie and partner products together across accounts and prioritizes them; the capability that checks accounts against security standards and scores the result is named Security Hub CSPM, so you will see both names.',
      },
      {
        term: 'AWS Trusted Advisor',
        text: 'Automated checks of an account against AWS best practices, in categories that include cost optimization, performance, security, fault tolerance, service limits and operational excellence. Its security checks flag things like firewall rules open to the whole internet or a root user without MFA. A few checks are available to every account; the full set requires Business Support+ or higher.',
      },
    ],
    examples: [
      {
        title: 'A security plan for a ticket shop',
        goal: 'A concert ticket seller lists its worries before a big sale and matches each to a service.',
        code: text(`Worry                                               Service
--------------------------------------------------  -------------------
Requests that try to inject database commands       AWS WAF
A traffic flood meant to take the shop offline      AWS Shield
Outdated software packages on our servers           Amazon Inspector
Someone using a stolen credential in our account    Amazon GuardDuty
Customer ID scans left in the wrong storage bucket  Amazon Macie
Too many consoles to check every morning            AWS Security Hub`),
        steps: [
          'The first worry is about what a request contains, so it needs request inspection: AWS WAF.',
          'The second is about volume. Shield Standard already applies; the seller would consider Shield Advanced if it wanted the response team and cost protection during the sale.',
          'Outdated packages are weaknesses that exist before any attack, which is what Inspector looks for. A stolen credential being used is an attack in progress, which is what GuardDuty looks for.',
          'Macie is the only one of these that looks inside stored files. Security Hub adds no new detection; it puts the findings of the others in one list.',
        ],
      },
      {
        title: 'From a finding to its cause',
        goal: 'A university’s cloud team follows one incident through the services involved.',
        code: text(`1. Amazon GuardDuty   finding: a research server is contacting an address
                      known for distributing malware
2. AWS Security Hub   the finding appears, ranked high, next to an
                      Amazon Inspector finding for the same server
3. Amazon Inspector   that finding: an old library with a known vulnerability
4. Amazon Detective   timeline: which role the server used, what it
                      accessed, when the unusual traffic began`),
        steps: [
          'GuardDuty notices the behavior. It does not explain how the server got into that state.',
          'Security Hub shows the GuardDuty finding together with what other services know about the same resource, which points to a likely entry route.',
          'Inspector had already reported the weakness; fixing it earlier would have prevented the incident.',
          'Detective is used last, to work out scope and cause. Each service has one job, and they are meant to be combined.',
        ],
      },
      {
        title: 'Reading a Trusted Advisor summary',
        goal: 'A bakery chain opens Trusted Advisor for the first time and reads the results.',
        code: text(`Category           Check                                        Status
-----------------  -------------------------------------------  ----------
Security           MFA on root account                          action
Security           Security groups: unrestricted ports          action
Security           Storage bucket permissions                   ok
Service limits     Virtual machine quota                        warning
Cost optimization  Idle load balancers                          needs plan`),
        steps: [
          'Trusted Advisor reports on how the account is set up. The two security items marked for action are configuration gaps the bakery can close itself.',
          'It also covers topics outside security, such as approaching a service quota.',
          'Some checks need a higher AWS Support plan before their results are shown.',
          'It does not scan the software on servers (Inspector), read file contents (Macie) or watch live activity (GuardDuty).',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using WAF and Shield as synonyms',
        text: 'Both sit in front of applications, but they stop different things. AWS WAF judges individual web requests by rules. AWS Shield absorbs floods of traffic. A site can need both.',
      },
      {
        title: 'Swapping GuardDuty and Inspector',
        text: 'Inspector finds weaknesses: software that could be exploited. GuardDuty finds threats: behavior that suggests something is being exploited or misused now. One is a health check, the other an alarm.',
      },
      {
        title: 'Thinking Firewall Manager is another firewall',
        text: 'Firewall Manager inspects no traffic. It is the tool for applying the same WAF, Shield Advanced and security group settings to many accounts from one place.',
      },
      {
        title: 'Expecting Security Hub to detect things by itself',
        text: 'Security Hub is mainly a collector and prioritizer: without services such as GuardDuty and Inspector feeding it, there is little to show beyond its own best-practice checks.',
      },
      {
        title: 'Believing only AWS-made tools can be used on AWS',
        text: 'Thousands of third-party products, many of them for security, are available in AWS Marketplace and are billed through the AWS account. The customer still configures and operates them.',
      },
    ],
    docs: [
      doc(
        'What is AWS WAF?',
        'https://docs.aws.amazon.com/waf/latest/developerguide/waf-chapter.html',
      ),
      doc(
        'How AWS Shield and Shield Advanced work',
        'https://docs.aws.amazon.com/waf/latest/developerguide/ddos-overview.html',
      ),
      doc(
        'AWS Firewall Manager',
        'https://docs.aws.amazon.com/waf/latest/developerguide/fms-chapter.html',
      ),
      doc(
        'What is Amazon GuardDuty?',
        'https://docs.aws.amazon.com/guardduty/latest/ug/what-is-guardduty.html',
      ),
      doc(
        'What is Amazon Inspector?',
        'https://docs.aws.amazon.com/inspector/latest/user/what-is-inspector.html',
      ),
      doc(
        'What is Amazon Macie?',
        'https://docs.aws.amazon.com/macie/latest/user/what-is-macie.html',
      ),
      doc(
        'What is Amazon Detective?',
        'https://docs.aws.amazon.com/detective/latest/userguide/what-is-detective.html',
      ),
      doc(
        'Introduction to AWS Security Hub CSPM',
        'https://docs.aws.amazon.com/securityhub/latest/userguide/what-is-securityhub.html',
      ),
      doc(
        'AWS Trusted Advisor',
        'https://docs.aws.amazon.com/awssupport/latest/user/trusted-advisor.html',
      ),
      doc(
        'What is AWS Marketplace?',
        'https://docs.aws.amazon.com/marketplace/latest/buyerguide/what-is-marketplace.html',
      ),
    ],
  },
];
