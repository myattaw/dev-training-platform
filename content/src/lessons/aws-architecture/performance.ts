import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

const VERSIONS = 'AWS services and exam guide SAA-C03 (version 1.1) as of December 2026';

export const performanceLessons: readonly LessonSource[] = [
  {
    skillId: 'awsa-storage-performance',
    version: 1,
    versions: VERSIONS,
    summary:
      'How to choose and configure storage on AWS so that it meets a performance requirement today and keeps meeting it as the data grows, including storage that spans a data center and the cloud.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Storage performance is described with three numbers. IOPS (input/output operations per second) counts how many separate reads and writes a device completes; it matters for many small, random operations, as in a transactional database. Throughput, in MiB/s, is how much data moves per second; it matters for large sequential reads and writes, as in log processing or video. Latency is how long one operation takes. A design question gives you some of these numbers, and the job is to find the cheapest storage that reaches them.',
      },
      {
        kind: 'paragraph',
        text: 'Before the numbers comes the type of storage, because the three types behave differently:',
      },
      {
        kind: 'list',
        items: [
          'Block storage is a raw disk for one server. The server puts a file system on it and can change a few bytes in place. Amazon EBS volumes and EC2 instance store are block storage. Databases and boot disks need it.',
          'File storage is a directory tree that many servers mount at once over a network protocol: NFS for Linux, SMB for Windows. Amazon EFS and the Amazon FSx family are file storage.',
          'Object storage keeps whole objects (a file plus metadata) behind an HTTP API. An object is replaced, never edited in place. Amazon S3 is object storage: effectively unlimited, very durable, and reachable from anywhere.',
        ],
      },
      {
        kind: 'diagram',
        mermaid: `flowchart TB
  need{How is the data accessed?}
  need -- "one instance, raw disk" --> block[Block storage]
  need -- "many clients, shared directory" --> file[File storage]
  need -- "whole objects over an API" --> object[Object storage: Amazon S3]
  block --> ebs["Amazon EBS: persistent, gp3 / io2 / st1 / sc1"]
  block --> inst["Instance store: fastest, temporary"]
  file --> efs["Amazon EFS: NFS for Linux, elastic"]
  file --> fsx["Amazon FSx: Windows, Lustre, ONTAP, OpenZFS"]
  onprem[On-premises systems] -- "files, volumes or tapes" --> sgw[AWS Storage Gateway]
  onprem -- "bulk and scheduled copies" --> ds[AWS DataSync]
  sgw --> object
  ds --> object
  ds --> file`,
        caption:
          'A decision tree for storage. Data used by one instance as a raw disk is block storage: Amazon EBS when it must persist, instance store when it is temporary. A directory shared by many clients is file storage: Amazon EFS for Linux over NFS, or one of the Amazon FSx file systems. Whole objects behind an API go to Amazon S3. On-premises systems reach AWS storage through AWS Storage Gateway for ongoing access and through AWS DataSync for copies.',
      },
      {
        kind: 'paragraph',
        text: 'Amazon EBS has four current volume types that matter for design. General Purpose SSD (`gp3`) is the default choice: every volume includes a baseline of 3,000 IOPS and 125 MiB/s whatever its size, and you can provision more of either, up to 80,000 IOPS and 2,000 MiB/s, without making the volume bigger. Its predecessor `gp2` ties IOPS to size (3 IOPS per GiB), so performance could only be bought as extra space. Provisioned IOPS SSD (`io2`, all of which now run on the Block Express architecture) is for the most demanding databases: up to 256,000 IOPS, sub-millisecond latency and 99.999 percent durability, at a higher price. Throughput Optimized HDD (`st1`) and Cold HDD (`sc1`) are cheap hard-disk types measured in throughput for big sequential workloads; `sc1` is the cheapest and slowest. HDD types cannot be boot volumes and are poor at small random I/O.',
      },
      {
        kind: 'paragraph',
        text: 'An EBS volume lives in one Availability Zone and normally attaches to one instance. Multi-Attach is an exception for Provisioned IOPS volumes only: up to 16 Nitro-based instances in the same Availability Zone can attach one volume, and the application or a clustered file system must coordinate the writers. Instance store is the other kind of block storage: disks inside the host computer. Nothing is faster, but the data survives only a reboot. It is lost when the instance stops, hibernates or terminates, or when the disk fails, so it suits caches, buffers, scratch space and data that is replicated elsewhere.',
      },
      {
        kind: 'paragraph',
        text: 'Amazon EFS is elastic NFS storage for Linux: it grows and shrinks as files come and go, and many clients in several Availability Zones can mount it at the same time. Two settings shape its performance. The performance mode should be General Purpose, which has the lowest latency per operation; Max I/O is an older mode with higher latency that AWS no longer recommends. The throughput mode decides how much data per second the file system may move: Elastic (the default, recommended) scales automatically and suits spiky or unpredictable workloads; Provisioned fixes a throughput level for a known, steady requirement; Bursting makes throughput proportional to the amount stored, using burst credits. A Regional file system stores data across Availability Zones; a One Zone file system is cheaper and lives in one.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'When a question says "shared" and "Linux", think EFS. When it says SMB, Windows or Active Directory, think FSx for Windows File Server. When it says high performance computing, think FSx for Lustre.',
      },
      {
        kind: 'paragraph',
        text: 'Amazon S3 scales by itself, but its design has consequences. It supports thousands of requests per second per prefix (the leading part of the key name) and adds capacity per prefix as traffic grows, so spreading keys over several prefixes multiplies the request rate; while it is scaling for a prefix that just became busy, clients may briefly receive 503 Slow Down responses and should retry. Large objects move faster in pieces: multipart upload sends parts in parallel and retries only a failed part (a good practice from about 100 MB), and byte-range fetches download ranges of an object in parallel. S3 Transfer Acceleration speeds up transfers over long distances to one bucket by entering the AWS network at the nearest edge location.',
      },
    ],
    concepts: [
      {
        term: 'IOPS, throughput and latency',
        text: 'IOPS counts operations, throughput counts bytes, latency times one operation. Small random I/O (databases) is an IOPS problem and belongs on SSD; large sequential I/O (logs, media, data warehouses) is a throughput problem that HDD volume types serve cheaply.',
      },
      {
        term: 'EBS volume types',
        text: '`gp3`: baseline included, IOPS and throughput provisioned independently of size, the default. `io2`: highest IOPS, sub-millisecond latency, highest durability, supports Multi-Attach. `st1`: low-cost HDD for frequently used sequential data. `sc1`: lowest-cost HDD for cold sequential data. `gp2` and `io1` are the previous generation.',
      },
      {
        term: 'Instance store',
        text: 'Temporary block storage on the host itself. Highest performance, no persistence across stop, hibernate or terminate. Use it for data you can lose or rebuild.',
      },
      {
        term: 'Amazon EFS performance and throughput modes',
        text: 'Performance mode: General Purpose (recommended) or Max I/O (previous generation, higher latency, not available with Elastic throughput or One Zone). Throughput mode: Elastic for unpredictable load, Provisioned for a known steady level, Bursting for throughput that follows size.',
      },
      {
        term: 'Amazon FSx file systems',
        text: 'Four managed file systems. FSx for Windows File Server: SMB shares with Active Directory and Windows ACLs. FSx for Lustre: a parallel POSIX file system with sub-millisecond latency for high performance computing and machine learning, which can present a linked S3 bucket as files. FSx for NetApp ONTAP: NFS, SMB and iSCSI from one system with ONTAP features such as SnapMirror. FSx for OpenZFS: NFS with snapshots, clones and compression for teams moving from ZFS or other Linux file servers.',
      },
      {
        term: 'S3 performance features',
        text: 'Request rates scale per prefix; multipart upload and byte-range fetches parallelize large objects; Transfer Acceleration shortens long network paths; Amazon CloudFront caches objects that are read repeatedly. S3 Express One Zone is a single-zone storage class with single-digit millisecond access for latency-sensitive compute in the same Availability Zone.',
      },
      {
        term: 'AWS Storage Gateway',
        text: 'A hybrid service that makes AWS storage look like local storage. Amazon S3 File Gateway offers NFS and SMB shares whose files become S3 objects, with a local cache. Volume Gateway offers iSCSI volumes: cached volumes keep the primary data in S3 and recent data locally; stored volumes keep everything locally and back up to AWS as EBS snapshots. Tape Gateway is a virtual tape library for existing backup software, archiving to S3 Glacier storage classes. Amazon FSx File Gateway still appears in older material but is no longer available to new customers.',
      },
      {
        term: 'AWS DataSync',
        text: 'An online transfer service that copies file and object data between on-premises storage (NFS, SMB, HDFS, object stores), other clouds and AWS storage services. It can run on a schedule, sends only what changed, verifies integrity and can be limited in bandwidth. It moves data; it does not give applications a mount point.',
      },
    ],
    examples: [
      {
        title: 'Choosing a volume for a transactional database',
        goal: 'A database on one EC2 instance needs 250 GiB, peaks at 7,000 IOPS and 220 MiB/s, and tolerates a few milliseconds of latency. Find the lowest-cost volume that meets this.',
        code: text(`Requirement         gp3                      io2                     gp2                    st1
------------------  -----------------------  ----------------------  ---------------------  ------------------
7,000 IOPS          provision 7,000          provision 7,000         needs about 2,334 GiB  not a random-I/O type
220 MiB/s           provision 220            yes                     yes at that size       yes
250 GiB             yes                      yes                     must be oversized      yes (min 125 GiB)
Sub-ms latency      not required             provided, not needed    no                     no
Relative cost       lowest that qualifies    higher                  pays for unused space  cheapest, unsuitable`),
        steps: [
          'The workload is small random I/O, so the HDD types are out, however cheap they are.',
          'With `gp3`, the 250 GiB volume keeps its size and gets 7,000 IOPS and 220 MiB/s provisioned on top of the included baseline.',
          'With `gp2`, 7,000 IOPS at 3 IOPS per GiB means a volume of about 2,334 GiB: nine times the space the data needs.',
          '`io2` meets everything, but its strengths (sub-millisecond latency, very high IOPS, higher durability) are not required here. It is the rejected option because it costs more for no stated benefit.',
          'Decision: `gp3` with provisioned IOPS and throughput. If the requirement later passes what `gp3` can reach, the volume type can be changed to `io2` without detaching it.',
        ],
      },
      {
        title: 'Shared storage for two teams',
        goal: 'A genomics group runs 200 Linux nodes that read the same reference data in parallel and write results to S3. A finance department needs Windows shares with Active Directory permissions. Choose a file service for each.',
        code: text(`Need                               EFS        FSx Windows   FSx Lustre   FSx ONTAP
---------------------------------  ---------  ------------  -----------  ----------
Linux POSIX clients                yes        no (SMB)      yes          yes (NFS)
Highest parallel throughput        moderate   no            yes          no
Presents an S3 bucket as files     no         no            yes          no
SMB + Active Directory + ACLs      no         yes           no           yes
Least to manage for plain shares   yes        yes           n/a          more features`),
        steps: [
          'Genomics: many nodes, parallel reads, data that starts and ends in S3. FSx for Lustre is made for this and links to the bucket directly.',
          'EFS would work functionally for the Linux nodes, but it is a general-purpose file system; it is rejected on the performance requirement.',
          'Finance: SMB, Active Directory and Windows ACLs point to FSx for Windows File Server. EFS is not supported for Windows clients.',
          'FSx for NetApp ONTAP could serve the finance shares as well, but nothing in the requirements needs multiprotocol access or ONTAP features, so the simpler service wins.',
        ],
      },
      {
        title: 'Connecting a branch office to cloud storage',
        goal: 'A branch office has an 18 TB file server. The company wants the files in Amazon S3, wants the branch to keep working with them through a normal share, and wants local speed for recently used files.',
        code: text(`Step  Requirement                                   Service               Why
----  --------------------------------------------  --------------------  -------------------------------
1     Copy 18 TB of existing files to S3            AWS DataSync          scheduled, incremental, verified
2     Branch keeps a share after the migration      S3 File Gateway       SMB/NFS share backed by S3
3     Recent files open at local speed              S3 File Gateway       local cache on the appliance
-     (rejected) Volume Gateway                     iSCSI volumes         data would not be S3 objects
-     (rejected) Tape Gateway                       virtual tapes         only for backup software`),
        steps: [
          'There are two different jobs: moving what exists, and serving ongoing access. One service rarely does both well.',
          'DataSync handles the bulk copy and can repeat it until cutover, sending only changed files.',
          'After cutover the branch mounts a share from an S3 File Gateway. Each file is an object in the bucket, so cloud applications can use the same data.',
          'Volume Gateway is rejected because it stores block volumes, which other AWS services cannot read as individual files. Tape Gateway is for backup software that expects a tape library.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Buying IOPS with gigabytes',
        text: 'On `gp2`, a bigger volume was the only way to get more IOPS, and the habit persists. On `gp3`, size and performance are separate settings. Enlarging a `gp3` volume to make it faster wastes money and does not change its IOPS.',
      },
      {
        title: 'Treating instance store as a free, fast EBS volume',
        text: 'Instance store keeps data across a reboot, which makes it look persistent in testing. Stopping the instance, hibernating it or a host failure erases it. Anything that must outlive the instance belongs on EBS, EFS or S3.',
      },
      {
        title: 'Choosing Max I/O for "more performance"',
        text: 'The name suggests an upgrade, but Max I/O has higher latency per operation and is a previous-generation mode. A file system that is slow because it ran out of throughput needs a different throughput mode (Elastic or Provisioned), not a different performance mode.',
      },
      {
        title: 'Using Transfer Acceleration for every slow S3 transfer',
        text: 'Transfer Acceleration helps when the client is far from the bucket. A slow transfer inside one Region is a single-connection problem, solved with multipart upload or byte-range fetches. A request-rate problem (503 Slow Down) is solved by spreading keys over prefixes and retrying.',
      },
      {
        title: 'Expecting Multi-Attach to be shared file storage',
        text: 'Multi-Attach gives several instances the same raw disk, in one Availability Zone, on Provisioned IOPS volumes only. Ordinary file systems are not built for several writers, so without cluster-aware software the data is corrupted. Shared files across zones are a job for EFS or FSx.',
      },
    ],
    docs: [
      doc(
        'Amazon EBS volume types',
        'https://docs.aws.amazon.com/ebs/latest/userguide/ebs-volume-types.html',
      ),
      doc(
        'Instance store temporary block storage for EC2 instances',
        'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/InstanceStorage.html',
      ),
      doc(
        'Amazon EFS performance specifications',
        'https://docs.aws.amazon.com/efs/latest/ug/performance.html',
      ),
      doc(
        'Best practices design patterns: optimizing Amazon S3 performance',
        'https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html',
      ),
      doc(
        'What is FSx for Lustre?',
        'https://docs.aws.amazon.com/fsx/latest/LustreGuide/what-is.html',
      ),
      doc(
        'What is AWS DataSync?',
        'https://docs.aws.amazon.com/datasync/latest/userguide/what-is-datasync.html',
      ),
      doc(
        'What is Amazon S3 File Gateway?',
        'https://docs.aws.amazon.com/filegateway/latest/files3/what-is-file-s3.html',
      ),
    ],
  },
  {
    skillId: 'awsa-compute-performance',
    version: 1,
    versions: VERSIONS,
    summary:
      'How to pick the compute service, instance type and size for a workload, and how to make it elastic: which metric triggers scaling, which policy applies it, and how decoupling lets each component scale on its own.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A compute design answers three questions in order. What runs the code: a virtual machine, a container or a function? How big is one unit: which instance type, how much memory? And how many units are there at any moment: what adds and removes capacity? Performance problems usually come from a wrong answer to one of the three, and most of them are fixed by choosing differently, not by buying more.',
      },
      {
        kind: 'paragraph',
        text: 'Start with the service. Amazon EC2 gives you whole virtual machines and the most control. Containers package an application with its dependencies; an orchestrator decides where they run and keeps the right number running. AWS offers two orchestrators: Amazon ECS, which is AWS-native and simple to adopt, and Amazon EKS, which is managed Kubernetes for teams that want Kubernetes tooling and portability. Either can run containers on EC2 instances that you manage or on AWS Fargate, which is serverless: you state the CPU and memory of a task and there are no hosts to patch or scale. AWS Lambda is serverless at the level of a function: code runs in response to an event, scales with the number of events and costs nothing when idle, but one invocation has a maximum duration measured in minutes.',
      },
      {
        kind: 'paragraph',
        text: 'Two more services run specific kinds of work. AWS Batch runs queued jobs: you define jobs, submit them to a job queue, and Batch provisions compute (EC2, Spot or Fargate) and runs each job as a container until it finishes, however long that takes. Amazon EMR runs big data frameworks such as Apache Spark, Hive and HBase on managed clusters. An EMR cluster has a primary node that coordinates, core nodes that run tasks and store data in HDFS, and task nodes that only run tasks, which makes task nodes the natural place for inexpensive Spot Instances.',
      },
      {
        kind: 'paragraph',
        text: 'For EC2, the instance family should match the resource the workload consumes most:',
      },
      {
        kind: 'list',
        items: [
          'General purpose (M, and the burstable T): balanced CPU and memory. T instances earn CPU credits while idle and spend them when busy; under sustained load the credits run out and the instance drops to its baseline.',
          'Compute optimized (C): the most CPU for the money. Batch processing, encoding, scientific modeling, busy web servers.',
          'Memory optimized (R, X): the most RAM per vCPU. In-memory databases and caches, large relational databases.',
          'Storage optimized (I, D): fast or dense local disks. NoSQL databases, data warehouses, distributed file systems.',
          'Accelerated computing (P, G): GPUs and other accelerators. Machine learning, graphics.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Lambda has one size setting: memory, from 128 MB to 10,240 MB. CPU is allocated in proportion to memory, so raising memory makes CPU-bound code faster even when the function does not use the extra memory. Because cost is memory multiplied by duration, a larger setting can cost the same or less if the function finishes proportionally sooner. The right size is found by measuring.',
      },
      {
        kind: 'paragraph',
        text: 'Elasticity comes from Amazon EC2 Auto Scaling, which keeps a group of instances between a minimum and a maximum and adjusts the desired number. Its policy types differ in what they know. A target tracking policy holds a metric at a value you choose (for example average CPU at 50 percent), creates its own CloudWatch alarms and is the recommended default. A step scaling policy lets you define different adjustments for different sizes of alarm breach. Simple scaling makes one adjustment and then waits for a cooldown, and is discouraged. A scheduled action changes capacity at a time you know in advance. Predictive scaling forecasts a recurring pattern from history and adds capacity ahead of it; it never removes capacity, so it is paired with a dynamic policy. AWS Auto Scaling is the umbrella service whose scaling plans apply scaling across several resource types at once (EC2 groups, ECS services, DynamoDB tables, Aurora replicas); the same kinds of policies for those services come from Application Auto Scaling.',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart LR
  users([Users]) --> alb[Application Load Balancer]
  alb --> web["Web tier: Auto Scaling group, target tracking on requests per target"]
  web -- publish event --> topic[Amazon SNS topic]
  topic --> q1[SQS queue: thumbnails]
  topic --> q2[SQS queue: indexing]
  q1 --> w1["Worker group: scales on backlog per instance"]
  q2 --> w2["Lambda function: scales with messages"]
  w1 --> store[(Amazon S3)]
  w2 --> store`,
        caption:
          'A decoupled design. Users reach a web tier behind an Application Load Balancer; the web tier scales on requests per target. It publishes each event to an Amazon SNS topic, which fans out to two Amazon SQS queues. A worker Auto Scaling group consumes one queue and scales on backlog per instance; a Lambda function consumes the other. Each consumer scales on its own load, and the queues absorb bursts.',
      },
      {
        kind: 'paragraph',
        text: 'That picture shows the most important performance pattern: decoupling. When one component calls another synchronously, the slower one sets the pace for both. A queue (Amazon SQS) between them stores work until a consumer is ready, so the producer never waits and nothing is lost in a burst. Publish/subscribe (Amazon SNS) delivers one message to many subscribers; combined with one queue per subscriber, the fan-out pattern, each consumer gets its own copy and its own buffer. Once components are separated, each can scale on the metric that describes its own load.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'A scaling metric must fall when you add capacity. CPU and requests per target do. The raw length of a queue does not shrink in proportion to the number of workers, which is why queue-driven fleets scale on backlog per instance instead.',
      },
    ],
    concepts: [
      {
        term: 'Choosing the compute service',
        text: 'Lambda: short, event-driven work with no servers. Fargate: containers that run long or continuously, without hosts to manage. ECS or EKS on EC2: containers when you need control of the hosts. AWS Batch: queued jobs of any length. Amazon EMR: Spark, Hive and other big data frameworks. EC2: everything that needs a full machine.',
      },
      {
        term: 'Amazon ECS and Amazon EKS',
        text: 'Both orchestrate containers. ECS is the simpler, AWS-native choice. EKS provides a managed Kubernetes control plane, so existing Kubernetes applications and community tooling work without refactoring. Choose EKS for Kubernetes, not for performance.',
      },
      {
        term: 'Scaling metrics',
        text: 'Pick the metric that reflects the constraint: average CPU for CPU-bound tiers, request count per target for web tiers behind an Application Load Balancer, backlog per instance for queue workers. Backlog per instance is the number of messages in the queue divided by the instances in service; its target is the acceptable delay divided by the average time to process one message.',
      },
      {
        term: 'Scaling policy types',
        text: 'Target tracking follows a metric with the least configuration. Step scaling gives explicit, graduated reactions. Scheduled actions prepare for load that arrives by the clock. Predictive scaling forecasts cyclical load and launches ahead of it, which helps when instances take long to initialize; it needs at least a day of history and can run in forecast-only mode first.',
      },
      {
        term: 'Warm pools and lifecycle hooks',
        text: 'A warm pool keeps pre-initialized instances, usually stopped, beside an Auto Scaling group so that scale-out is fast without paying for running instances. A lifecycle hook pauses an instance while it launches or terminates so that your own action (install software, drain connections, upload logs) can complete.',
      },
      {
        term: 'Placement groups',
        text: 'Cluster: instances packed together in one Availability Zone for the lowest network latency between them (high performance computing). Spread: each instance on distinct hardware, at most seven running instances per Availability Zone, for a few critical instances. Partition: groups of instances on separate racks, across Availability Zones, for large rack-aware systems such as HDFS, Cassandra or Kafka.',
      },
      {
        term: 'Edge compute with CloudFront',
        text: 'CloudFront Functions are tiny JavaScript functions for viewer requests and responses: sub-millisecond, millions of requests per second, no network access, no request body. Lambda@Edge runs Node.js or Python, also on origin events, can call the network and read the body, and may run far longer. Use the lightest one that can do the job.',
      },
      {
        term: 'Global infrastructure for distributed computing',
        text: 'Regions and Availability Zones are the base. AWS Local Zones put compute close to large cities, AWS Wavelength puts it inside telecom carrier networks for mobile devices, and AWS Outposts brings AWS hardware and APIs into your own site. Edge locations serve CloudFront and run edge functions.',
      },
    ],
    examples: [
      {
        title: 'Matching three workloads to compute',
        goal: 'A company has three new workloads and wants the least operational overhead that still meets each requirement.',
        code: text(`Workload                                   Key constraint                 Choice              Rejected, and why
-----------------------------------------  -----------------------------  ------------------  ----------------------------------
A  Resize images when a file is uploaded   2-5 s each, bursts, idle gaps  AWS Lambda          EC2 group: pays while idle
B  Weekly risk model, 9 hours per run      long, containerized, queued    AWS Batch           Lambda: exceeds max duration
C  REST service, steady traffic, 24x7      containers, small team         ECS on Fargate      EKS: Kubernetes not required`),
        steps: [
          'Workload A is short and event-driven with long idle periods: a function scales with the uploads and costs nothing in between.',
          'Workload B cannot be a function because one run lasts hours. Batch queues the job and provisions compute for it, then releases the compute.',
          'Workload C runs all the time, so it needs a long-running container. Fargate removes host management; ECS avoids learning Kubernetes.',
          'In each row the rejected option would work or nearly work; it loses on the constraint named in the second column.',
        ],
      },
      {
        title: 'Scaling a worker fleet on its queue',
        goal: 'Workers pull invoices from an SQS queue. One worker needs 0.25 seconds per invoice, and an invoice may wait at most 60 seconds. Design the scaling.',
        code: text(`Acceptable delay per message          60 s
Average processing time per message   0.25 s
Target backlog per instance           60 / 0.25 = 240 messages

Observed: 9,600 messages in the queue, 10 instances in service
Backlog per instance now              9,600 / 10 = 960   (4 x the target)
Capacity that restores the target     9,600 / 240 = 40 instances`),
        steps: [
          'CPU is a poor signal here: workers run at similar CPU whether 100 or 100,000 messages are waiting.',
          'The queue length alone is also poor: 9,600 messages is fine for 40 workers and a crisis for 10.',
          'Dividing the queue length by the instances in service gives a metric that halves when capacity doubles, which is what target tracking needs.',
          'The target, 240, comes directly from the business requirement. Target tracking then adds instances until the backlog per instance is back near 240.',
        ],
      },
      {
        title: 'Sizing a Lambda function from measurements',
        goal: 'A CPU-bound function must answer within 800 ms. Choose its memory setting from test results. Cost units are illustrative: memory in GB multiplied by seconds.',
        code: text(`Memory     Duration   Cost units (GB x s)   Meets 800 ms?
 256 MB    3,600 ms   0.90                  no
 512 MB    1,800 ms   0.90                  no
1024 MB      900 ms   0.90                  no
1536 MB      610 ms   0.92                  yes
3008 MB      580 ms   1.74                  yes`),
        steps: [
          'From 256 MB to 1024 MB the duration halves each time memory doubles: the function is CPU-bound and CPU grows with memory. Cost stays flat.',
          'At 1536 MB the requirement is met for almost the same cost as the smallest setting.',
          'Beyond that the function stops getting faster (it cannot use more CPU), so 3008 MB nearly doubles the cost for nothing.',
          'Decision: 1536 MB. The smallest setting is not the cheapest one that works, and the largest is not the fastest one worth paying for.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Scaling everything on CPU',
        text: 'CPU is the default metric, so it gets used for tiers that are not CPU-bound. An I/O-bound web tier can queue requests at 20 percent CPU, and queue workers can fall hours behind at steady CPU. Choose the metric that rises when that tier is short of capacity.',
      },
      {
        title: 'Using a burstable instance for sustained load',
        text: 'T instances look cheap and perform well in a short test, because they start with credits. Under continuous load above the baseline the credits run out and performance drops. Sustained work belongs on fixed-performance families.',
      },
      {
        title: 'Lowering Lambda memory to save money',
        text: 'Less memory means less CPU, so a CPU-bound function runs longer, and cost is memory multiplied by time. Halving memory can double duration and save nothing, while making the function slower. Measure before changing the setting.',
      },
      {
        title: 'Expecting predictive scaling or a schedule to handle surprises',
        text: 'Both act on what is known in advance. An unexpected spike is handled only by a dynamic policy, and predictive scaling does not scale in. Combine them: predictive or scheduled capacity for the expected shape, target tracking for everything else.',
      },
      {
        title: 'Putting a whole fleet in a cluster placement group for availability',
        text: 'A cluster placement group packs instances together in one Availability Zone to make the network between them fast. That is the opposite of spreading risk. For availability use several Availability Zones, and spread or partition placement where hardware separation matters.',
      },
    ],
    docs: [
      doc(
        'Amazon EC2 instance types',
        'https://docs.aws.amazon.com/ec2/latest/instancetypes/instance-types.html',
      ),
      doc(
        'Dynamic scaling for Amazon EC2 Auto Scaling',
        'https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scale-based-on-demand.html',
      ),
      doc(
        'Scaling policy based on Amazon SQS',
        'https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-using-sqs-queue.html',
      ),
      doc(
        'Predictive scaling for Amazon EC2 Auto Scaling',
        'https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-predictive-scaling.html',
      ),
      doc(
        'Placement groups for your Amazon EC2 instances',
        'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/placement-strategies.html',
      ),
      doc(
        'Configure Lambda function memory',
        'https://docs.aws.amazon.com/lambda/latest/dg/configuration-memory.html',
      ),
      doc(
        'Differences between CloudFront Functions and Lambda@Edge',
        'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/edge-functions-choosing.html',
      ),
      doc(
        'What is AWS Batch?',
        'https://docs.aws.amazon.com/batch/latest/userguide/what-is-batch.html',
      ),
    ],
  },
  {
    skillId: 'awsa-database-performance',
    version: 1,
    versions: VERSIONS,
    summary:
      'How to design a database tier that performs: choosing the database type and engine from access patterns, scaling reads with replicas and caches, planning capacity, and managing connections.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Database design starts with access patterns: what the application asks, how often, and whether it mostly reads or mostly writes. A relational database stores rows in tables, relates them with keys and answers flexible SQL queries with joins and transactions. It is the right default when the questions are varied or the data is tightly related. A non-relational (NoSQL) database gives up joins and ad hoc queries in exchange for something else: unlimited horizontal scale for key lookups, a flexible document model, fast traversal of relationships, or speed from keeping data in memory.',
      },
      {
        kind: 'paragraph',
        text: 'On AWS the relational services are Amazon RDS (managed MySQL, MariaDB, PostgreSQL, Oracle, SQL Server and Db2 instances) and Amazon Aurora, a cloud-native engine that is compatible with MySQL and with PostgreSQL. Aurora separates compute from storage: one cluster volume, replicated across three Availability Zones, is shared by a writer instance and up to 15 Aurora Replicas. Amazon DynamoDB is the main non-relational service: a serverless key-value and document database with single-digit millisecond responses at any scale.',
      },
      {
        kind: 'list',
        items: [
          'Read-intensive workloads are scaled out: read replicas take queries off the primary, and a cache answers repeated reads without touching the database at all.',
          'Write-intensive workloads on a relational database are scaled up (a larger instance class, faster storage), because all writes go through one writer. If the access is by key, DynamoDB spreads writes across partitions instead.',
        ],
      },
      {
        kind: 'diagram',
        mermaid: `flowchart LR
  app["Application tier (Auto Scaling group)"]
  app -- "1. check cache" --> cache[("Amazon ElastiCache")]
  app -- "2. on a miss: SQL" --> proxy[Amazon RDS Proxy]
  proxy -- writes --> writer[(Aurora writer)]
  proxy -- reads --> reader{{Reader endpoint}}
  reader --> r1[(Aurora Replica 1)]
  reader --> r2[(Aurora Replica 2)]
  writer -. shared cluster volume .- r1
  writer -. shared cluster volume .- r2`,
        caption:
          'A read-optimized relational design. The application first checks Amazon ElastiCache. On a cache miss it sends SQL through Amazon RDS Proxy, which pools connections; writes go to the Aurora writer and reads go to the reader endpoint, which balances connections across the Aurora Replicas. The writer and the replicas share one cluster storage volume.',
      },
      {
        kind: 'paragraph',
        text: 'Replication deserves precise vocabulary, because two features look alike. A read replica is a copy that serves read queries. In Amazon RDS it is updated asynchronously, so it can lag behind the source; it has its own endpoint, can be in another Region, and can be promoted to a standalone database. A Multi-AZ DB instance deployment is an availability feature: a standby in another Availability Zone is kept in step synchronously and takes over on failure, but it cannot serve reads. (A Multi-AZ DB cluster deployment is a newer variant with two readable standbys and a reader endpoint.) Aurora combines the roles: its replicas read the shared volume, typically lag by well under 100 milliseconds, serve reads through the reader endpoint, and are also the failover targets. Aurora Auto Scaling can add and remove replicas as load changes.',
      },
      {
        kind: 'paragraph',
        text: 'Aurora has two further configurations. Aurora Serverless v2 adjusts capacity automatically, measured in Aurora capacity units, and can pause at zero when idle; it suits variable and unpredictable workloads. An Aurora Global Database has one primary Region that accepts writes and read-only secondary clusters in other Regions, replicated at the storage layer with a typical lag under one second; it gives distant users local reads and gives the business a copy for disaster recovery.',
      },
      {
        kind: 'paragraph',
        text: 'DynamoDB capacity comes in two modes. On-demand, the default, needs no planning and suits new or unpredictable workloads. Provisioned mode sets read and write capacity per second, optionally with auto scaling, and suits steady, forecastable traffic. One read capacity unit (RCU) is one strongly consistent read per second of an item up to 4 KB, or two eventually consistent reads; one write capacity unit (WCU) is one write per second of an item up to 1 KB. Larger items consume more units in steps of those sizes. DynamoDB Accelerator (DAX) is an in-memory cache in front of a table that answers repeated eventually consistent reads in microseconds with almost no code change. Global tables replicate a table to several Regions, each of which accepts writes.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Relational capacity is planned differently: you choose a DB instance class for CPU and memory, and a storage type for I/O. General Purpose SSD (`gp3`) fits most databases; Provisioned IOPS SSD (`io2` Block Express) is for sustained, I/O-intensive workloads that need consistently low latency.',
      },
    ],
    concepts: [
      {
        term: 'Relational compared with non-relational',
        text: 'Relational (RDS, Aurora): tables, SQL, joins, transactions, flexible queries; scales reads with replicas and writes mostly by scaling up. Non-relational (DynamoDB and the purpose-built services): designed around known access patterns; scales horizontally. Choose from the access patterns, not from familiarity.',
      },
      {
        term: 'Engines and migrations',
        text: 'Pick the engine the application already depends on: its SQL dialect, extensions (PostGIS exists only for PostgreSQL) and tools. Moving to the same engine (MySQL to Aurora MySQL) is a homogeneous migration and needs no conversion. Changing engine (Oracle to Aurora PostgreSQL) is heterogeneous: convert the schema and code with the AWS Schema Conversion Tool or DMS Schema Conversion, then move the data with AWS Database Migration Service, which can keep replicating changes until cutover.',
      },
      {
        term: 'Read replicas and the reader endpoint',
        text: 'Replicas scale reads, never writes. With RDS, the application must direct read queries to each replica’s endpoint and tolerate lag. With Aurora, the reader endpoint spreads connections over all replicas, and Aurora Auto Scaling changes their number. Reads that must see the caller’s own latest write go to the writer.',
      },
      {
        term: 'Caching with Amazon ElastiCache',
        text: 'An in-memory store in front of a database, serverless or node-based, with the Valkey, Redis OSS or Memcached engine. Memcached is the simple, multithreaded key-value cache. Valkey and Redis OSS add data structures such as sorted sets, publish/subscribe, replication and automatic failover. Lazy loading fills the cache on a miss (only requested data is cached, but a miss is slower and data can be stale). Write-through updates the cache on every write (never stale, but caches data nobody reads). A time to live (TTL) limits staleness and is usually combined with either.',
      },
      {
        term: 'Amazon RDS Proxy',
        text: 'A managed connection pool between applications and an RDS or Aurora database, inside the VPC. It reuses a small set of database connections for many client connections, which protects the database from connection storms caused by scaled-out or short-lived clients, and it keeps client connections alive across a failover.',
      },
      {
        term: 'Capacity planning',
        text: 'Know the unit for each service. RDS and Aurora: instance class plus storage type and IOPS. DynamoDB: on-demand, or RCUs and WCUs calculated from item size, request rate and consistency. Aurora Serverless v2: a minimum and maximum of Aurora capacity units. Read the metrics to see which resource is exhausted before adding any of them.',
      },
      {
        term: 'Purpose-built databases',
        text: 'Amazon DocumentDB: document database with MongoDB compatibility. Amazon Neptune: graph database for highly connected data (fraud rings, recommendations). Amazon Keyspaces: serverless, compatible with Apache Cassandra. Amazon Redshift: columnar data warehouse for analytics over large history. Amazon OpenSearch Service: search and log analytics. Amazon MemoryDB: a durable in-memory database, for when the in-memory store is the primary database and not a cache.',
      },
      {
        term: 'Global and multi-Region designs',
        text: 'Regions are far apart, so distance is a latency cost. Cross-Region read replicas and Aurora Global Database put readable copies near remote users while one Region takes the writes. DynamoDB global tables are multi-active: every Region reads and writes, with conflicts settled by last writer wins.',
      },
    ],
    examples: [
      {
        title: 'Scaling a read-heavy relational workload',
        goal: 'A booking site runs on one RDS for PostgreSQL instance. Searches (reads) are 90 percent of the load and grow quickly; bookings (writes) are stable. The application code should change as little as possible.',
        code: text(`Requirement                          Option A: bigger instance   Option B: Aurora PostgreSQL + replicas   Option C: DynamoDB
-----------------------------------  --------------------------  ---------------------------------------  -------------------
Keeps SQL, joins, transactions       yes                         yes                                      no (redesign)
Read capacity grows on demand        no (one size, has a limit)  yes (up to 15 replicas, auto scaling)    yes
One address for all read traffic     n/a                         yes (reader endpoint)                    n/a
Automatic failover                   only with Multi-AZ          yes (a replica is promoted)              built in
Application change                   none                        two connection strings                   rewrite data access`),
        steps: [
          'The bottleneck is reads, so the design needs a way to add read capacity independently of writes.',
          'Option A postpones the problem: a larger instance has a ceiling and is paid for at night too.',
          'Option C scales, but the application relies on joins and transactions; a redesign contradicts the constraint.',
          'Option B keeps PostgreSQL compatibility. Searches use the reader endpoint, bookings use the cluster (writer) endpoint, and Aurora Auto Scaling follows the search load.',
          'If the same searches repeat, add ElastiCache with lazy loading and a short TTL in front of the reader endpoint.',
        ],
      },
      {
        title: 'Calculating DynamoDB provisioned capacity',
        goal: 'A table stores 10 KB items. The application needs 50 strongly consistent reads and 20 writes per second. Work out the capacity units.',
        code: text(`Reads
  Item size 10 KB -> 10 / 4 = 2.5 -> rounds up to 3 RCUs per strongly consistent read
  50 reads/s x 3                                   = 150 RCUs
  (if eventually consistent reads were acceptable: 150 / 2 = 75 RCUs)

Writes
  Item size 10 KB -> 10 / 1 = 10 WCUs per write
  20 writes/s x 10                                 = 200 WCUs`),
        steps: [
          'Round the item size up to the next multiple of the unit size: 4 KB for reads, 1 KB for writes.',
          'Multiply by the request rate. Eventually consistent reads cost half.',
          'Large items make writes expensive: here 20 writes cost more units than 50 reads. Smaller items, or keeping bulky attributes in Amazon S3, change the bill more than tuning does.',
          'If these rates were unknown or erratic, on-demand mode would be the better choice and the calculation would be unnecessary.',
        ],
      },
      {
        title: 'Choosing the database type from access patterns',
        goal: 'Three components of a new platform each need a data store. Decide from how each one reads and writes.',
        code: text(`Component          Access pattern                                        Choice
-----------------  ----------------------------------------------------  ---------------------------
Orders             multi-table transactions, reports with joins          Aurora (MySQL or PostgreSQL)
Session store      get/put by session ID, huge and spiky request rate    DynamoDB, on-demand
"People you may    follow connections between users, several hops        Neptune
 know" feature
Rejected for all   one large relational instance for everything          joins for graphs are slow,
                                                                         sessions overload the writer`),
        steps: [
          'Orders need transactions and flexible queries: relational. The engine is chosen by what the team and the code already use.',
          'Sessions are pure key lookups at high volume: a key-value store scales them without affecting the order database.',
          'Friend-of-friend questions are graph traversals; a graph database answers them directly where SQL would need many self-joins.',
          'Using one database for all three is the rejected design: each workload would degrade the others.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Reading from the Multi-AZ standby',
        text: 'A Multi-AZ DB instance deployment has a second copy of the data, so it seems natural to run reports on it. The standby accepts no connections; it exists only for failover. Read scaling needs read replicas (or Aurora Replicas, or a Multi-AZ DB cluster).',
      },
      {
        title: 'Adding replicas to fix a write bottleneck',
        text: 'Replicas only serve reads. If the writer is saturated by inserts and updates, more replicas change nothing. Scale the writer up, reduce the write work, or move key-based write-heavy data to DynamoDB.',
      },
      {
        title: 'Assuming a replica is always current',
        text: 'RDS read replicas are asynchronous. A user who writes and immediately reads from a replica may see the old value. Send read-after-write requests to the primary, or accept and design for the delay.',
      },
      {
        title: 'Putting DAX in front of anything that is not DynamoDB',
        text: 'DAX understands only the DynamoDB API, and it helps only eventually consistent reads that repeat. For SQL query results, computed pages or sessions, the cache is ElastiCache. For strongly consistent reads or write-heavy tables, DAX brings no benefit.',
      },
      {
        title: 'Solving connection exhaustion with a bigger database',
        text: 'When hundreds of application instances or functions each open connections, the database runs out of connections long before it runs out of CPU. A larger instance raises the limit a little at high cost. A connection pool such as RDS Proxy addresses the cause.',
      },
    ],
    docs: [
      doc(
        'Replication with Amazon Aurora',
        'https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Aurora.Replication.html',
      ),
      doc(
        'Working with DB instance read replicas',
        'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.html',
      ),
      doc(
        'Configuring and managing a Multi-AZ deployment for Amazon RDS',
        'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.html',
      ),
      doc(
        'Amazon RDS Proxy',
        'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html',
      ),
      doc(
        'DynamoDB throughput capacity',
        'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/capacity-mode.html',
      ),
      doc(
        'In-memory acceleration with DynamoDB Accelerator (DAX)',
        'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.html',
      ),
      doc(
        'Caching strategies for Amazon ElastiCache',
        'https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html',
      ),
      doc(
        'Using Amazon Aurora Global Database',
        'https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database.html',
      ),
    ],
  },
  {
    skillId: 'awsa-data-analytics',
    version: 1,
    versions: VERSIONS,
    summary:
      'How data gets into AWS, is transformed and cataloged, and is queried and visualized: streaming and batch ingestion, transfer services, data lakes on Amazon S3, formats, and the engines that analyze them.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'An analytics pipeline has the same stages whatever it analyzes: ingest the data, store it, transform it into a shape that is cheap to query, catalog it so tools can find it, then query and visualize it. Each stage has a small set of AWS services, and a design question is usually about choosing one of them from three facts: how often data arrives (frequency), how much there is (size) and how soon someone needs the answer (speed).',
      },
      {
        kind: 'paragraph',
        text: 'Frequency splits ingestion into two patterns. Batch ingestion moves data at intervals: a nightly export, a weekly partner file, a one-time migration. Streaming ingestion handles events continuously as they are produced, because something must react within seconds or because the volume never stops. Do not stream what is only needed tomorrow, and do not batch what must raise an alarm now.',
      },
      {
        kind: 'paragraph',
        text: 'Three services carry streams. Amazon Kinesis Data Streams is a durable, ordered stream that applications read. It is divided into shards; each record has a partition key that selects its shard, and order is kept within a shard. Records stay for a retention period (24 hours by default, extendable up to 365 days), so several consumers can read the same data independently and re-read it. A shard accepts up to 1,000 records or 1 MB per second; in on-demand mode the service manages shards for you, and in provisioned mode you choose their number. Amazon Data Firehose (formerly Kinesis Data Firehose) is a delivery service: it buffers records by size and by time, whichever limit is reached first, and writes them to Amazon S3, Amazon Redshift, Amazon OpenSearch Service and other destinations with nothing to manage. It can convert JSON to Parquet or ORC on the way, using a schema from the AWS Glue Data Catalog. Amazon MSK is managed Apache Kafka, for teams that already have Kafka applications and tools.',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart LR
  dev([Devices and applications]) --> kds[Kinesis Data Streams]
  kds --> rt["Real-time consumer: Lambda or Managed Service for Apache Flink"]
  kds --> fh["Amazon Data Firehose: buffer, convert to Parquet"]
  files([On-premises files]) -- AWS DataSync --> raw
  partners([Partners over SFTP]) -- AWS Transfer Family --> raw
  fh --> raw[("Amazon S3 data lake")]
  raw --> glue["AWS Glue: crawlers, Data Catalog, ETL jobs"]
  glue --> raw
  lf[AWS Lake Formation permissions] -.-> glue
  raw --> athena[Amazon Athena]
  raw --> emr[Amazon EMR]
  raw --> rs[Amazon Redshift]
  athena --> quick[AWS Quick Sight dashboards]
  rs --> quick`,
        caption:
          'A data pipeline on AWS. Devices write to Kinesis Data Streams; one consumer processes events in real time while Amazon Data Firehose buffers the same stream, converts it to Parquet and delivers it to an Amazon S3 data lake. Files arrive in the lake through AWS DataSync and from partners through AWS Transfer Family. AWS Glue crawls, catalogs and transforms the data, and AWS Lake Formation controls access. Amazon Athena, Amazon EMR and Amazon Redshift analyze it, and AWS Quick Sight shows dashboards.',
      },
      {
        kind: 'paragraph',
        text: 'Files travel differently. AWS DataSync copies file and object data from on-premises storage or other clouds into Amazon S3, Amazon EFS or Amazon FSx: on a schedule, sending only what changed, checking integrity, and within a bandwidth limit you set. AWS Storage Gateway is for ongoing hybrid access: an S3 File Gateway gives on-premises applications an NFS or SMB share whose files land in S3 as objects. AWS Transfer Family is a managed endpoint for SFTP, FTPS, FTP and AS2 that stores what partners send in S3 or EFS. For very large data sets, compare size with bandwidth first: a link carries roughly 10 TB per day for every gigabit per second, so the arithmetic tells you whether an online transfer meets the deadline.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Offline transfer devices have changed. AWS Snowball Edge is no longer available to new customers; AWS now points to DataSync for online transfers, to AWS Data Transfer Terminal (a facility where you connect your own storage devices) and to partner solutions. The Snowball Edge documentation still describes the Storage Optimized and Compute Optimized devices for existing customers. Older study material also mentions Snowcone and Snowmobile, which are not in the current device list.',
      },
      {
        kind: 'paragraph',
        text: 'The usual destination is a data lake: all data, raw and processed, in Amazon S3, described by a catalog. AWS Glue is the serverless data integration service around it. A crawler scans a location, infers the schema and creates or updates tables in the Glue Data Catalog. The Data Catalog is the shared metadata store that Athena, EMR and Redshift Spectrum all read. A Glue ETL job (serverless Spark) transforms data, for example from .csv to .parquet, and job bookmarks let it process only new data. AWS Lake Formation adds governance: you register the S3 locations with it and grant permissions on databases, tables, columns, rows and cells in one place, or by classification with LF-Tags, instead of writing bucket policies for every team.',
      },
      {
        kind: 'paragraph',
        text: 'Format decides query performance. A .csv file is row-oriented text: to read two columns, an engine reads every byte. Apache Parquet and ORC are columnar and compressed: an engine reads only the columns it needs and can skip blocks that cannot match a filter. Partitioning stores data under prefixes such as `year=2026/month=12/`, so a query that filters on those values never opens the other folders. Together they cut the data scanned, which for Amazon Athena cuts both time and cost.',
      },
    ],
    concepts: [
      {
        term: 'Kinesis Data Streams, Amazon Data Firehose and Amazon MSK',
        text: 'Data Streams: you need custom consumers, several of them, ordering per key, replay, or sub-second reaction. Firehose: you need the data delivered into a store with the least effort and can accept buffering of seconds to minutes. MSK: you already use Apache Kafka. They combine: Firehose can read from a data stream, so one stream serves real-time consumers and the archive.',
      },
      {
        term: 'Ingestion configuration',
        text: 'For a data stream: capacity mode (on-demand for unpredictable traffic, provisioned shards for predictable traffic) and a partition key that keeps related records together without overloading one shard. For Firehose: buffer size and buffer interval (smaller means fresher data and more, smaller files) and optional format conversion.',
      },
      {
        term: 'AWS Glue',
        text: 'Crawlers discover schemas; the Data Catalog stores table definitions; ETL jobs transform data; triggers and workflows schedule them. Crawlers never change data, and jobs do not discover it.',
      },
      {
        term: 'Amazon Athena',
        text: 'Serverless SQL directly on data in S3, using tables from the Glue Data Catalog. Nothing to provision; per-query billing is based on the data scanned. Best for ad hoc and occasional queries. A `CREATE TABLE AS SELECT` (CTAS) query can write its result as Parquet, which makes Athena a simple conversion tool too. Partition projection calculates partitions from a pattern so that they need not be registered in the catalog.',
      },
      {
        term: 'Amazon Redshift and Amazon EMR',
        text: 'Redshift is a data warehouse: columnar storage and parallel execution for frequent, complex queries by many users over structured data; Redshift Spectrum extends its queries to files in S3 without loading them. EMR runs Spark, Hive, HBase and other open-source frameworks on clusters (or as EMR Serverless) when you need those frameworks, custom code or control over the processing environment.',
      },
      {
        term: 'AWS Lake Formation',
        text: 'Central permissions for a data lake at database, table, column, row and cell level, enforced for Athena, Redshift Spectrum, EMR, Glue and Quick Sight. S3 and IAM policies can only allow or deny whole objects; Lake Formation understands tables.',
      },
      {
        term: 'Visualization with AWS Quick Sight',
        text: 'The business intelligence service for dashboards. The exam guide calls it Amazon Quick; the documentation now calls the product AWS Quick and its dashboard feature AWS Quick Sight (formerly Amazon QuickSight). A dataset either queries its source directly or is imported into SPICE, an in-memory engine that makes dashboards fast and spares the source. Row-level security limits which rows each viewer sees.',
      },
      {
        term: 'Securing ingestion points',
        text: 'Keep traffic private with VPC endpoints: interface endpoints (AWS PrivateLink) for services such as Kinesis Data Streams, a gateway endpoint for Amazon S3. Give each producer least-privilege IAM permissions, encrypt streams and buckets with AWS KMS keys, use S3 access points (optionally limited to a VPC) to give each application its own entry to a shared bucket, and host Transfer Family endpoints in a VPC where security groups limit the source addresses.',
      },
    ],
    examples: [
      {
        title: 'Designing a streaming pipeline from requirements',
        goal: 'A delivery company collects GPS positions from 20,000 vans. Dispatch needs late-van alerts within five seconds; analysts need all positions in the data lake for route studies, queryable with SQL.',
        code: text(`Requirement                              Component                               Rejected alternative
---------------------------------------  --------------------------------------  ----------------------------------
Continuous events, many producers        Kinesis Data Streams (on-demand)        nightly file upload: too late
Alert within 5 seconds                   stream consumer (Lambda or Flink)       query S3 on a schedule: minutes late
Positions of one van stay in order       partition key = van ID                  random key: order lost
All events in S3 for SQL, low effort     Firehose reading the stream             custom S3 writer: code to maintain
Cheap, fast queries                      Firehose converts JSON to Parquet       raw JSON: every byte scanned`),
        steps: [
          'Two consumers with different speeds need the same events, so the events go into a data stream, not straight into a delivery service.',
          'The alerting consumer reads the stream directly; five seconds rules out anything that waits for files.',
          'Keying by van ID sends each van’s records to one shard, where their order is preserved, while different vans spread across shards.',
          'Firehose attaches to the stream as a second consumer and handles buffering, conversion to Parquet and delivery. Nobody writes or operates an archive application.',
        ],
      },
      {
        title: 'Making an Athena table cheap to query',
        goal: 'A 900 GB table of raw JSON events is queried many times a day for one day and a handful of fields. Redesign its layout. Scan figures are illustrative.',
        code: text(`Layout                                     Data read by "one day, 4 of 40 fields"
-----------------------------------------  --------------------------------------
JSON, one prefix                           about 900 GB  (everything)
JSON, partitioned by day (90 days)         about 10 GB   (one day, all fields)
Parquet, partitioned by day                about 0.5 GB  (one day, 4 columns, compressed)

Conversion: Glue ETL job each night (job bookmarks), or a one-time Athena CTAS query`),
        steps: [
          'Partitioning by the column that queries filter on removes 89 of 90 days before any file is opened.',
          'A columnar format then removes 36 of the 40 fields and compresses what is left.',
          'The two techniques multiply: here from 900 GB to about half a gigabyte per query.',
          'For ongoing data a nightly Glue job converts new files; for a one-off conversion by SQL users, CTAS is enough. A crawler alone would only describe the JSON, not improve it.',
        ],
      },
      {
        title: 'Checking whether an online transfer meets a deadline',
        goal: 'A studio must move 12 TB of footage to Amazon S3 within four days. It can dedicate 400 Mbps of its connection to the transfer.',
        code: text(`Bandwidth available      400 Mbps = 50 MB per second
Per day                  50 MB/s x 86,400 s = 4,320,000 MB = about 4.3 TB
Time for 12 TB           12 / 4.3 = about 2.8 days
Deadline                 4 days -> met, with about a day of margin

If only 200 Mbps were available: about 5.6 days -> not met; raise the limit,
transfer less, or start earlier`),
        steps: [
          'Convert megabits to megabytes (divide by 8), then multiply by the seconds in a day.',
          'Divide the data size by the daily amount. Allow margin: links are shared and transfers are rarely perfectly efficient.',
          'Because the deadline is met online, AWS DataSync is the tool: it parallelizes, verifies and can be throttled to exactly the 400 Mbps the studio offers.',
          'When the arithmetic fails by a wide margin, the options are more bandwidth (for example AWS Direct Connect) or a physical transfer path; check which offline options are currently available to your account.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using Firehose where applications need to read the stream',
        text: 'Firehose and Data Streams share a family name, so they are confused. Firehose delivers to destinations; your own applications do not consume from it. If a custom consumer, ordering or replay is required, the answer includes Kinesis Data Streams.',
      },
      {
        title: 'Expecting a crawler to convert or clean data',
        text: 'A crawler reads files to work out their structure and writes table definitions to the Data Catalog. The files are untouched. Converting .csv to .parquet takes a Glue ETL job, an Athena CTAS query, or format conversion in Firehose.',
      },
      {
        title: 'Securing a data lake with bucket policies alone',
        text: 'S3 permissions end at the object. They cannot hide a column or a row, and one policy per team per prefix becomes unmanageable. Table, column and row permissions are a Lake Formation job, with direct S3 access removed so the grants cannot be bypassed.',
      },
      {
        title: 'Choosing a warehouse for occasional queries, or Athena for constant ones',
        text: 'A Redshift warehouse that answers a few queries a month is mostly idle capacity; Athena fits that pattern. Hundreds of analysts running complex joins all day are a warehouse workload. Match the engine to how often and how heavily it is queried.',
      },
      {
        title: 'Planning a transfer without doing the arithmetic',
        text: 'It is tempting to pick a transfer service by name. Size divided by usable bandwidth gives the duration, and the deadline decides whether an online transfer is possible at all. Do the division first, then choose the service.',
      },
    ],
    docs: [
      doc(
        'What is Amazon Kinesis Data Streams?',
        'https://docs.aws.amazon.com/streams/latest/dev/introduction.html',
      ),
      doc(
        'What is Amazon Data Firehose?',
        'https://docs.aws.amazon.com/firehose/latest/dev/what-is-this-service.html',
      ),
      doc('What is AWS Glue?', 'https://docs.aws.amazon.com/glue/latest/dg/what-is-glue.html'),
      doc('What is Amazon Athena?', 'https://docs.aws.amazon.com/athena/latest/ug/what-is.html'),
      doc(
        'What is AWS Lake Formation?',
        'https://docs.aws.amazon.com/lake-formation/latest/dg/what-is-lake-formation.html',
      ),
      doc(
        'What is AWS Transfer Family?',
        'https://docs.aws.amazon.com/transfer/latest/userguide/what-is-aws-transfer-family.html',
      ),
      doc(
        'How AWS DataSync transfers work',
        'https://docs.aws.amazon.com/datasync/latest/userguide/how-datasync-transfer-works.html',
      ),
      doc('What is AWS Quick?', 'https://docs.aws.amazon.com/quicksight/latest/user/welcome.html'),
    ],
  },
];
