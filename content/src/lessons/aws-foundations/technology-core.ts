import type { LessonSource } from '@pracstack/content-model';
import { doc, text, yaml } from '../helpers';

const VERSIONS = 'AWS services and exam guide CLF-C02 as of December 2026';

export const technologyCoreLessons: readonly LessonSource[] = [
  {
    skillId: 'awsf-deploying-operating',
    version: 1,
    versions: VERSIONS,
    summary:
      'The ways to reach and control AWS (console, command line, SDKs, infrastructure as code), how to decide between doing something once by hand and automating it, and the three deployment models: cloud, hybrid and on-premises.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Every AWS service is controlled by sending it requests: create this server, list those files, delete that database. The set of requests a service accepts is its API (application programming interface). This is the single most useful fact about operating AWS: whatever tool you pick up, it ends up sending API requests for you. The tools differ in who is driving (a person, a script, an application) and in how repeatable the work is.',
      },
      {
        kind: 'list',
        items: [
          'AWS Management Console: a website. You sign in with a browser and click. Nothing to install, everything is visual.',
          'AWS Command Line Interface (AWS CLI): a program you install and run in a terminal. One command is one API request, so commands can be saved in scripts and scheduled.',
          'AWS SDKs (software development kits): libraries for programming languages such as Python, Java, JavaScript, C# and Go. Application code uses them to call AWS.',
          'Infrastructure as code (IaC): files that describe the resources you want. A service reads the files and creates everything for you. On AWS that service is AWS CloudFormation.',
        ],
      },
      {
        kind: 'diagram',
        mermaid: `flowchart LR
  P["Person in a browser"] --> C["Management Console"]
  T["Person or script in a terminal"] --> CLI["AWS CLI"]
  A["Application code"] --> SDK["AWS SDK"]
  F["Template file"] --> CFN["CloudFormation"]
  C --> API["AWS service APIs"]
  CLI --> API
  SDK --> API
  CFN --> API
  API --> S["Compute, storage, databases and every other service"]`,
        caption:
          'Four ways in, one destination: the console, the CLI, the SDKs and CloudFormation all send requests to the same AWS service APIs.',
      },
      {
        kind: 'paragraph',
        text: 'The CLI and the SDKs are together called programmatic access, because software rather than a clicking person makes the requests. People sign in to the console with a user name, a password and, ideally, multi-factor authentication. Programmatic access uses credentials that software can present, which the identity and access management lesson covers.',
      },
      {
        kind: 'paragraph',
        text: 'How do you choose? Ask how often the task will be done and what a mistake would cost. A task done once, where a slip is harmless, is fastest in the console. A task done every week, or one that must come out identical every time, should be a repeatable process: a script or, for creating infrastructure, a template. Manual steps are slow, depend on memory, and leave no record of what was done; an automated process is the same on the hundredth run as on the first.',
      },
      {
        kind: 'paragraph',
        text: 'Separately from how you operate, there is the question of where applications run. There are three deployment models:',
      },
      {
        kind: 'list',
        items: [
          'Cloud: the whole application runs in the cloud. It may have been built there or migrated there.',
          'On-premises (also called private cloud): everything runs in the organization’s own data center, using virtualization and management tools to get some cloud-like efficiency. “On premises” simply means on the organization’s own property.',
          'Hybrid: cloud resources are connected to infrastructure that stays on premises, and the two work together. Common during a migration, or when some systems must stay on site.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'For any scenario, find the driver first. A person exploring: console. A script: CLI. An application: SDK. A whole environment that must be recreated reliably: infrastructure as code.',
      },
    ],
    concepts: [
      {
        term: 'AWS Management Console',
        text: 'The web interface to AWS. Best for learning a service, looking something up, and occasional one-off tasks. There is also the AWS Console Mobile Application, a phone app for checking resources and alerts on the go. Both are operated by a person, so neither can be scheduled or repeated automatically.',
      },
      {
        term: 'AWS CLI',
        text: 'A command-line tool: `aws` followed by a service and an operation. Because commands are text, they can be put in a shell script, kept in version control and run on a schedule. It suits administrators who automate tasks without writing a full program.',
      },
      {
        term: 'AWS SDKs',
        text: 'Libraries that let a program call AWS in its own language, with ordinary functions and objects. The SDK handles the details of signing each request and retrying when the network hiccups. Choose an SDK when the caller is an application, for example a web shop that saves receipts to storage.',
      },
      {
        term: 'AWS CloudFormation',
        text: 'The AWS infrastructure as code service. You write a template (a text file in YAML or JSON) that declares resources. CloudFormation creates them, in the right order, as a group called a stack. Edit the template and the stack is updated to match; delete the stack and its resources are removed together. The same template can be deployed in another account or Region to get the same environment.',
      },
      {
        term: 'AWS Cloud Development Kit (AWS CDK)',
        text: 'A way to write infrastructure as code in a programming language (TypeScript, Python, Java and others) instead of YAML or JSON. The CDK turns the program into CloudFormation templates and deploys them through CloudFormation. Recognize it as “infrastructure as code for developers who prefer a programming language”.',
      },
      {
        term: 'One-time operations and repeatable processes',
        text: 'A one-time operation is done once and by hand. A repeatable process is written down in a form a machine can run, so it gives the same result every time, can be reviewed before it runs, and can be run by anyone. Repeatability matters most for things done often, things done under pressure (recovering from an outage) and things that must be identical (test and production environments).',
      },
      {
        term: 'AWS Elastic Beanstalk',
        text: 'A service for deploying web applications without assembling the infrastructure yourself. You provide the code; Elastic Beanstalk creates and manages the servers, load balancer and scaling, and monitors health. The resources remain visible and adjustable in your account. Contrast with CloudFormation, where you describe every resource yourself.',
      },
      {
        term: 'AWS Systems Manager',
        text: 'An operations service for servers you already have: see them in one place, apply patches, run a command on hundreds at once, and open a shell session without exposing the servers to the internet. It works for Amazon EC2 instances and for servers in your own data center, so it is useful in hybrid setups.',
      },
      {
        term: 'AWS Outposts',
        text: 'AWS-owned and AWS-managed hardware installed in your building, running AWS services locally and controlled with the same console, APIs and tools as the cloud. It is a hybrid option for workloads that need very low latency to on-site equipment or that must process data locally.',
      },
      {
        term: 'Connecting to AWS',
        text: 'AWS can be reached over the public internet, which is how the console, CLI and SDKs normally work. To join a company network to its AWS resources there are two further options: AWS Site-to-Site VPN, an encrypted tunnel over the internet that is quick to set up, and AWS Direct Connect, a dedicated private line that avoids the internet and gives more consistent performance but takes longer to establish.',
      },
    ],
    examples: [
      {
        title: 'Four tasks, four ways in',
        goal: 'A travel company has four different jobs to do on AWS this week. Decide the access method for each.',
        code: text(`Task                                              Driver        Method
------------------------------------------------  ------------  ----------------
Finance lead wants to view last month's charts     a person      Management Console
Export a list of servers to a file every Monday    a script      AWS CLI
Booking website stores ticket PDFs when issued     application   AWS SDK
Create a full copy of production for a load test   a template    CloudFormation`),
        steps: [
          'The finance lead is a person looking at something. A browser is all that is needed: the console.',
          'The Monday export is the same command every week. A CLI command in a scheduled script does it with nobody present.',
          'The booking website is software that must call AWS while it runs. That is what an SDK is for.',
          'A copy of production involves many resources that must match the original. A CloudFormation template (or CDK code) recreates them exactly, and deleting the stack afterwards cleans everything up.',
        ],
      },
      {
        title: 'A storage bucket described as code',
        goal: 'See what infrastructure as code looks like, and why it is repeatable.',
        code: yaml(`AWSTemplateFormatVersion: '2010-09-09'
Description: Storage for scanned travel documents
Resources:
  DocumentsBucket:
    Type: AWS::S3::Bucket
    Properties:
      VersioningConfiguration:
        Status: Enabled`),
        steps: [
          'The template declares what should exist (one storage bucket with versioning turned on), not the steps to create it.',
          'Deploying the template creates a stack containing the bucket. Deploying it again in a second account or Region gives a second, identically configured bucket.',
          'The file can be stored in version control. A colleague can review a change before it is applied, and the history shows who changed what and when.',
          'At this level you only need to recognize a template and know what CloudFormation does with it; you are not expected to write one.',
        ],
      },
      {
        title: 'Naming the deployment model',
        goal: 'Classify three organizations by where their applications run.',
        code: text(`Organization          Where things run                               Model
--------------------  ---------------------------------------------  -----------
Food delivery app     Everything on AWS; the company owns no servers  Cloud
Insurance company     Claims system in its own data center, linked    Hybrid
                      to a customer portal on AWS
Defense contractor    Everything in its own data center, virtualized  On-premises`),
        steps: [
          'The delivery app has no data center at all, so it is a cloud deployment.',
          'The insurer has systems on both sides that are connected and depend on each other: hybrid. If the claims system later moves to AWS, it becomes a cloud deployment.',
          'The contractor uses cloud-style technology (virtualization) but only on its own hardware: on-premises, also called private cloud.',
          'If the insurer wanted AWS services physically inside its data center, AWS Outposts would provide that while keeping the deployment hybrid.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Thinking the console can do things the CLI and SDKs cannot',
        text: 'The console is not a more powerful or more official route. It is one front end to the same service APIs that the CLI and SDKs call. Choose by who is doing the work and how often, not by what is possible.',
      },
      {
        title: 'Confusing an SDK with infrastructure as code',
        text: 'Both involve code, but they answer different needs. An SDK lets a running application use AWS services (store a file, send a message). Infrastructure as code describes the environment itself so it can be created and recreated. The AWS CDK belongs to the second group even though it uses a programming language.',
      },
      {
        title: 'Automating everything, or nothing',
        text: 'Writing a template for a lookup you will do once wastes time. Clicking through the same forty steps every week invites errors. Match the effort to how often the task repeats and how much consistency matters.',
      },
      {
        title: 'Calling any use of two Regions “hybrid”',
        text: 'Hybrid means cloud plus on-premises infrastructure, connected. Using several AWS Regions, or several Availability Zones, is still a cloud deployment.',
      },
      {
        title: 'Mixing up Elastic Beanstalk, CloudFormation and Systems Manager',
        text: 'Elastic Beanstalk deploys an application and builds its environment for you. CloudFormation builds whatever infrastructure your template describes. Systems Manager looks after servers that already exist. Deploy, describe, operate.',
      },
      {
        title: 'Changing templated resources by hand and leaving the template alone',
        text: 'A quick fix in the console is sometimes necessary, but CloudFormation does not write that change back into your template. The template and reality now disagree, other environments never receive the fix, and a later deployment can bring the old setting back. Put the same change into the template so that it stays the one description of the environment. The same reasoning is why a template beats a long script of CLI commands for building environments: a stack remembers what it created and can update or remove it as a unit, while a script only knows how to run its commands again.',
      },
    ],
    docs: [
      doc(
        'What is AWS CloudFormation?',
        'https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/Welcome.html',
      ),
      doc(
        'What is the AWS Command Line Interface?',
        'https://docs.aws.amazon.com/cli/latest/userguide/cli-chap-welcome.html',
      ),
      doc('What is the AWS CDK?', 'https://docs.aws.amazon.com/cdk/v2/guide/home.html'),
      doc(
        'What is AWS Elastic Beanstalk?',
        'https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/Welcome.html',
      ),
      doc(
        'What is AWS Systems Manager?',
        'https://docs.aws.amazon.com/systems-manager/latest/userguide/what-is-systems-manager.html',
      ),
      doc(
        'What is AWS Outposts?',
        'https://docs.aws.amazon.com/outposts/latest/userguide/what-is-outposts.html',
      ),
    ],
  },
  {
    skillId: 'awsf-global-infrastructure',
    version: 1,
    versions: VERSIONS,
    summary:
      'How AWS is laid out around the world (Regions, Availability Zones, edge locations), and how to use that layout for high availability, disaster recovery, low latency and data sovereignty.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'The cloud is not one giant computer. It is a large number of data centers (buildings full of servers, with power, cooling and network connections) grouped in a deliberate way. The grouping matters because every building can fail: power can go out, a river can flood, a cable can be cut. AWS organizes its data centers so that you can decide how much failure your application should survive, and how close it should be to the people who use it.',
      },
      {
        kind: 'list',
        items: [
          'Region: a separate geographic area, such as one in Ireland or one in Japan. Each Region is isolated from the others and contains several Availability Zones (at least three).',
          'Availability Zone (AZ): one or more data centers inside a Region, with their own power, cooling and networking. The zones of a Region are many kilometers apart, yet close enough to be joined by fast private links.',
          'Edge location: a small site in or near a city, used to deliver content and accept traffic close to users. There are far more edge locations than Regions.',
        ],
      },
      {
        kind: 'diagram',
        mermaid: `flowchart TB
  U1["Users in Madrid"] --> E1["Edge location"]
  U2["Users in Warsaw"] --> E2["Edge location"]
  E1 --> R
  E2 --> R
  subgraph R["One AWS Region"]
    direction LR
    subgraph A["Availability Zone A"]
      D1["Data center"]
      D2["Data center"]
    end
    subgraph B["Availability Zone B"]
      D3["Data center"]
    end
    subgraph C["Availability Zone C"]
      D4["Data center"]
    end
    A <--> B
    B <--> C
  end`,
        caption:
          'A Region contains several Availability Zones, each made of one or more data centers and linked to the others by private connections. Edge locations sit outside the Region, near users, and pass requests to it.',
      },
      {
        kind: 'paragraph',
        text: 'High availability means an application keeps working when a part fails. The basic recipe on AWS is to run it in more than one Availability Zone of a Region. Because zones do not share power, cooling or network equipment, they do not share a single point of failure: what takes down one zone is very unlikely to take down another. And because they are connected by low-latency private links, the copies in different zones can work together as one system, even replicating data as it is written.',
      },
      {
        kind: 'paragraph',
        text: 'Several zones protect against losing a data center, but all the zones of a Region are in the same part of the world. There are four reasons to use more than one Region:',
      },
      {
        kind: 'list',
        items: [
          'Disaster recovery: restore service after an event that affects a whole Region.',
          'Business continuity: keep the business operating through such an event, which often means a second Region that is ready to take over.',
          'Low latency for end users: latency is the delay between a request and its response, and it grows with distance. Users on another continent get faster responses from a Region near them.',
          'Data sovereignty: laws can require that data stays within a country or territory. You choose the Region, and AWS does not move your data out of it; data leaves a Region only if you copy or replicate it.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'When you choose a Region, weigh four factors in this order: compliance (is the data allowed to be there?), latency (how far is it from the users?), service availability (does the Region offer the services and features you need? New ones do not appear everywhere at once) and price (the same resource can cost more in one Region than in another).',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Most services are Regional: you pick a Region and the resource lives there. A few, such as IAM and Amazon CloudFront, are global and are not tied to one Region.',
      },
    ],
    concepts: [
      {
        term: 'Region',
        text: 'A geographic area containing multiple Availability Zones. Regions are independent of each other, which contains failures and lets you control where data resides. The list of Regions grows over time, so learn the idea rather than a count.',
      },
      {
        term: 'Availability Zone',
        text: 'One or more discrete data centers with redundant power, networking and connectivity. A zone belongs to exactly one Region. Zones are separated by a meaningful distance (to avoid sharing a flood or a power failure) but stay within roughly 100 km of each other so that connections between them remain fast.',
      },
      {
        term: 'Edge location',
        text: 'A site where AWS delivers content and receives traffic close to users. Edge locations do not run your servers or databases. Amazon CloudFront, AWS Global Accelerator and the DNS service Amazon Route 53 use them.',
      },
      {
        term: 'High availability with multiple Availability Zones',
        text: 'Run at least two copies of each part of an application, in different zones. If a zone fails, the copies elsewhere carry on. This costs little extra complexity because the zones are in one Region, on one fast network, managed in one place. AWS does not spread your resources across zones for you: for most services you choose to do it.',
      },
      {
        term: 'When to use multiple Regions',
        text: 'For what one Region cannot give: recovery from a Region-wide event, continuity of the business through it, low latency for users far away, and keeping different sets of data in different jurisdictions. Running in several Regions costs more and adds complexity, so it needs one of these reasons.',
      },
      {
        term: 'Amazon CloudFront',
        text: 'A content delivery network (CDN). It keeps copies of content such as images, videos and web pages at edge locations, so a user downloads from a nearby site instead of from a distant Region. Fewer long trips means faster pages and less load on the origin, the place where the content really lives.',
      },
      {
        term: 'AWS Global Accelerator',
        text: 'A networking service that gives an application fixed IP addresses as its front door. Traffic enters AWS at the nearest edge location and travels over the AWS private network to the closest healthy copy of the application. It does not cache anything; it improves the route. Recognize it for traffic that cannot be cached and for moving users away from an unhealthy Region quickly.',
      },
      {
        term: 'AWS Local Zones',
        text: 'An extension of a Region that puts compute and storage near a large city that has no Region nearby. AWS runs the facility. Use it when users or systems in that city need very low latency and an edge cache is not enough, because the application itself must run close by.',
      },
      {
        term: 'AWS Outposts',
        text: 'AWS hardware installed in your own building and connected to a Region. Where a Local Zone brings AWS near your city, Outposts brings it inside your walls, for data that must be processed on site or equipment that needs an immediate response.',
      },
    ],
    examples: [
      {
        title: 'What each design survives',
        goal: 'A ticketing company wants to understand what it is buying with each level of redundancy.',
        code: text(`Design                                   Server  Data center  Whole AZ  Whole Region
                                         fails   fails        fails     fails
---------------------------------------  ------  -----------  --------  ------------
One server, one AZ                       down    down         down      down
Two servers, same AZ                     up      at risk      down      down
Servers in two AZs, one Region           up      up           up        down
Servers in two AZs in each of 2 Regions  up      up           up        up`),
        steps: [
          'A second server in the same zone covers a server failure, but both servers share the fate of that zone.',
          'Two zones cover the loss of a data center and of an entire zone. This is the standard design for high availability and is enough for most applications.',
          'Only a second Region covers a Region-wide event. The company should pay for that only if its recovery or continuity requirements demand it.',
          'Each step up adds cost and complexity, so the right design is the cheapest one that meets the stated requirement.',
        ],
      },
      {
        title: 'Choosing a Region for a new application',
        goal: 'A Canadian pharmacy chain is launching a prescription app for customers in Canada. Pick the Region by working through the four factors.',
        code: text(`Factor                 Finding                                           Effect
---------------------  ------------------------------------------------  -----------------------
Compliance             Health records must stay in Canada                Only Canadian Regions
Latency                Customers are all in Canada                       Canadian Region is close
Service availability   Every service the app needs is offered there      No obstacle
Price                  A US Region is a little cheaper                   Not allowed: see row 1

Decision: a Region in Canada.`),
        steps: [
          'Compliance comes first because it removes options entirely. A Region outside Canada cannot be chosen, whatever it costs.',
          'Latency agrees with compliance here: the customers are near the permitted Region.',
          'Service availability must be checked, not assumed. If a needed service were missing, the team would redesign around it, not break the residency rule.',
          'Price only chooses among Regions that pass the other tests.',
        ],
      },
      {
        title: 'Cache it, or speed up the route?',
        goal: 'Two teams want better performance for worldwide users. Choose between Amazon CloudFront and AWS Global Accelerator.',
        code: text(`Team A: recipe website
  Content: photos, videos and pages that are the same for every visitor
  Need:    faster loading far from the origin Region
  Choice:  Amazon CloudFront (cache copies at edge locations)

Team B: live voice chat service
  Content: real-time audio, different every moment, nothing to cache
  Need:    stable entry addresses and a fast, reliable path to the nearest
           healthy Region
  Choice:  AWS Global Accelerator (enter at the edge, travel the AWS network)`),
        steps: [
          'Ask whether the same bytes are sent to many users. If so, copies near the users help: that is CloudFront.',
          'Real-time traffic is different every time, so a cache has nothing to keep. What helps is a better network path: that is Global Accelerator.',
          'Both use edge locations, but for different jobs. Neither one runs the application; that still happens in a Region.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Treating an Availability Zone as a single data center',
        text: 'A zone is one or more data centers. More importantly, the zones of a Region are deliberately separate from each other. “Two servers in one zone” is not high availability, however many buildings that zone has.',
      },
      {
        title: 'Expecting AWS to copy data to other Regions',
        text: 'Data stays in the Region where you put it. That is what makes data sovereignty possible, and it also means disaster recovery in a second Region is something you set up, not something that happens by default.',
      },
      {
        title: 'Believing edge locations can host an application',
        text: 'Edge locations cache content and take in traffic. Servers and databases run in Regions (or in Local Zones and Outposts). If the need is to run compute near a city, look at Local Zones, not at edge locations.',
      },
      {
        title: 'Using multiple Regions when multiple Availability Zones would do',
        text: 'If the requirement is to survive the failure of a data center, several zones in one Region already meet it at lower cost. Reserve a second Region for Region-wide disasters, distant users or residency rules.',
      },
      {
        title: 'Picking the cheapest Region first',
        text: 'Price is the last of the four factors. A cheap Region that breaks a residency law, sits far from the users or lacks a needed service is the wrong Region.',
      },
    ],
    docs: [
      doc(
        'Regions and Zones (Amazon EC2 User Guide)',
        'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-regions-availability-zones.html',
      ),
      doc(
        'What is Amazon CloudFront?',
        'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html',
      ),
      doc(
        'What is AWS Global Accelerator?',
        'https://docs.aws.amazon.com/global-accelerator/latest/dg/what-is-global-accelerator.html',
      ),
      doc(
        'What is AWS Local Zones?',
        'https://docs.aws.amazon.com/local-zones/latest/ug/what-is-aws-local-zones.html',
      ),
      doc(
        'Availability Zones (AWS Fault Isolation Boundaries)',
        'https://docs.aws.amazon.com/whitepapers/latest/aws-fault-isolation-boundaries/availability-zones.html',
      ),
    ],
  },
  {
    skillId: 'awsf-compute',
    version: 1,
    versions: VERSIONS,
    summary:
      'The three ways to run code on AWS (virtual machines, containers, serverless functions), how to pick an EC2 instance family, and how auto scaling and load balancers make an application elastic and highly available.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Compute means the processing power that runs your software. In your own data center that is a physical server you buy and install. On AWS you rent compute by the second or by the request, and you choose how much of the machinery underneath you want to look after. There are three models, from most control to least work:',
      },
      {
        kind: 'list',
        items: [
          'Virtual machines: Amazon EC2 gives you instances, which are virtual servers. You choose the size and the operating system, install what you like, and you patch and scale them. Most control, most responsibility.',
          'Containers: a container packages an application together with everything it needs to run, so it behaves the same on a laptop and in the cloud. Containers start quickly and many can share one server. A service called an orchestrator starts, stops and replaces them.',
          'Serverless: you hand over code (or a container) and AWS runs it. Servers still exist, but you never see, size or patch them, and you pay for what runs rather than for servers standing by.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'EC2 instances come in many instance types, which are combinations of processor, memory, storage and network capacity. The types are grouped into families according to what they are best at. You do not need to memorize type names; you need to recognize which family suits a workload by asking which resource it needs most.',
      },
      {
        kind: 'paragraph',
        text: 'Whatever runs your code, two more ideas turn a single server into a dependable service. Elasticity means capacity follows demand, growing when traffic rises and shrinking when it falls, so you neither run out nor pay for idle servers. Amazon EC2 Auto Scaling provides this by changing the number of instances. A load balancer stands in front of the servers, gives users one address, and passes each request to a server that is working. On AWS that is Elastic Load Balancing.',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart TB
  U["Users"] --> LB["Elastic Load Balancing: one address, health checks"]
  subgraph ASG["Auto Scaling group: adds, removes and replaces instances"]
    direction LR
    subgraph AZ1["Availability Zone A"]
      I1["Instance"]
      I2["Instance"]
    end
    subgraph AZ2["Availability Zone B"]
      I3["Instance"]
      I4["Instance added at peak"]
    end
  end
  LB --> I1
  LB --> I2
  LB --> I3
  LB --> I4`,
        caption:
          'A load balancer spreads user requests across instances in two Availability Zones. The instances belong to an Auto Scaling group, which changes their number with demand and replaces any that fail.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'The two services are partners, not alternatives. Auto Scaling decides how many servers exist. The load balancer decides which server gets each request.',
      },
    ],
    concepts: [
      {
        term: 'Amazon EC2 and instance types',
        text: 'Amazon Elastic Compute Cloud (EC2) rents virtual servers called instances. An instance type such as `m5.large` names a family (the letter), a generation and a size. Bigger sizes of the same family have more of everything; different families have a different balance.',
      },
      {
        term: 'The five instance families to recognize',
        text: 'General purpose: a balance of processor, memory and networking, for web servers and everyday workloads. Compute optimized: fast processors for processor-bound work such as batch processing, media encoding and scientific modeling. Memory optimized: lots of RAM for large datasets held in memory. Storage optimized: very fast access to large amounts of data on local disks. Accelerated computing: hardware accelerators such as GPUs, for machine learning and graphics.',
      },
      {
        term: 'Container images and Amazon ECR',
        text: 'A container image is the packaged, ready-to-run form of an application. Amazon Elastic Container Registry (ECR) is where images are stored, versioned and shared. A registry stores images; it does not run them.',
      },
      {
        term: 'Amazon ECS and Amazon EKS',
        text: 'Both are container orchestrators: they run containers, keep the right number going and replace ones that fail. Amazon Elastic Container Service (ECS) is designed by AWS and is the simpler choice if you have no existing tooling. Amazon Elastic Kubernetes Service (EKS) runs Kubernetes, a widely used open-source orchestrator, with AWS operating its control plane (the part that manages the cluster). Choose EKS when a team already uses Kubernetes or wants its ecosystem.',
      },
      {
        term: 'AWS Fargate',
        text: 'Serverless compute for containers. With ECS or EKS, containers must run on something: either EC2 instances that you manage, or Fargate, where AWS supplies and maintains the capacity. Fargate is not an orchestrator; it replaces the servers under one. It suits containers of any duration, including long-running ones. The trade-off is control: with Fargate there is no host for you to log in to or install software on, so a workload that needs changes to the host operating system has to run on EC2 instances.',
      },
      {
        term: 'AWS Lambda',
        text: 'Serverless functions. You upload code, and Lambda runs it when an event occurs (a file arrives, a web request comes in, a timer fires). It scales automatically with the number of events, and you pay for requests and running time, so idle costs nothing. One run of a function has a time limit measured in minutes (30 minutes for a standard function as of December 2026; older material says 15), so Lambda fits short tasks, not long-running processes.',
      },
      {
        term: 'Amazon EC2 Auto Scaling',
        text: 'Keeps a group of instances at the right size. You set a minimum, a maximum and rules; it adds instances when demand rises (scaling out), removes them when demand falls (scaling in), and replaces instances that become unhealthy. This is elasticity in practice, and across several Availability Zones it also supports high availability.',
      },
      {
        term: 'Elastic Load Balancing',
        text: 'Distributes incoming traffic across many targets (instances, containers) in one or more Availability Zones. It checks the health of each target and stops sending requests to any that fail, so users are not affected by a broken server. It does not create or repair servers.',
      },
      {
        term: 'Services that do more for you',
        text: 'AWS Elastic Beanstalk: give it web application code and it builds and manages the instances, load balancer and scaling. Amazon Lightsail: simple virtual servers with compute, storage and data transfer bundled at a predictable monthly price, for small sites and beginners. AWS Batch: submit many computing jobs to a queue and it provisions compute, runs them and cleans up. AWS Outposts: AWS compute installed in your own data center.',
      },
    ],
    examples: [
      {
        title: 'Matching workloads to instance families',
        goal: 'A media company is moving five workloads to EC2. Choose a family for each by finding the resource it needs most.',
        code: text(`Workload                                    Needs most            Family
------------------------------------------  --------------------  ---------------------
Company intranet and a staging server       nothing in particular General purpose
Weather simulation, all cores at 100%       processor             Compute optimized
Real-time fraud scoring on data held in RAM memory                Memory optimized
Search index rebuilt constantly on local    fast local disk       Storage optimized
  disks
Rendering 3D animation frames on GPUs       GPU                   Accelerated computing`),
        steps: [
          'Start with general purpose unless something stands out. Most ordinary applications belong there.',
          'A workload that keeps processors busy but uses modest memory wants compute optimized.',
          'A workload that holds its data in RAM wants memory optimized, however little processor it uses.',
          'A workload limited by reading and writing local disks wants storage optimized.',
          'A workload that needs GPUs wants accelerated computing. “Compute optimized” does not mean GPUs.',
        ],
      },
      {
        title: 'Virtual machine, container or function?',
        goal: 'A logistics company has three pieces of software to run. Choose the compute model for each.',
        code: text(`1. Legacy route planner
   Needs a specific operating system version and a licensed driver.
   Runs all day, every day.
   -> Amazon EC2 instances (full control of the operating system)

2. Parcel tracking service
   Twelve small services already packaged as containers.
   The team does not want to manage servers.
   -> Amazon ECS with AWS Fargate (orchestrator + serverless capacity)

3. Label generator
   Creates a shipping label in under a second each time an order is paid.
   Quiet for hours, then hundreds at once.
   -> AWS Lambda (event-driven, scales itself, no charge when idle)`),
        steps: [
          'Control of the operating system is the deciding need for the route planner, and only EC2 gives it.',
          'The tracking service is already in containers. ECS orchestrates them, and Fargate removes the servers the team does not want. Had the team been using Kubernetes, EKS would replace ECS; Fargate works with both.',
          'The label generator is short, triggered by an event and unevenly busy: the textbook case for Lambda.',
          'If a piece of work were containerized but ran for hours, it would stay with Fargate, because a single Lambda run is limited to minutes, not hours.',
        ],
      },
      {
        title: 'A day with auto scaling',
        goal: 'See how an Auto Scaling group behind a load balancer follows demand for a news website.',
        code: text(`Auto Scaling group: minimum 2, maximum 8 instances, across 2 Availability Zones

Time    Event                       Instances   What happened
------  --------------------------  ----------  -------------------------------
03:00   Night, little traffic       2           Stays at the minimum
08:00   Morning readers arrive      4           Scaled out by 2
12:30   Breaking story              8           Scaled out to the maximum
12:45   One instance stops working  8           Replaced with a new instance
16:00   Traffic falls               4           Scaled in by 4
23:00   Night again                 2           Back to the minimum`),
        steps: [
          'The minimum of two, in different zones, keeps the site available even when traffic is low.',
          'As demand grows the group adds instances, and the load balancer starts sending requests to each new one once it is healthy.',
          'When an instance fails, the load balancer stops using it at once and the group launches a replacement. Readers notice nothing.',
          'When demand falls the extra instances are removed, so the company pays for eight instances only for the hours it needed eight.',
          'The maximum is a safety limit on cost.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Thinking serverless means no servers',
        text: 'Servers are still there. Serverless means AWS provisions, patches and scales them and you pay for use. What you give up is control over the operating system, and with Lambda, long running times.',
      },
      {
        title: 'Confusing the three container services',
        text: 'ECR stores images. ECS and EKS run containers. Fargate supplies capacity for ECS or EKS so there are no instances to manage. A sentence such as “run the containers on ECR” is always wrong.',
      },
      {
        title: 'Expecting a load balancer to add servers',
        text: 'A load balancer only distributes requests among the servers that exist and skips unhealthy ones. Adding, removing and replacing servers is the work of EC2 Auto Scaling.',
      },
      {
        title: 'Reading “compute optimized” as “the best for everything”',
        text: 'Each family is optimized for one kind of demand. Compute optimized instances help when the processor is the limit. They do not have more memory or GPUs, and for a balanced workload they simply cost more.',
      },
      {
        title: 'Choosing a bigger instance to gain availability',
        text: 'A larger instance is still one instance in one Availability Zone. Availability comes from several instances in several zones behind a load balancer; a bigger size only adds capacity.',
      },
    ],
    docs: [
      doc(
        'Amazon EC2 instance types',
        'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-types.html',
      ),
      doc(
        'What is Amazon Elastic Container Service?',
        'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/Welcome.html',
      ),
      doc(
        'What is Amazon EKS?',
        'https://docs.aws.amazon.com/eks/latest/userguide/what-is-eks.html',
      ),
      doc('What is AWS Lambda?', 'https://docs.aws.amazon.com/lambda/latest/dg/welcome.html'),
      doc(
        'What is Amazon EC2 Auto Scaling?',
        'https://docs.aws.amazon.com/autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html',
      ),
      doc(
        'What is Elastic Load Balancing?',
        'https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/what-is-load-balancing.html',
      ),
    ],
  },
  {
    skillId: 'awsf-databases',
    version: 1,
    versions: VERSIONS,
    summary:
      'Why AWS offers many kinds of database, how to match one to the shape of the data, when to let AWS manage the database and when to run it yourself on EC2, and the two tools that migrate databases to AWS.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A database stores data so that applications can find and change it quickly and safely. For decades the default was the relational database: data in tables of rows and columns, tables linked to each other, and a language called SQL to query them. Relational databases are excellent at keeping related data consistent, for example making sure an order and its payment are saved together or not at all (a transaction).',
      },
      {
        kind: 'paragraph',
        text: 'Not all data looks like linked tables, though, and not every application asks the same kind of question. A game looks up one player by ID millions of times a minute. A recommendation engine follows connections between people. Analysts sum ten years of sales. AWS therefore offers purpose-built databases: several services, each designed for one shape of data and one pattern of use. The collective name for the non-relational ones is NoSQL.',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart TD
  Q{"What does the data look like and how is it used?"}
  Q -->|"Related tables, SQL, transactions"| R["Amazon RDS or Amazon Aurora"]
  Q -->|"Items fetched by key, huge scale"| D["Amazon DynamoDB"]
  Q -->|"Hot data that must be read from memory"| E["Amazon ElastiCache"]
  Q -->|"JSON documents, MongoDB compatible"| DOC["Amazon DocumentDB"]
  Q -->|"Connections between things"| N["Amazon Neptune"]
  Q -->|"Analysis over large histories"| RS["Amazon Redshift"]`,
        caption:
          'Choosing a database by the shape and use of the data: relational tables lead to Amazon RDS or Aurora, key lookups to DynamoDB, in-memory data to ElastiCache, documents to DocumentDB, graphs to Neptune and large-scale analysis to Redshift.',
      },
      {
        kind: 'paragraph',
        text: 'The second decision is who runs the database. You can install database software on an Amazon EC2 instance, exactly as you would on your own server. Then you choose the version and control everything, and you also do everything: patch the operating system and the database, take and test backups, build a standby copy and arrange failover (switching to the standby when the main copy fails). Or you can use a managed database service, where AWS does that operational work and you use the database.',
      },
      {
        kind: 'list',
        items: [
          'Choose a managed service by default: less administration, built-in backups, patching and high availability.',
          'Choose EC2 when you need something a managed service does not offer: a database engine AWS has no service for, or full control of the operating system under the database.',
          'Either way, the data itself is yours to look after: the design of the tables, the efficiency of the queries and who may access what.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'In a scenario, look for the phrase that reveals the data shape: “joins” and “transactions” (relational), “by key” and “any scale” (key-value), “cache” or “sub-millisecond” (in-memory), “relationships” (graph), “data warehouse” or “reports over years” (analytics).',
      },
    ],
    concepts: [
      {
        term: 'Amazon RDS',
        text: 'Amazon Relational Database Service runs familiar relational engines for you: Aurora, MySQL, MariaDB, PostgreSQL, Oracle Database, Microsoft SQL Server and Db2. AWS handles the hardware, the operating system, automated backups and engine patching. Options you can turn on include a Multi-AZ deployment, which keeps a standby in another Availability Zone and fails over to it automatically, and read replicas, which are extra copies that take read traffic off the main database.',
      },
      {
        term: 'Amazon Aurora',
        text: 'A relational engine that AWS built for the cloud and offers through RDS. It is compatible with MySQL and PostgreSQL, so existing applications and tools work, but its storage is spread across several Availability Zones and grows automatically. Choose it when you want a managed relational database with higher performance and availability than the standard open-source engines.',
      },
      {
        term: 'Amazon DynamoDB',
        text: 'A serverless NoSQL database for key-value and document data. Each item is found by its key, responses take a few milliseconds whether the table is tiny or enormous, and there are no instances to size or patch. It fits high-volume, simple access patterns such as shopping carts, user profiles and device readings. It does not join tables the way a relational database does.',
      },
      {
        term: 'Amazon ElastiCache',
        text: 'A managed in-memory data store, compatible with the open-source engines Valkey, Redis OSS and Memcached. Because data is held in memory rather than on disk, reads take well under a millisecond. Its usual job is a cache: keep the results of frequent or expensive lookups in front of a slower database, or hold short-lived data such as web sessions.',
      },
      {
        term: 'Amazon DocumentDB',
        text: 'A managed document database with MongoDB compatibility. A document database stores each record as a JSON-like document whose fields can vary. Recognize it as the answer when a scenario mentions MongoDB workloads.',
      },
      {
        term: 'Amazon Neptune',
        text: 'A managed graph database. A graph stores things and the relationships between them, and is fast at questions that hop along many relationships: social connections, recommendations, fraud rings, knowledge graphs.',
      },
      {
        term: 'Amazon Redshift',
        text: 'The AWS data warehouse. A data warehouse gathers large amounts of historical data, often from many systems, and runs analytical SQL over it for reporting and business intelligence. It is built for a small number of big questions, the opposite of an application database handling many tiny transactions.',
      },
      {
        term: 'AWS Database Migration Service (AWS DMS)',
        text: 'Moves data from a source database into AWS. The source stays in operation during the migration, and DMS can keep copying changes until you switch over, so downtime is short. When source and target use the same engine (a homogeneous migration, for example MySQL to MySQL) DMS is all that is needed. Compatible engines count as the same: PostgreSQL to Aurora PostgreSQL is homogeneous, because Aurora understands the PostgreSQL schema as it is.',
      },
      {
        term: 'AWS Schema Conversion Tool (AWS SCT)',
        text: 'Converts a database’s schema (its tables, views, stored procedures and other code) from one engine’s format to another’s, and reports anything that needs manual work. It is needed when the engines differ (a heterogeneous migration, for example Oracle to PostgreSQL): convert the schema with SCT, then move the data with DMS. DMS also includes a schema conversion capability for common cases.',
      },
    ],
    examples: [
      {
        title: 'Who does what: EC2 versus a managed service',
        goal: 'A veterinary clinic chain needs a MySQL database and has one part-time administrator. Compare the work under each option.',
        code: text(`Task                                  MySQL on Amazon EC2   Amazon RDS for MySQL
------------------------------------  --------------------  --------------------
Physical hardware and data center     AWS                   AWS
Operating system patches              Customer              AWS
Database engine patches               Customer              AWS
Automated backups                     Customer              AWS
Standby copy and automatic failover   Customer builds it    AWS (Multi-AZ option)
Table design and query tuning         Customer              Customer
Deciding who can access the data      Customer              Customer`),
        steps: [
          'On EC2, AWS is responsible only for the infrastructure under the instance. Everything from the operating system upward is the clinic’s work.',
          'On RDS, AWS takes over the middle rows: patching, backups and the machinery of failover.',
          'The bottom two rows never move. No service can know how the clinic’s data should be structured or who should see it.',
          'With one part-time administrator and a standard engine, RDS is the sensible choice. EC2 would be justified only by a need RDS cannot meet.',
        ],
      },
      {
        title: 'One company, five databases',
        goal: 'A music streaming company matches each kind of data to a purpose-built service.',
        code: text(`Data and use                                             Service
-------------------------------------------------------  ------------------
Subscriptions and payments: tables, SQL, transactions    Amazon Aurora
Listening position per user and track, read by key at    Amazon DynamoDB
  very high volume
Home page charts recomputed rarely but read constantly   Amazon ElastiCache
"Listeners who follow this artist also follow..."        Amazon Neptune
Royalty reports across eight years of play history       Amazon Redshift`),
        steps: [
          'Payments must be consistent and relate to subscriptions, so a relational database is right. Aurora and RDS are both valid; Aurora adds performance and availability.',
          'A listening position is one small item per key with huge request volume: key-value, so DynamoDB.',
          'Charts are the same for everyone and requested constantly: keep them in memory with ElastiCache and spare the database.',
          'Follower recommendations walk relationships between listeners and artists: a graph, so Neptune.',
          'Royalty reports scan years of history with analytical SQL: a data warehouse, so Redshift.',
          'Using several databases in one application is normal on AWS. Forcing all five jobs into one engine would make each of them worse.',
        ],
      },
      {
        title: 'Planning two migrations',
        goal: 'A library service moves two databases to AWS. Decide which tools each move needs.',
        code: text(`Migration 1
  Source:  MariaDB in the library's data center
  Target:  Amazon RDS for MariaDB
  Engines: the same (homogeneous)
  Plan:    AWS DMS copies the data and keeps it in sync until cutover

Migration 2
  Source:  Db2 in the library's data center
  Target:  Amazon Aurora PostgreSQL
  Engines: different (heterogeneous)
  Plan:    1. AWS SCT converts tables, views and stored procedures
           2. AWS DMS copies the data and keeps it in sync until cutover`),
        steps: [
          'First compare the engines. Same engine: the schema already fits, so only the data has to move.',
          'Different engines: the structure and code must be translated before the data can be loaded. That translation is the job of SCT.',
          'In both cases DMS moves the data while the source database stays in use, so the library’s catalog remains available during the migration.',
          'Remember the split as “SCT changes the shape, DMS moves the contents”.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Assuming a managed database means no responsibilities',
        text: 'AWS runs the infrastructure and the routine operations. You still design the schema, write efficient queries, choose settings such as Multi-AZ, and control access to the data.',
      },
      {
        title: 'Using a relational database for everything',
        text: 'Relational databases are the right default for related, transactional data, but a cache, a graph or a warehouse workload fits them badly. Read the scenario for the data shape before reaching for RDS.',
      },
      {
        title: 'Mixing up Redshift and RDS',
        text: 'Both speak SQL. RDS serves an application’s many small reads and writes. Redshift answers large analytical questions over history. “Data warehouse”, “analytics” and “business intelligence” point to Redshift.',
      },
      {
        title: 'Treating ElastiCache as the main database',
        text: 'A cache holds copies of data for speed, usually in front of a database that remains the source of truth. It answers repeated questions quickly; it is not where a business keeps its records of account.',
      },
      {
        title: 'Swapping the roles of DMS and SCT',
        text: 'DMS migrates data. SCT converts schemas and code between different engines. A same-engine migration needs no conversion; a different-engine migration needs both.',
      },
    ],
    docs: [
      doc(
        'What is Amazon RDS?',
        'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Welcome.html',
      ),
      doc(
        'What is Amazon Aurora?',
        'https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/CHAP_AuroraOverview.html',
      ),
      doc(
        'What is Amazon DynamoDB?',
        'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Introduction.html',
      ),
      doc(
        'What is Amazon ElastiCache?',
        'https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/WhatIs.html',
      ),
      doc(
        'What is AWS Database Migration Service?',
        'https://docs.aws.amazon.com/dms/latest/userguide/Welcome.html',
      ),
      doc(
        'What is the AWS Schema Conversion Tool?',
        'https://docs.aws.amazon.com/SchemaConversionTool/latest/userguide/CHAP_Welcome.html',
      ),
      doc(
        'Choosing an AWS database service',
        'https://docs.aws.amazon.com/decision-guides/latest/databases-on-aws-how-to-choose/databases-on-aws-how-to-choose.html',
      ),
    ],
  },
];
