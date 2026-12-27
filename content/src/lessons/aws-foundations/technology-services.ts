import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

const VERSIONS = 'AWS services and exam guide CLF-C02 as of December 2026';

export const technologyServicesLessons: readonly LessonSource[] = [
  {
    skillId: 'awsf-networking',
    version: 1,
    versions: VERSIONS,
    summary:
      'How a private network is built inside AWS with Amazon VPC, how it is protected and named, and how offices, data centers and users around the world connect to it.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A network is a group of computers that can send data to each other. Each computer has an IP address, a number such as `10.0.1.25` that works like a street address. In your own building you would buy switches, routers and firewalls to build a network. In AWS you get the same thing as a service: an Amazon Virtual Private Cloud (VPC) is your own logically isolated network inside one AWS Region. Nothing can enter or leave it unless you allow it.',
      },
      {
        kind: 'paragraph',
        text: 'A VPC is divided into subnets. A subnet is a smaller range of addresses that lives in exactly one Availability Zone, and it is where resources such as EC2 instances are actually placed. Using subnets in two or more Availability Zones lets an application survive the failure of one. Every subnet follows a route table: a list of rules that says where traffic should go next, a bit like road signs.',
      },
      {
        kind: 'paragraph',
        text: 'Whether a subnet is public or private depends only on those road signs:',
      },
      {
        kind: 'list',
        items: [
          'An internet gateway is the door between a VPC and the internet, in both directions. A subnet whose route table points internet traffic at the internet gateway is a public subnet. Web servers and load balancers go here.',
          'A subnet with no such route is a private subnet. Databases and application servers go here, out of reach of the internet.',
          'A NAT gateway (network address translation) sits in a public subnet and lets resources in private subnets start connections outward, for example to fetch updates, while the internet cannot start connections inward. It is a one-way door.',
        ],
      },
      {
        kind: 'diagram',
        mermaid: `flowchart TB
  net([Internet])
  igw[Internet gateway]
  dc[Company data center]
  subgraph vpc [VPC in one Region]
    subgraph aza [Availability Zone A]
      puba["Public subnet: web server, NAT gateway"]
      priva["Private subnet: database"]
    end
    subgraph azb [Availability Zone B]
      pubb["Public subnet: web server"]
      privb["Private subnet: database"]
    end
  end
  net <--> igw
  igw <--> puba
  igw <--> pubb
  priva -- outbound only --> puba
  privb -- outbound only --> puba
  dc -- VPN or Direct Connect --> vpc`,
        caption:
          'A VPC in one Region with a public and a private subnet in each of two Availability Zones. The internet gateway connects the public subnets to the internet in both directions; the private subnets reach the internet only outbound, through the NAT gateway in a public subnet. A company data center connects to the VPC through a VPN or AWS Direct Connect.',
      },
      {
        kind: 'paragraph',
        text: 'Two firewalls protect what is inside. A security group surrounds an individual resource; a network access control list (network ACL) surrounds a whole subnet. They differ in three ways that are worth memorizing:',
      },
      {
        kind: 'list',
        items: [
          'Level: a security group applies to a resource (an instance, a database); a network ACL applies to every resource in a subnet.',
          'Rules: a security group has allow rules only, and everything else is refused; a network ACL has allow and deny rules, checked in numbered order.',
          'Memory: a security group is stateful, meaning it remembers a request it let in and lets the answer out automatically; a network ACL is stateless, so traffic in each direction needs its own rule.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'The exam guide lists Amazon Inspector next to these two. Inspector is not a firewall: it is a service that automatically scans workloads such as EC2 instances and container images for known software vulnerabilities and for unintended network exposure, and reports what it finds so you can fix it.',
      },
      {
        kind: 'paragraph',
        text: 'People reach applications by name, not by number. The Domain Name System (DNS) is the phone book of the internet: it turns a name such as `shop.example.org` into an IP address. Amazon Route 53 is the AWS DNS service. It also registers domain names and can check the health of endpoints and answer with a healthy one, or with the one that responds fastest for that user.',
      },
      {
        kind: 'paragraph',
        text: 'Finally, a company network often has to be joined to AWS. AWS VPN creates encrypted tunnels over the ordinary internet: AWS Site-to-Site VPN joins a whole office or data center network to a VPC, and AWS Client VPN lets individual people connect from their own devices. AWS Direct Connect is different in kind: a dedicated physical connection from your site to AWS that does not use the public internet at all.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'For connectivity questions, look for the clue words. "Quick", "low cost" and "over the internet" point to a VPN. "Dedicated", "private" and "consistent performance" point to Direct Connect. "Remote employees" or "laptops" point to Client VPN.',
      },
    ],
    concepts: [
      {
        term: 'Amazon VPC',
        text: 'A logically isolated virtual network that you define in one Region. You choose its address range, split it into subnets across Availability Zones, and control routing and security. Almost every resource you launch lives in a VPC.',
      },
      {
        term: 'Subnet and route table',
        text: 'A subnet is a range of addresses in one Availability Zone that holds resources. Its route table decides where its traffic goes. A route to an internet gateway makes the subnet public; without one it is private.',
      },
      {
        term: 'Internet gateway and NAT gateway',
        text: 'An internet gateway gives two-way internet access to public subnets. A NAT gateway gives private subnets outbound-only access: they can call out, but nobody can call in.',
      },
      {
        term: 'Security group and network ACL',
        text: 'A security group is a stateful, allow-only firewall around a resource. A network ACL is a stateless firewall around a subnet with allow and deny rules. Used together they give two layers of defense: traffic meets the network ACL at the subnet boundary first and the security group at the resource second, and it must be allowed by both. Setting them up is the customer part of the shared responsibility model.',
      },
      {
        term: 'Amazon Inspector',
        text: 'Automated vulnerability management: it continually scans workloads for software vulnerabilities and unintended network exposure. It finds weaknesses; it does not block traffic. Do not confuse it with Amazon GuardDuty, which watches for threats and suspicious activity that are already under way.',
      },
      {
        term: 'Amazon Route 53',
        text: 'The DNS service: domain registration, translating names to addresses, and routing policies with health checks that steer users to a healthy or nearby endpoint. Because devices keep DNS answers for a while, a change made through DNS takes some time to reach everyone.',
      },
      {
        term: 'AWS VPN and AWS Direct Connect',
        text: 'Site-to-Site VPN: encrypted tunnels over the internet between a site and a VPC, fast to set up. Client VPN: the same idea for individual users. Direct Connect: a dedicated private line with consistent performance, which takes longer to install and is not encrypted by default.',
      },
      {
        term: 'VPC peering, AWS Transit Gateway and AWS PrivateLink',
        text: 'Three ways to connect privately inside AWS. VPC peering links exactly two VPCs. Transit Gateway is a hub to which many VPCs and on-premises networks attach. PrivateLink exposes one service to other VPCs privately, without joining the networks.',
      },
      {
        term: 'Amazon CloudFront, AWS Global Accelerator and Amazon API Gateway',
        text: 'CloudFront is a content delivery network: it caches content in edge locations near users. Global Accelerator gives an application fixed IP addresses and carries user traffic over the AWS global network to the best healthy endpoint, for any TCP or UDP application, including traffic that cannot be cached. Because the addresses stay the same, moving users to another Region needs no DNS change. API Gateway is a managed front door for creating, publishing and securing APIs.',
      },
    ],
    examples: [
      {
        title: 'Laying out a two-tier web application',
        goal: 'A booking site has web servers that the public must reach and a database that only the web servers may reach. Decide where each part goes.',
        code: text(`Component        Subnet    Reachable from internet?  Firewall rule (security group)
---------------  --------  ------------------------  ------------------------------------
Load balancer    public    yes                       allow HTTPS from anywhere
Web servers      private   no                        allow traffic from the load balancer
Database         private   no                        allow traffic from the web servers
NAT gateway      public    outbound use only         (managed by AWS)`),
        steps: [
          'Only the load balancer needs to be reached from the internet, so only it goes in a public subnet, whose route table points to the internet gateway.',
          'The web servers and the database go in private subnets. With no route from the internet, they cannot be contacted directly even if a firewall rule is wrong.',
          'Each security group allows only what the tier in front of it needs. There is nothing to deny: whatever is not allowed is refused.',
          'A NAT gateway in the public subnet lets the private servers download patches without becoming reachable.',
          'Repeating the same layout in a second Availability Zone keeps the site running if one zone fails.',
        ],
      },
      {
        title: 'Security group or network ACL?',
        goal: 'Decide which firewall to use for three requests from a security team.',
        code: text(`Request                                               Tool
----------------------------------------------------  ---------------
Allow the reporting server to query the database      security group
Refuse one known hostile address for a whole subnet   network ACL
Let replies to allowed requests through               security group
                                                      (automatic: stateful)`),
        steps: [
          'Permission for one resource to talk to another is a job for the security group of the resource being contacted.',
          'Refusing a specific address needs a deny rule, and only network ACLs have deny rules.',
          'Replies need no rule in a security group because it is stateful. In a network ACL the reply direction would need a rule of its own.',
        ],
      },
      {
        title: 'Connecting a head office to AWS',
        goal: 'A company wants its head office linked to its VPC now, and later wants a steadier link for nightly data transfers.',
        code: text(`Option              Path               Setup time      Performance   Encrypted
------------------  -----------------  --------------  ------------  -----------------
Site-to-Site VPN    public internet    short           varies        yes
Direct Connect      dedicated line     longer          consistent    not by default
Client VPN          public internet    short           varies        yes (per person)`),
        steps: [
          'To be connected soon, the company starts with a Site-to-Site VPN: it only needs the internet connection it already has.',
          'For the heavy nightly transfers it orders Direct Connect, which avoids the public internet and behaves consistently.',
          'Client VPN is not the answer for an office: it connects single devices, such as the laptop of someone traveling.',
          'Many companies keep the VPN as a backup path after Direct Connect is installed.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Thinking a NAT gateway makes a server public',
        text: 'A NAT gateway only lets private resources start connections outward. To accept connections from the internet a resource needs a route to an internet gateway and a public address. The two gateways solve opposite problems.',
      },
      {
        title: 'Looking for deny rules in a security group',
        text: 'Security groups only allow. If a scenario asks to block a particular address or range, the tool is a network ACL. Remember also that the network ACL is stateless, so it needs rules for both directions.',
      },
      {
        title: 'Assuming Direct Connect is a faster VPN',
        text: 'Direct Connect is a physical connection that bypasses the internet; it is not a tunnel over it, and it does not encrypt traffic unless you add encryption. A VPN is encrypted but shares the unpredictable public internet.',
      },
      {
        title: 'Mixing up Route 53 and CloudFront',
        text: 'Route 53 answers "what is the address for this name?" and sends no content. CloudFront delivers the content itself from an edge location near the user. A fast global website normally uses both.',
      },
      {
        title: 'Treating Amazon Inspector as a firewall',
        text: 'Inspector reports vulnerabilities and exposure; it does not filter traffic. Filtering is done by security groups and network ACLs.',
      },
    ],
    docs: [
      doc(
        'What is Amazon VPC?',
        'https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html',
      ),
      doc(
        'Security groups',
        'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html',
      ),
      doc('Network ACLs', 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html'),
      doc('NAT gateways', 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html'),
      doc(
        'What is Amazon Route 53?',
        'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/Welcome.html',
      ),
      doc(
        'What is AWS Site-to-Site VPN?',
        'https://docs.aws.amazon.com/vpn/latest/s2svpn/VPC_VPN.html',
      ),
      doc(
        'What is AWS Client VPN?',
        'https://docs.aws.amazon.com/vpn/latest/clientvpn-admin/what-is.html',
      ),
      doc(
        'What is AWS Direct Connect?',
        'https://docs.aws.amazon.com/directconnect/latest/UserGuide/Welcome.html',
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
        'What is AWS Transit Gateway?',
        'https://docs.aws.amazon.com/vpc/latest/tgw/what-is-transit-gateway.html',
      ),
      doc(
        'What is AWS PrivateLink?',
        'https://docs.aws.amazon.com/vpc/latest/privatelink/what-is-privatelink.html',
      ),
      doc(
        'What is Amazon Inspector?',
        'https://docs.aws.amazon.com/inspector/latest/user/what-is-inspector.html',
      ),
    ],
  },
  {
    skillId: 'awsf-storage',
    version: 1,
    versions: VERSIONS,
    summary:
      'The three kinds of storage (object, block and file), the AWS service for each, how Amazon S3 storage classes trade cost against access, and how data is aged, shared with on-premises systems and backed up.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Storage is where data stays when no program is running. There are three basic ways to organize it, and AWS has services for each. Knowing which kind a workload needs answers most storage questions.',
      },
      {
        kind: 'list',
        items: [
          'Object storage keeps each file as a complete object, together with a name (its key) and some descriptive metadata, in a container called a bucket. You store and fetch whole objects over the web. It is ideal for photos, video, backups, logs, static websites and data lakes. The service is Amazon S3 (Simple Storage Service).',
          'Block storage behaves like the hard disk of one computer: the operating system formats it and reads and writes small blocks. It is what boot disks and databases on a server need. The services are Amazon EBS (Elastic Block Store) and instance store.',
          'File storage is a shared folder: many computers mount the same file system and see the same directories and files. The services are Amazon EFS (Elastic File System) and Amazon FSx.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Amazon S3 has no size to plan: a bucket holds as many objects as you put in it. Two words describe how safe and reachable the data is. Durability is the chance that data is not lost; S3 is designed for 99.999999999 percent durability (eleven nines) because it stores every object redundantly. Availability is the share of time you can actually reach the data. An archive can be extremely durable and still take hours to hand an object back.',
      },
      {
        kind: 'paragraph',
        text: 'Not all data is needed equally often, so S3 offers storage classes. The idea is one trade: the less often and less urgently you need the data, the less you pay to store it, but the more you pay (in fees or waiting time) to get it back.',
      },
      {
        kind: 'list',
        items: [
          'S3 Standard: the default, for frequently accessed data. Highest storage price, no retrieval fee.',
          'S3 Intelligent-Tiering: for unknown or changing access patterns. S3 watches each object and moves it between access tiers for you; there are no retrieval fees. It never deletes anything: removing old objects is a lifecycle job.',
          'S3 Standard-IA (infrequent access): lower storage price, a fee per retrieval, still instant. Stored across several Availability Zones.',
          'S3 One Zone-IA: like Standard-IA but in a single Availability Zone, so cheaper and less resilient. For data you could recreate.',
          'S3 Glacier Instant Retrieval: archive data read perhaps once a quarter that must still open in milliseconds.',
          'S3 Glacier Flexible Retrieval: archives that are restored before use, in minutes to hours.',
          'S3 Glacier Deep Archive: the lowest-cost class, for data kept for years and restored within hours.',
          'S3 Express One Zone: a high-performance class in one Availability Zone for the most latency-sensitive applications. Recognize the name; it is rarely the answer at this level.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Data usually cools down as it ages. An S3 Lifecycle configuration is a set of rules that acts on age automatically: transition rules move objects to a cheaper class, and expiration rules delete them. You write the rule once and S3 applies it to every matching object.',
      },
      {
        kind: 'paragraph',
        text: 'For block storage, the key question is what happens when the instance stops. An EBS volume is a network-attached disk that exists separately from the instance: stop the instance and the data is still there, and you can copy the volume at a point in time with a snapshot. Instance store is disk space on the physical host that runs the instance: very fast and included in the instance price, but temporary. Its data is lost when the instance stops, is terminated, or the hardware fails.',
      },
      {
        kind: 'paragraph',
        text: 'For file storage, look at who mounts it. Amazon EFS is an elastic file system for Linux workloads that uses the NFS protocol; thousands of instances in different Availability Zones can share it, and it grows and shrinks by itself. Amazon FSx provides managed file systems built on popular file system software, most notably FSx for Windows File Server (Windows shares over SMB, with Active Directory) and FSx for Lustre (very fast storage for high performance computing).',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'A quick test for the three kinds: "store and fetch whole files by name over the web" is object, "a disk for this one server" is block, "a folder that many servers share" is file.',
      },
    ],
    concepts: [
      {
        term: 'Amazon S3 and object storage',
        text: 'Objects in buckets, reached over the web, with practically unlimited capacity and very high durability. Used for media, backups, logs, static website files and data for analytics. It is not a disk and not a mounted file system: programs reach it through an API, and an operating system cannot boot from it.',
      },
      {
        term: 'S3 storage classes',
        text: 'Per-object choices that trade storage price against retrieval cost and speed, from S3 Standard for hot data to S3 Glacier Deep Archive for data kept for years. One Zone classes also trade away resilience to the loss of an Availability Zone. The names Amazon S3 Glacier and S3 Glacier storage classes refer to the archive end of this range.',
      },
      {
        term: 'S3 Lifecycle',
        text: 'Rules that transition objects to another storage class or expire them when they reach a given age. The standard tool for data whose value fades predictably, such as logs and old versions.',
      },
      {
        term: 'Amazon EBS',
        text: 'Persistent block storage volumes for EC2 instances, in the same Availability Zone as the instance. Data survives stopping the instance. Snapshots give point-in-time copies for backup.',
      },
      {
        term: 'Instance store',
        text: 'Temporary block storage on the host computer of an instance. Fast and at no separate charge, but the data disappears on stop or termination. For caches, buffers and scratch files only.',
      },
      {
        term: 'Amazon EFS and Amazon FSx',
        text: 'Managed shared file systems. EFS: elastic NFS storage for Linux, shared across Availability Zones. FSx: a family that includes Windows File Server (SMB) and Lustre (high performance computing).',
      },
      {
        term: 'AWS Storage Gateway',
        text: 'Hybrid storage: a gateway in your data center offers familiar interfaces (file shares, disk volumes or virtual tapes) to on-premises applications, caches frequently used data locally, and keeps the data in AWS. It connects existing systems to cloud storage without rewriting them.',
      },
      {
        term: 'AWS Backup',
        text: 'A central service to automate backups across AWS services such as EBS, RDS, DynamoDB, EFS and S3. A backup plan defines the schedule and retention once; results are monitored and reported in one place, which helps with compliance.',
      },
      {
        term: 'AWS Elastic Disaster Recovery',
        text: 'Continuously replicates servers, on premises or in the cloud, into AWS so that up-to-date copies can be launched within minutes after a disaster. It recovers running servers; AWS Backup keeps scheduled copies of data.',
      },
    ],
    examples: [
      {
        title: 'Choosing a storage class for each kind of data',
        goal: 'A streaming company sorts its S3 data by how often it is read and how long a reader can wait.',
        code: text(`Data                               Read how often?     Wait allowed?   Storage class
---------------------------------  ------------------  --------------  ----------------------------
Trailers on the home page          constantly          none            S3 Standard
User uploads, pattern unknown      cannot be predicted none            S3 Intelligent-Tiering
Last season's subtitle files       a few times a year  none            S3 Standard-IA
Resized posters (can be rebuilt)   a few times a year  none            S3 One Zone-IA
Master recordings, legal hold      almost never        half a day      S3 Glacier Deep Archive`),
        steps: [
          'Start with frequency. Data read all the time belongs in S3 Standard: an infrequent-access class would add a retrieval fee to every read.',
          'When nobody can predict the pattern, Intelligent-Tiering avoids guessing, because S3 moves each object for you.',
          'For rarely read data, ask how long a reader can wait. If the answer is "not at all", stay with an instant class such as Standard-IA.',
          'If the data can be recreated, one Availability Zone is enough, and One Zone-IA is cheaper.',
          'If waiting hours is fine and the data is kept for years, Deep Archive has the lowest storage cost.',
        ],
      },
      {
        title: 'A lifecycle rule for invoices',
        goal: 'Invoices are opened often in the first weeks, occasionally for a year, and must be removed after six years. Describe the rule in words.',
        code: text(`Rule: invoices/ prefix
  day 0      stored in S3 Standard
  day 45     transition to S3 Standard-IA
  day 400    transition to S3 Glacier Flexible Retrieval
  day 2200   expire (delete)`),
        steps: [
          'The rule applies to every object under the `invoices/` prefix, present and future.',
          'Each transition moves objects to a class that is cheaper to store, matching how rarely they are now read.',
          'The expiration deletes objects at the end of the retention period, so nobody pays for data that is no longer required.',
          'Nothing is moved by hand and nothing is forgotten: that is the use case for lifecycle policies.',
        ],
      },
      {
        title: 'Three servers, three kinds of storage',
        goal: 'Match the storage to what each server does.',
        code: text(`Workload                                       Storage
---------------------------------------------  -----------------------------
Accounting database on one EC2 instance        Amazon EBS volume
Temporary files of a rendering job             instance store
Shared home directories for 40 Linux servers   Amazon EFS
Department shares for Windows users            Amazon FSx for Windows File Server
Old on-premises file server, files in S3       AWS Storage Gateway`),
        steps: [
          'A database on one instance needs a disk that persists: EBS.',
          'Temporary files that can be recreated can live on instance store, which is fast and already paid for.',
          'A directory shared by many Linux servers is file storage: EFS. For Windows shares it is FSx for Windows File Server.',
          'When the application stays in the data center but the data should live in AWS, Storage Gateway bridges the two.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Confusing durability with availability',
        text: 'Durability is about not losing data; availability is about reaching it now. The S3 classes share the same designed durability, while their availability and retrieval times differ.',
      },
      {
        title: 'Keeping important data on instance store',
        text: 'Instance store disappears when the instance stops or is terminated. Anything that must survive belongs on EBS, EFS or S3.',
      },
      {
        title: 'Picking an archive class for data that is needed instantly',
        text: 'S3 Glacier Flexible Retrieval and S3 Glacier Deep Archive require a restore that takes minutes to hours. If rarely read data must open immediately, the choices are Standard-IA, One Zone-IA or Glacier Instant Retrieval.',
      },
      {
        title: 'Using One Zone-IA for the only copy of irreplaceable data',
        text: 'One Zone classes keep data in a single Availability Zone, so an event that destroys that zone can destroy the data. They suit copies and data that can be regenerated.',
      },
      {
        title: 'Treating AWS Backup and Elastic Disaster Recovery as the same thing',
        text: 'AWS Backup takes scheduled, retained copies of data in many services and reports on them. Elastic Disaster Recovery keeps replicas of whole servers ready to start within minutes. One protects data over time; the other restores operations quickly.',
      },
    ],
    docs: [
      doc(
        'What is Amazon S3?',
        'https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html',
      ),
      doc(
        'Amazon S3 storage classes',
        'https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html',
      ),
      doc(
        'Managing the lifecycle of objects',
        'https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html',
      ),
      doc(
        'What is Amazon EBS?',
        'https://docs.aws.amazon.com/ebs/latest/userguide/what-is-ebs.html',
      ),
      doc(
        'Instance store',
        'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/InstanceStorage.html',
      ),
      doc('What is Amazon EFS?', 'https://docs.aws.amazon.com/efs/latest/ug/whatisefs.html'),
      doc(
        'What is FSx for Windows File Server?',
        'https://docs.aws.amazon.com/fsx/latest/WindowsGuide/what-is.html',
      ),
      doc(
        'What is Amazon S3 File Gateway? (AWS Storage Gateway)',
        'https://docs.aws.amazon.com/filegateway/latest/files3/what-is-file-s3.html',
      ),
      doc(
        'What is AWS Backup?',
        'https://docs.aws.amazon.com/aws-backup/latest/devguide/whatisbackup.html',
      ),
      doc(
        'What is AWS Elastic Disaster Recovery?',
        'https://docs.aws.amazon.com/drs/latest/userguide/what-is-drs.html',
      ),
    ],
  },
  {
    skillId: 'awsf-ai-analytics',
    version: 1,
    versions: VERSIONS,
    summary:
      'What the AWS artificial intelligence and machine learning services do, when to use a ready-made AI service instead of building a model, and which analytics service collects, prepares, queries or displays data.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Artificial intelligence (AI) is software that performs tasks we associate with human intelligence, such as understanding speech or recognizing a face. Machine learning (ML) is the usual way to get there: instead of writing rules by hand, you show a program many examples and it learns a model, a mathematical pattern that can make predictions about new data. Training a model takes data, expertise and computing power.',
      },
      {
        kind: 'paragraph',
        text: 'AWS offers ML at two levels, and telling them apart is the heart of this topic. At one level are ready-made AI services: AWS has already trained the model, and you simply send it your data through an API and get an answer. No ML knowledge is needed. At the other level is Amazon SageMaker AI (called Amazon SageMaker before 2025), a managed platform for data scientists to build, train and deploy their own custom models.',
      },
      {
        kind: 'paragraph',
        text: 'Each ready-made AI service does one job. The fastest way to learn them is by input and output:',
      },
      {
        kind: 'list',
        items: [
          'Amazon Transcribe: speech in, text out (speech recognition).',
          'Amazon Polly: text in, lifelike speech out.',
          'Amazon Translate: text in one language in, text in another language out.',
          'Amazon Comprehend: text in, meaning out: sentiment, key phrases, names of people and places, topics. This is natural language processing.',
          'Amazon Rekognition: images or video in, a description out: objects, scenes, faces, unsafe content.',
          'Amazon Textract: scanned documents in, text and structured data (form fields, tables) out.',
          'Amazon Lex: builds conversational interfaces, meaning chatbots and voice bots that work out what a user wants and ask for the missing details.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Amazon Q is the name of the AWS generative AI assistants. Generative AI produces new content, such as text or code, in answer to a request in everyday language. Amazon Q Developer assists people who write software and work with AWS, for example by suggesting code in an editor. Amazon Q Business answers questions from the documents and systems of a company. The assistants are built on Amazon Bedrock, the AWS service that gives access to foundation models; Bedrock itself is outside this exam. This family is changing quickly, so for the exam it is enough to recognize Amazon Q as the generative AI assistant.',
      },
      {
        kind: 'paragraph',
        text: 'Analytics is the work of turning raw data into answers. It helps to see it as a pipeline with stages, each with its own service:',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart LR
  src[Data sources] --> kin[Amazon Kinesis: collect streams]
  src --> glue[AWS Glue: catalog and transform]
  kin --> s3[(Amazon S3 data lake)]
  glue --> s3
  glue --> rs[(Amazon Redshift warehouse)]
  s3 --> ath[Amazon Athena: SQL in place]
  s3 --> emr[Amazon EMR: Spark and Hadoop]
  ath --> quick[AWS Quick: dashboards]
  rs --> quick`,
        caption:
          'An analytics pipeline from left to right: Amazon Kinesis collects streaming data and AWS Glue catalogs and transforms data from sources; the data lands in an Amazon S3 data lake or an Amazon Redshift data warehouse; Amazon Athena and Amazon EMR analyze data in S3; AWS Quick shows the results as dashboards.',
      },
      {
        kind: 'list',
        items: [
          'Collect: Amazon Kinesis ingests and processes streaming data, a never-ending flow of small records such as clicks or sensor readings, in real time.',
          'Prepare: AWS Glue is a serverless data integration service. It discovers data, records what it found in a data catalog, and runs ETL (extract, transform, load) jobs that clean data and move it.',
          'Query in place: Amazon Athena runs standard SQL directly on files in Amazon S3. It is serverless, and you pay for the queries you run.',
          'Warehouse: Amazon Redshift is a data warehouse, a central database built for complex analytical queries over very large amounts of structured data.',
          'Process at scale: Amazon EMR runs open-source big data frameworks such as Apache Spark and Hadoop on managed clusters.',
          'Search: Amazon OpenSearch Service is a managed search and analytics engine, used for log analytics, monitoring and search boxes on websites.',
          'Show: AWS Quick provides business intelligence, meaning interactive dashboards and charts for decision makers.',
        ],
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'A naming trap: the dashboard service was called Amazon QuickSight for years. The CLF-C02 exam guide lists it as Amazon Quick, and the documentation now calls the product AWS Quick, with dashboards as its Quick Sight feature. Treat all of these names as the same business intelligence service.',
      },
    ],
    concepts: [
      {
        term: 'Ready-made AI services versus Amazon SageMaker AI',
        text: 'AI services are pre-trained and called through an API: quick to adopt, no ML skills needed, limited to the task they were built for. SageMaker AI is for teams that need a model trained on their own data for their own problem, and have the skills to build it.',
      },
      {
        term: 'Language services: Comprehend, Translate, Transcribe, Polly',
        text: 'Comprehend understands text (sentiment, entities, topics). Translate changes its language. Transcribe turns audio into text; Polly turns text into audio. Transcribe and Translate are often confused: one is about sound, the other about languages.',
      },
      {
        term: 'Vision and document services: Rekognition and Textract',
        text: 'Rekognition analyzes pictures and video of the real world. Textract reads documents and keeps their structure, so a value stays attached to its form field or table cell.',
      },
      {
        term: 'Conversational and generative AI: Lex and Amazon Q',
        text: 'Lex is a building block for your own chatbot or voice bot. Amazon Q is a finished generative AI assistant from AWS, with Amazon Q Developer aimed at people who build software.',
      },
      {
        term: 'Athena versus Redshift',
        text: 'Both answer SQL questions. Athena queries files where they already are in S3, with nothing to set up: good for ad hoc questions. Redshift is a warehouse that data is loaded into: good for heavy, regular analysis and reporting across many sources.',
      },
      {
        term: 'Glue versus EMR',
        text: 'Both process data. Glue is serverless and specialized in cataloging and ETL. EMR gives you clusters running Spark, Hadoop and similar frameworks, with more control, for teams that already use those tools.',
      },
      {
        term: 'Kinesis, OpenSearch Service and AWS Quick',
        text: 'Kinesis is for data in motion (real-time streams). OpenSearch Service is for searching and exploring text and logs. AWS Quick is for presenting numbers visually to people.',
      },
    ],
    examples: [
      {
        title: 'Choosing AI services by input and output',
        goal: 'A museum wants to make its collection more accessible. Pick a service for each feature without training any model.',
        code: text(`Feature                                          Input -> output            Service
-----------------------------------------------  -------------------------  ------------------
Audio guide generated from exhibit descriptions  text -> speech             Amazon Polly
Descriptions offered in eight languages          text -> text (other lang.) Amazon Translate
Find paintings that show boats                   image -> labels            Amazon Rekognition
Digitize handwritten inventory cards             scan -> text and fields    Amazon Textract
Visitor asks a kiosk "where is the cafe?"        conversation               Amazon Lex
Summarize the mood of guest book comments        text -> sentiment          Amazon Comprehend`),
        steps: [
          'For each feature, write down what goes in and what should come out.',
          'Match that pair to the service with the same input and output. Each AI service has exactly one such pair.',
          'None of the features needs a custom model, so SageMaker AI is not required.',
          'Services can be chained: the kiosk could use Transcribe to hear the question, Lex to understand it, and Polly to speak the answer.',
        ],
      },
      {
        title: 'Ready-made service or custom model?',
        goal: 'Two teams ask for machine learning. Decide which level of the AWS offering suits each.',
        code: text(`Team A: "Flag photos that contain weapons."
  Common task, pre-trained service exists      -> Amazon Rekognition

Team B: "Predict which of OUR turbines will fail, from OUR vibration data."
  Unique data and question, data scientists    -> Amazon SageMaker AI`),
        steps: [
          'Ask whether the task is common enough that AWS already offers a pre-trained service for it. Image moderation is.',
          'Ask whether the prediction depends on data that only this company has. Turbine vibration patterns do, so a model must be trained on them.',
          'Ask whether the team has ML skills. SageMaker AI assumes it does; AI services assume nothing.',
        ],
      },
      {
        title: 'Assembling an analytics pipeline',
        goal: 'A bus operator wants a live map of delays and a monthly punctuality report from the same data.',
        code: text(`Stage      Need                                          Service
---------  --------------------------------------------  -----------------------
Collect    position messages from buses, every second    Amazon Kinesis
Store      keep all raw messages cheaply                  Amazon S3
Prepare    clean and combine with timetable data          AWS Glue
Analyze    monthly SQL across years of trips              Amazon Redshift
Explore    occasional SQL question on raw files           Amazon Athena
Show       charts for the management meeting              AWS Quick`),
        steps: [
          'Data that arrives continuously and matters immediately is streaming data: Kinesis.',
          'Raw data needs cleaning and combining before it is useful: an ETL job in Glue.',
          'Regular, heavy reporting goes to the warehouse (Redshift); a rare one-off question can be asked with Athena directly on the files.',
          'People read charts, not tables of numbers: AWS Quick is the last stage.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Confusing Transcribe with Translate',
        text: 'Transcribe writes down speech in the same language. Translate converts text between languages. To subtitle a Spanish video in English you need both, in that order.',
      },
      {
        title: 'Using Rekognition for documents',
        text: 'Rekognition can notice text in a photo, such as a street sign, but it does not understand forms or tables. For invoices, applications and other documents the service is Textract.',
      },
      {
        title: 'Reaching for SageMaker AI when a pre-trained service exists',
        text: 'Building a model is slow and needs specialists. If a ready-made AI service already performs the task, it is the simpler choice with the least operational effort.',
      },
      {
        title: 'Thinking Athena needs the data loaded first',
        text: 'Athena reads the files where they lie in S3. Loading data into a managed store first is the Redshift way of working.',
      },
      {
        title: 'Expecting AWS Glue to draw charts or Kinesis to store history for analysis',
        text: 'Each analytics service has one stage. Glue prepares, Kinesis collects, Athena and Redshift query, AWS Quick displays. A question usually describes one stage; find it and the service follows.',
      },
    ],
    docs: [
      doc(
        'What is Amazon SageMaker AI?',
        'https://docs.aws.amazon.com/sagemaker/latest/dg/whatis.html',
      ),
      doc('What is Amazon Lex?', 'https://docs.aws.amazon.com/lexv2/latest/dg/what-is.html'),
      doc('What is Amazon Polly?', 'https://docs.aws.amazon.com/polly/latest/dg/what-is.html'),
      doc(
        'What is Amazon Rekognition?',
        'https://docs.aws.amazon.com/rekognition/latest/dg/what-is.html',
      ),
      doc(
        'What is Amazon Textract?',
        'https://docs.aws.amazon.com/textract/latest/dg/what-is.html',
      ),
      doc(
        'What is Amazon Transcribe?',
        'https://docs.aws.amazon.com/transcribe/latest/dg/what-is.html',
      ),
      doc(
        'What is Amazon Translate?',
        'https://docs.aws.amazon.com/translate/latest/dg/what-is.html',
      ),
      doc(
        'What is Amazon Comprehend?',
        'https://docs.aws.amazon.com/comprehend/latest/dg/what-is.html',
      ),
      doc(
        'What is Amazon Q Developer?',
        'https://docs.aws.amazon.com/amazonq/latest/qdeveloper-ug/what-is.html',
      ),
      doc('What is Amazon Athena?', 'https://docs.aws.amazon.com/athena/latest/ug/what-is.html'),
      doc(
        'What is Amazon Kinesis Data Streams?',
        'https://docs.aws.amazon.com/streams/latest/dev/introduction.html',
      ),
      doc('What is AWS Glue?', 'https://docs.aws.amazon.com/glue/latest/dg/what-is-glue.html'),
      doc('What is AWS Quick?', 'https://docs.aws.amazon.com/quick/latest/userguide/what-is.html'),
      doc(
        'What is Amazon EMR?',
        'https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-what-is-emr.html',
      ),
      doc(
        'What is Amazon OpenSearch Service?',
        'https://docs.aws.amazon.com/opensearch-service/latest/developerguide/what-is.html',
      ),
      doc(
        'What is Amazon Redshift?',
        'https://docs.aws.amazon.com/redshift/latest/mgmt/welcome.html',
      ),
    ],
  },
  {
    skillId: 'awsf-other-services',
    version: 1,
    versions: VERSIONS,
    summary:
      'The remaining service categories a cloud practitioner should recognize: how applications pass messages and events, and the services for contact centers, email, developer tooling, virtual desktops, web and mobile front ends and connected devices.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Modern applications are built from many small parts instead of one large program. If the parts call each other directly, one slow or broken part stalls all the others. Application integration services sit between the parts and carry messages for them, so each part can work, fail and scale independently. This is called decoupling. AWS has three main services for it, and they differ in how a message is delivered.',
      },
      {
        kind: 'list',
        items: [
          'Amazon SQS (Simple Queue Service) is a queue: a waiting line for messages. A sender puts a message in; it stays there until a receiver collects it, processes it and deletes it. Each message is handled by one receiver. If receivers are busy or down, messages simply wait.',
          'Amazon SNS (Simple Notification Service) is publish/subscribe: a sender publishes a message to a topic, and SNS immediately pushes a copy to every subscriber. Subscribers can be email addresses, mobile phones (SMS), SQS queues or code. It is the service for alerts and notifications.',
          'Amazon EventBridge is an event bus. An event is a record that something happened ("an instance stopped", "a payment was received"). EventBridge receives events from AWS services, your applications and outside software vendors, compares each one with rules you define, and sends matching events to targets. It can also start targets on a schedule.',
        ],
      },
      {
        kind: 'diagram',
        mermaid: `flowchart LR
  p1[Sender] --> q[[SQS queue]] --> c1[One receiver at a time]
  p2[Publisher] --> t((SNS topic))
  t --> s1[Email]
  t --> s2[SMS]
  t --> s3[SQS queue]
  e[AWS services and apps] --> bus{{EventBridge rules}}
  bus --> t1[Target A]
  bus --> t2[Target B]`,
        caption:
          'Three delivery styles. An SQS queue holds each message until one receiver takes it. An SNS topic pushes a copy of each published message to all subscribers, such as email, SMS and queues. EventBridge matches incoming events from AWS services and applications against rules and routes them to targets.',
      },
      {
        kind: 'paragraph',
        text: 'A fourth integration service, AWS Step Functions, coordinates a workflow: a series of steps that must run in a set order, with choices, waiting and retries. Recognize it as the orchestrator.',
      },
      {
        kind: 'paragraph',
        text: 'The other categories in this lesson each contain only a few services, and the exam expects you to recognize what each is for:',
      },
      {
        kind: 'list',
        items: [
          'Business applications: Amazon Connect is a cloud contact center, where agents handle customer calls and chats. Amazon SES (Simple Email Service) sends email from applications in bulk: receipts, password resets, newsletters.',
          'Customer enablement: AWS Support is where a business gets technical assistance from AWS. The plans are covered in the billing and support lessons.',
          'Developer tools: the AWS CLI (command line interface) controls AWS with typed commands and scripts. AWS CodeBuild compiles and tests code. AWS CodePipeline automates the path from a code change to a release. AWS X-Ray traces requests through an application to locate errors and delays.',
          'End-user computing: services that run a desktop or application in AWS and show its screen on the device of the user. Amazon WorkSpaces delivers a full virtual desktop. Amazon WorkSpaces Applications streams individual desktop applications. Amazon WorkSpaces Secure Browser streams only a protected web browser.',
          'Frontend web and mobile: AWS Amplify helps frontend developers build, connect to a backend and host web and mobile applications.',
          'Internet of Things (IoT): AWS IoT Core connects physical devices, such as sensors and machines, securely to the cloud and passes their messages to other services.',
        ],
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Two names have changed. The exam guide lists Amazon AppStream 2.0; the documentation now calls that service Amazon WorkSpaces Applications. The contact center appears in the exam guide as Amazon Connect; the documentation now calls the contact center product Amazon Connect Customer. Expect to meet either name.',
      },
    ],
    concepts: [
      {
        term: 'Amazon SQS',
        text: 'A managed message queue that decouples a sender from a receiver. Messages are stored until processed, which absorbs bursts and protects against lost work when the receiver is unavailable. The receiver pulls messages; one message goes to one receiver.',
      },
      {
        term: 'Amazon SNS',
        text: 'A managed publish/subscribe service. One published message is pushed to many subscribers at once, including people (email, SMS) and programs. Typical for alerts and for fanning a message out to several queues.',
      },
      {
        term: 'Amazon EventBridge',
        text: 'A serverless event bus that routes events by rules from many sources, including AWS services and software-as-a-service products, to many targets, and can run on a schedule. Choose it when the reaction depends on what kind of event occurred.',
      },
      {
        term: 'AWS Step Functions',
        text: 'Workflow orchestration: it runs steps in order, makes decisions between them, retries failures and shows the progress of each run.',
      },
      {
        term: 'Amazon Connect and Amazon SES',
        text: 'Connect (Amazon Connect Customer in current documentation) is a contact center in the cloud, set up without telephony hardware. SES is an email sending service for transactional and marketing mail. SNS can also email its subscribers, but only as simple notifications.',
      },
      {
        term: 'AWS CodeBuild, AWS CodePipeline, AWS X-Ray and the AWS CLI',
        text: 'CodeBuild is one step: build and test. CodePipeline is the whole conveyor belt of stages from source to deployment, and often calls CodeBuild. X-Ray is for troubleshooting running applications by tracing requests. The CLI is the command-line way to operate any AWS service.',
      },
      {
        term: 'Amazon WorkSpaces, WorkSpaces Applications and WorkSpaces Secure Browser',
        text: 'Three sizes of the same idea. WorkSpaces: a whole desktop per user. WorkSpaces Applications (formerly AppStream 2.0): selected applications without a full desktop. WorkSpaces Secure Browser: just a browser for internal websites and web applications. In each case the software runs in AWS and data stays off the device.',
      },
      {
        term: 'AWS Amplify and AWS IoT Core',
        text: 'Amplify is for people building web and mobile applications: it supplies backend features such as sign-in and data storage, and hosting that rebuilds and publishes the application when its code changes. IoT Core is for devices: it lets large numbers of them connect and exchange messages with the cloud securely.',
      },
    ],
    examples: [
      {
        title: 'Queue, topic or event bus?',
        goal: 'A food delivery platform has three communication needs. Choose the delivery style for each.',
        code: text(`Need                                                     Style               Service
-------------------------------------------------------  ------------------  ------------------
Kitchen printer is slow; tickets must not be lost        wait in line        Amazon SQS
Tell the courier, the customer and the restaurant that   push to all         Amazon SNS
  an order is ready, at the same moment                  subscribers
When a storage bucket receives a new menu file, start    match a rule,       Amazon EventBridge
  the import; also run a cleanup every night             route to a target`),
        steps: [
          'If the receiver may be slower than the sender and nothing may be lost, the messages need a place to wait: a queue.',
          'If several recipients must all hear the same news immediately, publish once to a topic and let SNS push it out.',
          'If the trigger is "something happened in an AWS service" or "it is a certain time", and the reaction depends on rules, use the event bus.',
          'The styles combine: a topic can deliver into several queues, so that every system gets its own copy and works at its own speed, and an EventBridge rule can use a topic as its target, so that an event ends up as an alert on a phone.',
        ],
      },
      {
        title: 'The tools around one code change',
        goal: 'Follow a bug fix from the laptop of a developer to production and see which tool acts when.',
        code: text(`1. Developer pushes the fix to the source repository
2. AWS CodePipeline notices the change and starts the pipeline
3.   Build stage: AWS CodeBuild compiles the code and runs the tests
4.   Deploy stage: the new version is rolled out
5. Users report that checkout is still slow
6. AWS X-Ray traces show the delay is in the payment component
7. An administrator checks a setting with an AWS CLI command`),
        steps: [
          'CodePipeline owns the sequence of stages; it does not compile anything itself.',
          'CodeBuild does the building and testing inside one stage.',
          'X-Ray is used after deployment, on the running application, to find where requests fail or slow down.',
          'The CLI is a general tool for operating AWS from a terminal, at any point in the process.',
        ],
      },
      {
        title: 'How much desktop does the user need?',
        goal: 'A bank equips three groups of people who all work on devices the bank does not manage.',
        code: text(`Group                         Needs                              Service
----------------------------  ---------------------------------  --------------------------------
Outsourced accountants        a complete Windows desktop         Amazon WorkSpaces
Branch trainees               one risk-modeling application      Amazon WorkSpaces Applications
Temporary help-desk workers   two internal web portals           Amazon WorkSpaces Secure Browser`),
        steps: [
          'Start from the smallest thing that satisfies the need: a browser, an application, or a whole desktop.',
          'People who only use web portals need only a secure browser session.',
          'People who need one or a few desktop applications get those applications streamed.',
          'People who need a personal working environment with many tools get a full virtual desktop.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using a queue when everyone must get the message',
        text: 'In SQS a message is processed by one receiver. If several systems each need their own copy, publish to an SNS topic (optionally with a queue per system behind it).',
      },
      {
        title: 'Using SNS as a buffer',
        text: 'SNS pushes messages on straight away; it is not a place where work waits for a busy worker. Waiting is what a queue is for.',
      },
      {
        title: 'Confusing SES with SNS',
        text: 'Both can result in an email. SES is an email service for messages to customers, with formatting and sending statistics. SNS sends short notifications to whoever subscribed to a topic, by several channels.',
      },
      {
        title: 'Confusing CodeBuild with CodePipeline',
        text: 'CodeBuild performs a build. CodePipeline arranges stages (source, build, test, deploy) and moves each change through them. A pipeline usually contains a build; a build is not a pipeline.',
      },
      {
        title: 'Choosing a full virtual desktop for every remote user',
        text: 'A complete desktop is the largest end-user computing option. When users need one application or only websites, application streaming or a secure browser fits better.',
      },
    ],
    docs: [
      doc(
        'What is Amazon SQS?',
        'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html',
      ),
      doc('What is Amazon SNS?', 'https://docs.aws.amazon.com/sns/latest/dg/welcome.html'),
      doc(
        'What is Amazon EventBridge?',
        'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html',
      ),
      doc(
        'What is AWS Step Functions?',
        'https://docs.aws.amazon.com/step-functions/latest/dg/welcome.html',
      ),
      doc(
        'What is Amazon Connect Customer?',
        'https://docs.aws.amazon.com/connect/latest/adminguide/what-is-amazon-connect.html',
      ),
      doc('What is Amazon SES?', 'https://docs.aws.amazon.com/ses/latest/dg/Welcome.html'),
      doc(
        'Getting started with AWS Support',
        'https://docs.aws.amazon.com/awssupport/latest/user/getting-started.html',
      ),
      doc(
        'What is AWS CodeBuild?',
        'https://docs.aws.amazon.com/codebuild/latest/userguide/welcome.html',
      ),
      doc(
        'What is AWS CodePipeline?',
        'https://docs.aws.amazon.com/codepipeline/latest/userguide/welcome.html',
      ),
      doc('What is AWS X-Ray?', 'https://docs.aws.amazon.com/xray/latest/devguide/aws-xray.html'),
      doc(
        'What is the AWS CLI?',
        'https://docs.aws.amazon.com/cli/latest/userguide/cli-chap-welcome.html',
      ),
      doc(
        'What is Amazon WorkSpaces?',
        'https://docs.aws.amazon.com/workspaces/latest/adminguide/amazon-workspaces.html',
      ),
      doc(
        'What is Amazon WorkSpaces Applications?',
        'https://docs.aws.amazon.com/appstream2/latest/developerguide/what-is-appstream.html',
      ),
      doc(
        'Amazon WorkSpaces Secure Browser',
        'https://docs.aws.amazon.com/workspaces-web/latest/adminguide/what-is-workspaces-web.html',
      ),
      doc('AWS Amplify', 'https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html'),
      doc(
        'What is AWS IoT?',
        'https://docs.aws.amazon.com/iot/latest/developerguide/what-is-aws-iot.html',
      ),
    ],
  },
];
