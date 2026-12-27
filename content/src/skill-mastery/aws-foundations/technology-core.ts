import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Core technology (CLF-C02 tasks 3.1 to 3.4): ways of deploying and operating,
 * the global infrastructure, compute services and database services.
 * Recognition and choice only: nothing here configures or troubleshoots.
 */

const deployingOperating: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-deploying-operating-access-methods',
    1,
    'Ask who or what is doing the work: a person in a browser, a person or script in a terminal, or application code.',
    [
      {
        key: 'browser-exploration',
        question:
          'A new employee wants to look around a service for the first time, clicking through pages in a web browser to see which resources exist. Which way of accessing AWS fits best?',
        correct: 'The AWS Management Console',
        wrong: [
          'The AWS Command Line Interface (AWS CLI)',
          'An AWS software development kit (SDK)',
          'An AWS CloudFormation template',
        ],
        why: 'The AWS Management Console is the web interface: it needs no installation and shows services visually, which suits learning and occasional checks. The AWS CLI is typed commands in a terminal, an SDK is a library used from application code, and a CloudFormation template describes resources to create; none of them is a point-and-click way to explore.',
      },
      {
        key: 'nightly-shell-script',
        difficulty: 2,
        question:
          'An administrator wants a shell script that runs every night from a terminal session and lists storage resources. The administrator does not want to write a program in a language such as Python or Java. Which tool fits?',
        correct: 'The AWS Command Line Interface (AWS CLI)',
        wrong: [
          'An AWS software development kit (SDK)',
          'The AWS Management Console',
          'The AWS Console Mobile Application',
        ],
        why: 'The AWS CLI turns AWS API calls into terminal commands, so they can be placed in a shell script and scheduled. An SDK does the same job from inside a program written in a programming language, which the administrator wants to avoid. The console and the mobile application are operated by a person and cannot be scheduled as a script.',
      },
      {
        key: 'application-code',
        difficulty: 2,
        question:
          'Developers are writing a Java application that must store uploaded files in AWS from within its own code, using ordinary Java objects and methods. What should the application use?',
        correct: 'The AWS SDK for Java',
        wrong: [
          'The AWS Management Console',
          'An AWS CloudFormation template',
          'The AWS Console Mobile Application',
        ],
        why: 'An SDK is a library for one programming language: it lets application code call AWS services with native objects and methods and takes care of signing requests and retrying. The console and the mobile application are for people, not for code. A CloudFormation template creates infrastructure; it is not how a running application uploads a file.',
      },
      {
        key: 'common-ground',
        difficulty: 3,
        question:
          'Which statement correctly describes what the AWS Management Console, the AWS CLI and the AWS SDKs have in common?',
        correct: 'Each one is a way of sending requests to the AWS service APIs',
        wrong: [
          'Each one must be installed on a computer before it can be used',
          'Each one signs in with a long-term access key and secret key',
          'Each one works only from a network inside an AWS data center',
        ],
        why: 'Every AWS service is controlled through its API, and the console, the CLI and the SDKs are three front ends to the same APIs. The console runs in a browser with nothing to install and is used with a user name, password and MFA rather than access keys. All three work over the internet from anywhere, subject to permissions.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-deploying-operating-infrastructure-as-code',
    2,
    'Infrastructure as code means the environment is described in files. Which option works from such a description?',
    [
      {
        key: 'identical-environments',
        question:
          'A team must create test, staging and production environments that are identical, each with dozens of resources, and wants the definition kept in version control where changes can be reviewed. Which approach fits?',
        correct: 'Describe the resources in an AWS CloudFormation template',
        wrong: [
          'Create the resources in the console from a written checklist',
          'Type AWS CLI commands by hand for each of the environments',
          'Create the resources from the AWS Console Mobile Application',
        ],
        why: 'AWS CloudFormation is the AWS infrastructure as code service: a template file describes the resources, and deploying it three times gives three matching environments. The file can live in version control and be reviewed like any code. A checklist, hand-typed commands and the mobile application all depend on a person repeating steps exactly, which is where environments drift apart.',
      },
      {
        key: 'programming-language',
        question:
          'Developers want to define their AWS infrastructure in a programming language they already know, such as TypeScript or Python, using loops and reusable classes, and have it provisioned through AWS CloudFormation. Which tool is designed for this?',
        correct: 'AWS Cloud Development Kit (AWS CDK)',
        wrong: [
          'AWS Command Line Interface (AWS CLI)',
          'AWS Elastic Beanstalk',
          'AWS Systems Manager',
        ],
        why: 'The AWS CDK lets developers model infrastructure in a general-purpose programming language and then turns that code into CloudFormation templates to deploy. The CLI runs individual commands rather than describing a whole environment. Elastic Beanstalk deploys a web application onto infrastructure it chooses, and Systems Manager operates servers that already exist.',
      },
      {
        key: 'what-a-stack-is',
        difficulty: 3,
        question:
          'What does AWS CloudFormation do when it is given a template that describes a network, two servers and a database?',
        correct:
          'It creates the resources as one stack that can later be updated or deleted as a unit',
        wrong: [
          'It prints the console steps that an administrator should then carry out manually',
          'It runs the template as a startup script on every server that already exists',
          'It compares existing resources with the template and only reports the differences',
        ],
        why: 'CloudFormation reads the template, works out the order in which resources depend on each other, and creates them together as a stack. Changing the template updates the stack, and deleting the stack removes its resources. It does the provisioning itself; it is not a documentation generator, a script runner on servers or a reporting-only tool.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-deploying-operating-one-time-or-repeatable',
    3,
    'How often will this be done, and what does a mistake cost? Rare and harmless favors doing it by hand; frequent or critical favors automation.',
    [
      {
        key: 'single-lookup',
        difficulty: 2,
        question:
          'An analyst needs to check, once, which Region a single storage bucket is in to answer a question from a colleague. Which approach takes the least effort?',
        correct: 'Look at the bucket in the AWS Management Console',
        wrong: [
          'Write an AWS CloudFormation template for the bucket',
          'Build a small application with an AWS SDK',
          'Create an AWS CDK project that describes the bucket',
        ],
        why: 'A one-time lookup is exactly what the console is good at: sign in, open the bucket, read the answer. Writing a template, an SDK program or a CDK project costs far more time than the task and pays off only when something has to be done repeatedly or consistently.',
      },
      {
        key: 'per-customer-setup',
        question:
          'An operations team creates the same fifteen resources for every new customer, several times a month. Twice, a step was missed and a customer environment was configured differently. Which change addresses the cause?',
        correct: 'Define the resources once as a template and deploy it for each customer',
        wrong: [
          'Have two people perform the console steps together each time',
          'Store screenshots of each console step in the team wiki',
          'Perform the steps from the AWS Console Mobile Application',
        ],
        why: 'The cause is that a person repeats many manual steps. A repeatable process, such as a CloudFormation template deployed per customer, produces the same result every time and takes minutes. A second person, screenshots or a different user interface keep the process manual, so it stays slow and can still go wrong.',
      },
      {
        key: 'rebuild-elsewhere',
        difficulty: 4,
        question:
          'A company wants to be able to rebuild its whole environment quickly and exactly in a different Region if the current one becomes unavailable. Which practice, prepared in advance, makes this most reliable?',
        correct: 'Keeping the infrastructure defined as code that can be deployed in any Region',
        wrong: [
          'Keeping screenshots of every console page of the current environment',
          'Giving every engineer administrator access so more people can help',
          'Buying a higher AWS Support plan so that AWS rebuilds the environment',
        ],
        why: 'Infrastructure defined as code is a tested, repeatable description of the environment, so recreating it elsewhere is one deployment rather than days of manual work under pressure. Screenshots still require error-prone clicking, broad administrator access adds risk without adding repeatability, and AWS Support advises but does not rebuild customer environments.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-deploying-operating-deployment-models',
    1,
    'Where does the application run: only in the cloud, only in the organization’s own data center, or in both, connected?',
    [
      {
        key: 'bank-both-sides',
        question:
          'A bank keeps its core ledger system on servers in its own data center and runs a new mobile banking backend on AWS. The two are connected and work together. Which deployment model is this?',
        correct: 'Hybrid deployment',
        wrong: [
          'Cloud deployment',
          'On-premises (private cloud) deployment',
          'Multi-Region deployment',
        ],
        why: 'A hybrid deployment connects cloud resources with infrastructure that stays in the organization’s own data center, as here. A cloud deployment would run everything in the cloud, and an on-premises deployment would run everything in the bank’s own facilities. Multi-Region describes using several AWS Regions; it says nothing about a company data center.',
      },
      {
        key: 'all-in-cloud',
        question: 'Which statement describes a cloud (cloud-based) deployment model?',
        correct: 'Every part of the application runs in the cloud, with no company data center',
        wrong: [
          'Virtualization tools manage resources inside the company’s own data center',
          'Cloud resources are connected to systems that stay in a company data center',
          'The application runs in two or more AWS Regions at the same time',
        ],
        why: 'In a cloud deployment the whole application runs in the cloud, whether it was built there or migrated. Virtualization in the company’s own data center is the on-premises (private cloud) model, and cloud resources connected to a data center is the hybrid model. Using several Regions is an architecture choice inside the cloud, not a deployment model.',
      },
      {
        key: 'own-facility-only',
        difficulty: 2,
        question:
          'A research institute must keep every system inside its own facility. It uses virtualization and self-service management tools there to use its hardware more efficiently. Which deployment model is this?',
        correct: 'On-premises (private cloud) deployment',
        wrong: ['Hybrid deployment', 'Cloud deployment', 'Multi-cloud deployment'],
        why: 'Running everything in your own facility with virtualization and resource management tools is the on-premises model, sometimes called a private cloud. Nothing here runs with a cloud provider, so it is neither a cloud nor a hybrid deployment, and multi-cloud would mean using several cloud providers.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-deploying-operating-operations-services',
    2,
    'Separate three jobs: deploying an application for you, operating many servers, and placing AWS hardware in your own building.',
    [
      {
        key: 'upload-the-code',
        question:
          'Developers have a Python web application. They want to upload the code and have servers, load balancing, scaling and health monitoring set up for them, while still being able to see and adjust the underlying resources. Which service fits?',
        correct: 'AWS Elastic Beanstalk',
        wrong: ['AWS CloudFormation', 'AWS Systems Manager', 'AWS Outposts'],
        why: 'Elastic Beanstalk takes application code and provisions and manages the environment that runs it, and the resources it creates stay visible in the account. With CloudFormation the team would have to write the template that describes all of those resources. Systems Manager operates existing servers, and Outposts is AWS hardware for a customer site.',
      },
      {
        key: 'fleet-patching',
        question:
          'An operations team must view, patch and run commands on hundreds of Amazon EC2 instances and on servers in its own data center from one place. Which service is built for this?',
        correct: 'AWS Systems Manager',
        wrong: [
          'AWS Elastic Beanstalk',
          'AWS CloudFormation',
          'AWS Cloud Development Kit (AWS CDK)',
        ],
        why: 'Systems Manager is the operations service for fleets of servers: it gives one place to see them, patch them and run commands on them, for EC2 instances and for on-premises servers alike. Elastic Beanstalk deploys web applications, while CloudFormation and the CDK create infrastructure; none of them patches operating systems across a fleet.',
      },
      {
        key: 'aws-in-the-factory',
        difficulty: 3,
        question:
          'A factory needs to run AWS compute and storage inside its own building, managed with the same AWS APIs and tools it uses in the cloud, because its machines need responses within a few milliseconds. Which offering fits?',
        correct: 'AWS Outposts',
        wrong: ['AWS Direct Connect', 'AWS Local Zones', 'AWS Elastic Beanstalk'],
        why: 'AWS Outposts is AWS-managed hardware installed at the customer’s site and operated as an extension of an AWS Region, which makes it a hybrid option. Direct Connect is only a network link to AWS. A Local Zone is AWS infrastructure near a city, not inside the customer’s building, and Elastic Beanstalk deploys applications in the cloud.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-deploying-operating-connectivity',
    2,
    'Does the traffic travel over the public internet (encrypted or not), or over a private line that bypasses it?',
    [
      {
        key: 'quick-encrypted-link',
        question:
          'A small office needs an encrypted connection between its network and its resources on AWS. It must be ready this week and use the internet connection the office already has. Which option fits?',
        correct: 'AWS Site-to-Site VPN',
        wrong: ['AWS Direct Connect', 'AWS Outposts', 'Amazon CloudFront'],
        why: 'A Site-to-Site VPN creates an encrypted tunnel over the existing internet connection and can be set up quickly. Direct Connect is a dedicated physical connection that takes longer to establish and does not use the internet. Outposts places AWS hardware on site, and CloudFront delivers content to end users; neither links an office network to AWS.',
      },
      {
        key: 'dedicated-private-line',
        difficulty: 3,
        question:
          'A company transfers large volumes of data between its data center and AWS all day. It wants a dedicated private connection that does not travel over the public internet and gives consistent network performance. Which option fits?',
        correct: 'AWS Direct Connect',
        wrong: ['AWS Site-to-Site VPN', 'The public internet with HTTPS', 'AWS Systems Manager'],
        why: 'Direct Connect is a dedicated network connection from the customer’s premises to AWS that bypasses the public internet, which gives more consistent performance for steady, heavy traffic. A VPN and plain HTTPS both travel over the internet, so their performance varies with it. Systems Manager operates servers; it is not a network connection.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-deploying-operating-programmatic-and-code',
    2,
    'Sort the options into tools a person operates by hand and tools that code or files drive.',
    [
      {
        key: 'programmatic-access',
        question:
          'A company wants to call AWS services from scripts and applications instead of having a person click. Which options provide programmatic access?',
        right: ['The AWS Command Line Interface (AWS CLI)', 'The AWS SDKs'],
        wrong: [
          'The AWS Management Console',
          'The AWS Console Mobile Application',
          'The AWS Health Dashboard',
        ],
        why: 'Programmatic access means software calls the AWS APIs. The CLI does this from commands and scripts, and the SDKs do it from application code. The console and the mobile application are graphical interfaces operated by a person, and the AWS Health Dashboard is a page that reports the status of AWS services.',
      },
      {
        key: 'benefits-of-code',
        difficulty: 3,
        question:
          'Which are benefits of defining infrastructure as code rather than creating it by hand in the console?',
        right: [
          'The same environment can be created again consistently in another account or Region',
          'Changes to the infrastructure can be reviewed and tracked in version control',
        ],
        wrong: [
          'AWS takes over responsibility for securing whatever the template creates',
          'Resources that are created from a template are billed at a lower rate',
          'A template removes the need for permissions to create the resources',
        ],
        why: 'A template is a repeatable description, so it yields the same result wherever it is deployed, and because it is a file it can be versioned and reviewed. It changes nothing about the shared responsibility model, prices or permissions: the customer still secures its configuration, pays the normal rates and needs IAM permissions for every resource created.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-deploying-operating-service-recognition',
    3,
    'For each statement, check that the service named really does the job described.',
    [
      {
        key: 'hybrid-operations',
        question:
          'A company runs servers both on AWS and in its own data center. Which statements correctly describe a service it could use?',
        right: [
          'AWS Outposts runs AWS infrastructure inside the company’s data center',
          'AWS Systems Manager manages and patches servers on AWS and on premises',
        ],
        wrong: [
          'AWS Elastic Beanstalk extends an AWS Region into the company’s data center',
          'AWS CloudFormation installs operating system patches on running servers',
          'AWS CDK provides a dedicated network connection from the data center to AWS',
        ],
        why: 'Outposts brings AWS hardware and services to the customer’s site, and Systems Manager operates servers wherever they run. Elastic Beanstalk deploys web applications in the cloud, CloudFormation provisions resources from templates rather than patching servers, and the CDK is a way to write infrastructure as code. The dedicated network connection is AWS Direct Connect.',
      },
      {
        key: 'repeatable-provisioning',
        difficulty: 2,
        question:
          'A team wants to describe its AWS resources in files so the same setup can be deployed again and again. Which options are designed for this?',
        right: ['AWS CloudFormation', 'AWS Cloud Development Kit (AWS CDK)'],
        wrong: ['AWS Management Console', 'AWS Trusted Advisor', 'AWS Console Mobile Application'],
        why: 'CloudFormation templates and CDK code are both infrastructure as code: files that describe resources and can be deployed repeatedly, with the CDK producing CloudFormation templates behind the scenes. The console and the mobile application are manual interfaces, and Trusted Advisor inspects an account and recommends improvements rather than provisioning anything.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-deploying-operating-change-control',
    4,
    'Which option leaves one written description of the environment that is checked before a change and still true after it?',
    [
      {
        key: 'reviewed-before-applied',
        question:
          'A security team sets three rules for changes to production infrastructure: each change is written down before it happens, a second person approves it first, and it can be reproduced exactly later. Engineers currently work in the console. Which approach meets all three rules?',
        correct: 'Change infrastructure only by editing templates kept in version control',
        wrong: [
          'Change infrastructure in the console and record each change in a log afterwards',
          'Change infrastructure with AWS CLI commands typed by an approved engineer',
          'Change infrastructure in the console while a second engineer watches',
        ],
        why: 'A template in version control is the change in written form: it exists before anything happens, a reviewer can approve the exact difference, and deploying the same version reproduces the result. A log written afterwards is neither prior nor reproducible. Hand-typed commands and a watching colleague give approval of a person, not of a recorded, repeatable change.',
      },
      {
        key: 'hand-fix-during-outage',
        question:
          'During an outage an engineer corrects a setting in the console on a resource that was created from an AWS CloudFormation template. The team builds all of its environments from that template. What should happen next to keep the environments consistent?',
        correct: 'Make the same correction in the template so it remains the single description',
        wrong: [
          'Nothing, because CloudFormation copies console changes back into the template',
          'Repeat the console correction by hand in every other environment',
          'Delete the template, because the resource no longer matches what it describes',
        ],
        why: 'CloudFormation does not write manual changes back into a template, so after a console fix the template describes something that no longer exists. Updating the template restores one source of truth and carries the fix to every environment built from it. Repeating the fix by hand brings back the manual process, and deleting the template throws away repeatability altogether.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-deploying-operating-close-calls',
    5,
    'Two options can do the job. Check each stated constraint against both and see which one fails the fewest.',
    [
      {
        key: 'script-or-template',
        question:
          'A team builds a thirty-resource environment for every project. Environments must be updated when the design changes and removed completely, with nothing left behind, when a project ends. One engineer proposes a shell script of AWS CLI commands, another an AWS CloudFormation template. Which is the better fit, measured by the least custom logic for the team to write?',
        correct:
          'The template, because a stack tracks its resources and updates or deletes them as a unit',
        wrong: [
          'The script, because running it again updates what exists and removes what is unused',
          'The script, because CloudFormation is unable to delete the resources it has created',
          'The template, because templates create resources faster than AWS CLI commands do',
        ],
        why: 'Both can create the resources, so creation does not decide. Updating and clean removal do: CloudFormation records what belongs to a stack and works out what to change or delete, while a script simply runs its commands again and the team would have to write the update and cleanup logic itself. CloudFormation can delete what it created, and speed of creation is not the reason to choose it.',
      },
      {
        key: 'little-infrastructure-work',
        question:
          'Three developers with no infrastructure experience must put a standard web application into production this week. It needs load balancing and scaling, and the developers want to be able to inspect the servers later. Which option is the best fit, measured by the least infrastructure work for the team?',
        correct: 'AWS Elastic Beanstalk, which builds the environment from the uploaded code',
        wrong: [
          'AWS CloudFormation, which builds the environment from a template the team writes',
          'AWS Systems Manager, which patches and runs commands on servers that exist',
          'The AWS Management Console, where the team creates each resource by hand',
        ],
        why: 'Elastic Beanstalk and CloudFormation can both produce a load-balanced, scaling environment, and in both cases the servers stay visible in the account. The difference is who designs it: Elastic Beanstalk does so from the code, while CloudFormation needs a template describing every resource, which this team is not equipped to write in a week. Systems Manager operates servers but does not build the environment, and the console means the most manual work.',
      },
      {
        key: 'link-within-days',
        question:
          'A company needs a connection from its data center to its AWS resources. The connection must be working within days, the traffic must be encrypted, the volume is small and the budget is low. Consistent network performance is not required. Which option meets every requirement at the lowest cost?',
        correct: 'AWS Site-to-Site VPN, an encrypted tunnel over the existing internet link',
        wrong: [
          'AWS Direct Connect, because a dedicated line is the quickest option to install',
          'AWS Direct Connect, because a small volume of traffic makes a dedicated line cheap',
          'AWS Outposts, because hardware on site removes the need for any connection',
        ],
        why: 'A Site-to-Site VPN is encrypted, uses the internet connection that is already there and can be ready quickly at low cost. Direct Connect is the nearly right answer for a different situation: a dedicated line takes much longer to establish and is justified by heavy, steady traffic that needs consistent performance, which is not the case here. Outposts is AWS hardware on site and itself depends on a connection to its Region.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-deploying-operating-combined-needs',
    4,
    'Take the needs one at a time and match each to the tool whose job it is.',
    [
      {
        key: 'plant-and-cloud',
        question:
          'A manufacturer keeps its production-control system in the plant, because machines need answers within milliseconds, and runs reporting on AWS. It wants AWS-managed compute inside the plant, and a dedicated network path that avoids the internet for a large nightly transfer to AWS. Which services meet these two needs?',
        right: ['AWS Outposts', 'AWS Direct Connect'],
        wrong: ['AWS Local Zones', 'AWS Site-to-Site VPN', 'AWS Elastic Beanstalk'],
        why: 'Outposts is AWS-managed hardware at the customer’s site, which covers compute inside the plant, and Direct Connect is the dedicated connection that does not use the internet. A Local Zone is an AWS facility near a city, not in the plant. A Site-to-Site VPN travels over the internet, and Elastic Beanstalk deploys web applications in the cloud.',
      },
      {
        key: 'three-needs-three-tools',
        question:
          'A retailer has three needs: patch 300 servers, split between Amazon EC2 and its own data center, from one place; create the same store network in twelve Regions; and call AWS services from a .NET application. Which statements match a tool to one of these needs correctly?',
        right: [
          'AWS Systems Manager for patching the servers in both locations',
          'AWS CloudFormation for creating the same network in each Region',
        ],
        wrong: [
          'AWS Elastic Beanstalk for patching the servers in both locations',
          'The AWS CLI as the library that the .NET application calls',
          'AWS Outposts for creating the same network in each Region',
        ],
        why: 'Systems Manager operates servers on AWS and on premises, and a CloudFormation template deployed twelve times gives twelve identical networks. Elastic Beanstalk deploys web applications; it is not a patching service. The CLI is a command-line tool, while the library an application calls is an SDK. Outposts is hardware for a customer site and has nothing to do with repeating a design across Regions.',
      },
    ],
  ),
];

const globalInfrastructure: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-global-infrastructure-building-blocks',
    1,
    'Order the pieces by size: a data center, a group of data centers, a geographic area, and the small sites that sit close to users.',
    [
      {
        key: 'what-a-region-is',
        question: 'Which statement correctly describes what an AWS Region is?',
        correct: 'A separate geographic area that contains multiple isolated Availability Zones',
        wrong: [
          'A single data center that has its own power supply and cooling',
          'A site in a city that caches content close to the people who use it',
          'A group of AWS accounts whose charges appear on a single bill',
        ],
        why: 'A Region is a geographic area, such as one around Frankfurt or Sydney, made up of several Availability Zones that are isolated from each other. A single data center is only part of an Availability Zone, a caching site near users is an edge location, and accounts grouped for one bill describes AWS Organizations, not infrastructure.',
      },
      {
        key: 'what-an-az-is',
        question: 'Which statement correctly describes what an Availability Zone is?',
        correct: 'One or more data centers with independent power and networking inside a Region',
        wrong: [
          'A geographic area that is made up of several Regions on one continent',
          'A caching site that Amazon CloudFront uses to serve content to users',
          'A private network that a customer defines inside an AWS account',
        ],
        why: 'An Availability Zone is one or more discrete data centers in a Region with their own power, cooling and networking, so a failure in one zone does not take down another. Zones sit inside Regions, not the other way around. The caching site is an edge location, and the customer-defined private network is a VPC.',
      },
      {
        key: 'many-small-sites',
        difficulty: 2,
        question:
          'AWS operates sites in many cities, far more numerous than Regions, that Amazon CloudFront uses to cache content near the people requesting it. What are these sites called?',
        correct: 'Edge locations',
        wrong: ['Availability Zones', 'AWS Local Zones', 'AWS Outposts'],
        why: 'Edge locations are the points of presence used by services such as CloudFront to serve content with low latency. Availability Zones are the data center groups inside a Region where workloads run. Local Zones place compute and storage near a city rather than caching content, and Outposts is AWS hardware at a customer’s own site.',
      },
      {
        key: 'how-they-nest',
        difficulty: 2,
        question:
          'Which statement correctly describes how Regions, Availability Zones and data centers relate to each other?',
        correct:
          'A Region contains several Availability Zones, each made of one or more data centers',
        wrong: [
          'An Availability Zone contains several Regions, each made of one data center',
          'A Region contains exactly one Availability Zone and uses edge locations as backups',
          'An edge location contains several Regions that share one private network',
        ],
        why: 'The nesting goes from large to small: a Region holds multiple Availability Zones, and each zone consists of one or more data centers. No Region is built from a single zone, and edge locations are separate small sites for content delivery, not backups for zones and not containers for Regions.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-global-infrastructure-multi-az',
    2,
    'What is the largest thing that can fail without the application stopping? Check whether the design has a copy outside it.',
    [
      {
        key: 'two-servers-one-zone',
        question:
          'A web application runs on two servers in a single Availability Zone. The company wants it to keep running if that zone has an outage, with as little added complexity as possible. What should it do?',
        correct: 'Run the servers in at least two Availability Zones in the same Region',
        wrong: [
          'Move both servers to a larger instance size in the same Availability Zone',
          'Add a third server next to the others in the same Availability Zone',
          'Cache the application at edge locations by using Amazon CloudFront',
        ],
        why: 'Two servers in one Availability Zone still share that zone’s fate. Spreading them over two or more zones in the Region removes the zone as a single point of failure with little extra complexity. Bigger or additional servers in the same zone fail together with it, and a cache of static content cannot run the application.',
      },
      {
        key: 'why-zones-are-independent',
        difficulty: 3,
        question:
          'Why does spreading an application across Availability Zones protect it from the failure of a data center?',
        correct: 'The zones are physically separate and do not share power, cooling or networking',
        wrong: [
          'The zones are in different countries and so fall under different laws',
          'AWS copies every resource to all zones in the Region automatically',
          'The zones are virtual labels for rooms inside one large building',
        ],
        why: 'Availability Zones are built in separate locations with independent power, cooling and network connections, so a fire, flood or power failure in one is unlikely to affect another. They are all in the same Region, not in different countries. AWS does not copy resources between zones for you: the customer chooses to deploy in more than one.',
      },
      {
        key: 'replication-between-zones',
        difficulty: 3,
        question:
          'An architect worries that keeping a database copy in a second Availability Zone will be too slow, because every write must reach both copies. Which fact about Availability Zones addresses this concern?',
        correct: 'Zones in a Region are linked by private, high-bandwidth, low-latency connections',
        wrong: [
          'Zones in a Region are linked only by the public internet, which is fast enough',
          'Zones in a Region are thousands of kilometers apart, so writes are queued',
          'Zones in a Region cannot exchange data, so each copy is written separately',
        ],
        why: 'The Availability Zones of a Region are close enough, and connected by fast private fiber, that data can be replicated between them synchronously. They are far enough apart to avoid sharing a disaster, but not thousands of kilometers. The links are AWS’s own network, not the public internet, and resources in different zones communicate freely.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-global-infrastructure-multi-region',
    3,
    'Multiple Availability Zones cover the loss of a data center. Which requirement here goes beyond what one Region can offer?',
    [
      {
        key: 'regional-disaster',
        question:
          'A company’s business continuity policy says its ordering system must be recoverable even if a natural disaster affects the entire area of the Region it runs in. What does this require?',
        correct: 'Keeping a copy of the data and the ability to run the system in a second Region',
        wrong: [
          'Spreading the system across a third Availability Zone in the same Region',
          'Caching the ordering pages at edge locations with Amazon CloudFront',
          'Moving the system to larger instances with more memory in the same Region',
        ],
        why: 'Availability Zones protect against the loss of a data center, but they all sit in the same geographic area. Surviving an event that affects the whole Region requires a second Region, far away. A third zone stays inside the affected area, cached pages cannot take orders, and larger instances fail along with the Region.',
      },
      {
        key: 'distant-users',
        question:
          'An interactive application is hosted in one Region in the United States. Its responses are different for every user and cannot be cached. Users in Australia and Germany report that it feels slow. What addresses the cause?',
        correct: 'Deploying the application in Regions close to each group of users',
        wrong: [
          'Adding more Availability Zones within the United States Region',
          'Using larger instances for the servers in the United States Region',
          'Keeping a standby copy of the database in a second Availability Zone',
        ],
        why: 'The delay comes from distance: every request crosses an ocean and back. Running the application in Regions near the users shortens that path, which is the low-latency reason for using several Regions. More zones, bigger servers or a standby database in the same Region leave the distance unchanged.',
      },
      {
        key: 'records-stay-in-country',
        question:
          'A national law requires that citizens’ tax records are stored and processed only inside the country. AWS has a Region in that country. How should the tax agency meet the requirement?',
        correct: 'Keep the records only in the Region that is inside the country',
        wrong: [
          'Keep the records in any Region, because they are encrypted at rest',
          'Keep the records in the cheapest Region and serve them from local edge locations',
          'Spread the records across Regions on three continents for durability',
        ],
        why: 'This is data sovereignty: where data may physically reside. Choosing the in-country Region meets it, because AWS does not move customer data out of a Region unless the customer does. Encryption does not change where data is stored, edge locations only cache copies of content that lives elsewhere, and spreading data abroad breaks the law directly.',
      },
      {
        key: 'who-moves-data',
        difficulty: 4,
        question:
          'A customer stores files in one Region and is asked by an auditor whether AWS might copy them to other Regions. Which statement is correct?',
        correct: 'The files stay in that Region unless the customer copies or replicates them',
        wrong: [
          'The files are replicated by AWS to every Region to make them durable',
          'The files are moved by AWS each month to the Region with the lowest price',
          'The files are kept at edge locations and so have no home Region',
        ],
        why: 'Regions are isolated from each other, and data placed in a Region stays there until the customer chooses to copy or replicate it elsewhere. Durability inside a Region comes from storing data across its Availability Zones, not from other Regions. AWS never relocates data for price reasons, and edge locations hold only cached copies.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-global-infrastructure-choosing-a-region',
    2,
    'Four things decide a Region: rules about where data may be, distance to users, whether the needed services exist there, and price. Which one is in play?',
    [
      {
        key: 'new-service',
        question:
          'A team wants to build on a service that AWS launched recently. The service is offered in some Regions but not yet in the Region the team normally uses. Which factor in choosing a Region does this illustrate?',
        correct: 'Service and feature availability',
        wrong: ['Latency to end users', 'Pricing differences', 'Data residency rules'],
        why: 'Not every service or feature exists in every Region, and new ones usually arrive in a few Regions first, so a team must check that what it needs is offered where it plans to build. Latency concerns distance to users, pricing concerns cost differences between Regions, and data residency concerns where data is legally allowed to be.',
      },
      {
        key: 'only-price-left',
        difficulty: 3,
        question:
          'A nightly data-processing job has no end users, is not subject to rules about where data is kept, and uses services that exist in every Region under consideration. Which remaining factor should decide the Region?',
        correct: 'Price, because the same resource can cost more in one Region than another',
        wrong: [
          'Latency, because users notice the delay between Regions',
          'Compliance, because data may not leave certain borders',
          'Service availability, because new services reach few Regions',
        ],
        why: 'Prices for the same service differ between Regions, so when compliance, latency and service availability do not constrain the choice, cost decides. The scenario rules out the other three: there are no users to be close to, no residency rules apply, and every Region under consideration offers the services the job needs.',
      },
      {
        key: 'compliance-before-price',
        difficulty: 4,
        question:
          'A hospital group is choosing a Region. A Region abroad is the cheapest. A rule requires patient data to remain in the home country, where a Region exists with all needed services at slightly higher prices. Which Region should it choose?',
        correct: 'The home-country Region, because a legal requirement outranks a lower price',
        wrong: [
          'The cheaper Region abroad, because encrypted data satisfies residency rules',
          'The cheaper Region abroad, with edge locations at home holding the patient data',
          'Both Regions, with patient data replicated between them for durability',
        ],
        why: 'Compliance is a constraint, not a preference: a Region that breaks the rule is not an option whatever it costs. Encryption protects data but does not change where it resides. Edge locations cache content and are not a place to keep records, and replicating to the Region abroad would move patient data out of the country.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-global-infrastructure-edge-services',
    2,
    'Is the goal to keep copies of content near users, or to give network traffic a faster, steadier path to an application?',
    [
      {
        key: 'cached-media',
        question:
          'An online magazine stores its images and videos in one Region. Readers on other continents wait a long time for them to load. Which service speeds this up by keeping copies close to the readers?',
        correct: 'Amazon CloudFront',
        wrong: ['AWS Global Accelerator', 'AWS Local Zones', 'AWS Outposts'],
        why: 'CloudFront is a content delivery network: it caches content at edge locations so readers download it from a nearby site instead of a distant Region. Global Accelerator improves the network path to an application but does not cache. Local Zones and Outposts are places to run compute, not a way to distribute copies of media worldwide.',
      },
      {
        key: 'fixed-entry-point',
        difficulty: 3,
        question:
          'A multiplayer game sends UDP traffic that cannot be cached to servers in two Regions. The company wants players to connect to fixed IP addresses and be routed over the AWS network to the nearest healthy Region. Which service fits?',
        correct: 'AWS Global Accelerator',
        wrong: ['Amazon CloudFront', 'AWS Local Zones', 'AWS Direct Connect'],
        why: 'Global Accelerator provides static IP addresses as a fixed entry point; traffic enters at the nearest edge location and travels over the AWS global network to the closest healthy endpoint. CloudFront is designed for caching web content. Local Zones are places to run workloads, and Direct Connect links a company’s own site to AWS, not the public’s devices.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-global-infrastructure-closer-to-you',
    2,
    'Who owns the building the hardware sits in: AWS near a city, or the customer?',
    [
      {
        key: 'near-a-city',
        question:
          'A visual effects studio is in a large city far from the nearest Region. Its artists need AWS compute with very low latency, and the studio does not want to host any hardware itself. Which option fits?',
        correct: 'An AWS Local Zone near the city',
        wrong: [
          'An AWS Outposts rack inside the studio',
          'An Amazon CloudFront edge location',
          'A second Availability Zone in the Region',
        ],
        why: 'A Local Zone is an extension of a Region that places compute and storage close to a large population center, in a facility that AWS runs. Outposts would mean hosting hardware in the studio. A CloudFront edge location caches content and cannot run the studio’s workstations, and another zone in the distant Region is just as far away.',
      },
      {
        key: 'inside-the-building',
        question:
          'A hospital must keep certain systems inside its own building, but wants to run them on AWS-managed hardware with the same services, APIs and tools it uses in its Region. Which option fits?',
        correct: 'AWS Outposts',
        wrong: ['AWS Local Zones', 'Amazon CloudFront edge locations', 'An additional AWS Region'],
        why: 'Outposts is AWS infrastructure delivered to and installed at the customer’s site, managed by AWS and connected to a Region. A Local Zone and a Region are AWS facilities outside the hospital, so they do not keep systems in the building. Edge locations are for delivering content, not for hosting a customer’s systems.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-global-infrastructure-zone-and-region-facts',
    3,
    'Test each statement against two questions: how big is the thing that fails, and what is the smallest structure that survives it?',
    [
      {
        key: 'true-of-zones',
        question: 'Which statements about Availability Zones are correct?',
        right: [
          'Each Availability Zone consists of one or more discrete data centers',
          'Availability Zones in a Region are physically separated to isolate failures',
        ],
        wrong: [
          'An Availability Zone can stretch across several Regions',
          'Every Availability Zone is a caching site for Amazon CloudFront',
          'All Availability Zones in a Region draw on one shared power source',
        ],
        why: 'An Availability Zone is one or more data centers, and the zones of a Region are kept apart, each with independent power and networking, so that one failure does not spread. A zone always belongs to exactly one Region. Caching for CloudFront happens at edge locations, which are separate from Availability Zones.',
      },
      {
        key: 'needs-a-second-region',
        difficulty: 2,
        question:
          'Which requirements call for more than one Region, because multiple Availability Zones in a single Region cannot meet them?',
        right: [
          'Recovering from a disaster that makes an entire Region unavailable',
          'Giving users on a distant continent low-latency access to the application',
        ],
        wrong: [
          'Keeping the application running when a single data center fails',
          'Lowering data transfer charges between the application’s own tiers',
          'Removing the need to take backups of the application’s data',
        ],
        why: 'A second Region is needed when the whole Region is the risk (disaster recovery and business continuity) or when users are far away (latency). The failure of one data center is already covered by using several Availability Zones. Using more Regions adds data transfer charges rather than lowering them, and replication never replaces backups.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-global-infrastructure-edge-and-region-choice',
    2,
    'Edge services act between users and an application. Region choice depends on the workload, its users and its rules, not on account settings.',
    [
      {
        key: 'services-at-the-edge',
        question:
          'Which services use the AWS edge network to improve performance for users around the world?',
        right: ['Amazon CloudFront', 'AWS Global Accelerator'],
        wrong: ['Amazon EC2 Auto Scaling', 'Amazon RDS', 'AWS CloudFormation'],
        why: 'CloudFront caches content at edge locations, and Global Accelerator takes traffic in at edge locations and carries it over the AWS network to the application. EC2 Auto Scaling changes the number of servers, RDS is a managed database that runs in a Region, and CloudFormation provisions resources; none of them operates at the edge.',
      },
      {
        key: 'region-selection-factors',
        question: 'Which are factors to weigh when choosing the Region for a workload?',
        right: [
          'The latency between the Region and the people who use the application',
          'Laws and regulations about where the data is allowed to be stored',
        ],
        wrong: [
          'The AWS Support plan that the account is enrolled in',
          'The programming language the application is written in',
          'The number of IAM users that exist in the account',
        ],
        why: 'Region choice comes down to compliance, latency to users, service availability and price. A Support plan applies to the account whatever Regions it uses, programming languages work the same in every Region, and IAM is a global service, so IAM users are not tied to a Region at all.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-global-infrastructure-resilience-tradeoffs',
    5,
    'Write down what must be survived, where the data may be, and where the users are. Then find the smallest design that satisfies all of them.',
    [
      {
        key: 'smallest-sufficient-design',
        difficulty: 4,
        question:
          'A booking application must survive the loss of any single data center. There is no requirement about Region-wide disasters. The company wants the design with the lowest cost and complexity that meets the requirement. Which design is it?',
        correct: 'Servers in two or more Availability Zones of a single Region',
        wrong: [
          'Servers in two Regions, using one Availability Zone in each of them',
          'Servers in one Availability Zone, with twice as many of them running',
          'Servers in one Availability Zone, with Amazon CloudFront in front of them',
        ],
        why: 'Several Availability Zones in one Region already cover the loss of a data center, on one network and with one deployment to manage. Two Regions would also survive it, but at higher cost and complexity than the requirement justifies. Extra servers in the same zone share its failure, and CloudFront caches content without keeping the application itself running.',
      },
      {
        key: 'three-constraints-in-europe',
        question:
          'An insurer in Germany has three requirements: customer data must stay inside the European Union, the system must be recoverable if its whole Region is lost, and its users, who are mostly in Germany, need low latency. AWS has a Region in Germany and Regions in other EU countries. Which design meets all three?',
        correct:
          'The Region in Germany across several zones, with a recovery copy in another EU Region',
        wrong: [
          'The Region in Germany across several zones, with a recovery copy in a United States Region',
          'The Region in Germany across three zones, relying on those zones for recovery',
          'The cheapest EU Region in a single zone, with copies of the data at edge locations',
        ],
        why: 'Running in Germany gives low latency, and a recovery copy in a second EU Region covers the loss of the first while the data stays in the European Union. A copy in the United States also gives recovery but breaks the residency rule. Three zones in one Region cannot survive the loss of that Region, and edge locations are caches, not a place to keep a recovery copy.',
      },
      {
        key: 'cache-or-second-region',
        question:
          'A news site runs in one Region. Everything it serves, article pages and images, is identical for every reader. Readers in Asia find it slow. One engineer proposes a second deployment in an Asian Region, another proposes Amazon CloudFront. Which is the better fix, measured by the lowest cost and effort?',
        correct:
          'CloudFront, because identical content can be cached at edge locations near readers',
        wrong: [
          'A second deployment, because only another Region can reduce latency for distant readers',
          'CloudFront, because it moves the application servers to the edge locations',
          'A second deployment, because edge locations exist only on the continent of the Region',
        ],
        why: 'Both proposals would shorten the distance, so the content decides: it is the same for everyone, which means cached copies at edge locations are enough and nothing has to be deployed or operated twice. A second Region is the right tool when responses cannot be cached. CloudFront does not move servers, and edge locations are spread around the world.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-global-infrastructure-right-place-to-run',
    4,
    'Three kinds of site can be close to you: one that only caches and forwards, one that AWS runs near a city, and one inside your own building. Which does the constraint demand?',
    [
      {
        key: 'must-be-in-the-building',
        question:
          'A regulation requires a hospital to process certain patient data inside its own building. The hospital wants to use AWS-managed infrastructure and the AWS APIs for this. AWS operates a Local Zone in the same city. Which option satisfies the regulation?',
        correct: 'AWS Outposts, because the hardware is installed inside the hospital',
        wrong: [
          'The Local Zone, because it is in the same city as the hospital',
          'An edge location, because it is the AWS site nearest to the hospital',
          'The nearest Region, because Regions keep data within one country',
        ],
        why: 'The constraint is the building, not the city. Outposts places AWS-managed hardware on the customer’s premises, so processing happens inside the hospital. A Local Zone is close but is still an AWS facility elsewhere in the city. An edge location caches and forwards traffic rather than hosting workloads, and a Region is further away still.',
      },
      {
        key: 'compute-near-players',
        question:
          'A game studio must run its game servers within a few milliseconds of players in a city that has no Region. AWS has both an edge location and a Local Zone in that city. The studio will not host any hardware. Which option fits?',
        correct: 'The Local Zone, because it can run the studio’s compute close to the players',
        wrong: [
          'The edge location, because it is an AWS site that is close to the players',
          'AWS Outposts, because it brings AWS compute to wherever it is needed',
          'More Availability Zones in the nearest Region, because zones reduce latency',
        ],
        why: 'Game servers are compute, and of the two AWS sites in the city only the Local Zone runs compute; an edge location caches content and takes in traffic. Outposts would run compute nearby too, but it has to be installed at a site the customer provides, which the studio rules out. Extra zones in a distant Region are no closer to the players.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-global-infrastructure-design-reviews',
    4,
    'Judge each statement separately: what failure or distance does it address, and does it respect where the data must stay?',
    [
      {
        key: 'zone-failure-and-far-users',
        question:
          'An application must keep running if an Availability Zone fails and must deliver its static images quickly to users worldwide, with the least complexity. Which steps achieve this?',
        right: [
          'Run the application servers in two Availability Zones of one Region',
          'Serve the images through Amazon CloudFront',
        ],
        wrong: [
          'Run the application servers in a second Region as well',
          'Serve the images through AWS Outposts',
          'Run all application servers in the largest Availability Zone',
        ],
        why: 'Two Availability Zones cover a zone failure, and CloudFront caches static images at edge locations near users everywhere. A second Region is more than the requirement asks and adds complexity. Outposts is hardware for a customer’s site, not a delivery network, and no single zone, whatever its size, survives its own failure.',
      },
      {
        key: 'canadian-proposal',
        difficulty: 5,
        question:
          'A proposal for a Canadian tax service must keep all records in Canada and survive the loss of a Region. AWS has two Regions in Canada. Which statements in the proposal are correct?',
        right: [
          'Replicating the records to the second Canadian Region supports recovery within Canada',
          'Using several Availability Zones in the main Region covers the loss of a data center',
        ],
        wrong: [
          'Using several Availability Zones in the main Region covers the loss of that Region',
          'Caching the records at edge locations abroad keeps them in Canada',
          'AWS replicates the records to the second Canadian Region by default',
        ],
        why: 'A second Region in the same country gives disaster recovery without breaking the residency rule, and several zones handle the smaller failure of a data center. Zones are all inside one Region, so they cannot outlive it. A cached copy abroad is data stored abroad, and AWS never replicates data to another Region unless the customer sets that up.',
      },
    ],
  ),
];

const compute: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-compute-instance-families',
    2,
    'Find the resource the workload runs out of first: processor, memory, local disk throughput, or a hardware accelerator such as a GPU.',
    [
      {
        key: 'balanced-web-server',
        difficulty: 1,
        question:
          'A small company website and a few development environments need a balance of processor, memory and networking, with no unusual demand on any of them. Which Amazon EC2 instance family fits?',
        correct: 'General purpose',
        wrong: ['Compute optimized', 'Memory optimized', 'Storage optimized'],
        why: 'General purpose instances offer a balance of compute, memory and networking, which suits web servers, development environments and other everyday workloads. The optimized families cost more for a strength this workload would not use: extra processor power, extra memory or very fast local storage.',
      },
      {
        key: 'large-data-in-ram',
        question:
          'An analytics engine loads a very large dataset entirely into RAM and queries it there. Performance collapses whenever the data does not fit. Which Amazon EC2 instance family fits?',
        correct: 'Memory optimized',
        wrong: ['Compute optimized', 'Storage optimized', 'General purpose'],
        why: 'Memory optimized instances provide a large amount of RAM per processor, built for workloads that process big datasets in memory. Compute optimized instances add processor power, not memory. Storage optimized instances speed up local disk access, which does not help data that must sit in RAM, and general purpose instances have a moderate amount of everything.',
      },
      {
        key: 'processor-bound-encoding',
        question:
          'A batch job encodes video files. Each run keeps every processor core fully busy for hours while using little memory and little disk. Which Amazon EC2 instance family fits?',
        correct: 'Compute optimized',
        wrong: ['Memory optimized', 'Storage optimized', 'General purpose'],
        why: 'Compute optimized instances have high-performance processors and suit processor-bound work such as media encoding, batch processing and scientific modeling. The job uses little memory and little disk, so memory optimized and storage optimized instances would pay for capacity it does not need, and general purpose instances give less processor power for the money.',
      },
      {
        key: 'heavy-local-disk',
        question:
          'A data-processing system continuously reads and writes very large datasets on the local disks of its servers and is limited by how fast those disks respond. Which Amazon EC2 instance family fits?',
        correct: 'Storage optimized',
        wrong: ['Memory optimized', 'Compute optimized', 'Accelerated computing'],
        why: 'Storage optimized instances are designed for high, sustained read and write access to large datasets on local storage. The bottleneck here is disk, so more memory or more processor power would not help, and accelerated computing instances add hardware such as GPUs, which this workload does not use.',
      },
      {
        key: 'gpu-training',
        question:
          'A research team trains deep learning models. The training software depends on graphics processing units (GPUs) to finish in a reasonable time. Which Amazon EC2 instance family fits?',
        correct: 'Accelerated computing',
        wrong: ['Compute optimized', 'Memory optimized', 'General purpose'],
        why: 'Accelerated computing instances include hardware accelerators such as GPUs, used for machine learning, graphics and other highly parallel calculations. Compute optimized sounds similar but refers to fast general-purpose processors without accelerators. Memory optimized and general purpose instances do not provide GPUs either.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-compute-containers',
    2,
    'Separate four jobs: storing images, orchestrating containers the AWS way, orchestrating them with Kubernetes, and supplying the compute they run on.',
    [
      {
        key: 'image-storage',
        question:
          'A team builds container images and needs a private place to store them, keep versions and let its container services pull them. Which service is this?',
        correct: 'Amazon Elastic Container Registry (Amazon ECR)',
        wrong: [
          'Amazon Elastic Container Service (Amazon ECS)',
          'Amazon Elastic Kubernetes Service (Amazon EKS)',
          'AWS Fargate',
        ],
        why: 'Amazon ECR is a registry: it stores, versions and shares container images. ECS and EKS are orchestrators that start and manage running containers and pull their images from a registry such as ECR. Fargate supplies the compute that containers run on. None of those three stores images.',
      },
      {
        key: 'existing-kubernetes',
        question:
          'A company already runs Kubernetes in its data center and wants to keep the same Kubernetes tools and configuration files on AWS without operating the Kubernetes control plane itself. Which service fits?',
        correct: 'Amazon Elastic Kubernetes Service (Amazon EKS)',
        wrong: [
          'Amazon Elastic Container Service (Amazon ECS)',
          'Amazon Elastic Container Registry (Amazon ECR)',
          'AWS Lambda',
        ],
        why: 'Amazon EKS is managed Kubernetes: AWS runs the control plane and the company keeps using standard Kubernetes tooling. ECS is also a container orchestrator, but it is AWS’s own design and does not use Kubernetes files or tools. ECR only stores images, and Lambda runs functions rather than a Kubernetes cluster.',
      },
      {
        key: 'new-to-containers',
        question:
          'A team that is new to containers wants an AWS-designed service that runs and scales its containers and integrates closely with other AWS services. It has no wish to learn Kubernetes. Which service fits?',
        correct: 'Amazon Elastic Container Service (Amazon ECS)',
        wrong: [
          'Amazon Elastic Kubernetes Service (Amazon EKS)',
          'Amazon Elastic Container Registry (Amazon ECR)',
          'Amazon EC2 Auto Scaling',
        ],
        why: 'Amazon ECS is the container orchestration service that AWS designed itself; it is the simpler choice for a team with no Kubernetes investment. EKS would require learning Kubernetes. ECR stores container images but does not run them, and EC2 Auto Scaling changes the number of virtual machines without knowing anything about containers.',
      },
      {
        key: 'no-hosts-to-manage',
        difficulty: 3,
        question:
          'A team runs its containers on Amazon ECS and wants to keep doing so, but no longer wants to provision, patch or scale the EC2 instances that host the containers. What should it use?',
        correct: 'AWS Fargate',
        wrong: ['Amazon ECR', 'Amazon EC2 Auto Scaling', 'Amazon Lightsail'],
        why: 'Fargate is serverless compute for containers: ECS (or EKS) still orchestrates, but AWS provides and maintains the underlying capacity, so there are no instances to manage. ECR is only the image registry. EC2 Auto Scaling changes the number of instances but leaves them to be patched, and Lightsail offers simple virtual servers that the customer also maintains.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-compute-serverless',
    3,
    'Look at how long the code runs and what starts it. Short and event-driven is one answer; long-running is another.',
    [
      {
        key: 'short-event-driven',
        difficulty: 2,
        question:
          'A piece of code must run for a few seconds each time a customer uploads a photo, a few hundred times a day at unpredictable moments. The company wants no servers to manage and no charge while nothing is running. Which service fits?',
        correct: 'AWS Lambda',
        wrong: [
          'An Amazon EC2 instance that runs all day',
          'An Amazon Lightsail virtual server',
          'Amazon ECS on a cluster of EC2 instances',
        ],
        why: 'Lambda runs code in response to events, scales with the number of events and bills for the requests and the time the code actually runs, so idle time costs nothing. An EC2 instance, a Lightsail server and an ECS cluster on EC2 all keep servers running, and billed, while waiting for the next upload.',
      },
      {
        key: 'six-hour-job',
        difficulty: 4,
        question:
          'A containerized job analyzes a scientific dataset and runs without a break for six hours. The team wants serverless compute, with no instances to manage. Which option fits?',
        correct: 'AWS Fargate, because it runs containers with no fixed limit on duration',
        wrong: [
          'AWS Lambda, because any code can run in a function for as long as needed',
          'Amazon EC2 with EC2 Auto Scaling, because scaling makes it serverless',
          'Amazon Lightsail, because its servers are managed entirely by AWS',
        ],
        why: 'A single run of a Lambda function is limited to a number of minutes, so a six-hour job does not fit. Fargate is also serverless but runs containers for as long as the task needs. EC2 with Auto Scaling still means instances that the customer manages, and Lightsail servers are simple to start but are still the customer’s to maintain.',
      },
      {
        key: 'meaning-of-serverless',
        difficulty: 2,
        question:
          'What does “serverless” mean for a customer that uses a serverless compute service?',
        correct: 'Servers exist, but AWS provisions, patches and scales them for the customer',
        wrong: [
          'The code runs on the end user’s device, so no servers are involved at all',
          'The customer rents dedicated physical servers that no one else may use',
          'The servers are provided free of charge and only storage is billed',
        ],
        why: 'Serverless does not mean there are no servers; it means the customer never sees or manages them. AWS handles capacity, patching and scaling, and the customer pays for what the code uses. It has nothing to do with running on user devices or with dedicated hardware, and serverless compute is billed, just by usage rather than by running server.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-compute-auto-scaling',
    2,
    'Elasticity is about the number of servers following demand, up and down, without a person doing it.',
    [
      {
        key: 'evening-peak',
        question:
          'An online shop is busy every evening and almost idle overnight, yet it pays for twenty EC2 instances around the clock. Which service adjusts the number of instances to the demand automatically?',
        correct: 'Amazon EC2 Auto Scaling',
        wrong: ['Elastic Load Balancing', 'Amazon Lightsail', 'Amazon ECR'],
        why: 'EC2 Auto Scaling adds instances when demand rises and removes them when it falls, so the shop pays for capacity only when it is needed. Elastic Load Balancing spreads requests over whatever instances exist but does not change their number. Lightsail is a simple virtual server offering, and ECR stores container images.',
      },
      {
        key: 'failed-instance',
        difficulty: 3,
        question:
          'An instance in an Auto Scaling group stops responding and is marked unhealthy. What does the Auto Scaling group do?',
        correct: 'It terminates the instance and launches a new one to keep the desired number',
        wrong: [
          'It keeps the instance in the group and only stops sending requests to it',
          'It moves the instance to a larger instance type and restarts it',
          'It redirects the group’s traffic to another Region until the instance recovers',
        ],
        why: 'An Auto Scaling group maintains a desired number of healthy instances, so it replaces an unhealthy one with a fresh instance. Withholding requests from an unhealthy instance is what a load balancer does; it does not repair capacity. Auto Scaling does not change instance sizes to fix health problems, and it works within one Region.',
      },
      {
        key: 'how-it-is-elastic',
        difficulty: 3,
        question: 'Which statement describes how Amazon EC2 Auto Scaling provides elasticity?',
        correct: 'It adds instances as demand grows and removes them as demand shrinks',
        wrong: [
          'It replaces each instance with a larger one whenever demand grows',
          'It spreads incoming requests evenly over the running instances',
          'It reserves instances a year ahead in exchange for a lower price',
        ],
        why: 'Elasticity means capacity follows demand in both directions, and EC2 Auto Scaling achieves it by changing the number of instances (scaling out and in). It does not swap instances for bigger ones. Spreading requests is the job of a load balancer, and reserving capacity ahead of time is a pricing choice, the opposite of adjusting to demand.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-compute-load-balancing',
    2,
    'A load balancer sits in front of servers and decides where each request goes. It does not create or repair servers.',
    [
      {
        key: 'one-address-many-servers',
        question:
          'A website runs on six EC2 instances in three Availability Zones. Visitors should use a single address, and each request should go to one of the instances that is healthy. Which service provides this?',
        correct: 'Elastic Load Balancing',
        wrong: ['Amazon EC2 Auto Scaling', 'AWS Fargate', 'Amazon Lightsail'],
        why: 'Elastic Load Balancing gives clients a single point of contact and distributes incoming requests across healthy targets in one or more Availability Zones. EC2 Auto Scaling changes how many instances exist but does not route requests. Fargate is compute for containers, and Lightsail is a simple virtual server offering.',
      },
      {
        key: 'target-fails-health-check',
        difficulty: 3,
        question:
          'One of several EC2 instances behind a load balancer crashes and starts failing its health checks. What does the load balancer do?',
        correct: 'It stops sending requests to that instance and uses the healthy ones',
        wrong: [
          'It launches a new instance to take the place of the failed one',
          'It restarts the operating system of the failed instance',
          'It returns errors for every request until the instance recovers',
        ],
        why: 'A load balancer checks the health of its targets and routes requests only to those that pass, so users are served by the remaining instances. Launching a replacement is the job of EC2 Auto Scaling, not the load balancer. The load balancer does not restart servers, and it does not fail all requests because one target is down.',
      },
      {
        key: 'division-of-work',
        difficulty: 4,
        question:
          'A team places an Auto Scaling group of EC2 instances behind a load balancer. Which statement describes how the two divide the work?',
        correct:
          'Auto Scaling changes how many instances exist; the load balancer spreads requests over them',
        wrong: [
          'The load balancer changes how many instances exist; Auto Scaling spreads requests over them',
          'Both do the same job, so the second one only acts as a backup for the first',
          'The load balancer picks the instance type; Auto Scaling encrypts the traffic to it',
        ],
        why: 'The two are complementary. EC2 Auto Scaling decides how much capacity there is, adding, removing and replacing instances. Elastic Load Balancing decides where each request goes among the healthy instances, including new ones as they join. Neither duplicates the other, and neither one chooses instance types or exists to encrypt traffic.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-compute-other-services',
    2,
    'Each of these services hides a different chore: sizing and pricing a simple server, deploying a web application, or queuing and running many jobs.',
    [
      {
        key: 'simple-blog-server',
        question:
          'A freelancer wants a simple virtual server for a blog, with compute, storage and data transfer bundled at a predictable monthly price and as little to learn as possible. Which service fits?',
        correct: 'Amazon Lightsail',
        wrong: ['AWS Batch', 'Amazon EKS', 'AWS Outposts'],
        why: 'Lightsail offers virtual servers in simple bundles with a fixed monthly price and a simplified console, aimed at small websites and people new to the cloud. AWS Batch runs queued computing jobs, EKS is managed Kubernetes and far more than a blog needs, and Outposts is AWS hardware installed at a customer’s site.',
      },
      {
        key: 'thousands-of-jobs',
        question:
          'A research group has thousands of computing jobs, each running for hours. It wants to submit them to a queue and have a service provision suitable compute and run them, without operating its own job scheduler. Which service fits?',
        correct: 'AWS Batch',
        wrong: ['AWS Lambda', 'Amazon Lightsail', 'AWS Elastic Beanstalk'],
        why: 'AWS Batch plans, schedules and runs batch computing jobs, provisioning the compute they need and releasing it afterwards. A single run of a Lambda function is limited to minutes, so jobs that run for hours do not fit. Lightsail is a simple virtual server, and Elastic Beanstalk deploys web applications rather than queues of jobs.',
      },
      {
        key: 'deploy-web-code',
        question:
          'Developers have written a web application and want to hand over the code and let a service create and manage the EC2 instances, load balancer and scaling that it needs. Which service fits?',
        correct: 'AWS Elastic Beanstalk',
        wrong: ['AWS Batch', 'Amazon ECR', 'Amazon EC2 Auto Scaling'],
        why: 'Elastic Beanstalk takes application code and handles deployment, capacity, load balancing, scaling and health monitoring of the environment that runs it. AWS Batch is for queued jobs, ECR stores container images, and EC2 Auto Scaling is only one of the pieces that Elastic Beanstalk sets up on the developers’ behalf.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-compute-choosing-a-model',
    3,
    'Ask who looks after the servers, and how long and how often the code runs.',
    [
      {
        key: 'serverless-options',
        difficulty: 2,
        question:
          'A company wants to run code and containers without provisioning or managing any servers. Which services are serverless compute?',
        right: ['AWS Lambda', 'AWS Fargate'],
        wrong: ['Amazon EC2', 'Amazon Lightsail', 'AWS Outposts'],
        why: 'Lambda runs functions and Fargate runs containers, and in both cases AWS provides and maintains the underlying servers. EC2 and Lightsail provide virtual servers that the customer chooses, patches and scales. Outposts is physical AWS hardware at the customer’s site, which is the opposite of having no servers to think about.',
      },
      {
        key: 'reasons-for-virtual-machines',
        question:
          'Which requirements point to Amazon EC2 instances rather than AWS Lambda functions?',
        right: [
          'The software needs full control over the operating system and its drivers',
          'The process runs continuously for several days without stopping',
        ],
        wrong: [
          'The code runs for two seconds in response to occasional events',
          'The team wants no operating systems to patch or maintain',
          'The workload should cost nothing during the hours it is idle',
        ],
        why: 'EC2 gives complete control of the operating system and has no limit on how long a process runs, which Lambda cannot offer: functions run in an environment managed by AWS, and each run is limited to minutes. Short event-driven code, no patching and no cost when idle are the reasons to choose Lambda instead.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-compute-availability-and-containers',
    3,
    'Check each statement against what the service actually does, not what its name suggests.',
    [
      {
        key: 'resilient-web-tier',
        question:
          'A company wants a web tier that keeps running if an Availability Zone fails and that grows and shrinks with demand. Which steps contribute to this?',
        right: [
          'Run the instances in an Auto Scaling group that spans several Availability Zones',
          'Place an Elastic Load Balancing load balancer in front of the instances',
        ],
        wrong: [
          'Run the web tier on one very large instance in one Availability Zone',
          'Store the application’s container images in Amazon ECR',
          'Change the instances to a storage optimized instance type',
        ],
        why: 'An Auto Scaling group across several zones keeps enough healthy instances running and adjusts their number, and a load balancer sends requests only to healthy instances in any zone. One large instance is a single point of failure. Where images are stored and which instance family is used do not affect availability or elasticity.',
      },
      {
        key: 'container-service-facts',
        difficulty: 2,
        question: 'Which statements about the AWS container services are correct?',
        right: [
          'Amazon ECR stores and versions container images',
          'Amazon EKS runs Kubernetes with a control plane managed by AWS',
        ],
        wrong: [
          'Amazon ECS is a registry that stores container images',
          'AWS Fargate requires customers to patch the host instances',
          'Amazon EKS can run only container images that AWS has built',
        ],
        why: 'ECR is the image registry and EKS is the managed Kubernetes service. ECS is an orchestrator that runs containers, not a registry. Fargate exists precisely so that customers have no host instances to patch, and EKS runs any standard container image, including the customer’s own.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-compute-basic-terms',
    1,
    'Recall the plain definition before looking at the options; three of them define a neighboring idea.',
    [
      {
        key: 'what-ec2-provides',
        question: 'Which statement correctly describes what Amazon EC2 provides to a customer?',
        correct: 'Virtual servers, called instances, that the customer sizes and manages',
        wrong: [
          'Functions that run on events, with no servers for the customer to manage',
          'A registry that stores container images and keeps their versions',
          'A service that spreads incoming requests across healthy servers',
        ],
        why: 'Amazon EC2 rents virtual servers, called instances; the customer picks the type and operating system and looks after what runs on them. Event-driven functions without servers describe AWS Lambda, the image registry is Amazon ECR, and spreading requests across healthy servers is Elastic Load Balancing.',
      },
      {
        key: 'what-elasticity-means',
        question:
          'Which statement correctly describes elasticity as it applies to compute capacity?',
        correct: 'Capacity grows and shrinks automatically to follow demand',
        wrong: [
          'Capacity is bought for the expected peak and kept running',
          'An application keeps working when one of its parts fails',
          'Incoming requests are divided among several servers',
        ],
        why: 'Elasticity is capacity that follows demand in both directions without a person adjusting it. Buying for the peak is the fixed-capacity approach that elasticity replaces. Continuing to work when a part fails is high availability, and dividing requests among servers is load balancing; both are useful, but neither is elasticity.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-compute-service-under-constraints',
    5,
    'Several options can run the workload. Go through the stated constraints one by one; the answer is the option that satisfies all of them with the least work.',
    [
      {
        key: 'host-level-software',
        question:
          'A team runs containers on Amazon ECS and would prefer to have no servers to manage. However, its software depends on a driver that must be installed on the operating system of the machine that hosts the containers. Which compute option for the containers meets the requirement?',
        correct: 'EC2 instances, because only they give the team control of the host system',
        wrong: [
          'AWS Fargate, because it removes the hosts yet still lets the team modify them',
          'AWS Lambda, because functions can install drivers on the machines they run on',
          'Amazon ECR, because the driver can be stored and run from the image registry',
        ],
        why: 'Fargate would satisfy the preference for no servers, but it hides the host completely, so nothing can be installed on it. The hard requirement, a driver on the host operating system, is met only by EC2 instances that the team controls, at the price of managing them. Lambda also hides its hosts, and ECR stores images; it does not run anything.',
      },
      {
        key: 'upload-code-keep-control',
        question:
          'A startup’s web application must scale across several instances behind a load balancer. The team wants to deploy by uploading code, without designing the infrastructure, and must be able to change the settings of the underlying EC2 instances later. Which option meets all three requirements?',
        correct: 'AWS Elastic Beanstalk',
        wrong: [
          'Amazon EC2 with Auto Scaling and a load balancer that the team sets up',
          'AWS Lambda',
          'AWS Batch',
        ],
        why: 'Elastic Beanstalk builds the instances, load balancer and scaling from uploaded code and leaves those resources visible and adjustable. Setting up EC2, Auto Scaling and a load balancer by hand gives the same result and the same control but means designing the infrastructure, which the team wants to avoid. Lambda has no instances to adjust, and AWS Batch runs queued jobs, not a web application.',
      },
      {
        key: 'nightly-job-queue',
        difficulty: 4,
        question:
          'Every night a company runs five thousand jobs of about two hours each, and nothing during the day. It wants no job scheduler of its own to operate and no compute running in the daytime. Which service fits?',
        correct: 'AWS Batch, which queues the jobs, provisions compute and releases it afterwards',
        wrong: [
          'Amazon EC2 Auto Scaling, which queues the jobs and launches an instance for each one',
          'AWS Lambda, which runs each job as a function for as long as the job needs',
          'AWS Elastic Beanstalk, which deploys the jobs as a scaling web application',
        ],
        why: 'AWS Batch is built for this pattern: it holds the jobs in a queue, starts suitable compute, runs them and removes the compute when the queue is empty. EC2 Auto Scaling changes the number of instances but has no notion of jobs or queues, so the team would have to build the scheduler. Lambda runs are limited to minutes, and Elastic Beanstalk is for web applications.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-compute-capacity-without-waste',
    4,
    'Name the requirement first, then look for the option that meets it without paying for capacity that sits unused.',
    [
      {
        key: 'zone-failure-and-peaks',
        question:
          'A website runs on four instances in one Availability Zone. It must survive the failure of a zone and handle peaks of three times its normal traffic, without paying for peak capacity all day. Which change achieves this?',
        correct: 'Spread an Auto Scaling group over two zones and let it add instances at peak',
        wrong: [
          'Run twelve instances all day in the Availability Zone that is used now',
          'Replace the four instances with one instance that is twelve times the size',
          'Add a second load balancer in the Availability Zone that is used now',
        ],
        why: 'An Auto Scaling group across two zones keeps instances running when one zone fails and adds capacity only while the peak lasts. Twelve instances all day handle the peak but waste money off-peak and still sit in one zone. One huge instance is a single point of failure, and a second load balancer adds neither capacity nor another zone.',
      },
      {
        key: 'memory-without-extra-processors',
        question:
          'A caching server needs a very large amount of RAM while its processors stay almost idle. An engineer proposes a very large general purpose instance to obtain enough memory. Finance asks for the lowest cost that meets the need. Which choice is better?',
        correct: 'A memory optimized instance, which supplies the RAM without surplus processors',
        wrong: [
          'The large general purpose instance, since balanced instances always cost least',
          'A compute optimized instance, since a caching server is limited by its processors',
          'A storage optimized instance, since cached data is a form of stored data',
        ],
        why: 'A general purpose instance grows processors and memory together, so reaching the memory target also buys processor capacity that would sit idle. Memory optimized instances have more RAM for each processor, which fits a memory-bound workload at lower cost. The processors are idle here, so compute optimized is wrong, and storage optimized concerns fast local disks, not RAM.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-compute-design-reviews',
    4,
    'Test every statement against the role of each service: who orchestrates, who supplies capacity, who stores images, who changes the number of servers.',
    [
      {
        key: 'kubernetes-without-hosts',
        difficulty: 5,
        question:
          'A team must keep using its Kubernetes tools, wants no host servers to manage, and needs a private place for its container images. Which choices together meet these requirements?',
        right: [
          'Amazon EKS with AWS Fargate to run the containers',
          'Amazon ECR to store the images',
        ],
        wrong: [
          'Amazon ECS with AWS Fargate to run the containers',
          'Amazon EKS on EC2 instances that the team patches',
          'AWS Lambda to store the images',
        ],
        why: 'EKS keeps the Kubernetes tooling, Fargate removes the hosts, and ECR is the private image registry. ECS with Fargate also has no hosts, but ECS is not Kubernetes, so the tools would not carry over. EKS on EC2 keeps the tools but brings hosts to patch, and Lambda runs code; it is not a registry.',
      },
      {
        key: 'load-balancer-is-not-elasticity',
        question:
          'A team says: “We have a load balancer in front of our six instances, so we are elastic.” Which statements about this claim are correct?',
        right: [
          'The load balancer alone does not change the number of instances',
          'Adding an Auto Scaling group would let capacity follow demand',
        ],
        wrong: [
          'The load balancer launches instances when requests start to queue',
          'An Auto Scaling group is unnecessary once health checks are enabled',
          'Elasticity requires moving to a larger instance type during peaks',
        ],
        why: 'A load balancer distributes requests among the instances that exist; six instances stay six however busy they are. Elasticity comes from EC2 Auto Scaling, which adds and removes instances. Health checks only decide which instances receive requests, and elasticity on AWS normally means changing the number of instances rather than their size.',
      },
    ],
  ),
];

const databases: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-databases-managed-or-ec2',
    2,
    'List the chores of running a database: hardware, operating system, engine patches, backups, failover. Who should do them here?',
    [
      {
        key: 'small-team-postgresql',
        question:
          'A small team needs a PostgreSQL database for its application and does not want to spend time on backups, engine patching or setting up failover. Which option fits?',
        correct: 'Amazon RDS for PostgreSQL',
        wrong: [
          'PostgreSQL installed on Amazon EC2 instances',
          'Amazon DynamoDB',
          'Amazon ElastiCache',
        ],
        why: 'Amazon RDS runs PostgreSQL as a managed service: AWS handles provisioning, backups, patching and failover, and the team works with a normal PostgreSQL database. Installing PostgreSQL on EC2 leaves all of that work to the team. DynamoDB is a NoSQL database and ElastiCache an in-memory cache; neither is PostgreSQL.',
      },
      {
        key: 'unsupported-engine',
        difficulty: 3,
        question:
          'A vendor’s application requires a specialized database engine that none of the AWS managed database services offers. The company still wants to run it on AWS. Which option fits?',
        correct: 'Install and operate the database on Amazon EC2 instances',
        wrong: [
          'Use Amazon RDS, because it can run any database engine',
          'Use Amazon Aurora, because it is compatible with every engine',
          'Use AWS DMS, because it hosts databases during a migration',
        ],
        why: 'On EC2 the customer controls the operating system and can install any database software, at the price of doing the patching, backups and high availability itself. RDS runs only the engines AWS offers for it, and Aurora is compatible with MySQL and PostgreSQL only. AWS DMS moves data between databases; it does not host one.',
      },
      {
        key: 'what-stays-with-the-customer',
        difficulty: 3,
        question:
          'A company moves a database from its own servers to Amazon RDS. Which task is still the company’s responsibility?',
        correct: 'Designing the tables and tuning the application’s queries',
        wrong: [
          'Patching the operating system of the database host',
          'Replacing failed hardware underneath the database',
          'Running the automated daily backups of the database',
        ],
        why: 'A managed database service takes over the infrastructure work: hardware, the host operating system and automated backups. What is stored and how it is used remain with the customer, so schema design, query tuning and deciding who may access the data do not go away.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-databases-relational',
    2,
    'Relational means tables, SQL, joins and transactions. Then ask: a familiar engine as it is, or the engine AWS built for the cloud?',
    [
      {
        key: 'orders-and-joins',
        question:
          'An ordering system stores customers, orders and order lines in related tables. It joins them with SQL and needs transactions so that an order is saved completely or not at all. Which service fits?',
        correct: 'Amazon RDS',
        wrong: ['Amazon DynamoDB', 'Amazon ElastiCache', 'Amazon Neptune'],
        why: 'Related tables, SQL joins and transactions describe a relational database, and Amazon RDS is the managed relational database service. DynamoDB is a key-value NoSQL database that does not join tables, ElastiCache is an in-memory cache, and Neptune is a graph database for relationship-heavy data rather than classic order processing.',
      },
      {
        key: 'cloud-native-engine',
        question:
          'A company wants a relational database that is compatible with MySQL but was built by AWS for the cloud, with storage that is replicated across several Availability Zones and grows automatically. Which service fits?',
        correct: 'Amazon Aurora',
        wrong: ['Amazon RDS for MySQL', 'Amazon DynamoDB', 'Amazon Redshift'],
        why: 'Aurora is the relational engine AWS designed itself: it is compatible with MySQL and PostgreSQL, and its storage layer replicates across Availability Zones and expands as data grows. RDS for MySQL runs the standard community MySQL engine. DynamoDB is not relational, and Redshift is a data warehouse for analytics rather than an application database.',
      },
      {
        key: 'survive-a-zone-failure',
        difficulty: 3,
        question:
          'An Amazon RDS database must keep serving the application if the Availability Zone it runs in fails, by switching to a standby copy without anyone intervening. Which RDS capability provides this?',
        correct: 'A Multi-AZ deployment',
        wrong: [
          'An automated daily backup',
          'A larger database instance class',
          'A manual snapshot',
        ],
        why: 'In a Multi-AZ deployment RDS keeps a standby copy of the database in another Availability Zone and fails over to it automatically. Backups and snapshots allow a restore, but that takes time and a person or process to start it. A larger instance class adds capacity in the same zone and fails together with it.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-databases-nosql',
    2,
    'How is the data read: by joining tables with SQL, or by fetching an item by its key at very high volume?',
    [
      {
        key: 'player-profiles',
        question:
          'A mobile game stores each player’s profile as an item that is read and written by player ID. Traffic can jump to millions of requests, responses must take only a few milliseconds, and the team wants no servers to manage. Which service fits?',
        correct: 'Amazon DynamoDB',
        wrong: ['Amazon RDS', 'Amazon Redshift', 'Amazon Neptune'],
        why: 'DynamoDB is a serverless NoSQL key-value database with consistently fast responses at any scale, which matches lookups by player ID under spiky traffic. RDS is relational and runs on instances that must be sized. Redshift is a data warehouse for analytical queries, and Neptune is for data modeled as a graph.',
      },
      {
        key: 'what-dynamodb-is',
        difficulty: 3,
        question: 'Which statement correctly describes what Amazon DynamoDB is?',
        correct: 'It is a serverless key-value and document database with no instances to manage',
        wrong: [
          'It is a relational database engine that customers launch inside Amazon RDS',
          'It is an in-memory cache whose contents are lost whenever it restarts',
          'It is a data warehouse built for complex SQL queries over historical data',
        ],
        why: 'DynamoDB is a fully managed, serverless NoSQL database that stores key-value and document data durably. It is not one of the RDS engines, which are all relational. The in-memory cache is ElastiCache, and the data warehouse is Redshift.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-databases-in-memory',
    2,
    'Memory is far faster than disk. Which service exists to keep frequently needed data in memory in front of a slower store?',
    [
      {
        key: 'repeated-expensive-query',
        question:
          'A product page runs the same slow database query thousands of times a minute. The team wants to keep the result in memory so that most reads take under a millisecond and the database does less work. Which service fits?',
        correct: 'Amazon ElastiCache',
        wrong: ['Amazon Redshift', 'Amazon Neptune', 'Amazon DocumentDB'],
        why: 'ElastiCache is a managed in-memory cache: results are kept in memory, so repeated reads are extremely fast and never reach the database. Redshift is a data warehouse for analytics, Neptune is a graph database and DocumentDB is a document database; all three are primary data stores, not caches placed in front of one.',
      },
      {
        key: 'shared-sessions',
        difficulty: 3,
        question:
          'A web application runs on many servers and must share small, short-lived user session data between them with the fastest possible access. Which service is purpose-built for this kind of in-memory store?',
        correct: 'Amazon ElastiCache',
        wrong: ['Amazon Redshift', 'Amazon Neptune', 'AWS Database Migration Service (AWS DMS)'],
        why: 'Session data is small, short-lived and read constantly, which suits an in-memory store such as ElastiCache that all the servers can reach. Redshift is built for large analytical queries, Neptune for graph data, and AWS DMS moves data between databases; it does not store application data at all.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-databases-purpose-built',
    2,
    'Look at the shape of the data and the questions asked of it: connections between things, self-contained documents, or analysis across huge histories.',
    [
      {
        key: 'friends-of-friends',
        question:
          'A social network needs to answer questions such as “which friends of my friends follow this band?” by traversing many connections between people quickly. Which database service fits?',
        correct: 'Amazon Neptune',
        wrong: ['Amazon Redshift', 'Amazon DocumentDB', 'Amazon ElastiCache'],
        why: 'Neptune is a graph database: it stores things and the relationships between them and is built to follow those relationships efficiently. Redshift analyzes large tables of historical data, DocumentDB stores JSON-like documents, and ElastiCache is an in-memory cache; none is designed for traversing connections.',
      },
      {
        key: 'mongodb-workload',
        difficulty: 1,
        question:
          'A team runs an application that stores JSON documents in MongoDB. It wants a managed AWS database that works with its existing MongoDB drivers and tools. Which service fits?',
        correct: 'Amazon DocumentDB',
        wrong: ['Amazon Neptune', 'Amazon Redshift', 'Amazon Aurora'],
        why: 'Amazon DocumentDB is a managed document database with MongoDB compatibility, so existing MongoDB code and tools can work with it. Neptune is a graph database, Redshift a data warehouse, and Aurora a relational database compatible with MySQL and PostgreSQL, not with MongoDB.',
      },
      {
        key: 'years-of-sales',
        question:
          'Analysts run complex SQL queries over many years of sales data, hundreds of terabytes in total, to produce business reports. Which service is designed for this?',
        correct: 'Amazon Redshift',
        wrong: ['Amazon RDS', 'Amazon DynamoDB', 'Amazon ElastiCache'],
        why: 'Redshift is the AWS data warehouse, built to run analytical SQL over very large volumes of historical data. RDS is designed for the many small transactions of a running application, not warehouse-scale analysis. DynamoDB serves fast lookups by key, and ElastiCache is a cache.',
      },
      {
        key: 'reports-slow-down-orders',
        difficulty: 4,
        question:
          'An order-processing database on Amazon RDS slows down whenever analysts run heavy reports over years of order history. Which change fits the purpose of each service?',
        correct: 'Load the history into Amazon Redshift for reports and keep RDS for orders',
        wrong: [
          'Move order processing into Amazon Redshift and remove the RDS database',
          'Put Amazon ElastiCache in front of RDS and run the reports on the cache',
          'Move order processing into Amazon Neptune and run the reports on RDS',
        ],
        why: 'Transactions and analytics are different workloads. RDS suits the many small reads and writes of order processing, while Redshift is a data warehouse made for large analytical queries, so separating the two lets each do its job. Redshift is not meant for transaction processing, a cache cannot answer new analytical questions, and orders are not graph data.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-databases-migration',
    3,
    'A migration can involve two separate jobs: moving the data, and translating the database’s structure and code for a different engine. Which is needed here?',
    [
      {
        key: 'move-with-little-downtime',
        difficulty: 2,
        question:
          'A company wants to move a MySQL database from its data center to Amazon RDS for MySQL. The source database must stay in use while the data is copied, so that downtime is short. Which service is designed for this?',
        correct: 'AWS Database Migration Service (AWS DMS)',
        wrong: [
          'AWS Schema Conversion Tool (AWS SCT)',
          'AWS DataSync',
          'AWS Application Migration Service',
        ],
        why: 'AWS DMS copies data from a source database to a target while the source keeps running, and can keep replicating changes until the switch. AWS SCT converts schemas between different engines, which is unnecessary from MySQL to MySQL. DataSync transfers files and objects, and Application Migration Service rehosts whole servers rather than migrating into a managed database.',
      },
      {
        key: 'translate-the-schema',
        question:
          'A company is moving from an Oracle database to Amazon Aurora PostgreSQL. Its tables, views and stored procedures must be rewritten in the form the new engine understands. Which tool is built specifically for this conversion?',
        correct: 'AWS Schema Conversion Tool (AWS SCT)',
        wrong: ['AWS DataSync', 'Amazon RDS Multi-AZ', 'Amazon Redshift'],
        why: 'AWS SCT converts a database schema and code objects such as views and stored procedures from one engine to another, and reports what it could not convert automatically. DataSync moves files, Multi-AZ is a high-availability feature of RDS, and Redshift is a data warehouse. The data itself is then moved with AWS DMS.',
      },
      {
        key: 'two-tools-together',
        difficulty: 4,
        question:
          'A company migrates from Microsoft SQL Server in its data center to Amazon Aurora MySQL, a different database engine. Which approach matches what the AWS migration tools are for?',
        correct: 'AWS SCT to convert the schema and code, then AWS DMS to move the data',
        wrong: [
          'AWS DMS alone, because the source and target are the same database engine',
          'AWS SCT alone, because converting a schema also copies all of its rows',
          'AWS DataSync to copy the database files, then AWS SCT to start them',
        ],
        why: 'Between different engines (a heterogeneous migration) there are two jobs: AWS SCT translates the schema and code for the target engine, and AWS DMS migrates the data with little downtime. The engines here are not the same, so conversion is needed; converting a schema does not move data; and database files copied from one engine cannot be opened by another.',
      },
      {
        key: 'same-engine',
        question:
          'A company migrates from PostgreSQL in its data center to Amazon RDS for PostgreSQL. Which statement about this migration is correct?',
        correct: 'The engines match, so AWS DMS can move the data with no schema conversion step',
        wrong: [
          'AWS SCT must run first, because every migration needs a converted schema',
          'AWS DMS cannot be used, because the source database is outside AWS',
          'The source must be shut down for the whole time the data is being copied',
        ],
        why: 'When source and target use the same engine (a homogeneous migration) the schema is already in the right form, so AWS DMS can migrate the data directly. AWS SCT is for moving between different engines. DMS is designed to read from databases outside AWS, and it keeps the source running during the copy.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-databases-service-matching',
    2,
    'Take each option on its own and ask what kind of database the service really is.',
    [
      {
        key: 'service-to-type',
        difficulty: 1,
        question: 'Which pairings of an AWS database service with its type are correct?',
        right: ['Amazon DynamoDB: key-value NoSQL database', 'Amazon Neptune: graph database'],
        wrong: [
          'Amazon Redshift: in-memory cache',
          'Amazon ElastiCache: data warehouse',
          'Amazon DocumentDB: relational database',
        ],
        why: 'DynamoDB is a key-value (and document) NoSQL database and Neptune is a graph database. The other three are swapped: Redshift is the data warehouse, ElastiCache is the in-memory cache, and DocumentDB is a document database with MongoDB compatibility rather than a relational one.',
      },
      {
        key: 'rds-engines',
        question:
          'A company wants to run its existing relational databases on Amazon RDS. Which database engines does Amazon RDS offer?',
        right: ['MariaDB', 'Oracle Database'],
        wrong: ['MongoDB', 'Apache Cassandra', 'Redis OSS'],
        why: 'Amazon RDS offers relational engines: Aurora, MySQL, MariaDB, PostgreSQL, Oracle Database, Microsoft SQL Server and Db2. MongoDB, Apache Cassandra and Redis OSS are NoSQL or in-memory systems; AWS has other services for those kinds of data, such as DocumentDB and ElastiCache, but they are not RDS engines.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-databases-division-of-work',
    3,
    'Infrastructure chores can be handed to a managed service. Decisions about the data, and unusual needs, cannot.',
    [
      {
        key: 'what-rds-does',
        question: 'Which tasks does Amazon RDS carry out on the customer’s behalf?',
        right: [
          'Taking automated backups of the database',
          'Applying patches to the database engine software',
        ],
        wrong: [
          'Rewriting slow SQL queries in the application',
          'Designing the tables and indexes for the data',
          'Deciding which users may read which data',
        ],
        why: 'RDS automates the operational work of a database, including backups and engine patching. It does not know what the application needs, so writing efficient queries, designing the schema and controlling access to the data stay with the customer under the shared responsibility model.',
      },
      {
        key: 'reasons-for-ec2',
        question:
          'Which are valid reasons to run a database on Amazon EC2 instead of using a managed database service?',
        right: [
          'The required database engine is not offered by any managed service',
          'The team needs full control of the operating system under the database',
        ],
        wrong: [
          'The team wants AWS to take care of backups and patching',
          'The team wants automatic failover without building it itself',
          'The team wants to spend less time on database administration',
        ],
        why: 'A database on EC2 makes sense when control matters more than convenience: an engine or setup that managed services do not provide, or full access to the operating system. Backups, patching, automatic failover and less administration are exactly what a managed service provides, so they are reasons to choose one, not to avoid it.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-databases-close-calls',
    5,
    'Two options look alike. Find the one constraint in the scenario that only one of them satisfies.',
    [
      {
        key: 'documents-and-existing-code',
        question:
          'An application stores JSON documents and uses MongoDB drivers and queries throughout its code. The company wants a managed database and no rewrite of the data-access code. A colleague points out that Amazon DynamoDB also stores documents and is serverless. Which option meets both requirements?',
        correct:
          'Amazon DocumentDB, because its MongoDB compatibility keeps the existing code working',
        wrong: [
          'Amazon DynamoDB, because it stores documents and accepts the MongoDB drivers as they are',
          'MongoDB on Amazon EC2 instances, because that keeps the code and is fully managed',
          'Amazon Neptune, because documents that refer to each other form a graph',
        ],
        why: 'Both DocumentDB and DynamoDB can hold documents, so the deciding constraint is the existing MongoDB code. DocumentDB is compatible with MongoDB drivers and queries; DynamoDB has its own API, so the data-access code would have to be rewritten. MongoDB on EC2 keeps the code but is managed by the customer, and Neptune is a graph database with a different model again.',
      },
      {
        key: 'failover-with-little-administration',
        question:
          'A small team needs a Microsoft SQL Server database with automatic failover to another Availability Zone, automated backups and as little administration as possible. Nothing requires access to the operating system. Which option is the best fit, measured by the least administration that still meets the requirements?',
        correct: 'Amazon RDS for SQL Server in a Multi-AZ deployment',
        wrong: [
          'SQL Server on EC2 instances in two zones, with failover scripted by the team',
          'Amazon RDS for SQL Server in one zone, with a snapshot taken every day',
          'Amazon DynamoDB, because it is serverless and needs no administration',
        ],
        why: 'RDS with Multi-AZ provides the standby, the automatic failover and the backups as part of the service. SQL Server on EC2 in two zones can reach the same availability, but the team would build and maintain the failover, backups and patching itself. A single-zone RDS database with snapshots is little work but does not fail over automatically, and DynamoDB is not SQL Server.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-databases-migration-constraints',
    5,
    'Before choosing tools, decide whether the target engine understands the source schema as it is.',
    [
      {
        key: 'compatible-target',
        question:
          'A company moves a large MySQL database from its data center to Amazon Aurora MySQL. Downtime must stay under an hour. One engineer proposes AWS SCT followed by AWS DMS “because Aurora is a different engine”; another proposes AWS DMS with ongoing replication only. Which plan is correct?',
        correct:
          'DMS with ongoing replication only, because Aurora MySQL accepts the MySQL schema as it is',
        wrong: [
          'SCT and then DMS, because moving to Aurora always requires a converted schema',
          'SCT only, because converting the schema also transfers the rows of every table',
          'A full export and import with the source shut down, because DMS needs it offline',
        ],
        why: 'Aurora MySQL is compatible with MySQL, so this is a homogeneous migration and there is nothing for SCT to convert. DMS copies the data while the source stays in use and keeps replicating changes, which is what keeps downtime short. SCT would be needed only if the engines differed; it does not move data, and DMS does not require the source to be offline.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-databases-splitting-workloads',
    4,
    'One part of the workload fits the current database badly. Move that part to the service built for it and leave the rest alone.',
    [
      {
        key: 'chains-of-accounts',
        question:
          'A bank keeps billing data and account-transfer data in Amazon RDS. Billing works well. Fraud analysts, however, search for chains of accounts linked through six or more transfers, a different chain in every query, and those queries are very slow. Which change fits the purpose of each service?',
        correct: 'Keep billing in RDS and move the account-transfer links to Amazon Neptune',
        wrong: [
          'Move both billing and the account-transfer links to Amazon Neptune',
          'Keep billing in RDS and move the account-transfer links to Amazon Redshift',
          'Keep everything in RDS and put Amazon ElastiCache in front of the queries',
        ],
        why: 'Following long chains of connections is graph work, which Neptune is built for, while billing is ordinary relational, transactional data that belongs in RDS. Moving billing to a graph database would make it worse. Redshift is for large analytical summaries rather than hopping along relationships, and a cache only helps when the same query repeats, which these do not.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-databases-combined-designs',
    4,
    'Treat each need as its own small question, then check each statement against the role of the service it names.',
    [
      {
        key: 'orders-and-carts',
        question:
          'An online shop needs a store for orders, which require transactions and joins, and a store for shopping carts, which are fetched by cart ID at very high and spiky volume with no servers to manage. Which choices fit these two needs?',
        right: ['Amazon Aurora for the orders', 'Amazon DynamoDB for the carts'],
        wrong: [
          'Amazon Redshift for the orders',
          'Amazon Neptune for the carts',
          'Amazon ElastiCache for the orders',
        ],
        why: 'Orders are relational and transactional, which suits Aurora, and carts are items looked up by key at unpredictable scale, which suits serverless DynamoDB. Redshift is a data warehouse for analysis, not for taking orders. Neptune is for graph data, and ElastiCache is a cache placed in front of a database rather than the place where orders are kept.',
      },
      {
        key: 'different-engine-plan',
        question:
          'A company migrates an Oracle database with many stored procedures from its data center to Amazon Aurora PostgreSQL. The application must stay online while the data is copied. Which statements about the migration are correct?',
        right: [
          'The stored procedures must be converted for the new engine, which is the job of AWS SCT',
          'AWS DMS can keep copying changes, so the source stays in use until the switch',
        ],
        wrong: [
          'No conversion is needed, because both engines are relational, so AWS DMS is enough',
          'AWS SCT moves the rows once the schema is converted, so AWS DMS is optional',
          'The source database must be taken offline while AWS DMS copies the data',
        ],
        why: 'Oracle and PostgreSQL are different engines, so schema and code such as stored procedures have to be converted, which is what AWS SCT does, and AWS DMS then moves the data while the source keeps running. Being relational does not make two engines compatible. SCT converts structure rather than moving the data, and DMS is designed to work against a live source.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const technologyCoreQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awsf-deploying-operating': deployingOperating,
  'awsf-global-infrastructure': globalInfrastructure,
  'awsf-compute': compute,
  'awsf-databases': databases,
};
