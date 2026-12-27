import type { LessonSource } from '@pracstack/content-model';
import { doc, json, text, yaml } from '../helpers';

const VERSIONS = 'AWS services and exam guide SAA-C03 (version 1.1) as of December 2026';

const storageCostLesson: LessonSource = {
  skillId: 'awsa-storage-cost',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to store, back up, archive and move data on AWS at the lowest cost that still meets the access requirement, and how to see who is spending what.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Storage cost design starts with one question per data set: how will it be read? The answer picks the storage type first. Object storage (Amazon S3) is reached through an API, has no size limit to set and is the cheapest place per gigabyte. File storage (Amazon EFS for NFS, Amazon FSx for SMB, Lustre, NetApp ONTAP and OpenZFS) is a shared directory tree that many machines mount. Block storage (Amazon EBS) is a disk for one instance. Use objects where the application can; file and block storage are for software that needs a file system or a disk.',
    },
    {
      kind: 'paragraph',
      text: 'The second thing to know is what each service bills for. An EBS volume such as `gp3` bills for the size you provision, full or empty, plus any performance you add. Amazon S3 and Amazon EFS bill for the data that is stored, by storage class, plus requests and, in the colder classes, the data you read back. So block storage is optimized by sizing and volume type, and object and file storage by the class that matches how often the data is read.',
    },
    {
      kind: 'paragraph',
      text: 'The S3 storage classes form a ladder. Each step down stores more cheaply and reads more expensively or more slowly, and most steps bill every object for a minimum time:',
    },
    {
      kind: 'list',
      items: [
        'S3 Standard: frequent access, no retrieval charge, no minimum duration. The default.',
        'S3 Intelligent-Tiering: for unknown or changing access. Moves each object between access tiers by itself; no retrieval charge; a small monitoring charge per object.',
        'S3 Standard-IA: infrequent access with millisecond reads. Retrieval charge per gigabyte, 30-day minimum, objects billed as at least 128 KB.',
        'S3 One Zone-IA: like Standard-IA but in one Availability Zone, so cheaper and lost if that zone is destroyed. For data you can recreate.',
        'S3 Glacier Instant Retrieval: archive data read about once a quarter that still needs millisecond reads. Higher retrieval charge, 90-day minimum.',
        'S3 Glacier Flexible Retrieval: archive data that must be restored before reading (minutes to hours). 90-day minimum.',
        'S3 Glacier Deep Archive: the lowest storage price. Restore takes hours (up to 12 standard, up to 48 bulk). 180-day minimum.',
      ],
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  U[Upload] --> STD[S3 Standard]
  STD -->|"30 days: read rarely"| IA[S3 Standard-IA]
  IA -->|"90 days: read almost never"| GFR[S3 Glacier Flexible Retrieval]
  GFR -->|"1 year: keep for compliance"| GDA[S3 Glacier Deep Archive]
  GDA -->|"7 years"| X[Expire]
  STD -.->|"pattern unknown"| IT[S3 Intelligent-Tiering]`,
      caption:
        'A lifecycle moves objects one way, from S3 Standard down through colder classes as they age, and finally expires them. When the access pattern is unknown, objects go to S3 Intelligent-Tiering instead, which moves them between tiers by itself.',
    },
    {
      kind: 'paragraph',
      text: 'An S3 Lifecycle configuration automates the ladder: rules that transition objects to a colder class after a number of days and rules that expire (delete) them. Transitions only go downward. How long data is hot, how long it must be kept and when it may be deleted comes from the business; the rule writes it down.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'A minimum storage duration is a charge, not a lock. You may delete or move an object earlier, and you then pay for the rest of the minimum. For short-lived data a colder class can therefore cost more than a warmer one. Do the arithmetic.',
    },
    {
      kind: 'paragraph',
      text: 'Small objects need care. The infrequent-access classes and S3 Glacier Instant Retrieval bill an object as at least 128 KB. S3 Glacier Flexible Retrieval and S3 Glacier Deep Archive add 40 KB of metadata to every archived object, part of it billed at the S3 Standard rate. Every object a lifecycle rule transitions is one billed request, and by default lifecycle rules do not transition objects under 128 KB at all. S3 Intelligent-Tiering does not monitor objects under 128 KB; they stay in its Frequent Access tier. The remedy is the same every time: combine many small objects into fewer large ones before storing or archiving them.',
    },
    {
      kind: 'paragraph',
      text: 'Writes follow the same logic. Amazon S3 charges per request, so millions of tiny uploads cost millions of PUT requests, while the same data buffered and uploaded in batches costs a few thousand. Unless each record is needed the second it is produced, batch uploads are cheaper than individual uploads.',
    },
  ],
  concepts: [
    {
      term: 'S3 Intelligent-Tiering',
      text: 'A storage class that watches each object and moves it automatically: to an Infrequent Access tier after 30 days without access, to an Archive Instant Access tier after 90, and back to Frequent Access when it is read. Optional archive tiers can be activated for data that may wait for a restore. There are no retrieval charges. Choose it when nobody can predict access, and a lifecycle rule when age predicts access well.',
    },
    {
      term: 'Lifecycle actions on versioned buckets and unfinished uploads',
      text: 'With versioning enabled, an expiration action on the current version only adds a delete marker; the old versions remain and are billed until a `NoncurrentVersionExpiration` (or `NoncurrentVersionTransition`) action deals with them. Parts of multipart uploads that were never completed are also stored and billed until an `AbortIncompleteMultipartUpload` action removes them.',
    },
    {
      term: 'Requester Pays',
      text: 'A bucket setting that moves the request and data download charges from the bucket owner to whoever makes the request. The owner still pays for storage. Because AWS must know whom to bill, anonymous access is not possible on such a bucket and each request must state that the requester accepts the charge.',
    },
    {
      term: 'EBS volume types by cost',
      text: 'SSD types serve random I/O: `gp3` is the general-purpose default with a baseline of 3,000 IOPS and 125 MiB/s included and more available for an extra charge, independent of size; `io2` costs more and is for sub-millisecond latency, the highest durability or more performance than `gp3` offers. HDD types serve large sequential I/O at a lower price per gigabyte: `st1` (Throughput Optimized) for frequently used data such as logs and big data, `sc1` (Cold HDD) for rarely used data where the lowest cost matters. HDD volumes cannot be boot volumes. The Adaptive variants `gp3a` and `io2a` bill for the storage used instead of the provisioned size.',
    },
    {
      term: 'Sizing volumes and storage auto scaling',
      text: 'Storage with an allocated size can run full or sit empty: EBS volumes, the allocated storage of an Amazon RDS DB instance, an FSx for Windows File Server file system. Elastic Volumes can enlarge an EBS volume or change its type while it is in use, but cannot shrink it, so provision near the need and grow. RDS storage autoscaling grows allocated storage automatically when free space runs low. Amazon S3, Amazon EFS and DynamoDB have no size to set, so they need no storage auto scaling.',
    },
    {
      term: 'EBS snapshots, the archive tier and Amazon Data Lifecycle Manager',
      text: 'Snapshots in the standard tier are incremental: each stores only the blocks changed since the previous one. The EBS Snapshots Archive tier costs less per gigabyte but turns the snapshot into a full copy, has a 90-day minimum and can take up to 72 hours to restore. It pays for snapshots kept for months or years and loses money on short-lived daily ones. Amazon Data Lifecycle Manager creates, copies, archives and deletes snapshots on a schedule at no extra charge.',
    },
    {
      term: 'EFS storage classes and lifecycle management',
      text: 'An EFS file system has three storage classes: EFS Standard, EFS Infrequent Access (IA) and EFS Archive. Lifecycle policies move a file to IA and then to Archive after it has not been accessed for a set time, and can move it back to Standard on first access. The colder classes store more cheaply and add a charge for each gigabyte read, so they suit files that really are left alone. A One Zone file system keeps data in a single Availability Zone at a lower price.',
    },
    {
      term: 'Amazon FSx cost levers',
      text: 'Amazon FSx offers managed file systems for software that needs a specific one. FSx for Windows File Server (SMB with Active Directory) has SSD and lower-cost HDD storage and can deduplicate data. FSx for NetApp ONTAP moves cold data to a cheaper capacity pool tier. FSx for Lustre has scratch file systems for temporary processing and persistent ones for data that must last.',
    },
    {
      term: 'Hybrid storage and data transfer',
      text: 'AWS Storage Gateway puts AWS storage behind interfaces that on-premises software already uses: S3 File Gateway (NFS and SMB shares backed by S3, with a local cache), Volume Gateway (iSCSI volumes) and Tape Gateway (a virtual tape library that archives to the S3 Glacier classes). AWS DataSync is the online transfer service for moving or synchronizing files and objects into S3, EFS or FSx, with scheduling, bandwidth limits and verification, billed per gigabyte copied. AWS Transfer Family is a managed SFTP, FTPS, FTP and AS2 endpoint that stores into S3 or EFS.',
    },
    {
      term: 'Network transfer or physical transfer',
      text: 'The lowest-cost way to move data is usually the network link you already have, if it can finish in time: divide the data size by the usable bandwidth. When it cannot, the alternatives are a faster link such as AWS Direct Connect, or a physical route. The AWS Snow Family, which older material presents as the physical route, is no longer offered to new customers; AWS now points to DataSync for online transfer and to AWS Data Transfer Terminal, a facility where you bring your own storage devices and upload over a fast connection.',
    },
    {
      term: 'Backup and archival with AWS Backup',
      text: 'A backup strategy states how often to back up, how long to keep each backup and where. AWS Backup applies such a plan across services: a schedule, a retention period, an optional copy to another Region or account, and, for supported resource types such as Amazon EFS, a lifecycle that moves recovery points from warm to cheaper cold storage. Backups in cold storage must be kept there at least 90 days.',
    },
    {
      term: 'Cost management tools and features',
      text: 'Cost allocation tags are resource tags that have been activated for billing; only then can cost be grouped by them. AWS Cost Explorer charts and forecasts cost and filters by service, account or tag. AWS Budgets alerts when actual or forecasted cost or usage crosses a limit. The AWS Cost and Usage Report, delivered through AWS Data Exports to an S3 bucket, is the most detailed data (hourly, per resource) for your own analysis with Amazon Athena. Multi-account billing in AWS Organizations gives one bill and combines usage across accounts, so volume pricing tiers are reached together.',
    },
  ],
  examples: [
    {
      title: 'A lifecycle for scanned contracts',
      goal: 'Design storage for 1,200 GB of scanned contracts (a few megabytes each). They are opened often in the first two months, then perhaps once a year, when a wait of a day is fine, and must be kept 6 years. Prices are invented for illustration.',
      code: text(`Illustrative prices per GB-month (not real AWS prices)
  S3 Standard                $0.020
  S3 Standard-IA             $0.010   (+ retrieval charge, 30-day minimum)
  S3 Glacier Deep Archive    $0.002   (restore takes hours, 180-day minimum)

Option A: everything in S3 Standard for 72 months
  1,200 GB x $0.020 x 72 = $1,728

Option B: Standard for 2 months, then Deep Archive for 70 months
  1,200 GB x $0.020 x  2 =    $48
  1,200 GB x $0.002 x 70 =   $168
                     total   $216   (plus small request and restore charges)

Rejected: Standard-IA after 2 months
  1,200 GB x $0.020 x 2 + 1,200 GB x $0.010 x 70 = $888`),
      steps: [
        'Write the life of the data down first: hot for two months, cold for almost six years, then deleted.',
        'After two months a read may wait a day, so an archive class that needs a restore is allowed, and the cheapest one is S3 Glacier Deep Archive.',
        'S3 Standard-IA is rejected: it offers millisecond reads that nobody asked for and costs about four times as much as option B over the period.',
      ],
    },
    {
      title: 'A lifecycle configuration for a versioned bucket',
      goal: 'Write the rules for a versioned bucket of design files: current versions stay in S3 Standard, old versions become cheaper after a month and disappear after a year, and unfinished uploads are cleaned up.',
      code: json(`{
  "Rules": [
    {
      "ID": "old-versions",
      "Status": "Enabled",
      "Filter": {},
      "NoncurrentVersionTransitions": [
        { "NoncurrentDays": 30, "StorageClass": "STANDARD_IA" }
      ],
      "NoncurrentVersionExpiration": { "NoncurrentDays": 365 },
      "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 7 }
    }
  ]
}`),
      steps: [
        'The noncurrent transition moves old versions to a cheaper class once they are a month old; they are rarely needed but must open quickly when they are.',
        'The noncurrent expiration is what actually removes data. An expiration on current versions would only add delete markers.',
        'The abort action deletes the parts of uploads that never finished, which are billed but invisible in a normal listing.',
      ],
    },
    {
      title: 'Volumes for an analytics server',
      goal: 'Choose the volume type for each disk of a server that runs a nightly log analysis, with the reason and the rejected alternative.',
      code: text(`Disk          Need                                        Choice   Rejected
Root, 40 GiB  boots the instance                          gp3      st1/sc1: HDD cannot boot
Scratch, 1 TiB sequential reads and writes, used nightly  st1      gp3: pays for random IOPS
History, 6 TiB old logs, scanned a few times a year       sc1      st1: faster than needed
Index, 200 GiB random lookups, about 5,000 IOPS           gp3      io2: latency need is modest`),
      steps: [
        'The root volume must be an SSD type because HDD types are not supported as boot volumes.',
        'For sequential work, `st1` is the frequently used option and `sc1` the cold one; the history disk is cold, so it takes the cheapest.',
        'The index needs more than the `gp3` baseline, which is solved by adding IOPS to `gp3`, not by moving to `io2` or by making the volume bigger.',
      ],
    },
    {
      title: 'Can the network move it in time?',
      goal: 'Decide how to move 25 TB of research files to Amazon S3 within 10 days from a site with a 300 Mbps link, of which two thirds may be used.',
      code: text(`Data:        25 TB x 8,000,000 megabits per TB = 200,000,000 megabits
Bandwidth:   300 Mbps x 2/3 = 200 Mbps usable
Time:        200,000,000 / 200 = 1,000,000 seconds = about 11.6 days

Deadline:    10 days  -> the link alone is too slow

Options
  Use the whole link at night (300 Mbps for 12 h, 200 Mbps for 12 h)
    average 250 Mbps -> 800,000 seconds = about 9.3 days   -> fits
  Physical route (AWS Data Transfer Terminal)               -> not needed`),
      steps: [
        'Convert the size to megabits and divide by megabits per second; this one division decides most transfer questions.',
        'At the allowed bandwidth the copy misses the deadline by more than a day.',
        'Before paying for a circuit or a physical transfer, look for bandwidth that already exists: DataSync can run with a higher limit at night.',
        'With the night-time limit raised, the existing link finishes in time, at the cost of the DataSync per-gigabyte fee only.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Choosing a class by its storage price alone',
      text: 'The colder classes charge for reading and bill a minimum duration. Data that is read every week, or deleted after a few days, can cost more in S3 Standard-IA or an archive class than in S3 Standard.',
    },
    {
      title: 'Archiving millions of tiny objects one by one',
      text: 'Each archived object carries fixed metadata overhead and a transition request, and the infrequent-access classes bill small objects as 128 KB. Bundle them into larger objects first, or leave them where they are.',
    },
    {
      title: 'Expecting expiration to free space in a versioned bucket',
      text: 'Expiring a current version adds a delete marker and keeps the data as a noncurrent version. Without a rule for noncurrent versions, a versioned bucket only ever grows.',
    },
    {
      title: 'Tagging resources and expecting cost reports by tag',
      text: 'A tag is invisible to billing until it has been activated as a cost allocation tag, and it then applies to usage from that point on. Activate the tags you need before you need the report.',
    },
  ],
  docs: [
    doc(
      'Understanding and managing Amazon S3 storage classes',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html',
    ),
    doc(
      'Transitioning objects using Amazon S3 Lifecycle',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-transition-general-considerations.html',
    ),
    doc(
      'Using Requester Pays general purpose buckets',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/RequesterPaysBuckets.html',
    ),
    doc(
      'Amazon EBS volume types',
      'https://docs.aws.amazon.com/ebs/latest/userguide/ebs-volume-types.html',
    ),
    doc(
      'Archive Amazon EBS snapshots',
      'https://docs.aws.amazon.com/ebs/latest/userguide/snapshot-archive.html',
    ),
    doc(
      'Managing storage lifecycle in Amazon EFS',
      'https://docs.aws.amazon.com/efs/latest/ug/lifecycle-management-efs.html',
    ),
    doc(
      'What is AWS DataSync?',
      'https://docs.aws.amazon.com/datasync/latest/userguide/what-is-datasync.html',
    ),
    doc(
      'AWS Snowball Edge availability change',
      'https://docs.aws.amazon.com/snowball/latest/developer-guide/snowball-edge-availability-change.html',
    ),
    doc(
      'Organizing and tracking costs using AWS cost allocation tags',
      'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html',
    ),
    doc(
      'What is AWS Data Exports?',
      'https://docs.aws.amazon.com/cur/latest/userguide/what-is-data-exports.html',
    ),
  ],
};

const computeCostLesson: LessonSource = {
  skillId: 'awsa-compute-cost',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to pay for compute that matches the workload: the right service, instance family and size, the right way of buying it, and capacity that follows demand instead of waiting for it.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Compute is usually the largest line on an AWS bill, and most of the waste has one cause: capacity that is paid for and not used. A cost-optimized compute design therefore answers four questions in order. Which service should run the work? Which instance family and size fit it? How should the capacity follow the load? And only then: how should the remaining, well-used capacity be bought?',
    },
    {
      kind: 'paragraph',
      text: 'The three main compute services bill in different ways, and the billing model is what makes each one cheap or expensive for a given shape of work:',
    },
    {
      kind: 'list',
      items: [
        'Amazon EC2: billed per second for every instance that is running, busy or idle. Cheapest per unit of work when instances are kept busy, and it offers every purchasing option.',
        'AWS Fargate: containers without hosts to manage. Each task is billed per second for the vCPU and memory it is configured with. You pay for no idle host capacity and operate no instances.',
        'AWS Lambda: billed per request and for run time multiplied by configured memory. Nothing runs, and nothing is billed, between requests. Cheapest for sporadic, short, event-driven work; expensive for steady heavy load.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Containers and microservices are also a utilization tool: many small services packed onto shared capacity use it far better than one lightly loaded instance per service. Serverless takes the idea to its end, since there is no capacity left to be idle.',
    },
    {
      kind: 'paragraph',
      text: 'Once the capacity is right, the purchasing options decide the price of each hour. On-Demand is the flexible default. Savings Plans and Reserved Instances discount steady usage in return for a one-year or three-year commitment. Spot Instances are spare capacity at the largest discount, which EC2 can reclaim with a two-minute notice. A real fleet mixes them, as the diagram shows.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TB
  U[Users] --> ALB[Application Load Balancer]
  ALB --> ASG
  subgraph ASG[Auto Scaling group across three Availability Zones]
    B["Baseline: On-Demand Instances, discounted by a Savings Plan"]
    P["Peak: Spot Instances of several instance types"]
  end
  Q[Job queue] --> W["Batch workers: Spot Instances, checkpoint to S3"]`,
      caption:
        'A load balancer sends users to an Auto Scaling group that spans three Availability Zones. The baseline of the group is On-Demand capacity covered by a Savings Plan, and capacity added for peaks is Spot Instances of several types. Separate batch workers read a queue, run entirely on Spot Instances and save checkpoints to Amazon S3.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Order matters. Rightsize and scale first, commit second. A commitment bought for an oversized or always-on fleet locks the waste in for the whole term.',
    },
  ],
  concepts: [
    {
      term: 'Savings Plans and Reserved Instances',
      text: 'A Savings Plan is a commitment to an amount of spend per hour. A Compute Savings Plan applies to EC2 in any instance family, size, Region, operating system and tenancy, and to AWS Fargate and AWS Lambda. An EC2 Instance Savings Plan is tied to one instance family in one Region (size, operating system and tenancy may change) and gives a larger discount. Reserved Instances commit to an instance configuration: Standard ones give the larger discount and can be sold but not exchanged, Convertible ones can be exchanged; a zonal Reserved Instance also reserves capacity. None of them applies to Spot usage, and usage above a commitment is billed On-Demand. AWS recommends Savings Plans over Reserved Instances for new commitments.',
    },
    {
      term: 'Spot Instances and interruption handling',
      text: 'Spot capacity comes from pools: one instance type in one Availability Zone. EC2 gives a two-minute interruption notice before reclaiming an instance, and often an earlier rebalance recommendation when the risk rises. Design for it: keep workers stateless or checkpoint their progress, allow many instance types and zones so that one pool running dry does not take the fleet, use the `price-capacity-optimized` allocation strategy, and turn on Capacity Rebalancing in the Auto Scaling group so that replacements start early. A higher price does not buy protection from interruption.',
    },
    {
      term: 'Mixed instances in an Auto Scaling group',
      text: 'A mixed instances policy lets one Auto Scaling group combine purchasing options and instance types. The On-Demand base capacity is the number of instances that are always On-Demand; the On-Demand percentage above base splits everything beyond it between On-Demand and Spot. The On-Demand part is what a Savings Plan discounts. On-Demand Capacity Reservations are a separate tool: they guarantee that instances can launch in an Availability Zone and give no discount by themselves.',
    },
    {
      term: 'Horizontal and vertical scaling, and the scaling policies',
      text: 'Vertical scaling changes the size of an instance and needs a restart; the instance is sized for the peak and paid for all day. Horizontal scaling changes the number of instances and needs a stateless tier behind a load balancer; the fleet follows the load. Amazon EC2 Auto Scaling offers scheduled scaling for load fixed by the calendar, dynamic scaling (target tracking and step policies) that reacts to a metric, and predictive scaling that forecasts a recurring pattern.',
    },
    {
      term: 'EC2 hibernation',
      text: 'Hibernation saves the contents of memory to the EBS root volume and stops the instance; on start, the memory is restored and processes continue. While hibernated, instance usage is not billed, but the EBS volumes and any Elastic IP address are. It suits instances that take a long time to warm up and are used intermittently. It must be enabled at launch, the root volume must be encrypted and large enough for the memory, and an instance cannot stay hibernated longer than 60 days. In an Auto Scaling group, a warm pool can keep pre-initialized instances in a hibernated or stopped state.',
    },
    {
      term: 'Instance types: families, sizes and virtualization',
      text: 'An instance type name such as `r7g.xlarge` gives the family (r), the generation (7), options (g for Graviton, a for AMD, i for Intel) and the size. General purpose families (M, and burstable T) balance resources; compute optimized (C) give more CPU per unit of memory; memory optimized (R, X) the reverse; storage optimized (I, D) add fast or dense local disks. Choose the family by the resource the workload exhausts first, then the smallest size that carries the load. Instances normally share hardware; Dedicated Instances and Dedicated Hosts give single-tenant hardware, and Dedicated Hosts allow licenses bound to sockets or cores. Bare metal sizes skip the hypervisor for software that needs the hardware directly.',
    },
    {
      term: 'Burstable instances',
      text: 'T family instances are priced for a low CPU baseline. They earn credits while idle and spend them in bursts, which fits small services with low average CPU. Current T families launch in unlimited mode by default: they can exceed the baseline indefinitely, and the excess is billed as surplus credits. A workload with steadily high CPU is cheaper on a fixed-performance family.',
    },
    {
      term: 'Rightsizing with AWS Compute Optimizer',
      text: 'AWS Compute Optimizer analyzes utilization metrics and labels resources (EC2 instances, Auto Scaling groups, EBS volumes, Lambda functions, ECS services on Fargate and more) as over-provisioned, under-provisioned or optimized, with recommended alternatives. By default it looks back 14 days, and it sees memory only if the CloudWatch agent publishes it. Cost Optimization Hub gathers these and other recommendations in one place.',
    },
    {
      term: 'Graviton as a measurement',
      text: 'Graviton instances use AWS-designed arm64 processors, and AWS describes them as giving better price performance than comparable x86 instances. Treat that as a hypothesis to measure: run your own load test, divide the hourly price by the work done per hour, and compare. Everything the workload runs must exist for arm64; software available only as an x86 binary keeps a workload on x86.',
    },
    {
      term: 'Load balancer types',
      text: 'An Application Load Balancer works at Layer 7: it understands HTTP and HTTPS and routes by host name or path, so one load balancer can serve many applications. A Network Load Balancer works at Layer 4 (TCP, UDP, TLS), offers a static IP address per Availability Zone and handles very high connection rates with low latency. A Gateway Load Balancer works at Layer 3 and passes traffic through fleets of virtual appliances such as firewalls. Each load balancer is billed per hour plus the capacity it uses, so fewer, shared load balancers cost less than one per service.',
    },
    {
      term: 'Availability by workload class',
      text: 'Redundancy costs money, so buy it where an outage costs more. Production workloads usually justify several Availability Zones and capacity that survives the loss of one. Non-production workloads (development, test, QA) rarely do: a single zone, smaller instances and, above all, a schedule that stops them outside working hours. Instance Scheduler on AWS is an AWS solution that starts and stops tagged EC2 and RDS instances on a schedule. A stopped instance is not billed for instance usage; its EBS volumes are.',
    },
    {
      term: 'Regions, Availability Zones, edge and hybrid compute',
      text: 'Prices differ between Regions, so a workload with no latency or data-location constraint can run where compute is cheaper, and traffic between Availability Zones or Regions is charged, so chatty components belong close together. Edge processing moves light work to where the users are: CloudFront Functions and Lambda@Edge run code at CloudFront locations, which takes work away from the origin fleet. AWS Outposts is the hybrid option: AWS-managed racks or servers in your own facility for workloads that must stay on premises, bought for a contract term.',
    },
    {
      term: 'Cost management tools for compute',
      text: 'AWS Cost Explorer reports Savings Plans and reservation utilization (how much of the commitment was used) and coverage (how much eligible usage was discounted), and recommends commitments from past usage. AWS Budgets alerts on actual or forecasted cost and usage, on utilization and coverage, and can trigger actions. Cost allocation tags attribute compute cost to teams, and the Cost and Usage Report holds the line items.',
    },
  ],
  examples: [
    {
      title: 'Buying capacity for a web shop',
      goal: 'A shop needs 6 instances at all times, 6 more between 09:00 and 21:00, and up to 12 more during short campaigns that may slow down but must not fail. Decide what to buy. Rates are invented for illustration.',
      code: text(`Illustrative rates per instance hour (not real AWS prices)
  On-Demand $0.20    Savings Plan $0.12 (paid 24 h a day)    Spot $0.06

Layer        Instances  Hours/day  Choice          Daily cost
Always on    6          24         Savings Plan    6 x 24 x $0.12 = $17.28
Daytime      6          12         On-Demand       6 x 12 x $0.20 = $14.40
Campaigns    up to 12   about 3    Spot            12 x 3 x $0.06 =  $2.16
                                                   total           $33.84

Rejected: Savings Plan for the daytime layer too
  6 x 24 x $0.12 = $17.28 a day, more than the $14.40 it replaces
Rejected: everything On-Demand
  $28.80 + $14.40 + 12 x 3 x $0.20 = $50.40`),
      steps: [
        'Split the demand into layers by how many hours a day each layer runs.',
        'The always-on layer uses a commitment in full, so the Savings Plan rate applies to every hour that is paid for.',
        'A committed instance costs 24 x $0.12 = $2.88 a day, which equals 14.4 On-Demand hours. The daytime layer runs 12 hours, below that break-even, so it stays On-Demand.',
        'Campaign capacity may be lost without failing the shop, so it can be Spot, drawn from several instance types.',
        'In the Auto Scaling group this becomes an On-Demand base of 6, scheduled scaling for the daytime, and Spot above.',
      ],
    },
    {
      title: 'A mixed instances policy, read line by line',
      goal: 'Configure an Auto Scaling group for a rendering service that needs 2 instances it can always rely on and wants everything else as cheap as possible, with half of the extra capacity protected from interruption.',
      code: yaml(`MixedInstancesPolicy:
  InstancesDistribution:
    OnDemandBaseCapacity: 2
    OnDemandPercentageAboveBaseCapacity: 50
    SpotAllocationStrategy: price-capacity-optimized
  LaunchTemplate:
    Overrides:
      - InstanceType: c7g.xlarge
      - InstanceType: c7i.xlarge
      - InstanceType: c7a.xlarge
      - InstanceType: m7g.xlarge
CapacityRebalance: true
MinSize: 2
MaxSize: 18`),
      steps: [
        'The base capacity makes the first 2 instances On-Demand, whatever happens to Spot.',
        'Above the base, half of the instances are On-Demand and half Spot. At a desired capacity of 10 that is 2 + 4 On-Demand and 4 Spot.',
        'Several instance types give the group several Spot pools per Availability Zone, and the allocation strategy picks pools that are cheap and unlikely to be interrupted.',
        'Capacity Rebalancing launches a replacement when a Spot Instance is flagged as at risk, before the two-minute notice.',
        'Rejected: one instance type with the lowest price. It is cheapest on paper and loses the whole Spot share at once when that pool is reclaimed.',
      ],
    },
    {
      title: 'Lambda, Fargate or EC2 for a thumbnail service',
      goal: 'Choose the compute service for a job that makes thumbnails, at two different volumes. Prices are invented for illustration.',
      code: text(`Illustrative prices (not real AWS prices)
  Lambda:   $0.25 per million requests + $0.00002 per GB-second
  EC2:      $0.05 per instance hour, 730 hours a month
  Each job: 0.5 s with 2 GB of memory = 1 GB-second

Volume A: 1 million jobs a month, in bursts
  Lambda:  $0.25 + 1,000,000 GB-s x $0.00002 = $0.25 + $20 = $20.25
  EC2:     2 instances x 730 h x $0.05          = $73.00  (mostly idle)

Volume B: 100 million jobs a month, evenly spread
  Lambda:  $25 + 100,000,000 GB-s x $0.00002 = $25 + $2,000 = $2,025
  EC2:     8 instances x 730 h x $0.05          = $292.00  (kept busy)`),
      steps: [
        'Lambda cost grows in a straight line with the number of jobs; EC2 cost grows in steps with the number of instances.',
        'At volume A the instances would be idle most of the time, so paying per job wins clearly.',
        'At volume B the instances are busy around the clock, and paying for capacity wins by a wide margin. A commitment would lower it further.',
        'Fargate sits between the two: no hosts to manage, billed for the task size while tasks run. It is the choice when the work is containerized and long-running and the team should not operate instances.',
      ],
    },
    {
      title: 'Rightsizing from evidence',
      goal: 'Decide what to do with a recommendation for an application server, without causing an outage.',
      code: text(`Instance:        r7i.4xlarge (16 vCPU, 128 GiB), running all month
Finding:         Over-provisioned
Recommendation:  r7i.xlarge (4 vCPU, 32 GiB)
CPU:             average 9%, maximum 31%
Memory:          average 21 GiB, maximum 26 GiB (CloudWatch agent installed)
Lookback:        93 days (enhanced infrastructure metrics)`),
      steps: [
        'Check what the analysis could see. Here memory is reported by the agent and the period covers a full quarter, so the evidence is complete.',
        'The maximum memory of 26 GiB fits in 32 GiB, and the CPU peak of 31% of 16 vCPUs is about 5 vCPUs of work, slightly more than the 4 recommended.',
        'A cautious first step is the size in between, `r7i.2xlarge` (8 vCPU, 64 GiB), which already halves the cost; measure again before going further.',
        'Only after the size is settled is a commitment bought, for the size that will actually run.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Committing for the peak',
      text: 'A Savings Plan or Reserved Instance is billed every hour of the term. Capacity that runs a few hours a day costs less On-Demand than committed. Commit for what runs most of the day and leave peaks to On-Demand or Spot.',
    },
    {
      title: 'Treating Spot as cheap On-Demand',
      text: 'Spot capacity can be taken back at any time with two minutes of warning, whatever maximum price is set. Anything that cannot be interrupted and resumed, such as a single database or a stateful server, does not belong on Spot.',
    },
    {
      title: 'Giving non-production the production design',
      text: 'Copying production to a test environment copies its redundancy and its always-on hours. A test environment used 45 hours a week and left running for 168 wastes almost three quarters of its compute cost before anyone looks at instance sizes.',
    },
    {
      title: 'Assuming serverless is always the cheapest',
      text: 'Paying per request removes the cost of idle capacity, which is decisive for sporadic work. Under steady, heavy load there is no idle capacity to remove, and the same work costs less on well-used instances or containers.',
    },
    {
      title: 'Downsizing on CPU alone',
      text: 'The default metrics of an instance do not include memory. A recommendation made without memory data can halve the memory of a server that needs all of it. Publish memory with the CloudWatch agent before acting.',
    },
  ],
  docs: [
    doc(
      'Savings Plans types',
      'https://docs.aws.amazon.com/savingsplans/latest/userguide/plan-types.html',
    ),
    doc(
      'Compute Savings Plans and Reserved Instances',
      'https://docs.aws.amazon.com/savingsplans/latest/userguide/sp-ris.html',
    ),
    doc(
      'Spot Instances',
      'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-spot-instances.html',
    ),
    doc(
      'Allocation strategies for multiple instance types',
      'https://docs.aws.amazon.com/autoscaling/ec2/userguide/allocation-strategies.html',
    ),
    doc(
      'Capacity Rebalancing in Auto Scaling',
      'https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-capacity-rebalancing.html',
    ),
    doc(
      'How Amazon EC2 instance hibernation works',
      'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-hibernate-overview.html',
    ),
    doc(
      'What is AWS Compute Optimizer?',
      'https://docs.aws.amazon.com/compute-optimizer/latest/ug/what-is-compute-optimizer.html',
    ),
    doc(
      'Amazon EC2 instance type naming conventions',
      'https://docs.aws.amazon.com/ec2/latest/instancetypes/instance-type-names.html',
    ),
    doc(
      'What is an Application Load Balancer?',
      'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html',
    ),
    doc(
      'Instance Scheduler on AWS',
      'https://docs.aws.amazon.com/solutions/latest/instance-scheduler-on-aws/solution-overview.html',
    ),
    doc(
      'What is AWS Outposts?',
      'https://docs.aws.amazon.com/outposts/latest/userguide/what-is-outposts.html',
    ),
  ],
};

const databaseCostLesson: LessonSource = {
  skillId: 'awsa-database-cost',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to choose the database service, engine, capacity model, backup policy and migration path that meet a workload’s needs at the lowest cost.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A database bill has more parts than a compute bill: capacity (instances or request units), storage, I/O, backups, replicas, data transfer and sometimes a software licence. Cost-optimized database design looks at each part and asks whether the workload needs it. The biggest decisions come first: the type of database, then the engine, then how capacity is paid for.',
    },
    {
      kind: 'paragraph',
      text: 'Start with the type, because the wrong type makes everything after it expensive:',
    },
    {
      kind: 'list',
      items: [
        'Relational (Amazon RDS, Amazon Aurora): tables, joins and transactions, queried with SQL in ways that can change. Capacity is an instance, or serverless capacity, that is paid for while it runs.',
        'Non-relational key-value and document (Amazon DynamoDB): items read and written by key at any scale, with nothing to patch. Capacity is paid per request or per provisioned unit.',
        'Columnar (Amazon Redshift): a data warehouse that stores each column together, so analytic queries over a few columns of billions of rows scan far less data than a row-based database would.',
        'Time series (Amazon Timestream): measurements ordered by time, with ingestion, time-range queries and expiry built in. For new workloads AWS offers Amazon Timestream for InfluxDB; the earlier Timestream for LiveAnalytics is closed to new customers.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'DynamoDB compared with Amazon RDS is a question about access patterns, not about which is cheaper in general. Known, key-based access at variable scale favors DynamoDB. Many related tables, ad hoc joins and multi-table transactions favor a relational engine; forcing them into DynamoDB moves the cost into application code and extra indexes.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  App[Application tier] -->|"repeated reads"| Cache[ElastiCache]
  App -->|"pooled connections"| Proxy[RDS Proxy]
  Proxy --> Primary[(Primary DB instance)]
  Primary -->|"asynchronous replication"| Replica[(Read replica for reports)]
  Primary -->|"automated backups, short retention"| Backups[Backup storage]
  Primary -->|"monthly export of old rows"| S3[Amazon S3 archive class]`,
      caption:
        'An application reads repeated results from a cache and reaches the primary DB instance through a connection proxy. The primary replicates asynchronously to a read replica used for reports, keeps automated backups for a short retention period, and exports old rows monthly to an archive storage class in Amazon S3.',
    },
    {
      kind: 'paragraph',
      text: 'The diagram shows the usual levers around a relational database. A cache answers repeated reads so the instance can stay small. A proxy pools connections so that hundreds of clients do not each hold one. A read replica takes reporting load, at the price of another instance. Backups are kept only as long as the recovery requirement says, and data that the application no longer reads leaves the database for cheaper storage.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'A stopped Amazon RDS DB instance or Aurora cluster starts again by itself after seven days, and while it is stopped its storage and backups are still billed. Stopping is a tool for nights and weekends, not for months.',
    },
  ],
  concepts: [
    {
      term: 'DynamoDB capacity units and capacity modes',
      text: 'In provisioned mode you set read and write capacity units and pay for them every hour. One read capacity unit is one strongly consistent read per second of an item up to 4 KB (or two eventually consistent reads); one write capacity unit is one write per second of an item up to 1 KB; larger items use more units, rounded up. Auto scaling adjusts provisioned capacity toward a target utilization, within minutes. In on-demand mode, the default, you pay per request and plan nothing. On-demand suits new, spiky or unpredictable traffic; provisioned with auto scaling costs less for steady, predictable traffic.',
    },
    {
      term: 'DynamoDB reserved capacity and table classes',
      text: 'Reserved capacity is a commitment to provisioned read and write capacity in one Region for tables in the Standard table class; it does not apply to on-demand mode. The Standard-Infrequent Access table class lowers the storage price and raises the read and write price, which pays off for tables whose bill is mostly storage. Time to Live deletes expired items without consuming write capacity, which keeps tables of short-lived data small.',
    },
    {
      term: 'Serverless relational capacity',
      text: 'Aurora Serverless v2 scales capacity, measured in Aurora capacity units (ACUs), between a minimum and a maximum that you set, and bills for the capacity in use. With a minimum of 0 ACUs an idle database pauses and resumes on the next connection. It fits intermittent, unpredictable or development workloads. A database that is busy around the clock at a steady level usually costs less on a provisioned instance with a commitment.',
    },
    {
      term: 'Commitments: reserved DB instances and Database Savings Plans',
      text: 'A reserved DB instance discounts a DB instance of a given engine, instance class and Region for one or three years; for most open-source engines the discount is flexible across sizes of the same class family. A Database Savings Plan is a commitment to hourly database spend that applies across supported database services, engines, instance families, sizes and Regions, including serverless usage. Choose the reservation when nothing will change, and the Savings Plan when the engine or shape of the workload may.',
    },
    {
      term: 'Caching strategies',
      text: 'A cache (Amazon ElastiCache, or DynamoDB Accelerator for DynamoDB) keeps frequently read results in memory. With lazy loading, the application looks in the cache first and stores a result there after a miss; with write-through, it updates the cache on every write. A time to live limits how stale an entry can get. A small cache node that absorbs repeated reads is often much cheaper than a larger database instance or an extra replica.',
    },
    {
      term: 'Read replicas, connections and proxies',
      text: 'A read replica is an asynchronously updated copy that serves reads; it is billed as another DB instance, and a replica in another Region adds data transfer. Aurora Replicas share the cluster’s storage volume. The standby of a Multi-AZ DB instance deployment is for failover and serves no reads. Amazon RDS Proxy pools and shares connections, which protects a database from clients, such as Lambda functions, that open very many.',
    },
    {
      term: 'Backups, snapshot frequency and data retention',
      text: 'Amazon RDS automated backups allow point-in-time restore within a retention period of up to 35 days and are deleted when they pass it. Manual snapshots stay, and are billed, until someone deletes them. Backup storage up to the size of the provisioned database storage carries no extra charge; beyond that it is billed. Set the retention period and snapshot frequency from the recovery requirement, use a scheduled AWS Backup rule for long-term copies, and move data the application no longer needs out of the database (to Amazon S3, or away with DynamoDB Time to Live).',
    },
    {
      term: 'Engines and licences',
      text: 'MySQL, MariaDB and PostgreSQL are open source and carry no licence fee on Amazon RDS; Aurora is compatible with MySQL and PostgreSQL. Between MySQL and PostgreSQL, choose the one the application and the team already use, or the one whose features the application needs. Commercial engines (Oracle, SQL Server, Db2) add a licence cost, either included in the hourly price or brought by the customer. Leaving a commercial engine removes that cost but is a migration project.',
    },
    {
      term: 'Homogeneous and heterogeneous migrations',
      text: 'A homogeneous migration keeps the engine (MySQL to Amazon RDS for MySQL): the schema moves as it is, with native tools, a snapshot copy, or AWS Database Migration Service (AWS DMS). A heterogeneous migration changes the engine (Oracle to Aurora PostgreSQL) and needs two steps: convert the schema and code objects with DMS Schema Conversion or the AWS Schema Conversion Tool (AWS SCT), then move the data with AWS DMS. DMS can follow a full load with ongoing replication, so the source stays in use until a short cutover.',
    },
    {
      term: 'Columnar and time-series cost levers',
      text: 'For analytics, columnar storage is itself the saving: less data scanned per query. A provisioned Amazon Redshift cluster can be paused when nobody queries it, leaving only storage to pay, and Redshift Serverless bills for capacity while queries run. Data kept in a columnar file format such as Parquet in Amazon S3 can be queried in place with Amazon Athena, which charges by the data scanned. Time-series databases save through built-in expiry and tiering of old measurements.',
    },
    {
      term: 'Smaller levers worth knowing',
      text: 'Aurora I/O-Optimized removes the separate I/O charge in exchange for higher instance and storage prices, and is the cheaper configuration when I/O is about a quarter or more of the Aurora bill. An engine major version that passes its end of standard support is billed for Amazon RDS Extended Support until it is upgraded. Allocated RDS storage can grow (automatically, with storage autoscaling) but cannot be reduced by modifying the instance. Cost allocation tags, AWS Cost Explorer, AWS Budgets and the Cost and Usage Report attribute database cost, and AWS Compute Optimizer flags idle and oversized RDS and Aurora databases.',
    },
  ],
  examples: [
    {
      title: 'On-demand or provisioned for a table',
      goal: 'A table serves a steady 200 reads per second of 3 KB items, strongly consistent, all month (730 hours). Compare the modes. Prices are invented for illustration.',
      code: text(`Illustrative prices (not real AWS prices)
  On-demand:     $0.25 per million read requests
  Provisioned:   $0.00013 per RCU-hour

Capacity units
  3 KB rounds up to 4 KB -> 1 RCU per strongly consistent read
  200 reads/s x 1 RCU = 200 RCU; provision 300 RCU for about 70% utilization

On-demand
  200 x 3,600 s x 730 h = 525,600,000 reads = 525.6 million x $0.25 = $131.40
Provisioned
  300 RCU x 730 h x $0.00013 = $28.47

If the same reads arrived in 1 hour a day instead (no warning)
  on-demand still $131.40 x (1/24) = about $5.48; provisioned for that peak:
  24 x 300 = 7,200 RCU x 730 h x $0.00013 = $683.28`),
      steps: [
        'Convert the workload to capacity units: round the item size up to the 4 KB step, multiply by the rate, halve for eventually consistent reads (not needed here).',
        'Leave headroom in provisioned mode so that normal variation does not throttle; auto scaling keeps utilization near the target.',
        'With steady traffic, the provisioned units are used every hour and cost a fraction of paying per request.',
        'With the same traffic squeezed into an hour a day, provisioned capacity for the peak idles 23 hours, and on-demand wins by a wide margin.',
        'So the mode follows the shape of the traffic, and a table can be switched when the shape changes.',
      ],
    },
    {
      title: 'Relieving a busy database without a bigger instance',
      goal: 'A catalog database is at 80% CPU. Decide between scaling up, adding a replica and adding a cache, from the evidence.',
      code: text(`Evidence
  70% of queries: the same 50 category pages, results change hourly
  25% of queries: ad hoc reports from the finance team, minutes of delay are fine
   5% of queries: writes
  Category pages may be 10 minutes stale

Illustrative hourly prices (not real AWS prices)
  Current instance $0.60   Next size $1.20   Read replica $0.60   Cache node $0.15

Option                       Hourly total   Removes from primary
Scale up one size            $1.20          nothing (more room for the same work)
Read replica for all reads   $1.20          95% of queries
Cache for category pages     $0.75          70% of queries
Cache + small report replica more           95% of queries (only if reports still hurt)`),
      steps: [
        'Look at what the load is made of before choosing a remedy.',
        'Identical queries whose results may be stale are cache material: a time to live of 10 minutes matches the stated tolerance.',
        'The cache removes most of the load for a quarter of what the step to the next instance size would add, so it goes first.',
        'Reports are all different, so a cache does not help them; if they still disturb the primary after the cache is in place, a replica is the tool, and it can be smaller than the primary.',
        'Scaling up is rejected: it buys headroom at the highest price and leaves the repeated work in place.',
      ],
    },
    {
      title: 'A backup and retention policy from requirements',
      goal: 'Write the policy for a production database and its test copy. Production must be restorable to any point in the last 10 days and keep one copy per quarter for 5 years. The test copy is rebuilt from scripts.',
      code: yaml(`production:
  deployment: Multi-AZ
  automated_backups:
    retention_days: 10          # point-in-time restore window
  aws_backup_rule:
    schedule: first day of each quarter
    retention: 5 years          # deleted automatically afterwards
  manual_snapshots: none        # nothing that nobody will delete
test:
  deployment: Single-AZ
  automated_backups:
    retention_days: 1
  schedule: stopped nights and weekends`),
      steps: [
        'The restore window sets the automated backup retention: 10 days, not the maximum of 35.',
        'The 5-year copies cannot come from automated backups, so a scheduled rule creates one per quarter and deletes each when it is 5 years old: 20 copies exist at any time.',
        'Rejected: a daily manual snapshot kept forever. It meets the rule with roughly ninety times more copies than required, and nothing ever deletes them.',
        'The test copy has nothing to protect, so it gets the smallest retention, no standby, and a schedule that stops it when unused.',
      ],
    },
    {
      title: 'Leaving a commercial engine',
      goal: 'Plan the move of an Oracle database behind a custom application to Aurora PostgreSQL, with the application offline for no more than a few minutes.',
      code: text(`Step  Tool                                  Result
1     DMS Schema Conversion (or AWS SCT)    assessment: what converts automatically, what does not
2     DMS Schema Conversion + developers    target schema, converted and rewritten procedures
3     AWS DMS, full load                    existing rows copied while the source stays in use
4     AWS DMS, ongoing replication          changes applied until source and target match
5     Test, then cut over                   application pointed at Aurora, minutes offline
6     Decommission                          Oracle instance and licence no longer paid

Rejected: dump, convert by hand and reload over a weekend (offline for days)
Rejected: stay on Oracle with a reservation (discounts the instance, keeps the licence)`),
      steps: [
        'The engines differ, so this is a heterogeneous migration and schema conversion comes first.',
        'The assessment shows the manual work, which is the real cost of the project and should be compared with the licence saved.',
        'Data moves with AWS DMS: a full load, then replication of changes, so that the old database keeps serving until the switch.',
        'Had the target been the same engine, steps 1 and 2 would disappear, and a snapshot or native tools might be all that is needed.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Choosing DynamoDB or serverless because it sounds cheaper',
      text: 'Pay-per-request and serverless capacity remove the cost of idle time. A workload with steady load has little idle time to remove, and a workload that needs joins pays in code and indexes what it saves in capacity. Match the service to the access pattern and the traffic shape.',
    },
    {
      title: 'Stopping a database and forgetting it',
      text: 'After seven days a stopped DB instance starts again and bills instance hours until someone notices. For a pause of weeks or months, take a snapshot and delete the instance, or use serverless capacity that pauses by itself.',
    },
    {
      title: 'Letting manual snapshots pile up',
      text: 'Automated backups expire with the retention period; manual snapshots never do. Scripts that take snapshots without deleting them produce a storage charge that grows every month and protects nothing extra.',
    },
    {
      title: 'Scaling up for a problem that is not capacity',
      text: 'Repeated identical reads call for a cache, too many connections for a proxy, and report queries for a replica. A larger instance hides each of these for a while at the highest hourly price.',
    },
    {
      title: 'Expecting AWS DMS to convert the schema by copying data',
      text: 'AWS DMS moves rows. Tables, views, functions and stored procedures for a different engine have to be converted first, with DMS Schema Conversion or the AWS Schema Conversion Tool, and some of the code rewritten by hand.',
    },
  ],
  docs: [
    doc(
      'DynamoDB throughput capacity',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/capacity-mode.html',
    ),
    doc(
      'DynamoDB reserved capacity',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/reserved-capacity.html',
    ),
    doc(
      'Using time to live (TTL) in DynamoDB',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html',
    ),
    doc(
      'How Aurora Serverless v2 works',
      'https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-serverless-v2.how-it-works.html',
    ),
    doc(
      'Reserved DB instances for Amazon RDS',
      'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithReservedDBInstances.html',
    ),
    doc(
      'Savings Plans types',
      'https://docs.aws.amazon.com/savingsplans/latest/userguide/plan-types.html',
    ),
    doc(
      'Stopping an Amazon RDS DB instance temporarily',
      'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_StopInstance.html',
    ),
    doc(
      'Introduction to backups in Amazon RDS',
      'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.html',
    ),
    doc(
      'Amazon RDS Proxy',
      'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html',
    ),
    doc(
      'Converting database schemas using DMS Schema Conversion',
      'https://docs.aws.amazon.com/dms/latest/userguide/CHAP_SchemaConversion.html',
    ),
    doc(
      'Choosing an AWS database service',
      'https://docs.aws.amazon.com/decision-guides/latest/decision-guides/databases-on-aws-how-to-choose.html',
    ),
  ],
};

export const costLessons: readonly LessonSource[] = [
  storageCostLesson,
  computeCostLesson,
  databaseCostLesson,
];
